// Um jogador de verdade, sem tela, no servidor próprio: cria a conta, entra no torneio pelo código, luta e, se vencer, deixa o contato.
// uso: node amigo.mjs URL NOME CODIGO SEGUNDOS [mão ruim: 1]
import { Sim } from '../../src/sim.js'; import { Sala } from '../../src/sala.js'; import { Casa } from '../../src/casa.js'; if (!globalThis.WebSocket) globalThis.WebSocket = (await import('ws')).default;
const [url, nome, cod, seg, ruim] = process.argv.slice(2), diz = o => console.log(JSON.stringify(o)), store = {}; let S = null, sim = null, at = 0.2, plano = -1, mandou = false, foi = false;
const C = new Casa({ url, store, save() {}, ap: Array.from({ length: 64 }, () => '0123456789abcdef'[Math.random() * 16 | 0]).join(''), on: {
  ola: m => { diz({ ola: m.eu && m.eu.nome, ban: m.ban }); if (!m.eu) return C.conta('criar', nome, 'prova-' + nome); if (!S) { S = new Sala({ eu: { id: m.eu.id, nome: m.eu.nome, cor: 3, arma: ['espada', 1], v: [0, 0, 0] }, fio: { publica: x => C.manda(x), ritmo: () => 0.1 }, on: { comeca: o => { sim = new Sim(o); diz({ rodada: o.lista.filter(p => !p.fora).map(p => p.nome) }); return sim; }, fim: r => diz({ fim: r }), duelo: r => C.pede({ k: 'resultado', ...r }) } }); S.max = 12; } C.pede({ k: 'torEntra', cod }); },
  sala: () => { if (S.entrou < 0) S.entra(); else S.abriu(); }, gente: m => S.chamada(m.L), msg: (x, de) => S.recebe(x, de), caiu: () => diz({ caiu: 1 }), fora: m => diz({ fora: m }), erro: m => diz({ erro: m }), contatoOk: () => diz({ contato: 'ok' }),
  tor: m => { S.tor = m.T; if (m.T.estado === 'fim' && !foi) { foi = true; diz({ torneio: 'fim', venci: m.T.venc === C.eu.id }); } if (m.T.estado === 'fim' && m.T.venc === C.eu.id && !mandou) { mandou = true; C.pede({ k: 'contato', cod, rede: 'Discord', nick: nome.toLowerCase() + '.nt' }); } },
} });
let t0 = performance.now(); const ini = t0; setInterval(() => {
  const n = performance.now(); let dt = Math.min(0.25, (n - t0) / 1000); t0 = n; if (!S) return; for (; dt > 0; dt -= 1 / 60) { const h = Math.min(dt, 1 / 60); if (sim && S.fase === 'jogo') { const b = sim.ball, p = sim.people[0], i = { mx: Math.sin(n / 1700), mz: Math.cos(n / 2300), aim: Math.random() * 6.28 }; if (plano !== sim.flight) { plano = sim.flight; at = 0.12 + Math.random() * 0.12; } if (p.alive && !(ruim && Math.random() < 0.7) && ((b.posse === 0 && b.tempo < 2) || (b.on && b.target === 0 && sim.eta(p) < at))) i.block = true; sim.step(h, i); S.conta_eventos(sim.events); sim.events.length = 0; } S.passo(h); }
  if (n - ini > seg * 1000) process.exit(0);
}, 16);
