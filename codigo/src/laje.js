// Estilo Laje, o primeiro do jogo: uma quadra pintada em cima da laje, com pneus em volta, morro e pipas; bonecos e armas de formas simples.
import * as T from 'three';
import { R } from './sim.js';

const TINTA = { azul: '#1557c0', amarelo: '#ffc629', rosa: '#f0437a', agua: '#12a594', cal: '#f7fbff', tinta: '#0e2a47' };

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

const rnd = (seed => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296))(11);
const pick = a => a[Math.floor(rnd() * a.length)];

/** Junta várias formas simples, cada uma com sua cor, numa malha só: menos trabalho para o celular. */
function merge(parts) {
  let n = 0, m = 0;
  for (const [g] of parts) { n += g.attributes.position.count; m += g.index.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), idx = n > 65535 ? new Uint32Array(m) : new Uint16Array(m);
  const c = new T.Color(); let v = 0, k = 0;
  for (const [g, color] of parts) {
    c.set(color); pos.set(g.attributes.position.array, v * 3); nor.set(g.attributes.normal.array, v * 3);
    for (let i = 0; i < g.attributes.position.count; i++) col.set([c.r, c.g, c.b], (v + i) * 3);
    for (let i = 0; i < g.index.count; i++) idx[k++] = g.index.array[i] + v;
    v += g.attributes.position.count;
  }
  const o = new T.BufferGeometry();
  o.setAttribute('position', new T.BufferAttribute(pos, 3)); o.setAttribute('normal', new T.BufferAttribute(nor, 3)); o.setAttribute('color', new T.BufferAttribute(col, 3)); o.setIndex(new T.BufferAttribute(idx, 1));
  return o;
}
const box = (w, h, d, x, y, z, ry = 0) => new T.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z);
const cyl = (a, b, h, x, y, z, s = 12) => new T.CylinderGeometry(a, b, h, s).translate(x, y, z);

function court() {
  return canvasTex(1024, 1024, (g, w) => {
    const c = w / 2, k = c / (R + 1.2), disc = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(c, c, r * k, 0, 7); g.fill(); };
    const ring = (r, l, f) => { g.strokeStyle = f; g.lineWidth = l * k; g.beginPath(); g.arc(c, c, r * k, 0, 7); g.stroke(); };
    disc(R + 1.2, '#8d8f94'); disc(R, '#17639b'); disc(R - 5.5, '#1c74b0');
    ring(R - 0.35, 0.7, TINTA.amarelo); ring(R - 5.5, 0.22, TINTA.cal);
    g.fillStyle = TINTA.cal; g.fillRect(c - (R - 0.7) * k, c - 0.11 * k, (R - 0.7) * 2 * k, 0.22 * k);
    disc(5.4, TINTA.agua); ring(5.4, 0.22, TINTA.cal);
    // a tampa pintada no meio da quadra
    disc(3.9, TINTA.cal); disc(3.6, TINTA.amarelo); ring(2.7, 0.14, TINTA.tinta); disc(1.15, TINTA.tinta); disc(0.85, TINTA.cal);
    // marcas de uso na tinta
    for (let i = 0; i < 900; i++) { const a = rnd() * 7, r = Math.sqrt(rnd()) * R * k, s = 1 + rnd() * 5; g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(5,30,55,.07)'; g.beginPath(); g.ellipse(c + Math.cos(a) * r, c + Math.sin(a) * r, s * 2, s, a, 0, 7); g.fill(); }
  });
}

