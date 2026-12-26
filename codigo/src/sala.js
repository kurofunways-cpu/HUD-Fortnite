// A sala do online. Cada aparelho simula a partida inteira e só decide o que é seu: onde está, se defendeu, se levou a bola.
// Quem está na sala há mais tempo é o anfitrião: sorteia o saque, move os bots e começa as rodadas. Se ele sai, o próximo assume na hora.
// Nada aqui desenha nem usa a rede direto: o "fio" entrega e recebe textos, então dá para testar com uma rede de mentira.
export const PROTO = 2, LOTACAO = 8, MINIMO = 4; // MINIMO: bots completam a partida até este número, a não ser que alguém da sala tenha desligado os bots
const SUMIU = 7, INTERVALO = 6, NOMES_BOT = ['Bot Amber', 'Bot Ember', 'Bot Ash', 'Bot Dune'];
export const limpaNome = s => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
const num = (v, a, b, d = 0) => typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d, r2 = v => Math.round(v * 100) / 100, int = (v, a, b, d) => Math.round(num(v, a, b, d));
const ARMAS = ['escudo', 'espada', 'fogo'];
export const RITMOS = [0.75, 1, 1.3, 1.6];
/** As regras do dono, sempre inteiras e dentro dos limites. vidas: 0 é o normal; volta: 0 ninguém, 1 só o dono, 2 todo mundo; ritmo: a velocidade da bola; v: vidas de cada um, pela identidade. */
export const limpaRegra = r => { const q = r && typeof r === 'object' ? r : {}, v = {}; if (q.v && typeof q.v === 'object') for (const k of Object.keys(q.v).slice(0, 16)) { const n = int(q.v[k], 0, 9, 0); if (n && k.length <= 16) v[k] = n; } return { vidas: int(q.vidas, 0, 9, 0), volta: int(q.volta, 0, 2, 0), ritmo: int(q.ritmo, 0, 3, 1), v }; };

