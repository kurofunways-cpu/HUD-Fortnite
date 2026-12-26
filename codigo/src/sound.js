// Todos os sons são feitos na hora, sem arquivos: escudo, espada, tiro, bola, o som de cada lugar e a música.
import { parry, salaDePedra, PARRY } from './parry.js';
import { VOZ, PEDACOS } from './muda.js';
let ctx, master, music, fx, noise, agua, eco, voz, baixa, medidor, onda, topo = -90, vozVol = 1, tema = 'selva'; const batidas = {}, gravados = new Map(), falando = new Set(); let fala = null;
export const estilo = id => { tema = id; };
const S = { sound: true, music: true };

export function unlock() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ctx = new C({ latencyHint: 'interactive' }); master = ctx.createDynamicsCompressor(); { const g = ctx.createGain(), w = ctx.createWaveShaper(), c = new Float32Array(513); for (let i = 0; i < 513; i++) c[i] = Math.tanh((i / 256 - 1) * 2); g.gain.value = 0.5; w.curve = c; master.connect(g); g.connect(w); w.connect(ctx.destination); medidor = ctx.createAnalyser(); medidor.fftSize = 2048; w.connect(medidor); onda = new Float32Array(2048); } // arredonda os picos: nada estoura
    fx = ctx.createGain(); music = ctx.createGain(); fx.connect(master); baixa = ctx.createGain(); music.connect(baixa); baixa.connect(master); voz = ctx.createGain(); voz.gain.value = vozVol; voz.connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // cachoeira: ruído contínuo, mais forte perto da água
    agua = ctx.createGain(); agua.gain.value = 0; for (const [f, q, v] of [[420, 0.5, 0.5], [1500, 0.4, 0.24]]) { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; s.playbackRate.value = f < 900 ? 0.6 : 0.93; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = v; s.connect(b).connect(g).connect(agua); s.start(); } agua.connect(fx);
    // as rebatidas são calculadas uma vez só: três versões de cada, para não soar igual toda hora
    eco = ctx.createConvolver(); { const [a, b] = salaDePedra(ctx.sampleRate), q = ctx.createBuffer(2, a.length, ctx.sampleRate); q.copyToChannel(a, 0); q.copyToChannel(b, 1); eco.normalize = true; eco.buffer = q; const g = ctx.createGain(); g.gain.value = 0.34; eco.connect(g); g.connect(fx); }
    const L = []; for (const t of ['escudo', 'espada', 'fogo']) for (let i = 0; i < 3; i++) L.push([t, i]); const faz = () => { const q = L.shift(); if (!q || !ctx) return; const [a, b] = parry(q[0], ctx.sampleRate, q[1] + 1, tema === 'ruinas' ? 0.891 : 1), u = ctx.createBuffer(2, a.length, ctx.sampleRate); u.copyToChannel(a, 0); u.copyToChannel(b, 1); (batidas[q[0]] = batidas[q[0]] || [])[q[1]] = u; if (q[1] || L.length > 6) setTimeout(faz, 25); else setTimeout(faz, 60); }; faz(); faz(); faz();
    levels(); setTimeout(() => { try { const b = atob(VOZ), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); const p = ctx.decodeAudioData(u.buffer, q => { fala = q; }, () => {}); if (p && p.catch) p.catch(() => {}); } catch { /* sem a voz, o resto continua */ } }, 900); // a voz do "muda muda" (src/muda.js)
  }
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
}
// ---------- voz: por onde ela sai, o quanto o jogo está alto agora e a música que abaixa quando alguém fala
export const saidaVoz = () => ctx && ctx.state === 'running' ? { ctx, out: voz } : null;
export function volumeVoz(v) { vozVol = v; if (voz) voz.gain.value = v; }
export function nivel() { if (!ctx || ctx.state !== 'running') return -90; medidor.getFloatTimeDomainData(onda); let s = 0; for (let i = 0; i < 2048; i++) s += onda[i] * onda[i]; const d = 10 * Math.log10(s / 2048 + 1e-9); return topo = Number.isFinite(d) ? Math.max(d, topo - 3) : -90; }
/** Só para os testes: o volume em cada ponto do caminho do som (NaN = algum nó quebrou). */
export function sonda() { if (!ctx) return null; if (!sonda.a) { sonda.a = {}; for (const [k, n] of Object.entries({ fx, music, eco, agua, baixa, voz, master })) { const a = ctx.createAnalyser(); a.fftSize = 2048; n.connect(a); sonda.a[k] = a; } sonda.a.saida = medidor; } const o = { estado: ctx.state, taxa: ctx.sampleRate, t: +ctx.currentTime.toFixed(1) }, f = new Float32Array(2048); for (const k in sonda.a) { sonda.a[k].getFloatTimeDomainData(f); let s = 0; for (const x of f) s += x * x; o[k] = Number.isFinite(s) ? +(10 * Math.log10(s / 2048 + 1e-9)).toFixed(1) : 'NaN'; } return o; }
export function abaixa(sim) { if (baixa) baixa.gain.setTargetAtTime(sim ? 0.35 : 1, ctx.currentTime, 0.12); }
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
let cine = false;
/** Na cena da cova a música some. */
export function cinema(on) { if (on === cine || !ctx) return; cine = on; music.gain.cancelScheduledValues(ctx.currentTime); music.gain.setTargetAtTime(on ? 0 : S.music ? 0.3 : 0, ctx.currentTime, on ? 0.15 : 0.6); }
const ready = () => ctx && ctx.state === 'running';
/** Terra que treme: ruído bem grave que cresce e some. */
function ronco(t, dur, vol) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), o = ctx.createOscillator(), h = ctx.createGain(); s.buffer = noise; s.loop = true; s.playbackRate.value = 0.35; f.type = 'lowpass'; f.frequency.value = 95; f.Q.value = 0.8; o.frequency.value = 7.3; h.gain.value = vol * 0.35; o.connect(h).connect(g.gain); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g).connect(fx); s.start(t); s.stop(t + dur + 0.05);
  { const s2 = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain(); s2.buffer = noise; s2.loop = true; s2.playbackRate.value = 0.5; b.type = 'bandpass'; b.frequency.value = 260; b.Q.value = 0.9; v.gain.value = 0.9; s2.connect(b).connect(v).connect(g); s2.start(t); s2.stop(t + dur + 0.05); } // o alto-falante do celular não toca o grave: a mesma terra um pouco mais aguda
  o.start(t); o.stop(t + dur + 0.05); h.gain.setValueAtTime(vol * 0.35, t + dur * 0.7); h.gain.linearRampToValueAtTime(0, t + dur * 0.95); }
