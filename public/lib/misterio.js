// Mistério: Quem comeu o último pão de queijo? — dedução no estilo "quem, com o quê, onde".
// Um suspeito, um objeto e um cômodo ficam no envelope; o resto é distribuído. Na sua vez você
// dá um palpite; o próximo jogador que tiver uma das cartas mostra uma só pra você. Acertou a
// acusação, ganhou; errou, está fora (mas continua mostrando cartas).
import { isAuto, isBot, seatName, strike, humanTimer, humanDueAt, fail, shuffle } from './util.js';
import { say as castSay } from './cast.js';

export const info = { id: 'misterio', title: 'Mistério do Pão de Queijo', minPlayers: 3 };
export const defaults = {};
export const seatCount = () => 6;
export const normSettings = () => ({});
export const botNames = [['Doutor Lima', 1, 'lima'], ['Tia Ruth', 1, 'ruth'], ['Seu Ademar', 1, 'ademar'], ['Bia Fichinha', 1, 'bia'], ['Padre Quinzinho', 1, 'quinzinho']];
export const SUSPECTS = [['neide', 'Dona Neide'], ['ze', 'Zé Blefe'], ['ruth', 'Tia Ruth'], ['ademar', 'Seu Ademar'], ['bia', 'Bia Fichinha'], ['pave', 'Tio do Pavê']];
export const ITEMS = [['chinelo', '🩴', 'Chinelo'], ['pato', '🦆', 'Pato de borracha'], ['controle', '🎮', 'Controle remoto'], ['guarda', '☂️', 'Guarda-chuva'], ['frigideira', '🍳', 'Frigideira'], ['novelo', '🧶', 'Novelo de lã']];
export const PLACES = [['cozinha', '🍽️', 'Cozinha'], ['quintal', '🌳', 'Quintal'], ['garagem', '🚗', 'Garagem'], ['varanda', '🪴', 'Varanda'], ['banheiro', '🚽', 'Banheiro'], ['sala', '🛋️', 'Sala de TV']];
export const ALL = [...SUSPECTS.map(x => 's:' + x[0]), ...ITEMS.map(x => 'i:' + x[0]), ...PLACES.map(x => 'p:' + x[0])];
export function cardName(c) {
  const [t, id] = c.split(':');
  if (t === 's') return SUSPECTS.find(x => x[0] === id)[1];
  return (t === 'i' ? ITEMS : PLACES).find(x => x[0] === id)[2];
}
const pick = a => a[Math.random() * a.length | 0];

function fx(room, ev, delay = 0, vis) { const g = room.g, e = { id: ++g.fxId, at: g.now + delay, ...ev }; if (vis) e.vis = vis; g.fx.push(e); if (g.fx.length > 30) g.fx.splice(0, g.fx.length - 30); }
function talk(room, seat, text, mood = 'normal', delay = 0) { if (isBot(room, seat)) fx(room, { k: 'say', s: seat, t: text, mood }, delay); }
function log(g, t) { g.log.unshift(t); g.log.length = Math.min(g.log.length, 10); }
const players = room => room.seats.map((s, i) => (s ? i : -1)).filter(i => i >= 0);

export function start(room, now) {
  const ps = players(room);
  const secret = { s: 's:' + pick(SUSPECTS)[0], i: 'i:' + pick(ITEMS)[0], p: 'p:' + pick(PLACES)[0] };
  const rest = shuffle(ALL.filter(c => c !== secret.s && c !== secret.i && c !== secret.p));
  const hands = room.seats.map(() => []);
  rest.forEach((c, k) => hands[ps[k % ps.length]].push(c));
  room.g = {
    now, secret, hands, players: ps, out: [], known: room.seats.map((s, i) => [...hands[i]]), shownTo: room.seats.map(() => ({})),
    where: room.seats.map(() => null), turn: ps[0], phase: 'turn', sugg: null, winner: null, ranking: null,
    log: [], msg: 'Alguém comeu o último pão de queijo! Quem foi, com o quê, e onde?', fx: [], fxId: 0, nextAt: 0, deadline: 0, turnAt: 0, autoTurn: false,
  };
  log(room.g, 'Mistério começou: o último pão de queijo sumiu!');
  beginTurn(room, now, 600);
}

