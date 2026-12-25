// O cenário: uma quadra pintada em cima da laje, com pneus em volta, morro e pipas.
import * as T from 'three';
import { R } from './sim.js';

export const TINTA = { azul: '#1557c0', amarelo: '#ffc629', rosa: '#f0437a', agua: '#12a594', cal: '#f7fbff', tinta: '#0e2a47' };

export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

const rnd = (seed => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296))(11);
const pick = a => a[Math.floor(rnd() * a.length)];

/** Junta várias formas simples, cada uma com sua cor, numa malha só: menos trabalho para o celular. */
export function merge(parts) {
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

export function makeWorld(scene) {
  scene.fog = new T.Fog('#bfe6ee', 70, 230);
  // céu em degradê
  const sky = new T.Mesh(new T.SphereGeometry(240, 24, 14), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying float h; void main(){ vec3 a = vec3(.93,.95,.84), b = vec3(.48,.80,.93), c = vec3(.09,.45,.78); vec3 k = h < .22 ? mix(a,b,smoothstep(-.02,.22,h)) : mix(b,c,smoothstep(.22,.85,h)); gl_FragColor = vec4(k,1.); }',
  }));
  scene.add(sky);

  const hemi = new T.HemisphereLight('#dff4ff', '#6f7f8c', 1.75), sun = new T.DirectionalLight('#fff1cf', 2.5);
  sun.position.set(18, 34, 14); sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 5, far: 80 }); sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.05;
  scene.add(hemi, sun);

  const floor = new T.Mesh(new T.CircleGeometry(R + 1.2, 72).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: court() }));
  floor.position.y = 0.01; floor.receiveShadow = true; scene.add(floor);

  const flat = new T.MeshLambertMaterial({ vertexColors: true });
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
    sun, floor,
    update(t) {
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
