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
    capturado: float  # segundos de time.perf_counter, na mesma base usada pela interface
    regiao: Regiao | None = None
    dimensoes: tuple[int, int] | None = None
    aviso: str = ""
    atraso_ms: int | None = None
    perfil: tuple[int, int] | None = None
    idade_ms: int | None = None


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
    escala: float = 1.
    limite_continuo: float = .34
    apoio: Referencia | None = None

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
        margem = max(32, round(w * (.065 if self.confirmada else .22)))
        local = (x-margem, y-margem, x+margem, y+margem)
        if self.confirmada:
            novo = self._buscar(quadro.imagem, cv2, minimo, local, proxima=True)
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
        px, py, fator = novo
        self.posicao, self.escala = (px, py), fator
        # A caixa e o recorte interno têm origens diferentes. Escale as
        # quatro bordas em torno do recorte medido, sem acumular translações.
        sx, sy = w / quadro.dimensoes[0], h / quadro.dimensoes[1]
        ox, oy = self.origem
        l, t, r, b = self.objeto.caixa
        dx, dy = (px-fator*ox)/sx, (py-fator*oy)/sy
        return replace(self.objeto, caixa=(l*fator+dx, t*fator+dy, r*fator+dx, b*fator+dy))

    def confirmar(self, quadro, cv2, minimo, permitir_apoio):
        """Uma segunda textura pode recuperar a posição em uma mudança de pose."""
        anterior, self.apoio = self.apoio, None
        d = self.localizar(quadro, cv2, minimo)
        if d is not None:
            if permitir_apoio and d.valida(Area(*quadro.dimensoes)):
                self.apoio = Referencia.criar(d, quadro)
            return d
        if not (permitir_apoio and anterior is not None
                and 0 < quadro.capturado - anterior.instante <= .060):
            return None
        # A posição anterior nunca vira um comando. Procure a textura na
        # imagem atual com verificação de ambiguidade e sem renovar o prazo.
        # Um acerto de apoio não pode gerar outro apoio em cadeia.
        return anterior.localizar(quadro, cv2, max(.84, minimo))

    def _buscar(self, imagem, cv2, minimo, limites, proxima=False):
        """Busca em escala reduzida e valida o melhor ajuste em cores."""
        import numpy as np
        th, tw = self.recorte.shape[:2]
        x1, y1, x2, y2 = limites
        inicio_x, inicio_y = max(0, x1), max(0, y1)
        janela = imagem[inicio_y:y2+2*th, inicio_x:x2+2*tw]
        if min(janela.shape[:2]) < 7:
            return None

        def tamanho(fator):
            return round(tw*fator), round(th*fator)

        def reduzir(a, passo):
            cinza = cv2.cvtColor(a, cv2.COLOR_BGR2GRAY)
            if passo == 1:
                return cinza
            return cv2.resize(cinza, (round(a.shape[1]/passo), round(a.shape[0]/passo)),
                              interpolation=cv2.INTER_AREA)

        passo = min(4, max(1, min(th, tw)//8))
        base = reduzir(janela, passo)
        textura = cv2.cvtColor(self.recorte, cv2.COLOR_BGR2GRAY)
        sx, sy = janela.shape[1]/base.shape[1], janela.shape[0]/base.shape[0]
        # Uma única miniatura da janela serve a todas as escalas.
        fatores = ((self.escala, self.escala*.91, self.escala*1.10) if proxima else
                   (1., .83, 1.20, .69, 1.44, 1.72))
        if passo == 1 and not proxima:
            fatores = (1.,)
        picos = []
        usados = set()
        for fator in fatores:
            w, h = round(tw*fator/sx), round(th*fator/sy)
            if ((w, h) in usados or not .55 <= fator <= 1.85 or min(w, h) < 5
                    or w > base.shape[1] or h > base.shape[0]):
                continue
            usados.add((w, h))
            modelo = cv2.resize(textura, (w, h), interpolation=cv2.INTER_AREA)
            mapa = cv2.matchTemplate(base, modelo, cv2.TM_CCOEFF_NORMED)
            py, px = np.unravel_index(mapa.argmax(), mapa.shape)
            melhor = float(mapa[py, px])
            if not math.isfinite(melhor) or melhor < minimo - .20:
                continue
            mx, my = max(2, w//2), max(2, h//2)
            mapa[max(0, py-my):py+my+1, max(0, px-mx):px+mx+1] = -1
            segundo = float(mapa.max())
            picos.append((melhor, segundo, float(px+w/2)*sx, float(py+h/2)*sy, fator))
            if melhor > .925:
                break
        if not picos:
            return None
        nota, segunda, cx, cy, fator = max(picos)
        # Dois máximos distantes, inclusive em escalas diferentes, podem ser
        # pessoas parecidas. Não use uma identidade ambígua.
        if segunda > nota - .055:
            return None
        for outra, _, x, y, f in picos:
            if outra > nota-.055 and (abs(x-cx) > tw*max(f, fator)*.5
                                      or abs(y-cy) > th*max(f, fator)*.5):
                return None

        cx, cy = inicio_x + cx, inicio_y + cy
        folga = 2*passo + 2
        ajuste = None
        for f in (fator, fator*.95, fator*1.05, fator*.90, fator*1.10):
            w, h = tamanho(f)
            if (w, h) == (tw, th):
                f = 1.
            if min(w, h) < 7 or not .55 <= f <= 1.85:
                continue
            x, y = round(cx-w/2), round(cy-h/2)
            l, t = max(0, x-folga), max(0, y-folga)
            detalhe = imagem[t:y+h+folga, l:x+w+folga]
            if detalhe.shape[0] < h or detalhe.shape[1] < w:
                continue
            amostra = self.recorte if f == 1. else cv2.resize(
                self.recorte, (w, h), interpolation=cv2.INTER_LINEAR)
            mapa = cv2.matchTemplate(detalhe, amostra, cv2.TM_CCOEFF_NORMED)
            py, px = np.unravel_index(mapa.argmax(), mapa.shape)
            nota = float(mapa[py, px])
            if math.isfinite(nota) and nota >= minimo and (ajuste is None or nota > ajuste[0]):
                ajuste = nota, l + int(px), t + int(py), f
                if nota > .93:
                    break
        return ajuste[1:] if ajuste else None


class ConfirmacaoVisual:
    """Confirma medições no quadro mais novo, entre duas inferências do YOLO."""

    VALIDADE = .28
    REVALIDAR_ATE = .45

    def _vigente(self, ref, instante):
        idade = instante - ref.instante
        return (0 <= idade <= self.VALIDADE or
                (self.VALIDADE < idade <= ref.limite_continuo
                 and ref.confirmada and ref.ultima_confirmacao is not None
                 and 0 < instante - ref.ultima_confirmacao <= .04))

    def __init__(self):
        self.referencias = []
        self.sessao = None
        self.ultimo = None
        self.atraso_ms = None
        self.anterior = self.perfil = None
        self.avatar_filtrado = False

    def medir(self, atual, resultado, cv2, ignorar_avatar=True, alvo_id=None):
        if self.sessao is not atual.regiao:
            self.sessao = atual.regiao
            self.referencias = []
            self.ultimo = self.atraso_ms = self.anterior = self.perfil = None
            self.avatar_filtrado = False
        if resultado is not None and (resultado.regiao is not atual.regiao
                or resultado.dimensoes != atual.dimensoes
                or resultado.capturado > atual.capturado
                or (self.ultimo is not None and resultado.capturado <= self.ultimo)):
            resultado = None
        anterior, self.anterior = self.anterior, atual
        area = Area(*atual.dimensoes)
        self.referencias = [r for r in self.referencias
                            if self._vigente(r, atual.capturado)]
        diretos = []
        if resultado is not None:
            self.perfil = resultado.perfil
            self.ultimo = resultado.capturado
            atraso = atual.capturado - self.ultimo
            self.atraso_ms = round(atraso * 1000)
            filtro = Selecao()
            filtro.atualizar(resultado.deteccoes, area, ignorar_avatar)
            self.avatar_filtrado = ignorar_avatar and not filtro.visiveis and any(
                d.valida(area) and d.primeiro_plano(area) for d in resultado.deteccoes)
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
            # Uma análise tardia só serve como referência de aparência.
            # Exija a mesma textura em duas capturas recentes e distintas.
            tardia = atraso > self.VALIDADE
            if not tardia or (atraso <= self.REVALIDAR_ATE and anterior is not None
                              and anterior.dimensoes == atual.dimensoes
                              and 0 < atual.capturado - anterior.capturado <= .08):
                for d in candidatos:
                    ref = Referencia.criar(d, resultado)
                    if ref is not None:
                        if tardia and ref.localizar(anterior, cv2, .86) is None:
                            continue
                        # Até a análise seguinte, somente confirmações fortes,
                        # sem falha ou intervalo superior a 40 ms, dão extensão.
                        ref.limite_continuo = max(.34, min(.80, 2*atraso + .05))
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
            estendida = atual.capturado - ref.instante > self.VALIDADE
            minimo = .86 if estendida else (.78 if antiga else .68)
            apoio = not estendida and alvo_id is not None and ref.objeto.id == alvo_id
            d = ref.confirmar(atual, cv2, minimo, apoio)
            if d is None or not d.valida(area):
                if not estendida:
                    manter.append(ref)
                continue
            manter.append(ref)
            x, y = d.ponto
            if antiga and any(v.caixa[0] <= x <= v.caixa[2] and
                              v.caixa[1] <= y <= v.caixa[3] for v in visiveis):
                continue
            visiveis.append(d)
        self.referencias = manter
        aviso = ""
        if self.ultimo is None:
            aviso = "AGUARDANDO DETECTOR"
        elif not visiveis and atual.capturado - self.ultimo > self.VALIDADE:
            aviso = "DETECTOR ATRASADO"
        elif not visiveis and self.referencias:
            aviso = "SEM CONFIRMAÇÃO"
        elif not visiveis and ignorar_avatar and self.avatar_filtrado:
            aviso = "PERSONAGEM FILTRADO"
        idade = None if self.ultimo is None else round((atual.capturado-self.ultimo)*1000)
        return replace(atual, deteccoes=visiveis, aviso=aviso, atraso_ms=self.atraso_ms,
                       perfil=self.perfil, idade_ms=idade)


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
            inicio = time.perf_counter()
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
                inicio = time.perf_counter()
                ok, imagem = video.read()
                if not ok:
                    return
                h, w = imagem.shape[:2]
                deteccoes = detectar(imagem, .25, inicio)
                self.enviar(Quadro(self._previa(imagem, cv2), deteccoes, inicio, None, (w, h)))
                self.fim.wait(max(0, intervalo - (time.perf_counter() - inicio)))

    @staticmethod
    def _previa(imagem, cv2):
        h, w = imagem.shape[:2]
        if w <= 960:
            return imagem
        return cv2.resize(imagem, (960, max(1, round(h * 960 / w))))

    def _tela(self, cv2, detectar):
        import mss
        import numpy as np

        # A captura e a rede já têm trabalhadores distintos. Não multiplique
        # os núcleos ocupados a cada conversão da prévia.
        cv2.setNumThreads(1)
        entrada, saida = queue.Queue(maxsize=1), queue.Queue(maxsize=1)
        ajustar = getattr(detectar, "ajustar", None)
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
                    if quadro.regiao is self.regiao and not self.fim.is_set():
                        perfil = detectar.lado if ajustar else None
                        substituir(saida, replace(quadro, deteccoes=deteccoes, perfil=perfil))
                        # Entregue antes de preparar outro formato. A fila
                        # unitária continua recebendo a captura mais recente.
                        if ajustar:
                            ajustar(time.perf_counter() - quadro.capturado)
                except Exception as erro:
                    substituir(saida, erro)
                    return

        visual = ConfirmacaoVisual()
        Thread(target=inferir, daemon=True).start()
        try:
            with mss.mss() as tela:
                while not self.fim.is_set():
                    regiao = self.regiao
                    if regiao is None or regiao != regiao_ativa():
                        self.fim.wait(.04)
                        continue
                    inicio = time.perf_counter()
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
                    self.fim.wait(max(0, 1/60 - (time.perf_counter()-inicio)))
        finally:
            encerrado.set()