function nextActive(g, i) {
  const ps = g.players, k = ps.indexOf(i);
  for (let d = 1; d <= ps.length; d++) { const j = ps[(k + d) % ps.length]; if (!g.out.includes(j)) return j; }
  return i;
}
function beginTurn(room, now, extra = 0) {
  const g = room.g;
  g.phase = 'turn'; g.sugg = null; g.turnAt = now + extra;
  g.msg = `Vez de ${seatName(room, g.turn)} dar um palpite`;
  setClock(room, g.turn, now, extra, 1800);
}
function setClock(room, seat, now, extra, botMs) {
  const g = room.g;
  g.autoTurn = isAuto(room, seat, now);
  if (g.autoTurn) { g.deadline = 0; g.nextAt = now + extra + botMs + Math.random() * 900; }
  else { const t = humanTimer(room); g.deadline = t ? now + extra + Math.max(t, 30000) : 0; g.nextAt = g.deadline; }
}

function suggest(room, seat, s, i, p, now) {
  const g = room.g;
  g.where[seat] = p;
  const cards = [s, i, p];
  // o suspeito citado é "levado" até o cômodo (se estiver jogando)
  g.sugg = { by: seat, s, i, p, shower: null, shown: null, passed: [] };
  log(g, `${seatName(room, seat)}: foi ${cardName(s)}, com ${cardName(i)}, na ${cardName(p)}?`);
  fx(room, { k: 'sugg', by: seat, s, i, p });
  const ps = g.players, k = ps.indexOf(seat);
  for (let d = 1; d < ps.length; d++) {
    const j = ps[(k + d) % ps.length];
    const has = g.hands[j].filter(c => cards.includes(c));
    if (has.length) {
      g.sugg.shower = j;
      if (isAuto(room, j, now)) return showCard(room, j, botChooseShow(g, j, seat, has), now, 1400);
      g.phase = 'show'; g.msg = `${seatName(room, j)} tem que mostrar uma carta`;
      setClock(room, j, now, 0, 0);
      return;
    }
    g.sugg.passed.push(j);
  }
  g.msg = 'Ninguém tinha nenhuma dessas cartas! 😱';
  log(g, g.msg);
  fx(room, { k: 'sfx', s: 'ooh' });
  g.phase = 'reveal'; g.deadline = 0; g.nextAt = now + 3200;
}
function botChooseShow(g, j, to, has) {
  const already = has.filter(c => (g.shownTo[j][to] || []).includes(c));
  return already.length ? already[0] : pick(has);
}
function showCard(room, j, card, now, delay = 0) {
  const g = room.g, by = g.sugg.by;
  g.sugg.shown = card; g.sugg.shower = j;
  (g.shownTo[j][by] ||= []).push(card);
  if (!g.known[by].includes(card)) g.known[by].push(card);
  g.msg = `${seatName(room, j)} mostrou uma carta pra ${seatName(room, by)}`;
  log(g, g.msg);
  fx(room, { k: 'shown', by, j, card }, delay, [by, j]);
  fx(room, { k: 'sfx', s: 'flick' }, delay);
  g.phase = 'reveal'; g.deadline = 0; g.nextAt = now + delay + 3200;
}
function afterReveal(room, now) {
  const g = room.g;
  g.phase = 'after'; g.turnAt = now;
  g.msg = `${seatName(room, g.turn)}: acusar ou passar a vez?`;
  setClock(room, g.turn, now, 0, 900);
}
function accuse(room, seat, s, i, p, now) {
  const g = room.g, ok = s === g.secret.s && i === g.secret.i && p === g.secret.p;
  log(g, `${seatName(room, seat)} ACUSA: ${cardName(s)}, com ${cardName(i)}, na ${cardName(p)}!`);
  fx(room, { k: 'stamp', t: 'ACUSAÇÃO!' }); fx(room, { k: 'sfx', s: 'slap' });
  if (ok) return endGame(room, seat, now);
  g.out.push(seat);
  g.msg = `${seatName(room, seat)} errou e está fora da investigação! 🙈`;
  log(g, g.msg);
  fx(room, { k: 'stamp', t: 'ERROU!', small: 1 }, 1200); fx(room, { k: 'sfx', s: 'wah' }, 1200);
  talk(room, seat, castSay(room.seats[seat]?.ch, 'lose'), 'sad', 1600);
  const left = g.players.filter(x => !g.out.includes(x));
  if (left.length === 1) return endGame(room, left[0], now, true);
  if (!left.length) return endGame(room, null, now);
  g.turn = nextActive(g, seat);
  g.phase = 'pause'; g.deadline = 0; g.nextAt = now + 2600;
}
function endGame(room, w, now, byDefault) {
  const g = room.g;
  g.winner = w; g.phase = 'over'; g.nextAt = 0; g.deadline = 0;
  const sol = `${cardName(g.secret.s)}, com ${cardName(g.secret.i)}, na ${cardName(g.secret.p)}`;
  g.msg = w == null ? `Ninguém acertou! Foi ${sol}.` : `${seatName(room, w)} ${byDefault ? 'sobrou e venceu' : 'desvendou'}: foi ${sol}!`;
  log(g, g.msg);
  fx(room, { k: 'stamp', t: 'CASO RESOLVIDO!' }); fx(room, { k: 'sfx', s: 'fanfare' });
  if (w != null) talk(room, w, castSay(room.seats[w]?.ch, 'win'), 'brag', 900);
  g.ranking = w == null ? g.players : [w, ...g.players.filter(x => x !== w)];
  room.status = 'ended';
}

