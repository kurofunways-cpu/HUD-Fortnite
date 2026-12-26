// A água da lagoa com física: uma malha de 0,4 m onde cada ponto sobe e desce puxado pelos vizinhos. As ondas nascem de quem anda, nada ou cai, correm mais
// devagar no raso, batem nas pedras e voltam. O desenho lê essa altura numa textura pequena; o que boia segue a mesma altura.
import * as T from 'three';
import { kit, QUEDA, tex } from './world.js';
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), PASSO = 1 / 60;

export class Onda {
  /** cena.agua: altura, limites e fundura; agua: a malha de água do cenário (os uniformes uOnda, uOndaR e uOn já estão no desenho dela). */
  constructor(scene, { a, agua, fumo }) {
    this.y = a.y; const W = this.W = Math.round((a.x[1] - a.x[0]) / 0.4), H = this.H = Math.round((a.z[1] - a.z[0]) / 0.4), n = W * H; this.x0 = a.x[0]; this.z0 = a.z[0]; this.dx = (a.x[1] - a.x[0]) / W; this.dz = (a.z[1] - a.z[0]) / H; this.h = new Float32Array(n); this.v = new Float32Array(n); this.e = new Float32Array(n); this.kx = new Float32Array(n); this.kz = new Float32Array(n); this.f = new Float32Array(n);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = (i + 0.5) / W * (a.nx - 1), w = (j + 0.5) / H * (a.nz - 1), p = Math.min(a.nx - 2, Math.floor(u)), q = Math.min(a.nz - 2, Math.floor(w)), s = u - p, t = w - q, k = q * a.nx + p; this.f[j * W + i] = (a.d[k] * (1 - s) + a.d[k + 1] * s) * (1 - t) + (a.d[k + a.nx] * (1 - s) + a.d[k + a.nx + 1] * s) * t; }
    // c² entre dois vizinhos: fundo corre a 5 m/s, no raso quase para, e em pedra não passa (a onda volta)
    const c2 = d => d <= 0.02 ? 0 : (Math.min(5, 1.2 + 3.6 * Math.sqrt(d)) * PASSO / 0.4) ** 2; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; if (i < W - 1) this.kx[k] = c2(Math.min(this.f[k], this.f[k + 1])); if (j < H - 1) this.kz[k] = c2(Math.min(this.f[k], this.f[k + W])); }
    this.px = new Uint8Array(n * 4); this.t = new T.DataTexture(this.px, W, H, T.RGBAFormat, T.UnsignedByteType); this.t.magFilter = this.t.minFilter = T.LinearFilter; const u = this.u = agua.material.uniforms; u.uOnda.value = this.t; u.uOndaR.value.set(this.x0, this.z0, 1 / (W * this.dx), 1 / (H * this.dz)); this.sobra = 0; this.dorme = 9; this.corpos = new Map(); this.cx = 0;
    // gotas: voam, caem e cada uma faz o seu anel
    const N = this.N = 220, g = new T.BufferGeometry(); this.gp = new Float32Array(N * 3).fill(-99); this.gv = new Float32Array(N * 3); this.gs = new Float32Array(N); g.setAttribute('position', new T.BufferAttribute(this.gp, 3)); g.setAttribute('aS', new T.BufferAttribute(this.gs, 1)); this.pxg = { value: 600 }; this.i = 0;
    this.gotas = new T.Points(g, kit.pinta({ uniforms: { ...kit.comum(), uPx: this.pxg }, transparent: true, depthWrite: false, vertexShader: 'attribute float aS; uniform float uPx; varying float vD; varying vec3 vP; void main(){ vP = position; vec4 v = viewMatrix * vec4(position, 1.0); vD = -v.z; gl_Position = projectionMatrix * v; gl_PointSize = aS * uPx / max(-v.z, 0.5); }', fragmentShader: `varying float vD; varying vec3 vP; ${kit.NEVOA}
void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float r = dot(p, p); if (r > 1.0) discard; float br = smoothstep(0.35, 0.0, distance(p, vec2(-0.3, -0.35))); vec3 c = mix(vec3(0.42, 0.62, 0.68), vec3(0.92, 1.0, 1.02), 0.35 + 0.65 * r) + br * 1.6; gl_FragColor = vec4(nevoa(c, vD, vP.y), 0.35 + 0.55 * r + br * 0.4); ${kit.FIM} }` })); this.gotas.frustumCulled = false; this.gotas.renderOrder = 6; this.gotas.visible = false; scene.add(this.gotas);
    // a coroa de água que abre em volta da queda e o jato que sobe no meio logo depois
    const cg = new T.PlaneGeometry(1, 1, 40, 7); this.coroas = Array.from({ length: 3 }, () => { const m = new T.Mesh(cg, kit.pinta({ uniforms: { ...kit.comum(), k: { value: 0 }, fo: { value: 1 }, sm: { value: 0 }, uEsp: { value: tex('espuma', { srgb: false }) } }, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: `uniform float k, fo, sm; varying vec2 vU; varying float vD, vT; varying vec3 vP; void main(){ vU = uv; float a = uv.x * 6.28318, v = uv.y, d = 0.6 + 0.4 * sin(a * 9.0 + sm * 7.0) * sin(a * 4.0 + sm * 3.0) + 0.25 * sin(a * 23.0 + sm); vec3 p;
      #ifdef JATO
      float t = clamp((k - 0.22) / 0.78, 0.0, 1.0), h = 4.0 * t * (1.0 - t); float r = (0.30 * (1.0 - v) * (1.0 - v) + 0.055 + 0.07 * smoothstep(0.80, 0.95, v)) * (1.2 - 0.6 * t) * sqrt(fo); p = vec3(sin(a) * r, h * v * 2.5 * fo, cos(a) * r); vT = step(0.001, t);
      #else
      float s = sqrt(k), h = 4.0 * k * (1.0 - k) * (1.0 - 0.35 * k); float r = (0.30 + 1.65 * s) * (1.0 + 0.55 * v * v) * fo; p = vec3(sin(a) * r, h * pow(v, 0.8) * (0.55 + 0.75 * d) * 1.75 * fo - 0.1, cos(a) * r); vT = 1.0;
      #endif
      vP = (modelMatrix * vec4(p, 1.0)).xyz; vec4 q = viewMatrix * vec4(vP, 1.0); vD = -q.z; gl_Position = projectionMatrix * q; }`, fragmentShader: `uniform sampler2D uEsp; uniform float k, sm; varying vec2 vU; varying float vD, vT; varying vec3 vP; ${kit.NEVOA}
void main(){ if (vT < 0.5) discard; float e = texture2D(uEsp, vec2(vU.x * 3.0 + sm, vU.y * 0.8 - k * 1.2)).r * 0.6 + texture2D(uEsp, vec2(vU.x * 7.0, vU.y * 1.7 - k * 2.0 + sm)).g * 0.5; float a = smoothstep(0.30 + 0.55 * k * k, 0.62 + 0.45 * k, e + 0.30 * vU.y * (1.0 - k)); 
      #ifdef JATO
      a *= 1.0 - smoothstep(0.55, 0.82, k);
      #endif
      a *= (1.0 - smoothstep(0.75, 1.0, k)) * smoothstep(1.0, 0.86, vU.y); if (a < 0.02) discard; vec3 c = mix(vec3(0.20, 0.46, 0.48), vec3(1.05, 1.12, 1.14), smoothstep(0.25, 0.75, e + vU.y * 0.25)); gl_FragColor = vec4(nevoa(c, vD, vP.y), a * 0.92); ${kit.FIM} }` })); m.frustumCulled = false; m.renderOrder = 5.5; m.visible = false; const j = new T.Mesh(cg, m.material.clone()); j.material.defines = { ...m.material.defines, JATO: 1 }; j.frustumCulled = false; j.renderOrder = 5.6; j.visible = false; scene.add(m, j); return { m, j, t: 9, dur: 1 }; }); this.ic = 0;
    // coisas que boiam: troncos curtos e cocos. Sobem e viram com a onda, são empurrados e voltam a derivar
    const casca = tex('casca', { flip: true }), tg = new T.CylinderGeometry(0.17, 0.20, 1.5, 9, 1).rotateZ(Math.PI / 2), co = new T.IcosahedronGeometry(0.17, 2); this.boias = []; const lugar = i => { for (let k = 0; k < 60; k++) { const x = this.x0 + 3 + ((i * 7.31 + k * 3.77) % 1 + 1) % 1 * 0 + ((Math.sin(i * 12.9 + k * 78.2) * 43758.5) % 1 + 1) % 1 * (W * this.dx - 6), z = this.z0 + 4 + ((Math.sin(i * 39.3 + k * 11.1) * 24634.6) % 1 + 1) % 1 * (H * this.dz - 8); if (this.fundo(x, z) > 0.8) return [x, z]; } return [2, -40]; };
    this.toras = new T.InstancedMesh(tg, new T.MeshStandardMaterial({ map: casca, color: '#9a8468', roughness: 0.95 }), 6); this.cocos = new T.InstancedMesh(co, new T.MeshStandardMaterial({ color: '#4a2f18', roughness: 0.85 }), 9); for (const m of [this.toras, this.cocos]) { m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.visible = false; m.renderOrder = 1; scene.add(m); }
    for (let i = 0; i < 15; i++) { const [x, z] = lugar(i); this.boias.push({ m: i < 6 ? this.toras : this.cocos, i: i < 6 ? i : i - 6, x, z, vx: 0, vz: 0, a: i * 1.3, va: 0, y: this.y, vy: 0, r: i < 6 ? 0.55 : 0.18, tora: i < 6, rx: 0, rz: 0 }); } this.O = new T.Object3D(); this.O.rotation.order = 'YXZ';
  }
  k(x, z) { const i = Math.floor((x - this.x0) / this.dx), j = Math.floor((z - this.z0) / this.dz); return i < 1 || j < 1 || i > this.W - 2 || j > this.H - 2 ? -1 : j * this.W + i; }
  fundo(x, z) { const k = this.k(x, z); return k < 0 ? -1 : this.f[k]; }
  altura(x, z) { const k = this.k(x, z); return k < 0 ? 0 : this.h[k]; }
  /** Empurra a água para cima (ou para baixo) num círculo macio. */
  mexe(x, z, r, q, vel = false) {
    const A = vel ? this.v : this.h, i0 = Math.max(1, Math.floor((x - r * 2 - this.x0) / this.dx)), i1 = Math.min(this.W - 2, Math.ceil((x + r * 2 - this.x0) / this.dx)), j0 = Math.max(1, Math.floor((z - r * 2 - this.z0) / this.dz)), j1 = Math.min(this.H - 2, Math.ceil((z + r * 2 - this.z0) / this.dz)), s = 1 / (r * r); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * this.W + i; if (this.f[k] <= 0.02) continue; const dx = this.x0 + (i + 0.5) * this.dx - x, dz = this.z0 + (j + 0.5) * this.dz - z; A[k] += q * Math.exp(-(dx * dx + dz * dz) * s); } this.dorme = 0;
  }
  espuma(x, z, r, q) { const i0 = Math.max(1, Math.floor((x - r - this.x0) / this.dx)), i1 = Math.min(this.W - 2, Math.ceil((x + r - this.x0) / this.dx)), j0 = Math.max(1, Math.floor((z - r - this.z0) / this.dz)), j1 = Math.min(this.H - 2, Math.ceil((z + r - this.z0) / this.dz)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * this.W + i, d = Math.hypot(this.x0 + (i + 0.5) * this.dx - x, this.z0 + (j + 0.5) * this.dz - z) / r; if (d < 1) this.e[k] = Math.min(1, this.e[k] + q * (1 - d * d)); } }
  gota(x, y, z, vx, vy, vz, s) { const i = this.i = (this.i + 1) % this.N, j = i * 3; this.gp[j] = x; this.gp[j + 1] = y; this.gp[j + 2] = z; this.gv[j] = vx; this.gv[j + 1] = vy; this.gv[j + 2] = vz; this.gs[i] = s; this.voam = true; }
  /** Alguém caiu na água: f vai de 0 (entrou andando) a 1 (mergulho do alto). */
  cai(x, z, f) {
    if (this.fundo(x, z) < 0.05) return; const r = 0.55 + 0.75 * f; this.mexe(x, z, r, -0.30 - 0.75 * f); this.mexe(x, z, r * 2.1, 0.06 + 0.17 * f); this.espuma(x, z, 0.8 + 2.4 * f, 0.5 + 0.5 * f); this.volta = this.volta || []; this.volta.push({ x, z, t: 0.24 + 0.16 * f, f }); if (f < 0.12) return;
    const c = this.coroas[this.ic = (this.ic + 1) % 3]; c.t = 0; c.dur = 0.62 + 0.55 * f; for (const m of [c.m, c.j]) { m.position.set(x, this.y, z); m.material.uniforms.fo.value = 0.42 + 0.85 * f; m.material.uniforms.sm.value = Math.random() * 9; }
    const n = Math.round(14 + 74 * f); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, q = 0.3 + Math.random() * 0.7, s = (1.4 + 3.6 * f) * q; this.gota(x + Math.sin(a) * r * 0.7, this.y + 0.15, z + Math.cos(a) * r * 0.7, Math.sin(a) * s, (3 + 7.5 * f) * (0.45 + Math.random() * 0.6), Math.cos(a) * s, 0.045 + Math.random() ** 3 * 0.12); }
  }
  /** Quem anda ou nada: empurra a água por onde passa. Devolve a força da queda quando entra na água caindo. */
  corpo(id, w, dt) {
    let q = this.corpos.get(id); if (!q) { q = { x: w.x, y: w.y, z: w.z, p: 0 }; this.corpos.set(id, q); } const d = this.fundo(w.x, w.z); let bateu = 0; q.visto = 1; const vy = (w.y - q.y) / Math.max(dt, 1e-3), an = Math.hypot(w.x - q.x, w.z - q.z), topo = this.y + this.altura(w.x, w.z);
    if (d > 0.05 && an < 3) {
      if (q.y > topo && w.y <= topo && vy < -2.5) { bateu = cl((-vy - 3) / 20, 0.08, 1); this.cai(w.x, w.z, bateu); }
      const dentro = cl((topo - w.y) / 0.9) * (w.y > this.y - 2.2 ? 1 : 0); if (dentro > 0.05 && an > 0.001) { const f = 0.115 * dentro * Math.min(1, an / dt / 2.5); this.mexe(q.x, q.z, 0.45, f); this.mexe(w.x, w.z, 0.45, -f); q.p += an; if (q.p > 0.75) { q.p = 0; const v = an / dt; if (v > 1.6) { this.espuma(w.x, w.z, 0.55, 0.35); for (let i = 0; i < 3 + v * 0.5; i++) { const a = Math.random() * 6.283; this.gota(w.x + Math.sin(a) * 0.25, topo + 0.05, w.z + Math.cos(a) * 0.25, Math.sin(a) * 0.9 + (w.vx || 0) * 0.35, 1.2 + Math.random() * 2.2, Math.cos(a) * 0.9 + (w.vz || 0) * 0.35, 0.035 + Math.random() * 0.045); } this.pisou = true; } } }
      // sai do fundo: a água estufa antes
      if (q.y < this.y - 0.5 && w.y >= this.y - 0.5) { this.mexe(w.x, w.z, 0.7, 0.16); this.espuma(w.x, w.z, 0.9, 0.5); }
    }
    q.x = w.x; q.y = w.y; q.z = w.z; return bateu;
  }
  passo(dt, liga, gente) {
    const u = this.u, on = liga ? 1 : 0; if (u.uOn.value !== on) { u.uOn.value = on; this.toras.visible = this.cocos.visible = !!on; if (!on) { this.h.fill(0); this.v.fill(0); this.e.fill(0); this.gotas.visible = false; for (const c of this.coroas) c.m.visible = c.j.visible = false; this.corpos.clear(); } } if (!on) return;
    for (const [id, q] of this.corpos) if (!q.visto) this.corpos.delete(id); else q.visto = 0;
    if (this.volta) { for (const v of this.volta) { v.t -= dt; if (v.t <= 0) { this.mexe(v.x, v.z, 0.5 + 0.4 * v.f, 0.22 + 0.62 * v.f); if (v.f > 0.3) for (let i = 0; i < 10; i++) this.gota(v.x, this.y + 0.4, v.z, (Math.random() - 0.5) * 1.6, 3 + Math.random() * 5 * v.f + 1, (Math.random() - 0.5) * 1.6, 0.05 + Math.random() * 0.07); } } this.volta = this.volta.filter(v => v.t > 0); }
    { const a = Math.random() * 6.283; this.mexe(QUEDA.x + (Math.random() - 0.5) * 8, this.z0 + 4.6 + Math.random() * 1.8, 0.7, (Math.random() - 0.5) * 0.11); this.cx += dt; if (Math.random() < dt * 1.6) { const x = this.x0 + 4 + Math.random() * (this.W * this.dx - 8), z = this.z0 + 5 + Math.random() * (this.H * this.dz - 10); this.mexe(x, z, 0.4, -0.05); } } // a cachoeira nunca para de fazer onda, e às vezes um peixe encosta na superfície
    this.sobra = Math.min(this.sobra + dt, PASSO * 3); while (this.sobra >= PASSO) { this.sobra -= PASSO; this.simula(); } this.pinta(); this.boia(dt, gente); this.voa(dt);
    for (const c of this.coroas) { c.t += dt; const k = c.t / c.dur; c.m.visible = k < 1; c.j.visible = c.t / (c.dur * 1.25) < 1; c.m.material.uniforms.k.value = Math.min(1, k); c.j.material.uniforms.k.value = Math.min(1, c.t / (c.dur * 1.25)); }
  }
  simula() {
    const { h, v, kx, kz, W, H } = this; for (let j = 1; j < H - 1; j++) for (let i = 1, k = j * W + 1; i < W - 1; i++, k++) { const a = kx[k], b = kx[k - 1], c = kz[k], d = kz[k - W]; if (a + b + c + d === 0) continue; const q = h[k]; v[k] = (v[k] + a * (h[k + 1] - q) + b * (h[k - 1] - q) + c * (h[k + W] - q) + d * (h[k - W] - q)) * 0.9935; }
    for (let k = W, n = W * (H - 1); k < n; k++) { let q = (h[k] + v[k]) * 0.9985; if (q > 0.9) q = 0.9; else if (q < -0.9) q = -0.9; h[k] = q; }
  }
  /** Inclinação, altura e espuma de cada ponto, em quatro bytes. */
  pinta() {
    const { h, e, f, px, W, H } = this; for (let j = 1; j < H - 1; j++) for (let i = 1, k = j * W + 1; i < W - 1; i++, k++) { const o = k * 4, a = (h[k - 1] - h[k + 1]) * 1.25, b = (h[k - W] - h[k + W]) * 1.25; if (e[k] > 0.004) { e[k] *= 0.985; const s = Math.abs(a) + Math.abs(b); if (s > 0.62) e[k] = Math.min(1, e[k] + 0.03); } else if (Math.abs(a) + Math.abs(b) > 0.7 && f[k] > 0) e[k] = 0.12; px[o] = 128 + cl(a, -1, 1) * 127; px[o + 1] = 128 + cl(b, -1, 1) * 127; px[o + 2] = 128 + cl(h[k], -1, 1) * 127; px[o + 3] = e[k] * 255; } this.t.needsUpdate = true;
  }
  voa(dt) {
    if (!this.voam) { if (this.gotas.visible) this.gotas.visible = false; return; } const { gp, gv, gs, N } = this; let vivo = false; for (let i = 0, j = 0; i < N; i++, j += 3) { if (gs[i] <= 0) continue; vivo = true; gv[j + 1] -= 12.5 * dt; gp[j] += gv[j] * dt; gp[j + 1] += gv[j + 1] * dt; gp[j + 2] += gv[j + 2] * dt; if (gv[j + 1] < 0 && gp[j + 1] < this.y + 0.02) { if (gs[i] > 0.05) { const k = this.k(gp[j], gp[j + 2]); if (k > 0 && this.f[k] > 0.05) this.v[k] -= gs[i] * 0.55; } gs[i] = 0; gp[j + 1] = -99; } }
    this.voam = vivo; this.gotas.visible = vivo; this.gotas.geometry.attributes.position.needsUpdate = this.gotas.geometry.attributes.aS.needsUpdate = true;
  }
  boia(dt, gente) {
    const O = this.O; for (const b of this.boias) {
      const k = this.k(b.x, b.z); if (k < 0) continue; const W = this.W, h = this.h, sx = (h[k + 1] - h[k - 1]) / (2 * this.dx), sz = (h[k + W] - h[k - W]) / (2 * this.dz), q = Math.exp(-dt * 0.55); b.vx = (b.vx - sx * 7.5 * dt) * q; b.vz = (b.vz - sz * 7.5 * dt) * q; { const dx = b.x - QUEDA.x, dz = b.z - this.z0, d = Math.hypot(dx, dz) || 1, c = 1.6 * Math.exp(-d * 0.16) * dt; b.vx += dx / d * c; b.vz += dz / d * c; } // desce a ladeira da onda; a cachoeira afasta
      for (const w of gente) { const dx = b.x - w.x, dz = b.z - w.z, d = Math.hypot(dx, dz) || 0.01, r = b.r + 0.42; if (d < r && Math.abs(w.y - this.y) < 1.7) { const e = r - d; b.x += dx / d * e; b.z += dz / d * e; b.vx += dx / d * 1.2 * dt * 20 * e + (w.vx || 0) * 0.25; b.vz += dz / d * 1.2 * dt * 20 * e + (w.vz || 0) * 0.25; b.va += (Math.random() - 0.5) * 2; if (Math.hypot(w.vx || 0, w.vz || 0) > 2) this.mexe(b.x, b.z, 0.4, 0.05); } }
      for (const o of this.boias) { if (o === b) continue; const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz) || 0.01, r = b.r + o.r; if (d < r) { b.x += dx / d * (r - d) * 0.5; b.z += dz / d * (r - d) * 0.5; b.vx += dx / d * 0.2; b.vz += dz / d * 0.2; } }
      const nx = b.x + b.vx * dt, nz = b.z + b.vz * dt; if (this.fundo(nx, nz) > 0.42) { b.x = nx; b.z = nz; } else { const l = this.fundo(b.x + 0.8, b.z) - this.fundo(b.x - 0.8, b.z), m = this.fundo(b.x, b.z + 0.8) - this.fundo(b.x, b.z - 0.8), g = Math.hypot(l, m) || 1; b.vx = l / g * 0.35 + b.vx * 0.2; b.vz = m / g * 0.35 + b.vz * 0.2; if (this.fundo(b.x, b.z) < 0.4) { b.x += l / g * dt * 0.6; b.z += m / g * dt * 0.6; } }
      const alvo = this.y + h[k] - (b.tora ? 0.04 : 0.05); b.vy += ((alvo - b.y) * 60 - b.vy * 7) * dt; b.y += b.vy * dt; b.va *= Math.exp(-dt * 0.8); b.a += b.va * dt; b.rx += (Math.atan(sz) * 0.9 - b.rx) * Math.min(1, dt * 7); b.rz += (-Math.atan(sx) * 0.9 - b.rz) * Math.min(1, dt * 7); const c = Math.cos(b.a), s = Math.sin(b.a); O.position.set(b.x, b.y, b.z); O.rotation.set(b.rx * c - b.rz * s, b.a, b.rx * s + b.rz * c); O.updateMatrix(); b.m.setMatrixAt(b.i, O.matrix);
    }
    this.toras.instanceMatrix.needsUpdate = this.cocos.instanceMatrix.needsUpdate = true;
  }
}
