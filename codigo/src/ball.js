// A bola de cada estilo (pedra antiga, bola pintada, ferro em brasa), o rastro, as faíscas, a poeira e os sinais no chão.
import * as T from 'three';
import { suave } from './world.js';
import { BALL_R } from './sim.js';


function runes() { // sulcos da pedra: claro = aceso
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
  g.lineWidth = 7; for (const y of [74, 182]) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  g.lineWidth = 6; for (let i = 0; i < 8; i++) { const x = i * 64 + 32; g.save(); g.translate(x, 128); g.beginPath(); if (i % 2) { g.arc(0, 0, 20, 0, 7); g.moveTo(6, 0); g.arc(0, 0, 6, 0, 7); } else { g.moveTo(-18, 22); g.lineTo(-18, -20); g.lineTo(18, -20); g.lineTo(18, 14); g.lineTo(-4, 14); g.lineTo(-4, -4); } g.stroke(); g.restore(); }
  for (let i = 0; i < 6; i++) { const x = i * 85.3 + 42; for (const s of [0, 1]) { g.beginPath(); g.moveTo(x - 20, s ? 200 : 56); g.lineTo(x, s ? 226 : 30); g.lineTo(x + 20, s ? 200 : 56); g.stroke(); } }
  return c;
}
/** Bola das ruínas: rachaduras de ferro quente. */
function rachada() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#fff'; g.lineCap = 'round'; let s = 23; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const ramo = (x, y, a, l, w) => { if (w < 0.8) return; for (let i = 0; i < l; i++) { const X = x + Math.cos(a) * 11, Y = y + Math.sin(a) * 11; g.lineWidth = w; for (const d of [0, -512, 512]) { g.beginPath(); g.moveTo(x + d, y); g.lineTo(X + d, Y); g.stroke(); } x = X; y = Y; a += (r() - 0.5) * 1.3; w *= 0.95; if (r() < 0.22) ramo(x, y, a + (r() < 0.5 ? 1 : -1) * (0.7 + r() * 0.6), l * 0.6, w * 0.6); } };
  for (let i = 0; i < 9; i++) ramo(r() * 512, 40 + r() * 176, r() * 6.28, 13, 6.5); return c;
}
export class Ball {
  constructor(scene, E) {
    this.E = E; const ferro = E.id === 'ruinas', r = ferro ? rachada() : runes(), stone = document.createElement('canvas'); stone.width = 512; stone.height = 256; const g = stone.getContext('2d'); g.fillStyle = ferro ? '#4a4540' : '#8a8272'; g.fillRect(0, 0, 512, 256); let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2600; i++) { const v = rnd(); g.fillStyle = `rgba(${v > 0.5 ? ferro ? '120,110,100' : '205,196,176' : v > 0.12 ? ferro ? '20,18,18' : '48,44,36' : ferro ? '120,64,30' : '86,104,52'},${0.05 + rnd() * 0.14})`; g.beginPath(); g.arc(rnd() * 512, rnd() * 256, 1 + rnd() * 9, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'multiply'; g.filter = 'invert(1) blur(1px)'; g.globalAlpha = 0.75; g.drawImage(r, 0, 0); const map = new T.CanvasTexture(stone), em = new T.CanvasTexture(r); map.colorSpace = em.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
    this.mat = new T.MeshStandardMaterial({ map, emissiveMap: em, emissive: '#ffffff', emissiveIntensity: 5, roughness: ferro ? 0.5 : 0.75, metalness: ferro ? 0.55 : 0, bumpMap: em, bumpScale: -1.5 });
    this.mesh = new T.Mesh(new T.SphereGeometry(BALL_R, 28, 20), this.mat); this.mesh.castShadow = true; this.fumo = suave(); this.corpo = new T.Group(); this.corpo.add(this.mesh); this.pos0 = new T.Vector3(); this.salto = new T.Vector3(); this.dir = new T.Vector3(0, 0, 1); this.bate = 1; this.alvoV = new T.Vector3();
    this.glow = new T.Sprite(new T.SpriteMaterial({ map: this.fumo, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); this.glow.renderOrder = 8;
    this.chao = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: this.fumo, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); this.chao.position.y = 0.05; this.chao.renderOrder = 3; // luz que a bola joga no chão
    this.sombra = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: this.fumo, color: '#000000', transparent: true, depthWrite: false })); this.sombra.position.y = 0.04; this.sombra.renderOrder = 3;
    this.color = E.frio.clone(); this.c2 = new T.Color(); scene.add(this.corpo, this.glow, this.chao, this.sombra); this.relogio = new Relogio(scene, E); this.show(false);
    this.n = 24; this.pts = Array.from({ length: this.n }, () => new T.Vector3());
    const geo = this.geo = new T.BufferGeometry(); this.pos = new Float32Array(this.n * 6); const a = new Float32Array(this.n * 4), idx = [];
    for (let i = 0; i < this.n; i++) { const k = 1 - i / (this.n - 1); a.set([k, -1, k, 1], i * 4); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
    geo.setAttribute('position', new T.BufferAttribute(this.pos, 3)); geo.setAttribute('a', new T.BufferAttribute(a, 2)); geo.setIndex(idx);
    this.trail = new T.Mesh(geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: this.color }, o: { value: 0.5 } }, vertexShader: 'attribute vec2 a; varying vec2 v; void main(){ v=a; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; uniform float o; varying vec2 v; void main(){ float e=1.-v.y*v.y, k=v.x*v.x*e*e; vec3 q=mix(c, vec3(1.), .30*v.x*v.x*e); gl_FragColor=vec4(sqrt(q*k*o)*.8,1.); }' }));
    this.trail.frustumCulled = false; this.trail.renderOrder = 8; scene.add(this.trail); this.v = new T.Vector3(); this.w = new T.Vector3();
  }
  /** Impacto da rebatida: achata por um instante e volta esticando para o lado novo. */
  impacto() { this.bate = 0; }
  show(v) { for (const o of [this.corpo, this.glow, this.chao, this.sombra, this.trail]) if (o) o.visible = v; if (!v && this.relogio) this.relogio.mostra(0); }
  reset(b) { for (const p of this.pts) p.set(b.x, b.y, b.z); this.pos0.set(b.x, b.y, b.z); this.salto.set(0, 0, 0); }
  update(b, hot, dt, cam, t) {
    const vis = b.on || b.posse >= 0; if (vis && !this.corpo.visible) this.reset(b); this.show(vis); if (!vis) return; const HOT = this.E.quente;
    // o que se vê nunca salta: se a posição mudou de repente (correção do online, saque), a diferença some aos poucos
    const v = this.alvoV.set(b.x, b.y, b.z), m = this.corpo, anda = v.distanceTo(this.pos0); if (anda > b.speed * dt * 1.6 + 0.35) this.salto.add(this.pos0).sub(v); this.pos0.copy(v); this.salto.multiplyScalar(Math.exp(-dt * 13)); const px = m.position.x, py = m.position.y, pz = m.position.z; m.position.copy(v).add(this.salto);
    // estica no sentido em que anda e achata na batida
    const dx = m.position.x - px, dy = m.position.y - py, dz = m.position.z - pz, d = Math.hypot(dx, dy, dz); if (d > 1e-4 && b.on) this.dir.lerp(this.w.set(dx / d, dy / d, dz / d), 1 - Math.exp(-dt * 30)); if (this.dir.lengthSq() > 1e-3) { this.w.copy(m.position).add(this.dir); m.lookAt(this.w); } this.bate = Math.min(1, this.bate + dt / 0.16); const k2 = this.bate, est = (b.on ? Math.min(0.30, b.speed * 0.0055) : 0) * k2 - 0.30 * Math.sin(Math.PI * k2) * (1 - k2); m.scale.set(1 - est * 0.5, 1 - est * 0.5, 1 + est);
    this.relogio.poe(m.position, b.posse >= 0 ? b.tempo : 0, cam);
    this.color.lerp(hot ? HOT : this.E.frio, 1 - Math.exp(-dt * 24)); const pulse = 1 + Math.sin(t * (hot ? 26 : 5)) * (hot ? 0.16 : 0.06);
    this.mesh.rotation.x += (b.on ? b.speed * 1.2 : 1.6) * dt; this.mesh.rotation.y += dt * 2.4; this.mat.emissive.copy(this.color); this.mat.emissiveIntensity = (hot ? 3.4 : this.E.id === 'ruinas' ? 2.6 : 1.7) * pulse; this.c2.setRGB(hot ? 1.0 : 0.62, hot ? 0.30 : 0.66, hot ? 0.22 : 0.62); this.mat.color.lerp(this.c2, 1 - Math.exp(-dt * 24));
    this.glow.position.copy(m.position); this.glow.material.color.copy(this.color).multiplyScalar(hot ? 0.95 : 0.42); this.glow.scale.setScalar((hot ? 3.2 : 2.1) * pulse);
    const h = Math.max(0, 1 - b.y / 7); this.chao.position.x = this.sombra.position.x = m.position.x; this.chao.position.z = this.sombra.position.z = m.position.z; this.chao.scale.setScalar(4.2 + b.y); this.chao.material.color.copy(this.color).multiplyScalar((this.E.id === 'ruinas' ? hot ? 0.34 : 0.20 : 0.55) * h); this.sombra.scale.setScalar(1.5 + b.y * 0.35); this.sombra.material.opacity = 0.5 * h;
    const p = this.pts, gap = b.on ? Math.min(0.62, 0.08 + b.speed * 0.0085) : 0.07; if (p[1].distanceTo(m.position) > gap) p.unshift(p.pop().copy(m.position)); p[0].copy(m.position);
    for (let i = 0; i < this.n; i++) { const a = p[Math.max(0, i - 1)], c = p[Math.min(this.n - 1, i + 1)], q = p[i], s = BALL_R * 1.15 * (1 - i / this.n * 0.85); this.v.subVectors(a, c); this.w.subVectors(cam.position, q).cross(this.v); const l = this.w.length() || 1; this.w.multiplyScalar(s / l); this.pos.set([q.x + this.w.x, q.y + this.w.y, q.z + this.w.z, q.x - this.w.x, q.y - this.w.y, q.z - this.w.z], i * 6); }
    this.geo.attributes.position.needsUpdate = true;
  }
}

