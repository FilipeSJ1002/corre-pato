// Go — motor puro e bot (Monte Carlo). Tabuleiro 9×9 ou 13×13, pretas começam, komi 6,5.
// Captura, ko simples, suicídio proibido. Dois passes seguidos: a mesa marca as pedras mortas
// (dá pra corrigir tocando no grupo), os dois confirmam e conta por área (pedras + território).
import { fail, seatName, humanTimer } from './util.js';
import { rnd, newDuel, fx, talk, beginTurn, finish, meta, tickTurn, nextAtTurn } from './duelcore.js';

export const info = { id: 'go', title: 'Go', minPlayers: 2, fullTable: true };
export const defaults = { lv: 'm', size: 9, timer: 90 };
export const seatCount = () => 2;
export const normSettings = s => ({ lv: ['f', 'm', 'd'].includes(s.lv) ? s.lv : 'm', size: [9, 13].includes(+s.size) ? +s.size : 9 });
export const botNames = [['Doutor Lima', 1, 'lima'], ['Padre Quinzinho', 1, 'quinzinho'], ['Bia Fichinha', 1, 'bia']];
export const KOMI = 6.5;
export const BLACK = 1, WHITE = 2;

// ---------- regras ----------
const NB = {};
export function nbrs(n) {
  if (NB[n]) return NB[n];
  const a = [];
  for (let i = 0; i < n * n; i++) {
    const r = (i / n) | 0, c = i % n, l = [];
    if (r > 0) l.push(i - n); if (r < n - 1) l.push(i + n); if (c > 0) l.push(i - 1); if (c < n - 1) l.push(i + 1);
    a.push(l);
  }
  return (NB[n] = a);
}
export const newPos = n => ({ n, b: Array(n * n).fill(0), turn: BLACK, ko: -1, caps: [0, 0, 0], passes: 0 });

// grupo de i: pedras e liberdades
export function group(b, n, i) {
  const col = b[i], N = nbrs(n), stones = [i], seen = new Set([i]), libs = new Set();
  for (let k = 0; k < stones.length; k++) {
    for (const j of N[stones[k]]) {
      if (b[j] === 0) libs.add(j);
      else if (b[j] === col && !seen.has(j)) { seen.add(j); stones.push(j); }
    }
  }
  return { stones, libs };
}

// joga em i; devolve a nova posição ou null se for proibido
export function play(p, i) {
  if (i < 0 || i >= p.b.length || p.b[i] !== 0 || i === p.ko) return null;
  const n = p.n, N = nbrs(n), me = p.turn, op = 3 - me, b = p.b.slice();
  b[i] = me;
  let taken = [];
  for (const j of N[i]) {
    if (b[j] !== op) continue;
    const g = group(b, n, j);
    if (!g.libs.size) { for (const s of g.stones) b[s] = 0; taken = taken.concat(g.stones); }
  }
  if (!taken.length && !group(b, n, i).libs.size) return null; // suicídio
  let ko = -1;
  if (taken.length === 1) {
    const g = group(b, n, i);
    if (g.stones.length === 1 && g.libs.size === 1) ko = taken[0];
  }
  const caps = p.caps.slice(); caps[me] += taken.length;
  return { n, b, turn: op, ko, caps, passes: 0, taken };
}
export const pass = p => ({ ...p, b: p.b, turn: 3 - p.turn, ko: -1, passes: p.passes + 1, taken: [] });
export const legal = (p, i) => !!play(p, i);
export function legalPoints(p) { const out = []; for (let i = 0; i < p.b.length; i++) if (p.b[i] === 0 && play(p, i)) out.push(i); return out; }

// "olho": ponto vazio cercado só pela própria cor (e diagonais quase todas suas)
export function isEye(p, i, col) {
  const n = p.n, b = p.b;
  if (b[i] !== 0) return false;
  for (const j of nbrs(n)[i]) if (b[j] !== col) return false;
  const r = (i / n) | 0, c = i % n;
  let bad = 0, edge = 0;
  for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const y = r + dr, x = c + dc;
    if (y < 0 || x < 0 || y >= n || x >= n) { edge = 1; continue; }
    if (b[y * n + x] === 3 - col) bad++;
  }
  return edge ? bad === 0 : bad <= 1;
}

