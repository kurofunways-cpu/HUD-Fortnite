// Armas modeladas peça por peça. Uma só pintura serve para todas: nove materiais (aço, ferro, latão, madeira, couro, fita, pedra, aço oxidado e tinta)
// guardados em camadas; cada ponto do modelo diz qual usar, quanto está gasto e se brilha.
import * as T from 'three';
import { imagem } from './world.js';

const N = 256, CAMADAS = 9, geos = {}; let A, BIN, mat = null;
export function loadArmas(json, bin) { A = json; BIN = bin; }
function pilha(nome, srgb) { // tira de 9 quadros → textura em camadas
  const c = document.createElement('canvas'); c.width = N; c.height = N * CAMADAS; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(imagem(nome), 0, 0); const d = g.getImageData(0, 0, N, N * CAMADAS).data, o = new Uint8Array(d.length); o.set(d); c.width = c.height = 1;
  const t = new T.DataArrayTexture(o, N, N, CAMADAS); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; t.needsUpdate = true; return t;
}
export function materialArmas() {
  if (mat) return mat; const cor = pilha('matcor'), rel = pilha('matrel');
  mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: T.DoubleSide }); mat.userData.brasa = { value: 1 };
  mat.onBeforeCompile = sh => {
    sh.uniforms.uCor = { value: cor }; sh.uniforms.uRel = { value: rel }; sh.uniforms.uBrasa = mat.userData.brasa;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aM; attribute vec2 aU; varying vec2 vU; varying vec3 vG; flat varying float vCam;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vU = aU; vG = aM.yzw / 255.0; vCam = aM.x;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray; uniform sampler2DArray uCor, uRel; uniform float uBrasa; varying vec2 vU; varying vec3 vG; flat varying float vCam;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
 vec4 mc = texture(uCor, vec3(vU, vCam)); float gasto = smoothstep(0.25, 0.85, vG.x + (mc.r - 0.5) * 0.7); bool metal = vCam < 2.5 || (vCam > 6.5 && vCam < 7.5);
 diffuseColor.rgb *= mc.r * 2.0; if (metal) diffuseColor.rgb = mix(diffuseColor.rgb, max(diffuseColor.rgb * 1.7, vec3(0.16)), gasto * 0.75); else if (vCam > 7.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.40, 0.38), gasto); else diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.9 + 0.012, gasto * 0.8);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mc.g + gasto * (metal ? -0.08 : 0.06), 0.08, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal ? 1.0 : vCam > 7.5 ? gasto * 0.9 : 0.0;')
      .replace('#include <normal_fragment_maps>', `vec3 mr = texture(uRel, vec3(vU, vCam)).xyz * 2.0 - 1.0; mr.xy *= metal ? (vCam > 0.5 && vCam < 1.5 ? 0.6 : 0.45) : 1.0; vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vU), s1 = dFdy(vU); vec3 q1p = cross(q1, normal), q0p = cross(normal, q0);
 vec3 tg = q1p * s0.x + q0p * s1.x, bt = q1p * s0.y + q0p * s1.y; float det = max(dot(tg, tg), dot(bt, bt)); float esc = det == 0.0 ? 0.0 : faceDirection * inversesqrt(det); normal = normalize(tg * (mr.x * esc) + bt * (mr.y * esc) + normal * mr.z);`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(2.6, 0.42, 0.05) * vG.y * vG.y * uBrasa * (0.65 + 0.7 * mc.r);');
  };
  mat.customProgramCacheKey = () => 'armas'; return mat;
}
function geo(n) {
  if (geos[n]) return geos[n]; const p = A[n], g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(BIN, p.p, p.n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(BIN, p.nn, p.n * 4), 4, true)); g.setAttribute('aU', new T.BufferAttribute(new Float32Array(BIN, p.u, p.n * 2), 2));
  const c = new Uint8Array(BIN, p.c, p.n * 4), f = new Uint16Array(p.n * 4); for (let i = 0; i < p.n * 4; i++) f[i] = i % 4 === 3 ? 65535 : (c[i] / 255) ** 2 * 65535; g.setAttribute('color', new T.BufferAttribute(f, 4, true));
  g.setAttribute('aM', new T.BufferAttribute(new Uint8Array(BIN, p.m, p.n * 4), 4)); g.setIndex(new T.BufferAttribute(new Uint16Array(BIN, p.i, p.t), 1)); return geos[n] = g;
}
/** Uma arma ou escudo pronto para prender na mão; userData.ponta é a ponta da lâmina ou a boca do cano. */
export function peca(n) { const m = new T.Mesh(geo(n), materialArmas()); if (A[n].ponta) m.userData.ponta = new T.Vector3(...A[n].ponta); return m; }
