// Servidor do Na Tampa!: contas, sala online, torneio com código, banimento e expulsão por voto.
// Roda na Cloudflare (Worker + um Durable Object com banco próprio), no plano grátis. Um objeto só, "casa", cuida de tudo.
// A partida em si é simulada nos celulares; aqui as mensagens só passam de um para o outro, sempre com a identidade carimbada pelo servidor.
import { DurableObject } from 'cloudflare:workers';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type' };
export default {
  async fetch(req, env) {
    const u = new URL(req.url); if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (u.pathname === '/ws' && req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket only', { status: 426 });
    if (u.pathname === '/ws' || (u.pathname === '/estado' && req.method === 'POST')) return env.CASA.get(env.CASA.idFromName('casa'), { locationHint: 'weur' }).fetch(req);
    return new Response('Na Tampa! server is up.\n', { headers: { 'content-type': 'text/plain' } });
  },
};

const LOTA = 8, MAXTEXTO = 60000, FORA_MS = 5 * 60000, ALFA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', agora = () => Date.now();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), sorteia = n => hex(crypto.getRandomValues(new Uint8Array(n))), sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const ale = n => { const a = new Uint32Array(1), m = Math.floor(4294967296 / n) * n; do crypto.getRandomValues(a); while (a[0] >= m); return a[0] % n; }, embaralha = L => { L = [...L]; for (let i = L.length - 1; i > 0; i--) { const j = ale(i + 1);[L[i], L[j]] = [L[j], L[i]]; } return L; };
const limpa = (s, n) => String(s == null ? '' : s).normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
/** Nomes que parecem iguais contam como o mesmo: sem espaços, sinais nem maiúsculas. */
const chaveDe = n => n.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const igual = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1)); return d === 0; }, HASH = /^[0-9a-f]{64}$/;