// Contagem por área. dead = conjunto de pedras mortas (saem do tabuleiro e viram território do outro).
export function score(p, dead = new Set()) {
  const n = p.n, N = nbrs(n), b = p.b.map((x, i) => (dead.has(i) ? 0 : x));
  const own = Array(n * n).fill(0), seen = new Set();
  let sb = 0, sw = 0;
  for (let i = 0; i < n * n; i++) {
    if (b[i]) { own[i] = b[i]; if (b[i] === BLACK) sb++; else sw++; continue; }
    if (seen.has(i)) continue;
    const reg = [i], border = new Set(); seen.add(i);
    for (let k = 0; k < reg.length; k++) for (const j of N[reg[k]]) {
      if (b[j]) border.add(b[j]);
      else if (!seen.has(j)) { seen.add(j); reg.push(j); }
    }
    const who = border.size === 1 ? [...border][0] : 0;
    for (const j of reg) own[j] = who;
    if (who === BLACK) sb += reg.length; else if (who === WHITE) sw += reg.length;
  }
  return { b: sb, w: sw + KOMI, own };
}

// ---------- bot (Monte Carlo) ----------
function playout(p0, maxMoves) {
  let p = p0, passes = 0;
  const n = p.n;
  for (let k = 0; k < maxMoves && passes < 2; k++) {
    // tenta alguns pontos aleatórios; se não achar, passa
    let moved = null;
    const empties = [];
    for (let i = 0; i < n * n; i++) if (p.b[i] === 0) empties.push(i);
    for (let t = empties.length; t > 0 && !moved; t--) {
      const j = rnd0(t), i = empties[j];
      empties[j] = empties[t - 1];
      if (isEye(p, i, p.turn)) continue;
      moved = play(p, i);
    }
    if (moved) { p = moved; passes = 0; } else { p = pass(p); passes++; }
  }
  return p;
}
let seed = 1234567;
const rnd0 = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % k; };
// quem é dono de cada ponto no fim de uma partida aleatória
function finalOwner(p) {
  const n = p.n, N = nbrs(n), own = new Int8Array(n * n);
  for (let i = 0; i < n * n; i++) {
    if (p.b[i]) { own[i] = p.b[i]; continue; }
    let c = 0;
    for (const j of N[i]) { if (!p.b[j]) { c = -1; break; } if (!c) c = p.b[j]; else if (c !== p.b[j]) { c = -1; break; } }
    own[i] = c > 0 ? c : 0;
  }
  return own;
}
function areaOf(own, col) { let s = 0; for (const x of own) if (x === col) s++; return s; }

// Pedras provavelmente mortas: em partidas aleatórias a partir daqui, o ponto quase sempre vira do outro.
export function guessDead(p, runs = 160) {
  const n = p.n, sum = new Float32Array(n * n);
  seed = (Date.now() & 0xffff) + 99;
  for (let k = 0; k < runs; k++) {
    const own = finalOwner(playout({ ...p, passes: 0 }, n * n * 3));
    for (let i = 0; i < n * n; i++) sum[i] += own[i] === BLACK ? 1 : own[i] === WHITE ? -1 : 0;
  }
  const dead = new Set();
  for (let i = 0; i < n * n; i++) {
    if (!p.b[i] || dead.has(i)) continue;
    const g = group(p.b, n, i);
    const avg = g.stones.reduce((s, j) => s + sum[j], 0) / g.stones.length / runs;
    const mine = p.b[i] === BLACK ? avg : -avg;
    if (mine < -0.35) g.stones.forEach(j => dead.add(j));
  }
  return dead;
}

