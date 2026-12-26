// Voz na sala. O Android entrega o microfone em pedaços de 60 ms; aqui se decide se é fala, comprime com Opus e manda pela mesma ligação do jogo.
// Na volta, cada pessoa tem o seu decodificador e uma pequena fila para a voz não engasgar.
const TAXA = 16000, Q = 960, N = window.Nativo;
let opus = null, abrindo = null;
const arquivo = f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = f; s.onload = () => { try { window.abreOpus().then(m => ok(opus = m), no); } catch (e) { no(e); } }; s.onerror = () => no(new Error(f)); document.head.append(s); });
const abre = () => opus ? Promise.resolve(opus) : abrindo = abrindo || arquivo('opus.js').catch(() => arquivo('opus-antigo.js')).catch(e => { abrindo = null; throw e; });
class Codec {
  constructor(taxa) { const m = opus; this.h = new m.OpusScriptHandler(taxa, 1, 2048); this.a = m._malloc(12000); this.b = m._malloc(16000); }
  prepara() { const c = (k, v) => this.h._encoder_ctl(k, v); c(4002, 16000); c(4010, 4); c(4024, 3001); }
  // esta versão do Opus recebe e devolve o som com um byte em cada casa de 16 bits
  fecha(pcm) { const u = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength); opus.HEAPU16.set(u, this.a >> 1); const n = this.h._encode(this.a, u.length, this.b, pcm.length); if (n <= 0) throw new Error('opus ' + n); return opus.HEAPU8.slice(this.b, this.b + n); }
  abre(d) { opus.HEAPU8.set(d, this.a); const n = this.h._decode(this.a, d.length, this.b); if (n <= 0) throw new Error('opus ' + n); const h = opus.HEAPU16, o = new Int16Array(n), k = this.b >> 1; for (let i = 0; i < n; i++) o[i] = h[k + 2 * i] & 255 | h[k + 2 * i + 1] << 8; return o; }
  solta() { opus._free(this.a); opus._free(this.b); opus.OpusScriptHandler.destroy_handler(this.h); }
}
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }, unb64 = t => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
const agora = () => performance.now();

export { Codec, abre as abreCodec };
export class Voz {
  /** o: manda(k, texto), saida() → {ctx, out}, nivel() → volume do que o celular está tocando (dB), mudou(estado), pode() → a sala aceita voz agora */
  constructor(o) { this.o = o; this.quer = false; this.estado = 'desligado'; this.ouve = true; this.mudos = new Set(); this.gente = new Map(); this.k = 0; this.fone = this.eco = false; this.minha = 0; this.zera(); window.vozAqui = (tipo, d) => this.chega(tipo, d || ''); }
  zera() { this.chao = -58; this.antes = null; this.altos = 0; this.baixos = 0; this.aberta = false; this.lote = []; this.ganho = 1; }
  poe(e) { if (this.estado !== e) { this.estado = e; this.o.mudou(e); } }

