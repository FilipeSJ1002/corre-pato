// Damas (regra brasileira) — motor puro e bot.
// 8×8, 12 pedras pra cada, as brancas começam. Pedra anda 1 casa pra frente e captura pra frente e pra trás.
// Captura é obrigatória e vale a lei da maioria (tem que tomar o maior número de peças).
// Dama voa: anda e captura a qualquer distância na diagonal. Peça capturada só sai no fim do lance
// e não pode ser pulada duas vezes. Só vira dama quem termina o lance na última fileira.
import { fail, seatName } from './util.js';
import { rnd, newDuel, fx, talk, beginTurn, finish, meta, tickTurn, nextAtTurn } from './duelcore.js';

export const info = { id: 'damas', title: 'Damas', minPlayers: 2, fullTable: true };
export const defaults = { lv: 'm', timer: 90 };
export const seatCount = () => 2;
export const normSettings = s => ({ lv: ['f', 'm', 'd'].includes(s.lv) ? s.lv : 'm' });
export const botNames = [['Seu Ademar', 1, 'ademar'], ['Dona Neide', 1, 'neide'], ['Padre Quinzinho', 1, 'quinzinho']];

const DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
export const colorOf = p => (!p ? null : p.toLowerCase() === 'w' ? 'w' : 'b');
export const isKing = p => p === 'W' || p === 'B';
export const sqName = i => 'abcdefgh'[i & 7] + (8 - (i >> 3));

export function initial() {
  const b = Array(64).fill('');
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    if ((r + c) % 2 !== 1) continue;
    if (r < 3) b[r * 8 + c] = 'b';
    else if (r > 4) b[r * 8 + c] = 'w';
  }
  return { b, turn: 'w', km: 0 };
}

// Todas as sequências de captura a partir de f (cada uma: path de casas de pouso e caps capturadas).
function captureSeqs(b, f) {
  const p = b[f], me = colorOf(p), king = isKing(p), out = [];
  const empty = i => !b[i] || i === f; // a casa de saída fica livre durante o lance
  const enemy = i => b[i] && i !== f && colorOf(b[i]) !== me;
  function dfs(sq, caps, path) {
    const r = sq >> 3, c = sq & 7;
    let found = false;
    for (const [dr, dc] of DIRS) {
      if (!king) {
        const mr = r + dr, mc = c + dc, lr = r + 2 * dr, lc = c + 2 * dc;
        if (!on(lr, lc)) continue;
        const mid = mr * 8 + mc, land = lr * 8 + lc;
        if (enemy(mid) && !caps.includes(mid) && empty(land)) { found = true; dfs(land, [...caps, mid], [...path, land]); }
      } else {
        let y = r + dr, x = c + dc;
        while (on(y, x) && empty(y * 8 + x)) { y += dr; x += dc; }
        if (!on(y, x)) continue;
        const mid = y * 8 + x;
        if (!enemy(mid) || caps.includes(mid)) continue;
        y += dr; x += dc;
        while (on(y, x) && empty(y * 8 + x)) { found = true; const land = y * 8 + x; dfs(land, [...caps, mid], [...path, land]); y += dr; x += dc; }
      }
    }
    if (!found && caps.length) out.push({ path, caps });
  }
  dfs(f, [], []);
  return out;
}

export function legalMoves(pos) {
  const b = pos.b, me = pos.turn, caps = [];
  let best = 0;
  for (let i = 0; i < 64; i++) {
    if (!b[i] || colorOf(b[i]) !== me) continue;
    for (const s of captureSeqs(b, i)) {
      if (s.caps.length < best) continue;
      if (s.caps.length > best) { best = s.caps.length; caps.length = 0; }
      caps.push({ f: i, t: s.path[s.path.length - 1], path: s.path, caps: s.caps });
    }
  }
  if (caps.length) return caps;
  const out = [], fwd = me === 'w' ? -1 : 1;
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p || colorOf(p) !== me) continue;
    const r = i >> 3, c = i & 7;
    for (const [dr, dc] of DIRS) {
      if (!isKing(p)) {
        if (dr !== fwd) continue;
        const y = r + dr, x = c + dc;
        if (on(y, x) && !b[y * 8 + x]) out.push({ f: i, t: y * 8 + x, path: [y * 8 + x], caps: [] });
      } else {
        for (let y = r + dr, x = c + dc; on(y, x) && !b[y * 8 + x]; y += dr, x += dc) out.push({ f: i, t: y * 8 + x, path: [y * 8 + x], caps: [] });
      }
    }
  }
  return out;
}

