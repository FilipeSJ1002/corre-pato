// Dominó em dupla — motor puro. 28 peças (duplo-seis), 4 jogadores, 7 peças cada, sem monte.
// Parceiros frente a frente (lugares 1 e 3 contra 2 e 4). Na primeira mão quem tem a carroça de sena
// [6|6] abre com ela; depois, abre quem ganhou a mão anterior. Não tem peça que encaixa? Passa.
// Pontos da batida: simples 1, carroça 2, lá e lô 3, cruzada 4. Trancou? Ganha 1 ponto a dupla
// com menos pintas na mão; empate e a próxima mão vale dobrado.
import { shuffle, isAuto, seatName, strike, humanTimer, humanDueAt, fail } from './util.js';
import { say as castSay } from './cast.js';

export const info = { id: 'domino', title: 'Dominó em dupla', minPlayers: 4, fullTable: true };
export const defaults = { target: 6 };
export const seatCount = () => 4;
export const normSettings = s => ({ target: [3, 6, 10].includes(+s.target) ? +s.target : 6 });
export const botNames = [['Seu Ademar', 1.15, 'ademar'], ['Dona Neide', 0.9, 'neide'], ['Tio do Pavê', 1, 'pave'], ['Doutor Lima', 1.2, 'lima'], ['Juju Boleira', 1, 'juju'], ['Tia Ruth', 0.95, 'ruth']];

export const ALL = [];
for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) ALL.push(`${a}${b}`);
export const KINDS = { simples: ['Batida simples', 1], carroca: ['Batida de carroça', 2], laelo: ['Lá e lô', 3], cruzada: ['Cruzada', 4] };
const PASS_MS = 1300, END_MS = 6500;
const va = t => +t[0], vb = t => +t[1];
export const pips = t => va(t) + vb(t);
const dbl = t => t[0] === t[1];
const has = (t, v) => va(t) === v || vb(t) === v;
const other = (t, v) => (va(t) === v ? vb(t) : va(t));
export const team = i => i % 2;
const handPips = h => h.reduce((a, t) => a + pips(t), 0);

function fx(room, ev, delay = 0) { const g = room.g; g.fx.push({ id: ++g.fxId, at: g.now + delay, ...ev }); if (g.fx.length > 30) g.fx.splice(0, g.fx.length - 30); }
function talk(room, seat, kind, mood = 'normal', delay = 0, chance = 1) {
  const s = room.seats[seat];
  if (!s || !s.bot || Math.random() > chance) return;
  fx(room, { k: 'say', s: seat, t: castSay(s.ch, kind), mood }, delay);
}
function log(g, t) { g.log.unshift(t); g.log.length = Math.min(g.log.length, 8); }

export const ends = g => (g.line.length ? [g.line[0][0], g.line[g.line.length - 1][1]] : null);

// Jogadas possíveis: [{t, end}]. Com as duas pontas iguais, só oferece o lado mais curto (fica bonito na mesa).
export function legal(g, seat) {
  const h = g.hands[seat], E = ends(g), out = [];
  if (!E) {
    for (const t of h) if (!g.forced || t === g.forced) out.push({ t, end: 'R' });
    return out;
  }
  const same = E[0] === E[1], short = g.c <= g.line.length - 1 - g.c ? 'L' : 'R';
  for (const t of h) {
    if (same) { if (has(t, E[0])) out.push({ t, end: short }); continue; }
    if (has(t, E[0])) out.push({ t, end: 'L' });
    if (has(t, E[1])) out.push({ t, end: 'R' });
  }
  return out;
}
const canPlay = (g, seat) => legal(g, seat).length > 0;

export function start(room, now) {
  room.g = {
    now, hands: [[], [], [], []], line: [], c: 0, turn: 0, starter: 0, next: null, forced: null, hand: 0,
    score: [0, 0], target: room.settings.target || 6, mult: 1, knownNo: [[], [], [], []], passes: 0,
    phase: 'play', last: null, result: null, winner: null, ranking: null, log: [], msg: '', fx: [], fxId: 0,
    deadline: 0, nextAt: 0, turnAt: 0, autoTurn: false, mustPass: false, plays: 0,
  };
  newHand(room, now, true);
}

function newHand(room, now, first) {
  const g = room.g, deal = shuffle(ALL);
  g.hands = [0, 1, 2, 3].map(i => deal.slice(i * 7, i * 7 + 7).sort((x, y) => va(x) - va(y) || vb(x) - vb(y)));
  g.line = []; g.c = 0; g.hand++; g.knownNo = [[], [], [], []]; g.passes = 0; g.last = null; g.result = null;
  if (first || g.next == null) { g.starter = g.hands.findIndex(h => h.includes('66')); g.forced = '66'; }
  else { g.starter = g.next; g.forced = null; }
  g.turn = g.starter;
  log(g, `Mão ${g.hand}${g.mult > 1 ? ` (vale ${g.mult}×!)` : ''}: abre ${seatName(room, g.starter)}${g.forced ? ' com a carroça de sena' : ''}.`);
  fx(room, { k: 'deal' });
  beginTurn(room, now, 1400);
}

