// O idioma do jogo. Todo o código escreve em inglês; aqui cada texto que aparece na tela é trocado pelo do idioma escolhido, na hora em que aparece.
// Assim um texto novo nunca quebra nada: enquanto não tiver tradução em src/textos.js, fica em inglês.
import { TEXTOS } from './textos.js';
export const LINGUAS = { en: 'English', pt: 'Português', es: 'Español', de: 'Deutsch', fr: 'Français', it: 'Italiano' };
const ORDEM = ['pt', 'es', 'de', 'fr', 'it'], ATR = ['aria-label', 'placeholder', 'data-uso'], FORA = '[translate=no], #etiquetas, #vivos, #falantes, #kmh, #fps, #pontos, #pnome, #ceu, kbd, style, script';
let lingua = 'en', coluna = -1, obs = null; const exatos = new Map(), moldes = [], lembra = new Map(), de = new WeakMap(); export const faltam = new Set();
for (const k in TEXTOS) if (k.includes('{')) { const nomes = [], r = k.split(/(\{\w\})/).map(p => /^\{\w\}$/.test(p) ? (nomes.push(p), '(.+?)') : p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join(''); moldes.push([new RegExp('^' + r + '$'), nomes, TEXTOS[k]]); } else exatos.set(k, TEXTOS[k]);
moldes.sort((a, b) => b[0].source.replace(/\(\.\+\?\)/g, '').length - a[0].source.replace(/\(\.\+\?\)/g, '').length); // o molde mais específico primeiro

/** Um pedaço de texto: igual ao da lista ou de um molde com {n}. {A} e {B} também são traduzidos (nome de arma, de botão). */
function pedaco(t) {
  const e = exatos.get(t); if (e) return e[coluna] || t; for (const [r, nomes, v] of moldes) { const m = r.exec(t); if (!m || !v[coluna] || m.slice(1).some(x => /[.!?…]\s/.test(x))) continue; /* um pedaço {v} nunca engole a frase seguinte */ let o = v[coluna]; nomes.forEach((n, i) => { const x = m[i + 1]; o = o.split(n).join(/[A-Z]/.test(n) ? exatos.has(x) ? exatos.get(x)[coluna] || x : x : x); }); return o; } return null;
}
/** Traduz um texto inteiro. Se ele junta várias frases, vai frase por frase. */
export function tr(t) {
  if (coluna < 0 || !t || !/[A-Za-z]{2}/.test(t)) return t; if (lembra.has(t)) return lembra.get(t); const [, a, m, z] = /^(\s*)([\s\S]*?)(\s*)$/.exec(t); let o = pedaco(m);
  if (o === null && /[.!?…]\s|\n/.test(m)) { let achou = false; const L = m.split(/(\n+|(?<=[.!?…])\s+)/).map(p => { if (!/[A-Za-z]{2}/.test(p)) return p; const q = p.startsWith('• ') ? '• ' : '', x = pedaco(p.slice(q.length)); if (x === null) return p; achou = true; return q + x; }); if (achou) o = L.join(''); }
  if (o === null) { if (faltam.size < 400) faltam.add(m); o = m; } o = a + o + z; if (lembra.size > 900) lembra.clear(); lembra.set(t, o); return o;
}
/** Traduções que vêm com uma versão mais nova que esta (versao.json): só para as novidades dela aparecerem no idioma certo. */
export function aprende(o) { if (!o || typeof o !== 'object') return; let n = 0; for (const k in o) if (n++ < 60 && !exatos.has(k) && Array.isArray(o[k])) exatos.set(k, o[k].map(String)); lembra.clear(); }
/** O texto em inglês fica guardado: assim dá para trocar de idioma sem reabrir o jogo. */
function no(n) { const p = n.parentElement; if (!p || p.closest(FORA)) return; const g = de.get(n), t = g && g[1] === n.data ? g[0] : n.data, o = tr(t); de.set(n, [t, o]); if (o !== n.data) n.data = o; }
function atributos(e) { for (const a of ATR) { const v = e.getAttribute(a); if (!v || e.closest('[translate=no]')) continue; let G = de.get(e); if (!G) de.set(e, G = {}); const g = G[a], t = g && g[1] === v ? g[0] : v, o = tr(t); G[a] = [t, o]; if (o !== v) e.setAttribute(a, o); } }
function galho(r) { if (r.nodeType === 3) return no(r); if (r.nodeType !== 1) return; atributos(r); const w = document.createTreeWalker(r, 5); while (w.nextNode()) w.currentNode.nodeType === 3 ? no(w.currentNode) : atributos(w.currentNode); }

export const doCelular = () => { for (const l of navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en']) { const c = String(l).slice(0, 2).toLowerCase(); if (LINGUAS[c]) return c; } return 'en'; };
/** qual: 'auto' (o idioma do celular) ou uma das LINGUAS. */
export function traduz(qual) {
  lingua = qual === 'auto' ? doCelular() : qual; coluna = ORDEM.indexOf(lingua); lembra.clear(); document.documentElement.lang = lingua; if (coluna < 0 && !obs) return;
  if (!obs) obs = new MutationObserver(L => { for (const m of L) if (m.type === 'childList') m.addedNodes.forEach(galho); else if (m.type === 'attributes') atributos(m.target); else no(m.target); obs.takeRecords(); }); else obs.takeRecords(); // o que este próprio trecho mudou não conta
  galho(document.body); obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATR }); obs.takeRecords();
}
export const idioma = () => lingua;
