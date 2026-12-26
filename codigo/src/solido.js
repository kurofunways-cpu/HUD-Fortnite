// O mundo sólido para quem explora o mapa: o terreno e cada triângulo de pedra, parede e tronco. Só é montado quando alguém sai da rodada.
const C = 2, N = 82, O = N * C / 2; // células de 2 m
const cel = v => Math.max(0, Math.min(N - 1, Math.floor((v + O) / C)));

/** O chão desenhado, ponto a ponto (malha polar de cena.js). */
export class Terreno {
  constructor({ v, l, na, rr }) { Object.assign(this, { v, l, na, rr }); this.ka = na / 6.283185307; }
  onde(x, z) { const r = Math.min(Math.hypot(x, z), this.rr[this.rr.length - 1] - 0.01); let i = 0, f = this.rr.length - 2; while (i < f) { const m = i + f + 1 >> 1; if (this.rr[m] <= r) i = m; else f = m - 1; } let a = Math.atan2(x, z) * this.ka; if (a < 0) a += this.na; const j = Math.floor(a) % this.na; return [i, j, a - Math.floor(a), (r - this.rr[i]) / (this.rr[i + 1] - this.rr[i])]; }
  altura(x, z) { const [i, j, u, w] = this.onde(x, z), n = this.na, v = this.v, k = (j + 1) % n, a = v[(i * n + j) * 3 + 1], b = v[(i * n + k) * 3 + 1], c = v[((i + 1) * n + j) * 3 + 1], d = v[((i + 1) * n + k) * 3 + 1]; return w >= u ? a + (c - a) * w + (d - c) * u : a + (b - a) * u + (d - b) * w; }
  /** Luz que chega ali, já calculada no cenário: três cores. */
  luz(x, z, o = [0, 0, 0]) { const [i, j, u, w] = this.onde(x, z), n = this.na, l = this.l, k = (j + 1) % n; for (let c = 0; c < 3; c++) { const q = (l[(i * n + j) * 3 + c] * (1 - u) + l[(i * n + k) * 3 + c] * u) * (1 - w) + (l[((i + 1) * n + j) * 3 + c] * (1 - u) + l[((i + 1) * n + k) * 3 + c] * u) * w, s = q / 255; o[c] = s * s * 4; } return o; }
  /** Quanto o chão sobe por metro. */
  inclina(x, z) { const e = 0.4, a = this.altura(x + e, z) - this.altura(x - e, z), b = this.altura(x, z + e) - this.altura(x, z - e); return Math.hypot(a, b) / (2 * e); }
}

