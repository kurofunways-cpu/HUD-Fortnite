// A senha nunca sai do celular: o que vai para o servidor é o resultado de 100 mil voltas de SHA-256 (PBKDF2), temperado com o nome.
const enc = new TextEncoder(), hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join(''), VOLTAS = 100000;
/** Igual à do servidor: nomes que parecem iguais são o mesmo. */
export const chaveDe = n => String(n).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const K = new Uint32Array(64), H0 = new Uint32Array(8); { let n = 0; const f = x => (x - Math.floor(x)) * 4294967296 | 0; for (let p = 2; n < 64; p++) { let primo = true; for (let i = 2; i * i <= p; i++) if (p % i === 0) { primo = false; break; } if (primo) { if (n < 8) H0[n] = f(Math.sqrt(p)); K[n++] = f(Math.cbrt(p)); } } }
const W = new Int32Array(64);
function bloco(h, m, o) { for (let i = 0; i < 16; i++) W[i] = m[o + i]; for (let i = 16; i < 64; i++) { const x = W[i - 15], y = W[i - 2]; W[i] = W[i - 16] + ((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ x >>> 3) + W[i - 7] + ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ y >>> 10) | 0; } let [a, b, c, d, e, f, g, k] = h; for (let i = 0; i < 64; i++) { const t = k + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + (e & f ^ ~e & g) + K[i] + W[i] | 0, u = ((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + (a & b ^ a & c ^ b & c) | 0; k = g; g = f; f = e; e = d + t | 0; d = c; c = b; b = a; a = t + u | 0; } h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += k; }
function resumo(bytes) { const n = bytes.length, t = (n + 9 + 63 >> 6) << 4, m = new Int32Array(t); for (let i = 0; i < n; i++) m[i >> 2] |= bytes[i] << 24 - (i & 3) * 8; m[n >> 2] |= 0x80 << 24 - (n & 3) * 8; m[t - 1] = n * 8; const h = Int32Array.from(H0); for (let i = 0; i < t; i += 16) bloco(h, m, i); return h; }
/** Sem a API do sistema (página aberta de um jeito que ela não aparece): a mesma conta, em JavaScript, sem travar a tela. */
export async function devagar(senha, sal, voltas = VOLTAS) {
  let k = enc.encode(senha); if (k.length > 64) { const h = resumo(k); k = new Uint8Array(32); for (let i = 0; i < 32; i++) k[i] = h[i >> 2] >>> 24 - (i & 3) * 8; } const p = new Uint8Array(64); p.set(k); const pal = x => { const m = new Int32Array(16); for (let i = 0; i < 64; i++) m[i >> 2] |= (p[i] ^ x) << 24 - (i & 3) * 8; const h = Int32Array.from(H0); bloco(h, m, 0); return h; }, I = pal(0x36), O = pal(0x5c);
  const s = enc.encode(sal), g = new Uint8Array(64 + s.length + 4); g.set(p.map(b => b ^ 0x36)); g.set(s, 64); g[g.length - 1] = 1; const m = new Int32Array(16); m[8] = 0x80000000 | 0; m[15] = 96 * 8; let h = new Int32Array(8); const fora = d => { m.set(d); h.set(O); bloco(h, m, 0); }; fora(resumo(g)); const T = Int32Array.from(h), u = new Int32Array(8);
  for (let v = 1; v < voltas; v++) { m.set(h); u.set(I); bloco(u, m, 0); fora(u); for (let i = 0; i < 8; i++) T[i] ^= h[i]; if (v % 4000 === 0) await new Promise(r => setTimeout(r)); } const o = new Uint8Array(32); for (let i = 0; i < 32; i++) o[i] = T[i >> 2] >>> 24 - (i & 3) * 8; return hex(o);
}
export async function deriva(nome, senha) {
  const sal = 'natampa|' + chaveDe(nome), S = globalThis.crypto && crypto.subtle; if (!S) return devagar(senha, sal);
  try { const k = await S.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits']); return hex(new Uint8Array(await S.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(sal), iterations: VOLTAS }, k, 256))); } catch { return devagar(senha, sal); }
}
