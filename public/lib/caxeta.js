// Caxeta — jogo de baralho de formar jogos. Motor puro.
// Dois baralhos, 9 cartas pra cada. Uma carta é virada (a vira) e o valor seguinte vira curinga.
// Na sua vez: compre do monte ou pegue a do lixo, depois descarte uma. Os jogos são trincas
// (3 ou 4 cartas do mesmo valor, naipes diferentes) e sequências (3 ou mais do mesmo naipe, em ordem;
// o Ás vale antes do 2 ou depois do Rei). No máximo um curinga por jogo.
// Bateu quando todas as cartas da mão formam jogos (com 10, ou descartando 1 e ficando com 9).
// Quem não bateu perde 1 ponto (2 se a batida for limpa, sem curinga). Zerou, tá fora. Ganha o último.
import { shuffle, isAuto, seatName, strike, humanTimer, humanDueAt, fail } from './util.js';
import { say as castSay } from './cast.js';

export const info = { id: 'caxeta', title: 'Caxeta', minPlayers: 2 };
export const defaults = { size: 4, pts: 3 };
const SIZES = [2, 3, 4, 5, 6];
export const seatCount = s => (SIZES.includes(+s.size) ? +s.size : 4);
export const normSettings = s => ({ size: SIZES.includes(+s.size) ? +s.size : 4, pts: [3, 5, 10].includes(+s.pts) ? +s.pts : 3 });
export const botNames = [['Seu Ademar', 1.2, 'ademar'], ['Dona Neide', 1, 'neide'], ['Tio do Pavê', 0.9, 'pave'], ['Bia Fichinha', 1.1, 'bia'], ['Zé Blefe', 0.95, 'ze'], ['Tia Ruth', 0.85, 'ruth'], ['Juju Boleira', 1, 'juju']];

export const RANKS = 'A23456789TJQK', SUITS = 'shdc';
export const HAND = 9;
const SHOW_MS = 7000, MAX_TURNS = 400;
export const ri = c => RANKS.indexOf(c[0]);
export const wildOf = vira => RANKS[(ri(vira) + 1) % 13];
const pop = m => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
const ctz = m => 31 - Math.clz32(m & -m);
const pick = a => a[Math.random() * a.length | 0];

// ---------- jogos ----------
// Sequência: valores distintos que cabem numa corrida de n cartas (o que faltar, o curinga cobre).
function seqFits(rs, n) {
  if (new Set(rs).size !== rs.length) return false;
  for (const hiAce of [false, true]) {
    if (hiAce && !rs.includes(0)) continue;
    const p = rs.map(r => (hiAce && r === 0 ? 13 : r));
    const lo = Math.min(...p), hi = Math.max(...p);
    if (Math.max(0, hi - n + 1) <= Math.min(lo, 14 - n)) return true;
  }
  return false;
}
function plain(cs, n) { // cs: cartas naturais; n: tamanho do jogo (cs.length ou cs.length + 1 curinga)
  const r0 = cs[0][0];
  if (cs.every(c => c[0] === r0)) return n <= 4 && new Set(cs.map(c => c[1])).size === cs.length;
  const s0 = cs[0][1];
  return cs.every(c => c[1] === s0) && seqFits(cs.map(ri), n);
}
// -1: não é jogo; 0: jogo limpo; 1: jogo com um curinga
export function meldQ(cs, W) {
  if (cs.length < 3) return -1;
  if (plain(cs, cs.length)) return 0;
  for (let k = 0; k < cs.length; k++) {
    if (cs[k][0] !== W) continue;
    if (plain(cs.filter((_, j) => j !== k), cs.length)) return 1;
  }
  return -1;
}

