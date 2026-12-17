"""Execute com python -m unittest -v. Não captura tela nem envia eventos reais."""
import math
import time
import tkinter as tk
import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

import app
import movimento
import tela
from movimento import Acompanhamento
from tela import Regiao
from circulo import MAXIMO, MINIMO, Area, Deteccao, MiraVisual, Selecao, Vista
from fontes import ConfirmacaoVisual, Fonte, Quadro, classes_de_equipes, demonstracao, extrair

try:
    import cv2
    import numpy as np
except ImportError:
    cv2 = None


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

    def test_ignora_aliado_e_classe_nao_mapeada(self):
        amigo, outro = objeto(1, 500, 250, "aliado"), objeto(2, 480, 250, "outra")
        alvo = objeto(3, 530, 250)
        self.assertIs(self.escolher(amigo, outro, alvo), alvo)
        self.assertIsNone(self.escolher(amigo, outro))

    def test_pessoa_entra_sai_e_reentra_sem_interacao(self):
        for x, dentro in ((605, False), (600, True), (555, True), (399, False), (405, True)):
            pessoa = objeto(1, x, 250, "pessoa")
            self.assertIs(self.escolher(pessoa), pessoa if dentro else None)
        self.assertIsNone(self.escolher())
        self.assertIsNotNone(self.escolher(objeto(9, 580, 250, "pessoa")))

    def test_coordenadas_invalidas_e_fora_de_tela(self):
        self.assertIsNone(self.escolher(objeto(4, math.nan, 250),
                                        Deteccao(3, (501, 251, 499, 249), equipe="inimigo"),
                                        Deteccao(2, (-4, 10, 1000, 460), equipe="inimigo")))

    def test_jogador_proximo_na_base_nao_e_o_avatar(self):
        area = Area(1920, 1200, 22)
        avatar = Deteccao(1, (555, 500, 930, 1198))
        for bordas in [(917, 502, 1204, 1067), (766, 513, 1074, 1083),
                       (827, 491, 1151, 1085), (806, 506, 1142, 1086)]:
            pessoa = Deteccao(2, bordas, .55)
            self.s.atualizar([avatar, pessoa], area)
            self.assertEqual(self.s.visiveis, [pessoa])
            self.assertIs(self.s.escolher(area), pessoa)

    def test_ignorar_avatar(self):
        d = Deteccao(1, (400, 100, 600, 450), equipe="inimigo")
        self.assertIsNone(self.escolher(d))
        self.s.atualizar([d], self.area, ignorar_avatar=False)
        self.assertIs(self.s.escolher(self.area), d)

    def test_sem_id_seleciona_so_no_quadro_atual(self):
        a, b = [objeto(None, x, 250, "pessoa") for x in (560, 510)]
        self.assertIs(self.escolher(a, b), b)
        self.assertIsNone(self.s.id_atual)
        self.assertIsNone(self.escolher())
        self.assertIs(self.escolher(a), a)
        outro = objeto(4, 505, 250, "pessoa")
        self.assertIs(self.escolher(a, outro), outro)
        self.assertIsNone(self.escolher(objeto(None, 500, 250, "aliado")))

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
        self.assertEqual(extrair(r, {0: "pessoa"}), [Deteccao(7, (0, 20, 40, 60), .8)])
        self.assertEqual(extrair(r, {1: "inimigo"}), [])
        caixas.id = None
        self.assertEqual(extrair(r, {0: "inimigo"}), [Deteccao(None, (0, 20, 40, 60), .8, "inimigo")])
        self.assertEqual(extrair(SimpleNamespace(boxes=None), {0: "pessoa"}), [])

    def test_fila_ao_vivo_prioriza_ultimo_quadro_da_sessao(self):
        fonte = Fonte()
        fonte.regiao = JANELA
        a, b = [Quadro(None, [], t, JANELA) for t in (1, 2)]
        fonte.enviar(a)
        fonte.enviar(b)
        fonte.enviar(Quadro(None, [], 3, Regiao(7, -1000, 40, 1000, 500)))
        self.assertIs(fonte.fila.get_nowait(), b)
        self.assertTrue(fonte.fila.empty())

    @patch("fontes.MODELO_EQUIPES")
    @patch("fontes.regiao_ativa")
    def test_captura_recorta_a_janela_e_reduz_so_a_previa(self, foco, modelo):
        from unittest.mock import MagicMock
        modulos = {nome: MagicMock() for nome in ("mss", "numpy", "cv2", "detector")}
        fonte = Fonte()
        fonte.regiao = foco.return_value = Regiao(42, -1600, 40, 1600, 900)
        modelo.is_file.return_value = False
        cv2 = modulos["cv2"]
        cv2.cvtColor.return_value.shape = (900, 1600, 3)
        detector = modulos["detector"].Detector.return_value
        detector.return_value = []
        quadros = []

        def receber(quadro):
            quadros.append(quadro)
            if quadro.atraso_ms is not None or len(quadros) >= 30:
                fonte.fim.set()

        fonte.enviar = receber
        with patch.dict("sys.modules", modulos), patch("fontes.atenuar_reticulo"):
            fonte._ler()
        captura = modulos["mss"].mss.return_value.__enter__.return_value
        captura.grab.assert_called_with(fonte.regiao.captura())
        self.assertIsNotNone(quadros[-1].atraso_ms)
        self.assertEqual(detector.call_args.args[1], .10)
        self.assertIs(detector.call_args.args[0], cv2.cvtColor.return_value)
        cv2.resize.assert_called_with(cv2.cvtColor.return_value, (960, 540))
        self.assertIs(quadros[0].regiao, fonte.regiao)
        self.assertEqual(quadros[0].dimensoes, (1600, 900))
        self.assertIs(quadros[0].imagem, cv2.resize.return_value)

    def test_titulo_de_aba_nao_e_foco(self):
        with patch("tela.WINDOWS", True), patch("tela.win", create=True) as win:
            def texto(hwnd, buf, tam):
                buf.value = "GitHub HUD-Fortnite"
                return len(buf.value)
            win.GetWindowTextW.side_effect = texto
            self.assertIsNone(tela.regiao_ativa())
            win.GetClientRect.assert_not_called()


JANELA = Regiao(7, -1000, 40, 1000, 500)


