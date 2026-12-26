// Desfaz o pacote de corpos, armas e movimentos (arte/pacote.py): devolve o índice e um bloco de memória com tudo no lugar.
import { inflateSync } from 'fflate';
export function abrePacote(comprimido) {
  const raw = inflateSync(new Uint8Array(comprimido)), nj = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + nj))), bin = new ArrayBuffer(J.T), s = {}, base = 4 + nj; for (const k in J.S) s[k] = { d: raw.subarray(base + J.S[k][0], base + J.S[k][0] + J.S[k][1]), i: 0 };
  const par = (a, b, n, f) => { let v = 0; const x = a.d, y = b.d; let p = a.i; for (let i = 0; i < n; i++, p++) { const z = x[p] | y[p] << 8; v += z & 1 ? -(z + 1 >> 1) : z >> 1; f(i, v << 16 >> 16); } a.i = b.i = p; };
  for (const [t, o, n, c, d, e] of J.L) {
    if (t === 'f') { const v = new Float32Array(bin, o, n * c); for (let k = 0; k < c; k++) { const lo = d[k]; par(s.f0, s.f1, n, (i, q) => { v[i * c + k] = lo + (q & 65535) * e; }); } }
    else if (t === 'b') { const u = new Uint8Array(bin, o, n * c), S = e ? s.bs : s.bu, m = 255 >> d, meio = d ? 1 << d - 1 : 0; for (let k = 0; k < c; k++) { let v = 0; for (let i = 0; i < n; i++) { v = v + S.d[S.i++] & m; u[i * c + k] = e ? (v << d) - 128 : d && v ? v << d | meio : v << d; } } }
    else if (t === 'i') { const v = new Uint16Array(bin, o, n), a = s.i0, b = s.i1; let hi = 0; for (let i = 0; i < n; i++) { const x = hi - (a.d[a.i++] | b.d[b.i++] << 8) & 65535; v[i] = x; if (x >= hi) hi = x + 1; } }
    else if (t === 'q') { const v = new Int16Array(bin, o, n * c); for (let k = 0; k < c; k++) par(s.q0, s.q1, n, (i, q) => { v[i * c + k] = q << d; }); }
  }
  return [J.X, bin];
}
