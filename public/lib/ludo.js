// Ludo — motor puro, portado do protótipo "Ludo a dois". Tire 1 ou 6 pra sair, coma o peão
// do outro (fora das casas seguras) e leve os 4 pra casa. 6, comer ou chegar = joga de novo.
import { isAuto, isBot, seatName, strike, humanTimer, humanDueAt, fail } from './util.js';
import { say as castSay } from './cast.js';

export const info = { id: 'ludo', title: 'Ludo', minPlayers: 2, fullTable: true };
export const defaults = { mode: 4 };
export const seatCount = s => (+s.mode === 2 ? 2 : 4);
export const normSettings = s => ({ mode: +s.mode === 2 ? 2 : 4 });
export const botNames = [['Bia Fichinha', 1, 'bia'], ['Seu Ademar', 1, 'ademar'], ['Juju Boleira', 1, 'juju'], ['Tio do Pavê', 1, 'pave']];

export const PATH = [[6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], [0, 7], [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14], [7, 14], [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9], [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8], [14, 7], [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6], [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0], [7, 0], [6, 0]];
export const OFF = { r: 0, g: 13, b: 26, y: 39 };
export const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
export const NAME = { r: 'Vermelho', g: 'Verde', b: 'Azul', y: 'Amarelo' };
export const colorsFor = n => (n === 2 ? ['r', 'b'] : ['r', 'g', 'b', 'y']);
const tIdx = (c, p) => (OFF[c] + p) % 52;
const rnd = n => { const a = new Uint32Array(1); globalThis.crypto.getRandomValues(a); return a[0] % n; };

function fx(room, ev, delay = 0) { const g = room.g; g.fx.push({ id: ++g.fxId, at: g.now + delay, ...ev }); if (g.fx.length > 30) g.fx.splice(0, g.fx.length - 30); }
function talk(room, seat, kind, mood, delay = 0, chance = 1) {
  const s = room.seats[seat];
  if (!s || !s.bot || Math.random() > chance) return;
  fx(room, { k: 'say', s: seat, t: castSay(s.ch, kind), mood }, delay);
}
function log(g, t) { g.log.unshift(t); g.log.length = Math.min(g.log.length, 8); }

export function legal(g, c, d) {
  const out = [];
  g.pos[c].forEach((p, i) => { if (p < 0) { if (d === 6 || d === 1) out.push(i); } else if (p < 56 && p + d <= 56) out.push(i); });
  return out;
}

export function start(room, now) {
  const cols = colorsFor(room.seats.length);
  room.g = {
    now, cols, pos: Object.fromEntries(cols.map(c => [c, [-1, -1, -1, -1]])), turn: 0, dice: 0, rolled: false, roll: 0,
    last: null, moveId: 0, winner: null, phase: 'roll', ranking: null,
    log: [], msg: '', fx: [], fxId: 0, nextAt: 0, deadline: 0, turnAt: 0, autoTurn: false,
  };
  log(room.g, 'Valendo! Tire 1 ou 6 pra sair da base.');
  fx(room, { k: 'toast', t: 'Valendo!' });
  beginTurn(room, now, 900);
}

function beginTurn(room, now, extra = 0) {
  const g = room.g;
  g.phase = 'roll'; g.rolled = false; g.turnAt = now + extra;
  g.autoTurn = isAuto(room, g.turn, now);
  g.msg = `Vez de ${seatName(room, g.turn)} (${NAME[g.cols[g.turn]]})`;
  if (g.autoTurn) { g.deadline = 0; g.nextAt = now + extra + 800; }
  else { const t = humanTimer(room); g.deadline = t ? now + extra + t : 0; g.nextAt = g.deadline; }
}

