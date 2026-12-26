import * as T from 'three';
import { Sim, LEVELS, REACH, angle, R } from './sim.js';
import { Online } from './online.js';
import { ESTILOS, TIPOS, FALTA } from './estilos.js';
import { makeWorld, loadImages, QUEDA } from './world.js';
import * as real from './people.js';
import { Ball, Sparks, ring, Flash } from './ball.js';
import { Golpes, retrato } from './efeitos.js';
import { Input, vibrate } from './input.js';
import * as snd from './sound.js';

(async () => {
const $ = s => document.querySelector(s), N = window.Nativo, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const VERSAO = N && N.versao ? N.versao() : 'web';

// ---------- o que fica guardado no aparelho
const store = Object.assign({ best: 0, bestArena: 0, wins: 0, top: 0, learned: 0, bots: 3, level: 'facil', music: true, sound: true, vibra: 'tudo', cps: false, assist: true, nome: '', on: { v: 0, d: 0, m: 0 }, mostraPlacar: true, meuSom: false, somTodos: false, sens: 3, gfx: 'auto', q: 0, estilo: 'selva', arma: { tipo: 'escudo', escudo: 0, espada: 0, fogo: 0 }, cor: 0 }, (() => { try { return JSON.parse(localStorage.getItem('natampa')) || {}; } catch { return {}; } })());
// quem vem das versões antigas continua com o que tinha escolhido e liberado
if (store.lid) { store.arma.escudo = Math.max(0, ['panela', 'calota', 'pandeiro', 'bueiro', 'vinil'].indexOf(store.lid)); store.q = 0; store.learned = 0; delete store.lid; }
if (store.shield) { store.arma.escudo = Math.max(0, ['madeira', 'bronze', 'pedra', 'jade', 'ouro'].indexOf(store.shield)); delete store.shield; }
if (store.shirt2) { store.cor = Math.max(0, ESTILOS.selva.camisas.indexOf(store.shirt2)); delete store.shirt2; }
if (store.shake !== undefined) { if (!store.shake) store.vibra = 'nada'; delete store.shake; } if (!ESTILOS[store.estilo]) { store.estilo = 'selva'; store.q = 0; } // o estilo Laje saiu na 4.0
 for (const t of TIPOS) if (!(FALTA[t][store.arma[t]] <= store.top)) store.arma[t] = 0;
const E = ESTILOS[store.estilo], Person = real.Person, HOT = E.quente, COOL = E.frio, SOL = E.sol, minha = () => ({ tipo: store.arma.tipo, mod: store.arma[store.arma.tipo] }); snd.estilo(E.id);
const save = () => { try { localStorage.setItem('natampa', JSON.stringify(store)); } catch { /* sem espaço: segue sem guardar */ } };

// ---------- abertura: enquanto as imagens abrem, a barra anda
const DADOS = window.DADOS || {}, NOMES = Object.keys(DADOS).filter(k => DADOS[k].startsWith('data:')); let feitas = 0;
await loadImages(NOMES, () => { $('#carga u').style.width = Math.round(++feitas / (NOMES.length + 2) * 100) + '%'; });
real.loadPeople(E); await new Promise(ok => setTimeout(ok, 30));

// ---------- desenho
const canvas = $('#tela');
const gl = new T.WebGLRenderer({ canvas, antialias: store.gfx !== 'baixo', powerPreference: 'high-performance' });
gl.shadowMap.type = T.PCFShadowMap; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = E.exposicao;
const scene = E.cena = new T.Scene(), cam = new T.PerspectiveCamera(54, 2, 0.1, 600), world = makeWorld(scene, gl, E); window.DADOS = null; // os arquivos já viraram imagem e malha: solta a memória
const sun = new T.DirectionalLight(...E.luzSol), hemi = new T.HemisphereLight(...E.luzCeu); sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 4, far: 70 }); sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2; scene.add(sun, sun.target, hemi);
if (world.cubo) { const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromCubemap(world.cubo.texture).texture; scene.environmentIntensity = E.ambiente; pm.dispose(); }
// só as sombras de quem se mexe: as da mata já estão pintadas no chão
const veu = new T.Mesh(new T.CircleGeometry(R + 2, 48).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: E.veu ? E.veu[0] : 0, color: E.veu ? E.veu[1] : '#000000' })); veu.position.y = 0.03; veu.receiveShadow = true; veu.renderOrder = 3; scene.add(veu);
const ball = new Ball(scene, E), sparks = new Sparks(scene, ball.fumo), dust = new Sparks(scene, ball.fumo, { n: 60, size: 0.75, add: false, grav: -0.5, fade: 1.5, drag: 2.6 }), flash = new Flash(scene), golpes = new Golpes(scene, E, { dust, flash });
const add = !E.cheio, reach = ring(scene, 0.07, { thick: 0.022, fill: 0.05, add }), aprox = ring(scene, 0.075, { thick: 0.03, add }), mark = ring(scene, 0.065, { thick: 0.10, fill: 0.25, add }), drop = [], BRANCO = E.aro;
const dropMat = new T.MeshBasicMaterial({ map: ball.fumo, color: '#000000', transparent: true, opacity: 0.55, depthWrite: false }), dropGeo = new T.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2);
// quanto sol bate em cada ponto do campo: quem entra na sombra da copa escurece junto
const luz = !world.imagemChao ? () => 1 : (() => { const c = document.createElement('canvas'); c.width = c.height = 92; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(world.imagemChao, 0, 0, 92, 92); const d = g.getImageData(0, 0, 92, 92).data; return (x, z) => { const i = clamp(Math.floor(x + 46), 0, 91), j = clamp(Math.floor(z + 46), 0, 91), v = d[(j * 92 + i) * 4] / 255; return clamp((v * v * 4 - 0.45) / 2.0, 0, 1); }; })();

const STEPS = [[1.6, 1, 1], [1.3, 1, 1], [1.1, 1, 1], [0.95, 0, 1], [0.8, 0, 0], [0.62, 0, 0]]; // nitidez, sombra, capim
let quality = 0;
function fit() {
  const s = store.gfx === 'alto' ? [2, 1, 1] : store.gfx === 'baixo' ? [0.8, 0, 0] : STEPS[quality = clamp(store.q, 0, 5)];
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, s[0])); gl.setSize(innerWidth, innerHeight, false);
  gl.shadowMap.enabled = sun.castShadow = !!s[1]; veu.visible = !!s[1] && !!E.veu; veu.material.needsUpdate = true; world.capim(!!s[2]);
  { const px = gl.getPixelRatio() * innerHeight / (2 * Math.tan(cam.fov * Math.PI / 360)); sparks.px.value = dust.px.value = px; world.px(px); }
  for (const d of drop) d.visible = !s[1]; dropMat.visible = !s[1];
  cam.aspect = innerWidth / innerHeight; view();
}
function view() { world.menu(state === 'menu'); const f = state === 'menu' ? 46 : 54; if (cam.fov !== f) { cam.fov = f; if (frames) fit(); } if (state === 'menu') cam.setViewOffset(innerWidth, innerHeight, -innerWidth * (panel === 'visual' ? 0.2 : 0.13), 0, innerWidth, innerHeight); else cam.clearViewOffset(); cam.updateProjectionMatrix(); }
let slowSum = 0, slowN = 0;
function watch(ms) { // se o aparelho não acompanha, baixa a nitidez sozinho
  if (store.gfx !== 'auto' || ms > 250 || frames < 60) return;
  slowSum += ms; if (++slowN < 50) return;
  const avg = slowSum / slowN; slowSum = slowN = 0;
  if (avg > 21 && quality < 5) { store.q = Math.min(5, quality + (avg > 38 ? 2 : 1)); save(); fit(); }
}

