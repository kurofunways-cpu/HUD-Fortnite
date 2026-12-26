// A mata de verdade para quem explora: em volta de quem anda, os retratos chapados viram árvores e moitas em 3D, o capim vira lâminas,
// e nascem plantas, flores e pedras no chão que só existia para ser visto de longe. Longe dali nada muda, então o custo fica preso ao que está perto.
import * as T from 'three';
import { abrePacote } from './pacote.js';
import { Terreno, Solido } from './solido.js';

const RUIDO = 'fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))))';
/** Trecho que faz o cartão sumir e o modelo aparecer, ponto por ponto, na mesma distância. */
export const SOME = { decl: 'varying float vSome;', cartao: `if (vSome <= ${RUIDO}) discard;`, modelo: `if (vSome > ${RUIDO}) discard;` };
export const anda = { value: new T.Vector2(999, 999) }, faixas = { arv: { value: new T.Vector2(1, 2) }, tufo: { value: new T.Vector2(1, 2) } };

const VMATA = /* glsl */`
attribute vec2 aSO; uniform float uT, uUV, uLume; uniform vec2 uAnda, uFaixa; uniform vec3 uSolD; varying vec2 vU; varying vec3 vL; varying float vD; varying vec3 vP; varying float vSome;
void main(){
  vec4 w = instanceMatrix * vec4(position, 1.0); vec3 n = normalize(mat3(instanceMatrix) * normal), o = instanceMatrix[3].xyz; vU = uv * uUV; float s = aSO.x;
  float sol = max(dot(n, uSolD), 0.0); vL = instanceColor * ((0.40 + 0.26 * n.y) * mix(0.38, 1.0, aSO.y) + 1.55 * sol * aSO.y * aSO.y); vL = max(vL, vL * 0.6 + uLume * (0.35 + 0.25 * n.y) * (0.45 + 0.55 * aSO.y));
  { float a = uT * 1.25 + w.x * 0.23 + w.z * 0.19; vec2 g = vec2(sin(a) + 0.5 * sin(a * 2.3 + 1.0), cos(a * 0.8) * 0.7); w.xz += g * s * 0.16; w.xyz += vec3(sin(uT * 4.1 + w.x * 3.0 + w.y * 2.0), sin(uT * 3.3 + w.z * 3.0), cos(uT * 3.7 + w.y * 3.0)) * s * 0.022; }
  vSome = smoothstep(uFaixa.x, uFaixa.y, distance(o.xz, uAnda)); vP = w.xyz; vec4 v = viewMatrix * w; vD = -v.z; gl_Position = vSome >= 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * v;
}`;
const VTUFO = /* glsl */`
attribute float aT; uniform float uT; uniform vec3 uFura; uniform vec2 uAnda, uFaixa; uniform vec3 uPe, uPonta; varying vec3 vL; varying float vD; varying vec3 vP; varying float vSome;
void main(){
  vec4 w = instanceMatrix * vec4(position, 1.0); vec3 o = instanceMatrix[3].xyz; float a = uT * 1.6 + w.x * 0.5 + w.z * 0.4, h = aT * aT; w.xz += vec2(sin(a) + 0.4 * sin(a * 2.7), cos(a * 0.9)) * 0.09 * h;
  { vec2 d = o.xz - uAnda; float q = length(d); w.xz += d / max(q, 0.05) * smoothstep(0.9, 0.2, q) * 0.45 * aT; w.y -= smoothstep(0.7, 0.1, q) * 0.25 * aT; } // o capim abre caminho para quem passa
  if (uFura.z > 0.0) w.y -= smoothstep(2.6, 1.3, distance(o.xz, cameraPosition.xz)) * 0.9 * aT; // e baixa na frente da câmera
  vL = instanceColor * mix(uPe, uPonta, aT) * (0.82 + 0.36 * fract(sin(dot(position.xz, vec2(127.1, 311.7))) * 43758.5)); vSome = smoothstep(uFaixa.x, uFaixa.y, distance(o.xz, uAnda)); vP = w.xyz; vec4 v = viewMatrix * w; vD = -v.z; gl_Position = vSome >= 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * v;
}`;

const azar = (a, b, c) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

