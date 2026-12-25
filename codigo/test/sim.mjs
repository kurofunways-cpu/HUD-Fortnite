// Simula muitas partidas com um "jogador" de reação humana para medir a dificuldade.
import { Sim, LEVELS, R, REACH } from '../src/sim.js';
let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } };
function play(opt, skill, max = 400) {
  const s = new Sim({ ...opt, rnd }), dt = 1 / 60; let plan = -1, at = 0, stuck = 0, gap = [], last = 0;
  while (!s.over && s.time < max) {
    const p = s.player, b = s.ball, i = { mx: Math.sin(s.time), mz: Math.cos(s.time * 0.7), aim: Math.atan2(-p.x, -p.z) };
    if (b.on && b.target === 0) {
      if (plan !== s.flight) { plan = s.flight; at = 0.26 + (rnd() + rnd() + rnd() - 1.5) * skill.jitter; }
      if (b.age > skill.react && (b.left - REACH) / b.speed + 0.17 < at) i.block = true;
    }
    s.step(dt, i);
    for (const e of s.events) if (e.type === 'rebate') { gap.push(s.time - last); last = s.time; }
    s.events.length = 0;
    ok(Number.isFinite(b.x + b.y + b.z + b.dx + b.speed), 'número inválido'); ok(Math.hypot(p.x, p.z) <= R, 'saiu do tablado');
    if (b.on) { stuck = b.age > 6 ? stuck + 1 : stuck; }
  }
  return { ...(s.over || { win: false, hits: s.hits, blocks: s.people[0].blocks, open: true }), t: s.time, top: b2(s), stuck, gap };
}
const b2 = s => s.ball.speed;
const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
const skills = { iniciante: { react: 0.3, jitter: 0.42 }, normal: { react: 0.22, jitter: 0.24 }, bom: { react: 0.17, jitter: 0.13 } };
for (const [n, k] of Object.entries(skills)) {
  const t = Array.from({ length: 200 }, () => play({ mode: 'treino' }, k));
  ok(t.every(x => !x.stuck), 'bola presa dando voltas');
  console.log(`treino  ${n.padEnd(10)} rebatidas ${med(t.map(x => x.blocks))} | duração ${med(t.map(x => x.t)).toFixed(0)} s | maior ${Math.max(...t.map(x => x.blocks))}`);
  for (const level of Object.keys(LEVELS)) for (const bots of [1, 4]) {
    const g = Array.from({ length: 200 }, () => play({ mode: 'arena', level, bots }, k));
    ok(g.every(x => !x.stuck && !x.open), 'partida sem fim');
    console.log(`  ${LEVELS[level].name.padEnd(8)} ${bots} bot(s): vence ${(g.filter(x => x.win).length / 2).toFixed(0).padStart(3)}% | ${med(g.map(x => x.hits))} rebatidas | ${med(g.map(x => x.t)).toFixed(0)} s | troca ${med(g.flatMap(x => x.gap.slice(1))).toFixed(2)} s`);
  }
}
// o parceiro do treino nunca pode errar
const s = new Sim({ mode: 'treino', rnd, lives: 99 }); let miss = 0;
while (s.time < 900) { const p = s.player; s.step(1 / 60, { block: s.ball.target === 0 && s.eta(p) < 0.15, aim: rnd() * 6.28, mx: rnd() - 0.5, mz: rnd() - 0.5 }); for (const e of s.events) if (e.type === 'acerto' && e.who === 1) miss++; s.events.length = 0; }
ok(!miss, 'parceiro errou ' + miss); console.log('parceiro: 0 erros em', s.hits, 'rebatidas, bola a', s.ball.speed.toFixed(0));

{ // cada direção: chega sempre, entra no círculo já na altura de defender, e vem mesmo do lado prometido
  const K = ['reta', 'esq', 'dir', 'cima', 'baixo', 'tras']; let bad = 0;
  for (const kind of K) {
    let n = 0, inY = 0, top = 0, low = 9, from = [], time = [], def = 0, out = 0, other = 0;
    for (const v of [10.5, 25, 45, 62]) for (let k = 0; k < 150; k++) {
      const s = new Sim({ mode: 'treino', rnd, lives: 99 }); s.ball.wait = 0.001; s.step(1 / 60, {}); const p = s.people[0], b = s.ball, a = rnd() * 6.28, r = rnd() * 17, c = a + Math.PI + (rnd() - 0.5) * 1.6; p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; b.x = Math.sin(c) * 14; b.z = Math.cos(c) * 14; if (Math.hypot(b.x - p.x, b.z - p.z) < 9) continue;
      b.on = true; b.speed = v; b.target = 0; b.y = 1.25; b.age = 0; s.route(kind, rnd()); if (b.kind !== kind) { other++; continue; } const ux = p.x - b.x, uz = p.z - b.z, D = Math.hypot(ux, uz); let done = false, t = 0, was = 99; const press = k % 2 === 0, mv = rnd() * 6.28;
      for (let i = 0; i < 900 && !done; i++) {
        s.step(1 / 60, { mx: Math.sin(mv), mz: Math.cos(mv), block: press && s.eta(p) < 0.25 }); t += 1 / 60; const e = s.dist(p); if (was > REACH && e <= REACH && b.target === 0 && b.on && b.s > 0.6) { inY = Math.max(inY, b.y - p.y); from.push(((b.x - p.x) * ux + (b.z - p.z) * uz) / D / e); } was = e; if (b.target === 0 && b.on) { top = Math.max(top, b.y); if (b.s > 0.3) low = Math.min(low, b.y); }
        for (const ev of s.events) if (ev.type === 'rebate' && ev.who === 0) { done = true; def++; } else if (ev.type === 'acerto' && ev.who === 0) { done = true; if (press) out++; } s.events.length = 0;
      }
      if (!done) { bad++; } n++; time.push(t * v / D);
    }
    const med = a => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : NaN;
    console.log(`${kind.padEnd(6)} ${n} bolas | entra no círculo até ${inY.toFixed(1)} m de altura | sobe até ${top.toFixed(1)} | mais baixa ${low.toFixed(1)} | vem ${med(from) < -0.5 ? 'da frente' : med(from) > 0.3 ? 'de trás' : 'do lado'} (${med(from).toFixed(2)}) | caminho ${med(time).toFixed(2)}x a reta | defendeu ${def}, errou apertando certo ${out}`);
    ok(!bad, 'bola que não chega: ' + kind); ok(!out, 'apertou na hora certa e tomou: ' + kind + ' ' + out); ok(inY < 2.3, 'entrou alta demais no círculo: ' + kind); if (kind === 'tras') ok(med(from) > 0.3, 'não veio de trás');
  }
  const c = {}, s = new Sim({ mode: 'arena', bots: 5, level: 'dificil', rnd }); let n = 0, same = 0, last = {}; for (let g = 0; g < 60; g++) { const s = new Sim({ mode: 'arena', bots: 5, level: 'dificil', rnd }); while (!s.over && s.time < 120) { s.step(1 / 60, { block: s.ball.target === 0 && s.eta(s.people[0]) < 0.15 }); for (const e of s.events) if (e.type === 'rebate' && e.who) { c[e.kind] = (c[e.kind] || 0) + 1; n++; } s.events.length = 0; } }
  console.log('direções dos bots:', Object.entries(c).map(([k, v]) => `${k} ${(v / n * 100).toFixed(0)}%`).join(', '));
}
