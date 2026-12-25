import * as T from 'three'; import { makeWorld, loadImages } from '../../src/world.js'; import { loadPeople, Person } from '../../src/people.js'; import { ESTILOS } from '../../src/estilos.js';
(async () => {
  const E = window.E = ESTILOS[new URLSearchParams(location.search).get('e') || 'selva']; await loadImages(Object.keys(window.DADOS).filter(k => window.DADOS[k].startsWith('data:')), () => {}); loadPeople(E);
  const gl = new T.WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: true, preserveDrawingBuffer: true }); gl.setSize(innerWidth, innerHeight, false); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = E.exposicao;
  const s = new T.Scene(), cam = new T.PerspectiveCamera(54, innerWidth / innerHeight, 0.1, 600), w = makeWorld(s, gl, E); w.px(innerHeight);
  const sun = new T.DirectionalLight(...E.luzSol), hemi = new T.HemisphereLight(...E.luzCeu); sun.position.copy(E.sol).multiplyScalar(30); s.add(sun, hemi); const pm = new T.PMREMGenerator(gl); s.environment = pm.fromCubemap(w.cubo.texture).texture; s.environmentIntensity = E.ambiente;
  const ps = [0, 1, 2, 3, 4, 5].map(i => { const p = new Person(i); s.add(p.root); return p; });
  window.gente = (L, dt = 1 / 30, n = 12) => ps.forEach((p, i) => { const o = { alive: true, ground: true, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, block: 0, swing: 0, dash: 0, gone: 0, ...(L[i] || { x: 99 }) }; if (o.arma) p.setArma(o.arma); for (let k = 0; k < (o.n || n); k++) p.update(o, dt, k * dt, o.mood); });
  window.ps = ps; window.foto = (p, l, t = 3, ex, fov) => { if (ex) gl.toneMappingExposure = ex; cam.fov = fov || 54; cam.updateProjectionMatrix(); cam.position.set(...p); cam.lookAt(...l); w.update(t); gl.render(s, cam); return gl.info.render; }; window.pronto = 1;
})().catch(e => { window.erro = String(e.stack || e); });