export class Mata {
  /** W: o que o cenário entrega (world.js). */
  constructor(W) {
    this.W = W; const { cena, gl, ruinas } = W, t = cena.terreno; this.ruinas = ruinas; this.terreno = new Terreno(t); this.agua = cena.agua ? cena.agua.y : null; this.raio = Math.min(72.2, t.rr[t.rr.length - 1]); this.beira = Math.min(79.2, t.rr[t.rr.length - 1] - 0.3); { let m = 99; const n = t.rr.length - 1; for (let j = 0; j < t.na; j++) m = Math.min(m, t.v[(n * t.na + j) * 3 + 1]); this.nuvem = m - 5.5; } /* beira: onde o mundo acaba; nuvem: a altura do mar de nuvens lá fora */ this.root = new T.Group(); this.root.visible = false; W.root.add(this.root); this.tipos = {}; this.cheio = []; this.limpo = []; // limpo: [x, z, raio] em volta das covas, onde nada nasce
   
    const [X, bin] = abrePacote(W.mata), pinta = W.pinta, U = () => ({ ...W.comum(), uAnda: anda, uFaixa: faixas.arv, uSolD: { value: W.sol } });
    const M = { folha: pinta({ defines: { ...W.marca(), MODELO: 1 }, uniforms: { ...U(), map: { value: W.tex.folha }, uUV: { value: 1 } }, vertexShader: VMATA, fragmentShader: W.FFOLHA, side: T.DoubleSide, alphaToCoverage: true }), casca: pinta({ defines: { ...W.marca(), MODELO: 1 }, uniforms: { ...U(), map: { value: W.tex.casca }, uUV: { value: 20 }, uMolha: { value: 0 }, uGk: { value: -0.9 } }, vertexShader: VMATA, fragmentShader: W.FROCHA }), rocha: pinta({ defines: { ...W.marca(), MODELO: 1 }, uniforms: { ...U(), map: { value: W.tex.rocha }, uUV: { value: 1 }, uMolha: { value: 1 }, uGk: { value: 1.9 } }, vertexShader: VMATA, fragmentShader: W.FROCHA }) }; this.mats = Object.values(M);
    const LIM = { arv: 90, moita: 150, seca: 24, banana: 40, filo: 60, feto: 110, flor: 60, pedra: 90, rochedo: 40 }; this.X = X; this.bin = bin;
    for (const k in X) { if (ruinas ? /banana|filo/.test(k) : /seca/.test(k)) continue; const max = LIM[k.replace(/\d/g, '')], cor = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3), mat = new T.InstancedBufferAttribute(new Float32Array(max * 16), 16), L = X[k].L.map(p => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(bin, p.p, p.n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(bin, p.nn, p.n * 4), 4, true)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(bin, p.u, p.n * 2), 2)); g.setAttribute('aSO', new T.BufferAttribute(new Uint8Array(bin, p.so, p.n * 2), 2, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(bin, p.i, p.t), 1)); return this.instancia(g, M[p.g], max, mat, cor, p.g === 'folha' ? 1.4 : 1); }); this.tipos[k] = { L, mat, cor, max, n: 0 }; }
    // tufo de capim: 13 lâminas que nascem juntas e abrem
    { const P = [], A = [], I = [], n = 13; for (let i = 0; i < n; i++) { const a = i * 2.39996, r = Math.sqrt((i + 0.5) / n), c = Math.cos(a), s = Math.sin(a), h = 1.08 - r * 0.42 + (i % 3) * 0.05, l = 0.026 + (i % 2) * 0.008, b = P.length / 3, cx = c * r * 0.26, cz = s * r * 0.26, tx = c * r * 0.42, tz = s * r * 0.42; for (const [y, k, w] of [[0, 0, 1], [0.45, 0.3, 0.92], [0.8, 0.72, 0.6]]) for (const q of [-1, 1]) { P.push(cx + tx * k - s * l * w * q, y * h, cz + tz * k + c * l * w * q); A.push(y); } P.push(cx + tx * 1.25, h, cz + tz * 1.25); A.push(1); I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3, b + 2, b + 4, b + 3, b + 3, b + 4, b + 5, b + 4, b + 6, b + 5); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aT', new T.Float32BufferAttribute(A, 1)); g.setIndex(I); const max = 700, cor = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3), mat = new T.InstancedBufferAttribute(new Float32Array(max * 16), 16), m = pinta({ defines: { ...W.marca() }, uniforms: { ...U(), uFaixa: faixas.tufo, uPe: { value: ruinas ? new T.Color(0.16, 0.085, 0.022) : new T.Color(0.022, 0.060, 0.010) }, uPonta: { value: ruinas ? new T.Color(0.95, 0.60, 0.17) : new T.Color(0.30, 0.52, 0.075) } }, vertexShader: VTUFO, fragmentShader: `varying vec3 vL; varying float vD; varying vec3 vP; ${SOME.decl} ${W.NEVOA}\nvoid main(){ ${SOME.modelo} gl_FragColor = vec4(nevoa(vL, vD, vP.y), 1.0); ${W.FIM} }`, side: T.DoubleSide }); this.mats.push(m); this.tipos.tufo = { L: [this.instancia(g, m, max, mat, cor, 1)], mat, cor, max, n: 0 }; }
    this.tam = {}; for (const k in X) if (/pedra|rochedo/.test(k)) { const p = X[k].L[0], P = new Float32Array(bin, p.p, p.n * 3); let r = 0, h = 0; for (let i = 0; i < p.n; i++) { r = Math.max(r, Math.hypot(P[i * 3], P[i * 3 + 2])); h = Math.max(h, P[i * 3 + 1]); } this.tam[k] = { r, h }; }
    this.solido = new Solido({ grupos: cena.solidos, E: cena.E, terreno: this.terreno, extra: new Float32Array(0), troncos: [] }); this.arvores(); this.solido.mais(this.pedrasSoltas(), this.troncos); this.cel = new Map(); this.gramas = new Map(); for (const f of cena.tufos) { const q = (Math.floor(f[0] / 4) + 64) * 128 + Math.floor(f[2] / 4) + 64; (this.gramas.get(q) || this.gramas.set(q, []).get(q)).push({ k: 'tufo', x: f[0], y: f[1], z: f[2], s: f[3], g: f[0] * 7 + f[2] * 3, c: [f[4], f[5], f[6]] }); }
  }
  instancia(g, m, max, mat, cor, ordem) { const q = new T.InstancedMesh(g, m, 1); q.instanceMatrix = mat; q.instanceColor = cor; mat.setUsage(T.DynamicDrawUsage); cor.setUsage(T.DynamicDrawUsage); q.count = 0; q.frustumCulled = false; q.matrixAutoUpdate = false; q.renderOrder = ordem; this.root.add(q); return q; }

  /** Altura para a pedra assentar sem nenhum lado no ar; null se o barranco é íngreme demais. */
  assenta(k, x, z, s, af) { const { r, h } = this.tam[k], c = this.terreno.altura(x, z); let m = c; for (let i = 0; i < 8; i++) m = Math.min(m, this.terreno.altura(x + Math.sin(i * 0.785) * r * s * 0.78, z + Math.cos(i * 0.785) * r * s * 0.78)); return c - m > h * s * 0.55 ? null : m - af; }
  /** Árvores e moitas nos lugares dos retratos, e rochedos novos para escalar. Os mesmos em todos os celulares. */
  arvores() {
    const R = this.W.cena.retratos, F = this.fixas = [], tr = this.troncos = []; R.forEach((q, i) => {
      const S = this.solido, g = azar(i, 7, 1) * 6.283, cor = q.luz.map(v => Math.max(v, 0.21) * 1.2), ruim = (x, z, r) => { const y = this.terreno.altura(x, z), c = S.chao(x, y + 7, z); return c.pedra && c.h > y + 0.25 || S.empurra({ x, y, z }, r, 0.4, 2.2) > 0.02; };
      if (q.k < 4) { const r = this.X['arv' + q.k].tr * q.s + 0.25; if (ruim(q.x, q.z, r)) { let ok = false; for (let d = 0.8; d < 6 && !ok; d += 0.6) for (let j = 0; j < 14; j++) { const x = q.x + Math.sin(j * 0.449 + i) * d, z = q.z + Math.cos(j * 0.449 + i) * d; if (Math.hypot(x, z) < 72 && !ruim(x, z, r)) { q.x = x; q.z = z; ok = true; break; } } if (!ok) return; } /* nenhuma árvore nasce dentro de pedra ou muro */ const X = this.X['arv' + q.k], y = this.terreno.altura(q.x, q.z) - 0.3; F.push({ k: 'arv' + q.k, x: q.x, y, z: q.z, s: q.s, g, c: cor }); const c = Math.cos(g), s = Math.sin(g), [a, b] = X.tc; tr.push([q.x + (a * c + b * s) * q.s, q.z + (-a * s + b * c) * q.s, X.tr * q.s * 0.92, y - 1, y + 5 * q.s]); }
      else for (let j = 0; j < 3; j++) { const e = (j - 1) * 2.6 * q.s, d = Math.atan2(-q.x, -q.z), x = q.x + Math.cos(d) * e + (azar(i, j, 3) - 0.5) * 1.6, z = q.z - Math.sin(d) * e + (azar(i, j, 4) - 0.5) * 1.6; if (ruim(x, z, 0.5)) continue; F.push({ k: 'moita' + (azar(i, j, 5) < 0.5 ? 0 : azar(i, j, 6) < 0.6 ? 1 : 2), x, y: this.terreno.altura(x, z) - 0.35, z, s: q.s * (0.6 + azar(i, j, 8) * 0.55), g: azar(i, j, 9) * 6.28, c: cor }); }
    });
    const n = this.ruinas ? 34 : 52, P = []; for (let i = 0, t = 0; i < n && t < 900; t++) { // rochedos em grupo: uma pedra média sempre serve de degrau para a grande
      const a = azar(t, 11, 1) * 6.283, r = 41 + azar(t, 11, 2) * 29, x = Math.sin(a) * r, z = Math.cos(a) * r, y = this.terreno.altura(x, z); if (this.agua !== null && y < this.agua + 0.3 || this.terreno.inclina(x, z) > 0.7 || this.ruinas && Math.abs(x - 0.5) < 17 && z < 0 || P.some(q => Math.hypot(q[0] - x, q[1] - z) < 7) || this.solido.empurra({ x, y, z }, 1.9, 0.3, 2.2) > 0.01 || this.solido.chao(x, y + 7, z).pedra || R.some(q => q.k < 4 && Math.hypot(q.x - x, q.z - z) < 3.4)) continue; i++; P.push([x, z]);
      const gr = azar(t, 11, 3) < 0.55, s = gr ? 0.7 + azar(t, 11, 4) * 0.7 : 0.9 + azar(t, 11, 4) * 0.9, lz = this.terreno.luz(x, z).map(v => Math.max(v, 0.55) * 0.95), pe = (dx, dz, k, s, af) => { const X = x + dx, Z = z + dz, Y = this.assenta(k, X, Z, s, af); if (Y === null || tr.some(t => Math.hypot(t[0] - X, t[1] - Z) < t[2] + this.tam[k].r * s * 0.8)) return; F.push({ k, x: X, y: Y, z: Z, s, g: azar(t, Math.round(dx * 9), 5) * 6.28, c: lz, solta: true }); };
      pe(0, 0, gr ? 'rochedo' + (azar(t, 11, 6) < 0.5 ? 0 : 1) : 'pedra' + Math.floor(azar(t, 11, 6) * 4), s, gr ? 0.8 * s : 0.3); const b = azar(t, 11, 7) * 6.28, d = gr ? 3.0 * s : 1.9 * s; pe(Math.sin(b) * d, Math.cos(b) * d, 'pedra' + Math.floor(azar(t, 11, 8) * 4), 0.55 + azar(t, 11, 9) * 0.35, 0.3); if (azar(t, 11, 10) < 0.5) pe(Math.sin(b + 2) * d * 1.05, Math.cos(b + 2) * d * 1.05, 'pedra' + Math.floor(azar(t, 11, 12) * 4), 0.4 + azar(t, 11, 13) * 0.4, 0.2);
    }
  }
  /** O paredão da beira também é pedra: dá para escalar e passar para o outro lado. */
  paredao(L) { const { rr, na, v } = this.W.cena.terreno; for (let i = 0; i < rr.length - 1; i++) { if (rr[i + 1] < 70.5) continue; for (let j = 0; j < na; j++) { const a = i * na + j, b = i * na + (j + 1) % na, c = a + na, d = b + na; for (const q of [a, c, d, a, d, b]) L.push(v[q * 3], v[q * 3 + 1] + 0.02, v[q * 3 + 2]); } } }
  pedrasSoltas() { const L = []; this.paredao(L); for (const q of this.fixas) { if (!q.solta) continue; const p = this.X[q.k].L[0], P = new Float32Array(this.bin, p.p, p.n * 3), I = new Uint16Array(this.bin, p.i, p.t), c = Math.cos(q.g) * q.s, s = Math.sin(q.g) * q.s; for (let i = 0; i < p.t; i++) { const k = I[i] * 3; L.push(P[k] * c + P[k + 2] * s + q.x, P[k + 1] * q.s + q.y, -P[k] * s + P[k + 2] * c + q.z); } } return new Float32Array(L); }

  /** O que nasce no chão num quadrado de 3 m. Sempre igual para o mesmo lugar. */
  chaoDaMata(i, j) {
    const q = (i + 64) * 128 + j + 64; let L = this.cel.get(q); if (L) return L; if (this.cel.size > 1500) this.cel.clear(); L = []; this.cel.set(q, L); const A = (k, c) => azar(i * 131 + k, j * 71 + c, 5), ru = this.ruinas;
    const poe = (k, x, z, s, tinta, af = 0.04) => { const r = Math.hypot(x, z); if (r < 24.2 || r > 73.5) return; const y = this.terreno.altura(x, z); if (this.agua !== null && y < this.agua + 0.06 || this.terreno.inclina(x, z) > 1.0) return; const g = this.solido.chao(x, y + 5, z); if (g.pedra && g.h > y + 0.05) return; const l = this.terreno.luz(x, z), Y = this.tam[k] ? this.assenta(k, x, z, s, af * s) : y - af * s; if (Y === null) return; L.push({ k, x, y: Y, z, s, g: A(3, k.length + s * 9) * 6.28, c: l.map((v, c) => Math.max(v, 0.22) * tinta[c]) }); };
    const cx = (i + 0.5) * 3, cz = (j + 0.5) * 3, r = Math.hypot(cx, cz), fora = r > 33 ? 1 : 0.22;
    for (let k = 0; k < 4; k++) if (A(k, 1) < (ru ? 0.85 : 0.72) * (r > 34 ? 1 : 0.25)) { const v = 0.75 + A(k, 2) * 0.5; poe('tufo', (i + A(k, 3)) * 3, (j + A(k, 4)) * 3, (ru ? 0.55 : 0.42) + A(k, 5) * 0.5, ru ? [1.0 * v, 0.9 * v, 0.8 * v] : [1.1 * v, 1.05 * v, 0.9 * v]); }
    const e = A(9, 1), x = (i + 0.15 + A(9, 2) * 0.7) * 3, z = (j + 0.15 + A(9, 3) * 0.7) * 3, t = A(9, 4), n = A(9, 5) < 0.5 ? 0 : 1; if (e > 0.82 * fora) return L;
    if (ru) { if (t < 0.22) poe('moita' + n, x, z, 0.3 + A(9, 6) * 0.4, [2.4, 1.25, 0.5]); else if (t < 0.52) poe('feto' + n, x, z, 0.8 + A(9, 6) * 0.7, [2.2, 1.35, 0.7]); else if (t < 0.64) poe('flor' + n, x, z, 0.9 + A(9, 6) * 0.4, [1, 1, 1]); else if (t < 0.88) poe('pedra' + Math.floor(A(9, 7) * 4), x, z, 0.10 + A(9, 6) * 0.17, [0.95, 0.88, 0.78], 0.3); }
    else if (t < 0.36) poe('feto' + n, x, z, 0.9 + A(9, 6) * 0.8, [1.5, 1.5, 0.95]); else if (t < 0.54) poe('filo' + n, x, z, 0.9 + A(9, 6) * 0.8, [1.6, 1.5, 1.1]); else if (t < 0.66) poe('banana' + n, x, z, 0.75 + A(9, 6) * 0.6, [1.5, 1.4, 1.0]); else if (t < 0.76) poe('flor' + n, x, z, 0.9 + A(9, 6) * 0.5, [1, 1, 1]); else if (t < 0.88) poe('moita' + n, x, z, 0.3 + A(9, 6) * 0.4, [1.1, 1.1, 0.9]); else poe('pedra' + Math.floor(A(9, 7) * 4), x, z, 0.10 + A(9, 6) * 0.17, [1.1, 1.0, 0.86], 0.3); return L;
  }

  /** Quanto de copa de árvore há em cima do ponto: quem volta à vida precisa do céu aberto. */
  copa(x, z) { let n = 0; for (const q of this.fixas) if (q.k[0] === 'a') { const d = Math.hypot(q.x - x, q.z - z), r = 4.6 * q.s + 1.5; if (d < r) n += 1 - d / r; } return n; }
  /** Quanto a mata aperta ali: árvores e moitas perto do ponto. */
  aperto(x, z) { let s = 0; for (const q of this.fixas) { const l = q.k[0] === 'm' ? 3.4 : q.solta ? 2.6 : 3.0, d = Math.hypot(q.x - x, q.z - z); if (d < l) s += l - d; } const M = this.W.cena.mato; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const a = Math.floor(x + 40 + i), b = Math.floor(z + 40 + j); if (a >= 0 && b >= 0 && a < 80 && b < 80 && i * i + j * j < 6) s += Math.min(60, M[b * 80 + a]) * 0.012; } return s; }
  roca(x, z, r) { this.limpo.push([x, z, r]); this.ult = null; }
  livre(o) { for (const q of this.limpo) { const r = o.k === 'tufo' ? q[2] * 0.62 : q[2]; if ((o.x - q[0]) ** 2 + (o.z - q[1]) ** 2 < r * r) return false; } return true; }

  /** Chame a cada quadro enquanto alguém explora neste aparelho. q: nível de qualidade, 0 o melhor. */
  atualiza(cam, x, z, q) {
    this.root.visible = true; anda.value.set(x, z); const A = [46, 38, 30, 24, 19, 15][q], C = [27, 24, 20, 17, 13, 10][q], G = [17, 15, 12, 10, 8, 6][q]; faixas.arv.value.set(A - 5, A); faixas.tufo.value.set(G - 3, G); const e = cam.matrixWorld.elements, fx = -e[8], fz = -e[10], l = Math.hypot(fx, fz) || 1, yaw = Math.atan2(fx, fz);
    const u = this.ult; if (u && Math.hypot(u.x - x, u.z - z) < 0.6 && Math.abs(Math.atan2(Math.sin(yaw - u.yaw), Math.cos(yaw - u.yaw))) < 0.05 && u.q === q) return; this.ult = { x, z, yaw, q };
    const cx = e[12], cz = e[14], cos = Math.cos(Math.min(1.5, Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) + 0.12)); for (const k in this.tipos) this.tipos[k].n = 0;
    const F = this.fila || (this.fila = []); let nf = 0; const ve = (o, R, m) => { const dx = o.x - x, dz = o.z - z, d2 = dx * dx + dz * dz; if (d2 > R * R) return; const px = o.x - cx, pz = o.z - cz, d = Math.hypot(px, pz); if (d > m && (px * fx + pz * fz) / l < cos * d - m) return; if (this.tipos[o.k]) { const q = F[nf] || (F[nf] = { o: null, d: 0 }); nf++; q.o = o; q.d = d; } }, poe = o => { const t = this.tipos[o.k]; if (t.n >= t.max) return; const i = t.n++, M = t.mat.array, a = i * 16, c = Math.cos(o.g) * o.s, s = Math.sin(o.g) * o.s; M[a] = c; M[a + 1] = 0; M[a + 2] = -s; M[a + 3] = 0; M[a + 4] = 0; M[a + 5] = o.s; M[a + 6] = 0; M[a + 7] = 0; M[a + 8] = s; M[a + 9] = 0; M[a + 10] = c; M[a + 11] = 0; M[a + 12] = o.x; M[a + 13] = o.y; M[a + 14] = o.z; M[a + 15] = 1; t.cor.array.set(o.c, i * 3); };
    const L0 = this.limpo.length; for (const o of this.fixas) ve(o, o.k[0] === 'm' ? A * 0.86 : A, o.k[0] === 'a' ? 9 * o.s : 3);
    for (let i = Math.floor((x - C) / 3); i <= (x + C) / 3; i++) for (let j = Math.floor((z - C) / 3); j <= (z + C) / 3; j++) for (const o of this.chaoDaMata(i, j)) if (!L0 || this.livre(o)) ve(o, o.k === 'tufo' ? G : C, 1.5);
    for (let i = Math.floor((x - G) / 4); i <= (x + G) / 4; i++) for (let j = Math.floor((z - G) / 4); j <= (z + G) / 4; j++) { const L = this.gramas.get((i + 64) * 128 + j + 64); if (L) for (const o of L) if (!L0 || this.livre(o)) ve(o, G, 1); }
    F.length = nf; F.sort((a, b) => a.d - b.d); for (const q of F) poe(q.o); // de perto para longe: o que está atrás nem chega a ser pintado
    for (const k in this.tipos) { const t = this.tipos[k]; for (const m of t.L) { m.count = t.n; m.visible = t.n > 0; } if (!t.n) continue; t.mat.clearUpdateRanges(); t.mat.addUpdateRange(0, t.n * 16); t.mat.needsUpdate = true; t.cor.clearUpdateRanges(); t.cor.addUpdateRange(0, t.n * 3); t.cor.needsUpdate = true; }
  }
  /** Ninguém mais explora: volta tudo ao normal. */
  some() { if (!this.root.visible) return; this.root.visible = false; anda.value.set(999, 999); this.ult = null; }
}