/** Garganta de morto: três serras desafinadas e chiado passando pela forma de uma boca que abre. */
function gemido(t, dur, vol, f0, f1, grito = false) {
  const g = ctx.createGain(), sai = ctx.createGain(), w = ctx.createWaveShaper(), c = new Float32Array(257); for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 3.2); w.curve = c; g.gain.value = 0.34; g.connect(w); sai.gain.setValueAtTime(0.0001, t); sai.gain.linearRampToValueAtTime(vol, t + dur * (grito ? 0.10 : 0.25)); sai.gain.setValueAtTime(vol, t + dur * 0.5); sai.gain.exponentialRampToValueAtTime(0.0001, t + dur); sai.connect(fx); if (eco) { const e = ctx.createGain(); e.gain.value = 0.5; sai.connect(e); e.connect(eco); }
  for (const [fa, fb, q, v] of grito ? [[420, 760, 4, 1.0], [980, 1350, 6, 0.7], [2300, 2700, 7, 0.35]] : [[300, 430, 5, 1.0], [760, 900, 7, 0.45], [2100, 2200, 8, 0.12]]) { const b = ctx.createBiquadFilter(), m = ctx.createGain(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(fa, t); b.frequency.linearRampToValueAtTime(fb, t + dur * 0.3); b.frequency.linearRampToValueAtTime(fa * 0.8, t + dur); m.gain.value = v; w.connect(b).connect(m).connect(sai); }
  const trem = ctx.createOscillator(), tg = ctx.createGain(); trem.type = 'square'; trem.frequency.setValueAtTime(grito ? 31 : 23, t); trem.frequency.linearRampToValueAtTime(grito ? 19 : 14, t + dur); tg.gain.value = 0.20; trem.connect(tg).connect(g.gain); trem.start(t); trem.stop(t + dur + 0.05); for (const d of [1, 1.013, 0.502]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * d * 0.85, t); o.frequency.linearRampToValueAtTime(f0 * d, t + dur * 0.18); o.frequency.exponentialRampToValueAtTime(f1 * d, t + dur); o.connect(g); o.start(t); o.stop(t + dur + 0.05); }
  const s = ctx.createBufferSource(), sg = ctx.createGain(); s.buffer = noise; s.loop = true; sg.gain.value = grito ? 0.55 : 0.30; s.connect(sg).connect(g); s.start(t); s.stop(t + dur + 0.05);
}

