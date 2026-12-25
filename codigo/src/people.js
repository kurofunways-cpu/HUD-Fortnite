// Personagens feitos de formas simples e animados por conta: correr, pular, defender, cair.
import * as T from 'three';
import { canvasTex, merge, TINTA } from './world.js';

const lam = color => new T.MeshLambertMaterial({ color });
const G = {
  torso: new T.CapsuleGeometry(0.4, 0.42, 4, 14), hip: new T.CylinderGeometry(0.435, 0.41, 0.36, 14), head: new T.SphereGeometry(0.46, 18, 14),
  leg: new T.CapsuleGeometry(0.15, 0.3, 3, 8).translate(0, -0.26, 0), foot: new T.BoxGeometry(0.27, 0.13, 0.48).translate(0, -0.6, 0.07), arm: new T.CapsuleGeometry(0.115, 0.4, 3, 8).translate(0, -0.26, 0),
  eye: new T.SphereGeometry(0.066, 8, 6).scale(1, 1.35, 0.5), hand: new T.SphereGeometry(0.15, 8, 6),
  cap: new T.SphereGeometry(0.5, 16, 8, 0, 6.3, 0, 1.45), brim: new T.CylinderGeometry(0.36, 0.36, 0.06, 14, 1, false, -1.57, 3.14).scale(1, 1, 1.35),
  bucket: new T.CylinderGeometry(0.4, 0.5, 0.36, 14), bucketBrim: new T.CylinderGeometry(0.5, 0.72, 0.14, 14), afro: new T.SphereGeometry(0.62, 12, 9),
  bun: new T.SphereGeometry(0.24, 10, 8), hair: new T.SphereGeometry(0.5, 14, 9, 0, 6.3, 0, 1.55), phone: new T.TorusGeometry(0.5, 0.06, 6, 16, 3.14), pad: new T.CylinderGeometry(0.19, 0.19, 0.14, 12).rotateZ(1.57),
  lid: new T.CylinderGeometry(0.72, 0.76, 0.09, 26).rotateX(1.57), dome: new T.SphereGeometry(0.95, 24, 6, 0, 6.3, 0, 0.82).translate(0, -0.64, 0).rotateX(1.57), knob: new T.CylinderGeometry(0.15, 0.1, 0.17, 12).rotateX(1.57), face: new T.CircleGeometry(0.72, 28),
};

export const LIDS = [
  { id: 'panela', name: 'Tampa de panela', need: 0 },
  { id: 'calota', name: 'Calota', need: 10 },
  { id: 'pandeiro', name: 'Pandeiro', need: 20 },
  { id: 'bueiro', name: 'Tampa de bueiro', need: 35 },
  { id: 'vinil', name: 'Disco de vinil', need: 50 },
];
export const SHIRTS = ['#f0437a', '#ffc629', '#12a594', '#1557c0', '#ff7a30', '#7b5bd6', '#f7fbff', '#20262e'];

