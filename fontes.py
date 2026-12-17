"""Fontes do HUD. A demonstração roda sem baixar modelo ou carregar OpenCV."""
from __future__ import annotations

import math
import queue
import time
from contextlib import ExitStack
from dataclasses import dataclass, replace
from pathlib import Path
from threading import Event, Thread

from circulo import Area, Deteccao, Selecao
from tela import Regiao, regiao_ativa

DEMO = (960, 540)
MODELO_EQUIPES = Path(__file__).with_name("equipes.onnx")


def demonstracao(t):
    def alvo(i, x, y, equipe):
        return Deteccao(i, (x - 19, y - 19, x + 19, y + 19), equipe=equipe)

    return [
        alvo(1, 480 + 222 * math.sin(.78*t - .40), 219 + 28 * math.sin(1.37*t), "inimigo"),
        alvo(2, 480 + 180 * math.cos(.92*t + .15), 353 + 33 * math.cos(1.3*t), "inimigo"),
        alvo(3, 480 + 52 * math.sin(t), 283 + 17 * math.cos(t), "aliado"),
    ]


def classes_de_equipes(nomes):
    equivalencias = {"enemy": "inimigo", "inimigo": "inimigo",
                     "ally": "aliado", "aliado": "aliado"}
    classes = {i: equivalencias.get(nome.strip().casefold()) for i, nome in nomes.items()}
    if "inimigo" not in classes.values():
        raise ValueError("O modelo equipes.onnx precisa de uma classe 'inimigo' ou 'enemy'.")
    return {i: equipe for i, equipe in classes.items() if equipe}


def extrair(resultado, classes):
    caixas = resultado.boxes
    if caixas is None:
        return []
    posicoes = caixas.xyxy.cpu().tolist()
    ids = caixas.id.cpu().tolist() if caixas.id is not None else [None] * len(posicoes)
    linhas = zip(ids, posicoes, caixas.conf.cpu().tolist(), caixas.cls.cpu().tolist())
    return [Deteccao(int(i) if i is not None else None, tuple(caixa), float(conf), classes[int(classe)])
            for i, caixa, conf, classe in linhas if int(classe) in classes]


@dataclass
class Quadro:
    imagem: object
    deteccoes: list[Deteccao]
    capturado: float
    regiao: Regiao | None = None
    dimensoes: tuple[int, int] | None = None
    aviso: str = ""
    atraso_ms: int | None = None


def atenuar_reticulo(imagem):
    """Reduz traços brancos finos no centro da captura BGR privada do HUD."""
    import numpy as np
    h, w = imagem.shape[:2]
    raio = round(min(h, w) * .04)
    if raio < 5:
        return
    l, t = w//2-raio, h//2-raio
    regiao = imagem[t:t+2*raio, l:l+2*raio]
    claros = regiao.min(axis=2) >= 210
    y, x = np.nonzero(claros)
    if not len(x) or len(x) > claros.size//5:
        return
    x += l
    y += t
    passo = max(2, round(raio * .10))
    direcoes = ((1, 1), (1, -1), (-1, 1), (-1, -1), (0, 1), (0, -1), (1, 0), (-1, 0))
    vizinhos = np.stack([imagem[y+j*passo, x+i*passo] for i, j in direcoes])
    imagem[y, x] = np.median(vizinhos, axis=0)


def substituir(fila, item):
    """Fila unitária com um único produtor. Nunca acumula trabalho atrasado."""
    try:
        fila.get_nowait()
    except queue.Empty:
        pass
    fila.put_nowait(item)


