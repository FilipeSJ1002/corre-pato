// Duvido — jogo de blefe com cartas. Motor puro.
// As cartas são todas distribuídas. Na sua vez, jogue de 1 a 4 cartas viradas dizendo que são do valor
// da vez (Ás, 2, 3… Rei, e volta). Qualquer um pode gritar DUVIDO!: se era mentira, quem jogou leva
// a pilha; se era verdade, quem duvidou leva. Ganha quem ficar sem cartas (e não for pego).
import { shuffle, isAuto, isBot, seatName, strike, humanTimer, humanDueAt, fail } from './util.js';
import { say as castSay } from './cast.js';

export const info = { id: 'duvido', title: 'Duvido', minPlayers: 3 };
export const defaults = { size: 4, deck: 'curto' };
export const seatCount = s => ([4, 6, 8].includes(+s.size) ? +s.size : 4);
export const normSettings = s => ({ size: [4, 6, 8].includes(+s.size) ? +s.size : 4, deck: s.deck === 'completo' ? 'completo' : 'curto' });
export const botNames = [['Zé Blefe', 1.4, 'ze'], ['Dona Neide', 0.8, 'neide'], ['Doutor Lima', 1.1, 'lima'], ['Bia Fichinha', 1.2, 'bia'], ['Tio do Pavê', 1, 'pave'], ['Tia Ruth', 0.9, 'ruth'], ['Juju Boleira', 1, 'juju'], ['Seu Ademar', 0.85, 'ademar']];

export const RANKS = 'A23456789TJQK';
// Baralho curto (Ás, 8 ao Rei): 7 valores. Com 7 valores (primo) cada jogador passa por todos os
// valores ao longo das rodadas; se a mesa tiver 7 pessoas, isso falharia, então usa o completo (13).
const SHORT = 'A89TJQK';
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
export const RNAME = { A: 'Ás', 2: 'Dois', 3: 'Três', 4: 'Quatro', 5: 'Cinco', 6: 'Seis', 7: 'Sete', 8: 'Oito', 9: 'Nove', T: 'Dez', J: 'Valete', Q: 'Dama', K: 'Rei' };
export const RPLURAL = { A: 'Ases', 2: 'Dois', 3: 'Três', 4: 'Quatros', 5: 'Cincos', 6: 'Seis', 7: 'Setes', 8: 'Oitos', 9: 'Noves', T: 'Dez', J: 'Valetes', Q: 'Damas', K: 'Reis' };
export const claimText = (n, r) => `${n} ${n === 1 ? (RNAME[r] || r) : (RPLURAL[r] || r)}`;
const SUITS = 'shdc', WINDOW_MS = 4500, REVEAL_MS = 3800, MAX_TURNS = 500;
const ri = c => RANKS.indexOf(c[0]);
const sortHand = h => h.sort((a, b) => ri(a) - ri(b) || SUITS.indexOf(a[1]) - SUITS.indexOf(b[1]));
const rk = g => g.ranks || RANKS;
const players = room => room.seats.map((s, i) => (s ? i : -1)).filter(i => i >= 0);
const pick = a => a[Math.random() * a.length | 0];

function fx(room, ev, delay = 0) { const g = room.g; g.fx.push({ id: ++g.fxId, at: g.now + delay, ...ev }); if (g.fx.length > 30) g.fx.splice(0, g.fx.length - 30); }
function talk(room, seat, kind, mood = 'normal', delay = 0, chance = 1) {
  const s = room.seats[seat];
  if (!s || !s.bot || Math.random() > chance) return;
  fx(room, { k: 'say', s: seat, t: castSay(s.ch, kind), mood }, delay);
}
function log(g, t) { g.log.unshift(t); g.log.length = Math.min(g.log.length, 8); }
function nextSeat(room, i) { const n = room.seats.length; for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (room.seats[j]) return j; } return i; }

export function start(room, now) {
  const ps = players(room), decks = ps.length > 5 ? 2 : 1;
  const ranks = room.settings.deck === 'completo' || gcd(SHORT.length, ps.length) > 1 ? RANKS : SHORT;
  const deck = shuffle(Array.from({ length: decks }, () => [...ranks].flatMap(r => [...SUITS].map(s => r + s))).flat());
  const hands = room.seats.map(() => []);
  const first = pick(ps);
  deck.forEach((c, k) => hands[ps[(ps.indexOf(first) + k) % ps.length]].push(c));
  hands.forEach(sortHand);
  room.g = {
    now, decks, ranks, hands, pile: [], need: 0, turn: first, turns: 0, last: null, reveal: null, phase: 'play',
    winner: null, ranking: null, log: [], msg: '', fx: [], fxId: 0, deadline: 0, nextAt: 0, turnAt: 0, autoTurn: false, doubtAt: 0, doubtBy: -1,
  };
  log(room.g, `${ps.length} na mesa, ${deck.length} cartas. Começa pelo Ás!`);
  fx(room, { k: 'deal' });
  beginTurn(room, now, 1200);
}

