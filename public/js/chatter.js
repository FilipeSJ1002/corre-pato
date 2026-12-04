// Quanto os bots falam. Antes cada bot comentava quase toda jogada e a voz lia todos os balões;
// agora cada bot tem um tempo de descanso, a mesa respira entre um comentário e outro e a voz
// fica pros gritos do jogo (truco!, stop!), com um comentário falado só de vez em quando.
// Três níveis, escolhidos no botão 💬 da barra:
//   normal — balões de vez em quando, voz nos gritos;
//   texto  — os mesmos balões, sem voz nenhuma;
//   nada   — bots calados: só os gritos que fazem parte do jogo e as falas que são jogada (palpites, acusações).
const KEY = 'mv_falas';
const LEVELS = ['normal', 'texto', 'nada'];
const LABEL = {
  normal: 'Falas dos bots: de vez em quando, voz só nos gritos',
  texto: 'Falas dos bots: só em texto, sem voz',
  nada: 'Bots calados: só os avisos do jogo',
};
const ICON = { normal: '💬', texto: '🗨️', nada: '🤐' };

let level = 'normal';
try { const v = localStorage.getItem(KEY); if (LEVELS.includes(v)) level = v; } catch { /* sem armazenamento */ }

const SEAT_REST = 9000; // um bot só volta a comentar depois disso
const NARR_REST = 18000; // narrador de fundo (seu Nonô) fala ainda menos
const TABLE_GAP = { 1: 3500, 2: 1800 }; // silêncio mínimo da mesa entre comentários
const DROP = { 1: 0.4, 2: 0.15 }; // parte da conversa fiada que nem chega a aparecer
const VOICE_GAP = 22000; // comentário falado (não grito): no máximo um a cada tanto
const VOICE_ODDS = 0.35;

const lastBy = new Map(), replies = new Map();
let lastAny = 0, lastVoice = 0, convoUntil = 0;

export const chatter = {
  get level() { return level; },
  get icon() { return ICON[level]; },
  get label() { return LABEL[level]; },
  set(lv) {
    if (!LEVELS.includes(lv)) return level;
    level = lv;
    try { localStorage.setItem(KEY, level); } catch { /* sem armazenamento */ }
    if (level !== 'normal') { try { speechSynthesis.cancel(); } catch { /* sem voz */ } }
    return level;
  },
  cycle() {
    level = LEVELS[(LEVELS.indexOf(level) + 1) % LEVELS.length];
    try { localStorage.setItem(KEY, level); } catch { /* sem armazenamento */ }
    if (level !== 'normal') { try { speechSynthesis.cancel(); } catch { /* sem voz */ } }
    return level;
  },
};

// Pode mostrar este balão? pri 3 = grito do jogo, 2 = deboche/lamento, 1 = conversa.
// info: a fala é jogada (palpite, acusação) — aparece sempre. seat: quem fala (narrador conta à parte).
// human: quem fala é uma pessoa (ex.: apertou "Zoar") — sai sempre, e quem responder logo em seguida também.
export function allowLine(seat, pri = 1, { info = false, narrator = false, human = false } = {}) {
  const now = Date.now();
  if (human) { convoUntil = now + 4000; return true; }
  if (info || pri >= 3) return true;
  if (level === 'nada') return false;
  // resposta a um tomate/rosa que alguém acabou de jogar, ou a uma zoeira: é conversa, sai sempre
  if (now - (replies.get(seat) || 0) < 1500 || now < convoUntil) { replies.delete(seat); lastBy.set(seat, now); lastAny = now; return true; }
  const rest = narrator ? NARR_REST : SEAT_REST;
  if (now - (lastBy.get(seat) || 0) < rest) return false;
  if (now - lastAny < (TABLE_GAP[pri] || TABLE_GAP[1])) return false;
  if (Math.random() < (DROP[pri] || DROP[1])) return false;
  lastBy.set(seat, now); lastAny = now;
  return true;
}

// Pode falar em voz alta? Gritos sim (no nível normal); o resto, raramente.
export function allowVoice(pri = 1) {
  if (level !== 'normal') return false;
  if (pri >= 3) return true;
  const now = Date.now();
  if (now - lastVoice < VOICE_GAP || Math.random() > VOICE_ODDS) return false;
  lastVoice = now;
  return true;
}

// Acertaram um arremesso nesse lugar: a fala que vem logo depois é resposta e não espera a vez.
export function expectReply(seat) { replies.set(seat, Date.now()); }

// Uma partida nova começa com a mesa "descansada".
export function resetChatter() { lastBy.clear(); lastAny = 0; convoUntil = 0; }
