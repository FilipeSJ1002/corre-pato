// Batalha Naval — motor puro, portado do protótipo. As frotas ficam só com o anfitrião;
// cada jogador recebe a própria frota e o resultado dos tiros.
import { isAuto, isBot, seatName, strike, humanTimer, humanDueAt, fail } from './util.js';
import { say as castSay } from './cast.js';

export const info = { id: 'naval', title: 'Batalha Naval', minPlayers: 2, fullTable: true };
export const defaults = { lv: 'm' };
export const seatCount = () => 2;
export const normSettings = s => ({ lv: ['f', 'm', 'd'].includes(s.lv) ? s.lv : 'm' });
export const botNames = [['Doutor Lima', 1, 'lima'], ['Zé Blefe', 1, 'ze']];
export const LEVELS = {
  f: { n: 8, lens: [4, 3, 3, 2], t: 'Fácil' },
  m: { n: 14, lens: [5, 4, 4, 3, 3, 3, 2, 2], t: 'Médio' },
  d: { n: 20, lens: [5, 5, 4, 4, 4, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2], t: 'Difícil' },
};
const rnd = n => { const a = new Uint32Array(1); globalThis.crypto.getRandomValues(a); return a[0] % n; };
export const cellsOf = s => { const a = []; for (let k = 0; k < s.len; k++) a.push(s.v ? [s.r + k, s.c] : [s.r, s.c + k]); return a; };
export function fits(s, ships, n, ignore) {
  const cs = cellsOf(s);
  if (!cs.every(([r, c]) => r >= 0 && r < n && c >= 0 && c < n)) return false;
  return !ships.some(o => o.id !== ignore && cellsOf(o).some(([a, b]) => cs.some(([x, y]) => x === a && y === b)));
}
export function randomFleet(lv) {
  const { n, lens } = LEVELS[lv];
  for (;;) {
    const ships = []; let ok = true;
    for (let i = 0; i < lens.length; i++) {
      let s, t = 0;
      do { s = { id: i, len: lens[i], v: rnd(2) === 1, r: rnd(n), c: rnd(n) }; t++; } while (!fits(s, ships, n, -1) && t < 300);
      if (t >= 300) { ok = false; break; }
      ships.push(s);
    }
    if (ok) return ships;
  }
}
function validFleet(lv, ships) {
  const { n, lens } = LEVELS[lv];
  if (!Array.isArray(ships) || ships.length !== lens.length) return null;
  const out = [];
  for (let i = 0; i < lens.length; i++) {
    const s = ships.find(x => x && +x.id === i);
    if (!s) return null;
    const o = { id: i, len: lens[i], v: !!s.v, r: +s.r, c: +s.c };
    if (!Number.isInteger(o.r) || !Number.isInteger(o.c) || !fits(o, out, n, -1)) return null;
    out.push(o);
  }
  return out;
}

function fx(room, ev, delay = 0) { const g = room.g; g.fx.push({ id: ++g.fxId, at: g.now + delay, ...ev }); if (g.fx.length > 30) g.fx.splice(0, g.fx.length - 30); }
function talk(room, seat, kind, mood, delay = 0, chance = 1) {
  const s = room.seats[seat];
  if (!s || !s.bot || Math.random() > chance) return;
  fx(room, { k: 'say', s: seat, t: castSay(s.ch, kind), mood }, delay);
}
function log(g, t) { g.log.unshift(t); g.log.length = Math.min(g.log.length, 8); }

export function start(room, now) {
  const lv = room.settings.lv, { n, lens } = LEVELS[lv];
  room.g = {
    now, gid: rnd(1e9), lv, n, lens, fleets: [null, null], ready: [false, false], shots: [{}, {}], sunk: [[], []], stats: [{ fired: 0, hits: 0 }, { fired: 0, hits: 0 }],
    turn: rnd(2), phase: 'place', last: null, shotId: 0, winner: null, ranking: null, ai: [{ targets: [] }, { targets: [] }],
    log: [], msg: 'Monte sua frota', fx: [], fxId: 0, nextAt: 0, deadline: 0, turnAt: 0, autoTurn: false,
  };
  const g = room.g;
  [0, 1].forEach(s => { if (isBot(room, s)) { g.fleets[s] = randomFleet(lv); g.ready[s] = true; } });
  const t = humanTimer(room);
  g.deadline = t ? now + Math.max(60000, t * 3) : 0;
  g.nextAt = g.deadline;
}

function startBattle(room, now) {
  const g = room.g;
  g.phase = 'battle';
  fx(room, { k: 'start', s: g.turn });
  log(g, `${seatName(room, g.turn)} começa!`);
  beginTurn(room, now, 1200);
}
function beginTurn(room, now, extra = 0) {
  const g = room.g;
  g.phase = 'battle'; g.turnAt = now + extra;
  g.autoTurn = isAuto(room, g.turn, now);
  g.msg = `Vez de ${seatName(room, g.turn)}`;
  if (g.autoTurn) { g.deadline = 0; g.nextAt = now + extra + 1100 + rnd(600); }
  else { const t = humanTimer(room); g.deadline = t ? now + extra + t : 0; g.nextAt = g.deadline; }
}

