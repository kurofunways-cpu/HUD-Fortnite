// Mede servidores MQTT públicos: abrir, ida e volta, perda com ritmo de jogo, pacote grande e aviso de saída.
import { Mqtt } from '../../src/mqtt.js';
const S = process.argv.slice(2), w = ms => new Promise(r => setTimeout(r, ms));
for (const u of S.length ? S : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt']) {
  const b = 'natampa/sonda/' + Math.random().toString(36).slice(2), id = () => 'nt' + Math.random().toString(36).slice(2, 12); let got = new Map(), big = 0, will = 0, cai = '';
  const t0 = Date.now(); const abre = (o = {}) => new Promise(ok => { const m = new Mqtt(u, { id: id(), assina: [b + '/#'], ...o, on: { abriu: () => ok(m), msg: (t, x) => { if (t.endsWith('/fim')) will = Date.now(); else if (x.length > 5000) big = Date.now(); else { const [n, h] = x.split('|'); got.set(+n, Date.now() - +h); } }, caiu: r => { cai = r; ok(null); } } }); });
  const A = await abre(); if (!A) { console.log(u, 'NÃO ABRIU', cai); continue; } const t1 = Date.now() - t0, B = await abre({ testamento: { topico: b + '/fim', texto: 'tchau' } }); if (!B) { console.log(u, 'segundo não abriu', cai); continue; } got = new Map();
  const N = 600; for (let i = 0; i < N; i++) { A.publica(b + '/x', i + '|' + Date.now() + '|' + 'x'.repeat(60)); await w(16); } await w(2500); const l = [...got.values()].sort((a, c) => a - c); const q = k => l[Math.floor(l.length * k)];
  const tb = Date.now(); A.publica(b + '/g', 'x'.repeat(32000)); await w(2500); const tw = Date.now(); B.ws.close(); await w(4000);
  console.log(u, `abriu em ${t1} ms | chegaram ${got.size}/${N} | ida e volta ${q(.5)} ms (95%: ${q(.95)}, pior ${l[l.length - 1]}) | 32 KB ${big ? big - tb + ' ms' : 'NÃO PASSOU'} | aviso de saída ${will ? will - tw + ' ms' : 'não veio'}`); A.fecha();
}
process.exit(0);
