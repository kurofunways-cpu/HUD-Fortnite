// Exploradores: um esqueleto, roupa com cor trocável, movimentos misturados conforme a corrida, o pulo e a defesa.
import * as T from 'three';
import { tex, SOL } from './world.js';

let G, BIN; const NB = 22, Q = new Float32Array(NB * 4), Q2 = new Float32Array(NB * 4), shared = {};
const bytes = k => { const s = atob(window.DADOS[k]), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; };
export function loadPeople() {
  G = JSON.parse(new TextDecoder().decode(bytes('genteJson'))); BIN = bytes('gente');
  for (const k in G.clipes) { const c = G.clipes[k]; c.Q = new Int16Array(BIN, c.q, c.n * NB * 4); c.D = new Float32Array(BIN, c.d, c.n * 3); c.dur = (c.n - 1) / c.fps; }
}
const B = n => G.ossos.indexOf(n);

// ---------- escudos
export const SHIELDS = [
  { id: 'madeira', name: 'Escudo de madeira', need: 0 },
  { id: 'bronze', name: 'Escudo de bronze', need: 10 },
  { id: 'pedra', name: 'Disco de pedra', need: 20 },
  { id: 'jade', name: 'Escudo de jade', need: 35 },
  { id: 'ouro', name: 'Escudo de ouro', need: 50 },
];
export const SHIRTS = ['#b5432f', '#d9a441', '#3f7f6c', '#2f5f8f', '#c26a2e', '#6d5a8c', '#cfc6ae', '#3a3f3a'];

