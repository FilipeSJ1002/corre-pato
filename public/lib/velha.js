// Jogo da Velha 3D — portado do jogo do colega. Série de partidas (quem começa alterna a cada rodada),
// bot com os três níveis dele (fácil, médio e o difícil que não perde nunca).
import { fail, seatName } from './util.js';
import { rnd, newDuel, fx, talk, beginTurn, finish, meta, tickTurn, nextAtTurn } from './duelcore.js';

export const info = { id: 'velha', title: 'Jogo da Velha 3D', minPlayers: 2, fullTable: true };
export const defaults = { lv: 'm', wins: 2, timer: 20 };
export const seatCount = () => 2;
export const normSettings = s => ({ lv: ['f', 'm', 'd'].includes(s.lv) ? s.lv : 'm', wins: [1, 2, 3].includes(+s.wins) ? +s.wins : 2 });
export const botNames = [['Juju Boleira', 1, 'juju'], ['Tio do Pavê', 1, 'pave'], ['Bia Fichinha', 1, 'bia']];
export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

export function winner(b) {
  for (const l of LINES) { const [a, c, d] = l; if (b[a] && b[a] === b[c] && b[a] === b[d]) return { p: b[a], l }; }
  return b.every(Boolean) ? { p: 'D' } : null;
}
// minimax do ponto de vista de `me`
function minimax(b, p, me, depth) {
  const w = winner(b);
  if (w) return w.p === 'D' ? 0 : w.p === me ? 10 - depth : depth - 10;
  let best = p === me ? -99 : 99;
  for (let i = 0; i < 9; i++) if (!b[i]) {
    b[i] = p; const v = minimax(b, p === 'X' ? 'O' : 'X', me, depth + 1); b[i] = null;
    best = p === me ? Math.max(best, v) : Math.min(best, v);
  }
  return best;
}
function perfect(b, me) {
  let best = -99, moves = [];
  for (let i = 0; i < 9; i++) if (!b[i]) {
    b[i] = me; const v = minimax(b, me === 'X' ? 'O' : 'X', me, 1); b[i] = null;
    if (v > best) { best = v; moves = [i]; } else if (v === best) moves.push(i);
  }
  return moves[rnd(moves.length)];
}
function findWin(b, p) { for (let i = 0; i < 9; i++) if (!b[i]) { b[i] = p; const w = winner(b); b[i] = null; if (w && w.p === p) return i; } return -1; }
export function botMove(b0, me, lv) {
  const b = b0.slice(), op = me === 'X' ? 'O' : 'X';
  const free = b.map((v, i) => (v ? -1 : i)).filter(i => i >= 0), any = () => free[rnd(free.length)];
  if (lv === 'd') return perfect(b, me);
  if (lv === 'm') {
    let m = findWin(b, me); if (m >= 0) return m;
    m = findWin(b, op); if (m >= 0 && Math.random() < 0.85) return m;
    return Math.random() < 0.5 ? perfect(b, me) : any();
  }
  const m = findWin(b, me); if (m >= 0 && Math.random() < 0.5) return m;
  return any();
}

