// Texas Hold'em — motor puro (sem DOM). Roda no servidor e no navegador (modo offline).
// Portado do protótipo "Mesa Verde Poker": avaliação de mãos, side pots e bots.
import { shuffle, isAuto, isBot, seatName, botDelay, strike, humanTimer, humanDueAt, fail } from './util.js';
import { say as castSay } from './cast.js';

// Efeitos para as telas (falas dos bots, carimbos, sons), com horário marcado.
function fx(room, ev, delay = 0) { const g = room.g; g.fx.push({ id: ++g.fxId, at: (g.now || Date.now()) + delay, ...ev }); if (g.fx.length > 30) g.fx.splice(0, g.fx.length - 30); }
function talk(room, i, kind, mood = 'normal', delay = 0, chance = 1) {
  const s = room.seats[i];
  if (!s || !s.bot || Math.random() > chance) return;
  fx(room, { k: 'say', s: i, t: castSay(s.ch, kind), mood }, delay);
}

export const info = { id: 'poker', title: "Texas Hold'em", minPlayers: 2 };
export const defaults = { chips: 1000, bb: 20, blindUp: 0 };
export const seatCount = () => 6;
export const botNames = [['Dona Neide', 0.6, 'neide'], ['Zé Blefe', 1.8, 'ze'], ['Tia Ruth', 1, 'ruth'], ['Seu Ademar', 0.9, 'ademar'], ['Bia Fichinha', 1.3, 'bia'], ['Doutor Lima', 0.45, 'lima']];
export function normSettings(s) {
  const chips = [500, 1000, 2000, 5000].includes(+s.chips) ? +s.chips : 1000;
  const bb = [10, 20, 50, 100].includes(+s.bb) ? +s.bb : 20;
  const blindUp = [0, 6, 10].includes(+s.blindUp) ? +s.blindUp : 0;
  return { chips, bb: Math.min(bb, chips / 10), blindUp };
}

const RANKS = '23456789TJQKA';
const HN = ['Carta alta', 'Par', 'Dois pares', 'Trinca', 'Sequência', 'Flush', 'Full house', 'Quadra', 'Straight flush'];
const SYM = { s: '♠', h: '♥', d: '♦', c: '♣' };
const rv = c => RANKS.indexOf(c[0]) + 2;
const fmt = n => n.toLocaleString('pt-BR');
const txt = c => (c[0] === 'T' ? '10' : c[0]) + SYM[c[1]];

function eval5(cs) {
  const r = cs.map(rv).sort((a, b) => b - a), fl = cs.every(c => c[1] === cs[0][1]);
  let st = 0;
  if (new Set(r).size === 5) { if (r[0] - r[4] === 4) st = r[0]; else if (r[0] === 14 && r[1] === 5) st = 5; }
  const cnt = {}; r.forEach(x => cnt[x] = (cnt[x] || 0) + 1);
  const g = Object.entries(cnt).map(([k, v]) => [v, +k]).sort((a, b) => b[0] - a[0] || b[1] - a[1]), ks = g.map(x => x[1]);
  if (st && fl) return [8, st];
  if (g[0][0] === 4) return [7, ...ks];
  if (g[0][0] === 3 && g[1][0] === 2) return [6, ...ks];
  if (fl) return [5, ...r];
  if (st) return [4, st];
  if (g[0][0] === 3) return [3, ...ks];
  if (g[0][0] === 2 && g[1][0] === 2) return [2, ...ks];
  if (g[0][0] === 2) return [1, ...ks];
  return [0, ...r];
}
function cmp(a, b) { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; }
export function best(cs) {
  let b = null, bc = null; const n = cs.length;
  const pick = (s, acc) => {
    if (acc.length === 5) { const v = eval5(acc); if (!b || cmp(v, b) > 0) { b = v; bc = acc; } return; }
    for (let i = s; i < n; i++) pick(i + 1, [...acc, cs[i]]);
  };
  pick(0, []);
  return b ? { s: b, cards: bc } : null;
}
const handName = s => s[0] === 8 && s[1] === 14 ? 'Royal flush' : HN[s[0]];

