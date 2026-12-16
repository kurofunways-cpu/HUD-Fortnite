"""Área visível de uma janela do Windows e aro de referência sem receber cliques."""
from __future__ import annotations

import ctypes as ct
import sys
import tkinter as tk
from ctypes import wintypes as wt
from dataclasses import dataclass

from circulo import Area

WINDOWS = sys.platform == "win32"

if WINDOWS:
    win = ct.WinDLL("user32", use_last_error=True)
    win.GetForegroundWindow.restype = wt.HWND
    win.GetWindowTextW.argtypes = (wt.HWND, wt.LPWSTR, ct.c_int)
    win.GetClientRect.argtypes = (wt.HWND, ct.POINTER(wt.RECT))
    win.ClientToScreen.argtypes = (wt.HWND, ct.POINTER(wt.POINT))
    win.GetAncestor.argtypes = (wt.HWND, wt.UINT)
    win.GetAncestor.restype = wt.HWND
    win.GetWindowLongW.argtypes = (wt.HWND, ct.c_int)
    win.SetWindowLongW.argtypes = (wt.HWND, ct.c_int, wt.LONG)
    win.SetWindowPos.argtypes = (wt.HWND, wt.HWND, ct.c_int, ct.c_int, ct.c_int,
                                 ct.c_int, wt.UINT)


def definir_escala():
    """Chamado antes de Tk, para que captura e aro usem pixels físicos."""
    if WINDOWS:
        try:
            win.SetProcessDpiAwarenessContext(ct.c_void_p(-4))  # Per Monitor v2
        except AttributeError:
            win.SetProcessDPIAware()


@dataclass(frozen=True)
class Regiao:
    janela: int
    esquerda: int
    topo: int
    largura: int
    altura: int

    def captura(self):
        return dict(left=self.esquerda, top=self.topo, width=self.largura, height=self.altura)


def regiao_ativa():
    if not WINDOWS:
        return None
    hwnd = win.GetForegroundWindow()
    titulo = ct.create_unicode_buffer(512)
    if not hwnd or not win.GetWindowTextW(hwnd, titulo, len(titulo)):
        return None
    if titulo.value.strip().casefold() != "fortnite":
        return None
    rect, origem = wt.RECT(), wt.POINT()
    if not (win.GetClientRect(hwnd, ct.byref(rect)) and win.ClientToScreen(hwnd, ct.byref(origem))):
        return None
    if rect.right < 2 or rect.bottom < 2:
        return None
    return Regiao(hwnd, origem.x, origem.y, rect.right, rect.bottom)


class Aro:
    """Somente a janela do próprio HUD recebe os estilos de transparência."""

    def __init__(self, raiz):
        self.raiz = raiz
        self.janela = None
        self.ultimo = None

    def _criar(self):
        chave = "#010203"
        janela = self.janela = tk.Toplevel(self.raiz)
        janela.withdraw()
        janela.overrideredirect(True)
        janela.configure(bg=chave)
        janela.attributes("-transparentcolor", chave)
        janela.attributes("-topmost", True)
        self.canvas = tk.Canvas(janela, highlightthickness=0, bd=0, bg=chave)
        self.canvas.pack(expand=True, fill="both")
        janela.update_idletasks()
        hwnd = win.GetAncestor(janela.winfo_id(), 2)  # GA_ROOT
        if not hwnd:
            raise OSError("Janela do aro indisponível.")
        # WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW
        estilo = win.GetWindowLongW(hwnd, -20) | 0x80000 | 0x20 | 0x08000000 | 0x80
        ct.set_last_error(0)
        if not win.SetWindowLongW(hwnd, -20, estilo) and ct.get_last_error():
            raise ct.WinError(ct.get_last_error())

    def ocultar(self):
        if self.janela is not None and self.ultimo is not None:
            self.janela.withdraw()
        self.ultimo = None

    def mostrar(self, regiao, percentual, selecionado, situacao):
        dados = (regiao, percentual, selecionado, situacao)
        if self.ultimo == dados:
            return
        if self.janela is None:
            try:
                self._criar()
            except (OSError, tk.TclError):
                if self.janela is not None:
                    self.janela.destroy()
                    self.janela = None
                raise
        w, h = regiao.largura, regiao.altura
        area = Area(w, h, percentual)
        cx, cy = area.centro
        r = area.raio
        c = self.canvas
        legenda = f"{round(r)} px    •    {situacao}"
        if self.ultimo is not None and self.ultimo[:3] == dados[:3]:
            # Quando só a distância muda, não redesenhe o círculo inteiro.
            c.itemconfigure("legenda", text=legenda)
            self.ultimo = dados
            return
        c.delete("all")
        cor = "#ffda79" if selecionado else "#57e7c2"
        for tinta, largura in (("#101925", 4), (cor, 2)):
            c.create_oval(cx-r, cy-r, cx+r, cy+r, outline=tinta, width=largura)
        y = max(11, cy-r-15)
        for deslocamento, tinta in ((1, "#101925"), (0, cor)):
            c.create_text(cx, y+deslocamento, text=legenda, fill=tinta, tags=("legenda",),
                          font=("Segoe UI", 9, "bold"))
        if self.ultimo is None or self.ultimo[0] != regiao:
            self.ultimo = dados
            self.janela.geometry(f"{w}x{h}+0+0")
            self.janela.deiconify()
            self.janela.update_idletasks()
            hwnd = win.GetAncestor(self.janela.winfo_id(), 2)
            # SetWindowPos aceita coordenadas negativas de monitores à esquerda.
            if not win.SetWindowPos(hwnd, -1, regiao.esquerda, regiao.topo, w, h, 0x10):
                self.ocultar()
                raise ct.WinError(ct.get_last_error())
        self.ultimo = dados


def teclas_ativas():
    if not WINDOWS:
        return set()
    codigos = {"esc": 0x1B, "p": 0x50, "f6": 0x75, "f7": 0x76}
    return {nome for nome, codigo in codigos.items() if win.GetAsyncKeyState(codigo) & 0x8000}
