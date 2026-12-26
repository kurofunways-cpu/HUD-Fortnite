// Os estilos do jogo. Regras, controles e recordes são os mesmos; muda o lugar, quem joga, as armas e o som.
import * as T from 'three';

export const TIPOS = ['escudo', 'espada', 'fogo'];
export const NOME = { escudo: 'Shield', espada: 'Sword', fogo: 'Gun' };
// Desbloquear armas por rebatidas numa partida: o sistema continua pronto, mas desligado. Hoje todas as armas já vêm liberadas.
export const TRAVA = false, FALTA = { escudo: [0, 10, 20, 35, 50], espada: [0, 15, 40], fogo: [0, 15, 40] };
if (!TRAVA) for (const t in FALTA) FALTA[t] = FALTA[t].map(() => 0);
const v = (x, y, z) => new T.Vector3(x, y, z).normalize(), c = (...a) => new T.Color(...a);

export const ESTILOS = {
  selva: {
    id: 'selva', nome: 'Jungle', texto: 'Realistic, with explorers and a waterfall',
    exposicao: 0.72, fora: 1.45, filme: true, sol: v(-0.62, 0.72, 0.30), ar: c(0.50, 0.70, 0.86), olho: [1, 1.2, -41], luzSol: ['#fff0d2', 7.2], luzCeu: ['#b9d6f2', '#8a7850', 3.0], ambiente: 0.55, veu: [0.58, '#0b1208'], sombra: 0.34,
    quente: c(1.0, 0.06, 0.03), frio: c(0.05, 0.85, 0.72), aro: c('#f0e6cd'), poeira: '#b79a70', vento: [1.5, 0.2, 1.1], faisca: ['#ffb45a', '#7fe8da'], clarao: null, brilho: ['#e08a2a', '#1f9c8c'],
    camisas: ['#b5432f', '#d9a441', '#3f7f6c', '#2f5f8f', '#c26a2e', '#6d5a8c', '#cfc6ae', '#3a3f3a'], roupa: 'Clothes color', olhar: [0.9, 2.25, -26],
    armas: { escudo: ['Wooden shield', 'Bronze shield', 'Stone disc', 'Jade shield', 'Golden shield'], espada: ['Short sword', 'Katana', 'Golden sword'], fogo: ['Revolver', 'Double-barrel pistol', 'Shotgun'] },
  },
  ruinas: {
    id: 'ruinas', nome: 'Ruins', texto: 'Dark fantasy at the end of the day',
    exposicao: 0.80, fora: 1.12, filme: true, sol: v(0.44, 0.80, -0.80), clarao: v(0.36, 0.40, -0.84), ar: c(0.43, 0.36, 0.31), ar2: c(1.10, 0.72, 0.36), olho: [0, 2.2, -10], luzSol: ['#ffc98a', 9.0], luzCeu: ['#c4bcb4', '#7a6548', 2.6], ambiente: 0.75, veu: [0.55, '#120d0a'], sombra: 0.42,
    quente: c(1.0, 0.05, 0.02), frio: c(0.16, 0.42, 1.0), aro: c('#f1dfb4'), poeira: '#a8926e', vento: [-1.9, 0.25, 3.4], faisca: ['#ffb040', '#8fb8ff'], brilho: ['#e0892a', '#3a62c0'],
    camisas: ['#7d2420', '#46566e', '#8a6c2c', '#3f5138', '#5c3a5a', '#b7aa8e', '#262426', '#9a5a26'], roupa: 'Clothes color', olhar: [0.9, 3.9, -26],
    armas: { escudo: ['Iron buckler', 'Knight shield', 'Pale shield', 'Woven shield', 'Eclipse disc'], espada: ['Greatsword', 'Long blade', 'Red flamberge'], fogo: ['Black revolver', 'Short blunderbuss', "Hunter's shotgun"] },
  },
};
