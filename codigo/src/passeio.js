// Quem está fora da rodada (perdeu, chegou no meio ou espera a vez no torneio) sai da cova e explora o mapa em volta da arena.
// Nada aqui mexe na partida: a bola ignora quem passeia, e ninguém entra na arena. A colisão é com o cenário de verdade (src/solido.js).
const CORRE = 8.0, PULO = 12.0, GRAV = 34, RAIO = 22.7, CORPO = 0.38, DEGRAU = 0.55; // RAIO: a beira da arena, por fora
import { caminho, DE_QUEM, DURA, TEMPO, tira, enche } from './fim.js';
export const NASCE = 7.4, RENASCE = 7.8, VIRA = 2.1; // segundos: sair inteiro da cova, voltar à vida, ser transformado
export const ZUMBI = 0, VIVO = 1; // o papel de quem saiu da rodada
const angle = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), suave = t => t * t * (3 - 2 * t);
/** Como a pessoa está: vai pela rede junto com a posição. */
export const MODO = { chao: 0, ar: 1, sobe: 2, agua: 3, nasce: 4, parede: 5, mergulho: 6, fim: 7, vira: 8 };
const FOLEGO = 2.4; // descanso entre uma arrancada e outra

export class Passeio {
  /** mundo: () => { solido, terreno, agua (altura ou null), raio } — montado só quando precisa. */
  constructor(mundo) { this.mundo = mundo; this.gente = new Map(); this.meu = id => id === 'eu'; this.saco = {}; this.sacoBots = {}; this.forca = {}; this.aviso = null; } // meu: quem este aparelho move; saco: as cenas que ainda não apareceram; forca: { volta, queda } escolhe a cena, só nos testes
  get eu() { return this.gente.get('eu') || null; }
  de(id) { return this.gente.get(id) || null; }
  /** Um lugar aberto e plano para a cova, do lado de fora, na direção de onde a pessoa estava. */
  /** Qual vai ser a próxima queda de quem tem este papel. */
  proxima(papel) { return this.forca.queda !== undefined ? this.forca.queda : enche(this.saco, 'q' + papel, DE_QUEM[papel]).f[0]; }
  perto(x, z, papel = ZUMBI, cena = 0) {
    const M = this.mundo(), a0 = Math.hypot(x, z) < 0.5 ? Math.PI : Math.atan2(x, z); let bom = null, nota = 1e9;
    for (let k = 0; k < (cena ? 170 : papel === VIVO ? 130 : 90); k++) { const a = a0 + (k & 1 ? 1 : -1) * (k >> 1) * 0.05, r = 27.5 + k % 6 * (papel === VIVO || cena ? 2.1 : 1.3), px = Math.sin(a) * r, pz = Math.cos(a) * r, y = M.terreno.altura(px, pz); if (M.agua !== null && y < M.agua + 0.25) continue; const p = { x: px, y, z: pz }, e = M.solido.empurra(p, 1.1, 0.35, 1.5), fx = -px / r, fz = -pz / r, f1 = M.solido.empurra({ x: px + fx * 1.7, y, z: pz + fz * 1.7 }, 1.0, 0.35, 1.5), f2 = M.solido.empurra({ x: px + fx * 2.9, y, z: pz + fz * 2.9 }, 0.8, 0.35, 1.5), n = (cena ? M.solido.empurra({ x: px, y, z: pz }, 3.4, 0.35, 1.6) * 9 : 0) + e * 30 + f1 * 14 + f2 * 8 + (M.aperto ? M.aperto(px, pz) * 2.5 : 0) + M.terreno.inclina(px, pz) * 8 + k * 0.05 + (papel === VIVO && M.copa ? M.copa(px, pz) * 4 : 0) + ([...this.gente.values()].some(q => q.modo === MODO.nasce && Math.hypot(q.x - px, q.z - pz) < 4.5) ? 9 : 0); if (n < nota) { nota = n; bom = [px, pz]; } if (n < 1.2) break; }
    return bom || [Math.sin(a0) * 27, Math.cos(a0) * 27];
  }
  novo(id, x, y, z, yaw) { const w = { x, y, z, vx: 0, vy: 0, vz: 0, yaw, ground: true, alive: true, block: 0, swing: 0, dash: 0, gone: 0, piso: y, passeia: true, modo: 0, visto: 0, alvo: null, parado: 0, nasce: 0, sobe: null, agua: 0, preso: 0, id, papel: ZUMBI, cor: 2, cena: 0, inv: 0, atq: 0, tAtq: 9, emp: 0, tEmp: 9, tonto: 0, toque: false, folego: 0, vira: 0, levou: new Map(), infecta: 0 }; this.gente.set(id, w); return w; }
  /** Você saiu da rodada: a terra se abre do lado de fora. */
  comeca(x, z, papel = ZUMBI, id = 'eu') { const cena = this.forca.volta !== undefined ? this.forca.volta : tira(id === 'eu' ? this.saco : this.sacoBots, 'v' + papel, [0, 1, 2, 3, 4]), [a, b] = this.perto(x, z, papel, cena), w = this.novo(id, a, this.mundo().terreno.altura(a, b), b, Math.atan2(-a, -b)); w.modo = MODO.nasce; w.papel = papel; w.cena = cena; return w; }
  static dura(w) { return w.papel === VIVO ? RENASCE : NASCE; }
  sai(id) { this.gente.delete(id); }
  limpa() { this.gente.clear(); }