export class Sala {
  constructor({ eu, fio, on, rnd = Math.random }) {
    this.fio = fio; this.on = on; this.rnd = rnd; this.t = 0; this.seq = 0; this.eu = { bots: true, ...eu, nome: limpaNome(eu.nome) || 'Player', lugar: 0, visto: 0, rtt: 0.12 }; this.membros = new Map(); this.sim = null; this.rod = null; this.fase = 'entrando'; this.falta = 0; this.entrou = -1; this.eco = new Map();
    this.tb = this.tp = this.te = 0; this.pediu = -9; this.ultimo = null; this.erro = 0; this.fora = false; this.vistos = new Map(); this.nomes = null; this.tor = null; this.regra = limpaRegra(); this.minha = null; this.max = LOTACAO; // nomes: quem é quem, pelo servidor; tor: o torneio desta sala
  }
  // ---------------------------------------------------------------- quem está aqui
  /** Quantas pessoas estão na sala, mesmo sem entrar. */
  get dentro() { return this.entrou < 0 ? this.vistos.size : this.gente.filter(m => m.lugar > 0).length; }
  get gente() { return [this.eu, ...this.membros.values()]; }
  get chefe() { let c = null; for (const m of this.gente) if (m.lugar > 0 && (!c || m.lugar < c.lugar || (m.lugar === c.lugar && m.id < c.id))) c = m; return c; }
  get mando() { return this.chefe === this.eu; }
  cartao() { const e = this.eu; return { nm: e.nome, c: e.cor, a: e.arma, s: e.skin, v: e.v || null, b: e.bots === false ? 0 : 1, g: e.lugar, r: r2(e.rtt) }; }
  /** Alguém na sala desligou os bots? Então ninguém joga com eles. */
  get semBots() { return !!this.tor || this.gente.some(m => m.lugar > 0 && m.bots === false); }
  /** Sem bots e sem mais ninguém: a sala espera outra pessoa chegar. */
  get esperando() { if (this.tor) return this.fase === 'intervalo' && !this.pronto; return this.fase === 'intervalo' && this.semBots && this.gente.filter(m => m.lugar > 0).length < 2; }
  /** Torneio: o duelo da vez, enquanto não tem vencedor. */
  get duelo() { const T = this.tor; if (!T || T.estado !== 'valendo') return null; const d = T.duelos[T.atual]; return d && !d[2] ? { k: T.atual, a: d[0], b: d[1], vez: d[4], duvida: !!d[5] } : null; }
  presente(id) { return this.gente.find(m => m.id === id && m.lugar > 0) || null; }
  get pronto() { const D = this.duelo; return !!D && !D.duvida && !!this.presente(D.a) && !!this.presente(D.b); }
  nomeDe(id, n) { const q = this.nomes && this.nomes.get(id); return q ? q.nome : limpaNome(n) || 'Player'; }
  /** O servidor diz quem está na sala: vale mais do que o nome que cada um manda. */
  chamada(L) { this.nomes = new Map(L.map(l => [l[0], { nome: limpaNome(l[1]) || 'Player', dono: !!l[2] }])); for (const q of this.membros.values()) q.nome = this.nomeDe(q.id, q.nome); if (this.souDono) { if (this.minha && !this.ditei) { this.ditei = true; this.dita(this.minha); } } else if (!this.tor && !L.some(l => l[2])) this.poeRegra(null); this.on.gente && this.on.gente(); }
  manda(t, d = {}, leve = false) { const m = { i: this.eu.id, n: ++this.seq, t, ...d }; if (!leve) { this.eco.set(this.seq, this.t); if (this.eco.size > 40) this.eco.delete(this.eco.keys().next().value); } this.fio.publica(JSON.stringify(m), leve); return m; }
  /** Rede ligada (ou religada): se apresenta de novo. */
  abriu() { this.ditei = false; if (this.entrou >= 0) this.manda('oi', this.cartao()); }
  entra() { if (this.entrou < 0) this.entrou = this.t; this.manda('oi', this.cartao()); }
  muda(o) { Object.assign(this.eu, o); if (o.nome !== undefined) this.eu.nome = limpaNome(o.nome) || 'Player'; if (this.entrou >= 0) this.manda('ola', this.cartao()); }
  sai() { this.fora = true; this.manda('tchau'); }

