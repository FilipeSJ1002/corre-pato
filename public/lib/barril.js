// Pula Barril — inspirado no brinquedo do barril com espadas: cada um enfia uma espada num furo;
// um furo secreto faz o Capitão Pato saltar lá de dentro. Quem fizer o pato pular perde uma vida.
import { makeRoleta } from './roleta.js';

export const HOLES = 18; // 3 fileiras de 6 em volta do barril
const G = makeRoleta({
  id: 'barril', title: 'Pula Barril', holes: HOLES, maxPick: 1, stars: false,
  boomMs: 3200, hitDelay: 450, stamp: 'PULOU!', taken: 'Esse furo já tem espada',
  hitText: n => `${n} fez o Capitão Pato pular!`,
  bots: [['Juju Boleira', 1, 'juju'], ['Tio do Pavê', 1, 'pave'], ['Seu Ademar', 1, 'ademar'], ['Bia Fichinha', 1, 'bia'], ['Dona Neide', 1, 'neide'], ['Zé Blefe', 1, 'ze']],
});
export const { info, defaults, seatCount, normSettings, start, act, tick, nextAt, view, botNames } = G;
