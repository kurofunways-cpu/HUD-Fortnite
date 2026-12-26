// Os cenários realistas: a clareira na selva e as ruínas. A luz do sol e das sombras já vem calculada nos dados;
// o celular só precisa pintar. Os arquivos chegam embutidos em window.DADOS.
import * as T from 'three';
import { abreCena } from './cena.js';
import { Mata, SOME, anda, faixas } from './mata.js';

export const tempo = { value: 0 };

const bytes = k => { const s = atob(window.DADOS[k]), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; };
const images = {};
export async function loadImages(names, step) {
  await Promise.all(names.map(n => new Promise((ok, no) => { const im = new Image(); im.onload = () => { images[n] = im; step(); ok(); }; im.onerror = () => no(new Error('imagem ' + n)); im.src = window.DADOS[n]; })));
}
export const imagem = n => images[n];
export function tex(n, { srgb = true, repeat = true, aniso = 4, flip = false } = {}) {
  const t = new T.Texture(images[n]); if (srgb) t.colorSpace = T.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = aniso; t.flipY = flip; t.needsUpdate = true; return t;
}

// névoa do ar: o que está longe puxa para a cor do ar; nas ruínas ela é dourada do lado do sol
const NEVOA = /* glsl */`uniform float uNoite;
#ifdef RUINAS
uniform vec3 uAr, uAr2, uClarao; vec3 nevoa(vec3 c, float d, float y){ float k = 1.0 - exp(-max(d - 15.0, 0.0) * 0.0128 * exp(-max(y, 0.0) * 0.022)); float m = max(dot(normalize(vP - cameraPosition), uClarao), 0.0); m *= m; return mix(c, mix(uAr, uAr2, m * m), k); }
#else
uniform vec3 uAr; vec3 nevoa(vec3 c, float d, float y){ float k = 1.0 - exp(-max(d - 18.0, 0.0) * 0.0058 * exp(-max(y, 0.0) * 0.03)); return mix(c, uAr, k); }
#endif`;
const FIM = /* glsl */`
  #ifdef RUINAS
  #define TOM vec3(1.0, 1.0, 0.985)
  #else
  #define TOM vec3(1.045, 1.0, 0.945)
  #endif
  { float lu = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722)); gl_FragColor.rgb = max(vec3(0.0), mix(vec3(lu), gl_FragColor.rgb, 1.16)) * TOM;
    #ifdef RUINAS
    vec3 no = mix(vec3(lu), gl_FragColor.rgb, 0.08) * vec3(0.66, 0.225, 0.165);
    #else
    vec3 no = mix(vec3(lu), gl_FragColor.rgb, 0.22) * vec3(0.15, 0.27, 0.33);
    #endif
    gl_FragColor.rgb = mix(gl_FragColor.rgb, no, uNoite); }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;
let ES;
export const fura = { value: new T.Vector3(1, 1, 0) }; // proporção e altura da tela em pontos, e até que distância abrir
export const lume = { value: 0 }; // claridade mínima dentro da mata, só para quem explora
export const noite = { value: 0 }; // 1 = o mundo escurece: só enquanto alguém sai da cova neste aparelho
const grao = { value: null }; // o grão de perto: pedra, terra e casca de fotos de verdade (arte/grao.py)
const comum = () => ({ uGrao: grao, uNoite: noite, uLume: lume, uFura: fura, uT: tempo, uAr: { value: ES.ar }, uAr2: { value: ES.ar2 || ES.ar }, uClarao: { value: ES.clarao || ES.sol } }), marca = () => ES.id === 'ruinas' ? { RUINAS: 1 } : {};
const pinta = o => new T.ShaderMaterial({ defines: marca(), ...o });
export const kit = { pinta, comum, NEVOA, FIM, marca }; // para o que é desenhado fora daqui (src/ceu.js, src/onda.js)

const VSOLIDO = /* glsl */`
attribute vec4 aL; uniform float uT; uniform float uVento; varying vec2 vU; varying vec3 vL; varying float vD; varying vec3 vP; uniform float uLume;
#ifdef CARTAO
attribute vec2 aC; uniform float uE; uniform vec2 uAnda, uFaixa; varying float vSome;
#endif
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0); vU = uv; vL = aL.rgb * aL.rgb * 8.0; vL = max(vL, mix(vL, vec3(dot(vL, vec3(0.33))), 0.4) * 0.5 + uLume * (uVento > 0.0 ? 1.0 : 2.1)); float aS = aL.w;
  if (uVento > 0.0) { float a = uT * 1.25 + w.x * 0.23 + w.z * 0.19; vec2 g = vec2(sin(a) + 0.5 * sin(a * 2.3 + 1.0), cos(a * 0.8) * 0.7); w.xz += g * aS * 0.16; w.xyz += vec3(sin(uT * 4.1 + w.x * 3.0 + w.y * 2.0), sin(uT * 3.3 + w.z * 3.0), cos(uT * 3.7 + w.y * 3.0)) * aS * 0.022; }
  vP = w.xyz; vec4 v = viewMatrix * w; vD = -v.z; gl_Position = projectionMatrix * v;