  /** de: quem mandou, segundo o servidor. Nos servidores públicos não existe, e vale o que está escrito. */
  recebe(texto, de) {
    if (this.fora || texto.length > 60000) return; let m; try { m = JSON.parse(texto); } catch { return; } if (m && de) m.i = de; if (!m || typeof m.i !== 'string' || m.i.length > 16 || typeof m.t !== 'string') return;
    if (this.entrou < 0) { if (m.i !== this.eu.id) { if (m.t === 'tchau') this.vistos.delete(m.i); else if (m.t !== 'x') this.vistos.set(m.i, this.t); } return; } // só olhando da porta: conta quem está dentro
    if (m.i === this.eu.id) { const t = this.eco.get(m.n); if (t !== undefined) { this.eco.delete(m.n); this.eu.rtt += (num(this.t - t, 0, 2) - this.eu.rtt) * 0.25; } return; }
    if (m.t === 'x') { const q = this.membros.get(m.i); if (q) q.visto = Math.min(q.visto, this.t - SUMIU + (this.tor ? 7 : 2.5)); return; } // a ligação dele caiu: dá um tempo para voltar
    if (m.t === 'tchau') { this.foi(m.i); return; }
    let q = this.membros.get(m.i); const n = int(m.n, 0, 1e9, 0);
    if (q) { if (n > q.n) { q.velhos.add(q.n); q.n = n; } else if (n === q.n || q.velhos.has(n) || n < q.n - 60 || m.t === 'p' || m.t === 'q' || m.t === 'g') { if (!(m.t === 'oi' && n < q.n - 60)) return; q.n = n; q.velhos.clear(); } else q.velhos.add(n); if (q.velhos.size > 90) q.velhos = new Set([...q.velhos].sort((a, b) => b - a).slice(0, 50)); q.visto = this.t; }
    if (m.t === 'oi' || m.t === 'ola') {
      const novo = !q; if (!q) { if (this.membros.size >= LOTACAO * 2) return; q = { id: m.i, n, velhos: new Set(), visto: this.t, lugar: 0, rtt: 0.15 }; this.membros.set(m.i, q); }
      q.nome = this.nomeDe(q.id, m.nm); q.bots = m.b !== 0; q.cor = int(m.c, 0, 7, 0); q.arma = Array.isArray(m.a) ? [ARMAS.includes(m.a[0]) ? m.a[0] : 'escudo', int(m.a[1], 0, m.a[0] === 'escudo' ? 4 : 2, 0)] : ['escudo', 0]; q.skin = int(m.s, 0, 5, -1); q.v = Array.isArray(m.v) ? [0, 1, 2].map(i => int(m.v[i], 0, 1e6, 0)) : null; q.rtt = num(m.r, 0.005, 1, 0.15); if (m.g) q.lugar = int(m.g, 0, 1e6, 0);
      if (m.t === 'oi') { this.manda('ola', this.cartao()); if (this.souDono && this.minha) this.manda('dn', { r: this.minha }); this.on.chegou && this.on.chegou(q); if (this.mando && this.rod) this.conta(this.fase === 'jogo' ? 'i' : 'e'); if (this.mando && this.fase === 'jogo' && novo && this.humanos(this.rod.L) < 2) this.apressa = this.t + 2.2; }
      this.on.gente && this.on.gente(); return;
    }
    if (!q) { if (this.t - this.pediu > 1.5 && this.entrou >= 0) { this.pediu = this.t; this.manda('oi', this.cartao()); } return; } // alguém que ainda não conheço
    if (m.t === 'b') { const g = int(m.g, 0, 1e6, 0); if (g !== q.lugar) { q.lugar = g; this.on.gente && this.on.gente(); } q.rtt = num(m.r, 0.005, 1, 0.15); return; }
    if (m.t === 'z') { if (typeof m.d === 'string' && m.d.length < 3000 && this.on.voz && q.lugar > 0) this.on.voz(q.id, int(m.k, 0, 1e9, 0), m.d); return; } // um pedacinho de voz
    if (m.t === 'g') { if (q.lugar > 0 && this.on.anda) { this.on.anda(q.id, m.p); if (q === this.chefe && Array.isArray(m.b)) for (const a of m.b.slice(0, 8)) if (Array.isArray(a) && /^bot\d$/.test(a[0])) this.on.anda(a[0], a.slice(1)); } return; } // andando em volta da arena
    if (m.t === 'som') { if (typeof m.d === 'string' && m.d.length < 50000 && this.on.som) this.on.som(q.id, m.d); return; }
    if (m.t === 'bs') { if (m.p === this.eu.id && q.lugar > 0 && this.on.bloqueou) this.on.bloqueou(q); return; } // bloqueou o meu som de arma
    if (this.jogada[m.t]) try { this.jogada[m.t].call(this, m, q); } catch { this.erro++; } // mensagem torta de outra pessoa não derruba o jogo
  }
  foi(id) {
    const q = this.membros.get(id); if (!q) return; this.membros.delete(id); if (this.sim && this.rod) { const k = this.meu(id); if (k > 0) this.sim.sumiu(k); } this.on.foi && this.on.foi(q); this.on.gente && this.on.gente();
  }

