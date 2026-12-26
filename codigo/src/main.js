import * as T from 'three';
import { Sim, LEVELS, REACH, angle, R } from './sim.js';
import { Online } from './online.js';
import { ESTILOS, TIPOS, FALTA } from './estilos.js';
import { makeWorld, loadImages, QUEDA, fura, lume, noite } from './world.js';
import { capricho } from './pano.js';
import { Passeio, MODO, NASCE, VIVO, RENASCE } from './passeio.js';
import { depois } from './depois.js';
import { Covas, camera as filme, breu } from './cova.js';
import { clube } from './clube.js';
import { dono as poderes } from './dono.js';
import * as real from './people.js';
import { Ball, Sparks, ring, Flash } from './ball.js';
import { Golpes } from './efeitos.js';
import { Morte } from './morte.js';
import { roupeiro } from './roupeiro.js';
import { sons } from './sons.js';
import { aprende, traduz, faltam, LINGUAS } from './idioma.js';
import { Input, vibrate } from './input.js';
import { Layout, PECAS } from './tela.js';
import { Voz } from './voz.js';
import { mostra } from './novas.js';
import * as snd from './sound.js';

(async () => {
const $ = s => document.querySelector(s), N = window.Nativo, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const VERSAO = N && N.versao ? N.versao() : 'web';

// ---------- o que fica guardado no aparelho
const store = Object.assign({ best: 0, bestArena: 0, wins: 0, top: 0, learned: 0, bots: 3, level: 'facil', music: true, sound: true, vibra: 'tudo', cps: false, fps: false, assist: true, jojo: 2, nome: '', on: { v: 0, d: 0, m: 0 }, mortos: 0, mostraPlacar: true, botsOn: true, toca: false, ouve: true, vozvol: 3, micJa: false, visto: '', meuSom: false, somTodos: false, sens: 3, gfx: 'auto', q: 0, estilo: 'selva', arma: { tipo: 'escudo', escudo: 0, espada: 0, fogo: 0 }, cor: 0, skin: 0, idioma: 'auto' }, (() => { try { return JSON.parse(localStorage.getItem('natampa')) || {}; } catch { return {}; } })());
// quem vem das versões antigas continua com o que tinha escolhido e liberado
if (store.lid) { store.arma.escudo = Math.max(0, ['panela', 'calota', 'pandeiro', 'bueiro', 'vinil'].indexOf(store.lid)); store.q = 0; store.learned = 0; delete store.lid; }
if (store.shield) { store.arma.escudo = Math.max(0, ['madeira', 'bronze', 'pedra', 'jade', 'ouro'].indexOf(store.shield)); delete store.shield; }
if (store.shirt2) { store.cor = Math.max(0, ESTILOS.selva.camisas.indexOf(store.shirt2)); delete store.shirt2; }
if (store.shake !== undefined) { if (!store.shake) store.vibra = 'nada'; delete store.shake; } if (!ESTILOS[store.estilo]) { store.estilo = 'selva'; store.q = 0; } // o estilo Laje saiu na 4.0
 for (const t of TIPOS) if (!(FALTA[t][store.arma[t]] <= store.top)) store.arma[t] = 0;
if (!(Number.isInteger(store.skin) && store.skin >= 0 && store.skin < real.QUANTOS)) store.skin = 0; if (store.idioma !== 'auto' && !LINGUAS[store.idioma]) store.idioma = 'auto'; traduz(store.idioma); // o idioma do celular, a não ser que a pessoa tenha escolhido outro
{ const m = /^Jogador (\d+)$/.exec(store.nome); if (m) store.nome = 'Player ' + m[1]; } // o apelido automático acompanha o idioma
const E = ESTILOS[store.estilo], Person = real.Person, HOT = E.quente, COOL = E.frio, SOL = E.sol, minha = () => ({ tipo: store.arma.tipo, mod: store.arma[store.arma.tipo] }); snd.estilo(E.id);
const save = () => { try { localStorage.setItem('natampa', JSON.stringify(store)); } catch { /* sem espaço: segue sem guardar */ } };

// ---------- abertura: enquanto as imagens abrem, a barra anda
const DADOS = window.DADOS || {}, NOMES = Object.keys(DADOS).filter(k => DADOS[k].startsWith('data:')); let feitas = 0;
await loadImages(NOMES, () => { $('#carga u').style.width = Math.round(++feitas / (NOMES.length + 2) * 100) + '%'; });
real.loadPeople(E); await new Promise(ok => setTimeout(ok, 30));

// ---------- desenho
// primeira vez: começa por um palpite pela memória e pelos núcleos; depois, uma vez por dia, tenta um degrau acima (da outra vez o celular podia só estar quente)
if (store.gfx === 'auto') { const d = new Date().toDateString(), m = navigator.deviceMemory || 4, n = navigator.hardwareConcurrency || 8; if (store.qv !== 6) { store.qv = 6; store.q = m <= 2 ? 4 : m <= 3 || n <= 4 ? 3 : m <= 4 ? 2 : 0; } else if (store.qDia !== d) { if (store.q > 0) store.q--; if (store.qe > 0) store.qe--; } store.qDia = d; save(); }
const gigante = (() => { const s = atob(DADOS.gigante), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; })(); // a mão do céu e o bicho da névoa: só viram malha se aparecerem
const canvas = $('#tela');
const gl = new T.WebGLRenderer({ canvas, antialias: store.gfx === 'alto' || store.gfx === 'auto' && store.q < 3, powerPreference: 'high-performance' });
gl.shadowMap.type = T.PCFShadowMap; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = E.exposicao;
const scene = E.cena = new T.Scene(), cam = new T.PerspectiveCamera(54, 2, 0.1, 600), world = makeWorld(scene, gl, E); window.DADOS = null; // os arquivos já viraram imagem e malha: solta a memória
const sun = new T.DirectionalLight(...E.luzSol), hemi = new T.HemisphereLight(...E.luzCeu); sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 4, far: 70 }); sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2; scene.add(sun, sun.target, hemi);
if (world.cubo) { const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromCubemap(world.cubo.texture).texture; scene.environmentIntensity = E.ambiente; pm.dispose(); }
// só as sombras de quem se mexe: as da mata já estão pintadas no chão
const veu = new T.Mesh(new T.CircleGeometry(R + 2, 48).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: E.veu ? E.veu[0] : 0, color: E.veu ? E.veu[1] : '#000000' })); veu.position.y = 0.03; veu.receiveShadow = true; veu.renderOrder = 3; scene.add(veu);
const ball = new Ball(scene, E), sparks = new Sparks(scene, ball.fumo), dust = new Sparks(scene, ball.fumo, { n: 60, size: 0.75, add: false, grav: -0.5, fade: 1.5, drag: 2.6 }), flash = new Flash(scene), golpes = new Golpes(scene, E, { dust, flash }), morte = new Morte({ scene, E, dust, snd, pinta: () => store.gfx === 'baixo' ? 4 : quality });
const add = !E.cheio, reach = ring(scene, 0.07, { thick: 0.022, fill: 0.05, add }), aprox = ring(scene, 0.075, { thick: 0.03, add }), mark = ring(scene, 0.065, { thick: 0.10, fill: 0.25, add }), drop = [], BRANCO = E.aro;
const dropMat = new T.MeshBasicMaterial({ map: ball.fumo, color: '#000000', transparent: true, opacity: 0.55, depthWrite: false }), dropMatFora = dropMat.clone(), dropGeo = new T.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2);
// quanto sol bate em cada ponto do campo: quem entra na sombra da copa escurece junto
const luzArena = !world.imagemChao ? () => 1 : (() => { const c = document.createElement('canvas'); c.width = c.height = 92; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(world.imagemChao, 0, 0, 92, 92); const d = g.getImageData(0, 0, 92, 92).data; return (x, z) => { const i = clamp(Math.floor(x + 46), 0, 91), j = clamp(Math.floor(z + 46), 0, 91), v = d[(j * 92 + i) * 4] / 255; return clamp((v * v * 4 - 0.45) / 2.0, 0, 1); }; })(), luz = (x, z) => world.mata && Math.max(Math.abs(x), Math.abs(z)) > 40 ? clamp((world.mata.terreno.luz(x, z)[1] - 0.45) / 2.0, 0, 1) : luzArena(x, z);

// pontos na tela, sombra, capim, folhas de enfeite, chão nítido de lado, detalhe do chão, capricho dos panos (0 é o melhor)
const STEPS = [[1.6, 1, 1, 1, 6, 1, 0], [1.3, 1, 1, 1, 4, 1, 0], [1.1, 1, 1, 0, 3, 0, 1], [0.95, 0, 1, 0, 2, 0, 1], [0.8, 0, 0, 0, 2, 0, 2], [0.62, 0, 0, 0, 1, 0, 2]];
let quality = 0, naMata = false; const folga = () => store.gfx === 'auto' ? store.qe || 0 : 0; // na mata há mais para pintar: ali os pontos e o alcance do 3D têm ajuste próprio
function fit() {
  const s = store.gfx === 'alto' ? [2, 1, 1, 1, 8, 1, 0] : store.gfx === 'baixo' ? STEPS[4] : STEPS[quality = clamp(store.q, 0, 5)];
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, s[0]) * (naMata ? store.gfx === 'alto' ? 0.95 : 0.88 * 0.88 ** folga() : 1)); gl.setSize(innerWidth, innerHeight, false);
  gl.shadowMap.enabled = sun.castShadow = !!s[1]; veu.visible = !!s[1] && !!E.veu && !naMata; veu.material.needsUpdate = true; world.capim(!!s[2]); world.folhas(!!s[3]); world.nitidez(s[4]); world.chaoFino(!!s[5]); world.grao(!!s[5] && (!naMata || folga() < 3)); capricho.v = s[6];
  { const px = gl.getPixelRatio() * innerHeight / (2 * Math.tan(cam.fov * Math.PI / 360)); sparks.px.value = dust.px.value = px; world.px(px); }
  for (const d of drop) d.visible = !s[1]; dropMat.visible = !s[1];
  cam.aspect = innerWidth / innerHeight; view();
}
function view() { world.menu(state === 'menu'); const f = state === 'menu' ? 46 : 54; if (cam.fov !== f) { cam.fov = f; if (frames) fit(); } if (panel === 'visual') cam.setViewOffset(innerWidth, innerHeight, -$('#visual').getBoundingClientRect().right / 2, 0, innerWidth, innerHeight); else if (state === 'menu') cam.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.13, 0, innerWidth, innerHeight); else cam.clearViewOffset(); cam.updateProjectionMatrix(); } // na vitrine, o personagem fica no meio do espaço livre
let slowSum = 0, slowN = 0;
function watch(ms) { // se o aparelho não acompanha, baixa a nitidez sozinho
  if (store.gfx !== 'auto' || ms > 250 || frames < 60) return;
  slowSum += ms; if (++slowN < 50) return;
  const avg = slowSum / slowN; slowSum = slowN = 0;
  if (naMata) { if (avg > 18.4 && folga() < 4) { store.qe = Math.min(4, folga() + (avg > 34 ? 2 : 1)); save(); fit(); } return; }
  if (avg > 18.4 && quality < 5) { store.q = Math.min(5, quality + (avg > 34 ? 2 : 1)); save(); fit(); } // a meta é 60 quadros por segundo
}

// ---------- estado
let state = 'menu', panel = 'menu', sim, people = [], last = 0, clock = 0, slow = 0, olhado = -1, shake = 0, endAt = 0, wasHot = false, autoplay = false, frames = 0, elenco = null;
let ondaA = null; const mundo = () => { const m = world.explora(); return { solido: m.solido, terreno: m.terreno, agua: m.agua, raio: m.beira, beira: true, nuvem: m.nuvem, onda: ondaA, aperto: (x, z) => m.aperto(x, z), copa: (x, z) => m.copa(x, z) }; }, passeio = new Passeio(mundo), extras = new Map(), covas = new Covas(scene, { ruinas: E.id === 'ruinas', terreno: () => world.explora().terreno, fumo: ball.fumo, terra: () => world.terra }); let assiste = false, pular = false; // quem está fora da rodada anda em volta da arena
const view3 = { yaw: 0, pitch: 0.24, x: 0, y: 1.6, z: 0, dist: 6.3 };
const input = new Input();
input.bind($('#area'), $('#base'), $('#pino'), { block: $('#bbloqueio'), jump: $('#bpulo'), dash: $('#bimpulso'), pause: $('#bpausa'), mic: $('#bmic'), olho: $('#bolho') });