#ifdef CARTAO
  vSome = smoothstep(uFaixa.x, uFaixa.y, distance(aC * uE, uAnda)); if (vSome <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#endif
}`;
export const FFOLHA = /* glsl */`
uniform sampler2D map; uniform vec3 uFura; varying vec2 vU; varying vec3 vL; varying float vD; varying vec3 vP; ${NEVOA}
#if defined(CARTAO) || defined(MODELO)
${SOME.decl}
#endif
void main(){
#ifdef CARTAO
  ${SOME.cartao}
#endif
#ifdef MODELO
  ${SOME.modelo}
#endif
  vec4 t = texture2D(map, vU); vec2 g = fwidth(vU) * 2048.0; float mip = max(0.0, 0.5 * log2(max(dot(g, g), 1e-6)));
  float a = t.a * (1.0 + mip * 0.22);           // de longe as folhas não podem sumir
  a *= uFura.z > 0.0 ? smoothstep(1.4, 3.4, vD) : smoothstep(0.5, 2.0, vD);   // folha colada na câmera sai da frente
  if (vD < uFura.z) {                           // e a que tapa quem anda fora da arena abre um buraco no meio da tela
    vec2 q = gl_FragCoord.xy / uFura.y - vec2(0.5 * uFura.x, 0.5); float f = smoothstep(0.22, 0.60, length(q * vec2(0.8, 1.0)));
    if (f < fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))))) discard;
  }
  a = (a - 0.42) / max(fwidth(a), 0.06) + 0.5; if (a < 0.5) discard;
#ifdef RUINAS
  t.rgb = mix(t.rgb, dot(t.rgb, vec3(0.30, 0.62, 0.08)) * vec3(1.30, 0.99, 0.44), 0.82);   // outono: folha e capim puxam para o ouro
#endif
  vec3 c = t.rgb * vL; c += vec3(0.05, 0.07, 0.0) * vL * t.g;  // o sol atravessa a folha
  gl_FragColor = vec4(nevoa(c, vD, vP.y), clamp(a, 0.0, 1.0)); ${FIM}
}`;
export const FROCHA = /* glsl */`
uniform sampler2D map, uGrao; uniform float uMolha, uGk; uniform vec3 uFura; varying vec2 vU; varying vec3 vL; varying float vD; varying vec3 vP; ${NEVOA}
#ifdef MODELO
${SOME.decl}
#endif
void main(){
#ifdef MODELO
  ${SOME.modelo}
#endif
  if (vD < uFura.z - 1.7) { vec2 q = gl_FragCoord.xy / uFura.y - vec2(0.5 * uFura.x, 0.45); if (smoothstep(0.10, 0.30, length(q * vec2(1.0, 0.7))) < fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))))) discard; } // tronco na frente de quem explora
  vec3 t = texture2D(map, vU).rgb; vec3 c = t * vL;
#ifdef GRAO
  if (vD < 34.0) { vec3 q = texture2D(uGrao, vU * abs(uGk)).rgb, w = texture2D(uGrao, vU * abs(uGk) * 3.7 + 0.3).rgb; float g = uGk < 0.0 ? q.b * mix(1.0, w.b * 2.0, 0.4) : q.r * mix(1.0, w.r * 2.0, 0.55); c *= mix(1.0, g * g * 3.0 + 0.22, smoothstep(34.0, 16.0, vD)); } // de perto, a pedra mostra o grão e a casca as fibras