export const play = {
  /** A rebatida. O tom sobe em escala conforme a sequência; de = de quem é (id do online) e quem gravou o próprio som ouve o seu. */
  golpe(tipo, streak, vol = 1, de = 'eu') {
    if (!ready()) return; const t = ctx.currentTime, meu = gravados.get(de), l = batidas[tipo] || batidas.escudo; if (!meu && !l) return; const s = ctx.createBufferSource(), g = ctx.createGain(), e = ctx.createGain(); s.buffer = meu || l.filter(Boolean)[Math.floor(Math.random() * l.filter(Boolean).length)];
    if (!meu) { const E = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], k = Math.min(streak, 40) / 4, i = Math.floor(k), semi = E[Math.min(E.length - 1, i)] * 0.5; s.playbackRate.value = 2 ** (semi / 12) * (0.994 + Math.random() * 0.012); }
    g.gain.value = (meu ? 1.15 : tipo === 'fogo' ? 0.95 : 0.85) * vol; e.gain.value = meu ? 0.15 : vol > 0.6 ? 0.55 : 0.9; s.connect(g); g.connect(fx); g.connect(e); e.connect(eco); s.start(t);
    if (vol > 0.6 && !meu) { const m = music.gain; m.cancelScheduledValues(t); m.setValueAtTime(S.music ? 0.12 : 0, t); m.linearRampToValueAtTime(S.music ? 0.3 : 0, t + 0.35); } // a música abre espaço para a batida
  },
  /** apertou o botão */
  prepara(tipo) { if (!ready()) return; const t = ctx.currentTime; if (tipo === 'espada') { hiss(t, 0.20, 0.42, 700, { to: 3600, q: 1.1 }); hiss(t + 0.05, 0.16, 0.20, 2600, { to: 900, q: 1.6 }); } else if (tipo === 'fogo') { hiss(t, 0.022, 0.5, 3400, { q: 2 }); tone(1500, t, 0.025, 0.12, { type: 'square', to: 700 }); hiss(t + 0.035, 0.03, 0.35, 2200, { q: 2.4 }); } else play.armar(); },
  /** tiro no vazio */
  tiro(vol = 1) {
    if (!ready()) return; const t = ctx.currentTime;
    hiss(t, 0.035, 0.46 * vol, 3800, { q: 0.4 }); hiss(t, 0.22, 0.5 * vol, 900, { to: 130, q: 0.4, type: 'lowpass' }); tone(150, t, 0.24, 0.46 * vol, { to: 38 }); hiss(t + 0.10, 0.5, 0.14 * vol, 700, { to: 220, q: 0.7 }); hiss(t + 0.24, 0.6, 0.08 * vol, 480, { to: 160, q: 0.8 });
  },
  armar() { if (ready()) hiss(ctx.currentTime, 0.13, 0.22, 900, { to: 2600, q: 1.4 }); },
  alerta() { if (!ready()) return; const t = ctx.currentTime; tone(196, t, 0.16, 0.30, { to: 392, type: 'triangle' }); tone(784, t + 0.02, 0.10, 0.07); },
  tomou(vol = 1) { if (!ready() || vol < 0.03) return; const t = ctx.currentTime; tone(230, t, 0.38, 0.8 * vol, { to: 45, type: 'triangle' }); hiss(t, 0.2, 0.7 * vol, 700, { to: 160, q: 0.6 }); tone(620, t + 0.05, 0.4, 0.12 * vol, { to: 190, type: 'square' }); },
  /** A bola no corpo: pancada seca, pano rasgando e respingo. */
  pancada(f = 1, vol = 1) {
    if (!ready()) return; const t = ctx.currentTime; tone(155, t, 0.34, 0.85 * f * vol, { to: 36 }); hiss(t, 0.11, 0.85 * f * vol, 520, { to: 170, q: 0.5 }); hiss(t, 0.035, 0.55 * f * vol, 2700, { q: 0.5 }); for (let i = 0; i < 7; i++) hiss(t + 0.02 + i * 0.032 * (0.7 + Math.random() * 0.6), 0.03, (0.34 - i * 0.03) * f * vol, 2300 + Math.random() * 2600, { q: 1.1 }); hiss(t + 0.02, 0.36, 0.20 * f * vol, 1500, { to: 520, q: 0.7 });
    if (f > 1.2) { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; b.type = 'bandpass'; b.Q.value = 0.8; b.frequency.setValueAtTime(380, t + 0.06); b.frequency.linearRampToValueAtTime(900, t + 0.3); b.frequency.linearRampToValueAtTime(300, t + 0.62); g.gain.setValueAtTime(0.0001, t + 0.06); g.gain.linearRampToValueAtTime(0.26 * vol, t + 0.3); g.gain.linearRampToValueAtTime(0.0001, t + 0.62); s.connect(b).connect(g).connect(fx); s.start(t + 0.06); s.stop(t + 0.65); } // o corpo cortando o ar
  },
  /** O corpo batendo no chão e escorregando. */
  queda(vol = 1) { if (!ready()) return; const t = ctx.currentTime; tone(74, t, 0.36, 0.95 * vol, { to: 40 }); hiss(t, 0.16, 0.6 * vol, 620, { to: 190, q: 0.5 }); hiss(t + 0.05, 0.45, 0.20 * vol, 1300, { to: 520, q: 0.7 }); },
  /** Arma solta: cravou no chão (1) ou quicou (0.3). */
  metal(f = 1, vol = 1) { if (!ready()) return; const t = ctx.currentTime; [612, 1387, 2210, 3340].forEach((q, i) => tone(q * (f > 0.6 ? 1.2 : 0.7 + Math.random() * 0.1), t, (f > 0.6 ? 0.8 : 0.22) / (1 + i * 0.4), 0.13 * f * vol / (1 + i * 0.5))); hiss(t, 0.03, 0.4 * f * vol, 3400, { q: 0.6 }); },
  pulo() { if (ready()) tone(260, ctx.currentTime, 0.14, 0.16, { to: 520, type: 'triangle' }); },
  impulso(vol = 1) { if (ready() && vol > 0.03) hiss(ctx.currentTime, 0.22, 0.32 * vol, 2200, { to: 420, q: 0.9 }); },
  conta(last, vol = 1) { if (!ready() || vol < 0.03) return; const t = ctx.currentTime; tone(last ? 1180 : 590, t, last ? 0.35 : 0.12, 0.3 * vol, { type: 'triangle' }); },
  apito() { if (!ready()) return; const t = ctx.currentTime; for (let i = 0; i < 9; i++) tone(2300 + (i % 2) * 130, t + i * 0.028, 0.035, 0.1, { type: 'square' }); },
  /** Sair da cova: k é o instante (src/cova.js), vol o quanto está perto. */
  cova(k, vol = 1) {
    if (!ready() || vol < 0.03) return; const t = ctx.currentTime, terra = (q, v, f = 520) => { for (let i = 0; i < 5; i++) hiss(t + q + i * 0.045 * (0.6 + Math.random()), 0.09 + Math.random() * 0.12, 1.9 * v * vol * (0.5 + Math.random() * 0.6), f * (0.6 + Math.random() * 1.6), { q: 1.1, to: f * 0.35 }); }, baque = (q, v, f = 62) => { tone(f, t + q, 0.42, v * vol, { to: 27 }); hiss(t + q, 0.16, 0.5 * v * vol, 190, { to: 70, q: 0.7, type: 'lowpass' }); tone(f * 3.4, t + q, 0.16, 0.34 * v * vol, { to: f * 1.3, type: 'triangle' }); };
    if (k === 'treme') { ronco(t, 6.6, 0.55 * vol); for (const [q, v] of [[0.25, 0.5], [0.62, 0.35], [1.0, 0.7]]) baque(q, v, 52); for (let i = 0; i < 7; i++) terra(0.3 + i * 0.17, 0.10 + i * 0.02, 380); tone(73.4, t, 6.0, 0.10 * vol, { type: 'sawtooth', to: 69.3, attack: 2.2 }); tone(77.8, t + 0.4, 5.6, 0.08 * vol, { type: 'sawtooth', to: 73.4, attack: 2.4 }); }
    else if (k === 'mao' || k === 'mao2') { baque(0, 0.95, 88); terra(0, 0.42, 900); terra(0.16, 0.22, 600); for (let i = 0; i < 5; i++) hiss(t + 0.45 + i * 0.16, 0.10, 0.13 * vol, 1500 - i * 140, { q: 2.6, to: 600 }); gemido(t + 0.2, 0.9, 0.40 * vol, 84, 60); }
    else if (k === 'bate') { baque(0, 0.8, 96); hiss(t, 0.05, 0.34 * vol, 1200, { q: 0.8, to: 400 }); terra(0.02, 0.22, 640); }
    else if (k === 'puxa') { baque(0, 0.5, 60); terra(0, 0.32, 520); terra(0.2, 0.18, 380); gemido(t + 0.02, 0.75, 0.55 * vol, 92, 66); }
    else if (k === 'levanta') { terra(0, 0.26, 460); for (let i = 0; i < 6; i++) hiss(t + 0.05 + i * 0.085, 0.022, 0.34 * vol, 2300 - i * 170, { q: 5 }); } // ossos voltando para o lugar
    else if (k === 'grito') { gemido(t, 1.25, 1.15 * vol, 122, 58, true); baque(0.04, 0.9, 74); hiss(t, 1.1, 0.16 * vol, 900, { to: 300, q: 0.5 }); }
  },
  /** Quem explora: cair na água, agarrar a pedra, pisar no chão depois do pulo e o gemido de vez em quando. */
  explora(k, vol = 1) {
    if (!ready() || vol < 0.03) return; const t = ctx.currentTime; if (k === 'agua') { hiss(t, 0.5, 0.45 * vol, 900, { to: 2600, q: 0.6 }); hiss(t + 0.06, 0.9, 0.22 * vol, 420, { to: 200, q: 0.8 }); tone(180, t, 0.2, 0.2 * vol, { to: 70 }); for (let i = 0; i < 4; i++) tone(500 + Math.random() * 500, t + 0.25 + i * 0.09, 0.05, 0.05 * vol, { to: 1200 }); }
    else if (k === 'pedra') { hiss(t, 0.12, 0.26 * vol, 1500, { to: 700, q: 1.4 }); hiss(t + 0.16, 0.16, 0.18 * vol, 1100, { to: 500, q: 1.4 }); } else if (k === 'chao') { tone(95, t, 0.14, 0.32 * vol, { to: 42 }); hiss(t, 0.09, 0.2 * vol, 600, { to: 200, q: 0.7 }); } else if (k === 'geme') gemido(t, 1.1 + Math.random() * 0.7, 0.24 * vol, 78 + Math.random() * 26, 58 + Math.random() * 14);
  },
  /** Água: f é a força da queda. O corpo abre a água, o ar preso borbulha e as gotas caem depois. */
  agua(f, vol = 1) {
    if (!ready() || vol < 0.03) return; const t = ctx.currentTime, v = vol * (0.35 + 0.75 * f); if (f < 0.03) { hiss(t, 0.13, 0.16 * vol, 900 + Math.random() * 500, { to: 420, q: 0.9 }); tone(420 + Math.random() * 240, t + 0.03, 0.05, 0.045 * vol, { to: 900 }); return; }
    tone(150 - 70 * f, t, 0.22 + 0.3 * f, 0.75 * v, { to: 34 }); hiss(t, 0.05, 0.9 * v, 2600, { q: 0.4, to: 1200 }); hiss(t, 0.35 + 0.5 * f, 0.95 * v, 1500, { to: 380, q: 0.45 }); hiss(t + 0.10, 0.7 + 0.9 * f, 0.40 * v, 3200, { to: 1500, q: 0.6 }); hiss(t + 0.26 + 0.12 * f, 0.4 + 0.5 * f, 0.55 * v, 620, { to: 240, q: 0.7 }); tone(88, t + 0.28 + 0.12 * f, 0.26, 0.45 * v, { to: 150 });
    for (let i = 0; i < 5 + f * 12; i++) { const q = t + 0.4 + 0.3 * f + Math.random() * (0.5 + f), b = 380 + Math.random() * 900; tone(b, q, 0.045 + Math.random() * 0.04, 0.075 * v, { to: b * 1.7 }); }
  },
  /** A caçada: o bote do zumbi, a mordida, o empurrão, a transformação. */
  caca(k, vol = 1) {
    if (!ready() || vol < 0.03) return; const t = ctx.currentTime;
    if (k === 'golpe') { hiss(t, 0.16, 0.45 * vol, 1500, { to: 420, q: 0.9 }); gemido(t, 0.42, 0.34 * vol, 118, 74); }
    else if (k === 'mordida') { tone(190, t, 0.22, 0.8 * vol, { to: 48, type: 'triangle' }); hiss(t, 0.09, 0.8 * vol, 1300, { to: 300, q: 0.6 }); for (let i = 0; i < 3; i++) hiss(t + 0.02 + i * 0.035, 0.03, 0.4 * vol, 2600 - i * 500, { q: 4 }); }
    else if (k === 'empurra') { hiss(t, 0.18, 0.4 * vol, 700, { to: 1900, q: 0.8 }); tone(130, t, 0.12, 0.3 * vol, { to: 240 }); } else if (k === 'caiu') { tone(120, t, 0.25, 0.8 * vol, { to: 40 }); hiss(t, 0.12, 0.5 * vol, 500, { to: 160, q: 0.7 }); gemido(t + 0.05, 0.5, 0.3 * vol, 104, 62); }
    else if (k === 'virou') { gemido(t + 0.15, 1.9, 0.85 * vol, 88, 62, true); ronco(t, 1.6, 0.25 * vol); for (let i = 0; i < 9; i++) hiss(t + 0.2 + i * 0.13 + Math.random() * 0.05, 0.03, 0.34 * vol, 2400 - i * 120, { q: 5 }); }
    else if (k === 'peito') { tone(62, t, 0.13, 0.62 * vol, { to: 38 }); tone(54, t + 0.19, 0.15, 0.46 * vol, { to: 34 }); }
  },
  /** Voltar à vida e o fim do mundo. */
  ceu(k, vol = 1) {
    if (!ready() || vol < 0.03) return; const t = ctx.currentTime, coro = (L, q, dur, v, a = 0.35) => { for (const f of L) for (const d of [0.996, 1, 1.005]) tone(f * d, t + q, dur, v * vol, { type: 'triangle', attack: dur * a }); }, vento = (q, dur, v, f0 = 500, f1 = 1900) => { hiss(t + q, dur, v * vol, f0, { to: f1, q: 0.7 }); hiss(t + q, dur, v * 0.6 * vol, f0 * 0.5, { to: f1 * 0.4, q: 0.9 }); };
    if (k === 'feixe') { coro([146.8, 220, 293.7], 0, 4.8, 0.055, 0.6); coro([440, 587.3], 1.4, 3.4, 0.022, 0.7); hiss(t, 4.2, 0.05 * vol, 5200, { to: 7600, q: 2 }); }
    else if (k === 'desce') { ronco(t, 2.9, 0.42 * vol); coro([110, 164.8], 0.1, 3.0, 0.07, 0.8); vento(0, 2.6, 0.14, 260, 700); }
    else if (k === 'toque') { for (const [m, d, v] of [[1, 5.5, 0.34], [2.01, 4.2, 0.20], [2.76, 3.0, 0.14], [4.07, 2.2, 0.09], [5.4, 1.4, 0.05]]) tone(220 * m, t, d, v * vol, { attack: 0.004 }); tone(70, t, 0.9, 1.0 * vol, { to: 30 }); hiss(t, 0.5, 0.5 * vol, 5200, { to: 900, q: 0.4 }); coro([293.7, 370, 440, 587.3], 0.05, 3.6, 0.050, 0.08); for (let i = 0; i < 14; i++) tone([1175, 1480, 1760, 2349][i % 4] * (1 + (i > 7 ? 1 : 0)), t + 0.08 + i * 0.055, 0.5, 0.035 * vol); }
    else if (k === 'acorda') { hiss(t, 0.55, 0.32 * vol, 900, { to: 2600, q: 1.4 }); tone(587.3, t + 0.1, 1.2, 0.07 * vol); play.caca('peito', vol); }
    else if (k === 'beira') { vento(0, 1.9, 0.8); tone(330, t, 1.6, 0.10 * vol, { to: 120, type: 'sawtooth', attack: 0.1 }); } else if (k === 'nuvem') { hiss(t, 1.0, 0.5 * vol, 900, { to: 5200, q: 0.4 }); coro([392, 523.3], 0, 1.0, 0.04, 0.5); } else if (k === 'cai') vento(0, 2.7, 1.0, 400, 3200);
    else if (k === 'palma') { tone(95, t, 0.5, 1.0 * vol, { to: 36 }); hiss(t, 0.28, 0.6 * vol, 700, { to: 180, q: 0.5 }); coro([196, 293.7], 0.2, 1.8, 0.05, 0.4); } else if (k === 'joga') { vento(0, 1.2, 0.5, 600, 2600); tone(160, t, 0.5, 0.4 * vol, { to: 640, type: 'triangle' }); }
    else if (k === 'rugido') { for (const [f, d] of [[47, 1.9], [63, 1.6]]) gemido(t, d, 1.0 * vol, f, f * 0.7, true); ronco(t, 1.9, 0.6 * vol); hiss(t, 1.5, 0.35 * vol, 420, { to: 160, q: 0.6 }); } else if (k === 'engole') { tone(110, t, 0.35, 1.1 * vol, { to: 30 }); hiss(t, 0.10, 1.0 * vol, 1800, { to: 300, q: 0.5 }); for (let i = 0; i < 5; i++) tone(150 + i * 20, t + 0.35 + i * 0.13, 0.12, 0.3 * vol, { to: 70 }); }
    else if (k === 'cospe') { gemido(t, 0.8, 1.0 * vol, 72, 130, true); hiss(t + 0.05, 0.5, 0.8 * vol, 500, { to: 2400, q: 0.5 }); tone(80, t, 0.4, 0.8 * vol, { to: 200 }); } else if (k === 'chao') { tone(78, t, 0.6, 1.2 * vol, { to: 26 }); hiss(t, 0.4, 0.9 * vol, 420, { to: 90, q: 0.5 }); for (let i = 0; i < 6; i++) hiss(t + 0.1 + i * 0.06, 0.12, 0.25 * vol, 700 + Math.random() * 700, { to: 300, q: 1.2 }); }
  },
  /** As outras voltas e quedas (src/cenas.js). */
  cena(k, vol = 1) {
    if (!ready() || vol < 0.03) return; const t = ctx.currentTime, v = vol, baque = (q, f, d, a, para = 30) => { tone(f, t + q, d, a * v, { to: para }); hiss(t + q, d * 0.35, a * 0.55 * v, f * 7, { to: f * 2, q: 0.5 }); }, coro = (L, q, d, a) => { for (const f of L) for (const e of [0.994, 1.004]) tone(f * e, t + q, d, a * v, { type: 'triangle', attack: d * 0.4 }); }, grita = (q, f) => { for (let i = 0; i < 3; i++) { tone(f * (1 + i * 0.013), t + q, 0.19, 0.055 * v, { type: 'sawtooth', to: f * 0.72, attack: 0.012 }); } hiss(t + q, 0.17, 0.16 * v, f * 2.1, { q: 3.5, to: f * 1.4 }); }, elo = (q, a) => { for (const m of [1, 1.47, 2.09, 2.92]) tone((820 + Math.random() * 700) * m, t + q, 0.10 + Math.random() * 0.1, a * v / m, { type: 'triangle' }); hiss(t + q, 0.03, a * 1.6 * v, 4200, { q: 0.8 }); };
    if (k === 'treme' || k === 'fundo') { ronco(t, 2.4, 0.6 * v); baque(0.1, 60, 0.6, 0.5); if (k === 'fundo') gemido(t + 0.3, 2.0, 0.6 * v, 46, 34); } else if (k === 'urna') { baque(0, 88, 0.6, 1.0); ronco(t, 1.1, 0.7 * v); for (let i = 0; i < 6; i++) hiss(t + i * 0.09, 0.14, 0.45 * v, 380 + Math.random() * 500, { to: 160, q: 0.9 }); }
    else if (k === 'bate') { baque(0, 132, 0.18, 0.9, 58); hiss(t, 0.05, 0.6 * v, 700, { q: 2.2, to: 380 }); hiss(t + 0.03, 0.10, 0.2 * v, 1500, { q: 3 }); } else if (k === 'tampa') { baque(0, 116, 0.4, 1.1, 36); for (let i = 0; i < 5; i++) hiss(t + i * 0.03, 0.07, 0.6 * v, 1700 - i * 230, { q: 2.4, to: 500 }); elo(0.05, 0.12); baque(0.55, 92, 0.25, 0.5); }
    else if (k === 'passo') { baque(0, 82, 0.16, 0.45, 40); hiss(t, 0.10, 0.22 * v, 520, { to: 200, q: 0.8 }); } else if (k === 'ruge') { gemido(t, 1.25, 1.15 * v, 122, 58, true); baque(0.04, 74, 0.5, 0.6); hiss(t, 1.1, 0.16 * v, 900, { to: 300, q: 0.5 }); }
    else if (k === 'grasna') { for (let i = 0; i < 7; i++) grita(i * 0.17 + Math.random() * 0.08, 620 + Math.random() * 420); hiss(t, 1.4, 0.12 * v, 700, { to: 1400, q: 0.6 }); } else if (k === 'asas' || k === 'bando') { for (let i = 0; i < 22; i++) hiss(t + i * 0.055, 0.06, 0.26 * v * (0.5 + Math.random()), 420 + Math.random() * 500, { to: 240, q: 1.1 }); if (k === 'bando') { grita(0.03, 880); grita(0.2, 700); grita(0.42, 980); } } else if (k === 'estoura') { for (let i = 0; i < 9; i++) grita(i * 0.07, 640 + Math.random() * 620); hiss(t, 0.7, 0.55 * v, 500, { to: 2600, q: 0.5 }); baque(0, 96, 0.35, 0.7); }
    else if (k === 'chama') { hiss(t, 0.55, 0.42 * v, 320, { to: 1500, q: 0.6 }); hiss(t + 0.1, 0.9, 0.14 * v, 900, { to: 500, q: 0.8 }); } else if (k === 'reza') { for (const [q, f] of [[0, 98], [0.5, 92.5], [1.0, 104], [1.5, 87.3], [2.1, 98]]) { coro([f, f * 1.5], q, 0.95, 0.07); hiss(t + q, 0.5, 0.06 * v, 1100, { q: 4, to: 700 }); } ronco(t, 3.2, 0.3 * v); } else if (k === 'coro') { coro([65.4, 98, 130.8], 0, 2.6, 0.09); coro([155.6, 196], 0.5, 2.2, 0.035); }
    else if (k === 'solta') { baque(0, 104, 0.8, 1.1, 24); hiss(t, 0.7, 0.6 * v, 2600, { to: 240, q: 0.4 }); coro([98, 103.8, 146.8], 0, 1.6, 0.09); } else if (k === 'fio') { for (let i = 0; i < 6; i++) { tone(1500 + i * 210, t + i * 0.06, 0.22, 0.05 * v, { type: 'triangle', to: 900 }); hiss(t + i * 0.06, 0.05, 0.12 * v, 5200, { q: 2 }); } } else if (k === 'range') { for (let i = 0; i < 9; i++) tone(150 + Math.random() * 70 + i * 9, t + i * 0.055, 0.07, 0.10 * v, { type: 'sawtooth', to: 130 }); hiss(t, 0.5, 0.10 * v, 640, { q: 5, to: 900 }); } else if (k === 'rompe') { for (let i = 0; i < 6; i++) { tone(2400 - i * 180, t + i * 0.035, 0.16, 0.12 * v, { type: 'triangle', to: 500 }); hiss(t + i * 0.035, 0.04, 0.5 * v, 3400, { q: 1.2 }); } baque(0.28, 84, 0.4, 0.8); }
    else if (k === 'vento') { hiss(t, 3.2, 0.32 * v, 260, { to: 900, q: 0.6 }); ronco(t, 3, 0.3 * v); } else if (k === 'trovao' || k === 'acerta') { const a = k === 'acerta' ? 1.35 : 0.75; for (let i = 0; i < 7; i++) hiss(t + i * 0.022 * (1 + Math.random()), 0.05 + Math.random() * 0.06, a * v, 5200 - i * 520, { to: 900, q: 0.4 }); baque(0.02, 74, 1.5, a * 0.9, 24); ronco(t + 0.1, k === 'acerta' ? 3.2 : 2.4, a * 0.7 * v); hiss(t + 0.15, 1.8, 0.4 * a * v, 340, { to: 70, q: 0.5, type: 'lowpass' }); if (k === 'acerta') for (let i = 0; i < 26; i++) hiss(t + 0.1 + i * 0.055 * (0.6 + Math.random()), 0.03, 0.30 * v, 3000 + Math.random() * 3200, { q: 2.4 }); } else if (k === 'choque') { for (let i = 0; i < 12; i++) hiss(t + i * 0.035, 0.03, 0.30 * v, 2600 + Math.random() * 3400, { q: 2.6 }); tone(110, t, 0.4, 0.12 * v, { type: 'square', to: 92 }); }
    else if (k === 'alma') { coro([220, 329.6, 415.3], 0, 3.4, 0.045); hiss(t, 2.6, 0.05 * v, 3600, { to: 6200, q: 2.2 }); for (let i = 0; i < 4; i++) tone(180 - i * 12, t + 0.6 + i * 0.5, 0.7, 0.04 * v, { type: 'sawtooth', to: 110, attack: 0.3 }); } else if (k === 'entra' || k === 'encaixa') { baque(0, 96, 0.9, 1.0, 28); for (const [m, d, a] of [[1, 3.6, 0.26], [2.01, 2.8, 0.14], [2.76, 2.0, 0.10], [4.07, 1.4, 0.06]]) tone((k === 'entra' ? 196 : 262) * m, t, d, a * v, { attack: 0.004 }); hiss(t, 0.5, 0.45 * v, 5200, { to: 900, q: 0.4 }); } else if (k === 'acorda') play.ceu('acorda', v);
    else if (k === 'raiz') { for (let i = 0; i < 12; i++) hiss(t + i * 0.07 * (0.6 + Math.random()), 0.07, 0.42 * v, 700 + Math.random() * 1400, { q: 3.2, to: 420 }); ronco(t, 1.3, 0.4 * v); baque(0.05, 70, 0.4, 0.5); } else if (k === 'racha') { baque(0, 110, 0.6, 1.0, 34); for (let i = 0; i < 16; i++) hiss(t + i * 0.028, 0.05, 0.7 * v, 2600 - i * 110, { q: 1.6, to: 700 }); coro([196, 246.9, 293.7], 0.05, 2.2, 0.06); }
    else if (k === 'relogio') { hiss(t, 0.025, 0.8 * v, 2700, { q: 5 }); tone(1900, t, 0.05, 0.16 * v, { type: 'triangle', to: 1300 }); baque(0, 150, 0.10, 0.35, 80); } else if (k === 'volta') { for (let i = 0; i < 26; i++) hiss(t + 2.1 * (1 - 0.92 ** i), 0.025, 0.5 * v, 2500 + i * 40, { q: 5 }); for (const f of [110, 165, 220]) tone(f * 0.5, t, 2.1, 0.09 * v, { type: 'sawtooth', to: f * 2, attack: 1.8 }); hiss(t, 2.1, 0.4 * v, 300, { to: 4600, q: 0.8 }); }
    else if (k === 'agarra') { baque(0, 100, 0.4, 0.9, 40); for (let i = 0; i < 5; i++) hiss(t + i * 0.05, 0.11, 0.5 * v, 620 - i * 60, { to: 220, q: 0.9 }); coro([73.4, 77.8], 0, 1.8, 0.10); } else if (k === 'pupila') { tone(320, t, 1.5, 0.45 * v, { to: 34, attack: 0.03 }); hiss(t, 1.4, 0.5 * v, 1800, { to: 90, q: 0.6 }); coro([58.3, 61.7], 0, 2.0, 0.13); } else if (k === 'olho') { for (let i = 0; i < 5; i++) hiss(t + i * 0.06, 0.13, 0.32 * v, 500 + Math.random() * 300, { q: 2.6, to: 900 }); coro([49, 73.4, 103.8], 0, 2.4, 0.12); } else if (k === 'pisca') { hiss(t, 0.09, 0.6 * v, 420, { q: 1.8, to: 260 }); hiss(t + 0.2, 0.09, 0.5 * v, 500, { q: 1.8, to: 800 }); }
    else if (k === 'corrente' || k === 'puxao' || k === 'arranca') { for (let i = 0; i < 13; i++) elo(i * 0.045 * (0.7 + Math.random() * 0.6), 0.11); if (k !== 'corrente') { baque(0, 92, 0.6, 1.0, 28); hiss(t, 0.8, 0.5 * v, 1500, { to: 260, q: 0.6 }); } if (k === 'arranca') ronco(t, 1.3, 0.7 * v); } else if (k === 'chicote') { hiss(t, 0.28, 0.6 * v, 400, { to: 2600, q: 0.9 }); baque(0.26, 84, 0.4, 0.9); } else if (k === 'gigante') { ronco(t, 2.4, 0.8 * v); gemido(t + 0.3, 1.9, 1.0 * v, 44, 33, true); } else if (k === 'arma') { hiss(t, 0.6, 0.6 * v, 180, { to: 1400, q: 0.7 }); tone(60, t, 0.6, 0.35 * v, { to: 150, type: 'sawtooth', attack: 0.4 }); } else if (k === 'tapa') { baque(0, 140, 1.1, 1.4, 22); hiss(t, 0.16, 1.2 * v, 3400, { to: 300, q: 0.4 }); hiss(t + 0.04, 1.1, 0.5 * v, 700, { to: 90, q: 0.5 }); }
  },
  /** Alguém saiu da rodada: um tiro de canhão longe e quatro notas de trompa, só deste jogo. */
  canhao(vol = 1) {
    if (!ready() || vol < 0.03) return; const t = ctx.currentTime; tone(92, t, 1.1, 1.25 * vol, { to: 24 }); tone(180, t, 0.16, 0.6 * vol, { to: 50, type: 'triangle' }); hiss(t, 0.10, 0.9 * vol, 900, { to: 200, q: 0.4 }); hiss(t + 0.02, 1.5, 0.55 * vol, 260, { to: 60, q: 0.5, type: 'lowpass' }); for (const [q, v] of [[0.42, 0.30], [0.86, 0.17], [1.4, 0.09]]) { tone(74, t + q, 0.8, v * vol, { to: 30 }); hiss(t + q, 0.8, v * 0.7 * vol, 240, { to: 90, q: 0.6 }); }
    [[0.75, 146.8, 0.55], [1.30, 174.6, 0.45], [1.75, 164.8, 0.45], [2.20, 110, 1.5]].forEach(([q, f, d]) => { for (const [m, v] of [[1, 0.105], [2, 0.055], [3, 0.030], [4, 0.012]]) for (const e of [0.997, 1.003]) tone(f * m * e, t + q, d * 1.25, v * vol, { attack: 0.07 }); });
  },
  /** "Muda!": n de 0 a 5 é uma palavra da rajada, 6 é o grito do fim. vel abaixo de 1: uma voz mais grossa. */
  muda(n, vol = 1, vel = 1) {
    if (!ready() || !fala || vol < 0.03) return; const [a, d] = PEDACOS[n], t = ctx.currentTime, s = ctx.createBufferSource(), g = ctx.createGain(), u = [s, g]; s.buffer = fala; s.playbackRate.value = vel * (n < 6 ? 0.985 + Math.random() * 0.03 : 1); g.gain.value = 0.54 * vol; s.connect(g); g.connect(fx); falando.add(u); s.onended = () => falando.delete(u); s.start(t, a, d); // sem eco: quando os avatares somem não sobra nada no ar
  },
  /** Cala a voz na hora, mesmo no meio de uma palavra. */
  calaMuda() { if (!falando.size) return; const t = ctx.currentTime; for (const [s, g] of falando) { g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.03); s.stop(t + 0.04); } falando.clear(); },
  /** O duelo de almas: sair do corpo, socos muito rápidos, voltar. */
  alma(k, vol = 1) {
    if (!ready() || vol < 0.03) return; const t = ctx.currentTime; if (k === 'soco') { const f = 150 + Math.random() * 90; tone(f, t, 0.055, 0.26 * vol, { to: 55, type: 'triangle' }); hiss(t, 0.030, 0.24 * vol, 1500 + Math.random() * 1200, { q: 0.8 }); }
    else if (k === 'zumbe') { for (const [f, v] of [[55, 0.20], [82.5, 0.12], [110.6, 0.09]]) tone(f, t, 0.62, v * vol, { type: 'sawtooth', attack: 0.12, to: f * 1.03 }); }
    else if (k === 'forte') { tone(120, t, 0.42, 0.75 * vol, { to: 32 }); hiss(t, 0.09, 0.6 * vol, 900, { to: 200, q: 0.5 }); hiss(t + 0.02, 0.5, 0.20 * vol, 380, { to: 120, q: 0.6 }); tone(880 + Math.random() * 180, t, 0.5, 0.09 * vol, { type: 'triangle', to: 420 }); }
    else if (k === 'arma') { tone(70, t, 0.32, 0.4 * vol, { to: 320, type: 'sawtooth', attack: 0.2 }); hiss(t, 0.33, 0.4 * vol, 300, { to: 5200, q: 1.2 }); }
    else if (k === 'final') { tone(170, t, 1.1, 1.0 * vol, { to: 24 }); tone(58, t + 0.03, 1.4, 0.6 * vol, { to: 30 }); hiss(t, 0.16, 0.95 * vol, 2600, { to: 300, q: 0.5 }); hiss(t + 0.05, 1.3, 0.42 * vol, 700, { to: 90, q: 0.5 }); for (const f of [220, 277.2, 329.6, 440]) tone(f, t + 0.02, 1.3, 0.06 * vol, { type: 'sawtooth' }); }
    else if (k === 'sai') { tone(41, t, 1.0, 0.55 * vol, { to: 82, attack: 0.1 }); tone(196, t, 0.55, 0.22 * vol, { to: 784, type: 'triangle', attack: 0.05 }); hiss(t, 0.55, 0.32 * vol, 500, { to: 4200, q: 0.8 }); for (const f of [392, 466.2, 587.3]) tone(f, t + 0.28, 0.8, 0.05 * vol, { type: 'sawtooth', attack: 0.05 }); } else { tone(784, t, 0.6, 0.16 * vol, { to: 165, type: 'triangle' }); hiss(t, 0.6, 0.25 * vol, 3600, { to: 400, q: 0.8 }); }
  },
  toque() { if (ready()) tone(840, ctx.currentTime, 0.05, 0.14, { type: 'triangle' }); },
  venceu() { if (!ready()) return; const t = ctx.currentTime; [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, t + i * 0.11, 0.24, 0.24, { type: 'triangle' })); },
  perdeu() { if (!ready()) return; const t = ctx.currentTime; [440, 392, 330, 262].forEach((f, i) => tone(f, t + i * 0.15, 0.26, 0.22, { type: 'triangle' })); },
};