export function fazLaje(scene) {
  scene.fog = new T.Fog('#bfe6ee', 70, 230);
  // céu em degradê
  const sky = new T.Mesh(new T.SphereGeometry(240, 24, 14), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying float h; void main(){ vec3 a = vec3(.93,.95,.84), b = vec3(.48,.80,.93), c = vec3(.09,.45,.78); vec3 k = h < .22 ? mix(a,b,smoothstep(-.02,.22,h)) : mix(b,c,smoothstep(.22,.85,h)); gl_FragColor = vec4(k,1.); }',
  }));
  scene.add(sky);

  const floor = new T.Mesh(new T.CircleGeometry(R + 1.2, 72).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: court() }));
  floor.position.y = 0.01; floor.receiveShadow = true; scene.add(floor);

  const flat = new T.MeshLambertMaterial({ vertexColors: true }); let rt = 0;
  const parts = [[box(66, 5, 66, 0, -2.52, 0), '#a3a39f']];
  // mureta pintada em volta da laje
  const wall = ['#f3f0ea', TINTA.agua];
  for (let s = 0; s < 4; s++) for (let i = 0; i < 11; i++) {
    const g = new T.BoxGeometry(6, 1.5, 0.5).translate(-30 + i * 6, 0.75, -32.7).rotateY(s * Math.PI / 2);
    parts.push([g, wall[i % 2]]);
  }
  // caixas-d'água e varais nos cantos da laje
  for (const [x, z] of [[-26, -26], [26, 26], [-26.5, 24]]) {
    parts.push([box(6, 1.6, 6, x, 0.8, z), '#c96a45'], [cyl(2.6, 2.2, 2.7, x, 2.95, z, 16), '#1c66d6'], [cyl(2.75, 2.75, 0.35, x, 4.45, z, 16), '#3a86ee'], [cyl(0.6, 0.6, 0.25, x, 4.7, z, 10), '#1c66d6']);
  }
  parts.push([cyl(0.12, 0.12, 6, 21, 3, -29), '#59636e'], [cyl(0.12, 0.12, 6, 29.5, 3, -19), '#59636e']);
  const cloth = ['#f0437a', '#ffc629', '#f7fbff', '#12a594', '#ff7a30', '#7b5bd6'];
  for (let i = 0; i < 6; i++) { const t = (i + 0.7) / 6.4; parts.push([box(1.25, 1.5 + (i % 3) * 0.35, 0.06, 21 + 8.5 * t, 4.7 - (i % 3) * 0.17, -29 + 10 * t, -0.866), cloth[i]]); }
  parts.push([box(13.1, 0.05, 0.05, 25.25, 5.55, -24, -0.866), '#eeeeee']);

  // casas subindo o morro: cada uma com janelas, algumas com caixa-d'água
  const cores = ['#f28c6a', '#ffd166', '#7fd1ae', '#5fb7e5', '#f7a8c4', '#d9e2e8', '#e2725b', '#b8d96b', '#c98f6b', '#f5f1e6'];
  const luz = ['#24415e', '#24415e', '#ffe08a'];
  for (let i = 0; i < 190; i++) {
    const a = rnd() * Math.PI * 2, d = 46 + Math.pow(rnd(), 0.8) * 92, hill = Math.max(0, Math.cos(a - 3.5)) * (d - 40) * 0.42 + Math.max(0, Math.cos(a - 0.7)) * (d - 55) * 0.2;
    const w = 6 + rnd() * 6, h = 5 + rnd() * 7, dep = 6 + rnd() * 5, x = Math.sin(a) * d, z = Math.cos(a) * d, y = -11 + hill, ry = a + (rnd() - 0.5) * 0.5;
    const put = g => g.rotateY(ry).translate(x, y, z);
    parts.push([put(new T.BoxGeometry(w, h + 30, dep).translate(0, h / 2 - 15, 0)), pick(cores)], [put(new T.BoxGeometry(w + 0.6, 0.5, dep + 0.6).translate(0, h + 0.2, 0)), '#b9b4aa']);
    const cols = 2 + (w > 9), rows = 1 + (h > 7.5);
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) parts.push([put(new T.BoxGeometry(1.5, 1.7, 0.2).translate((c - (cols - 1) / 2) * (w / cols), h - 2.2 - r * 3.4, -dep / 2)), pick(luz)]);
    if (rnd() < 0.42) parts.push([put(new T.CylinderGeometry(1.3, 1.1, 1.7, 10).translate(w * 0.22, h + 1.3, 0)), '#1c66d6'], [put(new T.CylinderGeometry(1.38, 1.38, 0.25, 10).translate(w * 0.22, h + 2.2, 0)), '#3a86ee']);
  }
  const city = new T.Mesh(merge(parts), flat); city.receiveShadow = true; city.matrixAutoUpdate = false; scene.add(city);

  // pneus pintados marcam o limite
  const n = 72, tires = new T.InstancedMesh(new T.TorusGeometry(0.72, 0.29, 7, 14), new T.MeshLambertMaterial(), n), m = new T.Matrix4(), col = new T.Color();
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; m.makeRotationY(a).setPosition(Math.sin(a) * (R + 0.75), 0.18, Math.cos(a) * (R + 0.75)); tires.setMatrixAt(i, m); tires.setColorAt(i, col.set([TINTA.amarelo, TINTA.cal, TINTA.rosa][i % 3])); }
  tires.frustumCulled = false; scene.add(tires);

  // morros ao fundo e nuvens
  const far = new T.MeshBasicMaterial({ color: '#8cc3b4', fog: false }), hills = new T.Shape(); hills.moveTo(-1, -1);
  const back = new T.Mesh(new T.CylinderGeometry(232, 232, 80, 64, 1, true), far); // topo recortado em ondas
  const p = back.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { const a = Math.atan2(p.getX(i), p.getZ(i)); p.setY(i, 24 + 13 * Math.sin(a * 3 + 1) + 9 * Math.sin(a * 7) + 4 * Math.sin(a * 13)); }
  far.side = T.BackSide; back.position.y = -20; scene.add(back);
  const puff = [], cloudMat = new T.MeshBasicMaterial({ color: '#ffffff', fog: false, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28 + rnd() * 0.4, y = 62 + rnd() * 50, x = Math.sin(a) * 195, z = Math.cos(a) * 195; for (let j = 0; j < 4; j++) puff.push([new T.SphereGeometry(7 + rnd() * 7, 10, 7).scale(1.5, 0.62, 1.5).translate(x + (j - 1.5) * 10 * Math.cos(a), y + rnd() * 4, z - (j - 1.5) * 10 * Math.sin(a)), '#fff']); }
  const clouds = new T.Mesh(merge(puff), cloudMat); scene.add(clouds);

  // pipas
  const kites = [];
  const kg = new T.BufferGeometry(); kg.setAttribute('position', new T.Float32BufferAttribute([0, 1.5, 0, 1.15, 0.35, 0, 0, -1.5, 0, -1.15, 0.35, 0], 3)); kg.setIndex([0, 2, 1, 0, 3, 2]);
  for (let i = 0; i < 8; i++) {
    const g = new T.Group(), c = cloth[i % 6], a = i * 0.785 + 0.3, d = 48 + rnd() * 26;
    g.add(new T.Mesh(kg, new T.MeshBasicMaterial({ color: c, side: T.DoubleSide, fog: false })));
    for (let j = 0; j < 4; j++) { const q = new T.Mesh(new T.PlaneGeometry(0.5, 0.35), new T.MeshBasicMaterial({ color: j % 2 ? '#fff' : c, side: T.DoubleSide, fog: false })); q.position.y = -2.3 - j * 0.8; g.add(q); }
    g.scale.setScalar(1.7); g.userData = { a, d, y: 21 + rnd() * 17, f: rnd() * 6 }; scene.add(g); kites.push(g);
  }
  return {
    cubo: null, imagemChao: null, capim() {}, menu() {}, px() {},
    update(dt) {
      const t = rt += dt;
      clouds.rotation.y = t * 0.0025;
      for (const g of kites) {
        const u = g.userData, a = u.a + Math.sin(t * 0.21 + u.f) * 0.09;
        g.position.set(Math.sin(a) * u.d, u.y + Math.sin(t * 0.6 + u.f) * 2.2, Math.cos(a) * u.d);
        g.rotation.set(0.25, a + Math.PI, Math.sin(t * 1.3 + u.f) * 0.35);
        for (let j = 1; j < 5; j++) g.children[j].position.x = Math.sin(t * 4 + u.f - j) * 0.16 * j;
      }
    },
  };
}

