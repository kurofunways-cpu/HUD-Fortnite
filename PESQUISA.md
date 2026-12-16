# Medições da V11

## Por que a seleção sumia

A primeira captura de 1920 × 1200 mostrou uma diferença entre reconhecer o jogador e selecioná-lo. O novo detector estimou uma caixa de aproximadamente (661, 495) a (843, 798), com centro em (752, 646) e confiança de 0,672. A distância ao centro da tela era **213 px**. O raio de 156 px mostrado na captura exclía o jogador. O padrão de 22% corresponde a 264 px e permite a seleção. Na segunda captura, com o menu sobre o jogo, não houve seleção.

No ensaio de movimento rápido, a associação baseada apenas na posição da inferência anterior trocou de ID nove vezes em uma das sequências, mesmo com o jogador visível. A V11 usa a posição visual confirmada na mesma captura enviada à rede para associar a nova caixa. A identidade orienta a preferência entre jogadores. As coordenadas continuam vindo de medições na imagem.

## Comparação de resoluções

O ensaio aplicou 90 deslocamentos horizontais e verticais à primeira captura, com fundo preto nas bordas expostas. Cada configuração recebeu os mesmos quadros. O detector começou sem indicação de onde estava o jogador. A caixa de referência foi usada apenas para pontuar o resultado. O critério exigiu confiança de pelo menos 0,25 e interseção sobre união acima de 0,50 com a caixa deslocada.

| Entrada | Região | Quadros com detecção correspondente | Confiança mediana¹ | Tempo mediano² |
| --- | --- | ---: | ---: | ---: |
| 320 | Inteira | 69/90 | 0,320 | 37,0 ms |
| 320 | Central | 90/90 | 0,637 | 40,2 ms |
| 384 | Inteira | 90/90 | 0,492 | 45,4 ms |
| 384 | Central | 90/90 | 0,678 | 48,2 ms |
| 448 | Inteira | 90/90 | 0,593 | 43,7 ms |
| 448 | Central | 90/90 | 0,702 | 47,7 ms |
| 512 | Inteira | 90/90 | 0,646 | 74,1 ms |
| 512 | Central | 90/90 | 0,682 | 60,7 ms |

¹ Melhor caixa correspondente a partir de 0,10. Ausência de caixa conta como zero. A confiança do modelo não é uma probabilidade calibrada de acerto.

² Pré-processamento, inferência e decodificação em CPU com três threads. Foram descartadas as duas primeiras medições de tempo. O ambiente Linux usou as bibliotecas nativas ONNX Runtime 1.21 e OpenCV 4.10 por meio de adaptadores para as APIs em C. Os tempos variam com o equipamento e a carga. Eles não medem FPS do jogo.

A configuração padrão de 320 × 320 usa o quadrado central de 1200 × 1200 naquela resolução. Foi a mais rápida entre as que atingiram 90/90 nesta sequência. O recorte preserva a área do círculo mas pode truncar jogadores muito próximos das bordas. Um objeto pequeno, oclusão, efeitos, mudança de pose e movimento independente do cenário ainda podem causar falhas.

Para reproduzir as translações, use os índices i de 0 a 89 e ângulos em radianos. Os deslocamentos em pixels foram `int(209 + 207 * sin(0.22*i - pi/2))` e `int(-48 + 90 * sin(0.28*i))`. A caixa de avaliação antes do deslocamento foi (670, 500, 834, 796). As imagens não estão no repositório.

## Continuidade em movimento

Quatro sequências de 90 quadros simularam uma captura a 60 Hz. O detector recebeu um quadro a cada seis. Os resultados das capturas 12, 30 e 60 foram descartados propositalmente. Em duas sequências o cenário se deslocou sem responder aos comandos. Nas outras duas, o teste deslocou a captura em um pixel por unidade de movimento virtual e somou movimentos manuais simulados.