// Resolve a mão inteira de uma vez: para qualquer sub-conjunto (máscara de bits) diz o melhor
// jeito de arrumar em jogos. Valor = 16 por carta em jogo − 1 por curinga usado (prefere limpo).
export function solve(hand, W) {
  const n = hand.length, N = 1 << n;
  const byLow = Array.from({ length: n }, () => []);
  for (let m = 7; m < N; m++) {
    if (pop(m) < 3) continue;
    const cs = []; for (let k = 0; k < n; k++) if (m >> k & 1) cs.push(hand[k]);
    const q = meldQ(cs, W);
    if (q >= 0) byLow[ctz(m)].push([m, q]);
  }
  const val = new Int32Array(N).fill(-1), choice = new Int32Array(N);
  val[0] = 0;
  function best(mask) {
    if (val[mask] >= 0) return val[mask];
    const low = mask & -mask;
    let v = best(mask ^ low), ch = 0;
    for (const [m, q] of byLow[ctz(low)]) {
      if ((m & mask) !== m) continue;
      const x = pop(m) * 16 - q + best(mask ^ m);
      if (x > v) { v = x; ch = m; }
    }
    val[mask] = v; choice[mask] = ch;
    return v;
  }
  function melds(mask) {
    const out = [];
    while (mask) { best(mask); const ch = choice[mask]; if (ch) { out.push(ch); mask ^= ch; } else mask ^= mask & -mask; }
    return out;
  }
  return { n, best, melds, full: N - 1 };
}
const cardsOf = (hand, m) => hand.filter((_, k) => m >> k & 1);
// Arrumação para mostrar na tela: jogos primeiro, depois as cartas soltas.
export function arrange(hand, W) {
  if (!hand.length) return { melds: [], rest: [] };
  const S = solve(hand, W), ms = S.melds(S.full);
  const used = ms.reduce((a, m) => a | m, 0);
  const sortCard = (a, b) => SUITS.indexOf(a[1]) - SUITS.indexOf(b[1]) || ri(a) - ri(b);
  return {
    melds: ms.map(m => orderMeld(cardsOf(hand, m), W)),
    rest: hand.filter((_, k) => !(used >> k & 1)).sort((a, b) => (a[0] === W) - (b[0] === W) || sortCard(a, b)),
  };
}
// coloca a sequência em ordem (com o curinga no buraco) e a trinca por naipe
function orderMeld(cs, W) {
  const nat = cs.filter(c => c[0] !== W), wild = cs.filter(c => c[0] === W);
  if (nat.length >= 2 && nat.every(c => c[0] === nat[0][0])) return [...nat, ...wild];
  const all = cs.slice().sort((a, b) => ri(a) - ri(b));
  if (plain(cs, cs.length)) { const hi = all.some(c => c[0] === 'K') && all[0][0] === 'A' && !all.some(c => c[0] === '2'); return hi ? [...all.slice(1), all[0]] : all; }
  // um curinga fazendo papel: põe no buraco
  for (const w of wild) {
    const rest = cs.slice(); rest.splice(rest.indexOf(w), 1);
    if (!plain(rest, cs.length)) continue;
    const hiAce = rest.some(c => c[0] === 'A') && rest.some(c => ri(c) >= 9);
    const p = c => (hiAce && c[0] === 'A' ? 13 : ri(c));
    rest.sort((a, b) => p(a) - p(b));
    const out = [rest[0]];
    let placed = false;
    for (let k = 1; k < rest.length; k++) { if (!placed && p(rest[k]) - p(rest[k - 1]) > 1) { out.push(w); placed = true; } out.push(rest[k]); }
    if (!placed) { if (p(rest[rest.length - 1]) < 13) out.push(w); else out.unshift(w); }
    return out;
  }
  return all;
}

// Dá pra bater com essa mão de 10? Devolve a melhor batida (limpa primeiro) ou null.
export function beatOf(hand, W, took = null) {
  const S = solve(hand, W);
  let best = null;
  const tryMask = (mask, k) => {
    const v = S.best(mask), cov = pop(mask);
    if (v < cov * 16 - 5) return; // sobrou carta fora de jogo (cada curinga desconta só 1)
    const ms = S.melds(mask);
    if (ms.reduce((a, m) => a + pop(m), 0) !== cov) return;
    const w = cov * 16 - v;
    if (!best || w < best.w) best = { k, w, ms };
  };
  tryMask(S.full, -1);
  for (let k = 0; k < hand.length; k++) {
    if (took && hand[k] === took) continue;
    if (k > 0 && hand.indexOf(hand[k]) < k) continue;
    tryMask(S.full ^ (1 << k), k);
  }
  if (!best) return null;
  return { discard: best.k >= 0 ? hand[best.k] : null, melds: best.ms.map(m => orderMeld(cardsOf(hand, m), W)), clean: best.w === 0 };
}