function shoot(room, seat, r, c, now) {
  const g = room.g, opp = 1 - seat, key = r + ',' + c;
  const s = g.fleets[opp].find(sh => cellsOf(sh).some(([a, b]) => a === r && b === c));
  let res = 'miss', ship = null;
  g.shots[seat][key] = 'miss';
  g.stats[seat].fired++;
  if (s) {
    g.shots[seat][key] = 'hit'; g.stats[seat].hits++;
    if (cellsOf(s).every(([a, b]) => g.shots[seat][a + ',' + b] && g.shots[seat][a + ',' + b] !== 'miss')) { res = 'sunk'; ship = { ...s }; g.sunk[opp].push(ship); cellsOf(s).forEach(([a, b]) => { g.shots[seat][a + ',' + b] = 'sunk'; }); }
    else res = 'hit';
  }
  const over = g.fleets[opp].every(sh => cellsOf(sh).every(([a, b]) => g.shots[seat][a + ',' + b] && g.shots[seat][a + ',' + b] !== 'miss'));
  g.last = { by: seat, r, c, res, ship, id: ++g.shotId };
  // memória do bot (caça e alvo)
  const ai = g.ai[seat];
  if (res === 'hit') [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].forEach(t => { if (t[0] >= 0 && t[1] >= 0 && t[0] < g.n && t[1] < g.n && !g.shots[seat][t.join()]) ai.targets.unshift(t); });
  if (res === 'sunk') { ai.targets = []; log(g, `${seatName(room, seat)} afundou um navio de ${seatName(room, opp)}!`); talk(room, seat, 'win', 'brag', 1300, 0.6); talk(room, opp, 'lose', 'sad', 2200, 0.5); }
  g.phase = 'anim'; g.deadline = 0;
  g.nextAt = now + (res === 'miss' ? 1900 : 1500);
  g.after = over ? 'over' : res === 'miss' ? 'pass' : 'again';
}
function afterShot(room, now) {
  const g = room.g, a = g.after; g.after = null;
  if (a === 'over') {
    g.winner = g.last.by; g.phase = 'over'; g.ranking = [g.winner, 1 - g.winner];
    g.msg = `${seatName(room, g.winner)} afundou a frota inteira!`;
    log(g, g.msg); talk(room, g.winner, 'win', 'brag', 300);
    room.status = 'ended';
    return;
  }
  if (a === 'pass') g.turn = 1 - g.turn;
  beginTurn(room, now, 0);
}
function botShot(room, now) {
  const g = room.g, seat = g.turn, ai = g.ai[seat];
  let pick = null;
  while (ai.targets.length && !pick) { const t = ai.targets.shift(); if (!g.shots[seat][t.join()]) pick = t; }
  if (!pick) {
    const free = [];
    for (let r = 0; r < g.n; r++) for (let c = 0; c < g.n; c++) if (!g.shots[seat][r + ',' + c]) free.push([r, c]);
    const par = free.filter(([r, c]) => (r + c) % 2 === 0);
    const pool = par.length ? par : free;
    pick = pool[rnd(pool.length)];
  }
  shoot(room, seat, pick[0], pick[1], now);
}

export function act(room, seat, a, now) {
  const g = room.g;
  if (!g || seat < 0) fail('Você não está jogando');
  g.now = now;
  if (a.t === 'ready') {
    if (g.phase !== 'place') fail('A batalha já começou');
    const f = validFleet(g.lv, a.ships);
    if (!f) fail('Frota inválida: confira os navios');
    g.fleets[seat] = f; g.ready[seat] = true;
    log(g, `${seatName(room, seat)} está pronto ⚓`);
    if (g.ready[0] && g.ready[1]) startBattle(room, now);
    return true;
  }
  if (a.t === 'shoot') {
    if (g.phase !== 'battle' || g.turn !== seat) fail('Não é a sua vez');
    const r = +a.r, c = +a.c;
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || c < 0 || r >= g.n || c >= g.n) fail('Fora do mar');
    if (g.shots[seat][r + ',' + c]) fail('Você já atirou aí');
    shoot(room, seat, r, c, now); return true;
  }
  fail('Jogada inválida');
}

export function tick(room, now) {
  const g = room.g;
  if (!g) return false;
  g.now = now;
  if (g.phase === 'place') {
    if (g.deadline && now >= g.deadline) {
      [0, 1].forEach(s => { if (!g.ready[s]) { g.fleets[s] = randomFleet(g.lv); g.ready[s] = true; } });
      startBattle(room, now); return true;
    }
    return false;
  }
  if (g.phase === 'anim' && now >= g.nextAt) { afterShot(room, now); return true; }
  if (g.phase === 'battle') {
    if (g.autoTurn) { if (now >= g.nextAt) { botShot(room, now); return true; } return false; }
    if (isAuto(room, g.turn, now)) { if (now >= g.turnAt + 600) { botShot(room, now); return true; } return false; }
    if (g.deadline && now >= g.deadline) { strike(room, g.turn); botShot(room, now); return true; }
  }
  return false;
}

export function nextAt(room) {
  const g = room.g;
  if (!g || g.phase === 'over') return null;
  let t = g.nextAt || null;
  if (g.phase === 'battle' && !g.autoTurn) t = Math.min(g.deadline || Infinity, humanDueAt(room, g.turn, 0));
  return Number.isFinite(t) && t ? t : null;
}

export function view(room, me) {
  const g = room.g, opp = me >= 0 ? 1 - me : 1, mine = me >= 0 ? me : 0;
  return {
    gid: g.gid, lv: g.lv, n: g.n, lens: g.lens, phase: g.phase, turn: g.turn, last: g.last, winner: g.winner, ready: g.ready,
    myFleet: me >= 0 ? g.fleets[me] : null, myShots: g.shots[mine], onMe: g.shots[opp], enemySunk: g.sunk[opp], mySunk: g.sunk[mine],
    enemyFleet: g.phase === 'over' ? g.fleets[opp] : null, stats: g.stats[mine],
    can: { place: me >= 0 && g.phase === 'place' && !g.ready[me], shoot: me >= 0 && g.phase === 'battle' && g.turn === me },
    msg: g.msg, log: g.log, deadline: g.deadline, ranking: g.ranking, fx: g.fx,
  };
}