function roll(room, now) {
  const g = room.g, c = g.cols[g.turn];
  g.dice = 1 + rnd(6); g.roll++; g.rolled = true;
  fx(room, { k: 'dice', v: g.dice, c });
  const L = legal(g, c, g.dice);
  const anim = 1100;
  if (!L.length) {
    g.phase = 'pass'; g.msg = `${seatName(room, g.turn)} tirou ${g.dice}: sem jogada`;
    fx(room, { k: 'toast', t: 'Sem jogada 😅' }, anim);
    g.deadline = 0; g.nextAt = now + anim + 1000;
    return;
  }
  g.phase = 'move';
  g.msg = `${seatName(room, g.turn)} tirou ${g.dice}!`;
  const onBoard = g.pos[c].filter(p => p >= 0 && p < 56).length;
  if (L.length === 1 && onBoard + ((g.dice === 6 || g.dice === 1) && g.pos[c].some(p => p < 0) ? 1 : 0) <= 1) {
    g.autoMove = L[0]; g.deadline = 0; g.nextAt = now + anim + 500; return;
  }
  g.autoMove = null;
  if (g.autoTurn) { g.deadline = 0; g.nextAt = now + anim + 600; }
  else { const t = humanTimer(room); g.deadline = t ? now + anim + t : 0; g.nextAt = g.deadline; }
}

function move(room, i, now) {
  const g = room.g, seat = g.turn, c = g.cols[seat], d = g.dice;
  const from = g.pos[c][i], to = from < 0 ? 0 : from + d, caps = [];
  g.pos[c][i] = to;
  if (to <= 50) {
    const t = tIdx(c, to);
    if (!SAFE.has(t)) g.cols.forEach((o, os) => {
      if (o === c) return;
      g.pos[o].forEach((p, j) => { if (p >= 0 && p <= 50 && tIdx(o, p) === t) { caps.push([o, j]); g.pos[o][j] = -1; } });
    });
  }
  const won = g.pos[c].every(p => p === 56), extra = d === 6 || caps.length > 0 || to === 56;
  g.last = { c, i, from, to, caps, id: ++g.moveId };
  const steps = from < 0 ? 1 : to - from;
  const dur = steps * 190 + (caps.length ? 1000 : 0) + (to === 56 ? 550 : 0);
  if (caps.length) {
    log(g, `${seatName(room, seat)} comeu ${caps.length > 1 ? caps.length + ' peões' : 'um peão'}!`);
    talk(room, seat, 'win', 'mock', dur - 700, 0.6);
    caps.forEach(([o]) => talk(room, g.cols.indexOf(o), 'lose', 'sad', dur, 0.5));
  }
  if (to === 56) log(g, `${seatName(room, seat)} levou um peão pra casa 🏠`);
  g.phase = 'anim'; g.deadline = 0; g.nextAt = now + dur + 250;
  g.after = won ? 'win' : extra ? 'again' : 'next';
}

function afterMove(room, now) {
  const g = room.g, seat = g.turn;
  const a = g.after; g.after = null;
  if (a === 'win') {
    g.winner = seat; g.phase = 'over';
    const c = g.cols[seat];
    g.ranking = g.cols.map((cc, s) => s).sort((x, y) => g.pos[g.cols[y]].filter(p => p === 56).length - g.pos[g.cols[x]].filter(p => p === 56).length || g.pos[g.cols[y]].reduce((a2, b) => a2 + Math.max(0, b), 0) - g.pos[g.cols[x]].reduce((a2, b) => a2 + Math.max(0, b), 0));
    g.msg = `${seatName(room, seat)} (${NAME[c]}) levou os 4 pra casa!`;
    log(g, g.msg);
    fx(room, { k: 'win', c });
    talk(room, seat, 'win', 'brag', 600);
    room.status = 'ended';
    return;
  }
  if (a === 'again') { fx(room, { k: 'toast', t: 'Joga de novo!' }); beginTurn(room, now, 300); return; }
  g.turn = (seat + 1) % g.cols.length;
  fx(room, { k: 'turn', s: g.turn });
  beginTurn(room, now, 350);
}

