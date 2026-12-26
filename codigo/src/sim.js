// Regras do jogo, sem nada de desenho: dá para simular partidas inteiras sem tela.
// A mesma classe serve para jogar sozinho e para o online: lá, cada aparelho decide só o que é seu (dono) e o anfitrião (manda) cuida dos bots e dos saques.
export const R = 22;                 // raio do tablado
export const BALL_R = 0.40;
export const REACH = 3.4;             // até onde a defesa alcança, sempre igual ao círculo no chão
export const POSSE = 3;               // segundos que o escolhido tem para lançar a bola
const BODY = 0.95;                  // a bola encosta no corpo
export const SPEED0 = 10.5, SPEED_MAX = 62;
const BLOCK_TIME = 0.4, BLOCK_REST = 0.75;
const RUN = 9.6, DASH = 30, DASH_TIME = 0.17, DASH_REST = 1.6, JUMP = 12.2, GRAV = 34;
const ARRANQUE = 0.16;              // depois da rebatida a bola ganha velocidade neste tempo, sem tranco

export const LEVELS = {
  facil: { name: 'Easy', base: 0.15, grow: 0.0142, from: 13, react: 0.24 },
  medio: { name: 'Medium', base: 0.10, grow: 0.0106, from: 16, react: 0.17 },
  dificil: { name: 'Hard', base: 0.065, grow: 0.0078, from: 20, react: 0.1 },
  online: { name: 'Hard', base: 0.024, grow: 0.0037, from: 27, react: 0.055 }, // só no online: acima do difícil. Lá a bola acelera mais, então com os números do difícil eles caíam cedo demais
};

export const RETORNO = 2.8; // segundos até voltar, quando o dono liga essa regra
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const angle = a => Math.atan2(Math.sin(a), Math.cos(a));

/** Jeitos de bot: distância que gosta, coragem, inquietação, gosto por pular e por usar o impulso, dedos por segundo. */
const JEITOS = [
  { nome: 'calmo', dist: 13, passo: 0.62, troca: 3.2, pula: 0.05, corre: 0.05, dedo: 4 },
  { nome: 'inquieto', dist: 10, passo: 0.95, troca: 1.3, pula: 0.16, corre: 0.16, dedo: 8 },
  { nome: 'atrevido', dist: 7.5, passo: 0.88, troca: 2.2, pula: 0.09, corre: 0.22, dedo: 7 },
  { nome: 'esquivo', dist: 15.5, passo: 0.82, troca: 1.9, pula: 0.12, corre: 0.12, dedo: 6 },
  { nome: 'rodador', dist: 11.5, passo: 0.92, troca: 5.5, pula: 0.07, corre: 0.09, dedo: 5 },
];

export class Sim {
  /** mode: treino (um parceiro que sempre rebate), arena ou online (com lista de quem joga). */
  constructor({ mode = 'treino', bots = 1, level = 'medio', rnd = Math.random, lives = 3, lista = null } = {}) {
    Object.assign(this, { mode, rnd, level: LEVELS[level] || LEVELS.medio });
    this.time = 0; this.hits = 0; this.events = []; this.over = null; this.flight = 0; this.manda = true; this.lag = null; this.primeiro = -1; this.veloz = 1; this.solto = false; this.volta = null; // primeiro: o primeiro a cair nesta rodada; veloz: ritmo da bola; solto: o seu boneco não vira sozinho para a bola; volta(p): esta pessoa cai e retorna? (regra do dono, no online)
    const n = mode === 'treino' ? 1 : clamp(bots, 1, 5), L = lista || Array.from({ length: n + 1 }, (_, i) => ({ bot: i > 0 })), total = lista ? lista.filter(q => !q.fora).length : L.length;
    this.people = L.map((q, i) => {
      const k = q.lugar === undefined ? i : q.lugar, a = (k / Math.max(1, total)) * Math.PI * 2, d = total === 2 ? 8 : 12, j = JEITOS[Math.floor(rnd() * JEITOS.length)];
      return {
        id: i, lugar: k, net: q.net || null, human: !q.bot && !q.remoto, remoto: !!q.remoto, bot: !!q.bot, partner: mode === 'treino' && i > 0, alive: !q.fora, fora: !!q.fora, lives: 0, max: mode === 'treino' ? lives : total === 2 ? 3 : 2, retorno: 0,
        x: Math.sin(a) * d, y: 0, z: Math.cos(a) * d, vx: 0, vy: 0, vz: 0, yaw: a + Math.PI, ground: true,
        block: 0, rest: 0, dash: 0, dashRest: 0, ddx: Math.sin(a + Math.PI), ddz: Math.cos(a + Math.PI), blocks: 0, plan: null, swing: 0, gone: q.fora ? 9 : 0, toques: [], cpsRede: 0,
        jeito: j, ia: { lado: rnd() < 0.5 ? -1 : 1, t: rnd() * 2, mx: 0, mz: 0, f: rnd() * 9, para: 0, solta: 0.6 + rnd() * 1.3, dedo: 0 },
      };
    });
    for (const p of this.people) p.lives = p.fora ? 0 : p.max;
    this.ball = { x: 0, y: 1.2, z: 0, dx: 0, dy: 0, dz: 1, speed: SPEED0, target: -1, from: -1, age: 0, kind: 'reta', s: 0, left: 30, near: 27, n0: 27, on: false, wait: 0.9, posse: -1, tempo: 0, espera: 0, vai: 1 };
  }

