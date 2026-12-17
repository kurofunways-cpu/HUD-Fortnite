"""Controlador relativo de mouse para Windows, sem injeção/leitura de memória.

O chamador deve verificar o foco antes de solicitar qualquer movimento.
"""
from __future__ import annotations
import ctypes
import sys
from ctypes import wintypes
from math import hypot


def calcular_passo(erro_x: float, erro_y: float, ganho: float = 0.14,
                   limite: int = 38, zona_morta: float = 13.0) -> tuple[int, int]:
    def eixo(valor):
        if abs(valor) <= zona_morta:
            return 0
        passo = max(-limite, min(limite, valor * ganho))
        return int(round(passo)) or (1 if valor > 0 else -1)
    return eixo(erro_x), eixo(erro_y)


class _Eixo:
    """Aumenta a correção só enquanto persiste o desvio no mesmo sentido."""

    def __init__(self):
        self.anterior = 0.
        self.reforco = 0.
        self.amortecer_ate = 0.

    def passo(self, erro, ganho, fracao, dt, instante, tolerancia):
        anterior, self.anterior = self.anterior, erro
        if abs(erro) <= tolerancia:
            self.reforco = 0.
            return 0
        if erro * anterior < 0:
            self.amortecer_ate = instante + max(.1, 4 * dt)
            self.reforco = 0.
        magnitude = abs(erro)
        tendencia = 0.
        if instante < self.amortecer_ate:
            fracao = min(fracao, .31)
        elif erro * anterior > 0:
            # O quadro pode ainda não refletir os últimos comandos. A variação
            # do erro freia a aproximação e reage a um afastamento já no
            # segundo quadro, mesmo durante o movimento manual.
            escala = ganho / .40
            teto = .32 * escala**.65 + max(0., dt - 1/30) * .27 * 30
            fracao = min(fracao, teto)
            delta = magnitude - abs(anterior)
            tendencia = .40 * max(-magnitude, min(magnitude, delta))
            # Integral com decaimento e limite proporcional ao erro restante.
            # Ao aproximar ou inverter, não carregar a força acumulada.
            self.reforco = min((.96 - fracao) * magnitude,
                               .97 * self.reforco + .05 * magnitude * escala)

        limite = max(60, min(144, dt * 3600)) if anterior else 60
        minimo = magnitude * min(fracao, .18)
        resposta = magnitude * fracao + self.reforco + tendencia
        valor = max(1, round(min(limite, max(minimo, resposta))))
        return valor if erro > 0 else -valor


class Acompanhamento:
    """Normaliza a resposta no tempo e mede o erro visual após os comandos."""

    def __init__(self):
        self.limpar()

    def limpar(self):
        self.x, self.y = _Eixo(), _Eixo()
        self.identidade = None
        self.anterior = None
        self.inicio = None
        self.referencia = None
        self.sem_progresso = False
        self.recusado = False
        self.centralizado = False

    def passo(self, alvo, area, instante, ganho):
        x, y = alvo.ponto
        cx, cy = area.centro
        erro_x, erro_y = x-cx, y-cy
        distancia = hypot(erro_x, erro_y)
        mesmo = (alvo.id is not None and alvo.id == self.identidade
                 and self.anterior is not None and 0 < instante - self.anterior <= .3)
        if not mesmo:
            self.limpar()
        intervalo = instante - self.anterior if mesmo else 1/30
        self.identidade, self.anterior = alvo.id, instante

        # O ganho é uma fração do erro a 60 Hz. Limite a compensação de
        # intervalos longos para não transformar uma pausa em um salto.
        fracao = min(.75, 1 - (1 - ganho) ** min(4., intervalo * 60))
        # Aproxime até um pixel. Depois aceite dois para absorver pequenas
        # oscilações na medida sem ficar alternando a direção do movimento.
        tolerancia = 2 if self.centralizado else 1
        if self.recusado or intervalo > .10:
            self.x, self.y = _Eixo(), _Eixo()
        passo = (self.x.passo(erro_x, ganho, fracao, intervalo, instante, tolerancia),
                 self.y.passo(erro_y, ganho, fracao, intervalo, instante, tolerancia))
        self.centralizado = passo == (0, 0)
        # Uma pequena diferença estável é normal ao seguir uma pessoa em movimento.
        if distancia <= 10:
            self.inicio = self.referencia = None
        elif self.recusado or self.inicio is None or distancia < self.referencia - 2:
            self.inicio, self.referencia = instante, distancia
        else:
            # Depois de se afastar, voltar a aproximar conta como progresso
            # mesmo antes de atingir o mínimo de vários segundos atrás.
            self.referencia = max(self.referencia, distancia)
        self.sem_progresso = self.inicio is not None and instante - self.inicio >= .6
        self.recusado = False
        return passo


def mover_relativo(dx: int, dy: int) -> bool:
    if sys.platform != 'win32':
        return False
    if dx == 0 and dy == 0:
        return True
    # Estrutura INPUT para SendInput, ABI Windows x86 / x64.
    ULONG_PTR = ctypes.c_uint64 if ctypes.sizeof(ctypes.c_void_p) == 8 else ctypes.c_uint32
    class MOUSEINPUT(ctypes.Structure):
        _fields_ = [('dx', wintypes.LONG), ('dy', wintypes.LONG),
                    ('mouseData', wintypes.DWORD), ('dwFlags', wintypes.DWORD),
                    ('time', wintypes.DWORD), ('dwExtraInfo', ULONG_PTR)]
    class KEYBDINPUT(ctypes.Structure):
        _fields_ = [('wVk', wintypes.WORD), ('wScan', wintypes.WORD),
                    ('dwFlags', wintypes.DWORD), ('time', wintypes.DWORD),
                    ('dwExtraInfo', ULONG_PTR)]
    class HARDWAREINPUT(ctypes.Structure):
        _fields_ = [('uMsg', wintypes.DWORD), ('wParamL', wintypes.WORD),
                    ('wParamH', wintypes.WORD)]
    class INPUTUNION(ctypes.Union):
        _fields_ = [('mi', MOUSEINPUT), ('ki', KEYBDINPUT), ('hi', HARDWAREINPUT)]
    class INPUT(ctypes.Structure):
        _fields_ = [('type', wintypes.DWORD), ('data', INPUTUNION)]
    event = INPUT(type=0, data=INPUTUNION(mi=MOUSEINPUT(dx=dx, dy=dy,
                         mouseData=0, dwFlags=0x0001, time=0, dwExtraInfo=0)))
    send_input = ctypes.windll.user32.SendInput
    send_input.argtypes = [wintypes.UINT, ctypes.POINTER(INPUT), ctypes.c_int]
    send_input.restype = wintypes.UINT
    return send_input(1, ctypes.byref(event), ctypes.sizeof(INPUT)) == 1
