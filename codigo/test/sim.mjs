// Simula muitas partidas com um "jogador" de reação humana para medir a dificuldade.
import { Sim, LEVELS, R, REACH } from '../src/sim.js';
let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } };
function play(opt, skill, max = 400) {
  const s = new Sim({ ...opt, rnd }), dt = 1 / 60; let plan = -1, at = 0, stuck = 0, gap = [], last = 0;
  while (!s.over && s.time < max) {
    const p = s.player, b = s.ball, i = { mx: Math.sin(s.time), mz: Math.cos(s.time * 0.7), aim: Math.atan2(-p.x, -p.z) };
    if (b.posse === 0 && b.tempo < 2.2) i.block = true;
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
while (s.time < 900) { const p = s.player; s.step(1 / 60, { block: s.ball.posse === 0 || s.ball.target === 0 && s.eta(p) < 0.15, aim: rnd() * 6.28, mx: rnd() - 0.5, mz: rnd() - 0.5 }); for (const e of s.events) if (e.type === 'acerto' && e.who === 1) miss++; s.events.length = 0; }
ok(!miss, 'parceiro errou ' + miss); console.log('parceiro: 0 erros em', s.hits, 'rebatidas, bola a', s.ball.speed.toFixed(0));

const med2 = a => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : NaN;
{ // cada direção: chega sempre, nunca passa do alvo, entra no círculo na altura de defender e nunca anda mais que a própria velocidade, nem com impulso
  for (const kind of ['reta', 'esq', 'dir', 'cima', 'baixo', 'largaE', 'largaD']) {
    let n = 0, bad = 0, inY = 0, top = 0, from = [], time = [], def = 0, out = 0, passa = 0, rapido = 0, pulo = 0;
    for (const v of [10.5, 25, 45, 62]) for (let k = 0; k < 200; k++) {
      const s = new Sim({ mode: 'treino', rnd, lives: 99 }), p = s.people[0], b = s.ball, a = rnd() * 6.28, r = rnd() * 17, c = a + Math.PI + (rnd() - 0.5) * 1.6; p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; b.x = Math.sin(c) * 14; b.z = Math.cos(c) * 14; if (Math.hypot(b.x - p.x, b.z - p.z) < 6) continue;
      b.on = true; b.speed = v; b.target = 0; b.from = 1; b.y = 1.25; b.age = 0; b.vai = 1; s.route(kind, rnd()); if (b.kind !== kind) continue; const press = k % 2 === 0, mv = rnd() * 6.28, dash = k % 4 < 2, para = k % 3 === 0; let done = false, t = 0, was = 99, ox = b.x, oz = b.z; const ux0 = p.x - b.x, uz0 = p.z - b.z, D = Math.hypot(ux0, uz0), sx = b.x, sz = b.z;
      for (let i = 0; i < 900 && !done; i++) {
        s.step(1 / 60, { mx: para ? 0 : Math.sin(mv), mz: para ? 0 : Math.cos(mv), dash: dash && i % 40 === 9, block: press && s.eta(p) < 0.25 }); t += 1 / 60; const e = s.dist(p); if (b.target === 0 && b.on) { const m = Math.hypot(b.x - ox, b.z - oz) * 60; rapido = Math.max(rapido, m / v); top = Math.max(top, b.y); const ux = p.x - sx, uz = p.z - sz, L = Math.hypot(ux, uz) || 1; if (para && !dash) passa = Math.max(passa, ((b.x - p.x) * ux + (b.z - p.z) * uz) / L); if (was > REACH && e <= REACH) { inY = Math.max(inY, b.y - p.y); from.push(((b.x - p.x) * ux + (b.z - p.z) * uz) / L / e); } } was = e; ox = b.x; oz = b.z;
        for (const ev of s.events) if (ev.type === 'rebate' && ev.who === 0) { done = true; def++; pulo = Math.max(pulo, Math.hypot(ev.x - ox, ev.z - oz)); } else if (ev.type === 'acerto' && ev.who === 0) { done = true; if (press && !dash) out++; } s.events.length = 0;
      }
      if (!done) bad++; n++; time.push(t * v / D);
    }
    console.log(`${kind.padEnd(6)} ${n} bolas | entra até ${inY.toFixed(1)} m de altura, sobe até ${top.toFixed(1)} | chega ${med2(from) < -0.5 ? 'pela frente' : 'pelo lado'} (${med2(from).toFixed(2)}) | passa do alvo ${passa.toFixed(2)} m | velocidade máxima ${rapido.toFixed(2)}x | caminho ${med2(time).toFixed(2)}x a reta | defendeu ${def}, errou apertando certo ${out}`);
    ok(!bad, 'bola que não chega: ' + kind + ' ' + bad); ok(!out, 'apertou na hora certa e tomou: ' + kind + ' ' + out); ok(inY < 2.3, 'entrou alta demais: ' + kind); ok(passa < 0.35, 'passou do alvo: ' + kind); ok(rapido < 1.02, 'andou mais rápido que devia: ' + kind);
  }
  const c = {}; let n = 0; for (let g = 0; g < 60; g++) { const s = new Sim({ mode: 'arena', bots: 5, level: 'dificil', rnd }); while (!s.over && s.time < 120) { s.step(1 / 60, { block: s.ball.posse === 0 || s.ball.target === 0 && s.eta(s.people[0]) < 0.15 }); for (const e of s.events) if (e.type === 'rebate' && e.who) { c[e.kind] = (c[e.kind] || 0) + 1; n++; } s.events.length = 0; } }
  console.log('direções dos bots:', Object.entries(c).map(([k, v]) => `${k} ${(v / n * 100).toFixed(0)}%`).join(', '));
}
{ // saque: a bola aparece na frente do sorteado; parado 3 s, ela sai sozinha para outra pessoa
  let eu = 0, auto = 0, frente = 0, tempo = [], outros = 0;
  for (let g = 0; g < 200; g++) { const s = new Sim({ mode: 'arena', bots: 3, rnd }); let t0 = 0; for (let i = 0; i < 400; i++) { s.step(1 / 60, { aim: 0 }); let fim = 0; for (const e of s.events) { ok(e.type !== 'contagem', 'ainda conta até 3'); if (e.type === 'posse') { t0 = s.time; if (e.who === 0) eu++; } if (e.type === 'saque') { auto++; tempo.push(s.time - t0); ok(e.who === 0 && e.target !== 0, 'saque sozinho errado'); fim = 1; } if (e.type === 'lance') { outros++; ok(e.who !== 0 && s.time - t0 < 3, 'bot demorou'); fim = 1; } } if (s.ball.posse >= 0 && s.time - t0 > 0.4) { const p = s.people[s.ball.posse], d = Math.hypot(s.ball.x - p.x, s.ball.z - p.z), a = ((s.ball.x - p.x) * Math.sin(p.yaw) + (s.ball.z - p.z) * Math.cos(p.yaw)) / d; frente = Math.max(frente, Math.abs(d - 2.23), 0.93 - a); } s.events.length = 0; if (fim) break; } }
  console.log(`saque: comigo ${eu} de 200, saiu sozinha ${auto} vezes depois de ${med2(tempo).toFixed(2)} s, bots lançaram ${outros}; desvio da frente até ${frente.toFixed(2)}`); ok(eu === auto && auto > 20, 'saque automático'); ok(Math.abs(med2(tempo) - 3) < 0.05, 'tempo do saque');
}
{ // bots: não grudam, não param na borda, não tremem
  const perto = [], borda = [], giro = [], anda = [], cps = []; for (let g = 0; g < 30; g++) { const s = new Sim({ mode: 'arena', bots: 5, level: 'medio', rnd }); let v0 = {}; while (!s.over && s.time < 60) { s.step(1 / 60, { block: s.ball.posse === 0 || s.ball.target === 0 && s.eta(s.people[0]) < 0.15 }); s.events.length = 0; const B = s.people.filter(p => p.bot && p.alive); for (const p of B) { let m = 99; for (const q of s.people) if (q !== p && q.alive) m = Math.min(m, Math.hypot(p.x - q.x, p.z - q.z)); perto.push(m); borda.push(Math.hypot(p.x, p.z)); const v = Math.hypot(p.vx, p.vz); anda.push(v); cps.push(s.cps(p)); const a = Math.atan2(p.vx, p.vz); if (v > 2 && v0[p.id] !== undefined) giro.push(Math.abs(Math.atan2(Math.sin(a - v0[p.id]), Math.cos(a - v0[p.id]))) * 60); v0[p.id] = v > 2 ? a : undefined; } } }
  const f = (a, c) => (a.filter(c).length / a.length * 100).toFixed(1) + '%', q = (a, k) => a.sort((x, y) => x - y)[Math.floor(a.length * k)];
  console.log(`bots: a menos de 2 m de alguém ${f(perto, x => x < 2)} do tempo, na borda ${f(borda, x => x > R - 1.6)}, parados ${f(anda, x => x < 0.6)}, velocidade mediana ${q(anda, .5).toFixed(1)} m/s, giro mediano ${q(giro, .5).toFixed(1)} rad/s (95%: ${q(giro, .95).toFixed(1)}), maior cps ${cps.reduce((a, c) => Math.max(a, c), 0)}`);
  ok(perto.filter(x => x < 2).length / perto.length < 0.06, 'bots grudados'); ok(borda.filter(x => x > R - 1.6).length / borda.length < 0.08, 'bots na borda');
}
