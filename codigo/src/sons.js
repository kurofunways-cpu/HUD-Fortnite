// Os sons de arma que cada pessoa da sala gravou: quem tem um, ouvir, e bloquear. Quem você bloqueia volta ao som do jogo, só no seu aparelho, e recebe um aviso.
const PAUSA = 5 * 60; // o mesmo aviso, da mesma pessoa, só de cinco em cinco minutos: ligar e desligar o bloqueio não vira spam

/** C: $, on (Online), store, save, snd, recado(texto, segundos), nome(id), agora() em segundos, aberta(), foco */
export function sons(C) {
  const { $, on, store, save, snd } = C, tem = new Map(), mandei = new Map(), vi = new Map(); let ultimo = -99; store.semSom = store.semSom && typeof store.semSom === 'object' ? store.semSom : {};
  const preso = id => Object.prototype.hasOwnProperty.call(store.semSom, id), aplica = id => snd.usa(id, store.somTodos && !preso(id) ? tem.get(id) || '' : '');
  function bloqueia(id, v) {
    if (v) { store.semSom[id] = 1; const L = Object.keys(store.semSom); while (L.length > 200) delete store.semSom[L.shift()]; const t = C.agora(); if (on.sala && !(t - mandei.get(id) < PAUSA)) { mandei.set(id, t); on.sala.manda('bs', { p: id }); } } else delete store.semSom[id]; save(); aplica(id); tela();
  }
  function tela() {
    const box = $('#psons'); if (!C.aberta()) return; const S = on.sala, L = S ? [...tem.keys()].filter(id => S.membros.has(id) && S.membros.get(id).lugar > 0) : [], f = C.foco(), marca = f && box.contains(f) ? f.dataset.id : null; box.hidden = !S; if (!S) return; const ul = $('#lsons'); ul.innerHTML = '';
    for (const id of L) { const q = S.membros.get(id), d = document.createElement('div'), n = document.createElement('b'), a = document.createElement('button'), b = document.createElement('button'), x = preso(id); d.className = 'fila' + (x ? ' preso' : ''); n.textContent = q.nome; n.setAttribute('translate', 'no'); a.className = b.className = 'baixo'; a.textContent = 'Listen'; a.dataset.id = 'o' + id; a.onclick = () => { snd.unlock(); snd.hush(false); snd.usa('prova', tem.get(id)); snd.pendentes(); snd.play.golpe('escudo', 0, 1, 'prova'); }; b.textContent = x ? 'Unblock' : 'Block sound'; b.dataset.id = 'b' + id; b.onclick = () => { snd.unlock(); snd.play.toque(); bloqueia(id, !preso(id)); }; d.append(n, a, b); ul.append(d); }
    $('#nsons').textContent = L.length ? store.somTodos ? 'If you block someone, you hear the game sound instead. They get a message.' : 'Turn this on to hear them in the match.' : 'Nobody else here is using their own weapon sound right now.'; if (marca) C.marca(ul.querySelector(`[data-id="${marca}"]`));
  }
  return {
    tela, bloqueia, preso, tem, todos() { for (const id of tem.keys()) aplica(id); },
    chegou(id, d) { d ? tem.set(id, d) : tem.delete(id); aplica(id); tela(); }, foi(id) { tem.delete(id); snd.usa(id, ''); tela(); }, limpa() { for (const id of tem.keys()) snd.usa(id, ''); tem.clear(); },
    /** Alguém bloqueou o seu som. */
    bloqueou(q) { const t = C.agora(); if (!store.meuSom || !store.somTodos || t - vi.get(q.id) < PAUSA || t - ultimo < 6) return; vi.set(q.id, t); ultimo = t; C.recado(`${q.nome} blocked your weapon sound`, 5); },
  };
}
