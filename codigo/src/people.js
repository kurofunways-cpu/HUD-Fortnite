// Personagens realistas (selva e ruínas): um esqueleto, roupa com cor trocável, movimentos misturados conforme a corrida, o pulo e a defesa.
import * as T from 'three';
import { tex } from './world.js';

let G, BIN; const NB = 22, Q = new Float32Array(NB * 4), Q2 = new Float32Array(NB * 4), shared = {};
const bytes = k => { const s = atob(window.DADOS[k]), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; };
let ES, LOOKS;
export function loadPeople(E) {
  ES = E; LOOKS = QUEM[E.id];
  G = JSON.parse(new TextDecoder().decode(bytes('genteJson'))); BIN = bytes('gente');
  for (const k in G.clipes) { const c = G.clipes[k]; c.Q = new Int16Array(BIN, c.q, c.n * NB * 4); c.D = new Float32Array(BIN, c.d, c.n * 3); c.dur = (c.n - 1) / c.fps; }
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
// de que é feito cada escudo: [peça, tinta] ou [disco]
const ESCUDOS = { selva: [['escudo'], ['*bronze'], ['*pedra'], ['*jade'], ['*ouro']], ruinas: [['escudo2', '#8d857c'], ['escudo1', '#8d857c'], ['escudo1', '#efe3cc', 0.55], ['escudo3', '#c9bda8'], ['*eclipse']] };
/** A arma escolhida, pronta para prender na mão. */
export function arma({ tipo, mod }) {
  if (tipo === 'escudo') { const [n, tint, asp] = ESCUDOS[ES.id][mod]; if (n[0] === '*') return disco(n.slice(1)); const m = n === 'escudo' ? shared.madeira || (shared.madeira = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.12 })) : metalMat(tint, asp || 0.42); return new T.Mesh(pieceGeo(n), m); }
  const n = (tipo === 'espada' ? 'espada' : 'arma') + mod, m = new T.Mesh(pieceGeo(n), metalMat('#ffffff', tipo === 'espada' ? 0.24 : 0.36)); m.userData.ponta = new T.Vector3(...G.pecas[n].ponta); return m;
}
const geos = {};
function pieceGeo(n) {
  if (geos[n]) return geos[n]; const p = G.pecas[n], g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(BIN, p.p, p.n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(BIN, p.nn, p.n * 4), 4, true));
  const c = new Uint8Array(BIN, p.c, p.n * 4), f = new Float32Array(p.n * 3); for (let i = 0; i < p.n; i++) for (let j = 0; j < 3; j++) f[i * 3 + j] = (c[i * 4 + j] / 255) ** 2; g.setAttribute('color', new T.BufferAttribute(f, 3)); const am = new Uint8Array(p.n); for (let i = 0; i < p.n; i++) am[i] = c[i * 4 + 3]; g.setAttribute('aM', new T.BufferAttribute(am, 1, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(BIN, p.i, p.t), 1)); return geos[n] = g;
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
  m.onBeforeCompile = sh => { sh.uniforms.uTinta = { value: s.tinta }; Object.assign(sh.uniforms, m.userData); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uTinta; uniform vec3 uCamisa, uPele;').replace('#include <map_fragment>', '#include <map_fragment>\n vec4 tk = texture2D(uTinta, vMapUv); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.9 * uCamisa, tk.r); diffuseColor.rgb *= mix(vec3(1.0), uPele, tk.g);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = tk.b * 0.9; roughnessFactor = mix(roughnessFactor, 0.40, tk.b);'); };
  m.customProgramCacheKey = () => 'gente'; return m;
}