// ---- bots ----
function unknown(g, seat, t) { const src = t === 's' ? SUSPECTS : t === 'i' ? ITEMS : PLACES; return src.map(x => t + ':' + x[0]).filter(c => !g.known[seat].includes(c)); }
function botTurn(room, now) {
  const g = room.g, b = g.turn;
  const us = unknown(g, b, 's'), ui = unknown(g, b, 'i'), up = unknown(g, b, 'p');
  if (g.phase === 'after' || g.phase === 'turn') {
    if (us.length === 1 && ui.length === 1 && up.length === 1) return accuse(room, b, us[0], ui[0], up[0], now);
    if (g.phase === 'after') { g.turn = nextActive(g, b); return beginTurn(room, now, 300); }
    talk(room, b, pick(['Hmm… tô desconfiado…', 'Deixa eu ver uma coisa…', 'Tem caroço nesse angu!', 'Elementar!']), 'normal', 0);
    return suggest(room, b, pick(us), pick(ui), pick(up), now);
  }
}

export function act(room, seat, a, now) {
  const g = room.g;
  if (!g || seat < 0) fail('Você não está jogando');
  g.now = now;
  const valid = (c, t) => typeof c === 'string' && c.startsWith(t + ':') && ALL.includes(c);
  if (a.t === 'show') {
    if (g.phase !== 'show' || g.sugg.shower !== seat) fail('Ninguém pediu carta pra você');
    const cards = [g.sugg.s, g.sugg.i, g.sugg.p];
    if (!cards.includes(a.card) || !g.hands[seat].includes(a.card)) fail('Mostre uma carta que combina');
    showCard(room, seat, a.card, now); return true;
  }
  if (g.turn !== seat) fail('Não é a sua vez');
  if (a.t === 'suggest') {
    if (g.phase !== 'turn') fail('Agora não');
    if (!valid(a.s, 's') || !valid(a.i, 'i') || !valid(a.p, 'p')) fail('Escolha suspeito, objeto e cômodo');
    suggest(room, seat, a.s, a.i, a.p, now); return true;
  }
  if (a.t === 'accuse') {
    if (g.phase !== 'turn' && g.phase !== 'after') fail('Agora não');
    if (!valid(a.s, 's') || !valid(a.i, 'i') || !valid(a.p, 'p')) fail('Escolha suspeito, objeto e cômodo');
    accuse(room, seat, a.s, a.i, a.p, now); return true;
  }
  if (a.t === 'end') {
    if (g.phase !== 'after') fail('Agora não');
    g.turn = nextActive(g, seat); beginTurn(room, now, 300); return true;
  }
  fail('Jogada inválida');
}

