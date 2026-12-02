// Patópolis — jogo de imóveis original (estilo compra-e-aluguel). Tabuleiro de 24 casas,
// 7 grupos de 2 imóveis, cartas de Fofoca, a Lagoa (cadeia) e falência. Ganha quem sobrar,
// ou o mais rico quando acabam as rodadas.
import { isAuto, isBot, seatName, strike, humanTimer, humanDueAt, fail } from './util.js';
import { say as castSay } from './cast.js';

export const info = { id: 'magnata', title: 'Patópolis', minPlayers: 2 };
export const defaults = { rounds: 20 };
export const seatCount = () => 6;
export const normSettings = s => ({ rounds: [12, 20, 0].includes(+s.rounds) ? +s.rounds : 20 });
export const botNames = [['Zé Blefe', 1.4, 'ze'], ['Dona Neide', 0.8, 'neide'], ['Doutor Lima', 1, 'lima'], ['Bia Fichinha', 1.2, 'bia'], ['Tio do Pavê', 1, 'pave']];

export const GROUPS = { marrom: '#8d5a3b', azul: '#4cc9f0', rosa: '#f15bb5', laranja: '#ff9f1c', vermelho: '#e63946', amarelo: '#ffd60a', verde: '#38b000' };
// [nome, tipo, grupo, preço, aluguel, emoji]
export const BOARD = [
  ['Largada', 'go', null, 0, 0, '🏁'], ['Boteco do Zé', 'prop', 'marrom', 60, 6, '🍺'], ['Fofoca', 'card', null, 0, 0, '🗣️'], ['Barraca de Pastel', 'prop', 'marrom', 60, 8, '🥟'],
  ['Conta de luz', 'tax', null, 80, 0, '💡'], ['Feira da Dona Neide', 'prop', 'azul', 100, 10, '🥬'], ['Lagoa', 'jail', null, 0, 0, '🦆'],
  ['Salão da Tia Ruth', 'prop', 'azul', 120, 12, '💇'], ['Lan House da Bia', 'prop', 'rosa', 140, 14, '🎮'], ['Fofoca', 'card', null, 0, 0, '🗣️'], ['Academia da Juju', 'prop', 'rosa', 160, 16, '🏋️'],
  ['Padaria Pão de Queijo', 'prop', 'laranja', 180, 18, '🧀'], ['Feriado', 'free', null, 0, 0, '🏖️'], ['Sorveteria Gelinho', 'prop', 'laranja', 200, 20, '🍦'], ['Fofoca', 'card', null, 0, 0, '🗣️'],
  ['Consultório do Dr. Lima', 'prop', 'vermelho', 220, 22, '🩺'], ['Oficina do Seu Ademar', 'prop', 'vermelho', 240, 24, '🔧'], ['IPTU do Pato', 'tax', null, 120, 0, '🧾'], ['Vai pra Lagoa!', 'gojail', null, 0, 0, '👮'],
  ['Mansão do Tio do Pavê', 'prop', 'amarelo', 260, 26, '🏰'], ['Shopping Patópolis', 'prop', 'amarelo', 280, 28, '🛍️'], ['Fofoca', 'card', null, 0, 0, '🗣️'],
  ['Hotel Pato Real', 'prop', 'verde', 320, 32, '🏨'], ['Torre Patópolis', 'prop', 'verde', 350, 35, '🗼'],
];
const JAIL = 6, START = 1000, BAIL = 50, GO = 150;
export const houseCost = i => Math.round(BOARD[i][3] / 20) * 10;
const MULT = [1, 4, 10, 22];
const CARDS = [
  ['A Dona Neide te deu um bolo de aniversário. Ganhe 50!', 'gain', 50], ['Você pagou a rodada no Boteco do Zé. Pague 80.', 'pay', 80],
  ['Achou 20 no bolso da calça. Ganhe 20!', 'gain', 20], ['É seu aniversário! Cada um te dá 20.', 'bday', 20],
  ['Multa por pato na contramão: pague 50.', 'pay', 50], ['Corre, pato! Volte 3 casas.', 'back', 3], ['Vá direto pra Largada e receba 150.', 'goto', 0],
  ['Vá pra Lagoa! Sem passar pela Largada.', 'jail', 0], ['Pato de ouro! Ganhe 100.', 'gain', 100], ['Conserto da casa: pague 25 por casa.', 'repair', 25],
  ['A Bia te convenceu a investir em criptopato. Perdeu 60.', 'pay', 60], ['O Tio do Pavê contou a piada do pavê. Cada um te paga 10 de consolo.', 'bday', 10],
  ['Ganhou o bingo da igreja: 150!', 'gain', 150], ['Vá até o Feriado descansar.', 'goto', 12],
];
const rnd = n => { const a = new Uint32Array(1); globalThis.crypto.getRandomValues(a); return a[0] % n; };
const fmt = n => n.toLocaleString('pt-BR');

