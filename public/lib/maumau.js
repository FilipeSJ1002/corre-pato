// Mau-Mau — motor puro. Baralho de 52. Descarte por naipe ou valor.
// 8 = curinga (escolhe o naipe) · 2 = próximo compra 2 (acumula) · Dama = pula · Ás = inverte.
// Ficou com 1 carta? Grite MAU-MAU! Se esquecer e alguém pegar, compra 2.
import { shuffle, isAuto, isBot, seatName, strike, humanTimer, humanDueAt, fail } from './util.js';
import { say as castSay } from './cast.js';

export const info = { id: 'maumau', title: 'Mau-Mau', minPlayers: 2 };
export const defaults = { target: 3 };
export const seatCount = () => 6;
export const botNames = [['Bia Fichinha', 1.2, 'bia'], ['Tio do Pavê', 1, 'pave'], ['Tia Ruth', 0.9, 'ruth'], ['Zé Blefe', 1.5, 'ze'], ['Juju Boleira', 1.1, 'juju'], ['Doutor Lima', 0.7, 'lima']];
export const normSettings = s => ({ target: [1, 3, 5].includes(+s.target) ? +s.target : 3 });

const RANKS = 'A23456789TJQK', SUITS = 'shdc';
const pick = a => a[Math.random() * a.length | 0];
const active = g => g.hands.map((h, i) => (g.in[i] ? i : -1)).filter(i => i >= 0);

function fx(room, ev, delay = 0) { const g = room.g; g.fx.push({ id: ++g.fxId, at: g.now + delay, ...ev }); if (g.fx.length > 30) g.fx.splice(0, g.fx.length - 30); }
function talk(room, seat, kind, mood = 'normal', delay = 0, chance = 1) {
  const s = room.seats[seat];
  if (!s || !s.bot || Math.random() > chance) return;
  fx(room, { k: 'say', s: seat, t: castSay(s.ch, kind), mood, ch: s.ch }, delay);
}
function log(g, t) { g.log.unshift(t); g.log.length = Math.min(g.log.length, 8); }
const top = g => g.pile[g.pile.length - 1];
const nice = c => (c[0] === 'T' ? '10' : c[0]) + ({ s: '♠', h: '♥', d: '♦', c: '♣' })[c[1]];

export function start(room, now) {
  room.g = {
    now, in: room.seats.map(Boolean), wins: room.seats.map(() => 0), roundNo: 0, dealer: -1, hands: room.seats.map(() => []),
    draw: [], pile: [], suit: 's', dir: 1, turn: -1, pending: 0, drew: false, one: null, catchAt: 0, phase: 'idle',
    winner: null, ranking: null, ready: [], log: [], msg: '', fx: [], fxId: 0, nextAt: 0, deadline: 0, turnAt: 0, autoTurn: false,
  };
  startRound(room, now);
}
export function onSit(room, seat) { const g = room.g; if (g) g.in[seat] = g.in[seat] || false; }

function nextSeat(g, i, steps = 1) {
  const n = g.hands.length; let j = i;
  for (let s = 0; s < steps; s++) { for (let k = 0; k < n; k++) { j = ((j + g.dir) % n + n) % n; if (g.in[j]) break; } }
  return j;
}

function startRound(room, now) {
  const g = room.g;
  g.roundNo++;
  g.in = room.seats.map(Boolean);
  const act = active(g);
  g.dealer = g.dealer < 0 ? act[0] : nextSeat(g, g.dealer);
  const deck = shuffle([...RANKS].flatMap(r => [...SUITS].map(s => r + s)));
  g.hands = g.hands.map((_, i) => (g.in[i] ? deck.splice(0, 7) : []));
  let start = deck.pop();
  while ('28QA'.includes(start[0])) { deck.unshift(start); start = deck.pop(); }
  Object.assign(g, { draw: deck, pile: [start], suit: start[1], dir: 1, pending: 0, drew: false, one: null, catchAt: 0, winner: null, ready: [] });
  g.turn = nextSeat(g, g.dealer);
  g.phase = 'play';
  g.msg = `Rodada ${g.roundNo}: descarte por naipe ou valor`;
  log(g, g.msg);
  fx(room, { k: 'deal' });
  beginTurn(room, now, 1200);
}