const canAct = p => !!p && !p.out && !p.folded && !p.allIn;
const potSize = g => g.P.reduce((s, p) => s + (p ? p.total : 0), 0);
const mkSeat = chips => ({ chips, hole: [], bet: 0, total: 0, folded: true, allIn: false, acted: false, out: false, res: '', win: false, score: null, best: null, last: '' });

function log(g, t) { g.log.unshift(t); g.log.length = Math.min(g.log.length, 8); }
function say(room, i, t) { const s = `${seatName(room, i)} ${t}`; room.g.msg = s; log(room.g, s); }
function seatAfter(P, i) { const n = P.length; let j = i; for (let k = 0; k < n; k++) { j = (j + 1 + n) % n; if (P[j] && !P[j].out) return j; } return i; }
function nextActor(P, i) { const n = P.length; for (let k = 1; k <= n; k++) { const j = ((i + k) % n + n) % n; if (canAct(P[j])) return j; } return -1; }
function putIn(p, amt) { const a = Math.max(0, Math.min(amt, p.chips)); p.chips -= a; p.bet += a; p.total += a; if (p.chips === 0) p.allIn = true; return a; }

export function start(room, now) {
  const st = room.settings;
  room.g = {
    handNo: 0, dealer: -1, stage: 0, phase: 'idle', deck: [], board: [], cur: -1, curBet: 0,
    bb: st.bb, sb: st.bb / 2, minRaise: st.bb, reveal: false,
    P: room.seats.map(s => (s ? mkSeat(st.chips) : null)),
    log: [], msg: '', nextAt: 0, deadline: 0, turnAt: 0, bust: [], ready: [], ranking: null, fx: [], fxId: 0, now,
  };
  startHand(room, now);
}

// Alguém sentou num lugar vazio no meio da partida: entra na próxima mão.
export function onSit(room, seat) {
  const g = room.g;
  if (g && !g.P[seat]) g.P[seat] = mkSeat(room.settings.chips);
}

function startHand(room, now) {
  const g = room.g, P = g.P;
  g.now = now;
  P.forEach((p, i) => { if (p && !p.out && p.chips <= 0) { p.out = true; g.bust.push(i); talk(room, i, 'bust', 'sad', 300); } });
  const alive = P.map((p, i) => (p && !p.out ? i : -1)).filter(i => i >= 0);
  if (alive.length <= 1 || !alive.some(i => !isBot(room, i))) return gameOver(room);
  if (room.settings.blindUp && g.handNo > 0 && g.handNo % room.settings.blindUp === 0) {
    g.bb *= 2; g.sb = g.bb / 2; log(g, `Blinds sobem para ${fmt(g.sb)}/${fmt(g.bb)}`);
  }
  g.handNo++; g.reveal = false; g.stage = 0; g.board = []; g.ready = [];
  g.deck = shuffle([...RANKS].flatMap(r => [...'shdc'].map(s => r + s)));
  P.forEach(p => p && Object.assign(p, { hole: [], bet: 0, total: 0, folded: p.out, allIn: false, acted: false, res: '', win: false, score: null, best: null, last: '' }));
  g.dealer = seatAfter(P, g.dealer);
  const sb = alive.length === 2 ? g.dealer : seatAfter(P, g.dealer), bb = seatAfter(P, sb);
  putIn(P[sb], g.sb); putIn(P[bb], g.bb);
  P[sb].last = `Small ${fmt(P[sb].bet)}`; P[bb].last = `Big ${fmt(P[bb].bet)}`;
  for (let k = 0; k < 2; k++) P.forEach(p => { if (p && !p.out) p.hole.push(g.deck.pop()); });
  g.curBet = g.bb; g.minRaise = g.bb; g.cur = nextActor(P, bb);
  g.msg = 'Cartas na mesa. Boa sorte!';
  log(g, `Mão ${g.handNo}: ${seatName(room, sb)} põe ${fmt(g.sb)}, ${seatName(room, bb)} põe ${fmt(g.bb)}`);
  step(room, now, 900);
}

function gameOver(room) {
  const g = room.g;
  const alive = g.P.map((p, i) => (p && !p.out ? i : -1)).filter(i => i >= 0).sort((a, b) => g.P[b].chips - g.P[a].chips);
  g.ranking = [...alive, ...g.bust.slice().reverse()];
  g.phase = 'over'; g.cur = -1; g.nextAt = 0; g.deadline = 0;
  g.msg = `${seatName(room, g.ranking[0])} limpou a mesa!`;
  log(g, g.msg);
  room.status = 'ended';
}

