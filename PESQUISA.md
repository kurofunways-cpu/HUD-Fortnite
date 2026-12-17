# V11.4 · Movimento da câmera e perda de seleção

O círculo amarelo informa que há um jogador elegível. Só a indicação **NO CENTRO** representa uma diferença medida de até dois pixels por eixo. A posição é o centro da caixa do corpo.

## Controle

A variação da distância por eixo altera a resposta ao longo do movimento. O reforço acumulado diminui com o tempo e tem um limite proporcional ao erro restante. Uma inversão zera esse reforço. O aviso **SEM APROXIMAÇÃO** também considera uma aproximação recente depois que o jogador se afastou.

Uma simulação numérica das equações, independente do programa em Python, aplicou deslocamento de 1.440 px/s por um segundo, inverteu a direção por mais um segundo e parou. Cada unidade enviada produziu um pixel de resposta dois quadros depois. O ganho foi 0,40. A média abaixo usa a distância horizontal absoluta após a resposta pendente, durante os dois primeiros segundos.

| Simulação a 60 FPS | Erro médio |
| --- | ---: |
| V11.3 | 33,2 px |
| V11.4 | 13,9 px |

Os parâmetros foram ajustados com simulações, inclusive esse cenário. Esse resultado não estima a taxa de acerto em jogo. Aplicativos podem responder de formas diferentes a um movimento relativo. A [documentação de SendInput](https://learn.microsoft.com/pt-br/windows/win32/api/winuser/nf-winuser-sendinput) descreve o retorno como uma contagem de eventos inseridos. A função não informa quanto a câmera girou.

## Verificações reproduzíveis

- Em 1920 × 1200, a caixa (766, 513, 1074, 1083) tem centro a cerca de 202 px. Antes ela era descartada pelo filtro do avatar. Agora passa pelo filtro e só pode ser selecionada com raio suficiente. A distinção por posição e tamanho continua heurística.
- Se o primeiro recorte não corresponder à pose atual, um segundo recorte recente pode confirmar a nova posição. A imagem atual precisa conter evidência suficiente e um pico de correspondência sem ambiguidade.
- O limite de 100 ms se aplica à imagem atual. A inferência pode ser mais antiga se o programa reencontrar a posição na imagem nova. Uma medição vencida nunca deve gerar outro movimento.

Os testes de regressão estão em `test_circulo.py` e `test_detector.py`. A simulação não usa a câmera de um jogo, não requer o vídeo original e não envia movimentos do mouse. A resposta dentro do jogo em Windows permanece sem validação.

# V11.3 · Tempo de análise e confirmação com movimento

Na V11.2, a confirmação visual recusava uma análise que já chegasse com mais de 280 ms. Quando isso acontecia repetidamente, o detector podia reconhecer o jogador sem produzir uma seleção. O aviso **AGUARDANDO DETECTOR** indica que ainda falta o primeiro resultado daquela sessão. **DETECTOR ATRASADO** indica a idade excessiva da última imagem analisada quando falta uma posição confirmada.

## O que foi medido

Os testes usaram OpenCV 4.10 e ONNX Runtime 1.21 nativos em Linux, ligados ao Python por adaptadores locais, com os pesos SunXDS 0.8.0. As sequências foram geradas em memória a partir de uma cena de 1920 × 1200. O tempo de entrega da análise foi simulado. Nenhum teste enviou eventos reais de mouse. Os resultados medem a seleção do HUD em uma cena controlada. A câmera do Fortnite no Windows permanece sem validação.

A posição oscilou nos dois eixos sob marcas fixas, com 84 quadros a 60 Hz. O jogador ficou dentro de um círculo de raio 264 px. A escala da cena foi de 80%. Contou como acerto uma seleção a até 24 px da posição de referência. Os denominadores excluem os quadros anteriores à entrega do primeiro resultado.

| Atraso simulado por análise | V11.2 | V11.3 |
| --- | ---: | ---: |
| 200 ms | 54/72 | 72/72 |
| 333 ms | 0/64 | 64/64 |
| 400 ms | 0/60 | 60/60 |

Em outro ensaio, a escala de 52% variou 27% para cima e para baixo durante o movimento. Com atraso de 150 ms, a seleção ficou dentro da tolerância em 27/75 quadros na V11.2 e 75/75 na V11.3. A tolerância foi de 30 px multiplicados pela escala corrente, com mínimo de 9 px. Com uma faixa horizontal cobrindo parcialmente o jogador e variação de escala de 23%, a V11.3 acertou só 32/75 e teve cinco seleções além da tolerância. Obstruções ainda prejudicam o acompanhamento.

## Resolução e cobertura da janela

Repetimos o teste de 24 posições horizontais da V11.2 nos três formatos. O tempo da tabela inclui o processamento do detector e, quando aplicável, a análise ampliada. Os valores variam com o computador e a carga de trabalho.

| Entrada | Posição confirmada a até 20 px | Seleção dentro do raio | Seleção fora do raio | Mediana local |
| --- | ---: | ---: | ---: | ---: |
| 512 × 320 | 24/24 | 10/10 | 0/14 | 94 ms |
| 416 × 256 | 24/24 | 10/10 | 0/14 | 43 ms |
| 320 × 224 | 22/24 | 10/10 | 0/14 | 24 ms |

O detector padrão desce um nível após duas entregas consecutivas de pelo menos 145 ms ou uma de pelo menos 240 ms. A partir de 380 ms, vai direto ao menor formato. Após 40 entregas seguidas abaixo de 55 ms, sobe um nível. A análise central adicional só roda ao vivo no maior formato quando a passagem pela janela inteira demora menos de 80 ms e falta uma detecção central forte de tamanho suficiente.

## Teste com captura simulada e duas filas reais

Uma sequência de 168 imagens moveu o jogador horizontalmente entre 700 e 1220 px, cruzando o círculo de raio 156 px. A primeira análise chegou com 337 ms de atraso induzido. O detector passou para 416 × 256. Depois da primeira entrega, o HUD selecionou o jogador em 63/63 quadros dentro do círculo e em 0/85 fora dele. O movimento continuou durante o teste.

Também introduzimos uma pausa de cinco segundos no primeiro processamento. A análise chegou com 5010 ms e foi descartada. O detector passou para 320 × 224 e voltou a selecionar com a cena em movimento. Desde a chegada do resultado descartado, foram 49/56 seleções dentro e 0/67 fora. A causa de uma demora dessa duração no computador de quem usa o HUD continua desconhecida.

## Limites e referências

O HUD guarda a prévia anterior em memória. Para aproveitar uma análise com mais de 280 ms e até 450 ms, exige uma correspondência forte nessa prévia e outra na imagem atual, separadas por até 80 ms. A continuação exige nova confirmação forte em cada quadro, com intervalos de até 40 ms e limite absoluto de 800 ms desde a captura original. Uma falha encerra a extensão. A interface ainda descarta capturas ao vivo acima de 300 ms. O modelo padrão classifica jogadores sem identificar equipes.

- [ONNX Runtime · gerenciamento das threads](https://onnxruntime.ai/docs/performance/tune-performance/threading.html) descreve o custo de manter os trabalhadores em espera ativa. A V11.3 desliga essa espera na sessão e limita o paralelismo interno do OpenCV durante a captura.
- [OpenCV · comparação de modelos de imagem](https://docs.opencv.org/4.x/d4/dc6/tutorial_py_template_matching.html) explica a comparação de uma textura com regiões de uma imagem. A V11.3 testa várias escalas na prévia e refina a posição em cores.
- Os limites de tempo e as resoluções são escolhas experimentais do projeto. Consulte o [código da V11.2](https://github.com/kurofunways-cpu/HUD-Fortnite/tree/eafa3a44a71c0da57473faf9f64b7b8e5666ce02) para comparar as versões.

---

# V11.2 · Janela inteira e movimento da mira

A V11.1 só analisava o quadrado central e confirmava no máximo quatro candidatos por análise. A V11.2 passa a área completa da janela pela rede em 512 × 320, com escala uniforme e preenchimento. A seleção mantém a regra geométrica do centro da caixa. A ordem é identificação, confirmação visual na imagem recente e, por fim, teste do círculo.

O filtro de captura ao vivo atenua traços claros e estreitos no centro da imagem usada pelo HUD. Isso reduz a chance de a comparação acompanhar a mira branca em vez do jogador. Ele também pode afetar detalhes brancos do cenário. A textura de referência cobre uma fração maior do corpo.

Quando a rede não encontra um jogador central grande com confiança suficiente, o mesmo modelo pode examinar uma região de 25% da largura e da altura. A análise extra recebe os pixels originais e devolve as posições nas coordenadas da janela. Caixas truncadas na borda interna são rejeitadas, e sobreposições são filtradas por confiança. O modo ao vivo pula a segunda análise se a primeira já levou 100 ms ou mais. Muitos jogadores e cenas difíceis podem aumentar o tempo de processamento.

## Entrada pelas laterais

Na simulação, o jogador apareceu em 24 posições horizontais entre 110 e 1800 px, a 600 px do topo de uma imagem de 1920 × 1200. O raio foi 264 px. A imagem da confirmação foi a mesma da análise, com 120 ms de atraso simulado.

| Verificação | Resultado |
| --- | ---: |
| Jogador confirmado a menos de 20 px da referência | 24/24 |
| Seleção dentro do raio | 10/10 |
| Seleção fora do raio | 0/14 |

Um teste adicional usou seis texturas distintas em uma só imagem. As seis permaneceram visíveis e só uma estava no círculo. Outro teste enviou posições sucessivas pelas laterais e pelo centro. O primeiro comando simulado ocorreu no primeiro quadro elegível.

## Mira fixa na tela e jogador em movimento

Criamos sequências numéricas a partir de uma mesma captura com o jogador em diferentes escalas. A posição do jogador oscilou nos dois eixos sob quatro marcas brancas fixas. A sequência tinha 60 quadros a 60 Hz. A análise usou a rede real a cada seis quadros, com atraso simulado de 100 ms. Restaram 54 quadros depois da primeira análise. Contou como acerto uma seleção a até 30 px multiplicados pela escala, com tolerância mínima de 9 px.

| Escala da cena | V11.1 em movimento | V11.2 em movimento | Primeira seleção correta na V11.2 |
| --- | ---: | ---: | ---: |
| 100% | 54/54 | 54/54 | 100 ms |
| 55% | 30/54 | 54/54 | 100 ms |
| 37% | 3/54 | 54/54 | 100 ms |
| 25% | 0/54 | 54/54 | 100 ms |
| 16% | 0/54 | 42/54 | 300 ms |

A V11.2 conseguiu 54/54 nas cinco sequências paradas desta execução. Os tempos da tabela seguem o relógio da simulação. Não representam uma medição no PC do usuário. Os testes usaram OpenCV e ONNX Runtime nativos em Linux, com eventos de mouse simulados.

A espera relatada de aproximadamente cinco segundos não foi reproduzida aqui. Não há espera programada para manter a mira parada. Alvos muito pequenos, mudanças de pose, obstruções, falta de textura, movimento rápido, carga de CPU e a resposta da janela ainda podem afetar o resultado. O modelo SunXDS reconhece jogadores sem identificar equipes. A câmera do Fortnite no Windows permanece sem validação direta.

---

# V11.1 · Movimento manual

A V11 procurava a primeira confirmação até 22% da largura da prévia em torno da coordenada anterior. Na prévia de 960 px isso dava cerca de 211 px, equivalentes a 422 px na imagem de 1920. Durante um giro, o jogador podia chegar ao centro e já estar fora da busca. A V11.1 inclui a região central na primeira verificação e na recuperação. Uma busca mais ampla custa mais processamento. Neste ensaio a primeira verificação levou cerca de 4 a 6 ms, ante cerca de 2 ms.

## Teste de entrada no círculo

O detector recebeu uma captura em cinco posições iniciais, com o jogador a −490, −440, −310, −150 e 0 px na horizontal em relação ao centro. Simulamos 100 ms entre a imagem que alimentou a rede e a imagem atual. Para cada início, variamos a posição final de −300 a 300 px em passos de 25 px, com raio de 264 px e altura central. A referência esperada foi usada só na avaliação. Uma seleção a mais de 15 px da referência contaria como incorreta.

| Medida na mesma captura deslocada | V11 | V11.1 |
| --- | ---: | ---: |
| Seleções corretas dentro do raio | 75/105 | 105/105 |
| Seleções indevidas fora do raio | 0/20 | 0/20 |

## Desvio com movimento contínuo

O teste começou com o jogador 440 px à esquerda do centro. Nos primeiros 100 ms a imagem se deslocou 480 px. Depois o deslocamento manual continuou em uma direção, inverteu e parou. O detector analisou uma imagem a cada 100 ms, com 100 ms de atraso simulado. O ganho do HUD foi 0,40. A primeira correção ocorreu em 100 ms na V11.1 e 200 ms na V11.

A tabela mostra a distância mediana ao centro em pixels, antes da correção de cada quadro, durante os trechos estáveis em ambos os sentidos. A resposta virtual indica quantos pixels a imagem se deslocou por unidade de movimento, com zero ou um quadro adicional de espera.

| Quadros/s | Movimento em px/s | Resposta virtual | Espera em quadros | V11 | V11.1 |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 1440 | 1 | 0 | 61,0 | 26,0 |
| 60 | 1440 | 1 | 1 | 60,0 | 26,2 |
| 60 | 1440 | 1,5 | 1 | 39,6 | 18,6 |
| 30 | 900 | 1 | 0 | 49,0 | 36,1 |
| 30 | 1440 | 1 | 1 | 76,0 | 52,1 |
| 30 | 900 | 1,5 | 1 | 32,3 | 23,1 |

As sequências de 60 quadros/s tiveram 120 quadros e as de 30 tiveram 90. A medição incluiu os intervalos de 20% a menos de 40% e de 60% a menos de 80% de cada sequência. A V11.1 manteve um único ID em cada execução. O desvio não chega necessariamente a zero. Uma varredura rápida pode atravessar todo o círculo antes de o detector concluir a primeira análise. Em simulações adicionais com baixa resposta da câmera e deslocamento muito rápido houve saída do raio, o que interrompe a seleção.

Os ensaios usam uma mesma captura deslocada, inferência e correlação reais em Linux e movimento simulado. Não cobrem mudanças de pose, cenas diferentes nem o caminho de entrada do Fortnite no Windows. Os contadores do HUD distinguem a falta de confirmação visual de uma recusa pelo Windows. Um evento aceito pelo Windows pode não ter efeito visível.

## Medições originais da V11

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
