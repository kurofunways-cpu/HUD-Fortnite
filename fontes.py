"""Fontes do HUD. A demonstração roda sem baixar modelo ou carregar OpenCV."""
from __future__ import annotations

import math
import queue
import time
from contextlib import ExitStack
from dataclasses import dataclass
from pathlib import Path
from threading import Event, Thread

from circulo import Deteccao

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
    if caixas is None or caixas.id is None:
        return []
    linhas = zip(caixas.id.cpu().tolist(), caixas.xyxy.cpu().tolist(),
                 caixas.conf.cpu().tolist(), caixas.cls.cpu().tolist())
    return [Deteccao(int(i), tuple(caixa), float(conf), classes[int(classe)])
            for i, caixa, conf, classe in linhas if int(classe) in classes]


@dataclass
class Quadro:
    imagem: object
    deteccoes: list[Deteccao]
    capturado: float


class Fonte:
    """Uma fila por sessão. Um resultado de uma fonte encerrada nunca entra na próxima."""

    def __init__(self, caminho=None):
        self.caminho = caminho
        self.fim = Event()
        self.fila = queue.Queue(maxsize=1)
        self.thread = Thread(target=self._executar, daemon=True)

    def enviar(self, item):
        while not self.fim.is_set():
            try:
                self.fila.put(item, timeout=.05)
                return
            except queue.Full:
                continue

    def _executar(self):
        try:
            self._ler()
            self.enviar("Fim do vídeo.")
        except Exception as erro:
            self.enviar(f"Falha ao iniciar ou ler a fonte — {erro}")

    def _ler(self):
        import cv2
        import torch
        from ultralytics import YOLO

        if MODELO_EQUIPES.is_file():
            modelo = YOLO(str(MODELO_EQUIPES), task="detect")
            classes = classes_de_equipes(modelo.names)
            dispositivo, tamanho = "cpu", 640
        else:
            modelo = YOLO("yolo11n.pt")
            classes = {0: "desconhecido"}  # COCO 0 indica pessoa, sem equipe.
            dispositivo, tamanho = (0 if torch.cuda.is_available() else "cpu"), 512

        with ExitStack() as recursos:
            if self.caminho:
                video = cv2.VideoCapture(self.caminho)
                recursos.callback(video.release)
                if not video.isOpened():
                    raise RuntimeError("Não foi possível abrir o vídeo.")
                fps = video.get(cv2.CAP_PROP_FPS)
                intervalo = 1 / fps if 1 <= fps <= 240 else 1 / 30
            else:
                import mss
                import numpy as np
                tela = recursos.enter_context(mss.mss())
                monitor = tela.monitors[1]
                intervalo = .075

            while not self.fim.is_set():
                inicio = time.monotonic()
                if self.caminho:
                    ok, imagem = video.read()
                    if not ok:
                        return
                else:
                    imagem = cv2.cvtColor(np.asarray(tela.grab(monitor)), cv2.COLOR_BGRA2BGR)
                h, w = imagem.shape[:2]
                if w > 960:
                    imagem = cv2.resize(imagem, (960, max(1, round(h * 960 / w))))
                resultado = modelo.track(imagem, persist=True, tracker="botsort.yaml",
                                         classes=list(classes), conf=.25, imgsz=tamanho,
                                         verbose=False, device=dispositivo)[0]
                self.enviar(Quadro(imagem, extrair(resultado, classes), inicio))
                self.fim.wait(max(0, intervalo - (time.monotonic() - inicio)))
