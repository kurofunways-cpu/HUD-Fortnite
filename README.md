# HUD V11.4.1 · Mira circular

[Baixar o ZIP da V11.4.1](https://github.com/kurofunways-cpu/HUD-Fortnite/archive/refs/heads/v11-deteccao-visual.zip) · [Pesquisa, medições e fontes](PESQUISA.md) · [Versão anterior](https://github.com/kurofunways-cpu/HUD-Fortnite/tree/fccb12425ca87b35fde775f4fa01481dc4ab0533)

A V11.4.1 detecta jogadores com SunXDS 0.8.0 em CPU e seleciona automaticamente quem tiver o centro da caixa dentro do círculo. O painel mostra a confiança da detecção e a distância até o centro. Não é preciso marcar o jogador.

**Risco para a conta.** A [Epic proíbe trapaças e automações](https://legal.epicgames.com/epicgames/tos?lang=pt-BR). Até a presença dessas ferramentas no dispositivo pode resultar em suspensão ou encerramento da conta. Para avaliar o detector, use uma máquina separada e imagens ou gravações locais.

## Atualizar a V11

Feche o HUD e execute **atualizar.bat** na pasta atual. A atualização preserva o raio, as dependências e o arquivo de pesos. Se a versão anterior for mais antiga que a V11.4, rode **instalar.bat** para verificar os três tamanhos de entrada do detector. Abra **iniciar.bat** e confira a versão **11.4.1** na janela.

## V11.4.1 · Movimento manual

Com a janela em foco e um alvo confirmado dentro do círculo, o HUD considera o deslocamento da mão entre capturas. Antes, se o alvo estava no centro da última imagem, o controle esperava a próxima imagem para reagir. Agora ele pode compensar um deslocamento novo mesmo nesse intervalo. O mouse físico continua livre. **Esc** pausa o HUD.

A própria janela do HUD recebe movimentos relativos por [Raw Input](https://learn.microsoft.com/pt-br/windows/win32/inputdev/about-raw-input). O HUD descarta eventos próprios, absolutos, anteriores à captura ou com mais de 32 ms. Usa cada deslocamento uma vez e limita a compensação a 60 unidades por eixo e por ciclo. A leitura é encerrada na pausa e na perda de foco. Nenhum histórico é gravado.

A compensação pressupõe que a mesma quantidade de movimento físico e de movimento enviado produza o mesmo deslocamento em sentidos opostos. A sensibilidade e o processamento da entrada podem alterar essa relação. Os testes simulam a mão e a câmera. A confirmação de um alvo ainda depende do detector da V11.4.

## Mudanças anteriores da V11.4

- **Movimento.** O controle passa a medir se o alvo se aproxima ou se afasta entre capturas. Reage ao afastamento, reduz a correção na aproximação e descarta o reforço ao trocar de sentido. O controle continua automático em tela ao vivo. O programa não bloqueia o mouse físico.
- **Atraso.** A captura e o painel usam o mesmo relógio de alta resolução para distinguir quadros consecutivos no Windows. A posição que guia o movimento agora vence em 100 ms. O painel dispensa a conversão da prévia quando minimizado. A cruz da prévia ao vivo mostra a medição sem a animação usada no vídeo.
- **Confirmação.** Quando a aparência muda, o programa pode buscar uma segunda referência do mesmo jogador por até 60 ms. Ele precisa encontrar o jogador de novo na imagem atual. Um resultado de apoio não gera outro em cadeia.
- **Perto da câmera.** O filtro do personagem leva em conta a posição lateral e a altura da caixa. Uma caixa próxima da base e do centro pode pertencer a outro jogador. O aro indica quando o filtro descarta a única opção.
- **Jogadores pequenos.** A análise continua cobrindo a janela inteira. Os perfis reduzidos também podem analisar um detalhe central quando há tempo de processamento. A seleção exige o centro da caixa dentro do raio.

O resumo inclui quadros com alvo, quadros sem confirmação e comandos aceitos ou recusados pelo Windows. Um alvo centralizado pode dispensar um comando. Os contadores são locais e recomeçam ao retomar a captura ou recuperar o foco. Um comando aceito pelo Windows não confirma a resposta do jogo.

## Instalação no Windows

1. Extraia o ZIP em uma pasta nova. O atualizador da V10 acompanha a V10. A V11 tem ambiente e preferência de raio próprios.
2. Use [Python 3.12 de 64 bits](https://www.python.org/downloads/release/python-31210/) ou Python 3.11 de 64 bits com Tk e o iniciador `py`.
3. Abra **instalar.bat** com internet. Ele cria o ambiente local, instala as dependências, baixa os pesos de uma revisão fixa, confere o SHA-256 e testa os três tamanhos de entrada em CPU. A instalação padrão dispensa PyTorch e CUDA.
4. Abra **iniciar.bat** e escolha **Imagem**. Selecione uma captura. O painel mostra a caixa, a distância e a confiança. Para experimentar o círculo sem baixar o modelo, abra diretamente **iniciar.bat** e use **Demonstração**.

Os pesos ficam na pasta do programa. As capturas e os vídeos são processados localmente. O HUD não envia as imagens para serviços externos.

## Como ler o resultado

Em uma imagem de 1920 × 1200, um jogador a 213 px do centro fica fora de um raio de 156 px e dentro de um raio de 264 px. Encostar só a borda da caixa no círculo não basta. A seleção inclui o centro da caixa exatamente sobre a linha.

| Controle | Função |
| --- | --- |
| Arrastar a borda, roda ou barra lateral | Ajusta o raio entre 4% e 48% do lado menor da imagem |
| F6 / F7 | Reduz / aumenta o raio em um ponto percentual |
| Restaurar raio | Volta a 22%, o padrão inicial da V11 |
| P / Esc | P pausa ou retoma. Esc pausa o HUD inteiro |
| Ignorar meu personagem | Filtra pelo tamanho e pela posição da caixa em primeiro plano. Pode errar |
| Círculo sobre a janela | Mostra ou oculta apenas o desenho |
| Velocidade da mira | Ajusta o ganho do movimento e a animação da prévia |

O modelo padrão procura jogadores na área inteira da janela. **Ele não distingue aliados de adversários.** A caixa amarela mostra a seleção. A porcentagem ao lado do número é a confiança da rede na detecção, sem indicar a equipe.

A seleção inicial favorece a menor distância. O HUD mantém o mesmo ID enquanto houver confirmação e o centro continuar no círculo. Saída do raio, perda de evidência, pausa ou perda de foco interrompem a seleção. A próxima aquisição é automática.

## Modos e diagnóstico

**Demonstração**, **Imagem** e **Vídeo** não enviam eventos de mouse. Na demonstração, rosa indica adversário e azul indica aliado. No vídeo, o HUD analisa os quadros em ordem. A reprodução pode ser mais lenta que a gravação.

**Tela ao vivo** acompanha a área interna da janela ativa intitulada Fortnite no Windows. A câmera fica ativa automaticamente durante a captura. O HUD usa movimento relativo do Windows, sem clicar, ler memória do jogo ou carregar drivers. A captura tenta obter até 60 quadros por segundo e a prévia é redesenhada até 15 vezes por segundo. O indicador de FPS mede os quadros recebidos pela interface. O valor YOLO em ms mede o intervalo entre a captura analisada e a imagem em que o resultado foi recebido.

| Mensagem | Significado |
| --- | --- |
| AGUARDANDO IMAGEM / AGUARDANDO DETECTOR | Falta a primeira captura ou a primeira análise da sessão |
| SEM DETECÇÃO | Nenhuma caixa passou pelos filtros |
| PERSONAGEM FILTRADO | O filtro de primeiro plano descartou uma caixa e não há outro jogador visível |
| SEM CONFIRMAÇÃO | Há uma referência, mas a imagem atual não confirma sua posição |
| FORA DO RAIO | A distância exibida supera o raio |
| SEM ADVERSÁRIO | Não há caixa elegível do modelo de equipes |
| QUADRO ATRASADO | Uma imagem com mais de 100 ms não pode comandar o movimento |
| DETECTOR ATRASADO | A última imagem analisada tem mais de 280 ms e falta uma posição visual confirmada |
| MOUSE | O HUD recebeu movimento manual recente enquanto havia um alvo válido |
| LEITURA INDISPONÍVEL | A leitura do mouse falhou. O controle continua usando apenas as imagens |
| NO CENTRO | A diferença visual é de até dois pixels por eixo |
| SEM APROXIMAÇÃO | O erro está acima de 10 px e o mesmo ID passou 0,6 s sem se aproximar mais de 2 px em relação à referência recente |
| MOVIMENTO RECUSADO | O Windows não aceitou o comando desse quadro |

A sobreposição pode não aparecer em tela cheia exclusiva. A resposta da câmera dentro do jogo não foi validada. A documentação de [SendInput](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-sendinput) descreve a inserção de eventos no Windows. O retorno da função não confirma que a câmera se moveu.

## Modelo opcional de equipes

Um modelo próprio confiável `equipes.onnx` ao lado de `app.py` tem prioridade sobre o SunXDS. Ele deve ser um detector YOLO com entrada de 640 px, metadados de classes e ao menos a classe `enemy` ou `inimigo`. As classes `ally` e `aliado` são tratadas como aliadas. Outras classes são ignoradas. Execute **instalar.bat** depois de acrescentar ou retirar o modelo. Essa opção instala Ultralytics e usa BoT-SORT. A resolução adaptativa e o carregamento antecipado são exclusivos do modelo padrão. O arquivo de equipes não acompanha o projeto.

## Testes e manutenção

Depois de instalar, abra um terminal na pasta e execute `.venv\Scripts\python.exe -m unittest -v`. Os testes são locais e simulam as chamadas de mouse. O teste com pesos reais requer o modelo padrão instalado. A instalação opcional de equipes pode pular esse teste.

Feche o HUD e use **atualizar.bat** para acompanhar a versão desta branch. Os arquivos substituídos têm cópia em `.backup_atualizacao`. O atualizador preserva a pasta `.venv`, as preferências e os pesos locais. Se houver alterações no detector ou nas dependências, rode **instalar.bat** novamente.
