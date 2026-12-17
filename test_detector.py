"""Testes locais. Não baixam dados nem enviam comandos ao sistema."""
from __future__ import annotations

from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import numpy as np

import detector
import modelo
from circulo import Area, Deteccao, Selecao
from fontes import Fonte, atenuar_reticulo

try:
    import cv2
except ImportError:
    cv2 = None


def pessoa(x, conf=.9, identidade=None):
    return Deteccao(identidade, (x-20, 40, x+20, 140), conf)


class TesteRede(unittest.TestCase):
    def test_hash_obrigatorio_antes_de_interpretar_arquivo(self):
        with tempfile.TemporaryDirectory() as pasta:
            arq = Path(pasta) / modelo.NOME
            arq.write_bytes(bytes(modelo.BYTES))
            with patch.object(modelo, "ZipFile") as abrir, self.assertRaisesRegex(ValueError, "SHA-256"):
                modelo.construir(320, arq)
            abrir.assert_not_called()

    def test_falta_de_pesos_nao_faz_download_automatico(self):
        with tempfile.TemporaryDirectory() as pasta, patch.object(modelo, "urlopen") as obter:
            with self.assertRaisesRegex(FileNotFoundError, "instalar.bat"):
                modelo.construir(320, Path(pasta) / modelo.NOME)
            obter.assert_not_called()

    def test_baixar_arquivo_invalido_preserva_existente(self):
        with tempfile.TemporaryDirectory() as pasta, patch.object(modelo, "urlopen") as obter:
            arq = Path(pasta) / modelo.NOME
            arq.write_bytes(b"anterior")
            obter.return_value.__enter__.return_value.read.return_value = b"erro"
            with self.assertRaises(ValueError):
                modelo.instalar(arq)
            self.assertEqual(arq.read_bytes(), b"anterior")
            self.assertEqual(list(arq.parent.iterdir()), [arq])

    def test_instalacao_repetida_usa_cache_validado(self):
        with tempfile.TemporaryDirectory() as pasta, patch.object(modelo, "urlopen") as obter:
            arq = Path(pasta) / modelo.NOME
            dados = b"pesos locais"
            obter.return_value.__enter__.return_value.read.return_value = dados
            with patch.object(modelo, "BYTES", len(dados)), patch.object(
                    modelo, "SHA256", modelo.hashlib.sha256(dados).hexdigest()):
                modelo.instalar(arq)
                modelo.instalar(arq)
            self.assertEqual(arq.read_bytes(), dados)
            obter.assert_called_once_with(modelo.URL, timeout=60)

    def test_formatos_de_entrada(self):
        for lado in (320, 384, 448, 512, 640):
            grade = detector.grade(lado)
            self.assertEqual(grade.shape, (3, sum((lado//p)**2 for p in (8, 16, 32))))
            np.testing.assert_array_equal(grade[:, 0], [.5, .5, 8])
        with self.assertRaises(ValueError):
            modelo.construir(319)

    @unittest.skipUnless(modelo.PESOS.is_file(), "Execute instalar.bat para o teste do modelo real.")
    def test_rede_instalada(self):
        rede = detector.Detector()
        imagem = np.zeros((360, 640, 3), dtype=np.uint8)
        bruto = rede.sessao.run(None, {"images": np.zeros((1, 3, 320, 512), np.float32)})[0]
        self.assertEqual(bruto.shape, (1, 66, 3360))
        self.assertTrue(np.isfinite(bruto).all())
        self.assertEqual(rede(imagem, .25, 0), [])

    @unittest.skipUnless(modelo.PESOS.is_file(), "Execute instalar.bat para o teste do modelo real.")
    def test_rede_instalada_nos_perfis_reduzidos(self):
        for w, h in modelo.PERFIS_TELA[1:]:
            rede = detector.Detector((w, h))
            entrada = np.zeros((1, 3, h, w), np.float32)
            bruto = rede.sessao.run(None, {"images": entrada})[0]
            self.assertEqual(bruto.shape, (1, 66, rede.ancoras.shape[1]))
            self.assertTrue(np.isfinite(bruto).all())


class TesteCoordenadas(unittest.TestCase):
    def test_grade_retangular_cobre_as_laterais(self):
        grade = detector.grade(modelo.TELA)
        self.assertEqual(grade.shape, (3, 3360))
        np.testing.assert_array_equal(grade[:, 63], [63.5, .5, 8])
        np.testing.assert_array_equal(grade[:, -1], [15.5, 9.5, 32])

    @unittest.skipIf(cv2 is None, "Requer OpenCV.")
    def test_canais_e_margens(self):
        imagem = np.zeros((60, 120, 3), dtype=np.uint8)
        imagem[:] = [12, 34, 56]
        rgb, tf = detector.preparar(imagem, 320)
        self.assertEqual(rgb.shape, (1, 3, 320, 320))
        self.assertTrue(rgb.flags.c_contiguous)
        np.testing.assert_allclose(rgb[0, :, 100, 100]*255, [56, 34, 12], atol=1e-4)
        np.testing.assert_allclose(rgb[0, :, 0, 0]*255, [114]*3, atol=1e-4)
        self.assertEqual(tf, (0, 0, 120, 60, 0, 80, .375, .375))

    def test_bordas_dfl_nms_e_segunda_classe(self):
        bruto = np.full((1, 66, 3), -50., np.float32)
        bruto[0, [2, 19, 34, 51], :] = 50
        bruto[0, 64, :] = [4, 3, 5]
        bruto[0, 65, 2] = 9
        ancoras = np.array([[10, 10.1, 22], [15, 15, 18], [8, 8, 8]])
        tf = (360, 0, 1200, 1200, 0, 0, 3.75, 3.75)
        ds = detector.decodificar(bruto, ancoras, tf, .25)
        self.assertEqual(len(ds), 1)
        np.testing.assert_allclose(ds[0].caixa, [600, 360, 720, 540])
        self.assertEqual(ds[0].equipe, "pessoa")
        self.assertGreater(ds[0].confianca, .98)

    def test_sem_jogador(self):
        bruto = np.full((1, 66, 2100), -40., np.float32)
        bruto[0, 65, :] = 10
        self.assertEqual(detector.decodificar(bruto, detector.grade(320), None, .1), [])


class TesteJanelaInteira(unittest.TestCase):
    def setUp(self):
        self.rede = detector.Detector.__new__(detector.Detector)
        self.rede.contexto = self.rede.tamanho = None
        self.rede.lado = modelo.TELA
        self.imagem = np.zeros((1200, 1920, 3), np.uint8)

    @unittest.skipIf(cv2 is None, "Requer OpenCV.")
    def test_quatro_cantos_chegam_a_rede_sem_corte(self):
        for x in (0, 1880):
            for y in (0, 1160):
                self.imagem[y:y+40, x:x+40] = (5, 107, 235)
        rgb, tf = detector.preparar(self.imagem, modelo.TELA)
        self.assertEqual(tf[:4], (0, 0, 1920, 1200))
        self.assertEqual(rgb.shape, (1, 3, 320, 512))
        for x in (0, -1):
            for y in (0, -1):
                np.testing.assert_allclose(rgb[0, :, y, x]*255, [235, 107, 5], atol=1e-4)

    def test_detalhe_preserva_duas_laterais_e_selecao_depende_do_raio(self):
        centro = Deteccao(None, (932, 500, 1010, 655), .64)
        with patch.object(self.rede, "_inferir", side_effect=[
                [pessoa(65), pessoa(1860)], [centro]]) as rede:
            ds = self.rede(self.imagem, .10, 0)
        self.assertEqual(len(rede.call_args_list[0].args), 2)
        self.assertEqual(rede.call_args_list[1].args[2], (720, 450, 1200, 750))
        self.assertEqual(len(ds), 3)
        area, selecao = Area(1920, 1200), Selecao()
        selecao.atualizar(ds, area)
        self.assertEqual(selecao.escolher(area).caixa, centro.caixa)
        selecao.atualizar([d for d in ds if d.caixa != centro.caixa], area)
        self.assertIsNone(selecao.escolher(area))

    def test_fusao_descarta_corte_e_duplicata(self):
        caixa = Deteccao(None, (880, 501, 950, 660), .32)
        boa = Deteccao(None, (885, 493, 952, 655), .73)
        parcial = Deteccao(None, (720, 469, 740, 711), .83)
        self.assertEqual(detector.combinar([caixa], [boa, parcial],
                                           detector.detalhe(1920, 1200)), [boa])

    def test_nao_retarda_deteccao_forte(self):
        com_alvo = Deteccao(None, (890, 480, 1030, 720), .7)
        with patch.object(self.rede, "_inferir", return_value=[com_alvo]) as rede:
            ds = self.rede(self.imagem, .1, 1, object())
        self.assertEqual(len(ds), 1)
        self.assertEqual(rede.call_count, 1)

    @patch("detector.time.perf_counter", side_effect=[1, 1.15])
    def test_cpu_lenta_entrega_janela_inteira_sem_esperar_detalhe(self, relogio):
        with patch.object(self.rede, "_inferir", return_value=[pessoa(98)]) as rede:
            ds = self.rede(self.imagem, .1, 1, object())
        self.assertEqual(len(ds), 1)
        self.assertEqual(rede.call_count, 1)

    @patch("detector._abrir")
    def test_reducao_automatica_preserva_ids_e_retorno_gradual(self, abrir):
        rede = detector.Detector()
        ids = rede.ids
        grande, medio, leve = modelo.PERFIS_TELA
        rede.ajustar(.15)
        self.assertEqual(rede.lado, grande)
        rede.ajustar(.15)
        self.assertEqual(rede.lado, medio)
        rede.ajustar(.26)
        self.assertEqual(rede.lado, leve)
        for _ in range(39):
            rede.ajustar(.03)
        self.assertEqual(rede.lado, leve)
        rede.ajustar(.03)
        self.assertEqual(rede.lado, medio)
        self.assertIs(rede.ids, ids)
        self.assertEqual(abrir.call_count, 4)

    @patch("detector._abrir")
    def test_perfil_reduzido_recupera_detalhe_sem_abandonar_laterais(self, abrir):
        rede = detector.Detector(modelo.PERFIS_TELA[1])
        janela = object()
        pequeno = Deteccao(None, (982, 590, 1002, 638), .61)
        with patch.object(rede, "_inferir", side_effect=[
                [pessoa(65)], [pessoa(65)], [pequeno], [pessoa(65)]]) as inferir:
            with patch("detector.time.perf_counter", side_effect=[1., 1.03, 2., 2.03, 3., 3.03]):
                self.assertEqual(len(rede(self.imagem, .10, 0., janela)), 1)
                ds = rede(self.imagem, .10, .20, janela)
                rede(self.imagem, .10, .23, janela)
            self.assertEqual(inferir.call_count, 4)
            self.assertEqual(inferir.call_args_list[2].args[2], (720, 450, 1200, 750))
            self.assertEqual({d.ponto for d in ds}, {(65, 90), (992, 614)})

    @patch("detector._abrir")
    def test_atraso_grave_corta_passagem_extra_imediatamente(self, abrir):
        rede = detector.Detector()
        rede.ajustar(.41)
        self.assertEqual(rede.lado, modelo.PERFIS_TELA[-1])
        with patch.object(rede, "_inferir", return_value=[pessoa(69)]) as inferir:
            rede(self.imagem, .10, 0, object())
        inferir.assert_called_once_with(self.imagem, .10)

    @unittest.skipIf(cv2 is None, "Requer OpenCV.")
    def test_todos_os_perfis_preservam_quatro_cantos(self):
        for w, h in modelo.PERFIS_TELA:
            for x in (0, 1880):
                for y in (0, 1160):
                    self.imagem[y:y+40, x:x+40] = (120, 0, 240)
            rgb, tf = detector.preparar(self.imagem, (w, h))
            self.assertEqual(tf[:4], (0, 0, 1920, 1200))
            self.assertEqual(rgb.shape, (1, 3, h, w))
            x, y = tf[4:6]
            for i in (x, x+round(1920/tf[6])-1):
                for j in (y, y+round(1200/tf[7])-1):
                    np.testing.assert_allclose(rgb[0, :, j, i]*255, [240, 0, 120], atol=1e-4)

    def test_deteccao_parcial_com_mesmo_topo_nao_duplica_jogador(self):
        corpo = Deteccao(None, (940, 520, 1060, 720), .74)
        tronco = Deteccao(None, (951, 525, 1020, 662), .39)
        vizinho = Deteccao(None, (1065, 550, 1140, 680), .38)
        self.assertEqual(detector.combinar([tronco, vizinho], [corpo],
                                          detector.detalhe(1920, 1200)), [corpo, vizinho])

    def test_traco_branco_central_e_borda(self):
        self.imagem[600:603, 935:981] = 255
        self.imagem[:50, :50] = 255
        atenuar_reticulo(self.imagem)
        self.assertEqual(self.imagem[601, 960].max(), 0)
        self.assertEqual(self.imagem[5, 5].min(), 255)

    def test_area_clara_extensa_nao_e_reticulo(self):
        self.imagem[500:700, 860:1060] = 215
        antes = self.imagem.copy()
        atenuar_reticulo(self.imagem)
        np.testing.assert_array_equal(self.imagem, antes)


class TesteAssociacao(unittest.TestCase):
    def setUp(self):
        self.ids = detector.Identidades()

    def test_fraca_nao_cria_nem_ressuscita_identidade(self):
        self.assertEqual(self.ids.atualizar([pessoa(60, .12)], 0), [])
        a = self.ids.atualizar([pessoa(60)], .1)[0]
        self.assertEqual(self.ids.atualizar([pessoa(64, .12)], .2)[0].id, a.id)
        self.assertEqual(self.ids.atualizar([pessoa(65, .12)], .6), [])

    def test_apos_400_ms_so_reaproveita_id_com_posicao_reconfirmada(self):
        a, b = self.ids.atualizar([pessoa(60), pessoa(180)], 0)
        novos = self.ids.atualizar([pessoa(380), pessoa(180)], .4, [pessoa(380, identidade=a.id)])
        self.assertEqual(novos[0].id, a.id)
        self.assertNotEqual(novos[1].id, b.id)

    def test_sem_caixa_visual_nao_inventa_medicao(self):
        a = self.ids.atualizar([pessoa(60)], 0)[0]
        self.assertEqual(self.ids.atualizar([], .1, [pessoa(180, identidade=a.id)]), [])

    def test_movimento_rapido_com_medida_no_mesmo_quadro(self):
        a = self.ids.atualizar([pessoa(60)], 0)[0]
        b = self.ids.atualizar([pessoa(302)], .09, [pessoa(300, identidade=a.id)])[0]
        self.assertEqual(a.id, b.id)
        self.assertEqual(b.ponto, (302, 90))

    def test_no_cruzamento_a_ordem_das_caixas_nao_determina_identidade(self):
        a, b = self.ids.atualizar([pessoa(60), pessoa(180)], 0)
        medidas = [pessoa(180, identidade=a.id), pessoa(60, identidade=b.id)]
        novos = self.ids.atualizar([pessoa(65), pessoa(185)], .06, medidas)
        self.assertEqual([d.id for d in novos], [b.id, a.id])

    def test_duas_deteccoes_nao_recebem_o_mesmo_id(self):
        a = self.ids.atualizar([pessoa(60)], 0)[0]
        ds = self.ids.atualizar([pessoa(65), pessoa(80)], .06)
        self.assertEqual(len({d.id for d in ds}), 2)
        self.assertEqual(ds[0].id, a.id)

    def test_forte_tem_prioridade_sobre_fraca(self):
        a = self.ids.atualizar([pessoa(60)], 0)[0]
        self.assertEqual(self.ids.atualizar([pessoa(60, .12), pessoa(68)], .1),
                         [pessoa(68, identidade=a.id)])


class TesteImagem(unittest.TestCase):
    @unittest.skipIf(cv2 is None, "Requer OpenCV.")
    def test_foto_preserva_dimensoes_e_nao_fecha_ao_terminar(self):
        from PIL import Image
        with tempfile.TemporaryDirectory() as pasta, patch("detector.Detector") as rede:
            arquivo = Path(pasta) / "captura com espaço.png"
            Image.new("RGB", (1920, 1200), (88, 123, 224)).save(arquivo)
            rede.return_value.return_value = [pessoa(60)]
            fonte = Fonte(str(arquivo), foto=True)
            fonte.thread.start()
            quadro = fonte.fila.get(timeout=5)
            fonte.thread.join(1)
            self.assertFalse(fonte.thread.is_alive())
            self.assertTrue(fonte.fila.empty())
            self.assertEqual(quadro.dimensoes, (1920, 1200))
            self.assertEqual(quadro.imagem.shape, (600, 960, 3))
            self.assertEqual(quadro.imagem[0, 0].tolist(), [224, 123, 88])
            self.assertEqual(quadro.deteccoes, [pessoa(60)])
            self.assertIsNone(quadro.regiao)
