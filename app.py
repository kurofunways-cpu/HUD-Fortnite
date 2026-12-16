"""HUD V9 — seleção circular por quadro, com demonstração local."""
from __future__ import annotations

import queue
import time
import tkinter as tk
from pathlib import Path
from tkinter import filedialog

from circulo import MAXIMO, MINIMO, PADRAO, Area, Selecao, Vista, limitar
from fontes import DEMO, MODELO_EQUIPES, Fonte, demonstracao
from movimento import calcular_passo, janela_fortnite_ativa, mover_relativo

FUNDO, PAINEL, BORDA = "#0b111c", "#141f30", "#2a3c53"
TEXTO, SUAVE, MENTA = "#eff5ff", "#adc0d9", "#57e7c2"
AZUL, ROSA, OURO = "#68bcff", "#ff788b", "#ffda79"
FONTE = "Segoe UI"
PREFERENCIA = Path.home() / ".hud-v9-raio"
VALIDADE_TELA = .45


def raio_salvo():
    try:
        return limitar(int(PREFERENCIA.read_text(encoding="utf-8")))
    except (ValueError, OSError):
        return PADRAO


class HUD:
    def __init__(self, root):
        self.root = root
        root.title("HUD V9  •  Seleção circular")
        root.configure(bg=FUNDO)
        root.geometry("1080x690")
        root.minsize(890, 620)
        self.modo = "demo"
        self.fonte = self.listener = None
        self.teclas = queue.SimpleQueue()
        self.selecao = Selecao()
        self.dimensoes = DEMO
        self.deteccoes = []
        self.imagem = self.foto = None
        self.ativo = True
        self.atrasado = False
        self.arrastando = False
        self.instante = self.ultima_mudanca = 0.
        self.tempo_demo = 0.
        self.anterior = self.inicio_contagem = time.monotonic()
        self.quadros = 0
        self.percentual = tk.IntVar(value=raio_salvo())
        self.ignorar = tk.BooleanVar(value=True)
        self.controle = tk.BooleanVar(value=False)
        self.ganho = tk.DoubleVar(value=.26)
        self.info = tk.StringVar()
        self.estado = tk.StringVar()
        self.medida = tk.StringVar()
        self.fps = tk.StringVar(value="— FPS")
        self._montar()
        self.percentual.trace_add("write", self._redimensionar)
        self.canvas.bind("<Configure>", lambda e: self._desenhar())
        self.canvas.bind("<ButtonPress-1>", self._pressionar)
        self.canvas.bind("<B1-Motion>", self._arrastar)
        self.canvas.bind("<ButtonRelease-1>", self._soltar)
        self.canvas.bind("<Motion>", self._cursor)
        self.canvas.bind("<MouseWheel>", self._roda)
        self.canvas.bind("<Button-4>", self._roda)
        self.canvas.bind("<Button-5>", self._roda)
        root.bind("<Escape>", lambda e: self._local("esc"))
        root.bind("<KeyPress-p>", lambda e: self._local("p"))
        root.bind("<KeyPress-P>", lambda e: self._local("p"))
        root.protocol("WM_DELETE_WINDOW", self.fechar)
        self._trocar("demo")
        root.after(16, self._ciclo)

    def _montar(self):
        def texto(pai, valor=None, cor=TEXTO, tamanho=10, peso="normal", **opcoes):
            return tk.Label(pai, text=valor or "", fg=cor, bg=pai["bg"], anchor="w",
                            font=(FONTE, tamanho, peso), **opcoes)

        def botao(pai, nome, acao):
            return tk.Button(pai, text=nome, command=acao, font=(FONTE, 10, "bold"),
                             fg=TEXTO, bg=BORDA, activebackground="#34516a",
                             activeforeground="white", bd=0, padx=13, pady=8,
                             relief="flat", cursor="hand2", highlightthickness=0)

        def opcao(pai, nome, variavel, comando):
            return tk.Checkbutton(pai, text=nome, variable=variavel, command=comando,
                                  selectcolor=FUNDO, fg=TEXTO, bg=PAINEL, anchor="w",
                                  activebackground=PAINEL, activeforeground=TEXTO,
                                  disabledforeground=SUAVE, font=(FONTE, 10))

        def escala(pai, var, minimo, maximo, passo):
            return tk.Scale(pai, from_=minimo, to=maximo, resolution=passo, variable=var,
                            orient="horizontal", showvalue=False, bd=0, sliderlength=18,
                            width=13, bg=MENTA, activebackground=TEXTO,
                            troughcolor=BORDA, highlightthickness=0)

        topo = tk.Frame(self.root, bg=FUNDO)
        topo.pack(fill="x", padx=20, pady=16)
        texto(topo, "HUD", MENTA, 18, "bold").pack(side="left")
        texto(topo, "  /  09", SUAVE, 14).pack(side="left", padx=(0, 24))
        self.botoes = {}
        for modo, nome in (("demo", "Demonstração"), ("video", "Abrir vídeo"), ("tela", "Tela ao vivo")):
            b = botao(topo, nome, lambda m=modo: self._trocar(m))
            b.pack(side="left", padx=3)
            self.botoes[modo] = b
        self.pausa = botao(topo, "Pausar  ·  P", self._alternar)
        self.pausa.pack(side="right")
        self.parar = botao(topo, "Parar", lambda: self._parar("Fonte encerrada."))
        self.parar.pack(side="right", padx=7)

        rodape = tk.Frame(self.root, bg=FUNDO)
        rodape.pack(side="bottom", fill="x", padx=20, pady=(12, 16))
        texto(rodape, textvariable=self.fps, cor=SUAVE, tamanho=9).pack(side="right")
        texto(rodape, textvariable=self.info, cor=SUAVE, tamanho=10).pack(fill="x")

        corpo = tk.Frame(self.root, bg=FUNDO)
        corpo.pack(expand=True, fill="both", padx=20)
        lateral = tk.Frame(corpo, bg=PAINEL, width=248)
        lateral.pack(side="right", fill="y", padx=(14, 0))
        lateral.pack_propagate(False)
        painel = tk.Frame(lateral, bg=PAINEL)
        painel.pack(fill="both", expand=True, padx=15, pady=14)
        texto(painel, "RAIO DO CÍRCULO", SUAVE, 9, "bold").pack(fill="x")
        texto(painel, textvariable=self.medida, cor=MENTA, tamanho=16, peso="bold").pack(fill="x")
        escala(painel, self.percentual, MINIMO, MAXIMO, 1).pack(fill="x", pady=6)
        texto(painel, "Arraste a borda ou use a roda do mouse na prévia.",
              SUAVE, 9, wraplength=207, justify="left").pack(fill="x", pady=(1, 8))
        botao(painel, "Restaurar raio", lambda: self.percentual.set(PADRAO)).pack(fill="x")
        tk.Frame(painel, bg=BORDA, height=1).pack(fill="x", pady=12)
        texto(painel, "SELEÇÃO", SUAVE, 9, "bold").pack(fill="x")
        texto(painel, textvariable=self.estado, cor=OURO, tamanho=12, peso="bold").pack(fill="x")
        self.legenda = texto(painel, cor=SUAVE, tamanho=9, wraplength=205, justify="left")
        self.legenda.pack(fill="x", pady=(4, 8))
        self.avatar = opcao(painel, "Ignorar meu personagem", self.ignorar, self._alterou_filtro)
        self.avatar.pack(fill="x")
        self.limpar = botao(painel, "Limpar marcações", self._limpar)
        self.limpar.pack(fill="x", pady=(5, 0))
        tk.Frame(painel, bg=BORDA, height=1).pack(fill="x", pady=12)
        self.camera = opcao(painel, "Mover câmera", self.controle, self._alterou_controle)
        self.camera.pack(fill="x")
        texto(painel, "Velocidade", SUAVE, 9).pack(fill="x")
        self.velocidade = escala(painel, self.ganho, .05, .65, .01)
        self.velocidade.pack(fill="x", pady=5)
        texto(painel, "Esc pausa e desliga o controle.", SUAVE, 9,
              wraplength=207, justify="left").pack(fill="x")
        self.canvas = tk.Canvas(corpo, bg="#070d16", highlightthickness=1,
                                highlightbackground=BORDA, bd=0)
        self.canvas.pack(expand=True, fill="both")

    @property
    def area(self):
        return Area(*self.dimensoes, self.percentual.get())

    @property
    def vista(self):
        return Vista(self.area, max(1, self.canvas.winfo_width()), max(1, self.canvas.winfo_height()))

    def _redimensionar(self, *_):
        self.ultima_mudanca = time.monotonic()
        self._desenhar()

    def _cursor(self, e):
        self.canvas.config(cursor="fleur" if self.vista.na_borda(e.x, e.y) else "crosshair")

    def _pressionar(self, e):
        vista = self.vista
        self.arrastando = vista.na_borda(e.x, e.y)
        if self.arrastando:
            return
        if self.modo in ("tela", "video"):
            if self.selecao.marcar(*vista.original(e.x, e.y)):
                self.ultima_mudanca = time.monotonic()
                self.info.set("Marcação atualizada. Clique novamente para remover.")
            else:
                self.info.set("Clique numa única caixa cinza com ID, longe da borda do círculo.")
            self._desenhar()

    def _arrastar(self, e):
        if self.arrastando:
            self.percentual.set(self.vista.arrastar(e.x, e.y))

    def _soltar(self, e):
        if self.arrastando:
            self.ultima_mudanca = time.monotonic()
        self.arrastando = False

    def _roda(self, e):
        passo = 1 if e.num == 4 or (e.num != 5 and e.delta > 0) else -1
        self.percentual.set(limitar(self.percentual.get() + passo))

    def _limpar(self):
        self.selecao.marcados.clear()
        self._desenhar()

    def _alterou_filtro(self):
        self.ultima_mudanca = time.monotonic()
        self._filtrar()

    def _filtrar(self):
        self.selecao.atualizar(self.deteccoes, self.area, self.ignorar.get())
        self._desenhar()

    def _alterou_controle(self):
        self.ultima_mudanca = time.monotonic()
        self.info.set("Controle experimental. A Epic proíbe automação em partidas. Esc desliga."
                      if self.controle.get() else "Controle de câmera desligado.")

    def _atalhos(self):
        # Os atalhos globais só são usados durante a captura de tela.
        try:
            from pynput.keyboard import Key, Listener
            fila = self.teclas
            def pressionada(tecla):
                if tecla == Key.esc:
                    fila.put("esc")
            def solta(tecla):
                if str(getattr(tecla, "char", "")).lower() == "p":
                    fila.put("p")
            self.listener = Listener(on_press=pressionada, on_release=solta)
            self.listener.start()
        except Exception:
            self.listener = None

    def _local(self, tecla):
        if self.listener is None:
            self.teclas.put(tecla)

    def _parar(self, mensagem):
        if self.fonte:
            self.fonte.fim.set()
            self.fonte = None
        if self.listener:
            self.listener.stop()
            self.listener = None
        self.teclas = queue.SimpleQueue()
        self.ativo = self.arrastando = False
        self.modo = None
        self.controle.set(False)
        self.selecao = Selecao()
        self.deteccoes = []
        self.imagem = self.foto = None
        self.instante = 0.
        self.atrasado = False
        self.canvas.delete("all")
        self.info.set(mensagem)
        self.fps.set("— FPS")
        self._controles()
        self._desenhar()

    def _trocar(self, modo):
        caminho = None
        if modo == "video":
            self.controle.set(False)
            caminho = filedialog.askopenfilename(title="Abrir vídeo", filetypes=[
                ("Vídeos", "*.mp4 *.mkv *.avi *.mov *.webm"), ("Todos", "*.*")])
            if not caminho:
                return
        self._parar("")
        self.modo = modo
        self.dimensoes = DEMO
        self.ativo = True
        self.quadros = 0
        self.anterior = self.inicio_contagem = time.monotonic()
        self.ultima_mudanca = self.anterior
        if modo == "demo":
            self.tempo_demo = 0
            self.deteccoes = demonstracao(0)
            self.legenda.config(text="Rosa indica adversário. Azul indica aliado. O alvo escolhido fica em amarelo.")
            self.info.set("Demonstração local  ·  Ajuste o círculo e observe quem entra e sai.")
        else:
            if modo == "tela":
                self._atalhos()
            self.fonte = Fonte(caminho)
            self.fonte.thread.start()
            self.legenda.config(text="O modelo local fornece as equipes." if MODELO_EQUIPES.is_file()
                                else "Clique numa caixa cinza para marcar ou desmarcar um adversário.")
            self.info.set("Carregando o modelo e a fonte…")
        self._controles()
        self._filtrar()

    def _controles(self):
        for modo, botao in self.botoes.items():
            botao.config(bg="#215853" if modo == self.modo else BORDA)
        rodando = "normal" if self.modo else "disabled"
        self.pausa.config(text="Pausar  ·  P" if self.ativo else "Retomar  ·  P", state=rodando)
        self.parar.config(state=rodando)
        ajustavel = "normal" if self.fonte else "disabled"
        self.avatar.config(state=ajustavel)
        self.limpar.config(state=ajustavel if not MODELO_EQUIPES.is_file() else "disabled")
        habilitar = self.modo == "tela" and self.listener is not None and self.ativo
        self.camera.config(state="normal" if habilitar else "disabled")
        self.velocidade.config(state="normal" if habilitar else "disabled")

    def _alternar(self):
        if self.modo is None:
            return
        self.ativo = not self.ativo
        self.controle.set(False)
        self.ultima_mudanca = time.monotonic()
        self.info.set("Seleção retomada. Controle desligado." if self.ativo
                      else "Seleção pausada. P retoma a seleção.")
        self._controles()
        self._desenhar()

    def _alvo(self):
        if not self.ativo:
            return None
        return self.selecao.escolher(self.area)

    def _mover(self):
        # Só um quadro novo e confirmado pode chegar ao controle experimental da V8.
        if (self.modo != "tela" or not self.ativo or not self.controle.get()
                or self.arrastando or self.instante <= self.ultima_mudanca
                or time.monotonic() - self.instante > VALIDADE_TELA):
            return
        alvo = self._alvo()
        if alvo is None or not janela_fortnite_ativa():
            return
        x, y = alvo.ponto
        cx, cy = self.area.centro
        dx, dy = calcular_passo(x-cx, y-cy, ganho=self.ganho.get(), limite=60, zona_morta=6)
        if (dx or dy) and not mover_relativo(dx, dy):
            self.controle.set(False)
            self.info.set("O Windows recusou o movimento. Controle desligado.")

    def _quadro(self, quadro):
        if isinstance(quadro, str):
            self._parar(quadro)
            return
        if self.imagem is None or self.atrasado:
            self.atrasado = False
            self.info.set("Atalhos globais indisponíveis. Controle desativado."
                          if self.modo == "tela" and self.listener is None
                          else "Modelo carregado. Somente adversários dentro do raio são selecionados.")
        self.instante = quadro.capturado
        self.imagem = quadro.imagem
        self.foto = None
        h, w = self.imagem.shape[:2]
        if (w, h) != self.dimensoes:
            self.selecao = Selecao()
        self.dimensoes = w, h
        self.deteccoes = quadro.deteccoes
        if self.modo == "tela" and time.monotonic() - self.instante > VALIDADE_TELA:
            self.deteccoes = []
            self.atrasado = True
            self.info.set("Quadro de tela atrasado. Seleção liberada.")
        self.quadros += 1
        self._filtrar()
        self._mover()

    def _ciclo(self):
        agora = time.monotonic()
        delta, self.anterior = agora - self.anterior, agora
        while not self.teclas.empty():
            tecla = self.teclas.get_nowait()
            if tecla == "p" or (tecla == "esc" and self.ativo):
                self._alternar()
        if self.modo == "demo" and self.ativo:
            self.tempo_demo += min(delta, .1)
            self.deteccoes = demonstracao(self.tempo_demo)
            self.quadros += 1
            self._filtrar()
        elif self.fonte and (self.ativo or self.modo == "tela"):
            try:
                self._quadro(self.fonte.fila.get_nowait())
            except queue.Empty:
                if self.modo == "tela" and self.deteccoes and agora - self.instante > VALIDADE_TELA:
                    self.deteccoes = []
                    self._filtrar()
        if self.modo and agora - self.inicio_contagem >= 1:
            self.fps.set(f"{self.quadros / (agora - self.inicio_contagem):.0f} FPS")
            self.quadros = 0
            self.inicio_contagem = agora
        self.root.after(30 if self.modo == "demo" else 16, self._ciclo)

    def fechar(self):
        self._parar("")
        try:
            PREFERENCIA.write_text(str(self.percentual.get()), encoding="utf-8")
        except OSError:
            pass
        self.root.destroy()

    def _fundo(self, vista):
        c = self.canvas
        x1, y1 = vista.projetar(0, 0)
        x2, y2 = vista.projetar(*self.dimensoes)
        if self.imagem is not None:
            from PIL import Image, ImageTk
            tamanho = max(1, round(x2 - x1)), max(1, round(y2 - y1))
            if self.foto is None or tamanho != (self.foto.width(), self.foto.height()):
                rgb = Image.fromarray(self.imagem[:, :, ::-1])
                self.foto = ImageTk.PhotoImage(rgb.resize(tamanho, Image.Resampling.BILINEAR))
            c.create_image(vista.largura/2, vista.altura/2, image=self.foto)
        elif self.modo == "demo":
            c.create_rectangle(x1, y1, x2, y2, fill="#101c2c", outline=BORDA)
            for x in range(0, DEMO[0], 60):
                px, _ = vista.projetar(x, 0)
                c.create_line(px, y1, px, y2, fill="#1a2a3e")
            for y in range(0, DEMO[1], 60):
                _, py = vista.projetar(0, y)
                c.create_line(x1, py, x2, py, fill="#1a2a3e")
            c.create_text(x1+16, y1+14, anchor="nw", text="SIMULAÇÃO   /   03 PERSONAGENS",
                          fill=SUAVE, font=(FONTE, 9, "bold"))

    def _desenhar(self):
        c, v = self.canvas, self.vista
        cx, cy = v.projetar(*v.area.centro)
        r = v.raio
        alvo = self._alvo()
        self.estado.set(f"Alvo  #{alvo.id}" if alvo else
                        "Fonte parada" if not self.modo else
                        "Pausado" if not self.ativo else "Sem alvo")
        self.medida.set(f"{v.area.percentual}%   ·   {round(v.area.raio)} px")
        c.delete("all")
        self._fundo(v)
        if alvo:
            c.create_line(cx, cy, *v.projetar(*alvo.ponto), fill=OURO, width=2, dash=(5, 4))
        for d in self.selecao.visiveis:
            x1, y1 = v.projetar(*d.caixa[:2])
            x2, y2 = v.projetar(*d.caixa[2:])
            x, y = v.projetar(*d.ponto)
            cor = OURO if d is alvo else AZUL if d.equipe == "aliado" else (
                ROSA if self.selecao.inimigo(d) else SUAVE)
            if self.modo == "demo":
                c.create_oval(x1, y1, x2, y2, outline=cor, width=2, fill=PAINEL)
                c.create_oval(x-5, y-5, x+5, y+5, outline="", fill=cor)
                nome = "ALIADO" if d.equipe == "aliado" else "ALVO" if d is alvo else "ADV."
                c.create_text(x, y2+13, text=f"{nome}  {d.id:02}", fill=cor, font=(FONTE, 9, "bold"))
            else:
                c.create_rectangle(x1, y1, x2, y2, outline=cor, width=3 if d is alvo else 2)
                c.create_oval(x-3, y-3, x+3, y+3, fill=cor, outline=FUNDO)
                c.create_text(x1, max(10, y1-9), text=f"#{d.id}", fill=cor, anchor="w",
                              font=(FONTE, 10, "bold"))
        for cor, espessura in ((FUNDO, 4), (MENTA, 2)):
            c.create_oval(cx-r, cy-r, cx+r, cy+r, outline=cor, width=espessura)
        c.create_line(cx-8, cy, cx+8, cy, fill=TEXTO, width=2)
        c.create_line(cx, cy-8, cx, cy+8, fill=TEXTO, width=2)
        c.create_oval(cx+r-6, cy-6, cx+r+6, cy+6, fill=MENTA, outline=FUNDO, width=2)
        if alvo:
            x, y = v.projetar(*alvo.ponto)
            c.create_oval(x-8, y-8, x+8, y+8, outline=OURO, width=2)


if __name__ == "__main__":
    janela = tk.Tk()
    HUD(janela)
    janela.mainloop()