// ---------- estado
let state = 'menu', panel = 'menu', sim, people = [], last = 0, clock = 0, slow = 0, olhado = -1, shake = 0, endAt = 0, wasHot = false, autoplay = false, frames = 0, elenco = null;
const view3 = { yaw: 0, pitch: 0.24, x: 0, y: 1.6, z: 0, dist: 6.3 };
const input = new Input();
input.bind($('#area'), $('#base'), $('#pino'), { block: $('#bbloqueio'), jump: $('#bpulo'), dash: $('#bimpulso'), pause: $('#bpausa') });

function start(opt) {
  for (const p of people) { scene.remove(p.root); p.dispose(); } for (const d of drop.splice(0)) scene.remove(d);
  sim = new Sim(opt); elenco = opt.lista || null; // no online cada pessoa vem com apelido, cor e arma
  people = sim.people.map((p, i) => { const L = elenco && elenco[i], q = new Person(L && i ? 1 + (L.lugar + 4) % 5 : i, L ? E.camisas[L.cor] : i ? null : E.camisas[store.cor], L ? L.arma : i ? null : minha()); q.vazio = false; scene.add(q.root); const d = new T.Mesh(dropGeo, dropMat); d.position.y = 0.04; d.visible = !gl.shadowMap.enabled; scene.add(d); drop.push(d); return q; });
  if (opt.cena) posar(); ball.reset(sim.ball); golpes.limpa(); slow = shake = endAt = 0; olhado = -1; etiquetas(); wasHot = false; input.release();
  const p = sim.people[foco()]; Object.assign(view3, { x: p.x, z: p.z, yaw: Math.atan2(-p.x, -p.z), pitch: 0.24 });
}
const online = () => !!sim && sim.mode === 'online', nomeDe = i => elenco && elenco[i] ? elenco[i].nome : real.botName(i), idDe = i => i === 0 ? 'eu' : elenco && elenco[i] ? elenco[i].net : 'bot' + i;
/** Quem a câmera acompanha: você; no online, depois de sair da rodada, quem está com a bola. */
function foco() { if (!online() || (sim.people[0].alive || (!sim.people[0].fora && sim.people[0].gone < 1.6))) return 0; const b = sim.ball, k = b.posse >= 0 ? b.posse : b.target; if (olhado > 0 && sim.people[olhado] && sim.people[olhado].alive && clock - trocou < 2.5) return olhado; const q = k > 0 && sim.people[k].alive ? k : sim.people.findIndex((p, i) => i && p.alive); if (q !== olhado) trocou = clock; return olhado = q > 0 ? q : Math.max(0, sim.people.findIndex((p, i) => i && !p.fora)); } let trocou = -9;
// menu: você e o parceiro olhando a cachoeira
function posar() { const [a, b] = sim.people; Object.assign(a, { x: 0.25, z: -17.6, yaw: 3.0 }); Object.assign(b, { x: 1.95, z: -17.9, yaw: -2.9 }); }
let lastOpt = { mode: 'treino' };
function playGame(opt) { lastOpt = opt; state = 'jogo'; start(opt); show(null); view(); hud(true); snd.unlock(); snd.hush(false); }

// ---------- telas
const panels = ['menu', 'estilo', 'arena', 'online', 'sala', 'visual', 'ajustes', 'som', 'controles', 'pausa', 'final', 'novidade'];
let focus = null;
function show(name) {
  panel = name; for (const p of panels) $('#' + p).hidden = p !== name;
  $('#jogo').hidden = !(state === 'jogo' && !name); setFocus(null);
  if (name && (input.usingPad || keyNav)) setFocus(first(name));
  if (name === 'menu') menuText(); if (name === 'arena' || name === 'ajustes' || name === 'online' || name === 'som') steps(); if (name === 'online' || name === 'sala') telaOnline(); if (name === 'som') telaSom(); if (name === 'pausa') { $('#bdenovo').hidden = online(); $('#bsair').textContent = online() ? 'Sair da sala' : 'Sair para o menu'; $('#pausa h2').textContent = online() ? 'Online' : 'Pausado'; } if (state === 'menu') view(); if (name === 'visual') { aba = store.arma.tipo; looks(true); } if (name === 'estilo') styles();
  if (name) input.release();
}
let keyNav = false;
const buttons = name => [...document.querySelectorAll(`#${name} button, #${name} input`)].filter(b => !b.disabled && !b.hidden && b.offsetParent !== null || b.closest('.painel') && b.getClientRects().length);
const first = name => { const f = $(`#${name} [data-foco]`); return f && !f.disabled && !f.hidden ? f : buttons(name).find(b => b.tagName !== 'INPUT'); };
function setFocus(b) { if (focus) focus.classList.remove('foco'); focus = b; if (b) { b.classList.add('foco'); b.scrollIntoView({ block: 'nearest' }); } }
function moveFocus(dx, dy) {
  if (!panel) return; const all = buttons(panel); if (!focus || !all.includes(focus)) { setFocus(first(panel)); return; }
  const a = focus.getBoundingClientRect(), ax = a.x + a.width / 2, ay = a.y + a.height / 2; let best = null;
  for (const folga of panel === 'menu' ? [40] : [40, 9999]) { // primeiro quem está na mesma coluna; nas placas, vale quem estiver mais perto
    let v = 1e9; for (const b of all) if (b !== focus) {
      const r = b.getBoundingClientRect(), x = clamp(ax, r.left, r.right) - ax, y = r.y + r.height / 2 - ay, along = dx ? (r.x + r.width / 2 - ax) * dx : y * dy, side = dx ? Math.abs(y) : Math.abs(x);
      if (along > 4 && (dx ? side < Math.max(a.height, r.height) * (panel === 'menu' ? 2.6 : 0.6) : side < folga)) { const s = along + side * 2; if (s < v) { v = s; best = b; } }
    }
    if (best) break;
  }
  if (best) { setFocus(best); snd.play.toque(); }
}
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
function menuText() {
  $('#recTreino').textContent = store.best ? 'Recorde: ' + plural(store.best, 'rebatida', 'rebatidas') : 'Uma pessoa rebate para você';
  $('#recEstilo').textContent = E.nome; { const o = store.on; $('#recOnline').textContent = o.v + o.d ? plural(o.v, 'vitória', 'vitórias') : 'Contra gente de verdade'; }
  $('#recArena').textContent = store.wins ? plural(store.wins, 'vitória', 'vitórias') : 'Todos contra todos';
}
const YES = v => v ? 'Sim' : 'Não';
const OPT = {
  bots: { text: v => v, move: d => { store.bots = clamp(store.bots + d, 1, 5); } },
  level: { text: v => LEVELS[v].name, move: d => { const k = Object.keys(LEVELS); store.level = k[clamp(k.indexOf(store.level) + d, 0, 2)]; } },
  music: { text: v => v ? 'Ligada' : 'Desligada', flip: 1 }, sound: { text: v => v ? 'Ligados' : 'Desligados', flip: 1 }, vibra: { text: v => ({ tudo: 'Celular e controle', celular: 'Só o celular', controle: 'Só o controle', nada: 'Desligada' })[v], move: d => { const k = ['nada', 'controle', 'celular', 'tudo']; store.vibra = k[clamp(k.indexOf(store.vibra) + d, 0, 3)]; } }, cps: { text: v => v ? 'Mostrar' : 'Esconder', flip: 1 }, mostraPlacar: { text: YES, flip: 1 }, meuSom: { text: v => v ? 'O meu' : 'Do jogo', flip: 1 }, somTodos: { text: YES, flip: 1 }, assist: { text: YES, flip: 1 },
  sens: { text: v => v, move: d => { store.sens = clamp(store.sens + d, 1, 5); } },
  gfx: { text: v => ({ auto: 'Automático', baixo: 'Leve', alto: 'Bonito' })[v], move: d => { const k = ['baixo', 'auto', 'alto']; store.gfx = k[clamp(k.indexOf(store.gfx) + d, 0, 2)]; store.q = 0; fit(); } },
};
function steps() {
  for (const el of document.querySelectorAll('[data-passo]')) el.querySelector('b').textContent = OPT[el.dataset.passo].text(store[el.dataset.passo]);
  $('#regra').textContent = store.bots === 1 ? 'Três vidas para cada um. Quem perder todas sai.' : 'Duas vidas para cada um. O último de pé vence.';
}
for (const el of document.querySelectorAll('[data-passo]')) { const k = el.dataset.passo, [a, b] = el.querySelectorAll('button'), go = d => { OPT[k].flip ? store[k] = !store[k] : OPT[k].move(d); save(); steps(); apply(); if (k === 'vibra') buzz(180, 255); if (k === 'mostraPlacar') on.atualiza(); if (k === 'meuSom' || k === 'somTodos') telaSom(k); }; a.onclick = () => go(-1); b.onclick = () => go(1); }
function apply() { snd.setSound({ music: store.music, sound: store.sound }); input.sens = 0.5 + store.sens * 0.17; }

