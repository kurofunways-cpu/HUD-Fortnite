// A tela de roupas e armas: personagem, cor e arma, com você inteiro ao lado para girar com o dedo. Abre no menu e também no meio da partida.
import * as T from 'three';
import { retrato, copia } from './efeitos.js';
import { TIPOS, FALTA } from './estilos.js';
import { Person, QUANTOS, nomeSkin, arma } from './people.js';
const POSE = { escudo: [0.05, -0.30, 0], espada: [0, 0, -Math.PI / 4], fogo: [-Math.PI / 2, 0, 0] }, angle = a => Math.atan2(Math.sin(a), Math.cos(a)), PARADO = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, alive: true, ground: true, block: 0, swing: 0, dash: 0, gone: 0 };

/** C: $, E, gl, scene, store, save, snd, mudou(o que mudou), aberta() */
export function roupeiro(C) {
  const { $, E, gl, scene, store, save, snd } = C; let aba = 'roupa', giro = 0, vel = 0, volta = 0, solto = 9, dedo = null, fotos = 0; const mira = new T.Vector3(), pos = new T.Vector3(), de = { p: new T.Vector3(), l: new T.Vector3(), novo: true };
  const cria = (rotulo, f) => { const b = document.createElement('button'); b.setAttribute('aria-label', rotulo); b.onclick = f; return b; }, tela = b => { const c = document.createElement('canvas'); c.width = c.height = 160; b.append(c); return c; };
  /** Foto do rosto e do peito de cada personagem, com a cor de roupa de sempre. */
  function foto(k, canvas) {
    const q = new Person(k, null, null), s = new T.Scene(), h = new T.Vector3(), cam = new T.PerspectiveCamera(19, 1, 0.1, 20), l = new T.DirectionalLight('#fff4e0', 4.6), l2 = new T.DirectionalLight('#ffffff', 3), rt = new T.WebGLRenderTarget(160, 160, { samples: 4 }); q.update(PARADO, 0.4, 1, ''); q.slot.visible = q.mao.visible = false; q.setShade(1); s.environment = scene.environment; s.environmentIntensity = 0.8; s.add(q.root); q.cabeca(h);
    l.position.set(h.x + 2.2, h.y + 2, h.z + 2.4); l2.position.set(h.x - 2.6, h.y + 1, h.z - 1); l.target.position.copy(h); l2.target.position.copy(h); s.add(l, l.target, l2, l2.target); cam.position.set(h.x + 0.55, h.y + 0.02, h.z + 2.5); cam.lookAt(h.x, h.y - 0.12, h.z);
    const cor = new T.Color(), old = gl.getClearColor(cor.clone()), oa = gl.getClearAlpha(), sh = gl.shadowMap.enabled, tm = gl.toneMapping; gl.shadowMap.enabled = false; gl.toneMapping = T.NoToneMapping; gl.setClearColor(0, 0); gl.setRenderTarget(rt); gl.clear(); gl.render(s, cam); copia(gl, rt, canvas); gl.setRenderTarget(null); gl.setClearColor(old, oa); gl.shadowMap.enabled = sh; gl.toneMapping = tm; s.environment = null; s.remove(q.root); q.dispose(); rt.dispose();
  }
  function icone(tipo, mod, canvas) { const o = arma({ tipo, mod }), g = new T.Group(); g.add(o); if (tipo === 'espada') o.rotation.set(-Math.PI / 2, 0, 0); g.userData.pose = POSE[tipo]; retrato(gl, E, g, canvas); }
  const vira = () => { volta = 1; }; // uma volta completa mostra a roupa nova de todos os lados

  function desenha(refaz) {
    const box = $('#tampas'), box2 = $('#camisas'), box3 = $('#skins'), roupa = aba === 'roupa'; box.hidden = roupa; box3.hidden = box2.hidden = $('#nroupa').hidden = !roupa;
    if (!box3.children.length) for (let k = 0; k < QUANTOS; k++) { const b = cria(nomeSkin(k), () => { if (store.skin === k) return; store.skin = k; save(); snd.unlock(); snd.play.toque(); C.mudou('skin'); vira(); desenha(); }); tela(b); box3.append(b); }
    if (roupa && !fotos) { fotos = 1; let k = 0; const uma = () => { if (k >= QUANTOS) return; foto(k, box3.children[k].firstChild); k++; setTimeout(uma, 15); }; uma(); } // uma por vez: a tela abre sem travar
    if (!box2.children.length) E.camisas.forEach((s, i) => { const b = cria(E.roupa, () => { if (store.cor === i) return; store.cor = i; save(); snd.unlock(); snd.play.toque(); C.mudou('cor'); vira(); desenha(); }); b.style.background = s; box2.append(b); });
    for (const b of $('#tipos').children) b.classList.toggle('atual', b.dataset.tipo === aba);
    if (roupa) { [...box3.children].forEach((b, i) => b.classList.toggle('atual', store.skin === i)); [...box2.children].forEach((b, i) => b.classList.toggle('atual', store.cor === i)); $('#nroupa').textContent = E.roupa; $('#ntampa').textContent = nomeSkin(store.skin); return; }
    const L = FALTA[aba], nomes = E.armas[aba]; if (refaz || box.dataset.tipo !== aba) {
      box.dataset.tipo = aba; box.innerHTML = ''; L.forEach((need, i) => { const b = cria(nomes[i], () => { if (store.top < need) { $('#ntampa').textContent = `${nomes[i]}: block ${need} times in one match to unlock it.`; return; } store.arma[aba] = i; store.arma.tipo = aba; save(); C.mudou('arma'); snd.unlock(); snd.play.golpe(aba, i * 3, 0.8, 'loja'); desenha(); }); b.dataset.falta = need; icone(aba, i, tela(b)); box.append(b); });
    }
    L.forEach((need, i) => { const b = box.children[i]; b.classList.toggle('preso', store.top < need); b.classList.toggle('atual', store.arma.tipo === aba && store.arma[aba] === i); }); $('#ntampa').textContent = nomes[store.arma[aba]];
  }
  for (const b of document.querySelectorAll('#tipos button')) b.onclick = () => {
    snd.unlock(); snd.play.toque(); aba = b.dataset.tipo; if (TIPOS.includes(aba)) { store.arma[aba] = FALTA[aba][store.arma[aba]] <= store.top ? store.arma[aba] : 0; if (store.arma.tipo !== aba) { store.arma.tipo = aba; save(); C.mudou('arma'); } } desenha();
  };
  // girar com o dedo na parte livre da tela
  const c = $('#tela'); c.addEventListener('pointerdown', e => { if (C.aberta() && dedo === null) { dedo = e.pointerId; de.x = e.clientX; vel = 0; volta = 0; try { c.setPointerCapture(dedo); } catch { /* segue */ } } }); c.addEventListener('pointermove', e => { if (e.pointerId !== dedo) return; const d = (e.clientX - de.x) / innerWidth * 9; de.x = e.clientX; giro += d; vel = d * 60; solto = 0; if (!store.girou) { store.girou = 1; save(); } $('#ngira').hidden = true; }); for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, e => { if (e.pointerId === dedo) dedo = null; });

  return {
    desenha, abre() { aba = 'roupa'; giro = vel = volta = 0; solto = 9; de.novo = true; $('#ngira').hidden = !!store.girou; desenha(true); }, get aba() { return aba; },
    /** Para onde o corpo olha: de frente para a câmera, mais o que o dedo (ou o direcional direito) girou. */
    lado(dt, camYaw, pad) {
      if (pad && Math.abs(pad.rx) > 0.15) { giro += pad.rx * 3.4 * dt; solto = 0; volta = 0; } if (dedo === null) { giro += vel * dt * 0.6; vel *= Math.exp(-dt * 5); solto += dt; if (solto > 3.5) giro = angle(giro) * Math.exp(-dt * 2.5); } // solto por um tempo, volta de frente
      let v = 0; if (volta > 0) { volta = Math.max(0, volta - dt / 1.15); const k = 1 - volta; v = k * k * (3 - 2 * k) * Math.PI * 2; } return angle(camYaw + Math.PI + 0.35 + giro + v);
    },
    /** A câmera da vitrine: o corpo inteiro cabe no espaço livre ao lado do painel. */
    camera(dt, cam, p, camYaw, y = 0) {
      const alt = 2.5, d = alt / 2 / Math.tan(cam.fov * Math.PI / 360), s = Math.sin(camYaw), k = Math.cos(camYaw); mira.set(p.x, y + 1.0, p.z); pos.set(p.x - s * d, y + 1.32, p.z - k * d); if (de.novo) { de.p.copy(cam.position); de.novo = false; de.t = 0; cam.getWorldDirection(de.l).multiplyScalar(6).add(cam.position); }
      const q = 1 - Math.exp(-dt * 6); de.p.lerp(pos, q); de.l.lerp(mira, q); cam.position.copy(de.p); cam.lookAt(de.l);
    },
    solta() { de.novo = true; dedo = null; },
  };
}