// ---------- partida ----------
const alive = room => room.seats.map((s, i) => (s && room.g.pts[i] > 0 ? i : -1)).filter(i => i >= 0);
function nextAlive(room, i) { const n = room.seats.length; for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (room.seats[j] && room.g.pts[j] > 0) return j; } return i; }
function fx(room, ev, delay = 0) { const g = room.g; g.fx.push({ id: ++g.fxId, at: g.now + delay, ...ev }); if (g.fx.length > 30) g.fx.splice(0, g.fx.length - 30); }
function talk(room, seat, kind, mood = 'normal', delay = 0, chance = 1) {
  const s = room.seats[seat];
  if (!s || !s.bot || Math.random() > chance) return;
  fx(room, { k: 'say', s: seat, t: castSay(s.ch, kind), mood }, delay);
}
function log(g, t) { g.log.unshift(t); g.log.length = Math.min(g.log.length, 8); }
const sortHand = h => h.sort((a, b) => SUITS.indexOf(a[1]) - SUITS.indexOf(b[1]) || ri(a) - ri(b));
export const cardName = c => `${c[0] === 'T' ? '10' : c[0]}${{ s: '♠', h: '♥', d: '♦', c: '♣' }[c[1]]}`;

export function start(room, now) {
  const seated = room.seats.map((s, i) => (s ? i : -1)).filter(i => i >= 0);
  room.g = {
    now, pts: room.seats.map(s => (s ? room.settings.pts || 3 : 0)), start: room.settings.pts || 3, out: [], dealer: pick(seated), handNo: 0,
    hands: room.seats.map(() => []), monte: [], lixo: [], vira: null, W: null, turn: -1, phase: 'deal', took: null, drew: null, turns: 0,
    show: null, ranking: null, winner: null, log: [], msg: '', fx: [], fxId: 0, deadline: 0, nextAt: 0, turnAt: 0, autoTurn: false, beat: null,
  };
  newHand(room, now);
}

function newHand(room, now) {
  const g = room.g, ps = alive(room);
  g.handNo++;
  const deck = shuffle([0, 1].flatMap(() => [...RANKS].flatMap(r => [...SUITS].map(s => r + s))));
  g.hands = room.seats.map(() => []);
  for (let k = 0; k < HAND; k++) for (const i of ps) g.hands[i].push(deck.pop());
  g.hands.forEach(sortHand);
  g.vira = deck.pop(); g.W = wildOf(g.vira);
  g.lixo = [deck.pop()]; g.monte = deck;
  g.dealer = nextAlive(room, g.dealer);
  g.turn = nextAlive(room, g.dealer);
  g.turns = 0; g.show = null; g.took = null; g.drew = null;
  g.msg = `Mão ${g.handNo}: vira ${cardName(g.vira)}, curinga é o ${g.W === 'T' ? '10' : g.W}`;
  log(g, g.msg);
  fx(room, { k: 'deal' });
  beginTurn(room, now, 1400);
}

function beginTurn(room, now, extra = 0) {
  const g = room.g;
  g.phase = 'draw'; g.took = null; g.drew = null; g.beat = null;
  g.turnAt = now + extra;
  g.autoTurn = isAuto(room, g.turn, now);
  if (g.autoTurn) { g.deadline = 0; g.nextAt = now + extra + 700 + Math.random() * 700; }
  else { const t = humanTimer(room); g.deadline = t ? now + extra + t : 0; g.nextAt = g.deadline; }
}
function toDiscard(room, now) {
  const g = room.g;
  g.phase = 'discard';
  g.beat = beatOf(g.hands[g.turn], g.W, g.took);
  if (g.autoTurn) g.nextAt = now + 600 + Math.random() * 700;
  else { const t = humanTimer(room); g.deadline = t ? now + t : 0; g.nextAt = g.deadline; }
}

function draw(room, now) {
  const g = room.g;
  if (!g.monte.length) {
    const top = g.lixo.pop();
    g.monte = shuffle(g.lixo); g.lixo = top ? [top] : [];
    if (g.monte.length) { log(g, 'Acabou o monte: o lixo foi embaralhado de novo.'); fx(room, { k: 'shuffle' }); }
  }
  if (!g.monte.length) return voidHand(room, now);
  const c = g.monte.pop();
  g.hands[g.turn].push(c); g.drew = c;
  fx(room, { k: 'draw', s: g.turn });
  toDiscard(room, now);
}
function take(room, now) {
  const g = room.g, c = g.lixo.pop();
  g.hands[g.turn].push(c); g.took = c; g.drew = c;
  log(g, `${seatName(room, g.turn)} pegou o ${cardName(c)} do lixo`);
  fx(room, { k: 'take', s: g.turn, c });
  if (Math.random() < 0.35) talk(room, g.turn, 'gift', 'brag');
  toDiscard(room, now);
}
function discard(room, c, now) {
  const g = room.g, h = g.hands[g.turn], k = h.indexOf(c);
  h.splice(k, 1); sortHand(h);
  g.lixo.push(c);
  fx(room, { k: 'discard', s: g.turn, c });
  g.turns++;
  if (g.turns >= MAX_TURNS) return voidHand(room, now);
  g.turn = nextAlive(room, g.turn);
  beginTurn(room, now, 250);
}
function voidHand(room, now) {
  const g = room.g;
  g.phase = 'show'; g.show = { void: true };
  g.msg = 'Ninguém bateu: a mão não vale. Embaralha de novo!';
  log(g, g.msg);
  g.deadline = now + 3500; g.nextAt = g.deadline;
}

