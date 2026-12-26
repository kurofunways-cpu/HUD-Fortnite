// O minijogo de quem saiu da rodada: quem voltou à vida foge, quem virou zumbi caça. Dois golpes transformam um vivo em zumbi.
// Cada aparelho decide só o que acontece com quem é seu: se EU levei o golpe, quem diz sou eu. Assim ninguém é pego por um atraso da internet.
import { MODO, VIVO, ZUMBI } from './passeio.js';
const angle = a => Math.atan2(Math.sin(a), Math.cos(a)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** [com controle, no toque]: na tela é mais difícil mirar e virar a câmera ao mesmo tempo, então o toque alcança mais longe, mira sozinho e descansa menos. */
export const REGRA = { alcance: [1.8, 2.45], recarga: [1.05, 0.8], mira: [[2.6, 0.45], [5.2, 1.5]], empurra: [7.5, 5.5], alcanceEmp: [2.3, 2.9] };
const livre = w => w.modo === MODO.chao || w.modo === MODO.ar, emCena = w => w.modo === MODO.nasce || w.modo === MODO.fim || w.modo === MODO.vira;

export class Caca {
  /** passeio: quem anda; avisa(o que, quem, por quem): golpe, mordida, virou, empurra, caiu; mundo: () => o de src/mata.js */
  constructor(passeio, avisa, mundo) { this.P = passeio; this.avisa = avisa; this.mundo = mundo; this.t = 0; }
  meus() { return [...this.P.gente].filter(([id]) => this.P.meu(id)).map(q => q[1]); }
  conta() { let v = 0, z = 0; for (const w of this.P.gente.values()) w.papel === VIVO ? v++ : z++; return [v, z]; }
  /** O mais perto do papel pedido: [quem, distância]. */
  perto(w, papel, max = 99, vale = () => true) { let m = null, d = max; for (const o of this.P.gente.values()) { if (o === w || o.papel !== papel || emCena(o) || !vale(o)) continue; const q = Math.hypot(dist(w, o), (o.y - w.y) * 1.5); if (q < d) { d = q; m = o; } } return [m, d]; }
  descanso(w) { const j = w.toque ? 1 : 0; return w.papel === VIVO ? Math.max(0, 1 - w.tEmp / REGRA.empurra[j]) : Math.max(0, 1 - w.tAtq / REGRA.recarga[j]); }
  /** O botão grande: o zumbi dá o bote, o vivo empurra. */
  golpe(w) {
    if (!w || emCena(w) || w.tonto > 0 || w.modo === MODO.sobe || w.modo === MODO.mergulho || this.descanso(w) > 0) return false; const j = w.toque ? 1 : 0;
    if (w.papel === VIVO) { w.emp = w.emp + 1 & 15; w.tEmp = 0; const [z, d] = this.perto(w, ZUMBI, REGRA.alcanceEmp[j] + 1); if (z && d < 4) w.yaw = Math.atan2(z.x - w.x, z.z - w.z); this.avisa('empurra', w); return true; }
    w.atq = w.atq + 1 & 15; w.tAtq = 0; const [max, cone] = REGRA.mira[j], [v, d] = this.perto(w, VIVO, max, o => Math.abs(angle(Math.atan2(o.x - w.x, o.z - w.z) - w.yaw)) < cone || dist(w, o) < 1.2); if (v) w.yaw = Math.atan2(v.x - w.x, v.z - w.z);
    if (livre(w)) { const s = v ? Math.min(11, Math.max(2, (d - 0.9) / 0.24)) : w.toque ? 8.5 : 7; w.bote = 0.24; w.bx = Math.sin(w.yaw) * s; w.bz = Math.cos(w.yaw) * s; } this.avisa('golpe', w); return true;
  }
  passo(dt) {
    this.t += dt; const M = this.meus(), T = [...this.P.gente.values()];
    for (const w of M) {
      if (emCena(w)) continue;
      if (w.papel === VIVO) { if (w.inv > 0) continue; for (const z of T) { if (z.papel !== ZUMBI || z === w || emCena(z) || z.tAtq < 0.10 || z.tAtq > (this.P.meu(z.id) ? 0.34 : 0.46) || w.levou.get(z.id) === z.atq) continue; const d = dist(w, z), a = REGRA.alcance[z.toque ? 1 : 0] + (this.P.meu(z.id) ? 0 : 0.3); if (d > a || Math.abs(w.y - z.y) > 1.7 || d > 0.7 && Math.cos(angle(Math.atan2(w.x - z.x, w.z - z.z) - z.yaw)) < 0.35) continue; w.levou.set(z.id, z.atq); this.fere(w, z); break; } }
      else if (w.tonto <= 0) for (const v of T) { if (v.papel !== VIVO || v.tEmp < 0.04 || v.tEmp > (this.P.meu(v.id) ? 0.3 : 0.45) || w.levou.get(v.id + 'e') === v.emp) continue; const d = dist(w, v); if (d > REGRA.alcanceEmp[v.toque ? 1 : 0] || Math.abs(w.y - v.y) > 1.8 || d > 0.8 && Math.cos(angle(Math.atan2(w.x - v.x, w.z - v.z) - v.yaw)) < 0.1) continue; w.levou.set(v.id + 'e', v.emp); w.tonto = 1.7; const k = Math.max(d, 0.1); w.bote = 0.22; w.bx = (w.x - v.x) / k * 11; w.bz = (w.z - v.z) / k * 11; w.modo = w.modo === MODO.agua ? w.modo : MODO.ar; w.vy = 5; w.y += 0.03; w.ground = false; w.yaw = Math.atan2(v.x - w.x, v.z - w.z); this.avisa('caiu', w, v); break; }
    }
  }
  fere(w, z) {
    w.cor = Math.max(0, w.cor - 1); w.inv = 1.7; if (this.P.meu(z.id)) z.infecta += w.cor ? 0 : 1; if (w.modo === MODO.parede) { w.modo = MODO.ar; w.vy = 2; }
    if (w.cor) { this.avisa('mordida', w, z); return; } w.papel = ZUMBI; w.modo = MODO.vira; w.vira = 0; w.vx = w.vz = 0; w.tAtq = 9; w.tonto = 0; this.avisa('virou', w, z);
  }

  /** O que um bot quer fazer agora. Os zumbis correm atrás do vivo mais perto; os vivos fogem, dão a volta e empurram. */
  pensa(w, dt) {
    const M = this.mundo(), b = w.ia || (w.ia = { t: 0, a: Math.random() * 6.28, lado: Math.random() < 0.5 ? 1 : -1, pulo: 0 }); b.t -= dt; b.pulo -= dt; w.calma = w.papel === ZUMBI ? 0.86 : 0.9; let x = 0, z = 0, dash = false, jump = false; const r = Math.hypot(w.x, w.z) || 1;
    if (w.papel === ZUMBI) {
      const [v, d] = this.perto(w, VIVO, 60); if (v) { const k = Math.min(0.5, d / 16); x = v.x + v.vx * k - w.x; z = v.z + v.vz * k - w.z; const X = w.x + x, Z = w.z + z; if (Math.min(Math.hypot(X, Z), Math.hypot(w.x + x / 2, w.z + z / 2)) < 25) { const g = Math.sign(angle(Math.atan2(v.x, v.z) - Math.atan2(w.x, w.z))) || 1; x = w.z / r * g + w.x / r * 0.15; z = -w.x / r * g + w.z / r * 0.15; } // a arena fica no meio: dá a volta
        if (d < 2.1 && b.t <= 0) { this.golpe(w); b.t = 1.2 + Math.random() * 1.3; } dash = d > 9 && d < 18 && Math.random() < dt * 0.35; } else { if (b.t <= 0) { b.t = 2 + Math.random() * 4; b.a = Math.random() * 6.28; b.anda = Math.random() < 0.7; } if (b.anda) { x = Math.sin(b.a) * 0.45; z = Math.cos(b.a) * 0.45; } }
    } else {
      const [q, d] = this.perto(w, ZUMBI, 22); if (q) { const k = d || 1; x = (w.x - q.x) / k; z = (w.z - q.z) / k; x += w.z / r * b.lado * 0.7; z -= w.x / r * b.lado * 0.7; if (b.t <= 0) { b.t = 2.5 + Math.random() * 3; if (Math.random() < 0.35) b.lado *= -1; } if (d < 2.4 && Math.random() < dt * 5) this.golpe(w); dash = d < 6 && Math.random() < dt * 1.6; } else { if (b.t <= 0) { b.t = 2 + Math.random() * 5; b.a = Math.random() * 6.28; b.anda = Math.random() < 0.6; } if (b.anda) { x = Math.sin(b.a) * 0.6; z = Math.cos(b.a) * 0.6; } }
    }
    const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } if (l > 0.1) { if (r > 62) { x -= w.x / r * (r - 62) * 0.14; z -= w.z / r * (r - 62) * 0.14; } if (r < 26) { x += w.x / r * 0.6; z += w.z / r * 0.6; } if (M.agua !== null && w.modo !== MODO.agua && M.terreno.altura(w.x + x * 3, w.z + z * 3) < M.agua - 0.9) { const a = Math.atan2(x, z) + b.lado * 1.1; x = Math.sin(a); z = Math.cos(a); } }
    if (l > 0.5 && w.preso > 0.05 && b.pulo <= 0 && w.ground) { jump = true; b.pulo = 1.2; } return { mx: x, mz: z, dash, jump };
  }
  /** Papel de um bot que acabou de morrer: mantém sempre alguém para caçar e alguém para fugir. */
  papelDoBot(rnd = Math.random) { const [v, z] = this.conta(); return v <= z && rnd() < 0.75 || z > 0 && rnd() < 0.35 ? VIVO : ZUMBI; }
}
