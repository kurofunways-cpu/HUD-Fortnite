"""HUD V11.4.1 — círculo ajustável e acompanhamento por ID."""
from __future__ import annotations

import queue
import time
import tkinter as tk
from dataclasses import dataclass
from pathlib import Path
from threading import Thread
from tkinter import filedialog

from circulo import MAXIMO, MINIMO, PADRAO, Area, MiraVisual, Selecao, Vista, limitar
from fontes import DEMO, MODELO_EQUIPES, Fonte, demonstracao
from movimento import Acompanhamento, MouseManual, mover_relativo
from tela import Aro, WINDOWS, definir_escala, regiao_ativa, teclas_ativas

FUNDO, PAINEL, BORDA = "#0b111c", "#141f30", "#2a3c53"
TEXTO, SUAVE, MENTA = "#eff5ff", "#adc0d9", "#57e7c2"
AZUL, ROSA, OURO = "#68bcff", "#ff788b", "#ffda79"
FONTE = "Segoe UI"
PREFERENCIA = Path.home() / ".hud-v11-raio"
# Use o mesmo relógio de alta resolução da captura. Em Python 3.11/3.12
# no Windows, duas capturas distintas podem ter o mesmo time.monotonic().
VALIDADE_TELA = .10


def raio_salvo():
    try:
        return limitar(int(PREFERENCIA.read_text(encoding="utf-8")))
    except (ValueError, OSError):
        return PADRAO


@dataclass
class ResumoAoVivo:
    """Contadores da captura atual, sem imagens ou histórico de movimentos."""
    quadros: int = 0
    alvos: int = 0
    sem_confirmacao: int = 0
    aceitos: int = 0
    recusados: int = 0
    inicio: float | None = None
    detector_ms: int | None = None
    selecao_ms: int | None = None

    def medir(self, agora, detector=False, alvo=False):
        if self.inicio is None:
            return
        ms = max(0, round(1000*(agora-self.inicio)))
        if detector and self.detector_ms is None:
            self.detector_ms = ms
        if alvo and self.selecao_ms is None:
            self.selecao_ms = ms

    def tempos(self):
        def tempo(ms):
            return "—" if ms is None else f"{ms} ms"
        return f"1ª análise {tempo(self.detector_ms)}  ·  1º alvo {tempo(self.selecao_ms)}"

    def texto(self, estado):
        if not self.quadros:
            return estado
        return (f"{estado}   ·   Alvo em {self.alvos}/{self.quadros} quadros"
                f"   ·   {self.sem_confirmacao} sem confirmação"
                f"   ·   Windows aceitou {self.aceitos} e recusou {self.recusados} comandos")