// ---------- armas e cores
let aba = 'escudo'; const POSE = { escudo: [0.05, -0.30, 0], espada: [0, 0, -Math.PI / 4], fogo: [-Math.PI / 2, 0, 0] };
function icone(tipo, mod, canvas) { // a própria arma, fotografada
  const o = real.arma({ tipo, mod }), g = new T.Group(); g.add(o); if (tipo === 'espada') o.rotation.set(-Math.PI / 2, 0, 0); g.userData.pose = POSE[tipo]; retrato(gl, E, g, canvas);
}
function looks(refaz) {
  const box = $('#tampas'), box2 = $('#camisas'), L = FALTA[aba], nomes = E.armas[aba];
  if (refaz || box.dataset.tipo !== aba) {
    box.dataset.tipo = aba; box.innerHTML = '';
    L.forEach((need, i) => { const b = document.createElement('button'), c = document.createElement('canvas'); c.width = c.height = 160; icone(aba, i, c); b.append(c); b.setAttribute('aria-label', nomes[i]); b.dataset.falta = need; b.onclick = () => { if (store.top < need) { $('#ntampa').textContent = `${nomes[i]}: faça ${need} rebatidas numa partida para liberar.`; return; } store.arma[aba] = i; store.arma.tipo = aba; save(); people[0].setArma(minha()); botao(); snd.unlock(); snd.play.golpe(aba, i * 3, 0.8, 'loja'); looks(); }; box.append(b); });
  }
  if (!box2.children.length) E.camisas.forEach((s, i) => { const b = document.createElement('button'); b.style.background = s; b.setAttribute('aria-label', E.roupa); b.onclick = () => { store.cor = i; save(); people[0].setShirt(s); looks(); }; box2.append(b); });
  for (const b of $('#tipos').children) b.classList.toggle('atual', b.dataset.tipo === aba);
  L.forEach((need, i) => { const b = box.children[i]; b.classList.toggle('preso', store.top < need); b.classList.toggle('atual', store.arma.tipo === aba && store.arma[aba] === i); });
  [...box2.children].forEach((b, i) => b.classList.toggle('atual', store.cor === i)); $('#nroupa').textContent = E.roupa;
  const seu = store.arma.tipo === aba; $('#ntampa').textContent = seu ? nomes[store.arma[aba]] : aba === 'fogo' ? 'Dispara quando você rebate a bola.' : aba === 'espada' ? 'Corta a bola de volta.' : 'Toque num escudo para usar.';
}
for (const b of document.querySelectorAll('#tipos button')) b.onclick = () => { snd.unlock(); snd.play.toque(); aba = b.dataset.tipo; const livre = FALTA[aba][store.arma[aba]] <= store.top ? store.arma[aba] : 0; store.arma.tipo = aba; store.arma[aba] = livre; save(); people[0].setArma(minha()); botao(); looks(); };
/** O botão grande mostra a arma que está na mão. */
function botao() { const b = $('#bbloqueio'); for (const t of TIPOS) b.classList.toggle('com-' + t, store.arma.tipo === t); }
// ---------- escolha do estilo: cada um carrega só os próprios arquivos, por isso o jogo reabre
function styles() { for (const b of document.querySelectorAll('#estilos button')) b.classList.toggle('atual', b.dataset.estilo === store.estilo); }
for (const b of document.querySelectorAll('#estilos button')) b.onclick = () => {
  snd.unlock(); snd.play.toque(); store.viu = 1; const id = b.dataset.estilo; if (id === store.estilo) { save(); GO.menu(); return; }
  store.estilo = id; store.q = 0; save(); $('#carga').classList.remove('foi'); $('#carga u').style.width = '0'; $('#carga').dataset.para = id; window.name = 'natampa:' + JSON.stringify(store); setTimeout(() => { try { gl.forceContextLoss(); } catch { /* segue */ } N && N.reabrir ? N.reabrir() : location.reload(); }, 60);
};
let updating = false, newText = '';

