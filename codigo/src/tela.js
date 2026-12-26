// O layout do toque: cada peça da tela pode mudar de lugar, tamanho e transparência. Os lugares ficam guardados em fração da tela, então servem em qualquer celular.
const $ = s => document.querySelector(s), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// peça: nome, ponto que fica preso ao lugar escolhido (0 a 1 na largura e na altura) e se é botão de toque
export const PECAS = { base: ['Joystick', 0.5, 0.5, 1], bbloqueio: ['Block', 0.5, 0.5, 1], bpulo: ['Jump', 0.5, 0.5, 1], bimpulso: ['Dash', 0.5, 0.5, 1], bpausa: ['Pause', 0.5, 0.5, 1], bmic: ['Mic', 0.5, 0.5, 1], vidas: ['Lives', 0, 0.5], vivos: ['Player list', 0, 0], placar: ['Score', 0.5, 0.5], kmh: ['Ball speed', 1, 0.5], mortos: ['Bots taken down', 1, 0.5], falantes: ["Who's talking", 1, 0] };
export const vazio = () => ({ s: 1, o: 1, p: {} });

export class Layout {
  constructor(store, save, input, mudou) { Object.assign(this, { store, save, input, mudou }); this.sel = 'bbloqueio'; this.arrasta = null; store.tela = Object.assign(vazio(), store.tela); this.aplica(); }
  get L() { return this.store.tela; }
  peca(id) { return this.L.p[id] || {}; }
  aplica(so) {
    const g = clamp(this.L.s, 0.6, 1.3); document.documentElement.style.setProperty('--g', g); this.input.escala = g * (this.peca('base').s || 1); this.input.lado = (this.peca('base').x || 0) >= 0.5 ? 1 : 0;
    for (const id in PECAS) { if (so && so !== id) continue; const [, ax, ay, botao] = PECAS[id], q = this.peca(id), o = (q.o === undefined ? 1 : q.o) * (botao ? this.L.o : 1), e = $('#' + id), S = { '--s': q.s && q.s !== 1 ? q.s : '', '--o': o < 1 ? o.toFixed(2) : '' }; if (q.x !== undefined) Object.assign(S, { left: (q.x * 100).toFixed(2) + '%', top: (q.y * 100).toFixed(2) + '%', right: 'auto', bottom: 'auto', '--tx': -ax * 100 + '%', '--ty': -ay * 100 + '%', 'transform-origin': ax * 100 + '% ' + ay * 100 + '%' });
      let css = ''; for (const k in S) if (S[k] !== '') css += k + ':' + S[k] + ';'; if (id === 'base') this.input.casa = css; e.style.cssText = css; }
  }
  /** Muda a peça escolhida. Transparência em passos de 10, até quase sumir. */
  tamanho(d) { const q = this.guarda(); q.s = clamp(Math.round(((q.s || 1) + d * 0.1) * 10) / 10, 0.5, 2); this.aplica(this.sel); this.cabe(); this.save(); }
  transp(d) { const q = this.guarda(); q.o = clamp(Math.round(((q.o === undefined ? 1 : q.o) - d * 0.1) * 10) / 10, 0.1, 1); this.aplica(this.sel); this.save(); }
  guarda() { return this.L.p[this.sel] || (this.L.p[this.sel] = {}); }
  zera(tudo) { if (tudo) this.store.tela = vazio(); else delete this.L.p[this.sel]; this.aplica(); this.save(); this.mudou(); }
  escolhe(id) { this.sel = id; for (const k in PECAS) $('#' + k).classList.toggle('marcada', this.aberto && k === id); this.mudou(); if (this.aberto && !this.arrasta) this.afasta(); }
  proximo(d = 1) { const K = Object.keys(PECAS); this.escolhe(K[(K.indexOf(this.sel) + d + K.length) % K.length]); }
  abre(sim) { this.aberto = sim; this.arrasta = null; $('#jogo').classList.toggle('editando', sim); document.body.classList.toggle('mexe', sim); this.escolhe(this.sel); }
  /** Leva a peça escolhida para outro lugar, sem deixar sair da tela. */
  move(dx, dy) {
    const e = $('#' + this.sel), [, ax, ay] = PECAS[this.sel], r = e.getBoundingClientRect(), W = innerWidth, H = innerHeight, x = clamp(r.left + dx, 0, Math.max(0, W - r.width)), y = clamp(r.top + dy, 0, Math.max(0, H - r.height)), q = this.guarda(); q.x = (x + ax * r.width) / W; q.y = (y + ay * r.height) / H; this.aplica(this.sel);
  }
  cabe() { if (this.peca(this.sel).x !== undefined) this.move(0, 0); }
  // ---------- dedo
  desce(e) {
    const f = e.target.closest && e.target.closest('#ferramentas'); if (f) { if (e.target.closest('button')) return false; const r = f.getBoundingClientRect(); this.arrasta = { id: e.pointerId, f, dx: e.clientX - r.left - r.width / 2, dy: e.clientY - r.top - r.height / 2 }; return true; } // o próprio quadro também anda
    const p = e.target.closest && e.target.closest(Object.keys(PECAS).map(k => '#' + k).join()); if (!p) return false; this.escolhe(p.id); const r = p.getBoundingClientRect(); this.arrasta = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top }; return true; }
  anda(e) { const a = this.arrasta; if (!a || a.id !== e.pointerId) return; if (a.f) { const w = a.f.offsetWidth / 2, h = a.f.offsetHeight / 2; a.f.style.left = clamp(e.clientX - a.dx, w, innerWidth - w) + 'px'; a.f.style.top = clamp(e.clientY - a.dy, h, innerHeight - h) + 'px'; return; } const r = $('#' + this.sel).getBoundingClientRect(); this.move(e.clientX - a.dx - r.left, e.clientY - a.dy - r.top); }
  sobe(e) { if (this.arrasta && this.arrasta.id === e.pointerId) { if (e.type === 'pointerup') this.anda(e); const f = this.arrasta.f; this.arrasta = null; this.save(); if (!f) this.afasta(); } }
  /** O quadro de ajustes fica onde atrapalha menos, e nunca em cima da peça escolhida se houver outro lugar. */
  afasta() {
    const f = $('#ferramentas'), R = Object.keys(PECAS).map(k => [$('#' + k).getBoundingClientRect(), k === this.sel ? 6 : 1]), w = f.offsetWidth, h = f.offsetHeight, W = innerWidth, H = innerHeight, tapa = (x, y) => R.reduce((s, [r, p]) => s + p * Math.max(0, Math.min(r.right, x + w / 2) - Math.max(r.left, x - w / 2)) * Math.max(0, Math.min(r.bottom, y + h / 2) - Math.max(r.top, y - h / 2)), 0); let best = null;
    for (const [x, y] of [[0.5, 0.52], [0.36, 0.52], [0.64, 0.52], [0.5, 0.28], [0.5, 0.72], [0.28, 0.3], [0.72, 0.3], [0.28, 0.72], [0.72, 0.72]]) { const a = clamp(x * W, w / 2 + 8, W - w / 2 - 8), b = clamp(y * H, h / 2 + 8, H - h / 2 - 8), t = tapa(a, b); if (!best || t < best[2] - 1) best = [a, b, t]; if (!t) break; } f.style.left = best[0] + 'px'; f.style.top = best[1] + 'px';
  }
}