const seatOf = (g, mark) => (mark === 'X' ? g.xSeat : 1 - g.xSeat);
export function start(room, now) {
  const prev = room.g && room.g.xSeat != null ? room.g.xSeat : null;
  const xSeat = prev == null ? rnd(2) : 1 - prev;
  // rid nunca se repete na mesma sala (nem na revanche), pra tela saber quando limpar o tabuleiro
  const rid = ((room.g && room.g.rid) || 0) + 1;
  room.g = newDuel(room, now, { xSeat, b: Array(9).fill(null), mark: 'X', starter: 'X', score: [0, 0], draws: 0, round: 1, rid, roundEnd: null, history: [] });
  fx(room, { k: 'stamp', t: 'Rodada 1', small: true });
  next(room, now, 900);
}
function next(room, now, extra = 0) {
  const g = room.g;
  beginTurn(room, now, seatOf(g, g.mark), extra, ` (${g.mark})`);
}
function play(room, i, now) {
  const g = room.g, seat = seatOf(g, g.mark);
  g.b[i] = g.mark;
  const w = winner(g.b);
  if (!w) { g.mark = g.mark === 'X' ? 'O' : 'X'; return next(room, now); }
  // fim da rodada
  const ws = w.p === 'D' ? null : seat;
  g.roundEnd = { rid: g.rid, w: ws, mark: w.p === 'D' ? null : w.p, line: w.l || null };
  g.history.push(ws == null ? 'velha' : seatName(room, ws));
  if (ws == null) { g.draws++; g.msg = 'Deu velha!'; fx(room, { k: 'stamp', t: 'DEU VELHA!', small: true }); }
  else {
    g.score[ws]++; g.msg = `${seatName(room, ws)} fez a linha!`;
    talk(room, ws, 'win', 'brag', 500, 0.7); talk(room, 1 - ws, 'lose', 'sad', 1300, 0.5);
  }
  g.phase = 'gap'; g.deadline = 0; g.nextAt = now + 2600;
}
function endOrNext(room, now) {
  const g = room.g, need = room.settings.wins || 2, cap = need * 2 + 3;
  const done = g.score[0] >= need || g.score[1] >= need || g.round >= cap;
  if (done) {
    if (g.score[0] === g.score[1]) return finish(room, null, 'tie', `Empate na série: ${g.score[0]} a ${g.score[1]}`, 'EMPATE!');
    const w = g.score[0] > g.score[1] ? 0 : 1;
    return finish(room, w, 'series', `${seatName(room, w)} venceu a série por ${g.score[w]} a ${g.score[1 - w]}`, 'CAMPEÃO!');
  }
  g.round++; g.rid++;
  g.b = Array(9).fill(null);
  g.starter = g.starter === 'X' ? 'O' : 'X';
  g.mark = g.starter;
  g.phase = 'play';
  fx(room, { k: 'stamp', t: `Rodada ${g.round}`, small: true });
  next(room, now, 1100);
}
function botPlay(room, now, lv) { const g = room.g; play(room, botMove(g.b, g.mark, lv), now); }

export function act(room, seat, a, now) {
  const g = room.g;
  if (!g || seat < 0) fail('Você não está jogando');
  g.now = now;
  if (a.t === 'resign') { if (g.phase === 'over') fail('A partida acabou'); return meta(room, seat, a, () => false); }
  if (g.phase !== 'play') fail('Espera a próxima rodada');
  if (a.t === 'play') {
    if (seatOf(g, g.mark) !== seat) fail('Não é a sua vez');
    const i = +a.i;
    if (!(i >= 0 && i < 9) || g.b[i]) fail('Casa ocupada');
    play(room, i, now);
    return true;
  }
  fail('Jogada inválida');
}
export function tick(room, now) {
  const g = room.g;
  if (g && g.phase === 'gap') { g.now = now; if (now >= g.nextAt) { endOrNext(room, now); return true; } return false; }
  return tickTurn(room, now, lv => botPlay(room, now, lv));
}
export function nextAt(room) { const g = room.g; return g && g.phase === 'gap' ? g.nextAt : nextAtTurn(room); }

export function view(room, me) {
  const g = room.g;
  return {
    b: g.b, xSeat: g.xSeat, mark: g.mark, turn: g.phase === 'play' ? seatOf(g, g.mark) : -1, score: g.score, draws: g.draws, round: g.round, rid: g.rid,
    roundEnd: g.roundEnd, history: g.history, phase: g.phase, result: g.result, winner: g.winner, draw: g.draw, ranking: g.ranking,
    need: room.settings.wins || 2,
    can: { play: me >= 0 && g.phase === 'play' && seatOf(g, g.mark) === me },
    msg: g.msg, deadline: g.deadline, fx: g.fx,
  };
}