// quem é quem: corpo, camisa, pele, cabelo, peças
const QUEM = {
  selva: [
    { k: 'm', skin: [0.92, 0.80, 0.70], hair: '#2a1a10', wear: ['partido', 'chapeu', 'mochila'], arma: ['escudo', 0] },
    { k: 'm', shirt: '#3f7f6c', skin: [1.12, 1.0, 0.92], hair: '#5a2f16', wear: ['raspado', 'barba', 'mochila'], arma: ['escudo', 1], name: 'Tico' },
    { k: 'f', shirt: '#c26a2e', skin: [0.50, 0.38, 0.32], hair: '#120c0a', wear: ['coques', 'mochila'], arma: ['espada', 1], name: 'Dona Bia' },
    { k: 'f', shirt: '#6d5a8c', skin: [1.0, 0.88, 0.80], hair: '#33190c', wear: ['longo', 'chapeuf'], arma: ['fogo', 0], name: 'Nina' },
    { k: 'm', shirt: '#d9a441', skin: [0.55, 0.42, 0.35], hair: '#140e0b', wear: ['raspado', 'mochila'], arma: ['escudo', 3], name: 'Zeca' },
    { k: 'm', shirt: '#cfc6ae', skin: [1.15, 1.05, 1.0], hair: '#7a4a20', wear: ['partido', 'barba', 'chapeu'], arma: ['fogo', 2], name: 'Juca' },
  ],
  ruinas: [
    { k: 'm', skin: [0.92, 0.80, 0.70], hair: '#2a1a10', wear: [], arma: ['espada', 0] },
    { k: 'e', shirt: '#46566e', skin: [0.9, 0.8, 0.7], hair: '#2a1a10', wear: ['elmo1'], arma: ['escudo', 1], name: 'Sentinela' },
    { k: 'f', shirt: '#8a6c2c', skin: [0.62, 0.50, 0.42], hair: '#120c0a', wear: [], arma: ['espada', 2], name: 'Cinza' },
    { k: 'm', shirt: '#262426', skin: [1.05, 0.95, 0.90], hair: '#33190c', wear: [], arma: ['fogo', 1], name: 'Corvo' },
    { k: 'e', shirt: '#b7aa8e', skin: [0.9, 0.8, 0.7], hair: '#140e0b', wear: ['elmo2'], arma: ['espada', 1], name: 'Ferrugem' },
    { k: 'f', shirt: '#3f5138', skin: [1.1, 1.0, 0.95], hair: '#7a4a20', wear: [], arma: ['escudo', 3], name: 'Névoa' },
  ],
};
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
const vaivem = (t, d) => { const k = (t * 0.5) % (2 * d); return k < d ? k : 2 * d - k; }, GOLPE = [['ea', 0.06, 0.9], ['eb', 0.08, 1.0], ['ea', 0.06, 0.9]]; // golpe: movimento, onde começa, rapidez
const DIR = ['f', 'fr', 'r', 'br', 'b', 'bl', 'l', 'fl'];