function fx(room, ev, delay = 0) { const g = room.g; g.fx.push({ id: ++g.fxId, at: g.now + delay, ...ev }); if (g.fx.length > 30) g.fx.splice(0, g.fx.length - 30); }
function talk(room, seat, kind, mood, delay = 0, chance = 1) { const s = room.seats[seat]; if (s && s.bot && Math.random() <= chance) fx(room, { k: 'say', s: seat, t: castSay(s.ch, kind), mood }, delay); }
function log(g, t) { g.log.unshift(t); g.log.length = Math.min(g.log.length, 10); }
const active = g => g.players.filter(i => !g.out.includes(i));
const groupOf = gr => BOARD.map((b, i) => (b[2] === gr ? i : -1)).filter(i => i >= 0);
export function monopoly(g, seat, gr) { return groupOf(gr).every(i => g.owner[i] === seat); }
export function rentOf(g, i) {
  const o = g.owner[i]; if (o == null) return 0;
  const h = g.houses[i] || 0, base = BOARD[i][4] * MULT[h];
  return monopoly(g, o, BOARD[i][2]) ? base * 2 : base; // grupo completo cobra o dobro
}
export function worth(g, s) { return g.cash[s] + Object.keys(g.owner).filter(i => g.owner[i] === s).reduce((t, i) => t + BOARD[i][3] + (g.houses[i] || 0) * houseCost(i), 0); }
export function buildable(g, s) {
  if (g.turn !== s || g.phase !== 'end') return [];
  // dá pra construir em qualquer imóvel seu (até 3 casas); uma casa por imóvel a cada vez
  return Object.keys(g.owner).map(Number).filter(i => g.owner[i] === s && (g.houses[i] || 0) < 3 && g.cash[s] >= houseCost(i) && !(g.built || []).includes(i));
}

export function start(room, now) {
  const players = room.seats.map((s, i) => (s ? i : -1)).filter(i => i >= 0);
  room.g = {
    now, players, cash: room.seats.map(s => (s ? START : 0)), pos: room.seats.map(() => 0), owner: {}, houses: {}, jail: room.seats.map(() => 0),
    out: [], turn: players[0], phase: 'roll', dice: [1, 1], doubles: 0, round: 1, turnsInRound: 0, moveId: 0, move: null, card: null, offer: null,
    winner: null, ranking: null, log: [], msg: '', fx: [], fxId: 0, nextAt: 0, deadline: 0, turnAt: 0, autoTurn: false,
  };
  log(room.g, `Todo mundo começa com ${fmt(START)} patacas. Boa sorte!`);
  beginTurn(room, now, 600);
}

function beginTurn(room, now, extra = 0) {
  const g = room.g;
  g.phase = 'roll'; g.turnAt = now + extra; g.offer = null; g.card = null; g.built = [];
  g.msg = g.jail[g.turn] ? `${seatName(room, g.turn)} está na Lagoa 🦆` : `Vez de ${seatName(room, g.turn)}`;
  clock(room, now, extra, 900);
}
function clock(room, now, extra, botMs) {
  const g = room.g;
  g.autoTurn = isAuto(room, g.turn, now);
  if (g.autoTurn) { g.deadline = 0; g.nextAt = now + extra + botMs + Math.random() * 600; }
  else { const t = humanTimer(room); g.deadline = t ? now + extra + t : 0; g.nextAt = g.deadline; }
}

