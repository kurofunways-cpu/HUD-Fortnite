// O que mudou em cada versão, para a tela "What's new". A mais nova em cima.
// Itens com srv só aparecem quando o servidor próprio está no ar (versao.json: online.servidor).
export const NOVAS = [
  { v: '6.0', add: [{ srv: 'Tournaments: join with a code, fight 1 vs 1 and the last one standing wins. Find them in Online.' }, { srv: 'Accounts with just a name and a password.' }, 'Out of the round? Walk around the map outside the arena while you watch.', 'FPS counter (Settings, Game).', 'Every weapon is unlocked.', 'Phones with little power now run a lighter version of the same scenery, aiming at 60 FPS.'], fix: ['The app went from 22 MB to about 6 MB.', 'Bots no longer vanish when the host leaves in the middle of a dash.'] },
  { v: '5.0', add: ['Voice chat online: turn on your mic and see who is talking at the top of the screen. You can mute anyone.', 'Play online without bots: turn off "Play with bots" on the Online screen.', 'Touch layout: move every button, change its size and its transparency.', 'Tap the screen to block (Settings, Touch). It starts turned off.', 'This "What\'s new" screen.'], fix: ['The whole game is now in English.', 'Settings are split into Game, Sound, Touch and Voice.'] },
  { v: '4.0', add: ['Online mode with one server and up to 8 players, with wins, losses and deaths.', 'Record your own parry sound.', 'CPS above heads.', 'New realistic swords, guns and shields.', 'Capes and cloth move with real physics.', 'The ball starts in front of whoever was picked.'], fix: ['Dashing no longer makes the ball go faster.', 'No curve flies past its target anymore.', 'The ball leaves smoothly when you block it.', 'Bots move better.', 'Vibration works on the phone too.'] },
  { v: '3.0', add: ['Pick a style: Jungle or Ruins.', 'Swords and guns.', 'The ball comes from every direction.'], fix: [] },
  { v: '2.0', add: ['New realistic look.', 'Update button in the menu.'], fix: ['The ball no longer drifts up when it gets fast.', 'The block area matches the circle on the ground.'] },
];
export const itens = (L, srv) => (L || []).map(x => x && x.srv ? srv ? x.srv : '' : x).filter(Boolean);
const lista = (t, L) => { if (!L || !L.length) return []; const h = document.createElement('h4'), u = document.createElement('ul'); h.textContent = t; for (const x of L.slice(0, 20)) { const li = document.createElement('li'); li.textContent = String(x).slice(0, 220); u.append(li); } return [h, u]; };
/** Monta a lista. nova: versão publicada que ainda não está instalada (vem da internet, por isso só entra como texto). */
export function mostra(box, versao, nova, srv) {
  box.innerHTML = ''; const T = nova ? [{ v: nova.versao, add: nova.notas && nova.notas.add || (nova.novidades ? [nova.novidades] : []), fix: nova.notas && nova.notas.fix, tag: 'ready to download' }, ...NOVAS] : NOVAS;
  for (const n of T) { const h = document.createElement('h3'); h.textContent = 'Version ' + String(n.v).slice(0, 12); const tag = n.tag || (n.v === versao ? 'installed' : ''); if (tag) { const s = document.createElement('small'); s.textContent = tag; h.append(s); } box.append(h, ...lista('Added', itens(n.add, srv)), ...lista('Fixed', n.fix)); }
  box.scrollTop = 0;
}