// ================================================================ bonecos
const built = {}, lam = color => new T.MeshLambertMaterial({ color });
const G = {
  torso: new T.CapsuleGeometry(0.4, 0.42, 4, 14), hip: new T.CylinderGeometry(0.435, 0.41, 0.36, 14), head: new T.SphereGeometry(0.46, 18, 14),
  leg: new T.CapsuleGeometry(0.15, 0.3, 3, 8).translate(0, -0.26, 0), foot: new T.BoxGeometry(0.27, 0.13, 0.48).translate(0, -0.6, 0.07), arm: new T.CapsuleGeometry(0.115, 0.4, 3, 8).translate(0, -0.26, 0),
  eye: new T.SphereGeometry(0.066, 8, 6).scale(1, 1.35, 0.5), hand: new T.SphereGeometry(0.15, 8, 6),
  cap: new T.SphereGeometry(0.5, 16, 8, 0, 6.3, 0, 1.45), brim: new T.CylinderGeometry(0.36, 0.36, 0.06, 14, 1, false, -1.57, 3.14).scale(1, 1, 1.35),
  bucket: new T.CylinderGeometry(0.4, 0.5, 0.36, 14), bucketBrim: new T.CylinderGeometry(0.5, 0.72, 0.14, 14), afro: new T.SphereGeometry(0.62, 12, 9),
  bun: new T.SphereGeometry(0.24, 10, 8), hair: new T.SphereGeometry(0.5, 14, 9, 0, 6.3, 0, 1.55), phone: new T.TorusGeometry(0.5, 0.06, 6, 16, 3.14), pad: new T.CylinderGeometry(0.19, 0.19, 0.14, 12).rotateZ(1.57),
  lid: new T.CylinderGeometry(0.72, 0.76, 0.09, 26).rotateX(1.57), dome: new T.SphereGeometry(0.95, 24, 6, 0, 6.3, 0, 0.82).translate(0, -0.64, 0).rotateX(1.57), knob: new T.CylinderGeometry(0.15, 0.1, 0.17, 12).rotateX(1.57), face: new T.CircleGeometry(0.72, 28),
};

