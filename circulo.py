"""Coordenadas da imagem original, seleção por ID e animação da prévia."""
from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from math import exp, hypot, isfinite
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
        return (self.id is not None and self.id >= 0
                and 0 <= x1 < x2 <= area.largura and 0 <= y1 < y2 <= area.altura
                and isfinite(self.confianca) and 0 <= self.confianca <= 1)

    def primeiro_plano(self, area: Area):
        # Heurística para o avatar em terceira pessoa.
        x1, y1, x2, y2 = self.caixa
        return (x2-x1 > area.largura * .11
                and abs(self.ponto[0] - area.largura / 2) < area.largura * .22
                and y2 > area.altura * .88 and y1 > area.altura * .18)

    def contem(self, x, y):
        x1, y1, x2, y2 = self.caixa
        return x1 <= x <= x2 and y1 <= y <= y2


class Selecao:
    """Mantém só o ID, nunca uma posição antiga. Revalida em cada quadro e ajuste."""

    def __init__(self):
        self.visiveis: list[Deteccao] = []
        self.marcados: set[int] = set()
        self.id_atual = None

    def atualizar(self, deteccoes, area: Area, ignorar_avatar=True):
        contagem = Counter(d.id for d in deteccoes)
        self.visiveis = [
            d for d in deteccoes
            if contagem[d.id] == 1 and d.valida(area)
            and not (ignorar_avatar and d.primeiro_plano(area))
        ]
        self.marcados.intersection_update(d.id for d in self.visiveis
                                          if d.equipe == "desconhecido")
        if not any(d.id == self.id_atual and self.elegivel(d, area) for d in self.visiveis):
            self.id_atual = None

    def marcar(self, x, y):
        candidatos = [d for d in self.visiveis if d.contem(x, y)]
        if len(candidatos) != 1 or candidatos[0].equipe != "desconhecido":
            return False
        return self._alternar_marca(candidatos[0].id)

    def candidato_f8(self, area: Area):
        """Exige uma escolha inequívoca. Nunca marca alguém fora do raio."""
        no_centro = [d for d in self.visiveis if d.contem(*area.centro)]
        if no_centro:
            if len(no_centro) != 1:
                return None
            pessoa = no_centro[0]
            if pessoa.equipe == "desconhecido" and area.contem(pessoa.ponto):
                return pessoa
            return None
        dentro = [d for d in self.visiveis if area.contem(d.ponto)]
        if len(dentro) == 1 and dentro[0].equipe == "desconhecido":
            return dentro[0]
        return None

    def marcar_no_circulo(self, area: Area):
        pessoa = self.candidato_f8(area)
        if pessoa is None:
            return False
        return self._alternar_marca(pessoa.id)

    def _alternar_marca(self, identidade):
        self.marcados.symmetric_difference_update([identidade])
        if self.id_atual == identidade:
            self.id_atual = None
        return True

    def inimigo(self, d):
        return d.equipe == "inimigo" or (d.equipe == "desconhecido" and d.id in self.marcados)

    def elegivel(self, d, area):
        return self.inimigo(d) and area.contem(d.ponto)

    def escolher(self, area: Area):
        def prioridade(d):
            return (d.id != self.id_atual, area.distancia(*d.ponto), -d.confianca, d.id)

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
        if self.id != alvo.id or self.ponto is None or not area.contem(self.ponto):
            self.id, self.ponto = alvo.id, area.centro
            self.instante = agora
        dt = max(0., agora - self.instante)
        peso = 1 - exp(-60 * velocidade * dt)
        self.ponto = tuple(a + (b-a)*peso for a, b in zip(self.ponto, alvo.ponto))
        self.instante = agora
        return self.ponto
