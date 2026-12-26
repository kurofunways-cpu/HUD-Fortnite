// Personagens realistas (selva e ruínas): um esqueleto, roupa com cor trocável, movimentos misturados conforme a corrida, o pulo e a defesa.
import * as T from 'three';
import { tex } from './world.js';
import { suave } from './world.js';
import { Pano, Mola, capricho, molda, porCima } from './pano.js';
import { loadArmas, peca } from './armas.js';
import { abrePacote } from './pacote.js';
import { caminho, TEMPO } from './fim.js';
import { corpoVolta } from './cenas.js';
import { uniformes, GLSL, rosto } from './morte.js';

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
  g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(BIN, p.j, p.n * 4), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(BIN, p.w, p.n * 4), 4, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(BIN, p.i, p.t), 1)); const l = new T.BufferGeometry(); for (const a in g.attributes) l.setAttribute(a, g.attributes[a]); l.setIndex(new T.BufferAttribute(new Uint16Array(BIN, p.i2, p.t2), 1)); g.userData.longe = l; tecido(k, g); l.setAttribute('aR', g.attributes.aR); return geos[k] = g; // longe: os mesmos pontos com um quinto dos triângulos
}
/** Onde a roupa é solta: para cada ponto do corpo, para que lado o tecido abre e o quanto (camisa, mangas e calça; pele, couro e metal ficam firmes). */
function tecido(k, g) {
  const P = g.attributes.position, U = g.attributes.uv, J = g.attributes.skinIndex, W = g.attributes.skinWeight, n = P.count, o = new Float32Array(n * 4), O = G.pessoas[k].ossos, im = tex('tinta_' + k, { srgb: false, repeat: false, flip: true }).image, c = document.createElement('canvas'), w = c.width = 512, h = c.height = 256, x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h); const D = x.getImageData(0, 0, w, h).data, eixo = { }, liga = (a, b) => { eixo[a] = [O[a], O[b]]; }, grupos = new Map();
  for (const l of ['l', 'r']) { liga(B('upperarm_' + l), B('lowerarm_' + l)); liga(B('thigh_' + l), B('calf_' + l)); } for (const i of [0, 1, 2, 3]) eixo[i] = [[0, O[0][1] - 0.1, O[0][2]], [0, O[4][1], O[0][2] + 0.02]];
  for (let i = 0; i < n; i++) {
    let b = 0, m = -1; for (let q = 0; q < 4; q++) { const v = W.getComponent(i, q); if (v > m) { m = v; b = J.getComponent(i, q); } } const e = eixo[b]; if (!e) continue; const p = [P.getX(i), P.getY(i), P.getZ(i)], px = (Math.min(h - 1, Math.max(0, Math.floor((1 - U.getY(i)) * h))) * w + Math.min(w - 1, Math.max(0, Math.floor(U.getX(i) * w)))) * 4, r = D[px] / 255, pele = D[px + 1] / 255, ferro = D[px + 2] / 255;
    const u = [0, 1, 2].map(q => e[1][q] - e[0][q]), a = Math.max(0, Math.min(1, u.reduce((s, v, q) => s + v * (p[q] - e[0][q]), 0) / u.reduce((s, v) => s + v * v, 0))), d = p.map((v, q) => v - e[0][q] - u[q] * a), l = Math.hypot(...d) || 1, perna = b >= 14, braco = b >= 7 && b < 14; // braço: solto perto do punho da manga; tronco: solto na barriga e na barra; coxa: no meio
    const s = perna ? (r > 0.4 ? 1 : pele > 0.3 || ferro > 0.3 ? 0 : 0.7) * Math.sin(Math.PI * Math.min(1, a * 1.05)) : r * (1 - ferro) * (braco ? 0.25 + 0.75 * a : a > 0.72 ? Math.max(0, (1 - a) / 0.28) * 0.7 : 1); o.set([d[0] / l, d[1] / l, d[2] / l, s], i * 4); const kk = p.map(v => Math.round(v * 5000)).join(); (grupos.get(kk) || grupos.set(kk, []).get(kk)).push(i);
  }
  for (const L of grupos.values()) if (L.length > 1) { const m = [0, 1, 2, 3].map(q => q === 3 ? Math.min(...L.map(i => o[i * 4 + 3])) : L.reduce((s, i) => s + o[i * 4 + q], 0) / L.length); for (const i of L) o.set(m, i * 4); } // pontos no mesmo lugar andam juntos: a roupa não abre na costura
  g.setAttribute('aR', new T.BufferAttribute(o, 4));
}
/** O mesmo corpo com as mãos abertas em garra (arte/garra.py), para quem voltou da cova. */
function garraGeo(k) {
  if (geos[k + '_g']) return geos[k + '_g']; const p = G.pessoas[k], a = bodyGeo(k), P = a.attributes.position.array.slice(), N = a.attributes.normal.array.slice(), I = new Float32Array(BIN, p.gi, p.ng), D = new Float32Array(BIN, p.gd, p.ng * 3), M = new Int8Array(BIN, p.gn, p.ng * 3);
  for (let i = 0; i < p.ng; i++) { const q = Math.round(I[i]); for (let c = 0; c < 3; c++) { P[q * 3 + c] += D[i * 3 + c]; N[q * 4 + c] = M[i * 3 + c]; } } const g = new T.BufferGeometry(), l = new T.BufferGeometry(); for (const n in a.attributes) { const v = n === 'position' ? new T.BufferAttribute(P, 3) : n === 'normal' ? new T.BufferAttribute(N, 4, true) : a.attributes[n]; g.setAttribute(n, v); l.setAttribute(n, v); } g.setIndex(a.index); l.setIndex(a.userData.longe.index); g.userData.longe = l; return geos[k + '_g'] = g;
}
/** Roupa e pele com a cor escolhida, sem trocar de textura. */
function bodyMat(k, shirt, skin) {
  const s = shared['t' + k] || (shared['t' + k] = { map: tex('pele_' + k, { repeat: false, flip: true }), normalMap: tex('relevo_' + k, { srgb: false, repeat: false, flip: true }), tinta: tex('tinta_' + k, { srgb: false, repeat: false, flip: true }) });
  const m = new T.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughness: 0.86, metalness: 0 }); m.normalScale.set(0.9, 0.9); m.userData = { uCamisa: { value: new T.Color(shirt) }, uPele: { value: new T.Color(...skin) }, uZumbi: { value: 0 }, uLuz: { value: 0 } };
  Object.assign(m.userData, { uRopa: { value: new T.Vector4(0, 0, 0, 0) }, uRopaT: { value: Math.random() * 40 } }, uniformes(k));
  m.onBeforeCompile = sh => { sh.uniforms.uTinta = { value: s.tinta }; Object.assign(sh.uniforms, m.userData); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aR; uniform vec4 uRopa; uniform float uRopaT; float rH; vec3 rG;\n' + GLSL.vCab).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
    { const vec3 k1 = vec3(21., -34., 17.), k2 = vec3(-43., -19., 38.); float a = dot(position, k1) + uRopaT, b = dot(position, k2) - uRopaT * 1.37, f = uRopa.w * aR.w; rH = f * (.55 + .33 * sin(a) + .22 * sin(b)); rG = f * (.33 * cos(a) * k1 + .22 * cos(b) * k2); objectNormal = normalize(objectNormal - (rG - objectNormal * dot(rG, objectNormal)) * .8); }`).replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += aR.xyz * rH + uRopa.xyz * aR.w;\n' + GLSL.vCorpo); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uTinta; uniform vec3 uCamisa, uPele; uniform float uZumbi, uLuz; float mancha(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)), dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }\n' + GLSL.fCab).replace('#include <map_fragment>', '#include <map_fragment>\n vec4 tk = texture2D(uTinta, vMapUv); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.9 * uCamisa, tk.r); diffuseColor.rgb *= mix(vec3(1.0), uPele, tk.g);\n' + GLSL.fCorpo + '\n if (uZumbi > 0.0) { float lu = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)), te = mancha(vMapUv * vec2(26.0, 14.0)) * 0.6 + mancha(vMapUv * vec2(90.0, 50.0)) * 0.4; vec3 mo = mix(mix(diffuseColor.rgb, vec3(lu), 0.45) * 0.62, vec3(lu) * vec3(0.66, 0.80, 0.52) + vec3(0.02, 0.03, 0.01), tk.g); mo = mix(mo, vec3(0.055, 0.036, 0.022), smoothstep(0.46, 0.70, te) * 0.85); diffuseColor.rgb = mix(diffuseColor.rgb, mo, uZumbi); }').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n if (uLuz > 0.001) { vec2 q = vMapUv * vec2(46.0, 25.0); q += vec2(mancha(q * 1.7), mancha(q * 1.7 + 5.0)) * 0.5; float a = mancha(q) * 0.62 + mancha(q * 2.6 + 7.0) * 0.38, b = mancha(q * 0.55 + 3.0), veio = 1.0 - smoothstep(0.0, 0.030 + 0.014 * min(uLuz, 2.5), abs(a - 0.5)), aura = 1.0 - smoothstep(0.0, 0.13, abs(a - 0.5)); veio *= smoothstep(0.74 - 0.26 * uLuz, 0.82 - 0.22 * uLuz, b + 0.12); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.62, 0.16), veio * 0.8); totalEmissiveRadiance += vec3(1.0, 0.52, 0.10) * (veio * 1.7 + aura * 0.20 * max(uLuz - 0.6, 0.0)) * uLuz; }`).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = tk.b * 0.9; roughnessFactor = mix(roughnessFactor, 0.40, tk.b);'); };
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
/** Personagens que dá para escolher em cada estilo. */
export const QUANTOS = 6, nomeSkin = k => LOOKS[k % LOOKS.length].name || 'Classic';

