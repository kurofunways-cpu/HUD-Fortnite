// Os três estilos do jogo. Regras, controles e recordes são os mesmos; muda o lugar, quem joga, as armas e o som.
import * as T from 'three';

export const TIPOS = ['escudo', 'espada', 'fogo'];
export const NOME = { escudo: 'Escudo', espada: 'Espada', fogo: 'Arma de fogo' };
export const FALTA = { escudo: [0, 10, 20, 35, 50], espada: [0, 15, 40], fogo: [0, 15, 40] }; // rebatidas numa partida
const v = (x, y, z) => new T.Vector3(x, y, z).normalize(), c = (...a) => new T.Color(...a);

export const ESTILOS = {
  selva: {
    id: 'selva', nome: 'Selva', texto: 'Realista, com cachoeira e exploradores',
    exposicao: 0.72, filme: true, sol: v(-0.62, 0.72, 0.30), ar: c(0.50, 0.70, 0.86), olho: [1, 1.2, -41], luzSol: ['#fff0d2', 7.2], luzCeu: ['#b9d6f2', '#8a7850', 3.0], ambiente: 0.55, veu: [0.58, '#0b1208'], sombra: 0.34,
    quente: c(1.0, 0.06, 0.03), frio: c(0.05, 0.85, 0.72), aro: c('#f0e6cd'), poeira: '#b79a70', faisca: ['#ffb45a', '#7fe8da'], clarao: null, brilho: ['#e08a2a', '#1f9c8c'],
    camisas: ['#b5432f', '#d9a441', '#3f7f6c', '#2f5f8f', '#c26a2e', '#6d5a8c', '#cfc6ae', '#3a3f3a'], roupa: 'Cor da camisa', olhar: [0.9, 2.25, -26],
    armas: { escudo: ['Escudo de madeira', 'Escudo de bronze', 'Disco de pedra', 'Escudo de jade', 'Escudo de ouro'], espada: ['Espada curta', 'Katana', 'Espada dourada'], fogo: ['Revólver', 'Garrucha de dois canos', 'Espingarda'] },
  },
  laje: {
    id: 'laje', nome: 'Laje', texto: 'Colorido, o primeiro de todos',
    exposicao: 1, filme: false, sol: v(18, 34, 14), ar: c('#bfe6ee'), luzSol: ['#fff1cf', 2.5], luzCeu: ['#dff4ff', '#6f7f8c', 1.75], ambiente: 0, veu: null, sombra: 1, cheio: true,
    quente: c('#ff1f3d'), frio: c('#ffffff'), aro: c('#ffffff'), poeira: '#e9eef2', faisca: ['#ffd76a', '#ffffff'], brilho: ['#ffc629', '#ffffff'], confete: ['#f0437a', '#ffc629', '#12a594', '#ffffff', '#ff7a30', '#1557c0'],
    camisas: ['#f0437a', '#ffc629', '#12a594', '#1557c0', '#ff7a30', '#7b5bd6', '#f7fbff', '#20262e'], roupa: 'Cor da camisa', olhar: [0.9, 2.5, -26],
    armas: { escudo: ['Tampa de panela', 'Calota', 'Pandeiro', 'Tampa de bueiro', 'Disco de vinil'], espada: ['Espada de madeira', 'Espada de lata', 'Espada dourada'], fogo: ['Pistola de brinquedo', 'Lança-confete', 'Canhão de festa'] },
  },
  ruinas: {
    id: 'ruinas', nome: 'Ruínas', texto: 'Fantasia sombria no fim da tarde',
    exposicao: 0.80, filme: true, sol: v(0.44, 0.80, -0.80), clarao: v(0.36, 0.40, -0.84), ar: c(0.43, 0.36, 0.31), ar2: c(1.10, 0.72, 0.36), olho: [0, 2.2, -10], luzSol: ['#ffc98a', 9.0], luzCeu: ['#c4bcb4', '#7a6548', 2.6], ambiente: 0.75, veu: [0.55, '#120d0a'], sombra: 0.42,
    quente: c(1.0, 0.05, 0.02), frio: c(0.16, 0.42, 1.0), aro: c('#f1dfb4'), poeira: '#a8926e', faisca: ['#ffb040', '#8fb8ff'], brilho: ['#e0892a', '#3a62c0'],
    camisas: ['#7d2420', '#46566e', '#8a6c2c', '#3f5138', '#5c3a5a', '#b7aa8e', '#262426', '#9a5a26'], roupa: 'Cor da capa', olhar: [0.9, 3.9, -26],
    armas: { escudo: ['Broquel de ferro', 'Escudo do cavaleiro', 'Escudo pálido', 'Escudo trançado', 'Disco do eclipse'], espada: ['Espadão', 'Lâmina longa', 'Montante vermelho'], fogo: ['Revólver negro', 'Bacamarte curto', 'Espingarda do caçador'] },
  },
};