  /** Um quadro seu. i: mx, mz para onde quer ir, já no mundo; jump, dash. */
  anda(dt, i, w = this.eu) {
    if (!w) return; if (w.tonto > 0 || w.parado0 > 0) i = { mx: 0, mz: 0 }; const M = this.mundo(), k = 1 / Math.max(1, Math.hypot(i.mx, i.mz)); let l = Math.hypot(i.mx, i.mz), mx = i.mx * k, mz = i.mz * k;
    if (w.modo === MODO.nasce) { w.nasce += dt; { const D = Passeio.dura(w); if (w.nasce >= D) { w.modo = MODO.chao; w.nasce = D; } } return; }
    if (w.modo === MODO.vira) { w.vira += dt; w.vx = w.vz = 0; w.y = M.solido.chao(w.x, w.y + 0.5, w.z).h; w.piso = w.y; if (w.vira >= VIRA) w.modo = MODO.chao; return; } if (w.modo === MODO.fim) return this.despenca(w, dt, M);
    if (w.modo === MODO.sobe) return this.escala(w, dt); if (w.modo === MODO.parede) return this.parede(w, dt, mx, mz, l, i.jump, M);
    if (w.solta > 0) w.solta -= dt; w.folego = Math.max(0, w.folego - dt); if (i.dash && w.folego <= 0) { w.corre = 1.4; w.folego = 1.4 + FOLEGO; } w.corre = Math.max(0, (w.corre || 0) - dt); const seco = (w.papel === VIVO ? 0.97 : 1) * (w.calma || 1) * (w.toque && w.papel === VIVO ? 1.05 : 1); const fundo = M.agua === null ? 0 : clamp((M.agua - M.terreno.altura(w.x, w.z)) / 1.25, 0, 1), nada = w.modo === MODO.agua, v = nada ? 3.6 * (w.corre > 0 ? 1.4 : 1) : CORRE * seco * (w.corre > 0 ? 1.45 : 1) * (w.inv > 0 && w.papel === VIVO ? 1.2 : 1) * (w.y < (M.agua === null ? -99 : M.agua) ? 1 - fundo * 0.45 : 1), a = 1 - Math.exp(-dt * (nada ? 3 : w.modo === MODO.mergulho ? 1.2 : w.ground ? 12 : 3.5));
    if (w.bote > 0) { w.bote -= dt; w.vx = w.bx; w.vz = w.bz; mx = mz = 0; l = 0; }
    if (!(w.bote > 0)) w.vx += (mx * v - w.vx) * a; if (!(w.bote > 0)) w.vz += (mz * v - w.vz) * a; if (i.jump && (w.ground || nada)) { w.vy = nada ? 7 : PULO; w.ground = false; w.modo = MODO.ar; w.y += 0.02; }
    const quero = Math.hypot(w.vx, w.vz) * dt, passos = Math.max(1, Math.min(6, Math.ceil(quero / 0.12))), h = dt / passos, x0 = w.x, z0 = w.z; let bateu = 0;
    for (let s = 0; s < passos; s++) bateu = Math.max(bateu, this.passinho(w, h, M));
    const andou = Math.hypot(w.x - x0, w.z - z0); if (l > 0.3 && quero > 0.004 && (andou < quero * 0.45 || bateu > 0.01)) { w.preso += dt; if (andou < quero * 0.45) { w.vx *= 0.75; w.vz *= 0.75; } } else w.preso = Math.max(0, w.preso - dt * 2);
    if (w.modo === MODO.fim) return; if (l > 0.3 && w.modo !== MODO.mergulho && (w.preso > 0.07 || (w.modo !== MODO.chao && bateu > 0))) { const n = Math.max(l * k, 1e-3); if (!this.agarra(w, mx / n, mz / n, M) && (w.preso > 0.24 || w.modo === MODO.ar)) this.gruda(w, mx / n, mz / n, M); }
    if (l > 0.15) { w.yaw = angle(w.yaw + angle(Math.atan2(mx, mz) - w.yaw) * (1 - Math.exp(-dt * 12))); w.parado = 0; } else w.parado += dt;
    // ficou preso num buraco (empurra e não sai do lugar): agarra a beira livre mais perto
    if (w.ax === undefined || Math.hypot(w.x - w.ax, w.z - w.az) > 1.9 || l < 0.3) { if (l > 0.3 || w.ax === undefined) { w.ax = w.x; w.az = w.z; w.fica = 0; } } else if ((w.fica = (w.fica || 0) + dt) > 5) { w.fica = 0; w.ax = undefined; this.escapa(w, M); }
    w.ground = w.modo === MODO.chao; w.piso = w.ground ? w.y : M.solido.chao(w.x, w.y + 0.1, w.z).h;
  }
  passinho(w, h, M) {
    const S = M.solido, ox = w.x, oz = w.z, oy = w.y; w.x += w.vx * h; w.z += w.vz * h; const e = S.empurra(w, CORPO);
    { const r = Math.hypot(w.x, w.z); if (r < RAIO) { w.x *= RAIO / r; w.z *= RAIO / r; } else if (r > M.raio) { if (M.beira && this.meu(w.id) && !w.bot && (w.modo === MODO.chao || w.modo === MODO.ar)) return this.passou(w, M), 0; w.x *= M.raio / r; w.z *= M.raio / r; } }
    const noChao = w.modo === MODO.chao, g = S.chao(w.x, w.y + (noChao ? DEGRAU : 0.25), w.z), d = Math.hypot(w.x - ox, w.z - oz); let bateu = e;
    if (noChao) {
      const sobe = g.h - w.y; if (sobe > 0.02 && !g.pedra && sobe > d * 1.5 + 0.02) { w.x = ox; w.z = oz; bateu = 1; } // barranco íngreme demais
      else if (sobe > -DEGRAU) w.y = g.h; else { w.modo = MODO.ar; w.vy = 0; }
    } else if (w.modo === MODO.ar || w.modo === MODO.mergulho) {
      if (w.modo === MODO.ar && w.vy < 2 && M.agua !== null && w.y > M.agua + 3.2 && !w.tonto) { const q = Math.sqrt(2 * (w.y - M.agua) / GRAV) * 0.9, X = w.x + w.vx * q, Z = w.z + w.vz * q; if (M.agua - Math.max(M.terreno.altura(X, Z), S.chao(X, w.y, Z).pedra ? S.chao(X, w.y, Z).h : -99) > 1.0) { w.modo = MODO.mergulho; w.alto0 = w.y - M.agua; w.vy = Math.max(w.vy, 4.5); w.voo = 0; } } // água embaixo e bem alto: vira mergulho
      if (w.modo === MODO.mergulho) w.voo += h; w.vy -= (w.modo === MODO.mergulho ? GRAV * 0.72 : GRAV) * h; w.y += w.vy * h; if (w.y <= g.h && w.vy <= 0) { if (g.ny > 0.5 || !g.pedra || w.modo === MODO.mergulho) { w.y = g.h; w.vy = 0; w.modo = MODO.chao; w.caiu = oy; } else { w.y = g.h; w.vy = Math.max(w.vy, -4); const n = S.chao(w.x + 0.12, w.y + 0.6, w.z).h - S.chao(w.x - 0.12, w.y + 0.6, w.z).h, m = S.chao(w.x, w.y + 0.6, w.z + 0.12).h - S.chao(w.x, w.y + 0.6, w.z - 0.12).h, q = Math.hypot(n, m) || 1; w.vx -= n / q * 14 * h; w.vz -= m / q * 14 * h; w.escorrega = (w.escorrega || 0) + h; if (w.escorrega > 0.5) { w.modo = MODO.chao; w.escorrega = 0; } } } else w.escorrega = 0;
    }
    if (M.agua !== null) { // na lagoa funda, nada
      const t = M.terreno.altura(w.x, w.z), funda = M.agua - Math.max(t, g.pedra ? g.h : -99); if (w.modo === MODO.agua) { if (w.fundo > 0) { w.fundo -= h; w.vs = (w.vs || 0) * Math.exp(-h * 3.2) + h * 7; w.y = Math.max(Math.min(M.agua, w.y + w.vs * h), Math.max(t, g.pedra ? g.h : -99) + 0.9); if (w.y >= M.agua - 0.02) w.fundo = 0; } else w.y += (M.agua + (M.onda ? M.onda(w.x, w.z) * 0.85 : 0) - w.y) * (1 - Math.exp(-h * 9)); if (funda < 1.1) { w.modo = MODO.chao; w.y = Math.max(g.h, w.y - 1.2); w.y = S.chao(w.x, w.y + 1.4, w.z).h; } } else if (funda > 1.0 && w.modo === MODO.mergulho ? w.y < M.agua : funda > 1.25 && w.y < M.agua - 1.1) { if (w.modo === MODO.mergulho || w.vy < -9) { w.fundo = 1.9; w.vs = Math.max(-11, w.vy * 0.5); } w.modo = MODO.agua; w.vy = 0; w.vx *= 0.4; w.vz *= 0.4; }
    }
    return bateu;
  }
  /** Passou da beira do mundo: começa uma das cinco quedas do papel dela. */
  passou(w, M) {
    const r = Math.hypot(w.x, w.z), dx = w.x / r, dz = w.z / r, a = Math.atan2(w.x, w.z); let x1 = dx * 60, z1 = dz * 60, bom = 1e9; for (let k = 0; k < 40; k++) { const b = a + (k & 1 ? 1 : -1) * (k >> 1) * 0.06, q = 62 - k % 5 * 3.2, x = Math.sin(b) * q, z = Math.cos(b) * q, y = M.terreno.altura(x, z), n = (M.agua !== null && y < M.agua + 0.4 ? 9 : 0) + (M.solido.chao(x, y + 30, z).pedra ? 6 : 0) + M.solido.empurra({ x, y, z }, 1.1, 0.4, 1.5) * 4 + M.terreno.inclina(x, z) * 3 + k * 0.05; if (n < bom) { bom = n; x1 = x; z1 = z; } if (n < 1) break; }
    w.fim = { k: this.forca.queda !== undefined ? this.forca.queda : tira(this.saco, 'q' + w.papel, DE_QUEM[w.papel]), t: 0, x0: dx * M.raio, y0: w.y, z0: dz * M.raio, dx, dz, nuvem: M.nuvem, x1, y1: M.terreno.altura(x1, z1), z1 }; w.modo = MODO.fim; w.vx = w.vy = w.vz = 0; w.yaw = a; w.ground = false; this.aviso && this.aviso('beira', w);
  }
  despenca(w, dt, M) {
    const f = w.fim, a = f.t; f.t += dt; const p = caminho(f, this.cc || (this.cc = {})); w.vx = clamp((p.x - w.x) / Math.max(dt, 1e-3), -14, 14); w.vz = clamp((p.z - w.z) / Math.max(dt, 1e-3), -14, 14); w.x = p.x; w.y = p.y; w.z = p.z; w.piso = w.y; w.ground = false; for (const n of ['pega', 'solta', 'chao']) if (a < TEMPO[f.k][n] && f.t >= TEMPO[f.k][n]) this.aviso && this.aviso(n, w);
    if (f.t >= TEMPO[f.k].solta) w.yaw = Math.atan2(-f.dx, -f.dz); if (f.t >= DURA[f.k]) { w.fim = null; w.modo = MODO.chao; w.vx = w.vz = 0; w.y = M.solido.chao(w.x, w.y + 1, w.z).h; w.ground = true; }
  }
  /** Encostou numa pedra: se tem borda ao alcance, agarra e sobe. */
  agarra(w, dx, dz, M, alcance) {
    const S = M.solido, pe = w.modo === MODO.agua ? w.y - 1.2 : w.y, max = alcance || w.modo === MODO.ar ? alcance || 2.5 : w.preso > 0.22 ? 2.75 : 1.5; let melhor = null;
    for (const f of [0.5, 0.75, 1.05, 1.4]) { const x = w.x + dx * f, z = w.z + dz * f, r = Math.hypot(x, z); if (r < RAIO || r > M.raio) continue; const g = S.chao(x, pe + max + 0.3, z), q = g.h - pe; if (!g.pedra || q < 0.45 || q > max || g.ny < 0.55) continue; if (!S.cabe(x, g.h, z) || g.ny < 0.9 && S.empurra({ x, y: g.h, z }, CORPO) > 0.05) continue; { const y = Math.max(g.h, pe) + 0.95; if (S.raio(w.x, y, w.z, dx, 0, dz, f + 0.1, 0.05) < f || S.raio(w.x, pe + 0.9, w.z, 0, 1, 0, Math.max(0.1, g.h - pe + 0.7), 0.3) < g.h - pe + 0.6) continue; } // sem parede no meio nem teto em cima
      melhor = { x, y: g.h, z, q }; break; }
    if (!melhor) return false; const baixo = melhor.q < 1.35; w.sobe = { t: 0, dur: baixo ? 0.5 : 0.95, x0: w.x, y0: w.y, z0: w.z, ...melhor, baixo }; w.modo = MODO.sobe; w.vx = w.vy = w.vz = 0; w.preso = 0; w.yaw = Math.atan2(dx, dz); return true;
  }
  /** Pedra ou muro alto demais para um puxão: finca as garras e sobe agarrado. */
  gruda(w, dx, dz, M) {
    if (w.solta > 0) return false; w.alto = undefined; w.lento = 0; w.lado = 0;
    const pe = w.modo === MODO.agua ? w.y - 1.2 : w.y, S = M.solido, a = S.face(w.x - dx * 0.2, pe + 1.25, w.z - dz * 0.2, dx, dz, 1.25), b = S.face(w.x - dx * 0.2, pe + 0.5, w.z - dz * 0.2, dx, dz, 1.25); if (!a || !b || a.ny > 0.75) return false; const h = Math.hypot(a.nx, a.nz) || 1; if ((a.nx * dx + a.nz * dz) / h > -0.35) return false;
    w.modo = MODO.parede; w.wx = -a.nx / h; w.wz = -a.nz / h; w.ix = dx; w.iz = dz; w.vx = w.vy = w.vz = 0; w.y = pe + 0.05; w.preso = 0; w.solto = 0; return true;
  }
  parede(w, dt, mx, mz, l, pula, M) {
    const S = M.solido, rx = w.wz, rz = -w.wx, f = mx * w.wx + mz * w.wz; let s = mx * rx + mz * rz; w.ground = false; w.piso = w.y; w.ax = undefined;
    if (pula) { w.modo = MODO.ar; w.vx = -w.wx * 5.5; w.vz = -w.wz * 5.5; w.vy = 8; return; }
    if (f > 0.3 && this.agarra(w, w.wx, w.wz, M, 2.3)) return; // parado na parede empurrando para qualquer lado: vale como querer subir
    if (f > 0.45) { w.ix = mx / l; w.iz = mz / l; } const igual = l > 0.3 && mx * w.ix + mz * w.iz > 0.8 * l; // a parede faz curva, mas o dedo continua no mesmo lugar: a vontade é a mesma
    if (l < 0.3 || f < -0.4 || Math.hypot(w.x - (w.px ?? 99), w.y - (w.py ?? 99), w.z - (w.pz ?? 99)) > 0.3) { w.px = w.x; w.py = w.y; w.pz = w.z; w.quieto = 0; } else w.quieto += dt; const quer = f > 0.25 || igual || w.quieto > 0.35;
    let v = quer ? 2.5 * clamp(f + 0.2, 0.7, 1) : f < -0.4 ? -3 : 0; if (v > 0 && S.raio(w.x, w.y + 1.1, w.z, 0, 1, 0, 0.9, 0.3) < 0.8) v = 0;
    // quer subir e não sobe (beiral, canto, pedra que dobra para fora): dá a volta na beira, desliza para o lado que tem saída ou solta. Nunca fica grudado.
    if (quer && w.y < (w.alto ?? -99) + 0.12) { w.lento = (w.lento || 0) + dt; if (w.lento > 0.3 && !(w.tenta > 0)) { w.tenta = 0.25; if (this.contorna(w, M)) return; if (!w.lado) w.lado = this.saida(w, M); } } else if (quer) { w.alto = w.y; w.lento = 0; if (v > 0) w.lado = 0; } else { w.alto = w.y; w.lento = 0; w.lado = 0; } w.tenta = (w.tenta || 0) - dt;
    if (!quer || w.y > (w.topo ?? -99) + 0.25 || Math.hypot(w.x - (w.tx ?? 99), w.z - (w.tz ?? 99)) > 1.5) { w.topo = Math.max(w.y, quer ? w.y : -99); w.tx = w.x; w.tz = w.z; w.dura = 0; } else w.dura += dt;
    if (w.lento > 1.3 || w.dura > 1.5) { w.dura = 0; w.modo = MODO.ar; w.vx = -w.wx * 4.5; w.vz = -w.wz * 4.5; w.vy = 4; w.solta = 0.9; w.lento = 0; w.lado = 0; w.alto = undefined; return; } if (w.lado && Math.abs(s) < 0.6) s = w.lado * 1.15;
    w.vy += (v - w.vy) * (1 - Math.exp(-dt * 10)); w.y += w.vy * dt; w.vx = rx * s * 1.7; w.vz = rz * s * 1.7; w.x += w.vx * dt; w.z += w.vz * dt;
    const ox = w.x - w.wx * 0.6, oz = w.z - w.wz * 0.6, a = S.face(ox, w.y + 1.25, oz, w.wx, w.wz, 1.9), b = S.face(ox, w.y + 0.4, oz, w.wx, w.wz, 1.9), q = a && b ? a.d < b.d ? a : b : a || b;
    if (!q) { w.solto += dt; if (w.solto > 0.12) { w.modo = MODO.ar; w.vx = w.wx * 2.5; w.vz = w.wz * 2.5; w.vy = Math.max(0, w.vy) + 2.5; } return; } w.solto = 0;
    const falta = q.d - 0.6 - 0.40, e = Math.max(-1, Math.min(1, falta * 12)) * 4 * dt, g = Math.abs(e) > Math.abs(falta) ? falta : e; w.x += w.wx * g; w.z += w.wz * g; S.empurra(w, 0.26, 0.5, 1.4); const n = (a || b), h = Math.hypot(n.nx, n.nz); if (h > 0.25) { const k = 1 - Math.exp(-dt * 7), X = w.wx + (-n.nx / h - w.wx) * k, Z = w.wz + (-n.nz / h - w.wz) * k, L = Math.hypot(X, Z) || 1; w.wx = X / L; w.wz = Z / L; }
    { const r = Math.hypot(w.x, w.z); if (r < RAIO || r > M.raio) { const t = r < RAIO ? RAIO : M.raio; w.x *= t / r; w.z *= t / r; } } w.yaw = angle(w.yaw + angle(Math.atan2(w.wx, w.wz) - w.yaw) * (1 - Math.exp(-dt * 12)));
    const c = S.chao(w.x, w.y + 0.3, w.z); if (w.vy < 0 && c.h >= w.y - 0.02 || M.terreno.altura(w.x, w.z) > w.y + 0.05) { w.y = Math.max(c.h, w.y); w.modo = MODO.chao; w.ground = true; w.preso = -0.5; } if (M.agua !== null && w.vy < 0 && w.y < M.agua - 1.1 && M.agua - M.terreno.altura(w.x, w.z) > 1.25) { w.modo = MODO.agua; w.y = M.agua; }
  }
  /** Lugar de pé logo acima, mesmo com beiral no caminho: sai um pouco da parede, passa por fora e pisa em cima. */
  contorna(w, M) {
    const S = M.solido, rx = w.wz, rz = -w.wx; let melhor = null, nota = 1e9;
    for (const teto of [2.4, 3.4, 4.6, 5.8]) for (const f of [0.45, 0.8, 1.2, 1.7, 2.3, 0.1, -0.5]) for (const l of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3]) {
      const x = w.x + w.wx * f + rx * l, z = w.z + w.wz * f + rz * l, r = Math.hypot(x, z); if (r < RAIO + 0.2 || r > M.raio) continue; const g = S.chao(x, w.y + teto, z), q = g.h - w.y; if (q < 0.5 || g.ny < 0.6) continue; const n = q * 0.5 + Math.abs(l) * 0.8 + Math.abs(f - 0.8) * 0.5; if (n >= nota || !S.cabe(x, g.h, z) || g.ny < 0.9 && S.empurra({ x, y: g.h, z }, CORPO) > 0.05) continue;
      for (const fora of [0.15, 0.6, 1.1, 1.7, 2.4]) { const ax = w.x - w.wx * fora, az = w.z - w.wz * fora, h = q + 0.35; if (fora > 0.3 && S.raio(w.x, w.y + 0.9, w.z, -w.wx, 0, -w.wz, fora + 0.3, 0.3) < fora + 0.2) break; if (S.raio(ax, w.y + 0.9, az, 0, 1, 0, h + 0.6, 0.3) < h + 0.5) continue; const dx = x - ax, dz = z - az, d = Math.hypot(dx, dz) || 1e-3; if (S.raio(ax, w.y + h + 0.6, az, dx / d, 0, dz / d, d + 0.2, 0.3) < d) continue; nota = n + fora * 0.6; melhor = { x, y: g.h, z, q, ax, az, h: g.h + 0.15 }; break; }
    }
    if (!melhor) return false; const m = melhor; w.sobe = { t: 0, dur: 0.85 + m.q * 0.14, x0: w.x, y0: w.y, z0: w.z, x: m.x, y: m.y, z: m.z, q: 2, baixo: false, via: m }; w.modo = MODO.sobe; w.vx = w.vy = w.vz = 0; w.lento = 0; w.lado = 0; w.alto = undefined; w.yaw = Math.atan2(m.x - m.ax, m.z - m.az); return true;
  }
  /** Para que lado da parede dá para continuar subindo: 1, -1 ou 0. */
  saida(w, M) {
    const S = M.solido, rx = w.wz, rz = -w.wx; for (const d of [0.7, 1.3, 2, 2.8, 3.6]) for (const l of [1, -1]) { const x = w.x + rx * d * l, z = w.z + rz * d * l; if (S.raio(w.x - w.wx * 0.15, w.y + 0.9, w.z - w.wz * 0.15, rx * l, 0, rz * l, d, 0.3) < d - 0.1) continue; if (S.raio(x, w.y + 1.1, z, 0, 1, 0, 2, 0.3) > 1.9 && S.face(x - w.wx * 0.6, w.y + 1.6, z - w.wz * 0.6, w.wx, w.wz, 2)) return l; } return 0;
  }
  escapa(w, M) {
    const S = M.solido; for (let r = 1.6; r < 7; r += 0.5) for (let k = 0; k < 16; k++) { const a = w.yaw + (k & 1 ? 1 : -1) * (k + 1 >> 1) * 0.3927, x = w.x + Math.sin(a) * r, z = w.z + Math.cos(a) * r, q = Math.hypot(x, z); if (q < RAIO + 0.5 || q > M.raio - 0.5) continue; const y = M.terreno.altura(x, z); if (M.agua !== null && y < M.agua - 0.8 || M.terreno.inclina(x, z) > 0.8 || S.chao(x, y + 30, z).pedra || S.empurra({ x, y, z }, 0.8, 0.5, 1.45) > 0.01) continue; w.sobe = { t: 0, dur: 0.95, x0: w.x, y0: w.y, z0: w.z, x, y, z, q: 2, baixo: false, alto: Math.max(w.y, y) + 1.2 }; w.modo = MODO.sobe; w.vx = w.vy = w.vz = 0; w.yaw = a; return true; }
    return false;
  }
  escala(w, dt) { const s = w.sobe; s.t += dt / s.dur; const t = Math.min(1, s.t); if (s.via) { const a = s.via, p = suave(clamp(t / 0.3, 0, 1)), u = suave(clamp((t - 0.08) / 0.6, 0, 1)), c = suave(clamp((t - 0.55) / 0.42, 0, 1)); w.x = s.x0 + (a.ax - s.x0) * p + (s.x - a.ax) * c; w.z = s.z0 + (a.az - s.z0) * p + (s.z - a.az) * c; w.y = s.y0 + (a.h - s.y0) * u + (s.y - a.h) * c; w.piso = w.y; w.ground = false; if (t >= 1) { w.modo = MODO.chao; w.ground = true; w.sobe = null; w.y = s.y; } return; } const v = suave(clamp(t / 0.72, 0, 1)), f = suave(clamp((t - 0.45) / 0.5, 0, 1)); w.y = s.y0 + (s.y - s.y0) * v; if (s.alto) w.y = t < 0.5 ? s.y0 + (s.alto - s.y0) * suave(t * 2) : s.alto + (s.y - s.alto) * suave(t * 2 - 1); w.x = s.x0 + (s.x - s.x0) * f; w.z = s.z0 + (s.z - s.z0) * f; w.piso = w.y; w.ground = false; if (t >= 1) { w.modo = MODO.chao; w.ground = true; w.sobe = null; w.y = s.y; } }

  /** O papel, os corações e os golpes num número só. */
  static marca(w) { return w.papel | clamp(w.cor, 0, 3) << 1 | (w.toque ? 8 : 0) | (w.atq & 15) << 4 | (w.emp & 15) << 8 | (w.tonto > 0 ? 4096 : 0) | (w.inv > 0 ? 8192 : 0); }
  corpo(w = this.eu) { const r = v => Math.round(v * 100) / 100; return [r(w.x), r(w.z), r(w.vx), r(w.vz), r(w.yaw), w.modo, r(w.y), w.modo === MODO.nasce ? r(w.cena * 10 + w.nasce) : w.modo === MODO.vira ? r(w.vira) : w.modo === MODO.fim ? r(w.fim.k * 10 + w.fim.t) : w.modo === MODO.mergulho ? r(w.voo) : w.modo === MODO.sobe ? w.sobe.baixo ? 1 : 2 : 0, Passeio.marca(w)]; }
  /** Outra pessoa que passeia, vinda da rede. */
  recebe(id, a) {
    const n = (v, m) => typeof v === 'number' && Number.isFinite(v) ? clamp(v, -m, m) : 0; if (!Array.isArray(a)) return null; const x = n(a[0], 100), z = n(a[1], 100), y = n(a[6], 130); if (Math.hypot(x, z) < RAIO - 1) return null; let w = this.gente.get(id), nova = false; if (!w) { w = this.novo(id, x, y, z, n(a[4], 4)); nova = true; }
    { const q = Math.round(n(a[8], 65535)) & 16383, at = q >> 4 & 15, em = q >> 8 & 15; if (!nova) { if (at !== (w.atq & 15)) w.tAtq = 0; if (em !== (w.emp & 15)) w.tEmp = 0; } w.atq = at; w.emp = em; const pa = q & 1, co = q >> 1 & 3; if (!nova && this.aviso) { if (co < w.cor && w.papel === VIVO) this.aviso('ferido', w); if (pa === ZUMBI && w.papel === VIVO) this.aviso('virou', w); } w.papel = pa; w.cor = co; w.toque = !!(q & 8); w.tonto = q & 4096 ? Math.max(w.tonto, 0.3) : 0; w.inv = q & 8192 ? 0.3 : 0; }
    const m = clamp(Math.round(n(a[5], 8)), 0, 8), v7 = n(a[7], 100), ce = m === MODO.nasce ? clamp(Math.floor(v7 / 10), 0, 4) : 0, e = v7 - ce * 10; if (m === MODO.nasce && (nova || w.modo !== m || w.cena !== ce || Math.abs(w.nasce - e) > 0.5)) { w.nasce = Math.max(0, e); w.cena = ce; } if (m === MODO.vira && w.modo !== m) w.vira = Math.max(0, e); if (m === MODO.mergulho && w.modo !== m) w.voo = Math.max(0, e); if (m === MODO.fim) { const k = clamp(Math.floor(e / 10), 0, 9), t = clamp(e - k * 10, 0, 9.9); if (!w.fim || w.fim.k !== k || Math.abs(w.fim.t - t) > 0.5) w.fim = { k, t, longe: true }; } else w.fim = null; if (m === MODO.sobe && w.modo !== m) w.sobe = { t: 0, dur: e === 1 ? 0.5 : 0.95, baixo: e === 1 }; w.modo = m; w.alvo = { x, y, z, vx: n(a[2], 14), vz: n(a[3], 14), yaw: n(a[4], 4), t: 0 }; w.visto = 0; return w;
  }
  passo(dt) {
    for (const [id, w] of this.gente) {
      w.tAtq += dt; w.tEmp += dt; w.inv = Math.max(0, w.inv - dt); w.tonto = Math.max(0, w.tonto - dt); if (this.meu(id)) continue; if (w.modo === MODO.vira) w.vira += dt; if (w.modo === MODO.mergulho) w.voo += dt; if (w.fim) w.fim.t += dt; w.visto += dt; if (w.visto > 4) { this.gente.delete(id); continue; } if (w.modo === MODO.nasce) w.nasce += dt; if (w.sobe) { w.sobe.t += dt / w.sobe.dur; if (w.modo !== MODO.sobe) w.sobe = null; }
      const a = w.alvo; if (!a) continue; a.t += dt; const f = Math.min(a.t, 0.35), k = 1 - Math.exp(-dt * 12), x = a.x + a.vx * f, z = a.z + a.vz * f; if (Math.hypot(x - w.x, z - w.z) > 6 || Math.abs(a.y - w.y) > 14) { w.x = x; w.z = z; w.y = a.y; } else { w.x += a.vx * dt + (x - w.x - a.vx * dt) * k; w.z += a.vz * dt + (z - w.z - a.vz * dt) * k; } w.vy = (a.y - w.y) * 8; w.y += (a.y - w.y) * k; w.piso = w.y; w.vx += (a.vx - w.vx) * k; w.vz += (a.vz - w.vz) * k; w.yaw = angle(w.yaw + angle(a.yaw - w.yaw) * k); w.ground = w.modo === MODO.chao;
    }
  }
}
