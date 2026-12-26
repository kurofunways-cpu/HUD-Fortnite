# Na Tampa!

Jogo 3D para Android: rebata a bola antes que ela encoste em você, com escudo, espada ou arma de fogo. Dois estilos para escolher: selva realista e ruínas de fantasia sombria. Quem perde escolhe entre voltar à vida e virar zumbi, e a caçada continua no mapa em volta da arena. Funciona com toque e com controle. Sozinho, joga sem internet; o modo online junta até 8 pessoas numa sala, com voz (Opus, pela mesma ligação do jogo) e bots opcionais; quem sai da rodada anda pelo mapa em volta da arena e assiste. Com o servidor próprio no ar (`codigo/servidor`), há contas, torneio com código e banimento. A tela do jogo é em inglês.

- `Na-Tampa.apk`: o jogo pronto para instalar (Android 8 ou mais novo).
- `versao.json`: lido pelo botão Atualizar e pelo online (quem está numa versão antiga precisa atualizar para entrar).
- `codigo/`: código completo. `src/` é o jogo (three.js), `arte/` monta o cenário e os personagens (Blender como biblioteca e C), `android/` é o aplicativo, `servidor/` são as contas e o torneio (Cloudflare), `test/` são os testes.

Para gerar: `npm ci` e `android/build.sh` (precisa de uma chave própria em `android/chave.jks`; a original não é publicada).

Modelos, texturas e movimentos de base: Quaternius (CC0). Lista completa em `codigo/www/licencas.txt`.