export class Person {
  constructor(i, shirt, weapon) {
    M = M || { esc: mask({ esq: 0.9, tronco: 0.25 }), alto: mask({ esq: 1, dir: 0.75, tronco: 0.85, neck_01: 0.4, Head: 0.4 }), dir: mask({ dir: 0.95, esq: 0.35, tronco: 0.35 }), tudo: mask({ dir: 1, esq: 0.9, tronco: 1, neck_01: 0.5, Head: 0.4 }), duas: mask({ dir: 0.95, esq: 0.95, tronco: 0.45 }), mira: mask({ dir: 1, esq: 1, tronco: 0.95, neck_01: 0.6, Head: 0.6 }) };
    const L = this.look = LOOKS[i % LOOKS.length], P = G.pessoas[L.k], root = this.root = new T.Group(); this.color = shirt || L.shirt || ES.camisas[0];
    this.mat = bodyMat(L.k, this.color, L.skin); this.bones = G.ossos.map((n, j) => { const b = new T.Bone(), p = G.pai[j]; b.position.fromArray(P.ossos[j]); if (p >= 0) b.position.sub(new T.Vector3(...P.ossos[p])); return b; }); G.pai.forEach((p, j) => { if (p >= 0) this.bones[p].add(this.bones[j]); });
    const mesh = this.mesh = new T.SkinnedMesh(bodyGeo(L.k), this.mat); mesh.add(this.bones[0]); mesh.frustumCulled = false; root.add(mesh); root.updateMatrixWorld(true);
    mesh.bind(new T.Skeleton(this.bones, P.ossos.map(o => new T.Matrix4().makeTranslation(-o[0], -o[1], -o[2])))); this.hip = new T.Vector3(...P.ossos[0]); this.k = this.hip.y / G.bacia;
    this.hairC = new T.Color(L.hair).multiplyScalar(2.4); const hair = this.hair = new T.MeshStandardMaterial({ vertexColors: true, color: this.hairC, roughness: 0.62 }), gear = this.gear = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: T.DoubleSide }); this.sv = 9;
    for (const w of L.wear) { const m = rigid(w, /elmo/.test(w) ? metalMat('#ffffff', 0.38) : /chapeu|mochila/.test(w) ? gear : hair); this.bones[G.pecas[w].osso].add(m); m.castShadow = /chapeu|mochila|elmo/.test(w); }
    if (ES.id === 'ruinas') this.bones[B('spine_03')].add((this.capa = new Capa(L.k, this.color)).mesh);
    this.slot = new T.Group(); this.bones[B('hand_l')].add(this.slot); this.mao = new T.Group(); this.bones[B('hand_r')].add(this.mao); this.setArma(weapon || { tipo: L.arma[0], mod: L.arma[1] }); mesh.castShadow = true;
    // o escudo fica preso no antebraço; na hora da defesa ele cresce um pouco e vai à frente
    this.slot.position.set(-0.10, 0.07, 0); this.slot.rotation.x = -Math.PI / 2; this.pose = new Pose(); this.ph = i * 0.37; this.dir = 0; this.sp = 0; this.air = 0; this.gu = 0; this.hit = 0; this.t = i * 1.7; this.bt = 9; this.last = 0; this.dt = 0; this.vez = 0; this.rt = 9;
  }
  setArma(a) { if (this.arma && this.arma.tipo === a.tipo && this.arma.mod === a.mod) return; this.arma = { tipo: a.tipo, mod: a.mod }; this.slot.clear(); this.mao.clear(); this.peca = arma(a); this.peca.castShadow = true; (a.tipo === 'escudo' ? this.slot : this.mao).add(this.peca); }
  setShirt(c) { this.color = c; if (this.capa) this.capa.cor(c); else this.mat.userData.uCamisa.value.set(c); }
  /** Bateu na bola: a arma de fogo dispara na hora, os outros golpes chegam ao ponto certo. */
  acerta() { if (this.arma.tipo === 'fogo') { this.bt = Math.max(this.bt, 0.09); this.rt = 0; } else if (this.arma.tipo === 'espada') this.bt = Math.max(this.bt, 0.07); }
  /** Boca do cano ou ponta da lâmina, no mundo. */
  ponta(out) { this.root.updateMatrixWorld(true); return out.copy(this.peca.userData.ponta || out.set(0, 0, 0.1)).applyMatrix4(this.peca.matrixWorld); }
  hurt() { this.hit = 0.55; }
  /** Devolve a memória de vídeo quando a partida acaba. */
  dispose() { this.mesh.skeleton.dispose(); for (const m of [this.mat, this.hair, this.gear]) m.dispose(); if (this.capa) this.capa.dispose(); }
  /** 0 = na sombra da mata, 1 = em pleno sol. */
  setShade(k) { const v = ES.sombra + (1 - ES.sombra) * k; if (Math.abs(v - this.sv) < 0.004) return; this.sv = v; this.mat.color.setScalar(v); this.hair.color.copy(this.hairC).multiplyScalar(v); this.gear.color.setScalar(v); if (this.capa) this.capa.luz(v); }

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
    // a arma sempre à mão, e o golpe de defesa por cima
    const on = p.block > 0 || p.swing > 0, tipo = this.arma.tipo; if (on && !this.on) { this.bt = 0; this.vez++; } this.on = on; this.bt += dt; this.rt += dt; const bt = this.bt; this.gu += ((on ? 1 : 0) - this.gu) * (1 - Math.exp(-dt * (on ? 45 : 10)));
    const calma = mood === 'calmo';
    if (tipo === 'escudo') { if (mood !== 'festa') P.over(c.guarda, this.t, mood === 'mostra' ? 1 : 0.55 + this.sp * 0.25, M.esc); P.over(c.bate, 0.10 + bt * 1.35, bt < 0.5 ? Math.min(1, bt / 0.05) * Math.min(1, (0.5 - bt) / 0.2) : 0, M.alto); }
    else if (tipo === 'espada') { if (mood !== 'festa') P.over(c.eparado, vaivem(this.t, c.eparado.dur), calma ? 0.55 : mood === 'mostra' ? 1 : 0.9 - this.sp * 0.25, M.dir); const G2 = GOLPE[this.vez % 3], A = c[G2[0]]; P.over(A, G2[1] + bt * G2[2], bt < 0.5 ? Math.min(1, bt / 0.035) * Math.min(1, (0.5 - bt) / 0.18) : 0, M.tudo); }
    else { const mi = bt < 0.55 ? Math.min(1, bt / 0.04) * Math.min(1, (0.55 - bt) / 0.18) : 0; if (mood !== 'festa') P.over(c.tparado, vaivem(this.t, c.tparado.dur), (calma ? 0.8 : mood === 'mostra' ? 1 : 0.95 - this.sp * 0.2), M.duas); P.over(c.tmira, 0.1, mood === 'mostra' ? 0 : mi, M.mira); if (this.rt < 0.5) P.over(c.tiro, 0.02 + this.rt, Math.min(1, (0.5 - this.rt) / 0.15), M.mira); }
    if (this.hit > 0) { this.hit -= dt; const q = P.w; P.w = 1; P.add(c.tomba, (0.55 - this.hit) * 1.15, Math.min(1, this.hit / 0.18) * 3); P.w = q; }
    this.apply(P, 1); this.slot.scale.setScalar(1.12 + this.gu * 0.38); if (tipo !== 'escudo') this.mao.scale.setScalar(tipo === 'fogo' ? 1.25 + this.gu * 0.15 : 1.05 + this.gu * 0.12); if (this.capa) this.capa.update(dt, this.t, this.sp * Math.cos(this.dir), this.air, p.dash > 0 ? 1 : 0); if (p.dash > 0) this.bones[0].rotation.x += 0.35 * Math.cos(this.dir);
  }
  apply(P) { const q = P.q, b = this.bones; for (let j = 0; j < NB; j++) { const a = j * 4, l = 1 / (Math.hypot(q[a], q[a + 1], q[a + 2], q[a + 3]) || 1); b[j].quaternion.set(q[a] * l, q[a + 1] * l, q[a + 2] * l, q[a + 3] * l); } b[0].position.set(this.hip.x + P.d[0] * this.k, this.hip.y + P.d[1] * this.k, this.hip.z + P.d[2] * this.k); }
}

