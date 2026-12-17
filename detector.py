"""Detecção de jogadores com ONNX Runtime. Coordenadas sempre na imagem original."""
from __future__ import annotations

import math
import os
import time
from dataclasses import replace
from functools import lru_cache
from threading import Lock

import numpy as np

from circulo import Deteccao
from modelo import PERFIS_TELA, TELA, construir, dimensoes


def preparar(imagem, lado, recorte=None):
    """Preserva a proporção e retorna a transformação inversa, incluindo arredondamentos."""
    import cv2
    h, w = imagem.shape[:2]
    x, y, fim_x, fim_y = recorte or (0, 0, w, h)
    w, h = fim_x-x, fim_y-y
    tw, th = dimensoes(lado)
    escala = min(tw/w, th/h)
    largura, altura = max(1, round(w*escala)), max(1, round(h*escala))
    l, t = (tw-largura)//2, (th-altura)//2
    tela = np.full((th, tw, 3), 114, dtype=np.uint8)
    tela[t:t+altura, l:l+largura] = cv2.resize(
        imagem[y:fim_y, x:fim_x], (largura, altura), interpolation=cv2.INTER_LINEAR)
    rgb = np.ascontiguousarray(tela[:, :, ::-1].transpose(2, 0, 1)[None], dtype=np.float32)
    rgb *= 1/255
    return rgb, (x, y, w, h, l, t, w/largura, h/altura)


def grade(lado):
    w, h = dimensoes(lado)
    niveis = []
    for passo in (8, 16, 32):
        y, x = np.indices((h//passo, w//passo), dtype=np.float32)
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
        if any(iou(d.caixa, caixa) > .5 or parcial(caixa, d.caixa) for d in candidatos):
            continue
        confianca = 1/(1+math.exp(-float(scores[indice])))
        candidatos.append(Deteccao(None, tuple(caixa), confianca))
        if len(candidatos) >= 30:
            break
    return candidatos


def detalhe(w, h):
    """Janela adicional para jogadores pequenos, sem substituir a imagem inteira."""
    dx, dy = max(1, round(w*.125)), max(1, round(h*.125))
    return max(0, w//2-dx), max(0, h//2-dy), min(w, w//2+dx), min(h, h//2+dy)


def parcial(caixa, inteira):
    """Descarta um segundo tronco com o mesmo topo de um corpo mais confiável."""
    l, t, r, b = caixa
    x, y, u, v = inteira
    return (x <= l and r <= u and abs(t-y) <= .05*(v-y)
            and .45 <= (b-t)/(v-y) <= .85 and abs(l+r-x-u) < .35*(u-x))


def combinar(tela, ampliadas, recorte):
    """Elimina duplicatas e rejeita corpos truncados pela borda interna do recorte."""
    x1, y1, x2, y2 = recorte
    candidatas = list(tela)
    for d in ampliadas:
        l, t, r, b = d.caixa
        if l > x1+2 and t > y1+2 and r < x2-2 and b < y2-2:
            candidatas.append(d)
    saida = []
    for d in sorted(candidatas, key=lambda caixa: -caixa.confianca):
        if not any(iou(d.caixa, outra.caixa) > .40 or parcial(d.caixa, outra.caixa)
                   for outra in saida):
            saida.append(d)
    return saida


class Identidades:
    """Associa caixas fortes primeiro. Uma caixa fraca só continua um ID recente."""

    def __init__(self):
        self.anteriores = {}
        self.proximo = 1

    def atualizar(self, caixas, agora, visuais=()):
        # Um giro da câmera pode deslocar uma caixa para longe da posição da
        # última inferência. A correlação mede esse deslocamento no quadro atual.
        # Ela só auxilia a associação e nunca produz uma caixa de saída sozinha.
        medidas = {d.id: d for d in visuais if d.id in self.anteriores}
        self.anteriores = {i: (d, t) for i, (d, t) in self.anteriores.items()
                           if 0 <= agora-t <= (.45 if i in medidas else .28)}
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


_trava = Lock()


@lru_cache(maxsize=3)
def _abrir(lado):
    """Só a rede é compartilhada. Cada fonte tem seus próprios IDs."""
    import onnxruntime as ort
    opcoes = ort.SessionOptions()
    opcoes.intra_op_num_threads = min(3, os.cpu_count() or 1)
    opcoes.add_session_config_entry("session.intra_op.allow_spinning", "0")
    return ort.InferenceSession(construir(lado), sess_options=opcoes,
                                providers=["CPUExecutionProvider"])


class Detector:
    def __init__(self, lado=TELA):
        self._configurar(lado)
        self.ids = Identidades()
        self.contexto = None
        self.tamanho = None

    def _configurar(self, lado):
        with _trava:
            self.sessao = _abrir(lado)
        self.lado = lado
        self.ancoras = grade(lado)
        self.lentas = self.rapidas = 0

    def ajustar(self, atraso):
        """Após enviar o resultado ao vivo, ajuste o custo do próximo quadro."""
        if self.lado not in PERFIS_TELA:
            return
        indice = PERFIS_TELA.index(self.lado)
        self.lentas = self.lentas + 1 if atraso >= .145 else 0
        self.rapidas = self.rapidas + 1 if atraso < .055 else 0
        if atraso >= .38:
            novo = len(PERFIS_TELA)-1
        elif atraso >= .24 or self.lentas >= 2:
            novo = min(indice+1, len(PERFIS_TELA)-1)
        elif self.rapidas >= 40:
            novo = max(0, indice-1)
        else:
            return
        if novo != indice:
            self._configurar(PERFIS_TELA[novo])

    def _inferir(self, imagem, limite, recorte=None):
        entrada, transformacao = preparar(imagem, self.lado, recorte)
        bruto = self.sessao.run(None, {"images": entrada})[0]
        return decodificar(bruto, self.ancoras, transformacao, limite)

    def __call__(self, imagem, limite, instante, contexto=None, visuais=()):
        h, w = imagem.shape[:2]
        if contexto is not self.contexto or self.tamanho != (w, h):
            self.ids = Identidades()
            self.contexto, self.tamanho = contexto, (w, h)
            self.ultimo_detalhe = None
        inicio = time.perf_counter()
        caixas = self._inferir(imagem, limite)
        # A segunda passagem compartilha o instante da primeira. Evite reter
        # o quadro em CPUs lentas ou se o centro já estiver bem resolvido.
        definido = any(d.confianca >= .45 and d.caixa[3]-d.caixa[1] >= .15*h
                       and math.dist(d.ponto, (w/2, h/2)) < .16*min(w, h) for d in caixas)
        if not definido:
            custo = time.perf_counter() - inicio
            # Nos perfis reduzidos também procurar jogadores pequenos quando
            # há folga. Mantenha uma análise completa entre buscas de detalhe.
            ocasional = (self.ultimo_detalhe is not None
                         and instante - self.ultimo_detalhe >= .18 and custo < .065)
            if contexto is None or (self.lado == TELA and custo < .080) or ocasional:
                recorte = detalhe(w, h)
                caixas = combinar(caixas, self._inferir(imagem, limite, recorte), recorte)
                self.ultimo_detalhe = instante
            elif self.ultimo_detalhe is None:
                self.ultimo_detalhe = instante
        return self.ids.atualizar(caixas, instante, visuais)


if __name__ == "__main__":
    from modelo import instalar
    instalar()
    for largura, altura in PERFIS_TELA:
        rede = Detector((largura, altura))
        rede._inferir(np.zeros((altura, largura, 3), dtype=np.uint8), .25)
        print(f"SunXDS {largura}x{altura} e ONNX Runtime verificados em CPU.")
