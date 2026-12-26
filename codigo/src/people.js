// Personagens realistas (selva e ruínas): um esqueleto, roupa com cor trocável, movimentos misturados conforme a corrida, o pulo e a defesa.
import * as T from 'three';
import { tex } from './world.js';
import { Pano, Mola, capricho } from './pano.js';
import { loadArmas, peca } from './armas.js';
import { abrePacote } from './pacote.js';

let G, BIN; const NB = 22, Q = new Float32Array(NB * 4), Q2 = new Float32Array(NB * 4), shared = {};
const bytes = k => { const s = atob(window.DADOS[k]), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; };
let ES, LOOKS;
export function loadPeople(E) {
  ES = E; LOOKS = QUEM[E.id];
  [G, BIN] = abrePacote(bytes('pessoas')); loadArmas(...abrePacote(bytes('armas2'))); const [clipes, mov] = abrePacote(bytes('clipes')); G.clipes = clipes;
  for (const k in clipes) { const c = clipes[k]; c.Q = new Int16Array(mov, c.q, c.n * NB * 4); c.D = new Float32Array(mov, c.d, c.n * 3); c.dur = (c.n - 1) / c.fps; }
}
const B = n => G.ossos.indexOf(n);

// ---------- armas
/** Relevo do disco antigo: anéis, raios e sinais inventados. Serve de altura (relevo) e de sujeira nos sulcos. */
function relief(w, draw) { const c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d'); draw(g, w); return c; }
function glyphs(g, w) {
  const c = w / 2; g.fillStyle = '#808080'; g.fillRect(0, 0, w, w); const ring = (r, l, f) => { g.strokeStyle = f; g.lineWidth = l * c; g.beginPath(); g.arc(c, c, r * c, 0, 7); g.stroke(); };
  ring(0.94, 0.10, '#e8e8e8'); ring(0.86, 0.03, '#303030'); ring(0.62, 0.025, '#303030'); ring(0.585, 0.03, '#d8d8d8'); ring(0.33, 0.03, '#303030'); g.lineCap = 'round';
  for (let i = 0; i < 16; i++) { g.save(); g.translate(c, c); g.rotate(i / 16 * Math.PI * 2); g.translate(0, -0.735 * c); g.strokeStyle = '#2a2a2a'; g.lineWidth = c * 0.03; const s = c * 0.07; g.beginPath(); if (i % 4 === 0) { g.arc(0, 0, s * 0.8, 0, 7); g.moveTo(-s * 0.2, 0); g.lineTo(s * 0.2, 0); } else if (i % 4 === 1) { g.moveTo(-s, s); g.lineTo(-s, -s); g.lineTo(s, -s); g.lineTo(s, 0); g.lineTo(0, 0); } else if (i % 4 === 2) { g.moveTo(-s, s * 0.7); g.lineTo(0, -s); g.lineTo(s, s * 0.7); g.moveTo(0, -s * 0.1); g.lineTo(0, s); } else { g.moveTo(-s, -s * 0.6); g.lineTo(s, -s * 0.6); g.moveTo(-s, s * 0.1); g.lineTo(s, s * 0.1); g.moveTo(-s, s * 0.8); g.lineTo(s * 0.2, s * 0.8); } g.stroke(); g.restore(); }
  for (let i = 0; i < 12; i++) { g.save(); g.translate(c, c); g.rotate(i / 12 * Math.PI * 2); g.fillStyle = i % 2 ? '#c4c4c4' : '#5a5a5a'; g.beginPath(); g.moveTo(-c * 0.05, -c * 0.36); g.lineTo(0, -c * 0.55); g.lineTo(c * 0.05, -c * 0.36); g.fill(); g.restore(); }
  const r = g.createRadialGradient(c, c, 0, c, c, c * 0.31); r.addColorStop(0, '#ffffff'); r.addColorStop(0.75, '#c0c0c0'); r.addColorStop(1, '#707070'); g.fillStyle = r; g.beginPath(); g.arc(c, c, c * 0.31, 0, 7); g.fill();
}
const METAL = { bronze: ['#a8733a', 0.95, 0.42, '#4b6b58'], pedra: ['#9a917f', 0.0, 0.92, '#4f5638'], jade: ['#3f9c78', 0.05, 0.24, '#0f3f30'], ouro: ['#f0b93c', 1.0, 0.24, '#6d4410'], eclipse: ['#4a4650', 1.0, 0.30, '#c8801c'] };
function discTexture(id, w = 256) { // cor + sujeira nos sulcos
  const [base, , , dirt] = METAL[id], h = shared.gl || (shared.gl = relief(256, glyphs)), hd = h.getContext('2d').getImageData(0, 0, 256, 256).data, c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), o = g.createImageData(256, 256), a = new T.Color(base).convertLinearToSRGB(), b = new T.Color(dirt).convertLinearToSRGB(); let s = 7;
  for (let i = 0; i < 65536; i++) { s = (s * 16807) % 2147483647; const x = i % 256, y = i >> 8, n = 0.86 + (s / 2147483647) * 0.14 + 0.07 * Math.sin(x * 0.09 + Math.sin(y * 0.05) * 3), k = Math.min(1, Math.max(0, (hd[i * 4] / 255 - 0.12) * 1.9)); for (let j = 0; j < 3; j++) { const p = j === 0 ? 'r' : j === 1 ? 'g' : 'b'; o.data[i * 4 + j] = 255 * Math.min(1, (b[p] * (1 - k) + a[p] * k) * n); } o.data[i * 4 + 3] = 255; }
  g.putImageData(o, 0, 0); return c;
}
/** Escudos feitos no próprio jogo: um prato abaulado com o relevo antigo. */
function disco(id) {
  if (!shared.disc) { // prato abaulado, com borda grossa
    const pts = [[0, 0.075], [0.09, 0.072], [0.17, 0.052], [0.26, 0.025], [0.305, 0.012], [0.325, 0.012], [0.33, -0.004], [0.318, -0.018], [0.25, -0.006], [0.12, 0.034], [0, 0.05]].map(([x, y]) => new T.Vector2(x, y)), g = new T.LatheGeometry(pts, 40); g.rotateX(Math.PI / 2);
    const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, 0.5 + p.getX(i) / 0.66, 0.5 + p.getY(i) / 0.66); shared.disc = g; shared.bump = new T.CanvasTexture(shared.gl || (shared.gl = relief(256, glyphs)));
  }
  const [, metal, rough] = METAL[id]; let m = shared['d' + id]; if (!m) { const t = new T.CanvasTexture(discTexture(id)); t.colorSpace = T.SRGBColorSpace; m = shared['d' + id] = new T.MeshStandardMaterial({ map: t, metalness: metal, roughness: rough, bumpMap: shared.bump, bumpScale: 2.2, side: T.DoubleSide }); }
  return new T.Mesh(shared.disc, m);
}
/** Peças do kit: cor em cada ponto e, no quarto valor, o quanto é metal. */
function metalMat(tint = '#ffffff', aspero = 0.34) {
  const k = 'mt' + tint + aspero; if (shared[k]) return shared[k]; const m = new T.MeshStandardMaterial({ vertexColors: true, color: tint, roughness: 1, metalness: 1, side: T.DoubleSide });
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aM; varying float vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vM = aM;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vM;').replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n metalnessFactor = vM; roughnessFactor = mix(0.82, ${aspero.toFixed(2)}, vM);`); };
  m.customProgramCacheKey = () => 'metal' + aspero; return shared[k] = m;
}
// escudos: peça modelada ou disco antigo (feito aqui mesmo)
const ESCUDOS = { selva: ['escudo0', '*bronze', '*pedra', '*jade', '*ouro'], ruinas: ['escudo0', 'escudo1', 'escudo2', 'escudo3', '*eclipse'] };
/** A arma escolhida, pronta para prender na mão. */
export function arma({ tipo, mod }) {
  if (tipo === 'escudo') { const n = ESCUDOS[ES.id][mod]; return n[0] === '*' ? disco(n.slice(1)) : peca(n); }
  return peca((tipo === 'espada' ? 'espada' : 'arma') + mod);
}
const geos = {};
function pieceGeo(n) {
  if (geos[n]) return geos[n]; const p = G.pecas[n], g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(BIN, p.p, p.n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(BIN, p.nn, p.n * 4), 4, true));
  const c = new Uint8Array(BIN, p.c, p.n * 4), f = new Float32Array(p.n * 3); for (let i = 0; i < p.n; i++) for (let j = 0; j < 3; j++) f[i * 3 + j] = (c[i * 4 + j] / 255) ** 2; g.setAttribute('color', new T.BufferAttribute(f, 3)); const am = new Uint8Array(p.n); for (let i = 0; i < p.n; i++) am[i] = c[i * 4 + 3]; g.setAttribute('aM', new T.BufferAttribute(am, 1, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(BIN, p.i, p.t), 1)); if (/elmo/.test(n)) alisa(g); return geos[n] = g;
}
/** Junta as normais dos pontos que ocupam o mesmo lugar, menos nas quinas de verdade. */
function alisa(g) {
  const P = g.attributes.position, N = g.attributes.normal, mp = new Map(), o = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(v => Math.round(v * 4000)).join(); (mp.get(k) || mp.set(k, []).get(k)).push(i); }
  for (const L of mp.values()) for (const i of L) { let x = 0, y = 0, z = 0; for (const j of L) if (N.getX(i) * N.getX(j) + N.getY(i) * N.getY(j) + N.getZ(i) * N.getZ(j) > 0.62) { x += N.getX(j); y += N.getY(j); z += N.getZ(j); } const l = Math.hypot(x, y, z) || 1; o[i * 3] = x / l; o[i * 3 + 1] = y / l; o[i * 3 + 2] = z / l; }
  g.setAttribute('normal', new T.BufferAttribute(o, 3));
}
function rigid(n, m) { return new T.Mesh(pieceGeo(n), m); }