// ---------- mistura de movimentos
function sample(c, t, out) { // t em segundos
  const f = c.laco ? ((t * c.fps) % (c.n - 1) + (c.n - 1)) % (c.n - 1) : Math.min(c.n - 1.001, Math.max(0, t * c.fps)), i = Math.floor(f), k = f - i, a = i * NB * 4, b = a + NB * 4, S = c.Q;
  for (let j = 0; j < NB * 4; j++) out[j] = (S[a + j] * (1 - k) + S[b + j] * k) / 32767; const D = c.D; out.dx = D[i * 3] * (1 - k) + D[i * 3 + 3] * k; out.dy = D[i * 3 + 1] * (1 - k) + D[i * 3 + 4] * k; out.dz = D[i * 3 + 2] * (1 - k) + D[i * 3 + 5] * k; return out;
}
const QS = new T.Quaternion(), ES3 = new T.Euler();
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

/** Onde a animação da cova está em cada instante: a primeira mão sai de repente e fica tateando; depois a outra; o corpo vem aos trancos. */
export function tempoCova(n) { const P = [[0, 0], [1.45, 0.02], [1.62, 0.20], [2.55, 0.25], [2.72, 0.47], [3.35, 0.60], [3.75, 0.86], [4.05, 0.92], [4.55, 1.32], [4.80, 1.38], [5.35, 1.80], [5.50, 1.84], [6.10, 2.24], [9, 2.26]]; let i = 0; while (i < P.length - 2 && P[i + 1][0] < n) i++; const [a, u] = P[i], [b, v] = P[i + 1], k = Math.min(1, Math.max(0, (n - a) / (b - a))), e = k * k * (3 - 2 * k); return u + (v - u) * e + (n > 1.62 && n < 3.4 ? 0.022 * Math.sin(n * 13) * Math.sin(n * 5) : 0); }