  // ---------------------------------------------------------------- poderes do dono (no torneio não valem)
  // Quem é o dono diz o servidor, em chamada(), e é o servidor quem carimba de quem veio cada recado: ninguém consegue se passar por ele.
  ehDono(id) { const q = this.nomes && this.nomes.get(id); return !!q && q.dono; }
  get souDono() { return !this.tor && this.ehDono(this.eu.id); }
  /** O dono mudou alguma regra no próprio celular. */
  dita(r) { this.minha = limpaRegra(r); if (!this.souDono) return; this.poeRegra(this.minha); if (this.entrou >= 0) this.manda('dn', { r: this.minha }); }
  /** Uma ordem do dono: r, reviver alguém agora; f, acabar a rodada. Quem executa é quem comanda a sala. */
  ordena(k, w) { if (!this.souDono) return; if (this.mando) this.cumpre(k, w); else this.manda('dc', { k, w }); }
  cumpre(k, w) {
    const s = this.sim; if (!s || !this.rod || this.fase !== 'jogo' || s.over) return; if (k === 'f') { this.manda('f', { r: this.rod.r, w: '', nova: 1 }); this.acabou(null, 3); return; }
    if (k === 'r') { const p = s.people[this.meu(w)]; if (p && !p.alive && !p.fora) { this.rod.valendo = false; s.renasce(p.id, p.max); } }
  }
  maxDe(id) { return this.tor ? 0 : this.regra.v[id] || this.regra.vidas; }
  poeRegra(r) { const antes = this.regra; this.regra = limpaRegra(r); this.on.regra && this.on.regra(antes, this.regra); if (this.tor || this.fase !== 'jogo' || !this.sim) return; if (this.mexida) this.rod.valendo = false; this.sim.veloz = RITMOS[this.regra.ritmo]; this.sim.mudaVidas(p => this.maxDe(p.net)); }
  /** Rodada com gente voltando ou com vidas diferentes não conta no placar. */
  get mexida() { return !this.tor && (this.regra.volta > 0 || Object.keys(this.regra.v).length > 0); }
  /** Tem gente na sala esperando a próxima rodada? */
  get fila() { return !!this.rod && this.gente.some(m => m.lugar > 0 && !this.rod.L.some(e => e[0] === m.id)); }
  /** Esta pessoa retorna depois de cair? Quando vale para todo mundo, para de valer depois de 3 minutos (1, se tem gente esperando): senão a rodada não acaba nunca. */
  retorna(p) { const v = this.tor ? 0 : this.regra.volta; if (!v || p.bot || p.fora || !this.rod) return false; if (v === 2) return this.sim.time < (this.fila ? 60 : 180); return this.ehDono(this.idDe(p.id)); }