function beat(room, now) {
  const g = room.g, i = g.turn, b = g.beat;
  if (b.discard) { const h = g.hands[i]; h.splice(h.indexOf(b.discard), 1); g.lixo.push(b.discard); }
  const loss = b.clean ? 2 : 1;
  const losers = alive(room).filter(j => j !== i);
  const hands = {};
  for (const j of losers) { g.pts[j] -= loss; hands[j] = arrange(g.hands[j], g.W); }
  const outNow = losers.filter(j => g.pts[j] <= 0);
  for (const j of outNow) g.out.push({ s: j, hand: g.handNo, pts: g.pts[j], loose: hands[j].rest.length });
  g.phase = 'show';
  g.show = { by: i, melds: b.melds, discard: b.discard, clean: b.clean, loss, hands, outNow };
  g.msg = `${seatName(room, i)} bateu${b.clean ? ' LIMPO (sem curinga)' : ''}! ${loss === 2 ? 'Todo mundo perde 2.' : 'Os outros perdem 1.'}`;
  log(g, g.msg);
  fx(room, { k: 'beat', s: i, clean: b.clean });
  talk(room, i, 'slam', 'brag', 300);
  outNow.forEach((j, k) => { fx(room, { k: 'out', s: j }, 1800 + k * 400); talk(room, j, 'out', 'sad', 2200 + k * 500, 0.8); });
  if (outNow.length) log(g, `Fora: ${outNow.map(j => seatName(room, j)).join(', ')}`);
  g.deadline = now + SHOW_MS + (outNow.length ? 1200 : 0); g.nextAt = g.deadline;
}

function afterShow(room, now) {
  const g = room.g, left = alive(room);
  if (left.length <= 1) return endGame(room, left[0]);
  newHand(room, now);
}
function endGame(room, winner) {
  const g = room.g;
  const outs = g.out.slice().sort((a, b) => b.hand - a.hand || b.pts - a.pts || a.loose - b.loose);
  g.ranking = [winner, ...outs.map(o => o.s).filter(s => s !== winner)];
  g.winner = winner;
  g.phase = 'over'; g.nextAt = 0; g.deadline = 0;
  g.msg = `${seatName(room, winner)} ganhou a Caxeta!`;
  log(g, g.msg);
  fx(room, { k: 'sfx', s: 'fanfare' });
  talk(room, winner, 'win', 'brag', 300);
  room.status = 'ended';
}

// ---------- bots ----------
// Avaliação de uma mão: cartas em jogo valem muito; cartas soltas que "conversam" (par de mesmo valor,
// vizinhas do mesmo naipe) e curingas sobrando valem um pouco.
function potential(cs, W) {
  let p = 0;
  for (let a = 0; a < cs.length; a++) {
    if (cs[a][0] === W) { p += 9; continue; }
    for (let b = a + 1; b < cs.length; b++) {
      const x = cs[a], y = cs[b];
      if (y[0] === W) continue;
      if (x[0] === y[0]) { if (x[1] !== y[1]) p += 3; }
      else if (x[1] === y[1]) {
        const d = Math.min(Math.abs(ri(x) - ri(y)), Math.abs((ri(x) || 13) - (ri(y) || 13)));
        if (d === 1) p += 3; else if (d === 2) p += 2;
      }
    }
  }
  return p;
}
function score(S, hand, mask, W) {
  const used = S.melds(mask).reduce((a, m) => a | m, 0);
  return S.best(mask) + potential(cardsOf(hand, mask & ~used), W);
}
// melhor descarte de uma mão de 10 (sem jogar fora o que acabou de pegar do lixo)
function bestDiscard(hand, W, took, agg = 1) {
  const S = solve(hand, W);
  let best = null;
  hand.forEach((c, k) => {
    if (took && c === took) return;
    if (k > 0 && hand.indexOf(c) < k) return;
    let v = score(S, hand, S.full ^ (1 << k), W) + (Math.random() - 0.5) * 6 / agg;
    if (c[0] === W) v -= 40; // curinga só sai em último caso
    if (!best || v > best.v) best = { c, v };
  });
  return best;
}
function botDraw(room, i, now) {
  const g = room.g, h = g.hands[i], t = g.lixo[g.lixo.length - 1], agg = room.seats[i]?.agg || 1;
  if (t) {
    const with10 = [...h, t];
    if (beatOf(with10, g.W, t)) return take(room, now);
    const S9 = solve(h, g.W), base = score(S9, h, S9.full, g.W);
    const after = bestDiscard(with10, g.W, t, 4);
    if (t[0] === g.W || (after && after.v > base + 7 / agg)) return take(room, now);
  }
  draw(room, now);
}
function botDiscard(room, i, now) {
  const g = room.g;
  if (g.beat) return beat(room, now);
  const d = bestDiscard(g.hands[i], g.W, g.took, room.seats[i]?.agg || 1);
  discard(room, d.c, now);
}
function autoMove(room, now) {
  const g = room.g;
  if (g.phase === 'draw') botDraw(room, g.turn, now); else botDiscard(room, g.turn, now);
}