/** Relógio do saque: um aro em volta da bola que se fecha em 3 segundos. */
class Relogio {
  constructor(scene, E) { this.m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.NormalBlending, uniforms: { k: { value: 1 }, c: { value: new T.Color(E.aro) }, q: { value: new T.Color(E.quente) } }, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float k; uniform vec3 c, q; varying vec2 p; void main(){ float r = length(p), e = fwidth(r) * 1.3; float a = atan(-p.x, p.y) / 6.2831853; a = a < 0. ? a + 1. : a; float aro = smoothstep(.075 + e, .075, abs(r - .86)); if (aro < .01) discard; float on = step(1. - a, k); vec3 v = mix(q, c, smoothstep(.15, .45, k)); gl_FragColor = vec4(mix(vec3(0.), v, on), aro * mix(.35, 1., on)); }' })); this.m.renderOrder = 11; this.m.visible = false; this.m.frustumCulled = false; scene.add(this.m); }
  mostra(v) { this.m.visible = !!v; }
  poe(p, tempo, cam) { this.m.visible = tempo > 0; if (tempo <= 0) return; this.m.position.copy(p); this.m.quaternion.copy(cam.quaternion); this.m.scale.setScalar(0.72); this.m.material.uniforms.k.value = Math.min(1, tempo / 3); }
}
/** Faíscas (somam luz) e poeira (cobre). */
export class Sparks {
  constructor(scene, map, { n = 200, size = 0.2, add = true, grav = 13, fade = 2.1, drag = 0 } = {}) {
    Object.assign(this, { n, grav, fade, drag, add }); this.i = 0; this.pos = new Float32Array(n * 3).fill(-99); this.col = new Float32Array(n * 4); this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.c0 = new Float32Array(n * 3); this.sz = new Float32Array(n);
    const g = this.g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); g.setAttribute('aC', new T.BufferAttribute(this.col, 4)); g.setAttribute('aZ', new T.BufferAttribute(this.sz, 1)); this.px = { value: 600 };
    this.m = new T.Points(g, new T.ShaderMaterial({ uniforms: { map: { value: map }, uPx: this.px, uS: { value: size } }, transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, vertexShader: 'attribute vec4 aC; attribute float aZ; uniform float uPx, uS; varying vec4 v; void main(){ v = aC; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = uPx * uS * aZ / max(-p.z, .3); }', fragmentShader: 'uniform sampler2D map; varying vec4 v; void main(){ float a = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(v.rgb, v.a * a); }' })); this.m.frustumCulled = false; this.m.renderOrder = 9; scene.add(this.m); this.c = new T.Color();
  }
  burst(x, y, z, color, n, power, up = 0.4, spread = 0) {
    this.c.set(color).convertLinearToSRGB(); for (let k = 0; k < n; k++) { const i = this.i = (this.i + 1) % this.n, a = Math.random() * 6.283, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), s = power * (0.3 + Math.random() * 0.7); this.pos.set([x + Math.cos(a) * spread, y, z + Math.sin(a) * spread], i * 3); this.v.set([Math.cos(a) * r * s, (u * (this.add || 0.2) + up) * s, Math.sin(a) * r * s], i * 3); this.life[i] = 1; this.c0.set([this.c.r, this.c.g, this.c.b], i * 3); }
  }
  update(dt) {
    let any = false; const dr = Math.exp(-dt * this.drag); for (let i = 0; i < this.n; i++) if (this.life[i] > 0) {
      any = true; this.life[i] -= dt * this.fade; const l = Math.max(0, this.life[i]), j = i * 3; this.v[j + 1] -= this.grav * dt; for (let k = 0; k < 3; k++) { this.v[j + k] *= dr; this.pos[j + k] += this.v[j + k] * dt; this.col[i * 4 + k] = this.c0[j + k] * (this.add ? l : 1); }
      this.col[i * 4 + 3] = this.add ? 1 : l * 0.42 * Math.min(1, (1 - l) * 8); this.sz[i] = this.add ? 0.5 + l * 0.7 : 1 + (1 - l) * 2.4; if (this.add && this.pos[j + 1] < 0.06) { this.pos[j + 1] = 0.06; this.v[j + 1] *= -0.4; } if (!l) this.pos[j + 1] = -99;
    }
    this.m.visible = any; if (any) for (const n of ['position', 'aC', 'aZ']) this.g.attributes[n].needsUpdate = true;
  }
}