/** Quem é a pessoa i: lugar, cor, arma e personagem. No online cada um traz o seu; sem internet, ninguém repete o personagem que você escolheu. */
const visual = (i, L) => !i ? [0, E.camisas[store.cor], minha(), store.skin] : L ? [1 + (L.lugar + 4) % 5, E.camisas[L.cor], L.arma, L.skin >= 0 ? L.skin : undefined] : [i, null, null, i % real.QUANTOS === store.skin ? 0 : i], cria = (i, L) => { const q = new Person(...visual(i, L)); q.vazio = false; q.morte = morte; scene.add(q.root); return q; };
/** Troca o personagem no meio da partida, sem mexer em mais nada. */
function reveste(i, L) { const v = people[i], q = cria(i, L); q.shade = v.shade; people[i] = q; scene.remove(v.root); v.dispose(); }
/** Os corpos de quem caiu ficam na arena até a rodada acabar. Quem sai andando do lado de fora, ou volta para a partida, ganha um corpo novo. */
const corpos = []; function deixaCorpo(i, L) {
  const v = people[i], p = sim.people[i], q = cria(i, L); q.shade = v.shade; people[i] = q; if (!v.boneco) { scene.remove(v.root); v.dispose(); return; } corpos.push({ q: v, t: 0, p: { x: p.x, y: 0, z: p.z, vx: 0, vy: 0, vz: 0, yaw: v.root.rotation.y, alive: false, ground: true, gone: Math.max(1.8, p.gone), block: 0, swing: 0, dash: 0, toques: [] } }); const max = store.gfx === 'baixo' || quality > 3 ? 3 : 10; while (corpos.filter(c => !c.some).length > max) corpos.find(c => !c.some).some = 1e-3; // celular fraco: o mais antigo afunda
}
function tiraCorpos() { for (const c of corpos.splice(0)) { scene.remove(c.q.root); c.q.dispose(); } }
function velorio(dt) { for (let k = corpos.length - 1; k >= 0; k--) { const c = corpos[k]; c.t += dt; if (c.some) { c.some += dt; c.q.root.position.y = -((c.some) ** 1.4) * 0.6; if (c.some > 1.6) { scene.remove(c.q.root); c.q.dispose(); corpos.splice(k, 1); } continue; } if (c.t > 2.6 || dt <= 0) continue; c.p.gone += dt; const lg = Math.hypot(c.p.x - cam.position.x, c.p.z - cam.position.z); c.q.update(c.p, dt, clock, ''); c.q.setShade(c.q.shade); c.q.detalhe(lg); c.q.fisica(c.p, dt, clock, lg); } } // depois que assenta, não gasta mais nada
/** Alguém da sala trocou de roupa ou de arma: aparece na hora, sem esperar a próxima rodada. */
function aparencia() {
  if (!online() || !elenco || !on.sala) return; elenco.forEach((L, i) => { const m = i && !L.bot && on.sala.membros.get(L.net); if (!m || !people[i]) return; if (L.arma.tipo !== m.arma[0] || L.arma.mod !== m.arma[1]) { L.arma = { tipo: m.arma[0], mod: m.arma[1] }; people[i].setArma(L.arma); } if (L.cor !== m.cor) { L.cor = m.cor; people[i].setShirt(E.camisas[m.cor]); } if ((L.skin ?? -1) !== (m.skin ?? -1)) { L.skin = m.skin; reveste(i, L); } });
}
function start(opt) {
  tiraCorpos(); morte.limpa();
  const fico = !!((passeio.eu || dep && dep.escolhendo) && opt.lista && opt.lista[0].fora); if (dep) dep.novo(fico); if (!fico) { passeio.sai('eu'); assiste = false; if (opt.mode !== 'online') covas.limpa(); } for (const [id, q] of extras) { scene.remove(q.root, q.sombra); q.dispose(); extras.delete(id); } if (opt.mode !== 'online') passeio.limpa();
  for (const p of people) { scene.remove(p.root); p.dispose(); } for (const d of drop.splice(0)) scene.remove(d);
  sim = new Sim(opt); sim.solto = !store.assist; elenco = opt.lista || null; // no online cada pessoa vem com apelido, cor e arma
  people = sim.people.map((p, i) => { const q = cria(i, elenco && elenco[i]), d = new T.Mesh(dropGeo, dropMat); d.position.y = 0.04; d.visible = !gl.shadowMap.enabled; scene.add(d); drop.push(d); return q; });
  if (opt.cena) posar(); ball.reset(sim.ball); golpes.limpa(); slow = shake = endAt = 0; olhado = -1; etiquetas(); wasHot = false; input.release();
  const p = sim.people[foco()]; if (opt.lista) for (const L of opt.lista) if (!L.fora) passeio.sai(L.net); if (!fico) Object.assign(view3, { x: p.x, z: p.z, yaw: Math.atan2(-p.x, -p.z), pitch: 0.24 });
}
const online = () => !!sim && sim.mode === 'online', solo = () => online() && !!lastOpt.local, // solo: explorando sem internet, com os bots jogando
   nomeDe = i => elenco && elenco[i] ? elenco[i].nome : real.botName(i), idDe = i => i === 0 ? 'eu' : elenco && elenco[i] ? elenco[i].net : 'bot' + i;
/** Quem a câmera acompanha: você; no online, depois de sair da rodada, quem está com a bola. */
function foco() { if (!online() || (sim.people[0].alive || sim.people[0].retorno || (!sim.people[0].fora && sim.people[0].gone < 1.6))) return 0; const b = sim.ball, k = b.posse >= 0 ? b.posse : b.target; if (olhado > 0 && sim.people[olhado] && sim.people[olhado].alive && clock - trocou < 2.5) return olhado; const q = k > 0 && sim.people[k].alive ? k : sim.people.findIndex((p, i) => i && p.alive); if (q !== olhado) trocou = clock; return olhado = q > 0 ? q : Math.max(0, sim.people.findIndex((p, i) => i && !p.fora)); } let trocou = -9;
/** Quem a câmera acompanha de verdade: você andando do lado de fora, ou alguém da partida. */
const visto = () => passeando() ? passeio.eu : sim.people[foco()], passeando = () => !!passeio.eu && !assiste;
/** Onde está a pessoa i: na arena ou, se saiu da rodada, andando em volta. */
const corpo = i => { const p = sim.people[i]; return p.alive ? p : passeio.de(i ? idDe(i) : 'eu') || p; };
let volta = 0, pedePulo = 0, renasci = 0; const nascendo = () => passeando() && passeio.eu.modo === MODO.nasce, renasce = () => nascendo() && passeio.eu.papel === VIVO;
const dep = depois({ $, scene, cam, gl, E, world, passeio, mundo, snd, store, save, input, v3: view3, dust, sparks, flash, gigante, fumo: ball.fumo, on: { get sala() { return on.sala; } }, say: t => say(t), buzz: (a, b) => buzz(a, b), recado: t => { mudo = [t, clock + 3.2]; }, corpo: i => corpo(i), pessoa: id => { const i = sim.people.findIndex((p, k) => idDe(k) === id); return i >= 0 ? people[i] : extras.get(id) || null; }, idDe: i => idDe(i), nomeDe: i => nomeDe(i), online: () => online(), solo: () => solo(), passeando: () => passeando(), elenco: () => elenco, sim: () => sim, people: () => people, minha: () => minha(), visual: (i, L) => visual(i, L), longe: () => longeDoJogo(), longeDe: (x, z) => longeDe(x, z), balanca: v => { shake = Math.max(shake, v); }, leve: () => store.gfx === 'baixo' || quality > 2, destino: () => window.__teste && window.__teste.destino, sou: () => on.casa ? on.dono : !!store.sou, teclado: () => keyNav, agua: o => { ondaA = (x, z) => o.altura(x, z); }, treme: v => { shake = Math.max(shake, v * 0.8); } }); let mudo = null;
/** Saiu da rodada no online: escolhe entre voltar à vida e sair da cova, do lado de fora. Antes: aparece do lado de fora e pode andar. O botão grande troca entre andar e acompanhar a bola. */
function passeia(dt, cmd) {
  const p = sim.people[0], pode = online() && !p.alive && !p.retorno && (p.fora || p.gone > 1.7); if (!pode) { if (passeio.eu) { passeio.sai('eu'); assiste = false; } if (p.alive && (dep.papel !== null || dep.escolhendo)) dep.novo(false); } else if (!passeio.eu && dep.decide(dt, cmd, !!panel) === null) { passeio.passo(dt); return; } else {
    if (!passeio.eu) { passeio.comeca(p.x, p.z, dep.papel); assiste = pular = false; } const w = passeio.eu, quer = cmd && (cmd.block || cmd.jump || cmd.dash) || pular; pular = false;
    if (w.modo === MODO.nasce) { if (quer && w.nasce > 0.9) w.nasce = Passeio.dura(w); passeio.anda(dt, { mx: 0, mz: 0 }); if (w.modo !== MODO.nasce) { Object.assign(view3, { x: w.x, y: w.y + 1.62, z: w.z, yaw: w.papel === VIVO ? angle(w.yaw + Math.PI) : w.yaw, pitch: 0.16, rec: 1.6 }); if (w.papel === VIVO) w.yaw = view3.yaw; volta = 0.5; } }
    else { if (cmd && cmd.block && !assiste) dep.golpe(); if (cmd && (cmd.olho || cmd.block && assiste)) { assiste = !assiste; snd.play.toque(); if (!assiste) { const w = passeio.eu; Object.assign(view3, { x: w.x, y: w.y + 1.62, z: w.z, yaw: Math.atan2(-w.x, -w.z), pitch: 0.16, rec: 5 }); } }
    const s = Math.sin(view3.yaw), c = Math.cos(view3.yaw); passeio.anda(dt, cmd && !assiste ? { mx: s * -cmd.y - c * cmd.x, mz: c * -cmd.y + s * cmd.x, jump: cmd.jump, dash: cmd.dash } : { mx: 0, mz: 0 }); }
  }
  passeio.passo(dt); // quem passeia e não está nesta rodada precisa de um corpo próprio
  if (online()) for (const [id, w] of passeio.gente) { if (id === 'eu' || extras.has(id) || elenco.some(L => L.net === id && !L.fora)) continue; const m = on.sala && on.sala.membros.get(id); if (!m || extras.size > 9) continue; const q = cria(1, { ...m, arma: { tipo: m.arma[0], mod: m.arma[1] } }); q.sombra = new T.Mesh(dropGeo, dropMatFora); scene.add(q.sombra); q.tag = etiquetaDe(m.nome); extras.set(id, q); }
  for (const [id, q] of extras) if (!passeio.de(id)) { scene.remove(q.root, q.sombra); q.dispose(); q.tag.e.remove(); extras.delete(id); }
  if (passeando()) { const m = world.mata; if (m) { const L = [...covas.L.values()].map(q => [q.g.position.x, q.g.position.z, 3.5]); for (const w of passeio.gente.values()) if ((w.papel === VIVO || w.cena) && w.modo === MODO.nasce) L.push([w.x, w.z, 4.6]); const k = L.join(); if (m.kl !== k) { m.kl = k; m.limpo = L; m.ult = null; } } covas.passo(dt, [...passeio.gente].filter(([, w]) => w.modo !== MODO.nasce || w.papel !== VIVO && !w.cena).map(([id, w]) => { const k = elenco ? elenco.findIndex(L => L.net === id) : -1; return [id, w, id === 'eu' ? store.nome : k >= 0 ? nomeDe(k) : on.sala && on.sala.membros.has(id) ? on.sala.membros.get(id).nome : 'Player', luz(w.x, w.z)]; }), (id, k, w) => {
    const eu = id === 'eu', d = eu ? 0 : Math.hypot(w.x - view3.x, w.z - view3.z), v = eu ? 1 : 0.8 / (1 + d * d * 0.012); snd.play.cova(k, v); if (d > 34) return; const forte = { treme: 0.15, mao: 0.30, mao2: 0.26, bate: 0.22, puxa: 0.16, levanta: 0.12, grito: 0.42 }[k];
    if (k !== 'treme' && k !== 'grito') { dust.burst(w.x, w.y + 0.25, w.z, eu ? '#241c15' : E.id === 'ruinas' ? '#6b5236' : '#4f3a24', k === 'mao' ? 16 : 9, 2.6, 0.5, 0.35); } else if (k === 'grito') dust.burst(w.x, w.y + 0.2, w.z, eu ? '#2a221a' : E.poeira, 14, 3.6, 0.1, 0.5);
    if (eu) { shake = Math.max(shake, forte); buzz(k === 'treme' ? 420 : k === 'grito' ? 380 : 110, k === 'treme' ? 70 : k === 'grito' ? 255 : 210); }
  }); }
}
// menu: você e o parceiro olhando a cachoeira
function posar() { const [a, b] = sim.people; Object.assign(a, { x: 0.25, z: -17.6, yaw: 3.0 }); Object.assign(b, { x: 1.95, z: -17.9, yaw: -2.9 }); }
let lastOpt = { mode: 'treino' };
function playGame(opt) { lastOpt = opt; state = 'jogo'; start(opt); show(null); view(); hud(true); snd.unlock(); snd.hush(false); }

