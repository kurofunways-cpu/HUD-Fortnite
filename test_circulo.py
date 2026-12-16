"""Execute com python -m unittest -v. Não captura tela nem envia eventos reais."""
import math
import time
import tkinter as tk
import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

import app
import movimento
from circulo import MAXIMO, MINIMO, Area, Deteccao, Selecao, Vista
from fontes import Quadro, classes_de_equipes, demonstracao, extrair


def objeto(i, x, y, equipe="inimigo", conf=.9):
    return Deteccao(i, (x-10, y-15, x+10, y+15), conf, equipe)


class CirculoTest(unittest.TestCase):
    def setUp(self):
        self.area = Area(1000, 500, 20)
        self.s = Selecao()

    def escolher(self, *itens):
        self.s.atualizar(itens, self.area)
        return self.s.escolher(self.area)

    def test_borda_incluida_e_canto_excluido(self):
        borda = objeto(1, 560, 330)
        self.assertIs(self.escolher(borda), borda)
        self.assertIsNone(self.escolher(objeto(1, 560, 330.01), objeto(2, 590, 340)))

    def test_nao_basta_a_caixa_tocar_o_circulo(self):
        self.assertIsNone(self.escolher(objeto(1, 601, 250)))

    def test_mais_proximo_e_desempate(self):
        fora = objeto(1, 450, 110)
        a, b = objeto(2, 510, 250), objeto(3, 500, 241)
        self.assertIs(self.escolher(a, fora, b), b)
        self.assertIs(self.escolher(objeto(4, 490, 250, conf=.5), a), a)
        self.assertIs(self.escolher(objeto(5, 490, 250), a), a)

    def test_nao_segue_aliado_ou_desconhecido(self):
        amigo, pessoa = objeto(1, 500, 250, "aliado"), objeto(2, 480, 250, "desconhecido")
        alvo = objeto(3, 530, 250)
        self.assertIs(self.escolher(amigo, pessoa, alvo), alvo)
        self.assertFalse(self.s.marcar(500, 250))
        self.assertIsNone(self.escolher(amigo, pessoa))

    def test_marcacao_nao_salta_para_outro_id(self):
        d = objeto(1, 490, 250, "desconhecido")
        self.assertIsNone(self.escolher(d))
        self.assertTrue(self.s.marcar(*d.ponto))
        self.assertIs(self.s.escolher(self.area), d)
        self.assertIsNone(self.escolher(objeto(2, *d.ponto, "desconhecido")))
        self.assertIsNone(self.escolher(d))

    def test_sem_id_invalido_e_fora_de_tela(self):
        self.assertIsNone(self.escolher(objeto(None, 500, 250), objeto(4, math.nan, 250),
                                        Deteccao(3, (501, 251, 499, 249), equipe="inimigo"),
                                        Deteccao(2, (-4, 10, 1000, 460), equipe="inimigo")))

    def test_ignorar_avatar(self):
        d = Deteccao(1, (400, 100, 600, 450), equipe="inimigo")
        self.assertIsNone(self.escolher(d))
        self.s.atualizar([d], self.area, ignorar_avatar=False)
        self.assertIs(self.s.escolher(self.area), d)

    def test_marcacao_ambigua_e_perda(self):
        a, b = [objeto(i, 500, 250, "desconhecido") for i in [1, 2]]
        self.escolher(a, b)
        self.assertFalse(self.s.marcar(500, 250))
        self.escolher(a)
        self.s.marcar(500, 250)
        self.s.marcar(500, 250)
        self.assertIsNone(self.s.escolher(self.area))
        self.s.marcar(500, 250)
        self.assertIsNone(self.escolher())
        self.assertIsNone(self.escolher(a))

    def test_sai_do_raio_ou_raio_encolhe(self):
        dentro = objeto(1, 590, 250)
        self.assertIs(self.escolher(dentro), dentro)
        self.assertIsNone(self.s.escolher(Area(1000, 500, 17)))
        self.assertIsNone(self.escolher(objeto(1, 602, 250)))
        self.assertIs(self.escolher(dentro), dentro)

    def test_vista_com_barras_e_resolucoes_diferentes(self):
        for a in [self.area, Area(360, 640), Area(951, 527), Area(1600, 500)]:
            v = Vista(a, 801, 549)
            x, y = v.projetar(a.centro[0]+a.raio, a.centro[1])
            self.assertTrue(v.na_borda(x, y))
            self.assertEqual(v.arrastar(x, y), a.percentual)
            self.assertAlmostEqual(v.original(x, y)[0], a.centro[0]+a.raio)
            self.assertEqual(v.arrastar(400.5, 274.5), MINIMO)
            self.assertEqual(v.arrastar(5000, 5000), MAXIMO)

    def test_demo_aliado_no_centro_e_intervalos_sem_alvo(self):
        vistos = set()
        for n in range(1200):
            area = Area(960, 540)
            self.s.atualizar(demonstracao(n/30), area)
            d = self.s.escolher(area)
            vistos.add(d.id if d else None)
            if d:
                self.assertTrue(area.contem(d.ponto))
        self.assertEqual(vistos, {1, 2, None})