export const LID_ART = {
  calota(g, w) { const c = w / 2; circ(g, c, c, c, '#c8d0d8'); circ(g, c, c, c * 0.86, '#8f9aa5'); for (let i = 0; i < 7; i++) { g.save(); g.translate(c, c); g.rotate(i / 7 * 6.283); g.fillStyle = '#eef3f7'; g.beginPath(); g.moveTo(-c * 0.12, 0); g.lineTo(-c * 0.2, -c * 0.84); g.lineTo(c * 0.2, -c * 0.84); g.lineTo(c * 0.12, 0); g.fill(); g.restore(); } circ(g, c, c, c * 0.24, '#5d6873'); circ(g, c, c, c * 0.16, '#d9e0e6'); },
  pandeiro(g, w) { const c = w / 2; circ(g, c, c, c, '#c0392b'); for (let i = 0; i < 10; i++) circ(g, c + Math.cos(i * 0.6283) * c * 0.88, c + Math.sin(i * 0.6283) * c * 0.88, c * 0.085, '#ffd36b'); circ(g, c, c, c * 0.77, '#f3e4c6'); circ(g, c, c, c * 0.4, '#e7d1a5'); },
  bueiro(g, w) { const c = w / 2; circ(g, c, c, c, '#4b525a'); circ(g, c, c, c * 0.9, '#6b747d'); g.save(); g.beginPath(); g.arc(c, c, c * 0.84, 0, 7); g.clip(); g.strokeStyle = '#3f464d'; g.lineWidth = w * 0.035; for (let i = -9; i < 20; i++) { g.beginPath(); g.moveTo(i * w / 9, 0); g.lineTo((i + 9) * w / 9, w); g.moveTo(i * w / 9, w); g.lineTo((i + 9) * w / 9, 0); g.stroke(); } g.restore(); circ(g, c, c, c * 0.26, '#4b525a'); circ(g, c, c, c * 0.17, '#7d8790'); },
  vinil(g, w) { const c = w / 2; circ(g, c, c, c, '#15181c'); g.strokeStyle = '#343a42'; g.lineWidth = w * 0.008; for (let r = 0.42; r < 0.95; r += 0.065) { g.beginPath(); g.arc(c, c, c * r, 0, 7); g.stroke(); } circ(g, c, c, c * 0.34, TINTA.amarelo); circ(g, c, c, c * 0.2, TINTA.rosa); circ(g, c, c, c * 0.045, '#15181c'); g.fillStyle = 'rgba(255,255,255,.13)'; g.beginPath(); g.moveTo(c, c); g.arc(c, c, c * 0.95, -1.1, -0.6); g.fill(); g.beginPath(); g.moveTo(c, c); g.arc(c, c, c * 0.95, 2.04, 2.54); g.fill(); },
  panela(g, w) { const c = w / 2; circ(g, c, c, c, '#98a5b1'); circ(g, c, c, c * 0.93, '#d3dbe2'); circ(g, c, c, c * 0.72, '#e8eef2'); circ(g, c, c, c * 0.26, '#20262e'); circ(g, c, c, c * 0.17, '#4a5561'); },
};
function circ(g, x, y, r, f) { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
const faces = {};
const faceTex = id => faces[id] || (faces[id] = canvasTex(256, 256, g => LID_ART[id](g, 256)));

export function makeLid(id) {
  const g = new T.Group();
  if (id === 'panela') {
    G.pan = G.pan || merge([[G.lid, '#9aa7b3'], [G.dome, '#cfd8df'], [G.knob.clone().translate(0, 0, 0.37), '#20262e']]);
    g.add(new T.Mesh(G.pan, new T.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: '#ffffff' })));
  } else {
    g.add(new T.Mesh(G.lid, lam({ calota: '#8f9aa5', pandeiro: '#c0392b', bueiro: '#3f464d', vinil: '#15181c' }[id])));
    const f = new T.Mesh(G.face, new T.MeshPhongMaterial({ map: faceTex(id), shininess: 50, specular: '#555555' })); f.position.z = 0.055; g.add(f);
  }
  return g;
}

// cada parte: [forma, cor, x, y, z, inclinação]
const HATS = {
  bone: c => [[G.cap, c, 0, 0.06, 0, 0], [G.brim, c, 0, 0.13, 0.36, 0]],
  balde: c => [[G.bucket, c, 0, 0.42, 0, 0], [G.bucketBrim, c, 0, 0.2, 0, 0]],
  black: () => [[G.afro, '#231a17', 0, 0.24, -0.13, 0]],
  coque: () => [[G.hair, '#3a2218', 0, 0.04, -0.06, -0.35], [G.bun, '#3a2218', 0, 0.55, -0.12, 0]],
  fone: c => [[G.hair, '#2a1c16', 0, 0.03, -0.05, -0.3], [G.phone, c, 0, 0.06, 0, 0], [G.pad, c, 0.5, 0, 0, 0], [G.pad, c, -0.5, 0, 0, 0]],
};
const painted = new T.MeshLambertMaterial({ vertexColors: true });
const built = {};
/** Junta partes numa malha; o mesmo personagem reaproveita a forma já pronta. */
const solid = (key, parts) => new T.Mesh(built[key] || (built[key] = merge(parts.map(([g, c, x = 0, y = 0, z = 0, r = 0]) => [g.clone().rotateX(r).translate(x, y, z), c]))), painted);
const LOOKS = [
  { skin: '#a86b45', hat: 'bone', cap: '#ffc629', short: '#20262e' },
  { skin: '#e3a77d', hat: 'balde', cap: '#ffc629', short: '#1557c0', shirt: '#12a594', name: 'Tico' },
  { skin: '#6f4430', hat: 'black', cap: '#fff', short: '#f7fbff', shirt: '#ff7a30', name: 'Dona Bia' },
  { skin: '#c98b5e', hat: 'coque', cap: '#fff', short: '#20262e', shirt: '#7b5bd6', name: 'Nina' },
  { skin: '#8a5638', hat: 'fone', cap: '#f0437a', short: '#4a5561', shirt: '#ffc629', name: 'Zeca' },
  { skin: '#efc3a0', hat: 'bone', cap: '#1557c0', short: '#f0437a', shirt: '#f7fbff', name: 'Juca' },
];
export const botName = i => LOOKS[i % LOOKS.length].name || 'Você';

