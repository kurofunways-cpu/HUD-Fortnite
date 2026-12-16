"""Geometria e seleção da V9. Não depende da câmera, do Tk ou do modelo."""
from __future__ import annotations

from dataclasses import dataclass
from math import hypot, isfinite
from typing import Literal

MINIMO, PADRAO, MAXIMO = 4, 22, 48
Equipe = Literal["inimigo", "aliado", "desconhecido"]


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
    equipe: Equipe = "desconhecido"

    @property
    def ponto(self):
        x1, y1, x2, y2 = self.caixa
        return (x1 + x2) / 2, (y1 + y2) / 2

    def valida(self, area: Area):
        x1, y1, x2, y2 = self.caixa
        return (self.id is not None and 0 <= x1 < x2 <= area.largura
                and 0 <= y1 < y2 <= area.altura and isfinite(self.confianca))

    def primeiro_plano(self, area: Area):
        # Mesma heurística da V8 para o avatar em terceira pessoa.
        x1, y1, x2, y2 = self.caixa
        return (x2-x1 > area.largura * .11
                and abs(self.ponto[0] - area.largura / 2) < area.largura * .22
                and y2 > area.altura * .88 and y1 > area.altura * .18)

    def contem(self, x, y):
        x1, y1, x2, y2 = self.caixa
        return x1 <= x <= x2 and y1 <= y <= y2


class Selecao:
    """IDs manuais só valem enquanto o rastreador os confirma sem interrupções."""

    def __init__(self):
        self.visiveis = []
        self.marcados = set()

    def atualizar(self, deteccoes, area: Area, ignorar_avatar=True):
        self.visiveis = [d for d in deteccoes if d.valida(area)
                         and not (ignorar_avatar and d.primeiro_plano(area))]
        self.marcados.intersection_update(d.id for d in self.visiveis
                                          if d.equipe == "desconhecido")

    def marcar(self, x, y):
        candidatos = [d for d in self.visiveis if d.contem(x, y)]
        if len(candidatos) != 1 or candidatos[0].equipe != "desconhecido":
            return False
        self.marcados.symmetric_difference_update([candidatos[0].id])
        return True

    def inimigo(self, d):
        return d.equipe == "inimigo" or (d.equipe == "desconhecido" and d.id in self.marcados)

    def escolher(self, area: Area):
        candidatos = (d for d in self.visiveis if self.inimigo(d) and area.contem(d.ponto))
        return min(candidatos,
                   key=lambda d: (area.distancia(*d.ponto), -d.confianca, d.id),
                   default=None)