function bodyGeo(k) {
  if (geos[k]) return geos[k]; const p = G.pessoas[k], g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(BIN, p.p, p.n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(BIN, p.nn, p.n * 4), 4, true)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(BIN, p.u, p.n * 2), 2));
  g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(BIN, p.j, p.n * 4), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(BIN, p.w, p.n * 4), 4, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(BIN, p.i, p.t), 1)); const l = new T.BufferGeometry(); for (const a in g.attributes) l.setAttribute(a, g.attributes[a]); l.setIndex(new T.BufferAttribute(new Uint16Array(BIN, p.i2, p.t2), 1)); g.userData.longe = l; return geos[k] = g; // longe: os mesmos pontos com um quinto dos triângulos
}
/** Roupa e pele com a cor escolhida, sem trocar de textura. */
function bodyMat(k, shirt, skin) {
  const s = shared['t' + k] || (shared['t' + k] = { map: tex('pele_' + k, { repeat: false, flip: true }), normalMap: tex('relevo_' + k, { srgb: false, repeat: false, flip: true }), tinta: tex('tinta_' + k, { srgb: false, repeat: false, flip: true }) });
  const m = new T.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughness: 0.86, metalness: 0 }); m.normalScale.set(0.9, 0.9); m.userData = { uCamisa: { value: new T.Color(shirt) }, uPele: { value: new T.Color(...skin) } };
  m.onBeforeCompile = sh => { sh.uniforms.uTinta = { value: s.tinta }; Object.assign(sh.uniforms, m.userData); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uTinta; uniform vec3 uCamisa, uPele;').replace('#include <map_fragment>', '#include <map_fragment>\n vec4 tk = texture2D(uTinta, vMapUv); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.9 * uCamisa, tk.r); diffuseColor.rgb *= mix(vec3(1.0), uPele, tk.g);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = tk.b * 0.9; roughnessFactor = mix(roughnessFactor, 0.40, tk.b);'); };
  m.customProgramCacheKey = () => 'gente'; return m;
}