function step(room, now, extra = 0) {
  const g = room.g, P = g.P;
  const live = P.filter(p => p && !p.out && !p.folded);
  if (live.length === 1) return winAll(room, P.indexOf(live[0]), now);
  const actors = P.filter(canAct);
  const done = !actors.length || actors.every(p => p.acted && p.bet === g.curBet) ||
    (actors.length === 1 && actors[0].bet >= g.curBet && live.length > 1 && (actors[0].acted || live.every(p => p === actors[0] || p.allIn)));
  if (done) { g.phase = 'street'; g.cur = -1; g.deadline = 0; g.nextAt = now + 650 + extra; return; }
  if (g.cur < 0 || !canAct(P[g.cur])) g.cur = nextActor(P, g.cur < 0 ? g.dealer : g.cur);
  beginTurn(room, now, extra);
}

function beginTurn(room, now, extra = 0) {
  const g = room.g;
  g.phase = 'bet'; g.turnAt = now + extra;
  if (isAuto(room, g.cur, now)) { g.deadline = 0; g.nextAt = now + extra + botDelay(); }
  else { const t = humanTimer(room); g.deadline = t ? now + extra + t : 0; g.nextAt = g.deadline; }
}

function advance(room, now) {
  const g = room.g, P = g.P;
  P.forEach(p => { if (p) { p.bet = 0; p.acted = false; if (!p.folded && !p.allIn) p.last = ''; } });
  g.curBet = 0; g.minRaise = g.bb; g.stage++;
  if (g.stage === 1) g.board.push(g.deck.pop(), g.deck.pop(), g.deck.pop());
  else if (g.stage <= 3) g.board.push(g.deck.pop());
  if (g.stage === 4) return showdown(room, now);
  const s = ['', 'Flop', 'Turn', 'River'][g.stage];
  g.msg = s; log(g, `${s}: ${g.board.map(txt).join(' ')}`);
  g.cur = nextActor(P, g.dealer);
  if (P.filter(canAct).length <= 1) { g.phase = 'street'; g.cur = -1; g.deadline = 0; g.nextAt = now + 1300; return; }
  beginTurn(room, now, 350);
}

function doAct(room, i, type, to, now) {
  const g = room.g, p = g.P[i];
  if (type === 'fold') { p.folded = true; p.last = 'Desistiu'; say(room, i, 'desiste'); }
  else if (type === 'call') {
    const c = putIn(p, g.curBet - p.bet);
    p.last = p.allIn ? 'All-in' : c ? `Pagou ${fmt(c)}` : 'Mesa';
    say(room, i, p.allIn ? `vai all-in (${fmt(p.bet)})` : c ? `paga ${fmt(c)}` : 'passa');
  } else {
    const maxTo = p.chips + p.bet;
    if (maxTo <= g.curBet) return doAct(room, i, 'call', 0, now);
    let target = Math.round(+to || 0);
    target = Math.max(Math.min(maxTo, g.curBet + g.minRaise), Math.min(target, maxTo));
    const before = g.curBet; putIn(p, target - p.bet);
    if (p.bet > before) {
      const d = p.bet - before; if (d >= g.minRaise) g.minRaise = d;
      g.curBet = p.bet; g.P.forEach(q => { if (q && q !== p) q.acted = false; });
    }
    p.last = p.allIn ? 'All-in' : before ? `Aumentou ${fmt(p.bet)}` : `Apostou ${fmt(p.bet)}`;
    if (p.allIn) { fx(room, { k: 'stamp', t: 'ALL-IN!' }); fx(room, { k: 'sfx', s: 'ooh' }); talk(room, i, 'allin', 'shout', 0, 0.85); }
    else talk(room, i, 'bluff', 'brag', 0, 0.22);
    say(room, i, p.allIn ? `vai all-in (${fmt(p.bet)})` : before ? `aumenta para ${fmt(p.bet)}` : `aposta ${fmt(p.bet)}`);
  }
  p.acted = true;
  g.cur = nextActor(g.P, i);
  step(room, now);
}