const GO = {
  treino: () => playGame({ mode: 'treino' }), arena: () => show('arena'), jogarArena: () => playGame({ mode: 'arena', bots: store.bots, level: store.level }), visual: () => show('visual'), estilo: () => show('estilo'), ajustes: () => show('ajustes'), controles: () => show('controles'),
  voltarAjustes: () => show(state === 'jogo' ? 'pausa' : 'menu'), menu: () => { if (!store.viu) { store.viu = 1; save(); } toMenu(); }, continuar: () => { show(null); snd.hush(false); last = 0; }, sairJogo: () => { if (online() || on.dentro) { on.sai(); avisoTela(''); } toMenu(); }, online: () => { show('online'); on.abre(); }, entrar: () => { gravaApelido(); on.entra(); }, tentar: () => on.abre(), sairSala: () => { on.sai(); toMenu(); }, fechaOnline: () => { gravaApelido(); if (!on.dentro) on.sai(); show('menu'); }, som: () => show('som'), depois: () => show(novaDe === 'online' ? 'menu' : 'menu'), atualizarJa: () => { show('menu'); $('#batualizar').onclick(); }, denovo: () => { snd.hush(false); playGame(lastOpt); },
};
const BACK = { estilo: 'menu', arena: 'menu', visual: 'menu', online: 'fechaOnline', sala: 'sairSala', som: 'ajustes', novidade: 'depois', ajustes: 'voltarAjustes', controles: 'ajustes', pausa: 'continuar', final: 'menu' };
for (const b of document.querySelectorAll('[data-vai]')) b.onclick = () => { snd.unlock(); snd.play.toque(); GO[b.dataset.vai](); };
function toMenu() { snd.hush(false); if (state !== 'menu' || !sim) { state = 'menu'; start({ mode: 'treino', cena: true }); } else posar(); show('menu'); view(); }
function pause() { if (state === 'jogo' && !panel) { show('pausa'); if (!online()) snd.hush(true); } }
// chamadas pelo Android
let saiu = 0; window.pausar = () => { if (online() || on.dentro) { input.release(); if (!saiu) saiu = Date.now(); } else pause(); snd.hush(true); };
window.retomar = () => { last = 0; if (saiu && !document.hidden) { const f = Date.now() - saiu; saiu = 0; if (f > 6000) on.volta(); } if (!updating) aviso(newText ? 'nova' : 'parado', newText); if (panel !== 'pausa') snd.hush(false); };
window.voltar = () => { if (state === 'jogo' && !panel) { pause(); return true; } if (BACK[panel]) { GO[BACK[panel]](); return true; } return false; };
// botão de atualizar: sempre à vista no menu
let novaDe = '', viuNova = false, novoTexto = '';
function telaNova(versao, texto, de) { novaDe = de; $('#ntitulo').textContent = 'Atualização disponível'; $('#ntexto').textContent = (de === 'online' ? `Para jogar online você precisa da versão ${versao}. O resto do jogo continua funcionando sem atualizar.` : `A versão ${versao} já pode ser baixada.`) + (texto ? `\n\n${texto}` : ''); show('novidade'); }
function aviso(kind, text) { if (kind === 'conferida') { if (on.espera) on.espera(text); return; } if (kind === 'nova' && text.includes('\n')) { [text, novoTexto] = text.split('\n'); if (!viuNova && state === 'menu' && (panel === 'menu')) { viuNova = true; telaNova(text.replace(/^.*vers\S+ /, ''), novoTexto, 'menu'); } } const b = $('#batualizar'), v = VERSAO === 'web' ? '' : 'Versão ' + VERSAO; updating = kind === 'baixando'; if (kind === 'nova') newText = text; b.classList.toggle('nova', kind === 'nova'); b.classList.toggle('gira', updating); b.querySelector('span').textContent = kind === 'nova' ? text : 'Atualizar'; $('#nversao').textContent = kind === 'nova' || kind === 'parado' ? v : text; }
window.novidade = aviso;
$('#batualizar').onclick = () => { snd.unlock(); snd.play.toque(); if (updating) return; if (N && N.atualizar) N.atualizar(); else $('#nversao').textContent = 'Funciona no aplicativo instalado.'; };
document.addEventListener('visibilitychange', () => { document.hidden ? window.pausar() : window.retomar(); });
addEventListener('pointerdown', () => { keyNav = false; input.usingPad = false; setFocus(null); snd.unlock(); }, true);
addEventListener('contextmenu', e => e.preventDefault()); addEventListener('resize', fit);

// ---------- painel do jogo
const shown = {}; const put = (k, el, v) => { if (shown[k] !== v) { shown[k] = v; el.textContent = v; return true; } };
function hud(reset) {
  const p = sim.people[0], arena = sim.mode !== 'treino';
  if (reset) {
    for (const k in shown) delete shown[k];
    $('#vidas').innerHTML = '<svg viewBox="0 0 48 48"><path d="M24 3 6 9v14c0 11 7.500 18.500 18 22 10.500-3.500 18-11 18-22V9z"/></svg>'.repeat(p.max); $('#vivos').innerHTML = ''; $('#dica').hidden = true;
    if (arena) for (const q of sim.people.slice(1).filter(q => !q.fora)) { const s = document.createElement('span'); s.style.setProperty('--c', people[q.id].color); $('#vivos').append(s); }
  }
  if (put('n', $('#pontos'), String(arena ? sim.hits : p.blocks)) && !reset) { const b = $('#pontos'); b.classList.remove('bate'); void b.offsetWidth; b.classList.add('bate'); }
  put('l', $('#legenda'), (arena ? sim.hits : p.blocks) === 1 ? 'rebatida' : 'rebatidas'); put('k', $('#kmh'), Math.round(sim.ball.speed * 3.6) + ' km/h');
  if (shown.v !== p.lives) { shown.v = p.lives;[...$('#vidas').children].forEach((e, i) => e.classList.toggle('foi', i >= p.lives)); }
  if (arena) sim.people.slice(1).filter(q => !q.fora).forEach((q, i) => { const e = $('#vivos').children[i]; if (put('b' + i, e, nomeDe(q.id) + (q.lives > 0 ? ' ' + q.lives : ''))) e.classList.toggle('foi', !q.alive); });
  const pad = input.usingPad; if (shown.pad !== pad) { shown.pad = pad; $('#jogo').classList.toggle('compad', pad); }
  const w = p.block <= 0 && p.rest > 0, w2 = p.dashRest > 0; if (shown.w !== w) { shown.w = w; $('#bbloqueio').classList.toggle('espera', w); } if (shown.w2 !== w2) { shown.w2 = w2; $('#bimpulso').classList.toggle('espera', w2); }
}
function say(text) { const a = $('#aviso'); a.textContent = text; a.classList.toggle('longo', text.length > 4); a.classList.remove('sobe'); void a.offsetWidth; a.classList.add('sobe'); }
function hint(text) { const d = $('#dica'); if (d.hidden === !!text || (text && d.textContent !== text)) { d.hidden = !text; if (text) d.textContent = text; } }