const LIDS = [
  { id: 'panela', name: 'Tampa de panela', need: 0 },
  { id: 'calota', name: 'Calota', need: 10 },
  { id: 'pandeiro', name: 'Pandeiro', need: 20 },
  { id: 'bueiro', name: 'Tampa de bueiro', need: 35 },
  { id: 'vinil', name: 'Disco de vinil', need: 50 },
];

const LID_ART = {
  calota(g, w) { const c = w / 2; circ(g, c, c, c, '#c8d0d8'); circ(g, c, c, c * 0.86, '#8f9aa5'); for (let i = 0; i < 7; i++) { g.save(); g.translate(c, c); g.rotate(i / 7 * 6.283); g.fillStyle = '#eef3f7'; g.beginPath(); g.moveTo(-c * 0.12, 0); g.lineTo(-c * 0.2, -c * 0.84); g.lineTo(c * 0.2, -c * 0.84); g.lineTo(c * 0.12, 0); g.fill(); g.restore(); } circ(g, c, c, c * 0.24, '#5d6873'); circ(g, c, c, c * 0.16, '#d9e0e6'); },
  pandeiro(g, w) { const c = w / 2; circ(g, c, c, c, '#c0392b'); for (let i = 0; i < 10; i++) circ(g, c + Math.cos(i * 0.6283) * c * 0.88, c + Math.sin(i * 0.6283) * c * 0.88, c * 0.085, '#ffd36b'); circ(g, c, c, c * 0.77, '#f3e4c6'); circ(g, c, c, c * 0.4, '#e7d1a5'); },
  bueiro(g, w) { const c = w / 2; circ(g, c, c, c, '#4b525a'); circ(g, c, c, c * 0.9, '#6b747d'); g.save(); g.beginPath(); g.arc(c, c, c * 0.84, 0, 7); g.clip(); g.strokeStyle = '#3f464d'; g.lineWidth = w * 0.035; for (let i = -9; i < 20; i++) { g.beginPath(); g.moveTo(i * w / 9, 0); g.lineTo((i + 9) * w / 9, w); g.moveTo(i * w / 9, w); g.lineTo((i + 9) * w / 9, 0); g.stroke(); } g.restore(); circ(g, c, c, c * 0.26, '#4b525a'); circ(g, c, c, c * 0.17, '#7d8790'); },
  vinil(g, w) { const c = w / 2; circ(g, c, c, c, '#15181c'); g.strokeStyle = '#343a42'; g.lineWidth = w * 0.008; for (let r = 0.42; r < 0.95; r += 0.065) { g.beginPath(); g.arc(c, c, c * r, 0, 7); g.stroke(); } circ(g, c, c, c * 0.34, TINTA.amarelo); circ(g, c, c, c * 0.2, TINTA.rosa); circ(g, c, c, c * 0.045, '#15181c'); g.fillStyle = 'rgba(255,255,255,.13)'; g.beginPath(); g.moveTo(c, c); g.arc(c, c, c * 0.95, -1.1, -0.6); g.fill(); g.beginPath(); g.moveTo(c, c); g.arc(c, c, c * 0.95, 2.04, 2.54); g.fill(); },
  panela(g, w) { const c = w / 2; circ(g, c, c, c, '#98a5b1'); circ(g, c, c, c * 0.93, '#d3dbe2'); circ(g, c, c, c * 0.72, '#e8eef2'); circ(g, c, c, c * 0.26, '#20262e'); circ(g, c, c, c * 0.17, '#4a5561'); },
};
function circ(g, x, y, r, f) { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
const faces = {};
const faceTex = id => faces[id] || (faces[id] = canvasTex(256, 256, g => LID_ART[id](g, 256)));

function makeLid(id) {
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

// ---------- espadas e armas de festa: a mão fica na origem; lâmina e cano apontam para +z
const MADE = '#c98a4b', ESC = '#8a5a2c';
const lam3 = (w, h, l, z, c, bico) => { const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w / 2, l - bico); s.lineTo(0, l); s.lineTo(w / 2, l - bico); s.lineTo(w / 2, 0); const g = new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).translate(0, 0, -h / 2).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(0, 0, z); const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); return [g, c]; };
const cx = (w, h, d, x, y, z, c) => [new T.BoxGeometry(w, h, d).translate(x, y, z), c], ci = (a, b, l, y, z, c, s = 14) => [new T.CylinderGeometry(a, b, l, s).rotateX(Math.PI / 2).translate(0, y, z), c];
const FEITAS = {
  espada0: () => [lam3(0.24, 0.10, 1.15, 0.2, MADE, 0.22), cx(0.14, 0.46, 0.10, 0, 0, 0.18, ESC), ci(0.055, 0.055, 0.38, 0, -0.03, '#f0437a'), cx(0.11, 0.05, 0.2, 0, 0, 0.62, '#f0437a')],
  espada1: () => [lam3(0.26, 0.07, 1.3, 0.2, '#cfd8df', 0.3), cx(0.08, 0.05, 0.9, 0, 0, 0.68, '#9aa7b3'), cx(0.16, 0.54, 0.10, 0, 0, 0.18, '#1557c0'), ci(0.055, 0.055, 0.4, 0, -0.04, '#20262e'), [new T.SphereGeometry(0.09, 10, 8).translate(0, 0, -0.27), '#1557c0']],
  espada2: () => [lam3(0.34, 0.08, 1.45, 0.2, '#ffc629', 0.36), cx(0.09, 0.08, 1.0, 0, 0, 0.74, '#fff0b8'), cx(0.18, 0.66, 0.12, 0, 0, 0.18, '#f0437a'), ci(0.06, 0.06, 0.42, 0, -0.04, '#0e2a47'), [new T.SphereGeometry(0.11, 10, 8).translate(0, 0, -0.29), '#12a594']],
  arma0: () => [cx(0.13, 0.17, 0.5, 0, 0.12, 0.22, '#12a594'), cx(0.12, 0.3, 0.15, 0, -0.05, 0, '#ffc629'), ci(0.075, 0.075, 0.14, 0.13, 0.52, '#ff7a30'), ci(0.1, 0.1, 0.05, 0.13, 0.6, '#f7fbff'), [new T.SphereGeometry(0.11, 10, 8).translate(0, 0.24, 0.08), '#f0437a']],
  arma1: () => [ci(0.13, 0.11, 0.62, 0.11, 0.3, '#f0437a'), ci(0.2, 0.13, 0.2, 0.11, 0.68, '#ffc629'), ci(0.135, 0.135, 0.07, 0.11, 0.18, '#f7fbff'), ci(0.137, 0.137, 0.07, 0.11, 0.4, '#1557c0'), cx(0.11, 0.3, 0.14, 0, -0.06, 0, '#0e2a47')],
  arma2: () => [ci(0.19, 0.19, 0.95, 0.14, 0.34, '#1557c0', 18), ci(0.25, 0.19, 0.16, 0.14, 0.88, '#ffc629', 18), ci(0.21, 0.21, 0.08, 0.14, 0.1, '#ffc629', 18), ci(0.21, 0.21, 0.08, 0.14, 0.5, '#f0437a', 18), [new T.SphereGeometry(0.2, 12, 8).translate(0, 0.14, -0.14), '#f0437a'], cx(0.12, 0.26, 0.14, 0, -0.08, 0, '#0e2a47')],
};
const BOCA = { espada0: 1.35, espada1: 1.5, espada2: 1.65, arma0: 0.66, arma1: 0.82, arma2: 1.0 };
export function armaLaje({ tipo, mod }) {
  if (tipo === 'escudo') return makeLid(LIDS[mod].id); const n = (tipo === 'espada' ? 'espada' : 'arma') + mod, m = new T.Mesh(built[n] || (built[n] = merge(FEITAS[n]())), painted2); m.userData.ponta = new T.Vector3(0, tipo === 'fogo' ? 0.12 : 0, BOCA[n]); return m;
}
const painted2 = new T.MeshPhongMaterial({ vertexColors: true, shininess: 40, specular: '#444444' });