function beginTurn(room, now, extra = 0) {
  const g = room.g;
  g.turnAt = now + extra; g.drew = false;
  // Quem ficou com 1 carta e não gritou até chegar a vez dele de novo escapou.
  if (g.one && g.one.seat === g.turn) g.one = null;
  g.autoTurn = isAuto(room, g.turn, now);
  if (g.autoTurn) { g.deadline = 0; g.nextAt = now + extra + 900 + Math.random() * 700; }
  else { const t = humanTimer(room); g.deadline = t ? now + extra + t : 0; g.nextAt = g.deadline; }
}

export function canPlay(g, c) {
  if (g.pending > 0) return c[0] === '2';
  return c[0] === '8' || c[1] === g.suit || c[0] === top(g)[0];
}

function refill(g) {
  if (g.draw.length) return;
  const t = g.pile.pop();
  g.draw = shuffle(g.pile); g.pile = [t];
}
function give(room, seat, n) {
  const g = room.g; let got = 0;
  for (let k = 0; k < n; k++) { refill(g); if (!g.draw.length) break; g.hands[seat].push(g.draw.pop()); got++; }
  if (g.one && g.one.seat === seat && g.hands[seat].length !== 1) g.one = null;
  return got;
}

function play(room, seat, k, suit, now) {
  const g = room.g;
  const card = g.hands[seat].splice(k, 1)[0];
  g.pile.push(card);
  g.suit = card[0] === '8' ? (SUITS.includes(suit) ? suit : card[1]) : card[1];
  fx(room, { k: 'sfx', s: 'flick' });
  const name = seatName(room, seat);
  let steps = 1;
  if (card[0] === '2') { g.pending += 2; fx(room, { k: 'stamp', t: `+${g.pending}`, small: 1 }); talk(room, seat, 'plus2', 'mock', 200, 0.5); }
  else if (card[0] === 'Q') { steps = 2; fx(room, { k: 'stamp', t: 'PULA!', small: 1 }); talk(room, seat, 'skip', 'mock', 200, 0.4); }
  else if (card[0] === 'A') {
    if (active(g).length === 2) steps = 2; else g.dir *= -1;
    fx(room, { k: 'stamp', t: 'INVERTE!', small: 1 }); fx(room, { k: 'sfx', s: 'whoosh' }); talk(room, seat, 'reverse', 'brag', 200, 0.4);
  } else if (card[0] === '8') { fx(room, { k: 'stamp', t: 'CURINGA!', small: 1 }); talk(room, seat, 'wild', 'brag', 200, 0.4); }
  log(g, `${name} joga ${nice(card)}${card[0] === '8' ? ` e pede ${({ s: '♠', h: '♥', d: '♦', c: '♣' })[g.suit]}` : ''}`);
  const left = g.hands[seat].length;
  if (!left) return winRound(room, seat, now);
  if (left === 1) {
    g.one = { seat, at: now, called: false };
    if (isBot(room, seat)) {
      if (Math.random() < 0.85) callMau(room, seat, now, 500);
    } else g.catchAt = 0;
    scheduleCatch(room, now);
  }
  g.turn = nextSeat(g, seat, steps);
  g.msg = `${name} jogou`;
  beginTurn(room, now);
}

function scheduleCatch(room, now) {
  const g = room.g;
  if (!g.one || g.one.called) { g.catchAt = 0; return; }
  const hunters = active(g).filter(j => j !== g.one.seat && isBot(room, j));
  g.catchAt = hunters.length ? now + 2600 + Math.random() * 2600 : 0;
}
function callMau(room, seat, now, delay = 0) {
  const g = room.g;
  if (!g.one || g.one.seat !== seat || g.one.called) return false;
  g.one.called = true; g.catchAt = 0;
  fx(room, { k: 'stamp', t: 'MAU-MAU!' }, delay);
  fx(room, { k: 'sfx', s: 'horn' }, delay);
  const s = room.seats[seat];
  fx(room, { k: 'say', s: seat, t: castSay(s && s.bot ? s.ch : null, 'maumau'), mood: 'shout', ch: s && s.ch }, delay);
  log(g, `${seatName(room, seat)} gritou MAU-MAU!`);
  return true;
}
function doCatch(room, by, now) {
  const g = room.g, v = g.one.seat;
  g.one = null; g.catchAt = 0;
  give(room, v, 2);
  fx(room, { k: 'stamp', t: 'PEGOU!' }); fx(room, { k: 'sfx', s: 'laugh' });
  const s = room.seats[by];
  fx(room, { k: 'say', s: by, t: castSay(s && s.bot ? s.ch : null, 'caught'), mood: 'mock', ch: s && s.ch });
  talk(room, v, 'lose', 'sad', 900, 0.7);
  g.msg = `${seatName(room, by)} pegou ${seatName(room, v)} sem gritar: compra 2!`;
  log(g, g.msg);
}