export function act(room, seat, a, now) {
  const g = room.g;
  if (!g || seat < 0) fail('Você não está jogando');
  g.now = now;
  if (g.phase !== 'draw' && g.phase !== 'discard') fail('Espera a próxima mão');
  if (g.turn !== seat) fail('Não é sua vez');
  if (a.t === 'draw') { if (g.phase !== 'draw') fail('Você já comprou: agora descarte'); draw(room, now); return true; }
  if (a.t === 'take') {
    if (g.phase !== 'draw') fail('Você já comprou: agora descarte');
    if (!g.lixo.length) fail('O lixo está vazio');
    take(room, now); return true;
  }
  if (a.t === 'discard') {
    if (g.phase !== 'discard') fail('Compre primeiro (monte ou lixo)');
    const c = String(a.c || '');
    if (!g.hands[seat].includes(c)) fail('Essa carta não está na sua mão');
    if (g.took && c === g.took) fail('Não dá pra descartar a carta que você acabou de pegar do lixo');
    discard(room, c, now); return true;
  }
  if (a.t === 'beat') {
    if (g.phase !== 'discard') fail('Compre primeiro (monte ou lixo)');
    if (!g.beat) fail('Ainda não dá pra bater: tem carta fora de jogo');
    beat(room, now); return true;
  }
  fail('Jogada inválida');
}

export function tick(room, now) {
  const g = room.g;
  if (!g || g.phase === 'over') return false;
  g.now = now;
  if (g.phase === 'show') { if (now >= g.nextAt) { afterShow(room, now); return true; } return false; }
  if (g.autoTurn) { if (now >= g.nextAt) { autoMove(room, now); return true; } return false; }
  if (isAuto(room, g.turn, now)) { if (now >= g.turnAt + 600) { g.autoTurn = true; autoMove(room, now); return true; } return false; }
  if (g.deadline && now >= g.deadline) { strike(room, g.turn); autoMove(room, now); return true; }
  return false;
}

export function nextAt(room) {
  const g = room.g;
  if (!g || g.phase === 'over') return null;
  let t;
  if (g.phase === 'show' || g.autoTurn) t = g.nextAt;
  else t = Math.min(g.deadline || Infinity, humanDueAt(room, g.turn, 0));
  return Number.isFinite(t) ? t : null;
}

export function view(room, me) {
  const g = room.g, mine = g.turn === me && me >= 0;
  const reveal = g.phase === 'show' || g.phase === 'over';
  return {
    hands: g.hands.map((h, i) => (i === me ? h : h.map(() => null))), monte: g.monte.length, lixo: g.lixo.slice(-5), lixoN: g.lixo.length,
    vira: g.vira, W: g.W, turn: g.turn, phase: g.phase, pts: g.pts, start: g.start, handNo: g.handNo, dealer: g.dealer,
    took: mine ? g.took : null, drew: mine ? g.drew : null,
    show: reveal ? g.show : null, ranking: g.ranking, winner: g.winner, msg: g.msg, log: g.log.slice(0, 5), fx: g.fx, deadline: g.deadline,
    can: {
      draw: mine && g.phase === 'draw',
      take: mine && g.phase === 'draw' && g.lixo.length > 0,
      discard: mine && g.phase === 'discard',
      beat: mine && g.phase === 'discard' && !!g.beat,
    },
  };
}