export function bestMove(p, lv = 'm') {
  const n = p.n, me = p.turn, N = nbrs(n);
  const cands = [];
  const stones = p.b.filter(Boolean).length;
  for (let i = 0; i < n * n; i++) {
    if (p.b[i] !== 0 || isEye(p, i, me)) continue;
    const q = play(p, i);
    if (!q) continue;
    const r = (i / n) | 0, c = i % n, line = Math.min(r, c, n - 1 - r, n - 1 - c);
    let prior = 0.5, pv = 4;
    if (line === 0) prior = stones < n * 2 ? 0.25 : 0.4;
    else if (line === 1 && stones < n) prior = 0.42;
    if (q.taken.length) { prior = 0.85; pv = 12; } // captura
    const g = group(q.b, n, i);
    if (g.libs.size === 1) { prior = q.taken.length ? 0.55 : 0.12; pv = 12; } // auto-atari
    else if (N[i].some(j => p.b[j] === me && group(p.b, n, j).libs.size === 1)) { prior = 0.8; pv = 10; } // salva grupo em atari
    if (N[i].some(j => p.b[j] === 3 - me && group(q.b, n, j).libs.size === 1)) prior = Math.max(prior, 0.65); // põe em atari
    cands.push({ i, q, w: prior * pv, v: pv });
  }
  if (!cands.length) return -1; // passa
  const budget = lv === 'f' ? 40 : lv === 'm' ? 320 : 900, cap = lv === 'f' ? 120 : lv === 'm' ? 3000 : 9000;
  const t0 = Date.now();
  seed = (t0 & 0xffff) + 7;
  let total = cands.reduce((s, c) => s + c.v, 0);
  const komiFor = me === WHITE ? KOMI : -KOMI;
  for (let k = 0; k < cap && Date.now() - t0 < budget; k++) {
    let best = null, bu = -1;
    const lt = Math.log(total + 1);
    for (const c of cands) { const u = c.w / c.v + 0.9 * Math.sqrt(lt / c.v); if (u > bu) { bu = u; best = c; } }
    const end = playout(best.q, n * n * 2);
    const own = finalOwner(end);
    const margin = areaOf(own, me) - areaOf(own, 3 - me) + komiFor;
    best.w += margin > 0 ? 1 : 0; best.v++; total++;
  }
  cands.sort((a, b) => b.v - a.v);
  const top = cands[0];
  // fácil: às vezes escolhe um lance razoável qualquer
  if (lv === 'f' && Math.random() < 0.35) { const ok = cands.filter(c => c.w / c.v > 0.3); if (ok.length) return ok[rnd(ok.length)].i; }
  // perdido de vez e o tabuleiro cheio? passa
  if (top.w / top.v < 0.04 && stones > n * n * 0.6) return -1;
  return top.i;
}

// ---------- partida ----------
const seatOfColor = (g, col) => (col === BLACK ? g.black : 1 - g.black);
const colName = col => (col === BLACK ? ' (pretas)' : ' (brancas)');
export function start(room, now) {
  const prev = room.g && room.g.black != null ? room.g.black : null;
  const black = prev == null ? rnd(2) : 1 - prev;
  const n = room.settings.size === 13 ? 13 : 9;
  room.g = newDuel(room, now, { black, pos: newPos(n), last: null, moves: 0, log: [], dead: [], agree: [false, false], est: null });
  fx(room, { k: 'stamp', t: 'As pretas começam!', small: true });
  next(room, now, 900);
}
function next(room, now, extra = 0) {
  const g = room.g;
  beginTurn(room, now, seatOfColor(g, g.pos.turn), extra, colName(g.pos.turn));
}
function doPlay(room, i, now) {
  const g = room.g, seat = g.turnSeat, col = g.pos.turn;
  if (i < 0) {
    g.pos = pass(g.pos);
    g.moves++;
    g.last = { i: -1, pass: true, id: g.moves, col, taken: [] };
    g.log.push(`${seatName(room, seat)} passou`);
    fx(room, { k: 'stamp', t: 'PASSOU', small: true });
    if (g.pos.passes >= 2) return toScore(room, now);
    return next(room, now);
  }
  const q = play(g.pos, i);
  if (!q) fail('Não pode jogar aí');
  g.pos = q;
  g.moves++;
  g.last = { i, pass: false, id: g.moves, col, taken: q.taken };
  g.log.push(`${col === BLACK ? '⚫' : '⚪'} ${coord(q.n, i)}${q.taken.length ? ` (+${q.taken.length})` : ''}`);
  if (g.log.length > 400) g.log.shift();
  if (q.taken.length >= 3) { fx(room, { k: 'stamp', t: `CAPTUROU ${q.taken.length}!`, small: true }); talk(room, seat, 'win', 'brag', 400, 0.6); talk(room, 1 - seat, 'lose', 'sad', 1200, 0.5); }
  next(room, now);
}
export const coord = (n, i) => 'ABCDEFGHJKLMNOPQRST'[i % n] + (n - ((i / n) | 0));

