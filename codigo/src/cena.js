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

export function abreCena(comprimido) {
  const raw = inflateSync(new Uint8Array(comprimido)), nj = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true), man = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + nj))), F = new Fluxos(raw, 4 + nj, man.s), E = man.e, grupos = [];
  for (const [g, L] of man.g) {
    const pedra = lado[g], us = esc[g] || 1, uk = 65535 / (us === 1 ? 4095 : 16383), NS = g === 'capim' ? 5 : g === 'menu' ? 1 : 10, S = Array.from({ length: NS }, () => []);
    // 1) lê moldes e cópias
    for (const [nv, nt, nc, tem] of L) {
      const [lx, ly, lz, st] = F.f('mb', 4), qx = F.i('vx', nv), qy = F.i('vy', nv), qz = F.i('vz', nv), P = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) { P[i * 3] = lx + qx[i] * st; P[i * 3 + 1] = ly + qy[i] * st; P[i * 3 + 2] = lz + qz[i] * st; }
      const m = { nv, nt, P, ua: null, ub: null, s: null }; if (!pedra) { m.ua = F.i('ua', nv); m.ub = F.i('ub', nv); }
      const a = F.b('f0', nt * 3), b = F.b('f1', nt * 3), f = m.f = new Uint16Array(nt * 3); let hi = 0; for (let i = 0; i < f.length; i++) { const x = hi - (a[i] | b[i] << 8); f[i] = x; if (x === hi) hi++; }
      if (tem) { const d = F.b('s', nv), s = m.s = new Float32Array(nv); let v = 0; for (let i = 0; i < nv; i++) { v = v + d[i] & 255; s[i] = v / 255; } }
      if (g === 'folha' && nt > 400) m.resto = cartoes(m); // árvores: metade das folhas pode ficar de fora
      for (let c = 0; c < nc; c++) {
        const e = F.f('ce', 1)[0] / 32767, q = F.i('cm', 9), p = F.i('cp', 3), A = new Float32Array(9); for (let i = 0; i < 9; i++) A[i] = q[i] * e; const o = { m, A, p, x: p[0] * E, z: p[2] * E };
        if (tem) o.cs = F.f('cs', 2); if (F.b('k', 1)[0]) o.kb = F.b('kb', nt + 7 >> 3); let nl = nv; if (pedra) { nl = F.b('n0', 1)[0] | F.b('n1', 1)[0] << 8; let kt = nt; if (o.kb) { kt = 0; for (let i = 0; i < nt; i++) kt += o.kb[i >> 3] >> (i & 7) & 1; } o.ax = F.b('ax', kt + 3 >> 2); o.uo = F.f('uo', 2); }
        o.c0 = F.b('c0', 3); o.c1 = F.b('c1', 3); o.l = F.b('l', nl); o.nl = nl;
        let cx = 0, cz = 0; for (let i = 0; i < nv; i += 1 + (nv >> 5)) { cx += P[i * 3] * A[0] + P[i * 3 + 1] * A[3] + P[i * 3 + 2] * A[6]; cz += P[i * 3] * A[2] + P[i * 3 + 1] * A[5] + P[i * 3 + 2] * A[8]; } const k = Math.ceil(nv / (1 + (nv >> 5))); o.x = p[0] * E + cx / k; o.z = p[2] * E + cz / k; o.r = Math.hypot(o.x, o.z); S[Math.min(NS - 1, Math.floor((Math.atan2(o.x, o.z) / 6.2831853 + 1) % 1 * NS))].push(o);
      }
    }
    // 2) escreve cada setor, de perto para longe
    for (const lista of S) { if (!lista.length) continue; lista.sort((a, b) => a.r - b.r); const B = new Saco(), R = new Saco(); for (const o of lista) pedra ? talha(B, o, pedra, us, E) : copia(B, R, o, us, uk, E); const total = B.k + R.k, I = B.n < 65536 ? new Uint16Array(total) : new Uint32Array(total); I.set(B.t.subarray(0, B.k)); I.set(R.t.subarray(0, R.k), B.k); grupos.push({ g, p: B.p.slice(0, B.n * 4), u: B.u.slice(0, B.n * 2), l: B.l.slice(0, B.n * 4), n: B.n, i: I, perto: B.k, ...caixa(B, E) }); }
  }
  // terreno: malha polar
  const [na, rr, mapa] = man.t, n = na * rr.length, y = F.i('ty', n), tv = new Float32Array(n * 3), tn = new Float32Array(n * 3), tl = new Uint8Array(n * 3); for (let i = 0; i < rr.length; i++) for (let j = 0; j < na; j++) { const a = j / na * 6.283185307, k = (i * na + j) * 3; tv[k] = Math.sin(a) * rr[i]; tv[k + 1] = y[i * na + j] * E; tv[k + 2] = Math.cos(a) * rr[i]; }
  for (let c = 0; c < 3; c++) { const d = F.b('tl', n); let v = 0; for (let i = 0; i < n; i++) { v = v + d[i] & 255; tl[i * 3 + c] = v; } }
  const ti = []; for (let i = 0; i < rr.length - 1; i++) for (let j = 0; j < na; j++) { const a = i * na + j, b = i * na + (j + 1) % na, c = a + na, d = b + na; ti.push(a, c, d); if (i) ti.push(a, d, b); } const idx = new Uint16Array(ti);
  for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = tv[b] - tv[a], uy = tv[b + 1] - tv[a + 1], uz = tv[b + 2] - tv[a + 2], vx = tv[c] - tv[a], vy = tv[c + 1] - tv[a + 1], vz = tv[c + 2] - tv[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const q of [a, b, c]) { tn[q] += nx; tn[q + 1] += ny; tn[q + 2] += nz; } }
  for (let i = 0; i < tn.length; i += 3) { const l = Math.hypot(tn[i], tn[i + 1], tn[i + 2]) || 1; tn[i] /= l; tn[i + 1] /= l; tn[i + 2] /= l; }
  const cena = { E, grupos, terreno: { v: tv, n: tn, l: tl, i: idx, mapa } };
  if (man.a) { const a = man.a, q = F.i('ag', a.nx * a.nz), d = new Float32Array(q.length); for (let i = 0; i < d.length; i++) d[i] = q[i] / 500; cena.agua = { ...a, d }; }
  { const N = man.n, c = N.n * N.n, a = F.S.nh0, b = F.S.nh1, h = new Float32Array(c); let p = 0; const lin = new Int32Array(N.n); for (let j = 0; j < N.n; j++) { for (let i = 0; i < N.n; i++, p++) lin[i] = 0; } p = 0; let v = 0; const H = new Int32Array(c); for (let q = 0; q < c; q++) { const z = a.d[q] | b.d[q] << 8; v += z & 1 ? -(z + 1 >> 1) : z >> 1; H[q] = v + (q >= N.n ? H[q - N.n] : 0); h[q] = H[q] * 0.02; } cena.chao = { ...N, h, livre: F.S.nl.d.slice(), altos: F.S.nt.d.slice() }; }
  return cena;
}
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

