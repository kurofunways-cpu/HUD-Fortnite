"""Constrói em memória um grafo ONNX para uma única versão do SunXDS.

O arquivo .pt é lido como ZIP de tensores FP16. Nunca se lê o data.pkl.
Os índices e a topologia abaixo são específicos do SHA-256 indicado.
"""
from __future__ import annotations

import hashlib
from io import BytesIO
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

import numpy as np

NOME = "sunxds_0.8.0.pt"
PESOS = Path(__file__).with_name(NOME)
REVISAO = "408990ebdf12c38efdd4853b7f7552eb613df1d3"
URL = f"https://raw.githubusercontent.com/SunOner/sunone_aimbot/{REVISAO}/models/{NOME}"
SHA256 = "de8a0cf0d3911751c65193b7b487f830fd3c6cbb53866e23bf8b8be7c33b4baf"
BYTES = 5_481_754


def validar(dados):
    if len(dados) != BYTES or hashlib.sha256(dados).hexdigest() != SHA256:
        raise ValueError(f"{NOME} não passou na verificação SHA-256. Execute instalar.bat.")
    return dados


def instalar(destino=PESOS):
    if destino.is_file() and destino.stat().st_size == BYTES:
        if hashlib.sha256(destino.read_bytes()).hexdigest() == SHA256:
            return
    print(f"Obtendo {NOME} do GitHub e verificando SHA-256...")
    with urlopen(URL, timeout=60) as resposta:
        dados = validar(resposta.read(BYTES + 1))
    tmp = destino.with_suffix(".pt.part")
    try:
        tmp.write_bytes(dados)
        tmp.replace(destino)
    finally:
        tmp.unlink(missing_ok=True)


# Subconjunto do formato protobuf de onnx/onnx.proto. Apenas campos de
# inteiros positivos e blocos de bytes. Nenhum parser de objetos externos.
def _varint(n):
    if n < 0:
        raise ValueError(n)
    if n < 128:
        return bytes([n])
    return bytes([128 | (n & 127)]) + _varint(n >> 7)


def _int(campo, valor):
    return _varint(8 * campo) + _varint(valor)


def _bloco(campo, valor):
    if isinstance(valor, str):
        valor = valor.encode("utf8")
    return _varint(8 * campo + 2) + _varint(len(valor)) + valor


def _info(nome, forma):
    dims = b"".join(_bloco(1, _int(1, d)) for d in forma)
    return _bloco(1, nome) + _bloco(2, _bloco(1, _int(1, 1) + _bloco(2, dims)))


def _atributo(nome, valor):
    if isinstance(valor, int):
        tipo, dados = 2, _int(3, valor)
    elif isinstance(valor, str):
        tipo, dados = 3, _bloco(4, valor)
    else:
        tipo, dados = 7, b"".join(_int(8, i) for i in valor)
    return _bloco(5, _bloco(1, nome) + _int(20, tipo) + dados)


# As formas retangulares evitam gastar inferência nas grandes barras de
# preenchimento de uma captura panorâmica. Ordem das medidas em pixels (L, A).
TELA = (512, 320)
PERFIS_TELA = (TELA, (416, 256), (320, 224))


def dimensoes(tamanho):
    return tamanho if isinstance(tamanho, tuple) else (tamanho, tamanho)


