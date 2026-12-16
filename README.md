# HUD V10.2 · Mira circular

[Baixar a V10.2 para Windows](https://github.com/kurofunways-cpu/HUD-Fortnite/archive/refs/heads/v10-mira-circular.zip)

Na V10 ou V10.1, feche o HUD e execute **atualizar.bat** na pasta atual. Depois abra **iniciar.bat**. O raio salvo continua valendo. Não é necessário reinstalar as dependências.

Para uma instalação nova, extraia o ZIP em uma pasta nova. Com Python 3.11 ou 3.12 de 64 bits e Tk instalados, abra **iniciar.bat**. A demonstração roda sem instalar o detector, baixar modelos ou movimentar o mouse.

**Atenção** — a [Epic proíbe trapaças e automações](https://legal.epicgames.com/epicgames/tos?lang=pt-BR). Até a presença de software de trapaça no dispositivo pode resultar em suspensão ou encerramento da conta. Para avaliar a lógica, use a demonstração ou uma gravação em ambiente separado.

## Seleção automática

O HUD seleciona o alvo assim que o centro de uma caixa válida entra no círculo, incluindo a borda. A seleção independe de tecla ou clique. Se apenas um canto da caixa tocar o círculo, ela fica de fora.

**O modelo padrão não identifica equipes.** Ele considera qualquer pessoa que passar pelos filtros, inclusive um possível aliado. O filtro **Ignorar meu personagem** estima o primeiro plano pelo tamanho e pela posição da caixa e pode errar. Um detector de equipes permite selecionar somente as caixas classificadas como adversários.

Quando há mais de uma pessoa elegível, o HUD escolhe a mais próxima do centro. Em caso de empate, prefere a maior confiança e depois o menor ID. Ele mantém o [ID do rastreador](https://docs.ultralytics.com/modes/track/) enquanto for válido, mesmo se outra pessoa cruzar a frente. Uma detecção sem ID vale somente para o quadro atual. A saída do círculo, uma troca para aliado, uma perda de detecção ou um ID duplicado liberam o alvo. A próxima seleção é automática.

## Experimente o círculo

1. Arraste a borda verde ou o ponto à direita. A roda do mouse e o controle lateral também ajustam o raio. A medida vai de 4% a 48% do lado menor da imagem. O HUD salva a porcentagem ao fechar.
2. Observe a cruz amarela seguir um adversário rosa. Na demonstração, os personagens têm equipes definidas. O aliado azul fica fora da seleção, mesmo no centro.
3. Diminua o círculo até o centro do alvo sair. A seleção passa para outro alvo válido ou desaparece. **Restaurar raio** volta a 22%.

| Comando | Efeito |
| --- | --- |
| F6 / F7 | Reduz / aumenta o raio em um ponto percentual |
| P | Pausa ou retoma o HUD, inclusive a câmera no modo ao vivo |
| Esc | Pausa o HUD inteiro |

## Detector e gravações

Execute **instalar.bat** uma vez e abra **iniciar.bat → Abrir vídeo**. O primeiro uso pode baixar o modelo YOLO11n com a classe [pessoa do COCO](https://docs.ultralytics.com/datasets/detect/coco/). A demonstração e o vídeo nunca enviam comandos ao mouse.

O HUD aceita um detector YOLO próprio em [ONNX](https://docs.ultralytics.com/integrations/onnx/) com metadados de classe e entrada de 640 px. Coloque o arquivo confiável `equipes.onnx` ao lado de `app.py` antes de executar **instalar.bat**. As classes aceitas são `enemy` ou `inimigo` e `ally` ou `aliado`. Outras classes são ignoradas. **Esse modelo de equipes não acompanha o projeto.**

## Janela do Windows

A opção **Tela ao vivo** acompanha a área interna da janela ativa intitulada Fortnite. A captura e o círculo usam as mesmas dimensões em pixels, mesmo quando a prévia é menor. O círculo sobre a janela deixa os cliques passarem. Ele aparece em verde quando não há alvo e em amarelo quando há seleção.

**A câmera é automática durante a captura ao vivo.** O HUD usa o quadro mais recente disponível e ajusta o movimento ao tempo entre detecções. Perder o foco ou pausar interrompe a captura e descarta a seleção. Quadros com mais de 300 ms não permitem selecionar nem mover.

| Texto do círculo | Significado |
| --- | --- |
| AGUARDANDO IMAGEM / QUADRO ATRASADO | Falta uma imagem recente para avaliar o alvo. |
| SEM DETECÇÃO | Nenhuma detecção válida passou pelos filtros. |
| FORA DO RAIO | Os centros das caixas estão fora da área. |
| SEM ADVERSÁRIO | Não há adversário elegível entre as equipes identificadas. |
| ALVO · … px DO CENTRO | Distância observada entre o centro da caixa e o centro da imagem. O número após # é o ID, quando disponível. |
| NO CENTRO | A diferença observada é de até 2 pixels em cada eixo. |
| SEM APROXIMAÇÃO | O mesmo ID ficou a mais de 10 pixels do centro por pelo menos 0,6 s sem reduzir a distância de referência em mais de 2 pixels. |
| MOVIMENTO RECUSADO | O Windows não aceitou o comando desse quadro. |

O indicador mede posições na imagem. Um comando aceito pelo Windows não garante que o jogo mova a câmera. A sobreposição pode não aparecer em tela cheia exclusiva. A integração não foi validada em partida.

## Testes e atualização

Execute `python -m unittest -v` na pasta do projeto. Os testes usam quadros sintéticos e simulam as chamadas do Windows sem capturar o jogo nem mover o mouse.

O **atualizar.bat** desta pasta acompanha a branch [v10-mira-circular](https://github.com/kurofunways-cpu/HUD-Fortnite/tree/v10-mira-circular). As versões `main` e `v9-circulo` continuam separadas.
