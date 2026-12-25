// O cenário: clareira na selva, lagoa e cachoeira. A luz do sol e das sombras já vem calculada nos dados;
// o celular só precisa pintar. Os arquivos chegam embutidos em window.DADOS.
import * as T from 'three';

export const SOL = new T.Vector3(-0.62, 0.72, 0.30).normalize();
export const AR = new T.Color(0.50, 0.70, 0.86); // cor do ar ao longe (linear)
export const tempo = { value: 0 };

const bytes = k => { const s = atob(window.DADOS[k]), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; };
const images = {};
export async function loadImages(names, step) {
  await Promise.all(names.map(n => new Promise((ok, no) => { const im = new Image(); im.onload = () => { images[n] = im; step(); ok(); }; im.onerror = () => no(new Error('imagem ' + n)); im.src = window.DADOS[n]; })));
}
export function tex(n, { srgb = true, repeat = true, aniso = 4, flip = false } = {}) {
  const t = new T.Texture(images[n]); if (srgb) t.colorSpace = T.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = aniso; t.flipY = flip; t.needsUpdate = true; return t;
}

// névoa do ar: o que está longe puxa para o azul claro
const NEVOA = /* glsl */`
uniform vec3 uAr; vec3 nevoa(vec3 c, float d, float y){ float k = 1.0 - exp(-max(d - 18.0, 0.0) * 0.0058 * exp(-max(y, 0.0) * 0.03)); return mix(c, uAr, k); }`;
const FIM = /* glsl */`
  { float lu = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722)); gl_FragColor.rgb = max(vec3(0.0), mix(vec3(lu), gl_FragColor.rgb, 1.16)) * vec3(1.045, 1.0, 0.945); }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;
const comum = () => ({ uT: tempo, uAr: { value: AR } });

const VSOLIDO = /* glsl */`
attribute float aS; attribute vec3 aL; uniform float uT; uniform float uVento; varying vec2 vU; varying vec3 vL; varying float vD; varying vec3 vP;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0); vU = uv; vL = aL * aL * 8.0;
  if (uVento > 0.0) { float a = uT * 1.25 + w.x * 0.23 + w.z * 0.19; vec2 g = vec2(sin(a) + 0.5 * sin(a * 2.3 + 1.0), cos(a * 0.8) * 0.7); w.xz += g * aS * 0.16; w.xyz += vec3(sin(uT * 4.1 + w.x * 3.0 + w.y * 2.0), sin(uT * 3.3 + w.z * 3.0), cos(uT * 3.7 + w.y * 3.0)) * aS * 0.022; }
  vP = w.xyz; vec4 v = viewMatrix * w; vD = -v.z; gl_Position = projectionMatrix * v;
}`;
const FFOLHA = /* glsl */`
uniform sampler2D map; varying vec2 vU; varying vec3 vL; varying float vD; varying vec3 vP; ${NEVOA}
void main(){
  vec4 t = texture2D(map, vU); vec2 g = fwidth(vU) * 2048.0; float mip = max(0.0, 0.5 * log2(max(dot(g, g), 1e-6)));
  float a = t.a * (1.0 + mip * 0.22);           // de longe as folhas não podem sumir
  a = (a - 0.42) / max(fwidth(a), 0.06) + 0.5; if (a < 0.5) discard;
  vec3 c = t.rgb * vL; c += vec3(0.05, 0.07, 0.0) * vL * t.g;  // o sol atravessa a folha
  gl_FragColor = vec4(nevoa(c, vD, vP.y), clamp(a, 0.0, 1.0)); ${FIM}
}`;
const FROCHA = /* glsl */`
uniform sampler2D map; uniform float uMolha; varying vec2 vU; varying vec3 vL; varying float vD; varying vec3 vP; ${NEVOA}
void main(){
  vec3 t = texture2D(map, vU).rgb; vec3 c = t * vL;
  if (uMolha > 0.0) { c = mix(c, c * vec3(1.12, 1.0, 0.86), 0.7) * 1.12; c *= mix(0.42, 1.0, smoothstep(-0.38, 0.05, vP.y)); }
  gl_FragColor = vec4(nevoa(c, vD, vP.y), 1.0); ${FIM}
}`;

/** Chão: terra e relva se misturam pelo mapa, que também traz a luz. As sombras de quem se mexe entram por cima. */
const VCHAO = /* glsl */`
varying vec3 vP; varying float vD; varying vec2 vM; varying vec3 vN; varying vec3 vL; attribute vec3 aL; uniform float uMapa;
void main(){ vP = position; vN = normal; vL = aL * aL * 4.0; vM = position.xz / (2.0 * uMapa) + 0.5; vec4 v = viewMatrix * vec4(position, 1.0); vD = -v.z; gl_Position = projectionMatrix * v; }`;
const FCHAO = /* glsl */`
uniform sampler2D uMapaT, uTerra, uRelva, uParede; uniform float uT; varying vec3 vP; varying float vD; varying vec2 vM; varying vec3 vN; varying vec3 vL; ${NEVOA}
void main(){
  vec4 m = texture2D(uMapaT, vM); vec3 L = m.rgb * m.rgb * 4.0; float g = clamp((m.a * 255.0 - 40.0) / 215.0, 0.0, 1.0);
  vec2 p = vP.xz; vec3 a = texture2D(uTerra, p * 0.25).rgb, a2 = texture2D(uTerra, p.yx * 0.083 + 0.37).rgb, b = texture2D(uRelva, p * 0.31).rgb;
  float va = texture2D(uTerra, p * 0.021 + 0.11).g; a = mix(a, a * (0.45 + a2 * 1.6), 0.7) * mix(vec3(0.60, 0.54, 0.50), vec3(1.0, 0.98, 0.93), smoothstep(0.42, 0.66, va)); b *= 0.72 + a2.r * 0.62;
  float k = smoothstep(0.30, 0.62, g + (dot(b, vec3(0.6, 1.1, 0.2)) - 0.30) * 0.7); vec3 c = mix(a, b, k);
  float w = smoothstep(0.02, -0.34, vP.y); c *= mix(vec3(1.0), vec3(0.42, 0.40, 0.38), w);   // areia molhada
  L = mix(L, vL, smoothstep(41.0, 45.0, max(abs(p.x), abs(p.y)))); c *= mix(0.72, 0.9, k); float ing = 1.0 - normalize(vN).y;                               // encosta íngreme vira rocha
  if (ing > 0.12) { vec3 an = abs(vN); vec3 r = mix(texture2D(uParede, vec2(vP.x, vP.y) * 0.095).rgb, texture2D(uParede, vec2(vP.z, vP.y) * 0.095 + 0.4).rgb, smoothstep(0.35, 0.65, an.x / (an.x + an.z + 1e-4))); c = mix(c, r * 1.15, smoothstep(0.14, 0.34, ing)); L = mix(L, vL, smoothstep(0.14, 0.34, ing)); }
  c *= L; gl_FragColor = vec4(nevoa(c, vD, vP.y), 1.0); ${FIM}
}`;

const VAGUA = /* glsl */`
attribute float aD; varying float vF; varying vec3 vP; varying float vD;
void main(){ vF = aD; vP = position; vec4 v = viewMatrix * vec4(position, 1.0); vD = -v.z; gl_Position = projectionMatrix * v; }`;
const FAGUA = /* glsl */`
uniform sampler2D uOndas, uEspuma, uMapaT; uniform samplerCube uCeu; uniform float uT, uMapa; uniform vec3 uSol; uniform vec2 uQueda; varying float vF; varying vec3 vP; varying float vD; ${NEVOA}
void main(){
  vec2 p = vP.xz; vec2 q = p - uQueda; float dq = length(q), perto = exp(-dq * 0.13);
  vec2 fl = normalize(q + vec2(0.0, 0.01)) * uT * 0.55 * perto + vec2(0.015, 0.05) * uT;
  vec3 n1 = texture2D(uOndas, p * 0.115 - fl * 0.12 + vec2(uT * 0.011, 0.0)).xyz * 2.0 - 1.0, n2 = texture2D(uOndas, p.yx * 0.27 + vec2(-uT * 0.021, uT * 0.017)).xyz * 2.0 - 1.0;
  vec2 s = (n1.xy * 0.9 + n2.xy * 0.55) * (0.16 + 0.55 * perto) * mix(1.0, 0.35, smoothstep(10.0, 70.0, vD)); vec3 n = normalize(vec3(s.x, 1.0, s.y));
  vec3 e = normalize(vP - cameraPosition); float fr = 0.03 + 0.97 * pow(1.0 - max(dot(-e, n), 0.0), 5.0); fr = min(fr, 0.75);
  vec3 r = reflect(e, n); r.y = abs(r.y) + 0.02; vec3 refl = textureCube(uCeu, vec3(-r.x, r.y, r.z)).rgb; refl = min(refl, vec3(4.0));
  vec4 m = texture2D(uMapaT, p / (2.0 * uMapa) + 0.5); vec3 L = m.rgb * m.rgb * 4.0; float luz = clamp(dot(L, vec3(0.33)) / 2.4, 0.12, 1.1);
  float f = vF + s.x * 0.25; vec3 raso = vec3(0.23, 0.30, 0.17), fundo = vec3(0.012, 0.115, 0.125); vec3 c = mix(raso, fundo, 1.0 - exp(-max(f, 0.0) * 1.55)) * (0.35 + 1.9 * luz);
  c = mix(c, refl, fr); c += vec3(1.0, 0.92, 0.75) * pow(max(dot(r, uSol), 0.0), 520.0) * 7.0 * luz;
  vec3 es = texture2D(uEspuma, p * 0.16 - fl * 0.5).rgb; float beira = smoothstep(0.20, 0.0, f - (es.g - 0.5) * 0.22 - 0.035 * sin(uT * 0.9 + p.x)) * 0.55;
  float quebra = smoothstep(0.30, 0.95, es.g * 0.7 + texture2D(uEspuma, p * 0.41 - fl).g * 0.5 + 1.5 * exp(-dq * dq * 0.030) - 0.62);
  float w = clamp(beira * es.g * 1.4 + quebra, 0.0, 1.0); c = mix(c, vec3(0.86, 0.93, 0.95) * (0.25 + 1.15 * luz), w);
  float a = smoothstep(-0.02, 0.10, vF) ; a = clamp(a * mix(0.72, 1.0, clamp(vF * 1.6 + fr, 0.0, 1.0)) + w, 0.0, 1.0);
  gl_FragColor = vec4(nevoa(c, vD, 0.0), a); ${FIM}
}`;

const FQUEDA = /* glsl */`
uniform sampler2D uEspuma; uniform float uT, uV, uS; varying vec2 vU; varying float vD; varying vec3 vP; ${NEVOA}
void main(){
  float y = vU.y; float v = uT * uV; vec2 p = vec2(vU.x * 1.15 + uS, y * 0.62); vec3 a = texture2D(uEspuma, vec2(p.x, p.y + v * 0.42)).rgb, b = texture2D(uEspuma, vec2(p.x * 2.1 + 0.3, p.y * 1.4 + v * 0.75)).rgb;
  float f = a.r * 0.62 + b.r * 0.5; float bx = abs(vU.x * 2.0 - 1.0); float borda = 1.0 - smoothstep(0.62, 1.0, bx + (b.g - 0.5) * 0.35);
  float al = clamp(borda * smoothstep(0.20, 0.62, f + (1.0 - y) * 0.16 + 0.10), 0.0, 1.0); al *= smoothstep(1.0, 0.95, y);
  vec3 c = mix(vec3(0.30, 0.50, 0.56), vec3(1.0, 1.02, 1.02), smoothstep(0.38, 0.80, f + (1.0 - y) * 0.10)) * mix(1.25, 1.75, smoothstep(0.45, 0.8, f));
  gl_FragColor = vec4(nevoa(c, vD, vP.y), al); ${FIM}
}`;
const VQUEDA = /* glsl */`varying vec2 vU; varying float vD; varying vec3 vP; void main(){ vU = uv; vP = position; vec4 v = viewMatrix * vec4(position, 1.0); vD = -v.z; gl_Position = projectionMatrix * v; }`;

const VCEU = /* glsl */`varying vec3 vN; void main(){ vN = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`;
const FCEU = /* glsl */`
uniform sampler2D map; uniform float uAlt; varying vec3 vN;
void main(){ vec3 d = normalize(vN); float u = atan(d.x, d.z) / 6.2831853 + 0.5, e = asin(clamp(d.y, -1.0, 1.0)) * 57.29578; vec2 g = vec2(u, (90.0 - e) / uAlt);
  vec3 c = textureGrad(map, g, vec2(length(dFdx(d)) * 0.16, 0.0), vec2(0.0, length(dFdy(d)) * 0.5)).rgb; c = c * c * 3.2; gl_FragColor = vec4(c, 1.0); ${FIM} }`;

export const QUEDA = new T.Vector2(1.5, -59.2);

export function makeWorld(scene, gl) {
  const man = JSON.parse(new TextDecoder().decode(bytes('mundoJson'))), bin = bytes('mundo'), E = man.escala;
  const mapaT = tex('chao', { srgb: false, repeat: false }), mat = {
    folha: new T.ShaderMaterial({ uniforms: { ...comum(), map: { value: tex('folhas', { repeat: false, flip: true }) }, uVento: { value: 1 } }, vertexShader: VSOLIDO, fragmentShader: FFOLHA, side: T.DoubleSide, alphaToCoverage: true }),
    longe: new T.ShaderMaterial({ uniforms: { ...comum(), map: { value: tex('longe', { repeat: false, flip: true }) }, uVento: { value: 1 } }, vertexShader: VSOLIDO, fragmentShader: FFOLHA, side: T.DoubleSide, alphaToCoverage: true }),
    casca: new T.ShaderMaterial({ uniforms: { ...comum(), map: { value: tex('casca', { flip: true }) }, uVento: { value: 1 }, uMolha: { value: 0 } }, vertexShader: VSOLIDO, fragmentShader: FROCHA }),
    rocha: new T.ShaderMaterial({ uniforms: { ...comum(), map: { value: tex('rochas', { flip: true }) }, uVento: { value: 0 }, uMolha: { value: 1 } }, vertexShader: VSOLIDO, fragmentShader: FROCHA }),
  };
  mat.capim = mat.menu = mat.folha; const root = new T.Group(); scene.add(root); const grama = [], frente = [];
  for (const g of man.grupos) {
    const geo = new T.BufferGeometry(), raw = new Uint8Array(bin, g.v, g.n * 16), i8 = new T.InterleavedBuffer(raw, 16), i16 = new T.InterleavedBuffer(new Int16Array(bin, g.v, g.n * 8), 8), u16 = new T.InterleavedBuffer(new Uint16Array(bin, g.v, g.n * 8), 8);
    // posição: inteiros sem normalizar, a escala fica na matriz do objeto
    geo.setAttribute('position', new T.InterleavedBufferAttribute(i16, 3, 0)); geo.setAttribute('aS', new T.InterleavedBufferAttribute(i8, 1, 6, true)); geo.setAttribute('uv', new T.InterleavedBufferAttribute(u16, 2, 4, true)); geo.setAttribute('aL', new T.InterleavedBufferAttribute(i8, 3, 12, true));
    geo.setIndex(new T.BufferAttribute(g.w === 2 ? new Uint16Array(bin, g.i, g.t) : new Uint32Array(bin, g.i, g.t), 1));
    const lo = new T.Vector3(...g.lo).divideScalar(E), hi = new T.Vector3(...g.hi).divideScalar(E); geo.boundingBox = new T.Box3(lo, hi); geo.boundingSphere = geo.boundingBox.getBoundingSphere(new T.Sphere());
    const m = new T.Mesh(geo, mat[g.g]); m.scale.setScalar(E); m.matrixAutoUpdate = false; m.updateMatrix(); m.renderOrder = g.g === 'casca' || g.g === 'rocha' ? 1 : 2; root.add(m); if (g.g === 'capim') grama.push(m); if (g.g === 'menu') { frente.push(m); m.visible = false; }
  }
  // a casca repete a textura ao longo do tronco
  mat.casca.vertexShader = mat.casca.vertexShader.replace('vU = uv;', 'vU = uv * 20.0;');

  const t = man.terreno, tg = new T.BufferGeometry(); tg.setAttribute('position', new T.BufferAttribute(new Float32Array(bin, t.v, t.n * 3), 3)); tg.setAttribute('aL', new T.BufferAttribute(new Uint8Array(bin, t.l, t.n * 3), 3, true)); tg.setAttribute('normal', new T.BufferAttribute(new Float32Array(bin, t.nn, t.n * 3), 3)); tg.setIndex(new T.BufferAttribute(new Uint16Array(bin, t.i, t.t), 1));
  const chao = new T.Mesh(tg, new T.ShaderMaterial({ uniforms: { ...comum(), uMapa: { value: t.mapa }, uMapaT: { value: mapaT }, uTerra: { value: tex('terra', { aniso: 8 }) }, uRelva: { value: tex('relva', { aniso: 8 }) }, uParede: { value: tex('parede', { aniso: 4, flip: true }) } }, vertexShader: VCHAO, fragmentShader: FCHAO }));
  chao.frustumCulled = false; chao.renderOrder = 1; root.add(chao);

  const ceu = new T.Mesh(new T.SphereGeometry(1, 48, 24), new T.ShaderMaterial({ uniforms: { map: { value: tex('ceu', { srgb: false, aniso: 1 }) }, uAlt: { value: 100 } }, vertexShader: VCEU, fragmentShader: FCEU, side: T.BackSide, depthWrite: false }));
  ceu.frustumCulled = false; ceu.renderOrder = 3; root.add(ceu); // depois do que tapa, para não pintar à toa

  // cachoeira: três lençóis de água que caem em curva
  const falls = [];
  for (const [w, dx, out, sp, s] of [[9.6, 0, 0, 1, 0], [8.0, -0.4, 0.55, 1.25, 0.37], [5.6, 1.0, 1.0, 1.5, 0.71]]) {
    const g = new T.PlaneGeometry(1, 1, 10, 22), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const u = uv.getX(i), k = 1 - uv.getY(i), lip = Math.min(1, k / 0.12), y = 11.6 - 0.5 * lip * lip - 11.9 * Math.max(0, (k - 0.08) / 0.92) ** 1.25; p.setXYZ(i, QUEDA.x + dx + (u - 0.5) * w * (1 + 0.16 * k), y, -62.6 + 2.1 * Math.min(1, k * 2.4) ** 0.8 + out * Math.min(1, k * 3) + 0.9 * k - 0.5 * (2 * u - 1) ** 2); }
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { ...comum(), uEspuma: { value: null }, uV: { value: sp }, uS: { value: s } }, vertexShader: VQUEDA, fragmentShader: FQUEDA, transparent: true, depthWrite: false, side: T.DoubleSide }));
    m.renderOrder = 5; root.add(m); falls.push(m);
  }
  const espuma = tex('espuma', { srgb: false }); for (const m of falls) m.material.uniforms.uEspuma.value = espuma;

  // reflexo da lagoa: uma foto em volta, tirada uma vez
  const cubo = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), olho = new T.CubeCamera(0.5, 300, cubo); olho.position.set(1, 1.2, -41);
  const tm = gl.toneMapping; gl.toneMapping = T.NoToneMapping; olho.update(gl, scene); gl.toneMapping = tm;

  const a = man.agua, wg = new T.PlaneGeometry(1, 1, a.nx - 1, a.nz - 1), wp = wg.attributes.position; for (let j = 0; j < a.nz; j++) for (let i = 0; i < a.nx; i++) wp.setXYZ(j * a.nx + i, a.x[0] + (a.x[1] - a.x[0]) * i / (a.nx - 1), a.y, a.z[0] + (a.z[1] - a.z[0]) * j / (a.nz - 1));
  wg.setAttribute('aD', new T.BufferAttribute(new Float32Array(bin, a.d, a.nx * a.nz), 1));
  const agua = new T.Mesh(wg, new T.ShaderMaterial({ uniforms: { ...comum(), uOndas: { value: tex('ondas', { srgb: false, aniso: 8 }) }, uEspuma: { value: espuma }, uMapaT: { value: mapaT }, uCeu: { value: cubo.texture }, uMapa: { value: t.mapa }, uSol: { value: SOL }, uQueda: { value: QUEDA } }, vertexShader: VAGUA, fragmentShader: FAGUA, transparent: true, depthWrite: false, side: T.DoubleSide }));
  agua.frustumCulled = false; agua.renderOrder = 4; root.add(agua);

  // névoa da queda e pólen no ar
  const fumo = suave(), mist = [];
  for (let i = 0; i < 9; i++) { const m = new T.Sprite(new T.SpriteMaterial({ map: fumo, color: '#eaf6f7', transparent: true, depthWrite: false, opacity: 0, fog: false })); m.userData = { f: i / 9, x: (i * 0.618 % 1 - 0.5) * 8 }; m.renderOrder = 6; root.add(m); mist.push(m); }
  const n = 90, pg = new T.BufferGeometry(), pp = new Float32Array(n * 3), ps = new Float32Array(n); for (let i = 0; i < n; i++) { const r = Math.sqrt(Math.random()) * 34, q = Math.random() * 6.283; pp.set([Math.sin(q) * r, 0.5 + Math.random() * 6, Math.cos(q) * r - 6], i * 3); ps[i] = Math.random(); }
  pg.setAttribute('position', new T.BufferAttribute(pp, 3)); pg.setAttribute('aF', new T.BufferAttribute(ps, 1));
  const polen = new T.Points(pg, new T.ShaderMaterial({ uniforms: { uT: tempo, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `attribute float aF; uniform float uT, uPx; varying float vA; void main(){ vec3 p = position; float f = aF * 6.283; p += vec3(sin(uT * .23 + f) * 1.7, sin(uT * .4 + f * 3.) * .5, cos(uT * .19 + f * 2.) * 1.7); vA = (.5 + .5 * sin(uT * (1. + aF) + f * 5.)) * .75; vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = uPx * (.035 + aF * .035) / max(-v.z, .6); }`, fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1., .93, .66) * vA * max(0., 1. - d) * (1. - d) , 1.); }` }));
  polen.frustumCulled = false; polen.renderOrder = 7; root.add(polen);

  return {
    root, cubo, polen, imagemChao: images.chao, capim(v) { for (const m of grama) m.visible = v; }, menu(v) { for (const m of frente) m.visible = v; },
    update(dt) {
      tempo.value += dt; const s = tempo.value;
      for (const m of mist) { const u = m.userData, k = (s * 0.11 + u.f) % 1, z = 3 + k * 6.5; m.position.set(QUEDA.x + u.x * (0.7 + k * 0.6), -0.2 + k * 4.4, QUEDA.y + 0.8 + k * 3.2); m.scale.set(z * 1.25, z, 1); m.material.opacity = 0.34 * Math.sin(Math.PI * k) ; }
    },
  };
}
export function suave() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.45)'); r.addColorStop(0.7, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
