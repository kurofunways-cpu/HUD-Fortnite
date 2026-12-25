import * as T from 'three';
import { Sim, LEVELS, angle, R } from './sim.js';
import { makeWorld, canvasTex, TINTA } from './world.js';
import { Person, LIDS, LID_ART, SHIRTS, botName } from './people.js';
import { Ball, Sparks, ring, Flash } from './ball.js';
import { Input, vibrate } from './input.js';
import * as snd from './sound.js';

const $ = s => document.querySelector(s), N = window.Nativo, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const VERSAO = N && N.versao ? N.versao() : 'web';

// ---------- o que fica guardado no aparelho
const store = Object.assign({ best: 0, bestArena: 0, wins: 0, top: 0, learned: 0, bots: 3, level: 'facil', music: true, sound: true, shake: true, assist: true, sens: 3, gfx: 'auto', q: 0, lid: 'panela', shirt: SHIRTS[0] }, (() => { try { return JSON.parse(localStorage.getItem('natampa')) || {}; } catch { return {}; } })());
const save = () => { try { localStorage.setItem('natampa', JSON.stringify(store)); } catch { /* sem espaço: segue sem guardar */ } };

// ---------- desenho
const canvas = $('#tela');
const gl = new T.WebGLRenderer({ canvas, antialias: store.gfx !== 'baixo', powerPreference: 'high-performance' });
gl.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(54, 2, 0.1, 500), world = makeWorld(scene);
const ball = new Ball(scene), sparks = new Sparks(scene), flash = new Flash(scene);
const reach = ring(scene, '#ffffff', 0.05, 0.045), mark = ring(scene, '#ffffff', 0.2, 0.05), drop = [];
const dropMat = new T.MeshBasicMaterial({ color: '#04203a', transparent: true, opacity: 0.34, depthWrite: false }), dropGeo = new T.CircleGeometry(0.62, 20).rotateX(-1.571);

const STEPS = [[1.7, 1], [1.35, 1], [1.25, 0], [1, 0], [0.75, 0], [0.6, 0]]; // nitidez, sombra
let quality = 0;
function fit() {
  const s = store.gfx === 'alto' ? [2, 1] : store.gfx === 'baixo' ? [0.9, 0] : STEPS[quality = clamp(store.q, 0, 5)];
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, s[0])); gl.setSize(innerWidth, innerHeight, false);
  gl.shadowMap.enabled = world.sun.castShadow = !!s[1]; scene.traverse(o => { if (o.isMesh && o.material.needsUpdate !== undefined && o.receiveShadow) o.material.needsUpdate = true; });
  for (const d of drop) d.visible = !s[1]; dropMat.visible = !s[1];
  cam.aspect = innerWidth / innerHeight; view();
}
function view() { if (state === 'menu') cam.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.2, 0, innerWidth, innerHeight); else cam.clearViewOffset(); cam.updateProjectionMatrix(); }
let slowSum = 0, slowN = 0;
function watch(ms) { // se o aparelho não acompanha, baixa a nitidez sozinho
  if (store.gfx !== 'auto' || ms > 250 || frames < 60) return;
  slowSum += ms; if (++slowN < 90) return;
  const avg = slowSum / slowN; slowSum = slowN = 0;
  if (avg > 21 && quality < 5) { store.q = quality + 1; save(); fit(); }
}

// ---------- estado
let state = 'menu', panel = 'menu', sim, people = [], last = 0, clock = 0, freeze = 0, slow = 0, shake = 0, endAt = 0, wasHot = false, autoplay = false, frames = 0;
const view3 = { yaw: 0, pitch: 0.3, x: 0, y: 1.9, z: 0, dist: 8.8 };
const input = new Input();
input.bind($('#area'), $('#base'), $('#pino'), { block: $('#bbloqueio'), jump: $('#bpulo'), dash: $('#bimpulso'), pause: $('#bpausa') });