class _Grafo:
    def __init__(self, arquivo, lado):
        self.arquivo = arquivo
        self.w, self.h = dimensoes(lado)
        self.nos, self.pesos = [], []

    def constante(self, valores, inteiro=False):
        nome = f"w{len(self.pesos)}"
        a = np.asarray(valores, dtype="<i8" if inteiro else "<f4")
        tensor = (b"".join(_int(1, n) for n in a.shape) + _int(2, 7 if inteiro else 1)
                  + _bloco(8, nome) + _bloco(9, a.tobytes()))
        self.pesos.append(_bloco(5, tensor))
        return nome

    def op(self, tipo, *entradas, quantidade=1, **atributos):
        nomes = [f"n{len(self.nos)}_{i}" for i in range(quantidade)]
        no = (b"".join(_bloco(1, e) for e in entradas)
              + b"".join(_bloco(2, s) for s in nomes) + _bloco(4, tipo)
              + b"".join(_atributo(k, v) for k, v in atributos.items()))
        self.nos.append(_bloco(1, no))
        return nomes if quantidade > 1 else nomes[0]

    def tensor(self, indice):
        bruto = self.arquivo.read(f"best/data/{indice}")
        return np.frombuffer(bruto, dtype="<f2").astype(np.float32)

    def conv(self, x, i, k=1, passo=1, grupos=1, ativar=True, final=False):
        # Conv2d, seguida por BatchNorm em inferência e SiLU, salvo exceções.
        b = self.tensor(i+1)
        w = self.tensor(i).reshape(b.size, -1, k, k)
        if not final:
            fator = b / np.sqrt(self.tensor(i+4) + .001)
            w *= fator[:, None, None, None]
            b = self.tensor(i+2) - self.tensor(i+3) * fator
        y = self.op("Conv", x, self.constante(w), self.constante(b),
                    pads=[k//2]*4, strides=[passo]*2, group=grupos)
        return self.op("Mul", y, self.op("Sigmoid", y)) if ativar and not final else y

    def cat(self, *xs):
        return self.op("Concat", *xs, axis=1)

    def residual(self, x, i):
        return self.op("Add", x, self.conv(self.conv(x, i, 3), i+6, 3))

    def c3(self, x, i):
        primeiro = self.residual(self.residual(self.conv(x, i), i+18), i+30)
        return self.conv(self.cat(primeiro, self.conv(x, i+6)), i+12)

    def c3k2(self, x, i, completo=False):
        a, b = self.op("Split", self.conv(x, i), quantidade=2, axis=1)
        c = self.c3(b, i+12) if completo else self.residual(b, i+12)
        return self.conv(self.cat(a, b, c), i+6)

    def forma(self, x, *dims):
        return self.op("Reshape", x, self.constante(dims, inteiro=True))

    def atencao(self, x, i, areas):
        passo = 16 if areas == 4 else 32
        h, w = self.h // passo, self.w // passo
        canais = 64 if areas == 4 else 128
        qkv = self.op("Transpose", self.conv(x, i, ativar=False), perm=[0, 2, 3, 1])
        qkv = self.forma(qkv, areas, h*w//areas, canais//32, 96)
        qkv = self.op("Transpose", qkv, perm=[0, 2, 1, 3])
        q, k, v = self.op("Split", qkv, quantidade=3, axis=3)
        prod = self.op("MatMul", q, self.op("Transpose", k, perm=[0, 1, 3, 2]))
        pesos = self.op("Softmax", self.op("Mul", prod, self.constante([32**-.5])), axis=3)

        def imagem(t):
            t = self.forma(self.op("Transpose", t, perm=[0, 2, 1, 3]), 1, h, w, canais)
            return self.op("Transpose", t, perm=[0, 3, 1, 2])

        mistura = imagem(self.op("MatMul", pesos, v))
        pos = self.conv(imagem(v), i+12, 7, grupos=canais, ativar=False)
        y = self.op("Add", x, self.conv(self.op("Add", mistura, pos), i+6, ativar=False))
        return self.op("Add", y, self.conv(self.conv(y, i+18), i+24, ativar=False))

    def a2(self, x, i, areas=0):
        saidas = [self.conv(x, i)]
        if areas:
            for j in (i+12, i+72):
                y = self.atencao(saidas[-1], j, areas)
                saidas.append(self.atencao(y, j+30, areas))
        else:
            saidas.append(self.c3(saidas[0], i+12))
        return self.conv(self.cat(*saidas), i+6)

    def ampliar(self, x):
        return self.op("Resize", x, self.constante([]), self.constante([1, 1, 2, 2]),
                       mode="nearest", nearest_mode="floor", coordinate_transformation_mode="asymmetric")

    def nivel(self, x, n):
        i, j = 570 + 14*n, 612 + 26*n
        caixa = self.conv(self.conv(self.conv(x, i, 3), i+6, 3), i+12, final=True)
        y = self.conv(self.conv(x, j, 3, grupos=64 << n), j+6)
        y = self.conv(self.conv(y, j+12, 3, grupos=64), j+18)
        classes = self.conv(y, j+24, final=True)
        passo = 8 << n
        return self.forma(self.cat(caixa, classes), 1, 66, (self.h//passo)*(self.w//passo))

    def exportar(self):
        x = self.c3k2(self.conv(self.conv("images", 0, 3, 2), 6, 3, 2), 12)
        p3 = self.c3k2(self.conv(x, 36, 3, 2), 42)
        p4 = self.a2(self.conv(p3, 66, 3, 2), 72, areas=4)
        p5 = self.a2(self.conv(p4, 204, 3, 2), 210, areas=1)
        meio = self.a2(self.cat(self.ampliar(p5), p4), 342)
        a = self.a2(self.cat(self.ampliar(meio), p3), 396)
        b = self.a2(self.cat(self.conv(a, 450, 3, 2), meio), 456)
        c = self.c3k2(self.cat(self.conv(b, 510, 3, 2), p5), 516, completo=True)
        saida = self.op("Concat", *(self.nivel(y, n) for n, y in enumerate((a, b, c))), axis=2)
        total = sum((self.h//s)*(self.w//s) for s in (8, 16, 32))
        grafo = (_bloco(2, "SunXDS") + b"".join(self.nos) + b"".join(self.pesos)
                 + _bloco(11, _info("images", [1, 3, self.h, self.w]))
                 + _bloco(12, _info(saida, [1, 66, total])))
        return _int(1, 8) + _bloco(8, _int(2, 12)) + _bloco(7, grafo)


def construir(lado, arquivo=PESOS):
    if lado not in (320, 384, 448, 512, 640, *PERFIS_TELA):
        raise ValueError("Tamanho de entrada inválido")
    if not arquivo.is_file() or arquivo.stat().st_size != BYTES:
        raise FileNotFoundError(f"Falta {NOME} ou o tamanho está incorreto. Execute instalar.bat.")
    with ZipFile(BytesIO(validar(arquivo.read_bytes()))) as dados:
        return _Grafo(dados, lado).exportar()
