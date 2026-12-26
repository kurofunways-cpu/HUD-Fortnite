// Monta o cenário a partir do arquivo miúdo (arte/compacta.py): cada molde é copiado para os seus lugares, com a luz de cada ponto.
// O resultado são setores em volta da arena, com o que está perto desenhado primeiro, e as folhas menos importantes no fim da lista (dá para não desenhar).
import { inflateSync } from 'fflate';

class Fluxos {
  constructor(u8, base, S) { this.S = {}; for (const k in S) this.S[k] = { d: u8.subarray(base + S[k][0], base + S[k][0] + S[k][1]), i: 0 }; }
  f(n, k) { const s = this.S[n], o = new Float32Array(s.d.slice(s.i, s.i + k * 4).buffer); s.i += k * 4; return o; }
  b(n, k) { const s = this.S[n], o = s.d.subarray(s.i, s.i + k); s.i += k; return o; }
  /** Números de 16 bits guardados como diferença do anterior. */
  i(n, k) { const a = this.S[n + '0'], b = this.S[n + '1'], o = new Int16Array(k); let v = 0; for (let j = 0, p = a.i; j < k; j++, p++) { const z = a.d[p] | b.d[p] << 8; v += z & 1 ? -(z + 1 >> 1) : z >> 1; o[j] = v; } a.i += k; b.i += k; return o; }
}
class Saco { // lista que cresce, para os pontos e os triângulos de um setor
  constructor() { this.p = new Int16Array(4096 * 4); this.u = new Uint16Array(4096 * 2); this.l = new Uint8Array(4096 * 4); this.n = 0; this.t = new Uint32Array(8192); this.k = 0; }
  pontos(m) { if ((this.n + m) * 2 <= this.u.length) return; const c = Math.max(this.u.length, this.n + m); for (const [k, q] of [['p', 4], ['u', 2], ['l', 4]]) { const o = new this[k].constructor(c * q); o.set(this[k].subarray(0, this.n * q)); this[k] = o; } }
  indices(m) { if (this.k + m > this.t.length) { const o = new Uint32Array(Math.max(this.t.length * 2, this.k + m)); o.set(this.t.subarray(0, this.k)); this.t = o; } }
}
const lado = { pedra: 4.0, lisa: 2.6 }, esc = { casca: 20, pedra: 45, lisa: 60 };

