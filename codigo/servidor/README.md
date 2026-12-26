# Servidor do Na Tampa!

Contas, sala online, torneio com código, banimento e expulsão por voto. Um Worker da Cloudflare com um Durable Object (banco SQLite dentro dele); cabe no plano grátis.

- `src/index.js`: tudo. O celular simula a partida; o servidor só passa os recados, sempre com a identidade de quem mandou.
- **Dono**: a primeira conta criada. Para trocar o dono, publique com a variável `DONO` igual ao nome da conta.
- **Senha**: o celular manda o resultado de 100 mil voltas de PBKDF2; aqui fica só o resumo dele com sal. Não há e-mail, então não há recuperação.
- **Limites do plano grátis**: 100 mil pedidos por dia; cada 20 recados recebidos contam como 1.
- **Desligar ou trocar**: o aplicativo só usa este servidor se `versao.json` tiver `online.servidor`. Sem isso, a sala volta para os servidores públicos, sem contas nem torneio.

Testar no computador: `npm install`, `npx wrangler dev --local --port 8787 --var TESTE:1` (com `TESTE` os prazos são curtos) e `node teste.mjs ws://127.0.0.1:8787`. As telas: `python test/torneio.py 8787 selva`, na pasta de cima.

`dist.js` é o que está no ar. `dist-novo.js` é ele com uma coisa a mais, trocar a senha (`senha`), testado, à espera de ir para o ar. O aplicativo funciona com os dois: enquanto o servidor não souber, a tela avisa. As vidas, a volta e o ritmo escolhidos pelo dono não passam pelo servidor: vão de celular para celular (`src/sala.js`), e cada um confere pelo servidor quem é o dono.