function beginTurn(room, now, extra = 0) {
  const g = room.g;
  g.phase = 'play'; g.turnAt = now + extra;
  if (!canPlay(g, g.turn)) {
    g.mustPass = true; g.autoTurn = true; g.deadline = 0; g.nextAt = now + extra + PASS_MS;
    g.msg = `${seatName(room, g.turn)} não tem peça…`;
    return;
  }
  g.mustPass = false;
  g.autoTurn = isAuto(room, g.turn, now);
  if (g.autoTurn) { g.deadline = 0; g.nextAt = now + extra + 900 + Math.random() * 900; }
  else { const t = humanTimer(room); g.deadline = t ? now + extra + t : 0; g.nextAt = g.deadline; }
  g.msg = g.forced ? `${seatName(room, g.turn)} abre com a carroça de sena [6|6]` : `Vez de ${seatName(room, g.turn)}`;
}

function play(room, seat, t, end, now) {
  const g = room.g, h = g.hands[seat], k = h.indexOf(t);
  if (k < 0) fail('Essa peça não é sua');
  const E = ends(g);
  // pontas iguais: tanto faz o lado, vai no mais curto
  const ok = legal(g, seat).find(m => m.t === t && (m.end === end || !E || E[0] === E[1]));
  if (!ok) fail(g.forced ? 'Abra com a carroça de sena [6|6]' : 'Essa peça não encaixa aí');
  end = ok.end;
  if (!E) { g.line = [[va(t), vb(t)]]; g.c = 0; }
  else if (end === 'L') { g.line.unshift(vb(t) === E[0] ? [va(t), vb(t)] : [vb(t), va(t)]); g.c++; }
  else g.line.push(va(t) === E[1] ? [va(t), vb(t)] : [vb(t), va(t)]);
  h.splice(k, 1);
  g.forced = null; g.passes = 0; g.plays++;
  g.last = { by: seat, t, end: E ? end : 'C' };
  fx(room, { k: 'play', s: seat, t, end: g.last.end });
  if (!h.length) return slam(room, seat, t, E, now);
  if (dbl(t) && pips(t) >= 8) talk(room, seat, 'carroca', 'brag', 300, 0.25);
  if (g.hands.every((_, i) => !canPlay(g, i))) return lockEnd(room, seat, now);
  log(g, `${seatName(room, seat)} jogou [${t[0]}|${t[1]}]`);
  g.turn = (seat + 1) % 4;
  beginTurn(room, now, 250);
}

function pass(room, now) {
  const g = room.g, s = g.turn, E = ends(g);
  for (const v of E || []) if (!g.knownNo[s].includes(v)) g.knownNo[s].push(v);
  g.knownNo[s].sort();
  g.passes++;
  fx(room, { k: 'pass', s });
  talk(room, s, 'knock', 'sad', 150, 0.45);
  log(g, `${seatName(room, s)} passou`);
  g.turn = (s + 1) % 4;
  beginTurn(room, now, 300);
}

function slam(room, seat, t, E, now) {
  const both = !!E && has(t, E[0]) && has(t, E[1]);
  const kind = dbl(t) && both ? 'cruzada' : !dbl(t) && both && E[0] !== E[1] ? 'laelo' : dbl(t) ? 'carroca' : 'simples';
  const [name, pts] = KINDS[kind];
  talk(room, seat, 'slam', 'brag', 250);
  const mate = (seat + 2) % 4;
  talk(room, mate, 'partner', 'brag', 1500, 0.6);
  room.g.next = seat;
  endHand(room, now, team(seat), pts, `${seatName(room, seat)} bateu! ${name}`, kind, seat);
}

function lockEnd(room, seat, now) {
  const g = room.g;
  const tp = [0, 1].map(k => handPips(g.hands[k]) + handPips(g.hands[k + 2]));
  talk(room, seat, 'lock', 'shout', 200, 0.8);
  if (tp[0] === tp[1]) {
    g.next = (g.starter + 1) % 4;
    return endHand(room, now, null, 0, `Trancou! Empate em ${tp[0]} pintas: a próxima vale dobrado`, 'tranca', seat);
  }
  const w = tp[0] < tp[1] ? 0 : 1;
  g.next = [w, w + 2].sort((a, b) => handPips(g.hands[a]) - handPips(g.hands[b]))[0];
  endHand(room, now, w, 1, `Trancou! ${tp[w]} × ${tp[1 - w]} pintas`, 'tranca', seat);
}