/** Som do lugar: na selva, água conforme a distância e pássaros; nas ruínas, vento e um sino longe. */
let bird = 0;
export function ambiente(dist, calm) {
  if (!ready()) return; const t = ctx.currentTime;
  if (tema === 'ruinas') {
    agua.gain.setTargetAtTime(0.075 + 0.05 * Math.sin(t * 0.31) + 0.035 * Math.sin(t * 0.83 + 1), t, 0.6); if (t < bird) return;
    if (bird) { const k = Math.random(); if (k < 0.55) { const f = 98 * (k < 0.25 ? 1 : 1.189); [[1, 5, 0.20], [2.0, 4, 0.11], [2.4, 3.2, 0.09], [3.01, 2.4, 0.05], [4.5, 1.2, 0.03]].forEach(([m, d, v]) => tone(f * m, t + 0.05, d, v * (calm ? 1 : 0.55), { attack: 0.012 })); } else for (let i = 0; i < 2 + (k > 0.8); i++) tone(620 - i * 30, t + 0.1 + i * 0.34, 0.20, 0.045, { to: 430, type: 'sawtooth', attack: 0.03 }); }
    bird = t + 7 + Math.random() * 9; return;
  }
  agua.gain.setTargetAtTime(0.05 + 0.42 / (1 + dist * dist * 0.0016), t, 0.4);
  if (t < bird) return; if (bird) { const k = Math.random(), f = 1900 + Math.random() * 1500, v = (calm ? 0.05 : 0.028) * (0.5 + Math.random() * 0.5), n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) { const q = t + 0.05 + i * (k < 0.5 ? 0.13 : 0.21); tone(f * (1 + (i % 2) * 0.12), q, 0.09, v, { to: f * (k < 0.33 ? 1.35 : k < 0.66 ? 0.78 : 1.12), attack: 0.02 }); } } bird = t + 2 + Math.random() * 6;
}

