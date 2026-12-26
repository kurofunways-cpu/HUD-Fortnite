// Do botão Online até a partida: confere a versão, liga o fio, mostra quem está dentro e cuida de quem sai, volta ou fica sem internet.
// Com o servidor próprio (versao.json: online.servidor) há contas, torneio e banimento; sem ele, a sala usa os servidores públicos.
import { Sala, limpaNome, limpaRegra, LOTACAO } from './sala.js';
import { Fio } from './rede.js';
import { Casa } from './casa.js';
const N = window.Nativo, min = s => s > 90 ? `${Math.ceil(s / 60)} minutes` : `${s} seconds`;

export class Online {
  /** on: mudou(), comeca(opt) → simulador, fim(r), aviso(texto), velha(info), som(id, dados), foi(membro), e do servidor próprio: torneio(T), voto(v), votoFim(v), painel(p), erro(e), banido(tipo), criado(cod), contatoOk() */
  constructor(store, save, on) { Object.assign(this, { store, save, on }); this.estado = 'fora'; this.fio = this.sala = this.casa = this.tor = null; this.portaN = 0; this.info = null; this.espera = null; if (!store.eu) { store.eu = Array.from({ length: 10 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 32)]).join(''); save(); } if (!store.nome) { store.nome = 'Player ' + (100 + Math.floor(Math.random() * 900)); save(); } }
  get dentro() { return this.estado === 'dentro' || this.estado === 'entrando'; }
  get codigo() { return N && N.codigo ? N.codigo() : 999; }
  get aparelho() { if (N && N.aparelho) return N.aparelho(); let a = this.store.ap; if (!a) { a = this.store.ap = Array.from({ length: 64 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join(''); this.save(); } return a; }
  /** Tem servidor próprio e uma conta aberta? */
  get conta() { return this.casa && this.casa.eu; }
  /** Entrando ou dentro da sala de um torneio. */
  get emTorneio() { return !!this.quer && this.quer.k === 'torEntra'; }
  get dono() { return !!this.conta && this.conta.dono; }
  /** Quantas pessoas estão na sala, vistas da porta ou de dentro. */
  get gente() { return this.casa && !this.sala ? this.portaN : this.sala ? this.sala.dentro : 0; }
  poe(e) { if (this.estado === e) return; this.estado = e; this.on.mudou(); }
  /** Abriu a tela: primeiro a versão. Quem não tem a mais nova não entra. */
  abre() {
    if (this.dentro) return; if (this.casa && this.casa.aberta && !this.casa.ban) { this.recado = ''; if (this.conta) { this.poe('porta'); this.casa.pede({ k: 'olha' }); } else this.poe('conta'); this.on.mudou(); return; }
    this.desliga(); this.poe('conferindo'); const vez = this.vez = (this.vez || 0) + 1; this.espera = t => { if (vez !== this.vez) return; this.espera = null; clearTimeout(this.prazo); this.conferida(t); }; this.prazo = setTimeout(() => this.espera && this.espera(''), 34000);
    if (N && N.conferir) N.conferir(); else fetch('versao-teste.json').then(r => r.text()).then(t => this.espera && this.espera(t), () => this.espera && this.espera(''));
  }
  conferida(t) {
    let v; try { v = JSON.parse(t); } catch { return this.poe('semrede'); } if (!v || !v.codigo) return this.poe('semrede'); this.info = v;
    if (v.codigo > this.codigo) { this.poe('velha'); this.on.velha(v); return; }
    const o = v.online || {}; if (o.fechado) { this.recado = String(o.fechado); return this.poe('fechado'); } this.nomeServidor = String(o.nome || 'Server 1').slice(0, 24); this.poe('ligando'); const srv = typeof o.servidor === 'string' && /^(https:\/\/|http:\/\/127\.0\.0\.1)/.test(o.servidor) ? o.servidor : ''; if (this.store.srv !== srv) { this.store.srv = srv; this.save(); } if (srv) this.ligaCasa(srv); else this.liga(o);
    clearTimeout(this.prazo); this.prazo = setTimeout(() => { if (this.estado === 'ligando') { this.desliga(); this.poe('semrede'); } }, 20000);
  }
  novaSala(fio) {
    const s = this.store, meu = s.arma, E = this.conta; if (E) s.eu = E.id; return new Sala({ eu: { id: s.eu, nome: s.nome, cor: s.cor, arma: [meu.tipo, meu[meu.tipo]], skin: s.skin, v: s.mostraPlacar ? [s.on.v, s.on.d, s.on.m] : null, bots: s.botsOn }, fio, on: {
      comeca: opt => { this.poe('dentro'); return this.on.comeca(opt); }, gente: () => this.on.mudou(), regra: (a, b) => this.on.regra && this.on.regra(a, b), chegou: q => this.compartilha(q), foi: q => this.on.foi && this.on.foi(q), fim: r => { if (r.vale) { r.venci ? s.on.v++ : s.on.d++; this.save(); this.atualiza(); } this.on.fim(r); }, morri: () => { s.on.m++; this.save(); this.atualiza(); }, cheia: () => { this.desliga(); this.poe('cheia'); }, som: (id, d) => this.on.som(id, d), bloqueou: q => this.on.bloqueou && this.on.bloqueou(q), voz: (id, k, d) => this.on.voz && this.on.voz(id, k, d), passeio: () => this.on.passeio ? this.on.passeio() : null, passeioBots: () => this.on.passeioBots ? this.on.passeioBots() : null, anda: (id, a) => this.on.anda && this.on.anda(id, a), duelo: r => this.casa && this.casa.pede({ k: 'resultado', ...r }),
    } });
  }

  // ---------------------------------------------------------------- servidores públicos
  liga(o) {
    this.sala = this.novaSala({ publica: (x, leve) => this.fio && this.fio.publica(x, leve), ritmo: () => this.fio ? this.fio.ritmo() : 0.1 });
    this.fio = new Fio({ servidores: o.servidores, topico: String(o.sala || 'natampa/2/servidor1').replace(/[#+]/g, ''), id: this.store.eu, on: { abriu: antes => { this.sala.abriu(); if (this.estado === 'ligando') this.poe('porta'); else if (this.estado === 'caiu') this.poe(this.sala.rod ? 'dentro' : 'entrando'); else this.on.mudou(); }, msg: x => this.sala && this.sala.recebe(x), caiu: () => { if (this.dentro) this.poe('caiu'); else if (this.estado === 'porta') this.poe('ligando'); } } });
  }

  // ---------------------------------------------------------------- servidor próprio
  ligaCasa(url) {
    const c = this.casa = new Casa({ url, store: this.store, save: this.save, ap: this.aparelho, on: {
      ola: m => {
        this.store.sou = this.dono ? 1 : 0; // lembrado para quando jogar sem internet: só o dono escolhe entre vivo e zumbi
        if (c.ban) { if (this.sala) this.solta(); this.poe('banido'); this.on.banido(c.ban); return this.on.mudou(); } if (!c.eu) { if (this.sala) this.solta(); this.poe('conta'); return this.on.mudou(); }
        if (this.sala && this.quer) c.pede(this.quer); else { this.poe('porta'); c.pede({ k: 'olha' }); this.on.mudou(); if (m.k === 'conta' || !this.jaVi) { this.jaVi = 1; this.on.entrou && this.on.entrou(); } }
      },
      caiu: () => { if (this.dentro) this.poe('caiu'); else if (this.estado === 'porta' || this.estado === 'conta') this.poe('ligando'); }, porta: m => { this.portaN = m.n; this.on.mudou(); },
      sala: () => { const S = this.sala; if (!S) return; if (S.entrou >= 0) { S.abriu(); this.poe(S.rod ? 'dentro' : 'entrando'); } else { S.entra(); this.compartilha(); this.poe('entrando'); } this.on.mudou(); },
      gente: m => { if (this.sala) this.sala.chamada(m.L); }, msg: (x, de) => { if (this.sala && this.sala.entrou >= 0) this.sala.recebe(x, de); },
      fora: m => { if (m.m === 'ban') { this.solta(); this.store.ban = c.ban = m.tipo; this.save(); this.poe('banido'); this.on.banido(m.tipo); return; } const era = !!this.tor; this.solta(); if (m.m === 'cheia') return this.poe('cheia'); if (m.m === 'conta') return this.poe('conta'); this.recado = { outro: 'This account joined from another phone.', voto: 'The room voted you out for 5 minutes.', dono: 'The owner took you out for 5 minutes.', fora: `You can come back in ${min(m.seg || 60)}.`, torneio: 'This tournament was closed.' }[m.m] || 'You left the room.'; this.estado = 'fora'; this.poe('porta'); c.pede({ k: 'olha' }); this.on.expulso(this.recado, era); },
      tor: m => { this.tor = m.T; if (this.sala) this.sala.tor = m.T; this.on.torneio(m.T); }, voto: m => this.on.voto(m), votoFim: m => this.on.votoFim(m), cfg: () => this.on.mudou(), senhaOk: () => this.on.senhaOk && this.on.senhaOk(), painel: m => this.on.painel(m), mudou: () => this.on.painelMudou && this.on.painelMudou(), erro: m => { if (m.de === 'tor' && this.sala && this.sala.entrou < 0) { this.solta(); this.poe('porta'); } this.on.erro(m); }, criado: m => this.on.criado(m.cod), contatoOk: () => { c.pend = null; this.on.contatoOk(); },
    } });
  }
  /** Larga a sala, mas continua com a conta aberta. */
  solta() { if (this.sala) this.sala.fora = true; this.sala = this.tor = this.quer = null; this.fio = null; }
  montaSala(pedido, max) { this.solta(); this.recado = ''; const c = this.casa; this.quer = pedido; this.sala = this.novaSala({ publica: x => c.manda(x), ritmo: () => 0.1 }); this.sala.max = max; if (this.dono) this.sala.minha = limpaRegra(this.store.regra); this.sala.eu.rtt = c.rtt; this.fio = { temVoz: true }; c.pede(pedido); }
  /** joga: 1 ou 0 só interessa para o dono, que pode só assistir. */
  torneio(cod, joga) { if (!this.conta || !this.casa.aberta) return; if (this.sala && this.tor && this.tor.cod === cod) { this.quer = { k: 'torEntra', cod, joga }; return this.casa.pede(this.quer); } this.montaSala({ k: 'torEntra', cod, joga }, LOTACAO + 4); }

  entra() { if (this.estado !== 'porta') return; if (this.gente >= LOTACAO) return this.poe('cheia'); if (this.casa) { this.montaSala({ k: 'sala' }, LOTACAO); return this.poe('entrando'); } this.poe('entrando'); this.sala.entra(); this.compartilha(); }
  sai() { if (this.sala && this.sala.entrou >= 0) this.sala.sai(); if (this.casa && this.sala) this.casa.pede({ k: this.tor ? 'torSai' : 'deixa' }); this.desliga(); this.poe('fora'); }
  desliga() { clearTimeout(this.prazo); this.espera = null; this.vez = (this.vez || 0) + 1; if (this.casa) { const c = this.casa; this.casa = null; this.fio = null; this.jaVi = 0; setTimeout(() => c.fecha(), 150); } if (this.fio) { const f = this.fio; this.fio = null; setTimeout(() => f.fecha(), 150); } if (this.sala) this.sala.fora = true; this.sala = this.tor = this.quer = null; }
  /** O celular dormiu ou o jogo ficou no fundo: para os outros você já saiu, então entra de novo. */
  volta() {
    if (!this.dentro && this.estado !== 'caiu') return; const i = this.info, quer = this.quer; this.desliga(); this.on.aviso('Back to the room…'); this.poe('ligando'); const o = i.online || {};
    if (o.servidor) { this.ligaCasa(o.servidor); this.jaVi = 1; } else this.liga(o); const t = setInterval(() => { if (this.estado === 'porta') { clearInterval(t); if (quer && quer.k === 'torEntra') this.torneio(quer.cod, quer.joga); else this.entra(); } else if (this.estado !== 'ligando') clearInterval(t); }, 100);
  }
  atualiza() { const s = this.store; if (this.sala) this.sala.muda({ nome: s.nome, cor: s.cor, arma: [s.arma.tipo, s.arma[s.arma.tipo]], skin: s.skin, v: s.mostraPlacar ? [s.on.v, s.on.d, s.on.m] : null, bots: s.botsOn }); }
  apelido(t) { const n = limpaNome(t); if (n && !this.casa) { this.store.nome = n; this.save(); this.atualiza(); } return this.store.nome; }
  /** Manda o seu som só se você escolheu que os outros ouvem: ao entrar e para quem chega. */
  compartilha() { const s = this.store; if (!s.somTodos || !s.meuSom || !this.som || !this.sala || this.sala.entrou < 0) { clearTimeout(this.ts); if (this.dei && this.sala === this.dei) this.sala.manda('som', { d: '' }); this.dei = null; return; } clearTimeout(this.ts); this.ts = setTimeout(() => { if (this.sala && this.som) { this.dei = this.sala; this.sala.manda('som', { d: this.som }); } }, 1200 + Math.random() * 1500); }
  /** Voz: cada pedaço tem 0,12 s. Só sai se o servidor aguentar. */
  get temVoz() { return !!this.sala && this.sala.entrou >= 0 && !!this.fio && this.fio.temVoz && (!this.casa || this.casa.aberta); }
  fala(k, d) { if (this.temVoz) this.sala.manda('z', { k, d }, true); }
  passo(dt) { const S = this.sala; if (!S) return; if (this.casa) S.eu.rtt = this.casa.rtt; S.passo(dt); if (S.dentro !== this.n0) { this.n0 = S.dentro; this.on.mudou(); } }
}
