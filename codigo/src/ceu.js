// O que vem de fora do mapa: a mão gigante que devolve a vida, o mar de nuvens depois do fim do mundo, o bicho que mora nele e o retrato de quem caiu projetado no céu.
// A mão é a do corpo base do jogo em três poses; o bicho é esculpido em arte/fera.py. Tudo só existe enquanto alguém está vendo.
import * as T from 'three';
import { abrePacote } from './pacote.js';
import { kit, tempo, tex } from './world.js';
import { TEMPO, MAO, FERA } from './fim.js';
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), S = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
const V = new T.Vector3(), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), M = new T.Matrix4();
const COMUM = 'varying vec3 vP, vN, vO; varying float vA, vD;';

/** A câmera de quem volta à vida: [instante, giro, distância, altura, altura do olhar, tombo]. Dois instantes iguais = corte. */
const FILME = [[0, 0.7, 2.7, 2.1, 0.15, 0.05], [1.55, 0.45, 2.3, 1.8, 0.2, 0.02], [1.56, 2.75, 4.2, 0.35, 8.5, -0.04], [3.1, 2.95, 5.0, 0.40, 8.0, 0], [3.11, 1.35, 13.5, 4.6, 5.2, 0], [4.55, 1.15, 10.0, 3.6, 3.6, 0], [4.61, 0.95, 4.4, 1.7, 2.1, 0.06], [5.9, 0.35, 3.0, 1.5, 1.45, 0], [6.25, 0.12, 1.25, 1.50, 1.50, 0.02], [7.5, 0.04, 1.05, 1.52, 1.50, 0], [9, 0.04, 1.05, 1.52, 1.50, 0]];
export function filmeVida(n) { let i = 0; while (i < FILME.length - 2 && FILME[i + 1][0] <= n) i++; const a = FILME[i], b = FILME[i + 1], k = cl((n - a[0]) / (b[0] - a[0])), e = k * k * (3 - 2 * k) * 0.6 + k * 0.4; return a.map((v, j) => v + (b[j] - v) * e); }
export const TOQUE = 4.6; // o dedo encosta
/** O que acontece em cada instante da volta à vida. */
export const VIDA = [[0.5, 'feixe'], [1.7, 'desce'], [TOQUE, 'toque'], [6.2, 'acorda']];
/** Quanto a tela está coberta e de que cor: [preto, branco]. */
export const veuVida = n => [n < 0.8 ? 1 - S(0.05, 0.8, n) : S(7.55, 7.75, n), Math.max(0, 1 - Math.abs(n - TOQUE - 0.05) / (n < TOQUE + 0.05 ? 0.06 : 0.5)) * 0.95];