/** Capa das ruínas: um pano preso nos ombros que atrasa em relação ao corpo. */
class Capa {
  constructor(k, color) {
    const nx = 6, ny = 8; this.nx = nx; this.ny = ny; const g = this.g = new T.PlaneGeometry(1, 1, nx, ny); this.k = k === 'f' ? 0.86 : 1; const u = g.attributes.uv, col = new Float32Array((nx + 1) * (ny + 1) * 3);
    for (let i = 0; i < u.count; i++) { const v = u.getY(i), d = 0.42 + 0.58 * Math.min(1, v * 2.2) - 0.16 * Math.abs(Math.sin(u.getX(i) * 9.4)); col.set([d, d, d], i * 3); } g.setAttribute('color', new T.BufferAttribute(col, 3));
    const map = shared.pano || (shared.pano = pano()); this.mat = new T.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.95, metalness: 0, side: T.DoubleSide, alphaTest: 0.5 }); this.c = new T.Color(); this.cor(color); this.mesh = new T.Mesh(g, this.mat); this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.inc = 0.1; this.vi = 0; this.update(0.016, 0, 0, 0, 0);
  }
  cor(c) { this.c.set(c).multiplyScalar(1.08); this.luz(this.v || 1); }
  luz(v) { this.v = v; this.mat.color.copy(this.c).multiplyScalar(v); }
  dispose() { this.g.dispose(); this.mat.dispose(); }
  update(dt, t, vel, ar, dash) { // vel > 0 correndo para a frente: a capa abre para trás
    const alvo = 0.07 + Math.max(0, vel) * 0.62 + ar * 0.5 + dash * 0.5; this.vi += ((alvo - this.inc) * 60 - this.vi * 9) * dt; this.inc = Math.max(0.02, Math.min(1.3, this.inc + this.vi * dt)); const p = this.g.attributes.position, { nx, ny, k } = this, L = 1.12 * k / ny, sop = 0.5 + Math.abs(vel) * 1.2 + ar;
    let y = 0.155, z = -0.135; for (let j = 0; j <= ny; j++) { const f = j / ny, w = (0.185 + 0.20 * Math.min(1, f * 2.2) ** 0.7 + 0.05 * f) * k; if (j) { const a = this.inc * (0.35 + 0.85 * f) + Math.sin(t * (2.1 + sop) - f * 3.2) * 0.07 * sop * f; y -= Math.cos(a) * L; z -= Math.sin(a) * L; }
      for (let i = 0; i <= nx; i++) { const x = i / nx * 2 - 1; p.setXYZ(j * (nx + 1) + i, x * w, y * 1 + (j ? 0 : -0.05 * x * x), z + (1 - f * 0.65) * 0.16 * x * x - 0.02 + Math.sin(x * 7 + t * 1.7 + f * 2) * 0.022 * f * (1 + sop * 0.4)); } }
    p.needsUpdate = true; this.g.computeVertexNormals();
  }
}
function pano() { // tecido grosso com a barra rasgada
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'), o = g.createImageData(128, 256); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const rasgo = Array.from({ length: 129 }, (_, i) => 236 + Math.sin(i * 0.31) * 6 + Math.sin(i * 0.9 + 1) * 5 + (r() - 0.5) * 9 - (r() < 0.06 ? 26 : 0));
  for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) { const i = (y * 128 + x) * 4, v = 178 + ((x + y) % 4 < 2 ? 14 : 0) + (r() - 0.5) * 42 + Math.sin(y * 0.05 + Math.sin(x * 0.08) * 2) * 14 - Math.max(0, y - 170) * 0.5; o.data[i] = v; o.data[i + 1] = v * 0.985; o.data[i + 2] = v * 0.95; o.data[i + 3] = y > rasgo[x] ? 0 : 255; }
  g.putImageData(o, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
