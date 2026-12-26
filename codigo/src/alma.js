// O duelo de almas: quando dois jogadores ficam perto e rebatem a bola um no outro tão rápido que o braço nem acompanha, as almas saem do corpo e resolvem no soco.
// É só enfeite: não toca na bola, na mira, na câmera nem no botão de bloquear.
import * as T from 'three';
import { Alma, bodyFechada } from './people.js';
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), S = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const RITMO = { golpes: 5, janela: 2.4, perto: 7.5, solta: 0.95 };

export class Duelo {
  constructor(scene, { faisca, som, cores }) { this.scene = scene; this.faisca = faisca; this.som = som; this.cores = cores; this.L = []; this.ativo = null; this.t = 0; }
  /** Cada rebatida passa por aqui. Vale quando os mesmos dois alternam sem parar, um do lado do outro. */
  bateu(i, x, z) {
    const L = this.L; L.push([this.t, i, x, z]); while (L.length > RITMO.golpes) L.shift(); const a = this.ativo; if (a && (i === a.a || i === a.b)) { a.ult = this.t; a.forca = Math.min(1, a.forca + 0.12); return; }
    if (L.length < RITMO.golpes || L[RITMO.golpes - 1][0] - L[0][0] > RITMO.janela) return; const [p, q] = [L[0], L[1]]; if (p[1] === q[1]) return; for (let k = 2; k < L.length; k++) if (L[k][1] !== L[k % 2][1]) return; if (Math.hypot(L[L.length - 1][2] - L[L.length - 2][2], L[L.length - 1][3] - L[L.length - 2][3]) > RITMO.perto) return; this.quero = [L[L.length - 2][1], i];
  }
  /** gente: (i) => { p: onde está o corpo, q: Person }. */
  passo(dt, gente, cam, vale) {
    this.t += dt; if (this.quero && !this.ativo && vale) { const [a, b] = this.quero; const A = gente(a), B = gente(b); if (A && B) { this.ativo = { a, b, t: 0, ult: this.t, forca: 0.5, fim: 0, soco: 0, lado: 1 }; this.monta(A.q, B.q); this.som('sai'); } } this.quero = null;
    const d = this.ativo; if (!d) return; const A = gente(d.a), B = gente(d.b); if (!vale || !A || !B) { this.some(); return; }
    d.t += dt; if (!d.fim && (this.t - d.ult > RITMO.solta || !A.p.alive || !B.p.alive || Math.hypot(A.p.x - B.p.x, A.p.z - B.p.z) > 11)) { d.fim = 1e-4; d.perdeu = !A.p.alive ? 0 : !B.p.alive ? 1 : -1; this.som('volta'); } if (d.fim) d.fim += dt; if (d.fim > 0.85) { this.some(); return; }
    const sai = S(0, 0.34, d.t), volta = S(0.12, 0.8, d.fim), ax = A.p.x, az = A.p.z, bx = B.p.x, bz = B.p.z, D = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / D, uz = (bz - az) / D, mx = (ax + bx) / 2, mz = (az + bz) / 2, luta = sai * (1 - volta), treme = Math.sin(this.t * 61) * 0.03 * luta;
    [[this.A, A, -1, d.perdeu === 0], [this.B, B, 1, d.perdeu === 1]].forEach(([al, C, l, caiu], k) => {
      const px = mx + ux * l * 0.98, pz = mz + uz * l * 0.98, y = 2.05 + 0.10 * Math.sin(this.t * 9 + k * 2); let x = C.p.x + (px - C.p.x) * luta, z = C.p.z + (pz - C.p.z) * luta, h = (C.p.y || 0) + y * luta; if (caiu && d.fim) { h = 2 + d.fim * d.fim * 16; x = px + ux * l * d.fim * 5; z = pz + uz * l * d.fim * 5; }
      al.poe(x - uz * treme, h, z + ux * treme, Math.atan2(-ux * l, -uz * l), caiu ? d.fim * 11 : -0.12 * luta, 0.9 + 0.32 * luta); al.luta(dt, this.t * (2.4 + 1.6 * d.forca) + k * 0.31, luta); al.forca(cl(sai * (caiu ? 1 - S(0.4, 0.85, d.fim) : 1 - volta * 0.95) * 0.9)); // a alma sai pelas costas, sobe e encara a outra
    });
    // chuva de punhos no meio, um contra o outro
    const M = this.O || (this.O = new T.Object3D()); this.punhos.visible = luta > 0.4; if (this.punhos.visible) { for (let i = 0; i < 14; i++) { const f = (this.t * (4.6 + (i % 5) * 0.7) + i * 0.37) % 1, l = i % 2 ? 1 : -1, s = Math.sin(i * 12.9 + Math.floor(this.t * 5 + i * 0.37) * 78.2) * 0.5, c = Math.cos(i * 7.7 + Math.floor(this.t * 5 + i * 0.61) * 39.1) * 0.5, av = Math.sin(f * Math.PI), q = l * (0.86 - 0.80 * av); M.position.set(mx + ux * q - uz * s * 1.5, 3.3 + c * 1.5, mz + uz * q + ux * s * 1.5); M.rotation.set(0, Math.atan2(-ux * l, -uz * l), 0, 'YXZ'); M.scale.setScalar((0.55 + 0.75 * av) * luta); M.updateMatrix(); this.punhos.setMatrixAt(i, M.matrix); this.punhos.setColorAt(i, l < 0 ? this.cA : this.cB); } this.punhos.instanceMatrix.needsUpdate = true; this.punhos.instanceColor.needsUpdate = true;
      d.soco -= dt; if (d.soco < 0) { d.soco = 0.062 + Math.random() * 0.03; d.lado *= -1; const s = (Math.random() - 0.5) * 1.1, y = 2.95 + Math.random() * 0.95; this.faisca(mx - uz * s, y, mz + ux * s, d.lado > 0 ? this.cA : this.cB); this.som('soco'); } }
    return luta;
  }
  monta(a, b) {
    if (!this.punhos) { this.punhos = new T.InstancedMesh(bodyFechada(), new T.ShaderMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, vertexShader: 'varying vec3 n, e, c; void main(){ mat4 m = modelViewMatrix * instanceMatrix; vec4 p = m * vec4(position, 1.); n = normalize(mat3(m) * normal); e = normalize(p.xyz); c = instanceColor; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec3 n, e, c; void main(){ float f = pow(1. - abs(dot(normalize(n), e)), 1.5); gl_FragColor = vec4(c * (.10 + .95 * f) + vec3(.5) * pow(f, 4.), 1.); \n#include <colorspace_fragment>\n }' }), 14); this.punhos.frustumCulled = false; this.punhos.renderOrder = 8; this.scene.add(this.punhos); } this.cA = new T.Color(this.cores[0]); this.cB = new T.Color(this.cores[1]); this.A = new Alma(a, this.cA); this.B = new Alma(b, this.cB); this.scene.add(this.A.root, this.B.root); a.furia = b.furia = true; this.QA = a; this.QB = b;
  }
  some() { if (!this.ativo) return; this.ativo = null; this.L.length = 0; if (this.A) { for (const q of [this.A, this.B]) { this.scene.remove(q.root); q.dispose(); } this.A = this.B = null; } if (this.QA) this.QA.furia = this.QB.furia = false; if (this.punhos) this.punhos.visible = false; }
}