// ---------- telas
const tela = new Layout(store, save, input, () => { if (panel === 'layout') { $('#lnome').textContent = PECAS[tela.sel][0]; steps(); } });
const voz = new Voz({ manda: (k, d) => on.fala(k, d), saida: snd.saidaVoz, nivel: snd.nivel, mudou: e => micMudou(e), pode: () => on.temVoz && on.sala.gente.length > 1 });
const panels = ['cofre', 'conta', 'torneio', 'dono', 'pessoa', 'banido', 'menu', 'novas', 'estilo', 'arena', 'online', 'sala', 'visual', 'ajustes', 'som', 'toque', 'voz', 'layout', 'controles', 'pausa', 'final', 'novidade'], ABAS = ['ajustes', 'som', 'toque', 'voz', 'cofre'], PASSOS = ['arena', 'online', 'sala', 'layout', 'torneio', 'dono', ...ABAS];
let focus = null;
function show(name) {
  if (panel === 'cofre' && name !== 'cofre') cl.largaCofre(); panel = name; document.body.classList.toggle('empainel', !!name); for (const p of panels) $('#' + p).hidden = p !== name;
  $('#jogo').hidden = !(state === 'jogo' && !name) && name !== 'layout'; setFocus(null); if (tela.aberto !== (name === 'layout')) tela.abre(name === 'layout'); if (name !== 'sala' && name !== 'torneio' && name !== 'pessoa') salaDe = '';
  if (name && (input.usingPad || keyNav) && (name !== 'sala' || salaDe)) setFocus(first(name)); // na sala de espera nada vem marcado: um A repetido não pode ligar o microfone nem sair
  if (name === 'menu') menuText(); if (PASSOS.includes(name)) steps(); if (name === 'online' || name === 'sala') telaOnline(); if (name === 'torneio') cl.telaTorneio(); if (name === 'cofre') cl.abreCofre(); if (name === 'dono') { cl.telaDono(); po.telaRegra(); } if (name === 'pessoa') cl.telaPessoa(); if (name === 'conta') cl.telaConta(); cl.telaVoto(); if (name === 'som') telaSom(); if (name === 'pausa') { steps(); som.tela(); po.tela(); $('#bdenovo').hidden = online(); $('#bgente').hidden = !online() || solo(); $('#bchave').hidden = !on.tor; $('#bsair').textContent = online() && !solo() ? 'Leave room' : 'Quit to menu'; $('#pausa h2').textContent = online() && !solo() ? 'Online' : 'Paused'; } if (name === 'novas') novas(); if (name === 'visual') { if (!vitrine) { vitrine = true; roupa.abre(); } } else if (vitrine) { vitrine = false; roupa.solta(); if (state === 'jogo') view(); } if (state === 'menu' || name === 'visual') view(); if (name === 'estilo') styles();
  if (name) input.release();
}
let keyNav = false, salaDe = '', vitrine = false;
const buttons = name => [...document.querySelectorAll(`#${name} button, #${name} input`)].filter(b => !b.disabled && !b.hidden && b.offsetParent !== null || b.closest('.painel') && b.getClientRects().length);
const first = name => { const f = [...document.querySelectorAll(`#${name} [data-foco]`)].find(b => !b.disabled && b.getClientRects().length); return f ? f : buttons(name).find(b => b.tagName !== 'INPUT'); };
function setFocus(b) { if (focus) focus.classList.remove('foco'); focus = b; if (b) { b.classList.add('foco'); b.scrollIntoView({ block: 'nearest' }); } }
function moveFocus(dx, dy) {
  if (!panel) return; const all = buttons(panel); if (!focus || !all.includes(focus)) { setFocus(first(panel)); return; }
  const a = focus.getBoundingClientRect(), ax = dy && focus.tagName === 'INPUT' ? a.x - innerWidth : a.x + a.width / 2, // do campo de texto, desce para o primeiro botão
    ay = a.y + a.height / 2; let best = null;
  for (const folga of panel === 'menu' ? [40] : [40, 9999]) { // primeiro quem está na mesma coluna; nas placas, vale quem estiver mais perto
    let v = 1e9; for (const b of all) if (b !== focus) {
      const r = b.getBoundingClientRect(), x = clamp(ax, r.left, r.right) - ax, y = r.y + r.height / 2 - ay, along = dx ? (r.x + r.width / 2 - ax) * dx : y * dy, side = dx ? Math.abs(y) : Math.abs(x);
      const linha = dy && panel !== 'menu'; if (linha ? along > 4 : along > 4 && (dx ? side < Math.max(a.height, r.height) * (panel === 'menu' ? 2.6 : 0.6) : side < folga)) { const s = linha ? along * 10 + side : along + side * 2; if (s < v) { v = s; best = b; } }
    }
    if (best) break;
  }
  if (best) { setFocus(best); snd.play.toque(); }
}
const cl = { telaVoto() {} }; // as telas da conta e do torneio entram aqui quando o online estiver pronto
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
function menuText() {
  $('#recTreino').textContent = store.best ? 'Best: ' + plural(store.best, 'block', 'blocks') : 'With a partner';
  $('#recEstilo').textContent = E.nome; { const o = store.on; $('#recOnline').textContent = o.v + o.d ? plural(o.v, 'win', 'wins') : 'Against real people'; }
  $('#recArena').textContent = store.wins ? plural(store.wins, 'win', 'wins') : 'Everyone for themselves'; $('#bnovas').classList.toggle('pinta', store.visto !== VERSAO);
}
const YES = v => v ? 'Yes' : 'No', LIGA = v => v ? 'On' : 'Off', cem = v => Math.round(v * 100) + '%';
const OPT = {
  bots: { text: v => v, move: d => { store.bots = clamp(store.bots + d, 1, 5); } },
  level: { text: v => LEVELS[v].name, move: d => { const k = Object.keys(LEVELS); store.level = k[clamp(k.indexOf(store.level) + d, 0, 2)]; } },
  music: { text: LIGA, flip: 1 }, sound: { text: LIGA, flip: 1 }, vibra: { text: v => ({ tudo: 'Phone and controller', celular: 'Phone only', controle: 'Controller only', nada: 'Off' })[v], move: d => { const k = ['nada', 'controle', 'celular', 'tudo']; store.vibra = k[clamp(k.indexOf(store.vibra) + d, 0, 3)]; } }, cps: { text: v => v ? 'Show' : 'Hide', flip: 1 }, fps: { text: v => v ? 'Show' : 'Hide', flip: 1 }, mostraPlacar: { text: YES, flip: 1 }, botsOn: { text: YES, flip: 1 }, toca: { text: LIGA, flip: 1 }, ouve: { text: YES, flip: 1 }, micJa: { text: YES, flip: 1 }, vozvol: { text: v => v, move: d => { store.vozvol = clamp(store.vozvol + d, 1, 5); } },
  btam: { text: () => cem(store.tela.s), move: d => { store.tela.s = clamp(Math.round((store.tela.s + d * 0.1) * 10) / 10, 0.6, 1.3); } }, btra: { text: () => cem(1 - store.tela.o), move: d => { store.tela.o = clamp(Math.round((store.tela.o - d * 0.1) * 10) / 10, 0.1, 1); } },
  ltam: { text: () => cem(tela.peca(tela.sel).s || 1), move: d => tela.tamanho(d) }, ltra: { text: () => { const o = tela.peca(tela.sel).o; return cem(1 - (o === undefined ? 1 : o)); }, move: d => tela.transp(d) },
  meuSom: { text: v => v ? 'Mine' : 'Game sound', flip: 1 }, somTodos: { text: YES, flip: 1 }, assist: { text: YES, flip: 1 }, jojo: { text: v => ['Off', 'No voice', 'On'][v], move: d => { store.jojo = clamp(store.jojo + d, 0, 2); } },
  sens: { text: v => v, move: d => { store.sens = clamp(store.sens + d, 1, 5); } },
  idioma: { text: v => v === 'auto' ? 'Same as phone' : LINGUAS[v], move: d => { const k = ['auto', ...Object.keys(LINGUAS)]; store.idioma = k[(k.indexOf(store.idioma) + d + k.length) % k.length]; traduz(store.idioma); } },
  gfx: { text: v => ({ auto: 'Automatic', baixo: 'Light', alto: 'Beautiful' })[v], move: d => { const k = ['baixo', 'auto', 'alto']; store.gfx = k[clamp(k.indexOf(store.gfx) + d, 0, 2)]; store.q = 0; fit(); } },
};
function steps() {
  for (const el of document.querySelectorAll('[data-passo]')) el.querySelector('b').textContent = OPT[el.dataset.passo].text(store[el.dataset.passo]);
  $('#regra').textContent = store.bots === 1 ? 'Three lives each. Lose them all and you are out.' : 'Two lives each. Last one standing wins.';
  $('#ntoca').textContent = store.toca ? 'Touch anywhere except the joystick side to block. The buttons still work.' : 'Turn it on to block by touching anywhere except the joystick side.';
}
for (const el of document.querySelectorAll('[data-passo]')) { const k = el.dataset.passo, [a, b] = el.querySelectorAll('button'), go = d => { OPT[k].flip ? store[k] = !store[k] : OPT[k].move(d); save(); steps(); apply(); if (k === 'assist') sim.solto = !store.assist; if (k === 'vibra') buzz(180, 255); if (k === 'mostraPlacar' || k === 'botsOn') on.atualiza(); if (k === 'btam' || k === 'btra') tela.aplica(); if (k === 'botsOn') telaOnline(); if (k === 'meuSom' || k === 'somTodos') telaSom(k); }; a.onclick = () => go(-1); b.onclick = () => go(1); }
function apply() { snd.setSound({ music: store.music, sound: store.sound }); input.sens = 0.5 + store.sens * 0.17; input.toca = store.toca; voz.ouve = store.ouve; snd.volumeVoz([0.35, 0.65, 1, 1.5, 2.2][store.vozvol - 1]); if (!store.ouve) voz.limpa(); }

// ---------- armas e cores
let avisaT = 0; const roupa = roupeiro({ $, E, gl, scene, store, save, snd, aberta: () => panel === 'visual', mudou: k => { if (k === 'cor') people[0].setShirt(E.camisas[store.cor]); else if (k === 'arma') { people[0].setArma(minha()); botao(); } else reveste(0, elenco && elenco[0]); if (online()) { clearTimeout(avisaT); avisaT = setTimeout(() => on.atualiza(), 500); } } }); // no online, os outros veem a troca na hora; meio segundo junta vários toques num recado só
const naVitrine = () => panel === 'visual' && (state === 'menu' || sim.people[0].alive && !passeando()), meuP = {}, frente = (p, dt) => Object.assign(meuP, p, { y: 0, vx: 0, vy: 0, vz: 0, ground: true, block: 0, swing: 0, dash: 0, yaw: roupa.lado(dt, state === 'menu' ? Math.PI : view3.yaw, input.pad) });
/** O botão grande mostra a arma que está na mão. */
function botao() { const b = $('#bbloqueio'); for (const t of TIPOS) b.classList.toggle('com-' + t, store.arma.tipo === t); }
// ---------- escolha do estilo: cada um carrega só os próprios arquivos, por isso o jogo reabre
function styles() { for (const b of document.querySelectorAll('#estilos button')) b.classList.toggle('atual', b.dataset.estilo === store.estilo); }
for (const b of document.querySelectorAll('#estilos button')) b.onclick = () => {
  snd.unlock(); snd.play.toque(); store.viu = 1; const id = b.dataset.estilo; if (id === store.estilo) { save(); GO.menu(); return; }
  store.estilo = id; save(); $('#carga').classList.remove('foi'); $('#carga u').style.width = '0'; $('#carga').dataset.para = id; window.name = 'natampa:' + JSON.stringify(store); setTimeout(() => { try { gl.forceContextLoss(); } catch { /* segue */ } N && N.reabrir ? N.reabrir() : location.reload(); }, 60);
};
let updating = false, newText = '';

