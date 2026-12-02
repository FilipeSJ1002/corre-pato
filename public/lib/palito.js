// Palito Fúria — briga de bonecos de palito. Cada um joga a sua corrida no próprio aparelho
// (o jogo roda inteiro no navegador de quem joga) e a sala vira um desafio de pontos:
// todo mundo tem as mesmas tentativas e vale a melhor. Os bots correm "de mentirinha":
// a corrida deles é simulada com as mesmas contas de pontos do jogo.
import { isAuto, isBot, seatName, fail } from './util.js';
import { say as castSay } from './cast.js';

export const info = { id: 'palito', title: 'Palito Fúria', minPlayers: 1 };
export const defaults = { size: 4, tries: 2 };
const SIZES = [2, 4, 6, 8];
export const seatCount = s => (SIZES.includes(+s.size) ? +s.size : 4);
export const normSettings = s => ({ size: SIZES.includes(+s.size) ? +s.size : 4, tries: [1, 2, 3].includes(+s.tries) ? +s.tries : 2 });
export const botNames = [['Bia Fichinha', 1.05, 'bia'], ['Zé Blefe', 0.95, 'ze'], ['Tio do Pavê', 0.8, 'pave'], ['Juju Boleira', 0.9, 'juju'], ['Doutor Lima', 0.7, 'lima'], ['Tia Ruth', 0.85, 'ruth'], ['Seu Ademar', 0.6, 'ademar'], ['Dona Neide', 0.65, 'neide']];

export const FINAL = 7, BOSS = 8; // onda 8 = luta com o chefe
const IDLE_MS = 150000; // online: parado entre tentativas por mais que isso desiste das que sobram
const MAX_SCORE = 5e6;
const players = room => room.seats.map((s, i) => (s ? i : -1)).filter(i => i >= 0);
const int = (x, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+x || 0)));

function fx(room, ev) { const g = room.g; g.fx.push({ id: ++g.fxId, at: g.now, ...ev }); if (g.fx.length > 30) g.fx.splice(0, g.fx.length - 30); }
function talk(room, seat, kind, mood = 'normal', chance = 1) {
  const s = room.seats[seat];
  if (!s || !s.bot || Math.random() > chance) return;
  fx(room, { k: 'say', s: seat, t: castSay(s.ch, kind), mood });
}

export function start(room, now) {
  const g = room.g = { now, tries: room.settings.tries || 2, p: room.seats.map(() => null), ranking: null, winner: null, fx: [], fxId: 0, msg: 'Valendo! Cada um joga no seu aparelho.' };
  for (const i of players(room)) {
    g.p[i] = { runs: [], cur: null, best: 0, done: false, idle: now };
    if (isBot(room, i)) g.p[i].wake = now + 1500 + Math.random() * 3000;
  }
}

// ---------- corrida simulada dos bots ----------
// Mesmas contas do jogo: cada boneco dá vida×10×multiplicador em pancadas e +100×mult no nocaute;
// a vida dos inimigos cresce 3% a cada nocaute (até o triplo). Missão cumprida: +500.
const HP = { grunt: 30, quick: 18, brute: 95 };
function waveFoes(w) {
  const c = Math.min(8, w + 1), n = c + 4 + Math.floor(w * 1.5), out = [];
  for (let i = 0; i < n; i++) out.push(w >= 3 && i % 4 === 3 ? 'brute' : (w >= 2 && i % 3 === 1 ? 'quick' : 'grunt'));
  if (w % 5 === 0) out.push('brute');
  return out;
}
const DIE = [0, 0.17, 0.22, 0.27, 0.31, 0.34, 0.38, 0.45, 0.6]; // chance de cair em cada onda (habilidade 1)
export function simRun(skill = 1) {
  let t = 2000, score = 0, kills = 0, combo = 0, best = 0;
  const steps = [];
  const push = (wave) => { const l = steps[steps.length - 1]; if (l && t - l.t < 2500) Object.assign(l, { t, score, wave, kills, combo: best }); else steps.push({ t, score, wave, kills, combo: best }); };
  for (let w = 1; w <= BOSS; w++) {
    const dies = Math.random() < Math.min(0.92, DIE[w] / skill);
    if (w === BOSS) {
      const hit = dies ? 0.2 + Math.random() * 0.7 : 1, m = 1.2 + 0.35 * skill;
      score += Math.round(650 * hit * 10 * m); t += (40 + Math.random() * 50) * 1000 * hit; combo = Math.round(6 + 10 * skill * Math.random()); best = Math.max(best, combo);
      if (!dies) kills++;
      push(w);
      return { steps, dur: t + 1500, final: { score, wave: w, kills, combo: best, won: !dies } };
    }
    const foes = waveFoes(w), stopAt = dies ? Math.floor(Math.random() * foes.length) : foes.length;
    for (let k = 0; k < stopAt; k++) {
      const hp = HP[foes[k]] * Math.min(3, 1 + kills * 0.03);
      combo = Math.random() < 0.25 ? 0 : combo + Math.round(1 + Math.random() * 3 * skill);
      best = Math.max(best, combo);
      const m = Math.min(4, 1 + Math.floor(combo / 5) * 0.5);
      score += Math.round(hp * 10 * m * (1 + Math.random() * 0.15)) + Math.round(100 * m);
      kills++; t += (1800 + Math.random() * 2200) / Math.sqrt(skill);
      push(w);
    }
    if (dies) { t += 1600; push(w); return { steps, dur: t, final: { score, wave: w, kills, combo: best, won: false } }; }
    if (Math.random() < 0.35 + 0.25 * skill) score += 500;
    t += 2600;
  }
  return null; // não chega aqui
}