function start(opt) {
  for (const p of people) scene.remove(p.root); for (const d of drop.splice(0)) scene.remove(d);
  sim = new Sim(opt);
  people = sim.people.map((p, i) => { const q = new Person(i, i ? null : store.shirt, i ? null : store.lid); scene.add(q.root); const d = new T.Mesh(dropGeo, dropMat); d.position.y = 0.04; d.visible = !gl.shadowMap.enabled; scene.add(d); drop.push(d); return q; });
  ball.reset(sim.ball); freeze = slow = shake = endAt = 0; wasHot = false; input.release();
  const p = sim.people[0]; Object.assign(view3, { x: p.x, z: p.z, yaw: Math.atan2(-p.x, -p.z), pitch: 0.3 });
}
let lastOpt = { mode: 'treino' };
function playGame(opt) { lastOpt = opt; state = 'jogo'; start(opt); show(null); view(); hud(true); snd.unlock(); }

// ---------- telas
const panels = ['menu', 'arena', 'visual', 'ajustes', 'controles', 'pausa', 'final'];
let focus = null;
function show(name) {
  panel = name; for (const p of panels) $('#' + p).hidden = p !== name;
  $('#jogo').hidden = !(state === 'jogo' && !name); setFocus(null);
  if (name && (input.usingPad || keyNav)) setFocus(first(name));
  if (name === 'menu') menuText(); if (name === 'arena') steps(); if (name === 'ajustes') { steps(); $('#nversao').textContent = VERSAO === 'web' ? '' : 'Versão ' + VERSAO; } if (name === 'visual') looks();
  if (name) snd.beat && input.release();
}
let keyNav = false;
const buttons = name => [...document.querySelectorAll(`#${name} button`)].filter(b => !b.hidden && b.offsetParent !== null || b.closest('.painel') && b.getClientRects().length);
const first = name => $(`#${name} [data-foco]`) || buttons(name)[0];
function setFocus(b) { if (focus) focus.classList.remove('foco'); focus = b; if (b) { b.classList.add('foco'); b.scrollIntoView({ block: 'nearest' }); } }
function moveFocus(dx, dy) {
  if (!panel) return; const all = buttons(panel); if (!focus || !all.includes(focus)) { setFocus(first(panel)); return; }
  const a = focus.getBoundingClientRect(), ax = a.x + a.width / 2, ay = a.y + a.height / 2; let best = null, v = 1e9;
  for (const b of all) if (b !== focus) {
    const r = b.getBoundingClientRect(), x = clamp(ax, r.left, r.right) - ax, y = r.y + r.height / 2 - ay, along = dx ? (r.x + r.width / 2 - ax) * dx : y * dy, side = dx ? Math.abs(y) : Math.abs(x);
    if (along > 4 && (!dx || side < Math.max(a.height, r.height))) { const s = along + side * 2; if (s < v) { v = s; best = b; } }
  }
  if (best) { setFocus(best); snd.play.toque(); }
}
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
function menuText() {
  $('#recTreino').textContent = store.best ? 'Recorde: ' + plural(store.best, 'rebatida', 'rebatidas') : 'Uma pessoa rebate para você';
  $('#recArena').textContent = store.wins ? plural(store.wins, 'vitória', 'vitórias') : 'Todos contra todos';
}
const YES = v => v ? 'Sim' : 'Não';
const OPT = {
  bots: { text: v => v, move: d => { store.bots = clamp(store.bots + d, 1, 5); } },
  level: { text: v => LEVELS[v].name, move: d => { const k = Object.keys(LEVELS); store.level = k[clamp(k.indexOf(store.level) + d, 0, 2)]; } },
  music: { text: v => v ? 'Ligada' : 'Desligada', flip: 1 }, sound: { text: v => v ? 'Ligados' : 'Desligados', flip: 1 }, shake: { text: v => v ? 'Ligada' : 'Desligada', flip: 1 }, assist: { text: YES, flip: 1 },
  sens: { text: v => v, move: d => { store.sens = clamp(store.sens + d, 1, 5); } },
  gfx: { text: v => ({ auto: 'Automático', baixo: 'Leve', alto: 'Bonito' })[v], move: d => { const k = ['baixo', 'auto', 'alto']; store.gfx = k[clamp(k.indexOf(store.gfx) + d, 0, 2)]; store.q = 0; fit(); } },
};
function steps() {
  for (const el of document.querySelectorAll('[data-passo]')) el.querySelector('b').textContent = OPT[el.dataset.passo].text(store[el.dataset.passo]);
  $('#regra').textContent = store.bots === 1 ? 'Três vidas para cada um. Quem perder todas sai.' : 'Duas vidas para cada um. O último de pé vence.';
}
for (const el of document.querySelectorAll('[data-passo]')) { const k = el.dataset.passo, [a, b] = el.querySelectorAll('button'), go = d => { OPT[k].flip ? store[k] = !store[k] : OPT[k].move(d); save(); steps(); apply(); if (k === 'shake' && store.shake) vibrate(40); }; a.onclick = () => go(-1); b.onclick = () => go(1); }
function apply() { snd.setSound({ music: store.music, sound: store.sound }); input.sens = 0.5 + store.sens * 0.17; }