export class Casa extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.votoS = env.TESTE ? 3 : 30; this.ausente = env.TESTE ? 3000 : 45000; this.confirma = env.TESTE ? 1500 : 8000; this.sql = ctx.storage.sql; this.salas = new Map(); this.votos = new Map(); this.balde = new Map();
    ctx.blockConcurrencyWhile(async () => {
      for (const q of ['CREATE TABLE IF NOT EXISTS conta(id TEXT PRIMARY KEY, nome TEXT, chave TEXT UNIQUE, sal TEXT, senha TEXT, dono INTEGER, criada INTEGER, vista INTEGER)', 'CREATE TABLE IF NOT EXISTS sessao(tk TEXT PRIMARY KEY, conta TEXT, quando INTEGER)', 'CREATE TABLE IF NOT EXISTS aparelho(ap TEXT, conta TEXT, quando INTEGER, PRIMARY KEY(ap, conta))', 'CREATE TABLE IF NOT EXISTS ban(alvo TEXT PRIMARY KEY, tipo TEXT, conta TEXT, nome TEXT, quando INTEGER)', 'CREATE TABLE IF NOT EXISTS fora(conta TEXT PRIMARY KEY, ate INTEGER)', 'CREATE TABLE IF NOT EXISTS torneio(cod TEXT PRIMARY KEY, dados TEXT, quando INTEGER)', 'CREATE TABLE IF NOT EXISTS cfg(k TEXT PRIMARY KEY, v TEXT)', 'CREATE TABLE IF NOT EXISTS tent(k TEXT PRIMARY KEY, n INTEGER, ate INTEGER)']) this.sql.exec(q);
      this.T = new Map(this.linhas('SELECT * FROM torneio').map(l => [l.cod, JSON.parse(l.dados)])); this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
      this.al = await ctx.storage.getAlarm() || 0; for (const w of ctx.getWebSockets()) { const a = this.de(w); if (a && a.r) this.poeNaSala(w, a.r); } // acordou de um cochilo: refaz a lista de quem está em cada sala
    });
  }
  linhas(q, ...v) { return this.sql.exec(q, ...v).toArray(); }
  uma(q, ...v) { return this.linhas(q, ...v)[0] || null; }
  de(w) { try { return w.deserializeAttachment(); } catch { return null; } }
  grava(w, a) { w.serializeAttachment(a); }
  fala(w, o) { try { w.send(typeof o === 'string' ? o : JSON.stringify(o)); } catch { /* já caiu */ } }
  cfg(k) { const l = this.uma('SELECT v FROM cfg WHERE k=?', k); return l ? l.v : ''; }
  get votoLigado() { return this.cfg('voto') === '1'; }
  /** O que o dono liga para a sala: voto, vidas por pessoa (0: o normal) e quem volta depois de cair (0 ninguém, 1 só o dono, 2 todo mundo). */
  get regras() { return { voto: this.votoLigado, vidas: Math.min(9, +this.cfg('vidas') || 0), volta: Math.min(2, +this.cfg('volta') || 0) }; }
  contaDe(id) { return id ? this.uma('SELECT * FROM conta WHERE id=?', id) : null; }
  ehDono(c) { return !!c && (c.dono === 1 || (!!this.env.DONO && chaveDe(this.env.DONO) === c.chave)); }
  banDe(conta, ap) { const L = [conta && 'c:' + conta, ap && 'a:' + ap].filter(Boolean).map(k => this.uma('SELECT tipo FROM ban WHERE alvo=?', k)).filter(Boolean); return L.some(l => l.tipo === 'total') ? 'total' : L.length ? 'online' : null; }

  async fetch(req) {
    const u = new URL(req.url);
    if (u.pathname === '/estado') { // o aplicativo confere, ao abrir, se foi banido por completo
      let m = {}; try { m = await req.json(); } catch { /* vazio */ } const s = m && HASH.test(m.tk) ? this.uma('SELECT conta FROM sessao WHERE tk=?', await sha(m.tk)) : null; return Response.json({ ban: this.banDe(s && s.conta, m && HASH.test(m.ap) ? m.ap : '') }, { headers: CORS });
    }
    const ip = (req.headers.get('CF-Connecting-IP') || '').slice(0, 45), W = this.ctx.getWebSockets(); if (W.length > 400 || (ip && W.filter(w => (this.de(w) || {}).ip === ip).length >= 24)) return new Response('Full', { status: 503 });
    const p = new WebSocketPair(); this.ctx.acceptWebSocket(p[1]); this.grava(p[1], { c: null, ap: '', ip, r: null }); return new Response(null, { status: 101, webSocket: p[0] });
  }

  // ---------------------------------------------------------------- mensagens
  async webSocketMessage(w, x) {
    if (typeof x !== 'string' || x.length > MAXTEXTO) return w.close(1009, 'too big');
    const t = agora(); let b = this.balde.get(w); if (!b) this.balde.set(w, b = { n: 160, t }); b.n = Math.min(160, b.n + (t - b.t) * 0.06) - 1; b.t = t; if (b.n < 0) return w.close(1008, 'too fast'); // até 60 por segundo
    const a = this.de(w); if (!a) return;
    if (x[0] === 'M') { // recado da partida: passa adiante com o nome de quem mandou
      if (!a.r || !a.c) return; const s = this.salas.get(a.r); if (!s) return; const y = 'M' + a.c + '|' + x.slice(1); for (const o of s) if (o !== w) this.fala(o, y); return;
    }
    let m; try { m = JSON.parse(x); } catch { return; } if (!m || typeof m.k !== 'string' || !Object.hasOwn(this.pedidos, m.k)) return;
    try { await this.pedidos[m.k].call(this, w, a, m); } catch (e) { console.error(m.k, e && e.stack); this.fala(w, { k: 'erro', de: m.k, m: 'server' }); }
  }
  webSocketClose(w) { this.larga(w); try { w.close(1000); } catch { /* já fechou */ } }
  webSocketError(w) { this.larga(w); }
  larga(w) { const a = this.de(w); this.balde.delete(w); if (a && a.r) this.saiDaSala(w, a); }

  // ---------------------------------------------------------------- limites de tentativa
  /** Conta uma tentativa. Falso quando passou do limite. */
  tenta(k, max, min) { const t = agora(), l = this.uma('SELECT * FROM tent WHERE k=?', k), n = l && l.ate > t ? l.n + 1 : 1; this.sql.exec('INSERT OR REPLACE INTO tent VALUES(?,?,?)', k, n, l && l.ate > t ? l.ate : t + min * 60000); if (ale(50) === 0) this.sql.exec('DELETE FROM tent WHERE ate<?', t); return n <= max; }

  // ---------------------------------------------------------------- salas
  poeNaSala(w, r) { let s = this.salas.get(r); if (!s) this.salas.set(r, s = new Set()); s.add(w); }
  gente(r) { const L = []; for (const w of this.salas.get(r) || []) { const a = this.de(w); if (a && a.c) L.push([a.c, a.n, a.d ? 1 : 0]); } return L; }
  paraSala(r, o) { const x = JSON.stringify(o); for (const w of this.salas.get(r) || []) this.fala(w, x); }
  wsDe(id, r) { for (const w of r ? this.salas.get(r) || [] : this.ctx.getWebSockets()) { const a = this.de(w); if (a && a.c === id) return w; } return null; }
  entraNaSala(w, a, r) {
    if (a.r) this.saiDaSala(w, a); for (const o of [...this.ctx.getWebSockets()]) { if (o === w) continue; const b = this.de(o); if (b && b.c === a.c && b.r) { this.fala(o, { k: 'fora', m: 'outro' }); this.saiDaSala(o, b); } } // a mesma conta em dois aparelhos: vale o último
    a.r = r; this.grava(w, a); this.poeNaSala(w, r); this.fala(w, { k: 'sala', r }); this.paraSala(r, { k: 'gente', L: this.gente(r) });
  }
  saiDaSala(w, a) {
    const r = a.r, s = this.salas.get(r); a.r = null; try { this.grava(w, a); } catch { /* fechado */ } if (!s) return; s.delete(w); if (!s.size) this.salas.delete(r);
    if (a.c && !this.wsDe(a.c, r)) { const y = 'M' + a.c + '|{"n":0,"t":"x"}'; for (const o of s) this.fala(o, y); this.paraSala(r, { k: 'gente', L: this.gente(r) }); const v = this.votos.get(r); if (v && v.alvo === a.c) this.fechaVoto(r, false); }
    if (r.startsWith('t:')) this.vigia(this.T.get(r.slice(2)));
  }
  /** Pode entrar? Devolve o motivo de não poder. */
  barra(a) { if (!a.c) return { m: 'conta' }; const b = this.banDe(a.c, a.ap); if (b) return { m: 'ban', tipo: b }; const f = this.uma('SELECT ate FROM fora WHERE conta=?', a.c); if (f && f.ate > agora()) return { m: 'fora', seg: Math.ceil((f.ate - agora()) / 1000) }; return null; }
  tira(id, seg, por) { this.sql.exec('INSERT OR REPLACE INTO fora VALUES(?,?)', id, agora() + seg * 1000); for (const w of [...this.ctx.getWebSockets()]) { const a = this.de(w); if (a && a.c === id && a.r) { this.fala(w, { k: 'fora', m: por, seg }); this.saiDaSala(w, a); } } }

  // ---------------------------------------------------------------- torneio
  guarda(T) { this.T.set(T.cod, T); this.sql.exec('INSERT OR REPLACE INTO torneio VALUES(?,?,?)', T.cod, JSON.stringify(T), T.quando); }
  /** O que todo mundo pode ver. O contato do vencedor só vai para o dono. */
  vista(T, dono) { const r = 't:' + T.cod, on = new Set(this.gente(r).map(g => g[0])); return { cod: T.cod, estado: T.estado, premio: T.premio, fase: T.fase, atual: T.atual, venc: T.venc, gente: T.gente.map(g => [g.id, g.nome, g.vivo ? 1 : 0, on.has(g.id) ? 1 : 0]), duelos: T.duelos.map(d => [d.a, d.b, d.v || '', d.r, d.vez || 0, d.duvida ? 1 : 0]), deu: !!T.contato, ...(dono ? { contato: T.contato, quando: T.quando } : {}) }; }
  anuncia(T) { this.guarda(T); this.paraSala('t:' + T.cod, { k: 'tor', T: this.vista(T) }); this.paraDono({ k: 'mudou' }); }
  paraDono(o) { for (const w of this.ctx.getWebSockets()) { const a = this.de(w); if (a && a.d) this.fala(w, o); } }
  novaFase(T) {
    const V = embaralha(T.gente.filter(g => g.vivo)); if (V.length <= 1) { T.estado = 'fim'; T.atual = -1; T.venc = V[0] ? V[0].id : null; T.acabou = agora(); return; }
    T.fase++; if (V.length % 2) { let k = 0; V.forEach((g, i) => { if ((g.folga || 0) < (V[k].folga || 0)) k = i; }); V[k].folga = (V[k].folga || 0) + 1; V.splice(k, 1); } // número ímpar: um descansa, de preferência quem ainda não descansou
    for (let i = 0; i < V.length; i += 2) T.duelos.push({ a: V[i].id, b: V[i + 1].id, r: T.fase, v: null, rel: {}, vez: 0 }); this.proximo(T);
  }
  proximo(T) { const k = T.duelos.findIndex(d => !d.v); if (k < 0) return this.novaFase(T); T.atual = k; T.duelos[k].t0 = agora(); }
  vence(T, id) { const d = T.duelos[T.atual]; if (!d || d.v || (id !== d.a && id !== d.b)) return; d.v = id; delete d.rel; delete d.falta; const p = T.gente.find(g => g.id === (id === d.a ? d.b : d.a)); if (p) p.vivo = false; this.proximo(T); this.anuncia(T); this.vigia(T); }
  /** Quem devia estar lutando e sumiu perde depois de um tempo. Resultado que só um lado contou vale se o outro não discordar. */
  vigia(T) {
    if (!T || T.estado !== 'valendo') return; const d = T.duelos[T.atual]; if (!d || d.v) return; const on = new Set(this.gente('t:' + T.cod).map(g => g[0])), t = agora(); d.falta = d.falta || {}; let prazo = Infinity;
    for (const id of [d.a, d.b]) if (on.has(id)) delete d.falta[id]; else { d.falta[id] = d.falta[id] || t; prazo = Math.min(prazo, d.falta[id] + this.ausente); }
    const A = d.falta[d.a], B = d.falta[d.b]; if (A && !B && t - A >= this.ausente - 200) return this.vence(T, d.b); if (B && !A && t - B >= this.ausente - 200) return this.vence(T, d.a); if (A && B) { if (t - Math.max(A, B) >= this.ausente * 4) return this.vence(T, ale(2) ? d.a : d.b); prazo = Math.max(A, B) + this.ausente * 4; }
    if (d.conf) { if (t >= d.conf - 200) { const v = Object.values(d.rel)[0]; d.conf = 0; if (v) return this.vence(T, v); } else prazo = Math.min(prazo, d.conf); }
    this.guarda(T); if (prazo < Infinity) this.acorda(prazo); this.paraSala('t:' + T.cod, { k: 'tor', T: this.vista(T) });
  }
  /** Um despertador só: sempre o prazo mais perto. */
  acorda(t) { t = Math.max(t, agora() + 200); if (!this.al || this.al <= agora() || t < this.al) { this.al = t; this.ctx.storage.setAlarm(t); } }
  async alarm() { this.al = 0; for (const T of this.T.values()) this.vigia(T); const v = agora() - 30 * 86400000; for (const T of [...this.T.values()]) if (T.quando < v) { this.T.delete(T.cod); this.sql.exec('DELETE FROM torneio WHERE cod=?', T.cod); } if (this.T.size) this.acorda(agora() + 86400000); }

  // ---------------------------------------------------------------- expulsão por voto
  fechaVoto(r, ok) { const v = this.votos.get(r); if (!v) return; clearTimeout(v.fim); this.votos.delete(r); this.paraSala(r, { k: 'votoFim', ok, nome: v.nome }); if (ok) this.tira(v.alvo, FORA_MS / 1000, 'voto'); }
  contaVoto(r) { const v = this.votos.get(r); if (!v) return; const sim = v.sim.size, precisa = v.precisa; if (sim >= precisa) return this.fechaVoto(r, true); if (v.pode.size - v.nao.size < precisa) return this.fechaVoto(r, false); this.paraSala(r, { k: 'voto', alvo: v.alvo, nome: v.nome, por: v.por, seg: Math.max(1, Math.round((v.ate - agora()) / 1000)), sim, precisa, pode: [...v.pode], deu: [...v.sim, ...v.nao] }); }

  // ---------------------------------------------------------------- o que o aplicativo pode pedir
  async abreSessao(w, a, c, m) { const tk = sorteia(32), t = agora(); this.sql.exec('INSERT INTO sessao VALUES(?,?,?)', await sha(tk), c.id, t); this.sql.exec('DELETE FROM sessao WHERE conta=? AND tk NOT IN (SELECT tk FROM sessao WHERE conta=? ORDER BY quando DESC LIMIT 6)', c.id, c.id); this.liga(w, a, c); this.fala(w, { k: 'conta', tk, ...this.perfil(a, c) }); }
  liga(w, a, c) { const t = agora(); Object.assign(a, { c: c.id, n: c.nome, d: this.ehDono(c) }); this.grava(w, a); this.sql.exec('UPDATE conta SET vista=? WHERE id=?', t, c.id); if (a.ap) this.sql.exec('INSERT OR REPLACE INTO aparelho VALUES(?,?,?)', a.ap, c.id, t); }
  perfil(a, c) { const P = c && [...this.T.values()].find(T => T.estado === 'fim' && T.venc === c.id && !T.contato), V = c && [...this.T.values()].find(T => T.estado === 'valendo' && T.gente.some(g => g.id === c.id)); return { eu: c ? { id: c.id, nome: c.nome, dono: this.ehDono(c) } : null, ban: this.banDe(c && c.id, a.ap), ...this.regras, pend: P ? { cod: P.cod, premio: P.premio } : null, meu: V ? V.cod : null }; }
  painel(q = '') {
    const k = chaveDe(limpa(q, 20)), L = k ? this.linhas("SELECT id,nome,vista,dono,chave FROM conta WHERE instr(chave,?)>0 ORDER BY vista DESC LIMIT 40", k) : this.linhas('SELECT id,nome,vista,dono,chave FROM conta ORDER BY vista DESC LIMIT 40'), on = new Map(); for (const w of this.ctx.getWebSockets()) { const a = this.de(w); if (a && a.c) on.set(a.c, a.r ? 2 : 1); }
    return { k: 'painel', ...this.regras, total: this.uma('SELECT count(*) n FROM conta').n, contas: L.map(c => [c.id, c.nome, on.get(c.id) || 0, this.ehDono(c) ? 1 : 0, this.banDe(c.id, '') || '']), bans: this.linhas("SELECT conta,nome,tipo FROM ban WHERE alvo LIKE 'c:%' ORDER BY quando DESC LIMIT 60").map(b => [b.conta, b.nome, b.tipo]), tors: [...this.T.values()].sort((x, y) => y.quando - x.quando).slice(0, 8).map(T => this.vista(T, true)) };
  }
  regrasNovas(w) { const o = { k: 'cfg', ...this.regras }; for (const q of this.ctx.getWebSockets()) this.fala(q, o); this.fala(w, this.painel()); }
  soDono(w, a) { const c = this.contaDe(a.c); if (this.ehDono(c)) return true; this.fala(w, { k: 'erro', de: 'dono', m: 'dono' }); return false; }

  pedidos = {
    async ola(w, a, m) {
      if (HASH.test(m.ap)) a.ap = m.ap; this.grava(w, a); let c = null; if (HASH.test(m.tk)) { const s = this.uma('SELECT conta FROM sessao WHERE tk=?', await sha(m.tk)); c = s && this.contaDe(s.conta); if (c) this.liga(w, a, c); }
      this.fala(w, { k: 'ola', ...this.perfil(a, c) });
    },
    async criar(w, a, m) {
      const nome = limpa(m.n, 14), k = chaveDe(nome), er = x => this.fala(w, { k: 'erro', de: 'conta', m: x }); if (k.length < 2) return er('nome'); if (!HASH.test(m.h)) return er('senha'); if (this.banDe(null, a.ap)) return er('ban');
      if (!this.tenta('n:' + (a.ap || a.ip), 6, 1440) || (a.ip && !this.tenta('i:' + a.ip, 30, 1440))) return er('calma'); if (this.uma('SELECT id FROM conta WHERE chave=?', k)) return er('existe');
      const sal = sorteia(16), senha = await sha(sal + m.h), t = agora(), id = Array.from({ length: 10 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[ale(32)]).join('');
      try { this.sql.exec('INSERT INTO conta SELECT ?,?,?,?,?,CASE WHEN EXISTS(SELECT 1 FROM conta) THEN 0 ELSE 1 END,?,?', id, nome, k, sal, senha, t, t); } catch { return er('existe'); } // a primeira conta de todas é a do dono
      await this.abreSessao(w, a, this.contaDe(id));
    },
    async entrar(w, a, m) {
      const k = chaveDe(limpa(m.n, 14)), er = x => this.fala(w, { k: 'erro', de: 'conta', m: x }); if (!k || !HASH.test(m.h)) return er('errada'); if (!this.tenta('l:' + k + ':' + (a.ap || a.ip), 8, 10) || !this.tenta('L:' + k, 40, 60)) return er('calma');
      const c = this.uma('SELECT * FROM conta WHERE chave=?', k), h = await sha((c ? c.sal : 'x') + m.h); if (!c || !igual(h, c.senha)) return er('errada'); this.sql.exec('DELETE FROM tent WHERE k=?', 'l:' + k + ':' + (a.ap || a.ip)); await this.abreSessao(w, a, c);
    },
    /** Trocar a senha: basta estar com a conta aberta neste aparelho (não há e-mail para recuperar). Os outros aparelhos saem da conta. O nome não muda nunca. */
    async senha(w, a, m) {
      const er = x => this.fala(w, { k: 'erro', de: 'senha', m: x }), c = this.contaDe(a.c); if (!c || !HASH.test(m.tk) || !HASH.test(m.h)) return er('server'); const tk = await sha(m.tk), s = this.uma('SELECT conta FROM sessao WHERE tk=?', tk); if (!s || s.conta !== c.id) return er('server'); if (!this.tenta('s:' + c.id, 6, 60)) return er('calma');
      const sal = sorteia(16), senha = await sha(sal + m.h); this.sql.exec('UPDATE conta SET sal=?, senha=? WHERE id=?', sal, senha, c.id); this.sql.exec('DELETE FROM sessao WHERE conta=? AND tk<>?', c.id, tk);
      for (const o of [...this.ctx.getWebSockets()]) { const b = this.de(o); if (o === w || !b || b.c !== c.id) continue; if (b.r) this.saiDaSala(o, b); Object.assign(b, { c: null, n: '', d: false }); this.grava(o, b); this.fala(o, { k: 'ola', ...this.perfil(b, null) }); } this.fala(w, { k: 'senhaOk' });
    },
    async sair(w, a, m) { if (HASH.test(m.tk)) this.sql.exec('DELETE FROM sessao WHERE tk=?', await sha(m.tk)); if (a.r) this.saiDaSala(w, a); Object.assign(a, { c: null, n: '', d: false }); this.grava(w, a); this.fala(w, { k: 'ola', ...this.perfil(a, null) }); },

    olha(w) { this.fala(w, { k: 'porta', n: this.gente('geral').length }); },
    sala(w, a) { const b = this.barra(a); if (b) return this.fala(w, { k: 'fora', ...b }); if (this.gente('geral').filter(g => g[0] !== a.c).length >= LOTA) return this.fala(w, { k: 'fora', m: 'cheia' }); this.entraNaSala(w, a, 'geral'); },
    deixa(w, a) { if (a.r) this.saiDaSala(w, a); },

    torEntra(w, a, m) {
      const b = this.barra(a); if (b) return this.fala(w, { k: 'fora', ...b }); if (!this.tenta('t:' + a.c, 30, 10)) return this.fala(w, { k: 'erro', de: 'tor', m: 'calma' }); const T = this.T.get(String(m.cod || '').toUpperCase().replace(/[^A-Z0-9]/g, '')); if (!T) return this.fala(w, { k: 'erro', de: 'tor', m: 'codigo' });
      const r = 't:' + T.cod, dentro = T.gente.find(g => g.id === a.c); if (this.gente(r).filter(g => g[0] !== a.c).length >= LOTA + 4) return this.fala(w, { k: 'erro', de: 'tor', m: 'cheio' });
      if (T.estado === 'aberto' && !dentro && (!a.d || m.joga)) { if (T.gente.length >= LOTA) return this.fala(w, { k: 'erro', de: 'tor', m: 'cheio' }); T.gente.push({ id: a.c, nome: a.n, vivo: true }); } if (T.estado === 'aberto' && dentro && a.d && m.joga === 0) T.gente = T.gente.filter(g => g !== dentro);
      if (a.r !== r) this.entraNaSala(w, a, r); this.anuncia(T); this.vigia(T);
    },
    torSai(w, a) { if (!a.r || !a.r.startsWith('t:')) return; const T = this.T.get(a.r.slice(2)); if (T && T.estado === 'aberto') T.gente = T.gente.filter(g => g.id !== a.c); this.saiDaSala(w, a); if (T) this.anuncia(T); },
    resultado(w, a, m) {
      if (!a.r || !a.r.startsWith('t:')) return; const T = this.T.get(a.r.slice(2)); if (!T || T.estado !== 'valendo' || m.d !== T.atual) return; const d = T.duelos[T.atual]; if (!d || d.v || d.duvida || m.vez !== (d.vez || 0) || (a.c !== d.a && a.c !== d.b) || (m.v !== d.a && m.v !== d.b)) return;
      if (m.v !== a.c) return this.vence(T, m.v); // quem perdeu confirma a derrota: não tem por que duvidar
      d.rel[a.c] = m.v; if (Object.keys(d.rel).length < 2) { d.conf = agora() + this.confirma; this.guarda(T); return this.acorda(d.conf); }
      d.rel = {}; d.conf = 0; d.vez = (d.vez || 0) + 1; if (d.vez >= 3) d.duvida = true; this.anuncia(T); // os dois dizem que ganharam: lutam de novo; na terceira vez o dono decide
    },
    contato(w, a, m) { const T = this.T.get(String(m.cod || '')); if (!T || T.estado !== 'fim' || T.venc !== a.c || !a.c) return; const nick = limpa(m.nick, 40); if (nick.length < 2) return this.fala(w, { k: 'erro', de: 'contato', m: 'nick' }); T.contato = { rede: m.rede === 'Reddit' ? 'Reddit' : 'Discord', nick }; this.anuncia(T); this.fala(w, { k: 'contatoOk', cod: T.cod }); },

    votoAbre(w, a, m) {
      const er = x => this.fala(w, { k: 'erro', de: 'voto', m: x }); if (!this.votoLigado || a.r !== 'geral' || !a.c) return er('desligado'); if (this.votos.has(a.r)) return er('jatem'); const g = this.gente(a.r), alvo = g.find(q => q[0] === m.id); if (!alvo || alvo[0] === a.c) return; if (alvo[2]) return er('dono');
      const pode = new Set(g.map(q => q[0]).filter(i => i !== alvo[0])), precisa = Math.max(2, Math.ceil(pode.size * 0.9 - 1e-9)); if (pode.size < 2) return er('poucos'); if (!this.tenta('v:' + a.c, 3, 10)) return er('calma');
      const r = a.r; this.votos.set(r, { alvo: alvo[0], nome: alvo[1], por: a.n, ate: agora() + this.votoS * 1000, sim: new Set([a.c]), nao: new Set(), pode, precisa, fim: setTimeout(() => this.fechaVoto(r, false), this.votoS * 1000) }); this.contaVoto(r);
    },
    votoDa(w, a, m) { const v = a.r && this.votos.get(a.r); if (!v || !v.pode.has(a.c)) return; v.sim.delete(a.c); v.nao.delete(a.c); (m.v ? v.sim : v.nao).add(a.c); this.contaVoto(a.r); },

    // só o dono
    painel(w, a, m) { if (this.soDono(w, a)) this.fala(w, this.painel(m.q)); },
    voto(w, a, m) { if (!this.soDono(w, a)) return; this.sql.exec('INSERT OR REPLACE INTO cfg VALUES(?,?)', 'voto', m.v ? '1' : '0'); if (!m.v) for (const r of [...this.votos.keys()]) this.fechaVoto(r, false); this.regrasNovas(w); },
    regra(w, a, m) { if (!this.soDono(w, a)) return; for (const [k, max] of [['vidas', 9], ['volta', 2]]) if (Number.isInteger(m[k]) && m[k] >= 0 && m[k] <= max) this.sql.exec('INSERT OR REPLACE INTO cfg VALUES(?,?)', k, String(m[k])); this.regrasNovas(w); },
    tira(w, a, m) { if (!this.soDono(w, a)) return; const c = this.contaDe(m.id); if (!c || this.ehDono(c)) return; this.tira(c.id, FORA_MS / 1000, 'dono'); this.fala(w, this.painel()); },
    bane(w, a, m) {
      if (!this.soDono(w, a)) return; const c = this.contaDe(m.id); if (!c || this.ehDono(c)) return; const tipo = m.tipo === 'total' ? 'total' : 'online', t = agora(); this.sql.exec('INSERT OR REPLACE INTO ban VALUES(?,?,?,?,?)', 'c:' + c.id, tipo, c.id, c.nome, t);
      const donos = new Set(this.linhas('SELECT id,dono,chave FROM conta WHERE dono=1' + (this.env.DONO ? ' OR chave=?' : ''), ...(this.env.DONO ? [chaveDe(this.env.DONO)] : [])).map(q => q.id)); for (const p of this.linhas('SELECT ap FROM aparelho WHERE conta=?', c.id)) if (!this.linhas('SELECT conta FROM aparelho WHERE ap=?', p.ap).some(q => donos.has(q.conta))) this.sql.exec('INSERT OR REPLACE INTO ban VALUES(?,?,?,?,?)', 'a:' + p.ap, tipo, c.id, c.nome, t); // vale para os celulares que a conta usou, menos os do dono
      for (const o of [...this.ctx.getWebSockets()]) { const b = this.de(o); if (b && b.c && this.banDe(b.c, b.ap)) { if (b.r) this.saiDaSala(o, b); this.fala(o, { k: 'fora', m: 'ban', tipo: this.banDe(b.c, b.ap) }); } } this.fala(w, this.painel());
    },
    perdoa(w, a, m) { if (!this.soDono(w, a)) return; this.sql.exec('DELETE FROM ban WHERE conta=?', String(m.id || '')); this.sql.exec('DELETE FROM fora WHERE conta=?', String(m.id || '')); this.fala(w, this.painel()); },
    torCria(w, a, m) { if (!this.soDono(w, a)) return; if ([...this.T.values()].filter(T => T.estado !== 'fim').length >= 4) return this.fala(w, { k: 'erro', de: 'tor', m: 'muitos' }); let cod; do cod = Array.from({ length: 6 }, () => ALFA[ale(ALFA.length)]).join(''); while (this.T.has(cod)); const T = { cod, estado: 'aberto', premio: limpa(m.premio, 40), quando: agora(), fase: 0, atual: -1, venc: null, gente: [], duelos: [], contato: null }; this.guarda(T); this.acorda(agora() + 86400000); this.fala(w, { k: 'criado', cod }); this.fala(w, this.painel()); },
    torComeca(w, a, m) { if (!this.soDono(w, a)) return; const T = this.T.get(m.cod); if (!T || T.estado !== 'aberto') return; const on = new Set(this.gente('t:' + T.cod).map(g => g[0])), P = T.gente.filter(g => on.has(g.id)); if (P.length < 2) return this.fala(w, { k: 'erro', de: 'tor', m: 'poucos' }); T.gente = P; T.estado = 'valendo'; this.novaFase(T); this.anuncia(T); this.vigia(T); },
    torDecide(w, a, m) { if (!this.soDono(w, a)) return; const T = this.T.get(m.cod); if (T && T.estado === 'valendo') this.vence(T, m.v); },
    torFecha(w, a, m) { if (!this.soDono(w, a)) return; const T = this.T.get(m.cod); if (!T) return; this.T.delete(T.cod); this.sql.exec('DELETE FROM torneio WHERE cod=?', T.cod); const r = 't:' + T.cod; for (const o of [...(this.salas.get(r) || [])]) { const b = this.de(o); this.fala(o, { k: 'fora', m: 'torneio' }); this.saiDaSala(o, b); } this.fala(w, this.painel()); },
  };
}