function beginTurn(room, now, extra = 0) {
  const g = room.g;
  g.phase = 'play'; g.reveal = null; g.doubtAt = 0; g.doubtBy = -1;
  g.turnAt = now + extra;
  g.autoTurn = isAuto(room, g.turn, now);
  if (g.autoTurn) { g.deadline = 0; g.nextAt = now + extra + 900 + Math.random() * 900; }
  else { const t = humanTimer(room); g.deadline = t ? now + extra + t : 0; g.nextAt = g.deadline; }
  g.msg = `Vez de ${seatName(room, g.turn)}: ${RNAME[rk(g)[g.need]] || rk(g)[g.need]}`;
}

function play(room, seat, ks, now) {
  const g = room.g, h = g.hands[seat];
  const idx = [...new Set(ks.map(Number))].filter(k => k >= 0 && k < h.length);
  if (idx.length < 1 || idx.length > 4 || idx.length !== ks.length) fail('Jogue de 1 a 4 cartas');
  const cards = idx.map(k => h[k]);
  g.hands[seat] = h.filter((_, k) => !idx.includes(k));
  g.pile.push(...cards);
  const r = rk(g)[g.need];
  g.last = { by: seat, n: cards.length, claim: r, cards };
  g.turns++;
  g.phase = 'window';
  // só espera os 4,5 s se tem gente de verdade que pode duvidar; entre bots é rapidinho
  const humans = players(room).some(i => i !== seat && !isBot(room, i) && !isAuto(room, i, now));
  g.deadline = now + (humans ? WINDOW_MS : 1500); g.nextAt = g.deadline;
  const text = claimText(cards.length, r);
  g.msg = `${seatName(room, seat)} jogou ${text}${g.hands[seat].length ? '' : ' — e ficou sem cartas!'}`;
  log(g, g.msg);
  fx(room, { k: 'play', s: seat, n: cards.length, r });
  // quem é bot decide se duvida (e quando)
  planBotDoubt(room, now);
}

function planBotDoubt(room, now) {
  const g = room.g, L = g.last, total = 4 * g.decks;
  let best = null;
  for (const b of players(room)) {
    if (b === L.by || !isBot(room, b)) continue;
    const mine = g.hands[b].filter(c => c[0] === L.claim).length;
    const agg = room.seats[b].agg || 1;
    let p, at;
    if (mine + L.n > total) { p = 1; at = 500 + Math.random() * 700; }
    else {
      const left = g.hands[L.by].length;
      p = 0.03 + (L.n >= 3 ? 0.1 : 0) + (L.n === 4 ? 0.1 : 0) + mine * 0.05 + (left === 0 ? 0.55 : left <= 2 ? 0.12 : 0);
      if (g.pile.length > 10 && left > 0) p *= 0.6; // pilha grande: errar custa caro
      p = Math.min(0.95, p * agg);
      at = 600 + Math.random() * (g.deadline - now - 900);
    }
    if (Math.random() < p && (!best || at < best.at)) best = { b, at };
  }
  if (best) { g.doubtBy = best.b; g.doubtAt = now + best.at; } else { g.doubtBy = -1; g.doubtAt = 0; }
}

function doubt(room, seat, now) {
  const g = room.g, L = g.last;
  const lie = L.cards.some(c => c[0] !== L.claim);
  const taker = lie ? L.by : seat;
  g.phase = 'reveal'; g.doubtAt = 0; g.doubtBy = -1;
  g.reveal = { by: L.by, doubter: seat, cards: L.cards, lie, taker };
  g.deadline = now + REVEAL_MS; g.nextAt = g.deadline;
  g.msg = `${seatName(room, seat)} duvidou… ${lie ? `era MENTIRA! ${seatName(room, L.by)} leva a pilha.` : `era verdade! ${seatName(room, seat)} leva a pilha.`}`;
  log(g, g.msg);
  fx(room, { k: 'doubt', s: seat });
  talk(room, seat, 'doubt', 'shout');
  fx(room, { k: 'reveal', lie, by: L.by, doubter: seat }, 900);
  if (lie) { talk(room, seat, 'liar', 'mock', 1300, 0.8); talk(room, L.by, 'pile', 'sad', 2200, 0.6); }
  else { talk(room, L.by, 'honest', 'brag', 1300, 0.8); talk(room, seat, 'pile', 'sad', 2200, 0.6); }
}

function afterWindow(room, now) {
  const g = room.g, L = g.last;
  if (!g.hands[L.by].length) return endGame(room, L.by);
  g.turn = nextSeat(room, L.by); g.need = (g.need + 1) % rk(g).length;
  if (g.turns >= MAX_TURNS) return endGame(room, null);
  beginTurn(room, now, 300);
}
function afterReveal(room, now) {
  const g = room.g, R = g.reveal, L = g.last;
  g.hands[R.taker].push(...g.pile); sortHand(g.hands[R.taker]);
  fx(room, { k: 'take', s: R.taker, n: g.pile.length });
  g.pile = [];
  if (!g.hands[L.by].length) return endGame(room, L.by);
  g.turn = nextSeat(room, L.by); g.need = (g.need + 1) % rk(g).length;
  if (g.turns >= MAX_TURNS) return endGame(room, null);
  beginTurn(room, now, 600);
}