const GO = {
  treino: () => playGame({ mode: 'treino' }), arena: () => show('arena'), jogarArena: () => playGame({ mode: 'arena', bots: store.bots, level: store.level }), visual: () => show('visual'), fechaVisual: () => show(state === 'jogo' ? 'pausa' : 'menu'), estilo: () => show('estilo'), ajustes: () => show('ajustes'), controles: () => show('controles'), novas: () => show('novas'), toque: () => show('toque'), voz: () => show('voz'), layout: () => abreLayout(), fechaLayout: () => { save(); show('toque'); }, proximo: () => tela.proximo(), zeraUm: () => tela.zera(false), zeraLayout: () => { tela.zera(true); steps(); say('Layout reset'); }, mic: () => micro(), gente: () => { salaDe = 'pausa'; show('sala'); },  voltaSala: () => show('pausa'),
  voltarAjustes: () => show(state === 'jogo' ? 'pausa' : 'menu'), menu: () => { if (!store.viu) { store.viu = 1; save(); } toMenu(); }, continuar: () => { show(null); snd.hush(false); last = 0; }, sairJogo: () => { if (online() && !solo() || on.dentro) saiSala(); toMenu(); }, online: () => { show('online'); on.abre(); }, entrar: () => { gravaApelido(); on.entra(); }, tentar: () => on.abre(), sairSala: () => { saiSala(); toMenu(); }, fechaOnline: () => { gravaApelido(); if (!on.dentro) saiSala(); show('menu'); }, som: () => show('som'), cofre: () => show('cofre'), depois: () => show('menu'), atualizarJa: () => { show('menu'); $('#batualizar').onclick(); }, denovo: () => { snd.hush(false); playGame(lastOpt); }, explorar: () => { const de = lastOpt.level || store.level, bots = Array.from({ length: 4 }, (_, i) => ({ net: 'bot' + i, bot: true, nome: real.botName(i + 1), cor: (store.cor + i + 1) % E.camisas.length, arma: { tipo: TIPOS[i % 3], mod: i % 3 }, lugar: i + 1 })); playGame({ mode: 'online', local: true, level: de, lista: [{ net: store.eu, fora: true, lugar: 0, nome: store.nome, cor: store.cor, arma: minha() }, ...bots] }); },
};
const BACK = { novas: 'menu', toque: 'voltarAjustes', voz: 'voltarAjustes', layout: 'fechaLayout', estilo: 'menu', arena: 'menu', visual: 'fechaVisual', online: 'fechaOnline', sala: 'sairSala', som: 'voltarAjustes', novidade: 'depois', ajustes: 'voltarAjustes', controles: 'ajustes', pausa: 'continuar', final: 'menu' };
for (const b of document.querySelectorAll('[data-vai]')) b.onclick = () => { snd.unlock(); snd.play.toque(); GO[b.dataset.vai](); };
function toMenu() { snd.hush(false); if (state !== 'menu' || !sim) { state = 'menu'; start({ mode: 'treino', cena: true }); } else posar(); show('menu'); view(); }
function pause() { if (state === 'jogo' && !panel) { show('pausa'); if (!online() || solo()) snd.hush(true); } }
// chamadas pelo Android
let saiu = 0; window.pausar = () => { voz.pausa(); if (online() && !solo() || on.dentro) { input.release(); if (!saiu) saiu = Date.now(); } else pause(); snd.hush(true); };
window.retomar = () => { last = 0; if (saiu && !document.hidden) { const f = Date.now() - saiu; saiu = 0; if (f > 6000) on.volta(); } if (!document.hidden) voz.retoma(); if (!updating) aviso(newText ? 'nova' : 'parado', newText); if (panel !== 'pausa') snd.hush(false); };
window.voltar = () => { if (panel === 'banido') return false; if (state === 'jogo' && !panel) { pause(); return true; } if (panel === 'sala' && salaDe) { show('pausa'); return true; } if (BACK[panel]) { GO[BACK[panel]](); return true; } return false; };
// botão de atualizar: sempre à vista no menu
let viuNova = false, publicada = null;
function telaNova(v, L, de) { $('#ntitulo').textContent = 'Update available'; $('#ntexto').textContent = de === 'online' ? `You need version ${v} to play online. Everything else keeps working without updating.` : `Version ${v} is ready to download.`; const u = $('#nlista'); u.innerHTML = ''; for (const x of L) { const li = document.createElement('li'); li.textContent = x; u.append(li); } u.scrollTop = 0; show('novidade'); }
/** Avisos do Android. nova: texto de versao.json; conferida: resposta para o online; baixando, fim: andamento. */
function aviso(kind, text) {
  if (kind === 'conferida') { if (on.espera) on.espera(text); return; }
  if (kind === 'nova' && text[0] === '{') { try { publicada = JSON.parse(text); } catch { return; } aprende(publicada.textos); text = 'Update to ' + publicada.versao; if (!viuNova && state === 'menu' && panel === 'menu') { viuNova = true; telaNova(publicada.versao, resumo(publicada), 'menu'); } }
  const b = $('#batualizar'), v = VERSAO === 'web' ? '' : 'Version ' + VERSAO; updating = kind === 'baixando'; if (kind === 'nova') newText = text; b.classList.toggle('nova', kind === 'nova'); b.classList.toggle('gira', updating); b.querySelector('span').textContent = kind === 'nova' ? text : 'Update'; $('#nversao').textContent = kind === 'nova' || kind === 'parado' ? v : text;
}
const resumo = p => { const n = p.notas || {}, L = [...(n.add || []), ...(n.fix || [])].slice(0, 12).map(x => String(x).slice(0, 220)); return L.length ? L : p.novidades ? [String(p.novidades).slice(0, 400)] : []; };
function novas() { store.visto = VERSAO; save(); $('#bnovasat').hidden = !publicada; mostra($('#notas'), VERSAO, publicada, !!store.srv); }
window.novidade = aviso;
$('#batualizar').onclick = () => { snd.unlock(); snd.play.toque(); if (updating) return; if (N && N.atualizar) N.atualizar(); else $('#nversao').textContent = 'Works in the installed app.'; };
document.addEventListener('visibilitychange', () => { document.hidden ? window.pausar() : window.retomar(); });
addEventListener('pointerdown', () => { keyNav = false; input.usingPad = false; setFocus(null); snd.unlock(); }, true);
addEventListener('contextmenu', e => e.preventDefault()); addEventListener('resize', fit);

// ---------- painel do jogo
const shown = {}; const put = (k, el, v) => { if (shown[k] !== v) { shown[k] = v; el.textContent = v; return true; } };
function hud(reset) {
  const p = sim.people[0], arena = sim.mode !== 'treino';
  if (reset) {
    for (const k in shown) delete shown[k];
    $('#vivos').innerHTML = ''; $('#dica').hidden = true;
    if (arena) for (const q of sim.people.slice(1).filter(q => !q.fora)) { const s = document.createElement('span'); s.style.setProperty('--c', people[q.id].color); $('#vivos').append(s); }
  }
  if (put('n', $('#pontos'), String(arena ? sim.hits : p.blocks)) && !reset) { const b = $('#pontos'); b.classList.remove('bate'); void b.offsetWidth; b.classList.add('bate'); }
  put('l', $('#legenda'), (arena ? sim.hits : p.blocks) === 1 ? 'block' : 'blocks'); put('k', $('#kmh'), Math.round(sim.ball.speed * 3.6) + ' km/h');
  { const m = $('#mortos'), v = online() && !solo(); if (shown.mv !== v) { shown.mv = v; m.hidden = !v; } if (v && put('m', m.querySelector('b'), plural(store.mortos || 0, 'bot', 'bots')) && !reset) { m.classList.remove('bate'); void m.offsetWidth; m.classList.add('bate'); } }
  if (shown.vm !== p.max) { shown.vm = p.max; shown.v = -1; $('#vidas').innerHTML = '<svg viewBox="0 0 48 48"><path d="M24 3 6 9v14c0 11 7.500 18.500 18 22 10.500-3.500 18-11 18-22V9z"/></svg>'.repeat(p.max > 5 ? 1 : p.max) + (p.max > 5 ? '<b></b>' : ''); }
  if (shown.v !== p.lives) { shown.v = p.lives; if (p.max > 5) $('#vidas b').textContent = Math.max(0, p.lives); else[...$('#vidas').children].forEach((e, i) => e.classList.toggle('foi', i >= p.lives)); }
  if (arena) sim.people.slice(1).filter(q => !q.fora).forEach((q, i) => { const e = $('#vivos').children[i]; if (put('b' + i, e, nomeDe(q.id) + (q.lives > 0 ? ' ' + q.lives : ''))) e.classList.toggle('foi', !q.alive); });
  const pad = input.usingPad; if (shown.pad !== pad) { shown.pad = pad; $('#jogo').classList.toggle('compad', pad); }
  { const c = nascendo() || online() && !passeio.eu && !dep.escolhendo && !sim.people[0].alive && !sim.people[0].retorno && !sim.people[0].fora && sim.people[0].gone > 1.3; if (shown.nas !== c) { shown.nas = c; $('#jogo').classList.toggle('nasce', c); } }
  dep.hud($('#jogo').classList); { const e = passeio.eu ? assiste ? 2 : 1 : 0; if (shown.pas !== e) { shown.pas = e; const j = $('#jogo').classList; j.toggle('passeia', e === 1); j.toggle('assiste', e === 2); $('#bbloqueio').setAttribute('aria-label', e === 1 ? 'Attack' : e ? 'Walk around' : 'Block'); } }
  const w = p.alive && p.block <= 0 && p.rest > 0, w2 = p.alive && p.dashRest > 0; if (shown.w !== w) { shown.w = w; $('#bbloqueio').classList.toggle('espera', w); } if (shown.w2 !== w2) { shown.w2 = w2; $('#bimpulso').classList.toggle('espera', w2); }
}
function say(text) { const a = $('#aviso'); a.textContent = text; a.classList.toggle('longo', text.length > 4); a.classList.remove('sobe'); void a.offsetWidth; a.classList.add('sobe'); }
let dicaT = null; function hint(text) { const d = $('#dica'); if (d.hidden === !!text || (text && dicaT !== text)) { d.hidden = !text; if (text) d.textContent = dicaT = text; } }