// cada parte: [forma, cor, x, y, z, inclinação]
const HATS = {
  bone: c => [[G.cap, c, 0, 0.06, 0, 0], [G.brim, c, 0, 0.13, 0.36, 0]],
  balde: c => [[G.bucket, c, 0, 0.42, 0, 0], [G.bucketBrim, c, 0, 0.2, 0, 0]],
  black: () => [[G.afro, '#231a17', 0, 0.24, -0.13, 0]],
  coque: () => [[G.hair, '#3a2218', 0, 0.04, -0.06, -0.35], [G.bun, '#3a2218', 0, 0.55, -0.12, 0]],
  fone: c => [[G.hair, '#2a1c16', 0, 0.03, -0.05, -0.3], [G.phone, c, 0, 0.06, 0, 0], [G.pad, c, 0.5, 0, 0, 0], [G.pad, c, -0.5, 0, 0, 0]],
};
const painted = new T.MeshLambertMaterial({ vertexColors: true });
/** Junta partes numa malha; o mesmo personagem reaproveita a forma já pronta. */
const solid = (key, parts) => new T.Mesh(built[key] || (built[key] = merge(parts.map(([g, c, x = 0, y = 0, z = 0, r = 0]) => [g.clone().rotateX(r).translate(x, y, z), c]))), painted);
const LOOKS = [
  { skin: '#a86b45', hat: 'bone', cap: '#ffc629', short: '#20262e', arma: ['escudo', 0] },
  { skin: '#e3a77d', hat: 'balde', cap: '#ffc629', short: '#1557c0', shirt: '#12a594', name: 'Tico', arma: ['escudo', 2] },
  { skin: '#6f4430', hat: 'black', cap: '#fff', short: '#f7fbff', shirt: '#ff7a30', name: 'Dona Bia', arma: ['espada', 0] },
  { skin: '#c98b5e', hat: 'coque', cap: '#fff', short: '#20262e', shirt: '#7b5bd6', name: 'Nina', arma: ['fogo', 1] },
  { skin: '#8a5638', hat: 'fone', cap: '#f0437a', short: '#4a5561', shirt: '#ffc629', name: 'Zeca', arma: ['escudo', 3] },
  { skin: '#efc3a0', hat: 'bone', cap: '#1557c0', short: '#f0437a', shirt: '#f7fbff', name: 'Juca', arma: ['espada', 2] },
];
export const nomeLaje = i => LOOKS[i % LOOKS.length].name || 'Você';

