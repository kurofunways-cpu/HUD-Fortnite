// O fim do mundo: quem escala a parede e passa da beira cai no mar de nuvens. São três quedas diferentes, e nenhuma se repete antes de as outras aparecerem.
// Aqui fica só a conta: onde a pessoa está em cada instante e como o corpo está. O que se vê (nuvens, mão, bicho) é desenhado em src/ceu.js.
export const QUEDAS = 3, DURA = [6.6, 6.9, 7.2], CEU = 0, MAO = 1, FERA = 2;
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), s3 = t => { t = cl(t); return t * t * (3 - 2 * t); }, S = (a, b, t) => s3((t - a) / (b - a)), mix = (a, b, k) => a + (b - a) * k;
/** Sorteia sem repetir: tira de um saco com as três e só enche de novo quando acaba. A primeira do saco novo nunca é a última do velho. */
export function tira(saco, rnd = Math.random) { if (!Array.isArray(saco.f) || !saco.f.length) { const L = [0, 1, 2]; for (let i = 2; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } if (L[0] === saco.u) L.push(L.shift()); saco.f = L; } return saco.u = saco.f.shift(); }
/** instantes: pega = a mão, a boca ou a nuvem alcança; solta = é lançado de volta; chao = bate no chão. */
export const TEMPO = [{ pega: 1.75, solta: 2.15, chao: 5.0 }, { pega: 1.55, solta: 3.75, chao: 5.25 }, { pega: 1.45, solta: 4.0, chao: 5.5 }];
/**
 * f: { k, t, x0, y0, z0 (beira), dx, dz (para fora), nuvem (altura do mar de nuvens), x1, y1, z1 (onde cai de volta) }.
 * Devolve { x, y, z, giro (cambalhota), corpo: 'cai' | 'pe' | 'deita' | 'levanta', some }.
 */
export function caminho(f, o = {}) {
  const { k, t } = f, T = TEMPO[k]; o.some = false; o.giro = 0; o.corpo = 'cai'; let fora, y;
  if (t < T.pega) { // passou da beira: cai para fora
    fora = 1.2 + [5.2, 5.2, 10.6][k] * t / T.pega * (1 - 0.3 * t / T.pega); y = f.y0 + 1.1 * t - 0.5 * [9.5, 10.5, 9.5][k] * t * t; o.giro = [2.2, 1.4, 3.0][k] * t * t; const alvo = f.nuvem + [-7, 1.2, 3.2][k], q = f.y0 + 1.1 * T.pega - 0.5 * [9.5, 10.5, 9.5][k] * T.pega * T.pega; y += (alvo - q) * (t / T.pega) ** 2; o.x = f.x0 + f.dx * fora; o.y = y; o.z = f.z0 + f.dz * fora; return o;
  }
  if (t < T.solta) {
    const u = (t - T.pega) / (T.solta - T.pega); if (k === CEU) { o.some = true; o.x = f.x0 + f.dx * 5; o.z = f.z0 + f.dz * 5; o.y = f.nuvem - 9; return o; }
    if (k === MAO) { // a mão apanha, afunda com o peso, sobe acima da beira e se prepara
      const sobe = S(0.18, 0.72, u); fora = 5.0 - 0.6 * sobe; o.y = f.nuvem + 1.2 - 1.6 * Math.sin(cl(u / 0.16) * Math.PI) * (u < 0.16 ? 1 : 0) + (f.y0 + 4.2 - f.nuvem) * sobe; o.x = f.x0 + f.dx * fora; o.z = f.z0 + f.dz * fora; o.corpo = u < 0.20 ? 'deita' : u < 0.45 ? 'levanta' : 'pe'; return o;
    }
    o.some = true; const b = S(0.30, 0.95, u); fora = 9 + 4 * Math.sin(u * Math.PI); o.x = f.x0 + f.dx * fora; o.z = f.z0 + f.dz * fora; o.y = f.nuvem + 3.2 - 11 * Math.sin(cl(u / 0.55) * Math.PI) + (f.y0 + 5 - f.nuvem) * b; return o; // dentro da boca
  }
  if (t < T.chao) {
    const u = (t - T.solta) / (T.chao - T.solta); if (k === CEU) { const q = 0.35 * u + 0.65 * u * u; o.x = mix(f.x1 - f.dx * 3, f.x1, u); o.z = mix(f.z1 - f.dz * 3, f.z1, u); o.y = mix(f.y1 + 74, f.y1, q); o.giro = 0.9 + 0.5 * Math.sin(t * 2.3); return o; }
    const sx = f.x0 + f.dx * (k === MAO ? 4.4 : 9), sz = f.z0 + f.dz * (k === MAO ? 4.4 : 9), sy = f.y0 + (k === MAO ? 4.2 : 4), a = k === MAO ? 12 : 13; o.x = mix(sx, f.x1, u); o.z = mix(sz, f.z1, u); o.y = mix(sy, f.y1, u) + 4 * a * u * (1 - u); o.giro = (k === MAO ? 13 : -10) * u; return o;
  }
  const d = t - T.chao; o.x = f.x1; o.z = f.z1; o.y = f.y1; o.corpo = d < 0.45 ? 'deita' : 'levanta'; o.quique = d; return o;
}