@unittest.skipIf(cv2 is None, "Requer as dependências de vídeo do projeto.")
class VisualTest(unittest.TestCase):
    def setUp(self):
        self.cv = ConfirmacaoVisual()
        self.regiao = Regiao(7, 0, 0, 1280, 720)
        self.caixa = Deteccao(3, (440, 220, 560, 500), .89)
        rng = np.random.default_rng(42)
        # Textura fixa em uma pessoa simulada. A prévia tem metade da resolução.
        self.textura = rng.integers(30, 230, size=(35, 15, 3), dtype=np.uint8)
        self.textura = self.textura.repeat(4, axis=0).repeat(4, axis=1)
        self.base = self.quadro(0, [self.caixa])

    def quadro(self, t, deteccoes=(), x=0, y=0, vazio=False, duplo=False):
        imagem = np.full((360, 640, 3), 24, dtype=np.uint8)
        if not vazio:
            imagem[110+y:250+y, 220+x:280+x] = self.textura
            if duplo:
                imagem[110:250, 320:380] = self.textura
        return Quadro(imagem, list(deteccoes), t, self.regiao, (1280, 720))

    def medir(self, atual, ref=None):
        return self.cv.medir(atual, ref, cv2, alvo_id=3)

    def test_movimento_manual_e_mudanca_de_sentido(self):
        for i, x in enumerate([99, 60, 25, -14, -60, -8, 24]):
            q = self.medir(self.quadro(.04+.02*i, x=x, y=-8), self.base if i == 0 else None)
            self.assertEqual(len(q.deteccoes), 1)
            self.assertEqual(q.deteccoes[0].ponto, (500+2*x, 344))
            self.assertEqual(q.deteccoes[0].id, 3)

    def test_giro_rapido_entre_captura_e_primeira_deteccao(self):
        # 310 px de deslocamento na prévia. A janela antiga só cobria 141.
        origem = Deteccao(3, (40, 220, 160, 500), .89)
        inicial = self.quadro(0, [origem], x=-200)
        q = self.medir(self.quadro(.10, x=110), inicial)
        self.assertEqual([d.ponto for d in q.deteccoes], [(720, 360)])
        self.assertTrue(Area(*q.dimensoes).contem(q.deteccoes[0].ponto))

    def test_busca_ampla_depois_de_confirmar_posicao_local(self):
        self.medir(self.quadro(.03), self.base)
        q = self.medir(self.quadro(.05, x=195))
        self.assertEqual(q.deteccoes[0].ponto, (890, 360))
        self.assertEqual(q.deteccoes[0].id, 3)
        self.assertFalse(Area(*q.dimensoes).contem(q.deteccoes[0].ponto))
        q = self.medir(self.quadro(.07, x=-4))
        self.assertEqual(q.deteccoes[0].ponto, (492, 360))

    def test_reaquisicao_exige_textura_comprovada(self):
        self.medir(self.quadro(.03), self.base)
        self.assertEqual(self.medir(self.quadro(.07, vazio=True)).deteccoes, [])
        self.assertEqual(self.medir(self.quadro(.09, duplo=True)).deteccoes, [])

    def test_seis_jogadores_na_janela_mas_so_um_dentro_do_raio(self):
        imagem = np.full((360, 640, 3), 24, dtype=np.uint8)
        caixas = []
        rng = np.random.default_rng(42)
        for i, x in enumerate((40, 145, 210, 315, 480, 595)):
            bloco = rng.integers(30, 230, size=(24, 10, 3), dtype=np.uint8)
            imagem[132:228, x-20:x+20] = bloco.repeat(4, axis=0).repeat(4, axis=1)
            caixas.append(Deteccao(i, (2*x-40, 264, 2*x+40, 456), .9))
        analise = Quadro(imagem, caixas, 1., self.regiao, (1280, 720))
        atual = Quadro(imagem.copy(), [], 1.08, self.regiao, (1280, 720))
        resultado = self.cv.medir(atual, analise, cv2)
        self.assertEqual({d.id for d in resultado.deteccoes}, set(range(6)))
        area, selecao = Area(1280, 720), Selecao()
        selecao.atualizar(resultado.deteccoes, area)
        self.assertEqual(selecao.escolher(area).id, 3)

    def test_referencia_encoberta_pode_ser_substituida_por_textura_reconfirmada(self):
        self.medir(self.quadro(.03), self.base)
        encoberta = self.quadro(.07, [self.caixa])
        encoberta.imagem[110:250, 220:280] = np.flip(self.textura, axis=0)
        q = self.medir(self.quadro(.11, x=20), encoberta)
        self.assertEqual([d.ponto for d in q.deteccoes], [(540, 360)])
        q = self.medir(self.quadro(.13, vazio=True))
        self.assertFalse(q.deteccoes)

    def test_mira_em_movimento_desde_primeira_analise(self):
        for i, deslocamento in enumerate([8, 24, 35, 44, 37, 15, 20, 33]):
            q = self.medir(self.quadro(.08+i/60, x=deslocamento), self.base if i == 0 else None)
            self.assertEqual(len(q.deteccoes), 1)
            self.assertEqual(q.deteccoes[0].ponto, (500+2*deslocamento, 360))

    def test_perda_breve_com_imagem_confirmada_e_limite_temporal(self):
        self.medir(self.quadro(.03), self.base)
        falha = self.quadro(.07)
        q = self.medir(self.quadro(.11, x=20), falha)
        self.assertEqual(q.deteccoes[0].ponto, (540, 360))
        self.assertEqual(self.medir(self.quadro(.281)).deteccoes, [])

    def test_extensao_curta_so_com_confirmacoes_continuas(self):
        self.medir(self.quadro(.03), self.base)
        for t in (.26, .28, .30, .32, .339):
            self.assertTrue(self.medir(self.quadro(t)).deteccoes)
        self.assertFalse(self.medir(self.quadro(.341)).deteccoes)

    def test_extensao_nao_aceita_imagem_vazia(self):
        self.medir(self.quadro(.03), self.base)
        self.medir(self.quadro(.27))
        self.assertFalse(self.medir(self.quadro(.29, vazio=True)).deteccoes)

    def test_sem_evidencia_visual_nao_reutiliza_posicao(self):
        self.medir(self.quadro(.03), self.base)
        q = self.medir(self.quadro(.08, vazio=True))
        self.assertEqual(q.deteccoes, [])
        self.assertEqual(q.aviso, "SEM CONFIRMAÇÃO")
        self.assertEqual(self.medir(self.quadro(.11, x=6)).deteccoes[0].ponto, (512, 360))

    def test_apoio_reconfirma_no_quadro_atual_sem_encadear(self):
        self.medir(self.quadro(.03), self.base)
        ref = self.cv.referencias[0]
        self.assertIsNotNone(ref.apoio)
        with patch.object(ref, "localizar", return_value=None):
            medida = self.medir(self.quadro(.05, x=20))
            self.assertEqual([d.ponto for d in medida.deteccoes], [(540, 360)])
            self.assertIsNone(ref.apoio)
            self.assertFalse(self.medir(self.quadro(.07, x=25)).deteccoes)

    def test_apoio_descarta_quadro_antigo_ou_vazio(self):
        for tempo, vazio in [(.10, False), (.05, True)]:
            self.cv = ConfirmacaoVisual()
            self.medir(self.quadro(.03), self.base)
            ref = self.cv.referencias[0]
            with patch.object(ref, "localizar", return_value=None):
                self.assertFalse(self.medir(self.quadro(tempo, vazio=vazio)).deteccoes)

    def test_distingue_avatar_filtrado_de_ausencia_de_caixa(self):
        avatar = Deteccao(7, (330, 210, 655, 715), .75)
        q = self.medir(self.quadro(.04), self.quadro(0, [avatar]))
        self.assertEqual(q.aviso, "PERSONAGEM FILTRADO")
        self.assertFalse(q.deteccoes)
        q = self.medir(self.quadro(.10), self.quadro(.06))
        self.assertEqual(q.aviso, "")
        self.assertFalse(q.deteccoes)

    def test_segundo_pico_ambiguo_nao_move(self):
        self.assertEqual(self.medir(self.quadro(.06, duplo=True), self.base).deteccoes, [])

    def test_confirmacao_fraca_nao_inicia_outro_id(self):
        fraca = Deteccao(3, self.caixa.caixa, .14)
        self.assertEqual(self.medir(self.quadro(.02), self.quadro(0, [fraca])).deteccoes, [])
        self.medir(self.quadro(.06), self.quadro(.04, [self.caixa]))
        q = self.medir(self.quadro(.12, x=8), self.quadro(.1, [fraca]))
        self.assertEqual(q.deteccoes[0].confianca, .14)
        self.assertEqual(q.deteccoes[0].ponto, (516, 360))

    def test_deteccao_de_outra_pessoa_nao_apaga_referencia_visivel(self):
        self.medir(self.quadro(.03), self.base)
        outra = Deteccao(11, (825, 80, 935, 210))
        q = self.medir(self.quadro(.12, x=10), self.quadro(.05, [outra]))
        self.assertEqual([d.id for d in q.deteccoes], [3])

    def test_aliado_cancela_id_e_referencia(self):
        self.medir(self.quadro(.04), self.base)
        aliado = Deteccao(3, self.caixa.caixa, .85, "aliado")
        q = self.medir(self.quadro(.1), self.quadro(.08, [aliado]))
        s = Selecao()
        area = Area(*q.dimensoes)
        s.atualizar(q.deteccoes, area)
        self.assertIsNone(s.escolher(area))

    def test_sem_movimento_fora_da_area_apos_correcao_visual(self):
        q = self.medir(self.quadro(.05, x=-80), self.base)
        s = Selecao()
        area = Area(*q.dimensoes)
        self.assertTrue(area.contem(self.caixa.ponto))
        self.assertFalse(area.contem(q.deteccoes[0].ponto))
        s.atualizar(q.deteccoes, area)
        self.assertIsNone(s.escolher(area))

    def test_nova_sessao_mesma_geometria_e_resultado_antigo(self):
        self.medir(self.quadro(.04), self.base)
        self.regiao = Regiao(7, 0, 0, 1280, 720)
        q = self.medir(self.quadro(.1), self.base)
        self.assertEqual(q.deteccoes, [])
        self.assertIsNone(q.atraso_ms)

    def test_atraso_de_400_ms_com_movimento_e_entrada_no_circulo(self):
        area, selecao = Area(1280, 720, 10), Selecao()
        self.assertFalse(area.contem(self.caixa.ponto))
        self.medir(self.quadro(.38, x=20))
        self.base.perfil = (416, 256)
        q = self.medir(self.quadro(.40, x=50), self.base)
        self.assertEqual(q.atraso_ms, 400)
        self.assertEqual(q.perfil, (416, 256))
        self.assertEqual(q.aviso, "")
        selecao.atualizar(q.deteccoes, area)
        self.assertEqual(selecao.escolher(area).ponto, (600, 360))
        q = self.medir(self.quadro(.42, x=125))
        self.assertEqual(q.idade_ms, 420)
        self.assertEqual(q.deteccoes[0].ponto, (750, 360))
        selecao.atualizar(q.deteccoes, area)
        self.assertIsNone(selecao.escolher(area))

    def test_resultado_tardio_exige_duas_imagens_recentes(self):
        for anterior, atual in [(self.quadro(.38, vazio=True), self.quadro(.4)),
                                (self.quadro(.38), self.quadro(.4, vazio=True)),
                                (self.quadro(.38, duplo=True), self.quadro(.4)),
                                (self.quadro(.2), self.quadro(.4)),
                                (self.quadro(.48), self.quadro(.5))]:
            self.cv = ConfirmacaoVisual()
            self.medir(anterior)
            q = self.medir(atual, self.base)
            self.assertFalse(q.deteccoes)
            self.assertEqual(q.aviso, "DETECTOR ATRASADO")

    def test_validacao_tardia_nao_atravessa_troca_de_foco(self):
        self.medir(self.quadro(.38))
        self.regiao = Regiao(7, 0, 0, 1280, 720)
        q = self.medir(self.quadro(.4), self.quadro(0, [self.caixa]))
        self.assertFalse(q.deteccoes)

    def test_perda_apos_atraso_interrompe_extensao(self):
        self.medir(self.quadro(.38))
        self.assertTrue(self.medir(self.quadro(.40), self.base).deteccoes)
        self.assertFalse(self.medir(self.quadro(.42, vazio=True)).deteccoes)
        self.assertFalse(self.medir(self.quadro(.44)).deteccoes)

    def test_validacao_continua_tem_prazo_maximo(self):
        self.medir(self.quadro(.38))
        self.medir(self.quadro(.40), self.base)
        for i in range(41, 81):
            self.assertTrue(self.medir(self.quadro(i/100)).deteccoes)
        self.assertFalse(self.medir(self.quadro(.81)).deteccoes)

    def test_mudanca_simultanea_de_tamanho_e_posicao(self):
        atual = self.quadro(.15, vazio=True)
        atual.imagem[96:264, 294:366] = cv2.resize(
            self.textura, (72, 168), interpolation=cv2.INTER_LINEAR)
        q = self.medir(atual, self.base)
        self.assertEqual(len(q.deteccoes), 1)
        self.assertLess(math.dist(q.deteccoes[0].ponto, (660, 360)), 5)
        self.assertAlmostEqual(q.deteccoes[0].caixa[3]-q.deteccoes[0].caixa[1],
                               336, delta=12)

    def test_inferencia_lenta_nao_reaparece_com_data_recente(self):
        q = self.medir(self.quadro(.4), self.base)
        self.assertEqual(q.deteccoes, [])
        self.assertEqual(q.aviso, "DETECTOR ATRASADO")
        self.assertEqual(q.atraso_ms, 400)