  // ---------------------------------------------------------------- microfone
  liga(sim) {
    this.quer = sim; if (!sim) { if (N && N.voz) N.voz(false); this.zera(); this.minha = 0; this.poe('desligado'); return; }
    if (!N || !N.voz) { this.quer = false; this.poe('erro'); return; } this.poe('abrindo'); abre().then(() => { if (this.quer) N.voz(true); }, () => { this.quer = false; this.poe('erro'); });
  }
  /** O jogo foi para o fundo ou vai gravar o som do parry: solta o microfone e lembra que estava ligado. */
  pausa() { if (this.quer && N && N.voz) { N.voz(false); this.zera(); this.minha = 0; } }
  retoma() { if (this.quer) this.liga(true); }
  chega(tipo, d) {
    if (tipo === 'som') { if (this.quer && this.estado === 'ligado') try { this.quadro(d); } catch (e) { console.log('voz: ' + e); } return; }
    if (tipo === 'fone') { this.fone = d === '1'; return; } if (tipo === 'ligado') { this.eco = d === '1'; this.zera(); if (this.quer) this.poe('ligado'); return; }
    if (tipo === 'negado' || tipo === 'erro') { this.quer = false; this.poe(tipo); }
  }
  quadro(t) {
    const u = unb64(t), p = new Int16Array(u.buffer, 0, u.length >> 1); if (p.length !== Q) return; let m = 0, s = 0, pico = 0; for (let i = 0; i < Q; i++) m += p[i]; m /= Q; for (let i = 0; i < Q; i++) { const v = p[i] - m; s += v * v; pico = Math.max(pico, Math.abs(v)); }
    const db = 20 * Math.log10(Math.sqrt(s / Q) / 32768 + 1e-6), jogo = this.o.nivel(); this.chao += (db - this.chao) * (db < this.chao ? 0.25 : this.aberta ? 0.001 : 0.012);
    let lim = Math.max(-50, this.chao + 9); if (!this.fone) lim = Math.max(lim, jogo - (this.eco ? 22 : 8)); this.db = db; this.lim = lim; // sem fone, o som do próprio jogo não pode abrir o microfone
    if (db > lim) { this.altos++; this.baixos = 0; } else { this.altos = 0; if (db < lim - 3) this.baixos++; }
    if (!this.aberta) { if (this.altos < 2) { this.antes = p; return; } this.aberta = true; this.k += 100; this.lote = this.antes ? [this.antes] : []; } else if (this.baixos > 7) { this.aberta = false; this.antes = p; this.lote = []; return; }
    const alvo = Math.min(5, Math.max(0.6, 0.11 / (Math.sqrt(s / Q) / 32768 + 1e-4))); if (db > lim) this.ganho += (Math.min(alvo, 26000 / (pico + 1)) - this.ganho) * 0.12; this.lote.push(p); this.minha = agora() + 260; if (this.lote.length < 2) return; const L = this.lote; this.lote = []; if (!this.o.pode()) return;
    if (!this.cod) { this.cod = new Codec(TAXA); this.cod.prepara(); } const o = []; for (const q of L) { const g = new Int16Array(Q); for (let i = 0; i < Q; i++) { const v = q[i] * this.ganho / 32768; g[i] = Math.round((Math.abs(v) < 0.7 ? v : Math.sign(v) * (0.7 + 0.29 * Math.tanh((Math.abs(v) - 0.7) / 0.29))) * 32767); } const d = this.cod.fecha(g); o.push(d.length & 255, d.length >> 8, ...d); } this.o.manda(++this.k, b64(o));
  }

  // ---------------------------------------------------------------- quem fala
  async recebe(id, k, t) {
    if (!this.ouve || this.mudos.has(id)) return; if (!opus) { try { await abre(); } catch { return; } } const S = this.o.saida(); if (!S) return; const { ctx, out } = S; let q = this.gente.get(id); if (!q) { if (this.gente.size > 12) this.esquece(this.gente.keys().next().value); q = { dec: new Codec(48000), k: -1, prox: 0, ate: 0 }; this.gente.set(id, q); }
    if (k <= q.k && q.k - k < 60) return; q.k = k; let d; try { d = unb64(t); } catch { return; } const A = []; let n = 0; for (let i = 0; i + 2 < d.length && A.length < 4;) { const l = d[i] | d[i + 1] << 8; i += 2; if (!l || i + l > d.length) break; try { const p = q.dec.abre(d.subarray(i, i + l)); A.push(p); n += p.length; } catch { break; } i += l; }
    if (!n) return; const f = new Float32Array(n); let j = 0; for (const p of A) for (let i = 0; i < p.length; i++) f[j++] = p[i] / 32768; const b = ctx.createBuffer(1, n, 48000); b.copyToChannel(f, 0); const T = ctx.currentTime; if (q.prox < T + 0.01) q.prox = Math.ceil((T + 0.09) * ctx.sampleRate) / ctx.sampleRate; else if (q.prox > T + 0.75) return; // atrasou demais: pula para alcançar
    const s = ctx.createBufferSource(); s.buffer = b; s.connect(out); s.start(q.prox); q.prox += n / 48000; q.ate = agora() + (q.prox - T) * 1000 + 120; this.tocou = (this.tocou || 0) + 1;
  }
  esquece(id) { const q = this.gente.get(id); if (q) { q.dec.solta(); this.gente.delete(id); } }
  limpa() { for (const id of [...this.gente.keys()]) this.esquece(id); }
  cala(id, sim) { sim ? this.mudos.add(id) : this.mudos.delete(id); if (sim) { const q = this.gente.get(id); if (q) q.ate = 0; } }
  /** Quem está falando agora: 'eu' e os ids da sala. */
  quem() { const t = agora(), L = []; if (this.minha > t && this.estado === 'ligado') L.push('eu'); for (const [id, q] of this.gente) if (q.ate > t) L.push(id); return L; }
}
