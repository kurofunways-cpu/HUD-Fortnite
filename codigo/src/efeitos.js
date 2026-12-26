// O que se vê quando a arma acerta a bola: o risco da espada, o clarão do tiro, a fumaça e a cápsula que cai.
import * as T from 'three';

const plano = () => new T.PlaneGeometry(1, 1);
export class Golpes {
  constructor(scene, E, { dust, flash }) {
    Object.assign(this, { scene, E, dust, flash }); this.v = new T.Vector3(); this.w = new T.Vector3(); this.q = new T.Quaternion();
    // risco da lâmina: meia-lua deitada que varre a frente de quem bate
    const cg = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); this.cortes = Array.from({ length: 9 }, () => { const m = new T.Mesh(cg, new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, uniforms: { c: { value: new T.Color() }, k: { value: 0 }, s: { value: 1 } }, vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 c; uniform float k, s; varying vec2 p; void main(){ float r = length(p), a = atan(p.x * s, p.y) ; float t = (a + 1.75) / 3.5; float ponta = k * 1.9 - .12, w = .44 * sin(clamp(t, 0., 1.) * 3.1416); if (t < 0. || t > 1.) discard; float cauda = smoothstep(ponta - .85, ponta, t) * step(t, ponta); float f = smoothstep(.98, .93, r) * smoothstep(.95 - w, .97, r); float fio = smoothstep(.05, .0, abs(r - .945)); float o = (f * .55 + fio) * cauda * (1. - smoothstep(.55, 1., k)); if (o < .01) discard; gl_FragColor = vec4(mix(c, vec3(1., .98, .93), clamp(fio * .9 + cauda * f * .5, 0., 1.)), clamp(o * 1.7, 0., 1.)); }` })); m.visible = false; m.renderOrder = 9; m.frustumCulled = false; scene.add(m); return m; });
    // clarão do cano, em estrela, e a língua de fogo
    this.estrelas = Array.from({ length: 4 }, () => { const m = new T.Mesh(plano(), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { k: { value: 0 }, g: { value: 0 } }, vertexShader: 'varying vec2 p; void main(){ p = position.xy * 2.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float k, g; varying vec2 p; void main(){ float r = length(p), a = atan(p.y, p.x) + g; float e = .34 + .30 * pow(abs(cos(a * 2.5)), 6.) + .22 * pow(abs(cos(a * 4. + 1.3)), 8.); float f = smoothstep(e, 0., r) * (1. - k); vec3 c = mix(vec3(1., .42, .08), vec3(1., .93, .70), smoothstep(.15, .8, f)); gl_FragColor = vec4(c * f * 2.2 + vec3(1., .5, .15) * smoothstep(1., 0., r) * .30 * (1. - k), 1.); }' })); m.visible = false; m.renderOrder = 10; m.frustumCulled = false; scene.add(m); return m; });
    const fita = (frag, n) => Array.from({ length: n }, () => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(12), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array([0, 0, 0, 1, 1, 0, 1, 1]), 2)); g.setIndex([0, 1, 2, 1, 3, 2]); const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: frag })); m.visible = false; m.frustumCulled = false; m.renderOrder = 10; scene.add(m); return m; });
    this.linguas = fita('uniform float k; varying vec2 v; void main(){ float y = abs(v.y - .5) * 2., w = .85 * pow(1. - v.x, .7) * smoothstep(0., .06, v.x); float f = smoothstep(w, w * .15, y) * (1. - k); gl_FragColor = vec4(mix(vec3(1., .35, .05), vec3(1., .92, .65), f * (1. - v.x)) * f * 1.8, 1.); }', 4);
    this.riscos = fita('uniform float k; varying vec2 v; void main(){ float y = abs(v.y - .5) * 2.; float f = pow(1. - y, 2.) * smoothstep(k * 1.1 - .35, k * 1.1 + .15, v.x) * (1. - k); gl_FragColor = vec4(mix(vec3(1., .62, .22), vec3(1., .95, .8), 1. - y) * f * 1.6, 1.); }', 4);
    // cápsulas de latão
    this.capsulas = Array.from({ length: 6 }, () => { const m = new T.Mesh(this.cg || (this.cg = new T.CylinderGeometry(0.028, 0.028, 0.13, 7)), this.cm || (this.cm = E.filme ? new T.MeshStandardMaterial({ color: '#d79a3a', metalness: 1, roughness: 0.3 }) : new T.MeshLambertMaterial({ color: '#ffc629' }))); m.visible = false; m.scale.setScalar(E.filme ? 1.3 : 2); scene.add(m); m.userData = { v: new T.Vector3(), t: 9 }; return m; });
    this.i = 0;
  }
  corte(p, yaw, cor, forte) {
    const m = this.cortes[this.ic = ((this.ic || 0) + 1) % 9], u = m.material.uniforms, lado = this.lado = -(this.lado || 1); u.c.value.copy(cor); u.k.value = 0; u.s.value = lado; m.position.set(p.x, p.y + 1.18, p.z); m.rotation.set(0, 0, 0); m.scale.setScalar(forte ? 2.1 : 1.7);
    m.quaternion.setFromEuler(new T.Euler(0, yaw, 0)).multiply(this.q.setFromEuler(new T.Euler(0.22, 0, lado * (0.30 + Math.random() * 0.40)))); m.visible = true; m.userData.t = 0.05;
  }
  /** boca: de onde sai; alvo: onde a bola está (ou null, tiro no vazio); dir: para onde o cano aponta */
  tiro(boca, alvo, dir, forte) {
    const e = this.estrelas[this.i = (this.i + 1) % 4], l = this.linguas[this.i], g = 1; e.position.copy(boca); e.scale.setScalar((forte ? 2.1 : 1.3) * g); e.material.uniforms.g.value = Math.random() * 6; e.userData.t = l.userData.t = 0; e.visible = l.visible = true; l.userData.a = boca.clone(); l.userData.b = boca.clone().addScaledVector(dir, (forte ? 1.25 : 0.85) * g); l.userData.w = (forte ? 0.52 : 0.36) * g;
    if (alvo) { const r = this.riscos[this.i]; r.userData = { t: 0, a: boca.clone(), b: alvo.clone(), w: 0.13 }; r.visible = true; }
    for (let i = 0; i < 3; i++) this.dust.burst(boca.x + dir.x * 0.25 * i, boca.y, boca.z + dir.z * 0.25 * i, this.E.filme ? '#c9c3b8' : '#ffffff', forte ? 3 : 2, 1.1, 0.5, 0.05);
    const c = this.capsulas[this.i], v = c.userData.v; c.position.copy(boca).addScaledVector(dir, -0.35); v.set(-dir.z * 2.4 + Math.random() - 0.5, 3 + Math.random(), dir.x * 2.4 + Math.random() - 0.5); c.userData.t = 0; c.visible = true;
  }
  fitaEntre(m, cam) { const { a, b, w } = m.userData, p = m.geometry.attributes.position; this.v.subVectors(b, a); this.w.subVectors(cam.position, a).cross(this.v); const l = this.w.length() || 1; this.w.multiplyScalar(w / l / 2 * 1); p.setXYZ(0, a.x + this.w.x, a.y + this.w.y, a.z + this.w.z); p.setXYZ(1, a.x - this.w.x, a.y - this.w.y, a.z - this.w.z); p.setXYZ(2, b.x + this.w.x, b.y + this.w.y, b.z + this.w.z); p.setXYZ(3, b.x - this.w.x, b.y - this.w.y, b.z - this.w.z); p.needsUpdate = true; }
  update(dt, cam) {
    const anda = (l, dur, f) => { for (const m of l) if (m.visible) { const k = (m.userData.t += dt) / dur; if (k >= 1) { m.visible = false; continue; } m.material.uniforms.k.value = k; if (f) f(m, k); } };
    anda(this.cortes, 0.30); anda(this.estrelas, 0.10, m => m.quaternion.copy(cam.quaternion)); anda(this.linguas, 0.09, m => this.fitaEntre(m, cam)); anda(this.riscos, 0.16, m => this.fitaEntre(m, cam));
    for (const c of this.capsulas) if (c.visible) { const u = c.userData; u.t += dt; u.v.y -= 15 * dt; c.position.addScaledVector(u.v, dt); c.rotation.x += dt * 17; c.rotation.z += dt * 11; if (c.position.y < 0.05) { c.position.y = 0.05; u.v.y *= -0.35; u.v.x *= 0.5; u.v.z *= 0.5; } if (u.t > 1.6) c.visible = false; }
  }
  limpa() { for (const l of [this.cortes, this.estrelas, this.linguas, this.riscos, this.capsulas]) for (const m of l) m.visible = false; }
}

/** Fotografa uma arma para o botão da tela de armas. */
/** O que está desenhado em rt vai para um canvas comum, já em sRGB. */
export function copia(gl, rt, canvas) {
  const w = canvas.width, px = new Uint8Array(w * w * 4); gl.readRenderTargetPixels(rt, 0, 0, w, w, px);
  const ctx = canvas.getContext('2d'), im = ctx.createImageData(w, w); const lut = copia.lut || (copia.lut = Uint8Array.from({ length: 256 }, (_, i) => Math.round(255 * (i / 255 <= 0.0031308 ? i / 255 * 12.92 : 1.055 * (i / 255) ** (1 / 2.4) - 0.055))));
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const a = ((w - 1 - y) * w + x) * 4, b = (y * w + x) * 4, al = px[a + 3] / 255 || 1; for (let j = 0; j < 3; j++) im.data[b + j] = lut[Math.min(255, Math.round(px[a + j] / al))]; im.data[b + 3] = px[a + 3]; }
  ctx.putImageData(im, 0, 0);
}
export function retrato(gl, E, obj, canvas) {
  const w = canvas.width, rt = new T.WebGLRenderTarget(w, w, { samples: 4 }), s = new T.Scene(), g = new T.Group(); g.add(obj); s.add(g); s.environment = E.cena.environment; s.environmentIntensity = 1.1;
  const l = new T.DirectionalLight('#fff4e0', E.filme ? 4.5 : 2.4); l.position.set(-1, 2, 3); s.add(l, new T.HemisphereLight('#ffffff', '#8a8a90', E.filme ? 2.0 : 1.7));
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 20), box = new T.Box3().setFromObject(g), c = box.getCenter(new T.Vector3()), t = box.getSize(new T.Vector3()); obj.position.sub(c); g.rotation.set(...obj.userData.pose || [0, 0, 0]); g.updateMatrixWorld(true);
  const b2 = new T.Box3().setFromObject(g, true), z = b2.getSize(new T.Vector3()), c2 = b2.getCenter(new T.Vector3()), k = Math.max(z.x, z.y) / 2 * 1.08; Object.assign(cam, { left: c2.x - k, right: c2.x + k, top: c2.y + k, bottom: c2.y - k }); cam.position.z = 8; cam.updateProjectionMatrix();
  const cor = new T.Color(), old = gl.getClearColor(cor.clone()), oa = gl.getClearAlpha(), sh = gl.shadowMap.enabled; gl.shadowMap.enabled = false; gl.setClearColor(0, 0); gl.setRenderTarget(rt); gl.clear(); gl.render(s, cam); copia(gl, rt, canvas); gl.setRenderTarget(null); gl.setClearColor(old, oa); gl.shadowMap.enabled = sh; rt.dispose(); s.environment = null;
}