const buzz = (ms, f = 200) => { const o = { tudo: 3, celular: 1, controle: 2 }[store.vibra]; if (o) vibrate(ms, f, input.usingPad ? o : o === 2 ? 2 : 1); }; // no toque vibra o celular; com controle, os dois
/** Primeiro os outros aparelhos ficam sabendo, depois os efeitos. */
/** Fora da arena o jogo soa mais longe; enquanto a cova se abre, quase não se ouve. */
/** Uma queda em 200 é especial. No online a conta sai da rodada e do voo da bola: dá o mesmo em todos os aparelhos. */
const RARA = 200, raridade = i => { if (window.__teste && window.__teste.raro) return true; const S = online() && on.sala && on.sala.rod; if (!S) return Math.random() * RARA < 1; let h = (S.r ^ sim.flight * 2654435761) >>> 0; for (const c of String(sim.people[i].net || i)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; h ^= h >>> 15; return (h >>> 0) % RARA === 0; };
const longeDoJogo = () => nascendo() ? 0.07 : passeando() ? 1 / (1 + Math.max(0, Math.hypot(passeio.eu.x, passeio.eu.z) - 24) * 0.05) : 1;
/** O volume de um som que acontece em (x, z): 1 do seu lado, metade a 9 m, um sexto a 20 m, quase nada do outro lado da arena. Quem ouve é quem você está vendo. */
const longeDe = (x, z) => { if (nascendo()) return 0.07; const o = passeando() ? passeio.eu : sim.people[foco()]; const v = o ? 1 / (1 + ((x - o.x) ** 2 + (z - o.z) ** 2) / 80) : 1; return v >= 0 ? v : 0; }, volumeDe = i => { const p = sim.people[i]; return i === 0 && !passeando() ? 1 : p ? longeDe(p.x, p.z) : 1; };
function events() {
  const game = state === 'jogo', me = game ? 0 : -1;
  for (const e of sim.events) {
    if (e.type === 'rebate' || e.type === 'lance') {
      const mine = e.who === me, w = sim.people[e.who], fx = e.x, fz = e.z, fy = e.y;
      const q = people[e.who], tipo = q.arma.tipo; q.vazio = false; q.acerta();
      sparks.burst(fx, fy, fz, E.faisca[mine ? 0 : 1], mine ? 26 : 12, mine ? 9 : 6); flash.at(fx, fy, fz, E.brilho[mine ? 0 : 1], mine ? 1.9 : 1.2); dust.burst(w.x, 0.15, w.z, E.poeira, mine ? 7 : 4, 2.4, 0.15, 0.4);
      if (tipo === 'espada') golpes.corte(w, w.yaw, mine ? CORTE : COOL, mine); else if (tipo === 'fogo') tiros.push({ who: e.who, x: e.x, y: e.y, z: e.z, mine });
      dep.rebateu(e); ball.impacto(); if (game) snd.play.golpe(tipo, w.blocks, mine ? 1 : 0.9 * volumeDe(e.who), idDe(e.who));
      if (mine) { shake = Math.max(shake, tipo === 'fogo' ? 0.26 : 0.13); buzz(tipo === 'fogo' ? 75 : 55, tipo === 'fogo' ? 255 : 220); if (e.type === 'lance') continue; if (store.learned < 3) { store.learned++; save(); } best(w.blocks); }
    } else if (e.type === 'acerto') {
      sparks.burst(e.x, e.y, e.z, '#ff5a3c', 40, 10); flash.at(e.x, e.y, e.z, '#ff4a2a', 2.8); people[e.who].hurt(); if (game) morte.acerta(e, sim.people[e.who], people[e.who], sim.ball, e.who === me, nascendo() ? 0 : e.who === me ? 1 : 0.9 * volumeDe(e.who), e.lives <= 0 && raridade(e.who)); if (game && e.lives <= 0 && sim.mode !== 'treino' && !sim.people[e.who].retorno) dep.anuncia(e, sim); dust.burst(sim.people[e.who].x, 0.2, sim.people[e.who].z, E.poeira, 14, 3.4, 0.25, 0.5);
      if (game && e.who > 0 && e.de === 0 && e.lives <= 0 && online() && !solo() && sim.people[e.who].bot) matou();
      if (game) { if (nascendo()) continue; snd.play.tomou(volumeDe(e.who)); if (e.who === me) { shake = 0.55; slow = 0.5; buzz(320, 255); if (e.lives > 0) say(e.lives === 1 ? 'Last life!' : 'Ouch!'); } else if (e.lives <= 0) say(nomeDe(e.who) + (sim.people[e.who].retorno ? ' is down!' : ' is out!')); }
    } else if (!game) continue;
    else if (e.type === 'voltou') { // o dono deixou voltar: aparece de novo no lugar de onde começou, com roupa nova
      const p = sim.people[e.who], v = volumeDe(e.who); passeio.sai(idDe(e.who)); deixaCorpo(e.who, elenco && elenco[e.who]); sparks.burst(p.x, 1.2, p.z, '#ffd070', 60, 9); sparks.burst(p.x, 0.2, p.z, '#fff0c0', 30, 5); flash.at(p.x, 1.6, p.z, '#ffc060', 3.4); dust.burst(p.x, 0.15, p.z, E.poeira, 16, 5, 0.1, 0.6); if (!nascendo()) snd.play.ceu('toque', 0.6 * v);
      if (e.who === me) { renasci = 0.45; pedePulo = slow = 0; Object.assign(view3, { x: p.x, y: 1.62, z: p.z, yaw: Math.atan2(-p.x, -p.z), pitch: 0.24 }); say('You are back!'); buzz(300, 255); }
    }
    else if (e.type === 'posse') { ball.reset(sim.ball); if (e.who === me) { say('Your ball!'); snd.play.conta(true); buzz(60, 180); } else if (!nascendo()) snd.play.conta(false, volumeDe(e.who)); }
    else if (e.type === 'saque') { ball.impacto(); if (!nascendo()) snd.play.impulso(volumeDe(e.who)); }
    else if (e.type === 'saiu') say(nomeDe(e.who) + ' left the room');
    else if (e.type === 'bloqueio') { const q = people[e.who]; q.vazio = q.arma.tipo === 'fogo'; if (e.who === me) snd.play.prepara(q.arma.tipo); }
    else if (e.type === 'pulo') { const p = sim.people[e.who]; dust.burst(p.x, 0.08, p.z, E.poeira, e.who === me ? 6 : 3, 2.0, 0.10, 0.30); if (e.who === me) snd.play.pulo(); }
    else if (e.type === 'impulso' && e.who === me) { snd.play.impulso(); const p = sim.people[0]; dust.burst(p.x, 0.15, p.z, E.poeira, 9, 3, 0.2, 0.3); }
    else if (e.type === 'pouso') { const p = sim.people[e.who], eu = e.who === me; dust.burst(p.x, 0.1, p.z, E.poeira, eu ? 11 : 6, eu ? 3.0 : 2.2, 0.12, 0.38); if (eu && p.alive) { view3.y -= 0.11; snd.play.explora('chao', 0.55); buzz(18, 70); } }
    else if (e.type === 'fim' && (!online() || solo())) { endAt = clock + (solo() ? 4 : 1.5); }
  }
  if (online() && on.sala) on.sala.conta_eventos(sim.events); sim.events.length = 0;
}
/** Você derrubou um bot no online: a conta fica guardada no celular e aparece na tela. */
function matou() { store.mortos = (store.mortos || 0) + 1; save(); }
let news = []; const tiros = [], boca = new T.Vector3(), alvo = new T.Vector3(), rumo = new T.Vector3(), CORTE = E.id === 'ruinas' ? new T.Color(1.0, 0.62, 0.22) : new T.Color(1.0, 0.72, 0.36);
/** Depois que os corpos se mexeram: o fogo sai mesmo da boca do cano. Quem apertou e não acertou nada atira no vazio. */
function disparos(game) {
  sim.people.forEach((p, i) => { const q = people[i]; if (q.vazio && p.alive && p.block <= 0) { q.vazio = false; q.acerta(); tiros.push({ who: i, seco: 1, mine: game && !i }); if (game && !i) snd.play.tiro(0.45); } });
  for (const t of tiros.splice(0)) { const p = sim.people[t.who], q = people[t.who]; q.ponta(boca); if (t.seco) rumo.set(Math.sin(p.yaw), 0.05, Math.cos(p.yaw)); else rumo.set(t.x, t.y, t.z).sub(boca).normalize(); golpes.tiro(boca, t.seco ? null : alvo.set(t.x, t.y, t.z), rumo, t.mine && !t.seco); }
}
function best(n) { if (n > store.top) { for (const t of TIPOS) FALTA[t].forEach((need, i) => { if (need > store.top && need <= n) { news.push(E.armas[t][i]); say('New weapon!'); } }); store.top = n; save(); } }
function finish() {
  if (solo()) { endAt = 0; start(lastOpt); return; }
  const o = sim.over, arena = sim.mode === 'arena'; endAt = 0; let title, text;
  if (arena) {
    if (o.win) store.wins++; store.bestArena = Math.max(store.bestArena, o.hits);
    title = o.win ? 'You won!' : `You came ${['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth'][o.place] || 'last'}`; text = o.win ? `You were the last one standing, after ${plural(o.hits, 'block', 'blocks')}.` : `You blocked ${plural(o.blocks, 'time', 'times')}. ${o.place === 2 ? 'Just one more to beat.' : ''}`;
  } else {
    const rec = o.blocks > store.best; if (rec) store.best = o.blocks;
    title = rec ? 'New record!' : 'Practice over'; text = `You blocked ${plural(o.blocks, 'time', 'times')}.${rec ? '' : ` Your best is ${store.best}.`}`;
  }
  if (news.length) text += `\nYou unlocked: ${news.join(', ')}. Switch in Clothes and weapons.`; news = [];
  save(); $('#bexplora').hidden = sim.people[0].alive; $('#ftitulo').textContent = title; $('#ftexto').textContent = text; o.win ? snd.play.venceu() : snd.play.perdeu(); show('final');
}

// ---------- em cima da cabeça: apelido (no online) e toques por segundo (se você quiser ver)
let etiq = []; const ep = new T.Vector3();
function etiquetas() { const box = $('#etiquetas'); box.innerHTML = ''; etiq = sim && sim.mode !== undefined && state === 'jogo' ? sim.people.map((p, i) => { const e = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'); e.append(b, s); if (!i) e.className = 'eu'; if (online() && i) b.textContent = nomeDe(i); box.append(e); return { e, s, v: -1, on: null, x: -9, y: -9 }; }) : []; }
function etiquetaDe(nome) { const e = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'); e.append(b, s); b.textContent = nome; $('#etiquetas').append(e); return { e, s, v: -1, on: null, x: -9, y: -9 }; }
/** Põe uma etiqueta em cima de quem está em p. Devolve se ela aparece. */
function prega(q, p, ver) {
  if (ver) { ep.set(p.x, p.y + 2.12, p.z).project(cam); ver = ep.z < 1 && Math.abs(ep.x) < 1.05 && Math.abs(ep.y) < 1.1; }
  { const c = p.passeia ? p.papel === VIVO ? 'vivo' : 'zumbi' : ''; if (q.pap !== c) { q.pap = c; q.e.classList.toggle('t-vivo', c === 'vivo'); q.e.classList.toggle('t-zumbi', c === 'zumbi'); } }
  if (q.on !== ver) { q.on = ver; q.e.style.opacity = ver ? 1 : 0; } if (!ver) return false; const x = Math.round((ep.x + 1) * innerWidth * 5) / 10, y = Math.round((1 - ep.y) * innerHeight * 5) / 10; if (x !== q.x || y !== q.y) { q.x = x; q.y = y; q.e.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; } return true;
}
function etiqueta(dt) {
  const mostra = store.cps, rede = online(); if (!mostra && !rede) { if (etiq.vis !== false) { etiq.vis = false; $('#etiquetas').hidden = true; } return; } if (etiq.vis !== true) { etiq.vis = true; $('#etiquetas').hidden = false; }
  const longe = passeando() && Math.hypot(passeio.eu.x, passeio.eu.z) > 36; // no meio da mata os nomes de quem joga só atrapalham
  etiq.forEach((q, i) => {
    if (!sim.people[i]) return; const p = corpo(i); if (!prega(q, p, p.alive && people[i].root.visible && !(longe && !p.passeia) && (mostra && !p.passeia || i > 0))) return;
    const v = mostra && !p.passeia ? sim.cps(p) : -2; if (v !== q.v) { q.v = v; q.s.textContent = v < 0 ? '' : v + ' cps'; q.s.className = v > 5 ? 'alto' : ''; }
  }); for (const [id, q] of extras) { const p = passeio.de(id); if (p) prega(q.tag, p, q.root.visible); }
}

// ---------- online
const on = new Online(store, save, {
  mudou: () => { aparencia(); if (cl.cofreMudou) cl.cofreMudou(); if (panel === 'pausa') som.tela(); if (panel === 'online' || panel === 'sala') telaOnline(); if (on.estado === 'caiu') avisoTela('No connection. Trying to get back…'); else if (caiuAntes) avisoTela(''); caiuAntes = on.estado === 'caiu'; if (!on.sala && cl.semVoto) cl.semVoto(); if (on.estado === 'conta' && (panel === 'online' || panel === 'torneio')) { show('conta'); return; } if (panel === 'torneio') cl.telaTorneio(); if (on.emTorneio) return; if (on.estado === 'entrando' && panel !== 'sala') { if (state === 'jogo') return; show('sala'); } else if (on.estado === 'cheia' || on.estado === 'fechado' || on.estado === 'semrede') { if (panel === 'sala') show('online'); } },
  comeca: opt => { const de = salaDe, p = panel && panel !== 'online' && (panel !== 'sala' || de) && (panel !== 'torneio' || de) ? panel : ''; if (p !== 'layout') playGame(opt); else { lastOpt = opt; state = 'jogo'; start(opt); hud(true); $('#jogo').hidden = false; } if (p && p !== 'layout') { salaDe = de; show(p); } som.todos(); aparencia(); return sim; },
  fim: r => { resultado = r; if (r.nova) say(on.sala && on.sala.esperando ? 'Waiting for players' : 'New round!'); else if (r.venci) { say('You won!'); snd.play.venceu(); buzz(400, 255); } else say(r.nome ? r.nome + ' won!' : 'Round over'); setTimeout(() => { if (on.dentro && on.sala && on.sala.fase === 'intervalo' && !panel) show(on.tor ? 'torneio' : 'sala'); }, r.nova ? 700 : 2300); },
  torneio: t => cl.torneio(t), voto: v => cl.votou(v), votoFim: v => cl.votoFim(v), painel: p => cl.painel(p), painelMudou: () => cl.painelMudou(), erro: e => cl.erro(e), banido: t => { if (state === 'jogo' && on.estado === 'banido') toMenu(); cl.banido(t); if (t !== 'total' && panel !== 'online') show('online'); }, criado: c => cl.criado(c), contatoOk: () => cl.contatoOk(), senhaOk: () => cl.senhaOk(), regra: (a, b) => { if (!on.sala || on.tor) return; if (!on.sala.souDono) { const eu = on.sala.eu.id; if (a.vidas !== b.vidas || a.volta !== b.volta || a.ritmo !== b.ritmo) recado('The owner changed the rules. ' + (po.texto(b) || 'Everything is back to normal.'), 5); else if (b.v[eu] && a.v[eu] !== b.v[eu]) recado(`The owner gave you ${b.v[eu]} lives.`, 4); } telaRegra(); }, entrou: () => cl.entrou(), expulso: t => { toMenu(); show('online'); recado(t, 7); },
  aviso: t => say(t), velha: v => { publicada = v; aprende(v.textos); if (panel === 'online') telaNova(v.versao, resumo(v), 'online'); }, som: (id, d) => som.chegou(id, d), bloqueou: q => som.bloqueou(q), voz: (id, k, d) => voz.recebe(id, k, d), foi: q => { som.foi(q.id); voz.esquece(q.id); passeio.sai(q.id); }, passeio: () => passeio.eu && state === 'jogo' ? passeio.corpo() : null, passeioBots: () => state === 'jogo' ? dep.bots() : null, anda: (id, a) => { const k = elenco ? elenco.findIndex(L => L.net === id && !L.fora) : -1; if (k > 0 && sim.people[k].alive) return; passeio.recebe(id, a); },
});
const som = sons({ $, on, store, save, snd, recado: (t, s) => recado(t, s), agora: () => performance.now() / 1000, aberta: () => panel === 'pausa', foco: () => focus, marca: b => setFocus(b) });
let resultado = null, contagem = -1, caiuAntes = false;
function avisoTela(t) { const e = $('#ligacao'); e.hidden = !t; e.textContent = t; }
function gravaApelido() { const i = $('#apelido'); i.value = on.apelido(i.value); i.blur(); }
$('#apelido').addEventListener('change', gravaApelido); $('#apelido').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { gravaApelido(); } });
const linhaP = (m, eu) => { const tr = document.createElement('tr'), td = t => { const d = document.createElement('td'); d.textContent = t; tr.append(d); }; td(m.nome + (eu ? ' (you)' : '')); for (let i = 0; i < 3; i++) td(m.v ? m.v[i] : '–'); const d = document.createElement('td'), b = document.createElement('button'); tr.append(d); if (eu) tr.className = 'eu'; else { const calado = voz.mudos.has(m.id); b.textContent = calado ? 'Unmute' : 'Mute'; b.setAttribute('aria-label', (calado ? 'Unmute ' : 'Mute ') + m.nome); b.className = 'mudo' + (calado ? ' sim' : ''); b.dataset.id = m.id; b.onclick = () => { voz.cala(m.id, !voz.mudos.has(m.id)); telaOnline(); }; d.append(b); if (on.casa && (on.dono || on.casa.voto && !on.tor) && !(on.sala.nomes && (on.sala.nomes.get(m.id) || {}).dono)) { const k = document.createElement('button'); k.className = 'mudo'; k.dataset.id = 'm' + m.id; k.textContent = on.dono ? 'Manage' : 'Vote out'; k.onclick = () => { snd.play.toque(); on.dono ? cl.abrePessoa(m, true) : on.casa.pede({ k: 'votoAbre', id: m.id }); }; d.append(k); } } return tr; };
/** Tela de fora (antes de entrar) e sala de espera entre as rodadas. */
function telaOnline() { telaRegra();
  const S = on.sala, e = on.estado, o = store.on; if (document.activeElement !== $('#apelido')) $('#apelido').value = store.nome; for (const [id, n, um] of [['#ov', o.v, 'win'], ['#od', o.d, 'loss'], ['#om', o.m, 'death']]) { $(id).textContent = n; $(id).nextElementSibling.textContent = n === 1 ? um : um === 'loss' ? 'losses' : um + 's'; }
  const T0 = { conferindo: 'Checking the version…', ligando: 'Looking for the server…', semrede: 'No internet, or the server did not answer. Everything else works offline.', conta: 'You need an account to play online.', banido: 'You are banned from online. You can still play offline.', velha: 'Update the game to join.', cheia: 'The server is full right now. Try again soon.', fechado: on.recado, fora: '' }, porta = e === 'porta', n = on.gente; const C = on.conta; $('#lconta').hidden = !C; $('#lapelido').hidden = !!on.casa; if (C) $('#ceu').textContent = C.nome; $('#btorneio').hidden = !C || !porta; $('#bdono').hidden = !on.dono || !porta;
  $('#snome').textContent = on.nomeServidor || 'Server 1'; $('#sgente').textContent = porta ? n ? `${n} of 8 playing` : store.botsOn ? 'Nobody right now. You start with bots until someone joins' : 'Nobody right now. Without bots, you wait for someone to join' : T0[e] || ''; $('#bentrar').disabled = !porta; $('#bentrar').hidden = e === 'conta' || e === 'banido' || e === 'velha' || e === 'semrede' || e === 'cheia' || e === 'fechado'; $('#btentar').hidden = !(e === 'semrede' || e === 'cheia' || e === 'fechado'); $('#bverat').hidden = e !== 'velha'; if (panel === 'online' && porta && (input.usingPad || keyNav) && (!focus || focus.dataset.vai === 'fechaOnline')) setFocus($('#bentrar'));
  if (panel !== 'sala') return; $('#bvoltasala').hidden = !salaDe; textoMic(); const box = $('#quem'), tinha = focus && focus.dataset.id; box.innerHTML = ''; if (S) for (const m of S.gente.filter(m => m.lugar > 0 || m === S.eu).sort((a, b) => (a.lugar || 1e9) - (b.lugar || 1e9))) box.append(linhaP(m, m === S.eu)); $('#stitulo').textContent = resultado && !resultado.nova ? resultado.venci ? 'You won!' : resultado.nome ? resultado.nome + ' won' : 'Round over' : on.nomeServidor || 'Server 1'; if (tinha) setFocus(box.querySelector(`[data-id="${tinha}"]`) || first('sala')); salaTempo(true);
}
function telaRegra() { const t = on.sala && !on.tor ? po.texto(on.sala.regra) : '', e = $('#sregra'); e.hidden = !t; e.textContent = t ? 'The owner set the rules. ' + t : ''; }
function salaTempo(ja) { const S = on.sala; if (!S) return; const f = Math.ceil(S.falta), entrando = on.estado === 'entrando' && !S.eu.lugar, espera = S.esperando, k = entrando ? -2 : S.fase === 'jogo' ? -3 : espera ? -4 : f; if (k === contagem && !ja) return; contagem = k; $('#squando').textContent = entrando ? 'Joining…' : S.fase === 'jogo' ? 'Round in progress' : S.tor ? espera ? 'Waiting for the next duel' : `Next duel in ${Math.max(1, f)}` : espera ? store.botsOn ? 'Waiting for another player. Someone here turned the bots off.' : 'Waiting for another player. Turn on bots to start now.' : f > 0 ? `Next round in ${f}` : 'Starting…'; }

const duelam = () => { const D = on.sala && on.sala.rod && on.sala.rod.L; return D && D.length > 1 ? `${D[0][2]} vs ${D[1][2]}.` : 'You are out.'; };
Object.assign(cl, clube({ $, on, store, save, N, show: n => show(n), panel: () => panel, steps, say, recado, menu: () => toMenu(), foco: () => focus, marca: b => setFocus(b), primeiro: n => first(n), navega: () => input.usingPad || keyNav, controle: () => input.usingPad, toque: () => { snd.unlock(); snd.play.toque(); }, jogando: () => state === 'jogo', dePausa: () => salaDe === 'pausa' })); Object.assign(GO, cl.GO); Object.assign(BACK, cl.BACK); Object.assign(OPT, cl.OPT); const po = poderes({ $, on, store, save, sim: () => sim, nomeDe: i => i ? nomeDe(i) : store.nome, steps: () => steps(), foco: () => focus, marca: b => setFocus(b), toque: () => { snd.unlock(); snd.play.toque(); }, aberta: () => panel === 'pausa' && online() && !solo() }); Object.assign(OPT, po.OPT); Object.assign(GO, po.GO); GO.torneioVer = () => { salaDe = 'pausa'; show('torneio'); };

// ---------- som do parry gravado por você
const SOM = 'natampa-som', SEMMIC = 'No permission to use the mic. You can allow it in Android settings, under Na Tampa!, Permissions.'; let gravando = 0, gravou = 0; const lido = () => { try { return localStorage.getItem(SOM) || ''; } catch { return ''; } };
on.som = lido(); if (store.meuSom && !on.som) store.meuSom = false;
function telaSom(k) {
  const tem = !!on.som; if (k === 'meuSom' && store.meuSom && !tem) { store.meuSom = false; save(); steps(); $('#somaviso').textContent = 'Record a sound first.'; return; } snd.usa('eu', store.meuSom ? on.som : ''); snd.usa('prova', on.som); if (k === 'meuSom') { snd.unlock(); snd.pendentes(); snd.play.golpe(store.arma.tipo, 0, 1); } if (k === 'somTodos') { on.compartilha(); som.todos(); som.tela(); } else if (k === 'meuSom') on.compartilha();
  $('#bouvir').hidden = $('#bapagar').hidden = !tem; if (!gravando && !k) $('#somaviso').textContent = tem ? 'Your sound is saved on this phone. With Swap on, the room hears it.' : `Record your own: it lasts ${snd.PARRY} seconds, like the game's parry.`; $('#bgravar').textContent = gravando ? 'Stop' : tem ? 'Record again' : 'Record';
}
$('#bgravar').onclick = () => { snd.unlock(); if (gravando) { gravando = 0; N && N.pararGravacao && N.pararGravacao(); telaSom(); return; } if (!N || !N.gravar) { $('#somaviso').textContent = 'Recording works in the installed app.'; return; } gravando = 1; $('#somaviso').textContent = 'Getting the mic ready…'; voz.pausa(); snd.hush(true); N.gravar(Math.round(snd.PARRY * 1000)); telaSom('g'); };
$('#bouvir').onclick = () => { snd.unlock(); snd.hush(false); snd.pendentes(); snd.usa('prova', on.som); snd.play.golpe('escudo', 0, 1, 'prova'); };
$('#bapagar').onclick = () => { on.som = ''; try { localStorage.removeItem(SOM); } catch { /* segue */ } store.meuSom = false; save(); steps(); telaSom(); on.compartilha(); setFocus($('#bgravar')); };
window.gravacao = (kind, data) => {
  const bar = $('#sombarra'), diz = t => { $('#somaviso').textContent = t; }; bar.classList.remove('corre'); if (kind === 'ouvindo') { diz('Make your sound now!'); return; } if (kind === 'gravando') { void bar.offsetWidth; bar.style.setProperty('--t', snd.PARRY + 's'); bar.classList.add('corre'); diz('Recording…'); return; }
  gravando = 0; snd.hush(false); voz.retoma(); telaSom('g'); if (kind === 'negado') return diz(SEMMIC); if (kind === 'silencio') return diz('Nothing heard. Try again, closer to the mic.'); if (kind !== 'fim') return diz('The mic did not open. Close other apps that use it and try again.');
  const s = atob(data), f = new Float32Array(s.length >> 1); for (let i = 0; i < f.length; i++) { let v = s.charCodeAt(i * 2) | s.charCodeAt(i * 2 + 1) << 8; if (v > 32767) v -= 65536; f[i] = v / 32768; } on.som = snd.guarda(snd.prepara(f)); try { localStorage.setItem(SOM, on.som); } catch { return diz('No space left to save it.'); } store.meuSom = true; save(); steps(); telaSom(); diz('Done! This is your parry now.'); snd.unlock(); snd.pendentes(); setTimeout(() => $('#bouvir').onclick(), 250); if (store.somTodos) on.compartilha();
};
addEventListener('pointerup', () => snd.pendentes());

// ---------- voz: o microfone, quem está falando e a tela do layout
/** Aviso no alto por alguns segundos, sem cobrir o de falta de conexão. */
let recadoT = 0; function recado(t, s = 4) { if (on.estado === 'caiu') return; avisoTela(t); clearTimeout(recadoT); recadoT = setTimeout(() => { if (on.estado !== 'caiu') avisoTela(''); }, s * 1000); }
function textoMic() { const e = voz.estado; $('#bmicsala').textContent = e === 'ligado' ? 'Mic is on' : e === 'abrindo' ? 'Opening mic…' : 'Mic is off'; $('#bmicsala').classList.toggle('vivo', e === 'ligado'); const b = $('#bmic'); b.classList.toggle('mudo', e !== 'ligado'); b.setAttribute('aria-label', e === 'ligado' ? 'Turn mic off' : 'Turn mic on'); }
function micMudou(e) { textoMic(); if (e === 'ligado' && on.dentro) recado(on.temVoz ? 'Mic on. Everyone in the room can hear you.' : 'Mic on, but voice is down on this server right now.'); else if (e === 'negado') recado(SEMMIC, 7); else if (e === 'erro') recado(N && N.voz ? 'The mic did not open. Close other apps that use it and try again.' : 'Voice works in the installed app.', 6); }
function micro() { snd.unlock(); if (!on.dentro) return; voz.liga(!voz.quer); buzz(30, 120); }
function saiSala() { on.sai(); po.sai(); som.limpa(); voz.liga(false); voz.limpa(); voz.mudos.clear(); avisoTela(''); entrei = false; }
let entrei = false, falam = '';
function quemFala() {
  const dentro = on.dentro && on.sala && on.sala.eu.lugar > 0; if (dentro && !entrei) { entrei = true; if (store.micJa && !voz.quer) voz.liga(true); } const editando = panel === 'layout', L = dentro ? voz.quem() : [], t = editando ? 'x' : L.join(); if (shown.mic !== (on.dentro || editando)) { shown.mic = on.dentro || editando; $('#bmic').hidden = !shown.mic; }
  if (t === falam) return; falam = t; const box = $('#falantes'); box.innerHTML = ''; for (const id of editando ? ['eu', 'x'] : L.slice(0, 5)) { const p = document.createElement('p'), q = id !== 'eu' && on.sala && on.sala.membros.get(id); p.textContent = id === 'eu' ? store.nome + ' (you)' : q ? q.nome : 'Player 2'; if (id === 'eu') p.className = 'eu'; box.append(p); }
  $('#bmic').classList.toggle('fala', L.includes('eu')); snd.abaixa(L.some(i => i !== 'eu')); etiq.forEach((q, i) => { if (i && online()) q.e.classList.toggle('fala', L.includes(idDe(i))); });
}
function abreLayout() {
  if (state !== 'jogo') { $('#vidas').innerHTML = '<svg viewBox="0 0 48 48"><path d="M24 3 6 9v14c0 11 7.500 18.500 18 22 10.500-3.500 18-11 18-22V9z"/></svg>'.repeat(3); $('#vivos').innerHTML = '<span>Player 2 2</span><span>Player 3 1</span>'; $('#pontos').textContent = '12'; $('#legenda').textContent = 'blocks'; $('#kmh').textContent = '64 km/h'; $('#mortos').hidden = false; $('#mortos b').textContent = '12 bots'; for (const k in shown) delete shown[k]; $('#dica').hidden = $('#etiquetas').hidden = true; }
  show('layout');
}
const dedoLayout = (t, f) => addEventListener(t, e => { if (panel !== 'layout') return; if (f(e) !== false) { e.preventDefault(); e.stopPropagation(); } }, true);
dedoLayout('pointerdown', e => tela.desce(e)); dedoLayout('pointermove', e => tela.arrasta ? tela.anda(e) : false); for (const n of ['pointerup', 'pointercancel']) dedoLayout(n, e => tela.arrasta ? tela.sobe(e) : false);

// ---------- câmera
const tmp = new T.Vector3();
function fora(dt, cmd) { // andando em volta da arena
  const w = passeio.eu, v = view3, now = performance.now(); if (cmd) { v.yaw = angle(v.yaw + cmd.turn); v.pitch = clamp(v.pitch + cmd.tilt, -0.12, 0.95); }
  if (store.assist && now - input.lastLook > 1300) { const m = Math.hypot(w.vx, w.vz); if (m > 2) { const d = angle(Math.atan2(w.vx, w.vz) - v.yaw); if (Math.abs(d) < 2.3) v.yaw = angle(v.yaw + d * (1 - Math.exp(-dt * 0.9))); } else if (w.parado > 1.6) { const b = sim.ball, d = angle(Math.atan2(b.x - w.x, b.z - w.z) - v.yaw); v.yaw = angle(v.yaw + d * (1 - Math.exp(-dt * 1.4))); } } // parado, vira para o jogo
  const k = 1 - Math.exp(-dt * 13), M = mundo(), alto = w.modo === MODO.agua ? 0.55 : 1.62; v.x += (w.x - v.x) * k; v.z += (w.z - v.z) * k; v.y += (alto + w.y - v.y) * (1 - Math.exp(-dt * 9)); shake = Math.max(0, shake - dt * 1.6);
  const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), sobe = Math.tan(v.pitch) + 0.06, c = Math.cos(v.pitch) * 5.4, q = Math.hypot(1, sobe), lim = Math.max(0.35, Math.min(...[0, 0.24, -0.24].map(l => M.solido.raio(v.x + fz * l, v.y, v.z - fx * l, -fx / q, sobe / q, -fz / q, (c + 0.3) * q, 0.3) / q - 0.3))); v.rec = v.rec === undefined || lim < v.rec ? lim : v.rec + (lim - v.rec) * (1 - Math.exp(-dt * 3));
  const x = v.x - fx * v.rec, z = v.z - fz * v.rec; cam.position.set(x, Math.max(M.terreno.altura(x, z) + 0.4, M.agua === null ? -99 : M.agua + 0.3, v.y + sobe * v.rec), z); cam.lookAt(v.x + fx * 2.2, v.y + 0.12, v.z + fz * 2.2);
}
/** O filme de sair da cova. */
function cenaCova(dt) {
  const w = passeio.eu, S = mundo(); if (!w.lado) { let bom = -1; for (const s of [1, -1]) { let n = 0; for (const t of [0.7, 1.6, 2.6, 3.4, 4.6, 5.6]) { const [, a, d, h, ly] = filme(t), y = w.yaw + a * s, q = Math.hypot(d, h - ly), x = Math.sin(y) * d, z = Math.cos(y) * d; n += Math.min(1, S.solido.raio(w.x, w.y + ly, w.z, x / q, (h - ly) / q, z / q, q + 0.4) / q) - S.solido.empurra({ x: w.x + x, y: w.y + h - 0.5, z: w.z + z }, 0.7, 0.4, 0.6) * 1.5; } if (n > bom || !w.lado) { bom = n; w.lado = s; } } } // filma do lado que estiver mais livre
  const F = filme(w.nasce), d = F[2], h = F[3], ly = F[4], tomba = F[5] * w.lado, y = w.yaw + F[1] * w.lado, dx = Math.sin(y), dz = Math.cos(y), by = w.y + ly, l = Math.hypot(d, h - ly), e = S.solido.raio(w.x, by, w.z, dx * d / l, (h - ly) / l, dz * d / l, l + 0.2) - 0.2, k = Math.max(0.45, Math.min(1, e / l)), s = shake * shake * 0.5 + 0.004; shake = Math.max(0, shake - dt * 0.9);
  const u = clamp((w.nasce - 4.6) / 1.0, 0, 1), m = u * u * (3 - 2 * u); people[0].cabeca(tmp); const ax = (w.x + Math.sin(w.yaw) * 0.15) * (1 - m) + tmp.x * m, ay = by * (1 - m) + (tmp.y - 0.10 * (1 - clamp((w.nasce - 6) / 0.4, 0, 1))) * m, az = (w.z + Math.cos(w.yaw) * 0.15) * (1 - m) + tmp.z * m, sobe = (ay - by) * 0.75; // de pé, a câmera segue a cabeça
  const x = w.x + dx * d * k, z = w.z + dz * d * k; cam.position.set(x + (Math.random() - 0.5) * s, Math.max(S.terreno.altura(x, z) + 0.16, w.y + ly + (h - ly) * k + sobe) + (Math.random() - 0.5) * s, z + (Math.random() - 0.5) * s); cam.lookAt(ax, ay, az); cam.rotateZ(tomba + Math.sin(clock * 27) * shake * 0.03); view3.rec = d * k;
}
/** Tela preta e bordas escuras: na morte, durante a cova e na volta. */
// ---------- "muda muda": só enquanto os avatares do duelo de almas trocam socos. Duas vozes, uma mais grossa; param no instante em que eles param.
const FALA = { t: 0, n: 0, t2: 0 };
function grita(dt, vale) {
  const f = FALA, D = dep.duelo.ativo, bate = vale && D && !D.fim && D.t > 0.35 && store.jojo > 1; if (!bate) { f.t = f.t2 = 0; if (!vale || !D || store.jojo < 2 || D.fim && D.perdeu < 0) snd.play.calaMuda(); return; } // se alguém caiu, o grito do golpe final vai até o avatar sumir
  const v = longeDe(D.mx, D.mz), palavra = k => [0, 3, 1, 4, 2, 5][k % 6]; f.t -= dt; f.t2 -= dt; if (f.t <= 0) { f.t = 0.195; snd.play.muda(palavra(f.n++), v); } if (f.t2 <= 0) { f.t2 = 0.232; snd.play.muda(palavra(f.n + 2), v * 0.8, 0.84); }
}
function trevas(dt) {
  const V = state === 'jogo' && online() ? dep.veu() : null; $('#breu').style.background = V && V[1] > V[0] ? '#fff6e2' : ''; if (V) { let b = Math.max(V[0], V[1]), v = V[2]; if (volta > 0) volta -= dt; b = Math.round(b * 50) / 50; v = Math.round(v * 50) / 50; if (shown.breu !== b) { shown.breu = b; const e = $('#breu'); e.style.opacity = b; e.hidden = !b; } if (shown.trevas !== v) { shown.trevas = v; const e = $('#trevas'); e.style.opacity = v; e.hidden = !v; } return; }
  const p = sim.people[0]; let b = 0, v = 0; if (state === 'jogo' && renasci > 0) { renasci -= dt; b = v = clamp(renasci / 0.4, 0, 1); } if (state === 'jogo' && online() && !p.alive) { if (p.retorno) b = v = clamp((p.gone - 2.35) / 0.3, 0, 1); else if (!passeio.eu) b = v = p.fora ? 1 : clamp((p.gone - 1.25) / 0.4, 0, 1); else if (nascendo()) { b = breu(passeio.eu.nasce); v = 1; } else if (volta > 0) { volta -= dt; b = clamp(volta / 0.45, 0, 1); v = b; } } b = Math.round(b * 50) / 50; v = Math.round(v * 50) / 50;
  if (shown.breu !== b) { shown.breu = b; const e = $('#breu'); e.style.opacity = b; e.hidden = !b; } if (shown.trevas !== v) { shown.trevas = v; const e = $('#trevas'); e.style.opacity = v; e.hidden = !v; }
}
function follow(dt, cmd) {
  if (naVitrine()) { fura.value.z = 0; roupa.camera(dt, cam, sim.people[0], view3.yaw); return; }
  if (dep.camera(dt)) { const h = gl.domElement.height; fura.value.set(gl.domElement.width / h, h, dep.vao()); return; } if (nascendo()) { cenaCova(dt); const h = gl.domElement.height; fura.value.set(gl.domElement.width / h, h, view3.rec - 0.3); return; }
  if (passeando()) { fora(dt, cmd); { const h = gl.domElement.height; fura.value.set(gl.domElement.width / h, h, view3.rec - 0.3); } return; } fura.value.z = 0;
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
  const eu = passeando(), f0 = eu ? 0 : foco(), p = visto(), x = p.x - cam.position.x, z = p.z - cam.position.z, l = Math.hypot(x, z) || 1; if (eu && view3.rec < 1.0 && !nascendo()) people[0].root.visible = false;
  for (const [id, q] of extras) { const o = passeio.de(id); if (o && Math.hypot(o.x - cam.position.x, o.z - cam.position.z) < 1.3) q.root.visible = false; }
  people.forEach((q, i) => { if (i === f0) return; const o = corpo(i), a = o.x - cam.position.x, c = o.z - cam.position.z, on = (a * x + c * z) / l; if (on < l - 1 && Math.abs(a * z - c * x) / l < 1.5 + on * 0.1) q.root.visible = false; });
}
const mc = { p: new T.Vector3(-0.6, 1.75, -12.4), l: new T.Vector3(0.1, 1.95, -24) }, mp = new T.Vector3(), ml = new T.Vector3();
function menuCam(dt) { // no menu, de trás; em Escudo e camisa, de frente
  const p = sim.people[0]; if (panel === 'visual') { roupa.camera(dt, cam, p, Math.PI); mc.p.copy(cam.position); cam.getWorldDirection(mc.l).multiplyScalar(8).add(cam.position); return; }
  const k = frames < 3 ? 1 : 1 - Math.exp(-dt * 2.6), t = clock; mp.set(-0.35 + Math.sin(t * 0.13) * 0.35, 1.72 + Math.sin(t * 0.21) * 0.06, -12.9); ml.set(...E.olhar); mc.p.lerp(mp, k); mc.l.lerp(ml, k); cam.position.copy(mc.p); cam.lookAt(mc.l); p.yaw = angle(p.yaw + angle(3.0 - p.yaw) * (1 - Math.exp(-dt * 5)));
}

let modoAnt = 0, geme = 9, garra = 0;
/** Enquanto alguém explora neste aparelho, a mata em volta vira 3D. */
function explora(dt) {
  { const w = passeio.eu; if (w && !assiste) { if (w.modo !== modoAnt) { if (w.modo === MODO.agua) { snd.play.explora('agua'); dust.burst(w.x, w.y, w.z, '#dff2f4', 12, 2.6, 0.5, 0.3); } else if (w.modo === MODO.sobe) snd.play.explora('pedra'); else if (modoAnt === MODO.ar && w.modo === MODO.chao) { snd.play.explora('chao'); dust.burst(w.x, w.y + 0.1, w.z, E.poeira, 5, 1.8, 0.12, 0.3); } modoAnt = w.modo; } if (w.modo === MODO.parede && Math.abs(w.vy) > 0.5 && (garra -= dt) < 0) { garra = 0.42; snd.play.explora('pedra', 0.7); } if ((geme -= dt) < 0) { geme = 9 + Math.random() * 14; if (w.modo !== MODO.nasce) snd.play.explora('geme'); } } }
  const w = passeando() ? passeio.eu : null, m = world.mata; covas.mostra(!!w); if (!!w !== naMata) { naMata = !!w; slowSum = slowN = 0; gl.shadowMap.autoUpdate = !w; fit(); } if (w) { m.atualiza(cam, w.x, w.z, store.gfx === 'alto' ? 0 : store.gfx === 'baixo' ? 4 : Math.min(5, quality + folga())); const a = renasce() ? 0.05 + 0.14 * (1 - noite.value) : nascendo() ? 0.05 : E.lume || 0.19; lume.value += (a - lume.value) * (1 - Math.exp(-dt * 3)); } else { if (m) m.some(); lume.value = 0; }
}

const DIA = [sun.color.clone(), sun.intensity, scene.environmentIntensity], LUAR = new T.Color(E.id === 'ruinas' ? '#ff9a78' : '#a4c6ff'), BRASA = new T.Color(E.id === 'ruinas' ? '#ff6a34' : '#dcffc0'), rumoSol = new T.Vector3();
/** Enquanto a cova se abre o mundo vira noite: luar por trás e, no fim, a luz das rachaduras acende o rosto por baixo. */
function clima(game) {
  if (game && renasce()) { // de noite até o dedo encostar; então o dia volta de uma vez
    const k = dep.noiteVida(passeio.eu); noite.value = k; hemi.intensity *= 1 - 0.72 * k; scene.environmentIntensity = DIA[2] * (1 - 0.85 * k); sun.color.set('#ffd9a0').lerp(DIA[0], 1 - k); sun.intensity = DIA[1] * (1 - k) + 5.5 * k; if (k > 0.5) { rumoSol.set(Math.sin(passeio.eu.yaw) * 0.35, 1, Math.cos(passeio.eu.yaw) * 0.35).normalize(); sun.target.position.y = passeio.eu.y; sun.position.copy(sun.target.position).addScaledVector(rumoSol, 34); } return;
  }
  const n = game && nascendo() ? passeio.eu.nasce : 9, e = n < 7.3; if (!e && !noite.value) return; noite.value = e ? 1 : 0; if (!e) { sun.color.copy(DIA[0]); sun.intensity = DIA[1]; scene.environmentIntensity = DIA[2]; return; }
  const y = passeio.eu.yaw, f = Math.sin(y), c = Math.cos(y), k = clamp((n - 5.2) / 0.7, 0, 1), l = 1 - k, pul = 0.8 + 0.2 * Math.sin(clock * 17) * Math.sin(clock * 5.3), g = n < 1.45 ? 0.75 : -0.55; rumoSol.set((f * g + c * 0.65) * l + (f * 0.62 + c * 0.62) * k, 0.72 * l - 0.42 * k, (c * g - f * 0.65) * l + (c * 0.62 - f * 0.62) * k).normalize(); // luar de frente para ler a lápide, depois por trás
  sun.target.position.y = passeio.eu.y; sun.position.copy(sun.target.position).addScaledVector(rumoSol, 34); sun.color.copy(LUAR).lerp(BRASA, k); sun.intensity = (n < 1.45 ? 3.4 : 6.2) * l + (E.id === 'ruinas' ? 10 : 5) * k * pul; hemi.intensity *= 0.24 + 0.06 * k; scene.environmentIntensity = DIA[2] * 0.12;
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
  reach.visible = game && p.alive && (b.on || b.posse >= 0); reach.position.x = aprox.position.x = p.x; reach.position.z = aprox.position.z = p.z; reach.scale.setScalar(REACH); reach.set(near ? BRANCO : hot ? HOT : BRANCO, near ? 1 : hot ? 0.8 : 0.16);
  const d = hot ? b.near + REACH : 99; aprox.visible = hot && d < 17 && d > REACH + 0.02; aprox.scale.setScalar(Math.max(REACH, d)); aprox.set(HOT, clamp(1.15 - d / 17, 0, 0.8));
  const q = b.on && b.target >= 0 ? sim.people[b.target] : b.posse >= 0 ? sim.people[b.posse] : null; mark.visible = state === 'jogo' && !sim.over && !!q && q.alive; if (q) { mark.position.x = q.x; mark.position.z = q.z; mark.scale.setScalar(0.85 + Math.sin(t * 12) * 0.06); mark.set(q.id === 0 ? b.posse === 0 ? BRANCO : HOT : COOL, q.id === 0 ? 0.95 : 0.6); }
  return { hot, near };
}

// ---------- laço principal
let stickNav = 0, movendo = false;
function nav(pad, dt) {
  const h = pad.hit, k = input.keyHit; let dx = 0, dy = 0;
  if (ABAS.includes(panel) && (h.lb || h.rb)) { snd.play.toque(); show(ABAS[(ABAS.indexOf(panel) + (h.rb ? 1 : 4)) % 5]); }
  if (panel === 'layout') { if (h.lb || h.rb) tela.proximo(h.rb ? 1 : -1); if (pad.rx || pad.ry) { tela.move(pad.rx * innerWidth * 0.5 * dt, pad.ry * innerHeight * 0.7 * dt); movendo = true; } else if (movendo) { movendo = false; save(); } }
  if (h.up || k.ArrowUp) dy = -1; else if (h.down || k.ArrowDown) dy = 1; else if (h.left || k.ArrowLeft) dx = -1; else if (h.right || k.ArrowRight || k.Tab) dx = 1;
  else if (Math.hypot(pad.lx, pad.ly) > 0.6) { if (performance.now() > stickNav) { Math.abs(pad.lx) > Math.abs(pad.ly) ? dx = Math.sign(pad.lx) : dy = Math.sign(pad.ly); stickNav = performance.now() + 230; } } else stickNav = 0;
  if (k.ArrowUp || k.ArrowDown || k.Tab || k.ArrowLeft || k.ArrowRight) keyNav = true;
  if (h.select && on.dentro) micro(); if (dx || dy) { snd.unlock(); if (panel === 'novas' && dy) $('#notas').scrollTop += dy * innerHeight * 0.3; else if (panel === 'novidade' && dy) $('#nlista').scrollTop += dy * innerHeight * 0.3; else moveFocus(dx, dy); }
  if (h.a || (k.Enter && keyNav)) { snd.unlock(); if (focus && focus.isConnected) { focus.tagName === 'INPUT' ? focus.focus() : focus.click(); } else setFocus(first(panel)); } else if (h.b || k.Escape) window.voltar(); else if (h.start && panel === 'pausa') GO.continuar();
  input.keyHit = {};
}
let padText = null;
function padInfo(p) { const s = p.on ? `Controller connected${/^[\w ().+-]{2,40}$/.test(p.name) ? ': ' + p.name : ''}` : ''; if (s !== padText) { padText = s; $('#padinfo').textContent = s; } }

function frame(now) {
  requestAnimationFrame(frame);
  if (!last) last = now; const raw = now - last; last = now; tick(Math.min(0.05, raw / 1000)); watch(raw); conta(raw);
}
// quadros por segundo de verdade, medidos no relógio da tela
let fpsT = 0, fpsN = 0; function conta(ms) { const v = store.fps && state === 'jogo' && panel !== 'layout'; if (shown.fpsV !== v) { shown.fpsV = v; $('#fps').hidden = !v; fpsT = fpsN = 0; } if (!v) return; fpsT += ms; fpsN++; if (fpsT >= 500) { put('fps', $('#fps'), Math.round(fpsN * 1000 / fpsT) + ' FPS'); fpsT = fpsN = 0; } }
let avisei = 0, contagemT = -1; const quadrado = () => /sony|playstation|dual ?s|^wireless controller/i.test(input.pad.name) ? 'Square' : 'X';
function tick(dt, draw = true) {
  if (!frames++) window.comecou = true; clock += dt; const pad = input.poll(); padInfo(pad);
  let sdt = dt, cmd = null; const game = state === 'jogo';
  const rede = online() && !solo(); if (panel) { nav(pad, dt); if (!rede && game && panel !== 'final') sdt = 0; if (!game) sdt = 0; }
  else { cmd = input.read(dt); if (cmd.mic) micro(); if (cmd.pause) { pause(); if (!rede) sdt = 0; } }
  if (slow > 0) { slow -= dt; if (!rede) sdt *= 0.35; }
  if (game && (!panel || rede)) {
    const p = sim.people[0], hot = sim.ball.on && sim.ball.target === 0, inside = hot && sim.eta(p) < 0.10;
    const minha0 = sim.ball.posse === 0; if (store.learned < 3 && !sim.over && !online()) { // nas primeiras bolas o jogo quase para e mostra a hora certa
      const btn = input.usingPad ? quadrado() : store.toca ? 'the screen' : 'the big button', aperta = input.usingPad ? 'press' : 'tap';
      if (inside && p.block <= 0) sdt *= 0.06; hint(minha0 ? `The ball is yours. Aim with the camera and ${aperta} ${btn}` : inside ? `Now! ${aperta[0].toUpperCase() + aperta.slice(1)} ${btn}` : hot ? 'The ball is coming. Wait for the red circle to close' : null);
    } else if (sim.people[0].retorno) hint(`You come back in ${Math.max(1, Math.ceil(sim.people[0].retorno))}`); else hint(minha0 && !sim.over ? 'Aim and block to launch' : passeio.eu && !nascendo() && clock - (avisei || (avisei = clock)) < 7 ? `${on.tor && !solo() ? duelam() + ' ' : !solo() && p.fora ? 'You join in the next round. ' : ''}${passeio.eu.papel === VIVO ? `Run from the undead. ${input.usingPad ? quadrado() : 'The hand'} shoves them back` : `Hunt the living. Hit them twice with ${input.usingPad ? quadrado() : 'the claw'}`}. ${input.usingPad ? 'Y' : 'The eye'} follows the ball` : mudo && clock < mudo[1] ? mudo[0] : null); if (!passeio.eu || nascendo()) avisei = 0;
    if (cmd && cmd.jump) pedePulo = 0.13; else if (pedePulo > 0) pedePulo -= dt; const pula = pedePulo > 0 && sim.people[0].ground; if (pula) pedePulo = 0; // apertou um pouquinho antes de tocar o chão: o pulo sai assim que ele pousa
    let i = null; if (cmd) { const f = view3.yaw, s = Math.sin(f), c = Math.cos(f); i = { mx: s * -cmd.y - c * cmd.x, mz: c * -cmd.y + s * cmd.x, block: cmd.block, jump: pula, dash: cmd.dash, aim: f }; } else if (online()) i = { mx: 0, mz: 0, aim: view3.yaw };
    if (autoplay && i) { i.mx = Math.sin(clock * 0.7) * 0.6; i.mz = Math.cos(clock * 0.9) * 0.6; i.block = minha0 || (hot && sim.eta(p) < 0.15); }
    advance(sdt, i); if (online()) passeia(dt, cmd); dep.passo(dt, cmd, sim);
  } else if (sdt) advance(sdt, null);
  on.passo(dt); events(); quemFala(); if (game) { hud(false); if (endAt && clock > endAt) finish(); }
  if (game && online()) people.forEach((q, i) => { if (q.boneco && !sim.people[i].alive && passeio.de(idDe(i))) deixaCorpo(i, elenco && elenco[i]); }); // saiu andando: o corpo fica
  const vis = game ? sdt : dt, win = game && sim.over && sim.over.win; people.forEach((q, i) => {
    const vit = !i && naVitrine(), p = vit ? frente(corpo(0), dt) : corpo(i), L = vit ? 1 : luz(p.x, p.z); q.shade = q.shade === undefined ? L : q.shade + (L - q.shade) * (1 - Math.exp(-dt * 9)); q.update(p, vit ? dt : vis, clock, vit ? 'mostra' : !game ? 'calmo' : win && !i || (sim.over && rede && sim.over.who === i) ? 'festa' : '');
    if (q.risca && game && vis > 0) { const tp = q.arma.tipo, meu = !i; if (tp !== 'fogo') golpes.corte(p, p.yaw, meu ? CORTE : COOL, false); else if (!(clock - q.rz < 0.17)) { q.rz = clock; q.rt = 0; tiros.push({ who: i, seco: true, mine: false }); } if (meu) snd.play.prepara(tp); } // apertando rápido: risco no ar a cada golpe
    q.setShade(q.shade); const lg = Math.hypot(p.x - cam.position.x, p.z - cam.position.z); q.detalhe(lg); q.fisica(p, vit ? dt : vis > 0 ? vis : dt * 0.0001, clock, lg); const d = drop[i]; d.position.x = p.x; d.position.z = p.z; d.position.y = p.passeia ? p.modo > 2 ? -50 : p.piso + 0.07 : 0.04; if (p.passeia !== d.fora) { d.fora = p.passeia; d.material = p.passeia ? dropMatFora : dropMat; d.visible = p.passeia || !gl.shadowMap.enabled; } d.scale.setScalar(Math.max(0.01, 1 - p.y * 0.16) * (p.alive ? 1 : 0.01));
  });
  for (const [id, q] of extras) { const p = passeio.de(id); if (!p) continue; const L = luz(p.x, p.z), lg = Math.hypot(p.x - cam.position.x, p.z - cam.position.z); q.shade = q.shade === undefined ? L : q.shade + (L - q.shade) * (1 - Math.exp(-dt * 9)); q.update(p, dt, clock, ''); q.setShade(q.shade); q.detalhe(lg); q.fisica(p, dt, clock, lg); q.sombra.position.set(p.x, p.modo > 2 ? -50 : p.piso + 0.07, p.z); }
  { const e = E.exposicao * (game && passeando() ? E.fora || 1 : 1); gl.toneMappingExposure += (e - gl.toneMappingExposure) * (1 - Math.exp(-dt * 2.5)); }
  velorio(vis); dep.almas(dt, game && !sim.over); grita(dt, game && !sim.over); disparos(game); if (panel === 'visual' && !game) people[1].root.visible = false; morte.passo(game ? sdt : 0, dt, cam);
  if (game) { follow(dt, cmd); clear(); cam.updateMatrixWorld(); etiqueta(dt); } else menuCam(dt); trevas(dt); explora(dt); hemi.intensity = E.luzCeu[2] * (naVitrine() ? 1.7 : 1);
  { const p = game ? visto() : sim.people[0]; sun.target.position.set(p.x, 0, p.z); sun.position.copy(sun.target.position).addScaledVector(SOL, 34); } clima(game);
  if (panel === 'pausa') po.tela(); if (panel === 'sala') salaTempo(); if (panel === 'torneio' && on.tor && on.sala && on.sala.pronto) { const f = Math.ceil(on.sala.falta), t = on.sala.fase === 'jogo' ? 0 : f; if (t !== contagemT) { contagemT = t; const D = on.sala.duelo; if (t > 0 && D) $('#ttexto').textContent = `Next: ${on.sala.nomeDe(D.a)} vs ${on.sala.nomeDe(D.b)}, in ${t}`; } } const d = danger(clock); if (game && !sim.over) ball.update(sim.ball, d.hot, sdt || 1e-5, cam, clock); else ball.show(false);
  sparks.update(dt); dust.update(dt); flash.update(dt, cam); golpes.update(dt, cam); world.update(dt); snd.cinema(nascendo() || !!passeio.eu && passeando() && passeio.eu.modo === MODO.fim); snd.beat(sim.ball.speed, !game || (!!panel && !rede)); snd.ambiente(Math.hypot(cam.position.x - QUEDA.x, cam.position.z - QUEDA.y), !game);
  if (draw) gl.render(scene, cam);
}
function advance(dt, i) { while (dt > 1e-6 && sim) { const h = Math.min(dt, 1 / 60); sim.step(h, i); dt -= h; if (i) i = { ...i, block: false, jump: false, dash: false }; } }

window.bordas = v => { const [l, r] = v.split('|').map(Number), s = document.documentElement.style; s.setProperty('--ie', l + 20 + 'px'); s.setProperty('--id', r + 20 + 'px'); };
if (N && N.bordas) window.bordas(N.bordas());
apply(); botao(); toMenu(); if (!store.viu) show('estilo'); fit(); aviso('parado', ''); tick(1 / 60); morte.prepara(gl, scene, cam); dep.duelo.prepara(gl, scene, cam); if (store.ban === 'total') cl.banido('total'); cl.confere(false); $('#carga').classList.add('foi'); requestAnimationFrame(frame); if (N && N.pronto) N.pronto();
// usado só pelos testes automáticos
$('#bpular').onclick = () => { pular = true; };
window.__teste = { mostra: show, volumeDe: i => volumeDe(i), hint, say, traduz, faltam, cam, morte, sons: som, roupa, covas, dep, corpos, MODO, world, luz, lume, mundo, passeio, extras, vista: view3, voz, tela, sonda: snd.sonda, get sim() { return sim; }, get frames() { return frames; }, get panel() { return panel; }, get focus() { return focus && (focus.textContent.trim() || focus.id); }, get quality() { return quality; }, get camera() { return view3.yaw; }, som: snd.setSound, toca: snd.play, tocaDe: snd.temProprio, store, input, tick, gl, piloto: v => { autoplay = v; }, info: () => gl.info.render, T, scene, estilo: E.id, golpes, online: on, get estado() { return state; }, gente: () => people, comecar: playGame, escudo: (mod = 0, tipo = 'escudo') => real.arma({ tipo, mod }), bola: () => ball.mesh.clone() };
})().catch(e => { console.error(e); if (window.onerror) window.onerror(String(e)); });
