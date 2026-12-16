"""Detecção de jogadores com ONNX Runtime. Coordenadas sempre na imagem original."""
from __future__ import annotations

import math
import os
from dataclasses import replace

import numpy as np

from circulo import Deteccao
from modelo import construir


def preparar(imagem, lado, recorte=None):
    """Preserva a proporção e retorna a transformação inversa, incluindo arredondamentos."""
    import cv2
    h, w = imagem.shape[:2]
    x, y, fim_x, fim_y = recorte or (0, 0, w, h)
    w, h = fim_x-x, fim_y-y
    escala = lado/max(w, h)
    largura, altura = max(1, round(w*escala)), max(1, round(h*escala))
    l, t = (lado-largura)//2, (lado-altura)//2
    tela = np.full((lado, lado, 3), 114, dtype=np.uint8)
    tela[t:t+altura, l:l+largura] = cv2.resize(
        imagem[y:fim_y, x:fim_x], (largura, altura), interpolation=cv2.INTER_LINEAR)
    rgb = np.ascontiguousarray(tela[:, :, ::-1].transpose(2, 0, 1)[None], dtype=np.float32)
    rgb *= 1/255
    return rgb, (x, y, w, h, l, t, w/largura, h/altura)


def grade(lado):
    niveis = []
    for passo in (8, 16, 32):
        n = lado//passo
        y, x = np.indices((n, n), dtype=np.float32)
        niveis.append(np.stack((x+.5, y+.5, np.full_like(x, passo))).reshape(3, -1))
    return np.concatenate(niveis, axis=1)


def iou(a, b):
    x, y, r, s = a
    l, t, u, v = b
    comum = max(0, min(r, u)-max(x, l)) * max(0, min(s, v)-max(y, t))
    return comum / max(1e-8, (r-x)*(s-y)+(u-l)*(v-t)-comum)


def decodificar(bruto, ancoras, transformacao, minimo):
    """DFL de 16 intervalos por borda. A segunda classe nunca cria outro jogador."""
    saida = bruto[0]
    scores = saida[64]
    indices = np.flatnonzero((scores >= math.log(minimo/(1-minimo))) &
                             (scores > saida[65]) & np.isfinite(scores))
    if not indices.size:
        return []
    indices = indices[np.argsort(-scores[indices], kind="stable")[:300]]
    logits = saida[:64, indices].reshape(4, 16, -1)
    valores = np.exp(logits - logits.max(axis=1, keepdims=True))
    bins = np.arange(16, dtype=np.float32)[None, :, None]
    l, t, r, b = (valores*bins).sum(axis=1) / valores.sum(axis=1)
    x, y, passo = ancoras[:, indices]
    ox, oy, w, h, px, py, sx, sy = transformacao

    def horizontal(v):
        return ox + np.clip((v*passo-px)*sx, 0, w)

    def vertical(v):
        return oy + np.clip((v*passo-py)*sy, 0, h)

    caixas = np.stack([horizontal(x-l), vertical(y-t), horizontal(x+r), vertical(y+b)], axis=1)
    candidatos = []
    for indice, caixa in zip(indices, caixas.tolist()):
        if not (caixa[0] < caixa[2] and caixa[1] < caixa[3]):
            continue
        if any(iou(d.caixa, caixa) > .5 for d in candidatos):
            continue
        confianca = 1/(1+math.exp(-float(scores[indice])))
        candidatos.append(Deteccao(None, tuple(caixa), confianca))
        if len(candidatos) >= 30:
            break
    return candidatos


def centro(w, h):
    # Um quadrado preserva todos os raios permitidos e evita reduzir a tela
    # ultralarga inteira a uma faixa de poucos pixels úteis.
    lado = min(w, h)
    x, y = (w-lado)//2, (h-lado)//2
    return x, y, x+lado, y+lado


class Identidades:
    """Associa caixas fortes primeiro. Uma caixa fraca só continua um ID recente."""

    def __init__(self):
        self.anteriores = {}
        self.proximo = 1

    def atualizar(self, caixas, agora, visuais=()):
        self.anteriores = {i: (d, t) for i, (d, t) in self.anteriores.items()
                           if 0 <= agora-t <= .28}
        # Um giro da câmera pode deslocar uma caixa para longe da posição da
        # última inferência. A correlação mede esse deslocamento no quadro atual.
        # Ela só auxilia a associação e nunca produz uma caixa de saída sozinha.
        medidas = {d.id: d for d in visuais if d.id in self.anteriores}
        livres = set(self.anteriores)
        saida = []
        for forte in (True, False):
            lote = [d for d in caixas if (d.confianca >= .25) == forte]
            pares = []
            for n, d in enumerate(lote):
                altura = d.caixa[3]-d.caixa[1]
                for i in livres:
                    ant, t = self.anteriores[i]
                    ant = medidas.get(i, ant)
                    h = ant.caixa[3]-ant.caixa[1]
                    if ant.equipe != d.equipe or not .55 <= altura/h <= 1.8:
                        continue
                    sobreposicao = iou(d.caixa, ant.caixa)
                    distancia = math.dist(d.ponto, ant.ponto)/max(h, altura)
                    if sobreposicao >= (.12 if forte else .32) or (forte and distancia < .55):
                        pares.append((distancia-sobreposicao+(agora-t), i, n))
            ligados = {}
            for _, i, n in sorted(pares):
                if i in livres and n not in ligados:
                    ligados[n] = i
                    livres.remove(i)
            for n, d in enumerate(lote):
                i = ligados.get(n)
                if i is None:
                    if not forte:
                        continue
                    i = self.proximo
                    self.proximo += 1
                atual = replace(d, id=i)
                self.anteriores[i] = atual, agora
                saida.append(atual)
        return saida


class Detector:
    def __init__(self, lado=320):
        import onnxruntime as ort
        opcoes = ort.SessionOptions()
        opcoes.intra_op_num_threads = min(3, os.cpu_count() or 1)
        self.sessao = ort.InferenceSession(construir(lado), sess_options=opcoes,
                                           providers=["CPUExecutionProvider"])
        self.lado = lado
        self.ancoras = grade(lado)
        self.ids = Identidades()
        self.contexto = None
        self.tamanho = None

    def __call__(self, imagem, limite, instante, contexto=None, visuais=()):
        h, w = imagem.shape[:2]
        if contexto is not self.contexto or self.tamanho != (w, h):
            self.ids = Identidades()
            self.contexto, self.tamanho = contexto, (w, h)
        entrada, transformacao = preparar(imagem, self.lado, centro(w, h))
        bruto = self.sessao.run(None, {"images": entrada})[0]
        caixas = decodificar(bruto, self.ancoras, transformacao, limite)
        return self.ids.atualizar(caixas, instante, visuais)


if __name__ == "__main__":
    from modelo import instalar
    instalar()
    detector = Detector()
    detector(np.zeros((320, 320, 3), dtype=np.uint8), .25, 0)
    print("SunXDS e ONNX Runtime verificados em CPU.")
