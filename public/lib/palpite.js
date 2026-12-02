// Fodinha (o jogo do palpite) — motor puro. Baralho de truco (sem 8, 9, 10), manilha pela vira.
// Cada rodada todo mundo recebe N cartas e diz quantas vazas vai fazer. Errou por X, perde X vidas.
// Rodada de 1 carta: você vê a carta de todo mundo, menos a sua (ela fica "na testa").
import { shuffle, isAuto, isBot, seatName, strike, humanTimer, humanDueAt, fail } from './util.js';
import { say as castSay } from './cast.js';

export const info = { id: 'palpite', title: 'Fodinha', minPlayers: 2 };
export const defaults = { lives: 5, maxCards: 5 };
export const seatCount = () => 6;
export const botNames = [['Tio do Pavê', 1.2, 'pave'], ['Dona Neide', 0.7, 'neide'], ['Zé Blefe', 1.6, 'ze'], ['Bia Fichinha', 1, 'bia'], ['Seu Ademar', 0.8, 'ademar'], ['Juju Boleira', 1.1, 'juju']];
export function normSettings(s) {
  return { lives: [3, 5, 7].includes(+s.lives) ? +s.lives : 5, maxCards: [3, 5, 7].includes(+s.maxCards) ? +s.maxCards : 5 };
}

const ORDER = '4567QJKA23', SUITP = { d: 1, s: 2, h: 3, c: 4 };
const manRank = v => ORDER[(ORDER.indexOf(v[0]) + 1) % 10];
export const power = (c, vira) => (c[0] === manRank(vira) ? 20 + SUITP[c[1]] : ORDER.indexOf(c[0]));
const alive = g => g.lives.map((l, i) => (l > 0 ? i : -1)).filter(i => i >= 0);
const nextAlive = (g, i) => { const n = g.lives.length; for (let k = 1; k <= n; k++) { const j = ((i + k) % n + n) % n; if (g.lives[j] > 0) return j; } return i; };
const pick = a => a[Math.random() * a.length | 0];
const nice = c => (c[0] === 'T' ? '10' : c[0]) + ({ s: '♠', h: '♥', d: '♦', c: '♣' })[c[1]];

function fx(room, ev, delay = 0, vis) {
  const g = room.g, e = { id: ++g.fxId, at: g.now + delay, ...ev };
  if (vis) e.vis = vis;
  g.fx.push(e); if (g.fx.length > 30) g.fx.splice(0, g.fx.length - 30);
}
function talk(room, seat, kind, mood = 'normal', delay = 0, chance = 1) {
  const s = room.seats[seat];
  if (!s || !s.bot || Math.random() > chance) return;
  fx(room, { k: 'say', s: seat, t: castSay(s.ch, kind), mood, ch: s.ch }, delay);
}
function log(g, t) { g.log.unshift(t); g.log.length = Math.min(g.log.length, 8); }

export function start(room, now) {
  room.g = {
    now, lives: room.seats.map(s => (s ? room.settings.lives : 0)), dealer: -1, roundNo: 0, step: 0, n: 0, vira: null,
    hands: room.seats.map(() => []), bets: [], won: [], trick: [], lead: -1, turn: -1, phase: 'idle', done: 0,
    trickWin: null, cancelled: [], last: null, out: [], ranking: null, ready: [],
    log: [], msg: '', fx: [], fxId: 0, nextAt: 0, deadline: 0, turnAt: 0, autoTurn: false,
  };
  startRound(room, now);
}
export function onSit(room, seat) { const g = room.g; if (g && g.lives[seat] == null) g.lives[seat] = 0; }