export class Boneco {
  constructor(i, shirt, weapon) {
    const k = i % LOOKS.length, L = LOOKS[k], g = this.root = new T.Group(); this.color = shirt || L.shirt || '#f0437a';
    const body = this.body = new T.Group(); g.add(body);
    const torso = new T.Mesh(G.torso, this.shirt = lam(this.color)), hip = new T.Mesh(G.hip, this.hipMat = lam(L.short)); torso.position.y = 1.18; hip.position.y = 0.83; body.add(torso, hip);
    const head = this.head = solid('cabeca' + k, [[G.head, L.skin], ...HATS[L.hat](L.cap)]); head.position.y = 1.98; body.add(head);
    this.eyes = solid('olhos', [[G.eye, '#15181c', 0.17, 0, 0.43], [G.eye, '#15181c', -0.17, 0, 0.43]]); this.eyes.position.y = 0.02; head.add(this.eyes);
    const shoe = L.cap === '#fff' ? '#f7fbff' : L.cap;
    this.legs = [-1, 1].map(s => { const l = solid('perna' + k, [[G.leg, L.skin], [G.foot, shoe]]); l.position.set(s * 0.19, 0.72, 0); g.add(l); return l; });
    this.arms = [-1, 1].map(s => { const a = solid('braco' + k, [[G.arm, L.skin], [G.hand, L.skin, 0, -0.55, 0]]); a.position.set(s * 0.47, 1.5, 0); body.add(a); return a; });
    this.lidSlot = new T.Group(); g.add(this.lidSlot); this.mao = new T.Group(); this.mao.position.set(0, -0.55, 0); this.mao.rotation.x = Math.PI / 2; this.arms[0].add(this.mao); this.setArma(weapon || { tipo: L.arma[0], mod: L.arma[1] });
    for (const o of [torso, head, ...this.legs]) o.castShadow = true;
    this.phase = i; this.spin = 0; this.guard = 0; this.bt = 9; this.rt = 9; this.vez = 0; this.hit = 0;
  }
  setArma(a) { if (this.arma && this.arma.tipo === a.tipo && this.arma.mod === a.mod) return; this.arma = { tipo: a.tipo, mod: a.mod }; this.lidSlot.clear(); this.mao.clear(); this.lid = armaLaje(a); this.lid.traverse(o => { o.castShadow = o.isMesh; }); (a.tipo === 'escudo' ? this.lidSlot : this.mao).add(this.lid); }
  setShade() {} hurt() { this.hit = 0.4; }
  dispose() { this.shirt.dispose(); this.hipMat.dispose(); }
  acerta() { this.rt = 0; }
  ponta(out) { this.root.updateMatrixWorld(true); return out.copy(this.lid.userData.ponta || out.set(0, 0, 0.1)).applyMatrix4(this.lid.matrixWorld); }
  setShirt(c) { this.color = c; this.shirt.color.set(c); }