function draw(room, seat, now) {
  const g = room.g;
  if (g.pending > 0) {
    const n = g.pending; g.pending = 0;
    give(room, seat, n);
    g.msg = `${seatName(room, seat)} comprou ${n}`;
    log(g, g.msg); fx(room, { k: 'sfx', s: 'bonk' });
    talk(room, seat, 'lose', 'sad', 200, 0.4);
    g.turn = nextSeat(g, seat);
    return beginTurn(room, now);
  }
  if (g.drew) fail('Você já comprou; jogue ou passe');
  give(room, seat, 1);
  g.drew = true;
  const h = g.hands[seat];
  if (!h.length || !canPlay(g, h[h.length - 1])) { g.msg = `${seatName(room, seat)} comprou e passou`; return pass(room, seat, now, true); }
  g.msg = `${seatName(room, seat)} comprou uma`;
  if (!g.autoTurn) { const t = humanTimer(room); g.deadline = t ? now + Math.min(t, 15000) : 0; g.nextAt = g.deadline; }
  else g.nextAt = now + 700;
}
function pass(room, seat, now) { const g = room.g; g.turn = nextSeat(g, seat); beginTurn(room, now); }

function winRound(room, seat, now) {
  const g = room.g;
  g.wins[seat]++;
  g.one = null; g.catchAt = 0; g.pending = 0;
  g.winner = seat;
  g.msg = `${seatName(room, seat)} bateu!`;
  log(g, g.msg);
  fx(room, { k: 'stamp', t: 'BATEU!' }); fx(room, { k: 'sfx', s: 'fanfare' });
  talk(room, seat, 'win', 'brag', 400);
  const losers = active(g).filter(j => j !== seat && isBot(room, j));
  if (losers.length) talk(room, pick(losers), 'lose', 'sad', 1500, 0.6);
  g.phase = 'round'; g.deadline = 0; g.ready = [];
  g.nextAt = now + (room.offline ? 5000 : 4500);
}

function gameOver(room) {
  const g = room.g;
  g.ranking = active(g).sort((a, b) => g.wins[b] - g.wins[a] || g.hands[a].length - g.hands[b].length);
  g.phase = 'over'; g.nextAt = 0; g.deadline = 0;
  g.msg = `${seatName(room, g.ranking[0])} é o rei do Mau-Mau!`;
  room.status = 'ended';
}

// ---- bots ----
function botTurn(room, i, now) {
  const g = room.g, h = g.hands[i];
  const ok = h.map((c, k) => k).filter(k => canPlay(g, h[k]));
  if (!ok.length) return g.drew ? pass(room, i, now) : draw(room, i, now);
  const nxt = nextSeat(g, i), danger = g.hands[nxt].length <= 2;
  const count = s => h.filter(c => c[1] === s).length;
  const score = k => {
    const c = h[k]; let v = count(c[1]);
    if (c[0] === '8') v -= 10;
    if (danger && '2Q'.includes(c[0])) v += 6;
    if (c[0] === 'A' && danger) v += 3;
    return v + Math.random();
  };
  const k = ok.sort((a, b) => score(b) - score(a))[0];
  let suit = null;
  if (h[k][0] === '8') { const rest = h.filter((c, j) => j !== k); suit = [...SUITS].sort((a, b) => rest.filter(c => c[1] === b).length - rest.filter(c => c[1] === a).length)[0]; }
  play(room, i, k, suit, now);
}

