"""Coordenadas da imagem original, seleção por ID e animação da prévia."""
from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from math import exp, hypot, isfinite
from typing import Literal

MINIMO, PADRAO, MAXIMO = 4, 22, 48
Equipe = Literal["inimigo", "aliado", "pessoa"]


def limitar(percentual: float) -> int:
    return max(MINIMO, min(MAXIMO, round(percentual)))


@dataclass(frozen=True)
class Area:
    largura: int
    altura: int
    percentual: int = PADRAO

    @property
    def centro(self):
        return self.largura / 2, self.altura / 2

    @property
    def lado(self):
        return min(self.largura, self.altura)

    @property
    def raio(self):
        return self.lado * limitar(self.percentual) / 100

    def distancia(self, x, y):
        cx, cy = self.centro
        return hypot(x - cx, y - cy)

    def contem(self, ponto):
        return self.distancia(*ponto) <= self.raio


@dataclass(frozen=True)
class Vista:
    """Uma única transformação para o vídeo, a borda, os cliques e as marcações."""
    area: Area
    largura: int
    altura: int

    @property
    def escala(self):
        return min(self.largura / self.area.largura, self.altura / self.area.altura)

    @property
    def raio(self):
        return self.escala * self.area.raio

    def projetar(self, x, y):
        cx, cy = self.area.centro
        return (self.largura / 2 + (x - cx) * self.escala,
                self.altura / 2 + (y - cy) * self.escala)

    def original(self, x, y):
        cx, cy = self.area.centro
        return (cx + (x - self.largura / 2) / self.escala,
                cy + (y - self.altura / 2) / self.escala)

    def na_borda(self, x, y):
        distancia = hypot(x - self.largura / 2, y - self.altura / 2)
        return abs(distancia - self.raio) <= min(9, self.raio / 2)

    def arrastar(self, x, y):
        distancia = hypot(x - self.largura / 2, y - self.altura / 2)
        return limitar(100 * distancia / (self.escala * self.area.lado))


@dataclass(frozen=True)
class Deteccao:
    id: int | None
    caixa: tuple[float, float, float, float]
    confianca: float = 1.0
    equipe: Equipe = "pessoa"

    @property
    def ponto(self):
        x1, y1, x2, y2 = self.caixa
        return (x1 + x2) / 2, (y1 + y2) / 2

    def valida(self, area: Area):
        x1, y1, x2, y2 = self.caixa
        return ((self.id is None or self.id >= 0)
                and 0 <= x1 < x2 <= area.largura and 0 <= y1 < y2 <= area.altura
                and isfinite(self.confianca) and 0 <= self.confianca <= 1)

    def primeiro_plano(self, area: Area):
        # O avatar no ombro esquerdo ocupa a base da janela. Um jogador
        # próximo pode ultrapassar 88% da altura sem tocar a base.
        x1, y1, x2, y2 = self.caixa
        w, h = area.largura, area.altura
        cx = self.ponto[0]
        if x2-x1 <= w*.11 or abs(cx-w/2) >= w*.22 or y1 <= h*.18 or y2 <= h*.88:
            return False
        return (cx < .45*w or y2-y1 >= .60*h or
                (y2 >= .97*h and x2-x1 >= .22*w))


class Selecao:
    """A posição sempre vem do quadro atual. Só um ID confirmado tem preferência."""

    def __init__(self):
        self.visiveis: list[Deteccao] = []
        self.id_atual = None

    def atualizar(self, deteccoes, area: Area, ignorar_avatar=True):
        contagem = Counter(d.id for d in deteccoes if d.id is not None)
        self.visiveis = [
            d for d in deteccoes
            if (d.id is None or contagem[d.id] == 1) and d.valida(area)
            and not (ignorar_avatar and d.primeiro_plano(area))
        ]
        if not any(d.id == self.id_atual and self.elegivel(d, area) for d in self.visiveis):
            self.id_atual = None

    @staticmethod
    def elegivel(d, area):
        # O detector genérico identifica pessoas, sem inferir a equipe.
        # O modelo de equipes usa exclusivamente as classes inimigo e aliado.
        return d.equipe in ("pessoa", "inimigo") and area.contem(d.ponto)

    def escolher(self, area: Area):
        def prioridade(d):
            manter = self.id_atual is not None and d.id == self.id_atual
            return (not manter, area.distancia(*d.ponto), -d.confianca,
                    d.id if d.id is not None else float("inf"))

        alvo = min((d for d in self.visiveis if self.elegivel(d, area)),
                   key=prioridade, default=None)
        self.id_atual = alvo.id if alvo else None
        return alvo


class MiraVisual:
    """A cruz na prévia só se desloca entre pontos do círculo para o mesmo ID."""

    def __init__(self):
        self.limpar()

    def limpar(self):
        self.id = self.ponto = None
        self.instante = 0.

    def atualizar(self, alvo, area: Area, agora, velocidade):
        if alvo is None or not area.contem(alvo.ponto):
            self.limpar()
            return None
        if alvo.id is None:
            self.limpar()
            return alvo.ponto
        if self.id != alvo.id or self.ponto is None or not area.contem(self.ponto):
            self.id, self.ponto = alvo.id, area.centro
            self.instante = agora
        dt = max(0., agora - self.instante)
        peso = 1 - exp(-60 * velocidade * dt)
        self.ponto = tuple(a + (b-a)*peso for a, b in zip(self.ponto, alvo.ponto))
        self.instante = agora
        return self.ponto