const ALTO = [20.07, 15.28, 17.38, 17.42]; // altura de cada retrato de árvore, em metros, no tamanho 1 (arte/longe.py)
/** Onde está cada retrato (árvore ou moita chapada, ao longe) e cada tufo de capim: quem explora vê modelos 3D no lugar (src/mata.js). */
function anota(g, m, o, uk, E, cena) {
  const { P, nv, ua, ub } = m, { A, p } = o; let y0 = 1e9, y1 = -1e9, u = 0, v = 0; for (let i = 0; i < nv; i++) { const y = P[i * 3 + 1]; y0 = Math.min(y0, y); y1 = Math.max(y1, y); u += ua[i] * uk / 65535 / nv; v += ub[i] * uk / 65535 / nv; } let x = 0, z = 0, n = 0; for (let i = 0; i < nv; i++) if (P[i * 3 + 1] < y0 + (y1 - y0) * 0.06) { x += P[i * 3]; z += P[i * 3 + 2]; n++; } x /= n; z /= n;
  const X = x * A[0] + y0 * A[3] + z * A[6] + p[0] * E, Y = x * A[1] + y0 * A[4] + z * A[7] + p[1] * E, Z = x * A[2] + y0 * A[5] + z * A[8] + p[2] * E, alt = (y1 - y0) * Math.hypot(A[3], A[4], A[5]); o.cx = X; o.cz = Z; const L = [0, 1, 2].map(c => { const q = (o.c0[c] + o.c1[c]) / 510; return q * q * 8; });
  if (g === 'longe') { const arv = v > 0.31, k = Math.min(3, Math.floor(u * 4)); cena.retratos.push({ k: arv ? k : 4 + k, x: X, y: Y, z: Z, s: alt / (arv ? ALTO[k] : 5.6), luz: L }); }
  else if (nv !== 4 || v < 0.31 || v > 0.51 || u < 0.43 || u > 0.76) o.cx = o.cz = undefined; // flor: fica como está
  else if (nv === 4 && v > 0.31 && v < 0.51 && u > 0.43 && u < 0.76) { const q = Math.round(X * 8) + ',' + Math.round(Z * 8); if (!cena.vt.has(q)) { cena.vt.add(q); cena.tufos.push([X, Y, Z, alt, ...L]); } }
}
/** Peças que estavam no ar ou com uma árvore dentro (test/mapa.mjs acha e mede): quanto cada uma anda, em metros. */
const AJUSTE = { selva: {"1331":[0,-50,0],"1388":[0,-0.29,0],"1405":[0,-0.39,0],"1413":[0,-1.51,0],"1420":[0,-1.57,0],"1422":[0,-1.18,0],"1423":[0,-1.4,0],"1424":[0,-1.4,0]}, ruinas: {"9":[0,-1.14,3.4],"10":[1.4,0.16,0],"42":[1.4,0.16,0],"101":[1.4,0.16,0],"114":[0,-0.57,3.8],"144":[1.4,0.16,0],"145":[1.4,0.16,0],"155":[0,-1.14,3.4],"156":[1.4,0.16,0],"168":[0,0.2,1.8],"172":[0,-0.57,3.8]} };
export function abreCena(comprimido, tema, copias) { // copias: lista que recebe cada peça do cenário, só para conferir o mapa nos testes
  const raw = inflateSync(new Uint8Array(comprimido)), nj = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true), man = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + nj))), F = new Fluxos(raw, 4 + nj, man.s), E = man.e, grupos = [], nota = { retratos: [], tufos: [], vt: new Set() }, aj = AJUSTE[tema] || {}; let conta = 0;
  for (const [g, L] of man.g) {
    const pedra = lado[g], cartao = g === 'longe' || g === 'capim', us = esc[g] || 1, uk = 65535 / (us === 1 ? 4095 : 16383), NS = g === 'capim' ? 5 : g === 'menu' ? 1 : 10, S = Array.from({ length: NS }, () => []);
    // 1) lê moldes e cópias
    for (const [nv, nt, nc, tem] of L) {
      const [lx, ly, lz, st] = F.f('mb', 4), qx = F.i('vx', nv), qy = F.i('vy', nv), qz = F.i('vz', nv), P = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) { P[i * 3] = lx + qx[i] * st; P[i * 3 + 1] = ly + qy[i] * st; P[i * 3 + 2] = lz + qz[i] * st; }
      const m = { nv, nt, P, ua: null, ub: null, s: null }; if (!pedra) { m.ua = F.i('ua', nv); m.ub = F.i('ub', nv); }
      const a = F.b('f0', nt * 3), b = F.b('f1', nt * 3), f = m.f = new Uint16Array(nt * 3); let hi = 0; for (let i = 0; i < f.length; i++) { const x = hi - (a[i] | b[i] << 8); f[i] = x; if (x === hi) hi++; }
      if (tem) { const d = F.b('s', nv), s = m.s = new Float32Array(nv); let v = 0; for (let i = 0; i < nv; i++) { v = v + d[i] & 255; s[i] = v / 255; } }
      if (g === 'folha' && nt > 400) m.resto = cartoes(m); // árvores: metade das folhas pode ficar de fora
      for (let c = 0; c < nc; c++) {
        const e = F.f('ce', 1)[0] / 32767, q = F.i('cm', 9), p = F.i('cp', 3), A = new Float32Array(9), mu = cartao ? null : aj[conta++]; if (mu) for (let i = 0; i < 3; i++) p[i] += Math.round(mu[i] / E); for (let i = 0; i < 9; i++) A[i] = q[i] * e; const o = { m, A, p, x: p[0] * E, z: p[2] * E };
        if (tem) o.cs = F.f('cs', 2); if (F.b('k', 1)[0]) o.kb = F.b('kb', nt + 7 >> 3); let nl = nv; if (pedra) { nl = F.b('n0', 1)[0] | F.b('n1', 1)[0] << 8; let kt = nt; if (o.kb) { kt = 0; for (let i = 0; i < nt; i++) kt += o.kb[i >> 3] >> (i & 7) & 1; } o.ax = F.b('ax', kt + 3 >> 2); o.uo = F.f('uo', 2); }
        o.c0 = F.b('c0', 3); o.c1 = F.b('c1', 3); o.l = F.b('l', nl); o.nl = nl;
        let cx = 0, cz = 0; for (let i = 0; i < nv; i += 1 + (nv >> 5)) { cx += P[i * 3] * A[0] + P[i * 3 + 1] * A[3] + P[i * 3 + 2] * A[6]; cz += P[i * 3] * A[2] + P[i * 3 + 1] * A[5] + P[i * 3 + 2] * A[8]; } const k = Math.ceil(nv / (1 + (nv >> 5))); o.x = p[0] * E + cx / k; o.z = p[2] * E + cz / k; o.r = Math.hypot(o.x, o.z); if (cartao) anota(g, m, o, uk, E, nota); if (copias && !cartao) copias.push({ g, m, A, p, kb: o.kb }); S[Math.min(NS - 1, Math.floor((Math.atan2(o.x, o.z) / 6.2831853 + 1) % 1 * NS))].push(o);
      }
    }
    // 2) escreve cada setor, de perto para longe
    for (const lista of S) { if (!lista.length) continue; lista.sort((a, b) => a.r - b.r); const B = new Saco(), R = new Saco(), M = []; for (const o of lista) { const n0 = B.n; pedra ? talha(B, o, pedra, us, E) : copia(B, R, o, us, uk, E); if (cartao) M.push(n0, B.n, o.cx, o.cz); } const total = B.k + R.k, I = B.n < 65536 ? new Uint16Array(total) : new Uint32Array(total); I.set(B.t.subarray(0, B.k)); I.set(R.t.subarray(0, R.k), B.k); grupos.push({ g, p: B.p.slice(0, B.n * 4), u: B.u.slice(0, B.n * 2), l: B.l.slice(0, B.n * 4), n: B.n, i: I, perto: B.k, c: cartao ? centros(M, B.n, E) : null, ...caixa(B, E) }); }
  }
  // terreno: malha polar
  const [na, r0, mapa] = man.t, n0 = na * r0.length, y0 = F.i('ty', n0), fim = r0[r0.length - 1], rr = fim < 79 ? [...r0, fim + 1, fim + 2, fim + 3.1, fim + 4.6, fim + 7.5] : r0, n = na * rr.length, y = borda(y0, rr, r0.length, na, E), tv = new Float32Array(n * 3), tn = new Float32Array(n * 3), tl = new Uint8Array(n * 3); for (let i = 0; i < rr.length; i++) for (let j = 0; j < na; j++) { const a = j / na * 6.283185307, k = (i * na + j) * 3; tv[k] = Math.sin(a) * rr[i]; tv[k + 1] = y[i * na + j] * E; tv[k + 2] = Math.cos(a) * rr[i]; }
  for (let c = 0; c < 3; c++) { const d = F.b('tl', n0); let v = 0; for (let i = 0; i < n0; i++) { v = v + d[i] & 255; tl[i * 3 + c] = v; } for (let i = n0; i < n; i++) tl[i * 3 + c] = tl[(n0 - na + i % na) * 3 + c]; }
  const ti = []; for (let i = 0; i < rr.length - 1; i++) for (let j = 0; j < na; j++) { const a = i * na + j, b = i * na + (j + 1) % na, c = a + na, d = b + na; ti.push(a, c, d); if (i) ti.push(a, d, b); } const idx = new Uint16Array(ti);
  for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = tv[b] - tv[a], uy = tv[b + 1] - tv[a + 1], uz = tv[b + 2] - tv[a + 2], vx = tv[c] - tv[a], vy = tv[c + 1] - tv[a + 1], vz = tv[c + 2] - tv[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const q of [a, b, c]) { tn[q] += nx; tn[q + 1] += ny; tn[q + 2] += nz; } }
  for (let i = 0; i < tn.length; i += 3) { const l = Math.hypot(tn[i], tn[i + 1], tn[i + 2]) || 1; tn[i] /= l; tn[i + 1] /= l; tn[i + 2] /= l; }
  const cena = { E, grupos, terreno: { v: tv, n: tn, l: tl, i: idx, mapa, na, rr }, retratos: nota.retratos, tufos: nota.tufos };
  if (man.a) { const a = man.a, q = F.i('ag', a.nx * a.nz), d = new Float32Array(q.length); for (let i = 0; i < d.length; i++) d[i] = q[i] / 500; cena.agua = { ...a, d }; }
  return cena;
}
/** No fim do mapa a terra vira um paredão: dá para ver onde o vale acaba, em vez de bater numa parede invisível. */
function borda(y0, rr, n0, na, E) {
  const o = new Float32Array(na * rr.length), ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < rr.length; i++) for (let j = 0; j < na; j++) { const k = i * na + j, a = j / na * 6.2832, on = Math.sin(a * 7 + 1) * 0.5 + Math.sin(a * 17 + 2) * 0.32 + Math.sin(a * 41) * 0.18, r = rr[i] + on * 0.7; o[k] = (i < n0 ? y0[k] : y0[(n0 - 1) * na + j]) + ss(72.4, 75.4, r) * (6.6 + on * 1.7) / E; } return o;
}
/** O centro de cada cartão, para o jogo trocar só os que estão perto de quem explora. */
function centros(M, n, E) { const c = new Int16Array(n * 2), q = v => Math.round((v === undefined ? 80 : v) / E); for (let i = 0; i < M.length; i += 4) for (let k = M[i]; k < M[i + 1]; k++) { c[k * 2] = q(M[i + 2]); c[k * 2 + 1] = q(M[i + 3]); } return c; }
/** Separa as folhas soltas de uma árvore em essenciais e resto. */
function cartoes({ nv, nt, f }) { const p = new Int32Array(nv).map((_, i) => i), acha = i => { while (p[i] !== i) i = p[i] = p[p[i]]; return i; }; for (let i = 0; i < nt * 3; i += 3) { const a = acha(f[i]); p[acha(f[i + 1])] = a; p[acha(f[i + 2])] = a; } const r = new Uint8Array(nt); for (let i = 0; i < nt; i++) r[i] = (acha(f[i * 3]) * 2654435761 >>> 0) / 4294967296 > 0.56 ? 1 : 0; return r; }
function luz(o, out) { const { l, c0, c1, nl } = o; let q = 0; for (let i = 0; i < nl; i++) { const z = l[i]; q += z & 1 ? -(z + 1 >> 1) : z >> 1; const k = q / 31; out[i * 3] = c0[0] + (c1[0] - c0[0]) * k; out[i * 3 + 1] = c0[1] + (c1[1] - c0[1]) * k; out[i * 3 + 2] = c0[2] + (c1[2] - c0[2]) * k; } }
const cor = new Uint8Array(3 * 65536);
function copia(B, R, o, us, uk, E) {
  const { m, A, p, kb, cs } = o, { nv, nt, P, ua, ub, s, f, resto } = m; B.pontos(nv); const V = B.p, U = B.u, Q = B.l, b = B.n; luz(o, cor); const e = 1 / E;
  for (let i = 0, k = b * 4, w = b * 2; i < nv; i++, k += 4, w += 2) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; V[k] = Math.round((x * A[0] + y * A[3] + z * A[6]) * e + p[0]); V[k + 1] = Math.round((x * A[1] + y * A[4] + z * A[7]) * e + p[1]); V[k + 2] = Math.round((x * A[2] + y * A[5] + z * A[8]) * e + p[2]); U[w] = ua[i] * uk; U[w + 1] = ub[i] * uk; Q[k] = cor[i * 3]; Q[k + 1] = cor[i * 3 + 1]; Q[k + 2] = cor[i * 3 + 2]; Q[k + 3] = s ? Math.max(0, Math.min(255, (cs[0] + cs[1] * s[i]) * 255)) : 0; }
  B.n += nv; B.indices(nt * 3); if (resto) R.indices(nt * 3); for (let t = 0; t < nt; t++) { if (kb && !(kb[t >> 3] >> (t & 7) & 1)) continue; const q = resto && resto[t] ? R : B; q.t[q.k++] = f[t * 3] + b; q.t[q.k++] = f[t * 3 + 1] + b; q.t[q.k++] = f[t * 3 + 2] + b; }
}
/** Pedra: a textura entra pela frente, por cima ou de lado, conforme cada triângulo. */
const novo = new Int32Array(3 * 65536), qual = new Int32Array(3 * 65536); let vez = 0;
function talha(B, o, tile, us, E) {
  const { m, A, p, kb, ax, uo } = o, { nt, P, f } = m; B.pontos(o.nl); B.indices(nt * 3); luz(o, cor); vez++; const V = B.p, U = B.u, Q = B.l, b = B.n, e = 1 / E, ku = 65535 / us; let n = 0, r = 0;
  for (let t = 0; t < nt; t++) {
    if (kb && !(kb[t >> 3] >> (t & 7) & 1)) continue; const a = ax[r >> 2] >> (r & 3) * 2 & 3; r++;
    for (let h = 0; h < 3; h++) {
      const v = f[t * 3 + h], c = v * 3 + a; if (qual[c] !== vez) {
        qual[c] = vez; novo[c] = b + n; const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], X = x * A[0] + y * A[3] + z * A[6] + p[0] * E, Y = x * A[1] + y * A[4] + z * A[7] + p[1] * E, Z = x * A[2] + y * A[5] + z * A[8] + p[2] * E, k = (b + n) * 4, w = (b + n) * 2; V[k] = Math.round(X * e); V[k + 1] = Math.round(Y * e); V[k + 2] = Math.round(Z * e);
        U[w] = Math.max(0, Math.min(65535, ((a === 0 ? Z : X) / tile + uo[0]) * ku)); U[w + 1] = Math.max(0, Math.min(65535, ((a === 1 ? Z : Y) / tile + uo[1]) * ku)); Q[k] = cor[n * 3]; Q[k + 1] = cor[n * 3 + 1]; Q[k + 2] = cor[n * 3 + 2]; Q[k + 3] = 0; n++;
      } B.t[B.k++] = novo[c];
    }
  }
  B.n += n;
}
function caixa(B, E) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < B.n * 4; i += 4) for (let c = 0; c < 3; c++) { const v = B.p[i + c]; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; } return { lo, hi }; }