// ---- entrada ----
export function act(room, seat, a, now) {
  const g = room.g;
  if (!g || seat < 0) fail('Você não está jogando');
  g.now = now;
  if (a.t === 'ready') {
    if (g.phase !== 'round') return false;
    if (!g.ready.includes(seat)) g.ready.push(seat);
    if (!active(g).some(j => !isBot(room, j) && !isAuto(room, j, now) && !g.ready.includes(j))) g.nextAt = Math.min(g.nextAt, now);
    tick(room, now); return true;
  }
  if (a.t === 'mau') { if (!callMau(room, seat, now)) fail('Agora não precisa gritar'); return true; }
  if (a.t === 'catch') {
    if (!g.one || g.one.called || g.one.seat === seat || now - g.one.at < 1000) fail('Não dá pra pegar ninguém agora');
    doCatch(room, seat, now); return true;
  }
  if (g.phase !== 'play') fail('Espera a próxima rodada');
  if (g.turn !== seat) fail('Não é a sua vez');
  if (a.t === 'play') {
    const k = +a.k, c = g.hands[seat][k];
    if (!c) fail('Carta inválida');
    if (!canPlay(g, c)) fail(g.pending ? `Jogue um 2 ou compre ${g.pending}` : 'Essa carta não combina com a mesa');
    if (c[0] === '8' && !SUITS.includes(a.suit)) fail('Escolha o naipe');
    play(room, seat, k, a.suit, now); return true;
  }
  if (a.t === 'draw') { draw(room, seat, now); return true; }
  if (a.t === 'pass') { if (!g.drew) fail('Compre uma carta antes de passar'); pass(room, seat, now); return true; }
  fail('Jogada inválida');
}

export function tick(room, now) {
  const g = room.g;
  if (!g) return false;
  g.now = now;
  if (g.phase === 'play') {
    if (g.catchAt && g.one && !g.one.called && now >= g.catchAt) {
      const hunters = active(g).filter(j => j !== g.one.seat && isBot(room, j));
      if (hunters.length && Math.random() < 0.75) { doCatch(room, pick(hunters), now); return true; }
      g.catchAt = 0; return true;
    }
    if (g.autoTurn) { if (now >= g.nextAt) { botTurn(room, g.turn, now); return true; } return false; }
    if (isAuto(room, g.turn, now)) { if (now >= g.turnAt + 600) { botTurn(room, g.turn, now); return true; } return false; }
    if (g.deadline && now >= g.deadline) { strike(room, g.turn); botTurn(room, g.turn, now); return true; }
    return false;
  }
  if (g.phase === 'round' && now >= g.nextAt) {
    if (g.wins[g.winner] >= room.settings.target) gameOver(room); else startRound(room, now);
    return true;
  }
  return false;
}

export function nextAt(room) {
  const g = room.g;
  if (!g) return null;
  let t = null;
  if (g.phase === 'play') {
    t = g.autoTurn ? g.nextAt : Math.min(g.deadline || Infinity, humanDueAt(room, g.turn, 0));
    if (g.catchAt) t = Math.min(t ?? Infinity, g.catchAt);
  } else if (g.phase === 'round') t = g.nextAt;
  return Number.isFinite(t) ? t : null;
}

export function view(room, me, now) {
  const g = room.g;
  const myTurn = me >= 0 && g.phase === 'play' && g.turn === me;
  const mine = me >= 0 ? g.hands[me] : [];
  return {
    hands: g.hands.map((h, i) => (i === me ? h : h.map(() => null))), in: g.in, wins: g.wins, target: room.settings.target,
    top: top(g), suit: g.suit, dir: g.dir, turn: g.turn, pending: g.pending, drew: g.drew, drawLeft: g.draw.length, phase: g.phase,
    one: g.one ? { seat: g.one.seat, called: g.one.called } : null, winner: g.winner, roundNo: g.roundNo,
    can: {
      play: myTurn ? mine.map((c, k) => (canPlay(g, c) ? k : -1)).filter(k => k >= 0) : [],
      draw: myTurn, pass: myTurn && g.drew,
      mau: !!(g.one && g.one.seat === me && !g.one.called),
      catch: g.one && !g.one.called && g.one.seat !== me && me >= 0 ? g.one.seat : null,
    },
    msg: g.msg, log: g.log, deadline: g.deadline, nextAt: g.nextAt, ready: g.ready, ranking: g.ranking,
    fx: g.fx,
  };
}