| Movimento simulado | Atraso imposto | Quadros com seleção após aquisição | IDs distintos por sequência |
| --- | ---: | ---: | ---: |
| Deslocamento contínuo | 50 ms | 87/87 | 1 |
| Deslocamento contínuo | 100 ms | 84/84 | 1 |
| Com resposta virtual e movimento manual | 50 ms | 87/87 | 1 |
| Com resposta virtual e movimento manual | 100 ms | 84/84 | 1 |

A troca para uma imagem vazia encerrou a seleção nos quatro casos. Cada ensaio usou o detector real e eventos de mouse simulados. **Uma captura deslocada não representa uma partida.** Não foram validados o instalador no Windows, a captura real da janela, o movimento de câmera dentro do jogo, a variação de sensibilidade ou o modelo opcional de equipes. Também não houve comparação direta com os pesos da V10.3.

## Implementação e referências

- O [projeto SunOner](https://github.com/SunOner/sunone_aimbot) descreve um conjunto de vários jogos. A leitura dos metadados do [arquivo específico](https://github.com/SunOner/sunone_aimbot/blob/408990ebdf12c38efdd4853b7f7552eb613df1d3/models/sunxds_0.8.0.pt) indicou YOLO12n, Ultralytics 8.3.217, entrada de treino de 320 e classes `player` e `head`. O HUD usa apenas `player` para evitar contar a mesma pessoa duas vezes. Os metadados informam precisão 0,820, recall 0,577 e mAP50 0,658 no treino de origem. Não há base para atribuir esses números ao Fortnite isoladamente.
- A [documentação do PyTorch](https://docs.pytorch.org/docs/stable/generated/torch.load.html) alerta sobre a desserialização de arquivos externos. O instalador verifica o tamanho de 5.481.754 bytes e o SHA-256 `de8a0cf0d3911751c65193b7b487f830fd3c6cbb53866e23bf8b8be7c33b4baf`. O programa lê tensores numéricos do ZIP e monta o grafo em memória. Não executa o arquivo pickle nem scripts do projeto de origem.
- A topologia foi conferida com as referências de [YOLO12](https://docs.ultralytics.com/models/yolo12/), [atenção por áreas](https://docs.ultralytics.com/reference/nn/modules/block/#ultralytics.nn.modules.block.AAttn), [formato ONNX](https://github.com/onnx/onnx/blob/v1.17.0/onnx/onnx.proto) e [execução em CPU](https://onnxruntime.ai/docs/performance/tune-performance/threading.html). Os índices dos tensores pertencem apenas à versão verificada. Trocar os pesos exige validar outra arquitetura e outro mapeamento.
- A associação em duas etapas se inspira no [ByteTrack](https://arxiv.org/abs/2110.06864). Uma detecção com confiança de 0,10 até menos de 0,25 pode continuar um ID visualmente confirmado no modo ao vivo. Somente uma caixa de pelo menos 0,25 pode criar um ID. O caminho padrão usa associação própria. O [BoT-SORT](https://arxiv.org/abs/2206.14651) continua disponível no caminho opcional de equipes.
- A [correlação de recortes do OpenCV](https://docs.opencv.org/4.x/d4/dc6/tutorial_py_template_matching.html) busca uma região interna da caixa na imagem mais nova. A referência vale normalmente até 280 ms. Até 340 ms, exige nova correlação de pelo menos 0,86 e confirmação anterior há no máximo 40 ms. Uma referência vencida, ambígua ou sem correspondência não autoriza repetir a posição antiga.
- O [código de origem do SunOner](https://github.com/SunOner/sunone_aimbot/blob/408990ebdf12c38efdd4853b7f7552eb613df1d3/LICENSE) indica MIT. Os metadados dos pesos indicam [AGPL-3.0 da Ultralytics](https://www.ultralytics.com/license). Os pesos são obtidos separadamente do projeto original. Confira as condições dos respectivos titulares antes de redistribuir o modelo ou integrar o projeto a outro produto.
- A [documentação do Windows](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-sendinput) explica o que o retorno de SendInput mede. Os [termos da Epic](https://legal.epicgames.com/epicgames/tos?lang=pt-BR) tratam de automação, trapaças e sanções. A demonstração e a análise de arquivos permitem avaliar o detector sem enviar eventos de mouse.