// selva: tambores. ruínas: coro grave, tambor de guerra e um fio de cordas. Tudo acelera junto com a bola.
const GRAVE = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0], TOM = [0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 0, 2, 0, 1, 1], SEM = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
const GUERRA = [1, 0, 0, 0, 0, 0, 0, 2, 1, 0, 0, 0, 0, 0, 2, 2], ACORDE = [[73.4, 110, 174.6], [73.4, 116.5, 174.6], [65.4, 98, 155.6], [69.3, 110, 164.8]], FIO = [293.7, 311.1, 261.6, 277.2];
let step = 0, next = 0;
const TOCA = {
  selva(i, t, bar, heat) {
    if (GRAVE[i]) { tone(88, t, 0.42, 0.95, { to: 42, out: music }); hiss(t, 0.05, 0.16, 240, { out: music, q: 0.7 }); }
    if (TOM[i] && (bar % 2 || heat > 0.25)) { const f = TOM[i] === 2 ? 168 : 126; tone(f, t, 0.24, 0.5, { to: f * 0.62, out: music }); hiss(t, 0.03, 0.12, 900, { out: music }); }
    if (SEM[i] && heat > 0.12) hiss(t, 0.045, 0.05 + 0.10 * heat, 6200, { q: 0.9, out: music });
  },
  ruinas(i, t, bar, heat, calm, d) {
    if (i === 0) { const L = d * 16; for (const f of ACORDE[bar]) for (const k of [0.997, 1.004]) tone(f * k, t, L * 1.12, 0.13, { type: 'triangle', attack: L * 0.4, out: music }); if (calm || bar % 2) tone(FIO[bar], t + d * 4, d * 13, 0.055, { attack: d * 5, out: music }); }
    if (GUERRA[i] && !calm && (GUERRA[i] === 1 || heat > 0.2)) { const f = GUERRA[i] === 1 ? 74 : 96; tone(f, t, 0.55, GUERRA[i] === 1 ? 1.1 : 0.6, { to: f * 0.5, out: music }); hiss(t, 0.09, 0.22, 320, { out: music, q: 0.6 }); }
    if (heat > 0.35 && !calm && i % 2 === 0) hiss(t, 0.05, 0.07 * heat, 3000, { q: 1.4, out: music });
  },
};
export function beat(speed, calm) {
  if (!ready() || !S.music || (calm && tema === 'selva')) { next = 0; return; }
  const now = ctx.currentTime; if (next < now - 0.2) next = now + 0.05; const heat = calm ? 0 : Math.min(1, Math.max(0, (speed - 12) / 34)), bpm = tema === 'ruinas' ? calm ? 58 : 72 + heat * 42 : 92 + heat * 40, d = 60 / bpm / 4;
  while (next < now + 0.14) { const i = step % 16; TOCA[tema](i, next, (step >> 4) % 4, heat, calm, d); next += d; step++; }
}