function looks() {
  const box = $('#tampas'), box2 = $('#camisas');
  if (!box.children.length) {
    for (const l of LIDS) { const b = document.createElement('button'), c = document.createElement('canvas'); c.width = c.height = 160; LID_ART[l.id](c.getContext('2d'), 160); b.append(c); b.setAttribute('aria-label', l.name); b.onclick = () => { if (store.top < l.need) { $('#ntampa').textContent = `${l.name}: faça ${l.need} rebatidas numa partida para liberar.`; return; } store.lid = l.id; save(); people[0].setLid(l.id); looks(); }; box.append(b); }
    for (const s of SHIRTS) { const b = document.createElement('button'); b.style.background = s; b.setAttribute('aria-label', 'Camisa'); b.onclick = () => { store.shirt = s; save(); people[0].setShirt(s); looks(); }; box2.append(b); }
  }
  LIDS.forEach((l, i) => { const b = box.children[i]; b.classList.toggle('preso', store.top < l.need); b.dataset.falta = l.need; b.classList.toggle('atual', store.lid === l.id); });
  SHIRTS.forEach((s, i) => box2.children[i].classList.toggle('atual', store.shirt === s));
  $('#ntampa').textContent = LIDS.find(l => l.id === store.lid).name;
}
let updating = false;

const GO = {
  treino: () => playGame({ mode: 'treino' }), arena: () => show('arena'), jogarArena: () => playGame({ mode: 'arena', bots: store.bots, level: store.level }), visual: () => show('visual'), ajustes: () => show('ajustes'), controles: () => show('controles'),
  voltarAjustes: () => show(state === 'jogo' ? 'pausa' : 'menu'), menu: toMenu, continuar: () => { show(null); snd.hush(false); last = 0; }, denovo: () => { snd.hush(false); playGame(lastOpt); },
  procurar: () => { if (N && N.atualizar) N.atualizar(); else $('#nversao').textContent = 'A atualização funciona no aplicativo instalado.'; },
};
const BACK = { arena: 'menu', visual: 'menu', ajustes: 'voltarAjustes', controles: 'ajustes', pausa: 'continuar', final: 'menu' };
for (const b of document.querySelectorAll('[data-vai]')) b.onclick = () => { snd.unlock(); snd.play.toque(); GO[b.dataset.vai](); };
function toMenu() { if (sim) sim.people[0].pose = 0; snd.hush(false); if (state !== 'menu' || !sim) { state = 'menu'; start({ mode: 'demo', bots: 5 }); } view(); show('menu'); }
function pause() { if (state === 'jogo' && !panel) { show('pausa'); snd.hush(true); } }
// chamadas pelo Android
window.pausar = () => { pause(); snd.hush(true); }; let newText = '';
window.retomar = () => { last = 0; if (newText && !updating) $('#batualizar').textContent = newText; if (panel !== 'pausa') snd.hush(false); };
window.voltar = () => { if (state === 'jogo' && !panel) { pause(); return true; } if (BACK[panel]) { GO[BACK[panel]](); return true; } return false; };
window.novidade = (kind, text) => { const b = $('#batualizar'); updating = kind === 'baixando'; if (kind === 'nova') { b.hidden = false; newText = text; } b.textContent = text; $('#nversao').textContent = text; };
$('#batualizar').onclick = () => { if (!updating && N) N.atualizar(); };
document.addEventListener('visibilitychange', () => { document.hidden ? window.pausar() : window.retomar(); });
addEventListener('pointerdown', () => { keyNav = false; input.usingPad = false; setFocus(null); snd.unlock(); }, true);
addEventListener('contextmenu', e => e.preventDefault()); addEventListener('resize', fit);