function pay(room, from, to, amount, why) {
  const g = room.g;
  g.cash[from] -= amount;
  if (to != null) g.cash[to] += amount;
  fx(room, { k: 'money', s: from, v: -amount }); if (to != null) fx(room, { k: 'money', s: to, v: amount });
  if (g.cash[from] < 0) raiseCash(room, from);
  if (g.cash[from] < 0) bankrupt(room, from, to, why);
}
function raiseCash(room, s) {
  const g = room.g;
  // vende casas pela metade, depois imóveis pela metade, até ficar no azul
  for (const i of Object.keys(g.houses).map(Number).filter(i => g.owner[i] === s && g.houses[i])) {
    while (g.houses[i] && g.cash[s] < 0) { g.houses[i]--; g.cash[s] += houseCost(i) / 2; }
  }
  for (const i of Object.keys(g.owner).map(Number).filter(i => g.owner[i] === s).sort((a, b) => BOARD[a][3] - BOARD[b][3])) {
    if (g.cash[s] >= 0) break;
    delete g.owner[i]; delete g.houses[i]; g.cash[s] += BOARD[i][3] / 2;
    log(g, `${seatName(room, s)} vendeu ${BOARD[i][0]} pro banco`);
  }
}
function bankrupt(room, s, creditor) {
  const g = room.g;
  if (creditor != null) g.cash[creditor] += g.cash[s]; // o credor só leva o que o falido conseguiu pagar
  g.out.push(s); g.cash[s] = 0;
  Object.keys(g.owner).forEach(i => { if (g.owner[i] === s) { delete g.owner[i]; delete g.houses[i]; } });
  log(g, `${seatName(room, s)} faliu! 💸`);
  fx(room, { k: 'stamp', t: 'FALIU!' }); fx(room, { k: 'sfx', s: 'wah' });
  talk(room, s, 'bust', 'sad', 600);
  if (creditor != null) talk(room, creditor, 'win', 'mock', 1400, 0.6);
}

function roll(room, now) {
  const g = room.g, s = g.turn;
  const d = [1 + rnd(6), 1 + rnd(6)], dbl = d[0] === d[1];
  g.dice = d;
  fx(room, { k: 'dice', d });
  if (g.jail[s]) {
    if (dbl) { g.jail[s] = 0; log(g, `${seatName(room, s)} tirou dupla e saiu da Lagoa!`); return moveBy(room, s, d[0] + d[1], now, false); }
    g.jail[s]++;
    if (g.jail[s] > 3) { g.jail[s] = 0; pay(room, s, null, BAIL); log(g, `${seatName(room, s)} pagou o bote e saiu da Lagoa`); if (g.out.includes(s)) return nextTurn(room, now); return moveBy(room, s, d[0] + d[1], now, false); }
    log(g, `${seatName(room, s)} continua na Lagoa 🦆`);
    g.phase = 'end'; g.doubles = 0; clock(room, now, 1100, 800); return;
  }
  if (dbl) g.doubles++; else g.doubles = 0;
  if (g.doubles >= 3) { g.doubles = 0; return sendJail(room, s, now, 1100); }
  moveBy(room, s, d[0] + d[1], now, dbl);
}
function moveBy(room, s, steps, now, again) {
  const g = room.g, from = g.pos[s];
  let to = (from + steps + 24) % 24;
  const passedGo = steps > 0 && from + steps >= 24;
  g.pos[s] = to;
  g.move = { s, from, steps, id: ++g.moveId };
  if (passedGo) { g.cash[s] += GO; log(g, `${seatName(room, s)} passou pela Largada: +${GO}`); fx(room, { k: 'money', s, v: GO }, 1100 + Math.abs(steps) * 170); }
  g.again = again;
  g.phase = 'moving'; g.deadline = 0; g.nextAt = now + 1100 + Math.abs(steps) * 170 + 250;
}
function sendJail(room, s, now, delay = 0) {
  const g = room.g;
  g.pos[s] = JAIL; g.jail[s] = 1; g.doubles = 0; g.again = false;
  g.move = { s, from: JAIL, steps: 0, jail: true, id: ++g.moveId };
  log(g, `${seatName(room, s)} foi pra Lagoa! 🦆`);
  fx(room, { k: 'stamp', t: 'PRA LAGOA!', small: 1 }, delay); fx(room, { k: 'sfx', s: 'quack' }, delay);
  talk(room, s, 'lose', 'sad', delay + 500, 0.6);
  g.phase = 'end'; clock(room, now, delay + 600, 800);
}
function land(room, now) {
  const g = room.g, s = g.turn, i = g.pos[s], [name, type, , price] = BOARD[i];
  if (type === 'prop') {
    const o = g.owner[i];
    if (o == null) {
      if (g.cash[s] >= price) { g.offer = i; g.phase = 'buy'; g.msg = `${name} está à venda por ${fmt(price)}`; return clock(room, now, 0, 900); }
      g.msg = `${name} está à venda, mas falta grana`;
    } else if (o !== s && !g.out.includes(o)) {
      const r = rentOf(g, i);
      log(g, `${seatName(room, s)} pagou ${fmt(r)} de aluguel pra ${seatName(room, o)}`);
      g.msg = `Aluguel! ${seatName(room, s)} paga ${fmt(r)} pra ${seatName(room, o)}`;
      fx(room, { k: 'sfx', s: 'coins' });
      if (r >= 100) { fx(room, { k: 'stamp', t: `-${fmt(r)}`, small: 1 }); talk(room, o, 'win', 'mock', 400, 0.6); }
      pay(room, s, o, r);
    }
  } else if (type === 'tax') { log(g, `${seatName(room, s)} pagou ${name}: ${fmt(price)}`); g.msg = `${name}: pague ${fmt(price)}`; pay(room, s, null, price); }
  else if (type === 'gojail') return sendJail(room, s, now, 200);
  else if (type === 'card') {
    const c = CARDS[rnd(CARDS.length)];
    g.card = { t: c[0], id: g.moveId };
    log(g, `🗣️ ${c[0]}`);
    fx(room, { k: 'card', t: c[0] });
    const kind = c[1], v = c[2];
    if (kind === 'gain') { g.cash[s] += v; fx(room, { k: 'money', s, v }); }
    else if (kind === 'pay') pay(room, s, null, v);
    else if (kind === 'bday') active(g).filter(x => x !== s).forEach(x => pay(room, x, s, v));
    else if (kind === 'repair') pay(room, s, null, v * Object.keys(g.houses).filter(k => g.owner[k] === s).reduce((t, k) => t + g.houses[k], 0));
    else if (kind === 'jail') return sendJail(room, s, now, 1200);
    else if (kind === 'back') { g.cardMove = true; return moveBy(room, s, -v, now + 1500, g.again); }
    else if (kind === 'goto') { const steps = (v - g.pos[s] + 24) % 24 || 24; return moveBy(room, s, steps, now + 1500, g.again); }
  }
  if (g.out.includes(s)) return nextTurn(room, now);
  g.phase = 'end'; g.msg ||= '';
  clock(room, now, 300, 900);
}
function nextTurn(room, now) {
  const g = room.g;
  if (endCheck(room)) return;
  if (g.again && !g.out.includes(g.turn) && !g.jail[g.turn]) { g.again = false; fx(room, { k: 'toast', t: 'Dupla! Joga de novo 🎲' }); return beginTurn(room, now, 300); }
  g.again = false;
  const ps = g.players, k = ps.indexOf(g.turn);
  let j = g.turn;
  for (let d = 1; d <= ps.length; d++) { const c = ps[(k + d) % ps.length]; if (!g.out.includes(c)) { j = c; if ((k + d) >= ps.length) g.round++; break; } }
  g.turn = j;
  if (endCheck(room)) return;
  beginTurn(room, now, 300);
}
function endCheck(room) {
  const g = room.g, act = active(g);
  const limit = room.settings.rounds || 80; // "sem limite" ainda tem um teto bem alto pra não virar eterno
  if (act.length > 1 && !(limit && g.round > limit)) return false;
  g.ranking = [...act.sort((a, b) => worth(g, b) - worth(g, a)), ...g.out.slice().reverse()];
  g.winner = g.ranking[0]; g.phase = 'over'; g.nextAt = 0; g.deadline = 0;
  g.msg = `${seatName(room, g.winner)} é o magnata de Patópolis! 🏆`;
  log(g, g.msg); fx(room, { k: 'stamp', t: 'MAGNATA!' }); fx(room, { k: 'sfx', s: 'fanfare' });
  talk(room, g.winner, 'win', 'brag', 800);
  room.status = 'ended';
  return true;
}

