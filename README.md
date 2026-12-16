# HUD V10 · Mira circular

[Baixar a V10 para Windows](https://github.com/kurofunways-cpu/HUD-Fortnite/archive/refs/heads/v10-mira-circular.zip)

Extraia o ZIP em uma pasta nova. Com Python 3.11 ou 3.12 de 64 bits e Tk instalados, abra **iniciar.bat**. A demonstração roda sem instalar o detector, baixar modelos ou movimentar o mouse.

**Atenção** — a [Epic proíbe trapaças e automações](https://legal.epicgames.com/epicgames/tos?lang=pt-BR). Até a presença de software de trapaça no dispositivo pode resultar em suspensão ou encerramento da conta. Para avaliar a lógica, use a demonstração ou uma gravação em ambiente separado.

## Experimente o círculo

1. Arraste a borda verde ou o ponto à direita. A roda do mouse e o controle lateral também ajustam o raio. A medida vai de 4% a 48% do lado menor da imagem. O HUD salva a porcentagem ao fechar.
2. Observe a cruz amarela seguir um adversário rosa. O aliado azul fica fora da seleção, mesmo se estiver no centro.
3. Diminua o círculo até o centro do alvo sair. A seleção passa para outro adversário válido ou desaparece. O botão **Restaurar raio** volta a 22%.

| Comando | Efeito |
| --- | --- |
| F6 / F7 | Reduz / aumenta o raio em um ponto percentual |
| P | Pausa ou retoma a seleção, com o controle de câmera desligado |
| Esc | Pausa e desliga o controle de câmera |
| Clique em uma caixa cinza no vídeo | Marca ou desmarca um adversário |
| F8 | Marca ou desmarca uma única pessoa sob a cruz central |

## Como a seleção funciona

O HUD mede a distância entre o centro da imagem e o centro de cada caixa. A borda conta como dentro. Se só um canto da caixa tocar o círculo, ela fica de fora.

Ao adquirir um alvo, o HUD escolhe o adversário mais perto do centro. Em caso de empate, prefere a maior confiança e depois o menor ID. Ele mantém o mesmo ID enquanto for válido, mesmo se outro adversário cruzar a frente. A posição é sempre a do quadro atual. A saída do círculo, uma troca para aliado, uma perda de detecção ou um ID duplicado cancelam a seleção imediatamente.

A velocidade controla a cruz amarela da prévia. Ela volta a partir do centro ao trocar de alvo. **A demonstração e o vídeo nunca enviam comandos ao mouse.**

## Detecção em vídeo

Execute **instalar.bat** uma vez e abra **iniciar.bat → Abrir vídeo**. O primeiro uso pode baixar o modelo YOLO11n. O [modelo padrão do COCO](https://docs.ultralytics.com/datasets/detect/coco/) identifica pessoas, sem reconhecer equipes. Pessoas desconhecidas ficam em cinza e só podem ser selecionadas depois da marcação. O HUD rejeita uma marcação ambígua em caixas sobrepostas.

Ao perder um [ID de rastreamento](https://docs.ultralytics.com/modes/track/), o HUD apaga a marcação. Um rastreador pode trocar identidades durante oclusões. O filtro **Ignorar meu personagem** estima o primeiro plano pelo tamanho e pela posição da caixa e pode errar.

Para classificação automática, a V10 aceita um detector YOLO próprio em [ONNX](https://docs.ultralytics.com/integrations/onnx/) com metadados de classe e entrada de 640 px. Coloque o arquivo confiável `equipes.onnx` ao lado de `app.py` antes de executar **instalar.bat**. As classes aceitas são `enemy` ou `inimigo` e `ally` ou `aliado`. Outras classes são ignoradas. **Esse modelo de equipes não acompanha o projeto.**

## Janela do Windows

A opção **Tela ao vivo** acompanha a área interna da janela ativa intitulada Fortnite. A captura e o círculo usam as mesmas dimensões em pixels, mesmo quando a prévia é menor. O círculo sobre a janela deixa os cliques passarem. Ele aparece em verde quando não há alvo e em amarelo quando há seleção. O ajuste por arraste fica na prévia. F6 e F7 também funcionam com a janela de origem em foco.

A captura para ao perder o foco ou pausar. O HUD descarta as marcações e os quadros pendentes da sessão anterior. Quadros de tela com mais de 300 ms não permitem seleção. Se o detector estiver lento, pode não haver alvo.

O controle experimental da câmera começa desligado. O Windows ou o jogo podem recusar os eventos. A sobreposição pode não aparecer em tela cheia exclusiva. A integração não foi validada em partida.

## Testes e atualização

Execute `python -m unittest -v` na pasta do projeto. Os testes usam quadros sintéticos e simulam as chamadas do Windows sem capturar o jogo nem mover o mouse.

O **atualizar.bat** desta pasta acompanha a branch [v10-mira-circular](https://github.com/kurofunways-cpu/HUD-Fortnite/tree/v10-mira-circular). As versões `main` e `v9-circulo` continuam separadas.