function endHand(room, now, t, pts, why, kind, by) {
  const g = room.g, mult = g.mult;
  const gain = t === null ? 0 : pts * mult;
  if (t === null) g.mult = Math.min(8, g.mult * 2); else { g.score[t] += gain; g.mult = 1; }
  g.result = { team: t, pts: gain, why, kind, by, mult, pips: [0, 1].map(k => handPips(g.hands[k]) + handPips(g.hands[k + 2])) };
  g.msg = why + (t === null ? '' : ` · +${gain}`);
  log(g, g.msg);
  g.mustPass = false; g.autoTurn = false;
  fx(room, { k: 'end', kind, team: t, pts: gain, by }, 350);
  if (t !== null && g.score[t] >= g.target) {
    g.phase = 'over'; g.deadline = 0; g.nextAt = 0;
    g.winner = t;
    g.ranking = [t, t + 2, 1 - t, 3 - t];
    fx(room, { k: 'sfx', s: 'fanfare' }, 900);
    room.status = 'ended';
    return;
  }
  g.phase = 'end'; g.deadline = now + END_MS; g.nextAt = g.deadline;
}

// ---- bots ----
function lineCount(g, v) { return g.line.filter(([a, b]) => a === v || b === v).length; }
export function botMove(g, i, agg = 1) {
  const moves = legal(g, i), h = g.hands[i], E = ends(g);
  if (moves.length === 1) return moves[0];
  const mate = (i + 2) % 4, foes = [(i + 1) % 4, (i + 3) % 4];
  let best = null, bs = -Infinity;
  for (const m of moves) {
    const t = m.t, rest = h.filter(x => x !== t);
    let s = pips(t) * 0.3 + (dbl(t) ? 2.5 : 0);
    if (!rest.length) s += 1000;
    const ne = !E ? [va(t), vb(t)] : m.end === 'L' ? [other(t, E[0]), E[1]] : [E[0], other(t, E[1])];
    for (const v of new Set(ne)) {
      s += 1.1 * rest.filter(x => has(x, v)).length;
      for (const f of foes) if (g.knownNo[f].includes(v)) s += 1.6;
      if (g.knownNo[mate].includes(v)) s -= 1.3;
    }
    // vai trancar? só se a minha mão for leve
    if (rest.length && ne[0] === ne[1] && lineCount(g, ne[0]) + 1 >= 7) s += handPips(rest) <= 8 ? 4 : -8;
    s += Math.random() * 1.2 * agg;
    if (s > bs) { bs = s; best = m; }
  }
  return best;
}
function botPlay(room, i, now) {
  const g = room.g, m = botMove(g, i, room.seats[i]?.agg || 1);
  play(room, i, m.t, m.end, now);
}

export function act(room, seat, a, now) {
  const g = room.g;
  if (!g || seat < 0) fail('Você não está jogando');
  g.now = now;
  if (a.t === 'play') {
    if (g.phase !== 'play' || g.turn !== seat || g.mustPass) fail('Não é sua vez');
    play(room, seat, String(a.tile || ''), a.end === 'L' ? 'L' : 'R', now);
    return true;
  }
  fail('Jogada inválida');
}

export function tick(room, now) {
  const g = room.g;
  if (!g || g.phase === 'over') return false;
  g.now = now;
  if (g.phase === 'end') { if (now >= g.nextAt) { newHand(room, now, false); return true; } return false; }
  if (g.mustPass) { if (now >= g.nextAt) { pass(room, now); return true; } return false; }
  if (g.autoTurn) { if (now >= g.nextAt) { botPlay(room, g.turn, now); return true; } return false; }
  if (isAuto(room, g.turn, now)) { if (now >= g.turnAt + 600) { botPlay(room, g.turn, now); return true; } return false; }
  if (g.deadline && now >= g.deadline) { strike(room, g.turn); botPlay(room, g.turn, now); return true; }
  return false;
}

export function nextAt(room) {
  const g = room.g;
  if (!g || g.phase === 'over') return null;
  let t;
  if (g.phase === 'play' && !g.mustPass && !g.autoTurn) t = Math.min(g.deadline || Infinity, humanDueAt(room, g.turn, 0));
  else t = g.nextAt;
  return Number.isFinite(t) ? t : null;
}

export function view(room, me) {
  const g = room.g, open = g.phase !== 'play';
  const mine = me >= 0 && g.phase === 'play' && g.turn === me && !g.mustPass;
  return {
    hands: g.hands.map((h, i) => (i === me || open ? h : h.map(() => null))),
    line: g.line, c: g.c, ends: ends(g), turn: g.turn, phase: g.phase, starter: g.starter, hand: g.hand,
    score: g.score, target: g.target, mult: g.mult, knownNo: g.knownNo, mustPass: g.mustPass, forced: g.forced,
    last: g.last, result: g.result, winner: g.winner, ranking: g.ranking, msg: g.msg, log: g.log.slice(0, 5), fx: g.fx, deadline: g.deadline, nextAt: g.nextAt,
    moves: mine ? legal(g, me) : [],
  };
}