function botGo(room, i, now) {
  const P = room.g.p[i], skill = (room.seats[i].agg || 1) * (0.8 + Math.random() * 0.45);
  P.plan = simRun(skill); P.step = 0;
  P.cur = { score: 0, wave: 1, kills: 0, combo: 0, at: now };
  P.wake = 0;
}
function endRun(room, i, res, now) {
  const g = room.g, P = g.p[i];
  const r = { score: int(res.score, 0, MAX_SCORE), wave: int(res.wave, 1, BOSS), kills: int(res.kills, 0, 9999), combo: int(res.combo, 0, 9999), won: !!res.won };
  const record = r.score > P.best;
  P.runs.push(r); P.best = Math.max(P.best, r.score); P.cur = null; P.plan = null; P.idle = now;
  if (P.runs.length >= g.tries) P.done = true;
  else if (isBot(room, i)) P.wake = now + 5000 + Math.random() * 5000;
  fx(room, { k: 'end', s: i, score: r.score, won: r.won, record });
  if (r.won) talk(room, i, 'win', 'brag');
  else if (Math.random() < 0.5) talk(room, i, record ? 'win' : 'lose', record ? 'brag' : 'sad');
  g.msg = `${seatName(room, i)} ${r.won ? 'derrotou o Lâmina' : r.wave === BOSS ? 'caiu pro Lâmina' : `caiu na onda ${r.wave}`} com ${r.score.toLocaleString('pt-BR')} pontos`;
}
function stepBot(room, i, now) {
  const P = room.g.p[i];
  if (!P.cur) return false;
  if (!P.plan) { endRun(room, i, P.cur, now); return true; } // era gente e saiu no meio da corrida: vale o que tinha
  const el = now - P.cur.at, st = P.plan.steps;
  let changed = false;
  while (P.step < st.length && st[P.step].t <= el) { const s = st[P.step++]; Object.assign(P.cur, { score: s.score, wave: s.wave, kills: s.kills, combo: s.combo }); changed = true; }
  if (el >= P.plan.dur) { endRun(room, i, P.plan.final, now); return true; }
  return changed;
}
// quando não sobra gente de verdade jogando, os bots terminam tudo na hora (ninguém espera bot)
function fastForward(room, now) {
  const g = room.g;
  for (const i of players(room)) {
    const P = g.p[i];
    if (!P || P.done || !isBot(room, i)) continue;
    while (!P.done) { if (!P.cur) botGo(room, i, now); endRun(room, i, P.plan ? P.plan.final : P.cur, now); }
  }
}

