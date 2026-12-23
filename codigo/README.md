# Kuro

Um app só, com categorias. Entre em uma e toque em **Ativar**.

| Categoria | O que faz | Processo |
|---|---|---|
| Ler manhwa | Lê balões em inglês em voz alta e ensina a pronúncia | `:leitor` |
| Abrir em janela | Bola que abre qualquer app em janela pequena | `:janela` |
| Apps abertos | Bola com os apps em uso, tempo na tela e parada pelo Shizuku | `:apps` |
| Vídeo com letra | Abre ou instala o Kuro Lyrics, que segue separado | início |

Cada categoria roda em um processo próprio, para uma falha não derrubar as outras.

`build.sh` gera o APK com aapt, aidl, javac, dx e apksigner. Precisa do `android.jar` das APIs 23 e 35 e de `chave.jks` com `senha.txt`, que nunca vão para o repositório. `ferramentas/Desugar.java` troca as lambdas, que o dx não aceita.

Testes: `test/telas.py` (telas em HTML) e `test/emulador.py` (uso completo no Android 15 emulado, sem o leitor nativo ARM). Falta confirmar em aparelhos reais.

Partes de terceiros: Shizuku-API 13.1.5 (MIT, `src/shizuku/LICENSE`), PaddleOCR (Apache 2.0), ONNX Runtime (MIT), sherpa-onnx (Apache 2.0), Supertonic 3, CMUdict (BSD), FreeDict inglês–português (GPL), wordfreq (CC BY-SA).