@dataclass
class Referencia:
    objeto: Deteccao
    instante: float
    recorte: object
    origem: tuple[int, int]
    posicao: tuple[int, int]
    confirmada: bool = False
    ultima_confirmacao: float | None = None

    @classmethod
    def criar(cls, d, quadro):
        h, w = quadro.imagem.shape[:2]
        sx, sy = w / quadro.dimensoes[0], h / quadro.dimensoes[1]
        x1, y1, x2, y2 = d.caixa
        # A região interna evita trazer junto a maior parte do cenário.
        largura, altura = x2-x1, y2-y1
        x, y = round((x1+.14*largura)*sx), round((y1+.06*altura)*sy)
        fim_x, fim_y = round((x2-.14*largura)*sx), round((y1+.61*altura)*sy)
        if fim_x-x < 7 or fim_y-y < 7:
            # Para caixas pequenas, aproveite toda a textura disponível.
            x, y = round(x1*sx), round(y1*sy)
            fim_x, fim_y = round(x2*sx), round(y2*sy)
        recorte = quadro.imagem[y:fim_y, x:fim_x]
        if min(recorte.shape[:2]) < 7 or recorte.std(axis=(0, 1)).max() < 5:
            return None
        return cls(d, quadro.capturado, recorte.copy(), (x, y), (x, y))

    def localizar(self, quadro, cv2, minimo):
        """Corrige a posição nesta imagem, mesmo se a câmera girou durante a inferência."""
        h, w = quadro.imagem.shape[:2]
        x, y = self.posicao
        margem = max(32, round(w * (.11 if self.confirmada else .22)))
        local = (x-margem, y-margem, x+margem, y+margem)
        if self.confirmada:
            novo = self._buscar(quadro.imagem, cv2, minimo, local)
        else:
            novo = None
        if novo is None:
            # O canto da textura fica acima e à esquerda do centro da caixa.
            # Projete o canto correspondente ao centro da tela e cubra todo
            # o círculo possível, além da vizinhança da posição anterior.
            sx, sy = w / quadro.dimensoes[0], h / quadro.dimensoes[1]
            cx, cy = self.objeto.ponto
            centro_x = self.origem[0] + w/2 - cx*sx
            centro_y = self.origem[1] + h/2 - cy*sy
            raio = min(w, h) / 2
            amplo = (min(local[0], math.floor(centro_x-raio)),
                     min(local[1], math.floor(centro_y-raio)),
                     max(local[2], math.ceil(centro_x+raio)),
                     max(local[3], math.ceil(centro_y+raio)))
            # Exija semelhança maior para recuperar uma referência perdida.
            corte = max(.81, minimo) if self.ultima_confirmacao is not None else minimo
            novo = self._buscar(quadro.imagem, cv2, corte, amplo)
        if novo is None:
            # Depois de uma falha, a busca local sozinha já não basta para
            # decidir entre duas texturas parecidas em pontos diferentes.
            self.confirmada = False
            return None
        self.confirmada = True
        self.ultima_confirmacao = quadro.capturado
        dx = (novo[0] - self.origem[0]) * quadro.dimensoes[0] / w
        dy = (novo[1] - self.origem[1]) * quadro.dimensoes[1] / h
        l, t, r, b = self.objeto.caixa
        self.posicao = novo
        return replace(self.objeto, caixa=(l+dx, t+dy, r+dx, b+dy))

    def _buscar(self, imagem, cv2, minimo, limites):
        import numpy as np
        th, tw = self.recorte.shape[:2]
        x1, y1, x2, y2 = limites
        inicio_x, inicio_y = max(0, x1), max(0, y1)
        janela = imagem[inicio_y:y2+th, inicio_x:x2+tw]
        if janela.shape[0] < th or janela.shape[1] < tw:
            return None

        # Busca ampla em resolução reduzida, seguida de uma verificação
        # em cores só na vizinhança do melhor candidato.
        passo = min(3, max(1, min(th, tw)//10))
        def reduzir(a):
            cinza = cv2.cvtColor(a, cv2.COLOR_BGR2GRAY)
            if passo == 1:
                return cinza
            return cv2.resize(cinza, (a.shape[1]//passo, a.shape[0]//passo),
                              interpolation=cv2.INTER_AREA)

        mapa = cv2.matchTemplate(reduzir(janela), reduzir(self.recorte), cv2.TM_CCOEFF_NORMED)
        py, px = np.unravel_index(mapa.argmax(), mapa.shape)
        melhor = float(mapa[py, px])
        if not math.isfinite(melhor) or melhor < minimo - .17:
            return None
        # Dois máximos distantes e quase iguais tornam a ligação ambígua.
        mx, my = max(2, tw//(2*passo)), max(2, th//(2*passo))
        mapa[max(0, py-my):py+my+1, max(0, px-mx):px+mx+1] = -1
        if float(mapa.max()) > melhor - .055:
            return None
        x, y = inicio_x + int(px)*passo, inicio_y + int(py)*passo
        folga = 2*passo+1
        l, t = max(0, x-folga), max(0, y-folga)
        detalhe = imagem[t:y+th+folga, l:x+tw+folga]
        if detalhe.shape[0] < th or detalhe.shape[1] < tw:
            return None
        mapa = cv2.matchTemplate(detalhe, self.recorte, cv2.TM_CCOEFF_NORMED)
        py, px = np.unravel_index(mapa.argmax(), mapa.shape)
        score = float(mapa[py, px])
        if not math.isfinite(score) or score < minimo:
            return None
        return l + int(px), t + int(py)


class ConfirmacaoVisual:
    """Confirma medições no quadro mais novo, entre duas inferências do YOLO."""

    VALIDADE = .28
    LIMITE_CONTINUO = .34

    def _vigente(self, ref, instante):
        idade = instante - ref.instante
        return (0 <= idade <= self.VALIDADE or
                (self.VALIDADE < idade <= self.LIMITE_CONTINUO
                 and ref.confirmada and ref.ultima_confirmacao is not None
                 and 0 < instante - ref.ultima_confirmacao <= .04))

    def __init__(self):
        self.referencias = []
        self.sessao = None
        self.ultimo = None
        self.atraso_ms = None

    def medir(self, atual, resultado, cv2, ignorar_avatar=True, alvo_id=None):
        if self.sessao is not atual.regiao:
            self.sessao = atual.regiao
            self.referencias = []
            self.ultimo = self.atraso_ms = None
        if resultado is not None and (resultado.regiao is not atual.regiao
                or resultado.dimensoes != atual.dimensoes
                or resultado.capturado > atual.capturado
                or (self.ultimo is not None and resultado.capturado <= self.ultimo)):
            resultado = None
        area = Area(*atual.dimensoes)
        self.referencias = [r for r in self.referencias
                            if self._vigente(r, atual.capturado)]
        diretos = []
        if resultado is not None:
            self.ultimo = resultado.capturado
            atraso = atual.capturado - self.ultimo
            self.atraso_ms = round(atraso * 1000)
            filtro = Selecao()
            filtro.atualizar(resultado.deteccoes, area, ignorar_avatar)
            anteriores = {(r.objeto.id, r.objeto.equipe) for r in self.referencias
                          if r.confirmada and r.objeto.id is not None}
            # Não iniciar uma seleção usando só uma observação fraca.
            candidatos = [d for d in filtro.visiveis if d.confianca >= .25 or
                           (d.confianca >= .10 and (d.id, d.equipe) in anteriores)]
            candidatos.sort(key=lambda d: (alvo_id is not None and d.id != alvo_id,
                                            d.equipe == "aliado", area.distancia(*d.ponto)))
            # Uma falha do detector não apaga o candidato confirmado, mesmo
            # se o detector encontrar outra pessoa em outro ponto da imagem.
            if resultado.deteccoes:
                ids = {d.id for d in resultado.deteccoes}
                atuais = {(d.id, d.equipe) for d in candidatos}
                # Uma nova textura do mesmo ID pode vir encoberta pelo
                # retículo. A anterior só serve se for localizada de novo.
                self.referencias = [r for r in self.referencias if r.confirmada
                                    and r.objeto.id == alvo_id and alvo_id is not None
                                    and (alvo_id not in ids or (alvo_id, r.objeto.equipe) in atuais)]
            if atraso <= self.VALIDADE:
                for d in candidatos:
                    ref = Referencia.criar(d, resultado)
                    if ref is not None:
                        self.referencias.append(ref)
                    elif atraso <= .045:
                        # Caixa pequena ou plana. Uma única medição direta e recente.
                        diretos.append(d)

        visiveis = list(diretos)
        # Com uma identidade nova ou classe de aliado na mesma posição,
        # a detecção atual tem precedência sobre qualquer referência anterior.
        manter = []
        for ref in sorted(self.referencias, key=lambda r: r.instante, reverse=True):
            antiga = ref.instante != self.ultimo
            if antiga and any(v.id == ref.objeto.id for v in visiveis):
                continue
            manter.append(ref)
            estendida = atual.capturado - ref.instante > self.VALIDADE
            minimo = .86 if estendida else (.78 if antiga else .68)
            d = ref.localizar(atual, cv2, minimo)
            if d is None or not d.valida(area):
                continue
            x, y = d.ponto
            if antiga and any(v.caixa[0] <= x <= v.caixa[2] and
                              v.caixa[1] <= y <= v.caixa[3] for v in visiveis):
                continue
            visiveis.append(d)
        self.referencias = manter
        aviso = ""
        if self.ultimo is None:
            aviso = "AGUARDANDO DETECTOR"
        elif atual.capturado - self.ultimo > self.VALIDADE:
            aviso = "DETECTOR ATRASADO"
        elif not visiveis and self.referencias:
            aviso = "SEM CONFIRMAÇÃO"
        return replace(atual, deteccoes=visiveis, aviso=aviso, atraso_ms=self.atraso_ms)


class Fonte:
    """Uma fila por sessão. Um resultado de uma fonte encerrada nunca entra na próxima."""

    def __init__(self, caminho=None, *, foto=False):
        self.foto = foto
        self.caminho = caminho
        self.regiao = None
        self.ignorar_avatar = True
        self.alvo_id = None
        self.fim = Event()
        self.fila = queue.Queue(maxsize=1)
        self.thread = Thread(target=self._executar, daemon=True)

    def enviar(self, item):
        # Há um único produtor. Na tela, substitua a imagem ainda não consumida
        # pela mais recente. No vídeo, preserve a ordem e todos os quadros.
        if self.caminho is None and isinstance(item, Quadro):
            if self.fim.is_set() or item.regiao is not self.regiao:
                return
            substituir(self.fila, item)
            return
        while not self.fim.is_set():
            try:
                self.fila.put(item, timeout=.05)
                return
            except queue.Full:
                continue

    def _executar(self):
        try:
            self._ler()
            if not self.foto:
                self.enviar("Fim do vídeo.")
        except Exception as erro:
            self.enviar(f"Falha ao iniciar ou ler a fonte — {erro}")

    def _ler(self):
        import cv2
        if MODELO_EQUIPES.is_file():
            from ultralytics import YOLO
            modelo = YOLO(str(MODELO_EQUIPES), task="detect")
            classes = classes_de_equipes(modelo.names)

            def detectar(imagem, limite, instante, contexto=None, visuais=()):
                resultado = modelo.track(imagem, persist=True, tracker="botsort.yaml",
                                         classes=list(classes), conf=limite, imgsz=640,
                                         verbose=False, device="cpu")[0]
                return extrair(resultado, classes)
        else:
            from detector import Detector
            detectar = Detector()

        if not self.caminho:
            self._tela(cv2, detectar)
            return
        if self.foto:
            import numpy as np
            from PIL import Image, ImageOps
            with Image.open(self.caminho) as arquivo:
                imagem = np.asarray(ImageOps.exif_transpose(arquivo).convert("RGB"))[:, :, ::-1].copy()
            h, w = imagem.shape[:2]
            inicio = time.monotonic()
            deteccoes = detectar(imagem, .25, inicio)
            self.enviar(Quadro(self._previa(imagem, cv2), deteccoes, inicio, None, (w, h)))
            return
        with ExitStack() as recursos:
            video = cv2.VideoCapture(self.caminho)
            recursos.callback(video.release)
            if not video.isOpened():
                raise RuntimeError("Não foi possível abrir o vídeo.")
            fps = video.get(cv2.CAP_PROP_FPS)
            intervalo = 1 / fps if 1 <= fps <= 240 else 1 / 30
            while not self.fim.is_set():
                inicio = time.monotonic()
                ok, imagem = video.read()
                if not ok:
                    return
                h, w = imagem.shape[:2]
                deteccoes = detectar(imagem, .25, inicio)
                self.enviar(Quadro(self._previa(imagem, cv2), deteccoes, inicio, None, (w, h)))
                self.fim.wait(max(0, intervalo - (time.monotonic() - inicio)))

    @staticmethod
    def _previa(imagem, cv2):
        h, w = imagem.shape[:2]
        if w <= 960:
            return imagem
        return cv2.resize(imagem, (960, max(1, round(h * 960 / w))))

    def _tela(self, cv2, detectar):
        import mss
        import numpy as np

        entrada, saida = queue.Queue(maxsize=1), queue.Queue(maxsize=1)
        encerrado = Event()

        def inferir():
            while not encerrado.is_set() and not self.fim.is_set():
                try:
                    imagem, quadro = entrada.get(timeout=.1)
                except queue.Empty:
                    continue
                if quadro.regiao is not self.regiao:
                    continue
                try:
                    deteccoes = detectar(imagem, .10, quadro.capturado, quadro.regiao,
                                         quadro.deteccoes)
                except Exception as erro:
                    substituir(saida, erro)
                    return
                if quadro.regiao is self.regiao:
                    substituir(saida, replace(quadro, deteccoes=deteccoes))

        visual = ConfirmacaoVisual()
        Thread(target=inferir, daemon=True).start()
        try:
            with mss.mss() as tela:
                while not self.fim.is_set():
                    regiao = self.regiao
                    if regiao is None or regiao != regiao_ativa():
                        self.fim.wait(.04)
                        continue
                    inicio = time.monotonic()
                    imagem = cv2.cvtColor(np.asarray(tela.grab(regiao.captura())), cv2.COLOR_BGRA2BGR)
                    h, w = imagem.shape[:2]
                    if regiao is not self.regiao or (w, h) != (regiao.largura, regiao.altura):
                        continue
                    atenuar_reticulo(imagem)
                    atual = Quadro(self._previa(imagem, cv2), [], inicio, regiao, (w, h))
                    try:
                        resultado = saida.get_nowait()
                    except queue.Empty:
                        resultado = None
                    if isinstance(resultado, Exception):
                        raise resultado
                    medido = visual.medir(atual, resultado, cv2, self.ignorar_avatar, self.alvo_id)
                    # A inferência recebe as posições confirmadas nesta mesma captura.
                    substituir(entrada, (imagem, medido))
                    self.enviar(medido)
                    self.fim.wait(max(0, 1/60 - (time.monotonic()-inicio)))
        finally:
            encerrado.set()
