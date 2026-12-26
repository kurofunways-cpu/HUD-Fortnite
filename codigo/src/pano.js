// Pano de verdade: uma malha de pontos ligados por fios, com peso, vento, atraso do movimento e colisão com o tronco, as pernas e o chão.
import * as T from 'three';
const A = new T.Vector3(), B = new T.Vector3(), H = 1 / 75, C = new Float32Array(8 * 11); // C: os corpos que estão perto do pano, já com as contas feitas
/** Quanto capricha: 0 tudo, 1 menos nos outros, 2 o mínimo (celular fraco). */
export const capricho = { v: 0 };

export class Pano {
  /** nx, ny: divisões. topo(u) → posição presa ao osso (u de -1 a 1). meia(f) → meia largura na altura f. comp: comprimento. fora: para que lado cai (z). */
  constructor({ osso, nx, ny, topo, meia, comp, fora = -1, mat, peso = 1, sombra = true, prega = 0 }) {
    Object.assign(this, { osso, nx, ny, topo, meia, comp, fora, peso, prega }); const n = this.n = (nx + 1) * (ny + 1); this.p = new Float32Array(n * 3); this.o = new Float32Array(n * 3); this.g = new T.PlaneGeometry(1, 1, nx, ny); this.mesh = new T.Mesh(this.g, mat); this.mesh.castShadow = sombra; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.matrixWorldAutoUpdate = false; this.mesh.matrixWorld.identity(); // os pontos já estão no mundo
    // fios: vizinhos, diagonais e um sim outro não (segura a dobra)
    const L = [], id = (i, j) => j * (nx + 1) + i, pt = (i, j) => { const u = i / nx * 2 - 1, f = j / ny; return [u * meia(f), -f * comp, (1 - f * 0.7) * Math.min(0.10, meia(f) * 0.4) * u * u + this.dobra(u, f)]; }, liga = (a, b, k) => { const p = pt(...a), q = pt(...b); L.push(id(...a), id(...b), Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), k); };
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { if (j < ny) liga([i, j], [i, j + 1], 1); if (i < nx) liga([i, j], [i + 1, j], 0.9); if (i < nx && j < ny) { liga([i, j], [i + 1, j + 1], 0.35); liga([i + 1, j], [i, j + 1], 0.35); } if (j < ny - 1) liga([i, j], [i, j + 2], 0.18); if (i < nx - 1) liga([i, j], [i + 2, j], 0.12); }
    { const w = nx + 1, E = []; for (let e = 0; e < L.length; e += 4) { const pa = L[e] >= w ? 1 : 0, pb = L[e + 1] >= w ? 1 : 0; if (pa + pb) E.push(L[e] * 3, L[e + 1] * 3, L[e + 2], L[e + 3] / (pa + pb), pa, pb); } this.L = Float32Array.from(E); } this.rest = 0; this.novo = true; this.fase = Math.random() * 9;
  }
  /** Pregas: o pano é mais largo que o corpo e sobra em ondas. */
  dobra(u, f) { return this.prega * Math.cos(u * 11.5) * Math.min(1, f * 1.6 + 0.12); }
  /** Volta ao caimento parado (começo de partida, mudança brusca de lugar). */
  arruma() { const m = this.osso.matrixWorld, { nx, ny, p } = this; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, f = j / ny, t = this.topo(u), k = (j * (nx + 1) + i) * 3; A.set(t[0] + (u * this.meia(f) - u * this.meia(0)), t[1], t[2] + this.fora * f * 0.10 + this.dobra(u, f)).applyMatrix4(m); p[k] = A.x; p[k + 1] = A.y - f * this.comp; p[k + 2] = A.z; } this.o.set(p); this.novo = false; }
  /** corpos: lista de [ax,ay,az,bx,by,bz,raio]. perto: quanto capricha (1 perto da câmera, 0 longe). */
  update(dt, corpos, vento, t, perto, piso = 0.03) {
    const m = this.osso.matrixWorld, { nx, ny, p, o, n, L } = this, w = nx + 1, w3 = w * 3, cv = capricho.v, h = perto ? H : H * 2; A.setFromMatrixPosition(m); if (this.novo || Math.hypot(A.x - this.ax, A.y - this.ay, A.z - this.az) > 2.2) this.arruma(); this.ax = A.x; this.ay = A.y; this.az = A.z;
    this.rest = Math.min(this.rest + dt, h * (perto && cv < 2 ? 3 : 2)); const alvo = this.pin || (this.pin = new Float32Array(w3)), topo = this.tp || (this.tp = Array.from({ length: w }, (_, i) => this.topo(i / nx * 2 - 1))); for (let i = 0; i < w; i++) { const c = topo[i]; B.set(c[0], c[1], c[2]).applyMatrix4(m); alvo[i * 3] = B.x; alvo[i * 3 + 1] = B.y; alvo[i * 3 + 2] = B.z; }
    const passos = Math.floor(this.rest / h); let q = 0;
    if (!passos) { const e = (nx >> 1) * 3, x = alvo[e] - p[e], y = alvo[e + 1] - p[e + 1], z = alvo[e + 2] - p[e + 2]; for (let k = 0; k < n * 3; k += 3) { p[k] += x; p[k + 1] += y; p[k + 2] += z; o[k] += x; o[k + 1] += y; o[k + 2] += z; } } // sem passo neste quadro: o pano só acompanha o corpo
    else { // só entram na conta os corpos que encostam na caixa do pano
      let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let k = 0; k < n * 3; k += 3) { const x = p[k], y = p[k + 1], z = p[k + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      let nc = 0; for (const c of corpos) { const r = c[6] + 0.12; if (Math.min(c[0], c[3]) - r > x1 || Math.max(c[0], c[3]) + r < x0 || Math.min(c[1], c[4]) - r > y1 || Math.max(c[1], c[4]) + r < y0 || Math.min(c[2], c[5]) - r > z1 || Math.max(c[2], c[5]) + r < z0) continue; const k = nc++ * 8, ux = c[3] - c[0], uy = c[4] - c[1], uz = c[5] - c[2]; C[k] = c[0]; C[k + 1] = c[1]; C[k + 2] = c[2]; C[k + 3] = ux; C[k + 4] = uy; C[k + 5] = uz; C[k + 6] = 1 / (ux * ux + uy * uy + uz * uz || 1); C[k + 7] = c[6]; } this.nc = nc * 8;
    }
    const voltas = perto ? cv === 0 ? 5 : cv === 1 ? 4 : 3 : cv ? 2 : 3, hh = h * h, atr = perto ? 0.982 : 0.964, nc = this.nc; while (this.rest >= h) {
      this.rest -= h; q++; const g = -11.5 * this.peso * hh, s = t + q * h; for (let i = 0; i < w3; i++) { o[i] = p[i]; p[i] += (alvo[i] - p[i]) / (passos - q + 1); }
      for (let j = 1; j <= ny; j++) { const f = j / ny * hh, sy = s * 2.3 + this.fase; for (let i = 0; i < w; i++) { const k = (j * w + i) * 3, x = p[k], y = p[k + 1], z = p[k + 2], a = f * (0.72 + 0.5 * Math.sin(sy + x * 1.9 + y * 2.7) + 0.35 * Math.sin(s * 5.1 + z * 3.1 + i * 0.9)); p[k] += (x - o[k]) * atr + vento[0] * a; p[k + 1] += (y - o[k + 1]) * atr + g + vento[1] * a; p[k + 2] += (z - o[k + 2]) * atr + vento[2] * a; o[k] = x; o[k + 1] = y; o[k + 2] = z; } }
      for (let it = voltas; it--;) {
        for (let e = 0, E = L.length; e < E; e += 6) { const a = L[e], b = L[e + 1], x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6, k = (d - L[e + 2]) / d * L[e + 3], ka = k * L[e + 4], kb = k * L[e + 5]; p[a] += x * ka; p[a + 1] += y * ka; p[a + 2] += z * ka; p[b] -= x * kb; p[b + 1] -= y * kb; p[b + 2] -= z * kb; }
        if (it & 1) continue; // o corpo empurra o pano volta sim, volta não, e sempre na última
        for (let k = w3; k < n * 3; k += 3) { for (let c = 0; c < nc; c += 8) { const ux = C[c + 3], uy = C[c + 4], uz = C[c + 5], x = p[k] - C[c], y = p[k + 1] - C[c + 1], z = p[k + 2] - C[c + 2]; let a = (x * ux + y * uy + z * uz) * C[c + 6]; a = a < 0 ? 0 : a > 1 ? 1 : a; const dx = x - ux * a, dy = y - uy * a, dz = z - uz * a, d2 = dx * dx + dy * dy + dz * dz, r = C[c + 7]; if (d2 < r * r) { const d = Math.sqrt(d2) || 1e-5, s3 = (r - d) / d; p[k] += dx * s3; p[k + 1] += dy * s3; p[k + 2] += dz * s3; } } if (p[k + 1] < piso) { p[k + 1] = piso; o[k] += (p[k] - o[k]) * 0.4; o[k + 2] += (p[k + 2] - o[k + 2]) * 0.4; } }
      }
    }
    const P = this.g.attributes.position, N = this.g.attributes.normal, v = N.array; P.array.set(p); P.needsUpdate = N.needsUpdate = true; // para que lado o pano está virado, pelos vizinhos de cada ponto
    for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k += 3) { const a = i ? k - 3 : k, b = i < nx ? k + 3 : k, c = j ? k - w3 : k, d = j < ny ? k + w3 : k, ax = p[b] - p[a], ay = p[b + 1] - p[a + 1], az = p[b + 2] - p[a + 2], bx = p[c] - p[d], by = p[c + 1] - p[d + 1], bz = p[c + 2] - p[d + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); v[k] = x * l; v[k + 1] = y * l; v[k + 2] = z * l; }
  }
  dispose() { this.g.dispose(); }
}
/** Peça dura pendurada (mochila, chapéu): balança com o arranque, a freada e o pulo. */
export class Mola {
  constructor(obj, ganho, k = 130, c = 9) { Object.assign(this, { obj, ganho, k, c, x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0 }); this.p0 = obj.position.clone(); }
  update(dt, ax, ay, az) { const h = Math.min(dt, 0.03), G = this.ganho; this.vx += (-this.x * this.k - this.vx * this.c + az * G) * h; this.vz += (-this.z * this.k - this.vz * this.c - ax * G) * h; this.vy += (-this.y * this.k * 1.4 - this.vy * this.c - ay * G * 0.10) * h; this.x += this.vx * h; this.z += this.vz * h; this.y += this.vy * h; const L = v => Math.max(-0.35, Math.min(0.35, v)); this.obj.rotation.x = L(this.x); this.obj.rotation.z = L(this.z); this.obj.position.y = this.p0.y + Math.max(-0.05, Math.min(0.05, this.y)); }
}