/** Relevo do disco antigo: anéis, raios e sinais inventados. Serve de altura (relevo) e de sujeira nos sulcos. */
function relief(w, draw) { const c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d'); draw(g, w); return c; }
function glyphs(g, w) {
  const c = w / 2; g.fillStyle = '#808080'; g.fillRect(0, 0, w, w); const ring = (r, l, f) => { g.strokeStyle = f; g.lineWidth = l * c; g.beginPath(); g.arc(c, c, r * c, 0, 7); g.stroke(); };
  ring(0.94, 0.10, '#e8e8e8'); ring(0.86, 0.03, '#303030'); ring(0.62, 0.025, '#303030'); ring(0.585, 0.03, '#d8d8d8'); ring(0.33, 0.03, '#303030'); g.lineCap = 'round';
  for (let i = 0; i < 16; i++) { g.save(); g.translate(c, c); g.rotate(i / 16 * Math.PI * 2); g.translate(0, -0.735 * c); g.strokeStyle = '#2a2a2a'; g.lineWidth = c * 0.03; const s = c * 0.07; g.beginPath(); if (i % 4 === 0) { g.arc(0, 0, s * 0.8, 0, 7); g.moveTo(-s * 0.2, 0); g.lineTo(s * 0.2, 0); } else if (i % 4 === 1) { g.moveTo(-s, s); g.lineTo(-s, -s); g.lineTo(s, -s); g.lineTo(s, 0); g.lineTo(0, 0); } else if (i % 4 === 2) { g.moveTo(-s, s * 0.7); g.lineTo(0, -s); g.lineTo(s, s * 0.7); g.moveTo(0, -s * 0.1); g.lineTo(0, s); } else { g.moveTo(-s, -s * 0.6); g.lineTo(s, -s * 0.6); g.moveTo(-s, s * 0.1); g.lineTo(s, s * 0.1); g.moveTo(-s, s * 0.8); g.lineTo(s * 0.2, s * 0.8); } g.stroke(); g.restore(); }
  for (let i = 0; i < 12; i++) { g.save(); g.translate(c, c); g.rotate(i / 12 * Math.PI * 2); g.fillStyle = i % 2 ? '#c4c4c4' : '#5a5a5a'; g.beginPath(); g.moveTo(-c * 0.05, -c * 0.36); g.lineTo(0, -c * 0.55); g.lineTo(c * 0.05, -c * 0.36); g.fill(); g.restore(); }
  const r = g.createRadialGradient(c, c, 0, c, c, c * 0.31); r.addColorStop(0, '#ffffff'); r.addColorStop(0.75, '#c0c0c0'); r.addColorStop(1, '#707070'); g.fillStyle = r; g.beginPath(); g.arc(c, c, c * 0.31, 0, 7); g.fill();
}
const METAL = { bronze: ['#a8733a', 0.95, 0.42, '#4b6b58'], pedra: ['#9a917f', 0.0, 0.92, '#4f5638'], jade: ['#3f9c78', 0.05, 0.24, '#0f3f30'], ouro: ['#f0b93c', 1.0, 0.24, '#6d4410'] };
function discTexture(id, w = 256) { // cor + sujeira nos sulcos
  const [base, , , dirt] = METAL[id], h = shared.gl || (shared.gl = relief(256, glyphs)), hd = h.getContext('2d').getImageData(0, 0, 256, 256).data, c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), o = g.createImageData(256, 256), a = new T.Color(base).convertLinearToSRGB(), b = new T.Color(dirt).convertLinearToSRGB(); let s = 7;
  for (let i = 0; i < 65536; i++) { s = (s * 16807) % 2147483647; const x = i % 256, y = i >> 8, n = 0.86 + (s / 2147483647) * 0.14 + 0.07 * Math.sin(x * 0.09 + Math.sin(y * 0.05) * 3), k = Math.min(1, Math.max(0, (hd[i * 4] / 255 - 0.12) * 1.9)); for (let j = 0; j < 3; j++) { const p = j === 0 ? 'r' : j === 1 ? 'g' : 'b'; o.data[i * 4 + j] = 255 * Math.min(1, (b[p] * (1 - k) + a[p] * k) * n); } o.data[i * 4 + 3] = 255; }
  g.putImageData(o, 0, 0); return c;
}
export function shieldIcon(id, g, w) {
  const c = w / 2; g.save(); g.beginPath(); g.arc(c, c, c * 0.98, 0, 7); g.clip();
  if (id === 'madeira') { g.fillStyle = '#7b4a22'; g.fillRect(0, 0, w, w); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#8a5529' : '#6d401c'; g.fillRect(i * w / 6, 0, w / 6 - 1.5, w); } g.strokeStyle = '#a9b0b4'; g.lineWidth = w * 0.13; g.beginPath(); g.arc(c, c, c * 0.88, 0, 7); g.stroke(); g.fillStyle = '#c3c9cc'; g.beginPath(); g.arc(c, c, c * 0.25, 0, 7); g.fill(); }
  else { g.drawImage(discTexture(id), 0, 0, w, w); }
  const r = g.createLinearGradient(0, 0, w, w); r.addColorStop(0, 'rgba(255,255,255,.28)'); r.addColorStop(0.5, 'rgba(255,255,255,0)'); r.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = r; g.fillRect(0, 0, w, w); g.restore();
}
function shieldMesh(id) {
  if (id === 'madeira') return rigid('escudo', new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.12 }));
  if (!shared.disc) { // prato abaulado, com borda grossa
    const pts = [[0, 0.075], [0.09, 0.072], [0.17, 0.052], [0.26, 0.025], [0.305, 0.012], [0.325, 0.012], [0.33, -0.004], [0.318, -0.018], [0.25, -0.006], [0.12, 0.034], [0, 0.05]].map(([x, y]) => new T.Vector2(x, y)), g = new T.LatheGeometry(pts, 40); g.rotateX(Math.PI / 2);
    const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, 0.5 + p.getX(i) / 0.66, 0.5 + p.getY(i) / 0.66); shared.disc = g; shared.bump = new T.CanvasTexture(shared.gl || (shared.gl = relief(256, glyphs)));
  }
  const [, metal, rough] = METAL[id]; let m = shared['d' + id]; if (!m) { const t = new T.CanvasTexture(discTexture(id)); t.colorSpace = T.SRGBColorSpace; m = shared['d' + id] = new T.MeshStandardMaterial({ map: t, metalness: metal, roughness: rough, bumpMap: shared.bump, bumpScale: 2.2, side: T.DoubleSide }); }
  return new T.Mesh(shared.disc, m);
}
export const escudoSolto = id => shieldMesh(id);
const geos = {};
function pieceGeo(n) {
  if (geos[n]) return geos[n]; const p = G.pecas[n], g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(BIN, p.p, p.n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(BIN, p.nn, p.n * 4), 4, true));
  const c = new Uint8Array(BIN, p.c, p.n * 4), f = new Float32Array(p.n * 3); for (let i = 0; i < p.n; i++) for (let j = 0; j < 3; j++) f[i * 3 + j] = (c[i * 4 + j] / 255) ** 2; g.setAttribute('color', new T.BufferAttribute(f, 3)); g.setIndex(new T.BufferAttribute(new Uint16Array(BIN, p.i, p.t), 1)); return geos[n] = g;
}
function rigid(n, m) { return new T.Mesh(pieceGeo(n), m); }