function endGame(room, winner) {
  const g = room.g;
  const rest = players(room).filter(i => i !== winner).sort((a, b) => g.hands[a].length - g.hands[b].length);
  g.ranking = winner == null ? rest : [winner, ...rest];
  g.winner = g.ranking[0];
  g.phase = 'over'; g.nextAt = 0; g.deadline = 0; g.doubtAt = 0; g.reveal = null;
  g.msg = `${seatName(room, g.winner)} ficou sem cartas e ganhou!`;
  log(g, g.msg);
  fx(room, { k: 'sfx', s: 'fanfare' });
  talk(room, g.winner, 'win', 'brag', 300);
  room.status = 'ended';
}

// ---- bots ----
function botPlay(room, i, now) {
  const g = room.g, h = g.hands[i], r = rk(g)[g.need];
  const real = h.map((c, k) => (c[0] === r ? k : -1)).filter(k => k >= 0).slice(0, 4);
  let ks;
  if (real.length) {
    ks = real;
    const agg = room.seats[i]?.agg || 1;
    // às vezes enfia uma carta a mais no meio (se não for a última jogada)
    if (ks.length < 4 && h.length > ks.length + 1 && Math.random() < 0.12 * agg) ks = [...ks, farthest(g, h, ks)];
  } else {
    const n = h.length > 1 && Math.random() < 0.3 ? 2 : 1;
    ks = [];
    for (let k = 0; k < n; k++) ks.push(farthest(g, h, ks));
    if (Math.random() < 0.3) talk(room, i, 'bluff', 'brag', 400);
  }
  play(room, i, ks, now);
}
// a carta cujo valor vai demorar mais pra ser pedido (a menos útil pra mim)
function farthest(g, h, skip) {
  let best = -1, bd = -1;
  const R = rk(g), n = R.length;
  h.forEach((c, k) => { if (skip.includes(k)) return; const d = (R.indexOf(c[0]) - g.need + n) % n; if (d > bd) { bd = d; best = k; } });
  return best;
}

export function act(room, seat, a, now) {
  const g = room.g;
  if (!g || seat < 0) fail('Você não está jogando');
  g.now = now;
  if (a.t === 'play') {
    if (g.phase !== 'play' || g.turn !== seat) fail('Não é sua vez');
    play(room, seat, Array.isArray(a.ks) ? a.ks : [], now);
    return true;
  }
  if (a.t === 'doubt') {
    if (g.phase !== 'window') fail('Agora não dá pra duvidar');
    if (g.last.by === seat) fail('Duvidar de si mesmo? 😅');
    doubt(room, seat, now);
    return true;
  }
  fail('Jogada inválida');
}

export function tick(room, now) {
  const g = room.g;
  if (!g || g.phase === 'over') return false;
  g.now = now;
  if (g.phase === 'play') {
    if (g.autoTurn) { if (now >= g.nextAt) { botPlay(room, g.turn, now); return true; } return false; }
    if (isAuto(room, g.turn, now)) { if (now >= g.turnAt + 600) { botPlay(room, g.turn, now); return true; } return false; }
    if (g.deadline && now >= g.deadline) { strike(room, g.turn); botPlay(room, g.turn, now); return true; }
    return false;
  }
  if (g.phase === 'window') {
    if (g.doubtAt && now >= g.doubtAt && g.doubtBy >= 0) { doubt(room, g.doubtBy, now); return true; }
    if (now >= g.nextAt) { afterWindow(room, now); return true; }
    return false;
  }
  if (g.phase === 'reveal' && now >= g.nextAt) { afterReveal(room, now); return true; }
  return false;
}

export function nextAt(room) {
  const g = room.g;
  if (!g || g.phase === 'over') return null;
  let t;
  if (g.phase === 'play') t = g.autoTurn ? g.nextAt : Math.min(g.deadline || Infinity, humanDueAt(room, g.turn, 0));
  else t = Math.min(g.nextAt || Infinity, g.doubtAt || Infinity);
  return Number.isFinite(t) ? t : null;
}

export function view(room, me) {
  const g = room.g;
  return {
    hands: g.hands.map((h, i) => (i === me ? h : h.map(() => null))), pile: g.pile.length, need: rk(g)[g.need], ranks: rk(g), turn: g.turn, phase: g.phase,
    last: g.last ? { by: g.last.by, n: g.last.n, claim: g.last.claim } : null,
    reveal: g.reveal, decks: g.decks, winner: g.winner, ranking: g.ranking, msg: g.msg, log: g.log.slice(0, 5), fx: g.fx, deadline: g.deadline,
    can: {
      play: me >= 0 && g.phase === 'play' && g.turn === me,
      doubt: me >= 0 && g.phase === 'window' && g.last && g.last.by !== me,
    },
  };
}
