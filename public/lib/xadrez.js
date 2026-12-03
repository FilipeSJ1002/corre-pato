// Xadrez — motor puro com as regras completas (roque, en passant, promoção, xeque-mate,
// afogamento, 50 lances, repetição tripla e material insuficiente) e um bot de busca alfa-beta.
// O tabuleiro é público: a tela usa as mesmas funções para mostrar os lances possíveis.
import { fail } from './util.js';
import { rnd, newDuel, fx, talk, beginTurn, finish, meta, tickTurn, nextAtTurn } from './duelcore.js';

export const info = { id: 'xadrez', title: 'Xadrez', minPlayers: 2, fullTable: true };
export const defaults = { lv: 'm', timer: 90 };
export const seatCount = () => 2;
export const normSettings = s => ({ lv: ['f', 'm', 'd'].includes(s.lv) ? s.lv : 'm' });
export const botNames = [['Doutor Lima', 1, 'lima'], ['Seu Ademar', 1, 'ademar'], ['Bia Fichinha', 1, 'bia']];

// ---------- regras ----------
// Casa i = linha * 8 + coluna; linha 0 é a 8ª fileira (lado das pretas). Brancas em maiúsculas.
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const KN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const KG = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const BI = [[-1, -1], [-1, 1], [1, -1], [1, 1]], RO = [[-1, 0], [1, 0], [0, -1], [0, 1]];
export const colorOf = p => (!p ? null : p === p.toUpperCase() ? 'w' : 'b');
const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
export const sqName = i => 'abcdefgh'[i & 7] + (8 - (i >> 3));
const sqIdx = s => (s && s.length === 2 ? (8 - +s[1]) * 8 + 'abcdefgh'.indexOf(s[0]) : -1);