// quem é quem: corpo, camisa, pele, cabelo, peças
const QUEM = {
  selva: [
    { k: 'm', skin: [0.92, 0.80, 0.70], hair: '#2a1a10', wear: ['partido', 'chapeu', 'mochila'], arma: ['escudo', 0] },
    { k: 'm', shirt: '#3f7f6c', skin: [1.12, 1.0, 0.92], hair: '#5a2f16', wear: ['raspado', 'barba', 'mochila'], arma: ['escudo', 1], name: 'Tico' },
    { k: 'f', shirt: '#c26a2e', skin: [0.50, 0.38, 0.32], hair: '#120c0a', wear: ['coques', 'mochila'], arma: ['espada', 1], name: 'Bia' },
    { k: 'f', shirt: '#6d5a8c', skin: [1.0, 0.88, 0.80], hair: '#33190c', wear: ['longo', 'chapeuf'], arma: ['fogo', 0], name: 'Nina' },
    { k: 'm', shirt: '#d9a441', skin: [0.55, 0.42, 0.35], hair: '#140e0b', wear: ['raspado', 'mochila'], arma: ['escudo', 3], name: 'Zeca' },
    { k: 'm', shirt: '#cfc6ae', skin: [1.15, 1.05, 1.0], hair: '#7a4a20', wear: ['partido', 'barba', 'chapeu'], arma: ['fogo', 2], name: 'Juca' },
  ],
  ruinas: [
    { k: 'm', skin: [0.92, 0.80, 0.70], hair: '#2a1a10', wear: [], arma: ['espada', 0] },
    { k: 'e', shirt: '#46566e', skin: [0.9, 0.8, 0.7], hair: '#2a1a10', wear: ['elmo1'], arma: ['escudo', 1], name: 'Sentinel' },
    { k: 'f', shirt: '#8a6c2c', skin: [0.62, 0.50, 0.42], hair: '#120c0a', wear: [], arma: ['espada', 2], name: 'Ash' },
    { k: 'm', shirt: '#262426', skin: [1.05, 0.95, 0.90], hair: '#33190c', wear: [], arma: ['fogo', 1], name: 'Raven' },
    { k: 'e', shirt: '#b7aa8e', skin: [0.9, 0.8, 0.7], hair: '#140e0b', wear: ['elmo2'], arma: ['espada', 1], name: 'Rust' },
    { k: 'f', shirt: '#3f5138', skin: [1.1, 1.0, 0.95], hair: '#7a4a20', wear: [], arma: ['escudo', 3], name: 'Mist' },
  ],
};
export const botName = i => LOOKS[i % LOOKS.length].name || 'You';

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
const vaivem = (t, d) => { const k = (t * 0.5) % (2 * d); return k < d ? k : 2 * d - k; }, GOLPE = [['ea', 0.06, 0.9], ['eb', 0.08, 1.0], ['ea', 0.06, 0.9]]; // golpe: movimento, onde começa, rapidez
const DIR = ['f', 'fr', 'r', 'br', 'b', 'bl', 'l', 'fl'];