const V1 = new T.Vector3(), V2 = new T.Vector3(), V3 = new T.Vector3(), G1 = new T.Quaternion(), G2 = new T.Quaternion(), G3 = new T.Quaternion();
export class Person {
  /** i: quem é (nome, passo); skin: qual personagem veste, se não for o de sempre. */
  constructor(i, shirt, weapon, skin = i) {
    M = M || { esc: mask({ esq: 0.9, tronco: 0.25 }), alto: mask({ esq: 1, dir: 0.75, tronco: 0.85, neck_01: 0.4, Head: 0.4 }), dir: mask({ dir: 0.95, esq: 0.35, tronco: 0.35 }), tudo: mask({ dir: 1, esq: 0.9, tronco: 1, neck_01: 0.5, Head: 0.4 }), duas: mask({ dir: 0.95, esq: 0.95, tronco: 0.45 }), mira: mask({ dir: 1, esq: 1, tronco: 0.95, neck_01: 0.6, Head: 0.6 }) };
    this.molas = []; const L = this.look = LOOKS[skin % LOOKS.length], P = G.pessoas[L.k], root = this.root = new T.Group(); this.skin = skin % LOOKS.length; this.color = shirt || LOOKS[i % LOOKS.length].shirt || ES.camisas[0];
    this.mat = bodyMat(L.k, this.color, L.skin); this.bones = G.ossos.map((n, j) => { const b = new T.Bone(), p = G.pai[j]; b.position.fromArray(P.ossos[j]); if (p >= 0) b.position.sub(new T.Vector3(...P.ossos[p])); return b; }); G.pai.forEach((p, j) => { if (p >= 0) this.bones[p].add(this.bones[j]); });
    const mesh = this.mesh = new T.SkinnedMesh(bodyGeo(L.k), this.mat); mesh.add(this.bones[0]); mesh.frustumCulled = false; root.add(mesh); root.updateMatrixWorld(true);
    mesh.bind(new T.Skeleton(this.bones, P.ossos.map(o => new T.Matrix4().makeTranslation(-o[0], -o[1], -o[2])))); this.hip = new T.Vector3(...P.ossos[0]); this.k = this.hip.y / G.bacia;
    this.hairC = new T.Color(L.hair).multiplyScalar(2.4); const hair = this.hair = new T.MeshStandardMaterial({ vertexColors: true, color: this.hairC, roughness: 0.62 }), gear = this.gear = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: T.DoubleSide }); this.sv = 9;
    for (const w of L.wear) { const m = rigid(w, /elmo/.test(w) ? metalMat('#9a9690', 0.36) : /chapeu|mochila/.test(w) ? gear : hair); m.userData.peca = w; this.bones[G.pecas[w].osso].add(m); m.castShadow = /chapeu|mochila|elmo/.test(w); if (/chapeu|mochila/.test(w)) this.molas.push(new Mola(m, w === 'mochila' ? 0.62 : 0.30, w === 'mochila' ? 120 : 210, w === 'mochila' ? 7 : 11)); }
    this.veste(L.k);
    this.slot = new T.Group(); this.bones[B('hand_l')].add(this.slot); this.mao = new T.Group(); this.bones[B('hand_r')].add(this.mao); this.setArma(weapon || { tipo: L.arma[0], mod: L.arma[1] }); mesh.castShadow = true;
    // o escudo fica preso no antebraço; na hora da defesa ele cresce um pouco e vai à frente
    this.slot.position.set(-0.10, 0.07, 0); this.slot.rotation.x = -Math.PI / 2; this.pose = new Pose(); this.ph = i * 0.37; this.dir = 0; this.sp = 0; this.air = 0; this.gu = 0; this.hit = 0; this.t = i * 1.7; this.bt = 9; this.last = 0; this.dt = 0; this.vez = 0; this.rt = 9;
  }
  setArma(a) { if (this.arma && this.arma.tipo === a.tipo && this.arma.mod === a.mod) return; this.arma = { tipo: a.tipo, mod: a.mod }; this.slot.clear(); this.mao.clear(); this.peca = arma(a); this.peca.castShadow = true; (a.tipo === 'escudo' ? this.slot : this.mao).add(this.peca); }
  /** De longe, o corpo é desenhado com menos triângulos. */
  detalhe(d) { const g = this.morto ? garraGeo(this.look.k) : bodyGeo(this.look.k), m = capricho.v ? 9 : 13, l = d > (this.mesh.geometry === g ? m : m - 1.5) ? g.userData.longe : g; if (this.mesh.geometry !== l) this.mesh.geometry = l; }
  setShirt(c) { this.color = c; this.mat.userData.uCamisa.value.set(c); this.corPano(); }
  /** Panos soltos: capa e faixa da cintura nas ruínas; lenço no pescoço e pano na cintura na selva. */
  veste(k) {
    const f = k === 'f' ? 0.88 : 1, col = B('spine_03'), bac = this.bones[B('pelvis')], cost = this.bones[col], pesc = this.bones[B('neck_01')]; this.panos = []; const mat = (map, rasga) => porCima(new T.MeshStandardMaterial({ map, roughness: 0.95, metalness: 0, side: T.DoubleSide, alphaTest: rasga ? 0.5 : 0 })), junta = (o, m) => { const p = new Pano({ ...o, mat: m }); p.tom = o.tom || 1; this.panos.push(p); this.root.add(p.mesh); return p; };
    if (ES.id === 'ruinas') {
      const m = mat(shared.pano || (shared.pano = pano()), true), m2 = mat(shared.faixa || (shared.faixa = pano(0.72)), true); this.panoMat = [[m, 1.08], [m2, 0.62]];
      junta({ osso: cost, nx: 12, ny: 12, comp: 1.16 * f, prega: 0.034, meia: v => (0.20 + 0.17 * Math.min(1, v * 2.0) ** 0.7 + 0.06 * v) * f, topo: u => [u * 0.20 * f, (0.168 - 0.050 * u * u) * f, (-0.172 + 0.125 * u * u + 0.010 * Math.cos(u * 11.5)) * f] }, m);
      junta({ osso: bac, nx: 3, ny: 7, comp: 0.56 * f, fora: 1, meia: v => 0.085 + 0.025 * v, topo: u => [u * 0.085, 0.035, (0.150 - 0.012 * u * u) * f] }, m2);
    } else {
      const m = mat(shared.lenco || (shared.lenco = pano(0.9, true)), true), m2 = mat(shared.faixa || (shared.faixa = pano(0.72)), true); const m3 = mat(shared.faixa, true); this.panoMat = [[m, 1.0], [m2, 0.7], [m3, 1.0, '#a8895c']]; const lado = k === 'f' ? 1 : -1;
      // com mochila, são as fitas do rolo de dormir; sem ela, as pontas do lenço no pescoço
      const moch = this.look.wear.includes('mochila'); for (const s of [-1, 1]) junta(moch ? { osso: cost, nx: 2, ny: 9, comp: s > 0 ? 0.50 : 0.42, peso: 0.7, meia: v => 0.016 + 0.006 * v, topo: u => [s * 0.225 + u * 0.004, 0.13, -0.345 + u * 0.012] } : { osso: pesc, nx: 2, ny: 9, comp: (s > 0 ? 0.50 : 0.40) * f, peso: 0.7, meia: v => 0.034 + 0.045 * v, topo: u => [s * 0.040 + u * 0.034, 0.012, -0.095 * f] }, moch ? m3 : m);
      junta({ osso: bac, nx: 5, ny: 7, comp: 0.50 * f, prega: 0.012, meia: v => 0.075 + 0.055 * v, topo: u => [lado * (0.158 + 0.012 * u * u) * f, 0.03, u * 0.085], fora: 0, lado }, m2);
    }
    this.corPano(); this.va = new T.Vector3(); this.v0 = new T.Vector3(); this.molde(k); this.ph0 = Math.random() * 9;
  }
  /** Em que os panos esbarram: o corpo medido e, se houver, a mochila. */
  molde(k) { const M = shared['mo' + k] || (shared['mo' + k] = molda(bodyGeo(k), G.pessoas[k].ossos, B)), L = [M.costas, M.frente]; if (this.look.wear.includes('mochila')) L[0] = [...M.costas, ...[-0.07, 0.07].map(x => ({ osso: B('spine_03'), a: [x, 0.02, -0.235], b: [x, -0.24, -0.225], ra: 0.115, rb: 0.115, tronco: 0 }))]; this.moldes = L; this.corpos = L.map(l => l.map(c => Float32Array.of(0, 0, 0, 0, 0, 0, c.ra, c.rb, c.tronco, c.fino || 0))); }
  molda() { for (let l = 0; l < 2; l++) { const L = this.moldes[l], O = this.corpos[l]; for (let i = 0; i < L.length; i++) { const e = this.bones[L[i].osso].matrixWorld.elements, o = O[i], { a, b } = L[i]; for (let k = 0; k < 3; k++) { o[k] = e[k] * a[0] + e[4 + k] * a[1] + e[8 + k] * a[2] + e[12 + k]; o[3 + k] = e[k] * b[0] + e[4 + k] * b[1] + e[8 + k] * b[2] + e[12 + k]; } } } }
  corPano() { if (!this.panoMat) return; const c = shared.cc || (shared.cc = new T.Color()); for (const [m, k, fixa] of this.panoMat) { c.set(fixa || this.color); m.userData.cor = (m.userData.cor || new T.Color()).copy(c).multiplyScalar(k); m.color.copy(m.userData.cor).multiplyScalar(this.sv > 1 ? 1 : this.sv || 1); } }
  /** Física dos panos e do que vai pendurado. longe: distância até a câmera. */
  fisica(p, dt, t, longe) {
    if (!this.root.visible || dt <= 0) return; this.root.updateMatrixWorld(true);
    // aceleração do corpo, no sentido dele, para a mochila e o chapéu
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw), k = 1 - Math.exp(-dt * 22); this.va.set((p.vx - this.v0.x) / dt, (p.vy - this.v0.y) / dt, (p.vz - this.v0.z) / dt); this.v0.set(p.vx, p.ground ? 0 : p.vy, p.vz); this.ac = this.ac || [0, 0, 0]; const L = v => Math.max(-90, Math.min(90, v)); this.ac[0] += (L(this.va.x * c - this.va.z * s) - this.ac[0]) * k; this.ac[1] += (L(this.va.y) - this.ac[1]) * k; this.ac[2] += (L(this.va.x * s + this.va.z * c) - this.ac[2]) * k; const passo = Math.sin(this.ph * 12.57) * 26 * this.sp; for (const m of this.molas) m.update(dt, this.ac[0], this.ac[1] + passo, this.ac[2]);
    { // camisa, mangas e calça: atrasam no arranque, abrem com o vento e tremem na pancada
      const R = this.rp || (this.rp = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, w: 0.003, b: 0 }), h = Math.min(dt, 0.03), A = this.ac, u = this.mat.userData, v = Math.hypot(p.vx, p.vz), cai = p.ground ? 0 : Math.min(1, Math.abs(p.vy) / 9); for (const [e, a, g] of [['x', A[0], 0.075], ['y', A[1], 0.045], ['z', A[2], 0.075]]) { const q = 'v' + e; R[q] += (-R[e] * 210 - R[q] * 13 - a * g) * h; R[e] += R[q] * h; R[e] = Math.max(-0.020, Math.min(0.020, R[e])); }
      if (p.swing > 0.24 || this.hit > 0.5) R.b = 1; R.b *= Math.exp(-dt * 5); const w = 0.0028 + 0.0095 * Math.min(1, v / 9) + 0.011 * cai + 0.009 * R.b; R.w += (w - R.w) * (1 - Math.exp(-dt * 9)); u.uRopa.value.set(R.x, R.y, R.z, R.w); u.uRopaT.value += dt * (2.2 + 11 * Math.min(1, v / 9) + 13 * cai + 9 * R.b); }
    if (longe > 34) { for (const q of this.panos) q.novo = true; if (longe > 60) return; }
