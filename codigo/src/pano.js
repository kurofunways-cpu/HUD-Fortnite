// Pano de verdade: uma malha de pontos ligados por fios, com peso, vento, atraso do movimento e colisão com o tronco, as pernas e o chão.
import * as T from 'three';
const A = new T.Vector3(), B = new T.Vector3(), H = 1 / 75, NC = 14, C = new Float32Array(NC * 24); // C: os corpos que estão perto do pano, já com as contas feitas
const FOLGA = 0.014; // o pano é uma malha: entre um ponto e outro ele corta caminho, então fica um dedo afastado da pele
/** Quanto capricha: 0 tudo, 1 menos nos outros, 2 o mínimo (celular fraco). */
export const capricho = { v: 0 };

export class Pano {
  /** nx, ny: divisões. topo(u) → posição presa ao osso (u de -1 a 1). meia(f) → meia largura na altura f. comp: comprimento. fora: para que lado cai (z). */
  constructor({ osso, nx, ny, topo, meia, comp, fora = -1, lado = 0, mat, peso = 1, sombra = true, prega = 0 }) {
    Object.assign(this, { osso, nx, ny, topo, meia, comp, fora, lado, peso, prega }); const n = this.n = (nx + 1) * (ny + 1); this.p = new Float32Array(n * 3); this.o = new Float32Array(n * 3); this.g = new T.PlaneGeometry(1, 1, nx, ny); this.mesh = new T.Mesh(this.g, mat); this.mesh.castShadow = sombra; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.matrixWorldAutoUpdate = false; this.mesh.matrixWorld.identity(); // os pontos já estão no mundo
    // fios: vizinhos, diagonais e um sim outro não (segura a dobra)
    const L = [], id = (i, j) => j * (nx + 1) + i, pt = (i, j) => { const u = i / nx * 2 - 1, f = j / ny; return [u * meia(f), -f * comp, (1 - f * 0.7) * Math.min(0.10, meia(f) * 0.4) * u * u + this.dobra(u, f)]; }, liga = (a, b, k) => { const p = pt(...a), q = pt(...b); L.push(id(...a), id(...b), Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), k); };
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { if (j < ny) liga([i, j], [i, j + 1], 1); if (i < nx) liga([i, j], [i + 1, j], 0.9); if (i < nx && j < ny) { liga([i, j], [i + 1, j + 1], 0.35); liga([i + 1, j], [i, j + 1], 0.35); } if (j < ny - 1) liga([i, j], [i, j + 2], 0.18); if (i < nx - 1) liga([i, j], [i + 2, j], 0.12); }
    { const w = nx + 1, E = []; for (let e = 0; e < L.length; e += 4) { const pa = L[e] >= w ? 1 : 0, pb = L[e + 1] >= w ? 1 : 0; if (pa + pb) E.push(L[e] * 3, L[e + 1] * 3, L[e + 2], L[e + 3] / (pa + pb), pa, pb); } this.L = Float32Array.from(E); } this.rest = 0; this.novo = true; this.fase = Math.random() * 9;
  }
  /** Pregas: o pano é mais largo que o corpo e sobra em ondas. */
  dobra(u, f) { return this.prega * Math.cos(u * 11.5) * Math.min(1, f * 1.6 + 0.12); }
  /** Volta ao caimento parado (começo de partida, mudança brusca de lugar). */
  arruma() { const m = this.osso.matrixWorld, { nx, ny, p } = this; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, f = j / ny, t = this.topo(u), k = (j * (nx + 1) + i) * 3; A.set(t[0] + (u * this.meia(f) - u * this.meia(0)), t[1], t[2] + this.fora * f * 0.10 + this.dobra(u, f)).applyMatrix4(m); p[k] = A.x; p[k + 1] = A.y - f * this.comp; p[k + 2] = A.z; } if (this.at) { const nc = this.nc, m = this.at[8]; this.nc = 0; this.at[8] = -0.17; this.empurra(-99); this.at[8] = m; this.nc = nc; } this.o.set(p); this.novo = false; } // começa atrás do corpo, mesmo que ele esteja curvado
  /** O pano vai junto com uma parte do movimento do corpo: num arranque ele balança, mas não fica para trás nem atravessa quem veste. */
  leva(dx, dy, dz, giro, cx, cz) { if (this.novo) return; const { p, o, n } = this, s = Math.sin(giro), c = Math.cos(giro) - 1; for (let k = 0; k < n * 3; k += 3) { const x = p[k] - cx, z = p[k + 2] - cz, mx = dx + x * c + z * s, mz = dz + z * c - x * s; p[k] += mx; p[k + 1] += dy; p[k + 2] += mz; o[k] += mx; o[k + 1] += dy; o[k + 2] += mz; } this.ax += dx; this.ay += dy; this.az += dz; }
  /** O corpo empurra o pano para fora. No tronco, sempre para o lado em que o pano mora (costas ou frente), nunca atravessando. */
  empurra(piso) {
    const { p, o, n, nc, lx, ly, lz, at } = this, w3 = (this.nx + 1) * 3;
    for (let k = w3; k < n * 3; k += 3) {
      let X = p[k], Y = p[k + 1], Z = p[k + 2];
      for (let c = 0; c < nc; c += NC) {
        const mx = X - C[c + 10], my = Y - C[c + 11], mz = Z - C[c + 12]; if (mx * mx + my * my + mz * mz > C[c + 13]) continue; // longe deste cilindro
        const ux = C[c + 3], uy = C[c + 4], uz = C[c + 5], x = X - C[c], y = Y - C[c + 1], z = Z - C[c + 2]; let a = (x * ux + y * uy + z * uz) * C[c + 6]; const fora = a < -0.25 || a > 1.25; a = a < 0 ? 0 : a > 1 ? 1 : a; let dx = x - ux * a, dy = y - uy * a, dz = z - uz * a; const r = C[c + 7] + C[c + 8] * a;
        if (C[c + 9] && !fora) { const e = dx * lx + dy * ly + dz * lz; if (e < 0 && dx * dx + dy * dy + dz * dz - e * e < r * r) { const g = -e * 1.04 + 0.002; X += lx * g; Y += ly * g; Z += lz * g; dx += lx * g; dy += ly * g; dz += lz * g; } } // passou para o outro lado do tronco: volta
        const d2 = dx * dx + dy * dy + dz * dz; if (d2 < r * r) { const d = Math.sqrt(d2) || 1e-5, s3 = (r - d) / d; X += dx * s3; Y += dy * s3; Z += dz * s3; } }
      if (at) { // o que mora nas costas nunca passa para a frente: nem curvado, nem com o vento
        const y = Y > at[4] ? (Y - at[4]) / Math.max(0.05, at[1] - at[4]) : 0, q = y > 1 ? 1 : y, d = (X - at[3] - (at[0] - at[3]) * q) * at[6] + (Z - at[5] - (at[2] - at[5]) * q) * at[7] - at[8]; if (d > 0) { X -= at[6] * d; Z -= at[7] * d; } }
      p[k] = X; p[k + 1] = Y; p[k + 2] = Z;
      if (p[k + 1] < piso) { p[k + 1] = piso; o[k] += (p[k] - o[k]) * 0.4; o[k + 2] += (p[k + 2] - o[k + 2]) * 0.4; }
    }
  }
  /** corpos: lista de [ax,ay,az,bx,by,bz,raio a,raio b,é tronco]. perto: quanto capricha (1 perto da câmera, 0 longe). */
  update(dt, corpos, vento, t, perto, piso = 0.03) { const longe = !perto;
    const m = this.osso.matrixWorld, { nx, ny, p, o, n, L } = this, w = nx + 1, w3 = w * 3, cv = capricho.v, h = perto ? H : H * 2; A.setFromMatrixPosition(m); if (this.novo || Math.hypot(A.x - this.ax, A.y - this.ay, A.z - this.az) > 2.2) { this.arruma(); this.ax = A.x; this.ay = A.y; this.az = A.z; } const sx = (this.sx || 0) + A.x - this.ax, sY = (this.sy || 0) + A.y - this.ay, sz = (this.sz || 0) + A.z - this.az; this.ax = A.x; this.ay = A.y; this.az = A.z;
    this.rest = Math.min(this.rest + dt, h * (perto && cv < 2 ? 3 : 2)); const alvo = this.pin || (this.pin = new Float32Array(w3)), topo = this.tp || (this.tp = Array.from({ length: w }, (_, i) => this.topo(i / nx * 2 - 1))); for (let i = 0; i < w; i++) { const c = topo[i]; B.set(c[0], c[1], c[2]).applyMatrix4(m); alvo[i * 3] = B.x; alvo[i * 3 + 1] = B.y; alvo[i * 3 + 2] = B.z; }
    const passos = Math.floor(this.rest / h); let q = 0; if (passos) this.sx = this.sy = this.sz = 0; else { this.sx = sx; this.sy = sY; this.sz = sz; } const bx = sx / (passos || 1), by = sY / (passos || 1), bz = sz / (passos || 1);
    if (!passos) { const e = (nx >> 1) * 3, x = alvo[e] - p[e], y = alvo[e + 1] - p[e + 1], z = alvo[e + 2] - p[e + 2]; for (let k = 0; k < n * 3; k += 3) { p[k] += x; p[k + 1] += y; p[k + 2] += z; o[k] += x; o[k + 1] += y; o[k + 2] += z; } } // sem passo neste quadro: o pano só acompanha o corpo
    { const e = m.elements, L = this.fora; this.lx = this.lado ? e[0] * this.lado : e[8] * L; this.ly = this.lado ? e[1] * this.lado : e[9] * L; this.lz = this.lado ? e[2] * this.lado : e[10] * L; } // para que lado do corpo este pano mora
    { // só entram na conta os corpos que encostam na caixa do pano
      let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let k = 0; k < n * 3; k += 3) { const x = p[k], y = p[k + 1], z = p[k + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      let nc = 0; for (const c of corpos) { if (nc > 23) break; const r = Math.max(c[6], c[7]) + 0.05; if (longe && c[9]) continue; if (Math.min(c[0], c[3]) - r > x1 || Math.max(c[0], c[3]) + r < x0 || Math.min(c[1], c[4]) - r > y1 || Math.max(c[1], c[4]) + r < y0 || Math.min(c[2], c[5]) - r > z1 || Math.max(c[2], c[5]) + r < z0) continue; const k = nc++ * NC, ux = c[3] - c[0], uy = c[4] - c[1], uz = c[5] - c[2]; C[k] = c[0]; C[k + 1] = c[1]; C[k + 2] = c[2]; C[k + 3] = ux; C[k + 4] = uy; C[k + 5] = uz; C[k + 6] = 1 / (ux * ux + uy * uy + uz * uz || 1); C[k + 7] = c[6] + FOLGA; C[k + 8] = c[7] - c[6]; C[k + 9] = c[8]; C[k + 10] = c[0] + ux * 0.5; C[k + 11] = c[1] + uy * 0.5; C[k + 12] = c[2] + uz * 0.5; { const e = Math.sqrt(ux * ux + uy * uy + uz * uz) * (c[8] ? 0.76 : 0.5) + Math.max(c[6], c[7]) + FOLGA; C[k + 13] = e * e; } } this.nc = nc * NC;
    }
    const voltas = perto ? cv === 0 ? 5 : cv === 1 ? 4 : 3 : cv ? 2 : 3, hh = h * h, atr = perto ? 0.982 : 0.964; if (!passos) this.empurra(piso); while (this.rest >= h) {
      this.rest -= h; q++; const g = -11.5 * this.peso * hh, s = t + q * h; for (let i = 0; i < w3; i++) { o[i] = p[i]; p[i] += (alvo[i] - p[i]) / (passos - q + 1); }
      for (let j = 1; j <= ny; j++) { const f = j / ny * hh, sy = s * 2.3 + this.fase, teto = ((1.3 + 3.4 * j / ny) * h) ** 2; for (let i = 0; i < w; i++) { const k = (j * w + i) * 3, x = p[k], y = p[k + 1], z = p[k + 2], a = f * (0.72 + 0.5 * Math.sin(sy + x * 1.9 + y * 2.7) + 0.35 * Math.sin(s * 5.1 + z * 3.1 + i * 0.9)); let vx = x - o[k] - bx, vy = y - o[k + 1] - by, vz = z - o[k + 2] - bz; const vv = vx * vx + vy * vy + vz * vz; if (vv > teto) { const e = Math.sqrt(teto / vv); vx *= e; vy *= e; vz *= e; } p[k] += (vx + bx) * atr + vento[0] * a; p[k + 1] += (vy + by) * atr + g + vento[1] * a; p[k + 2] += (vz + bz) * atr + vento[2] * a; o[k] = x; o[k + 1] = y; o[k + 2] = z; } }
      for (let it = voltas; it--;) {
        for (let e = 0, E = L.length; e < E; e += 6) { const a = L[e], b = L[e + 1], x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6, k = (d - L[e + 2]) / d * L[e + 3], ka = k * L[e + 4], kb = k * L[e + 5]; p[a] += x * ka; p[a + 1] += y * ka; p[a + 2] += z * ka; p[b] -= x * kb; p[b + 1] -= y * kb; p[b + 2] -= z * kb; }
        if (it !== 0 && it !== 2) continue; // o corpo empurra o pano no meio da conta e, sempre, na última volta
        this.empurra(piso);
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

// ---------- formato do corpo para os panos
/** Mede o corpo de verdade (parado, de pé) e monta os cilindros em que os panos esbarram: cada um segue um osso e tem o raio de cada ponta. */
export function molda(geo, juntas, B) {
  const P = geo.attributes.position, J = geo.attributes.skinIndex, W = geo.attributes.skinWeight, n = P.count, D = new Uint8Array(n); for (let i = 0; i < n; i++) { let b = 0, w = -1; for (let k = 0; k < 4; k++) { const v = W.getComponent(i, k); if (v > w) { w = v; b = J.getComponent(i, k); } } D[i] = b; }
  // corta o corpo numa altura (ou, nos braços, num comprimento) e devolve os limites do corte: [x0, x1, z0, z1]
  const I = geo.index.array, corte = (eixo, v, ossos, s = 0) => { const X = [], Z = []; for (let f = 0; f < I.length; f += 3) { if (!ossos.includes(D[I[f]]) && !ossos.includes(D[I[f + 1]]) && !ossos.includes(D[I[f + 2]])) continue; for (let e = 0; e < 3; e++) { const a = I[f + e], b = I[f + (e + 1) % 3], va = eixo ? P.getX(a) : P.getY(a), vb = eixo ? P.getX(b) : P.getY(b); if ((va - v) * (vb - v) > 0 || va === vb) continue; const k = (v - va) / (vb - va), xa = eixo ? P.getY(a) : P.getX(a), xb = eixo ? P.getY(b) : P.getX(b), x = xa + (xb - xa) * k; if (s && x * s < 0) continue; X.push(x); Z.push(P.getZ(a) + (P.getZ(b) - P.getZ(a)) * k); } } return [X, Z]; };
  const faixa = (eixo, v, e, ossos, s = 0) => { const X = [], Z = []; for (const d of [-e, 0, e]) { const [x, z] = corte(eixo, v + d, ossos, s); X.push(...x); Z.push(...z); } if (X.length < 6) return null; const q = (L, k) => { L.sort((a, b) => a - b); return L[Math.round((L.length - 1) * k)]; }; return [q(X, 0.02), q(X, 0.98), q(Z, 0.02), q(Z, 0.98)]; };
  const T0 = [0, 1, 2, 3], out = { costas: [], frente: [] }, poe = (L, osso, a, ra, b, rb, tronco) => { const j = juntas[osso]; L.push({ osso, a: a.map((v, i) => v - j[i]), b: b.map((v, i) => v - j[i]), ra, rb, tronco, fino: osso >= 6 && osso <= 13 || osso === B('foot_l') || osso === B('foot_r') ? 1 : 0 }); };
  const y = i => juntas[i][1], alturas = [[3, y(4) - 0.10, y(3) - 0.10], [2, y(3) - 0.10, y(1) + 0.01], [0, y(1) + 0.01, y(0) - 0.05]];
  for (const [osso, ya, yb] of alturas) { const a = faixa(0, ya, 0.035, T0), b = faixa(0, yb, 0.035, osso ? T0 : [...T0, B('thigh_l'), B('thigh_r')]); if (!a || !b) continue; const c = q => { const hz = (q[3] - q[2]) / 2, hx = Math.min(0.19, (q[1] - q[0]) / 2); return [hz, (q[3] + q[2]) / 2, Math.max(0.02, hx - hz)]; }, [ra, za, xa] = c(a), [rb, zb, xb] = c(b); for (const s of [-1, 1]) { const A = [s * xa, ya, za], Bq = [s * xb, yb, zb]; poe(out.costas, osso, A, ra, Bq, rb, 1); if (!osso) poe(out.frente, osso, A, ra, Bq, rb, 1); } }
  for (const [l, s] of [['l', 1], ['r', -1]]) {
    const c = B('thigh_' + l), k = B('calf_' + l), f = B('foot_' + l), bl = B('ball_' + l), yc = y(c), yk = y(k), yf = y(f);
    for (const [osso, ya, yb, os] of [[c, yc - 0.10, yk + 0.05, [c]], [k, yk - 0.05, yf + 0.08, [k]]]) { const a = faixa(0, ya, 0.05, os, s), b = faixa(0, yb, 0.05, os, s); if (!a || !b) continue; for (const [L, lado] of [[out.costas, -1], [out.frente, 1]]) { const m = q => { const hx = (q[1] - q[0]) / 2, hz = (q[3] - q[2]) / 2, r = Math.min(0.125, (hx + hz) / 2); return [[(q[0] + q[1]) / 2, 0, lado < 0 ? q[2] + r : q[3] - r], r]; }, [A, ra] = m(a), [Bq, rb] = m(b); A[1] = ya; Bq[1] = yb; poe(L, osso, A, ra, Bq, rb, 0); } }
    poe(out.costas, f, [juntas[f][0], yf - 0.02, juntas[f][2] - 0.02], 0.065, [juntas[bl][0], 0.05, juntas[bl][2]], 0.05, 0);
    const u = B('upperarm_' + l), e = B('lowerarm_' + l), h = B('hand_' + l), X = i => juntas[i][0]; for (const [osso, xa, xb] of [[u, X(u), X(e)], [e, X(e), X(h)]]) { const a = faixa(1, xa + (xb - xa) * 0.2, 0.05, [osso], 0), b = faixa(1, xa + (xb - xa) * 0.8, 0.05, [osso], 0); if (!a || !b) continue; const m = q => [(q[0] + q[1]) / 2, (q[2] + q[3]) / 2, Math.min(0.095, (q[1] - q[0] + q[3] - q[2]) / 4 + 0.004)], [ay, az, ra] = m(a), [by, bz, rb] = m(b); poe(out.costas, osso, [xa, ay, az], ra, [xb, by, bz], rb, 0); }
  }
  { // bolsa ou fivela que salta das costas: vira um cilindro deitado, para a capa passar por cima
    let pior = null; const TQ = [...T0, B('thigh_l'), B('thigh_r')]; for (let v = y(0) - 0.02; v < y(4) - 0.14; v += 0.02) { const [X, Z] = corte(0, v, TQ); if (Z.length < 6) continue; const z0 = Math.min(...Z), a = Math.max(0, Math.min(1, (y(3) - 0.1 - v) / (y(3) - y(0)))), base = out.costas[0], liso = juntas[3][2] + base.a[2] - base.ra; if (liso - z0 > 0.025 && (!pior || z0 < pior[1])) { const L = X.filter((_, i) => Z[i] < z0 + 0.035).map(Math.abs); pior = [v, z0, Math.max(0.05, ...L)]; } }
    if (pior) poe(out.costas, pior[0] > y(1) ? 2 : 0, [pior[2] - 0.02, pior[0], pior[1] + 0.06], 0.066, [0.02 - pior[2], pior[0], pior[1] + 0.06], 0.066, 1); }
  const ul = juntas[B('upperarm_l')], ur = juntas[B('upperarm_r')]; poe(out.costas, 3, [ul[0], ul[1] - 0.01, ul[2] + 0.005], 0.088, [ur[0], ur[1] - 0.01, ur[2] + 0.005], 0.088, 1);
  return out;
}
/** Tecido desenhado um dedo mais perto da câmera do que está: o que sobra de pele na dobra não aparece por cima. */
export function porCima(m, dedo = 0.018) { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n { vec4 q = mvPosition; q.xyz *= 1. - ${dedo.toFixed(3)} / max(length(q.xyz), .2); q = projectionMatrix * q; gl_Position.z = q.z / q.w * gl_Position.w; }`); }; m.customProgramCacheKey = () => 'pano' + dedo; return m; }