  get player() { const p = this.people[0]; return p.human ? p : null; }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  alive() { return this.people.filter(p => p.alive); }
  /** Quem decide por esta pessoa é este aparelho? */
  dono(p) { return !p.remoto && (!p.bot || this.manda); }
  /** Toques no botão de bloquear no último segundo. */
  cps(p) { if (p.remoto) return p.cpsRede; while (p.toques.length && p.toques[0] <= this.time - 1) p.toques.shift(); return p.toques.length; }
  /** Distância rente ao chão: é a mesma que se vê no círculo, sem truque de altura. */
  dist(p) { const b = this.ball; return Math.hypot(p.x - b.x, p.z - b.z); }
  /** Quanto falta, em segundos, para a bola entrar no alcance, contando a curva que ela ainda vai fazer. */
  eta(p) { const b = this.ball, foge = p.vx * b.dx + p.vz * b.dz; return (b.on && b.target === p.id ? b.near : this.dist(p) - REACH) / Math.max(b.speed * 0.15, b.speed - (b.on ? clamp(foge, -RUN, RUN) : 0)); } // correr para longe dela atrasa a chegada

  /** input: {mx, mz, block, jump, dash, aim} — aim é para onde a câmera olha. */
  step(dt, input) {
    this.time += dt;
    if (this.over) { for (const p of this.people) this.body(p, dt, 0, 0); return; }
    for (const p of this.people) {
      if (!p.alive) { p.gone += dt; if (!p.fora) this.body(p, dt, 0, 0); if (p.retorno) this.espera(p, dt); continue; }
      if (p.remoto) { this.longe(p, dt); continue; }
      const b = this.ball, i = p.human ? input || {} : this.think(p, dt);
      if (i.jump && p.ground) { p.vy = JUMP; p.ground = false; this.emit('pulo', { who: p.id }); }
      if (i.dash && p.dashRest <= 0) {
        let x = i.mx || 0, z = i.mz || 0, l = Math.hypot(x, z);
        if (l < 0.2) { x = Math.sin(p.yaw); z = Math.cos(p.yaw); l = 1; }
        p.dash = DASH_TIME; p.dashRest = DASH_REST; p.ddx = x / l; p.ddz = z / l;
        this.emit('impulso', { who: p.id });
      }
      if (i.block) { p.toques.push(this.time); if (p.block <= 0 && p.rest <= 0) { p.block = BLOCK_TIME; p.swing = 0.3; this.emit('bloqueio', { who: p.id }); } }
      this.body(p, dt, i.mx || 0, i.mz || 0, p.human && b.posse === p.id && i.aim !== undefined ? i.aim : i.face);
      this.tempos(p, dt);
    }
    this.push(); this.fly(dt, input);
  }
  tempos(p, dt) {
    if (p.block > 0) { p.block -= dt; if (p.block <= 0) { p.block = 0; p.rest = p.partner ? 0.05 : BLOCK_REST; } } else if (p.rest > 0) p.rest -= dt;
    if (p.dashRest > 0) p.dashRest -= dt; if (p.swing > 0) p.swing -= dt;
  }