// ---------- painel do jogo
const shown = {}; const put = (k, el, v) => { if (shown[k] !== v) { shown[k] = v; el.textContent = v; return true; } };
function hud(reset) {
  const p = sim.people[0], arena = sim.mode === 'arena';
  if (reset) {
    for (const k in shown) delete shown[k];
    $('#vidas').innerHTML = '<svg viewBox="0 0 48 48"><path d="M24 7a4.5 4.5 0 0 0-3 7.9v1.4C10.600 17.700 4.500 25.300 4 34h40c-.5-8.700-6.600-16.300-17-17.700v-1.400A4.500 4.500 0 0 0 24 7zM2 36.500h44v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z"/></svg>'.repeat(p.max); $('#vivos').innerHTML = ''; $('#dica').hidden = true;
    if (arena) for (const q of sim.people.slice(1)) { const s = document.createElement('span'); s.style.setProperty('--c', people[q.id].color); $('#vivos').append(s); }
  }
  if (put('n', $('#pontos'), String(arena ? sim.hits : p.blocks)) && !reset) { const b = $('#pontos'); b.classList.remove('bate'); void b.offsetWidth; b.classList.add('bate'); }
  put('l', $('#legenda'), (arena ? sim.hits : p.blocks) === 1 ? 'rebatida' : 'rebatidas'); put('k', $('#kmh'), Math.round(sim.ball.speed * 3.6) + ' km/h');
  if (shown.v !== p.lives) { shown.v = p.lives;[...$('#vidas').children].forEach((e, i) => e.classList.toggle('foi', i >= p.lives)); }
  if (arena) sim.people.slice(1).forEach((q, i) => { const e = $('#vivos').children[i]; if (put('b' + i, e, botName(q.id) + (q.lives > 0 ? ' ' + q.lives : ''))) e.classList.toggle('foi', !q.alive); });
  const pad = input.usingPad; if (shown.pad !== pad) { shown.pad = pad; $('#jogo').classList.toggle('compad', pad); }
  const w = p.block <= 0 && p.rest > 0, w2 = p.dashRest > 0; if (shown.w !== w) { shown.w = w; $('#bbloqueio').classList.toggle('espera', w); } if (shown.w2 !== w2) { shown.w2 = w2; $('#bimpulso').classList.toggle('espera', w2); }
}
function say(text) { const a = $('#aviso'); a.textContent = text; a.classList.toggle('longo', text.length > 4); a.classList.remove('sobe'); void a.offsetWidth; a.classList.add('sobe'); }
function hint(text) { const d = $('#dica'); if (d.hidden === !!text || (text && d.textContent !== text)) { d.hidden = !text; if (text) d.textContent = text; } }

