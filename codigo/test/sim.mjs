// Simula muitas partidas com um "jogador" de reação humana para medir a dificuldade.
import { Sim, LEVELS, R } from '../src/sim.js';
let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } };
function play(opt, skill, max = 400) {
  const s = new Sim({ ...opt, rnd }), dt = 1 / 60; let plan = -1, at = 0, stuck = 0, gap = [], last = 0;
  while (!s.over && s.time < max) {
    const p = s.player, b = s.ball, i = { mx: Math.sin(s.time), mz: Math.cos(s.time * 0.7), aim: Math.atan2(-p.x, -p.z) };
    if (b.on && b.target === 0) {
      if (plan !== s.flight) { plan = s.flight; at = 0.26 + (rnd() + rnd() + rnd() - 1.5) * skill.jitter; }
      if (b.age > skill.react && (s.dist(p) - 1) / b.speed < at) i.block = true;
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
while (s.time < 900) { const p = s.player; s.step(1 / 60, { block: s.ball.target === 0 && (s.dist(p) - 1) / s.ball.speed < 0.2, aim: rnd() * 6.28, mx: rnd() - 0.5, mz: rnd() - 0.5 }); for (const e of s.events) if (e.type === 'acerto' && e.who === 1) miss++; s.events.length = 0; }
ok(!miss, 'parceiro errou ' + miss); console.log('parceiro: 0 erros em', s.hits, 'rebatidas, bola a', s.ball.speed.toFixed(0));
