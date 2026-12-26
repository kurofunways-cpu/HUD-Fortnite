// O fim do mundo: quem escala a parede e passa da beira cai no mar de nuvens. São cinco quedas para quem está vivo e cinco para os zumbis, e nenhuma se repete antes de as outras do mesmo papel aparecerem.
// Aqui fica só a conta: onde a pessoa está em cada instante e como o corpo está. O que se vê (nuvens, mão, bicho) é desenhado em src/ceu.js (as três primeiras) e em src/cenas.js.
export const CEU = 0, MAO = 1, FERA = 2, SOMBRAS = 3, CORVOS = 4, OLHO = 5, CORRENTES = 6, TENTACULOS = 7, GIGANTE = 8, CAIXAO = 9, DURA = [6.6, 6.9, 7.2, 7.1, 6.9, 6.6, 5.9, 7.1, 5.85, 7.6];
/** Quais quedas são de quem: [zumbi, vivo], na ordem dos papéis de src/passeio.js. */
export const DE_QUEM = [[FERA, CORRENTES, TENTACULOS, GIGANTE, CAIXAO], [CEU, MAO, SOMBRAS, CORVOS, OLHO]];
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), s3 = t => { t = cl(t); return t * t * (3 - 2 * t); }, S = (a, b, t) => s3((t - a) / (b - a)), mix = (a, b, k) => a + (b - a) * k;
/** Sorteia sem repetir: tira de um saco com a lista toda e só enche de novo quando acaba. A primeira do saco novo nunca é a última do velho. Cada lista tem o seu saco. */
export function enche(sacos, nome, lista, rnd = Math.random) { let s = sacos[nome]; if (!s || !Array.isArray(s.f)) s = sacos[nome] = { f: [], u: -1 }; s.f = s.f.filter(v => lista.includes(v)); if (!s.f.length) { const L = [...lista]; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } if (L[0] === s.u) L.push(L.shift()); s.f = L; } return s; }
export const tira = (sacos, nome, lista, rnd) => { const s = enche(sacos, nome, lista, rnd); return s.u = s.f.shift(); };
/** instantes: pega = a mão, a boca ou a nuvem alcança; solta = é lançado de volta; chao = bate no chão. */
export const TEMPO = [[1.75, 2.15, 5.0], [1.55, 3.75, 5.25], [1.45, 4.0, 5.5], [1.5, 3.9, 5.5], [1.35, 4.3, 5.35], [1.85, 3.4, 5.0], [1.3, 3.3, 4.35], [1.45, 4.0, 5.5], [2.45, 2.55, 4.25], [1.5, 3.3, 5.0]].map(([pega, solta, chao]) => ({ pega, solta, chao }));
/**
 * f: { k, t, x0, y0, z0 (beira), dx, dz (para fora), nuvem (altura do mar de nuvens), x1, y1, z1 (onde cai de volta) }.
 * Devolve { x, y, z, giro (cambalhota), corpo: 'cai' | 'pe' | 'deita' | 'levanta', some }.
 */
