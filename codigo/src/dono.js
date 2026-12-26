// Os poderes do dono: vidas de cada pessoa ou bot, reviver alguém na hora, quem volta sozinho, o ritmo da bola e acabar a rodada.
// Tudo passa pela sala (src/sala.js), e cada celular só obedece a quem o servidor diz que é o dono.
import { limpaRegra } from './sala.js';
const cria = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };

/** C: $, on (Online), store, save, sim(), nomeDe(i), steps(), foco(), marca(botão), toque(), aberta(): a pausa está na tela? */
export function dono(C) {
  const { $, on, store, save } = C; let chave = '', T = [], espera = 0; const R = () => store.regra || (store.regra = limpaRegra()), fila = () => { clearTimeout(espera); espera = setTimeout(manda, 250); }, manda = () => { clearTimeout(espera); espera = 0; if (on.sala) on.sala.dita(R()); }; // vários toques seguidos viram um recado só
  const muda = o => { store.regra = limpaRegra({ ...R(), ...o }); save(); fila(); C.steps(); textos(); }, vale = () => !!on.sala && on.sala.souDono, lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const quantas = (p, r = R()) => r.v[p.net] || r.vidas || p.max;
  function bt(t, id, f, rot) { const b = cria('button', '', t); b.dataset.id = id; if (rot) b.setAttribute('aria-label', rot); b.onclick = () => { C.toque(); f(); }; return b; }
  /** Uma linha para cada um que está na rodada. Só refaz a lista quando alguém entra, sai, cai ou volta. */
  function tela() {
    const box = $('#pdono'), v = C.aberta() && vale(); if (box.hidden === v) box.hidden = !v; if (!v) { chave = ''; return; } const S = C.sim(), L = S && S.mode === 'online' ? S.people.filter(p => !p.fora) : [], k = L.map(p => p.net + (p.alive ? 1 : 0)).join(); if (k !== chave) { chave = k; const f = C.foco(), ul = $('#pvidas'), marca = f && ul.contains(f) ? f.dataset.id : null; ul.innerHTML = ''; T = [];
      for (const p of L) { const d = cria('div', 'linha' + (p.alive ? '' : ' caiu')), q = cria('p'), n = cria('b', '', C.nomeDe(p.id)), s = cria('span'); n.setAttribute('translate', 'no'); q.append(n, s); const a = cria('div', 'passo'), x = cria('b'); a.append(bt('−', 'm' + p.net, () => muda({ v: { ...R().v, [p.net]: lim(quantas(p) - 1, 1, 9) } }), 'Less'), x, bt('+', 'M' + p.net, () => muda({ v: { ...R().v, [p.net]: lim(quantas(p) + 1, 1, 9) } }), 'More')); d.append(q); if (!p.alive) { const r = bt('Revive', 'r' + p.net, () => on.sala && on.sala.ordena('r', p.net)); r.className = 'baixo'; d.append(r); } d.append(a); ul.append(d); T.push([p, s, x]); }
      if (marca) C.marca(ul.querySelector(`[data-id="${marca}"]`)); }
    textos();
  }
  const poe = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  function textos() { for (const [p, s, x] of T) { poe(s, p.alive ? '♥ ' + p.lives : p.retorno ? '…' : ''); poe(x, String(quantas(p))); } telaRegra(); }
  function telaRegra() { const r = R(), v = r.volta, t = v || Object.keys(r.v).length ? (v === 2 ? 'It stops after 3 minutes, so the round can end. ' : '') + 'These rounds do not count as wins or losses.' : 'Normal is 2 lives, or 3 when only two are playing. Not used in tournaments.'; for (const e of [$('#dregra'), $('#pregra')]) poe(e, t); }
  return {
    tela, telaRegra, manda, /** Vidas de cada um só valem nesta visita à sala. */ sai() { if (store.regra) { store.regra = limpaRegra({ ...store.regra, v: {} }); save(); } },
    OPT: { vidasOn: { text: () => R().vidas || 'Normal', move: d => muda({ vidas: lim(R().vidas + d, 0, 9), v: {} }) }, voltaOn: { text: () => ['Off', 'Only me', 'Everyone'][R().volta], move: d => muda({ volta: lim(R().volta + d, 0, 2) }) }, ritmoOn: { text: () => ['Slow', 'Normal', 'Fast', 'Very fast'][R().ritmo], move: d => muda({ ritmo: lim(R().ritmo + d, 0, 3) }) } },
    GO: { novaRodada: () => { if (vale()) on.sala.ordena('f'); } },
    texto: (r = R()) => [r.volta === 2 ? 'Everyone comes back after falling.' : r.volta ? 'The owner comes back after falling.' : '', r.ritmo !== 1 ? ['The ball is slow.', '', 'The ball is fast.', 'The ball is very fast.'][r.ritmo] : '', r.vidas ? `Lives: ${r.vidas}.` : ''].filter(Boolean).join(' '),
  };
}