const buzz = (ms, f = 200) => { const o = { tudo: 3, celular: 1, controle: 2 }[store.vibra]; if (o) vibrate(ms, f, input.usingPad ? o : o === 2 ? 2 : 1); }; // no toque vibra o celular; com controle, os dois
/** Primeiro os outros aparelhos ficam sabendo, depois os efeitos. */
function events() {
  const game = state === 'jogo', me = game ? 0 : -1;
  for (const e of sim.events) {
    if (e.type === 'rebate' || e.type === 'lance') {
      const mine = e.who === me, w = sim.people[e.who], fx = e.x, fz = e.z, fy = e.y;
      const q = people[e.who], tipo = q.arma.tipo; q.vazio = false; q.acerta();
      sparks.burst(fx, fy, fz, E.faisca[mine ? 0 : 1], mine ? 26 : 12, mine ? 9 : 6); flash.at(fx, fy, fz, E.brilho[mine ? 0 : 1], mine ? 1.9 : 1.2); dust.burst(w.x, 0.15, w.z, E.poeira, mine ? 7 : 4, 2.4, 0.15, 0.4);
      if (tipo === 'espada') golpes.corte(w, w.yaw, mine ? CORTE : COOL, mine); else if (tipo === 'fogo') tiros.push({ who: e.who, x: e.x, y: e.y, z: e.z, mine });
      ball.impacto(); if (game) snd.play.golpe(tipo, w.blocks, mine ? 1 : 0.42, idDe(e.who));
      if (mine) { shake = Math.max(shake, tipo === 'fogo' ? 0.26 : 0.13); buzz(tipo === 'fogo' ? 75 : 55, tipo === 'fogo' ? 255 : 220); if (e.type === 'lance') continue; if (store.learned < 3) { store.learned++; save(); } best(w.blocks); }
    } else if (e.type === 'acerto') {
      sparks.burst(e.x, e.y, e.z, '#ff5a3c', 40, 10); flash.at(e.x, e.y, e.z, '#ff4a2a', 2.8); people[e.who].hurt(); dust.burst(sim.people[e.who].x, 0.2, sim.people[e.who].z, E.poeira, 14, 3.4, 0.25, 0.5);
      if (game) { snd.play.tomou(); if (e.who === me) { shake = 0.55; slow = 0.5; buzz(320, 255); if (e.lives > 0) say(e.lives === 1 ? 'Última vida!' : 'Ai!'); } else if (e.lives <= 0) say(nomeDe(e.who) + ' saiu!'); }
    } else if (!game) continue;
    else if (e.type === 'posse') { ball.reset(sim.ball); if (e.who === me) { say('A bola é sua!'); snd.play.conta(true); buzz(60, 180); } else snd.play.conta(false); }
    else if (e.type === 'saque') { ball.impacto(); snd.play.impulso(); }
    else if (e.type === 'saiu') say(nomeDe(e.who) + ' deixou a sala');
    else if (e.type === 'bloqueio') { const q = people[e.who]; q.vazio = q.arma.tipo === 'fogo'; if (e.who === me) snd.play.prepara(q.arma.tipo); }
    else if (e.type === 'pulo' && e.who === me) snd.play.pulo();
    else if (e.type === 'impulso' && e.who === me) { snd.play.impulso(); const p = sim.people[0]; dust.burst(p.x, 0.15, p.z, E.poeira, 9, 3, 0.2, 0.3); }
    else if (e.type === 'pouso') dust.burst(sim.people[e.who].x, 0.1, sim.people[e.who].z, E.poeira, 6, 2.2, 0.12, 0.35);
    else if (e.type === 'fim' && !online()) { endAt = clock + 1.5; }
  }
  if (online() && on.sala) on.sala.conta_eventos(sim.events); sim.events.length = 0;
}
let news = []; const tiros = [], boca = new T.Vector3(), alvo = new T.Vector3(), rumo = new T.Vector3(), CORTE = E.id === 'ruinas' ? new T.Color(1.0, 0.62, 0.22) : new T.Color(1.0, 0.72, 0.36);
/** Depois que os corpos se mexeram: o fogo sai mesmo da boca do cano. Quem apertou e não acertou nada atira no vazio. */
function disparos(game) {
  sim.people.forEach((p, i) => { const q = people[i]; if (q.vazio && p.alive && p.block <= 0) { q.vazio = false; q.acerta(); tiros.push({ who: i, seco: 1, mine: game && !i }); if (game && !i) snd.play.tiro(0.45); } });
  for (const t of tiros.splice(0)) { const p = sim.people[t.who], q = people[t.who]; q.ponta(boca); if (t.seco) rumo.set(Math.sin(p.yaw), 0.05, Math.cos(p.yaw)); else rumo.set(t.x, t.y, t.z).sub(boca).normalize(); golpes.tiro(boca, t.seco ? null : alvo.set(t.x, t.y, t.z), rumo, t.mine && !t.seco); }
}
function best(n) { if (n > store.top) { for (const t of TIPOS) FALTA[t].forEach((need, i) => { if (need > store.top && need <= n) { news.push(E.armas[t][i]); say('Arma nova!'); } }); store.top = n; save(); } }
function finish() {
  const o = sim.over, arena = sim.mode === 'arena'; endAt = 0; let title, text;
  if (arena) {
    if (o.win) store.wins++; store.bestArena = Math.max(store.bestArena, o.hits);
    title = o.win ? 'Você venceu!' : `Você ficou em ${o.place}º lugar`; text = o.win ? `Você foi o último de pé, depois de ${plural(o.hits, 'rebatida', 'rebatidas')}.` : `Você rebateu ${plural(o.blocks, 'vez', 'vezes')}. ${o.place === 2 ? 'Faltou só um.' : ''}`;
  } else {
    const rec = o.blocks > store.best; if (rec) store.best = o.blocks;
    title = rec ? 'Recorde novo!' : 'Fim do treino'; text = `Você rebateu ${plural(o.blocks, 'vez', 'vezes')}.${rec ? '' : ` Seu recorde é ${store.best}.`}`;
  }
  if (news.length) text += `\nVocê liberou: ${news.join(', ')}. Troque em Armas e cores.`; news = [];
  save(); $('#ftitulo').textContent = title; $('#ftexto').textContent = text; o.win ? snd.play.venceu() : snd.play.perdeu(); show('final');
}