  // ---------------------------------------------------------------- rodadas
  humanos(L) { return L.filter(e => !e[1]).length; }
  meu(id) { return this.rod ? this.rod.ordem.indexOf(id) : -1; }
  idDe(k) { return this.rod.ordem[k]; }
  lista() {
    if (this.tor) { const D = this.duelo; return [D.a, D.b].map(i => this.presente(i)).map(m => [m.id, 0, m.nome, m.cor, ...m.arma, m.skin]); }
    // quem joga a próxima rodada: todos da sala e bots até completar
    const H = this.gente.filter(m => m.lugar > 0).sort((a, b) => a.lugar - b.lugar || (a.id < b.id ? -1 : 1)).slice(0, LOTACAO), L = H.map(m => [m.id, 0, m.nome, m.cor, ...m.arma, m.skin]);
    if (!this.semBots) for (let k = 0; L.length < MINIMO; k++) L.push(['bot' + k, 1, NOMES_BOT[k], int(this.rnd() * 7, 0, 7, 0), ARMAS[int(this.rnd() * 2, 0, 2, 0)], int(this.rnd() * 2, 0, 2, 0)]); return L;
  }
  /** Monta a rodada neste aparelho, com você sempre na posição 0. */
  monta(r, L, meio) {
    const jogo = L.some(e => e[0] === this.eu.id), ordem = [this.eu.id, ...L.map(e => e[0]).filter(i => i !== this.eu.id)]; this.rod = { r, L, ordem, meio: !!meio, valendo: this.humanos(L) > 1 && !this.mexida, dentro: jogo, duelo: this.duelo }; this.fase = 'jogo'; this.ultimo = null; this.torto = 0; this.apressa = 0;
    const por = id => L.findIndex(e => e[0] === id), lista = ordem.map(id => { const k = por(id), e = L[k]; return e ? { net: id, bot: !!e[1], remoto: id !== this.eu.id && !(e[1] && this.mando), nome: limpaNome(e[2]), cor: int(e[3], 0, 7, 0), arma: { tipo: ARMAS.includes(e[4]) ? e[4] : 'escudo', mod: int(e[5], 0, e[4] === 'escudo' ? 4 : 2, 0) }, skin: int(e[6], 0, 5, -1), lugar: k } : { net: id, fora: true, lugar: 0, nome: this.eu.nome, cor: this.eu.cor, arma: { tipo: this.eu.arma[0], mod: this.eu.arma[1] } }; });
    this.sim = this.on.comeca({ mode: 'online', level: 'online', lista }); if (!this.tor) { this.sim.veloz = RITMOS[this.regra.ritmo]; this.sim.mudaVidas(p => this.maxDe(p.net)); } this.sim.manda = this.mando; this.sim.volta = p => this.retorna(p); this.sim.lag = (de, para) => { const a = this.quem(de), b = this.quem(para); return ((de === 0 ? this.eu.rtt : 0) + (b ? b.rtt : 0.12)) * (a || b ? 1 : 0); };
  }
  quem(k) { const id = this.rod && this.rod.ordem[k]; if (!id) return null; if (id.startsWith('bot')) return this.chefe; return id === this.eu.id ? this.eu : this.membros.get(id) || null; }
  nova() { const L = this.lista(), r = int(this.rnd() * 1e9, 1, 1e9, 1); this.monta(r, L); this.manda('i', { r, L }); }
  /** Estado inteiro, para quem chega no meio e para corrigir quem perdeu alguma mensagem. */
  estado() { const s = this.sim, b = s.ball; return { f: s.flight, h: s.hits, vd: s.people.filter(p => !p.fora).map(p => [this.idDe(p.id), p.alive ? p.lives : 0]), bo: b.on ? { v: this.voo() } : { w: b.posse >= 0 ? this.idDe(b.posse) : '', tt: r2(b.tempo) } }; }
  conta(t) { if (t === 'i') this.manda('i', { r: this.rod.r, L: this.rod.L, m: 1, ...this.estado() }); else this.manda('e', this.fase === 'jogo' ? { r: this.rod.r, fa: 'j', ...this.estado() } : { fa: 'i', tt: r2(Math.max(0, this.falta)) }); }
  voo() { const v = this.sim.voo(); v.de = this.idDe(v.de < 0 ? 0 : v.de); v.para = this.idDe(v.para); return v; }
  vooDe(m) { const v = m.v; if (!v || !Array.isArray(v.p) || v.p.length !== 9) return null; const K = ['reta', 'esq', 'dir', 'cima', 'baixo', 'largaE', 'largaD'], de = this.meu(v.de), para = this.meu(v.para); if (de < 0 || para < 0) return null; return { f: int(v.f, 0, 1e6, 0), de, para, k: K.includes(v.k) ? v.k : 'reta', v: num(v.v, 5, 62, 12), h: int(v.h, 0, 1e6, 0), p: v.p.map((x, i) => num(x, -60, 60, i === 8 ? 10 : 0)) }; }