function startRound(room, now) {
  const g = room.g;
  const al = alive(g);
  if (al.length <= 1) return gameOver(room);
  const maxN = Math.max(1, Math.min(room.settings.maxCards, Math.floor(39 / al.length)));
  g.n = (g.step % maxN) + 1; g.step++; g.roundNo++;
  g.dealer = g.dealer < 0 ? al[0] : nextAlive(g, g.dealer);
  const deck = shuffle([...ORDER].flatMap(r => [...'dshc'].map(s => r + s)));
  g.hands = g.lives.map(l => (l > 0 ? deck.splice(0, g.n) : []));
  g.vira = deck.pop();
  Object.assign(g, { bets: g.lives.map(() => null), won: g.lives.map(() => 0), trick: [], done: 0, trickWin: null, cancelled: [], last: null, ready: [] });
  g.lead = g.turn = nextAlive(g, g.dealer);
  g.phase = 'bet';
  g.msg = g.n === 1 ? 'Rodada de 1 carta: a sua está na testa!' : `Rodada de ${g.n} cartas — quantas você faz?`;
  log(g, `Rodada ${g.roundNo}: ${g.n} ${g.n === 1 ? 'carta' : 'cartas'}, vira ${nice(g.vira)}`);
  fx(room, { k: 'deal' });
  if (g.n === 1) {
    fx(room, { k: 'stamp', t: 'NA TESTA!' }, 500);
    const b = al.filter(i => isBot(room, i));
    if (b.length) talk(room, pick(b), 'forehead', 'normal', 1600, 0.7);
  }
  beginTurn(room, now, 1300);
}

function beginTurn(room, now, extra = 0) {
  const g = room.g;
  g.turnAt = now + extra;
  g.autoTurn = isAuto(room, g.turn, now);
  if (g.autoTurn) { g.deadline = 0; g.nextAt = now + extra + 900 + Math.random() * 800; }
  else { const t = humanTimer(room); g.deadline = t ? now + extra + t : 0; g.nextAt = g.deadline; }
}

export function forbidden(g) {
  const pending = alive(g).filter(i => g.bets[i] === null);
  if (pending.length !== 1) return null;
  const f = g.n - alive(g).reduce((s, i) => s + (g.bets[i] || 0), 0);
  return f >= 0 && f <= g.n ? f : null;
}

function bet(room, seat, v, now) {
  const g = room.g;
  g.bets[seat] = v;
  log(g, `${seatName(room, seat)} diz que faz ${v}`);
  fx(room, { k: 'bet', s: seat, v });
  if (v === 0) talk(room, seat, 'bet0', 'normal', 200, 0.25);
  else if (v >= Math.max(2, g.n - 1)) talk(room, seat, 'betHi', 'brag', 200, 0.4);
  if (alive(g).every(i => g.bets[i] !== null)) {
    g.phase = 'play'; g.turn = g.lead;
    const tot = alive(g).reduce((s, i) => s + g.bets[i], 0);
    g.msg = `Palpites: ${tot} para ${g.n} ${g.n === 1 ? 'vaza' : 'vazas'} — ${tot > g.n ? 'vai faltar vaza!' : 'vai sobrar vaza!'}`;
    beginTurn(room, now, 600);
  } else { g.turn = nextAlive(g, g.turn); beginTurn(room, now); }
}

function play(room, seat, k, now) {
  const g = room.g;
  const card = g.hands[seat].splice(k, 1)[0];
  g.trick.push({ seat, card });
  fx(room, { k: 'sfx', s: power(card, g.vira) >= 20 ? 'whoosh' : 'flick' });
  if (g.trick.length === alive(g).length) return resolveTrick(room, now);
  g.turn = nextAlive(g, seat);
  beginTurn(room, now);
}

export function trickResult(trick, vira) {
  const pw = trick.map(p => power(p.card, vira));
  const count = {};
  pw.forEach(p => { if (p < 20) count[p] = (count[p] || 0) + 1; });
  const cancelled = trick.filter((p, i) => pw[i] < 20 && count[pw[i]] > 1).map(p => p.seat);
  let best = -1, win = null;
  trick.forEach((p, i) => { if (!cancelled.includes(p.seat) && pw[i] > best) { best = pw[i]; win = p.seat; } });
  return { win, cancelled, best };
}

function resolveTrick(room, now) {
  const g = room.g;
  const { win, cancelled } = trickResult(g.trick, g.vira);
  g.trickWin = win; g.cancelled = cancelled;
  if (cancelled.length) { fx(room, { k: 'stamp', t: win === null ? 'MELOU!' : 'EMBUCHOU!', small: 1 }); fx(room, { k: 'sfx', s: 'bonk' }); }
  if (win !== null) {
    g.won[win]++;
    g.msg = `${seatName(room, win)} leva a vaza`;
    fx(room, { k: 'sfx', s: 'ding' });
    if (g.won[win] > g.bets[win]) talk(room, win, 'oops', 'sad', 300, 0.5);
    else if (g.won[win] === g.bets[win]) talk(room, win, 'win', 'brag', 300, 0.25);
  } else g.msg = 'Ninguém leva essa!';
  log(g, g.msg);
  g.phase = 'trick'; g.deadline = 0; g.nextAt = now + 1700;
}

