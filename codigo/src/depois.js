// Tudo o que acontece com quem saiu da rodada: a escolha entre voltar à vida e virar zumbi, a caçada, a água, o fim do mundo e as câmeras de cada cena.
// Também o que os outros veem por causa disso: o retrato no céu e o duelo de almas. Nada daqui mexe na partida.
import * as T from 'three';
import { MODO, VIVO, ZUMBI, NASCE, RENASCE, VIRA, Passeio } from './passeio.js';
import { Caca, REGRA } from './caca.js';
import { Ceu, busto, filmeVida, veuVida, VIDA, TOQUE } from './ceu.js';
import { TEMPO, DURA, CEU, MAO, FERA } from './fim.js';
import { Onda } from './onda.js';
import { Duelo } from './alma.js';
import { Person } from './people.js';
import { tr } from './idioma.js';
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), S = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, angle = a => Math.atan2(Math.sin(a), Math.cos(a));

export function depois(C) {
  const { $, scene, cam, gl, E, world, passeio, mundo, snd, store, save, input, v3, dust, sparks, flash, say, buzz, corpo, idDe, nomeDe, online, solo, on, passeando, gigante } = C, ruinas = E.id === 'ruinas';
  const ceu = new Ceu(scene, { gigante, fumo: C.fumo, ruinas, terreno: world.cena.terreno, sol: E.sol }), rt = {}; let onda = null, papel = null, escolha = null, treme = 0, veio = 0, coracao = 0, sobrou = false; const shown = {};
  passeio.saco = store.fim || (store.fim = {}); passeio.meu = id => id === 'eu' || /^bot/.test(id) && (solo() || !!on.sala && on.sala.mando);
  const nome = id => id === 'eu' ? store.nome : (k => k > 0 ? nomeDe(k) : on.sala && on.sala.membros.has(id) ? on.sala.membros.get(id).nome : 'Someone')((C.elenco() || []).findIndex(L => L.net === id));
  const perto = (w, max = 30) => { const e = passeio.eu; if (!e || !passeando()) return 0; const d = Math.hypot(w.x - e.x, w.z - e.z); return d > max * 1.6 ? 0 : 1 / (1 + (d / max * 2.4) ** 2); };
  // ---------- a caçada
  const caca = new Caca(passeio, (k, w, por) => conta(k, w, por), mundo);
  function conta(k, w, por) {
    const eu = !!w && w === passeio.eu, v = eu ? 1 : perto(w); if (v > 0.03) snd.play.caca(k, v);
    if (k === 'golpe') { if (eu) buzz(35, 150); return; } if (k === 'empurra') { dust.burst(w.x + Math.sin(w.yaw) * 1.2, w.y + 0.9, w.z + Math.cos(w.yaw) * 1.2, '#fff2d8', 7, 4.5, 0.05, 0.4); if (eu) buzz(45, 200); return; }
    if (k === 'caiu') { dust.burst(w.x, w.y + 0.3, w.z, E.poeira, 9, 3.4, 0.2, 0.4); if (eu) { treme = 0.4; buzz(160, 220); say('Shoved!'); } else if (por && por === passeio.eu) say('Nice shove!'); return; }
    sparks.burst(w.x, w.y + 1.2, w.z, k === 'virou' ? ruinas ? '#ff6a24' : '#b8ff4a' : '#ff4a2a', 26, 6); if (v > 0.2) flash.at(w.x, w.y + 1.2, w.z, '#ff3a1a', 1.6);
    if (k === 'mordida') { if (eu) { treme = 0.5; veio = 1; buzz(260, 255); say('Bitten! One heart left'); } else if (por && por === passeio.eu) { say('Hit! One more'); buzz(60, 200); } } else if (k === 'virou') { if (eu) { treme = 0.7; veio = 1; buzz(700, 255); say('They got you'); } else if (por && por === passeio.eu) { say(`You turned ${nome(w.id)}!`); buzz(200, 255); passeio.eu.infecta++; } else if (v > 0.03) C.recado(`${nome(w.id)} was turned`); }
  }
  passeio.aviso = (k, w) => {
    if (k === 'ferido' || k === 'virou') { if (passeio.meu(w.id)) return; const e = passeio.eu, meu = e && e.papel === ZUMBI && e.tAtq < 1.2 && Math.hypot(e.x - w.x, e.z - w.z) < 5; if (k === 'ferido' && w.cor > 0) conta('mordida', w, meu ? e : null); else if (k === 'virou') conta('virou', w, meu ? e : null); return; }
    // fim do mundo
    const eu = w === passeio.eu, v = eu ? 1 : perto(w, 40), f = w.fim, s = (n, q = 1) => v * q > 0.03 && snd.play.ceu(n, v * q); if (k === 'beira') { s('beira'); if (eu) { save(); buzz(120, 160); } }
    else if (k === 'pega') { if (f.k === CEU) s('nuvem'); else if (f.k === MAO) { s('palma'); if (eu) { treme = 0.7; buzz(300, 255); } } else { s('engole'); if (eu) { treme = 0.9; buzz(420, 255); } } } else if (k === 'solta') { if (f.k === CEU) s('cai'); else if (f.k === MAO) { s('joga'); if (eu) buzz(160, 220); } else { s('cospe'); if (eu) { treme = 0.8; buzz(300, 255); } } }
    else if (k === 'chao') { s('chao'); const a = f.k === CEU ? 1.5 : 1; for (let i = 0; i < 3; i++) dust.burst(f.x1, f.y1 + 0.2, f.z1, E.poeira, 16, (4 + i * 2.5) * a, 0.12, 0.6 + i * 0.5); if (eu) { treme = a * 0.75; buzz(420, 255); } }
  };
  /** Enquanto a tela está preta: duas cartas. Sem resposta em 9 segundos, vira zumbi. */
  function escolhe(n) { if (!escolha || papel !== null) return; papel = n; escolha = null; snd.play.toque(); $('#escolha').hidden = true; $('#jogo').classList.remove('escolhe'); }
  $('#bvida').onclick = () => escolhe(VIVO); $('#bzumbi').onclick = () => escolhe(ZUMBI);
  function marca(n) { escolha.sel = n; $('#bvida').classList.toggle('foco', n === VIVO); $('#bzumbi').classList.toggle('foco', n === ZUMBI); }
  /** Devolve o papel escolhido, ou null enquanto a pessoa pensa. */
  function decide(dt, cmd) {
    if (papel !== null) return papel; if (C.destino() !== undefined) { escolhe(C.destino()); return papel = C.destino(); } if (!escolha) { escolha = { t: 0, sel: -1, solto: false }; $('#escolha').hidden = false; $('#jogo').classList.add('escolhe'); marca(-1); snd.play.cova('puxa', 0.5); } escolha.t += dt; const k = Math.max(0, 1 - escolha.t / 9); $('#tempoe').style.transform = `scaleX(${k.toFixed(3)})`;
    if (cmd) { const pad = input.usingPad || C.teclado(); if (pad && escolha.sel < 0) marca(VIVO); if (Math.abs(cmd.x) < 0.35) escolha.solto = true; if (cmd.x < -0.5 && escolha.solto) { marca(VIVO); escolha.solto = false; snd.play.toque(); } else if (cmd.x > 0.5 && escolha.solto) { marca(ZUMBI); escolha.solto = false; snd.play.toque(); } if (pad && escolha.t > 0.6 && (cmd.jump || cmd.block) && escolha.sel >= 0) escolhe(escolha.sel); } if (escolha && escolha.t > 9) escolhe(ZUMBI); return papel;
  }
  function fecha() { if (escolha) { escolha = null; $('#escolha').hidden = true; $('#jogo').classList.remove('escolhe'); } papel = null; }

  // ---------- um quadro
  let cenas = new Map();
  function passo(dt, cmd, sim) {
    const w = passeio.eu, joga = online() && !sim.over; ceu.apaga();
    if (online() && passeio.gente.size) { // os bots que caíram também entram na caçada, movidos por quem comanda a sala
      if ([...passeio.gente.keys()].some(id => !/^bot/.test(id))) sim.people.forEach((p, i) => { const id = idDe(i); if (!i || !p.bot || p.alive || p.gone < 1.7 || !passeio.meu(id) || passeio.de(id)) return; const q = passeio.comeca(p.x, p.z, caca.papelDoBot(), id); q.bot = true; });
      for (const [id, q] of passeio.gente) { if (id === 'eu' || !passeio.meu(id)) continue; q.bot = true; q.visto = 0; const longe = w && Math.hypot(q.x - w.x, q.z - w.z) > 45; q.acum = (q.acum || 0) + dt; if (longe && q.acum < dt * 1.5) continue; const h = Math.min(0.05, q.acum); q.acum = 0; passeio.anda(h, q.modo === MODO.nasce || q.modo === MODO.vira ? { mx: 0, mz: 0 } : caca.pensa(q, h), q); }
      if (w) w.toque = !input.usingPad && !C.teclado(); caca.passo(dt);
    }
    if (w && w.papel === VIVO && sim.over && !sobrou && w.modo !== MODO.nasce && w.modo !== MODO.vira) { sobrou = true; store.sobrev = (store.sobrev || 0) + 1; save(); say('You survived!'); snd.play.venceu(); }
    // voltar à vida: som e brilho nos instantes certos; a mão é uma só, e a sua vem primeiro
    let dono = w && w.modo === MODO.nasce && w.papel === VIVO ? w : null; for (const q of passeio.gente.values()) { if (q.papel !== VIVO || q.modo !== MODO.nasce) { cenas.delete(q.id); continue; } const n0 = cenas.has(q.id) ? cenas.get(q.id) : q.nasce, v = q === w ? 1 : perto(q, 45); for (const [t, k] of VIDA) if (n0 < t && q.nasce >= t && q.nasce < t + 0.6) { if (v > 0.03) snd.play.ceu(k, v); if (k === 'toque') { sparks.burst(q.x, q.y + 2.3, q.z, '#ffd070', 70, 9); flash.at(q.x, q.y + 2.3, q.z, '#ffc060', 4); dust.burst(q.x, q.y + 0.2, q.z, E.poeira, 16, 5, 0.1, 0.6); if (q === w) { treme = 0.6; buzz(500, 255); } } else if (q === w && k === 'desce') buzz(900, 70); else if (q === w && k === 'acorda') buzz(60, 200); } cenas.set(q.id, q.nasce); if (!dono) dono = q; }
    if (dono && (passeando() || dono === w)) { ceu.vida(dono, dono.nasce, cam); if (dono.nasce > TOQUE && dono.nasce < 6.4 && Math.random() < dt * 40) { const a = Math.random() * 6.28; sparks.burst(dono.x + Math.sin(a) * 0.5, dono.y + 1 + Math.random() * 1.6, dono.z + Math.cos(a) * 0.5, '#ffcf6a', 1, 1.2, 1.5); } }
    const caindo = w && w.fim ? w : passeando() ? [...passeio.gente.values()].find(q => q.fim && q.fim.longe) : null; if (caindo && passeando()) { ceu.fora(); ceu.queda(caindo); }
    ceu.passo(dt, cam, passeando() && (Math.hypot(w.x, w.z) > 44 || w.y > 9 || w.modo === MODO.fim)); agua(dt); alarme(dt); if (veio > 0) veio = Math.max(0, veio - dt * 1.4);
  }
  function agua(dt) {
    if (!world.agua) return; const e = passeio.eu; let liga = false; if (passeando()) { liga = e.z < 6 && e.z > -76; if (!onda && liga) { onda = new Onda(scene, { a: world.cena.agua, agua: world.agua, fumo: C.fumo }); C.agua(onda); } } if (!onda) return;
    if (liga) { onda.pxg.value = dust.px.value; const G = []; for (const [id, w] of passeio.gente) { if (w.modo === MODO.nasce || w.modo === MODO.fim) continue; const f = onda.corpo(id, w, dt); G.push(w); if (f > 0) { const v = w === e ? 1 : perto(w, 26); snd.play.agua(f, v); if (w === e) { treme = Math.max(treme, 0.15 + f * 0.5); buzz(60 + f * 260, 120 + f * 135); molhou = f; } } if (onda.pisou) { onda.pisou = false; if (w === e || perto(w, 14) > 0.2) snd.play.agua(0, w === e ? 0.8 : 0.4); } } onda.passo(dt, true, G); } else onda.passo(dt, false, []);
  }
  let molhou = 0;
  /** Quem é caçado e joga no toque vê de onde vem o perigo: é uma das vantagens de quem não tem controle. O coração batendo todo mundo ouve. */
  function alarme(dt) {
    const w = passeio.eu, on2 = passeando() && w.papel === VIVO && w.modo !== MODO.nasce && w.modo !== MODO.fim; let o = 0, a = 0; if (on2) { const [z, d] = caca.perto(w, ZUMBI, 20); if (z) { if ((coracao -= dt) < 0) { coracao = 0.42 + d * 0.055; if (d < 15) snd.play.caca('peito', cl(1.25 - d / 15, 0.15, 1)); } if (w.toque && d < 15) { o = cl(0.55 - d / 30, 0, 0.5); const x0 = z.x - cam.position.x, z0 = z.z - cam.position.z, y = Math.atan2(cam.getWorldDirection(D).x, D.z), g = angle(Math.atan2(z.x - w.x, z.z - w.z) - y); if (Math.abs(g) > 0.5 || x0 * D.x + z0 * D.z < 0) { a = 1; const R = Math.min(innerWidth, innerHeight) * 0.34; $('#seta').style.transform = `translate(${-Math.sin(g) * R}px,${-Math.cos(g) * R}px) rotate(${-g}rad)`; } } } }
    o = Math.max(o, veio * 0.9); o = Math.round(o * 25) / 25; if (shown.o !== o) { shown.o = o; $('#perigo').style.opacity = o; } if (shown.a !== a) { shown.a = a; $('#seta').style.opacity = a * 0.85; }
  }
  const D = new T.Vector3(), O = new T.Vector3();

  // ---------- câmeras das cenas
  /** Devolve true quando a cena manda na câmera. */
  function camera(dt) {
    const w = passeio.eu; if (!w || !passeando()) return false; treme = Math.max(0, treme - dt * 1.1); const s = treme * treme * 0.45, tr = () => (Math.random() - 0.5) * s;
    if (w.modo === MODO.nasce && w.papel === VIVO) {
      const n = w.nasce, F = filmeVida(n), L = w.ladoV || (w.ladoV = livre(w)), y = w.yaw + (F[1] + (n > 3.105 && n < 4.605 ? w.abreV : 0)) * L, M = mundo(), ly = F[4], dx = Math.sin(y), dz = Math.cos(y); let d = F[2]; const l = Math.hypot(d, F[3] - Math.min(ly, 3)); d *= Math.max(0.35, Math.min(1, (M.solido.raio(w.x, w.y + Math.min(ly, 2.2) + 0.2, w.z, dx * d / l, 0.05, dz * d / l, l + 0.3) - 0.3) / l)); const x = w.x + dx * d, z = w.z + dz * d; cam.position.set(x + tr(), Math.max(M.terreno.altura(x, z) + 0.22, w.y + F[3]) + tr(), z + tr()); cam.lookAt(w.x, w.y + ly, w.z); cam.rotateZ(F[5] * L); v3.rec = d; return true;
    }
    if (w.modo === MODO.fim && w.fim) { cenaFim(w, dt, tr); return true; }
    if (w.modo === MODO.vira) { const u = w.vira / VIRA, y = v3.yaw + Math.PI * S(0, 0.35, u), d = 2.6 - 1.1 * S(0.4, 0.9, u), M = mundo(), x = w.x - Math.sin(y) * d, z = w.z - Math.cos(y) * d; cam.position.set(x + tr(), Math.max(M.terreno.altura(x, z) + 0.3, w.y + 1.35) + tr(), z + tr()); cam.lookAt(w.x, w.y + 1.15 + 0.25 * S(0.4, 0.9, u), w.z); cam.rotateZ(Math.sin(u * 9) * 0.06); v3.rec = d; v3.x = w.x; v3.z = w.z; v3.y = w.y + 1.62; return true; }
    if (treme > 0) { C.treme(treme); } return false;
  }
  /** De que lado há mais espaço para filmar. */
  function livre(w) {
    const M = mundo(), ve = (a, d, h) => { const s = Math.sin(a), c = Math.cos(a); let n = Math.min(1, M.solido.raio(w.x, w.y + 1.4, w.z, s, h / d, c, d + 0.5) / d); if (d > 5 && M.copa) for (const q of [0.45, 0.75, 1]) n -= M.copa(w.x + s * d * q, w.z + c * d * q) * 0.9; return n; }; let b = 1, m = -99; w.abreV = 0;
    for (const l of [1, -1]) { let n = 0, q = -99, o = 0; for (const [a, d] of [[0.7, 2.7], [2.8, 4], [0.9, 4.4]]) n += ve(w.yaw + a * l, d, 0.4); for (const e of [0, 0.35, -0.35, 0.7, -0.7, 1.1]) { const v = ve(w.yaw + (1.25 + e) * l, 13, 3.4) * 2 - Math.abs(e) * 0.1; if (v > q) { q = v; o = e; } } n += q; if (n > m) { m = n; b = l; w.abreV = o; } } return b;
  }
  function cenaFim(w, dt, tr) {
    const f = w.fim, { k, t, dx, dz, x0, y0, z0 } = f, L = TEMPO[k], sx = dz, sz = -dx, P = (o, u, s, y) => O.set(x0 + dx * o + sx * s, y, z0 + dz * o + sz * s), M = mundo(); let fx = w.x, fy = w.y + 0.95, fz = w.z; const voo = () => O.set(w.x - dx * 6.2 + sx * 1.6, w.y + 3.0, w.z - dz * 6.2 + sz * 1.6); // de frente para quem vem voando, com a mão ou o bicho lá atrás
    const pousa = t >= L.chao - 0.42 && k !== CEU;
    if (t >= L.chao || pousa) { const d = Math.max(0, t - L.chao), a = Math.atan2(-dx, -dz) + 0.75 + d * 0.12; const x = f.x1 + Math.sin(a) * 4.6, z = f.z1 + Math.cos(a) * 4.6; O.set(x, Math.max(M.terreno.altura(x, z) + 0.5, f.y1 + 1.5), z); fy = f.y1 + 0.7; }
    else if (k === CEU && t > L.solta) { const u = (t - L.solta) / (L.chao - L.solta); if (u < 0.88) O.set(w.x + dx * 1.6 + sx * 1.5, w.y + 6.4 - 1.5 * u, w.z + dz * 1.6 + sz * 1.5); else { const a = Math.atan2(-dx, -dz) + 0.75, x = f.x1 + Math.sin(a) * 6.2, z = f.z1 + Math.cos(a) * 6.2; O.set(x, Math.max(M.terreno.altura(x, z) + 0.5, f.y1 + 1.2), z); } }
    else if (k === MAO && t > L.pega - 0.35) { if (t < L.solta) P(13 - 2 * S(L.pega, L.solta, t), 0, 9.5, Math.max(f.nuvem + 5, w.y + 3.6)); else if (t < L.solta + 0.5) P(-3.4, 0, 6.5, y0 + 2.2); else voo(); if (t > L.solta && t < L.solta + 0.5) { fx = x0 + dx * 4.6; fz = z0 + dz * 4.6; fy = Math.max(y0 + 5.5, w.y); } }
    else if (k === FERA && t > L.pega + 0.75) { if (t < L.solta + 0.45) { P(-2.9, 0, 6.5, y0 + 1.7); fx = x0 + dx * 16; fz = z0 + dz * 16; fy = y0 + 3.5 - 9 * (1 - S(2.2, 3.4, t)); } else voo(); }
    else { const u = cl(t / L.pega); P(-1.6 + 2.4 * S(0, 0.6, u), 0, 0.8, y0 + 2.7 + (k === FERA ? 2.6 : -0.6) * u); } // debruçada na beira, olhando ele cair
    { const y = M.terreno.altura(O.x, O.z); if (Math.hypot(O.x, O.z) < 79 && O.y < y + 0.5) O.y = y + 0.5; } const corta = !camera.k || camera.k !== cort(k, t); camera.k = cort(k, t); const q = corta ? 1 : 1 - Math.exp(-dt * 7); cam.position.lerp(O, q); if (corta) foco.set(fx, fy, fz); else foco.lerp(D.set(fx, fy, fz), 1 - Math.exp(-dt * 12)); cam.position.x += tr(); cam.position.y += tr(); cam.lookAt(foco); if (k === CEU && t > L.solta && t < L.chao) cam.rotateZ(Math.sin(t * 1.3) * 0.12); v3.x = w.x; v3.z = w.z; v3.y = w.y + 1.62; v3.yaw = w.yaw; v3.pitch = 0.16; v3.rec = 4;
  }
  const foco = new T.Vector3(), cort = (k, t) => 1 + k * 10 + (t >= TEMPO[k].chao - (k === CEU ? 0 : 0.42) ? 5 : k === CEU ? t > TEMPO[0].solta ? t < TEMPO[0].solta + 0.88 * (TEMPO[0].chao - TEMPO[0].solta) ? 1 : 2 : 0 : k === MAO ? t > TEMPO[1].pega - 0.35 ? t < TEMPO[1].solta ? 1 : t < TEMPO[1].solta + 0.5 ? 2 : 3 : 0 : t > TEMPO[2].pega + 0.75 ? t < TEMPO[2].solta + 0.45 ? 1 : 3 : 0);
  /** [preto, branco, bordas escuras] do que estiver acontecendo, ou null. */
  function veu() {
    if (escolha) return [0.90, 0, 1]; const w = passeio.eu; if (!w || !passeando()) return null; if (w.modo === MODO.nasce && w.papel === VIVO) return [...veuVida(w.nasce), 1 - S(5.2, 6.4, w.nasce) * 0.4];
    if (w.modo === MODO.fim && w.fim) { const { k, t } = w.fim, L = TEMPO[k]; if (k === CEU) return [0, S(L.pega - 0.35, L.pega - 0.02, t) * (1 - S(L.solta + 0.05, L.solta + 0.5, t)), 0.3]; if (k === FERA) return [S(L.pega + 0.02, L.pega + 0.12, t) * (1 - S(L.pega + 0.70, L.pega + 1.05, t)), 0, 0.3]; return [0, 0, 0.3]; } return null;
  }
  /** Quanto o mundo está escuro enquanto a mão não encosta: 1 é noite, 0 é dia. */
  const noiteVida = n => 1 - S(TOQUE, TOQUE + 1.3, n);

  // ---------- painel
  function hud(classe) {
    const w = passeio.eu, vis = !!w && w.modo !== MODO.nasce, papelN = vis ? w.papel : -1; if (shown.papel !== papelN) { shown.papel = papelN; classe.toggle('p-vivo', papelN === VIVO); classe.toggle('p-morto', papelN === ZUMBI); $('#caca').hidden = !vis; } const fi = vis && passeando() && (w.modo === MODO.fim || w.modo === MODO.vira); if (shown.fi !== fi) { shown.fi = fi; classe.toggle('filme', fi); } if (!vis) return;
    const [v, z] = caca.conta(), tx = w.papel === VIVO ? `${v} living · ${z} undead` : `${z} undead · ${v} living`; if (shown.tx !== tx) { shown.tx = tx; $('#contagem').textContent = tx; } const c = w.papel === VIVO ? w.cor : -1 - w.infecta; if (shown.cor !== c) { shown.cor = c; $('#coracoes').innerHTML = w.papel === VIVO ? [0, 1].map(i => `<svg viewBox="0 0 24 24" class="${i < w.cor ? '' : 'foi'}"><path d="M12 21S3 14.600 3 8.500A5 5 0 0 1 12 5.500 5 5 0 0 1 21 8.500C21 14.600 12 21 12 21z"/></svg>`).join('') : w.infecta ? `<b>${w.infecta} turned</b>` : ''; }
    const d = passeando() ? Math.ceil(caca.descanso(w) * 20) / 20 : 0; if (shown.d !== d) { shown.d = d; $('#bbloqueio').style.setProperty('--r', d); }
  }
  // ---------- para todo mundo
  const forca = () => { const p = C.sim().people[0]; return p.alive ? 0.62 : 1; };
  function anuncia(e, sim) {
    const i = e.who, L = (C.elenco() || [])[i], resta = sim.people.filter(p => p.alive).length; ceu.anuncia({ nome: i ? nomeDe(i) : store.nome || 'You', texto: tr(resta > 1 ? `has fallen. ${resta} remain` : 'has fallen'), dura: 4.4, lado: anuncia.l = -(anuncia.l || -0.46), forca, toca: () => snd.play.canhao(C.longe()), foto: () => { const q = new Person(...C.visual(i, L)); q.update({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, alive: true, ground: true, block: 0, swing: 0, dash: 0, gone: 0 }, 0.4, 1, 'calmo'); q.setShade(1); const t = busto(gl, q, scene, rt); q.dispose(); return t; } });
  }
  const corA = E.quente.clone().lerp(new T.Color(1, 0.55, 0.15), 0.6), duelo = new Duelo(scene, { cores: [corA, E.frio.clone().lerp(new T.Color(0.3, 0.7, 1), 0.4)], faisca: (x, y, z, c, n = 5, v = 6) => sparks.burst(x, y, z, '#' + c.getHexString(), n, v), poeira: (x, y, z, n, v) => dust.burst(x, y, z, E.poeira, n, v, 0.2, 0.6), som: k => snd.play.alma(k, C.longe() * (k === 'soco' ? 0.6 : 1)), treme: v => C.balanca(v), perto: () => C.longe(), leve: () => C.leve(), pedra: E.poeira });
  const gente = i => { const p = C.sim().people[i], q = C.people()[i]; return p && q && !p.fora ? { p, q } : null; };
  return {
    caca, ceu, duelo, decide, passo, camera, veu, hud, anuncia, noiteVida, escolhe, get onda() { return onda; }, get escolhendo() { return !!escolha; }, get papel() { return papel; }, treme(v) { treme = Math.max(treme, v); },
    rebateu: e => duelo.bateu(e.who, C.sim().people[e.who].x, C.sim().people[e.who].z), almas: (dt, vale) => duelo.passo(dt, gente, cam, vale),
    golpe: () => { const w = passeio.eu; if (w && !caca.golpe(w) && caca.descanso(w) > 0.1) snd.play.toque(); }, novo(fico) { if (!fico) fecha(); sobrou = false; duelo.some(); ceu.limpa(); cenas.clear(); if (!online() || !fico) { shown.o = shown.a = -1; } }, bots: () => { if (!on.sala || !on.sala.mando) return null; const L = [...passeio.gente].filter(([id]) => /^bot/.test(id)); return L.length ? L.map(([id, w]) => [id, ...passeio.corpo(w)]) : null; },
  };
}