def pacote(x, y, dispositivo=1, flags=0, extra=0):
    p = movimento._PacoteMouse(dx=x, dy=y, flags=flags, extra=extra)
    p.cabecalho.dispositivo = dispositivo
    return p


class MouseManualTest(unittest.TestCase):
    def test_ignora_retorno_do_hud_absoluto_e_sem_dispositivo(self):
        m = movimento.MouseManual()
        for p in (pacote(5, 5, extra=movimento._MARCA_HUD), pacote(5, 5, flags=1),
                  pacote(5, 5, dispositivo=None), pacote(0, 0)):
            m.receber(p, 1.002)
        self.assertEqual(m.ajustar((7, 3), 1., 1.003), (7, 3))
        self.assertIsNone(m.ultimo)

    def test_descarta_atraso_e_limita_saltos_sem_saldo(self):
        m = movimento.MouseManual()
        m.receber(pacote(4, -2), 5.003)
        self.assertEqual(m.ajustar((0, 0), 5., 5.050), (0, 0))
        m.receber(pacote(900, -900), 5.051)
        self.assertEqual(m.ajustar((0, 0), 5., 5.052), (-60, 60))
        self.assertEqual(m.ajustar((0, 0), 5., 5.053), (0, 0))
        m.receber(pacote(-50, 50), 5.054)
        self.assertEqual(m.ajustar((120, -120), 5., 5.055), (144, -144))

    @unittest.skipUnless(tela.WINDOWS, "Requer o Windows e o Tk")
    def test_registra_e_remove_na_janela_do_proprio_tk(self):
        import ctypes
        self.assertEqual(ctypes.sizeof(movimento._PacoteMouse), 48 if ctypes.sizeof(ctypes.c_void_p) == 8 else 40)
        raiz = tk.Tk()
        self.addCleanup(raiz.destroy)
        raiz.withdraw()
        m = movimento.MouseManual()
        self.addCleanup(m.fechar)
        for _ in range(2):
            m.abrir(raiz.winfo_id())
            self.assertFalse(m.falha)
            self.assertEqual(m.janela, raiz.winfo_id())
            raiz.update()
            # Testar a passagem pelo callback nativo do Tk sem gerar um
            # movimento real. A mensagem de teste é privada desta janela.
            enviar = ctypes.WinDLL("user32").SendMessageW
            enviar.argtypes = movimento._args
            enviar.restype = ctypes.c_ssize_t
            simulado = pacote(-3, 7)

            def ler(handle, comando, destino, tamanho, cabecalho):
                ctypes.memmove(destino, ctypes.byref(simulado), ctypes.sizeof(simulado))
                return ctypes.sizeof(simulado)

            m.limpar()
            with (patch.object(movimento, "_WM_INPUT", 0x8000 + 51),
                  patch.object(movimento._user, "GetRawInputData", side_effect=ler) as leitura,
                  patch.object(movimento._user, "GetMessageTime", return_value=1000),
                  patch.object(movimento, "_tick", return_value=1001),
                  patch("movimento.time.perf_counter", return_value=5.)):
                enviar(raiz.winfo_id(), movimento._WM_INPUT, 0, 0)
                self.assertEqual(m.consumir(4.99, 5.), (-3, 7))
                m.fechar()
                enviar(raiz.winfo_id(), movimento._WM_INPUT, 0, 0)
                leitura.assert_called_once()
            self.assertIsNone(m.janela)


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
        h.camera = Acompanhamento()
        h.mouse = movimento.MouseManual()
        h.resumo = app.ResumoAoVivo()
        h.aviso_visual, h.atraso_ms, h.ultima_previa = "", None, 0.
        h.atrasado = False
        h.quadros = 0
        h.ganho = tk.DoubleVar(tcl, .26)
        h.info, h.estado, h.medida = (tk.StringVar(tcl) for _ in range(3))
        h.modo, h.ativo, h.arrastando = "tela", True, False
        h.selecao = Selecao()
        h.mira = MiraVisual()
        h.regiao = JANELA
        h.aro, h.fonte = Mock(), Mock()
        h.mostrar_aro = tk.BooleanVar(tcl, True)
        h.pressionadas = set()
        h.deteccoes = [objeto(1, 575, 250)]
        h.imagem, h.foto = None, None
        h.ultima_mudanca, h.instante = 0., time.perf_counter()
        h._filtrar()

    @patch("app.teclas_ativas", return_value=set())
    @patch("app.regiao_ativa", return_value=JANELA)
    @patch("app.mover_relativo", return_value=True)
    @patch("app.time.perf_counter", return_value=10.)
    def test_mao_em_movimento_entre_capturas_inclusive_no_centro(self, tempo, mover, foco, teclas):
        h = self.h
        h.instante = 0.
        h.anterior = h.inicio_contagem = tempo()
        h.mouse.abrir = Mock()
        h.fonte.fila = app.queue.Queue()
        h._fundo = Mock()
        imagem = SimpleNamespace(shape=(500, 1000, 3))
        # A mão já estava em movimento na primeira medição. O comando
        # só desconta o que veio DEPOIS da captura, em ambos os eixos.
        h.mouse.receber(pacote(15, 11), 9.991)
        h.fonte.fila.put(Quadro(imagem, [objeto(3, 500, 250)], 9.995, h.regiao))
        h.mouse.receber(pacote(3, -2), 9.999)
        h._ciclo()
        mover.assert_called_once_with(-3, 2)
        self.assertIn("MOUSE", h.aro.mostrar.call_args.args[-1])
        tempo.return_value += .004
        h.mouse.receber(pacote(-4, 2), tempo())
        h.mouse.receber(pacote(-1, -3), tempo())
        h._ciclo()
        mover.assert_called_with(5, 1)
        tempo.return_value += .004
        h._ciclo()
        self.assertEqual(mover.call_count, 2)
        self.assertEqual(h.resumo.quadros, 1)
        self.assertEqual(h.resumo.aceitos, 2)
        self.assertEqual(h.camera.anterior, 9.995)
        teclas.return_value = {"esc"}
        h._controles = Mock()
        h.mouse.receber(pacote(9, -5), tempo())
        h._ciclo()
        self.assertFalse(h.ativo)
        self.assertEqual(mover.call_count, 2)
        self.assertIsNone(h.mouse.ultimo)
        self.assertEqual(h.mouse.consumir(9.995, tempo()), (0, 0))

    @patch("app.regiao_ativa", return_value=JANELA)
    @patch("app.mover_relativo", return_value=True)
    @patch("app.time.perf_counter", return_value=10.)
    def test_movimento_continuo_desde_a_entrada_com_inversoes(self, tempo, mover, foco):
        h = self.h
        h._fundo = Mock()
        h.instante = 0.
        imagem = SimpleNamespace(shape=(500, 1000, 3))
        # Uma entrada física a cada 4 ms e uma captura a cada 20 ms.
        # Somente o simulador sabe quanto a mão moveu a câmera após a foto.
        x, y = 570, 212
        for i in range(150):
            tempo.return_value = 10 + i * .004
            if i % 5 == 0:
                quadro = Quadro(imagem, [objeto(5, x, y)], tempo() - .001, h.regiao)
            mx, my = (4 if i % 42 < 21 else -4), (2 if i % 26 < 13 else -2)
            x, y = x - mx, y - my
            h.mouse.receber(pacote(mx, my), tempo())
            mover.reset_mock()
            if i % 5 == 0:
                h._quadro(quadro)
            h._entre_quadros()
            self.assertLessEqual(mover.call_count, 1)
            if mover.called:
                dx, dy = mover.call_args.args
                x, y = x - dx, y - dy
            if i >= 45:
                self.assertLessEqual(max(abs(x - 500), abs(y - 250)), 2)
            self.assertEqual(h.selecao.id_atual, 5)

    @patch("app.regiao_ativa", return_value=JANELA)
    @patch("app.mover_relativo", return_value=True)
    @patch("app.time.perf_counter", return_value=50.)
    def test_mao_nao_reaproveita_autorizacao_perdida(self, tempo, mover, foco):
        h = self.h
        for motivo in ("foco", "idade", "pausa", "raio", "sem alvo", "troca",
                       "recusa", "video", "ajuste", "arrasto"):
            with self.subTest(motivo=motivo):
                h.instante = tempo.return_value = 50.
                h.ultima_mudanca, h.ativo, h.arrastando, h.modo = 0., True, False, "tela"
                foco.return_value = JANELA
                h.selecao.atualizar([objeto(3, 500, 250)], h.area)
                h._mover()
                h.mouse.receber(pacote(11, -7), 50.002)
                tempo.return_value = 50.005
                if motivo == "foco":
                    foco.return_value = None
                elif motivo == "idade":
                    tempo.return_value = 50.110
                    h.mouse.receber(pacote(5, -2), 50.109)
                elif motivo == "pausa":
                    h.ativo = False
                elif motivo == "raio":
                    h.selecao.atualizar([objeto(3, 601, 250)], h.area)
                elif motivo == "sem alvo":
                    h.selecao.atualizar([], h.area)
                elif motivo == "troca":
                    h.selecao.atualizar([objeto(7, 500, 250)], h.area)
                elif motivo == "recusa":
                    h.camera.recusado = True
                elif motivo == "video":
                    h.modo = "video"
                elif motivo == "ajuste":
                    h.ultima_mudanca = 50.003
                elif motivo == "arrasto":
                    h.arrastando = True
                h._entre_quadros()
                mover.assert_not_called()
                self.assertEqual(h.mouse.consumir(50., tempo()), (0, 0))

    @patch("app.regiao_ativa", return_value=JANELA)
    @patch("app.mover_relativo", return_value=True)
    def test_leitura_indisponivel_preserva_controle_visual(self, mover, foco):
        h = self.h
        h.mouse.falha = True
        h._mover()
        h._exibir_aro()
        mover.assert_called_once()
        self.assertIn("LEITURA INDISPONÍVEL", h.aro.mostrar.call_args.args[-1])

    def test_aro_distingue_primeira_espera_da_idade_da_analise(self):
        h = self.h
        h.selecao.atualizar([], h.area)
        h.resumo.inicio = h.instante - 1.5
        h.aviso_visual = "AGUARDANDO DETECTOR"
        self.assertEqual(h._situacao(None), "AGUARDANDO DETECTOR · 1.5 s")
        h.aviso_visual, h.idade_ms = "DETECTOR ATRASADO", 356
        self.assertEqual(h._situacao(None), "DETECTOR ATRASADO · 356 ms")

    def test_primeira_analise_e_selecao_tem_tempos_separados(self):
        resumo = app.ResumoAoVivo(inicio=1.)
        resumo.medir(1.09, detector=True)
        self.assertEqual(resumo.tempos(), "1ª análise 90 ms  ·  1º alvo —")
        resumo.medir(1.17, detector=True, alvo=True)
        resumo.medir(5.5, detector=True, alvo=True)
        self.assertEqual(resumo.tempos(), "1ª análise 90 ms  ·  1º alvo 170 ms")

    @patch("app.regiao_ativa", return_value=JANELA)
    @patch("app.mover_relativo", return_value=True)
    def test_duas_laterais_e_entrada_sem_esperar_mouse_parado(self, mover, foco):
        h = self.h
        h._fundo = Mock()
        imagem = SimpleNamespace(shape=(500, 1000, 3))
        for i, x in enumerate([50, 320, 401, 433, 485, 535, 598, 601]):
            ds = [objeto(1, x, 250, "pessoa"), objeto(2, 960, 240, "pessoa")]
            h._quadro(Quadro(imagem, ds, time.perf_counter(), h.regiao))
            self.assertEqual(len(h.selecao.visiveis), 2)
            self.assertEqual(h.selecao.id_atual, 1 if 400 <= x <= 600 else None)
            if i == 2:
                self.assertEqual(mover.call_count, 1)
        self.assertEqual(mover.call_count, 5)

    @patch("app.regiao_ativa", return_value=JANELA)
    @patch("app.mover_relativo", return_value=True)
    @patch("app.time.monotonic", return_value=5.)
    @patch("app.time.perf_counter")
    def test_duas_capturas_distintas_no_mesmo_tick_do_windows(self, relogio, tick, mover, foco):
        h = self.h
        h.instante = 0.
        h._fundo = Mock()
        imagem = SimpleNamespace(shape=(500, 1000, 3))
        for t, x in [(50., 530), (50.004, 545), (50.004, 545)]:
            relogio.return_value = t
            h._quadro(Quadro(imagem, [objeto(1, x, 250)], t, JANELA))
        self.assertEqual(mover.call_count, 2)
        self.assertEqual(h._alvo().ponto, (545, 250))

    def test_arrastar_borda_limpa_alvo_imediatamente(self):
        h = self.h
        self.assertEqual(h.estado.get(), "Alvo #1 · 75 px")
        h._pressionar(SimpleNamespace(x=600, y=350))
        self.assertTrue(h.arrastando)
        h._arrastar(SimpleNamespace(x=500, y=300))
        self.assertEqual(h.percentual.get(), 10)
        self.assertEqual(h.estado.get(), "Fora do raio · 75 px")
        h._soltar(None)
        self.assertFalse(h.arrastando)
        h._roda(SimpleNamespace(num=4))
        self.assertEqual(h.percentual.get(), 11)
        h._roda(SimpleNamespace(num=5))
        self.assertEqual(h.percentual.get(), 10)

    @patch("app.mover_relativo")
    def test_foto_reavalia_raio_sem_movimento(self, mover):
        h = self.h
        h.modo, h.regiao = "foto", None
        h._fundo = Mock()
        h.percentual.set(13)
        imagem = SimpleNamespace(shape=(600, 960, 3))
        d = Deteccao(1, (661, 495, 843, 798), .672)
        h._quadro(Quadro(imagem, [d], time.perf_counter(), None, (1920, 1200)))
        self.assertEqual(h.estado.get(), "Fora do raio · 213 px")
        h.percentual.set(22)
        self.assertEqual(h.estado.get(), "Alvo #1 · 213 px")
        self.assertIn("67%", h.info.get())
        mover.assert_not_called()

    @patch("app.regiao_ativa", return_value=JANELA)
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
        foco.return_value = None
        h._mover()
        foco.return_value = JANELA
        h.selecao.atualizar([objeto(1, 601, 250)], h.area)
        h._mover()
        h.selecao.atualizar([], h.area)
        h._mover()
        mover.assert_not_called()

    @patch("app.regiao_ativa", return_value=JANELA)
    @patch("app.mover_relativo", return_value=True)
    @patch("app.time.perf_counter", return_value=10.)
    def test_atraso_de_120_ms_nao_manda_movimento_e_proxima_captura_reage(self, t, mover, foco):
        h = self.h
        h.instante = 0.
        h._fundo = Mock()
        imagem = SimpleNamespace(shape=(500, 1000, 3))
        for instante in (9.88, 9.99):
            h._quadro(Quadro(imagem, [objeto(2, 540, 250)], instante, JANELA))
            if instante < 9.9:
                mover.assert_not_called()
                self.assertEqual(h._situacao(None), "QUADRO ATRASADO")
        mover.assert_called_once()
        self.assertEqual(h._alvo().id, 2)

    @patch("app.mover_relativo")
    def test_quadro_antigo_nao_reaproveita_id(self, mover):
        h = self.h
        h._fundo = Mock()
        h.quadros, h.atrasado = 0, False
        h.instante = 0
        h._quadro(Quadro(SimpleNamespace(shape=(500, 1000, 3)), h.deteccoes, time.perf_counter()-1, JANELA))
        self.assertIsNone(h._alvo())
        self.assertEqual(h.selecao.visiveis, [])
        mover.assert_not_called()

    @patch("app.regiao_ativa", return_value=JANELA)
    @patch("app.mover_relativo")
    def test_reducao_bloqueia_quadro_pendente_e_novo_quadro_revalida(self, mover, foco):
        h = self.h
        h._fundo = Mock()
        h.quadros, h.atrasado = 0, False

        imagem = SimpleNamespace(shape=(500, 1000, 3))
        anterior = time.perf_counter() - .02
        h.percentual.set(10)
        h._quadro(Quadro(imagem, [objeto(1, 540, 250)], anterior, JANELA))
        mover.assert_not_called()
        h._quadro(Quadro(imagem, [objeto(1, 575, 250)], time.perf_counter(), JANELA))
        mover.assert_not_called()
        h._quadro(Quadro(imagem, [objeto(1, 540, 250)], time.perf_counter(), JANELA))
        mover.assert_called_once()

    @patch("app.regiao_ativa", return_value=JANELA)
    @patch("app.mover_relativo", return_value=True)
    def test_camera_automatica_ao_retomar_somente_com_quadro_novo(self, mover, foco):
        h = self.h
        h._controles = h._fundo = Mock()
        h._alternar()
        h._mover()
        self.assertIsNone(h._alvo())
        self.assertIsNone(h.fonte.regiao)
        h._alternar()
        h._mover()
        mover.assert_not_called()
        self.assertEqual(h.fonte.regiao, JANELA)
        imagem = SimpleNamespace(shape=(500, 1000, 3))
        h._quadro(Quadro(imagem, [objeto(5, 550, 250)], time.perf_counter(), h.regiao))
        mover.assert_called_once()

    @patch("app.WINDOWS", True)
    @patch("app.Fonte")
    @patch("app.teclas_ativas", return_value=set())
    @patch("app.regiao_ativa", return_value=JANELA)
    @patch("app.mover_relativo", return_value=True)
    def test_camera_automatica_no_primeiro_quadro_ao_vivo(self, mover, foco, teclas, fonte):
        h = self.h
        h._controles, h._fundo, h.legenda, h.fps = Mock(), Mock(), Mock(), Mock()
        h._trocar("tela")
        h._atualizar_janela()
        imagem = SimpleNamespace(shape=(500, 1000, 3))
        h._quadro(Quadro(imagem, [objeto(12, 550, 250, "pessoa")], time.perf_counter(), h.regiao))
        mover.assert_called_once()
        self.assertFalse(hasattr(h, "controle"))
        self.assertEqual(h._situacao(h._alvo()), "ALVO #12 · 50 px DO CENTRO")

    @patch("app.regiao_ativa")
    @patch("app.mover_relativo", return_value=True)
    def test_1920x1200_com_raios_de_156_e_264_pixels(self, mover, foco):
        h = self.h
        h.regiao = foco.return_value = Regiao(7, 0, 0, 1920, 1200)
        h._fundo = Mock()
        imagem = SimpleNamespace(shape=(600, 960, 3))
        pessoa = Deteccao(55, (670, 501, 830, 795))
        def quadro(d):
            h._quadro(Quadro(imagem, [d], time.perf_counter(), h.regiao, (1920, 1200)))
        h.percentual.set(13)
        quadro(pessoa)
        self.assertEqual(h.area.raio, 156)
        self.assertEqual(h._situacao(h._alvo()), "FORA DO RAIO · 215 px DO CENTRO")
        mover.assert_not_called()
        h.percentual.set(22)
        quadro(pessoa)
        self.assertEqual(h.area.raio, 264)
        mover.assert_called_once()
        self.assertEqual(h._alvo().id, 55)
        dx, dy = mover.call_args.args
        self.assertLess(dx, 0)
        self.assertGreater(dy, 0)
        quadro(objeto(55, 950, 600, "pessoa"))
        self.assertLess(mover.call_args.args[0], 0)
        self.assertEqual(mover.call_args.args[1], 0)
        self.assertEqual(mover.call_count, 2)
        quadro(objeto(55, 959, 600, "pessoa"))
        quadro(objeto(55, 680, 600, "pessoa"))
        self.assertEqual(mover.call_count, 2)
        self.assertIsNone(h._alvo())

    def test_escolhe_pessoa_mais_proxima_e_exclui_aliados(self):
        h = self.h
        h.selecao = Selecao()
        a, b = [objeto(i, x, 250, "pessoa") for i, x in [(1, 530), (2, 450)]]
        for caixas, rotulo in (([], "SEM DETECÇÃO"),
                               ([b, a], "ALVO #1 · 30 px DO CENTRO"),
                               ([objeto(3, 505, 250, "aliado")], "SEM ADVERSÁRIO")):
            h.deteccoes = caixas
            h._filtrar()
            self.assertEqual(h._situacao(h._alvo()), rotulo)

    @patch("app.regiao_ativa", return_value=JANELA)
    @patch("app.mover_relativo", side_effect=[False, True])
    def test_recusa_do_windows_e_informada_sem_desligar_os_proximos_quadros(self, mover, foco):
        h = self.h
        h._fundo = Mock()
        imagem = SimpleNamespace(shape=(500, 1000, 3))
        quadro = Quadro(imagem, h.deteccoes, time.perf_counter(), h.regiao)
        h._quadro(quadro)
        h._exibir_aro()
        self.assertEqual(h.aro.mostrar.call_args.args[-1], "MOVIMENTO RECUSADO")
        h._quadro(quadro)
        mover.assert_called_once()
        h._quadro(Quadro(imagem, h.deteccoes, time.perf_counter(), h.regiao))
        h._exibir_aro()
        self.assertEqual(h.aro.mostrar.call_args.args[-1], "ALVO #1 · 75 px DO CENTRO")
        self.assertEqual(mover.call_count, 2)

    @patch("app.mover_relativo")
    def test_video_automatico_sem_movimento_do_mouse(self, mover):
        h = self.h
        h.modo = "video"
        h._fundo = Mock()
        h.canvas.winfo_width.return_value = 720
        imagem = SimpleNamespace(shape=(500, 1000, 3))
        h._quadro(Quadro(imagem, [objeto(4, 540, 245, "pessoa")], time.perf_counter()))
        self.assertEqual(h._alvo().id, 4)
        h._pressionar(SimpleNamespace(x=360, y=350))
        self.assertEqual(h._alvo().id, 4)
        mover.assert_not_called()

    def test_atalhos_do_raio_respeitam_limites(self):
        h = self.h
        h._tecla("f6")
        self.assertEqual(h.percentual.get(), 19)
        h._tecla("f7")
        self.assertEqual(h.percentual.get(), 20)
        for extremo, tecla in ((MINIMO, "f6"), (MAXIMO, "f7")):
            h.percentual.set(extremo)
            h._tecla(tecla)
            self.assertEqual(h.percentual.get(), extremo)

    @patch("app.regiao_ativa", return_value=JANELA)
    @patch("app.mover_relativo", return_value=True)
    def test_detecta_sem_id_no_primeiro_quadro_e_nao_repete_apos_perda(self, mover, foco):
        h = self.h
        h._fundo = Mock()
        imagem = SimpleNamespace(shape=(500, 1000, 3))
        h._quadro(Quadro(imagem, [objeto(None, 530, 250, "pessoa")], time.perf_counter(), JANELA))
        self.assertEqual(h._situacao(h._alvo()), "ALVO · 30 px DO CENTRO")
        mover.assert_called_once()
        h._quadro(Quadro(imagem, [], time.perf_counter(), JANELA))
        mover.assert_called_once()
        self.assertIsNone(h._alvo())

    @patch("app.teclas_ativas", return_value=set())
    @patch("app.regiao_ativa", return_value=JANELA)
    @patch("app.mover_relativo", side_effect=[True, False])
    def test_resumo_indica_selecao_e_comandos_ao_sair_de_foco(self, mover, foco, teclas):
        h = self.h
        h._fundo = Mock()
        imagem = SimpleNamespace(shape=(500, 1000, 3))
        for x in (560, 570, 500, None, 650):
            ds = [] if x is None else [objeto(2, x, 250, "pessoa")]
            aviso = "SEM CONFIRMAÇÃO" if not ds else ""
            h._quadro(Quadro(imagem, ds, time.perf_counter(), h.regiao, aviso=aviso))
        self.assertEqual(h.resumo, app.ResumoAoVivo(5, 3, 1, 1, 1))
        foco.return_value = None
        h._atualizar_janela()
        self.assertIn("Alvo em 3/5 quadros", h.info.get())
        self.assertIn("1 sem confirmação", h.info.get())
        self.assertIn("aceitou 1 e recusou 1", h.info.get())
        self.assertIsNone(h._alvo())
        self.assertEqual(mover.call_count, 2)

    @patch("app.regiao_ativa", return_value=JANELA)
    @patch("app.mover_relativo", return_value=True)
    @patch("app.time.perf_counter")
    def test_comando_aceito_sem_reducao_da_distancia(self, relogio, mover, foco):
        h = self.h
        h._fundo = Mock()
        h.instante = 0.
        imagem = SimpleNamespace(shape=(500, 1000, 3))
        for i in range(9):
            relogio.return_value = 20 + i/10
            h._quadro(Quadro(imagem, [objeto(6, 558, 250, "pessoa")], relogio(), JANELA))
        self.assertEqual(mover.call_count, 9)
        self.assertEqual(h._situacao(h._alvo()), "ALVO #6 · SEM APROXIMAÇÃO")
        relogio.return_value = 20.9
        h._quadro(Quadro(imagem, [objeto(6, 522, 250, "pessoa")], relogio(), JANELA))
        self.assertEqual(h._situacao(h._alvo()), "ALVO #6 · 22 px DO CENTRO")
        relogio.return_value = 21
        h._quadro(Quadro(imagem, [objeto(6, 501, 250, "pessoa")], relogio(), JANELA))
        self.assertEqual(h._situacao(h._alvo()), "ALVO #6 · NO CENTRO")
        self.assertEqual(mover.call_count, 10)

    @patch("app.teclas_ativas", return_value=set())
    @patch("app.regiao_ativa")
    @patch("app.mover_relativo")
    def test_sair_e_voltar_nao_aceita_quadro_da_sessao_anterior(self, mover, foco, teclas):
        h = self.h
        self.assertEqual(h._alvo().id, 1)
        foco.return_value = None
        h._atualizar_janela()
        h._exibir_aro()
        h.aro.ocultar.assert_called_once()
        self.assertIsNone(h.fonte.regiao)
        self.assertIsNone(h.selecao.id_atual)
        self.assertIsNone(h._alvo())
        foco.return_value = Regiao(7, -1000, 40, 1000, 500)
        h._atualizar_janela()
        self.assertEqual(h.regiao, JANELA)
        self.assertIsNot(h.regiao, JANELA)
        h._quadro(Quadro(None, [objeto(1, 530, 250)], time.perf_counter(), JANELA))
        self.assertIsNone(h._alvo())
        mover.assert_not_called()

    @patch("app.teclas_ativas")
    @patch("app.regiao_ativa", return_value=JANELA)
    def test_tecla_mantida_e_prioridade_do_esc(self, foco, teclas):
        h = self.h
        h._controles = Mock()
        teclas.return_value = {"f7"}
        h._atualizar_janela()
        h._atualizar_janela()
        self.assertEqual(h.percentual.get(), 21)
        teclas.return_value = {"esc", "p"}
        h._atualizar_janela()
        h._atualizar_janela()
        self.assertFalse(h.ativo)
        self.assertIsNone(h.fonte.regiao)
        teclas.return_value = set()
        h._atualizar_janela()
        teclas.return_value = {"p"}
        h._atualizar_janela()
        self.assertTrue(h.ativo)

    @patch("app.mover_relativo")
    def test_resolucao_incorreta_nao_move(self, mover):
        h = self.h
        h._quadro(Quadro(None, h.deteccoes, time.perf_counter(), JANELA, (500, 300)))
        self.assertIsNone(h._alvo())
        mover.assert_not_called()

    @patch("app.mover_relativo")
    @patch("app.regiao_ativa", return_value=JANELA)
    def test_resolucao_do_video_e_diferente_da_previa(self, foco, mover):
        h = self.h
        h._fundo = Mock()
        h.quadros, h.atrasado = 0, False
        img = SimpleNamespace(shape=(250, 500, 3))
        t = time.perf_counter()
        h._quadro(Quadro(img, [objeto(8, 600, 250)], t, JANELA, (1000, 500)))
        self.assertEqual(h._alvo().id, 8)
        mover.assert_called_once()
        h._quadro(Quadro(img, [objeto(8, 600.01, 250)], t+.01, JANELA, (1000, 500)))
        self.assertIsNone(h._alvo())
        mover.assert_called_once()

    @patch("app.mover_relativo")
    def test_mesmo_quadro_nao_dispara_duas_vezes(self, mover):
        h = self.h
        h._fundo = Mock()
        h.quadros, h.atrasado = 0, False
        img = SimpleNamespace(shape=(500, 1000, 3))
        quadro = Quadro(img, h.deteccoes, time.perf_counter(), JANELA)
        with patch("app.regiao_ativa", return_value=JANELA):
            h._quadro(quadro)
            h._quadro(quadro)
        mover.assert_called_once()

    @patch("app.regiao_ativa", return_value=JANELA)
    @patch("app.mover_relativo", return_value=True)
    def test_erro_do_aro_nao_desliga_camera(self, mover, foco):
        h = self.h
        h.aro.mostrar.side_effect = OSError("Janela indisponível")
        h._exibir_aro()
        self.assertFalse(h.mostrar_aro.get())
        h._mover()
        mover.assert_called_once()
        h.aro.ocultar.assert_called_once()