this.molda(); { // quanto do movimento do corpo o pano acompanha: o balanço nunca passa do que um pano de verdade aguenta
      const g = this.root, x = g.position.x, y = g.position.y, z = g.position.z, u = this.ur || (this.ur = [x, y, z, p.yaw]), dx = x - u[0], dy = y - u[1], dz = z - u[2], dg = Math.atan2(Math.sin(p.yaw - u[3]), Math.cos(p.yaw - u[3])), v = Math.hypot(dx, dz) / dt, sv = 1 - Math.min(1, 4.4 / Math.max(v, 0.01)), sy = 1 - Math.min(1, 2.3 / Math.max(Math.abs(dy) / dt, 0.01)); u[0] = x; u[1] = y; u[2] = z; u[3] = p.yaw; if (Math.hypot(dx, dy, dz) < 2) for (const q of this.panos) q.leva(dx * sv, dy * sy, dz * sv, dg * 0.75, x, z); }
    { // a linha do corpo, do pescoço à bacia, e para onde ele olha: capa e lenço ficam atrás dela
      const b = this.bones[0].matrixWorld.elements, s = this.bones[B('neck_01')].matrixWorld.elements, l = Math.hypot(b[8], b[10]), A = b[5] > 0.45 && l > 0.3 ? this.at || (this.at = new Float32Array(9)) : null; if (A) { A[0] = s[12]; A[1] = s[13]; A[2] = s[14]; A[3] = b[12]; A[4] = b[13]; A[5] = b[14]; A[6] = b[8] / l; A[7] = b[10] / l; A[8] = 0.0; } for (const q of this.panos) q.at = q.fora < 0 && !q.lado ? A : null; }
    const raj = 0.6 + 0.4 * Math.sin(t * 0.37) + 0.25 * Math.sin(t * 1.13 + 2), V = ES.vento || [1.2, 0.1, 0.8], w = this.vv || (this.vv = [0, 0, 0]); for (let i = 0; i < 3; i++) w[i] = V[i] * raj; for (const q of this.panos) if (q.mesh.visible) q.update(dt, this.corpos[q.fora > 0 || q.lado ? 1 : 0], w, t, longe < [15, 8, 7][capricho.v], (p.piso || 0) + 0.03);
  }
  /** Bateu na bola: a arma de fogo dispara na hora, os outros golpes chegam ao ponto certo. */
  acerta() { if (this.arma.tipo === 'fogo') { this.bt = Math.max(this.bt, 0.09); this.rt = 0; } else if (this.arma.tipo === 'espada') this.bt = Math.max(this.bt, 0.07); }
  /** Boca do cano ou ponta da lâmina, no mundo. */
  ponta(out) { this.root.updateMatrixWorld(true); return out.copy(this.peca.userData.ponta || out.set(0, 0, 0.1)).applyMatrix4(this.peca.matrixWorld); }
  hurt() { this.hit = 0.55; }
  cabeca(o) { this.root.updateMatrixWorld(true); return o.set(0, 0.09, 0.05).applyMatrix4(this.bones[B('Head')].matrixWorld); }
  /** Devolve a memória de vídeo quando a partida acaba. */
  dispose() { this.mesh.skeleton.dispose(); for (const m of [this.mat, this.hair, this.gear, ...(this.oM ? [this.oM, this.oH] : []), ...this.panoMat.map(q => q[0])]) m.dispose(); for (const q of this.panos) q.dispose(); }
  /** 0 = na sombra da mata, 1 = em pleno sol. */
  setShade(k) { const z = this.morto && !this.vivo ? 0.6 : 1; if (z !== this.sz) { this.sz = z; this.sv = -1; } const v = ES.sombra + (1 - ES.sombra) * k; if (Math.abs(v - this.sv) < 0.004) return; this.sv = v; this.mat.color.setScalar(v); this.hair.color.copy(this.hairC).multiplyScalar(v * z); this.gear.color.setScalar(v * z); for (const [m] of this.panoMat) m.color.copy(m.userData.cor).multiplyScalar(v * z); }

  update(p, dt, t, mood) {
    const g = this.root, c = G.clipes, v = Math.hypot(p.vx, p.vz); g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw; g.visible = p.alive || !!this.vai || !!this.boneco || p.gone < 2.4; this.t += dt; const P = this.pose.clear(); if (this.caraT !== undefined) rosto(this, p.alive, dt);
    if (!p.alive) { this.dt += dt; if (this.morte && this.morte.corpo(this, p, dt)) return; P.add(c.morre, this.dt * 1.45, 1); this.apply(P, 1); if (p.gone > 1.05) g.position.y -= (p.gone - 1.05) ** 1.4 * 0.85; return; } // a terra engole o corpo
    this.dt = 0; this.boneco = this.vai = null; this.raro = false; if (p.passeia) { this.zumbi(p, dt, v, P); return; }
    // corrida: o lado para onde anda em relação ao lado para onde olha escolhe entre oito passadas
    const run = Math.min(1, v / 5.5); this.sp += (run - this.sp) * (1 - Math.exp(-dt * 12)); if (v > 0.6) { const a = Math.atan2(p.vx, p.vz) - p.yaw; let d = Math.atan2(Math.sin(a - this.dir), Math.cos(a - this.dir)); this.dir += d * (1 - Math.exp(-dt * 14)); }
    this.ph += dt * (0.55 + v * 0.155) * 1.36 * (v > 0.4 ? 1 : 0.6); const cyc = this.ph;
    this.ft = mood === 'festa' ? (this.ft || 0) + dt : 0; P.add(mood === 'festa' ? c.festa : mood === 'calmo' ? c.olha : c.parado, mood === 'festa' ? this.ft % c.festa.dur : this.t, Math.max(0.001, 1 - this.sp));
    if (this.sp > 0.01) { const s = ((-this.dir / (Math.PI / 4)) % 8 + 8) % 8, i = Math.floor(s) % 8, k = s - Math.floor(s), front = Math.max(0, Math.cos(this.dir)) ** 6 * Math.min(1, Math.max(0, (v - 6) / 3)), w = this.sp * (1 - front * 0.75); const A = c[DIR[i]], C = c[DIR[(i + 1) % 8]]; P.add(A, cyc * A.dur, w * (1 - k)); P.add(C, cyc * C.dur, w * k); P.add(c.corre, cyc * c.corre.dur, this.sp * front * 0.75); }
    // pulo
    this.air += ((p.ground ? 0 : 1) - this.air) * (1 - Math.exp(-dt * (p.ground ? 15 : 24))); if (this.air > 0.01) { const q = P.w; P.w = 1; P.add(p.vy > 2 ? c.pula : c.ar, p.vy > 2 ? 0.55 : this.t, this.air / Math.max(0.02, 1 - this.air)); P.w = q; }
    // a arma sempre à mão, e o golpe de defesa por cima
    const on = p.block > 0 || p.swing > 0, tipo = this.arma.tipo; { // apertando sem parar: cada toque é um golpe novo, cada vez mais rápido, mesmo que a defesa ainda esteja valendo
      const L = p.toques, n = L ? L.length : 0, u = n ? L[n - 1] : -1; let tap = n > 0 && u !== this.ulT; if (n) this.ulT = u; if (p.remoto && p.cpsRede > 2) { this.rc = (this.rc || 0) + dt * Math.min(12, p.cpsRede); if (this.rc >= 1) { this.rc %= 1; tap = true; } } this.rap = (this.rap || 0) * Math.exp(-dt / 0.5) + (tap ? 1 : 0); const f = Math.min(1, Math.max(0, (this.rap * 2 - 3.4) / 4)); this.fu = (this.fu || 0) + (f - (this.fu || 0)) * (1 - Math.exp(-dt * (f > (this.fu || 0) ? 14 : 5)));
      this.risca = false; if (on && !this.on) { this.bt = 0; this.vez++; } else if (tap && this.bt > 0.085) { this.bt = 0; this.vez++; this.risca = true; } } const fu = this.fu; this.on = on || fu > 0.15; this.bt += dt; this.rt += dt; const bt = this.bt * (1 + 0.9 * fu); this.gu += ((this.on ? 1 : 0) - this.gu) * (1 - Math.exp(-dt * (on ? 45 : 10)));
    const calma = mood === 'calmo'; if (this.furia) P.over([c.soco1, c.soco2][Math.floor(this.t * 9) % 2], 0.12 + (this.t * 9 % 1) * 0.3, 0.45, M.alto); // rebatendo rápido demais: o corpo todo entra no ritmo
    if (tipo === 'escudo') { if (mood !== 'festa') P.over(c.guarda, this.t, mood === 'mostra' ? 1 : 0.55 + this.sp * 0.25, M.esc); P.over(c.bate, 0.10 + bt * 1.35, bt < 0.5 ? Math.min(1, bt / 0.05) * Math.min(1, (0.5 - bt) / 0.2) : 0, M.alto); }
    else if (tipo === 'espada') { if (mood !== 'festa') P.over(c.eparado, vaivem(this.t, c.eparado.dur), calma ? 0.55 : mood === 'mostra' ? 1 : 0.9 - this.sp * 0.25, M.dir); const G2 = GOLPE[this.vez % 3], A = c[G2[0]]; P.over(A, G2[1] + bt * G2[2], bt < 0.5 ? Math.min(1, bt / 0.035) * Math.min(1, (0.5 - bt) / 0.18) : 0, M.tudo); }
    else { const mi = bt < 0.55 ? Math.min(1, bt / 0.04) * Math.min(1, (0.55 - bt) / 0.18) : 0; if (mood !== 'festa') P.over(c.tparado, vaivem(this.t, c.tparado.dur), (calma ? 0.8 : mood === 'mostra' ? 1 : 0.95 - this.sp * 0.2), M.duas); P.over(c.tmira, 0.1, mood === 'mostra' ? 0 : mi, M.mira); if (this.rt < 0.5) P.over(c.tiro, 0.02 + this.rt, Math.min(1, (0.5 - this.rt) / 0.15), M.mira); }
    if (this.hit > 0) { this.hit -= dt; const q = P.w; P.w = 1; P.add(c.tomba, (0.55 - this.hit) * 1.15, Math.min(1, this.hit / 0.18) * 3); P.w = q; }
    this.apply(P, 1); if (fu > 0.02) { // o corpo inteiro vai junto: gira o tronco de um lado para o outro e se joga para a frente
      const b = this.bones, s = this.vez % 2 ? 1 : -1, h = Math.exp(-this.bt * 7) * fu, gira = (o, x, y, z = 0) => o.quaternion.multiply(QS.setFromEuler(ES3.set(x, y, z))); gira(b[0], 0.05 * fu, s * 0.16 * h); gira(b[1], 0.10 * fu, s * 0.24 * h); gira(b[2], 0.06 * fu, s * 0.24 * h, s * 0.08 * h); gira(b[3], 0.02 * fu, s * 0.20 * h); gira(b[4], -0.10 * fu, -s * 0.30 * h); gira(b[5], -0.06 * fu, -s * 0.22 * h); b[0].position.z += 0.07 * h; if (tipo === 'fogo') { gira(b[3], -0.16 * h, 0); } }
    this.salto(p, dt, v); this.slot.scale.setScalar(1.12 + this.gu * 0.38); if (tipo !== 'escudo') this.mao.scale.setScalar(tipo === 'fogo' ? 1.25 + this.gu * 0.15 : 1.05 + this.gu * 0.12); if (p.dash > 0) this.bones[0].rotation.x += 0.35 * Math.cos(this.dir);
  }
  /** O pulo, por cima do movimento de base: estica para subir, encolhe as pernas no alto, abre para cair e dobra os joelhos ao pousar.
   *  É só desenho: altura, tempo no ar e a hora em que o pulo sai continuam os das regras. */
  salto(p, dt, v) {
    const S = this.sa || (this.sa = { t: 9, c: 0, vc: 0, vy: 0, chao: true, w: 0, lado: 1 }), b = this.bones, G3x = (o, x, y = 0, z = 0) => o.quaternion.multiply(QS.setFromEuler(ES3.set(x, y, z))); if (dt > 0) {
      S.t += dt; if (S.chao && !p.ground) { S.t = 0; S.lado = Math.sin(this.ph * 6.283) > 0 ? 1 : -1; S.vc = Math.min(S.vc, 0); } if (!S.chao && p.ground) S.vc += Math.min(1.25, Math.max(0.35, -S.vy / 10.5)) * (v > 5 ? 1.7 : 2.7); S.chao = p.ground; if (!p.ground) S.vy = p.vy; // a força da queda vira o tanto que ele agacha
      S.vc += (-S.c * 190 - S.vc * 21) * Math.min(dt, 0.03); S.c = Math.max(-0.02, Math.min(0.24, S.c + S.vc * Math.min(dt, 0.03))); }
    const alvo = p.ground ? 0 : 1; S.w += (alvo - S.w) * (1 - Math.exp(-dt * (alvo ? 30 : 17))); const w = S.w, k = S.vy / 12.2, H2 = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); }, tl = B('thigh_l');
    if (w > 0.01) {
      const sobe = H2(0.42, 0.95, k), desce = H2(-0.30, -0.92, k), alto = Math.max(0, 1 - sobe - desce), corre = Math.min(1, v / 7), L = S.lado;
      for (const [i, frente] of [[tl, L > 0], [tl + 4, L < 0]]) { // perna da frente e de trás: [subindo, no alto, caindo]
        const m = (A, C) => sobe * A[0] + alto * A[1] + desce * A[2] + corre * (sobe * C[0] + alto * C[1] + desce * C[2]), cx = frente ? m([0.02, -1.22, -0.42], [-0.72, -0.05, -0.28]) : m([0.20, -0.62, -0.16], [0.30, 0.62, 0.22]), jo = frente ? m([0.10, 1.62, 0.52], [0.85, -0.15, -0.10]) : m([0.28, 1.45, 0.34], [0.40, -0.25, 0.42]), pe = m([0.62, 0.42, -0.10], [-0.10, 0, 0]);
        const sp = i === tl ? 0.05 + 0.05 * alto : -0.05 - 0.05 * alto; for (const [o, x, z] of [[b[i], cx, sp], [b[i + 1], jo, 0], [b[i + 2], pe, 0]]) o.quaternion.slerp(QS.setFromEuler(ES3.set(x, 0, z)), w); }
      G3x(b[1], w * (-0.10 * sobe + 0.20 * alto + 0.10 * desce)); G3x(b[2], w * (-0.08 * sobe + 0.16 * alto + 0.06 * desce)); G3x(b[5], w * (-0.10 * sobe - 0.12 * alto + 0.16 * desce)); // o tronco estica, fecha e a cabeça procura o chão
      const abre = w * (0.20 * sobe + 0.10 * alto + 0.34 * desce), tipo = this.arma.tipo; for (const [i, s, solto] of [[B('upperarm_l'), 1, tipo !== 'escudo'], [B('upperarm_r'), -1, tipo === 'escudo']]) { const f = solto ? 1.25 : 0.45; b[i].quaternion.premultiply(QS.setFromEuler(ES3.set(-w * f * (0.55 * sobe - 0.10 * alto - 0.10 * desce), 0, s * abre * f))); } // os braços puxam para cima e abrem para equilibrar
      b[0].position.y += w * alto * 0.05 * this.k;
    }
    const c = Math.max(S.c, p.ground ? 0.07 * (this.fu || 0) : 0) * (1 - 0.35 * Math.min(1, v / 9)); if (Math.abs(c) > 0.002) { // agacha sem tirar o pé do chão: a coxa sobe, o joelho dobra e o pé compensa
      const d = Math.max(0, c) * (1 - w), a = Math.sqrt(2 * d / (0.43 * 1.93)); b[0].position.y -= d * this.k; for (const i of [tl, tl + 4]) { G3x(b[i], -a); G3x(b[i + 1], a * 1.93); G3x(b[i + 2], -a * 0.93); } G3x(b[1], a * 0.34); G3x(b[3], a * 0.22); G3x(b[5], -a * 0.30); for (const [i, s] of [[B('upperarm_l'), 1], [B('upperarm_r'), -1]]) b[i].quaternion.premultiply(QS.setFromEuler(ES3.set(a * 0.18, 0, s * a * 0.26))); }
  }
  osso(n) { return this.bones[B(n)]; }
  /** Morto-vivo: sai da cova, anda torto, escala e nada. As armas ficaram na arena. */
  zumbi(p, dt, v, P) {
    const c = G.clipes, m = p.modo, viv = p.papel === 1, R = this.root; this.vivo = viv; R.rotation.order = 'YXZ'; R.rotation.x = R.rotation.z = 0; if (!this.morto) { this.morto = true; this.hit = 0; const mo = this.look.wear.includes('mochila'); for (const b of this.bones) for (const o of b.children) if (/chapeu|mochila/.test(o.userData.peca || '')) o.visible = false; this.panos.forEach((q, i) => { q.perdido = mo && i < 2 && ES.id !== 'ruinas'; }); this.slot.visible = this.mao.visible = false; this.olhos(); this.modo = -1; } const cova = m === 4, n = p.nasce; { const vz = m === 8 ? Math.min(1, Math.max(0, (p.vira - 0.35) / 1.1)) : viv ? 0 : 1; this.mat.userData.uZumbi.value = vz; if (!viv) this.mat.userData.uLuz.value = m === 8 ? 0.6 * (1 - vz) : 0; } if (this.corOlho !== viv) { this.corOlho = viv; this.oM.color.setRGB(...(viv ? [1.0, 0.70, 0.20] : this.zOlho)); }
    if (m !== this.modo) { if (this.modo >= 0) { this.troca = 0.22; this.Q0 = this.bones.map(b => b.quaternion.clone()); this.P0 = this.bones[0].position.clone(); } this.modo = m; } const s = p.sobe; let baixa = 1, quadril = false; const S3 = (a, b, x) => { const q = Math.min(1, Math.max(0, (x - a) / (b - a))); return q * q * (3 - 2 * q); };
    if (viv && !cova) { this.mat.userData.uLuz.value = 0.40 + 0.08 * Math.sin(this.t * 1.6) + (p.inv > 0 ? 0.9 * (0.5 + 0.5 * Math.sin(this.t * 22)) : 0); }
    if (cova && p.cena) { // uma das voltas de src/cenas.js
      const o = corpoVolta(p.papel, p.cena, n, this.co || (this.co = {})), cs = Math.cos(p.yaw), sn = Math.sin(p.yaw); for (const [k, t, w] of o.L) if (w > 0.001) P.add(c[k], t, w); R.position.x += cs * o.x + sn * o.z; R.position.z += cs * o.z - sn * o.x; R.position.y += o.y; R.rotation.x = o.rx; R.rotation.y += o.ry; R.rotation.z = o.rz; R.visible = !o.some; this.brilho(o.olhos); if (viv) { this.mat.userData.uLuz.value = o.luz; this.mat.userData.uZumbi.value = o.frio; }
    } else if (cova && viv) { // deitado e frio; o dedo do céu encosta, ouro corre pelas emendas e ele fica de pé
      const sobe = S3(2.7, 4.2, n) * (1 - S3(5.3, 6.1, n)), a = 1 - S3(2.5, 3.5, n), b = S3(5.6, 6.3, n), tq = Math.max(0, 1 - Math.abs(n - 4.75) / 0.55); P.add(c.levanta, 0, Math.max(a, 0.001)); P.add(c.flutua, this.t, (1 - a) * (1 - b)); P.add(c.parado, this.t, b); if (tq > 0) P.add(c.voa, 0.16, tq * 0.7 / Math.max(0.05, 1 - tq * 0.7) * P.w); R.position.y += sobe * 1.25; this.root.visible = true; this.brilho(n < 5.9 ? 0 : 0.7 + 1.5 * Math.max(0, 1 - Math.abs(n - 6.25) / 0.5));
      this.mat.userData.uLuz.value = n < 4.6 ? 0 : 0.5 + 2.6 * Math.exp(-(n - 4.6) * 1.1); this.mat.userData.uZumbi.value = 0.45 * (1 - S3(4.5, 5.0, n)); quadril = false;
    } else if (m === 8) { this.brilho(p.vira > 1.0 ? 1 + 1.4 * Math.max(0, 1 - Math.abs(p.vira - 1.3) / 0.4) : 0); P.add(c.vira, p.vira * 0.92, 1);
    } else if (m === 7 && p.fim) { // caindo do fim do mundo
      const F = p.fim, q = caminho(F.longe ? { ...F, x0: 0, y0: 0, z0: 0, dx: 0, dz: 1, nuvem: -9, x1: 0, y1: 0, z1: 0 } : F, this.cf || (this.cf = {})), d = F.t - TEMPO[F.k].chao; this.brilho(q.some ? 0 : 1); R.visible = !q.some;
      if (q.corpo === 'puxa') { P.add(c.flutua, this.t * 3.1, 0.5); P.add(c.boia, this.t * 2.2, 0.5); P.over(c.voa, 0.25 + 0.15 * Math.sin(this.t * 9), 0.5, M.alto); R.rotation.x = -1.35 + 0.2 * Math.sin(this.t * 5); quadril = true; }
      else if (q.corpo === 'pendura') { P.add(c.pendura, this.t * 2, 0.6); P.add(c.ar, this.t * 1.8, 0.4); R.rotation.x = q.giro; } else if (q.corpo === 'preso') { P.add(c.parado, this.t * 3, 0.7); P.add(c.ar, this.t * 2.4, 0.3); R.rotation.x = q.giro; quadril = true; } else if (q.corpo === 'espera') P.add(c.zparado, this.t, 1); else if (q.corpo === 'sai') P.add(viv ? c.f : c.zanda, q.u * 0.95, 1);
      else if (q.corpo === 'cai') { P.add(c.flutua, this.t * 2.6, 0.6); P.add(c.ar, this.t * 1.7, 0.4); P.over(c.voa, 0.25 + 0.12 * Math.sin(this.t * 13), 0.55, M.alto); R.rotation.x = q.giro; quadril = true; }
      else if (q.corpo === 'deita') P.add(c.levanta, 0, 1); else if (q.corpo === 'levanta') { const u = d > 0 ? d - 0.45 : F.t - TEMPO[1].pega - 0.44; P.add(c.levanta, Math.max(0, u) * 1.15, 1); } else P.add(viv ? c.parado : c.zparado, this.t, 1);
    } else if (m === 6) { // mergulho: uma cambalhota se for do alto, depois de cabeça
      this.brilho(1); const alto = (p.alto0 || 6) > 6.5 && p.vy > -30 ? 1 : 0, u = p.voo || 0, gira = alto * S3(0.05, 0.62, u) * 6.283, bico = S3(0.30, 0.80, u + (alto ? 0 : 0.2)); P.add(c.ar, this.t, Math.max(0.001, 1 - bico)); P.add(c.nada, 0.34 * c.nada.dur, bico); this.t6 = 0; this.a6 = Math.min(1.45, Math.max(0.15, Math.atan2(-p.vy, Math.max(1.5, v)))); R.rotation.x = gira + bico * Math.min(1.45, Math.max(0.15, Math.atan2(-p.vy, Math.max(1.5, v)))); quadril = true;
    } else if (p.tonto > 0) { this.tt = (this.tt || 0) + dt; this.brilho(0.6); if (this.tt < 0.68) P.add(c.voa, this.tt, 1); else P.add(c.levanta, (this.tt - 0.68) * 1.25, 1);
    } else if (cova) { // a mão rasga a terra, vem a outra, o corpo se arrasta para fora, levanta e se contorce
      const t = tempoCova(n); this.root.visible = n > 1.45; P.add(c.cova, t, 1); const k = Math.min(1, Math.max(0, (n - 6.0) / 0.35)); if (k > 0) P.add(c.vira, 0.42 + (n - 6.0) * 0.95, k / Math.max(1e-3, 1 - k) * P.w); const f = Math.min(1, Math.max(0, (n - 7.0) / 0.4)); if (f > 0) P.add(c.zparado, this.t, f / Math.max(1e-3, 1 - f) * P.w); this.brilho(n < 4.4 ? 0 : n < 6.1 ? (n - 4.4) * 0.25 : 1 + 1.6 * Math.max(0, 1 - Math.abs(n - 6.45) / 0.5));
    } else if (m === 5) { // garras na pedra: sobe, desce e anda de lado; parado, fica pendurado
      this.brilho(1); const u = Math.min(1, Math.abs(p.vy) / 1.2 + v / 1.5); this.sp += (u - this.sp) * (1 - Math.exp(-dt * 10)); this.cl = (this.cl || 0) + dt * (Math.abs(p.vy) > 0.2 ? p.vy * 0.62 : v * 0.5); P.add(c.pendura, this.t, Math.max(0.001, 1 - this.sp)); P.add(c.parede, ((this.cl % 1) + 1) % 1 * c.parede.dur, this.sp);
    } else if (m === 2 && s) { const k = s.baixo ? c.sobe1 : c.sobe2; P.add(k, Math.min(1, s.t) * k.dur, 1); baixa = 0.35; this.brilho(1); }
    else {
      this.brilho(1); const anda = Math.min(1, v / 0.9), corre = Math.min(1, Math.max(0, (v - 2.6) / 2.2)); this.tt = 0; this.sp += (anda - this.sp) * (1 - Math.exp(-dt * 11)); this.cr = (this.cr || 0) + (corre - (this.cr || 0)) * (1 - Math.exp(-dt * 8)); this.ph += viv ? dt * (0.55 + v * 0.155) * 1.36 * (v > 0.4 ? 1 : 0.6) : dt * (0.35 + v * (corre > 0.5 ? 0.165 : 0.30)); const cyc = this.ph;
      this.t6 = (this.t6 ?? 9) + dt; if (m === 3 && this.t6 < 0.7) { const k = this.t6 / 0.7; P.add(c.nada, 0.34 * c.nada.dur, 1); R.rotation.x = this.a6 * (1 - k * k); quadril = true; } // entra de cabeça e só depois se endireita
      else if (m === 3) { P.add(c.boia, this.t, Math.max(0.001, 1 - this.sp)); P.add(c.nada, this.t * (0.6 + v * 0.16), this.sp); }
      else if (viv) { P.add(c.parado, this.t, Math.max(0.001, 1 - this.sp)); const r = Math.min(1, Math.max(0, (v - 6) / 2.5)) * 0.75; P.add(c.f, cyc * c.f.dur, this.sp * (1 - r)); P.add(c.corre, cyc * c.corre.dur, this.sp * r); this.air += ((m === 1 ? 1 : 0) - this.air) * (1 - Math.exp(-dt * 14)); if (this.air > 0.01) { const q = P.w; P.w = 1; P.add(p.vy > 2 ? c.pula : c.ar, p.vy > 2 ? 0.55 : this.t, this.air / Math.max(0.05, 1 - this.air)); P.w = q; } }
      else { P.add(c.zparado, this.t, Math.max(0.001, 1 - this.sp)); P.add(c.zanda, cyc * c.zanda.dur, this.sp * (1 - this.cr)); P.add(c.zcorre, cyc * c.zcorre.dur, this.sp * this.cr); this.air += ((m === 1 ? 1 : 0) - this.air) * (1 - Math.exp(-dt * 14)); if (this.air > 0.01) { const q = P.w; P.w = 1; P.add(p.vy > 2 ? c.pula : c.ar, p.vy > 2 ? 0.55 : this.t, this.air * 0.8 / Math.max(0.05, 1 - this.air * 0.8)); P.w = q; } }
    }
    if (!cova && m < 6 && !(p.tonto > 0)) { // o bote do zumbi e o empurrão do vivo entram por cima do que o corpo estiver fazendo
      if (p.papel === 0 && p.tAtq < 0.78) P.over(c.arranha, 0.18 + p.tAtq * 1.75, Math.min(1, p.tAtq / 0.05) * Math.min(1, (0.78 - p.tAtq) / 0.2), M.tudo); if (viv && p.tEmp < 0.5) P.over(c.empurra, p.tEmp * 0.45, Math.min(1, p.tEmp / 0.04) * Math.min(1, (0.5 - p.tEmp) / 0.18), M.mira);
      if (viv && p.inv > 1.2) P.over(c.tomba, (1.7 - p.inv) * 1.1, Math.min(1, (p.inv - 1.2) / 0.2) * 0.8, M.tudo);
    }
    P.d[1] *= baixa; if (quadril) { P.d[0] = P.d[2] = 0; P.d[1] = -G.bacia; R.position.y += 0.95; } this.apply(P); if (cova && !viv && !p.cena) this.bracos(n); else if (this.torto) this.bracos(9); { const v = !cova || viv || n > 7.3 || !!p.cena; for (const q of this.panos) { const s = v && !q.perdido; if (q.mesh.visible !== s) { q.mesh.visible = s; q.novo = true; } } } if (this.troca > 0) { this.troca -= dt; const k = Math.max(0, this.troca / 0.22), e = k * k * (3 - 2 * k); this.bones.forEach((b, i) => b.quaternion.slerp(this.Q0[i], e)); this.bones[0].position.lerp(this.P0, e); }
    if (viv) return; if (cova) { const a = n > 6.1 && n < 7.0 ? 0.06 : 0.02; this.bones[B('Head')].rotation.z += Math.sin(n * 31) * a; this.bones[B('spine_03')].rotation.y += Math.sin(n * 23) * a * 0.7; } else if (m === 0) { const k = Math.sin(this.t * 1.7) * Math.sin(this.t * 0.61); this.bones[B('Head')].rotation.z += k * k * k * 0.5; } // a cabeça pende e estala
  }
  /** Os braços que rasgam a terra: um sobe de uma vez, tateia o ar e cai na beira da cova; depois o outro. O cotovelo fica enterrado. */
  bracos(n) {
    const S = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, sai = 1 - S(3.40, 3.78, n); this.torto = n < 3.8; for (const [lado, x, t0, t1] of [['r', -0.17, 1.47, 2.32], ['l', 0.19, 2.60, 3.14]]) {
      const L = this.bones[B('lowerarm_' + lado)], U = this.bones[B('upperarm_' + lado)], M = this.bones[B('hand_' + lado)], z = lado === 'r' ? 1 : -1, r0 = (this.L0 = this.L0 || {})[lado] || (this.L0[lado] = L.position.clone()); L.position.copy(r0); if (n > 3.8) continue;
      const e = Math.min(1, Math.max(0, (n - t0) / 0.15)), sobe = 1 - (1 - e) ** 3, cai = S(t1, t1 + 0.12, n) ** 2, q = n - t0, vivo = S(0.1, 0.3, q) * (1 - cai), k = sai, y = -0.62 + 0.70 * sobe + 0.03 * vivo * Math.sin(q * 9) + cai * 0.09, zz = 0.20 + cai * 0.20;
      const dx = (0.16 * Math.sin(q * 6.1 + z) + 0.10 * Math.sin(q * 14)) * vivo + x * 0.5 * cai, dz = (0.10 + 0.22 * Math.sin(q * 4.7)) * vivo + cai * 1.0, dy = 1 - cai * 1.14; this.root.updateMatrixWorld(true);
      V1.set(x, y, zz).applyMatrix4(this.root.matrixWorld); U.worldToLocal(V1); L.position.lerp(V1, k); L.updateMatrixWorld(true); L.getWorldPosition(V1); M.getWorldPosition(V2).sub(V1).normalize(); V3.set(dx, dy, dz).normalize().transformDirection(this.root.matrixWorld); V1.copy(V3); V3.lerp(V2, 1 - k).normalize(); G1.setFromUnitVectors(V2, V3);
      G2.setFromAxisAngle(V1, (lado === 'r' ? 0.5 : -0.5) * vivo * Math.sin(q * 5.3) * k); L.getWorldQuaternion(G3); G3.premultiply(G1).premultiply(G2); U.getWorldQuaternion(G1).invert(); L.quaternion.copy(G1.multiply(G3)); M.rotation.z += z * k * (0.55 * vivo * Math.sin(q * 11) + 0.5 * vivo * Math.sin(q * 3.1)); M.rotation.y += k * 0.4 * vivo * Math.sin(q * 8.3);
    }
  }
  /** Olhos acesos, presos à cabeça. */
  olhos() {
    const cor = this.zOlho = ES.id === 'ruinas' ? [1.0, 0.26, 0.05] : [0.72, 1.0, 0.16], M = shared.olho || (shared.olho = suave()); this.oM = new T.SpriteMaterial({ map: M, color: new T.Color(...cor), blending: T.AdditiveBlending, transparent: true, depthWrite: false }); this.oH = this.oM.clone(); this.oG = new T.Group(); const f = this.look.k === 'f' ? -0.012 : 0;
    for (const x of [-0.034, 0.034]) { const a = new T.Sprite(this.oM), b = new T.Sprite(this.oH); a.scale.setScalar(0.030); b.scale.setScalar(0.11); for (const s of [a, b]) { s.position.set(x, 0.088 + f, 0.122); s.renderOrder = 5; this.oG.add(s); } } this.bones[B('Head')].add(this.oG);
  }
  brilho(k) { if (!this.oG) return; this.oG.visible = k > 0.01; const p = 0.85 + 0.15 * Math.sin(this.t * 9) * Math.sin(this.t * 3.7); this.oM.opacity = Math.min(1, k); this.oH.opacity = Math.min(1, k * 0.42 * p); this.oH.color.copy(this.oM.color).multiplyScalar(0.7 * Math.max(1, k)); }
  apply(P) { const q = P.q, b = this.bones; for (let j = 0; j < NB; j++) { const a = j * 4, l = 1 / (Math.hypot(q[a], q[a + 1], q[a + 2], q[a + 3]) || 1); b[j].quaternion.set(q[a] * l, q[a + 1] * l, q[a + 2] * l, q[a + 3] * l); } b[0].position.set(this.hip.x + P.d[0] * this.k, this.hip.y + P.d[1] * this.k, this.hip.z + P.d[2] * this.k); }
}

