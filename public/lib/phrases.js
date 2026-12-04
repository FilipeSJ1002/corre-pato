// Frases rápidas da mesa. A lista é fixa (ninguém digita nada): sem palavrão, sem spam, e cabe
// num toque no celular. Cada mensagem viaja só como o número da frase.
export const GROUPS = [
  ['Elogio', ['Boa!', 'Bem jogado!', 'Que jogada!', 'Mandou bem!']],
  ['Zoeira', ['Kkkkk', 'Sorte, hein?', 'Vai logo!', 'Tá com medo?', 'Chora!', 'Ih, rapaz…']],
  ['Reação', ['Eita!', 'Quase!', 'Nãooo!', 'Uau!', 'Que nada!', 'Calma aí!']],
  ['Papo', ['Oi, gente!', 'Valeu!', 'Foi mal!', 'Tranquilo!', 'Já volto', 'Bora!', 'Boa partida!', 'Mais uma?']],
];
export const STICKERS = ['👏', '😂', '😱', '😡', '🤔', '🔥', '🦆', '🍀', '👀', '😴', '😎', '👋'];
export const PHRASES = [...GROUPS.flatMap(g => g[1]), ...STICKERS];
export const isSticker = i => i >= PHRASES.length - STICKERS.length;
const at = t => PHRASES.indexOf(t);

// O que um bot pode responder a cada frase (às vezes ele só fica quieto).
const REPLY = {
  'Boa!': ['Valeu!', '😎'], 'Bem jogado!': ['Valeu!', '😎'], 'Que jogada!': ['Valeu!', '😎'], 'Mandou bem!': ['Valeu!'],
  'Kkkkk': ['Kkkkk', '😂'], 'Sorte, hein?': ['Que nada!', '😎'], 'Vai logo!': ['Calma aí!', '😴'], 'Tá com medo?': ['Que nada!', '😂'],
  'Chora!': ['Kkkkk', '😡'], 'Ih, rapaz…': ['👀'], 'Quase!': ['Eita!'], 'Nãooo!': ['Kkkkk', '😂'],
  'Oi, gente!': ['Oi, gente!', '👋'], 'Foi mal!': ['Tranquilo!'], 'Já volto': ['Bora!', '👋'], 'Boa partida!': ['Boa partida!', '👏'],
  'Mais uma?': ['Bora!'], '😂': ['😂', 'Kkkkk'], '😡': ['Calma aí!', '😂'], '👋': ['Oi, gente!', '👋'], '👏': ['Valeu!'], '😴': ['Vai logo!'],
};
export function botReply(i) {
  const opts = REPLY[PHRASES[i]];
  if (!opts) return -1;
  return at(opts[Math.random() * opts.length | 0]);
}
