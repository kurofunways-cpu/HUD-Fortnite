// Todos os sons são feitos na hora, sem arquivos: escudo, bola, cachoeira, pássaros e tambores.
let ctx, master, music, fx, noise, agua;
const S = { sound: true, music: true };

export function unlock() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ctx = new C({ latencyHint: 'interactive' }); master = ctx.createDynamicsCompressor(); master.connect(ctx.destination);
    fx = ctx.createGain(); music = ctx.createGain(); fx.connect(master); music.connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // cachoeira: ruído contínuo, mais forte perto da água
    agua = ctx.createGain(); agua.gain.value = 0; for (const [f, q, v] of [[420, 0.5, 0.5], [1500, 0.4, 0.24]]) { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; s.playbackRate.value = f < 900 ? 0.6 : 0.93; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = v; s.connect(b).connect(g).connect(agua); s.start(); } agua.connect(fx);
    levels();
  }
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
}
export function setSound(o) { Object.assign(S, o); levels(); }
export function hush(on) { if (ctx) on ? ctx.suspend() : ctx.resume(); }
function levels() { if (ctx) { fx.gain.value = S.sound ? 0.85 : 0; music.gain.value = S.music ? 0.3 : 0; } }

function tone(f, t, dur, vol, { type = 'sine', to = f, out = fx, attack = 0.002 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function hiss(t, dur, vol, freq, { q = 1, to = freq, type = 'bandpass', out = fx } = {}) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (to !== freq) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.6); s.stop(t + dur + 0.02);
}
const ready = () => ctx && ctx.state === 'running';

export const play = {
  /** o escudo: batida grave com um resto de metal; o tom sobe conforme a sequência */
  escudo(streak, vol = 1) {
    if (!ready()) return; const t = ctx.currentTime, f = 250 * Math.pow(2, Math.min(streak, 24) / 24);
    [[1, 0.38, 0.30], [2.02, 0.26, 0.17], [2.94, 0.34, 0.09], [4.21, 0.24, 0.06], [6.3, 0.12, 0.05]].forEach(([k, d, v]) => tone(f * k, t, d, v * vol)); hiss(t, 0.06, 0.75 * vol, 1500, { q: 0.6 }); tone(130, t, 0.18, 0.85 * vol, { to: 48 }); hiss(t + 0.01, 0.35, 0.10 * vol, 3200, { to: 700, q: 0.8 });
  },
  armar() { if (ready()) hiss(ctx.currentTime, 0.13, 0.22, 900, { to: 2600, q: 1.4 }); },
  alerta() { if (!ready()) return; const t = ctx.currentTime; tone(196, t, 0.16, 0.30, { to: 392, type: 'triangle' }); tone(784, t + 0.02, 0.10, 0.07); },
  tomou() { if (!ready()) return; const t = ctx.currentTime; tone(230, t, 0.38, 0.8, { to: 45, type: 'triangle' }); hiss(t, 0.2, 0.7, 700, { to: 160, q: 0.6 }); tone(620, t + 0.05, 0.4, 0.12, { to: 190, type: 'square' }); },
  pulo() { if (ready()) tone(260, ctx.currentTime, 0.14, 0.16, { to: 520, type: 'triangle' }); },
  impulso() { if (ready()) hiss(ctx.currentTime, 0.22, 0.32, 2200, { to: 420, q: 0.9 }); },
  conta(last) { if (!ready()) return; const t = ctx.currentTime; tone(last ? 1180 : 590, t, last ? 0.35 : 0.12, 0.3, { type: 'triangle' }); },
  apito() { if (!ready()) return; const t = ctx.currentTime; for (let i = 0; i < 9; i++) tone(2300 + (i % 2) * 130, t + i * 0.028, 0.035, 0.1, { type: 'square' }); },
  toque() { if (ready()) tone(840, ctx.currentTime, 0.05, 0.14, { type: 'triangle' }); },
  venceu() { if (!ready()) return; const t = ctx.currentTime; [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, t + i * 0.11, 0.24, 0.24, { type: 'triangle' })); },
  perdeu() { if (!ready()) return; const t = ctx.currentTime; [440, 392, 330, 262].forEach((f, i) => tone(f, t + i * 0.15, 0.26, 0.22, { type: 'triangle' })); },
};

/** Som do lugar: água conforme a distância e um pássaro de vez em quando. */
let bird = 0;
export function ambiente(dist, calm) {
  if (!ready()) return; const t = ctx.currentTime; agua.gain.setTargetAtTime(0.05 + 0.42 / (1 + dist * dist * 0.0016), t, 0.4);
  if (t < bird) return; if (bird) { const k = Math.random(), f = 1900 + Math.random() * 1500, v = (calm ? 0.05 : 0.028) * (0.5 + Math.random() * 0.5), n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) { const q = t + 0.05 + i * (k < 0.5 ? 0.13 : 0.21); tone(f * (1 + (i % 2) * 0.12), q, 0.09, v, { to: f * (k < 0.33 ? 1.35 : k < 0.66 ? 0.78 : 1.12), attack: 0.02 }); } } bird = t + 2 + Math.random() * 6;
}

// tambores: grave, tom e chocalho; aceleram junto com a bola
const GRAVE = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0], TOM = [0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 0, 2, 0, 1, 1], SEM = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
let step = 0, next = 0;
export function beat(speed, calm) {
  if (!ready() || !S.music || calm) { next = 0; return; }
  const now = ctx.currentTime; if (next < now - 0.2) next = now + 0.05; const heat = Math.min(1, Math.max(0, (speed - 12) / 34)), d = 60 / (92 + heat * 40) / 4;
  while (next < now + 0.14) {
    const i = step % 16, t = next, bar = (step >> 4) % 4;
    if (GRAVE[i]) { tone(88, t, 0.42, 0.95, { to: 42, out: music }); hiss(t, 0.05, 0.16, 240, { out: music, q: 0.7 }); }
    if (TOM[i] && (bar % 2 || heat > 0.25)) { const f = TOM[i] === 2 ? 168 : 126; tone(f, t, 0.24, 0.5, { to: f * 0.62, out: music }); hiss(t, 0.03, 0.12, 900, { out: music }); }
    if (SEM[i] && heat > 0.12) hiss(t, 0.045, 0.05 + 0.10 * heat, 6200, { q: 0.9, out: music });
    next += d; step++;
  }
}
