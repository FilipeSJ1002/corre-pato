// Tubarão Dentuço — inspirado no brinquedo do bicho dentuço: aperte os dentes da boca dele, um por um.
// Um dente secreto fecha a bocarra. Na sua vez aperte de 1 a 3 dentes; cada dente a mais que o
// primeiro vale uma estrela de coragem, e uma estrela paga uma cutucada: antes de apertar, você testa
// um dente com o dedo e descobre (só você) se ele morde.
import { makeRoleta, STAR_CAP } from './roleta.js';

export const TEETH = 14;
export { STAR_CAP };
const G = makeRoleta({
  id: 'tubarao', title: 'Tubarão Dentuço', holes: TEETH, maxPick: 3, stars: true,
  boomMs: 2800, hitDelay: 380, stamp: 'NHAC!', taken: 'Esse dente já foi apertado',
  hitText: n => `O tubarão mordeu ${n}!`,
  bots: [['Zé Blefe', 1, 'ze'], ['Dona Neide', 1, 'neide'], ['Doutor Lima', 1, 'lima'], ['Tia Ruth', 1, 'ruth'], ['Padre Quinzinho', 1, 'quinzinho'], ['Seu Ademar', 1, 'ademar']],
});
export const { info, defaults, seatCount, normSettings, start, act, tick, nextAt, view, botNames } = G;
