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
      if (b.age > skill.react && (s.dist(p) - 1) / b.speed < at) i.block = true;
    }
    s.step(dt, i);
    for (const e of s.events) if (e.type === 'rebate') { gap.push(s.time - last); last = s.time; }
    s.events.length = 0;
    ok(Number.isFinite(b.x + b.y + b.z + b.dx + b.speed), 'número inválido'); ok(Math.hypot(p.x, p.z) <= R, 'saiu do tablado');
    if (b.on) { stuck = b.age > 6 ? stuck + 1 : stuck; if (s.hits) { high = Math.max(high, b.y); if (b.speed > 38 && b.age > 0.12) fast = Math.max(fast, b.y - Math.max(...s.people.map(q => q.y))); } }
  }
  return { ...(s.over || { win: false, hits: s.hits, blocks: s.people[0].blocks, open: true }), t: s.time, top: b2(s), stuck, gap };
}
const b2 = s => s.ball.speed;
let high = 0, fast = 0;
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

ok(high < 5.6, 'bola subiu demais: ' + high.toFixed(1)); ok(fast < 2.4, 'bola rápida saiu da altura do peito: ' + fast.toFixed(2));
console.log('altura máxima da bola:', high.toFixed(2), 'm | rápida (acima de 137 km/h), acima do chão de quem joga:', fast.toFixed(2), 'm');
{ // a defesa vale exatamente dentro do círculo, em qualquer velocidade
  let worst = 0, n = 0;
  for (const v of [10.5, 25, 45, 62]) for (let k = 0; k < 300; k++) {
    const s = new Sim({ mode: 'treino', rnd, lives: 99 }); s.ball.wait = 0.001; s.step(1 / 60, {}); const p = s.people[0], b = s.ball; b.on = true; b.speed = v; b.target = 0; const a = rnd() * 6.28; b.x = Math.sin(a) * 20; b.z = Math.cos(a) * 20; b.y = 1.2; s.aimAt((rnd() - 0.5) * 1.9, rnd()); b.age = 0;
    let hit = false, out = 0; for (let i = 0; i < 400 && !hit; i++) { const d = s.dist(p); s.step(1 / 60, { block: d > REACH && s.eta(p) < 0.25 }); for (const e of s.events) if (e.type === 'rebate' && e.who === 0) { hit = true; out = Math.hypot(e.x - p.x, e.z - p.z); } else if (e.type === 'acerto') hit = true, out = 99; s.events.length = 0; }
    ok(out <= REACH + 0.01, 'rebateu fora do círculo ou errou apertando certo: ' + out + ' v=' + v); worst = Math.max(worst, out); n++;
  }
  console.log('defesa testada em', n, 'bolas de 38 a 223 km/h: mais longe', worst.toFixed(2), 'm de', REACH, 'm');
}