  /** Chame a cada quadro. */
  passo(dt) {
    if (this.fora) return; this.t += dt; if (this.entrou < 0) { for (const [i, t] of this.vistos) if (this.t - t > 4) this.vistos.delete(i); return; }
    if (!this.eu.lugar && this.t - this.entrou > 1.8) { // já ouviu todo mundo: escolhe o próximo lugar
      const L = [...this.membros.values()].map(m => m.lugar), cheios = L.filter(g => g > 0).length; if (cheios >= this.max) { this.sai(); this.on.cheia && this.on.cheia(); return; }
      this.eu.lugar = Math.max(0, ...L) + 1; this.manda('ola', this.cartao()); if (this.fase === 'entrando') { this.fase = 'intervalo'; this.falta = this.mando ? 2.5 : 8; } if (this.tor) this.falta = 5; this.on.gente && this.on.gente();
    }
    for (const q of [...this.membros.values()]) if (this.t - q.visto > SUMIU) this.foi(q.id);
    if (this.eu.lugar && this.t - this.tb > 1) { this.tb = this.t; this.manda('b', { g: this.eu.lugar, r: r2(this.eu.rtt) }); }
    if (!this.eu.lugar) return; const s = this.sim, jogo = this.fase === 'jogo', mando = this.mando;
    if (jogo && s && s.manda !== mando) { s.manda = mando; for (const p of s.people) if (p.bot) { p.remoto = !mando; if (!mando) p.alvo = null; } } // assumiu (ou devolveu) o comando no meio da partida
    if (jogo && s && mando && !s.over) { // o anfitrião saiu na hora decisiva: quem assume termina a rodada ou põe a bola em jogo de novo
      const V = s.alive(), b = s.ball, k = b.posse >= 0 ? b.posse : b.on ? b.target : -1; if (V.length <= 1 && !s.voltam) s.fim(V[0] || null); else if (k >= 0 && !s.people[k].alive) s.serve(0.6);
    }
    if (mando) {
      if (jogo && this.tor && !s.over) { const D = this.duelo, E = this.rod.duelo; if (!D || !E || D.k !== E.k || D.vez !== E.vez) { this.manda('f', { r: this.rod.r, w: '', nova: 1 }); this.acabou(null, 4); return; } } // o servidor já decidiu este duelo
      if (!jogo) { if (this.esperando) this.falta = 3; else { this.falta -= dt; if (this.falta <= 0) this.nova(); } }
      else if (this.semBots && this.humanos(this.rod.L) < 2 && !this.apressa) this.apressa = this.t + 1; // sozinho com bots e alguém não quer bots: acaba esta rodada
      else if (this.apressa && this.t > this.apressa && this.humanos(this.rod.L) < 2) { this.apressa = 0; this.acabou(null, 3); this.manda('f', { r: this.rod.r, w: '', nova: 1 }); }
      if (this.t - this.te > 1) { this.te = this.t; this.conta('e'); }
    } else if (!jogo && !this.esperando) this.falta = Math.max(0, this.falta - dt);
    if (s && this.on.passeio && this.t - (this.tg || 0) > (this.fio.ritmo ? this.fio.ritmo() : 0.1)) { const c = this.on.passeio(); if (c) { this.tg = this.t; const parado = this.ug && c.every((v, i) => v === this.ug[i]); if (!parado || this.t - this.tgg > 1) { this.ug = c; this.tgg = this.t; const b = this.on.passeioBots && this.on.passeioBots(); this.manda('g', b ? { p: c, b } : { p: c }, true); } } else { const b = this.on.passeioBots && this.on.passeioBots(); if (b) { this.tg = this.t; this.manda('g', { p: 0, b }, true); } } } // fora da rodada: onde você anda
    if (this.fase === 'jogo' && s && !s.over) {
      if (this.t - this.tp > (this.fio.ritmo ? this.fio.ritmo() : 0.1)) { this.tp = this.t; const e = s.people[0]; if (e.alive) this.manda('p', { p: this.corpo(e) }, true); if (mando) { const B = s.people.filter(p => p.bot && p.alive); if (B.length) this.manda('q', { q: B.map(p => [p.net, ...this.corpo(p)]) }, true); } }
    }
  }
  corpo(p) { return [r2(p.x), r2(p.z), r2(p.vx), r2(p.vz), r2(p.yaw), this.sim.cps(p)]; }
  poe(k, a) { const p = this.sim.people[k]; if (!p || !p.remoto || !Array.isArray(a)) return; p.alvo = { x: num(a[0], -22, 22), z: num(a[1], -22, 22), vx: num(a[2], -31, 31), vz: num(a[3], -31, 31), yaw: num(a[4], -4, 4), t: 0 }; p.cpsRede = int(a[5], 0, 40, 0); }

