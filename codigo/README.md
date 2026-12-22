# ManhwaVoz

App Android que lê o inglês na tela enquanto você rola um manhwa e ensina a falar cada palavra. Funciona sem internet.

- `src/`: código Java (sem bibliotecas externas)
- `assets/ocr/`: leitor de texto (PaddleOCR + ONNX Runtime, rodando num WebView)
- `native/`: o mesmo leitor em C, usado por padrão (o do WebView fica de reserva); `native/build.sh` gera `lib/*/libocr.so`. As `libonnxruntime.so` vêm do pacote Android do sherpa-onnx v1.13.8
- Voz: `Voice.java`, `NeuralVoice.java`, `Synth.java` e `VoicePack.java`. O modelo Supertonic 3 é baixado uma vez da publicação oficial do sherpa-onnx
- `assets/data/words.txt`: 62 mil palavras com pronúncia, geradas por `tools/build_words.py`
- `build.sh`: gera `ManhwaVoz.apk` no Ubuntu 24.04 (`apt install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 android-framework-res`)

## Publicar uma atualização

1. Aumente `versionCode` e `versionName` em `AndroidManifest.xml` e rode `./build.sh` com a mesma `chave.jks`.
2. Na ramificação `manhwavoz`, troque `ManhwaVoz.apk` e atualize `versao.json` (código, versão, sha256 e novidades).
3. O app avisa sozinho quando é aberto, e o botão Atualizar baixa e instala.

`chave.jks` é a assinatura do app e não fica no repositório: sem ela o Android recusa a atualização.