export class Person {
  constructor(i, shirt, weapon) {
    M = M || { esc: mask({ esq: 0.9, tronco: 0.25 }), alto: mask({ esq: 1, dir: 0.75, tronco: 0.85, neck_01: 0.4, Head: 0.4 }), dir: mask({ dir: 0.95, esq: 0.35, tronco: 0.35 }), tudo: mask({ dir: 1, esq: 0.9, tronco: 1, neck_01: 0.5, Head: 0.4 }), duas: mask({ dir: 0.95, esq: 0.95, tronco: 0.45 }), mira: mask({ dir: 1, esq: 1, tronco: 0.95, neck_01: 0.6, Head: 0.6 }) };
    this.molas = []; const L = this.look = LOOKS[i % LOOKS.length], P = G.pessoas[L.k], root = this.root = new T.Group(); this.color = shirt || L.shirt || ES.camisas[0];
    this.mat = bodyMat(L.k, this.color, L.skin); this.bones = G.ossos.map((n, j) => { const b = new T.Bone(), p = G.pai[j]; b.position.fromArray(P.ossos[j]); if (p >= 0) b.position.sub(new T.Vector3(...P.ossos[p])); return b; }); G.pai.forEach((p, j) => { if (p >= 0) this.bones[p].add(this.bones[j]); });
    const mesh = this.mesh = new T.SkinnedMesh(bodyGeo(L.k), this.mat); mesh.add(this.bones[0]); mesh.frustumCulled = false; root.add(mesh); root.updateMatrixWorld(true);
    mesh.bind(new T.Skeleton(this.bones, P.ossos.map(o => new T.Matrix4().makeTranslation(-o[0], -o[1], -o[2])))); this.hip = new T.Vector3(...P.ossos[0]); this.k = this.hip.y / G.bacia;
    this.hairC = new T.Color(L.hair).multiplyScalar(2.4); const hair = this.hair = new T.MeshStandardMaterial({ vertexColors: true, color: this.hairC, roughness: 0.62 }), gear = this.gear = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: T.DoubleSide }); this.sv = 9;
    for (const w of L.wear) { const m = rigid(w, /elmo/.test(w) ? metalMat('#9a9690', 0.36) : /chapeu|mochila/.test(w) ? gear : hair); this.bones[G.pecas[w].osso].add(m); m.castShadow = /chapeu|mochila|elmo/.test(w); if (/chapeu|mochila/.test(w)) this.molas.push(new Mola(m, w === 'mochila' ? 0.62 : 0.30, w === 'mochila' ? 120 : 210, w === 'mochila' ? 7 : 11)); }
    this.veste(L.k);
    this.slot = new T.Group(); this.bones[B('hand_l')].add(this.slot); this.mao = new T.Group(); this.bones[B('hand_r')].add(this.mao); this.setArma(weapon || { tipo: L.arma[0], mod: L.arma[1] }); mesh.castShadow = true;
    // o escudo fica preso no antebraço; na hora da defesa ele cresce um pouco e vai à frente
    this.slot.position.set(-0.10, 0.07, 0); this.slot.rotation.x = -Math.PI / 2; this.pose = new Pose(); this.ph = i * 0.37; this.dir = 0; this.sp = 0; this.air = 0; this.gu = 0; this.hit = 0; this.t = i * 1.7; this.bt = 9; this.last = 0; this.dt = 0; this.vez = 0; this.rt = 9;
  }
  setArma(a) { if (this.arma && this.arma.tipo === a.tipo && this.arma.mod === a.mod) return; this.arma = { tipo: a.tipo, mod: a.mod }; this.slot.clear(); this.mao.clear(); this.peca = arma(a); this.peca.castShadow = true; (a.tipo === 'escudo' ? this.slot : this.mao).add(this.peca); }
  /** De longe, o corpo é desenhado com menos triângulos. */
  detalhe(d) { const g = bodyGeo(this.look.k), m = capricho.v ? 9 : 13, l = d > (this.mesh.geometry === g ? m : m - 1.5) ? g.userData.longe : g; if (this.mesh.geometry !== l) this.mesh.geometry = l; }
  setShirt(c) { this.color = c; if (ES.id !== 'ruinas') this.mat.userData.uCamisa.value.set(c); this.corPano(); }
  /** Panos soltos: capa e faixa da cintura nas ruínas; lenço no pescoço e pano na cintura na selva. */
  veste(k) {
    const f = k === 'f' ? 0.88 : 1, col = B('spine_03'), bac = this.bones[B('pelvis')], cost = this.bones[col], pesc = this.bones[B('neck_01')]; this.panos = []; const mat = (map, rasga) => new T.MeshStandardMaterial({ map, roughness: 0.95, metalness: 0, side: T.DoubleSide, alphaTest: rasga ? 0.5 : 0 }), junta = (o, m) => { const p = new Pano({ ...o, mat: m }); p.tom = o.tom || 1; this.panos.push(p); this.root.add(p.mesh); return p; };
    if (ES.id === 'ruinas') {
      const m = mat(shared.pano || (shared.pano = pano()), true), m2 = mat(shared.faixa || (shared.faixa = pano(0.72)), true); this.panoMat = [[m, 1.08], [m2, 0.62]];
      junta({ osso: cost, nx: 12, ny: 12, comp: 1.16 * f, prega: 0.034, meia: v => (0.20 + 0.17 * Math.min(1, v * 2.0) ** 0.7 + 0.06 * v) * f, topo: u => [u * 0.20 * f, (0.168 - 0.050 * u * u) * f, (-0.172 + 0.125 * u * u + 0.010 * Math.cos(u * 11.5)) * f] }, m);
      junta({ osso: bac, nx: 3, ny: 7, comp: 0.56 * f, fora: 1, meia: v => 0.085 + 0.025 * v, topo: u => [u * 0.085, 0.035, (0.150 - 0.012 * u * u) * f] }, m2);
    } else {
      const m = mat(shared.lenco || (shared.lenco = pano(0.9, true)), true), m2 = mat(shared.faixa || (shared.faixa = pano(0.72)), true); const m3 = mat(shared.faixa, true); this.panoMat = [[m, 1.0], [m2, 0.7], [m3, 1.0, '#a8895c']]; const lado = k === 'f' ? 1 : -1;
      // com mochila, são as fitas do rolo de dormir; sem ela, as pontas do lenço no pescoço
      const moch = this.look.wear.includes('mochila'); for (const s of [-1, 1]) junta(moch ? { osso: cost, nx: 2, ny: 9, comp: s > 0 ? 0.50 : 0.42, peso: 0.7, meia: v => 0.016 + 0.006 * v, topo: u => [s * 0.225 + u * 0.004, 0.13, -0.345 + u * 0.012] } : { osso: pesc, nx: 2, ny: 9, comp: (s > 0 ? 0.50 : 0.40) * f, peso: 0.7, meia: v => 0.034 + 0.045 * v, topo: u => [s * 0.040 + u * 0.034, 0.012, -0.095 * f] }, moch ? m3 : m);
      junta({ osso: bac, nx: 5, ny: 7, comp: 0.50 * f, prega: 0.012, meia: v => 0.075 + 0.055 * v, topo: u => [lado * (0.150 + 0.012 * u * u) * f, 0.03, u * 0.085], fora: 0 }, m2);
    }
    this.corPano(); this.va = new T.Vector3(); this.v0 = new T.Vector3(); this.corpos = Array.from({ length: 7 }, () => new Float32Array(7)); this.ph0 = Math.random() * 9;
  }
  corPano() { if (!this.panoMat) return; const c = shared.cc || (shared.cc = new T.Color()); for (const [m, k, fixa] of this.panoMat) { c.set(fixa || this.color); m.userData.cor = (m.userData.cor || new T.Color()).copy(c).multiplyScalar(k); m.color.copy(m.userData.cor).multiplyScalar(this.sv > 1 ? 1 : this.sv || 1); } }
  /** Física dos panos e do que vai pendurado. longe: distância até a câmera. */
  fisica(p, dt, t, longe) {
    if (!this.root.visible || dt <= 0) return; const b = this.bones, P = (n, o, k, y = 0) => { const e = b[B(n)].matrixWorld.elements; o[k] = e[12]; o[k + 1] = e[13] + y; o[k + 2] = e[14]; }, C = this.corpos; this.root.updateMatrixWorld(true);
    // aceleração do corpo, no sentido dele, para a mochila e o chapéu
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw), k = 1 - Math.exp(-dt * 22); this.va.set((p.vx - this.v0.x) / dt, (p.vy - this.v0.y) / dt, (p.vz - this.v0.z) / dt); this.v0.set(p.vx, p.ground ? 0 : p.vy, p.vz); this.ac = this.ac || [0, 0, 0]; const L = v => Math.max(-90, Math.min(90, v)); this.ac[0] += (L(this.va.x * c - this.va.z * s) - this.ac[0]) * k; this.ac[1] += (L(this.va.y) - this.ac[1]) * k; this.ac[2] += (L(this.va.x * s + this.va.z * c) - this.ac[2]) * k; const passo = Math.sin(this.ph * 12.57) * 26 * this.sp; for (const m of this.molas) m.update(dt, this.ac[0], this.ac[1] + passo, this.ac[2]);
    if (longe > 34) { for (const q of this.panos) q.novo = true; if (longe > 60) return; } const f = this.k;
    P('spine_01', C[0], 0, -0.04); P('neck_01', C[0], 3, -0.05); C[0][6] = 0.166 * f; P('pelvis', C[1], 0, 0.04); P('pelvis', C[1], 3, -0.06); C[1][6] = 0.172 * f; P('thigh_l', C[2], 0); P('calf_l', C[2], 3); C[2][6] = 0.105 * f; P('thigh_r', C[3], 0); P('calf_r', C[3], 3); C[3][6] = 0.105 * f; P('calf_l', C[4], 0); P('foot_l', C[4], 3); C[4][6] = 0.082 * f; P('calf_r', C[5], 0); P('foot_r', C[5], 3); C[5][6] = 0.082 * f; P('upperarm_l', C[6], 0); P('upperarm_r', C[6], 3); C[6][6] = 0.10 * f;
    const raj = 0.6 + 0.4 * Math.sin(t * 0.37) + 0.25 * Math.sin(t * 1.13 + 2), V = ES.vento || [1.2, 0.1, 0.8], w = this.vv || (this.vv = [0, 0, 0]); for (let i = 0; i < 3; i++) w[i] = V[i] * raj; for (const q of this.panos) q.update(dt, C, w, t, longe < [15, 8, 7][capricho.v], (p.piso || 0) + 0.03);
  }
  /** Bateu na bola: a arma de fogo dispara na hora, os outros golpes chegam ao ponto certo. */
  acerta() { if (this.arma.tipo === 'fogo') { this.bt = Math.max(this.bt, 0.09); this.rt = 0; } else if (this.arma.tipo === 'espada') this.bt = Math.max(this.bt, 0.07); }
  /** Boca do cano ou ponta da lâmina, no mundo. */
  ponta(out) { this.root.updateMatrixWorld(true); return out.copy(this.peca.userData.ponta || out.set(0, 0, 0.1)).applyMatrix4(this.peca.matrixWorld); }
  hurt() { this.hit = 0.55; }
  /** Devolve a memória de vídeo quando a partida acaba. */
  dispose() { this.mesh.skeleton.dispose(); for (const m of [this.mat, this.hair, this.gear, ...this.panoMat.map(q => q[0])]) m.dispose(); for (const q of this.panos) q.dispose(); }
  /** 0 = na sombra da mata, 1 = em pleno sol. */
  setShade(k) { const v = ES.sombra + (1 - ES.sombra) * k; if (Math.abs(v - this.sv) < 0.004) return; this.sv = v; this.mat.color.setScalar(v); this.hair.color.copy(this.hairC).multiplyScalar(v); this.gear.color.setScalar(v); for (const [m] of this.panoMat) m.color.copy(m.userData.cor).multiplyScalar(v); }

  update(p, dt, t, mood) {
    const g = this.root, c = G.clipes, v = Math.hypot(p.vx, p.vz); g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw; g.visible = p.alive || p.gone < 2.4; this.t += dt; const P = this.pose.clear();
    if (!p.alive) { this.dt += dt; P.add(c.morre, this.dt * 1.25, 1); this.apply(P, 1); g.scale.setScalar(1); if (p.gone > 1.9) g.position.y -= (p.gone - 1.9) * 1.4; return; }
    this.dt = 0; if (p.passeia) this.hit = 0;
    // corrida: o lado para onde anda em relação ao lado para onde olha escolhe entre oito passadas
    const run = Math.min(1, v / 5.5); this.sp += (run - this.sp) * (1 - Math.exp(-dt * 12)); if (v > 0.6) { const a = Math.atan2(p.vx, p.vz) - p.yaw; let d = Math.atan2(Math.sin(a - this.dir), Math.cos(a - this.dir)); this.dir += d * (1 - Math.exp(-dt * 14)); }
    this.ph += dt * (0.55 + v * 0.155) * 1.36 * (v > 0.4 ? 1 : 0.6); const cyc = this.ph;
    this.ft = mood === 'festa' ? (this.ft || 0) + dt : 0; P.add(mood === 'festa' ? c.festa : mood === 'calmo' ? c.olha : c.parado, mood === 'festa' ? this.ft % c.festa.dur : this.t, Math.max(0.001, 1 - this.sp));
    if (this.sp > 0.01) { const s = ((-this.dir / (Math.PI / 4)) % 8 + 8) % 8, i = Math.floor(s) % 8, k = s - Math.floor(s), front = Math.max(0, Math.cos(this.dir)) ** 6 * Math.min(1, Math.max(0, (v - 6) / 3)), w = this.sp * (1 - front * 0.75); const A = c[DIR[i]], C = c[DIR[(i + 1) % 8]]; P.add(A, cyc * A.dur, w * (1 - k)); P.add(C, cyc * C.dur, w * k); P.add(c.corre, cyc * c.corre.dur, this.sp * front * 0.75); }
    // pulo
    this.air += ((p.ground ? 0 : 1) - this.air) * (1 - Math.exp(-dt * 16)); if (this.air > 0.01) { const q = P.w; P.w = 1; P.add(p.vy > 2 ? c.pula : c.ar, p.vy > 2 ? 0.55 : this.t, this.air / Math.max(0.02, 1 - this.air)); P.w = q; }
    // a arma sempre à mão, e o golpe de defesa por cima
    const on = p.block > 0 || p.swing > 0, tipo = this.arma.tipo; if (on && !this.on) { this.bt = 0; this.vez++; } this.on = on; this.bt += dt; this.rt += dt; const bt = this.bt; this.gu += ((on ? 1 : 0) - this.gu) * (1 - Math.exp(-dt * (on ? 45 : 10)));
    const calma = mood === 'calmo';
    if (tipo === 'escudo') { if (mood !== 'festa') P.over(c.guarda, this.t, mood === 'mostra' ? 1 : 0.55 + this.sp * 0.25, M.esc); P.over(c.bate, 0.10 + bt * 1.35, bt < 0.5 ? Math.min(1, bt / 0.05) * Math.min(1, (0.5 - bt) / 0.2) : 0, M.alto); }
    else if (tipo === 'espada') { if (mood !== 'festa') P.over(c.eparado, vaivem(this.t, c.eparado.dur), calma ? 0.55 : mood === 'mostra' ? 1 : 0.9 - this.sp * 0.25, M.dir); const G2 = GOLPE[this.vez % 3], A = c[G2[0]]; P.over(A, G2[1] + bt * G2[2], bt < 0.5 ? Math.min(1, bt / 0.035) * Math.min(1, (0.5 - bt) / 0.18) : 0, M.tudo); }
    else { const mi = bt < 0.55 ? Math.min(1, bt / 0.04) * Math.min(1, (0.55 - bt) / 0.18) : 0; if (mood !== 'festa') P.over(c.tparado, vaivem(this.t, c.tparado.dur), (calma ? 0.8 : mood === 'mostra' ? 1 : 0.95 - this.sp * 0.2), M.duas); P.over(c.tmira, 0.1, mood === 'mostra' ? 0 : mi, M.mira); if (this.rt < 0.5) P.over(c.tiro, 0.02 + this.rt, Math.min(1, (0.5 - this.rt) / 0.15), M.mira); }
    if (this.hit > 0) { this.hit -= dt; const q = P.w; P.w = 1; P.add(c.tomba, (0.55 - this.hit) * 1.15, Math.min(1, this.hit / 0.18) * 3); P.w = q; }
    this.apply(P, 1); this.slot.scale.setScalar(1.12 + this.gu * 0.38); if (tipo !== 'escudo') this.mao.scale.setScalar(tipo === 'fogo' ? 1.25 + this.gu * 0.15 : 1.05 + this.gu * 0.12); if (p.dash > 0) this.bones[0].rotation.x += 0.35 * Math.cos(this.dir);
  }
  apply(P) { const q = P.q, b = this.bones; for (let j = 0; j < NB; j++) { const a = j * 4, l = 1 / (Math.hypot(q[a], q[a + 1], q[a + 2], q[a + 3]) || 1); b[j].quaternion.set(q[a] * l, q[a + 1] * l, q[a + 2] * l, q[a + 3] * l); } b[0].position.set(this.hip.x + P.d[0] * this.k, this.hip.y + P.d[1] * this.k, this.hip.z + P.d[2] * this.k); }
}

/** Tecido: trama, manchas e a barra rasgada (ou uma listra na ponta, no lenço). */
function pano(barra = 0.92, listra) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'), o = g.createImageData(128, 256); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const rasgo = Array.from({ length: 129 }, (_, i) => 256 * barra + (listra ? 30 : 0) + Math.sin(i * 0.31) * 6 + Math.sin(i * 0.9 + 1) * 5 + (r() - 0.5) * 9 - (r() < 0.06 ? 26 : 0));
  for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) { const i = (y * 128 + x) * 4, v = 178 + ((x + y) % 4 < 2 ? 14 : 0) + (r() - 0.5) * 42 + Math.sin(y * 0.05 + Math.sin(x * 0.08) * 2) * 14 - Math.max(0, y - 170) * 0.5; if (listra && ((y > 196 && y < 206) || (y > 214 && y < 219))) { o.data[i] = o.data[i + 1] = o.data[i + 2] = v * 0.42; o.data[i + 3] = 255; continue; } o.data[i] = v; o.data[i + 1] = v * 0.985; o.data[i + 2] = v * 0.95; o.data[i + 3] = y > rasgo[x] ? 0 : 255; }
  g.putImageData(o, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
