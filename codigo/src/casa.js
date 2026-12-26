// A ligação com o servidor do jogo (servidor/): conta, sala, torneio, votos e o painel do dono. Um WebSocket só, que se refaz sozinho.
// O que é da partida passa por aqui como texto; o servidor carimba de quem veio.
import { deriva } from './pbkdf.js';

export class Casa {
  /** on: ola(), caiu(), e um método para cada recado do servidor (sala, gente, fora, tor, voto…); msg(texto, de) é o da partida. */
  constructor({ url, store, save, ap, on }) { Object.assign(this, { store, save, ap, on }); this.url = url.replace(/^http/, 'ws').replace(/\/+$/, '') + '/ws'; this.w = null; this.aberta = false; this.fim = false; this.tent = 0; this.eu = null; this.ban = null; this.voto = false; this.regra = { vidas: 0, volta: 0 }; this.novo = false; /* o servidor já sabe trocar a senha e as regras do dono? */ this.pend = null; this.rtt = 0.12; this.liga(); }
  liga() {
    if (this.fim) return; clearTimeout(this.volta); let w; try { w = this.w = new WebSocket(this.url); } catch { return this.cai(null); } const prazo = setTimeout(() => this.cai(w), 9000);
    w.onopen = () => { this.pede({ k: 'ola', ap: this.ap, tk: this.store.tk || '' }, true); }; w.onclose = w.onerror = () => { clearTimeout(prazo); this.cai(w); };
    w.onmessage = e => {
      if (w !== this.w || typeof e.data !== 'string') return; const x = e.data; this.vivo = Date.now(); if (x === 'pong') { if (this.foi) { this.rtt += (Math.min(2, (performance.now() - this.foi) / 1000) - this.rtt) * 0.3; this.foi = 0; } return; }
      if (x[0] === 'M') { const i = x.indexOf('|'); if (i > 0) this.on.msg(x.slice(i + 1), x.slice(1, i)); return; } let m; try { m = JSON.parse(x); } catch { return; } if (!m || typeof m.k !== 'string') return;
      if (m.k === 'ola' || m.k === 'conta') { clearTimeout(prazo); if (m.tk) this.store.tk = m.tk; else if (m.k === 'ola' && !m.eu && this.store.tk) delete this.store.tk; this.novo = m.vidas !== undefined; Object.assign(this, { eu: m.eu, ban: m.ban, voto: !!m.voto, regra: { vidas: m.vidas || 0, volta: m.volta || 0 }, pend: m.pend, meu: m.meu, aberta: true }); this.tent = 0; this.store.ban = m.ban || ''; if (m.eu) this.store.nome = m.eu.nome; this.save(); this.bate(); this.on.ola(m); return; }
      if (m.k === 'cfg') { this.voto = !!m.voto; m.antes = this.regra; this.regra = { vidas: m.vidas || 0, volta: m.volta || 0 }; } const f = this.on[m.k]; if (f) f(m);
    };
  }
  bate() { clearInterval(this.tb); this.vivo = Date.now(); this.tb = setInterval(() => { if (Date.now() - this.vivo > 16000) return this.cai(this.w); if (this.w && this.w.readyState === 1 && !this.foi) { this.foi = performance.now(); this.w.send('ping'); } }, 4000); }
  cai(w) { if (w !== this.w && w) return; const antes = this.aberta; this.aberta = false; this.foi = 0; clearInterval(this.tb); this.w = null; if (w) { w.onclose = w.onerror = w.onmessage = w.onopen = null; try { w.close(); } catch { /* já era */ } } if (this.fim) return; if (antes) this.on.caiu(); clearTimeout(this.volta); this.volta = setTimeout(() => this.liga(), Math.min(12000, 700 * 2 ** this.tent++)); }
  pede(o, ja) { if (this.w && this.w.readyState === 1 && (this.aberta || ja)) this.w.send(JSON.stringify(o)); }
  manda(texto) { if (this.aberta && this.w.readyState === 1) this.w.send('M' + texto); }
  async conta(k, nome, senha) { const h = await deriva(nome, senha); this.pede({ k, n: nome, h }); }
  /** Trocar a senha desta conta. O nome é o de sempre: ele tempera a conta e não muda. */
  async senha(nova) { const h = await deriva(this.eu.nome, nova); this.pede({ k: 'senha', tk: this.store.tk || '', h }); }
  sai() { this.pede({ k: 'sair', tk: this.store.tk || '' }); delete this.store.tk; this.save(); }
  fecha() { this.fim = true; clearTimeout(this.volta); clearInterval(this.tb); const w = this.w; this.w = null; this.aberta = false; if (w) { w.onclose = w.onerror = w.onmessage = null; try { w.close(); } catch { /* já era */ } } }
}
/** Ao abrir o aplicativo: esta conta ou este celular foi banido? null se não deu para saber. */
export async function banimento(url, ap, tk) { try { const c = new AbortController(); setTimeout(() => c.abort(), 9000); const r = await fetch(url.replace(/\/+$/, '') + '/estado', { method: 'POST', body: JSON.stringify({ ap, tk: tk || '' }), signal: c.signal }); if (!r.ok) return null; return (await r.json()).ban || ''; } catch { return null; } }