export class Ceu {
  constructor(scene, { gigante, fumo, ruinas, terreno, sol }) { Object.assign(this, { scene, dados: gigante, fumo, ruinas, terreno, sol }); this.fila = []; }
  // ---------- modelos: abertos só na primeira vez que aparecem
  malhas() {
    if (this.G) return this.G; const [D, bin] = abrePacote(this.dados); this.dados = null; this.olhosF = D.olhos; const geo = q => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(bin, q.p, q.n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(bin, q.nn, q.n * 4), 4, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(bin, q.i, q.t), 1)); return g; };
    const a = geo(D.mao_aponta), b = geo(D.mao_aberta), c = geo(D.mao_fecha); for (const [n, g] of [['B', b], ['C', c]]) { a.setAttribute('p' + n, g.attributes.position); a.setAttribute('n' + n, g.attributes.normal); }
    this.uMao = { uPose: { value: new T.Vector3(1, 0, 0) }, uBrilho: { value: 1 }, uSol: { value: this.sol }, uSome: { value: 1 } };
    // mármore aceso por dentro: luz na beira, ouro nos vãos, e o antebraço se desfaz na nuvem
    this.mao = new T.Mesh(a, kit.pinta({ uniforms: { ...kit.comum(), uNoite: { value: 0 }, ...this.uMao }, transparent: true, vertexShader: `attribute vec3 pB, pC; attribute vec4 nB, nC; uniform vec3 uPose; ${COMUM} void main(){ vec3 p = position * uPose.x + pB * uPose.y + pC * uPose.z; vec4 n = vec4(normal, 0.0) * uPose.x; vec3 nn = normal * uPose.x + nB.xyz * uPose.y + nC.xyz * uPose.z; vA = nB.w * (uPose.x + uPose.y) + nC.w * uPose.z; vO = p; vN = normalize(mat3(modelMatrix) * nn); vec4 w = modelMatrix * vec4(p, 1.0); vP = w.xyz; vec4 v = viewMatrix * w; vD = -v.z; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `uniform vec3 uSol; uniform float uBrilho, uSome, uT; ${COMUM} ${kit.NEVOA}
void main(){ vec3 n = normalize(vN), e = normalize(vP - cameraPosition); float fr = pow(1.0 - max(dot(-e, n), 0.0), 2.2), l = dot(n, uSol) * 0.5 + 0.5; vec3 c = mix(vec3(0.10, 0.075, 0.075), vec3(0.62, 0.53, 0.43), l * l) * mix(0.18, 1.0, vA * vA); c += vec3(1.0, 0.46, 0.10) * (1.0 - vA) * 0.42 * uBrilho; c += vec3(1.0, 0.74, 0.38) * fr * 0.85 * uBrilho; float veio = sin(vO.x * 41.0 + 3.0 * sin(vO.y * 17.0)) * sin(vO.y * 33.0 + 2.0 * sin(vO.z * 23.0 + vO.x * 11.0)); c += vec3(1.0, 0.62, 0.2) * smoothstep(0.90, 1.0, veio) * uBrilho * (0.7 + 0.3 * sin(uT * 3.0)); float a = smoothstep(-0.60, -0.16, vO.y + 0.05 * sin(vO.x * 20.0 + uT)) * uSome; if (a < 0.01) discard; gl_FragColor = vec4(mix(c, vec3(1.0, 0.86, 0.62), 1.0 - smoothstep(-0.5, 0.1, vO.y)), a); ${kit.FIM} }` }));
    // o bicho: couro molhado e escuro, dentes cor de osso, garganta em brasa
    const uF = this.uFera = { uSol: { value: this.sol }, uCor: { value: this.ruinas ? new T.Color(0.105, 0.075, 0.07) : new T.Color(0.045, 0.10, 0.105) }, uLuz: { value: this.ruinas ? new T.Color(1.0, 0.62, 0.32) : new T.Color(0.75, 0.95, 1.0) } }; const fera = (g, baixo) => new T.Mesh(g, kit.pinta({ defines: { ...(this.ruinas ? { RUINAS: 1 } : {}), ...(baixo ? { BAIXO: 1 } : {}) }, uniforms: { ...kit.comum(), ...uF }, vertexShader: `${COMUM} void main(){ vO = position; vA = nW.w; vN = normalize(mat3(modelMatrix) * nW.xyz); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vec4 v = viewMatrix * w; vD = -v.z; gl_Position = projectionMatrix * v; }`.replace(COMUM, 'attribute vec4 nW; ' + COMUM),
      fragmentShader: `uniform vec3 uSol, uCor, uLuz; uniform float uT; ${COMUM} ${kit.NEVOA}
void main(){ vec3 n = normalize(vN), e = normalize(vP - cameraPosition); float l = max(dot(n, uSol), 0.0), ceu = n.y * 0.5 + 0.5, fr = pow(1.0 - max(dot(-e, n), 0.0), 3.0);
        #ifdef BAIXO
        float dente = smoothstep(-0.075, -0.045, vO.y) * step(0.0, vO.z);
        #else
        float dente = smoothstep(-0.030, -0.048, vO.y) * step(-0.02, vO.z);
        #endif
        float risca = sin(vO.z * 46.0 + 2.5 * sin(vO.x * 13.0)) * 0.5 + 0.5; vec3 b = mix(uCor * mix(0.55, 1.5, risca * ceu), vec3(0.62, 0.55, 0.42), dente); b = mix(b, b * 1.9, smoothstep(0.24, 0.42, vO.y)); vec3 c = b * (uLuz * l * 2.6 + mix(vec3(0.10, 0.12, 0.14), vec3(0.75, 0.85, 0.95), ceu) * 0.9) * mix(0.25, 1.0, vA); c += uLuz * fr * 0.35 * vA; c += uLuz * pow(max(dot(reflect(e, n), uSol), 0.0), 24.0) * 0.9 * vA * (1.0 - dente);
        float boca = (1.0 - vA) * (1.0 - vA) * smoothstep(0.23, 0.15, abs(vO.x)) * smoothstep(0.08, 0.02, abs(vO.y + 0.03)) * step(-0.2, vO.z); c += vec3(1.0, 0.16, 0.05) * boca * 1.6 * (0.8 + 0.2 * sin(uT * 7.0)); gl_FragColor = vec4(nevoa(c, vD * 0.55, vP.y), 1.0); ${kit.FIM} }` }));
    const gc = geo(D.fera_cima), gb = geo(D.fera_baixo); for (const g of [gc, gb]) g.setAttribute('nW', g.attributes.normal); this.fera = new T.Group(); this.queixo = new T.Group(); this.queixo.position.z = -0.2; const q = fera(gb, true); q.position.z = 0.2; this.queixo.add(q); this.fera.add(fera(gc), this.queixo); this.brasa = new T.SpriteMaterial({ map: this.fumo, color: this.ruinas ? '#ff5a20' : '#c8ff5a', blending: T.AdditiveBlending, transparent: true, depthWrite: false }); for (const [x, y, z, r] of D.olhos) for (const l of [-1, 1]) { const s = new T.Sprite(this.brasa); s.position.set(l * (x + 0.022), y, z); s.scale.setScalar(r * 3.4); s.renderOrder = 7; this.fera.add(s); }
    // o facho e a abertura nas nuvens
    const cone = new T.CylinderGeometry(1, 1, 1, 24, 1, true); this.facho = new T.Mesh(cone, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uT: tempo, o: { value: 0 } }, vertexShader: 'varying vec3 p; varying float f; void main(){ p = position; vec3 n = normalize(mat3(modelViewMatrix) * vec3(position.x, 0., position.z)); vec4 v = modelViewMatrix * vec4(position, 1.); f = abs(dot(n, normalize(v.xyz))); gl_Position = projectionMatrix * v; }', fragmentShader: 'uniform float uT, o; varying vec3 p; varying float f; void main(){ float a = atan(p.x, p.z), r = .62 + .38 * sin(a * 9. + sin(uT * .7) * 2.) * sin(a * 5. - uT * .5); gl_FragColor = vec4(vec3(1., .80, .46) * pow(f, 1.5) * r * o * smoothstep(-.5, -.46, p.y) * (.35 + .65 * smoothstep(-.5, .4, p.y)), 1.); }' })); this.facho.renderOrder = 6;
    this.vao = new T.Sprite(new T.SpriteMaterial({ map: this.fumo, color: '#ffd896', blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, fog: false })); this.vao.renderOrder = 5; this.halo = new T.Sprite(this.vao.material.clone()); this.halo.renderOrder = 8;
    // a onda dourada do toque
    this.anel = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float k; varying vec2 p; void main(){ float r = length(p), f = smoothstep(.16, 0., abs(r - .84)) * smoothstep(1., .9, r) + .25 * smoothstep(1., 0., r) * (1. - k); gl_FragColor = vec4(vec3(1., .72, .30) * f * (1. - k) * 1.6, 1.); }' })); this.anel.renderOrder = 6;
    this.tudo = [this.mao, this.fera, this.facho, this.vao, this.halo, this.anel]; for (const o of this.tudo) { o.visible = false; o.frustumCulled = false; o.traverse(q => { q.frustumCulled = false; }); this.scene.add(o); } this.mao.renderOrder = 6.5; return this.G = true;
  }
  /** Põe um objeto com o eixo y para cima e o z para frente, no lugar p, com o tamanho s. */
  poe(o, p, cima, frente, s) { Y.copy(cima).normalize(); X.crossVectors(Y, frente).normalize(); Z.crossVectors(X, Y); M.makeBasis(X, Y, Z); o.quaternion.setFromRotationMatrix(M); o.position.copy(p); o.scale.setScalar(s); }
  pose(a, b, c) { this.uMao.uPose.value.set(a, b, c); }

  // ---------- o mar de nuvens e o lado de fora do mundo
  fora() {
    if (this.mar) return this.mar; const { v, na, rr } = this.terreno, n = (rr.length - 1) * na, g = this.mar = new T.Group(), y = this.alto = (() => { let m = 99; for (let j = 0; j < na; j++) m = Math.min(m, v[(n + j) * 3 + 1]); return m - 5.5; })();
    const P = [], U = [], I = []; for (let j = 0; j <= na; j++) { const q = (n + j % na) * 3, r = Math.hypot(v[q], v[q + 2]), c = Math.sin(j * 1.9) * 0.6 + Math.sin(j * 0.7) * 0.8; for (const [k, h] of [[1.0, 0], [1.006, -0.8], [1.016, -5], [0.99, -14], [1.02, -30]]) { P.push(v[q] * (k + c * 0.004 * (h ? 1 : 0)), v[q + 1] + h, v[q + 2] * (k + c * 0.004 * (h ? 1 : 0))); U.push(j / na * 62, h * 0.12 + v[q + 1] * 0.12); } if (j < na) for (let i = 0; i < 4; i++) { const a = j * 5 + i, b = a + 1, d = a + 5, e = a + 6; I.push(a, b, d, d, b, e); } }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(P, 3)); sg.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); sg.setIndex(I); sg.computeVertexNormals();
    const saia = new T.Mesh(sg, kit.pinta({ uniforms: { ...kit.comum(), map: { value: tex('parede', { flip: true }) }, uNuvem: { value: y }, uSol: { value: this.sol } }, side: T.DoubleSide, vertexShader: 'varying vec2 vU; varying vec3 vP, vN; varying float vD; void main(){ vU = uv; vP = position; vN = normal; vec4 v = viewMatrix * vec4(position, 1.0); vD = -v.z; gl_Position = projectionMatrix * v; }', fragmentShader: `uniform sampler2D map; uniform vec3 uSol; uniform float uNuvem; varying vec2 vU; varying vec3 vP, vN; varying float vD; ${kit.NEVOA}
void main(){ vec3 c = texture2D(map, vU).rgb * (0.55 + 0.55 * max(dot(normalize(vN), uSol), 0.0)) * smoothstep(uNuvem - 16.0, uNuvem + 9.0, vP.y); gl_FragColor = vec4(nevoa(mix(uAr * 0.55, c, smoothstep(uNuvem - 3.0, uNuvem + 5.0, vP.y)), vD, vP.y), 1.0); ${kit.FIM} }` })); saia.renderOrder = 2; g.add(saia);
    // três camadas de nuvem que deslizam umas sobre as outras; o horizonte some na cor do ar
    const ng = new T.RingGeometry(74, 560, 72, 5).rotateX(-Math.PI / 2); for (let i = 0; i < 3; i++) { const m = new T.Mesh(ng, kit.pinta({ defines: { ...(this.ruinas ? { RUINAS: 1 } : {}), CAMADA: i }, uniforms: { ...kit.comum(), uSol: { value: this.sol } }, transparent: true, depthWrite: i === 0, vertexShader: 'varying vec3 vP; varying float vD; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vec4 v = viewMatrix * w; vD = -v.z; gl_Position = projectionMatrix * v; }', fragmentShader: `uniform vec3 uSol; uniform float uT; varying vec3 vP; varying float vD; ${kit.NEVOA}
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float r(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), f.x), f.y); } float n(vec2 p){ return r(p) * 0.52 + r(p * 2.1 + 3.0) * 0.27 + r(p * 4.3 + 7.0) * 0.14 + r(p * 9.1) * 0.07; }
      void main(){ vec2 p = vP.xz * 0.045 + vec2(uT * (0.012 + 0.006 * float(CAMADA)), uT * 0.008 * float(CAMADA + 1)) + float(CAMADA) * 9.0; float a = n(p + n(p * 0.6) * 1.3), b = n(p + uSol.xz * 0.30 + n(p * 0.6) * 1.3), luz = clamp(0.50 + (a - b) * 3.2, 0.0, 1.2);
      #ifdef RUINAS
      vec3 claro = vec3(1.02, 0.70, 0.42), sombra = vec3(0.17, 0.12, 0.13);
      #else
      vec3 claro = vec3(0.70, 0.73, 0.77), sombra = vec3(0.10, 0.17, 0.27);
      #endif
      vec3 c = mix(sombra, claro, luz * smoothstep(0.16, 0.74, a) * 1.15); float o = CAMADA == 0 ? 1.0 : smoothstep(0.46, 0.72, a) * 0.85; float d = 1.0 - exp(-max(vD - 90.0, 0.0) * 0.0065); c = mix(c, uAr * 0.9, d); if (CAMADA > 0) o *= 1.0 - d; gl_FragColor = vec4(c, o); ${kit.FIM} }` })); m.position.y = y + i * 1.5; m.renderOrder = 3.2 + i * 0.1; g.add(m); }
    g.traverse(o => { o.frustumCulled = false; }); g.visible = false; this.scene.add(g); return g;
  }

  // ---------- cenas
  /** w: quem volta à vida (modo nasce, papel vivo). */
  vida(w, n, cam) {
    this.malhas(); const s = 13, lado = w.yaw + 0.55, ax = w.x + Math.sin(w.yaw) * 0.18, az = w.z + Math.cos(w.yaw) * 0.18, desce = S(1.75, 4.55, n), vai = S(4.95, 6.6, n), h = 34 * (1 - desce) ** 1.6 + (n > TOQUE ? -0.10 * Math.exp(-(n - TOQUE) * 9) : 0) + 40 * vai * vai + (n > 3 && n < TOQUE ? 0.35 * Math.sin((n - 3) * 3) * (1 - S(3.9, 4.5, n)) : 0), d = this.t1 || (this.t1 = new T.Vector3()), f = this.t2 || (this.t2 = new T.Vector3()), p = this.t3 || (this.t3 = new T.Vector3());
    this.mao.visible = n > 1.6 && n < 6.7; if (this.mao.visible) { d.set(-Math.sin(lado) * 0.34, -1, -Math.cos(lado) * 0.34).normalize(); f.set(-Math.sin(lado), -0.2, -Math.cos(lado)); this.pose(1 - 0.25 * vai, 0.25 * vai, 0); this.poe(this.mao, p, d, f, s); // a ponta do indicador fica em cima do peito
      V.set(0.177, 0.939, 0.085).multiplyScalar(s).applyQuaternion(this.mao.quaternion); this.mao.position.set(ax, 0, az).sub(V).setY(w.y + 2.42 - V.y + 0.12 + h); this.uMao.uBrilho.value = 0.75 + 1.6 * Math.max(0, 1 - Math.abs(n - TOQUE) / 0.7); this.uMao.uSome.value = 1 - S(5.9, 6.6, n); }
    const luz = S(0.4, 1.5, n) * (1 - S(6.2, 7.2, n)); this.facho.visible = this.vao.visible = luz > 0.01; this.facho.position.set(w.x, w.y + 23, w.z); this.facho.scale.set(2.1, 46, 2.1); this.facho.material.uniforms.o.value = luz * (0.55 + 0.7 * Math.max(0, 1 - Math.abs(n - TOQUE) / 0.6)); this.vao.position.set(w.x, w.y + 44, w.z); this.vao.scale.set(46, 30, 1); this.vao.material.opacity = luz * 0.9;
    this.halo.visible = n > TOQUE && n < 6.4; this.halo.position.set(w.x, w.y + 2.3 - 0.9 * S(5.3, 6.1, n), w.z); this.halo.scale.setScalar(5.2); this.halo.material.opacity = 0.8 * Math.exp(-(n - TOQUE) * 1.6); const k = (n - TOQUE) / 1.1; this.anel.visible = k > 0 && k < 1; if (this.anel.visible) { this.anel.position.set(w.x, w.y + 0.35, w.z); this.anel.scale.setScalar(0.5 + 15 * (1 - (1 - k) ** 3)); this.anel.material.uniforms.k.value = k; } }
  /** w: quem está caindo do fim do mundo. A mão ou o bicho aparecem no lugar e na hora certos. */
  queda(w) {
    const f = w.fim, { k, t } = f; if (k === 0) return; this.malhas(); const L = TEMPO[k], r = Math.hypot(w.x, w.z) || 1, dx = f.longe ? w.x / r : f.dx, dz = f.longe ? w.z / r : f.dz, x0 = f.longe ? dx * 79 : f.x0, z0 = f.longe ? dz * 79 : f.z0, y0 = f.longe ? this.alto + 9 : f.y0, nu = this.alto, a = this.t1 || (this.t1 = new T.Vector3()), b = this.t2 || (this.t2 = new T.Vector3()), p = this.t3 || (this.t3 = new T.Vector3());
    if (k === MAO) { // a palma vem de baixo, apanha, sobe, joga como uma moeda e depois faz que não com o dedo
      const s = 11, sobe = S(0.55, L.pega, t), foi = t > L.solta, u = t - L.solta, prep = S(L.solta - 0.42, L.solta - 0.16, t) * (1 - S(L.solta - 0.14, L.solta, t)), joga = S(L.solta - 0.14, L.solta + 0.05, t) * (1 - S(L.solta + 0.3, L.solta + 0.9, t)), nega = S(L.solta + 0.75, L.solta + 1.15, t), some = S(L.solta + 2.5, L.solta + 3.1, t); this.mao.visible = t > 0.5 && some < 1;
      const px = foi ? x0 + dx * 4.6 : w.x, pz = foi ? z0 + dz * 4.6 : w.z, py = (t < L.pega ? mix(nu - 9, nu + 1.2, sobe) : foi ? y0 + 4.2 - 1.5 * nega : w.y) - 1.5 * prep + 2.6 * joga - 22 * some; const ap = nega, fe = 0.22 * prep; this.pose(ap, 1 - ap - fe, fe);
      a.set(-dx * (1 - nega), 0.25 + 1.6 * nega + 0.7 * joga - 0.35 * prep, -dz * (1 - nega)); const bal = nega * Math.sin((t - L.solta - 1.1) * 9) * 0.42; a.x += -dz * bal; a.z += dx * bal; b.set(-dx * nega, 1 - nega * 0.9, -dz * nega); this.poe(this.mao, p, a, b, s); V.set(0, nega > 0.5 ? 0.3 : 0.42, 0.10).multiplyScalar(s).applyQuaternion(this.mao.quaternion); this.mao.position.set(px, py, pz).sub(V); this.uMao.uBrilho.value = 0.7; this.uMao.uSome.value = 1; return;
    }
    // o bicho: salta da névoa de boca aberta, fecha, mergulha, volta por cima da beira e cospe
    const s = 15, abre = t < L.pega - 0.02 ? 0.35 + 0.75 * S(0.5, 1.2, t) : t < L.solta - 0.35 ? 0.02 : 0.02 + 0.95 * S(L.solta - 0.30, L.solta - 0.05, t) * (1 - S(L.solta + 1.3, L.solta + 1.9, t)), foi = t - L.solta, some = S(L.solta + 1.8, L.solta + 3.0, t); this.fera.visible = t > 0.55 && some < 1; let py, fora, ang; // ang: 90° = de boca para cima
    if (t < 2.3) { const v = S(0.55, L.pega, t); py = mix(nu - 24, nu - 3.6, v) - 26 * S(L.pega + 0.1, 2.3, t); fora = 8.6; ang = 1.5 - 0.12 * v; } else { const v = S(2.2, L.solta - 0.35, t); py = mix(nu - 26, y0 + 3.2, v) - 30 * some - 0.8 * Math.max(0, 1 - Math.abs(foi) / 0.25); fora = mix(19, 17.5, v); ang = mix(1.2, 0.12, v) + 0.35 * Math.max(0, 1 - Math.abs(foi - 0.05) / 0.3) + 0.5 * some; }
    const c = Math.cos(ang), q = Math.sin(ang); a.set(dx * q, c, dz * q); b.set(-dx * c, q, -dz * c); p.set(x0 + dx * fora, py, z0 + dz * fora); this.poe(this.fera, p, a, b, s); this.queixo.rotation.x = abre; this.brasa.opacity = 0.75 + 0.25 * Math.sin(t * 9);
  }
  /** Antes das cenas, a cada quadro: tudo apagado até alguém usar. */
  apaga() { if (this.G) for (const o of this.tudo) o.visible = false; }
  /** Depois das cenas: o mar de nuvens, para quem chega perto da beira, e o retrato no céu. */
  passo(dt, cam, perto) {
    if (perto || this.mar) { const v = !!perto; if (v) this.fora(); if (this.mar.visible !== v) this.mar.visible = v; } this.retratos(dt, cam);
  }

  // ---------- o retrato no céu
  /** Avisa todo mundo: rt é a foto de quem caiu. */
  anuncia(q) { this.fila.push(q); if (this.fila.length > 6) this.fila.splice(1, this.fila.length - 6); }
  retratos(dt, cam) {
    const a = this.atual; if (!a) { if (!this.fila.length) return; const q = this.atual = this.fila.shift(); q.t = 0; this.placa(q, cam); q.toca && q.toca(); return; }
    a.t += dt; const D = this.fila.length ? 2.6 : a.dura; if (a.t > D) { this.cartaz.visible = false; this.atual = null; return; } const u = this.cartaz.material.uniforms; u.k.value = S(0, 0.55, a.t) * (1 - S(D - 0.7, D, a.t)); u.uS.value = a.t; u.o.value = a.forca(); { cam.getWorldDirection(V); const g = Math.atan2(V.x, V.z) + a.lado, d = Math.atan2(Math.sin(g - a.y), Math.cos(g - a.y)), e = 0.142; a.y += d * (1 - Math.exp(-dt * 3)); a.dir.set(Math.sin(a.y) * Math.cos(e), Math.sin(e), Math.cos(a.y) * Math.cos(e)).multiplyScalar(150); } // acompanha devagar para onde a pessoa olha
    this.cartaz.position.copy(cam.position).add(a.dir); this.cartaz.lookAt(cam.position);
  }
  placa(q, cam) {
    if (!this.cartaz) { const c = this.tela = document.createElement('canvas'); c.width = 512; c.height = 160; this.letras = new T.CanvasTexture(c); this.letras.colorSpace = T.SRGBColorSpace;
      this.cartaz = new T.Mesh(new T.PlaneGeometry(1, 1.25), new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { foto: { value: null }, nome: { value: this.letras }, k: { value: 0 }, o: { value: 1 }, uS: { value: 0 }, c: { value: this.ruinas ? new T.Color(1.0, 0.66, 0.34) : new T.Color(0.42, 0.86, 1.0) } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        // luz que sobe em fios, como aurora: o rosto se desenha de baixo para cima e o nome acende embaixo
        fragmentShader: `${this.ruinas ? '#define AC 1.5' : '#define AC 1.0'}\n uniform sampler2D foto, nome; uniform float k, o, uS; uniform vec3 c; varying vec2 v; float h(float x){ return fract(sin(x * 91.7) * 4375.5); } void main(){ vec2 f = vec2(v.x, (v.y - .26) / .74); float fio = h(floor(v.x * 70.)), sobe = smoothstep(fio * .45, fio * .45 + .35, k * 1.3 - v.y * .45); vec4 t = f.y > 0. ? texture2D(foto, vec2(f.x, f.y)) : vec4(0.); float l = dot(t.rgb, vec3(.35, .5, .15)); l = pow(clamp(l * 2.1, 0., 1.), .72) * t.a; float linha = .80 + .20 * sin(v.y * 330. - uS * 7.), aur = (.35 + .65 * fio) * smoothstep(1., .25, v.y) * smoothstep(0., .3, v.y) * smoothstep(.5, .30, abs(v.x - .5)) * .22; float beira = smoothstep(.5, .40, abs(v.x - .5)) * smoothstep(1., .96, v.y); float n = v.y < .27 ? texture2D(nome, vec2(v.x, v.y / .27)).r : 0.; float a = ((l * linha * 1.05 + aur) * beira * sobe + n * 1.15 * smoothstep(.25, .7, k)); float fundo = (t.a * .80 * beira * sobe + .42 * beira * smoothstep(0., .2, k) * smoothstep(0., .1, v.y)) * k * min(1., o * 1.2); gl_FragColor = vec4(mix(c, vec3(1.), clamp(l * .55 + n * .6, 0., .8)) * a * 1.35 * AC * o * k, clamp(fundo + a * o * k * .35, 0., .85)); #include <colorspace_fragment>\n }`.replace('#include <colorspace_fragment>', '\n#include <colorspace_fragment>') })); this.cartaz.frustumCulled = false; this.cartaz.renderOrder = 20; this.cartaz.scale.setScalar(33); this.scene.add(this.cartaz); }
    const g = this.tela.getContext('2d'); g.clearRect(0, 0, 512, 160); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 160); g.textAlign = 'center'; g.fillStyle = '#fff'; const F = this.ruinas ? 'Fell, serif' : 'Estencil, serif'; let s = 84; do g.font = `${s}px ${F}`; while (g.measureText(q.nome).width > 480 && (s -= 4) > 24); g.fillText(q.nome, 256, 84); g.font = `40px ${F}`; g.fillStyle = '#b8b8b8'; g.fillText(q.texto, 256, 140); this.letras.needsUpdate = true;
    this.cartaz.material.uniforms.foto.value = q.foto(); cam.getWorldDirection(V); const y = Math.atan2(V.x, V.z) + q.lado, e = 0.142; q.y = y; q.dir = new T.Vector3(Math.sin(y) * Math.cos(e), Math.sin(e), Math.cos(y) * Math.cos(e)).multiplyScalar(150); this.cartaz.visible = true;
  }
  limpa() { this.fila.length = 0; this.atual = null; if (this.cartaz) this.cartaz.visible = false; }
}
/** Tira uma foto do busto de alguém para o céu, direto na placa de vídeo. */
export function busto(gl, pessoa, cena, rt) {
  const r = rt.v || (rt.v = new T.WebGLRenderTarget(256, 256)), s = new T.Scene(), h = new T.Vector3(), cam = new T.PerspectiveCamera(19, 1, 0.1, 20), l = new T.DirectionalLight('#ffffff', 5), l2 = new T.DirectionalLight('#ffffff', 4); s.environment = cena.environment; s.environmentIntensity = 0.7; pessoa.root.visible = true; s.add(pessoa.root); pessoa.cabeca(h); const f = pessoa.root.rotation.y; l.position.set(h.x + Math.sin(f + 0.9) * 3, h.y + 2, h.z + Math.cos(f + 0.9) * 3); l.target.position.copy(h); l2.position.set(h.x + Math.sin(f - 2.2) * 3, h.y + 1, h.z + Math.cos(f - 2.2) * 3); l2.target.position.copy(h); s.add(l, l.target, l2, l2.target);
  cam.position.set(h.x + Math.sin(f + 0.32) * 2.1, h.y + 0.02, h.z + Math.cos(f + 0.32) * 2.1); cam.lookAt(h.x, h.y - 0.055, h.z); const cor = new T.Color(), old = gl.getClearColor(cor.clone()), oa = gl.getClearAlpha(), sh = gl.shadowMap.enabled, tm = gl.toneMapping; gl.shadowMap.enabled = false; gl.toneMapping = T.NoToneMapping; gl.setClearColor(0, 0); gl.setRenderTarget(r); gl.clear(); gl.render(s, cam); gl.setRenderTarget(null); gl.setClearColor(old, oa); gl.shadowMap.enabled = sh; gl.toneMapping = tm; s.environment = null; s.remove(pessoa.root); return r.texture;
}