// ---- bot (heurística do protótipo) ----
function threatened(g, c, t) {
  return g.cols.some(o => o !== c && g.pos[o].some(q => { if (q < 0 || q > 50) return false; const dist = (t - tIdx(o, q) + 52) % 52; return dist >= 1 && dist <= 6 && q + dist <= 50; }));
}
function botPick(g, c, d, L) {
  let best = L[0], bs = -1e9;
  for (const i of L) {
    const from = g.pos[c][i], to = from < 0 ? 0 : from + d; let s = to * 0.3;
    if (to === 56) s += 100; if (from < 0) s += 50; if (to > 50 && from <= 50) s += 30;
    if (to <= 50) {
      const t = tIdx(c, to);
      if (!SAFE.has(t) && g.cols.some(o => o !== c && g.pos[o].some(q => q >= 0 && q <= 50 && tIdx(o, q) === t))) s += 80;
      if (SAFE.has(t)) s += 12; else if (threatened(g, c, t)) s -= 25;
    }
    if (from >= 0 && from <= 50 && !SAFE.has(tIdx(c, from)) && threatened(g, c, tIdx(c, from))) s += 20;
    s += Math.random() * 3;
    if (s > bs) { bs = s; best = i; }
  }
  return best;
}
function autoAct(room, now) {
  const g = room.g;
  if (g.phase === 'roll') return roll(room, now);
  if (g.phase === 'move') { const c = g.cols[g.turn]; return move(room, botPick(g, c, g.dice, legal(g, c, g.dice)), now); }
}

export function act(room, seat, a, now) {
  const g = room.g;
  if (!g || seat < 0) fail('Você não está jogando');
  g.now = now;
  if (g.turn !== seat) fail('Não é a sua vez');
  if (a.t === 'roll') { if (g.phase !== 'roll') fail('Você já jogou o dado'); roll(room, now); return true; }
  if (a.t === 'move') {
    if (g.phase !== 'move' || g.autoMove != null) fail('Agora não');
    const c = g.cols[seat], i = +a.i;
    if (!legal(g, c, g.dice).includes(i)) fail('Esse peão não pode andar');
    move(room, i, now); return true;
  }
  fail('Jogada inválida');
}

export function tick(room, now) {
  const g = room.g;
  if (!g) return false;
  g.now = now;
  if (g.phase === 'pass' && now >= g.nextAt) { g.turn = (g.turn + 1) % g.cols.length; fx(room, { k: 'turn', s: g.turn }); beginTurn(room, now, 300); return true; }
  if (g.phase === 'anim' && now >= g.nextAt) { afterMove(room, now); return true; }
  if (g.phase === 'move' && g.autoMove != null) { if (now >= g.nextAt) { const i = g.autoMove; g.autoMove = null; move(room, i, now); return true; } return false; }
  if (g.phase === 'roll' || g.phase === 'move') {
    if (g.autoTurn) { if (now >= g.nextAt) { autoAct(room, now); return true; } return false; }
    if (isAuto(room, g.turn, now)) { if (now >= g.turnAt + 600) { autoAct(room, now); return true; } return false; }
    if (g.deadline && now >= g.deadline) { strike(room, g.turn); autoAct(room, now); return true; }
  }
  return false;
}

export function nextAt(room) {
  const g = room.g;
  if (!g || g.phase === 'over') return null;
  let t;
  if (g.phase === 'pass' || g.phase === 'anim' || (g.phase === 'move' && g.autoMove != null) || g.autoTurn) t = g.nextAt;
  else t = Math.min(g.deadline || Infinity, humanDueAt(room, g.turn, 0));
  return Number.isFinite(t) ? t : null;
}

export function view(room, me) {
  const g = room.g;
  const myTurn = me === g.turn && !isBot(room, me);
  return {
    cols: g.cols, pos: g.pos, turn: g.turn, dice: g.dice, roll: g.roll, rolled: g.rolled, last: g.last, phase: g.phase, winner: g.winner,
    can: { roll: myTurn && g.phase === 'roll', move: myTurn && g.phase === 'move' && g.autoMove == null ? legal(g, g.cols[me], g.dice) : [] },
    msg: g.msg, log: g.log, deadline: g.deadline, ranking: g.ranking, fx: g.fx,
  };
}