function toScore(room, now) {
  const g = room.g;
  g.phase = 'score';
  g.dead = [...guessDead(g.pos)];
  g.agree = [false, false];
  [0, 1].forEach(s => { if (room.seats[s]?.bot) g.agree[s] = true; });
  g.msg = 'Fim de jogo! Confira as pedras mortas (toque num grupo pra mudar) e confirme a contagem.';
  const t = humanTimer(room);
  g.deadline = t ? now + Math.max(60000, t) : 0;
  g.nextAt = g.deadline;
  fx(room, { k: 'stamp', t: 'CONTAGEM!' });
  checkAgree(room, now);
}
function checkAgree(room) {
  const g = room.g;
  if (!g.agree[0] || !g.agree[1]) return;
  const sc = score(g.pos, new Set(g.dead));
  const winner = sc.b > sc.w ? seatOfColor(g, BLACK) : seatOfColor(g, WHITE);
  g.final = { b: sc.b, w: sc.w };
  const diff = Math.abs(sc.b - sc.w);
  finish(room, winner, 'score', `${seatName(room, winner)} venceu por ${String(diff).replace('.', ',')} pontos`, 'FIM!');
}

export function act(room, seat, a, now) {
  const g = room.g;
  if (!g || seat < 0) fail('Você não está jogando');
  g.now = now;
  if (g.phase === 'score') {
    if (a.t === 'agree') { g.agree[seat] = true; checkAgree(room, now); return true; }
    if (a.t === 'toggle') {
      const i = +a.i;
      if (!g.pos.b[i]) fail('Toque numa pedra');
      const grp = group(g.pos.b, g.pos.n, i).stones, D = new Set(g.dead), isDead = D.has(i);
      grp.forEach(j => (isDead ? D.delete(j) : D.add(j)));
      g.dead = [...D];
      g.agree = [0, 1].map(s => !!room.seats[s]?.bot);
      return true;
    }
    if (a.t === 'resume') {
      g.phase = 'play'; g.dead = []; g.agree = [false, false]; g.pos = { ...g.pos, passes: 0 };
      g.log.push(`${seatName(room, seat)} quis continuar jogando`);
      // volta a jogar quem não pediu pra retomar
      g.pos.turn = seatOfColor(g, BLACK) === seat ? WHITE : BLACK;
      next(room, now);
      return true;
    }
    if (a.t === 'resign') return meta(room, seat, a, () => false);
    fail('Confirme a contagem ou continue jogando');
  }
  if (g.phase !== 'play') fail('A partida acabou');
  if (a.t === 'play' || a.t === 'pass') {
    if (g.turnSeat !== seat) fail('Não é a sua vez');
    doPlay(room, a.t === 'pass' ? -1 : +a.i, now);
    return true;
  }
  if (a.t === 'offer') fail('No Go não tem empate: o komi desempata');
  const r = meta(room, seat, a, () => false);
  if (r !== undefined) return r;
  fail('Jogada inválida');
}

function botPlay(room, now, lv) {
  const g = room.g;
  // se o outro passou e a contagem já é minha, passo também
  if (g.last?.pass) {
    const sc = score(g.pos, guessDead(g.pos, 60)), me = g.pos.turn;
    if ((me === BLACK ? sc.b - sc.w : sc.w - sc.b) > 0) return doPlay(room, -1, now);
  }
  const i = bestMove(g.pos, lv);
  doPlay(room, i, now);
}
export function tick(room, now) {
  const g = room.g;
  if (g && g.phase === 'score') {
    g.now = now;
    if (g.deadline && now >= g.deadline) { g.agree = [true, true]; checkAgree(room, now); return true; }
    return false;
  }
  return tickTurn(room, now, lv => botPlay(room, now, lv));
}
export function nextAt(room) {
  const g = room.g;
  if (g && g.phase === 'score') return g.deadline || null;
  return nextAtTurn(room);
}

export function view(room, me) {
  const g = room.g;
  const sc = g.phase === 'score' || g.phase === 'over' ? score(g.pos, new Set(g.dead)) : null;
  return {
    pos: { n: g.pos.n, b: g.pos.b, turn: g.pos.turn, ko: g.pos.ko, caps: g.pos.caps, passes: g.pos.passes },
    black: g.black, turn: g.turnSeat, last: g.last, log: g.log.slice(-150), moves: g.moves, phase: g.phase, result: g.result,
    winner: g.winner, draw: g.draw, ranking: g.ranking, dead: g.dead, agree: g.agree, komi: KOMI,
    score: sc ? { b: sc.b, w: sc.w, own: sc.own } : null,
    can: { play: me >= 0 && g.phase === 'play' && g.turnSeat === me, score: me >= 0 && g.phase === 'score' },
    msg: g.msg, deadline: g.deadline, fx: g.fx,
  };
}
