// Todos os sons são feitos na hora, sem arquivos: tampa, apito, batucada.
let ctx, master, music, fx, noise;
const S = { sound: true, music: true };

export function unlock() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ctx = new C({ latencyHint: 'interactive' }); master = ctx.createDynamicsCompressor(); master.connect(ctx.destination);
    fx = ctx.createGain(); music = ctx.createGain(); fx.connect(master); music.connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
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
  /** a tampa: o tom sobe conforme a sequência */
  tampa(streak, vol = 1) {
    if (!ready()) return; const t = ctx.currentTime, f = 520 * Math.pow(2, Math.min(streak, 24) / 24);
    [[1, 0.42, 0.24], [1.51, 0.34, 0.2], [2.37, 0.26, 0.15], [3.19, 0.18, 0.11], [4.6, 0.1, 0.08]].forEach(([k, d, v]) => tone(f * k, t, d, v * vol)); hiss(t, 0.05, 0.7 * vol, 3800, { q: 0.7 }); tone(170, t, 0.12, 0.5 * vol, { to: 70 });
  },
  armar() { if (ready()) hiss(ctx.currentTime, 0.13, 0.22, 900, { to: 2600, q: 1.4 }); },
  alerta() { if (ready()) tone(1250, ctx.currentTime, 0.07, 0.12, { type: 'triangle' }); },
  tomou() { if (!ready()) return; const t = ctx.currentTime; tone(230, t, 0.38, 0.8, { to: 45, type: 'triangle' }); hiss(t, 0.2, 0.7, 700, { to: 160, q: 0.6 }); tone(620, t + 0.05, 0.4, 0.12, { to: 190, type: 'square' }); },
  pulo() { if (ready()) tone(260, ctx.currentTime, 0.14, 0.16, { to: 520, type: 'triangle' }); },
  impulso() { if (ready()) hiss(ctx.currentTime, 0.22, 0.32, 2200, { to: 420, q: 0.9 }); },
  conta(last) { if (!ready()) return; const t = ctx.currentTime; tone(last ? 1180 : 590, t, last ? 0.35 : 0.12, 0.3, { type: 'triangle' }); },
  apito() { if (!ready()) return; const t = ctx.currentTime; for (let i = 0; i < 9; i++) tone(2300 + (i % 2) * 130, t + i * 0.028, 0.035, 0.1, { type: 'square' }); },
  toque() { if (ready()) tone(840, ctx.currentTime, 0.05, 0.14, { type: 'triangle' }); },
  venceu() { if (!ready()) return; const t = ctx.currentTime; [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, t + i * 0.11, 0.24, 0.24, { type: 'triangle' })); },
  perdeu() { if (!ready()) return; const t = ctx.currentTime; [440, 392, 330, 262].forEach((f, i) => tone(f, t + i * 0.15, 0.26, 0.22, { type: 'triangle' })); },
};

// batucada: surdo, tamborim e ganzá; acelera junto com a bola
const TAMB = [1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0], SURDO = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0], AGOGO = [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 2, 0, 1, 1, 0, 2];
let step = 0, next = 0;
export function beat(speed, calm) {
  if (!ready() || !S.music) { next = 0; return; }
  const now = ctx.currentTime; if (next < now - 0.2) next = now + 0.05;
  const bpm = calm ? 92 : Math.min(138, 98 + speed * 0.55), d = 60 / bpm / 4;
  while (next < now + 0.14) {
    const i = step % 16, t = next, bar = (step >> 4) % 4;
    if (SURDO[i]) tone(SURDO[i] === 2 ? 66 : 84, t, 0.34, 0.85, { to: 48, out: music });
    if (TAMB[i] && !calm) { tone(1500, t, 0.035, 0.2, { type: 'triangle', out: music, to: 1100 }); hiss(t, 0.02, 0.22, 5200, { out: music }); }
    hiss(t, 0.035, i % 4 === 2 ? 0.2 : 0.09, 8200, { q: 0.8, out: music });
    if (AGOGO[i] && bar > 1 && !calm) { const f = AGOGO[i] === 1 ? 830 : 1110; tone(f, t, 0.12, 0.1, { out: music }); tone(f * 2.68, t, 0.07, 0.05, { out: music }); }
    next += i % 2 ? d * 0.94 : d * 1.06; step++;
  }
}