export function make(pos, m) {
  const b = pos.b.slice(), p = b[m.f];
  b[m.f] = '';
  for (const c of m.caps) b[c] = '';
  const lastRow = pos.turn === 'w' ? 0 : 7;
  b[m.t] = !isKing(p) && (m.t >> 3) === lastRow ? p.toUpperCase() : p;
  return { b, turn: pos.turn === 'w' ? 'b' : 'w', km: isKing(p) && !m.caps.length ? pos.km + 1 : 0 };
}
export const notation = m => sqName(m.f) + (m.caps.length ? 'x' : '-') + (m.caps.length > 1 ? m.path.map(sqName).join('x') : sqName(m.t));
const posKey = p => p.b.map(x => x || '.').join('') + p.turn;

// ---------- bot ----------
export function evaluate(pos) {
  let s = 0;
  for (let i = 0; i < 64; i++) {
    const p = pos.b[i];
    if (!p) continue;
    const W = colorOf(p) === 'w', r = i >> 3, c = i & 7;
    let v;
    if (isKing(p)) v = 330 + (c > 1 && c < 6 && r > 1 && r < 6 ? 10 : 0);
    else {
      const adv = W ? 7 - r : r;
      v = 100 + adv * 5 + (adv >= 5 ? 10 : 0) + (c > 1 && c < 6 ? 4 : 0);
      if (adv === 0) v += 6; // guarda a última fileira
      if (c === 0 || c === 7) v -= 3;
    }
    s += W ? v : -v;
  }
  return pos.turn === 'w' ? s : -s;
}
const WIN = 100000;
function negamax(pos, d, alpha, beta, S, ply) {
  S.nodes++;
  const ms = legalMoves(pos);
  if (!ms.length) return -WIN + ply;
  if (pos.km >= 40) return 0;
  // capturas forçadas não gastam profundidade (até um limite)
  if (d <= 0 && !(ms[0].caps.length && ply < S.maxPly)) return evaluate(pos);
  ms.sort((a, b) => b.caps.length - a.caps.length);
  for (const m of ms) {
    const v = -negamax(make(pos, m), d - 1, -beta, -alpha, S, ply + 1);
    if (v >= beta) return beta;
    if (v > alpha) alpha = v;
    if (S.nodes > S.max) break;
  }
  return alpha;
}
export function bestMove(pos, lv = 'm', avoid = new Set()) {
  const ms = legalMoves(pos);
  if (!ms.length) return null;
  if (ms.length === 1) return ms[0];
  const depth = lv === 'f' ? 2 : lv === 'm' ? 4 : 7, noise = lv === 'f' ? 90 : lv === 'm' ? 18 : 3;
  const S = { nodes: 0, max: lv === 'd' ? 160000 : 50000, maxPly: depth + 8 };
  let best = null, bestV = -Infinity;
  for (const m of ms) {
    const n = make(pos, m);
    let v = -negamax(n, depth - 1, -WIN - 1, WIN + 1, S, 1);
    if (avoid.has(posKey(n)) && v > -150) v -= 120;
    v += (Math.random() - 0.5) * 2 * noise;
    if (v > bestV) { bestV = v; best = m; }
  }
  return best;
}