function winAll(room, i, now) {
  const g = room.g, p = g.P[i], a = potSize(g);
  p.chips += a; p.win = true; p.res = `+${fmt(a)}`;
  g.now = now; fx(room, { k: 'sfx', s: 'coins' }); talk(room, i, 'win', 'brag', 300, 0.45);
  g.msg = `${seatName(room, i)} leva o pote de ${fmt(a)}`; log(g, g.msg);
  endHand(room, now, 4000);
}

function showdown(room, now) {
  const g = room.g, P = g.P;
  g.reveal = true; g.stage = 4;
  const live = P.filter(p => p && !p.out && !p.folded);
  live.forEach(p => { const b = best([...p.hole, ...g.board]); p.score = b.s; p.best = b.cards; p.res = handName(b.s); });
  const levels = [...new Set(live.map(p => p.total))].sort((a, b) => a - b), won = new Map();
  let prev = 0;
  levels.forEach((L, li) => {
    let amt = P.reduce((s, q) => s + (q ? Math.max(0, Math.min(q.total, L) - prev) : 0), 0);
    if (li === levels.length - 1) amt += P.reduce((s, q) => s + (q ? Math.max(0, q.total - L) : 0), 0);
    const el = live.filter(q => q.total >= L); let top = el[0].score;
    el.forEach(q => { if (cmp(q.score, top) > 0) top = q.score; });
    const ws = el.filter(q => cmp(q.score, top) === 0);
    ws.forEach((q, k) => { const a = Math.floor(amt / ws.length) + (k === 0 ? amt % ws.length : 0); q.chips += a; won.set(q, (won.get(q) || 0) + a); });
    prev = L;
  });
  const msgs = [];
  g.now = now;
  fx(room, { k: 'sfx', s: 'coins' });
  won.forEach((a, q) => { if (!a) return; q.win = true; msgs.push(`${seatName(room, P.indexOf(q))} ganha ${fmt(a)} com ${q.res}`); talk(room, P.indexOf(q), 'win', 'brag', 500, 0.6); });
  live.forEach(q => { if (!q.win && q.allIn) talk(room, P.indexOf(q), 'lose', 'sad', 1400, 0.7); });
  g.msg = msgs.join(' · '); msgs.forEach(m => log(g, m));
  endHand(room, now, 7000);
}

function endHand(room, now, delay) {
  const g = room.g;
  g.phase = 'handover'; g.cur = -1; g.deadline = 0; g.ready = [];
  g.nextAt = now + delay + (room.offline ? 2000 : 0);
}

function humansPending(room, now) {
  const g = room.g;
  return g.P.some((p, i) => p && !p.out && p.chips > 0 && !isBot(room, i) && !isAuto(room, i, now) && !g.ready.includes(i));
}

export function act(room, seat, a, now) {
  const g = room.g;
  if (!g || seat < 0) fail('Você não está jogando');
  g.now = now;
  if (a.t === 'ready') {
    if (g.phase !== 'handover') return false;
    if (!g.ready.includes(seat)) g.ready.push(seat);
    if (!humansPending(room, now)) g.nextAt = Math.min(g.nextAt, now);
    tick(room, now);
    return true;
  }
  if (!['fold', 'call', 'raise'].includes(a.t)) fail('Jogada inválida');
  if (g.phase !== 'bet' || g.cur !== seat) fail('Não é a sua vez');
  doAct(room, seat, a.t, a.to, now);
  return true;
}

export function tick(room, now) {
  const g = room.g;
  if (!g) return false;
  g.now = now;
  if (g.phase === 'bet') {
    const auto = isAuto(room, g.cur, now);
    if (now >= g.nextAt && g.nextAt) {
      if (auto) botAct(room, g.cur, now);
      else { strike(room, g.cur); const p = g.P[g.cur]; doAct(room, g.cur, p.bet >= g.curBet ? 'call' : 'fold', 0, now); }
      return true;
    }
    if (auto && now >= g.turnAt + 600) { botAct(room, g.cur, now); return true; }
    return false;
  }
  if ((g.phase === 'street' || g.phase === 'handover') && now >= g.nextAt) {
    if (g.phase === 'street') advance(room, now); else startHand(room, now);
    return true;
  }
  return false;
}

