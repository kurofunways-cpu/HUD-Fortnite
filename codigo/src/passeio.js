// Quem está fora da rodada (perdeu, chegou no meio ou espera a vez no torneio) anda pelo mapa em volta da arena e assiste.
// Nada aqui mexe na partida: a bola ignora quem passeia, e ninguém entra na arena.
const CORRE = 8.2, PULO = 11.5, GRAV = 34, RAIO = 22.6; // RAIO: a beira da arena, por fora
const angle = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Passeio {
  constructor(chao) { this.chao = chao; this.gente = new Map(); }
  get eu() { return this.gente.get('eu') || null; }
  de(id) { return this.gente.get(id) || null; }
  livre(x, z) { return Math.hypot(x, z) > RAIO && this.chao.passa(x, z); }
  /** O ponto livre mais perto, do lado de fora, na direção de onde a pessoa estava. */
  perto(x, z) { const a0 = Math.hypot(x, z) < 0.5 ? Math.PI : Math.atan2(x, z), r0 = Math.max(this.chao.ri + 0.9, Math.min(this.chao.re - 2, Math.hypot(x, z))); for (let k = 0; k < 160; k++) { const a = a0 + (k & 1 ? 1 : -1) * (k >> 1) * 0.04, r = r0 + k % 5 * 0.5, px = Math.sin(a) * r, pz = Math.cos(a) * r; if (this.livre(px, pz) && this.livre(px * 1.012, pz * 1.012)) return [px, pz]; } return [0, this.chao.ri + 1]; }
  novo(id, x, z, yaw) { const w = { x, y: this.chao.altura(x, z), z, vx: 0, vy: 0, vz: 0, yaw, ground: true, alive: true, block: 0, swing: 0, dash: 0, gone: 0, piso: 0, passeia: true, visto: 0, alvo: null, parado: 0 }; w.piso = w.y; this.gente.set(id, w); return w; }
  /** Você saiu da rodada: aparece do lado de fora, olhando para a arena. */
  comeca(x, z) { const [a, b] = this.perto(x, z); return this.novo('eu', a, b, Math.atan2(-a, -b)); }
  sai(id) { this.gente.delete(id); }
  limpa() { this.gente.clear(); }
  /** mx, mz: para onde você quer ir, já no mundo. */
  anda(dt, i) {
    const w = this.eu; if (!w) return; const l = Math.hypot(i.mx, i.mz), k = l > 1 ? 1 / l : 1, a = 1 - Math.exp(-dt * (w.ground ? 12 : 4)); if (i.dash) w.corre = 1.1; w.corre = Math.max(0, (w.corre || 0) - dt); const v = CORRE * (w.corre > 0 ? 1.55 : 1), fundo = w.piso < -0.35 ? 0.55 : 1; // dentro da água anda mais devagar
    w.vx += (i.mx * k * v * fundo - w.vx) * a; w.vz += (i.mz * k * v * fundo - w.vz) * a; if (i.jump && w.ground) { w.vy = PULO; w.ground = false; }
    // escorrega no que é sólido: tenta o passo inteiro, depois um lado de cada vez, depois de viés
    let nx = w.x + w.vx * dt, nz = w.z + w.vz * dt; if (!this.livre(nx, nz)) { const s = Math.hypot(w.vx, w.vz) * dt; if (this.livre(nx, w.z) && Math.abs(w.vx) > Math.abs(w.vz) * 0.25) nz = w.z; else if (this.livre(w.x, nz) && Math.abs(w.vz) > Math.abs(w.vx) * 0.25) nx = w.x; else { const r = Math.atan2(w.vx, w.vz); let ok = 0; for (const d of [0.8, -0.8, 1.35, -1.35]) { const x = w.x + Math.sin(r + d) * s * 0.75, z = w.z + Math.cos(r + d) * s * 0.75; if (this.livre(x, z)) { nx = x; nz = z; ok = 1; break; } } if (!ok) { nx = w.x; nz = w.z; w.vx *= 0.5; w.vz *= 0.5; } } }
    w.x = nx; w.z = nz; this.altura(w, dt); if (l > 0.15) { w.yaw = angle(w.yaw + angle(Math.atan2(i.mx, i.mz) - w.yaw) * (1 - Math.exp(-dt * 12))); w.parado = 0; } else w.parado += dt;
  }
  altura(w, dt) { const h = this.chao.altura(w.x, w.z); w.piso += (h - w.piso) * (1 - Math.exp(-dt * 18)); if (w.ground) w.y = w.piso; else { w.vy -= GRAV * dt; w.y += w.vy * dt; if (w.y <= w.piso && w.vy < 0) { w.y = w.piso; w.vy = 0; w.ground = true; } } }
  /** Posição de outra pessoa que passeia, vinda da rede: [x, z, vx, vz, yaw, pulou]. */
  recebe(id, a) { const n = (v, m) => typeof v === 'number' && Number.isFinite(v) ? Math.max(-m, Math.min(m, v)) : 0; if (!Array.isArray(a)) return; const x = n(a[0], 48), z = n(a[1], 48); if (Math.hypot(x, z) < RAIO - 1) return; const w = this.gente.get(id) || this.novo(id, x, z, n(a[4], 4)); w.alvo = { x, z, vx: n(a[2], 14), vz: n(a[3], 14), yaw: n(a[4], 4), t: 0 }; w.visto = 0; if (a[5] && w.ground) { w.vy = PULO; w.ground = false; } }
  passo(dt) {
    for (const [id, w] of this.gente) {
      if (id === 'eu') continue; w.visto += dt; if (w.visto > 4) { this.gente.delete(id); continue; } const a = w.alvo; if (a) { a.t += dt; const f = Math.min(a.t, 0.35), k = 1 - Math.exp(-dt * 12), x = a.x + a.vx * f, z = a.z + a.vz * f; if (Math.hypot(x - w.x, z - w.z) > 6) { w.x = x; w.z = z; } else { w.x += a.vx * dt + (x - w.x - a.vx * dt) * k; w.z += a.vz * dt + (z - w.z - a.vz * dt) * k; } w.vx += (a.vx - w.vx) * k; w.vz += (a.vz - w.vz) * k; w.yaw = angle(w.yaw + angle(a.yaw - w.yaw) * k); } this.altura(w, dt);
    }
  }
  corpo() { const w = this.eu, r = v => Math.round(v * 100) / 100; return [r(w.x), r(w.z), r(w.vx), r(w.vz), r(w.yaw), w.ground ? 0 : 1]; }
  /** Até onde a câmera pode recuar sem atravessar tronco, parede ou morro. */
  recuo(x, y, z, fx, fz, sobe, max) { let sob = this.chao.tapa(x, z); /* debaixo de um galho: ele não conta */ for (let d = 0.5, fim = false; !fim; d += 0.25) { if (d >= max) { d = max; fim = true; } const px = x - fx * d, pz = z - fz * d, py = y + sobe * d, l = Math.min(0.32, d * 0.25), t = this.chao.tapa(px, pz) || this.chao.tapa(px + fz * l, pz - fx * l) || this.chao.tapa(px - fz * l, pz + fx * l); if (sob && !t) sob = false; if (t && !sob || this.chao.altura(px, pz) + 0.35 > py && Math.hypot(px, pz) < this.chao.re) return Math.max(0.35, d - 0.4); } return max; }
}