class FontesTest(unittest.TestCase):
    def test_classes_do_modelo(self):
        with self.assertRaises(ValueError):
            classes_de_equipes({0: "person"})
        self.assertEqual(classes_de_equipes({0: "ALLY", 1: "enemy", 2: "person"}),
                         {0: "aliado", 1: "inimigo"})

    def test_ler_caixas_yolo(self):
        def tensor(valores):
            t = Mock()
            t.cpu.return_value.tolist.return_value = valores
            return t
        caixas = SimpleNamespace(id=tensor([7]), cls=tensor([0]),
                                 xyxy=tensor([[0, 20, 40, 60]]), conf=tensor([.8]))
        r = SimpleNamespace(boxes=caixas)
        self.assertEqual(extrair(r, {0: "desconhecido"}), [Deteccao(7, (0, 20, 40, 60), .8)])
        self.assertEqual(extrair(r, {1: "inimigo"}), [])
        caixas.id = None
        self.assertEqual(extrair(r, {0: "inimigo"}), [])

    def test_titulo_de_aba_nao_e_foco(self):
        with patch("movimento.nome_janela_ativa", return_value="GitHub HUD-Fortnite"):
            self.assertFalse(movimento.janela_fortnite_ativa())


class JanelaTest(unittest.TestCase):
    """Variáveis reais do Tcl, sem exigir display, Windows ou modelo instalado."""

    def setUp(self):
        tcl = tk.Tcl()
        self.h = h = app.HUD.__new__(app.HUD)
        h.root = Mock()
        h.canvas = Mock()
        h.canvas.winfo_width.return_value = 1000
        h.canvas.winfo_height.return_value = 700
        h.dimensoes = (1000, 500)
        h.percentual = tk.IntVar(tcl, 20)
        h.percentual.trace_add("write", h._redimensionar)
        h.ignorar = tk.BooleanVar(tcl, True)
        h.controle = tk.BooleanVar(tcl, True)
        h.ganho = tk.DoubleVar(tcl, .26)
        h.info, h.estado, h.medida = (tk.StringVar(tcl) for _ in range(3))
        h.modo, h.ativo, h.arrastando = "tela", True, False
        h.selecao = Selecao()
        h.deteccoes = [objeto(1, 575, 250)]
        h.imagem, h.foto = None, None
        h.ultima_mudanca, h.instante = 0., time.monotonic()
        h._filtrar()

    def test_arrastar_borda_limpa_alvo_imediatamente(self):
        h = self.h
        self.assertEqual(h.estado.get(), "Alvo  #1")
        h._pressionar(SimpleNamespace(x=600, y=350))
        self.assertTrue(h.arrastando)
        h._arrastar(SimpleNamespace(x=500, y=300))
        self.assertEqual(h.percentual.get(), 10)
        self.assertEqual(h.estado.get(), "Sem alvo")
        h._soltar(None)
        self.assertFalse(h.arrastando)
        h._roda(SimpleNamespace(num=4))
        self.assertEqual(h.percentual.get(), 11)
        h._roda(SimpleNamespace(num=5))
        self.assertEqual(h.percentual.get(), 10)

    @patch("app.janela_fortnite_ativa", return_value=True)
    @patch("app.mover_relativo")
    def test_nenhum_evento_fora_do_raio_ou_sem_foco(self, mover, foco):
        h = self.h
        h._mover()
        mover.assert_called_once()
        mover.reset_mock()
        for campo, valor in [("modo", "video"), ("modo", "demo"), ("arrastando", True),
                              ("ativo", False), ("instante", 0), ("ultima_mudanca", h.instante)]:
            antigo = getattr(h, campo)
            setattr(h, campo, valor)
            h._mover()
            setattr(h, campo, antigo)
        foco.return_value = False
        h._mover()
        foco.return_value = True
        h.selecao.atualizar([objeto(1, 601, 250)], h.area)
        h._mover()
        h.selecao.atualizar([], h.area)
        h._mover()
        mover.assert_not_called()

    @patch("app.mover_relativo")
    def test_quadro_antigo_nao_reaproveita_id(self, mover):
        h = self.h
        h._fundo = Mock()
        h.quadros, h.atrasado = 0, False
        h.listener = None
        h._quadro(Quadro(SimpleNamespace(shape=(500, 1000, 3)), h.deteccoes, time.monotonic()-1))
        self.assertIsNone(h._alvo())
        self.assertEqual(h.selecao.visiveis, [])
        mover.assert_not_called()

    @patch("app.janela_fortnite_ativa", return_value=True)
    @patch("app.mover_relativo")
    def test_reducao_bloqueia_quadro_pendente_e_novo_quadro_revalida(self, mover, foco):
        h = self.h
        h._fundo = Mock()
        h.quadros, h.atrasado = 0, False
        h.listener = Mock()
        imagem = SimpleNamespace(shape=(500, 1000, 3))
        anterior = time.monotonic() - .02
        h.percentual.set(10)
        h._quadro(Quadro(imagem, [objeto(1, 540, 250)], anterior))
        mover.assert_not_called()
        h._quadro(Quadro(imagem, [objeto(1, 575, 250)], time.monotonic()))
        mover.assert_not_called()
        h._quadro(Quadro(imagem, [objeto(1, 540, 250)], time.monotonic()))
        mover.assert_called_once()

    def test_pausa_e_retomada_nao_reativam_controle(self):
        h = self.h
        h._controles = Mock()
        h._alternar()
        self.assertIsNone(h._alvo())
        self.assertFalse(h.controle.get())
        h._alternar()
        self.assertFalse(h.controle.get())

    def test_clique_no_video_em_escala_diferente(self):
        h = self.h
        h.modo = "video"
        h.canvas.winfo_width.return_value = 720
        h.deteccoes = [objeto(4, 540, 245, "desconhecido")]
        h._filtrar()
        self.assertIsNone(h._alvo())
        x, y = h.vista.projetar(540, 245)
        h._pressionar(SimpleNamespace(x=x, y=y))
        self.assertEqual(h._alvo().id, 4)
        h._limpar()
        self.assertIsNone(h._alvo())
