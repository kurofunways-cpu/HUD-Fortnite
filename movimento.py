"""Controlador relativo de mouse para Windows, sem injeção/leitura de memória.

O chamador deve verificar o foco antes de solicitar qualquer movimento.
"""
from __future__ import annotations
import ctypes
import sys
import time
from collections import deque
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


# Movimentos gerados pelo próprio HUD não podem voltar como movimento da mão.
_MARCA_HUD = 0x48554431
_WM_INPUT, _RID_INPUT = 0x00FF, 0x10000003
_INPUTSINK, _REMOVE = 0x100, 1


class _Dispositivo(ctypes.Structure):
    _fields_ = [('pagina', ctypes.c_ushort), ('uso', ctypes.c_ushort),
                ('opcoes', ctypes.c_uint32), ('janela', ctypes.c_void_p)]


class _Cabecalho(ctypes.Structure):
    _fields_ = [('tipo', ctypes.c_uint32), ('tamanho', ctypes.c_uint32),
                ('dispositivo', ctypes.c_void_p), ('parametro', ctypes.c_size_t)]


class _PacoteMouse(ctypes.Structure):
    # RAWINPUTHEADER seguido de RAWMOUSE. A união de botões ocupa um DWORD.
    _fields_ = [('cabecalho', _Cabecalho), ('flags', ctypes.c_ushort),
                ('botoes', ctypes.c_uint32), ('brutos', ctypes.c_uint32),
                ('dx', ctypes.c_int32), ('dy', ctypes.c_int32), ('extra', ctypes.c_uint32)]


if sys.platform == 'win32':
    _user = ctypes.WinDLL("user32")
    _com = ctypes.WinDLL("comctl32")
    _tick = ctypes.WinDLL("kernel32").GetTickCount
    _tick.restype = ctypes.c_uint32
    _args = (wintypes.HWND, wintypes.UINT, ctypes.c_size_t, ctypes.c_ssize_t)
    _Procedimento = ctypes.WINFUNCTYPE(ctypes.c_ssize_t, *_args, ctypes.c_size_t, ctypes.c_size_t)
    _com.SetWindowSubclass.argtypes = (wintypes.HWND, _Procedimento, ctypes.c_size_t, ctypes.c_size_t)
    _com.RemoveWindowSubclass.argtypes = (wintypes.HWND, _Procedimento, ctypes.c_size_t)
    _com.DefSubclassProc.argtypes = _args
    _com.DefSubclassProc.restype = ctypes.c_ssize_t
    _user.RegisterRawInputDevices.argtypes = (ctypes.POINTER(_Dispositivo), wintypes.UINT, wintypes.UINT)
    _user.GetRawInputData.argtypes = (wintypes.HANDLE, wintypes.UINT, ctypes.c_void_p,
                                      ctypes.POINTER(wintypes.UINT), wintypes.UINT)
    _user.GetRawInputData.restype = wintypes.UINT


class MouseManual:
    """Lê só deslocamentos relativos na própria janela do Tk, na thread da interface."""

    def __init__(self):
        self.janela = None
        self.falha = False
        self._procedimento = None
        self._pendentes = deque(maxlen=256)
        self.ultimo = None

    def abrir(self, janela):
        if self.janela is not None or self.falha:
            return
        if sys.platform != 'win32':
            self.falha = True
            return
        if self._procedimento is None:
            self._procedimento = _Procedimento(self._mensagem)
        if not _com.SetWindowSubclass(janela, self._procedimento, 1, 0):
            self.falha = True
            return
        # A janela do HUD está em segundo plano durante a captura. Não alterar
        # a entrega normal do mouse a nenhum aplicativo.
        dispositivo = _Dispositivo(1, 2, _INPUTSINK, janela)
        if not _user.RegisterRawInputDevices(ctypes.byref(dispositivo), 1, ctypes.sizeof(dispositivo)):
            _com.RemoveWindowSubclass(janela, self._procedimento, 1)
            self.falha = True
            return
        self.janela = janela

    def fechar(self):
        if self.janela is not None:
            dispositivo = _Dispositivo(1, 2, _REMOVE, None)
            _user.RegisterRawInputDevices(ctypes.byref(dispositivo), 1, ctypes.sizeof(dispositivo))
            _com.RemoveWindowSubclass(self.janela, self._procedimento, 1)
            self.janela = None
        self.falha = False
        self.limpar()

    def _mensagem(self, janela, msg, wparam, lparam, codigo, dados):
        if msg == _WM_INPUT and janela == self.janela and not self.falha:
            try:
                pacote = _PacoteMouse()
                tamanho = wintypes.UINT(ctypes.sizeof(pacote))
                lidos = _user.GetRawInputData(lparam, _RID_INPUT, ctypes.byref(pacote),
                                              ctypes.byref(tamanho), ctypes.sizeof(_Cabecalho))
                if lidos == 0xFFFFFFFF:
                    self.falha = True
                    self.limpar()
                elif lidos == ctypes.sizeof(pacote):
                    # Descartar mensagens antigas após uma interrupção da interface.
                    idade = (_tick() - _user.GetMessageTime()) & 0xFFFFFFFF
                    if idade <= 32:
                        self.receber(pacote, time.perf_counter() - idade / 1000)
            except (OSError, ValueError, ctypes.ArgumentError):
                self.falha = True
                self.limpar()
        return _com.DefSubclassProc(janela, msg, wparam, lparam)

    def receber(self, pacote, instante):
        if (pacote.cabecalho.tipo != 0 or not pacote.cabecalho.dispositivo
                or pacote.flags & 1 or pacote.extra == _MARCA_HUD
                or not (pacote.dx or pacote.dy)):
            return
        self._pendentes.append((instante, pacote.dx, pacote.dy))

    def limpar(self):
        self._pendentes.clear()
        self.ultimo = None

    def consumir(self, captura, agora):
        # A imagem já contém o movimento anterior à captura. Consumir cada
        # deslocamento novo uma única vez, mesmo com vários ciclos sem imagem.
        dx = dy = 0
        while self._pendentes:
            instante, x, y = self._pendentes.popleft()
            if captura < instante and 0 <= agora - instante <= .032:
                dx += x
                dy += y
                self.ultimo = agora
        return dx, dy

    def ajustar(self, passo, captura, agora):
        # O passo visual já está em unidades de mouse. Descontar a parcela
        # que a mão acabou de fornecer, inclusive quando o passo era zero.
        def eixo(visual, manual):
            desconto = max(-60, min(60, manual))
            return max(-144, min(144, visual - desconto))
        dx, dy = self.consumir(captura, agora)
        return eixo(passo[0], dx), eixo(passo[1], dy)


if sys.platform == 'win32':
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


def mover_relativo(dx: int, dy: int) -> bool:
    if sys.platform != 'win32':
        return False
    if dx == 0 and dy == 0:
        return True
    event = INPUT(type=0, data=INPUTUNION(mi=MOUSEINPUT(dx=dx, dy=dy,
                         mouseData=0, dwFlags=0x0001, time=0, dwExtraInfo=_MARCA_HUD)))
    send_input = ctypes.windll.user32.SendInput
    send_input.argtypes = [wintypes.UINT, ctypes.POINTER(INPUT), ctypes.c_int]
    send_input.restype = wintypes.UINT
    return send_input(1, ctypes.byref(event), ctypes.sizeof(INPUT)) == 1