const buzz = (ms, f) => { if (store.shake) vibrate(ms, f); };
function events() {
  const game = state === 'jogo', me = game ? 0 : -1;
  for (const e of sim.events) {
    if (e.type === 'rebate') {
      const mine = e.who === me, c = mine ? TINTA.amarelo : '#ffffff';
      sparks.burst(e.x, e.y, e.z, mine ? '#ffd65a' : '#cfe9ff', mine ? 26 : 12, mine ? 11 : 7); flash.at(e.x, e.y, e.z, c, mine ? 2.6 : 1.7);
      if (game) snd.play.tampa(sim.people[e.who].blocks, mine ? 1 : 0.42);
      if (mine) { freeze = 0.045; shake = Math.max(shake, 0.16); buzz(28, 150); if (store.learned < 3) { store.learned++; save(); } best(sim.people[0].blocks); }
    } else if (e.type === 'acerto') {
      sparks.burst(e.x, e.y, e.z, '#ff4a5e', 40, 13); flash.at(e.x, e.y, e.z, '#ff4a5e', 3.4);
      if (game) { snd.play.tomou(); if (e.who === me) { shake = 0.6; slow = 0.5; buzz(180, 255); if (e.lives > 0) say(e.lives === 1 ? 'Última vida!' : 'Ai!'); } else if (e.lives <= 0) say(botName(e.who) + ' saiu!'); }
    } else if (!game) continue;
    else if (e.type === 'contagem') { say(String(e.n)); snd.play.conta(false); }
    else if (e.type === 'saque') { if (!sim.hits) { say('Vai!'); snd.play.conta(true); } ball.reset(sim.ball); }
    else if (e.type === 'bloqueio' && e.who === me) snd.play.armar();
    else if (e.type === 'pulo' && e.who === me) snd.play.pulo();
    else if (e.type === 'impulso' && e.who === me) { snd.play.impulso(); const p = sim.people[0]; sparks.burst(p.x, 0.4, p.z, '#bfe6ee', 8, 4); }
    else if (e.type === 'fim') { endAt = clock + 1.5; }
  }
  sim.events.length = 0;
}
let news = [];
function best(n) { if (n > store.top) { for (const l of LIDS) if (l.need > store.top && l.need <= n) { news.push(l.name); say('Nova tampa!'); } store.top = n; save(); } }
function finish() {
  const o = sim.over, arena = sim.mode === 'arena'; endAt = 0; let title, text;
  if (arena) {
    if (o.win) store.wins++; store.bestArena = Math.max(store.bestArena, o.hits);
    title = o.win ? 'Você venceu!' : `Você ficou em ${o.place}º lugar`; text = o.win ? `Você foi o último de pé, depois de ${plural(o.hits, 'rebatida', 'rebatidas')}.` : `Você rebateu ${plural(o.blocks, 'vez', 'vezes')}. ${o.place === 2 ? 'Faltou só um.' : ''}`;
  } else {
    const rec = o.blocks > store.best; if (rec) store.best = o.blocks;
    title = rec ? 'Recorde novo!' : 'Fim do treino'; text = `Você rebateu ${plural(o.blocks, 'vez', 'vezes')}.${rec ? '' : ` Seu recorde é ${store.best}.`}`;
  }
  if (news.length) text += `\nVocê liberou: ${news.join(' e ')}. Troque em Tampa e camisa.`; news = [];
  save(); $('#ftitulo').textContent = title; $('#ftexto').textContent = text; o.win ? snd.play.venceu() : snd.play.perdeu(); show('final');
}

// ---------- câmera
const tmp = new T.Vector3();
function follow(dt, cmd) {
  const p = sim.people[0], b = sim.ball, v = view3, now = performance.now();
  if (cmd) { v.yaw = angle(v.yaw + cmd.turn); v.pitch = clamp(v.pitch + cmd.tilt, 0.02, 1.05); }
  if (store.assist && now - input.lastLook > 1100 && !sim.over) { // vira sozinha para onde está o perigo
    const t = b.on && b.target > 0 ? sim.people[b.target] : null; let x, z;
    if (b.on && b.target === 0) { x = b.x - p.x; z = b.z - p.z; } else if (t) { x = t.x - p.x; z = t.z - p.z; } else if (sim.mode === 'treino') { x = sim.people[1].x - p.x; z = sim.people[1].z - p.z; } else { x = -p.x; z = -p.z; }
    if (Math.hypot(x, z) > 4.5) { const d = angle(Math.atan2(x, z) - v.yaw), a = Math.abs(d); if (a > 0.16) v.yaw = angle(v.yaw + Math.sign(d) * Math.min(a, clamp((a - 0.12) * 3, 0, 3.4) * dt)); }
  }
  const k = 1 - Math.exp(-dt * 11); v.x += (p.x - v.x) * k; v.z += (p.z - v.z) * k; v.y += (1.95 + p.y * 0.55 - v.y) * (1 - Math.exp(-dt * 8));
  const c = Math.cos(v.pitch) * v.dist, s = shake * shake * 1.4; shake = Math.max(0, shake - dt * 1.6);
  cam.position.set(v.x - Math.sin(v.yaw) * c + (Math.random() - 0.5) * s, Math.max(0.5, v.y + Math.sin(v.pitch) * v.dist + (Math.random() - 0.5) * s), v.z - Math.cos(v.yaw) * c);
  cam.lookAt(v.x + Math.sin(v.yaw) * 2, v.y + 0.25, v.z + Math.cos(v.yaw) * 2);
}
/** Some com quem ficar entre a câmera e o seu personagem. */
function clear() {
  const p = sim.people[0], x = p.x - cam.position.x, z = p.z - cam.position.z, l = Math.hypot(x, z) || 1;
  people.forEach((q, i) => { if (!i) return; const o = sim.people[i], a = o.x - cam.position.x, c = o.z - cam.position.z, on = (a * x + c * z) / l; if (on < l - 1 && Math.abs(a * z - c * x) / l < 1.5 + on * 0.1) q.root.visible = false; });
}
function menuCam(dt) {
  const p = sim.people[0], v = view3, close = panel === 'visual', k = 1 - Math.exp(-dt * 2.2);
  v.x += (p.x - v.x) * k; v.z += (p.z - v.z) * k; v.dist += ((close ? 4.9 : 7.2) - v.dist) * k * 1.5; if (!close) v.yaw = angle(v.yaw + clamp(angle(p.yaw + 0.5 - v.yaw), -0.5, 0.5) * dt);
  const h = close ? 1.7 : 2.3; cam.position.set(v.x + Math.sin(v.yaw) * v.dist, h, v.z + Math.cos(v.yaw) * v.dist); cam.lookAt(v.x, 1.5, v.z);
  if (close) p.yaw = v.yaw - 0.35;
  // quem passa na frente da câmera some, para não tapar o seu personagem
  people.forEach((q, i) => { if (i && !close) { const o = sim.people[i], a = Math.hypot(o.x - cam.position.x, o.z - cam.position.z); if (a < Math.hypot(p.x - cam.position.x, p.z - cam.position.z) + 0.8) q.root.visible = false; } });
}

