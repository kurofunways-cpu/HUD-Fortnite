// A bola, o rastro, as faíscas e os sinais no chão.
import * as T from 'three';
import { canvasTex, TINTA } from './world.js';
import { BALL_R } from './sim.js';

const glowTex = () => canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
export const HOT = new T.Color('#ff1f3d'), COOL = new T.Color('#ffffff');

export class Ball {
  constructor(scene) {
    const map = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff5a3c'; g.fillRect(0, 25, w, 14); g.fillStyle = TINTA.azul; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(16 + i * 32, 12, 6, 0, 7); g.arc(i * 32, 52, 6, 0, 7); g.fill(); } });
    this.mat = new T.MeshLambertMaterial({ map, emissive: '#000' });
    this.mesh = new T.Mesh(new T.SphereGeometry(BALL_R, 18, 14), this.mat); this.mesh.castShadow = true;
    this.glow = new T.Sprite(new T.SpriteMaterial({ map: glowTex(), color: HOT, transparent: true, depthWrite: false, opacity: 0 })); this.glow.scale.setScalar(4);
    this.color = new T.Color('#fff'); scene.add(this.mesh, this.glow);
    // rastro: fita virada para a câmera
    this.n = 26; this.pts = Array.from({ length: this.n }, () => new T.Vector3());
    const geo = this.geo = new T.BufferGeometry(); this.pos = new Float32Array(this.n * 6); const a = new Float32Array(this.n * 2), idx = [];
    for (let i = 0; i < this.n; i++) { a[i * 2] = a[i * 2 + 1] = Math.pow(1 - i / (this.n - 1), 1.4); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
    geo.setAttribute('position', new T.BufferAttribute(this.pos, 3)); geo.setAttribute('a', new T.BufferAttribute(a, 1)); geo.setIndex(idx);
    this.trail = new T.Mesh(geo, this.tm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { c: { value: this.color }, o: { value: 0.75 } }, vertexShader: 'attribute float a; varying float v; void main(){ v=a; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; uniform float o; varying float v; void main(){ gl_FragColor=vec4(mix(c,vec3(1.),v*v*.45),v*o); }' }));
    this.trail.frustumCulled = false; scene.add(this.trail);
    this.shadow = new T.Mesh(new T.CircleGeometry(0.6, 20).rotateX(-1.571), new T.MeshBasicMaterial({ color: '#04203a', transparent: true, opacity: 0.4, depthWrite: false })); this.shadow.position.y = 0.05; scene.add(this.shadow);
    this.v = new T.Vector3(); this.w = new T.Vector3();
  }
  reset(b) { for (const p of this.pts) p.set(b.x, b.y, b.z); }
  update(b, hot, dt, cam, t) {
    this.color.lerp(hot ? HOT : COOL, 1 - Math.exp(-dt * 26));
    const m = this.mesh; m.visible = this.trail.visible = this.shadow.visible = b.on || b.wait < 1.4; this.glow.visible = m.visible;
    m.position.set(b.x, b.y, b.z); m.rotation.x += b.speed * dt * 1.4; m.rotation.y += dt * 3;
    const k = 1 - this.color.g; // 0 fria, 1 quente
    this.mat.emissive.copy(HOT).multiplyScalar(k * 0.9); this.mat.color.copy(this.color);
    m.scale.setScalar(1 + k * 0.12 * (1 + Math.sin(t * 24)));
    this.glow.position.copy(m.position); this.glow.material.color.copy(k > 0.3 ? HOT : COOL); this.glow.material.opacity = 0.25 + k * 0.55; this.glow.scale.setScalar(2.2 + k * 2.4);
    this.shadow.position.x = b.x; this.shadow.position.z = b.z; const h = Math.max(0, 1 - b.y / 14); this.shadow.material.opacity = 0.12 + h * 0.34; this.shadow.scale.setScalar(1.5 - h * 0.5);
    const p = this.pts, gap = b.on ? Math.min(1.1, 0.16 + b.speed * 0.011) : 0.1;
    if (p[1].distanceTo(m.position) > gap) p.unshift(p.pop().copy(m.position)); p[0].copy(m.position);
    for (let i = 0; i < this.n; i++) {
      const a = p[Math.max(0, i - 1)], c = p[Math.min(this.n - 1, i + 1)], q = p[i], s = BALL_R * 0.85 * (1 - i / this.n);
      this.v.subVectors(a, c); this.w.subVectors(cam.position, q).cross(this.v); const l = this.w.length() || 1; this.w.multiplyScalar(s / l);
      this.pos.set([q.x + this.w.x, q.y + this.w.y, q.z + this.w.z, q.x - this.w.x, q.y - this.w.y, q.z - this.w.z], i * 6);
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

export class Sparks {
  constructor(scene, n = 220) {
    this.n = n; this.i = 0; this.pos = new Float32Array(n * 3).fill(-99); this.col = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.c0 = new Float32Array(n * 3);
    const g = this.g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); g.setAttribute('color', new T.BufferAttribute(this.col, 3));
    this.m = new T.Points(g, new T.PointsMaterial({ size: 0.42, map: glowTex(), vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); this.m.frustumCulled = false; scene.add(this.m); this.c = new T.Color();
  }
  burst(x, y, z, color, n, power, up = 0.4) {
    this.c.set(color);
    for (let k = 0; k < n; k++) {
      const i = this.i = (this.i + 1) % this.n, a = Math.random() * 6.283, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), s = power * (0.35 + Math.random() * 0.65);
      this.pos.set([x, y, z], i * 3); this.v.set([Math.cos(a) * r * s, (u + up) * s, Math.sin(a) * r * s], i * 3); this.life[i] = 1; this.c0.set([this.c.r, this.c.g, this.c.b], i * 3);
    }
  }
  update(dt) {
    let any = false;
    for (let i = 0; i < this.n; i++) if (this.life[i] > 0) {
      any = true; this.life[i] -= dt * 2; const l = Math.max(0, this.life[i]), j = i * 3; this.v[j + 1] -= 17 * dt;
      for (let k = 0; k < 3; k++) { this.pos[j + k] += this.v[j + k] * dt; this.col[j + k] = this.c0[j + k] * l; }
      if (this.pos[j + 1] < 0.1) { this.pos[j + 1] = 0.1; this.v[j + 1] *= -0.45; } if (!l) this.pos[j + 1] = -99;
    }
    this.m.visible = any; if (any) { this.g.attributes.position.needsUpdate = true; this.g.attributes.color.needsUpdate = true; }
  }
}

/** Anel no chão: até onde dá para rebater, e quem é o alvo. */
export function ring(scene, color, thick, y) {
  const m = new T.Mesh(new T.RingGeometry(1 - thick, 1, 56).rotateX(-1.571), new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false })); m.position.y = y; m.visible = false; m.renderOrder = 1; scene.add(m); return m;
}
/** Clarão redondo no ponto em que a tampa acertou a bola. */
export class Flash {
  constructor(scene) { this.list = [0, 1, 2].map(() => { const m = new T.Mesh(new T.RingGeometry(0.62, 1, 36), new T.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide })); m.visible = false; scene.add(m); return m; }); this.i = 0; }
  at(x, y, z, color, size) { const m = this.list[this.i = (this.i + 1) % 3]; m.position.set(x, y, z); m.material.color.set(color); m.userData = { t: 0, size }; m.visible = true; }
  update(dt, cam) { for (const m of this.list) if (m.visible) { const u = m.userData; u.t += dt * 3.6; if (u.t >= 1) { m.visible = false; continue; } m.quaternion.copy(cam.quaternion); m.scale.setScalar(u.size * (0.3 + Math.sqrt(u.t))); m.material.opacity = 1 - u.t; } }
}
