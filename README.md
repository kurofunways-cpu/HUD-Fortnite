# Na Tampa!

Jogo 3D para Android: rebata a bola com a tampa antes que ela encoste em você. Funciona com toque e com controle, sem internet.

- `Na-Tampa.apk`: o jogo pronto para instalar (Android 8 ou mais novo).
- `versao.json`: lido pelo botão Atualizar.
- `codigo/`: código completo. `src/` é o jogo (three.js), `android/` é o aplicativo, `test/` são os testes.

Para gerar: `npm ci` e `android/build.sh` (precisa de uma chave própria em `android/chave.jks`; a original não é publicada).