export function nextAt(room) {
  const g = room.g;
  if (!g) return null;
  if (g.phase === 'bet') {
    const t = isBot(room, g.cur) ? g.nextAt : Math.min(g.nextAt || Infinity, humanDueAt(room, g.cur, 0));
    return Number.isFinite(t) ? t : null;
  }
  if (g.phase === 'street' || g.phase === 'handover') return g.nextAt;
  return null;
}

// ---- Bots (lógica do protótipo) ----
function strength(g, p) {
  const [a, b] = p.hole.map(rv).sort((x, y) => y - x);
  if (!g.board.length) {
    if (a === b) return 0.55 + a / 32;
    let s = (a + b) / 40 + (a >= 13 ? 0.1 : 0);
    if (p.hole[0][1] === p.hole[1][1]) s += 0.06;
    if (a - b <= 2) s += 0.04;
    return Math.min(s, 0.85);
  }
  const me = best([...p.hole, ...g.board]).s;
  if (g.board.length === 5 && cmp(me, best(g.board).s) === 0) return 0.12;
  let s = [0.2, 0.45, 0.66, 0.76, 0.82, 0.86, 0.93, 0.97, 1][me[0]];
  if (me[0] <= 1) s += (me[1] - 8) / 60;
  if (me[0] === 1 && !p.hole.some(c => rv(c) === me[1])) s = 0.22;
  return s;
}
function botAct(room, i, now) {
  const g = room.g, p = g.P[i], seat = room.seats[i];
  const agg = seat && seat.bot ? seat.agg : 1;
  const s = strength(g, p), toCall = g.curBet - p.bet, pot = potSize(g), r = Math.random(), maxTo = p.chips + p.bet;
  const raiseTo = f => Math.min(maxTo, Math.max(g.curBet + g.minRaise, Math.round((g.curBet + pot * f) / 10) * 10));
  const canRaise = maxTo > g.curBet;
  if (toCall === 0) {
    if (canRaise && (s > 0.72 || r < 0.1 * agg)) return doAct(room, i, 'raise', raiseTo(0.45 + r * 0.4), now);
    return doAct(room, i, 'call', 0, now);
  }
  const odds = toCall / (pot + toCall);
  if (canRaise && ((s > 0.85 && r < 0.6) || (s > 0.7 && r < 0.15 * agg))) return doAct(room, i, 'raise', raiseTo(0.7), now);
  if (s > odds + 0.12 || (s > 0.3 && toCall <= g.bb) || r < 0.04 * agg) return doAct(room, i, 'call', 0, now);
  doAct(room, i, 'fold', 0, now);
}

// ---- O que cada jogador pode ver ----
export function view(room, me, now) {
  const g = room.g, P = g.P;
  const seats = P.map((p, i) => {
    if (!p) return null;
    const show = i === me || (g.reveal && !p.folded);
    return {
      chips: p.chips, bet: p.bet, folded: p.folded, allIn: p.allIn, out: p.out, res: p.res, win: p.win, last: p.last,
      hole: show ? p.hole : p.hole.map(() => null),
      best: g.reveal && p.win ? p.best : null,
      waiting: !p.out && !p.hole.length && g.phase !== 'over',
    };
  });
  const mp = me >= 0 ? P[me] : null;
  let ctl = null;
  if (mp && g.phase === 'bet' && g.cur === me) {
    const toCall = g.curBet - mp.bet, maxTo = mp.chips + mp.bet;
    ctl = { toCall, maxTo, minTo: Math.min(maxTo, g.curBet + g.minRaise), canRaise: maxTo > g.curBet && toCall < mp.chips, chips: mp.chips, bet: mp.bet };
  }
  return {
    handNo: g.handNo, stage: g.stage, phase: g.phase, dealer: g.dealer, cur: g.cur, curBet: g.curBet,
    pot: potSize(g), board: g.board, sb: g.sb, bb: g.bb, seats, ctl, deadline: g.deadline,
    msg: g.msg, log: g.log, ready: g.ready, nextAt: g.nextAt, ranking: g.ranking, reveal: g.reveal, fx: g.fx || [],
  };
}