  /** O que aconteceu aqui e os outros precisam saber. Chame com os eventos do simulador antes de apagá-los. */
  conta_eventos(evs) {
    const s = this.sim; if (!s || this.fase !== 'jogo') return;
    for (const e of evs) {
      if (e.rede) continue; const p = e.who >= 0 ? s.people[e.who] : null;
      if (p && !p.remoto && s.dono(p) && /^(bloqueio|pulo|impulso)$/.test(e.type)) this.manda('a', { w: p.net, k: e.type[0] === 'b' ? 'b' : e.type[0] === 'p' ? 'j' : 'd' });
      else if ((e.type === 'rebate' || e.type === 'lance') && s.dono(p)) this.ultimo = this.manda('v', { r: this.rod.r, tp: e.type, v: this.voo() });
      else if ((e.type === 'saque' || e.type === 'alvo') && s.manda) this.ultimo = this.manda('v', { r: this.rod.r, tp: e.type === 'alvo' ? 'alvo' : 'saque', v: this.voo() });
      else if (e.type === 'posse' && s.manda) this.ultimo = this.manda('s', { r: this.rod.r, f: s.flight, w: p.net });
      else if (e.type === 'acerto' && (s.dono(p) || s.manda)) { this.ultimo = this.manda('h', { r: this.rod.r, f: s.flight, w: p.net, vd: e.lives }); if (e.who === 0 && this.rod.valendo) this.on.morri && this.on.morri(); }
      else if (e.type === 'voltou' && s.manda) this.manda('rv', { r: this.rod.r, w: p.net, l: e.lives });
      else if (e.type === 'fim' && s.manda) { this.manda('f', { r: this.rod.r, w: e.who >= 0 ? this.idDe(e.who) : '' }); this.acabou(e.who >= 0 ? this.idDe(e.who) : ''); }
    }
  }
  acabou(w, falta = this.tor ? 8 : INTERVALO) { if (this.fase !== 'jogo') return; if (this.tor && w && this.rod.dentro && this.rod.duelo && this.on.duelo) this.on.duelo({ d: this.rod.duelo.k, vez: this.rod.duelo.vez, v: w }); this.fase = 'intervalo'; this.falta = falta; const R = this.rod, k = w ? R.ordem.indexOf(w) : -1, e = k >= 0 ? R.L.find(q => q[0] === w) : null; this.on.fim && this.on.fim({ venci: k === 0 && R.dentro, vale: R.valendo && R.dentro && w !== null, nome: e ? limpaNome(e[2]) : '', nova: w === null }); }

