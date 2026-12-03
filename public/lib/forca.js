// Forca: Campanha — o jogo do colega, agora em sala. A turma joga junta a mesma campanha de fases
// (palavras cada vez maiores) e divide as vidas. Cada um chuta uma letra na sua vez e passa a vez;
// cada acerto vale pontos pra quem chutou, e no fim sai o ranking de quem mais ajudou.
// Regras da campanha do colega: 3 acertos seguidos tiram uma parte do boneco, palavra sem erro dá +1 vida,
// passar da metade devolve 1 coração (menos no difícil), enforcou = -1 vida e a fase troca de palavra.
import { fail, seatName } from './util.js';
import { rnd, newDuel, fx, talk, beginTurn, tickTurn, nextAtTurn } from './duelcore.js';
import { WORDS } from './forca-words.js';

export const LEVELS = ['facil', 'medio', 'dificil'];
export const PARTS = 6, MAXL = 9, START = { facil: 5, medio: 3, dificil: 2 };
export const info = { id: 'forca', title: 'Forca: Campanha', minPlayers: 1, soloSize: 1 };
export const defaults = { nivel: 'facil', size: 2, fases: 25, timer: 45 };
export const seatCount = s => s.size || 2;
export const normSettings = s => ({
  nivel: LEVELS.includes(s.nivel) ? s.nivel : 'facil',
  size: [1, 2, 3, 4].includes(+s.size) ? +s.size : 2,
  fases: [10, 25].includes(+s.fases) ? +s.fases : 25,
});
export const botNames = [['Professora Neide', 1, 'neide'], ['Tio do Pavê', 1, 'pave'], ['Bia Fichinha', 1, 'bia'], ['Seu Ademar', 1, 'ademar']];
export const W = Object.fromEntries(LEVELS.map(l => [l, WORDS[l].map(s => s.split('|'))]));
const rec = (lv, i) => { const r = W[lv][i]; return { w: r[0], sc: lv === 'dificil' ? '' : r[1], cat: lv === 'facil' ? r[2] : '', h: r[r.length - 1] }; };
const FREQ = 'AEOSRINDMUTCLPVGHQBFZJXKWY';

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export function start(room, now) {
  const lv = room.settings.nivel || 'facil', total = room.settings.fases || 25;
  const len = i => W[lv][i][0].length;
  const a = shuffle(W[lv].map((_, i) => i));
  const order = room.seats.map((s, i) => (s ? i : -1)).filter(i => i >= 0);
  const wid = (room.g && room.g.wid) || 0;
  room.g = newDuel(room, now, {
    lv, total, list: a.slice(0, total).sort((x, y) => len(x) - len(y)), spare: a.slice(total),
    ph: 0, lives: START[lv], half: 0, pts: room.seats.map(() => 0), order, turnIdx: rnd(order.length),
    cur: null, wid, card: null, log: [],
  });
  round(room, now, 900);
}
function round(room, now, extra = 0) {
  const g = room.g;
  g.cur = { ...rec(g.lv, g.list[g.ph]), got: [], bad: [], parts: 0, streak: 0, hint: 0, over: 0, won: 0 };
  g.wid++; g.card = null; g.phase = 'play';
  fx(room, { k: 'stamp', t: `Fase ${g.ph + 1}`, small: true });
  beginTurn(room, now, g.order[g.turnIdx], extra);
}
function passTurn(room, now) {
  const g = room.g;
  g.turnIdx = (g.turnIdx + 1) % g.order.length;
  beginTurn(room, now, g.order[g.turnIdx], 300);
}