// ---------- em cima da cabeça: apelido (no online) e toques por segundo (se você quiser ver)
let etiq = []; const ep = new T.Vector3();
function etiquetas() { const box = $('#etiquetas'); box.innerHTML = ''; etiq = sim && sim.mode !== undefined && state === 'jogo' ? sim.people.map((p, i) => { const e = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'); e.append(b, s); if (!i) e.className = 'eu'; if (online() && i) b.textContent = nomeDe(i); box.append(e); return { e, s, v: -1, on: null, x: -9, y: -9 }; }) : []; }
function etiqueta(dt) {
  const mostra = store.cps, rede = online(); if (!mostra && !rede) { if (etiq.vis !== false) { etiq.vis = false; $('#etiquetas').hidden = true; } return; } if (etiq.vis !== true) { etiq.vis = true; $('#etiquetas').hidden = false; }
  etiq.forEach((q, i) => {
    const p = sim.people[i]; if (!p) return; let ver = p.alive && people[i].root.visible && (mostra || i > 0); if (ver) { ep.set(p.x, p.y + 2.12, p.z).project(cam); ver = ep.z < 1 && Math.abs(ep.x) < 1.05 && Math.abs(ep.y) < 1.1; }
    if (q.on !== ver) { q.on = ver; q.e.style.opacity = ver ? 1 : 0; } if (!ver) return; const x = Math.round((ep.x + 1) * innerWidth * 5) / 10, y = Math.round((1 - ep.y) * innerHeight * 5) / 10; if (x !== q.x || y !== q.y) { q.x = x; q.y = y; q.e.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; }
    const v = mostra ? sim.cps(p) : -2; if (v !== q.v) { q.v = v; q.s.textContent = v < 0 ? '' : v + ' cps'; q.s.className = v > 5 ? 'alto' : ''; }
  });
}

// ---------- online
const on = new Online(store, save, {
  mudou: () => { if (panel === 'online' || panel === 'sala') telaOnline(); if (on.estado === 'caiu') avisoTela('Sem conexão. Tentando voltar…'); else avisoTela(''); if (on.estado === 'entrando' && panel !== 'sala') { if (state === 'jogo') return; show('sala'); } else if (on.estado === 'cheia' || on.estado === 'fechado' || on.estado === 'semrede') { if (panel === 'sala') show('online'); } },
  comeca: opt => { if (panel === 'pausa' || panel === 'ajustes' || panel === 'controles') { const p = panel; playGame(opt); show(p); } else playGame(opt); for (const L of opt.lista) if (!L.bot && !L.fora && L.net !== store.eu && !store.somTodos) snd.usa(L.net, ''); return sim; },
  fim: r => { resultado = r; if (r.nova) say('Nova rodada!'); else if (r.venci) { say('Você venceu!'); snd.play.venceu(); buzz(400, 255); } else say(r.nome ? r.nome + ' venceu!' : 'Fim da rodada'); setTimeout(() => { if (on.dentro && on.sala && on.sala.fase === 'intervalo' && !panel) show('sala'); }, r.nova ? 700 : 2300); },
  aviso: t => say(t), velha: (v, t) => { if (panel === 'online') telaNova(v, t, 'online'); }, som: (id, d) => snd.usa(id, d), foi: q => { if (state === 'menu' || !sim || !online()) return; },
});
let resultado = null, contagem = -1;
function avisoTela(t) { const e = $('#ligacao'); e.hidden = !t; e.textContent = t; }
function gravaApelido() { const i = $('#apelido'); i.value = on.apelido(i.value); i.blur(); }
$('#apelido').addEventListener('change', gravaApelido); $('#apelido').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { gravaApelido(); } });
const linhaP = (m, eu) => { const tr = document.createElement('tr'), td = t => { const d = document.createElement('td'); d.textContent = t; tr.append(d); }; td(m.nome + (eu ? ' (você)' : '')); for (let i = 0; i < 3; i++) td(m.v ? m.v[i] : '–'); if (eu) tr.className = 'eu'; return tr; };
/** Tela de fora (antes de entrar) e sala de espera entre as rodadas. */
function telaOnline() {
  const S = on.sala, e = on.estado, o = store.on; if (document.activeElement !== $('#apelido')) $('#apelido').value = store.nome; for (const [id, n, um] of [['#ov', o.v, 'vitória'], ['#od', o.d, 'derrota'], ['#om', o.m, 'morte']]) { $(id).textContent = n; $(id).nextElementSibling.textContent = n === 1 ? um : um + 's'; }
  const T0 = { conferindo: 'Conferindo a versão…', ligando: 'Procurando o servidor…', semrede: 'Sem internet ou o servidor não respondeu. O resto do jogo funciona sem ela.', velha: 'Atualize o jogo para entrar.', cheia: 'O servidor está cheio agora. Tente daqui a pouco.', fechado: on.recado, fora: '' }, porta = e === 'porta', n = S ? S.dentro : 0;
  $('#snome').textContent = on.nomeServidor || 'Servidor 1'; $('#sgente').textContent = porta ? n ? `${n} de 8 jogando` : 'Ninguém agora: você começa com bots até alguém chegar' : T0[e] || ''; $('#bentrar').disabled = !porta; $('#bentrar').hidden = e === 'velha' || e === 'semrede' || e === 'cheia' || e === 'fechado'; $('#btentar').hidden = !(e === 'semrede' || e === 'cheia' || e === 'fechado'); $('#bverat').hidden = e !== 'velha'; if (panel === 'online' && porta && (input.usingPad || keyNav) && (!focus || focus.dataset.vai === 'fechaOnline')) setFocus($('#bentrar'));
  if (panel !== 'sala') return; const box = $('#quem'); box.innerHTML = ''; if (S) for (const m of S.gente.filter(m => m.lugar > 0 || m === S.eu).sort((a, b) => (a.lugar || 1e9) - (b.lugar || 1e9))) box.append(linhaP(m, m === S.eu)); $('#stitulo').textContent = resultado && !resultado.nova ? resultado.venci ? 'Você venceu!' : resultado.nome ? resultado.nome + ' venceu' : 'Fim da rodada' : on.nomeServidor || 'Servidor 1'; salaTempo(true);
}
function salaTempo(ja) { const S = on.sala; if (!S) return; const f = Math.ceil(S.falta), entrando = on.estado === 'entrando' && !S.eu.lugar, k = entrando ? -2 : S.fase === 'jogo' ? -3 : f; if (k === contagem && !ja) return; contagem = k; $('#squando').textContent = entrando ? 'Entrando…' : S.fase === 'jogo' ? 'Rodada em andamento' : f > 0 ? `Próxima rodada em ${f}` : 'Começando…'; }

// ---------- som do parry gravado por você
const SOM = 'natampa-som'; let gravando = 0, gravou = 0; const lido = () => { try { return localStorage.getItem(SOM) || ''; } catch { return ''; } };
on.som = lido(); if (store.meuSom && !on.som) store.meuSom = false;
function telaSom(k) {
  const tem = !!on.som; if (k === 'meuSom' && store.meuSom && !tem) { store.meuSom = false; save(); steps(); $('#somaviso').textContent = 'Grave um som primeiro.'; return; } snd.usa('eu', store.meuSom ? on.som : ''); snd.usa('prova', on.som); if (k === 'meuSom') { snd.unlock(); snd.pendentes(); snd.play.golpe(store.arma.tipo, 0, 1); } if (k === 'somTodos') { if (store.somTodos) on.compartilha(); else for (const p of elenco || []) if (p.net !== store.eu) snd.usa(p.net, ''); }
  $('#bouvir').hidden = $('#bapagar').hidden = !tem; if (!gravando && !k) $('#somaviso').textContent = tem ? 'Seu som está guardado neste celular.' : `O som tem ${String(snd.PARRY).replace('.', ',')} segundo, o mesmo tempo do parry do jogo.`; $('#bgravar').textContent = gravando ? 'Parar' : tem ? 'Gravar outro' : 'Gravar';
}
$('#bgravar').onclick = () => { snd.unlock(); if (gravando) { gravando = 0; N && N.pararGravacao && N.pararGravacao(); telaSom(); return; } if (!N || !N.gravar) { $('#somaviso').textContent = 'A gravação funciona no aplicativo instalado.'; return; } gravando = 1; $('#somaviso').textContent = 'Preparando o microfone…'; snd.hush(true); N.gravar(Math.round(snd.PARRY * 1000)); telaSom('g'); };
$('#bouvir').onclick = () => { snd.unlock(); snd.hush(false); snd.pendentes(); snd.usa('prova', on.som); snd.play.golpe('escudo', 0, 1, 'prova'); };
$('#bapagar').onclick = () => { on.som = ''; try { localStorage.removeItem(SOM); } catch { /* segue */ } store.meuSom = false; save(); steps(); telaSom(); setFocus($('#bgravar')); };
window.gravacao = (kind, data) => {
  const bar = $('#sombarra'), diz = t => { $('#somaviso').textContent = t; }; bar.classList.remove('corre'); if (kind === 'ouvindo') { diz('Pode fazer o som agora!'); return; } if (kind === 'gravando') { void bar.offsetWidth; bar.style.setProperty('--t', snd.PARRY + 's'); bar.classList.add('corre'); diz('Gravando…'); return; }
  gravando = 0; snd.hush(false); telaSom('g'); if (kind === 'negado') return diz('Sem permissão para o microfone. Dá para liberar nas configurações do Android, em Na Tampa! → Permissões.'); if (kind === 'silencio') return diz('Não ouvi nada. Tente de novo, mais perto do microfone.'); if (kind !== 'fim') return diz('O microfone não abriu. Feche outros aplicativos que usam ele e tente de novo.');
  const s = atob(data), f = new Float32Array(s.length >> 1); for (let i = 0; i < f.length; i++) { let v = s.charCodeAt(i * 2) | s.charCodeAt(i * 2 + 1) << 8; if (v > 32767) v -= 65536; f[i] = v / 32768; } on.som = snd.guarda(snd.prepara(f)); try { localStorage.setItem(SOM, on.som); } catch { return diz('Sem espaço para guardar.'); } store.meuSom = true; save(); steps(); telaSom(); diz('Pronto! Agora este é o seu parry.'); snd.unlock(); snd.pendentes(); setTimeout(() => $('#bouvir').onclick(), 250); if (store.somTodos) on.compartilha();
};
addEventListener('pointerup', () => snd.pendentes());

// ---------- câmera
const tmp = new T.Vector3();
function follow(dt, cmd) {
  const f0 = foco(), p = sim.people[f0], b = sim.ball, v = view3, now = performance.now();
  if (cmd) { v.yaw = angle(v.yaw + cmd.turn); v.pitch = clamp(v.pitch + cmd.tilt, 0.0, 1.05); }
  if (store.assist && now - input.lastLook > 1100 && !sim.over) { // vira sozinha para onde está o perigo
    const t = f0 ? null : b.on && b.target > 0 ? sim.people[b.target] : b.posse > 0 ? sim.people[b.posse] : null; let x, z;
    if (f0) { x = -p.x; z = -p.z; } else if (b.on && b.target === 0) { x = b.x - p.x; z = b.z - p.z; } else if (t) { x = t.x - p.x; z = t.z - p.z; } else if (sim.mode === 'treino') { x = sim.people[1].x - p.x; z = sim.people[1].z - p.z; } else { x = -p.x; z = -p.z; }
    if (Math.hypot(x, z) > 4.5 && b.posse !== 0) { const d = angle(Math.atan2(x, z) - v.yaw), a = Math.abs(d); if (a > 0.16) v.yaw = angle(v.yaw + Math.sign(d) * Math.min(a, clamp((a - 0.12) * 3, 0, 3.4) * dt)); }
  }
  const k = 1 - Math.exp(-dt * (f0 ? 4 : 11)); v.x += (p.x - v.x) * k; v.z += (p.z - v.z) * k; v.y += (1.62 + p.y * 0.55 - v.y) * (1 - Math.exp(-dt * 8));
  const s = shake * shake * 1.1; shake = Math.max(0, shake - dt * 1.6); const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
  // a câmera não entra na mata: perto da borda ela chega mais e sobe um pouco
  let c = Math.cos(v.pitch) * v.dist; const lim = R + 3.6, bq = v.x * fx + v.z * fz, cq = v.x * v.x + v.z * v.z - lim * lim, mx = bq + Math.sqrt(Math.max(0, bq * bq - cq)); const falta = Math.max(0, c - mx); c = Math.min(c, mx); v.up = (v.up || 0) + (falta * 0.42 - (v.up || 0)) * (1 - Math.exp(-dt * 6));
  cam.position.set(v.x - fx * c + (Math.random() - 0.5) * s, Math.max(0.45, v.y + Math.sin(v.pitch) * v.dist + v.up + (Math.random() - 0.5) * s), v.z - fz * c);
  cam.lookAt(v.x + fx * 2.2, v.y + 0.12, v.z + fz * 2.2);
}
/** Some com quem ficar entre a câmera e o seu personagem. */
function clear() {
  const f0 = foco(), p = sim.people[f0], x = p.x - cam.position.x, z = p.z - cam.position.z, l = Math.hypot(x, z) || 1;
  people.forEach((q, i) => { if (i === f0) return; const o = sim.people[i], a = o.x - cam.position.x, c = o.z - cam.position.z, on = (a * x + c * z) / l; if (on < l - 1 && Math.abs(a * z - c * x) / l < 1.5 + on * 0.1) q.root.visible = false; });
}
const mc = { p: new T.Vector3(-0.6, 1.75, -12.4), l: new T.Vector3(0.1, 1.95, -24) }, mp = new T.Vector3(), ml = new T.Vector3();
function menuCam(dt) { // no menu, de trás; em Escudo e camisa, de frente
  const close = panel === 'visual', k = frames < 3 ? 1 : 1 - Math.exp(-dt * 2.6), t = clock, p = sim.people[0];
  if (close) { mp.set(0.1 + Math.sin(t * 0.3) * 0.25, 1.45, -13.9); ml.set(p.x, 1.02, p.z); } else { mp.set(-0.35 + Math.sin(t * 0.13) * 0.35, 1.72 + Math.sin(t * 0.21) * 0.06, -12.9); ml.set(...E.olhar); }
  mc.p.lerp(mp, k); mc.l.lerp(ml, k); cam.position.copy(mc.p); cam.lookAt(mc.l); const to = close ? 0.35 : 3.0; p.yaw = angle(p.yaw + angle(to - p.yaw) * (1 - Math.exp(-dt * 5)));
}

// ---------- avisos de perigo
function danger(t) {
  const p = sim.people[0], b = sim.ball, game = state === 'jogo' && !sim.over && p.alive, hot = game && b.on && b.target === 0, eta = hot ? sim.eta(p) : 9, near = hot && eta < 0.26;
  if (hot && !wasHot) { snd.play.alerta(); } wasHot = hot;
  const o = hot ? clamp(1 - eta * 0.8, 0.25, 1) : 0; if (shown.d !== o) { shown.d = o; $('#perigo').style.opacity = o.toFixed(2); }
  if (shown.near !== near) { shown.near = near; $('#bbloqueio').classList.toggle('agora', near); }
  let a = 0; const s = $('#seta');
  if (hot) { tmp.set(b.x, b.y, b.z).project(cam); const back = tmp.z > 1; if (back || Math.abs(tmp.x) > 0.96 || Math.abs(tmp.y) > 0.96) { let x = tmp.x * innerWidth, y = -tmp.y * innerHeight; if (back) { x = -x; y = Math.abs(y); } const l = Math.hypot(x, y) || 1; x /= l; y /= l; a = 1; const m = Math.min(innerWidth * 0.36 / (Math.abs(x) || 1e-3), innerHeight * 0.36 / (Math.abs(y) || 1e-3)); s.style.transform = `translate(${x * m}px,${y * m}px) rotate(${Math.atan2(x, -y)}rad)`; } }
  if (shown.s !== a) { shown.s = a; s.style.opacity = a; }
  // círculo do alcance: a bola dentro dele já pode ser rebatida. O segundo círculo vem fechando com ela e mostra o tempo certo.
  reach.visible = game && (b.on || b.posse >= 0); reach.position.x = aprox.position.x = p.x; reach.position.z = aprox.position.z = p.z; reach.scale.setScalar(REACH); reach.set(near ? BRANCO : hot ? HOT : BRANCO, near ? 1 : hot ? 0.8 : 0.16);
  const d = hot ? b.near + REACH : 99; aprox.visible = hot && d < 17 && d > REACH + 0.02; aprox.scale.setScalar(Math.max(REACH, d)); aprox.set(HOT, clamp(1.15 - d / 17, 0, 0.8));
  const q = b.on && b.target >= 0 ? sim.people[b.target] : b.posse >= 0 ? sim.people[b.posse] : null; mark.visible = state === 'jogo' && !sim.over && !!q && q.alive; if (q) { mark.position.x = q.x; mark.position.z = q.z; mark.scale.setScalar(0.85 + Math.sin(t * 12) * 0.06); mark.set(q.id === 0 ? b.posse === 0 ? BRANCO : HOT : COOL, q.id === 0 ? 0.95 : 0.6); }
  return { hot, near };
}

// ---------- laço principal
let stickNav = 0;
function nav(pad) {
  const h = pad.hit, k = input.keyHit; let dx = 0, dy = 0;
  if (h.up || k.ArrowUp) dy = -1; else if (h.down || k.ArrowDown) dy = 1; else if (h.left || k.ArrowLeft) dx = -1; else if (h.right || k.ArrowRight || k.Tab) dx = 1;
  else if (Math.hypot(pad.lx, pad.ly) > 0.6) { if (performance.now() > stickNav) { Math.abs(pad.lx) > Math.abs(pad.ly) ? dx = Math.sign(pad.lx) : dy = Math.sign(pad.ly); stickNav = performance.now() + 230; } } else stickNav = 0;
  if (k.ArrowUp || k.ArrowDown || k.Tab || k.ArrowLeft || k.ArrowRight) keyNav = true;
  if (dx || dy) { snd.unlock(); moveFocus(dx, dy); }
  if (h.a || (k.Enter && keyNav)) { snd.unlock(); if (focus && focus.isConnected) { focus.tagName === 'INPUT' ? focus.focus() : focus.click(); } else setFocus(first(panel)); } else if (h.b || k.Escape) window.voltar(); else if (h.start && panel === 'pausa') GO.continuar();
  input.keyHit = {};
}
let padText = null;
function padInfo(p) { const s = p.on ? `Controle conectado${/^[\w ().+-]{2,40}$/.test(p.name) ? ': ' + p.name : ''}` : ''; if (s !== padText) { padText = s; $('#padinfo').textContent = s; } }

function frame(now) {
  requestAnimationFrame(frame);
  if (!last) last = now; const raw = now - last; last = now; tick(Math.min(0.05, raw / 1000)); watch(raw);
}
function tick(dt, draw = true) {
  if (!frames++) window.comecou = true; clock += dt; const pad = input.poll(); padInfo(pad);
  let sdt = dt, cmd = null; const game = state === 'jogo';
  const rede = online(); if (panel) { nav(pad); if (!rede && game && panel !== 'final') sdt = 0; if (!game) sdt = 0; }
  else { cmd = input.read(dt); if (cmd.pause) { pause(); if (!rede) sdt = 0; } }
  if (slow > 0) { slow -= dt; if (!rede) sdt *= 0.35; }
  if (game && (!panel || rede)) {
    const p = sim.people[0], hot = sim.ball.on && sim.ball.target === 0, inside = hot && sim.eta(p) < 0.10;
    const minha0 = sim.ball.posse === 0; if (store.learned < 3 && !sim.over && !rede) { // nas primeiras bolas o jogo quase para e mostra a hora certa
      const btn = input.usingPad ? (/sony|playstation|dual ?s|^wireless controller/i.test(input.pad.name) ? 'o quadrado' : 'X') : 'o botão grande';
      if (inside && p.block <= 0) sdt *= 0.06; hint(minha0 ? `A bola é sua. Mire com a câmera e aperte ${btn}` : inside ? `Agora! Aperte ${btn}` : hot ? 'A bola vem até você. Espere o círculo vermelho fechar' : null);
    } else hint(minha0 && !sim.over ? 'Mire e rebata para lançar' : rede && !p.alive && !sim.over ? p.fora ? 'Você entra na próxima rodada' : 'Você saiu. A próxima rodada já vem' : null);
    let i = null; if (cmd) { const f = view3.yaw, s = Math.sin(f), c = Math.cos(f); i = { mx: s * -cmd.y - c * cmd.x, mz: c * -cmd.y + s * cmd.x, block: cmd.block, jump: cmd.jump, dash: cmd.dash, aim: f }; } else if (rede) i = { mx: 0, mz: 0, aim: view3.yaw };
    if (autoplay && i) { i.mx = Math.sin(clock * 0.7) * 0.6; i.mz = Math.cos(clock * 0.9) * 0.6; i.block = minha0 || (hot && sim.eta(p) < 0.15); }
    advance(sdt, i);
  } else if (sdt) advance(sdt, null);
  on.passo(dt); events(); if (game) { hud(false); if (endAt && clock > endAt) finish(); }
  const vis = game ? sdt : dt, win = game && sim.over && sim.over.win; people.forEach((q, i) => {
    const p = sim.people[i], L = panel === 'visual' ? 1 : luz(p.x, p.z); q.shade = q.shade === undefined ? L : q.shade + (L - q.shade) * (1 - Math.exp(-dt * 9)); q.update(p, vis, clock, !game ? (panel === 'visual' && !i ? 'mostra' : 'calmo') : win && !i || (sim.over && rede && sim.over.who === i) ? 'festa' : '');
    q.setShade(q.shade); q.fisica(p, vis > 0 ? vis : dt * 0.0001, clock, Math.hypot(p.x - cam.position.x, p.z - cam.position.z)); const d = drop[i]; d.position.x = p.x; d.position.z = p.z; d.scale.setScalar(Math.max(0.01, 1 - p.y * 0.16) * (p.alive ? 1 : 0.01));
  });
  disparos(game); if (panel === 'visual') people[1].root.visible = false;
  if (game) { follow(dt, cmd); clear(); cam.updateMatrixWorld(); etiqueta(dt); } else menuCam(dt); hemi.intensity = E.luzCeu[2] * (panel === 'visual' ? 1.7 : 1);
  { const p = sim.people[game ? foco() : 0]; sun.target.position.set(p.x, 0, p.z); sun.position.copy(sun.target.position).addScaledVector(SOL, 34); }
  if (panel === 'sala') salaTempo(); const d = danger(clock); if (game && !sim.over) ball.update(sim.ball, d.hot, sdt || 1e-5, cam, clock); else ball.show(false);
  sparks.update(dt); dust.update(dt); flash.update(dt, cam); golpes.update(dt, cam); world.update(dt); snd.beat(sim.ball.speed, !game || (!!panel && !rede)); snd.ambiente(Math.hypot(cam.position.x - QUEDA.x, cam.position.z - QUEDA.y), !game);
  if (draw) gl.render(scene, cam);
}
function advance(dt, i) { while (dt > 1e-6 && sim) { const h = Math.min(dt, 1 / 60); sim.step(h, i); dt -= h; if (i) i = { ...i, block: false, jump: false, dash: false }; } }

window.bordas = v => { const [l, r] = v.split('|').map(Number), s = document.documentElement.style; s.setProperty('--ie', l + 20 + 'px'); s.setProperty('--id', r + 20 + 'px'); };
if (N && N.bordas) window.bordas(N.bordas());
if (store.q > 0) store.q--; // a cada abertura tenta um pouco mais de nitidez
apply(); botao(); toMenu(); if (!store.viu) show('estilo'); fit(); aviso('parado', ''); tick(1 / 60); $('#carga').classList.add('foi'); requestAnimationFrame(frame); if (N && N.pronto) N.pronto();
// usado só pelos testes automáticos
window.__teste = { get sim() { return sim; }, get frames() { return frames; }, get panel() { return panel; }, get focus() { return focus && (focus.textContent.trim() || focus.id); }, get quality() { return quality; }, get camera() { return view3.yaw; }, som: snd.setSound, toca: snd.play, store, input, tick, gl, piloto: v => { autoplay = v; }, info: () => gl.info.render, T, scene, estilo: E.id, golpes, online: on, get estado() { return state; }, gente: () => people, comecar: playGame, escudo: (mod = 0, tipo = 'escudo') => real.arma({ tipo, mod }), bola: () => ball.mesh.clone() };
})().catch(e => { console.error(e); if (window.onerror) window.onerror(String(e)); });