class HUD:
    def __init__(self, root):
        self.root = root
        root.title("HUD V11.4.1  •  Mira circular")
        root.configure(bg=FUNDO)
        root.geometry("1120x730")
        root.minsize(920, 660)
        self.modo = "demo"
        self.fonte = None
        self.regiao = None
        self.aro = Aro(root)
        self.mostrar_aro = tk.BooleanVar(value=True)
        self.pressionadas = set()
        self.mira = MiraVisual()
        self.selecao = Selecao()
        self.dimensoes = DEMO
        self.deteccoes = []
        self.imagem = self.foto = None
        self.ativo = True
        self.atrasado = False
        self.arrastando = False
        self.instante = self.ultima_mudanca = 0.
        self.tempo_demo = 0.
        self.anterior = self.inicio_contagem = time.perf_counter()
        self.quadros = 0
        self.percentual = tk.IntVar(value=raio_salvo())
        self.ignorar = tk.BooleanVar(value=True)
        self.camera = Acompanhamento()
        self.mouse = MouseManual()
        self.resumo = ResumoAoVivo()
        self.aviso_visual = ""
        self.ultima_previa = 0.
        self.atraso_ms = self.perfil = self.idade_ms = None
        self.ganho = tk.DoubleVar(value=.40)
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
        if self.root.tk.call("tk", "windowingsystem") == "x11":
            self.canvas.bind("<Button-4>", self._roda)
            self.canvas.bind("<Button-5>", self._roda)
        for tecla in ("Escape", "p", "P", "F6", "F7"):
            root.bind(f"<KeyPress-{tecla}>", self._local)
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
        texto(topo, "  /  11.4.1", SUAVE, 14).pack(side="left", padx=(0, 24))
        self.botoes = {}
        for modo, nome in (("demo", "Demonstração"), ("foto", "Imagem"),
                           ("video", "Vídeo"), ("tela", "Tela ao vivo")):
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
        lateral = tk.Frame(corpo, bg=PAINEL, width=265)
        lateral.pack(side="right", fill="y", padx=(14, 0))
        lateral.pack_propagate(False)
        painel = tk.Frame(lateral, bg=PAINEL)
        painel.pack(fill="both", expand=True, padx=15, pady=14)
        texto(painel, "RAIO DO CÍRCULO", SUAVE, 9, "bold").pack(fill="x")
        texto(painel, textvariable=self.medida, cor=MENTA, tamanho=16, peso="bold").pack(fill="x")
        escala(painel, self.percentual, MINIMO, MAXIMO, 1).pack(fill="x", pady=6)
        texto(painel, "Arraste a borda ou use a roda.\nF6 diminui e F7 aumenta.",
              SUAVE, 9, justify="left").pack(fill="x", pady=(1, 8))
        botao(painel, "Restaurar raio", lambda: self.percentual.set(PADRAO)).pack(fill="x")
        tk.Frame(painel, bg=BORDA, height=1).pack(fill="x", pady=9)
        texto(painel, "SELEÇÃO", SUAVE, 9, "bold").pack(fill="x")
        texto(painel, textvariable=self.estado, cor=OURO, tamanho=12, peso="bold").pack(fill="x")
        self.legenda = texto(painel, cor=SUAVE, tamanho=9, wraplength=230, justify="left")
        self.legenda.pack(fill="x", pady=(4, 8))
        self.avatar = opcao(painel, "Ignorar meu personagem", self.ignorar, self._alterou_filtro)
        self.avatar.pack(fill="x")
        tk.Frame(painel, bg=BORDA, height=1).pack(fill="x", pady=9)
        texto(painel, "VELOCIDADE DA MIRA", SUAVE, 9, "bold").pack(fill="x")
        self.velocidade = escala(painel, self.ganho, .05, .65, .01)
        self.velocidade.pack(fill="x", pady=5)
        self.exibir = opcao(painel, "Círculo sobre a janela", self.mostrar_aro, self._exibir_aro)
        self.exibir.pack(fill="x")
        texto(painel, "Câmera automática no modo ao vivo.", SUAVE, 9,
              wraplength=230, justify="left").pack(fill="x")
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
        self.ultima_mudanca = time.perf_counter()
        self._desenhar()

    def _cursor(self, e):
        self.canvas.config(cursor="fleur" if self.vista.na_borda(e.x, e.y) else "crosshair")

    def _pressionar(self, e):
        vista = self.vista
        self.arrastando = vista.na_borda(e.x, e.y)

    def _arrastar(self, e):
        if self.arrastando:
            self.percentual.set(self.vista.arrastar(e.x, e.y))

    def _soltar(self, e):
        if self.arrastando:
            self.ultima_mudanca = time.perf_counter()
        self.arrastando = False

    def _roda(self, e):
        passo = 1 if e.num == 4 or (e.num != 5 and e.delta > 0) else -1
        self.percentual.set(limitar(self.percentual.get() + passo))

    def _alterou_filtro(self):
        if self.fonte:
            self.fonte.ignorar_avatar = self.ignorar.get()
        self.ultima_mudanca = time.perf_counter()
        self._filtrar()

    def _filtrar(self):
        self.selecao.atualizar(self.deteccoes, self.area, self.ignorar.get())
        self._desenhar()

    def _local(self, evento):
        self._tecla(evento.keysym.lower().replace("escape", "esc"))

    def _tecla(self, tecla):
        if tecla == "p" or (tecla == "esc" and self.ativo):
            self._alternar()
        elif tecla in ("f6", "f7"):
            passo = 1 if tecla == "f7" else -1
            self.percentual.set(limitar(self.percentual.get() + passo))

    def _situacao(self, alvo):
        if alvo is not None:
            nome = f"ALVO #{alvo.id}" if alvo.id is not None else "ALVO"
            if self.camera.recusado:
                return "MOVIMENTO RECUSADO"
            x, y = alvo.ponto
            cx, cy = self.area.centro
            if self.camera.centralizado and abs(x-cx) <= 2 and abs(y-cy) <= 2:
                return f"{nome} · NO CENTRO"
            if self.camera.sem_progresso and alvo.id == self.camera.identidade:
                return f"{nome} · SEM APROXIMAÇÃO"
            return f"{nome} · {round(self.area.distancia(x, y))} px DO CENTRO"
        if not self.instante:
            return "AGUARDANDO IMAGEM"
        if self.atrasado or time.perf_counter() - self.instante > VALIDADE_TELA:
            return "QUADRO ATRASADO"
        if not self.selecao.visiveis:
            if self.aviso_visual == "DETECTOR ATRASADO" and self.idade_ms is not None:
                return f"DETECTOR ATRASADO · {self.idade_ms} ms"
            if self.aviso_visual == "AGUARDANDO DETECTOR" and self.resumo.inicio is not None:
                espera = max(0., self.instante - self.resumo.inicio)
                return f"AGUARDANDO DETECTOR · {espera:.1f} s"
            return self.aviso_visual or "SEM DETECÇÃO"
        distancias = [self.area.distancia(*d.ponto) for d in self.selecao.visiveis
                      if d.equipe != "aliado"]
        if distancias and min(distancias) > self.area.raio:
            return f"FORA DO RAIO · {min(distancias):.0f} px DO CENTRO"
        return "SEM ADVERSÁRIO"

    def _exibir_aro(self):
        if not (self.mostrar_aro.get() and self.regiao and self.ativo):
            self.aro.ocultar()
            return
        try:
            alvo = self._alvo()
            situacao = self._situacao(alvo)
            if alvo is not None and not self.camera.recusado:
                if self.mouse.falha:
                    situacao += " · LEITURA INDISPONÍVEL"
                elif self.mouse.ultimo is not None and time.perf_counter() - self.mouse.ultimo < .18:
                    situacao += " · MOUSE"
            total = len(self.selecao.visiveis)
            if total > 1 and not self.atrasado:
                situacao += f"  ·  {total} VISÍVEIS"
            self.aro.mostrar(self.regiao, self.percentual.get(), alvo is not None, situacao)
        except (OSError, tk.TclError):
            self.aro.ocultar()
            self.mostrar_aro.set(False)
            self.info.set("Círculo indisponível. A câmera continua automática no modo ao vivo.")

    def _atualizar_janela(self):
        atual = regiao_ativa()
        if atual != self.regiao:
            # Cada entrada em foco ganha um novo objeto, mesmo no mesmo lugar.
            # Um resultado pendente da sessão anterior é descartado por identidade.
            self.mouse.fechar()
            self.regiao = atual
            self.fonte.regiao = atual if self.ativo else None
            self.selecao = Selecao()
            self.deteccoes = []
            self.imagem = self.foto = None
            self.instante = 0.
            self.aviso_visual, self.atraso_ms = "", None
            self.perfil = self.idade_ms = None
            self.camera.limpar()
            self.ultima_mudanca = time.perf_counter()
            self.pressionadas = teclas_ativas() if atual else set()
            if atual and self.ativo:
                self.resumo = ResumoAoVivo(inicio=self.ultima_mudanca)
                self.dimensoes = (atual.largura, atual.altura)
                self.info.set("Aguardando detecções na janela ativa…")
            else:
                self.info.set(self.resumo.texto("Fora de foco" if self.ativo else "HUD pausado"))
            self._desenhar()
        if atual:
            teclas = teclas_ativas()
            novas = teclas - self.pressionadas
            self.pressionadas = teclas
            if "esc" in teclas:
                self._tecla("esc")
            else:
                for tecla in sorted(novas):
                    self._tecla(tecla)

    def _parar(self, mensagem):
        self.mouse.fechar()
        if self.fonte:
            self.fonte.fim.set()
            self.fonte = None
        self.aro.ocultar()
        self.pressionadas.clear()
        self.regiao = None
        self.ativo = self.arrastando = False
        self.aviso_visual, self.atraso_ms = "", None
        self.perfil = self.idade_ms = None
        self.ultima_previa = 0.
        self.modo = None
        self.camera.limpar()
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
        if modo == "tela" and not WINDOWS:
            self.info.set("A captura da janela requer Windows. Use a demonstração ou um vídeo.")
            return
        if modo == "foto":
            caminho = filedialog.askopenfilename(title="Analisar imagem", filetypes=[
                ("Imagens", "*.png *.jpg *.jpeg *.webp *.bmp"), ("Todos", "*.*")])
            if not caminho:
                return
        if modo == "video":
            caminho = filedialog.askopenfilename(title="Abrir vídeo", filetypes=[
                ("Vídeos", "*.mp4 *.mkv *.avi *.mov *.webm"), ("Todos", "*.*")])
            if not caminho:
                return
        self._parar("")
        self.resumo = ResumoAoVivo()
        self.modo = modo
        if modo == "foto":
            self.fps.set("Imagem estática")
        self.dimensoes = DEMO
        self.ativo = True
        self.quadros = 0
        self.anterior = self.inicio_contagem = time.perf_counter()
        self.ultima_mudanca = self.anterior
        if modo == "demo":
            self.tempo_demo = 0
            self.deteccoes = demonstracao(0)
            self.legenda.config(text="Rosa indica adversário. Azul indica aliado. A cruz amarela segue o alvo escolhido.")
            self.info.set("Demonstração local   /   Ajuste o raio e observe a cruz amarela. O mouse fica livre.")
        else:
            self.fonte = Fonte(caminho, foto=modo == "foto")
            self.fonte.ignorar_avatar = self.ignorar.get()
            self.fonte.thread.start()
            if MODELO_EQUIPES.is_file():
                legenda = "O modelo local informa a equipe. Somente adversários são elegíveis."
            else:
                legenda = "SunXDS · Janela inteira. Só seleciona dentro do círculo. Pode incluir aliados."
            self.legenda.config(text=legenda)
            self.info.set("Câmera automática com a janela em foco. Esc pausa o HUD."
                          if modo == "tela" else "Carregando o detector…")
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
        self.exibir.config(state="normal" if self.modo == "tela" else "disabled")
        self.velocidade.config(state=rodando)

    def _alternar(self):
        if self.modo is None:
            return
        self.ativo = not self.ativo
        self.mouse.fechar()
        self.camera.limpar()
        self.selecao.id_atual = None
        if self.modo == "tela":
            self.aro.ocultar()
            if self.ativo:
                self.regiao = regiao_ativa()
                if self.regiao:
                    self.resumo = ResumoAoVivo(inicio=time.perf_counter())
                    self.dimensoes = (self.regiao.largura, self.regiao.altura)
            self.fonte.regiao = self.regiao if self.ativo else None
            self.selecao = Selecao()
            self.deteccoes = []
            self.instante = 0.
            self.aviso_visual, self.atraso_ms = "", None
            self.perfil = self.idade_ms = None
            self.imagem = self.foto = None
        self.ultima_mudanca = time.perf_counter()
        mensagem = "HUD retomado." if self.ativo else "HUD pausado. P retoma."
        if not self.ativo and self.modo == "tela":
            mensagem = self.resumo.texto(mensagem)
        self.info.set(mensagem)
        self._controles()
        self._desenhar()

    def _alvo(self):
        if not self.ativo or (self.modo == "tela" and
                               time.perf_counter() - self.instante > VALIDADE_TELA):
            self.selecao.id_atual = None
            return None
        return self.selecao.escolher(self.area)

    def _liberar(self):
        self.camera.limpar()
        self.mouse.limpar()

    def _mover(self):
        if (self.modo != "tela" or not self.ativo or self.arrastando
                or self.instante <= self.ultima_mudanca):
            self._liberar()
            return
        self.resumo.quadros += 1
        alvo = self._alvo()
        if alvo is None:
            if self.aviso_visual == "SEM CONFIRMAÇÃO":
                self.resumo.sem_confirmacao += 1
            self._liberar()
            return
        if self.regiao is None or self.regiao != regiao_ativa():
            self._liberar()
            return
        agora = time.perf_counter()
        if agora - self.instante > VALIDADE_TELA:
            self._expirar()
            return
        self.resumo.alvos += 1
        self.resumo.medir(agora, alvo=True)
        if (self.camera.anterior is not None and
                (alvo.id != self.camera.identidade or self.instante - self.camera.anterior > VALIDADE_TELA)):
            self.mouse.limpar()
        passo = self.camera.passo(alvo, self.area, self.instante, self.ganho.get())
        self._enviar(*self.mouse.ajustar(passo, self.instante, agora))

    def _entre_quadros(self):
        # Sem repetir o passo visual, corrigir apenas o que a mão acrescentou
        # desde o último ciclo. Nenhum pacote sobrevive à perda da seleção.
        agora = time.perf_counter()
        if (self.modo != "tela" or not self.ativo or self.arrastando or self.atrasado
                or self.regiao is None or self.camera.recusado
                or self.camera.anterior != self.instante or self.instante <= self.ultima_mudanca
                or not 0 <= agora - self.instante <= VALIDADE_TELA):
            self.mouse.limpar()
            return
        dx, dy = self.mouse.ajustar((0, 0), self.instante, agora)
        if not (dx or dy):
            return
        alvo = self._alvo()
        if (alvo is None or alvo.id != self.camera.identidade or self.regiao != regiao_ativa()
                or time.perf_counter() - self.instante > VALIDADE_TELA):
            self._liberar()
            return
        self._enviar(dx, dy)

    def _enviar(self, dx, dy):
        if dx or dy:
            self.camera.recusado = not mover_relativo(dx, dy)
            if self.camera.recusado:
                self.resumo.recusados += 1
                self.info.set("O Windows recusou o movimento deste quadro.")
            else:
                self.resumo.aceitos += 1

    def _quadro(self, quadro):
        if isinstance(quadro, str):
            self._parar(quadro)
            return
        if self.modo == "tela":
            if (not self.ativo or self.regiao is None or quadro.regiao is not self.regiao
                    or quadro.capturado <= self.instante):
                return
            if quadro.dimensoes and quadro.dimensoes != (self.regiao.largura, self.regiao.altura):
                self._liberar()
                self.selecao = Selecao()
                self.deteccoes = []
                self._desenhar()
                return
        if self.imagem is None or self.atrasado or self.camera.recusado:
            self.atrasado = False
            self.info.set("Seleção automática dentro do círculo.")
        self.instante = quadro.capturado
        self.aviso_visual = quadro.aviso
        self.atraso_ms = quadro.atraso_ms
        self.perfil, self.idade_ms = quadro.perfil, quadro.idade_ms
        if self.modo == "tela" and self.atraso_ms is not None:
            self.resumo.medir(time.perf_counter(), detector=True)
        self.imagem = quadro.imagem
        h, w = self.imagem.shape[:2]
        w, h = quadro.dimensoes or (w, h)
        if (w, h) != self.dimensoes:
            self.selecao = Selecao()
        self.dimensoes = w, h
        self.deteccoes = quadro.deteccoes
        self.quadros += 1
        if self.modo == "tela" and time.perf_counter() - self.instante > VALIDADE_TELA:
            self._expirar()
            return
        # Não atrasar o controle com a conversão e a pintura da prévia.
        self.selecao.atualizar(self.deteccoes, self.area, self.ignorar.get())
        self._mover()
        if self.modo == "tela":
            self.fonte.alvo_id = self.selecao.id_atual
            # A prévia com PIL não precisa ser redesenhada a cada captura.
            agora = time.perf_counter()
            if agora - self.ultima_previa < 1/15:
                return
            self.ultima_previa = agora
            # Atualize o aro antes de converter a imagem da prévia. Quando
            # minimizada, a janela do painel dispensa a conversão com PIL.
            self._exibir_aro()
            if not self.root.winfo_viewable():
                return
        self.foto = None
        self._desenhar()

    def _expirar(self):
        self.foto = None
        self._liberar()
        self.deteccoes = []
        self.atrasado = True
        self.info.set("Sem quadro recente. Seleção liberada.")
        self._filtrar()

    def _ciclo(self):
        agora = time.perf_counter()
        delta, self.anterior = agora - self.anterior, agora
        if self.modo == "tela":
            self._atualizar_janela()
            if self.ativo and self.regiao and self.mouse.janela is None and not self.mouse.falha:
                self.mouse.abrir(self.root.winfo_id())
        if self.modo == "demo" and self.ativo:
            self.tempo_demo += min(delta, .1)
            self.deteccoes = demonstracao(self.tempo_demo)
            self.quadros += 1
            self._filtrar()
        elif self.fonte and (self.ativo or self.modo == "tela"):
            try:
                self._quadro(self.fonte.fila.get_nowait())
            except queue.Empty:
                if self.modo == "video" and self.selecao.id_atual is not None:
                    self._desenhar()
        if self.modo == "tela":
            # Consuma uma medição nova antes de expirar a anterior.
            if self.deteccoes and time.perf_counter() - self.instante > VALIDADE_TELA:
                self._expirar()
            self._entre_quadros()
            self._exibir_aro()
        if self.modo and self.modo != "foto" and agora - self.inicio_contagem >= 1:
            atraso = f" · YOLO {self.atraso_ms} ms" if self.atraso_ms is not None else ""
            if self.perfil is not None:
                atraso += f" · {self.perfil[0]}×{self.perfil[1]}"
            if self.modo == "tela" and (not self.ativo or not self.regiao):
                self.fps.set(self.resumo.tempos())
            else:
                self.fps.set(f"{self.quadros / (agora - self.inicio_contagem):.0f} FPS{atraso}")
            self.quadros = 0
            self.inicio_contagem = agora
        intervalo = {"demo": 30, "tela": 4 if self.ativo and self.regiao else 30}.get(self.modo, 16)
        self.root.after(intervalo, self._ciclo)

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
        elif self.modo == "tela":
            c.create_text(vista.largura/2, vista.altura/2 + vista.raio + 18, fill=SUAVE,
                          text="Aguardando janela ativa" if not self.regiao else "Aguardando imagem…",
                          font=(FONTE, 10))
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

    def _estado_da_selecao(self, alvo):
        if not self.modo:
            return "Fonte parada"
        if not self.ativo:
            return "Pausado"
        nome = f"Alvo #{alvo.id}" if alvo and alvo.id is not None else "Alvo"
        if self.modo == "demo":
            return nome if alvo else "Sem alvo"
        if self.atrasado:
            return "Quadro atrasado"
        if not self.instante:
            return "Aguardando imagem"
        area = self.area
        proximo = alvo or min((d for d in self.selecao.visiveis if d.equipe != "aliado"),
                              key=lambda d: area.distancia(*d.ponto), default=None)
        if proximo is None:
            if self.modo == "foto":
                self.info.set("Nenhum jogador elegível detectado na imagem.")
            return self.aviso_visual.capitalize() or "Sem alvo"
        distancia = area.distancia(*proximo.ponto)
        if self.modo == "foto":
            self.info.set(f"Distância ao centro {distancia:.0f} px   /   Raio {area.raio:.0f} px"
                          f"   /   Confiança do detector {proximo.confianca:.0%}")
        if alvo is None and distancia <= area.raio:
            return "Sem alvo"
        return f"{nome if alvo else 'Fora do raio'} · {distancia:.0f} px"

    def _desenhar(self):
        c, v = self.canvas, self.vista
        cx, cy = v.projetar(*v.area.centro)
        r = v.raio
        alvo = self._alvo()
        self.estado.set(self._estado_da_selecao(alvo))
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
                ROSA if d.equipe == "inimigo" else SUAVE)
            if self.modo == "demo":
                c.create_oval(x1, y1, x2, y2, outline=cor, width=2, fill=PAINEL)
                c.create_oval(x-5, y-5, x+5, y+5, outline="", fill=cor)
                nome = "ALIADO" if d.equipe == "aliado" else "ALVO" if d is alvo else "ADV."
                c.create_text(x, y2+13, text=f"{nome}  {d.id:02}", fill=cor, font=(FONTE, 9, "bold"))
            else:
                c.create_rectangle(x1, y1, x2, y2, outline=cor, width=3 if d is alvo else 2)
                c.create_oval(x-3, y-3, x+3, y+3, fill=cor, outline=FUNDO)
                nome = f"#{d.id}" if d.id is not None else "Detectado"
                nome += f"  ·  {d.confianca:.0%}"
                c.create_text(x1, max(10, y1-9), text=nome, fill=cor, anchor="w",
                              font=(FONTE, 10, "bold"))
        for cor, espessura in ((FUNDO, 4), (MENTA, 2)):
            c.create_oval(cx-r, cy-r, cx+r, cy+r, outline=cor, width=espessura)
        c.create_line(cx-8, cy, cx+8, cy, fill=TEXTO, width=2)
        c.create_line(cx, cy-8, cx, cy+8, fill=TEXTO, width=2)
        c.create_oval(cx+r-6, cy-6, cx+r+6, cy+6, fill=MENTA, outline=FUNDO, width=2)
        ponto = (alvo.ponto if self.modo in ("foto", "tela") and alvo else
                 self.mira.atualizar(alvo, v.area, time.perf_counter(), self.ganho.get()))
        if ponto:
            x, y = v.projetar(*ponto)
            for dx, dy in ((1, 0), (0, 1)):
                for cor, espessura in ((FUNDO, 4), (OURO, 2)):
                    c.create_line(x-10*dx, y-10*dy, x+10*dx, y+10*dy, fill=cor, width=espessura)
            c.create_oval(x-7, y-7, x+7, y+7, outline=OURO, width=2)


def antecipar_rede():
    """Deixe a sessão local pronta sem capturar tela nem iniciar o controle."""
    if MODELO_EQUIPES.is_file():
        return
    try:
        from modelo import PESOS
        if PESOS.is_file():
            from detector import Detector
            Detector()
    except Exception:
        # A demonstração independe do detector. A fonte informará qualquer
        # falha de instalação ao abrir imagem, vídeo ou tela.
        return


if __name__ == "__main__":
    definir_escala()
    janela = tk.Tk()
    HUD(janela)
    Thread(target=antecipar_rede, daemon=True).start()
    janela.mainloop()