function guess(room, seat, c, now) {
  const g = room.g, k = g.cur;
  if (k.got.includes(c) || k.bad.includes(c)) fail('Essa letra já foi');
  const n = [...k.w].filter(x => x === c).length;
  if (n) {
    k.got.push(c); k.streak++;
    g.pts[seat] += 10 * n;
    fx(room, { k: 'hit', c, n, s: seat });
    if (k.streak >= 3) {
      k.streak = 0;
      if (k.parts > 0) { k.parts--; fx(room, { k: 'note', t: '3 seguidas! Uma parte a menos' }); }
      else fx(room, { k: 'note', t: '3 seguidas! A forca já tá limpa' });
    }
  } else {
    k.bad.push(c); k.parts++; k.streak = 0;
    fx(room, { k: 'miss', c, s: seat });
    if (k.parts >= 4) talk(room, seat, 'lose', 'sad', 400, 0.4);
  }
  g.log.unshift(`${seatName(room, seat)}: ${c}${n ? ` ✔${n > 1 ? ` ×${n}` : ''}` : ' ✘'}`);
  g.log.length = Math.min(g.log.length, 30);
  if ([...k.w].every(x => k.got.includes(x))) return winWord(room, seat, now);
  if (k.parts >= PARTS) return loseWord(room, now);
  passTurn(room, now);
}

function winWord(room, seat, now) {
  const g = room.g, k = g.cur, perfect = !k.bad.length;
  k.over = 1; k.won = 1;
  g.pts[seat] += 20 + (perfect ? 10 : 0);
  if (perfect && g.lives < MAXL) g.lives++;
  g.ph++;
  let extra = '';
  if (g.ph >= Math.ceil(g.total / 2) && !g.half) {
    g.half = 1;
    if (g.lv !== 'dificil' && g.lives < START[g.lv]) { g.lives++; extra = ' Metade da campanha: +1 coração recuperado!'; }
  }
  talk(room, seat, 'win', 'brag', 300, 0.6);
  if (g.ph >= g.total) g.card = { kind: 'done', title: 'Campanha zerada!', text: `Passaram pelas ${g.total} fases com ${g.lives} vida${g.lives > 1 ? 's' : ''} sobrando. Respeito.`, w: k.w };
  else g.card = { kind: perfect ? 'perfect' : 'win', title: perfect ? 'Perfeito! +1 vida' : `Fase ${g.ph} concluída`, text: `${seatName(room, seat)} fechou a palavra. Próxima: fase ${g.ph + 1}.${extra}`, w: k.w };
  gap(room, now);
}
function loseWord(room, now) {
  const g = room.g, k = g.cur;
  k.over = 1; g.lives--;
  if (g.lives <= 0) g.card = { kind: 'dead', title: 'Fim da campanha', text: `Chegaram até a fase ${g.ph + 1} de ${g.total}.`, w: k.w };
  else {
    // a fase continua com outra palavra de tamanho parecido
    const cur = k.w.length, len = i => W[g.lv][i][0].length;
    if (g.spare.length) { let bi = 0; g.spare.forEach((x, i) => { if (Math.abs(len(x) - cur) < Math.abs(len(g.spare[bi]) - cur)) bi = i; }); g.list[g.ph] = g.spare.splice(bi, 1)[0]; }
    g.card = { kind: 'lose', title: 'Enforcou! -1 vida', text: `Resta${g.lives > 1 ? 'm' : ''} ${g.lives} vida${g.lives > 1 ? 's' : ''}. A fase continua com outra palavra.`, w: k.w };
  }
  gap(room, now);
}
function gap(room, now) {
  const g = room.g;
  g.phase = 'gap'; g.deadline = 0; g.turnSeat = -1;
  g.nextAt = now + (g.card.kind === 'done' || g.card.kind === 'dead' ? 4000 : 6000);
  g.msg = g.card.title;
}
function advance(room, now) {
  const g = room.g;
  if (g.card.kind === 'done' || g.card.kind === 'dead') return finishCamp(room);
  if (g.card.kind === 'lose') g.turnIdx = (g.turnIdx + 1) % g.order.length;
  round(room, now, 400);
}
function finishCamp(room) {
  const g = room.g, won = g.card.kind === 'done';
  g.phase = 'over'; g.deadline = 0; g.nextAt = 0;
  g.result = won ? 'done' : 'dead';
  g.ranking = [...g.order].sort((a, b) => g.pts[b] - g.pts[a]);
  g.winner = g.ranking[0];
  g.msg = won ? `Campanha zerada com ${g.lives} vida${g.lives > 1 ? 's' : ''} sobrando!` : `A campanha acabou na fase ${g.ph + 1} de ${g.total}.`;
  fx(room, { k: 'stamp', t: won ? 'ZERADA!' : 'FIM!' });
  room.status = 'ended';
}