  jogada = {
    p(m, q) { if (this.sim && this.rod) this.poe(this.meu(q.id), m.p); },
    q(m, q) { if (this.sim && this.rod && q === this.chefe && Array.isArray(m.q)) for (const a of m.q.slice(0, 8)) if (Array.isArray(a)) this.poe(this.meu(a[0]), a.slice(1)); },
    a(m, q) {
      const s = this.sim; if (!s || !this.rod) return; const k = this.meu(m.w), p = s.people[k]; if (!p || !p.remoto || !p.alive || (p.bot ? q !== this.chefe : m.w !== q.id)) return;
      if (m.k === 'b') { p.block = 0.4; p.swing = 0.3; s.emit('bloqueio', { who: k, rede: 1 }); } else if (m.k === 'j') { p.vy = 12.2; p.ground = false; s.emit('pulo', { who: k, rede: 1 }); } else if (m.k === 'd') { p.dash = 0.17; p.ddx = Math.sin(p.yaw); p.ddz = Math.cos(p.yaw); s.emit('impulso', { who: k, rede: 1 }); }
    },
    v(m) { const s = this.sim; if (!s || !this.rod || m.r !== this.rod.r) return; const v = this.vooDe(m); if (!v || v.f <= s.flight) return; if (s.recebeVoo(v, ['rebate', 'lance', 'saque', 'alvo'].includes(m.tp) ? m.tp : 'alvo')) this.rede(); },
    s(m, q) { const s = this.sim; if (!s || !this.rod || m.r !== this.rod.r || q !== this.chefe) return; const k = this.meu(m.w), f = int(m.f, 0, 1e6, 0); if (k < 0 || f <= s.flight) return; s.chama(k); s.flight = f; this.rede(); },
    h(m, q) { const s = this.sim; if (!s || !this.rod || m.r !== this.rod.r) return; const k = this.meu(m.w), f = int(m.f, 0, 1e6, 0), p = s.people[k]; if (!p || f <= s.flight || (m.w !== q.id && q !== this.chefe)) return; if (s.recebeAcerto(k, int(m.vd, 0, 9, 0), f)) { this.rede(); if (k === 0 && this.rod.valendo) this.on.morri && this.on.morri(); } },
    dn(m, q) { if (!this.tor && this.ehDono(q.id)) this.poeRegra(m.r); },
    dc(m, q) { if (!this.tor && this.mando && this.ehDono(q.id)) this.cumpre(m.k, m.w); },
    rv(m, q) { const s = this.sim; if (!s || !this.rod || m.r !== this.rod.r || q !== this.chefe) return; const k = this.meu(m.w), p = s.people[k]; if (p && !p.alive && s.renasce(k, int(m.l, 1, 9, 1))) this.rede(); },
    i(m, q) { if (q !== this.chefe && this.eu.lugar && this.mando) return; if (!Array.isArray(m.L) || m.L.length > LOTACAO || m.L.some(e => !Array.isArray(e) || typeof e[0] !== 'string')) return; const r = int(m.r, 1, 1e9, 0); if (this.rod && this.rod.r === r && this.fase === 'jogo') return; this.monta(r, m.L, m.m); if (m.m) this.acerta(m, true); },
    f(m, q) { if (!this.rod || m.r !== this.rod.r || q !== this.chefe) return; const k = this.meu(m.w), s = this.sim; if (s && !m.nova) { s.fim(k >= 0 ? s.people[k] : null); this.rede(true); } else if (s) s.over = { win: false, who: -1, hits: s.hits, blocks: 0, place: 0 }; this.acabou(m.nova ? null : String(m.w || ''), m.nova ? 3 : undefined); },
    e(m, q) {
      if (q !== this.chefe) return; if (m.fa === 'i') { if (this.fase === 'jogo') this.acabou('', num(m.tt, 0, 20, 3)); this.fase = 'intervalo'; this.falta = num(m.tt, 0, 20, 3); return; }
      if (!this.rod || m.r !== this.rod.r || this.fase !== 'jogo') { if (this.t - this.pediu > 2) { this.pediu = this.t; this.manda('oi', this.cartao()); } return; } this.acerta(m, false);
    },
  };
  rede(tudo) { for (const e of this.sim.events) if (tudo || e.type !== 'fim') e.rede = 1; } // já aconteceu lá: não conta de novo. O fim quem anuncia é o anfitrião
  /** Compara com o estado do anfitrião. Só corrige se a diferença durar: no meio de uma jogada é normal um estar um passo à frente. */
  acerta(m, ja) {
    const s = this.sim, b = s.ball, f = int(m.f, 0, 1e6, 0); if (f < s.flight && !ja) { this.torto = 0; if (this.ultimo && this.ultimo.t !== 's' && (this.ultimo.v ? this.ultimo.v.f : this.ultimo.f) === s.flight && ++this.atras > 1) { this.atras = 0; const u = this.ultimo; delete u.i; delete u.n; const t = u.t; delete u.t; this.ultimo = this.manda(t, u); } return; } this.atras = 0;
    const bo = m.bo || {}, v = bo.v ? this.vooDe(bo) : null, w = bo.w ? this.meu(bo.w) : -1, igual = f === s.flight && (v ? b.on && b.target === v.para : w >= 0 ? b.posse === w : !b.on); if (!igual && !ja && ++this.torto < 2) return; const mudou = !igual || ja; this.torto = 0;
    if (Array.isArray(m.vd)) for (const [id, n] of m.vd) { const p = s.people[this.meu(id)], l = int(n, 0, 9, 0); if (!p || p.fora || p.lives === l) continue; if (l > 0) { if (p.alive) p.lives = l; else s.renasce(p.id, l); } else if (p.alive) { p.lives = 0; p.alive = false; p.gone = ja ? 9 : 1.5; } }
    if (!mudou) return; if (v) { if (s.people[v.para].alive) s.recebeVoo(v, 'alvo'); } else if (w >= 0) { s.chama(w); s.flight = f; b.tempo = num(bo.tt, 0, 3, 3); } else { b.on = false; b.posse = -1; b.wait = 1; } s.flight = f; this.rede();
  }
}