export function fromFEN(fen) {
  const [rows, turn, cr, ep, hm, fm] = fen.trim().split(/\s+/);
  const b = [];
  for (const ch of rows.replace(/\//g, '')) {
    if (/\d/.test(ch)) for (let k = 0; k < +ch; k++) b.push('');
    else b.push(ch);
  }
  return { b, turn: turn || 'w', cr: cr && cr !== '-' ? cr : '', ep: ep && ep !== '-' ? sqIdx(ep) : -1, hm: +hm || 0, fm: +fm || 1 };
}
export function toFEN(p) {
  let s = '';
  for (let r = 0; r < 8; r++) {
    let e = 0;
    for (let c = 0; c < 8; c++) { const x = p.b[r * 8 + c]; if (!x) e++; else { if (e) s += e; e = 0; s += x; } }
    if (e) s += e;
    if (r < 7) s += '/';
  }
  return `${s} ${p.turn} ${p.cr || '-'} ${p.ep >= 0 ? sqName(p.ep) : '-'} ${p.hm} ${p.fm}`;
}

// A casa sq está sob ataque de alguma peça da cor `by`?
export function attacked(b, sq, by) {
  const r = sq >> 3, c = sq & 7, W = by === 'w';
  const pr = W ? r + 1 : r - 1, P = W ? 'P' : 'p';
  if (on(pr, c - 1) && b[pr * 8 + c - 1] === P) return true;
  if (on(pr, c + 1) && b[pr * 8 + c + 1] === P) return true;
  const N = W ? 'N' : 'n', K = W ? 'K' : 'k', B = W ? 'B' : 'b', R = W ? 'R' : 'r', Q = W ? 'Q' : 'q';
  for (const [dr, dc] of KN) { const y = r + dr, x = c + dc; if (on(y, x) && b[y * 8 + x] === N) return true; }
  for (const [dr, dc] of KG) { const y = r + dr, x = c + dc; if (on(y, x) && b[y * 8 + x] === K) return true; }
  for (const [dr, dc] of BI) {
    for (let y = r + dr, x = c + dc; on(y, x); y += dr, x += dc) { const q = b[y * 8 + x]; if (q) { if (q === B || q === Q) return true; break; } }
  }
  for (const [dr, dc] of RO) {
    for (let y = r + dr, x = c + dc; on(y, x); y += dr, x += dc) { const q = b[y * 8 + x]; if (q) { if (q === R || q === Q) return true; break; } }
  }
  return false;
}
const kingSq = (b, col) => b.indexOf(col === 'w' ? 'K' : 'k');
export const inCheck = (p, col = p.turn) => { const k = kingSq(p.b, col); return k >= 0 && attacked(p.b, k, col === 'w' ? 'b' : 'w'); };

// Lances "possíveis" sem olhar se o rei fica em xeque. m = {f, t, pc, cap, pr, fl}
function pseudo(p, capsOnly = false) {
  const b = p.b, me = p.turn, op = me === 'w' ? 'b' : 'w', out = [];
  const add = (f, t, fl) => {
    const pc = b[f], cap = fl === 'ep' ? (me === 'w' ? 'p' : 'P') : b[t];
    if (capsOnly && !cap && !(pc.toUpperCase() === 'P' && (t >> 3 === 0 || t >> 3 === 7))) return;
    if (pc.toUpperCase() === 'P' && (t >> 3 === 0 || t >> 3 === 7)) {
      for (const pr of 'QRBN') out.push({ f, t, pc, cap, pr: me === 'w' ? pr : pr.toLowerCase(), fl });
    } else out.push({ f, t, pc, cap, fl });
  };
  for (let i = 0; i < 64; i++) {
    const pc = b[i];
    if (!pc || colorOf(pc) !== me) continue;
    const r = i >> 3, c = i & 7, T = pc.toUpperCase();
    if (T === 'P') {
      const d = me === 'w' ? -1 : 1, home = me === 'w' ? 6 : 1, r1 = r + d;
      if (on(r1, c) && !b[r1 * 8 + c]) {
        add(i, r1 * 8 + c);
        if (!capsOnly && r === home && !b[(r + 2 * d) * 8 + c]) add(i, (r + 2 * d) * 8 + c, '2');
      }
      for (const dc of [-1, 1]) {
        const x = c + dc;
        if (!on(r1, x)) continue;
        const t = r1 * 8 + x;
        if (b[t] && colorOf(b[t]) === op) add(i, t);
        else if (t === p.ep) add(i, t, 'ep');
      }
    } else if (T === 'N' || T === 'K') {
      for (const [dr, dc] of T === 'N' ? KN : KG) {
        const y = r + dr, x = c + dc;
        if (!on(y, x)) continue;
        const q = b[y * 8 + x];
        if (!q || colorOf(q) === op) add(i, y * 8 + x);
      }
      if (T === 'K' && !capsOnly) {
        const row = me === 'w' ? 7 : 0, k = row * 8 + 4;
        if (i === k && !attacked(b, k, op)) {
          const [ks, qs] = me === 'w' ? ['K', 'Q'] : ['k', 'q'], rook = me === 'w' ? 'R' : 'r';
          if (p.cr.includes(ks) && b[k + 3] === rook && !b[k + 1] && !b[k + 2] && !attacked(b, k + 1, op) && !attacked(b, k + 2, op)) add(i, k + 2, 'k');
          if (p.cr.includes(qs) && b[k - 4] === rook && !b[k - 1] && !b[k - 2] && !b[k - 3] && !attacked(b, k - 1, op) && !attacked(b, k - 2, op)) add(i, k - 2, 'q');
        }
      }
    } else {
      const dirs = T === 'B' ? BI : T === 'R' ? RO : [...BI, ...RO];
      for (const [dr, dc] of dirs) {
        for (let y = r + dr, x = c + dc; on(y, x); y += dr, x += dc) {
          const q = b[y * 8 + x];
          if (!q) { add(i, y * 8 + x); continue; }
          if (colorOf(q) === op) add(i, y * 8 + x);
          break;
        }
      }
    }
  }
  return out;
}

export function make(p, m) {
  const b = p.b.slice(), me = p.turn;
  b[m.t] = m.pr || b[m.f]; b[m.f] = '';
  if (m.fl === 'ep') b[m.t + (me === 'w' ? 8 : -8)] = '';
  if (m.fl === 'k') { b[m.t - 1] = b[m.t + 1]; b[m.t + 1] = ''; }
  if (m.fl === 'q') { b[m.t + 1] = b[m.t - 2]; b[m.t - 2] = ''; }
  let cr = p.cr;
  if (cr) {
    const lose = s => { cr = cr.replace(s, ''); };
    if (m.pc === 'K') { lose('K'); lose('Q'); }
    if (m.pc === 'k') { lose('k'); lose('q'); }
    for (const sq of [m.f, m.t]) { if (sq === 63) lose('K'); if (sq === 56) lose('Q'); if (sq === 7) lose('k'); if (sq === 0) lose('q'); }
  }
  return {
    b, turn: me === 'w' ? 'b' : 'w', cr, ep: m.fl === '2' ? (m.f + m.t) / 2 : -1,
    hm: m.cap || m.pc.toUpperCase() === 'P' ? 0 : p.hm + 1, fm: p.fm + (me === 'b' ? 1 : 0),
  };
}

export function legalMoves(p, capsOnly = false) {
  const me = p.turn, op = me === 'w' ? 'b' : 'w';
  return pseudo(p, capsOnly).filter(m => { const n = make(p, m); return !attacked(n.b, kingSq(n.b, me), op); });
}

export function perft(p, d) {
  if (!d) return 1;
  let n = 0;
  for (const m of legalMoves(p)) n += d === 1 ? 1 : perft(make(p, m), d - 1);
  return n;
}

export function insufficient(b) {
  const pcs = b.map((x, i) => [x, i]).filter(([x]) => x && x.toUpperCase() !== 'K');
  if (!pcs.length) return true;
  if (pcs.some(([x]) => 'PQRpqr'.includes(x))) return false;
  if (pcs.length === 1) return true; // um bispo ou um cavalo sozinho
  // só bispos, todos na mesma cor de casa
  if (pcs.every(([x]) => x.toUpperCase() === 'B')) { const col = ([, i]) => ((i >> 3) + (i & 7)) % 2; return pcs.every(q => col(q) === col(pcs[0])); }
  return false;
}
const posKey = p => p.b.map(x => x || '.').join('') + p.turn + p.cr + (p.ep >= 0 && legalMoves(p).some(m => m.fl === 'ep') ? p.ep : '');

// Notação em português: R rei, D dama, T torre, B bispo, C cavalo.
const PT = { K: 'R', Q: 'D', R: 'T', B: 'B', N: 'C' };
export function san(p, m) {
  let s;
  const T = m.pc.toUpperCase();
  if (m.fl === 'k') s = 'O-O';
  else if (m.fl === 'q') s = 'O-O-O';
  else if (T === 'P') {
    s = (m.cap ? sqName(m.f)[0] + 'x' : '') + sqName(m.t) + (m.pr ? '=' + PT[m.pr.toUpperCase()] : '');
  } else {
    const twins = legalMoves(p).filter(o => o.pc === m.pc && o.t === m.t && o.f !== m.f);
    let dis = '';
    if (twins.length) {
      const sameFile = twins.some(o => (o.f & 7) === (m.f & 7)), sameRank = twins.some(o => (o.f >> 3) === (m.f >> 3));
      dis = !sameFile ? sqName(m.f)[0] : !sameRank ? sqName(m.f)[1] : sqName(m.f);
    }
    s = PT[T] + dis + (m.cap ? 'x' : '') + sqName(m.t);
  }
  const n = make(p, m);
  if (inCheck(n)) s += legalMoves(n).length ? '+' : '#';
  return s;
}

// ---------- avaliação e busca ----------
const VAL = { P: 100, N: 320, B: 335, R: 500, Q: 900, K: 0 };
// Tabelas de posição (do ponto de vista das brancas, linha 0 = 8ª fileira).
const PST = {
  P: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 22, 22, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  N: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  B: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  R: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
  Q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  K: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
  KE: [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50],
};
// Avaliação do ponto de vista de quem joga.
export function evaluate(p) {
  let s = 0, heavy = 0;
  for (const x of p.b) if (x && 'QqRr'.includes(x)) heavy += x.toUpperCase() === 'Q' ? 2 : 1;
  const end = heavy <= 2;
  for (let i = 0; i < 64; i++) {
    const x = p.b[i];
    if (!x) continue;
    const T = x.toUpperCase(), W = x === T;
    const tab = T === 'K' && end ? PST.KE : PST[T];
    const v = VAL[T] + tab[W ? i : (7 - (i >> 3)) * 8 + (i & 7)];
    s += W ? v : -v;
  }
  return p.turn === 'w' ? s : -s;
}
const MATE = 100000;
const order = ms => ms.sort((a, b) => ((b.cap ? VAL[b.cap.toUpperCase()] * 10 - VAL[b.pc.toUpperCase()] : 0) + (b.pr ? 800 : 0)) - ((a.cap ? VAL[a.cap.toUpperCase()] * 10 - VAL[a.pc.toUpperCase()] : 0) + (a.pr ? 800 : 0)));

function quiesce(p, alpha, beta, S, qd = 0) {
  S.nodes++;
  const stand = evaluate(p);
  if (stand >= beta) return beta;
  if (stand > alpha) alpha = stand;
  if (qd > 6 || S.nodes > S.max) return alpha;
  for (const m of order(legalMoves(p, true))) {
    const v = -quiesce(make(p, m), -beta, -alpha, S, qd + 1);
    if (v >= beta) return beta;
    if (v > alpha) alpha = v;
  }
  return alpha;
}
function negamax(p, depth, alpha, beta, S, ply) {
  S.nodes++;
  const ms = legalMoves(p);
  if (!ms.length) return inCheck(p) ? -MATE + ply : 0;
  if (p.hm >= 100) return 0;
  if (depth <= 0) return quiesce(p, alpha, beta, S);
  for (const m of order(ms)) {
    const v = -negamax(make(p, m), depth - 1, -beta, -alpha, S, ply + 1);
    if (v >= beta) return beta;
    if (v > alpha) alpha = v;
    if (S.nodes > S.max) break;
  }
  return alpha;
}
// Melhor lance para quem joga. lv: f fácil, m médio, d difícil.
export function bestMove(p, lv = 'm', avoid = new Set()) {
  const ms = legalMoves(p);
  if (!ms.length) return null;
  const depth = lv === 'f' ? 1 : lv === 'm' ? 2 : 3, noise = lv === 'f' ? 140 : lv === 'm' ? 25 : 4;
  const S = { nodes: 0, max: lv === 'd' ? 90000 : 40000 };
  let best = null, bestV = -Infinity;
  for (const m of order(ms.slice())) {
    const n = make(p, m);
    let v = -negamax(n, depth - 1, -MATE - 1, MATE + 1, S, 1);
    if (avoid.has(posKey(n)) && v > -200) v -= 150; // evita repetir à toa quando está bem
    v += (Math.random() - 0.5) * 2 * noise;
    if (v > bestV) { bestV = v; best = m; }
  }
  return best;
}

// ---------- partida ----------
const seatOfColor = (g, col) => (col === 'w' ? g.white : 1 - g.white);

export function start(room, now) {
  const prev = room.g && room.g.white != null ? room.g.white : null;
  const white = prev == null ? rnd(2) : 1 - prev; // na revanche, troca as cores
  const pos = fromFEN(START);
  room.g = newDuel(room, now, { white, pos, sans: [], last: null, reps: { [posKey(pos)]: 1 } });
  fx(room, { k: 'stamp', t: 'Que comecem os jogos!', small: true });
  next(room, now, 900);
}
function next(room, now, extra = 0) {
  const g = room.g;
  beginTurn(room, now, seatOfColor(g, g.pos.turn), extra, g.pos.turn === 'w' ? ' (brancas)' : ' (pretas)');
}
const END = {
  stale: ['Afogamento: empate', 'EMPATE!'], fifty: ['Empate pela regra dos 50 lances', 'EMPATE!'],
  rep: ['Empate por repetição', 'EMPATE!'], material: ['Empate: material insuficiente', 'EMPATE!'],
};
function play(room, m, now) {
  const g = room.g, seat = seatOfColor(g, g.pos.turn);
  const s = san(g.pos, m);
  g.pos = make(g.pos, m);
  g.sans.push(s);
  g.last = { f: m.f, t: m.t, id: g.sans.length, cap: !!m.cap, chk: s.endsWith('+') || s.endsWith('#'), fl: m.fl || null };
  const key = posKey(g.pos);
  g.reps[key] = (g.reps[key] || 0) + 1;
  if (g.offer === 1 - seat) g.offer = null; // jogar em cima recusa a proposta de empate
  if (m.cap && m.cap.toUpperCase() === 'Q') { talk(room, seat, 'win', 'brag', 400, 0.7); talk(room, 1 - seat, 'hit', 'sad', 1200, 0.5); }
  else if (s.endsWith('+')) talk(room, seat, 'bluff', 'shout', 300, 0.35);
  const ms = legalMoves(g.pos);
  if (!ms.length) {
    if (inCheck(g.pos)) return finish(room, seat, 'mate', 'Xeque-mate!', 'XEQUE-MATE!');
    return finish(room, null, 'stale', ...END.stale);
  }
  if (g.pos.hm >= 100) return finish(room, null, 'fifty', ...END.fifty);
  if (g.reps[key] >= 3) return finish(room, null, 'rep', ...END.rep);
  if (insufficient(g.pos.b)) return finish(room, null, 'material', ...END.material);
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
    const f = +a.f, t = +a.to;
    const ms = legalMoves(g.pos).filter(m => m.f === f && m.t === t);
    if (!ms.length) fail('Lance inválido');
    const m = ms.length > 1 ? ms.find(x => x.pr && x.pr.toUpperCase() === String(a.pr || 'Q').toUpperCase()) || ms[0] : ms[0];
    play(room, m, now);
    return true;
  }
  // o bot aceita empate se não estiver ganhando e a partida já andou
  const r = meta(room, seat, a, bot => evaluate({ ...g.pos, turn: seatOfColor(g, 'w') === bot ? 'w' : 'b' }) < 60 && g.sans.length > 16);
  if (r !== undefined) return r;
  fail('Jogada inválida');
}

export const tick = (room, now) => tickTurn(room, now, lv => botPlay(room, now, lv));
export const nextAt = room => nextAtTurn(room);

export function view(room, me) {
  const g = room.g;
  const turnSeat = seatOfColor(g, g.pos.turn);
  return {
    pos: g.pos, white: g.white, turn: turnSeat, sans: g.sans.slice(-200), last: g.last, phase: g.phase, result: g.result,
    winner: g.winner, draw: g.draw, ranking: g.ranking, offer: g.offer, check: inCheck(g.pos) ? kingSq(g.pos.b, g.pos.turn) : -1,
    can: { move: me >= 0 && g.phase === 'play' && turnSeat === me },
    msg: g.msg, deadline: g.deadline, fx: g.fx,
  };
}