/** O chão fora da arena: altura e por onde dá para passar. */
export class Chao {
  constructor(c) { Object.assign(this, c); this.o = this.n * this.p / 2; }
  passa(x, z) { const i = Math.floor((x + this.o) / this.p), j = Math.floor((z + this.o) / this.p); if (i < 0 || j < 0 || i >= this.n || j >= this.n) return false; const q = j * this.n + i; return !!(this.livre[q >> 3] >> (q & 7) & 1); }
  /** Tem tronco, parede ou pedra alta aqui? A câmera não pode ficar atrás. */
  tapa(x, z) { const i = Math.floor((x + this.o) / this.p), j = Math.floor((z + this.o) / this.p); if (i < 0 || j < 0 || i >= this.n || j >= this.n) return false; const q = j * this.n + i; return !!(this.altos[q >> 3] >> (q & 7) & 1); }
  altura(x, z) { const a = (x + this.o) / this.p - 0.5, b = (z + this.o) / this.p - 0.5, i = Math.max(0, Math.min(this.n - 2, Math.floor(a))), j = Math.max(0, Math.min(this.n - 2, Math.floor(b))), u = Math.max(0, Math.min(1, a - i)), v = Math.max(0, Math.min(1, b - j)), h = this.h, q = j * this.n + i; return (h[q] * (1 - u) + h[q + 1] * u) * (1 - v) + (h[q + this.n] * (1 - u) + h[q + this.n + 1] * u) * v; }
}