// ---------- avisos de perigo
function danger(t) {
  const p = sim.people[0], b = sim.ball, game = state === 'jogo' && !sim.over, hot = game && b.on && b.target === 0, eta = hot ? (sim.dist(p) - 1) / b.speed : 9, near = hot && sim.dist(p) < sim.range() * 1.02;
  if (hot && !wasHot) snd.play.alerta(); wasHot = hot;
  const o = hot ? clamp(0.85 - eta * 0.6, 0.2, 0.75) : 0; if (shown.d !== o) { shown.d = o; $('#perigo').style.opacity = o.toFixed(2); }
  if (shown.near !== near) { shown.near = near; $('#bbloqueio').classList.toggle('agora', near); }
  let a = 0; const s = $('#seta');
  if (hot) { tmp.set(b.x, b.y, b.z).project(cam); const back = tmp.z > 1; if (back || Math.abs(tmp.x) > 0.96 || Math.abs(tmp.y) > 0.96) { let x = tmp.x * innerWidth, y = -tmp.y * innerHeight; if (back) { x = -x; y = Math.abs(y); } const l = Math.hypot(x, y) || 1; x /= l; y /= l; a = 1; const m = Math.min(innerWidth * 0.36 / (Math.abs(x) || 1e-3), innerHeight * 0.36 / (Math.abs(y) || 1e-3)); s.style.transform = `translate(${x * m}px,${y * m}px) rotate(${Math.atan2(x, -y)}rad)`; } }
  if (shown.s !== a) { shown.s = a; s.style.opacity = a; }
  // círculo do alcance: a bola dentro dele já pode ser rebatida
  reach.visible = game && b.on; reach.position.x = p.x; reach.position.z = p.z; reach.scale.setScalar(sim.range()); reach.material.color.set(near ? '#ffffff' : hot ? '#ff4a5e' : '#ffffff'); reach.material.opacity = near ? 1 : hot ? 0.85 : 0.2;
  const q = b.on && b.target >= 0 ? sim.people[b.target] : null; mark.visible = !!q && q.alive; if (q) { mark.position.x = q.x; mark.position.z = q.z; mark.scale.setScalar(1.15 + Math.sin(t * 14) * 0.1); mark.material.color.set(q.human ? '#ff1f3d' : '#ffffff'); }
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
  if (h.a || (k.Enter && keyNav)) { snd.unlock(); if (focus && focus.isConnected) focus.click(); else setFocus(first(panel)); } else if (h.b || k.Escape) window.voltar(); else if (h.start && panel === 'pausa') GO.continuar();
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
  if (panel) { nav(pad); if (game && panel !== 'final') sdt = 0; if (panel === 'visual') sdt = 0; }
  else { cmd = input.read(dt); if (cmd.pause) { pause(); sdt = 0; } }
  if (freeze > 0) { freeze -= dt; sdt *= 0.08; } if (slow > 0) { slow -= dt; sdt *= 0.35; }
  if (game && !panel) {
    const p = sim.people[0], hot = sim.ball.on && sim.ball.target === 0, inside = hot && sim.dist(p) < sim.range() * 0.8;
    if (store.learned < 3 && !sim.over) { // nas primeiras bolas o jogo quase para e mostra a hora certa
      const btn = input.usingPad ? (/sony|playstation|dual ?s|^wireless controller/i.test(input.pad.name) ? 'o quadrado' : 'X') : 'a tampa grande';
      if (inside && p.block <= 0) sdt *= 0.06; hint(inside ? `Agora! Aperte ${btn}` : hot ? 'A bola vem até você. Espere ela entrar no círculo' : null);
    } else hint(null);
    let i = null; if (cmd) { const f = view3.yaw, s = Math.sin(f), c = Math.cos(f); i = { mx: s * -cmd.y - c * cmd.x, mz: c * -cmd.y + s * cmd.x, block: cmd.block, jump: cmd.jump, dash: cmd.dash, aim: f }; }
    if (autoplay && i) { i.mx = Math.sin(clock * 0.7) * 0.6; i.mz = Math.cos(clock * 0.9) * 0.6; i.block = hot && (sim.dist(p) - 1) / sim.ball.speed < 0.18; }
    advance(sdt, i);
  } else if (sdt) advance(sdt, null);
  events(); if (panel === 'visual') { const p = sim.people[0]; p.pose = 0.16; p.swing = 0; p.vx = p.vz = 0; if (p.y > 0) { p.y = 0; p.ground = true; } }
  if (game) { hud(false); if (endAt && clock > endAt) finish(); }
  const vis = panel === 'visual' ? dt : sdt; people.forEach((q, i) => { const p = sim.people[i]; q.update(p, vis, clock); const d = drop[i]; d.position.x = p.x; d.position.z = p.z; d.scale.setScalar(Math.max(0.01, 1.1 - p.y * 0.13) * (p.alive ? 1 : 0.01)); });
  if (panel === 'visual') people.forEach((q, i) => { if (i) q.root.visible = false; });
  if (game) { follow(dt, cmd); clear(); } else menuCam(dt);
  const d = danger(clock); ball.update(sim.ball, d.hot || (!game && sim.ball.on && sim.ball.target === 0), sdt || 0.0001, cam, clock); if (panel === 'visual') ball.mesh.visible = ball.glow.visible = ball.trail.visible = ball.shadow.visible = mark.visible = false;
  sparks.update(dt); flash.update(dt, cam); world.update(clock); snd.beat(sim.ball.speed, !game || !!panel);
  if (draw) gl.render(scene, cam);
}
function advance(dt, i) { while (dt > 1e-6 && sim) { const h = Math.min(dt, 1 / 60); sim.step(h, i); dt -= h; if (i) i = { ...i, block: false, jump: false, dash: false }; } }

window.bordas = v => { const [l, r] = v.split('|').map(Number), s = document.documentElement.style; s.setProperty('--ie', l + 20 + 'px'); s.setProperty('--id', r + 20 + 'px'); };
if (N && N.bordas) window.bordas(N.bordas());
if (store.q > 0) store.q--; // a cada abertura tenta um pouco mais de nitidez
apply(); toMenu(); fit(); requestAnimationFrame(frame); if (N && N.pronto) N.pronto();
// usado só pelos testes automáticos
window.__teste = { get sim() { return sim; }, get frames() { return frames; }, get panel() { return panel; }, get focus() { return focus && focus.textContent.trim(); }, get quality() { return quality; }, get camera() { return view3.yaw; }, som: snd.setSound, toca: snd.play, store, input, tick, gl, piloto: v => { autoplay = v; }, info: () => gl.info.render };