// ---- bots ----
function botAct(room, now) {
  const g = room.g, s = g.turn, agg = room.seats[s]?.agg || 1;
  if (g.phase === 'roll') {
    if (g.jail[s] && g.cash[s] > 350) { pay(room, s, null, BAIL); g.jail[s] = 0; log(g, `${seatName(room, s)} pagou o bote (50)`); }
    return roll(room, now);
  }
  if (g.phase === 'buy') {
    const price = BOARD[g.offer][3], left = g.cash[s] - price;
    if (left >= 150 / agg || (left >= 0 && Math.random() < 0.4 * agg)) return buy(room, s, now);
    g.offer = null; g.phase = 'end'; return clock(room, now, 0, 700);
  }
  if (g.phase === 'end') {
    const b = buildable(g, s).filter(i => g.cash[s] - houseCost(i) >= 200 / agg).sort((x, y) => BOARD[y][4] - BOARD[x][4]);
    if (b.length) { build(room, s, b[0]); return clock(room, now, 0, 700); }
    return nextTurn(room, now);
  }
}
function buy(room, s, now) {
  const g = room.g, i = g.offer, price = BOARD[i][3];
  g.cash[s] -= price; g.owner[i] = s; g.offer = null;
  log(g, `${seatName(room, s)} comprou ${BOARD[i][0]} por ${fmt(price)}`);
  fx(room, { k: 'sfx', s: 'coins' }); fx(room, { k: 'money', s, v: -price });
  if (monopoly(g, s, BOARD[i][2])) { fx(room, { k: 'stamp', t: 'MONOPÓLIO!', small: 1 }); talk(room, s, 'win', 'brag', 300, 0.7); }
  g.phase = 'end'; clock(room, now, 0, 800);
}
function build(room, s, i) {
  const g = room.g, c = houseCost(i);
  g.cash[s] -= c; g.houses[i] = (g.houses[i] || 0) + 1; (g.built ||= []).push(i);
  log(g, `${seatName(room, s)} construiu em ${BOARD[i][0]} (${g.houses[i]} 🏠)`);
  fx(room, { k: 'sfx', s: 'pop' }); fx(room, { k: 'money', s, v: -c });
}