function checkEnd(room, now) {
  const g = room.g, ps = players(room).filter(i => g.p[i]);
  const people = ps.filter(i => !isBot(room, i));
  if (people.every(i => g.p[i].done)) fastForward(room, now); // sem gente jogando (ou só bots na mesa): resolve na hora
  if (!ps.every(i => g.p[i].done)) return false;
  g.ranking = ps.slice().sort((a, b) => g.p[b].best - g.p[a].best || Math.max(...g.p[b].runs.map(r => r.wave)) - Math.max(...g.p[a].runs.map(r => r.wave)));
  g.winner = g.ranking[0];
  g.msg = `${seatName(room, g.winner)} fez ${g.p[g.winner].best.toLocaleString('pt-BR')} pontos e ganhou!`;
  fx(room, { k: 'sfx', s: 'fanfare' });
  talk(room, g.winner, 'win', 'brag');
  room.status = 'ended';
  return true;
}

export function act(room, seat, a, now) {
  const g = room.g;
  if (!g || seat < 0 || !g.p[seat]) fail('Você não está jogando');
  if (room.status !== 'playing') fail('A partida acabou');
  g.now = now;
  const P = g.p[seat];
  if (a.t === 'go') {
    if (P.done) fail('Suas tentativas acabaram');
    if (P.cur) return false;
    P.cur = { score: 0, wave: 1, kills: 0, combo: 0, at: now };
    fx(room, { k: 'go', s: seat });
    return true;
  }
  if (a.t === 'live') {
    if (!P.cur) return false;
    const c = P.cur, score = int(a.score, 0, MAX_SCORE), wave = int(a.wave, 1, BOSS), kills = int(a.kills, 0, 9999), combo = int(a.combo, 0, 9999);
    if (score === c.score && wave === c.wave && kills === c.kills && combo === c.combo) return false;
    Object.assign(c, { score: Math.max(c.score, score), wave: Math.max(c.wave, wave), kills: Math.max(c.kills, kills), combo: Math.max(c.combo, combo) });
    return true;
  }
  if (a.t === 'end') {
    if (!P.cur) fail('Nenhuma tentativa em andamento');
    endRun(room, seat, a, now);
    checkEnd(room, now);
    return true;
  }
  if (a.t === 'quit') { // desistir das tentativas que sobram
    if (P.done) return false;
    if (P.cur) endRun(room, seat, P.cur, now);
    P.done = true;
    checkEnd(room, now);
    return true;
  }
  fail('Jogada inválida');
}

export function tick(room, now) {
  const g = room.g;
  if (!g || room.status !== 'playing') return false;
  g.now = now;
  let changed = false;
  for (const i of players(room)) {
    const P = g.p[i];
    if (!P || P.done) continue;
    if (isBot(room, i)) {
      if (!P.cur && P.wake && now >= P.wake) { botGo(room, i, now); changed = true; }
      if (stepBot(room, i, now)) changed = true;
      continue;
    }
    // gente que sumiu (ou ficou parada demais entre tentativas) não trava a sala
    const gone = isAuto(room, i, now);
    if (gone || (!room.offline && !P.cur && now - P.idle > IDLE_MS)) {
      if (P.cur) endRun(room, i, P.cur, now);
      P.done = true; changed = true;
    }
  }
  if (checkEnd(room, now)) return true;
  return changed;
}

export function nextAt(room) {
  const g = room.g;
  if (!g || room.status !== 'playing') return null;
  let t = Infinity;
  for (const i of players(room)) {
    const P = g.p[i];
    if (!P || P.done) continue;
    if (isBot(room, i)) {
      if (!P.cur) { if (P.wake) t = Math.min(t, P.wake); continue; }
      if (!P.plan) { t = Math.min(t, P.cur.at); continue; }
      const st = P.plan.steps[P.step];
      t = Math.min(t, P.cur.at + (st ? st.t : P.plan.dur));
    } else if (!room.offline) {
      const pl = room.players[room.seats[i].pid];
      if (pl && !pl.afk) t = Math.min(t, pl.lastSeen + 40050);
      if (!P.cur) t = Math.min(t, P.idle + IDLE_MS + 50);
    }
  }
  return Number.isFinite(t) ? t : null;
}

export function view(room, me) {
  const g = room.g;
  return {
    tries: g.tries, msg: g.msg, ranking: g.ranking, winner: g.winner, fx: g.fx,
    p: g.p.map(P => P && { best: P.best, used: P.runs.length, done: P.done, last: P.runs[P.runs.length - 1] || null, cur: P.cur && { score: P.cur.score, wave: P.cur.wave, kills: P.cur.kills, combo: P.cur.combo } }),
    mine: me >= 0 && g.p[me] ? { runs: g.p[me].runs, playing: !!g.p[me].cur } : null,
  };
}