function bodyGeo(k) {
  if (geos[k]) return geos[k]; const p = G.pessoas[k], g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(BIN, p.p, p.n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(BIN, p.nn, p.n * 4), 4, true)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(BIN, p.u, p.n * 2), 2));
  g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(BIN, p.j, p.n * 4), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(BIN, p.w, p.n * 4), 4, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(BIN, p.i, p.t), 1)); return geos[k] = g;
}
/** Roupa e pele com a cor escolhida, sem trocar de textura. */
function bodyMat(k, shirt, skin) {
  const s = shared['t' + k] || (shared['t' + k] = { map: tex('pele_' + k, { repeat: false, flip: true }), normalMap: tex('relevo_' + k, { srgb: false, repeat: false, flip: true }), tinta: tex('tinta_' + k, { srgb: false, repeat: false, flip: true }) });
  const m = new T.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughness: 0.86, metalness: 0 }); m.normalScale.set(0.9, 0.9); m.userData = { uCamisa: { value: new T.Color(shirt) }, uPele: { value: new T.Color(...skin) } };
  m.onBeforeCompile = sh => { sh.uniforms.uTinta = { value: s.tinta }; Object.assign(sh.uniforms, m.userData); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uTinta; uniform vec3 uCamisa, uPele;').replace('#include <map_fragment>', '#include <map_fragment>\n vec4 tk = texture2D(uTinta, vMapUv); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.9 * uCamisa, tk.r); diffuseColor.rgb *= mix(vec3(1.0), uPele, tk.g);'); };
  m.customProgramCacheKey = () => 'gente'; return m;
}

// quem é quem: corpo, camisa, pele, cabelo, peças
const LOOKS = [
  { k: 'm', skin: [0.92, 0.80, 0.70], hair: '#2a1a10', wear: ['partido', 'chapeu', 'mochila'], shield: 'madeira' },
  { k: 'm', shirt: '#3f7f6c', skin: [1.12, 1.0, 0.92], hair: '#5a2f16', wear: ['raspado', 'barba', 'mochila'], shield: 'bronze', name: 'Tico' },
  { k: 'f', shirt: '#c26a2e', skin: [0.50, 0.38, 0.32], hair: '#120c0a', wear: ['coques', 'mochila'], shield: 'pedra', name: 'Dona Bia' },
  { k: 'f', shirt: '#6d5a8c', skin: [1.0, 0.88, 0.80], hair: '#33190c', wear: ['longo', 'chapeuf'], shield: 'jade', name: 'Nina' },
  { k: 'm', shirt: '#d9a441', skin: [0.55, 0.42, 0.35], hair: '#140e0b', wear: ['raspado', 'mochila'], shield: 'ouro', name: 'Zeca' },
  { k: 'm', shirt: '#cfc6ae', skin: [1.15, 1.05, 1.0], hair: '#7a4a20', wear: ['partido', 'barba', 'chapeu'], shield: 'madeira', name: 'Juca' },
];
export const botName = i => LOOKS[i % LOOKS.length].name || 'Você';

// ---------- mistura de movimentos
function sample(c, t, out) { // t em segundos
  const f = c.laco ? ((t * c.fps) % (c.n - 1) + (c.n - 1)) % (c.n - 1) : Math.min(c.n - 1.001, Math.max(0, t * c.fps)), i = Math.floor(f), k = f - i, a = i * NB * 4, b = a + NB * 4, S = c.Q;
  for (let j = 0; j < NB * 4; j++) out[j] = (S[a + j] * (1 - k) + S[b + j] * k) / 32767; const D = c.D; out.dx = D[i * 3] * (1 - k) + D[i * 3 + 3] * k; out.dy = D[i * 3 + 1] * (1 - k) + D[i * 3 + 4] * k; out.dz = D[i * 3 + 2] * (1 - k) + D[i * 3 + 5] * k; return out;
}
class Pose {
  constructor() { this.q = new Float32Array(NB * 4); this.w = 0; this.d = [0, 0, 0]; }
  clear() { this.w = 0; this.q.fill(0); this.d = [0, 0, 0]; return this; }
  add(c, t, w) { if (w < 0.002) return this; sample(c, t, Q); this.w += w; const k = w / this.w, q = this.q; for (let j = 0; j < NB; j++) { const a = j * 4, s = q[a] * Q[a] + q[a + 1] * Q[a + 1] + q[a + 2] * Q[a + 2] + q[a + 3] * Q[a + 3] < 0 ? -1 : 1; for (let i = 0; i < 4; i++) q[a + i] = q[a + i] * (1 - k) + Q[a + i] * s * k; } this.d[0] += (Q.dx - this.d[0]) * k; this.d[1] += (Q.dy - this.d[1]) * k; this.d[2] += (Q.dz - this.d[2]) * k; return this; }
  /** Por cima, só nos ossos pedidos. */
  over(c, t, w, mask) { if (w < 0.002) return this; sample(c, t, Q); const q = this.q; for (let j = 0; j < NB; j++) { const k = w * mask[j]; if (!k) continue; const a = j * 4, s = q[a] * Q[a] + q[a + 1] * Q[a + 1] + q[a + 2] * Q[a + 2] + q[a + 3] * Q[a + 3] < 0 ? -1 : 1; for (let i = 0; i < 4; i++) q[a + i] = q[a + i] * (1 - k) + Q[a + i] * s * k; } return this; }
}
const mask = o => G.ossos.map(n => o[n] ?? (/_l$/.test(n) && /clav|arm|hand/.test(n) ? o.esq ?? 0 : /_r$/.test(n) && /clav|arm|hand/.test(n) ? o.dir ?? 0 : /spine/.test(n) ? o.tronco ?? 0 : 0));
let M;
const DIR = ['f', 'fr', 'r', 'br', 'b', 'bl', 'l', 'fl'];

