// Aguenta voz? Oito pessoas na mesma sala mandando posição e algumas falando ao mesmo tempo, pelos servidores públicos.
import { Mqtt } from '../../src/mqtt.js';
const w = ms => new Promise(r => setTimeout(r, ms)), GENTE = 8, id = () => 'nt' + Math.random().toString(36).slice(2, 12);
for (const u of ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt']) for (const falando of [1, 3, 8]) {
  const top = 'natampa/sonda/' + Math.random().toString(36).slice(2), C = [], got = { p: [], z: [] }; let caiu = 0, sent = { p: 0, z: 0 };
  for (let k = 0; k < GENTE; k++) C.push(await new Promise(ok => { const m = new Mqtt(u, { id: id(), assina: [top], on: { abriu: () => ok(m), msg: (t, x) => { const [q, h] = x.split('|'); if (h && got[q]) got[q].push(Date.now() - +h); }, caiu: () => { caiu++; ok(null); } } }); }));
  if (C.some(c => !c)) { console.log(u, 'não abriu para todos'); continue; }
  const fim = Date.now() + 15000, L = []; for (let k = 0; k < GENTE; k++) { const manda = (q, ms, n) => L.push(setInterval(() => { if (Date.now() < fim) { sent[q]++; C[k].publica(top, q + '|' + Date.now() + '|' + 'x'.repeat(n)); } }, ms)); manda('p', 100, 120); if (k < falando) manda('z', 120, 420); }
  await w(18000); L.forEach(clearInterval); const f = q => { const l = got[q].sort((a, b) => a - b); return `${q === 'p' ? 'posição' : 'voz'} ${(100 * l.length / (sent[q] * GENTE)).toFixed(1)}% (${l[Math.floor(l.length * .5)]} ms, 95%: ${l[Math.floor(l.length * .95)]}, pior ${l[l.length - 1]})`; };
  console.log(u, `| ${falando} falando de ${GENTE} | ${f('p')} | ${f('z')} | quedas ${caiu}`); for (const c of C) c.fecha(); await w(1500);
}
process.exit(0);