function afterTrick(room, now) {
  const g = room.g;
  g.done++;
  const win = g.trickWin;
  g.trick = []; g.trickWin = null; g.cancelled = [];
  if (g.done >= g.n) return scoreRound(room, now);
  g.phase = 'play';
  if (win !== null) g.lead = win;
  g.turn = g.lead;
  beginTurn(room, now);
}

function scoreRound(room, now) {
  const g = room.g, al = alive(g);
  const loss = Object.fromEntries(al.map(i => [i, Math.abs(g.bets[i] - g.won[i])]));
  const died = [];
  if (al.every(i => g.lives[i] - loss[i] <= 0)) {
    al.forEach(i => { g.lives[i] = 1; });
    g.msg = 'Todo mundo ia morrer… MILAGRE! Ninguém sai.';
    fx(room, { k: 'stamp', t: 'MILAGRE!' }); fx(room, { k: 'sfx', s: 'fanfare' });
  } else {
    al.forEach(i => {
      g.lives[i] = Math.max(0, g.lives[i] - loss[i]);
      if (g.lives[i] === 0) { died.push(i); g.out.push(i); }
    });
    const hurt = al.filter(i => loss[i] > 0);
    g.msg = hurt.length ? hurt.map(i => `${seatName(room, i)} −${loss[i]}`).join(' · ') : 'Todo mundo acertou! Ninguém perde vida.';
    fx(room, { k: 'sfx', s: died.length ? 'wah' : 'coins' });
    died.forEach((i, k) => { fx(room, { k: 'stamp', t: `${seatName(room, i)} morreu!`, small: 1 }, 400 + k * 900); talk(room, i, 'bust', 'sad', 700 + k * 900); });
    const exact = al.filter(i => loss[i] === 0 && !died.includes(i) && isBot(room, i));
    if (exact.length) talk(room, pick(exact), 'win', 'brag', 900, 0.5);
    const bad = al.filter(i => loss[i] >= 2 && !died.includes(i) && isBot(room, i));
    if (bad.length) talk(room, pick(bad), 'lose', 'sad', 1300, 0.6);
  }
  g.last = { loss, died };
  log(g, g.msg);
  g.phase = 'score'; g.deadline = 0; g.ready = [];
  g.nextAt = now + (room.offline ? 6000 : 5000);
}

function gameOver(room) {
  const g = room.g;
  const al = alive(g).sort((a, b) => g.lives[b] - g.lives[a]);
  g.ranking = [...al, ...g.out.slice().reverse()];
  g.phase = 'over'; g.nextAt = 0; g.deadline = 0;
  g.msg = al.length ? `${seatName(room, al[0])} sobreviveu!` : 'Fim de jogo';
  log(g, g.msg);
  room.status = 'ended';
}

// ---- bots ----
const Q = [0.02, 0.03, 0.04, 0.06, 0.08, 0.11, 0.15, 0.22, 0.32, 0.45];
function botBet(room, i, now) {
  const g = room.g, m = alive(g).length;
  let v;
  if (g.n === 1) {
    const top = Math.max(...alive(g).filter(j => j !== i).map(j => power(g.hands[j][0], g.vira)));
    const p = top >= 20 ? 0.03 : Math.max(0.05, Math.min(0.85, (9 - top) / 10));
    v = Math.random() < p ? 1 : 0;
  } else {
    const e = g.hands[i].reduce((s, c) => { const p = power(c, g.vira); return s + (p >= 20 ? 0.72 + (p - 20) * 0.07 : Q[p] ** (Math.max(1, (m - 1) / 2))); }, 0);
    v = Math.max(0, Math.min(g.n, Math.round(e + (Math.random() - 0.5) * 0.7)));
  }
  const f = forbidden(g);
  if (v === f) v = v > 0 && (Math.random() < 0.5 || v === g.n) ? v - 1 : v + 1;
  bet(room, i, Math.max(0, Math.min(g.n, v)), now);
}
function botPlay(room, i, now) {
  const g = room.g, h = g.hands[i];
  if (h.length === 1) return play(room, i, 0, now);
  const idx = h.map((c, k) => k).sort((a, b) => power(h[a], g.vira) - power(h[b], g.vira));
  const pw = k => power(h[k], g.vira);
  const cur = g.trick.length ? trickResult(g.trick, g.vira) : { best: -1 };
  const need = g.bets[i] - g.won[i];
  let k;
  if (need > 0) {
    k = idx.find(x => pw(x) > cur.best && !g.trick.some(p => power(p.card, g.vira) === pw(x) && pw(x) < 20));
    if (k === undefined) k = idx[0];
  } else if (!g.trick.length) k = idx[0];
  else {
    const tie = idx.find(x => pw(x) === cur.best && pw(x) < 20);
    const below = idx.filter(x => pw(x) < cur.best);
    k = tie !== undefined ? tie : below.length ? below[below.length - 1] : idx[0];
  }
  play(room, i, k, now);
}
function botAct(room, i, now) { if (room.g.phase === 'bet') botBet(room, i, now); else botPlay(room, i, now); }