export function caminho(f, o = {}) {
  const { k, t } = f, T = TEMPO[k]; o.some = false; o.giro = 0; o.corpo = 'cai'; let fora, y; if (k > FERA) return caminho2(f, o, T);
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
// ---------------------------------------------------------------- as quedas novas
const FORA = { [SOMBRAS]: [5.5, 3.2, 9.5], [CORVOS]: [4.5, 5.5, 8], [OLHO]: [13, -1, 9.5], [CORRENTES]: [4.8, 6, 10], [TENTACULOS]: [6, 2.6, 9.5], [GIGANTE]: [10, 7, 6.5], [CAIXAO]: [5.5, 3.5, 9.5] }; // [distância para fora, altura sobre as nuvens, peso] de onde é apanhado
const poe = (o, f, fora, lado, y) => { o.x = f.x0 + f.dx * fora + f.dz * lado; o.z = f.z0 + f.dz * fora - f.dx * lado; o.y = y; return o; };
/** Um arco de a até b, com o ponto mais alto h acima da reta. */
const arco = (o, f, fora, lado, y, u, h) => { poe(o, f, fora, lado, y); o.x = mix(o.x, f.x1, u); o.z = mix(o.z, f.z1, u); o.y = mix(y, f.y1, u) + 4 * h * u * (1 - u); return o; };
function caminho2(f, o, T) {
  const { k, t } = f, [F, H, G] = FORA[k], n = f.nuvem;
  if (t < T.pega) { const a = t / T.pega, q = f.y0 + 1.1 * T.pega - 0.5 * G * T.pega * T.pega; o.giro = (k === GIGANTE ? 0.9 : 1.7) * t * t; return poe(o, f, 1.2 + (F - 1.2) * a * (1.3 - 0.3 * a), 0, f.y0 + 1.1 * t - 0.5 * G * t * t + (n + H - q) * a * a); }
  if (t < T.solta) {
    const u = (t - T.pega) / (T.solta - T.pega), d = t - T.pega;
    if (k === SOMBRAS) { o.corpo = 'puxa'; return poe(o, f, F, 2.2 * Math.sin(u * Math.PI), n + H - 0.9 * Math.sin(cl(d / 0.35) * Math.PI) - 2.3 * S(0.22, 0.72, u) + 0.35 * Math.sin(t * 7) * (1 - u) - 0.5 * S(0.8, 0.96, u)); }
    if (k === CORVOS) { o.corpo = 'pendura'; o.giro = 0.22 * Math.sin(t * 5.1); const v = S(0.18, 1, u), alto = Math.max(f.y0, f.y1) + 13; poe(o, f, F + 2.2 * Math.sin(u * 6), 2.4 * Math.sin(u * 7.5), 0); o.x = mix(o.x, f.x1, v); o.z = mix(o.z, f.z1, v); o.y = mix(n + H, alto, S(0, 0.72, u)) - 1.2 * Math.sin(cl(d / 0.5) * Math.PI) + 0.25 * Math.sin(t * 8); return o; }
    if (k === OLHO) { o.some = true; if (u < 0.75) return poe(o, f, F, 0, n - 4); o.x = f.x1; o.z = f.z1; o.y = f.y1 + 32; return o; }
    if (k === CORRENTES) { o.corpo = 'preso'; const puxa = S(0.62, 1.05, d); o.giro = 0.35 * Math.sin(d * 11) * Math.exp(-d * 2.5); if (d < 1.1) return poe(o, f, F, 0, n + H + 1.5 * Math.sin(d * 11) * Math.exp(-d * 3.2) - 14 * puxa * puxa); o.some = true; if (d < 1.5) return poe(o, f, F, 0, n - 9); o.x = f.x1; o.z = f.z1; o.y = f.y1 - 2; return o; }
    if (k === TENTACULOS) { o.corpo = 'pendura'; const sobe = S(0.05, 0.36, u), sac = S(0.34, 0.46, u) * (1 - S(0.80, 0.92, u)), a = (u - 0.34) * 15.5; o.giro = 0.5 * Math.sin(t * 6.5) + 0.4 * sac * Math.cos(a); return poe(o, f, F + 1.5 * sobe + 5 * S(0.82, 0.94, u) * (1 - S(0.94, 1, u)) - 6 * S(0.95, 1, u), 7.5 * sac * Math.sin(a), mix(n + H, f.y0 + 7, sobe) - 5.5 * sac * (0.5 - 0.5 * Math.cos(a * 2)) + 2 * S(0.82, 0.94, u)); }
    if (k === GIGANTE) return poe(o, f, F, 0, n + H);
    o.some = true; const c = caixa(f, t, CX); o.x = c.x; o.y = c.y; o.z = c.z; return o;
  }
  const u = (t - T.solta) / (T.chao - T.solta);
  if (u < 1) {
    if (k === SOMBRAS) { o.giro = 11.5 * u; return arco(o, f, F, 0, n + H - 2.8, u, 11 + (f.y0 - n) * 0.5); }
    if (k === CORVOS) { o.x = f.x1; o.z = f.z1; o.y = mix(Math.max(f.y0, f.y1) + 13, f.y1, 0.12 * u + 0.88 * u * u); o.giro = 1.5 * u * u; return o; }
    if (k === OLHO) { o.x = f.x1 + 1.2 * Math.sin(u * 2) * (1 - u); o.z = f.z1; o.y = mix(f.y1 + 31, f.y1, 0.3 * u + 0.7 * u * u); o.giro = 1.0 + 4 * u; return o; }
    if (k === CORRENTES) { o.corpo = 'preso'; o.x = f.x1; o.z = f.z1; o.y = f.y1 - 2 * (1 - S(0, 0.22, u)) + 4 * 3.6 * u * (1 - u); o.giro = 0.7 * Math.sin(u * 5); return o; }
    if (k === TENTACULOS) { o.giro = -12.5 * u; return arco(o, f, F - 4.5, 0, f.y0 + 7, u, 10); }
    if (k === GIGANTE) { o.giro = 25 * u * (1.25 - 0.25 * u); return arco(o, f, F, 0, n + H, u, 5.5 + (f.y0 - n) * 0.6); }
    o.some = true; const c = caixa(f, t, CX); o.x = c.x; o.y = c.y; o.z = c.z; return o;
  }
  const d = t - T.chao; o.x = f.x1; o.z = f.z1; o.y = f.y1; if (k === CAIXAO) { o.corpo = d < 1.0 ? 'espera' : d < 1.9 ? 'sai' : 'pe'; o.some = d < 0.45; const a = 0.95 * S(1.0, 1.9, d); o.x -= f.dx * a; o.z -= f.dz * a; o.u = d - 1.0; return o; } o.corpo = d < 0.45 ? 'deita' : 'levanta'; o.quique = d; if (k === GIGANTE && d < 0.5) { const e = 1 - (1 - d / 0.5) ** 2; o.x -= f.dx * 2.6 * (e - 1); o.z -= f.dz * 2.6 * (e - 1); } return o;
}
const CX = {};
/** A urna: boia na névoa, sacode, voa girando e cai de pé, com a frente virada para dentro do mapa. Devolve o pé dela e os giros. */
export function caixa(f, t, q) {
  const T = TEMPO[CAIXAO], [F, H] = FORA[CAIXAO], de = Math.atan2(-f.dx, -f.dz), sai = T.pega + 1.25; q.ry = de; q.rx = q.rz = 0;
  if (t < sai) { const cai = t > T.pega ? Math.exp(-(t - T.pega) * 4) * Math.sin((t - T.pega) * 13) : 0; poe(q, f, F, 0, f.nuvem + H - 1.5 - 5 * (1 - S(0.4, 1.3, t)) + 0.18 * Math.sin(t * 2.6) - 0.9 * cai); q.rx = -1.05 + 0.07 * Math.sin(t * 2.1) + 0.08 * Math.sin(t * 31) * S(T.pega + 0.4, sai, t); q.rz = 0.06 * Math.sin(t * 1.7); return q; }
  if (t < T.chao) { const u = (t - sai) / (T.chao - sai); arco(q, f, F, 0, f.nuvem + H - 1.5, u, 8 + (f.y0 - f.nuvem) * 0.95); q.rx = -1.05 * (1 - S(0, 0.3, u)) + 6.283 * 2 * S(0.05, 0.97, u); q.ry = de + 6.283 * S(0, 1, u); return q; }
  const d = t - T.chao; q.x = f.x1; q.y = f.y1; q.z = f.z1; q.rx = 0.16 * Math.exp(-d * 5) * Math.sin(d * 16); return q;
}