  body(p, dt, mx, mz, face) {
    const l = Math.hypot(mx, mz), k = l > 1 ? 1 / l : 1;
    if (p.dash > 0) { p.dash -= dt; p.vx = p.ddx * DASH; p.vz = p.ddz * DASH; }
    else {
      const a = 1 - Math.exp(-dt * (p.ground ? 13 : 5));
      p.vx += (mx * k * RUN - p.vx) * a; p.vz += (mz * k * RUN - p.vz) * a;
    }
    p.x += p.vx * dt; p.z += p.vz * dt;
    if (!p.ground) { p.vy -= GRAV * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = 0; p.vy = 0; p.ground = true; this.emit('pouso', { who: p.id }); } }
    const r = Math.hypot(p.x, p.z), max = R - 0.9;
    if (r > max) { p.x *= max / r; p.z *= max / r; }
    if (!p.alive) return;
    // Olha para a bola quando ela vem; senão, para onde anda.
    const b = this.ball;
    let to = p.yaw;
    if (face !== undefined) to = face;
    else if (b.on && b.target === p.id && !(p.human && this.solto)) to = Math.atan2(b.x - p.x, b.z - p.z);
    else if (l > 0.15) to = Math.atan2(mx, mz);
    p.yaw = angle(p.yaw + angle(to - p.yaw) * (1 - Math.exp(-dt * (p.bot ? 10 : 14))));
  }

  /** Quem joga em outro aparelho: segue as posições recebidas, prevendo o que falta. */
  longe(p, dt) {
    const a = p.alvo; if (a) {
      a.t += dt; const f = Math.min(a.t, 0.35), k = 1 - Math.exp(-dt * 14), x = a.x + a.vx * f, z = a.z + a.vz * f, far = Math.hypot(x - p.x, z - p.z) > 7;
      if (far) { p.x = x; p.z = z; } else { p.x += a.vx * dt + (x - p.x - a.vx * dt) * k; p.z += a.vz * dt + (z - p.z - a.vz * dt) * k; }
      p.vx += (a.vx - p.vx) * k; p.vz += (a.vz - p.vz) * k; p.yaw = angle(p.yaw + angle(a.yaw - p.yaw) * k);
      const r = Math.hypot(p.x, p.z), max = R - 0.9; if (r > max) { p.x *= max / r; p.z *= max / r; }
    }
    if (!p.ground) { p.vy -= GRAV * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = 0; p.vy = 0; p.ground = true; this.emit('pouso', { who: p.id }); } }
    if (p.dash > 0) p.dash -= dt; this.tempos(p, dt);
  }

  push() {
    const a = this.people;
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
      if (!a[i].alive || !a[j].alive) continue;
      const x = a[j].x - a[i].x, z = a[j].z - a[i].z, d = Math.hypot(x, z) || 0.01;
      if (d < 1.5 && Math.abs(a[i].y - a[j].y) < 1.6) { const k = (1.5 - d) / d, u = a[i].remoto ? 0 : a[j].remoto ? 1 : 0.5, w = a[j].remoto ? 0 : 1 - u; a[i].x -= x * k * u; a[i].z -= z * k * u; a[j].x += x * k * w; a[j].z += z * k * w; }
    }
  }

  // ---------------------------------------------------------------- bots
  /** Vontades somadas (rodear, manter distância, fugir da beirada, sair do aperto) viram uma corrida contínua, sem ir e voltar em linha reta. */
  think(p, dt) {
    const b = this.ball, o = {}, A = p.ia, J = p.jeito, foe = this.player && this.player.alive ? this.player : null, mira = b.on && b.target === p.id, dono = b.posse === p.id; let wx = 0, wz = 0, ritmo = J.passo;
    A.t -= dt; A.f += dt;
    if (A.t <= 0) { A.t = J.troca * (0.6 + this.rnd() * 0.9); if (this.rnd() < 0.62) A.lado = -A.lado; A.para = this.rnd() < 0.20 ? 0.35 + this.rnd() * 0.6 : 0; if (!p.partner && !mira && this.rnd() < J.pula) o.jump = true; if (!p.partner && !mira && this.rnd() < J.corre) A.quer = 1; }
    if (A.para > 0) A.para -= dt;
    // em volta de quem ele roda: do parceiro de treino, do dono da bola ou do meio do grupo
    let cx = 0, cz = 0, n = 0; if (p.partner && foe) { cx = foe.x; cz = foe.z; } else { const f = b.on && b.from >= 0 && b.from !== p.id ? this.people[b.from] : null; for (const q of this.people) if (q !== p && q.alive) { const w = q === f ? 2.2 : 1; cx += q.x * w; cz += q.z * w; n += w; } if (n) { cx /= n; cz /= n; } }
    let x = p.x - cx, z = p.z - cz, d = Math.hypot(x, z) || 0.01; x /= d; z /= d; const quero = p.partner ? 13 : J.dist * (0.9 + 0.18 * Math.sin(A.f * 0.43 + p.id));
    wx += -z * A.lado * 0.85 + x * clamp((quero - d) / 4.5, -1, 1) * 1.0; wz += x * A.lado * 0.85 + z * clamp((quero - d) / 4.5, -1, 1) * 1.0;
    wx += Math.sin(A.f * 0.9 + p.id * 2.1) * 0.35; wz += Math.cos(A.f * 0.7 + p.id * 1.3) * 0.35; // cada um tem o seu balanço
    let aperto = 0; for (const q of this.people) if (q !== p && q.alive) { const ex = p.x - q.x, ez = p.z - q.z, e = Math.hypot(ex, ez) || 0.01, k = clamp((5.2 - e) / 3.4, 0, 1); wx += ex / e * k * 2.1; wz += ez / e * k * 2.1; aperto = Math.max(aperto, k); }
    if (mira) { // de lado para a bola, abrindo ângulo; se ela vem forte, recua para ganhar tempo
      const ex = p.x - b.x, ez = p.z - b.z, e = Math.hypot(ex, ez) || 0.01, forte = clamp((b.speed - 18) / 30, 0, 1); wx = wx * 0.35 - ez / e * A.lado * 0.8 + ex / e * (0.25 + forte * 0.7); wz = wz * 0.35 + ex / e * A.lado * 0.8 + ez / e * (0.25 + forte * 0.7); ritmo = Math.max(ritmo, 0.75 + forte * 0.25); if (b.near < 3) ritmo *= 0.55;
    }
    const r = Math.hypot(p.x, p.z), beira = clamp((r - (R - 5.5)) / 4, 0, 1.6); // perto da borda vira para dentro, sem parar nela
    if (beira > 0) { const ux = p.x / r, uz = p.z / r, fora = wx * ux + wz * uz; if (fora > 0) { wx -= ux * fora * Math.min(1, beira); wz -= uz * fora * Math.min(1, beira); } wx -= ux * beira * 0.9; wz -= uz * beira * 0.9; if (beira > 0.8 && !mira) A.lado = (-uz * wx + ux * wz) >= 0 ? A.lado : -A.lado; }
    const l = Math.hypot(wx, wz) || 1; ritmo *= p.partner ? 0.72 : 1; if (dono) ritmo *= 0.45; if (A.para > 0 && !mira && aperto < 0.3) ritmo = 0; ritmo *= 0.82 + 0.18 * Math.sin(A.f * 1.7 + p.id);
    const k = 1 - Math.exp(-dt * 4.2); A.mx += (wx / l * ritmo - A.mx) * k; A.mz += (wz / l * ritmo - A.mz) * k; o.mx = A.mx; o.mz = A.mz;
    if (A.quer && p.dashRest <= 0 && !dono) { A.quer = 0; o.dash = true; }
    if (!p.partner && aperto > 0.85 && p.dashRest <= 0 && this.rnd() < dt * 2.5) o.dash = true; // grudou em alguém: sai de perto
    // para onde olha: a bola, quem vai receber, ou para onde corre
    const olho = b.on ? b : null; if (dono) { const q = this.people[A.alvo] && this.people[A.alvo].alive && A.alvo !== p.id ? this.people[A.alvo] : this.people[A.alvo = this.pick(p.id)]; if (q) o.face = Math.atan2(q.x - p.x, q.z - p.z); } else if (olho && !mira) { const f = Math.atan2(olho.x - p.x, olho.z - p.z); if (Math.hypot(p.vx, p.vz) < 5 || Math.abs(angle(f - p.yaw)) < 1.2) o.face = f; }
    // lançar a bola que está na frente dele
    if (dono) { if (b.tempo < POSSE - A.solta && p.block <= 0) o.block = true; return o; }
    if (mira) {
      if (!p.plan || p.plan.flight !== this.flight) {
        const L = this.level, miss = p.partner ? 0 : b.speed < L.from ? L.base * 0.2 : clamp(L.base + L.grow * (b.speed - L.from), 0, 0.85), fail = this.rnd() < miss;
        // Quem erra aperta cedo demais ou tarde demais, como gente.
        p.plan = { flight: this.flight, at: fail ? (b.left / b.speed > 1.05 && this.rnd() < 0.5 ? 1.05 : -1) : 0.1 + this.rnd() * 0.12, seen: p.partner ? 0 : L.react * (0.7 + this.rnd() * 0.6), jump: !p.partner && this.rnd() < J.pula * 1.4, foge: fail && this.rnd() < 0.5, falhou: fail };
      }
      const eta = (b.left - BODY) / b.speed;
      if (b.age > p.plan.seen && eta < p.plan.at && p.block <= 0) { o.block = true; p.plan.at = p.partner ? 0.3 : -1; A.dedo = 1 / J.dedo; }
      else if (p.block > 0 && b.speed > 20) { A.dedo -= dt; if (A.dedo <= 0) { A.dedo = (0.7 + this.rnd() * 0.6) / J.dedo; o.block = true; } } // bola rápida: continua apertando, como gente faz
      if (p.plan.jump && eta < 0.5) { o.jump = true; p.plan.jump = false; }
      if (p.plan.foge && eta < 0.32 && p.dashRest <= 0) { o.dash = true; p.plan.foge = false; }
    }
    return o;
  }

  pick(from, aim) {
    const c = this.alive().filter(p => p.id !== from);
    if (!c.length) return -1;
    const f = this.people[from];
    if (f && aim !== undefined) { // o jogador escolhe mirando com a câmera
      let best = c[0], v = 9;
      for (const p of c) { const e = Math.abs(angle(Math.atan2(p.x - f.x, p.z - f.z) - aim)); if (e < v) { v = e; best = p; } }
      return best.id;
    }
    return c[Math.floor(this.rnd() * c.length)].id;
  }

  // ---------------------------------------------------------------- saque: a bola aparece na frente de alguém
  serve(wait) { Object.assign(this.ball, { on: false, wait, posse: -1, target: -1, from: -1, speed: SPEED0 * this.veloz }); }
  /** A bola aparece na frente de quem foi sorteado: ele tem 3 segundos para lançar. */
  chama(id) {
    const b = this.ball, p = this.people[id]; if (!p) return; Object.assign(b, { on: false, posse: id, tempo: POSSE, target: -1, from: -1, speed: SPEED0 * this.veloz, x: this.frente(p)[0], z: this.frente(p)[1], y: p.y + 1.35 }); this.flight++; p.block = 0; p.rest = 0; if (p.bot) p.ia.solta = 0.5 + this.rnd() * 1.5;
    this.emit('posse', { who: id });
  }
  /** Na frente, um pouco para a direita, para o corpo não tapar a bola. */
  frente(p) { const s = Math.sin(p.yaw), c = Math.cos(p.yaw); return [p.x + s * 2.1 - c * 0.75, p.z + c * 2.1 + s * 0.75]; }
  naMao(dt, input) {
    const b = this.ball, p = this.people[b.posse]; if (!p || !p.alive) { if (this.manda) this.serve(0.3); return; }
    b.tempo -= dt; const k = 1 - Math.exp(-dt * 13), [x, z] = this.frente(p), y = p.y + 1.35 + Math.sin(this.time * 3.2) * 0.07; b.x += p.vx * dt * (1 - k) + (x - b.x) * k; b.z += p.vz * dt * (1 - k) + (z - b.z) * k; b.y += (y - b.y) * k;
    if (this.dono(p) && p.block > 0) this.sai(p, p.human && input ? input.aim : undefined, 'lance');
    else if (b.tempo <= 0 && this.manda) { b.from = p.id; b.target = this.pick(p.id); if (b.target < 0) return; b.age = 0; b.vai = 0; b.on = true; b.posse = -1; this.flight++; const [q, amp] = this.choose(p, 1); this.route(q, amp); this.emit('saque', { who: p.id, target: b.target, kind: b.kind }); }
  }

  fly(dt, input) {
    const b = this.ball;
    if (!b.on) {
      if (b.posse >= 0) return this.naMao(dt, input);
      b.wait -= dt; if (b.wait <= 0 && this.manda) { const c = this.alive(); if (c.length) this.chama(c[Math.floor(this.rnd() * c.length)].id); }
      return;
    }
    let t = this.people[b.target];
    if (!t || !t.alive) { if (!this.manda) return; b.target = this.pick(b.from); this.flight++; b.age = 0.2; t = this.people[b.target]; if (!t) return; this.route('reta', 1); this.emit('alvo', { target: b.target }); }
    b.age += dt; b.vai = Math.min(1, b.vai + dt / ARRANQUE); const meu = this.dono(t);
    let v = b.speed * (0.30 + 0.70 * b.vai * (2 - b.vai)); if (!meu && b.atraso) v *= b.fator; // alvo em outro aparelho: chega junto com a resposta dele
    const sub = Math.max(1, Math.ceil(v * dt / 0.3)), low = b.kind === 'baixo', h = v * dt / sub;
    for (let i = 0; i < sub; i++) {
      // a curva termina sempre onde o alvo está agora, mas a bola anda sempre a mesma distância por instante: correr ou dar impulso não a acelera
      const x0 = b.x, z0 = b.z, y0 = b.y, q = b.s; let [x, z] = this.at(q, t), d = Math.hypot(x - x0, z - z0);
      if (d >= h) { b.x += (x - x0) / d * h; b.z += (z - z0) / d * h; }
      else {
        const g = this.ritmo(q, t); let s = Math.min(1, q + (h - d) / g); for (let j = 0; j < 4; j++) { [x, z] = this.at(s, t); d = Math.hypot(x - x0, z - z0); const e = h - d; if (Math.abs(e) < h * 0.01) break; s = clamp(s + e / Math.max(3, this.ritmo(s, t)), q, 1); }
        [x, z] = this.at(s, t); d = Math.hypot(x - x0, z - z0); const k = d > h ? h / d : 1; b.x += (x - x0) * k; b.z += (z - z0) * k; b.s = s;
      }
      this.ahead(t); const m = Math.hypot(b.x - x0, b.z - z0) || 1e-3; b.dx = (b.x - x0) / m; b.dz = (b.z - z0) / m;
      // altura: sobe ou rasteja no caminho e já está no lugar certo quando entra no círculo
      const f = clamp((b.near - 0.6) / b.n0, 0, 1), end = t.y + (low ? 0.55 : 1.15);
      const y = low ? end + (b.y0 - end) * clamp((f - 0.72) / 0.28, 0, 1) ** 2 - 0.12 * Math.sin(Math.PI * f) : end + (b.y0 - end) * f + b.arc * 4 * f * (1 - f);
      b.y = Math.max(BALL_R, y); b.dy = clamp((b.y - y0) / m, -1, 1);
      const e = this.dist(t);
      if (!meu) { if (e < BODY + 0.35 || b.s >= 1) { b.x = x0; b.z = z0; b.y = y0; b.espera += dt; if (this.manda && b.espera > 2.6) this.hit(t); return; } continue; }
      if (t.partner && e < REACH * 0.85) { t.block = 0.1; t.swing = 0.3; } // o parceiro do treino nunca erra
      if (t.block > 0 && e < REACH) { this.sai(t, t.human && input ? input.aim : undefined, 'rebate'); return; }
      if (e < BODY || b.s >= 1) { this.hit(t); return; }
    }
  }

  at(q, t) { const b = this.ball, k = 1 - q, A = k * k * k, B = 3 * k * k * q, C = 3 * k * q * q, D = q * q * q; return [A * b.sx + B * b.c1x + C * (t.x + b.e2x) + D * t.x, A * b.sz + B * b.c1z + C * (t.z + b.e2z) + D * t.z]; }
  ritmo(q, t) { const b = this.ball, k = 1 - q, ex = t.x + b.e2x, ez = t.z + b.e2z; return Math.max(3, Math.hypot(3 * k * k * (b.c1x - b.sx) + 6 * k * q * (ex - b.c1x) + 3 * q * q * (t.x - ex), 3 * k * k * (b.c1z - b.sz) + 6 * k * q * (ez - b.c1z) + 3 * q * q * (t.z - ez))); }
  /** Mede o que falta do caminho: até o alvo (left) e até a beira do círculo (near). */
  ahead(t) {
    const b = this.ball, n = 14; let px = b.x, pz = b.z, len = 0, near = -1, d0 = this.dist(t); if (d0 <= REACH) near = 0;
    for (let i = 1; i <= n; i++) { const q = b.s + (1 - b.s) * i / n, [x, z] = this.at(q, t), m = Math.hypot(x - px, z - pz), d = Math.hypot(x - t.x, z - t.z); if (near < 0 && d <= REACH) near = len + m * clamp((d0 - REACH) / Math.max(1e-3, d0 - d), 0, 1); len += m; px = x; pz = z; d0 = d; }
    b.left = len; b.near = near < 0 ? Math.max(0, len - REACH) : near;
  }

  /** Traça um voo novo. kind: reta, esq, dir, cima, baixo, largaE ou largaD (curva bem aberta, que entra de lado). amp: quanto abre (0 a 1).
   *  Nenhuma passa do alvo: medidos na direção dele, todos os pontos da curva ficam entre quem rebateu e quem recebe. */
  route(kind, amp = 1) {
    const b = this.ball, t = this.people[b.target]; if (!t) return; let ux = t.x - b.x, uz = t.z - b.z; const D0 = Math.hypot(ux, uz), D = Math.max(1, D0); ux /= D; uz /= D; const nx = -uz, nz = ux; // n: direita de quem rebate
    Object.assign(b, { kind, s: 0, sx: b.x, sz: b.z, y0: b.y, arc: 0, espera: 0, atraso: 0, fator: 1 });
    const set = (f1, l1, f2, l2) => { b.c1x = b.x + ux * f1 + nx * l1; b.c1z = b.z + uz * f1 + nz * l1; b.e2x = ux * f2 + nx * l2; b.e2z = uz * f2 + nz * l2; }, calm = 1 - clamp((b.speed - 14) / 34, 0, 1);
    const worst = () => { let m = 0; for (let i = 1; i < 10; i++) { const [x, z] = this.at(i / 10, t); m = Math.max(m, Math.hypot(x, z)); } return m; }, larga = kind === 'largaE' || kind === 'largaD';
    if (larga) { const s = kind === 'largaE' ? -1 : 1, L = clamp(D * 0.62, 2, 10.5) * (0.75 + 0.25 * amp); set(D * 0.30, s * L * 1.15, -D * 0.04, s * L); if (worst() > R + 5) return this.route(kind === 'largaE' ? 'dir' : 'esq', amp * 0.7); b.arc = 0.3 + calm * 0.5; }
    else {
      const s = kind === 'esq' ? -1 : kind === 'dir' ? 1 : this.rnd() < 0.5 ? -1 : 1, lado = kind === 'esq' || kind === 'dir', L = lado ? clamp(D * 0.62, 1.5, 11.5) * (0.45 + 0.55 * amp) : clamp(D * 0.10, 0.2, 1.6) * amp;
      set(D * 0.22, s * L, -D * 0.26, s * L * 0.92);
      if (lado && worst() > R + 5) return this.route(amp > 0.4 ? kind === 'esq' ? 'dir' : 'esq' : 'reta', amp * 0.6);
      b.arc = kind === 'cima' ? clamp(D * 0.30, 1.2, 6) * (0.55 + 0.45 * calm) * (0.75 + 0.25 * amp) : kind === 'baixo' ? 0 : calm * 0.7 * amp;
    }
    this.ahead(t); b.n0 = Math.max(1, b.near); this.ajusta(t);
  }
  /** Online: se quem recebe joga longe, a bola aqui demora o tempo a mais que a resposta leva para voltar. */
  ajusta(t) { const b = this.ball, L = !this.dono(t) && this.lag ? this.lag(b.from, b.target) : 0; b.atraso = L; b.fator = L ? clamp(b.left / (b.left + b.speed * L), 0.35, 1) : 1; }

  /** A bola sai da mão de p: rebatida ou lançamento. Sai de onde está, sem salto, e ganha velocidade num instante. */
  sai(p, aim, tipo) {
    const b = this.ball; p.block = 0; p.rest = 0; p.swing = 0.3;
    // no online quem já saiu está esperando: a rodada esquenta mais rápido
    if (tipo === 'rebate') { this.hits++; p.blocks++; b.speed = Math.min(SPEED_MAX, this.mode === 'online' ? b.speed * 1.032 + 0.55 * this.veloz : b.speed * 1.025 + 0.42); }
    b.from = p.id; b.target = this.pick(p.id, aim); if (b.target < 0) return; b.age = 0; b.vai = 0; b.on = true; b.posse = -1; this.flight++;
    const t = this.people[b.target]; let kind, amp = 1;
    if (p.human && aim !== undefined && t) { // olhar para o lado dá efeito; bloquear no ar manda por cima
      const side = angle(aim - Math.atan2(t.x - p.x, t.z - p.z)); kind = p.y > 0.5 ? 'cima' : Math.abs(side) < 0.22 ? 'reta' : side > 0 ? 'esq' : 'dir'; amp = kind === 'cima' ? 1 : clamp(Math.abs(side) / 0.9, 0.2, 1); if (Math.abs(side) > 1.05 && kind !== 'cima') kind = side > 0 ? 'largaE' : 'largaD';
    } else { [kind, amp] = this.choose(p); }
    this.route(kind, amp); p.last = b.kind;
    this.emit(tipo, { who: p.id, target: b.target, hits: this.hits, kind: b.kind, speed: b.speed, x: b.x, y: b.y, z: b.z });
  }

  /** Bots variam de propósito: nunca repetem a direção anterior e, depois do aquecimento, usam todas. */
  choose(p) {
    const w = this.hits < 3 ? { reta: 2, esq: 2, dir: 2, cima: 1 } : { reta: 0.8, esq: 1.7, dir: 1.7, cima: 1.9, baixo: 1.9, largaE: 1, largaD: 1 }; delete w[p.last];
    let r = this.rnd() * Object.values(w).reduce((a, c) => a + c, 0); for (const k in w) if ((r -= w[k]) <= 0) return [k, 0.55 + this.rnd() * 0.45]; return ['reta', 1];
  }

  hit(p) {
    const b = this.ball;
    p.lives--; b.on = false; this.flight++;
    this.emit('acerto', { who: p.id, de: b.target === p.id ? b.from : -1, x: b.x, y: b.y, z: b.z, lives: p.lives });
    this.depois(p);
  }
  /** Quem caiu e vai voltar: quem comanda a sala chama de volta na hora certa. Nos outros aparelhos, se o chamado não vier, desiste de esperar. */
  espera(p, dt) { p.retorno -= dt; if (this.manda && p.retorno <= 0) this.renasce(p.id, p.max); else if (p.retorno < -2.5) p.retorno = 0; else if (!p.retorno) p.retorno = -1e-3; }
  /** Falta alguém voltar? Então a rodada ainda não acabou. */
  get voltam() { return this.people.some(p => p.retorno); }
  /** De volta à arena, no lugar de onde a pessoa começou. */
  renasce(id, vidas) {
    const p = this.people[id]; if (!p || p.fora || this.over) return false; const n = this.people.filter(q => !q.fora).length, k = p.lugar, a = k / Math.max(1, n) * Math.PI * 2, d = n === 2 ? 8 : 12;
    Object.assign(p, { alive: true, lives: vidas || p.max, retorno: 0, gone: 0, x: Math.sin(a) * d, y: 0, z: Math.cos(a) * d, vx: 0, vy: 0, vz: 0, yaw: angle(a + Math.PI), ground: true, block: 0, rest: 0, dash: 0, dashRest: 0, swing: 0, plan: null, alvo: null }); this.emit('voltou', { who: id, lives: p.lives }); return true;
  }
  /** O dono mudou as vidas, talvez no meio da partida: quem está de pé ganha ou perde a diferença, sem cair por isso. de(p): quantas, ou 0 para o normal. */
  mudaVidas(de) { const total = this.people.filter(p => !p.fora).length; for (const p of this.people) { const max = de(p) || (total === 2 ? 3 : 2); if (p.fora || p.max === max) continue; const d = max - p.max; p.max = max; if (p.alive) p.lives = clamp(p.lives + d, 1, max); } }
  /** O que vem depois de alguém levar a bola: outra vida, saída da partida ou fim. */
  depois(p) {
    const b = this.ball;
    if (p.lives > 0) { this.serve(1.3); return; }
    p.alive = false; p.vx = b.dx * 9; p.vz = b.dz * 9; p.vy = 8; p.ground = false; this.serve(1.4); const left = this.alive(); if (this.volta && this.mode === 'online' && this.volta(p)) p.retorno = RETORNO; else if (this.primeiro < 0) this.primeiro = p.id;
    if (this.mode === 'online') { if (this.manda && left.length <= 1 && !this.voltam) this.fim(left[0]); return; }
    if (p.human || left.length <= 1) { this.over = { win: !p.human, hits: this.hits, blocks: this.people[0].blocks, place: left.length + 1 }; this.emit('fim', this.over); }
  }
  fim(v) { if (this.over) return; for (const p of this.people) p.retorno = 0; const eu = this.people[0]; this.over = { win: !!v && v.id === 0 && !eu.fora, who: v ? v.id : -1, hits: this.hits, blocks: eu.blocks, place: 0 }; this.serve(9); this.emit('fim', this.over); }

  // ---------------------------------------------------------------- o que chega dos outros aparelhos
  /** Tudo o que define o voo atual, para outro aparelho repetir igual. */
  voo() { const b = this.ball, r = v => Math.round(v * 100) / 100; return { f: this.flight, de: b.from, para: b.target, k: b.kind, v: r(b.speed), h: this.hits, p: [b.sx, b.sz, b.y0, b.c1x, b.c1z, b.e2x, b.e2z, b.arc, b.n0].map(r) }; }
  recebeVoo(m, tipo) {
    const b = this.ball, p = this.people[m.de], t = this.people[m.para]; if (!t || !p) return false; const [sx, sz, y0, c1x, c1z, e2x, e2z, arc, n0] = m.p;
    Object.assign(b, { on: true, posse: -1, from: m.de, target: m.para, kind: m.k, speed: m.v, x: sx, z: sz, y: y0, sx, sz, y0, c1x, c1z, e2x, e2z, arc, n0, s: 0, age: 0, vai: 0, espera: 0 }); this.flight = m.f; this.hits = m.h;
    if (tipo === 'rebate') p.blocks++; p.block = 0; p.swing = 0.3; p.rest = 0; this.ahead(t); this.ajusta(t); this.emit(tipo, { who: m.de, target: m.para, hits: m.h, kind: m.k, speed: m.v, x: sx, y: y0, z: sz }); return true;
  }
  recebeAcerto(id, vidas, f) { const p = this.people[id]; if (!p || !p.alive) return false; const b = this.ball; const de = b.target === id ? b.from : -1; b.on = false; this.flight = f; p.lives = vidas; this.emit('acerto', { who: id, de, x: p.x - b.dx * 0.8, y: p.y + 1.15, z: p.z - b.dz * 0.8, lives: vidas }); this.depois(p); return true; }
  /** Alguém saiu da sala no meio da partida. */
  sumiu(id) { const p = this.people[id]; if (!p) return; p.retorno = 0; p.foi = true; if (!p.alive) return; p.alive = false; p.lives = 0; p.gone = 1.9; if (this.manda && !this.over) { const left = this.alive(); if (left.length <= 1 && !this.voltam) this.fim(left[0]); else if (this.ball.posse === id || (this.ball.on && this.ball.target === id)) this.serve(0.6); } this.emit('saiu', { who: id }); }
}