// ---- entrada ----
export function act(room, seat, a, now) {
  const g = room.g;
  if (!g || seat < 0) fail('Você não está jogando');
  g.now = now;
  if (a.t === 'ready') {
    if (g.phase !== 'score') return false;
    if (!g.ready.includes(seat)) g.ready.push(seat);
    const waiting = alive(g).some(j => !isBot(room, j) && !isAuto(room, j, now) && !g.ready.includes(j));
    if (!waiting) g.nextAt = Math.min(g.nextAt, now);
    tick(room, now); return true;
  }
  if (g.turn !== seat) fail('Não é a sua vez');
  if (a.t === 'bet') {
    if (g.phase !== 'bet') fail('Agora é hora de jogar carta');
    const v = +a.v;
    if (!Number.isInteger(v) || v < 0 || v > g.n) fail('Palpite inválido');
    if (v === forbidden(g)) fail(`Não pode pedir ${v}: a soma não pode fechar ${g.n}`);
    bet(room, seat, v, now); return true;
  }
  if (a.t === 'play') {
    if (g.phase !== 'play') fail('Ainda é hora do palpite');
    const k = +a.k;
    if (!(k >= 0 && k < g.hands[seat].length)) fail('Carta inválida');
    play(room, seat, k, now); return true;
  }
  fail('Jogada inválida');
}

export function tick(room, now) {
  const g = room.g;
  if (!g) return false;
  g.now = now;
  if (g.phase === 'bet' || g.phase === 'play') {
    if (g.autoTurn) { if (now >= g.nextAt) { botAct(room, g.turn, now); return true; } return false; }
    if (isAuto(room, g.turn, now)) { if (now >= g.turnAt + 600) { botAct(room, g.turn, now); return true; } return false; }
    if (g.deadline && now >= g.deadline) { strike(room, g.turn); botAct(room, g.turn, now); return true; }
    return false;
  }
  if (g.phase === 'trick' && now >= g.nextAt) { afterTrick(room, now); return true; }
  if (g.phase === 'score' && now >= g.nextAt) { startRound(room, now); return true; }
  return false;
}

export function nextAt(room) {
  const g = room.g;
  if (!g) return null;
  let t = null;
  if (g.phase === 'bet' || g.phase === 'play') t = g.autoTurn ? g.nextAt : Math.min(g.deadline || Infinity, humanDueAt(room, g.turn, 0));
  else if (g.phase === 'trick' || g.phase === 'score') t = g.nextAt;
  return Number.isFinite(t) ? t : null;
}

export function view(room, me, now) {
  const g = room.g;
  const hands = g.hands.map((h, i) => {
    if (g.n === 1) return i === me ? h.map(() => null) : h; // a sua na testa, a dos outros à mostra
    return i === me ? h : h.map(() => null);
  });
  const myTurn = me >= 0 && g.turn === me;
  return {
    n: g.n, roundNo: g.roundNo, vira: g.vira, manilha: g.vira ? manRank(g.vira) : null, dealer: g.dealer, turn: g.turn, phase: g.phase,
    lives: g.lives, bets: g.bets, won: g.won, hands, trick: g.trick, trickWin: g.trickWin, cancelled: g.cancelled, last: g.last,
    can: { bet: myTurn && g.phase === 'bet' ? { max: g.n, forbidden: forbidden(g) } : null, play: myTurn && g.phase === 'play' },
    maxLives: room.settings.lives, msg: g.msg, log: g.log, deadline: g.deadline, nextAt: g.nextAt, ready: g.ready, ranking: g.ranking,
    fx: g.fx.filter(e => !e.vis || e.vis.includes(me)),
  };
}
