// Do botão Online até a partida: confere a versão, liga o fio, mostra quem está dentro e cuida de quem sai, volta ou fica sem internet.
import { Sala, limpaNome, LOTACAO } from './sala.js';
import { Fio } from './rede.js';
const N = window.Nativo;

export class Online {
  /** on: mudou(), comeca(opt) → simulador, fim(r), aviso(texto), velha(info), som(id, dados), foi(membro) */
  constructor(store, save, on) { Object.assign(this, { store, save, on }); this.estado = 'fora'; this.fio = this.sala = null; this.info = null; this.espera = null; if (!store.eu) { store.eu = Array.from({ length: 10 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 32)]).join(''); save(); } if (!store.nome) { store.nome = 'Player ' + (100 + Math.floor(Math.random() * 900)); save(); } }
  get dentro() { return this.estado === 'dentro' || this.estado === 'entrando'; }
  get codigo() { return N && N.codigo ? N.codigo() : 999; }
  poe(e) { if (this.estado === e) return; this.estado = e; this.on.mudou(); }
  /** Abriu a tela: primeiro a versão. Quem não tem a mais nova não entra. */
  abre() {
    if (this.dentro) return; this.desliga(); this.poe('conferindo'); const vez = this.vez = (this.vez || 0) + 1; this.espera = t => { if (vez !== this.vez) return; this.espera = null; clearTimeout(this.prazo); this.conferida(t); }; this.prazo = setTimeout(() => this.espera && this.espera(''), 34000);
    if (N && N.conferir) N.conferir(); else fetch('versao-teste.json').then(r => r.text()).then(t => this.espera && this.espera(t), () => this.espera && this.espera(''));
  }
  conferida(t) {
    let v; try { v = JSON.parse(t); } catch { return this.poe('semrede'); } if (!v || !v.codigo) return this.poe('semrede'); this.info = v;
    if (v.codigo > this.codigo) { this.poe('velha'); this.on.velha(v); return; }
    const o = v.online || {}; if (o.fechado) { this.recado = String(o.fechado); return this.poe('fechado'); } this.nomeServidor = String(o.nome || 'Server 1').slice(0, 24); this.poe('ligando'); this.liga(o);
  }
  liga(o) {
    const s = this.store, meu = s.arma; this.sala = new Sala({ eu: { id: s.eu, nome: s.nome, cor: s.cor, arma: [meu.tipo, meu[meu.tipo]], v: s.mostraPlacar ? [s.on.v, s.on.d, s.on.m] : null, bots: s.botsOn }, fio: { publica: (x, leve) => this.fio && this.fio.publica(x, leve), ritmo: () => this.fio ? this.fio.ritmo() : 0.1 }, on: {
      comeca: opt => { this.poe('dentro'); return this.on.comeca(opt); }, gente: () => this.on.mudou(), chegou: q => this.compartilha(q), foi: q => this.on.foi && this.on.foi(q), fim: r => { if (r.vale) { r.venci ? s.on.v++ : s.on.d++; this.save(); this.atualiza(); } this.on.fim(r); }, morri: () => { s.on.m++; this.save(); this.atualiza(); }, cheia: () => { this.desliga(); this.poe('cheia'); }, som: (id, d) => { if (s.somTodos) this.on.som(id, d); }, voz: (id, k, d) => this.on.voz && this.on.voz(id, k, d),
    } });
    this.fio = new Fio({ servidores: o.servidores, topico: String(o.sala || 'natampa/2/servidor1').replace(/[#+]/g, ''), id: s.eu, on: { abriu: antes => { this.sala.abriu(); if (this.estado === 'ligando') this.poe('porta'); else if (this.estado === 'caiu') this.poe(this.sala.rod ? 'dentro' : 'entrando'); else this.on.mudou(); }, msg: x => this.sala && this.sala.recebe(x), caiu: () => { if (this.dentro) this.poe('caiu'); else if (this.estado === 'porta') this.poe('ligando'); } } }); clearTimeout(this.prazo); this.prazo = setTimeout(() => { if (this.estado === 'ligando') { this.desliga(); this.poe('semrede'); } }, 20000);
  }
  entra() { if (this.estado !== 'porta') return; if (this.sala.dentro >= LOTACAO) return this.poe('cheia'); this.poe('entrando'); this.sala.entra(); this.compartilha(); }
  sai() { if (this.sala && this.sala.entrou >= 0) this.sala.sai(); this.desliga(); this.poe('fora'); }
  desliga() { clearTimeout(this.prazo); this.espera = null; this.vez = (this.vez || 0) + 1; if (this.fio) { const f = this.fio; this.fio = null; setTimeout(() => f.fecha(), 150); } if (this.sala) this.sala.fora = true; this.sala = null; }
  /** O celular dormiu ou o jogo ficou no fundo: para os outros você já saiu, então entra de novo. */
  volta() { if (!this.dentro && this.estado !== 'caiu') return; const i = this.info; this.desliga(); this.on.aviso('Back to the room…'); this.poe('ligando'); this.liga(i.online || {}); const t = setInterval(() => { if (this.estado === 'porta') { clearInterval(t); this.entra(); } else if (this.estado !== 'ligando') clearInterval(t); }, 100); }
  atualiza() { const s = this.store; if (this.sala) this.sala.muda({ nome: s.nome, cor: s.cor, arma: [s.arma.tipo, s.arma[s.arma.tipo]], v: s.mostraPlacar ? [s.on.v, s.on.d, s.on.m] : null, bots: s.botsOn }); }
  apelido(t) { const n = limpaNome(t); if (n) { this.store.nome = n; this.save(); this.atualiza(); } return this.store.nome; }
  /** Manda o seu som só se você escolheu que os outros ouvem: ao entrar e para quem chega. */
  compartilha() { const s = this.store; if (!s.somTodos || !s.meuSom || !this.som || !this.sala || this.sala.entrou < 0) return; clearTimeout(this.ts); this.ts = setTimeout(() => { if (this.sala) this.sala.manda('som', { d: this.som }); }, 1200 + Math.random() * 1500); }
  /** Voz: cada pedaço tem 0,12 s. Só sai se o servidor aguentar. */
  get temVoz() { return !!this.sala && this.sala.entrou >= 0 && !!this.fio && this.fio.temVoz; }
  fala(k, d) { if (this.temVoz) this.sala.manda('z', { k, d }, true); }
  passo(dt) { const S = this.sala; if (!S) return; S.passo(dt); if (S.dentro !== this.n0) { this.n0 = S.dentro; this.on.mudou(); } }
}