export class Solido {
  /** grupos: {p, i} com posições em inteiros (vezes E); extra: triângulos soltos, 9 números cada; troncos: [x, z, raio, base, topo]. */
  constructor({ grupos, E, terreno, extra, troncos }) {
    this.t = terreno; this.E = E; this.G = grupos; this.X = extra; this.T = troncos; this.ini = []; let n = 0; for (const g of grupos) { this.ini.push(n); n += g.i.length / 3; } this.nx = n; n += extra.length / 9; this.n = n; this.vez = new Uint16Array(n); this.k = 0; this.v = new Float32Array(9); this.c = [0, 0, 0];
    const q = new Uint32Array(N * N + 1), v = this.v; const cx = id => { this.tri(id); const x0 = cel(Math.min(v[0], v[3], v[6])), x1 = cel(Math.max(v[0], v[3], v[6])), z0 = cel(Math.min(v[2], v[5], v[8])), z1 = cel(Math.max(v[2], v[5], v[8])); return [x0, x1, z0, z1]; };
    for (let id = 0; id < n; id++) { const [a, b, c, d] = cx(id); for (let z = c; z <= d; z++) for (let x = a; x <= b; x++) q[z * N + x + 1]++; } for (let i = 0; i < N * N; i++) q[i + 1] += q[i]; this.q = q; const L = this.L = new Uint32Array(q[N * N]), w = q.slice(0, N * N);
    for (let id = 0; id < n; id++) { const [a, b, c, d] = cx(id); for (let z = c; z <= d; z++) for (let x = a; x <= b; x++) L[w[z * N + x]++] = id; }
    this.TC = new Map(); for (const t of troncos) for (let z = cel(t[1] - t[2] - 1); z <= cel(t[1] + t[2] + 1); z++) for (let x = cel(t[0] - t[2] - 1); x <= cel(t[0] + t[2] + 1); x++) { const k = z * N + x; (this.TC.get(k) || this.TC.set(k, []).get(k)).push(t); }
  }
  /** Segunda camada, montada depois: pedras soltas (9 números por triângulo) e troncos. */
  mais(extra, troncos) {
    this.X = extra; const n0 = this.nx, m = extra.length / 9; this.n = n0 + m; const vz = new Uint16Array(this.n); vz.set(this.vez.subarray(0, n0)); this.vez = vz; const q = new Uint32Array(N * N + 1), v = this.v, cx = id => { this.tri(id); return [cel(Math.min(v[0], v[3], v[6])), cel(Math.max(v[0], v[3], v[6])), cel(Math.min(v[2], v[5], v[8])), cel(Math.max(v[2], v[5], v[8]))]; };
    for (let id = n0; id < this.n; id++) { const [a, b, c, d] = cx(id); for (let z = c; z <= d; z++) for (let x = a; x <= b; x++) q[z * N + x + 1]++; } for (let i = 0; i < N * N; i++) q[i + 1] += q[i]; this.q2 = q; const L = this.L2 = new Uint32Array(q[N * N]), w = q.slice(0, N * N); for (let id = n0; id < this.n; id++) { const [a, b, c, d] = cx(id); for (let z = c; z <= d; z++) for (let x = a; x <= b; x++) L[w[z * N + x]++] = id; }
    for (const t of troncos) for (let z = cel(t[1] - t[2] - 1); z <= cel(t[1] + t[2] + 1); z++) for (let x = cel(t[0] - t[2] - 1); x <= cel(t[0] + t[2] + 1); x++) { const k = z * N + x; (this.TC.get(k) || this.TC.set(k, []).get(k)).push(t); }
  }
  tri(id) { const v = this.v; if (id >= this.nx) { const k = (id - this.nx) * 9; for (let j = 0; j < 9; j++) v[j] = this.X[k + j]; return; } let g = 0; while (g + 1 < this.ini.length && this.ini[g + 1] <= id) g++; const G = this.G[g], k = (id - this.ini[g]) * 3, E = this.E; for (let j = 0; j < 3; j++) { const a = G.i[k + j] * 4; v[j * 3] = G.p[a] * E; v[j * 3 + 1] = G.p[a + 1] * E; v[j * 3 + 2] = G.p[a + 2] * E; } }
  /** Chama f para cada triângulo das células da caixa, uma vez só. */
  cada(x0, z0, x1, z1, f) { if (++this.k > 65000) { this.k = 1; this.vez.fill(0); } const k = this.k, vz = this.vez; for (let z = cel(z0), z9 = cel(z1); z <= z9; z++) for (let x = cel(x0), x9 = cel(x1); x <= x9; x++) { const c = z * N + x; for (let i = this.q[c], e = this.q[c + 1]; i < e; i++) { const id = this.L[i]; if (vz[id] === k) continue; vz[id] = k; this.tri(id); f(this.v); } if (this.q2) for (let i = this.q2[c], e = this.q2[c + 1]; i < e; i++) { const id = this.L2[i]; if (vz[id] === k) continue; vz[id] = k; this.tri(id); f(this.v); } } }