// ---------------------------------------------------------------- som gravado pelo jogador
export { PARRY }; export const TAXA = 22050;
/** Comprime para guardar e mandar: 8 bits em curva logarítmica (mais ou menos 26 mil letras). */
export function guarda(f) { let o = ''; for (let i = 0; i < f.length; i++) { const v = Math.max(-1, Math.min(1, f[i])); o += String.fromCharCode(Math.round((Math.sign(v) * Math.log1p(255 * Math.abs(v)) / Math.log(256) + 1) * 127.5)); } return btoa(o); }
function abre(t) { const s = atob(t), n = Math.min(s.length, Math.round(TAXA * PARRY)), f = new Float32Array(n); for (let i = 0; i < n; i++) { const v = s.charCodeAt(i) / 127.5 - 1; f[i] = Math.sign(v) * (Math.pow(256, Math.abs(v)) - 1) / 255; } return f; }
/** Deixa a gravação com o tamanho e o volume de uma rebatida normal. */
export function prepara(f) { const n = Math.round(TAXA * PARRY), o = new Float32Array(n); let p = 0, m = 0; for (let i = 0; i < f.length; i++) m += f[i] / f.length; for (let i = 0; i < Math.min(n, f.length); i++) { o[i] = f[i] - m; p = Math.max(p, Math.abs(o[i])); } const g = p > 0.004 ? Math.min(30, 0.95 / p) : 0; for (let i = 0; i < n; i++) o[i] = Math.tanh(o[i] * g * 1.1) * Math.min(1, i / (TAXA * 0.003), (n - i) / (TAXA * 0.05)); return o; }
/** Passa a usar o som gravado (texto de guarda) para esta pessoa; vazio volta ao normal. */
export function usa(de, texto) { if (!texto) { gravados.delete(de); espera.delete(de); return true; } if (!ctx) { espera.set(de, texto); return true; } try { const f = abre(texto); if (f.length < TAXA * 0.05) return false; const b = ctx.createBuffer(1, f.length, TAXA); b.copyToChannel(f, 0); gravados.set(de, b); return true; } catch { return false; } }
/** Só para os testes: esta pessoa está com o som gravado ou com o do jogo? */
export const temProprio = de => gravados.has(de) || espera.has(de) ? 'proprio' : 'padrao';
const espera = new Map(); export function pendentes() { if (ctx) { for (const [d, t] of espera) usa(d, t); espera.clear(); } }
