# HUD V9 · Círculo ajustável

Abra **iniciar.bat** para testar a demonstração com dois adversários e um aliado simulado. Ela usa Python com Tk e funciona sem instalar o detector. Para usar vídeo, execute **instalar.bat** uma vez com Python 3.11 ou 3.12 de 64 bits.

Esta versão está na branch [v9-circulo](https://github.com/kurofunways-cpu/HUD-Fortnite/tree/v9-circulo). [Baixe o ZIP da V9](https://github.com/kurofunways-cpu/HUD-Fortnite/archive/refs/heads/v9-circulo.zip) e extraia em uma pasta nova. O atualizador da V8 continua na `main`.

## Como testar

1. Arraste a borda verde ou o ponto à direita do círculo. Também dá para usar a roda do mouse ou o controle lateral. O raio fica salvo ao fechar.
2. Observe o marcador amarelo. O HUD escolhe o adversário com centro de caixa mais próximo do centro da imagem, dentro ou sobre a borda do círculo. Um aliado azul fica de fora mesmo se estiver mais perto.
3. Diminua o raio até o alvo sair. O marcador desaparece ou passa para outro adversário válido. **P** pausa ou retoma a seleção. **Esc** pausa e desliga o controle.
4. Em **Abrir vídeo**, o modelo padrão identifica pessoas. Clique em uma caixa cinza para marcar um adversário e clique de novo para desmarcar. A marcação vale enquanto o mesmo ID continuar visível. O HUD rejeita cliques em caixas sobrepostas.

O círculo aparece na **prévia do HUD**. Não há sobreposição sobre o jogo. O raio vai de 4% a 48% do lado menor da imagem processada. Redimensionar a janela preserva essa proporção.

## Detecção e limites

- O YOLO11n padrão usa a classe [pessoa do COCO](https://docs.ultralytics.com/datasets/detect/coco/). Não reconhece equipes. A primeira execução com vídeo ou tela pode baixar os pesos do modelo. Os [IDs de rastreamento](https://docs.ultralytics.com/modes/track/) podem mudar durante uma oclusão.
- Para vídeos com um detector próprio, o HUD aceita um modelo de detecção YOLO exportado em [ONNX](https://docs.ultralytics.com/integrations/onnx/) com metadados de classe e entrada de 640 px. O arquivo opcional `equipes.onnx` fica ao lado de `app.py` e requer ONNX Runtime. A V9 reconhece `inimigo` ou `enemy`, `aliado` ou `ally`, e ignora outras classes. Esse modelo não acompanha o projeto.
- A V9 exige uma detecção com ID em cada quadro. A saída do círculo cancela a seleção, sem continuar pela posição antiga ou pelo fluxo óptico. Isso pode reduzir a fluidez em computadores mais lentos. Na captura de tela, quadros com mais de 450 ms perdem a seleção.
- Demonstração e vídeo nunca enviam comandos ao mouse. O controle experimental da V8 começa desligado e exige captura de tela, atalhos disponíveis e janela em foco. Não há garantia de que o jogo aceite os eventos. A [Epic proíbe trapaças e automações](https://legal.epicgames.com/epicgames/tos?lang=pt-BR). Use a demonstração ou gravações para avaliar a seleção.

## Testes

Rode `python -m unittest -v` com Python e Tk. Os testes usam detecções sintéticas, sem abrir o jogo, capturar a tela ou mover o mouse.