#endif
  if (uMolha > 0.0) { c = mix(c, c * vec3(1.12, 1.0, 0.86), 0.7) * 1.12; c *= mix(0.42, 1.0, smoothstep(-0.38, 0.05, vP.y)); }
  gl_FragColor = vec4(nevoa(c, vD, vP.y), 1.0); ${FIM}
}`;

/** Chão: terra e relva se misturam pelo mapa, que já traz a luz e as variações grandes de cor (arte/solo.py). As sombras de quem se mexe
 *  entram por cima. O terreno é cortado em partes para cada ponto da tela só ler as texturas de que precisa:
 *  PISO = laje redonda das ruínas, BORDA = laje com terra, ROCHA = encosta íngreme. FINO = capim com detalhe nas juntas. */
const VCHAO = /* glsl */`
varying vec3 vP; varying float vD; varying vec2 vM; varying vec3 vN; varying vec3 vL; attribute vec3 aL; uniform float uMapa;
void main(){ vP = position; vN = normal; vL = aL * aL * 4.0; vM = position.xz / (2.0 * uMapa) + 0.5; vec4 v = viewMatrix * vec4(position, 1.0); vD = -v.z; gl_Position = projectionMatrix * v; }`;
const FCHAO = /* glsl */`
varying vec3 vP; varying float vD; varying vec2 vM; varying vec3 vN; varying vec3 vL; uniform sampler2D uRelva, uGrao; uniform float uLume;
#if defined(PISO) || defined(BORDA)
uniform sampler2D uArena, uLisa;
#endif
#ifndef PISO
uniform sampler2D uMapaT, uTerra;
#endif
#ifdef ROCHA
uniform sampler2D uParede;
#endif
${NEVOA}
void main(){
  vec2 p = vP.xz; vec3 c;
#ifndef PISO
  vec4 m = texture2D(uMapaT, vM); vec3 L = m.rgb * m.rgb * 4.0; float g = clamp((m.a * 255.0 - 40.0) / 215.0, 0.0, 1.0);
  vec3 a = texture2D(uTerra, p * 0.25).rgb, b = texture2D(uRelva, p * 0.31).rgb;
  float k = smoothstep(0.30, 0.62, g + (dot(b, vec3(0.6, 1.1, 0.2)) - 0.30) * 0.7); c = mix(a, b, k);
#ifndef RUINAS
  c *= mix(vec3(1.0), vec3(0.42, 0.40, 0.38), smoothstep(0.02, -0.34, vP.y)) * mix(0.72, 0.9, k);   // areia molhada
#endif
#ifdef GRAO
  if (vD < 30.0) { float g = texture2D(uGrao, p * 0.62).g * mix(1.0, texture2D(uGrao, p * 2.3 + 0.4).g * 2.0, 0.5); c *= mix(1.0, g * g * 2.6 + 0.34, smoothstep(30.0, 13.0, vD) * (1.0 - k * 0.72)); }
#endif
  L = mix(L, vL * 0.94, smoothstep(41.0, 45.0, max(abs(p.x), abs(p.y)))); L = max(L, L * 0.5 + uLume * 0.9);
#ifdef ROCHA
  float ing = 1.0 - normalize(vN).y; { vec3 an = abs(vN); vec3 r = mix(texture2D(uParede, vec2(vP.x, vP.y) * 0.095).rgb, texture2D(uParede, vec2(vP.z, vP.y) * 0.095 + 0.4).rgb, smoothstep(0.35, 0.65, an.x / (an.x + an.z + 1e-4)));
  #ifndef RUINAS
  r *= 0.72;
  #endif
  #ifdef GRAO
  if (vD < 34.0) { float g = texture2D(uGrao, mix(vP.xy, vP.zy, step(0.5, an.x / (an.x + an.z + 1e-4))) * 0.55).r; r *= mix(1.0, g * g * 2.9 + 0.25, smoothstep(34.0, 16.0, vD)); }
  #endif
  c = mix(c, r * 1.15, smoothstep(0.14, 0.34, ing)); L = mix(L, vL, smoothstep(0.14, 0.34, ing)); }
#endif
  c *= L;
#endif
#if defined(PISO) || defined(BORDA)
  { vec4 q = texture2D(uArena, p / 48.0 + 0.5); vec3 l = q.rgb * q.rgb * 2.0 * (0.32 + texture2D(uLisa, p * 0.41).rgb * 1.55);
#if defined(FINO) && defined(PISO)
  l *= mix(vec3(1.0), texture2D(uRelva, p * 0.31).rgb * vec3(3.85, 4.78, 9.84), 1.0 - q.a);
#elif defined(BORDA)
  l *= mix(vec3(1.0), b * vec3(3.85, 4.78, 9.84), 1.0 - q.a);
#endif
#ifdef BORDA
  c = mix(l, c, smoothstep(22.7, 23.0, length(p)));
#else
  c = l;
#endif
  }
#endif
  gl_FragColor = vec4(nevoa(c, vD, vP.y), 1.0); ${FIM}
}`;

const VAGUA = /* glsl */`
attribute float aD; uniform sampler2D uOnda; uniform vec4 uOndaR; uniform float uOn; varying float vF; varying vec3 vP; varying float vD;
void main(){ vF = aD; vP = position; if (uOn > 0.5) { float h = texture2D(uOnda, (position.xz - uOndaR.xy) * uOndaR.zw).b * 2.0 - 1.0; vP.y += h; vF += h; } vec4 v = viewMatrix * vec4(vP, 1.0); vD = -v.z; gl_Position = projectionMatrix * v; }`;
const FAGUA = /* glsl */`
uniform sampler2D uOndas, uEspuma, uMapaT, uOnda; uniform vec4 uOndaR; uniform float uOn; uniform samplerCube uCeu; uniform float uT, uMapa; uniform vec3 uSol; uniform vec2 uQueda; varying float vF; varying vec3 vP; varying float vD; ${NEVOA}
void main(){
  vec2 p = vP.xz; vec2 q = p - uQueda; float dq = length(q), perto = exp(-dq * 0.13);
  vec2 fl = normalize(q + vec2(0.0, 0.01)) * uT * 0.55 * perto + vec2(0.015, 0.05) * uT;
  vec3 n1 = texture2D(uOndas, p * 0.115 - fl * 0.12 + vec2(uT * 0.011, 0.0)).xyz * 2.0 - 1.0, n2 = texture2D(uOndas, p.yx * 0.27 + vec2(-uT * 0.021, uT * 0.017)).xyz * 2.0 - 1.0;
  vec2 s = (n1.xy * 0.9 + n2.xy * 0.55) * (0.16 + 0.55 * perto) * mix(1.0, 0.35, smoothstep(10.0, 70.0, vD)); vec4 o = vec4(0.5, 0.5, 0.5, 0.0); if (uOn > 0.5) { o = texture2D(uOnda, (p - uOndaR.xy) * uOndaR.zw); s += (o.xy * 2.0 - 1.0 - 0.004) * 1.15; } vec3 n = normalize(vec3(s.x, 1.0, s.y));
  vec3 e = normalize(vP - cameraPosition); float fr = 0.03 + 0.97 * pow(1.0 - max(dot(-e, n), 0.0), 5.0); fr = min(fr, 0.75);
  vec3 r = reflect(e, n); r.y = abs(r.y) + 0.02; vec3 refl = textureCube(uCeu, vec3(-r.x, r.y, r.z)).rgb; refl = min(refl, vec3(4.0));
  vec4 m = texture2D(uMapaT, p / (2.0 * uMapa) + 0.5); vec3 L = m.rgb * m.rgb * 4.0; float luz = clamp(dot(L, vec3(0.33)) / 2.4, 0.12, 1.1);
  float f = vF + s.x * 0.25; vec3 raso = vec3(0.23, 0.30, 0.17), fundo = vec3(0.012, 0.115, 0.125); vec3 c = mix(raso, fundo, 1.0 - exp(-max(f, 0.0) * 1.55)) * (0.35 + 1.9 * luz);
  c = mix(c, refl, fr); c += vec3(1.0, 0.92, 0.75) * pow(max(dot(r, uSol), 0.0), 520.0) * 7.0 * luz;
  vec3 es = texture2D(uEspuma, p * 0.16 - fl * 0.5).rgb; float beira = smoothstep(0.20, 0.0, f - (es.g - 0.5) * 0.22 - 0.035 * sin(uT * 0.9 + p.x)) * 0.55;
  float quebra = smoothstep(0.30, 0.95, es.g * 0.7 + texture2D(uEspuma, p * 0.41 - fl).g * 0.5 + 1.5 * exp(-dq * dq * 0.030) - 0.62);
  quebra += smoothstep(0.92, 0.25, es.g + texture2D(uEspuma, p * 0.55).r * 0.35 - o.a * 0.9 + 0.12) * smoothstep(0.02, 0.22, o.a); c *= 1.0 + 0.55 * clamp(dot(s, uSol.xz) * 1.4, -0.6, 1.2) * uOn; float w = clamp(beira * es.g * 1.4 + quebra, 0.0, 1.0); c = mix(c, vec3(0.86, 0.93, 0.95) * (0.25 + 1.15 * luz), w);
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
uniform sampler2D map; uniform float uAlt, uNoite; varying vec3 vN;
void main(){ vec3 d = normalize(vN); float u = atan(d.x, d.z) / 6.2831853 + 0.5, e = asin(clamp(d.y, -1.0, 1.0)) * 57.29578; vec2 g = vec2(u, min((90.0 - e) / uAlt, 0.996));
  vec3 c = textureGrad(map, g, vec2(length(dFdx(d)) * 0.16, 0.0), vec2(0.0, length(dFdy(d)) * 0.5)).rgb; c = c * c * 3.2; gl_FragColor = vec4(c, 1.0); ${FIM} }`;

export const QUEDA = new T.Vector2(1.5, -59.2);

export function makeWorld(scene, gl, E0) {
  ES = E0; grao.value = tex('grao', { srgb: false }); const ruinas = ES.id === 'ruinas', SOL = ES.sol;
  const cena = abreCena(bytes('cena'), ES.id), E = cena.E, dadosMata = bytes('mata'); let mata = null, graoOn = false;
  const mapaT = tex('chao', { srgb: false, repeat: false }), mat = {
    folha: pinta({ uniforms: { ...comum(), map: { value: tex('folhas', { repeat: false, flip: true }) }, uVento: { value: 1 } }, vertexShader: VSOLIDO, fragmentShader: FFOLHA, side: T.DoubleSide, alphaToCoverage: true }),
    longe: pinta({ uniforms: { ...comum(), map: { value: tex('longe', { repeat: false, flip: true }) }, uVento: { value: 1 } }, vertexShader: VSOLIDO, fragmentShader: FFOLHA, side: T.DoubleSide, alphaToCoverage: true }),
    casca: pinta({ uniforms: { ...comum(), map: { value: tex('casca', { flip: true }) }, uVento: { value: 1 }, uMolha: { value: 0 }, uGk: { value: -0.9 } }, vertexShader: VSOLIDO, fragmentShader: FROCHA }),
    rocha: pinta({ uniforms: { ...comum(), map: { value: tex('rochas', { flip: true }) }, uVento: { value: 0 }, uMolha: { value: 1 }, uGk: { value: 1.9 } }, vertexShader: VSOLIDO, fragmentShader: FROCHA }),
  };
  if (ruinas) for (const k of ['pedra', 'lisa']) mat[k] = pinta({ uniforms: { ...comum(), map: { value: tex(k === 'pedra' ? 'blocos' : 'lisa', { flip: true }) }, uVento: { value: 0 }, uMolha: { value: 0 }, uGk: { value: k === 'pedra' ? 1.3 : 1.6 } }, vertexShader: VSOLIDO.replace('vU = uv;', `vU = uv * ${k === 'pedra' ? '45.0' : '60.0'};`), fragmentShader: FROCHA });
  const cart = f => ({ uE: { value: E }, uAnda: anda, uFaixa: f }); mat.menu = mat.folha; mat.capim = pinta({ defines: { ...marca(), CARTAO: 1 }, uniforms: { ...mat.folha.uniforms, ...cart(faixas.tufo) }, vertexShader: VSOLIDO, fragmentShader: FFOLHA, side: T.DoubleSide, alphaToCoverage: true }); mat.longe.defines.CARTAO = 1; Object.assign(mat.longe.uniforms, cart(faixas.arv)); const root = new T.Group(); scene.add(root); const grama = [], frente = [];
  cena.solidos = cena.grupos.filter(g => /casca|rocha|pedra|lisa/.test(g.g)).map(g => ({ p: g.p, i: g.i })); const some = function () { this.array = null; }, sobra = []; // depois que o vídeo recebe os pontos, a memória comum é devolvida
  { // quanto mato baixo há em cada metro quadrado: a cova procura um lugar limpo
    const M = cena.mato = new Uint16Array(80 * 80); for (const g of cena.grupos) if (/folha|capim/.test(g.g)) for (let i = 0; i < g.p.length; i += 4) { const x = Math.floor(g.p[i] * E + 40), z = Math.floor(g.p[i + 2] * E + 40), y = g.p[i + 1] * E; if (x >= 0 && z >= 0 && x < 80 && z < 80 && y < 2.4) M[z * 80 + x]++; }
  }
  for (const g of cena.grupos) {
    const geo = new T.BufferGeometry(), at = (a, k, n) => { const b = new T.BufferAttribute(a, k, n); b.onUpload(some); return b; };
    // posição: inteiros sem normalizar, a escala fica na matriz do objeto
    geo.setAttribute('position', at(g.p, 4, false)); geo.setAttribute('uv', at(g.u, 2, true)); geo.setAttribute('aL', at(g.l, 4, true)); if (g.c) geo.setAttribute('aC', at(g.c, 2, false)); geo.setIndex(at(g.i, 1, false)); geo.setDrawRange(0, g.i.length); geo.userData = { tudo: g.i.length, perto: g.perto }; if (g.perto < g.i.length) sobra.push(geo);
    geo.boundingBox = new T.Box3(new T.Vector3(...g.lo), new T.Vector3(...g.hi)); geo.boundingSphere = geo.boundingBox.getBoundingSphere(new T.Sphere());
    const m = new T.Mesh(geo, mat[g.g]); m.scale.setScalar(E); m.matrixAutoUpdate = false; m.updateMatrix(); m.renderOrder = /casca|rocha|pedra|lisa/.test(g.g) ? 1 : 2; root.add(m); if (g.g === 'capim') grama.push(m); if (g.g === 'menu') { frente.push(m); m.visible = false; }
  }
  // a casca repete a textura ao longo do tronco
  mat.casca.vertexShader = mat.casca.vertexShader.replace('vU = uv;', 'vU = uv * 20.0;');

  const t = cena.terreno, tg = new T.BufferGeometry(), nitidas = []; tg.setAttribute('position', new T.BufferAttribute(t.v, 3)); tg.setAttribute('aL', new T.BufferAttribute(t.l, 3, true)); tg.setAttribute('normal', new T.BufferAttribute(t.n, 3));
  const nit = (n, o) => { const x = tex(n, o); nitidas.push(x); return x; }, uChao = { ...comum(), uMapa: { value: t.mapa }, uMapaT: { value: tex('solo', { srgb: false, repeat: false }) }, uTerra: { value: nit('terra', { aniso: 8 }) }, uRelva: { value: nit('relva', { aniso: 8 }) }, uParede: { value: tex('parede', { aniso: 4, flip: true }) }, ...(ruinas ? { uArena: { value: nit('arena', { srgb: false, repeat: false, aniso: 8 }) }, uLisa: { value: tex('lisa', { aniso: 4 }) } } : {}) };
  const partes = { PLANO: [], ROCHA: [], PISO: [], BORDA: [] }, pisos = [], granula = [mat.casca, mat.rocha, ...(ruinas ? [mat.pedra, mat.lisa] : [])]; for (let i = 0; i < t.i.length; i += 3) { let r0 = 1e9, r1 = 0, g = 0; for (let k = 0; k < 3; k++) { const q = t.i[i + k] * 3, r = Math.hypot(t.v[q], t.v[q + 2]); r0 = Math.min(r0, r); r1 = Math.max(r1, r); g = Math.max(g, 1 - t.n[q + 1]); } partes[ruinas && r1 < 22.7 ? 'PISO' : ruinas && r0 < 23 ? 'BORDA' : g > 0.13 ? 'ROCHA' : 'PLANO'].push(t.i[i], t.i[i + 1], t.i[i + 2]); }
  for (const k in partes) { if (!partes[k].length) continue; const q = new T.BufferGeometry(); for (const n in tg.attributes) q.setAttribute(n, tg.attributes[n]); q.setIndex(partes[k]); const m = new T.Mesh(q, pinta({ uniforms: uChao, vertexShader: VCHAO, fragmentShader: FCHAO })); m.material.defines[k] = 1; if (k === 'PISO') pisos.push(m.material); else granula.push(m.material); m.frustumCulled = false; m.renderOrder = 1.6; root.add(m); }

  const ceu = new T.Mesh(new T.SphereGeometry(1, 48, 24), new T.ShaderMaterial({ uniforms: { map: { value: tex('ceu', { srgb: false, aniso: 1 }) }, uAlt: { value: 100 }, uNoite: noite }, vertexShader: VCEU, fragmentShader: FCEU, side: T.BackSide, depthWrite: false }));
  ceu.frustumCulled = false; ceu.renderOrder = 3; root.add(ceu); // depois do que tapa, para não pintar à toa

  let espuma, falls = [], agua = null; const vivos = [];
  if (!ruinas) {
  // cachoeira: três lençóis de água que caem em curva
  for (const [w, dx, out, sp, s] of [[9.6, 0, 0, 1, 0], [8.0, -0.4, 0.55, 1.25, 0.37], [5.6, 1.0, 1.0, 1.5, 0.71]]) {
    const g = new T.PlaneGeometry(1, 1, 10, 22), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const u = uv.getX(i), k = 1 - uv.getY(i), lip = Math.min(1, k / 0.12), y = 11.6 - 0.5 * lip * lip - 11.9 * Math.max(0, (k - 0.08) / 0.92) ** 1.25; p.setXYZ(i, QUEDA.x + dx + (u - 0.5) * w * (1 + 0.16 * k), y, -62.6 + 2.1 * Math.min(1, k * 2.4) ** 0.8 + out * Math.min(1, k * 3) + 0.9 * k - 0.5 * (2 * u - 1) ** 2); }
    const m = new T.Mesh(g, pinta({ uniforms: { ...comum(), uEspuma: { value: null }, uV: { value: sp }, uS: { value: s } }, vertexShader: VQUEDA, fragmentShader: FQUEDA, transparent: true, depthWrite: false, side: T.DoubleSide }));
    m.renderOrder = 5; root.add(m); falls.push(m);
  }
  espuma = tex('espuma', { srgb: false }); for (const m of falls) m.material.uniforms.uEspuma.value = espuma;

  }
  // reflexo da água e dos metais: uma foto em volta, tirada uma vez
  for (const m of pisos) m.defines.FINO = 1;
  const cubo = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), olho = new T.CubeCamera(0.5, 300, cubo); olho.position.set(...ES.olho);
  const tm = gl.toneMapping; gl.toneMapping = T.NoToneMapping; olho.update(gl, scene); gl.toneMapping = tm;

  if (!ruinas) {
  const a = cena.agua, wg = new T.PlaneGeometry(1, 1, a.nx - 1, a.nz - 1), wp = wg.attributes.position; for (let j = 0; j < a.nz; j++) for (let i = 0; i < a.nx; i++) wp.setXYZ(j * a.nx + i, a.x[0] + (a.x[1] - a.x[0]) * i / (a.nx - 1), a.y, a.z[0] + (a.z[1] - a.z[0]) * j / (a.nz - 1));
  wg.setAttribute('aD', new T.BufferAttribute(a.d, 1));
  agua = new T.Mesh(wg, pinta({ uniforms: { ...comum(), uOndas: { value: tex('ondas', { srgb: false, aniso: 8 }) }, uEspuma: { value: espuma }, uMapaT: { value: mapaT }, uCeu: { value: cubo.texture }, uMapa: { value: t.mapa }, uSol: { value: SOL }, uQueda: { value: QUEDA }, uOnda: { value: null }, uOndaR: { value: new T.Vector4() }, uOn: { value: 0 } }, vertexShader: VAGUA, fragmentShader: FAGUA, transparent: true, depthWrite: false, side: T.DoubleSide }));
  agua.frustumCulled = false; agua.renderOrder = 4; root.add(agua);

  }
  const fumo = suave(), mist = [];
  if (!ruinas) for (let i = 0; i < 9; i++) { const m = new T.Sprite(new T.SpriteMaterial({ map: fumo, color: '#eaf6f7', transparent: true, depthWrite: false, opacity: 0, fog: false })); m.userData = { f: i / 9, x: (i * 0.618 % 1 - 0.5) * 8 }; m.renderOrder = 6; root.add(m); mist.push(m); }
  const claros = ruinas ? raios(root, fumo, vivos) : [];
  const n = 90, pg = new T.BufferGeometry(), pp = new Float32Array(n * 3), ps = new Float32Array(n); for (let i = 0; i < n; i++) { const r = Math.sqrt(Math.random()) * 34, q = Math.random() * 6.283; pp.set([Math.sin(q) * r, 0.5 + Math.random() * 6, Math.cos(q) * r - 6], i * 3); ps[i] = Math.random(); }
  pg.setAttribute('position', new T.BufferAttribute(pp, 3)); pg.setAttribute('aF', new T.BufferAttribute(ps, 1));
  const polen = new T.Points(pg, new T.ShaderMaterial({ uniforms: { uT: tempo, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `attribute float aF; uniform float uT, uPx; varying float vA; void main(){ vec3 p = position; float f = aF * 6.283; p += vec3(sin(uT * .23 + f) * 1.7, sin(uT * .4 + f * 3.) * .5, cos(uT * .19 + f * 2.) * 1.7); vA = (.5 + .5 * sin(uT * (1. + aF) + f * 5.)) * .75; vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = uPx * (.035 + aF * .035) / max(-v.z, .6); }`, fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1., .93, .66) * vA * max(0., 1. - d) * (1. - d) , 1.); }` }));
  polen.frustumCulled = false; polen.renderOrder = 7; root.add(polen);

  return {
    root, cubo, polen, lume, agua, cena, get terra() { return uChao.uTerra.value; },
    /** O mundo de quem explora: chão, colisão e a mata em 3D. Montado na primeira vez que alguém sai da rodada. */
    explora() { if (mata) return mata; mata = new Mata({ cena, gl, root, ruinas, mata: dadosMata, sol: SOL, pinta, comum, marca, FFOLHA, FROCHA, NEVOA, FIM, tex: { folha: mat.folha.uniforms.map.value, casca: mat.casca.uniforms.map.value, rocha: mat.rocha.uniforms.map.value } }); this.grao(graoOn); return mata; }, get mata() { return mata; }, folhas(v) { for (const g of sobra) g.setDrawRange(0, v ? g.userData.tudo : g.userData.perto); }, imagemChao: images.chao, chaoFino(v) { for (const m of pisos) if (!!m.defines.FINO !== v) { if (v) m.defines.FINO = 1; else delete m.defines.FINO; m.needsUpdate = true; } },
    /** O grão de foto na pedra, na terra e na casca: duas leituras a mais por ponto, então celular fraco fica sem. */
    grao(v) { graoOn = v; for (const m of [...granula, ...(mata ? mata.mats : [])]) if (!!m.defines.GRAO !== v) { if (v) m.defines.GRAO = 1; else delete m.defines.GRAO; m.needsUpdate = true; } },
    /** Leituras extras para o chão ficar nítido de lado: caras em celular fraco. */
    nitidez(n) { const c = gl.getContext(), x = gl.extensions.get('EXT_texture_filter_anisotropic'); if (!x) return; for (const t of nitidas) { t.anisotropy = n; const w = gl.properties.get(t).__webglTexture; if (w) { gl.state.bindTexture(c.TEXTURE_2D, w); c.texParameterf(c.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(n, gl.capabilities.getMaxAnisotropy())); } } gl.state.unbindTexture(); }, px(v) { polen.material.uniforms.uPx.value = v * 1.6; for (const f of vivos) if (f.px) f.px(v); }, capim(v) { for (const m of grama) m.visible = v; }, menu(v) { for (const m of frente) m.visible = v; },
    update(dt) {
      tempo.value += dt; const s = tempo.value; for (const f of vivos) if (f.update) f.update(s);
      polen.visible = !noite.value; for (const m of claros) m.visible = !noite.value; for (const m of mist) { m.visible = !noite.value; const u = m.userData, k = (s * 0.11 + u.f) % 1, z = 3 + k * 6.5; m.position.set(QUEDA.x + u.x * (0.7 + k * 0.6), -0.2 + k * 4.4, QUEDA.y + 0.8 + k * 3.2); m.scale.set(z * 1.25, z, 1); m.material.opacity = 0.34 * Math.sin(Math.PI * k) ; }
    },
  };
}
/** Ruínas: fachos de sol que atravessam os arcos, bruma rente ao chão e folhas douradas caindo. */
function raios(root, fumo, vivos) {
  const claros = [];  const g = new T.PlaneGeometry(1, 1), d = ES.clarao;
  for (const [x, z, w, h, r, o] of [[-9, -34, 5.5, 34, 0.40, 0.17], [-1, -40, 4, 40, 0.42, 0.20], [6, -36, 7, 36, 0.40, 0.14], [15, -44, 6, 42, 0.44, 0.15]]) {
    const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uT: tempo, o: { value: o } }, vertexShader: 'varying vec2 v; varying float d; void main(){ v = uv; vec4 p = modelViewMatrix * vec4(position, 1.); d = -p.z; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform float o, uT; varying vec2 v; varying float d; void main(){ float x = abs(v.x - .5) * 2.; float a = pow(1. - x, 1.6) * smoothstep(0., .25, v.y) * smoothstep(1., .55, v.y) * (0.8 + .2 * sin(uT * .5 + v.x * 9.)) * smoothstep(6., 16., d); gl_FragColor = vec4(vec3(1., .72, .36) * a * o, 1.); }' }));
    m.scale.set(w, h, 1); m.position.set(x, h * 0.36, z); m.rotation.z = -r; m.renderOrder = 6; root.add(m); claros.push(m);
  }
  const bruma = []; for (let i = 0; i < 7; i++) { const m = new T.Sprite(new T.SpriteMaterial({ map: fumo, color: '#d8b684', transparent: true, depthWrite: false, opacity: 0.10, fog: false })); m.userData = i; m.renderOrder = 6; m.scale.set(34, 9, 1); root.add(m); bruma.push(m); claros.push(m); }
  const n = 70, geo = new T.BufferGeometry(), p = new Float32Array(n * 3), f = new Float32Array(n); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 30; p.set([Math.sin(a) * r, Math.random() * 11, Math.cos(a) * r - 3], i * 3); f[i] = Math.random(); }
  geo.setAttribute('position', new T.BufferAttribute(p, 3)); geo.setAttribute('aF', new T.BufferAttribute(f, 1)); const px = { value: 600 };
  const folhas = new T.Points(geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: tempo, uPx: px }, vertexShader: 'attribute float aF; uniform float uT, uPx; varying vec4 v; void main(){ vec3 p = position; float t = uT * (.55 + aF * .5); p.y = mod(p.y - t, 11.); p.x += sin(t * 1.3 + aF * 40.) * .9 + mod(uT * .35 + aF * 9., 6.) - 3.; p.z += cos(t * 1.1 + aF * 70.) * .8; vec4 q = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = uPx * .17 / max(-q.z, .8); v = vec4(t * 2.6 + aF * 50., sin(t * 3.4 + aF * 90.), aF, smoothstep(0., .5, p.y) * smoothstep(1., 3., -q.z)); }', fragmentShader: 'varying vec4 v; void main(){ vec2 p = gl_PointCoord - .5; float c = cos(v.x), s = sin(v.x); p = vec2(c * p.x - s * p.y, s * p.x + c * p.y); p.y /= .25 + .75 * abs(v.y); float w = .20 * (1. - pow(abs(p.x) * 2.1, 2.)); if (abs(p.y) > w || v.w < .05) discard; vec3 q = mix(vec3(.62, .36, .06), vec3(.95, .66, .20), v.z) * (.55 + .6 * abs(v.y)); gl_FragColor = vec4(sqrt(q), v.w); }' }));
  folhas.frustumCulled = false; folhas.renderOrder = 7; root.add(folhas);
  vivos.push({ px(v) { px.value = v; }, update(s) { for (const m of bruma) { const i = m.userData, a = 2.2 + i * 0.32 + Math.sin(s * 0.03 + i) * 0.1; m.position.set(Math.sin(a) * (30 + i % 3 * 5) + Math.sin(s * 0.07 + i * 2) * 4, 2.2, Math.cos(a) * (32 + i % 2 * 8)); } } }); return claros;
}
export function suave() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.45)'); r.addColorStop(0.7, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
