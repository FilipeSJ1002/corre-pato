// Peças comuns dos jogos de tabuleiro 1 contra 1 (xadrez, damas, Go): vez, relógio, bot no lugar
// de quem sumiu, proposta de empate, desistência e fim de partida. Tudo roda no anfitrião.
import { isAuto, seatName, strike, humanTimer, humanDueAt, fail } from './util.js';
import { say as castSay } from './cast.js';

export const rnd = n => { const a = new Uint32Array(1); globalThis.crypto.getRandomValues(a); return a[0] % n; };

export function newDuel(room, now, extra = {}) {
  return {
    now, phase: 'play', turnSeat: 0, offer: null, offers: [0, 0], result: null, winner: null, ranking: null, draw: false,
    msg: '', fx: [], fxId: 0, nextAt: 0, deadline: 0, turnAt: 0, autoTurn: false, ...extra,
  };
}
export function fx(room, ev, delay = 0) {
  const g = room.g;
  g.fx.push({ id: ++g.fxId, at: g.now + delay, ...ev });
  if (g.fx.length > 30) g.fx.splice(0, g.fx.length - 30);
}
export function talk(room, seat, kind, mood, delay = 0, chance = 1) {
  const s = room.seats[seat];
  if (!s || !s.bot || Math.random() > chance) return;
  fx(room, { k: 'say', s: seat, t: castSay(s.ch, kind), mood }, delay);
}

export function beginTurn(room, now, seat, extra = 0, label = '') {
  const g = room.g;
  g.turnSeat = seat; g.turnAt = now + extra;
  g.autoTurn = isAuto(room, seat, now);
  g.msg = `Vez de ${seatName(room, seat)}${label}`;
  if (g.autoTurn) { g.deadline = 0; g.nextAt = now + extra + 500 + rnd(700); }
  else { const t = humanTimer(room); g.deadline = t ? now + extra + t : 0; g.nextAt = g.deadline; }
}

// winner = lugar vencedor ou null para empate
export function finish(room, winner, why, text, stampText) {
  const g = room.g;
  g.phase = 'over'; g.deadline = 0; g.nextAt = 0; g.offer = null;
  g.result = why; g.msg = text;
  if (winner == null) { g.draw = true; g.ranking = null; g.winner = null; }
  else { g.winner = winner; g.ranking = [winner, 1 - winner]; talk(room, winner, 'win', 'brag', 600); talk(room, 1 - winner, 'lose', 'sad', 1500); }
  if (stampText) fx(room, { k: 'stamp', t: stampText });
  room.status = 'ended';
}

// Desistir, propor/aceitar/recusar empate. Devolve undefined se a ação não for dessas.
// botAccepts(botSeat) → o bot topa o empate?
export function meta(room, seat, a, botAccepts) {
  const g = room.g;
  if (a.t === 'resign') { finish(room, 1 - seat, 'resign', `${seatName(room, seat)} desistiu`, 'DESISTIU!'); return true; }
  if (a.t === 'offer') {
    if (g.offer === 1 - seat) { finish(room, null, 'agree', 'Empate combinado', 'EMPATE!'); return true; }
    if (g.offer === seat) return false;
    if (g.offers[seat] >= 3) fail('Chega de propor empate nesta partida');
    g.offers[seat]++;
    g.offer = seat;
    fx(room, { k: 'stamp', t: 'Propôs empate', small: true });
    const opp = 1 - seat;
    if (room.seats[opp]?.bot) {
      if (botAccepts(opp)) finish(room, null, 'agree', 'Empate combinado', 'EMPATE!');
      else { g.offer = null; fx(room, { k: 'say', s: opp, t: ['Empate? Nem pensar!', 'Tá com medo, é?', 'Joga aí, que eu tô bem.'][rnd(3)], mood: 'mock' }, 500); }
    }
    return true;
  }
  if (a.t === 'accept') { if (g.offer !== 1 - seat) fail('Ninguém propôs empate'); finish(room, null, 'agree', 'Empate combinado', 'EMPATE!'); return true; }
  if (a.t === 'decline') { if (g.offer !== 1 - seat) return false; g.offer = null; return true; }
  return undefined;
}

// Relógio da vez: bot joga na hora dele, ausente vira bot fraco, tempo estourado conta falta.
export function tickTurn(room, now, botPlay) {
  const g = room.g;
  if (!g || g.phase !== 'play') return false;
  g.now = now;
  const seat = g.turnSeat;
  if (g.autoTurn) { if (now >= g.nextAt) { botPlay(room.seats[seat]?.bot ? room.settings.lv || 'm' : 'f'); return true; } return false; }
  if (isAuto(room, seat, now)) { if (now >= g.turnAt + 600) { botPlay('f'); return true; } return false; }
  if (g.deadline && now >= g.deadline) { strike(room, seat); botPlay('f'); return true; }
  return false;
}
export function nextAtTurn(room) {
  const g = room.g;
  if (!g || g.phase !== 'play') return null;
  let t = g.nextAt || null;
  if (!g.autoTurn) t = Math.min(g.deadline || Infinity, humanDueAt(room, g.turnSeat, 0));
  return Number.isFinite(t) && t ? t : null;
}
