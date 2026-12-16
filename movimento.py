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


class Acompanhamento:
    """Normaliza a resposta no tempo e mede o erro visual após os comandos."""

    def __init__(self):
        self.limpar()

    def limpar(self):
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
        passo = calcular_passo(erro_x, erro_y, ganho=fracao, limite=60, zona_morta=tolerancia)
        self.centralizado = passo == (0, 0)
        # Uma pequena diferença estável é normal ao seguir uma pessoa em movimento.
        if distancia <= 10:
            self.inicio = self.referencia = None
        elif self.recusado or self.inicio is None or distancia < self.referencia - 2:
            self.inicio, self.referencia = instante, distancia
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
