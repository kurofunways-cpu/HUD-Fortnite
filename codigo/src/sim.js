// Regras do jogo, sem nada de desenho: dá para simular partidas inteiras sem tela.
export const R = 22;                 // raio do tablado
export const BALL_R = 0.40;
export const REACH = 3.4;             // até onde a defesa alcança, sempre igual ao círculo no chão
const BODY = 0.95;                  // a bola encosta no corpo
const SPEED0 = 10.5, SPEED_MAX = 62;
const BLOCK_TIME = 0.4, BLOCK_REST = 0.75;
const RUN = 9.6, DASH = 30, DASH_TIME = 0.17, DASH_REST = 1.6, JUMP = 12.2, GRAV = 34;

export const LEVELS = {
  facil: { name: 'Fácil', base: 0.13, grow: 0.012, from: 14, react: 0.24 },
  medio: { name: 'Médio', base: 0.09, grow: 0.0095, from: 17, react: 0.17 },
  dificil: { name: 'Difícil', base: 0.075, grow: 0.0082, from: 20, react: 0.1 },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const angle = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Sim {
  /** mode: treino (um parceiro que sempre rebate), arena, ou demo (só bots, atrás do menu). */
  constructor({ mode = 'treino', bots = 1, level = 'medio', rnd = Math.random, lives = 3 } = {}) {
    Object.assign(this, { mode, rnd, level: LEVELS[level] || LEVELS.medio });
    this.time = 0; this.hits = 0; this.events = []; this.over = null; this.flight = 0;
    this.people = [];
    const human = mode !== 'demo', n = mode === 'treino' ? 1 : clamp(bots, 1, 5), total = n + (human ? 1 : 0);
    for (let i = 0; i < total; i++) {
      const a = (i / total) * Math.PI * 2, d = total === 2 ? 8 : 12;
      this.people.push({
        id: i, human: human && i === 0, partner: mode === 'treino' ? i > 0 : mode === 'demo' && !i, alive: true, lives: 0, max: mode === 'demo' ? 1 : mode === 'treino' ? lives : n === 1 ? 3 : 2,
        x: Math.sin(a) * d, y: 0, z: Math.cos(a) * d, vx: 0, vy: 0, vz: 0, yaw: a + Math.PI, ground: true,
        block: 0, rest: 0, dash: 0, dashRest: 0, blocks: 0, wx: 0, wz: 0, wt: 0, plan: null, swing: 0, gone: 0,
      });
    }
    for (const p of this.people) p.lives = p.max;
    this.ball = { x: 0, y: 5, z: -R - 5, dx: 0, dy: 0, dz: 1, speed: SPEED0, target: -1, from: -1, age: 0, kind: 'reta', s: 0, left: 30, near: 27, on: false, wait: human ? 3.4 : 0.6 };
    this.count = 3;
  }

  get player() { const p = this.people[0]; return p.human ? p : null; }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  alive() { return this.people.filter(p => p.alive); }
  /** Distância rente ao chão: é a mesma que se vê no círculo, sem truque de altura. */
  dist(p) { const b = this.ball; return Math.hypot(p.x - b.x, p.z - b.z); }
  /** Quanto falta, em segundos, para a bola entrar no alcance, contando a volta que ela ainda vai dar. */
  eta(p) { const b = this.ball; return (b.on && b.target === p.id ? b.near : this.dist(p) - REACH) / b.speed; }

  /** input: {mx, mz, block, jump, dash, aim} — aim é para onde a câmera olha. */
  step(dt, input) {
    if (this.over && this.mode !== 'demo') { this.time += dt; for (const p of this.people) this.body(p, dt, 0, 0); return; }
    this.time += dt;
    for (const p of this.people) {
      if (!p.alive) { p.gone += dt; this.body(p, dt, 0, 0); continue; }
      const i = p.human ? input || {} : this.think(p, dt);
      if (i.jump && p.ground) { p.vy = JUMP; p.ground = false; this.emit('pulo', { who: p.id }); }
      if (i.dash && p.dashRest <= 0) {
        let x = i.mx || 0, z = i.mz || 0, l = Math.hypot(x, z);
        if (l < 0.2) { x = Math.sin(p.yaw); z = Math.cos(p.yaw); l = 1; }
        p.dash = DASH_TIME; p.dashRest = DASH_REST; p.ddx = x / l; p.ddz = z / l;
        this.emit('impulso', { who: p.id });
      }
      if (i.block && p.block <= 0 && p.rest <= 0) { p.block = BLOCK_TIME; p.swing = 0.3; this.emit('bloqueio', { who: p.id }); }
      this.body(p, dt, i.mx || 0, i.mz || 0, i.face);
      if (p.block > 0) { p.block -= dt; if (p.block <= 0) { p.block = 0; p.rest = p.human || !p.partner ? BLOCK_REST : 0.05; } }
      else if (p.rest > 0) p.rest -= dt;
      if (p.dashRest > 0) p.dashRest -= dt;
      if (p.swing > 0) p.swing -= dt;
    }
    this.push();
    this.fly(dt, input);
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
    else if (b.on && b.target === p.id) to = Math.atan2(b.x - p.x, b.z - p.z);
    else if (l > 0.15) to = Math.atan2(mx, mz);
    p.yaw = angle(p.yaw + angle(to - p.yaw) * (1 - Math.exp(-dt * 14)));
  }

  push() {
    const a = this.people;
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
      if (!a[i].alive || !a[j].alive) continue;
      const x = a[j].x - a[i].x, z = a[j].z - a[i].z, d = Math.hypot(x, z) || 0.01;
      if (d < 1.5 && Math.abs(a[i].y - a[j].y) < 1.6) { const k = (1.5 - d) / d / 2; a[i].x -= x * k; a[i].z -= z * k; a[j].x += x * k; a[j].z += z * k; }
    }
  }

  think(p, dt) {
    const b = this.ball, o = {}, foe = this.player && this.player.alive ? this.player : null;
    p.wt -= dt;
    if (p.wt <= 0) {
      p.wt = 1 + this.rnd() * 2;
      if (p.partner && foe) { // o parceiro fica à frente, a uma boa distância
        const a = Math.atan2(p.x - foe.x, p.z - foe.z) + (this.rnd() - 0.5) * 1.3, d = 13 + this.rnd() * 5;
        p.wx = foe.x + Math.sin(a) * d; p.wz = foe.z + Math.cos(a) * d;
        const r = Math.hypot(p.wx, p.wz);
        if (r > R - 3) { p.wx *= (R - 3) / r; p.wz *= (R - 3) / r; if (Math.hypot(p.wx - foe.x, p.wz - foe.z) < 9) { p.wx = -foe.x * 0.7; p.wz = -foe.z * 0.7; } }
      } else { const a = this.rnd() * 6.283, d = Math.sqrt(this.rnd()) * (R - 4); p.wx = Math.sin(a) * d; p.wz = Math.cos(a) * d; }
      if (!p.partner && this.rnd() < 0.18) o.jump = true;
    }
    const x = p.wx - p.x, z = p.wz - p.z, d = Math.hypot(x, z);
    if (d > 0.8) { const s = Math.min(1, d / 3) * (p.partner ? 0.7 : 0.85); o.mx = x / d * s; o.mz = z / d * s; }
    if (b.on && b.target === p.id) {
      if (!p.plan || p.plan.flight !== this.flight) {
        const L = this.level, miss = p.partner ? 0 : b.speed < L.from ? L.base * 0.2 : clamp(L.base + L.grow * (b.speed - L.from), 0, 0.85);
        const fail = this.rnd() < miss;
        // Quem erra aperta cedo demais ou tarde demais, como gente.
        p.plan = { flight: this.flight, at: fail ? (this.rnd() < 0.5 ? 1.05 : -1) : 0.1 + this.rnd() * 0.12, seen: p.partner ? 0 : L.react * (0.7 + this.rnd() * 0.6), jump: !p.partner && this.rnd() < 0.12 };
      }
      const eta = (b.left - BODY) / b.speed;
      if (b.age > p.plan.seen && eta < p.plan.at && p.block <= 0) { o.block = true; p.plan.at = p.partner ? 0.3 : -1; }
      if (p.plan.jump && eta < 0.5) { o.jump = true; p.plan.jump = false; }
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

  serve(wait) { Object.assign(this.ball, { on: false, wait, x: 0, y: 5, z: -R - 5, speed: SPEED0, target: -1, from: -1 }); }

  fly(dt, input) {
    const b = this.ball;
    if (!b.on) {
      if (this.over) return;
      b.wait -= dt;
      const n = Math.ceil(b.wait - 0.4);
      if (this.count > 0 && n < this.count && this.mode !== 'demo') { this.emit('contagem', { n: this.count }); this.count = n; }
      if (b.wait <= 0) {
        b.on = true; b.age = 0; this.flight++;
        b.target = this.mode === 'treino' ? 1 : this.pick(-1);
        this.route('reta', 1);
        this.emit('saque', { target: b.target });
      }
      return;
    }
    let t = this.people[b.target];
    if (!t || !t.alive) { b.target = this.pick(b.from); this.flight++; b.age = 0.2; t = this.people[b.target]; if (!t) return; this.route('reta', 1); this.emit('alvo', { target: b.target }); }
    b.age += dt;
    const v = b.speed * (b.kind === 'tras' ? 1.18 : 1), sub = Math.max(1, Math.ceil(v * dt / 0.3)), low = b.kind === 'baixo';
    for (let i = 0; i < sub; i++) {
      const h = dt / sub, q = b.s, k = 1 - q, ex = t.x + b.e2x, ez = t.z + b.e2z;
      // o caminho é uma curva que termina sempre onde o alvo está agora: ela pode abrir, dar a volta, mas nunca erra nem fica girando
      const gx = 3 * k * k * (b.c1x - b.sx) + 6 * k * q * (ex - b.c1x) + 3 * q * q * (t.x - ex), gz = 3 * k * k * (b.c1z - b.sz) + 6 * k * q * (ez - b.c1z) + 3 * q * q * (t.z - ez), g = Math.max(3, Math.hypot(gx, gz));
      b.s = Math.min(1, q + v * h / g); const x0 = b.x, z0 = b.z, y0 = b.y; [b.x, b.z] = this.at(b.s, t); this.ahead(t);
      const m = Math.hypot(b.x - x0, b.z - z0) || 1e-3; b.dx = (b.x - x0) / m; b.dz = (b.z - z0) / m;
      // altura: sobe ou rasteja no caminho e já está no lugar certo quando entra no círculo
      const f = clamp((b.near - 0.6) / b.n0, 0, 1), end = t.y + (low ? 0.55 : 1.15);
      let y = low ? end + (b.y0 - end) * clamp((f - 0.72) / 0.28, 0, 1) ** 2 - 0.12 * Math.sin(Math.PI * f) : end + (b.y0 - end) * f + b.arc * 4 * f * (1 - f);
      b.y = Math.max(BALL_R, y); b.dy = clamp((b.y - y0) / m, -1, 1);
      const e = this.dist(t);
      if (t.partner && e < REACH * 0.85) { t.block = 0.1; t.swing = 0.3; } // o parceiro do treino nunca erra
      if (t.block > 0 && e < REACH) { this.deflect(t, t.human && input ? input.aim : undefined); return; }
      if ((e < BODY && b.s > 0.6) || b.s >= 1) { this.hit(t); return; } // enquanto dá a volta ela passa por cima, não acerta
    }
  }

  at(q, t) { const b = this.ball, k = 1 - q, A = k * k * k, B = 3 * k * k * q, C = 3 * k * q * q, D = q * q * q; return [A * b.sx + B * b.c1x + C * (t.x + b.e2x) + D * t.x, A * b.sz + B * b.c1z + C * (t.z + b.e2z) + D * t.z]; }
  /** Mede o que falta do caminho: até o alvo (left) e até a beira do círculo (near). */
  ahead(t) {
    const b = this.ball, n = 14; let px = b.x, pz = b.z, len = 0, near = -1, d0 = this.dist(t); if (d0 <= REACH && b.s > 0.6) near = 0;
    for (let i = 1; i <= n; i++) { const q = b.s + (1 - b.s) * i / n, [x, z] = this.at(q, t), m = Math.hypot(x - px, z - pz), d = Math.hypot(x - t.x, z - t.z); if (near < 0 && d <= REACH && q > 0.6) near = len + m * clamp((d0 - REACH) / Math.max(1e-3, d0 - d), 0, 1); len += m; px = x; pz = z; d0 = d; }
    b.left = len; b.near = near < 0 ? Math.max(0, len - REACH) : near;
  }

  /** Traça um voo novo. kind: reta, esq, dir, cima, baixo ou tras. amp: quanto abre (0 a 1). */
  route(kind, amp = 1) {
    const b = this.ball, t = this.people[b.target]; if (!t) return; let ux = t.x - b.x, uz = t.z - b.z; const D = Math.max(3, Math.hypot(ux, uz)); ux /= D; uz /= D; const nx = -uz, nz = ux; // n: direita de quem rebate
    Object.assign(b, { kind, s: 0, sx: b.x, sz: b.z, y0: b.y, arc: 0 });
    const set = (f1, l1, f2, l2) => { b.c1x = b.x + ux * f1 + nx * l1; b.c1z = b.z + uz * f1 + nz * l1; b.e2x = ux * f2 + nx * l2; b.e2z = uz * f2 + nz * l2; }, calm = 1 - clamp((b.speed - 14) / 34, 0, 1);
    const worst = () => { let m = 0; for (let i = 1; i < 10; i++) { const [x, z] = this.at(i / 10, t); m = Math.max(m, Math.hypot(x, z)); } return m; };
    if (kind === 'tras') { // passa por fora e volta pelas costas
      const W = 7.2 + 1.6 * amp; let best = null; for (const s of this.rnd() < 0.5 ? [1, -1] : [-1, 1]) { set(D * 0.42, s * W * 1.35, W * 1.75, s * W * 0.80); const m = worst(); if (!best || m < best[0]) best = [m, s]; } const s = best[1]; set(D * 0.42, s * W * 1.35, W * 1.75, s * W * 0.80); if (best[0] > R + 6.5) return this.route(this.rnd() < 0.5 ? 'cima' : 'baixo', amp); b.arc = 0.5 + calm * 0.8;
    } else {
      const s = kind === 'esq' ? -1 : kind === 'dir' ? 1 : this.rnd() < 0.5 ? -1 : 1, L = kind === 'esq' || kind === 'dir' ? clamp(D * 0.62, 3, 11.5) * (0.45 + 0.55 * amp) : clamp(D * 0.10, 0.3, 1.6) * amp;
      set(D * 0.22, s * L, -D * 0.26, s * L * 0.92);
      if ((kind === 'esq' || kind === 'dir') && worst() > R + 5) return this.route(kind === 'esq' ? 'dir' : 'esq', amp * 0.6);
      b.arc = kind === 'cima' ? clamp(D * 0.30, 2.2, 6) * (0.55 + 0.45 * calm) * (0.75 + 0.25 * amp) : kind === 'baixo' ? 0 : calm * 0.7 * amp;
    }
    this.ahead(t); b.n0 = Math.max(1, b.near);
  }

  deflect(p, aim) {
    const b = this.ball;
    this.hits++; p.blocks++; p.block = 0; p.rest = 0;
    b.from = p.id; b.target = this.pick(p.id, aim); b.age = 0; this.flight++;
    b.speed = Math.min(SPEED_MAX, b.speed * 1.025 + 0.42);
    const t = this.people[b.target]; let kind, amp = 1;
    if (p.human && aim !== undefined && t) { // olhar para o lado dá efeito; bloquear no ar manda por cima
      const side = angle(aim - Math.atan2(t.x - p.x, t.z - p.z)); kind = p.y > 0.5 ? 'cima' : Math.abs(side) < 0.22 ? 'reta' : side > 0 ? 'esq' : 'dir'; amp = kind === 'cima' ? 1 : clamp(Math.abs(side) / 0.9, 0.2, 1);
    } else { [kind, amp] = this.choose(p); }
    b.x = p.x + (b.x - p.x) * 0.5; b.z = p.z + (b.z - p.z) * 0.5; b.y = p.y + 1.25;
    this.route(kind, amp); p.last = b.kind;
    this.emit('rebate', { who: p.id, target: b.target, hits: this.hits, kind: b.kind, speed: b.speed, x: b.x, y: b.y, z: b.z });
  }

  /** Bots variam de propósito: nunca repetem a direção anterior e, depois do aquecimento, usam todas. */
  choose(p) {
    const w = this.hits < 3 ? { reta: 2, esq: 2, dir: 2, cima: 1 } : { reta: 0.8, esq: 2, dir: 2, cima: 1.8, baixo: 1.8, tras: 1.9 }; delete w[p.last];
    let r = this.rnd() * Object.values(w).reduce((a, c) => a + c, 0); for (const k in w) if ((r -= w[k]) <= 0) return [k, 0.55 + this.rnd() * 0.45]; return ['reta', 1];
  }

  hit(p) {
    const b = this.ball;
    p.lives--;
    this.emit('acerto', { who: p.id, x: b.x, y: b.y, z: b.z, lives: p.lives });
    if (p.lives > 0) { this.serve(1.7); return; }
    p.alive = false; p.vx = b.dx * 9; p.vz = b.dz * 9; p.vy = 8; p.ground = false;
    const left = this.alive();
    if (this.mode === 'demo') { if (left.length < 2) for (const q of this.people) { q.alive = true; q.lives = 1; q.gone = 0; q.y = 0; q.vy = 0; q.ground = true; } this.serve(1.2); return; }
    if (p.human || left.length <= 1) { this.over = { win: !p.human, hits: this.hits, blocks: this.people[0].blocks, place: left.length + 1 }; b.on = false; this.emit('fim', this.over); }
    else this.serve(1.5);
  }
}