class AcompanhamentoTest(unittest.TestCase):
    def setUp(self):
        self.area = Area(1000, 500, 20)
        self.s = Selecao()

    def quadro(self, *itens):
        self.s.atualizar(itens, self.area)
        return self.s.escolher(self.area)

    def test_cruzamento_sem_troca_e_saida_imediata(self):
        a, b = objeto(1, 510, 250), objeto(2, 550, 250)
        self.assertIs(self.quadro(b, a), a)
        a, b = objeto(1, 590, 250), objeto(2, 501, 250)
        self.assertIs(self.quadro(b, a), a)
        self.assertIs(self.quadro(objeto(1, 601, 250), b), b)
        self.assertIsNone(self.quadro(objeto(2, 501, 250, "aliado")))

    def test_reducao_troca_de_alvo_sem_esperar_outro_quadro(self):
        a, b = objeto(1, 590, 250), objeto(2, 530, 250)
        self.assertIs(self.quadro(a), a)
        self.assertIs(self.quadro(a, b), a)
        self.assertIs(self.s.escolher(Area(1000, 500, 7)), b)
        self.assertIsNone(self.s.escolher(Area(1000, 500, 4)))

    def test_nao_reaproveita_id_ambiguo_ou_invalido(self):
        self.assertIsNone(self.quadro(objeto(-1, 500, 250), objeto(2, 500, 250, conf=1.5)))
        self.assertIsNotNone(self.quadro(objeto(3, 505, 250)))
        self.assertIsNone(self.quadro(objeto(3, 505, 250), objeto(3, 506, 250, "aliado")))
        self.assertIsNone(self.s.id_atual)

    def test_mira_se_desloca_e_desaparece_ao_sair(self):
        m = MiraVisual()
        a = objeto(2, 590, 250)
        self.assertEqual(m.atualizar(a, self.area, 0., .2), self.area.centro)
        x, y = m.atualizar(a, self.area, .08, .2)
        self.assertTrue(500 < x < 590)
        self.assertEqual(y, 250)
        self.assertIsNone(m.atualizar(a, Area(1000, 500, 8), .09, .2))
        self.assertIsNone(m.id)
        self.assertIsNone(m.ponto)

    def test_mira_recomeca_no_centro_ao_trocar_id(self):
        m = MiraVisual()
        a, b = objeto(1, 590, 250), objeto(2, 430, 250)
        m.atualizar(a, self.area, 0, .4)
        m.atualizar(a, self.area, .2, .4)
        self.assertEqual(m.atualizar(b, self.area, .21, .4), self.area.centro)
        self.assertIsNone(m.atualizar(None, self.area, .22, .4))

    def test_raio_e_mira_na_demonstracao_inteira(self):
        m = MiraVisual()
        for i in range(2500):
            t = i/60
            area = Area(960, 540, MINIMO + i % (MAXIMO-MINIMO+1))
            self.s.atualizar(demonstracao(t), area)
            alvo = self.s.escolher(area)
            posicao = m.atualizar(alvo, area, t, .2)
            if alvo is None:
                self.assertIsNone(posicao)
            else:
                self.assertEqual(alvo.equipe, "inimigo")
                self.assertTrue(area.contem(alvo.ponto))
                self.assertTrue(area.contem(posicao))