export class Person {
  constructor(i, shirt, lid) {
    const k = i % LOOKS.length, L = LOOKS[k], g = this.root = new T.Group(); this.color = shirt || L.shirt || SHIRTS[0];
    const body = this.body = new T.Group(); g.add(body);
    const torso = new T.Mesh(G.torso, this.shirt = lam(this.color)), hip = new T.Mesh(G.hip, lam(L.short)); torso.position.y = 1.18; hip.position.y = 0.83; body.add(torso, hip);
    const head = this.head = solid('cabeca' + k, [[G.head, L.skin], ...HATS[L.hat](L.cap)]); head.position.y = 1.98; body.add(head);
    this.eyes = solid('olhos', [[G.eye, '#15181c', 0.17, 0, 0.43], [G.eye, '#15181c', -0.17, 0, 0.43]]); this.eyes.position.y = 0.02; head.add(this.eyes);
    const shoe = L.cap === '#fff' ? '#f7fbff' : L.cap;
    this.legs = [-1, 1].map(s => { const l = solid('perna' + k, [[G.leg, L.skin], [G.foot, shoe]]); l.position.set(s * 0.19, 0.72, 0); g.add(l); return l; });
    this.arms = [-1, 1].map(s => { const a = solid('braco' + k, [[G.arm, L.skin], [G.hand, L.skin, 0, -0.55, 0]]); a.position.set(s * 0.47, 1.5, 0); body.add(a); return a; });
    this.lidSlot = new T.Group(); g.add(this.lidSlot); this.setLid(lid || LIDS[(i * 2) % 5].id);
    for (const o of [torso, head, ...this.legs]) o.castShadow = true;
    this.phase = i; this.spin = 0; this.guard = 0;
  }
  setLid(id) { if (this.lidId === id) return; this.lidId = id; this.lidSlot.clear(); this.lidSlot.add(this.lid = makeLid(id)); this.lid.traverse(o => { o.castShadow = o.isMesh; }); }
  setShirt(c) { this.color = c; this.shirt.color.set(c); }

  update(p, dt, t) {
    const g = this.root, v = Math.hypot(p.vx, p.vz), run = Math.min(1, v / 8);
    g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw;
    if (!p.alive) { // sai rodando e some
      g.visible = p.gone < 1.1; this.body.rotation.x = -p.gone * 7; g.scale.setScalar(Math.max(0.01, 1 - Math.max(0, p.gone - 0.6) * 2)); return;
    }
    g.visible = true; g.scale.setScalar(1);
    this.phase += dt * (3 + v * 1.55);
    // corre de lado ou de costas conforme para onde anda em relação a onde olha
    const f = (p.vx * Math.sin(p.yaw) + p.vz * Math.cos(p.yaw)) / (v || 1), s = (p.vx * Math.cos(p.yaw) - p.vz * Math.sin(p.yaw)) / (v || 1), w = Math.sin(this.phase) * run;
    if (p.ground) this.legs.forEach((l, i) => { const k = i ? -w : w; l.rotation.set(k * 0.95 * f, 0, -k * 0.6 * s); l.position.y = 0.72 + Math.max(0, (i ? 1 : -1) * Math.cos(this.phase)) * 0.12 * run; });
    else { this.legs[0].rotation.set(-0.9, 0, 0); this.legs[1].rotation.set(0.5, 0, 0); }
    const bob = p.ground ? Math.abs(Math.cos(this.phase)) * 0.09 * run + Math.sin(t * 2.4 + this.phase * 0.01) * 0.018 : 0;
    this.body.position.y = bob; this.body.rotation.set((p.dash > 0 ? 0.55 : 0.16 * run) * f, 0, -0.14 * run * s);
    const on = p.block > 0 || p.swing > 0 ? 1 : 0, aim = on || p.pose || 0; this.guard += (aim - this.guard) * (1 - Math.exp(-dt * (on ? 60 : 11)));
    const q = this.guard;
    this.arms[0].rotation.set(-w * 0.8, 0, -0.18 - q * 0.5); this.arms[1].rotation.set(w * 0.8 * (1 - q) - q * 1.6, 0, 0.14 - q * 0.5);
    // a tampa sai do lado do corpo e vai para a frente
    this.spin = on ? this.spin + dt * 16 : 0;
    this.lidSlot.position.set(0.62 * (1 - q), 1.0 + bob + q * 0.32, 0.24 + q * 0.62); this.lidSlot.rotation.set(0, (1 - q) * 1.1, 0); this.lidSlot.scale.setScalar(0.86 + q * 0.62); this.lid.rotation.z = this.spin;
    this.head.rotation.x = p.y > 0.3 ? -0.2 : 0; const blink = (t + this.phase * 0.01) % 3.4 < 0.1 ? 0.1 : 1; this.eyes.scale.y = blink;
  }
}
