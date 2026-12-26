// Junta toque, controle e teclado numa entrada só.
const N = window.Nativo; // ponte com o Android; no navegador, usa a API de controles da web
const dead = v => { const a = Math.abs(v); return a < 0.16 ? 0 : Math.sign(v) * Math.min(1, (a - 0.16) / 0.8); };
// ordem dos botões, igual no Java
const BTN = ['a', 'b', 'x', 'y', 'lb', 'rb', 'start', 'select', 'up', 'down', 'left', 'right', 'lt', 'rt', 'l3', 'r3'];
const WEB = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, select: 8, start: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 };

export class Input {
  constructor() {
    this.pad = { on: false, name: '', lx: 0, ly: 0, rx: 0, ry: 0, held: {}, hit: {} }; this.prev = {}; this.keys = {}; this.keyHit = {};
    this.stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }; this.look = { id: null, x: 0, y: 0 }; this.turn = 0; this.tilt = 0; this.tap = {}; this.usingPad = false; this.lastLook = -9; this.sens = 1; this.escala = 1; this.lado = 0; this.casa = ''; this.toca = false; // toca: encostar na tela também rebate
    addEventListener('keydown', e => { if (e.target && e.target.tagName === 'INPUT') return; if (!e.repeat) this.keyHit[e.code] = true; this.keys[e.code] = true; if (/Arrow|Space|Tab/.test(e.code)) e.preventDefault(); });
    addEventListener('keyup', e => { this.keys[e.code] = false; }); addEventListener('blur', () => { this.keys = {}; });
  }

  /** Liga os controles de toque aos elementos da tela. */
  bind(area, base, knob, buttons) {
    this.base = base; this.knob = knob; this.home = null;
    const start = e => {
      this.usingPad = false; const meu = this.lado ? e.clientX > innerWidth * 0.55 : e.clientX < innerWidth * 0.45; if (this.toca && (!meu || this.stick.id !== null)) this.tap.block = true;
      if (meu && this.stick.id === null) {
        Object.assign(this.stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }); this.drawStick(); base.classList.add('ativo');
      } else if (this.look.id === null) Object.assign(this.look, { id: e.pointerId, x: e.clientX, y: e.clientY });
      try { area.setPointerCapture(e.pointerId); } catch { /* ponteiro de teste */ }
    };
    const move = e => {
      const s = this.stick, l = this.look;
      if (e.pointerId === s.id) {
        const r = this.radius(); let x = e.clientX - s.ox, y = e.clientY - s.oy; const d = Math.hypot(x, y);
        if (d > r) { s.ox += x * (1 - r / d); s.oy += y * (1 - r / d); x *= r / d; y *= r / d; } // a base acompanha o dedo
        s.x = x / r; s.y = y / r; this.drawStick();
      } else if (e.pointerId === l.id) { this.turn -= (e.clientX - l.x) * 0.0062 * this.sens; this.tilt += (e.clientY - l.y) * 0.0035 * this.sens; l.x = e.clientX; l.y = e.clientY; this.lastLook = performance.now(); }
    };
    const end = e => { if (e.pointerId === this.stick.id) { Object.assign(this.stick, { id: null, x: 0, y: 0 }); base.classList.remove('ativo'); base.style.cssText = this.casa; knob.style.transform = ''; } if (e.pointerId === this.look.id) this.look.id = null; };
    area.addEventListener('pointerdown', start); area.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) area.addEventListener(n, end);
    for (const [name, el] of Object.entries(buttons)) el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.usingPad = false; this.tap[name] = true; el.classList.add('aperto'); const up = () => { el.classList.remove('aperto'); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); }; addEventListener('pointerup', up); addEventListener('pointercancel', up); });
  }
  radius() { return Math.min(innerHeight * 0.15, 72) * this.escala; }
  drawStick() { const s = this.stick, r = this.radius(); this.base.style.cssText = this.casa + `;left:${s.ox}px;top:${s.oy}px;right:auto;bottom:auto;--tx:-50%;--ty:-50%;transform-origin:50% 50%`; const k = r / (this.base.offsetWidth / 2.3 || r); this.knob.style.transform = `translate(${s.x * r / k}px,${s.y * r / k}px)`; }
  release() { Object.assign(this.stick, { id: null, x: 0, y: 0 }); this.look.id = null; this.tap = {}; this.turn = this.tilt = 0; if (this.base) { this.base.classList.remove('ativo'); this.base.style.cssText = this.casa; this.knob.style.transform = ''; } }

  poll() {
    const p = this.pad; let held = {}, on = false, name = '', a = [0, 0, 0, 0], latched = 0;
    if (N && N.controle) { // "ligado|botões|apertados desde a última leitura|lx|ly|rx|ry|nome"
      const s = N.controle().split('|'); on = s[0] === '1'; const bits = +s[1]; latched = +s[2]; a = s.slice(3, 7).map(Number); name = s[7] || '';
      BTN.forEach((b, i) => { held[b] = !!(bits & (1 << i)); });
    } else if (navigator.getGamepads) {
      const g = [...navigator.getGamepads()].find(x => x && x.connected); if (g) { on = true; name = g.id; a = [0, 1, 2, 3].map(i => g.axes[i] || 0); for (const b of BTN) { const q = g.buttons[WEB[b]]; held[b] = !!q && (q.pressed || q.value > 0.4); } }
    }
    p.hit = {}; BTN.forEach((b, i) => { if ((held[b] && !this.prev[b]) || latched & (1 << i)) p.hit[b] = true; });
    this.prev = held; p.held = held; p.on = on; p.name = name; [p.lx, p.ly, p.rx, p.ry] = a.map(dead);
    if (Object.keys(p.hit).length || p.lx || p.ly || p.rx || p.ry) this.usingPad = true; else if (!on) this.usingPad = false;
    return p;
  }

  /** O que o jogador quer fazer neste quadro. */
  read(dt) {
    const p = this.pad, k = this.keys, h = this.keyHit, t = this.tap; this.tap = {}; this.keyHit = {};
    let x = p.lx + (p.held.right ? 1 : 0) - (p.held.left ? 1 : 0) + this.stick.x + (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    let y = p.ly + (p.held.down ? 1 : 0) - (p.held.up ? 1 : 0) + this.stick.y + (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    if (p.rx || p.ry || k.KeyQ || k.KeyE) this.lastLook = performance.now();
    const turn = this.turn - (p.rx * 3.4 + (k.KeyE ? 2 : 0) - (k.KeyQ ? 2 : 0)) * dt * this.sens, tilt = this.tilt + p.ry * 1.5 * dt * this.sens; this.turn = this.tilt = 0;
    return { x, y, turn, tilt, block: !!(t.block || p.hit.x || p.hit.rt || p.hit.rb || h.KeyF || h.KeyJ || h.Enter), jump: !!(t.jump || p.hit.a || h.Space), dash: !!(t.dash || p.hit.b || p.hit.lb || p.hit.lt || h.ShiftLeft || h.KeyK), pause: !!(t.pause || p.hit.start || h.Escape || h.KeyP), olho: !!(t.olho || p.hit.y || h.KeyV), mic: !!(t.mic || p.hit.select || h.KeyM) };
  }
}
/** onde: 1 celular, 2 controle, 3 os dois */
export function vibrate(ms, force = 160, onde = 3) { if (N && N.vibrar) N.vibrar(ms, force, onde); else if (navigator.vibrate) navigator.vibrate(ms); }
