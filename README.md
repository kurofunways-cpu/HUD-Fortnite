# HUD V11.1 · Mira circular

[Baixar o ZIP da V11.1](https://github.com/kurofunways-cpu/HUD-Fortnite/archive/refs/heads/v11-deteccao-visual.zip) · [Pesquisa, medições e fontes](PESQUISA.md) · [Versão anterior](https://github.com/kurofunways-cpu/HUD-Fortnite/tree/bc97f9959fb640cdbbaba536b8adac49a1c57e29)

A V11.1 detecta jogadores com SunXDS 0.8.0 em CPU e seleciona automaticamente quem tiver o centro da caixa dentro do círculo. O painel mostra a confiança da detecção e a distância até o centro. Não é preciso marcar o jogador.

**Risco para a conta.** A [Epic proíbe trapaças e automações](https://legal.epicgames.com/epicgames/tos?lang=pt-BR). Até a presença dessas ferramentas no dispositivo pode resultar em suspensão ou encerramento da conta. Para avaliar o detector, use uma máquina separada e imagens ou gravações locais.

## Atualizar da V11

Feche o HUD, execute **atualizar.bat** na pasta da V11 e abra **iniciar.bat**. Confira se a janela mostra **11.1**. O modelo, as dependências e o raio salvo continuam os mesmos.

A busca visual agora cobre a região central quando o enquadramento muda durante a análise. Depois da primeira confirmação, a busca começa perto da última posição e se amplia se necessário. Só o centro de uma caixa válida dentro do raio escolhido permite um comando.

A correção cresce por eixo quando o desvio persiste no mesmo sentido. Ao atravessar o centro, o HUD reduz o ganho temporariamente. Trocar de jogador, perder a confirmação ou pausar descarta a correção acumulada. A entrada manual permanece livre.

**Diagnóstico** — ao pausar ou voltar ao painel, o rodapé mostra quantos quadros tiveram alvo, quantos ficaram sem confirmação e quantos comandos o Windows aceitou ou recusou. Um alvo já centralizado não exige um comando. Os contadores ficam em memória e recomeçam ao abrir uma nova fonte. O número de comandos aceitos não mede a resposta do jogo.

## Instalação no Windows

1. Extraia o ZIP em uma pasta nova. O atualizador da V10 acompanha a V10. A V11 tem ambiente e preferência de raio próprios.
2. Use [Python 3.12 de 64 bits](https://www.python.org/downloads/release/python-31210/) ou Python 3.11 de 64 bits com Tk e o iniciador `py`.
3. Abra **instalar.bat** com internet. Ele cria o ambiente local, instala as dependências, baixa os pesos de uma revisão fixa, confere o SHA-256 e testa uma inferência em CPU. A instalação padrão dispensa PyTorch e CUDA.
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

O modelo padrão detecta jogadores no quadrado central que contém todos os raios possíveis. **Ele não distingue aliados de adversários.** A caixa amarela mostra a seleção. A porcentagem ao lado do número é a confiança da rede na detecção, sem indicar a equipe.

A seleção inicial favorece a menor distância. O HUD mantém o mesmo ID enquanto houver confirmação e o centro continuar no círculo. Saída do raio, perda de evidência, pausa ou perda de foco interrompem a seleção. A próxima aquisição é automática.

## Modos e diagnóstico

**Demonstração**, **Imagem** e **Vídeo** não enviam eventos de mouse. Na demonstração, rosa indica adversário e azul indica aliado. No vídeo, o HUD analisa os quadros em ordem. A reprodução pode ser mais lenta que a gravação.

**Tela ao vivo** acompanha a área interna da janela ativa intitulada Fortnite no Windows. A câmera fica ativa automaticamente durante a captura. O HUD usa movimento relativo do Windows, sem clicar, ler memória do jogo ou carregar drivers. A captura tenta obter até 60 quadros por segundo e a prévia é redesenhada até 15 vezes por segundo. O indicador de FPS mede os quadros recebidos pela interface. O valor YOLO em ms mede o intervalo entre a captura analisada e a imagem em que o resultado foi recebido.

| Mensagem | Significado |
| --- | --- |
| AGUARDANDO IMAGEM / AGUARDANDO DETECTOR | Falta a primeira captura ou a primeira análise da sessão |
| SEM DETECÇÃO | Nenhuma caixa passou pelos filtros |
| SEM CONFIRMAÇÃO | Há uma referência, mas a imagem atual não confirma sua posição |
| FORA DO RAIO | A distância exibida supera o raio |
| SEM ADVERSÁRIO | Não há caixa elegível do modelo de equipes |
| QUADRO ATRASADO | Uma imagem com mais de 300 ms não pode comandar o movimento |
| DETECTOR ATRASADO | A última análise tem mais de 280 ms |
| NO CENTRO | A diferença visual é de até dois pixels por eixo |
| SEM APROXIMAÇÃO | O erro do mesmo ID continua acima de 10 px há pelo menos 0,6 s sem melhora superior a 2 px em relação à referência |
| MOVIMENTO RECUSADO | O Windows não aceitou o comando desse quadro |

A sobreposição pode não aparecer em tela cheia exclusiva. A resposta da câmera dentro do jogo não foi validada. A documentação de [SendInput](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-sendinput) descreve a inserção de eventos no Windows. O retorno da função não confirma que a câmera se moveu.

## Modelo opcional de equipes

Um modelo próprio confiável `equipes.onnx` ao lado de `app.py` tem prioridade sobre o SunXDS. Ele deve ser um detector YOLO com entrada de 640 px, metadados de classes e ao menos a classe `enemy` ou `inimigo`. As classes `ally` e `aliado` são tratadas como aliadas. Outras classes são ignoradas. Execute **instalar.bat** depois de acrescentar ou retirar o modelo. Essa opção instala Ultralytics e usa BoT-SORT. O arquivo de equipes não acompanha o projeto.

## Testes e manutenção

Depois de instalar, abra um terminal na pasta e execute `.venv\Scripts\python.exe -m unittest -v`. Os testes são locais e simulam as chamadas de mouse. O teste com pesos reais requer o modelo padrão instalado. A instalação opcional de equipes pode pular esse teste.

Feche o HUD e use **atualizar.bat** para acompanhar a versão desta branch. Os arquivos substituídos têm cópia em `.backup_atualizacao`. O atualizador preserva a pasta `.venv`, as preferências e os pesos locais. Se houver alterações no detector ou nas dependências, rode **instalar.bat** novamente.