// Bot: às vezes "pensa" nas palavras que cabem no desenho, às vezes vai pela letra mais comum.
export function botLetter(g, lv) {
  const k = g.cur, tried = new Set([...k.got, ...k.bad]);
  const smart = { f: 0.2, m: 0.4, d: 0.7 }[lv] ?? 0.4;
  if (Math.random() < smart) {
    const fits = W[g.lv].map(r => r[0]).filter(w => w.length === k.w.length && [...w].every((c, i) => (k.got.includes(k.w[i]) ? c === k.w[i] : !tried.has(c))));
    const cnt = {};
    for (const w of fits) for (const c of new Set(w)) if (!tried.has(c)) cnt[c] = (cnt[c] || 0) + 1;
    const best = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    if (best) return best[0];
  }
  const free = [...FREQ].filter(c => !tried.has(c));
  return free[Math.min(free.length - 1, rnd(3))];
}

export function act(room, seat, a, now) {
  const g = room.g;
  if (!g || seat < 0) fail('Você não está jogando');
  g.now = now;
  if (a.t === 'next') {
    if (g.phase !== 'gap') fail('Ainda não acabou a fase');
    advance(room, now);
    return true;
  }
  if (g.phase !== 'play') fail('Espera a próxima fase');
  const k = g.cur;
  if (a.t === 'hint') {
    if (k.hint) fail('A dica já está aberta');
    if (g.lv === 'dificil') {
      if (g.turnSeat !== seat) fail('Só quem está na vez pode pedir o enigma');
      if (k.parts >= PARTS - 1) fail('O boneco não aguenta mais uma parte');
      k.parts++; k.streak = 0;
      fx(room, { k: 'miss', c: '?', s: seat });
    }
    k.hint = 1;
    return true;
  }
  if (a.t === 'guess') {
    if (g.turnSeat !== seat) fail('Não é a sua vez');
    const c = String(a.c || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
    if (!/^[A-Z]$/.test(c)) fail('Letra inválida');
    guess(room, seat, c, now);
    return true;
  }
  fail('Jogada inválida');
}
export function tick(room, now) {
  const g = room.g;
  if (!g) return false;
  if (g.phase === 'gap') { g.now = now; if (now >= g.nextAt) { advance(room, now); return true; } return false; }
  return tickTurn(room, now, lv => guess(room, g.turnSeat, botLetter(g, lv), now));
}
export function nextAt(room) { const g = room.g; return g && g.phase === 'gap' ? g.nextAt : nextAtTurn(room); }

export function view(room, me) {
  const g = room.g, k = g.cur, showSc = k.sc && (g.lv === 'facil' || k.hint);
  return {
    lv: g.lv, total: g.total, ph: g.ph, lives: g.lives, start: START[g.lv], wid: g.wid,
    word: [...k.w].map(c => (k.got.includes(c) ? { c } : k.over ? { c, miss: 1 } : { c: '' })),
    got: k.got, bad: k.bad, parts: k.parts, streak: k.streak, over: k.over, won: k.won,
    cat: k.cat, sc: showSc ? k.sc : '', hint: k.hint ? k.h : '', hinted: !!k.hint,
    pts: g.pts, order: g.order, turn: g.phase === 'play' ? g.turnSeat : -1, card: g.card, log: g.log,
    phase: g.phase, result: g.result, winner: g.winner, ranking: g.ranking, draw: false,
    can: {
      guess: me >= 0 && g.phase === 'play' && g.turnSeat === me,
      hint: me >= 0 && g.phase === 'play' && !k.hint && (g.lv !== 'dificil' || (g.turnSeat === me && k.parts < PARTS - 1)),
      next: me >= 0 && g.phase === 'gap',
    },
    msg: g.msg, deadline: g.deadline, nextAt: g.phase === 'gap' ? g.nextAt : 0, fx: g.fx,
  };
}