export class Person {
  constructor(i, shirt, shield) {
    M = M || { esc: mask({ esq: 0.9, tronco: 0.25 }), alto: mask({ esq: 1, dir: 0.75, tronco: 0.85, neck_01: 0.4, Head: 0.4 }) };
    const L = this.look = LOOKS[i % LOOKS.length], P = G.pessoas[L.k], root = this.root = new T.Group(); this.color = shirt || L.shirt || SHIRTS[0];
    this.mat = bodyMat(L.k, this.color, L.skin); this.bones = G.ossos.map((n, j) => { const b = new T.Bone(), p = G.pai[j]; b.position.fromArray(P.ossos[j]); if (p >= 0) b.position.sub(new T.Vector3(...P.ossos[p])); return b; }); G.pai.forEach((p, j) => { if (p >= 0) this.bones[p].add(this.bones[j]); });
    const mesh = this.mesh = new T.SkinnedMesh(bodyGeo(L.k), this.mat); mesh.add(this.bones[0]); mesh.frustumCulled = false; root.add(mesh); root.updateMatrixWorld(true);
    mesh.bind(new T.Skeleton(this.bones, P.ossos.map(o => new T.Matrix4().makeTranslation(-o[0], -o[1], -o[2])))); this.hip = new T.Vector3(...P.ossos[0]); this.k = this.hip.y / G.bacia;
    this.hairC = new T.Color(L.hair).multiplyScalar(2.4); const hair = this.hair = new T.MeshStandardMaterial({ vertexColors: true, color: this.hairC, roughness: 0.62 }), gear = this.gear = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: T.DoubleSide }); this.sv = 9;
    for (const w of L.wear) { const m = rigid(w, /chapeu|mochila/.test(w) ? gear : hair); this.bones[G.pecas[w].osso].add(m); m.castShadow = /chapeu|mochila/.test(w); }
    this.slot = new T.Group(); this.bones[B('hand_l')].add(this.slot); this.setShield(shield || L.shield); mesh.castShadow = true;
    // o escudo fica preso no antebraço; na hora da defesa ele cresce um pouco e vai à frente
    this.slot.position.set(-0.10, 0.07, 0); this.slot.rotation.x = -Math.PI / 2; this.pose = new Pose(); this.ph = i * 0.37; this.dir = 0; this.sp = 0; this.air = 0; this.gu = 0; this.hit = 0; this.t = i * 1.7; this.bt = 9; this.last = 0; this.dt = 0;
  }
  setShield(id) { if (this.sid === id) return; this.sid = id; this.slot.clear(); this.shield = shieldMesh(id); this.shield.castShadow = true; this.slot.add(this.shield); }
  setShirt(c) { this.color = c; this.mat.userData.uCamisa.value.set(c); }
  hurt() { this.hit = 0.55; }
  /** Devolve a memória de vídeo quando a partida acaba. */
  dispose() { this.mesh.skeleton.dispose(); for (const m of [this.mat, this.hair, this.gear]) m.dispose(); if (this.sid === 'madeira') this.shield.material.dispose(); }
  /** 0 = na sombra da mata, 1 = em pleno sol. */
  setShade(k) { const v = 0.34 + 0.66 * k; if (Math.abs(v - this.sv) < 0.004) return; this.sv = v; this.mat.color.setScalar(v); this.hair.color.copy(this.hairC).multiplyScalar(v); this.gear.color.setScalar(v); }

  update(p, dt, t, mood) {
    const g = this.root, c = G.clipes, v = Math.hypot(p.vx, p.vz); g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw; g.visible = p.alive || p.gone < 2.4; this.t += dt; const P = this.pose.clear();
    if (!p.alive) { this.dt += dt; P.add(c.morre, this.dt * 1.25, 1); this.apply(P, 1); g.scale.setScalar(1); if (p.gone > 1.9) g.position.y -= (p.gone - 1.9) * 1.4; return; }
    this.dt = 0;
    // corrida: o lado para onde anda em relação ao lado para onde olha escolhe entre oito passadas
    const run = Math.min(1, v / 5.5); this.sp += (run - this.sp) * (1 - Math.exp(-dt * 12)); if (v > 0.6) { const a = Math.atan2(p.vx, p.vz) - p.yaw; let d = Math.atan2(Math.sin(a - this.dir), Math.cos(a - this.dir)); this.dir += d * (1 - Math.exp(-dt * 14)); }
    this.ph += dt * (0.55 + v * 0.155) * 1.36 * (v > 0.4 ? 1 : 0.6); const cyc = this.ph;
    this.ft = mood === 'festa' ? (this.ft || 0) + dt : 0; P.add(mood === 'festa' ? c.festa : mood === 'calmo' ? c.olha : c.parado, mood === 'festa' ? this.ft % c.festa.dur : this.t, Math.max(0.001, 1 - this.sp));
    if (this.sp > 0.01) { const s = ((-this.dir / (Math.PI / 4)) % 8 + 8) % 8, i = Math.floor(s) % 8, k = s - Math.floor(s), front = Math.max(0, Math.cos(this.dir)) ** 6 * Math.min(1, Math.max(0, (v - 6) / 3)), w = this.sp * (1 - front * 0.75); const A = c[DIR[i]], C = c[DIR[(i + 1) % 8]]; P.add(A, cyc * A.dur, w * (1 - k)); P.add(C, cyc * C.dur, w * k); P.add(c.corre, cyc * c.corre.dur, this.sp * front * 0.75); }
    // pulo
    this.air += ((p.ground ? 0 : 1) - this.air) * (1 - Math.exp(-dt * 16)); if (this.air > 0.01) { const q = P.w; P.w = 1; P.add(p.vy > 2 ? c.pula : c.ar, p.vy > 2 ? 0.55 : this.t, this.air / Math.max(0.02, 1 - this.air)); P.w = q; }
    // escudo sempre à mão, e o golpe de defesa por cima
    const on = p.block > 0 || p.swing > 0; if (on && !this.on) this.bt = 0; this.on = on; this.bt += dt; const hold = mood === 'mostra' ? 1 : 0.55 + this.sp * 0.25; if (mood !== 'festa') P.over(c.guarda, this.t, hold, M.esc);
    const kb = this.bt < 0.5 ? Math.min(1, this.bt / 0.05) * Math.min(1, (0.5 - this.bt) / 0.2) : 0; this.gu += ((on ? 1 : 0) - this.gu) * (1 - Math.exp(-dt * (on ? 45 : 10))); P.over(c.bate, 0.10 + this.bt * 1.35, kb, M.alto);
    if (this.hit > 0) { this.hit -= dt; const q = P.w; P.w = 1; P.add(c.tomba, (0.55 - this.hit) * 1.15, Math.min(1, this.hit / 0.18) * 3); P.w = q; }
    this.apply(P, 1); this.slot.scale.setScalar(1.12 + this.gu * 0.38); if (p.dash > 0) this.bones[0].rotation.x += 0.35 * Math.cos(this.dir);
  }
  apply(P) { const q = P.q, b = this.bones; for (let j = 0; j < NB; j++) { const a = j * 4, l = 1 / (Math.hypot(q[a], q[a + 1], q[a + 2], q[a + 3]) || 1); b[j].quaternion.set(q[a] * l, q[a + 1] * l, q[a + 2] * l, q[a + 3] * l); } b[0].position.set(this.hip.x + P.d[0] * this.k, this.hip.y + P.d[1] * this.k, this.hip.z + P.d[2] * this.k); }
}
