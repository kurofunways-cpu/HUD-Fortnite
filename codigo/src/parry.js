// O som da rebatida, calculado amostra por amostra: estalo seco, corpo grave, metal que canta afinado e uma cauda de ar.
export const PARRY = 0.9; // segundos: também é o tempo que você tem para gravar o seu
const sorte = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

/** tipo: escudo, espada ou fogo. Devolve [esquerda, direita]. */
export function parry(tipo, sr, semente = 1, grave = 1) {
  const n = Math.round(PARRY * sr), L = new Float32Array(n), R = new Float32Array(n), r = sorte(semente * 7919 + 13);
  const modo = (f, a, tau, pan = 0, ataque = 0.0006, desce = 0) => { // um modo de vibração que se apaga
    if (f > sr * 0.45) return; const l = a * Math.cos((pan + 1) * Math.PI / 4), d = a * Math.sin((pan + 1) * Math.PI / 4), k = Math.exp(-1 / (tau * sr)), at = Math.max(1, ataque * sr); let e = 1, ph = r() * 6.283, w = 2 * Math.PI * f / sr; const m = Math.min(n, Math.ceil(tau * sr * 8));
    for (let i = 0; i < m; i++) { const v = Math.sin(ph) * e * Math.min(1, i / at); L[i] += v * l; R[i] += v * d; e *= k; ph += w * (1 + desce * e); }
  };
  const chiado = (a, tau, corte, baixo, atraso = 0, sobe = 0) => { // ruído filtrado: corte = passa-alta, baixo = passa-baixa
    let h1 = 0, x1 = 0, l1 = 0, h2 = 0, x2 = 0, l2 = 0; const s0 = Math.round(atraso * sr), m = Math.min(n, s0 + Math.ceil((tau * 7 + sobe) * sr)), kh = Math.exp(-2 * Math.PI * corte / sr), kl = 1 - Math.exp(-2 * Math.PI * baixo / sr);
    for (let i = s0; i < m; i++) { const t = (i - s0) / sr, e = a * (sobe && t < sobe ? t / sobe : Math.exp(-(t - sobe) / tau)), u = r() * 2 - 1, v = r() * 2 - 1; h1 = kh * (h1 + u - x1); x1 = u; l1 += kl * (h1 - l1); h2 = kh * (h2 + v - x2); x2 = v; l2 += kl * (h2 - l2); L[i] += l1 * e; R[i] += l2 * e; }
  };
  const soco = (f0, f1, a, tau, cai) => { let ph = 0; const m = Math.min(n, Math.ceil(tau * sr * 8)); for (let i = 0; i < m; i++) { const t = i / sr, f = f1 + (f0 - f1) * Math.exp(-t / cai); ph += 2 * Math.PI * f / sr; const v = Math.sin(ph) * a * Math.exp(-t / tau) * Math.min(1, i / (0.0012 * sr)); L[i] += v; R[i] += v; } };
  if (tipo === 'escudo') { // aço grosso: grave cheio e um sino curto por cima, afinado em ré
    const f = 293.7 * grave; soco(210, 62, 0.95, 0.075, 0.018); chiado(1.5, 0.0035, 1500, 16000); chiado(0.5, 0.030, 700, 5200);
    [[1, 0.34, 0.26], [2, 0.26, 0.24], [2.997, 0.22, 0.20], [4.01, 0.16, 0.15], [5.43, 0.13, 0.12], [6.79, 0.12, 0.10], [8.21, 0.10, 0.075], [10.4, 0.09, 0.055], [13.1, 0.07, 0.04]].forEach(([k, a, t], i) => { modo(f * k * (1 + (r() - 0.5) * 0.004), a, t, (i % 2 ? 0.5 : -0.5) * Math.min(1, i / 3)); modo(f * k * 1.0045, a * 0.55, t * 0.9, i % 2 ? -0.6 : 0.6); });
    chiado(0.055, 0.16, 3500, 12000, 0.012, 0.03);
  } else if (tipo === 'espada') { // lâmina contra ferro: "tchim" claro que fica cantando
    const f = 1174.7 * grave; soco(320, 78, 0.55, 0.045, 0.012); chiado(1.7, 0.0028, 3000, 19000); chiado(0.42, 0.024, 2600, 11000);
    [[0.5, 0.16, 0.16], [1, 0.30, 0.34], [1.498, 0.22, 0.30], [2.003, 0.21, 0.27], [2.76, 0.19, 0.22], [3.37, 0.15, 0.19], [4.11, 0.13, 0.15], [5.02, 0.11, 0.12], [6.24, 0.09, 0.09], [7.9, 0.07, 0.07]].forEach(([k, a, t], i) => { modo(f * k, a, t, i % 2 ? 0.55 : -0.55); modo(f * k * (1.0028 + i * 0.0002), a * 0.6, t * 1.05, i % 2 ? -0.5 : 0.5); });
    chiado(0.12, 0.10, 5000, 16000, 0.004, 0.012); chiado(0.035, 0.22, 6500, 17000, 0.03, 0.05);
  } else { // disparo na bola: estouro curto, peso no peito e o metal respondendo
    soco(170, 44, 1.25, 0.085, 0.022); chiado(1.6, 0.006, 900, 15000); chiado(1.05, 0.045, 60, 1500); chiado(0.55, 0.11, 40, 620, 0.006); [[1568, 0.20, 0.17], [2349, 0.17, 0.15], [3136, 0.12, 0.12], [4699, 0.08, 0.09]].forEach(([f, a, t], i) => modo(f * grave, a, t, i % 2 ? 0.6 : -0.6, 0.004)); chiado(0.13, 0.17, 200, 1500, 0.09, 0.02); chiado(0.07, 0.20, 160, 900, 0.21, 0.03);
  }
  // cola as camadas e arredonda, sem estourar; o fim some suave
  let p = 0; for (let i = 0; i < n; i++) { L[i] = Math.tanh(L[i] * 1.25); R[i] = Math.tanh(R[i] * 1.25); const f = Math.min(1, (n - i) / (0.06 * sr)); L[i] *= f; R[i] *= f; p = Math.max(p, Math.abs(L[i]), Math.abs(R[i])); } for (let i = 0; i < n; i++) { L[i] *= 0.93 / p; R[i] *= 0.93 / p; } return [L, R];
}
/** Uma sala de pedra pequena, para o som não ficar seco. */
export function salaDePedra(sr, s = 0.75) { const n = Math.round(sr * s), o = [0, 1].map(c => { const a = new Float32Array(n), r = sorte(31 + c * 57); let l = 0; for (let i = 0; i < n; i++) { const t = i / n, k = 0.55 - 0.45 * t; l += k * (r() * 2 - 1 - l); a[i] = l * (1 - t) ** 3.2 * (i < sr * 0.009 ? 0.15 : 1); } for (const [ms, g] of [[11, 0.5], [17, 0.42], [23, 0.34], [31, 0.26], [43, 0.2]]) a[Math.round((ms + c * 1.7) * sr / 1000)] += g * 0.6; return a; }); return o; }