export function act(room, seat, a, now) {
  const g = room.g;
  if (!g || seat < 0) fail('Você não está jogando');
  g.now = now;
  if (g.turn !== seat) fail('Não é a sua vez');
  switch (a.t) {
    case 'roll': if (g.phase !== 'roll') fail('Agora não'); roll(room, now); return true;
    case 'bail':
      if (g.phase !== 'roll' || !g.jail[seat]) fail('Você não está na Lagoa');
      if (g.cash[seat] < BAIL) fail('Sem grana pro bote');
      pay(room, seat, null, BAIL); g.jail[seat] = 0; log(g, `${seatName(room, seat)} pagou o bote (50)`); roll(room, now); return true;
    case 'buy': if (g.phase !== 'buy') fail('Nada à venda'); if (g.cash[seat] < BOARD[g.offer][3]) fail('Grana insuficiente'); buy(room, seat, now); return true;
    case 'skip': if (g.phase !== 'buy') fail('Agora não'); g.offer = null; g.phase = 'end'; clock(room, now, 0, 700); return true;
    case 'build': { const i = +a.i; if (!buildable(g, seat).includes(i)) fail('Não dá pra construir aí'); build(room, seat, i); return true; }
    case 'end': if (g.phase !== 'end') fail('Agora não'); nextTurn(room, now); return true;
  }
  fail('Jogada inválida');
}

export function tick(room, now) {
  const g = room.g;
  if (!g) return false;
  g.now = now;
  if (g.phase === 'moving') { if (now >= g.nextAt) { if (g.cardMove) g.cardMove = false; land(room, now); return true; } return false; }
  if (['roll', 'buy', 'end'].includes(g.phase)) {
    if (g.autoTurn) { if (now >= g.nextAt) { botAct(room, now); return true; } return false; }
    if (isAuto(room, g.turn, now)) { if (now >= g.turnAt + 600) { botAct(room, now); return true; } return false; }
    if (g.deadline && now >= g.deadline) {
      strike(room, g.turn);
      if (g.phase === 'buy') { g.offer = null; g.phase = 'end'; nextTurn(room, now); } else if (g.phase === 'end') nextTurn(room, now); else roll(room, now);
      return true;
    }
  }
  return false;
}

export function nextAt(room) {
  const g = room.g;
  if (!g || g.phase === 'over') return null;
  let t = g.nextAt || Infinity;
  if (['roll', 'buy', 'end'].includes(g.phase) && !g.autoTurn) t = Math.min(g.deadline || Infinity, humanDueAt(room, g.turn, 0));
  return Number.isFinite(t) ? t : null;
}

export function view(room, me) {
  const g = room.g, mine = me === g.turn;
  return {
    players: g.players, cash: g.cash, pos: g.pos, owner: g.owner, houses: g.houses, jail: g.jail, out: g.out, turn: g.turn, phase: g.phase,
    dice: g.dice, move: g.move, card: g.card, offer: g.offer, round: g.round, rounds: room.settings.rounds, winner: g.winner, ranking: g.ranking,
    worth: g.players.map(s => [s, worth(g, s)]),
    can: {
      roll: mine && g.phase === 'roll', bail: mine && g.phase === 'roll' && g.jail[me] > 0 && g.cash[me] >= BAIL,
      buy: mine && g.phase === 'buy' && g.cash[me] >= BOARD[g.offer]?.[3], skip: mine && g.phase === 'buy', end: mine && g.phase === 'end',
      build: mine ? buildable(g, me) : [],
    },
    msg: g.msg, log: g.log, deadline: g.deadline, fx: g.fx,
  };
}