export function tick(room, now) {
  const g = room.g;
  if (!g) return false;
  g.now = now;
  if (g.phase === 'reveal' && now >= g.nextAt) { afterReveal(room, now); return true; }
  if (g.phase === 'pause' && now >= g.nextAt) { beginTurn(room, now); return true; }
  if (g.phase === 'show') {
    const j = g.sugg.shower;
    const auto = isAuto(room, j, now);
    if ((g.deadline && now >= g.deadline) || (auto && now >= g.turnAt + 600)) {
      if (!auto) strike(room, j);
      const cards = [g.sugg.s, g.sugg.i, g.sugg.p];
      showCard(room, j, botChooseShow(g, j, g.sugg.by, g.hands[j].filter(c => cards.includes(c))), now); return true;
    }
    return false;
  }
  if (g.phase === 'turn' || g.phase === 'after') {
    if (g.autoTurn) { if (now >= g.nextAt) { botTurn(room, now); return true; } return false; }
    if (isAuto(room, g.turn, now)) { if (now >= g.turnAt + 600) { botTurn(room, now); return true; } return false; }
    if (g.deadline && now >= g.deadline) {
      strike(room, g.turn);
      if (g.phase === 'after') { g.turn = nextActive(g, g.turn); beginTurn(room, now, 300); } else botTurn(room, now);
      return true;
    }
  }
  return false;
}

export function nextAt(room) {
  const g = room.g;
  if (!g || g.phase === 'over') return null;
  let t = g.nextAt || Infinity;
  const who = g.phase === 'show' ? g.sugg.shower : g.turn;
  if ((g.phase === 'turn' || g.phase === 'after' || g.phase === 'show') && !isBot(room, who)) t = Math.min(g.deadline || Infinity, humanDueAt(room, who, 0));
  return Number.isFinite(t) ? t : null;
}

export function view(room, me) {
  const g = room.g, sg = g.sugg;
  const mine = me >= 0 ? g.hands[me] : [];
  return {
    players: g.players, hands: g.hands.map((h, i) => (i === me ? h : h.length)), where: g.where, out: g.out, turn: g.turn, phase: g.phase,
    sugg: sg && { by: sg.by, s: sg.s, i: sg.i, p: sg.p, shower: sg.shower, passed: sg.passed, shown: sg.shown && (me === sg.by || me === sg.shower) ? sg.shown : sg.shown ? true : null },
    known: me >= 0 ? g.known[me] : [], winner: g.winner, secret: g.phase === 'over' ? g.secret : null,
    can: {
      suggest: me === g.turn && g.phase === 'turn', accuse: me === g.turn && (g.phase === 'turn' || g.phase === 'after'), end: me === g.turn && g.phase === 'after',
      show: g.phase === 'show' && sg.shower === me ? mine.filter(c => [sg.s, sg.i, sg.p].includes(c)) : null,
    },
    msg: g.msg, log: g.log, deadline: g.deadline, ranking: g.ranking, fx: g.fx.filter(e => !e.vis || e.vis.includes(me)),
  };
}