  /** O que está embaixo do ponto: a superfície mais alta que não passa de y. ny: 1 é plano, 0 é parede. */
  chao(x, y, z) {
    let h = this.t.altura(x, z), ny = 1 / Math.sqrt(1 + this.t.inclina(x, z) ** 2), pedra = false; if (h > y + 0.6) { /* dentro do morro */ }
    this.cada(x, z, x, z, v => {
      const ax = v[0], az = v[2], bx = v[3] - ax, bz = v[5] - az, cx = v[6] - ax, cz = v[8] - az, d = bx * cz - cx * bz; if (Math.abs(d) < 1e-9) return; const px = x - ax, pz = z - az, u = (px * cz - cx * pz) / d, w = (bx * pz - px * bz) / d; if (u < 0 || w < 0 || u + w > 1) return;
      const q = v[1] + (v[4] - v[1]) * u + (v[7] - v[1]) * w; if (q <= h || q > y) return; const by = v[4] - v[1], cy = v[7] - v[1], nx = by * cz - bz * cy, nY = bz * cx - bx * cz, nz = bx * cy - by * cx, l = Math.hypot(nx, nY, nz) || 1; h = q; ny = Math.abs(nY) / l; pedra = true;
    });
    return { h, ny, pedra };
  }
  /** Empurra uma pessoa (cilindro arredondado de raio r, dos pés p.y para cima) para fora do que é sólido. Devolve para onde foi empurrada. */
  empurra(p, r, base = 0.5, topo = 1.45) {
    let tx = 0, tz = 0;
    for (let volta = 0; volta < 3; volta++) {
      let mx = 0, mz = 0, md = 0;
      this.cada(p.x - r, p.z - r, p.x + r, p.z + r, v => {
        const y0 = p.y + base, y1 = p.y + topo; if (Math.max(v[1], v[4], v[7]) < y0 - r * 0.6 || Math.min(v[1], v[4], v[7]) > y1 + r * 0.6) return;
        if (Math.min(v[0], v[3], v[6]) > p.x + r || Math.max(v[0], v[3], v[6]) < p.x - r || Math.min(v[2], v[5], v[8]) > p.z + r || Math.max(v[2], v[5], v[8]) < p.z - r) return;
        for (let k = 0; k < 3; k++) { const y = y0 + (y1 - y0) * k / 2; perto(v, p.x, y, p.z, this.c); const dx = p.x - this.c[0], dy = y - this.c[1], dz = p.z - this.c[2], d2 = dx * dx + dy * dy + dz * dz; if (d2 >= r * r) continue; const d = Math.sqrt(d2) || 1e-4, h = Math.hypot(dx, dz); if (h < 1e-3) continue; const e = Math.min(r - d, r) * (d / Math.max(h, d * 0.35)); if (e > md) { md = e; mx = dx / h * e; mz = dz / h * e; } }
      });
      const T = this.TC.get(cel(p.z) * N + cel(p.x)); if (T) for (const t of T) { if (p.y + topo < t[3] || p.y + base > t[4]) continue; const dx = p.x - t[0], dz = p.z - t[1], d = Math.hypot(dx, dz) || 1e-3, e = t[2] + r + 0.12 - d; if (e > md) { md = e; mx = dx / d * e; mz = dz / d * e; } }
      if (md < 1e-4) break; p.x += mx * 1.001; p.z += mz * 1.001; tx += mx; tz += mz;
    }
    return Math.hypot(tx, tz);
  }
  /** Tem espaço para uma pessoa em pé aqui? */
  cabe(x, y, z, r = 0.3) { const p = { x, y, z }; return this.empurra(p, r, 0.6, 1.4) < 0.12; }
  /** A pedra à frente (na horizontal): distância e para onde ela está virada, ou null. */
  face(x, y, z, dx, dz, max) {
    let m = max, nx = 0, ny = 0, nz = 0; const x1 = x + dx * max, z1 = z + dz * max;
    this.cada(Math.min(x, x1), Math.min(z, z1), Math.max(x, x1), Math.max(z, z1), v => {
      if (Math.min(v[1], v[4], v[7]) > y || Math.max(v[1], v[4], v[7]) < y) return; const e1x = v[3] - v[0], e1y = v[4] - v[1], e1z = v[5] - v[2], e2x = v[6] - v[0], e2y = v[7] - v[1], e2z = v[8] - v[2], px = -dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y, d = e1x * px + e1y * py + e1z * pz; if (Math.abs(d) < 1e-9) return;
      const i = 1 / d, sx = x - v[0], sy = y - v[1], sz = z - v[2], u = (sx * px + sy * py + sz * pz) * i; if (u < 0 || u > 1) return; const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, w = (dx * qx + dz * qz) * i; if (w < 0 || u + w > 1) return; const t = (e2x * qx + e2y * qy + e2z * qz) * i; if (t < 0 || t >= m) return;
      m = t; nx = e1y * e2z - e1z * e2y; ny = e1z * e2x - e1x * e2z; nz = e1x * e2y - e1y * e2x;
    });
    if (m >= max) return null; let l = Math.hypot(nx, ny, nz) || 1; if (nx * dx + nz * dz > 0) l = -l; return { d: m, nx: nx / l, ny: ny / l, nz: nz / l };
  }
  /** Até onde dá para ir em linha reta antes de bater. */
  raio(x, y, z, dx, dy, dz, max, grande = 0.6) {
    let m = max; const x1 = x + dx * max, z1 = z + dz * max;
    this.cada(Math.min(x, x1), Math.min(z, z1), Math.max(x, x1), Math.max(z, z1), v => {
      const e1x = v[3] - v[0], e1y = v[4] - v[1], e1z = v[5] - v[2], e2x = v[6] - v[0], e2y = v[7] - v[1], e2z = v[8] - v[2], px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, d = e1x * px + e1y * py + e1z * pz; if (Math.abs(d) < 1e-9) return; const i = 1 / d, sx = x - v[0], sy = y - v[1], sz = z - v[2], u = (sx * px + sy * py + sz * pz) * i; if (u < 0 || u > 1) return; const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, w = (dx * qx + dy * qy + dz * qz) * i; if (w < 0 || u + w > 1) return; const t = (e2x * qx + e2y * qy + e2z * qz) * i;
      if (t > 0.02 && t < m) { if (Math.max(Math.abs(e1x), Math.abs(e2x), Math.abs(e1y), Math.abs(e2y), Math.abs(e1z), Math.abs(e2z)) < grande) return; m = t; }
    });
    for (let c = 0.4; c < m; c += 0.4) { const X = x + dx * c, Z = z + dz * c, Y = y + dy * c; if (this.t.altura(X, Z) + 0.25 > Y) { m = Math.max(0.05, c - 0.4); break; } const T = this.TC.get(cel(Z) * N + cel(X)); if (T) for (const t of T) if (Y > t[3] && Y < t[4] && Math.hypot(X - t[0], Z - t[1]) < t[2] + 0.12) { m = Math.max(0.05, c - 0.4); break; } }
    return m;
  }
}
/** Ponto do triângulo mais perto de (x, y, z). */
function perto(v, x, y, z, o) {
  const ax = v[0], ay = v[1], az = v[2], bx = v[3] - ax, by = v[4] - ay, bz = v[5] - az, cx = v[6] - ax, cy = v[7] - ay, cz = v[8] - az, px = x - ax, py = y - ay, pz = z - az, d1 = bx * px + by * py + bz * pz, d2 = cx * px + cy * py + cz * pz, s = (u, w) => { o[0] = ax + bx * u + cx * w; o[1] = ay + by * u + cy * w; o[2] = az + bz * u + cz * w; };
  if (d1 <= 0 && d2 <= 0) return s(0, 0); const qx = px - bx, qy = py - by, qz = pz - bz, d3 = bx * qx + by * qy + bz * qz, d4 = cx * qx + cy * qy + cz * qz; if (d3 >= 0 && d4 <= d3) return s(1, 0); const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return s(d1 / (d1 - d3), 0);
  const rx = px - cx, ry = py - cy, rz = pz - cz, d5 = bx * rx + by * ry + bz * rz, d6 = cx * rx + cy * ry + cz * rz; if (d6 >= 0 && d5 <= d6) return s(0, 1); const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return s(0, d2 / (d2 - d6)); const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + d5 - d6); return s(1 - w, w); }
  const i = 1 / (va + vb + vc); s(vb * i, vc * i);
}