/** A alma de alguém: o mesmo corpo, só de luz, com o próprio esqueleto. */
export class Alma {
  /** eco: só um rastro de luz. Sem ele, a alma tem corpo: escura por dentro, acesa na beira, e aparece até com sol. */
  constructor(pessoa, cor, eco, beira) {
    const P = G.pessoas[pessoa.look.k], root = this.root = new T.Group(); this.k = pessoa.k; this.hip = pessoa.hip; this.bones = G.ossos.map((n, j) => { const b = new T.Bone(), p = G.pai[j]; b.position.fromArray(P.ossos[j]); if (p >= 0) b.position.sub(new T.Vector3(...P.ossos[p])); return b; }); G.pai.forEach((p, j) => { if (p >= 0) this.bones[p].add(this.bones[j]); });
    this.mat = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: !eco, blending: eco ? T.AdditiveBlending : T.NormalBlending, toneMapped: false }); this.u = { uE: { value: eco ? 1 : 0 }, uC: { value: cor }, uB: { value: new T.Color(...(beira ? new T.Color(beira).toArray() : [1, 0.98, 0.94])) }, uF: { value: 0 }, uT2: { value: 0 } }; this.mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, this.u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNa, vEa; varying float vYa;').replace('#include <project_vertex>', '#include <project_vertex>\n vYa = position.y; vEa = normalize(mvPosition.xyz); { vec3 on = normal; mat4 sm = bindMatrixInverse * (skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW) * bindMatrix; vNa = normalize(normalMatrix * mat3(sm) * on); }'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uC, uB; uniform float uF, uT2, uE; varying vec3 vNa, vEa; varying float vYa;').replace('#include <opaque_fragment>', 'float fr = pow(1.0 - abs(dot(normalize(vNa), vEa)), 1.7); float pe = smoothstep(0.0, 0.75, vYa); float on = 0.86 + 0.14 * sin(vYa * 55.0 - uT2 * 14.0); vec3 nv = normalize(vNa); if (uE > 0.5) { outgoingLight = (uC * (0.16 + 1.5 * fr) + vec3(1.0) * pow(fr, 4.0) * 0.8) * uF * pe * on; diffuseColor.a = 1.0; } else { float luz = 0.5 + 0.5 * dot(nv, normalize(vec3(-0.4, 0.75, 0.55))); outgoingLight = uC * (0.20 + 0.85 * luz * luz) * on + uC * 1.7 * fr + uB * pow(fr, 2.4) * 1.0; outgoingLight *= 0.75 + 0.35 * uF; diffuseColor.a = clamp(uF, 0.0, 1.0) * mix(0.0, 0.93, pe); }\n#include <opaque_fragment>'); }; this.mat.customProgramCacheKey = () => 'alma';
    const m = this.mesh = new T.SkinnedMesh(bodyGeo(pessoa.look.k).userData.longe, this.mat); m.add(this.bones[0]); m.frustumCulled = false; m.renderOrder = 8; root.add(m); root.updateMatrixWorld(true); m.bind(new T.Skeleton(this.bones, P.ossos.map(o => new T.Matrix4().makeTranslation(-o[0], -o[1], -o[2])))); this.pose = new Pose(); this.root.rotation.order = 'YXZ'; this.apply = Person.prototype.apply;
  }
  poe(x, y, z, yaw, tomba, s) { const r = this.root; r.position.set(x, y, z); r.rotation.set(tomba, yaw, 0); r.scale.setScalar(s); }
  /** Soco atrás de soco: cruzado, direto e gancho sem voltar para a guarda. */
  luta(dt, t, k) { const c = G.clipes, P = this.pose.clear(), v = t % 3, A = [c.soco1, c.soco2, c.gancho][Math.floor(v)], f = v % 1; P.add(c.flutua, t, 1 - k * 0.85); P.add(A, A.dur * (0.18 + 0.42 * f), Math.max(0.001, k * 0.85)); this.u.uT2.value = t; this.apply(P); }
  forca(v) { this.u.uF.value = v; }
  osso(n) { return this.bones[B(n)]; }
  /** Anda (k) ou flutua (voa). */
  anda(t, k, voa) { const c = G.clipes, P = this.pose.clear(); P.add(c.parado, t, Math.max(0.001, 1 - k - voa)); P.add(c.f, t * 0.8, k); P.add(c.flutua, t, voa); this.u.uT2.value = t; this.apply(P); }
  /** O gigante arma o braço e rebate: arma e bate vão de 0 a 1; volta desfaz. */
  rebate(t, arma, bate, volta) { const c = G.clipes, P = this.pose.clear(), k = arma * (1 - volta); P.add(c.flutua, t * 0.45, Math.max(0.001, 1 - k)); P.add(c.gancho, c.gancho.dur * (0.05 + 0.85 * bate), k); this.u.uT2.value = t * 0.4; this.apply(P); this.bones[B('spine_02')].rotation.y += (0.55 * arma - 1.25 * bate) * (1 - volta); }
  dispose() { this.mesh.skeleton.dispose(); this.mat.dispose(); }
}
/** Um punho fechado, só a mão, tirado do corpo em alta: para a chuva de socos. */
export function bodyFechada() {
  if (geos.punho) return geos.punho; const a = bodyGeo('m'), P = a.attributes.position, J = a.attributes.skinIndex, W = a.attributes.skinWeight, I = a.index, h = B('hand_r'), ok = i => { let s = 0; for (let k = 0; k < 4; k++) if (J.getComponent(i, k) === h) s += W.getComponent(i, k); return s > 0.55; }, p = [], o = G.pessoas.m.ossos[h]; for (let i = 0; i < I.count; i += 3) if (ok(I.getX(i)) && ok(I.getX(i + 1)) && ok(I.getX(i + 2))) for (let k = 0; k < 3; k++) { const v = I.getX(i + k), x = P.getX(v) - o[0], y = P.getY(v) - o[1], z = P.getZ(v) - o[2]; p.push(y * 3.2, z * 3.2, -x * 3.2); } // o braço aponta para -x no descanso: vira para a frente
  const g = geos.punho = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return alisa(g), g;
}

/** Tecido: trama, manchas e a barra rasgada (ou uma listra na ponta, no lenço). */
function pano(barra = 0.92, listra) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'), o = g.createImageData(128, 256); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const rasgo = Array.from({ length: 129 }, (_, i) => 256 * barra + (listra ? 30 : 0) + Math.sin(i * 0.31) * 6 + Math.sin(i * 0.9 + 1) * 5 + (r() - 0.5) * 9 - (r() < 0.06 ? 26 : 0));
  for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) { const i = (y * 128 + x) * 4, v = 178 + ((x + y) % 4 < 2 ? 14 : 0) + (r() - 0.5) * 42 + Math.sin(y * 0.05 + Math.sin(x * 0.08) * 2) * 14 - Math.max(0, y - 170) * 0.5; if (listra && ((y > 196 && y < 206) || (y > 214 && y < 219))) { o.data[i] = o.data[i + 1] = o.data[i + 2] = v * 0.42; o.data[i + 3] = 255; continue; } o.data[i] = v; o.data[i + 1] = v * 0.985; o.data[i + 2] = v * 0.95; o.data[i + 3] = y > rasgo[x] ? 0 : 255; }
  g.putImageData(o, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