// ---------- partida ----------
const seatOfColor = (g, col) => (col === 'w' ? g.white : 1 - g.white);
export function start(room, now) {
  const prev = room.g && room.g.white != null ? room.g.white : null;
  const white = prev == null ? rnd(2) : 1 - prev;
  const pos = initial();
  room.g = newDuel(room, now, { white, pos, log: [], last: null, reps: { [posKey(pos)]: 1 }, plies: 0 });
  fx(room, { k: 'stamp', t: 'As brancas começam!', small: true });
  next(room, now, 900);
}
function next(room, now, extra = 0) {
  const g = room.g;
  beginTurn(room, now, seatOfColor(g, g.pos.turn), extra, g.pos.turn === 'w' ? ' (brancas)' : ' (pretas)');
}
function play(room, m, now) {
  const g = room.g, seat = seatOfColor(g, g.pos.turn), was = g.pos.b[m.f];
  g.pos = make(g.pos, m);
  g.plies++;
  g.log.push(notation(m));
  if (g.log.length > 300) g.log.shift();
  const crowned = !isKing(was) && isKing(g.pos.b[m.t]);
  g.last = { f: m.f, t: m.t, path: m.path, caps: m.caps, id: g.plies, crowned };
  const key = posKey(g.pos);
  g.reps[key] = (g.reps[key] || 0) + 1;
  if (g.offer === 1 - seat) g.offer = null;
  if (m.caps.length >= 2) { fx(room, { k: 'stamp', t: m.caps.length >= 3 ? `COMEU ${m.caps.length}!` : 'DUPLA!', small: m.caps.length < 3 }); talk(room, seat, 'win', 'brag', 500, 0.6); talk(room, 1 - seat, 'lose', 'sad', 1300, 0.5); }
  if (crowned) { fx(room, { k: 'stamp', t: 'DAMA!', small: true }, m.caps.length >= 2 ? 1200 : 0); talk(room, seat, 'crown', 'brag', 400, 0.5); }
  if (!legalMoves(g.pos).length) return finish(room, seat, 'block', g.pos.b.some(p => p && colorOf(p) === g.pos.turn) ? `${seatName(room, 1 - seat)} ficou trancado, sem jogada` : `${seatName(room, seat)} tomou todas as peças`, g.pos.b.some(p => p && colorOf(p) === g.pos.turn) ? 'TRANCOU!' : 'LIMPOU!');
  if (g.pos.km >= 40) return finish(room, null, 'kings', 'Empate: 20 lances de damas sem captura', 'EMPATE!');
  if (g.reps[key] >= 3) return finish(room, null, 'rep', 'Empate por repetição', 'EMPATE!');
  next(room, now);
}
function botPlay(room, now, lv) {
  const g = room.g;
  const avoid = new Set(Object.keys(g.reps).filter(k => g.reps[k] >= 2));
  const m = bestMove(g.pos, lv, avoid);
  if (m) play(room, m, now);
}

export function act(room, seat, a, now) {
  const g = room.g;
  if (!g || seat < 0) fail('Você não está jogando');
  g.now = now;
  if (g.phase !== 'play') fail('A partida acabou');
  if (a.t === 'move') {
    if (seatOfColor(g, g.pos.turn) !== seat) fail('Não é a sua vez');
    const f = +a.f, path = Array.isArray(a.path) ? a.path.map(Number) : [];
    const ms = legalMoves(g.pos);
    const m = ms.find(x => x.f === f && x.path.length === path.length && x.path.every((q, k) => q === path[k]));
    if (!m) fail(ms.some(x => x.caps.length) ? 'A captura é obrigatória (e da maior quantidade)' : 'Lance inválido');
    play(room, m, now);
    return true;
  }
  const r = meta(room, seat, a, bot => evaluate({ ...g.pos, turn: seatOfColor(g, 'w') === bot ? 'w' : 'b' }) < 50 && g.plies > 20);
  if (r !== undefined) return r;
  fail('Jogada inválida');
}
export const tick = (room, now) => tickTurn(room, now, lv => botPlay(room, now, lv));
export const nextAt = room => nextAtTurn(room);

export function view(room, me) {
  const g = room.g, turnSeat = seatOfColor(g, g.pos.turn);
  return {
    pos: g.pos, white: g.white, turn: turnSeat, log: g.log.slice(-120), plies: g.plies, last: g.last, phase: g.phase, result: g.result,
    winner: g.winner, draw: g.draw, ranking: g.ranking, offer: g.offer,
    can: { move: me >= 0 && g.phase === 'play' && turnSeat === me },
    msg: g.msg, deadline: g.deadline, fx: g.fx,
  };
}