/** Círculo no chão, macio, com brilho na borda. thick = largura da borda, fill = quanto pinta por dentro. */
export function ring(scene, y, { thick = 0.05, fill = 0, add = true } = {}) {
  const m = new T.Mesh(new T.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, uniforms: { c: { value: new T.Color('#fff') }, o: { value: 1 }, t: { value: thick }, f: { value: fill } }, vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 c; uniform float o, t, f; varying vec2 p; void main(){ float r = length(p), e = fwidth(r) * 1.2; float l = smoothstep(t + e, 0., abs(r - 1. + t * .5)); float g = smoothstep(t * 5., 0., abs(r - 1.)) * .28; float d = (l + g + f * smoothstep(1., .2, r)) * o; gl_FragColor = vec4(c, d); }' }));
  m.position.y = y; m.visible = false; m.renderOrder = 4; m.frustumCulled = false; scene.add(m); m.set = (color, o) => { m.material.uniforms.c.value.copy(color); m.material.uniforms.o.value = o; }; return m;
}
/** Onda de choque no ponto em que o escudo acertou a bola. */
export class Flash {
  constructor(scene) { this.list = [0, 1, 2].map(() => { const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color() }, k: { value: 0 } }, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 c; uniform float k; varying vec2 p; void main(){ float r = length(p), w = mix(.32, .05, k), q = mix(.25, .92, k); float a = smoothstep(w, 0., abs(r - q)) * (1. - k) + smoothstep(.6, 0., r) * pow(1. - k, 3.); gl_FragColor = vec4(mix(c, vec3(1.), pow(1. - k, 2.) * .6) * a, a); }' })); m.visible = false; m.renderOrder = 10; scene.add(m); return m; }); this.i = 0; }
  at(x, y, z, color, size) { const m = this.list[this.i = (this.i + 1) % 3]; m.position.set(x, y, z); m.material.uniforms.c.value.set(color); m.userData = { t: 0 }; m.scale.setScalar(size); m.visible = true; }
  update(dt, cam) { for (const m of this.list) if (m.visible) { const u = m.userData; u.t += dt * 3.4; if (u.t >= 1) { m.visible = false; continue; } m.quaternion.copy(cam.quaternion); m.material.uniforms.k.value = Math.sqrt(u.t); } }
}
