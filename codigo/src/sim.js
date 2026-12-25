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
  dificil: { name: 'Difícil', base: 0.03, grow: 0.005, from: 25, react: 0.1 },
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
    this.ball = { x: 0, y: 5, z: -R - 5, dx: 0, dy: 0, dz: 1, speed: SPEED0, target: -1, from: -1, age: 0, y0: 5, d0: 30, side: 0, arc: 0, on: false, wait: human ? 3.4 : 0.6 };
    this.count = 3;
  }

  get player() { const p = this.people[0]; return p.human ? p : null; }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  alive() { return this.people.filter(p => p.alive); }
  /** Distância rente ao chão: é a mesma que se vê no círculo, sem truque de altura. */
  dist(p) { const b = this.ball; return Math.hypot(p.x - b.x, p.z - b.z); }
  /** Quanto falta, em segundos, para a bola entrar no alcance. */
  eta(p) { return (this.dist(p) - REACH) / this.ball.speed; }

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
      const eta = (this.dist(p) - BODY) / b.speed;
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
        this.aimAt(0, 0);
        this.emit('saque', { target: b.target });
      }
      return;
    }
    let t = this.people[b.target];
    if (!t || !t.alive) { b.target = this.pick(b.from); this.flight++; b.age = 0.2; t = this.people[b.target]; if (!t) return; this.aimAt(b.side, 0); this.emit('alvo', { target: b.target }); }
    b.age += dt;
    if (b.age > 1.5) b.speed = Math.min(SPEED_MAX, b.speed + dt * 9); // correr não adianta para sempre
    const sub = Math.max(1, Math.ceil(b.speed * dt / 0.3));
    for (let i = 0; i < sub; i++) {
      const h = dt / sub; let x = t.x - b.x, z = t.z - b.z; const d = Math.hypot(x, z) || 0.001; x /= d; z /= d;
      // Sai aberta para um lado e vai fechando; o ângulo diminui com a distância, então ela nunca passa direto nem dá volta.
      const f = clamp((d - BODY) / b.d0, 0, 1), a = b.side * f * Math.max(0, 1 - b.age * 0.5), c = Math.cos(a), s = Math.sin(a);
      b.dx = x * c + z * s; b.dz = z * c - x * s;
      b.x += b.dx * b.speed * h; b.z += b.dz * b.speed * h;
      // Altura: sempre termina no peito; o arco é baixo e some quando a bola fica rápida.
      const y = (t.y + 1.15) * (1 - f) + b.y0 * f + b.arc * 4 * f * (1 - f); b.dy = clamp((y - b.y) / (b.speed * h || 1), -1, 1); b.y = Math.max(BALL_R, y);
      const e = this.dist(t);
      if (t.partner && e < REACH * 0.85) { t.block = 0.1; t.swing = 0.3; } // o parceiro do treino nunca erra
      if (t.block > 0 && e < REACH) { this.deflect(t, t.human && input ? input.aim : undefined); return; }
      if (e < BODY) { this.hit(t); return; }
    }
  }

  /** Começa um voo novo a partir de onde a bola está. */
  aimAt(side, arc) { const b = this.ball, t = this.people[b.target]; b.side = side; b.arc = arc; b.y0 = b.y; b.d0 = t ? Math.max(4, this.dist(t)) : 20; }

  deflect(p, aim) {
    const b = this.ball;
    this.hits++; p.blocks++; p.block = 0; p.rest = 0;
    b.from = p.id; b.target = this.pick(p.id, aim); b.age = 0; this.flight++;
    b.speed = Math.min(SPEED_MAX, b.speed * 1.025 + 0.42);
    const t = this.people[b.target], calm = 1 - clamp((b.speed - 12) / 26, 0, 1); let side;
    if (p.human && aim !== undefined && t) side = clamp(angle(aim - Math.atan2(t.x - p.x, t.z - p.z)), -0.95, 0.95); // olhar para o lado dá efeito
    else side = (this.rnd() < 0.5 ? -1 : 1) * (0.15 + this.rnd() * 0.75) * (p.partner ? 0.8 : 1);
    b.x = p.x + (b.x - p.x) * 0.5; b.z = p.z + (b.z - p.z) * 0.5; b.y = p.y + 1.25;
    this.aimAt(side * (0.45 + calm * 0.55), calm * (0.4 + this.rnd() * 1.1));
    this.emit('rebate', { who: p.id, target: b.target, hits: this.hits, speed: b.speed, x: b.x, y: b.y, z: b.z });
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