  update(p, dt, t, mood) {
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
    const on = p.block > 0 || p.swing > 0 ? 1 : 0, tipo = this.arma.tipo, aim = on || (mood === 'mostra' ? 0.35 : 0); if (on && !this.on) { this.bt = 0; this.vez++; } this.on = on; this.bt += dt; this.rt += dt; this.guard += (aim - this.guard) * (1 - Math.exp(-dt * (on ? 60 : 11)));
    const q = this.guard;
    this.arms[0].rotation.set(-w * 0.8, 0, -0.18 - q * 0.5); if (tipo === 'escudo') this.arms[1].rotation.set(w * 0.8 * (1 - q) - q * 1.6, 0, 0.14 - q * 0.5);
    else if (tipo === 'espada') { // parada: lâmina para cima; no golpe, o braço corta de um lado ao outro
      const k = Math.min(1, this.bt / 0.16), e = 1 - (1 - k) ** 3, s = this.vez % 2 ? 1 : -1, a = this.bt < 0.45 ? Math.min(1, (0.45 - this.bt) / 0.15) : 0; this.arms[0].rotation.set((-0.95 + w * 0.3) * (1 - a) - 1.45 * a, 0, -0.2 * (1 - a) + a * s * (1.25 - 2.4 * e)); this.mao.rotation.x = Math.PI / 2 - (1 - a) * 1.0; this.body.rotation.y = a * s * (0.55 - 1.1 * e); this.arms[1].rotation.set(w * 0.8 - 0.3 * a, 0, 0.18 + a * 0.4);
    } else { const a = Math.max(q, this.rt < 0.4 ? 1 : 0), c = this.rt < 0.3 ? Math.exp(-this.rt * 11) : 0; this.arms[0].rotation.set(-0.75 * (1 - a) - 1.57 * a - c * 0.75 + w * 0.25 * (1 - a), 0, a * 0.30 - 0.1); this.arms[1].rotation.set(-0.6 * (1 - a) - 1.5 * a - c * 0.6, 0, -a * 0.62 - 0.1); this.body.rotation.x -= c * 0.25; }
    if (this.hit > 0) { this.hit -= dt; this.body.rotation.x -= this.hit * 1.4; }
    // a tampa sai do lado do corpo e vai para a frente
    this.spin = on ? this.spin + dt * 16 : 0;
    this.lidSlot.position.set(0.62 * (1 - q), 1.0 + bob + q * 0.32, 0.24 + q * 0.62); this.lidSlot.rotation.set(0, (1 - q) * 1.1, 0); this.lidSlot.scale.setScalar(0.86 + q * 0.62); if (tipo === 'escudo') this.lid.rotation.z = this.spin;
    this.head.rotation.x = p.y > 0.3 ? -0.2 : 0; const blink = (t + this.phase * 0.01) % 3.4 < 0.1 ? 0.1 : 1; this.eyes.scale.y = blink;
  }
}