class MovimentoTest(unittest.TestCase):
    def test_convergencia_em_diferentes_fps_e_resolucoes(self):
        for w, h in ((1280, 720), (1920, 1200), (2560, 1440)):
            area = Area(w, h)
            for fps in (15, 30, 60):
                with self.subTest(w=w, fps=fps):
                    controle = Acompanhamento()
                    cx, cy = area.centro
                    x, y = cx-102, cy+57
                    # Simulação com resposta de um pixel por unidade de movimento.
                    for i in range(fps//2):
                        alvo = objeto(7, x, y, "pessoa")
                        dx, dy = controle.passo(alvo, area, i/fps, .26)
                        anterior = area.distancia(x, y)
                        x, y = x-dx, y-dy
                        self.assertLessEqual(area.distancia(x, y), anterior)
                    self.assertLessEqual(max(abs(cx-x), abs(cy-y)), 2)
                    self.assertFalse(controle.sem_progresso)

    def test_acerca_ate_um_pixel_e_tolera_pequena_oscilacao(self):
        area, controle = Area(1000, 500), Acompanhamento()
        for i, (erro, parado) in enumerate([(2, False), (1, True), (-2, True), (-3, False)]):
            passo = controle.passo(objeto(1, 500+erro, 250), area, i/60, .40)
            self.assertEqual(passo == (0, 0), parado)
            self.assertEqual(controle.centralizado, parado)

    def test_acompanha_movimento_continuo_e_inversao(self):
        controle = Acompanhamento()
        area = Area(1920, 1200, 22)
        x, y = area.centro
        for i in range(90):
            x += 4 if i < 45 else -4
            y += 1
            alvo = objeto(1, x, y, "pessoa")
            dx, dy = controle.passo(alvo, area, i/30, .26)
            x, y = x-dx, y-dy
            self.assertLess(area.distancia(x, y), 10)
            self.assertFalse(controle.sem_progresso)

    def test_desvio_continuo_e_inversao_com_um_quadro_de_atraso(self):
        for fps in (30, 60):
            with self.subTest(fps=fps):
                area, controle = Area(1920, 1200, 22), Acompanhamento()
                x, y = area.centro
                pendente = 0
                for n in range(3*fps):
                    x += 1440/fps * (1 if n < fps else -1 if n < 2*fps else 0)
                    self.assertTrue(area.contem((x, y)))
                    dx, dy = controle.passo(objeto(1, x, y), area, n/fps, .40)
                    self.assertEqual(dy, 0)
                    self.assertGreaterEqual((x-960)*dx, 0)
                    x -= pendente
                    pendente = dx
                    if n in (fps-1, 2*fps-1):
                        self.assertLessEqual(abs(x-960), 10)
                self.assertLessEqual(abs(x-960), 2)

    def test_desvio_manual_com_dois_quadros_de_atraso(self):
        area = Area(1920, 1200, 22)
        for fps, limite in ((30, 50), (60, 20)):
            c = Acompanhamento()
            fila = [0, 0]
            erros = []
            x = 960
            for n in range(3*fps):
                x += 1440/fps * (1 if n < fps else -1 if n < 2*fps else 0)
                self.assertTrue(area.contem((x, 600)))
                dx, dy = c.passo(objeto(1, x, 600), area, n/fps, .40)
                self.assertEqual(dy, 0)
                self.assertGreaterEqual((x-960)*dx, 0)
                fila.append(dx)
                x -= fila.pop(0)
                if n < 2*fps:
                    erros.append(abs(x-960))
            self.assertLess(sum(erros)/len(erros), limite)
            self.assertLessEqual(abs(x-960), 2)

    def test_aproximacao_apos_afastamento_reinicia_aviso(self):
        area, c = Area(1920, 1200), Acompanhamento()
        for i in range(10):
            c.passo(objeto(44, 980 if not i else 1044, 600), area, i/10, .40)
        self.assertTrue(c.sem_progresso)
        c.passo(objeto(44, 1000, 600), area, 1., .40)
        self.assertFalse(c.sem_progresso)

    def test_reforco_nao_passa_para_outro_alvo_ou_eixo(self):
        area, controle = Area(1920, 1200), Acompanhamento()
        for n in range(25):
            dx, dy = controle.passo(objeto(1, 1000, 600), area, n/60, .40)
        self.assertGreater(dx, 30)
        self.assertEqual(dy, 0)
        proximo = objeto(2, 960, 560)
        self.assertEqual(controle.passo(proximo, area, 25/60, .40),
                         Acompanhamento().passo(proximo, area, 25/60, .40))

    def test_troca_de_sentido_e_rejeicao_descartam_reforco(self):
        area, controle = Area(1920, 1200), Acompanhamento()
        for n in range(25):
            controle.passo(objeto(1, 1000, 600), area, n/60, .40)
        controle.recusado = True
        self.assertEqual(controle.passo(objeto(1, 1000, 600), area, 25/60, .4), (16, 0))
        dx, _ = controle.passo(objeto(1, 920, 600), area, 26/60, .4)
        self.assertTrue(-16 <= dx < 0)
        self.assertEqual(controle.passo(objeto(1, 960, 600), area, 27/60, .4), (0, 0))

    def test_troca_de_id_e_perda_reiniciam_a_medicao(self):
        area, controle = Area(1000, 500), Acompanhamento()
        for i in range(10):
            controle.passo(objeto(9, 580, 250), area, i*.1, .26)
        self.assertTrue(controle.sem_progresso)
        controle.passo(objeto(8, 580, 250), area, 1., .26)
        self.assertFalse(controle.sem_progresso)
        controle.limpar()
        self.assertIsNone(controle.identidade)
        self.assertIsNone(controle.anterior)


class TelaTest(unittest.TestCase):
    def test_coordenadas_em_monitor_a_esquerda(self):
        with patch("tela.WINDOWS", True), patch("tela.win", create=True) as win:
            def texto(hwnd, buf, tam):
                buf.value = "Fortnite"
                return 8

            def tamanho(hwnd, rect):
                rect._obj.right, rect._obj.bottom = 1000, 500
                return 1

            def origem(hwnd, ponto):
                ponto._obj.x, ponto._obj.y = -1000, 40
                return 1

            win.GetForegroundWindow.return_value = 7
            win.GetWindowTextW.side_effect = texto
            win.GetClientRect.side_effect = tamanho
            win.ClientToScreen.side_effect = origem
            self.assertEqual(tela.regiao_ativa(), JANELA)
            self.assertEqual(JANELA.captura(), dict(left=-1000, top=40, width=1000, height=500))

    def test_aro_e_selecao_tem_mesmo_raio(self):
        aro = tela.Aro(Mock())
        aro.janela, aro.canvas = Mock(), Mock()
        with patch("tela.win", create=True) as win:
            aro.mostrar(JANELA, 20, False, "FORA DO RAIO")
            self.assertEqual(win.SetWindowPos.call_args.args[2:6], (-1000, 40, 1000, 500))
            self.assertEqual(aro.canvas.create_oval.call_args.args, (400, 150, 600, 350))
            aro.mostrar(JANELA, 10, True, "ALVO #1")
            self.assertEqual(aro.canvas.create_oval.call_args.args, (450, 200, 550, 300))
            aro.mostrar(JANELA, 10, True, "ALVO #1 · NO CENTRO")
            aro.canvas.itemconfigure.assert_called_once_with("legenda", text="50 px    •    ALVO #1 · NO CENTRO")
            self.assertEqual(aro.canvas.delete.call_count, 2)
            win.SetWindowPos.assert_called_once()
            aro.ocultar()
            aro.janela.withdraw.assert_called_once()
