// Pescaria — inspirada no laguinho de brinquedo que gira com peixinhos abrindo e fechando a boca.
// Todo mundo pesca ao mesmo tempo: toque num peixe e o anzol desce; se a boca estiver aberta quando
// o anzol chegar, o peixe é seu. Peixe dourado vale 3, mas abre a boca rapidinho. Peixe pescado
// volta pro lago depois de uns segundos. Acabou o tempo, quem tiver mais pontos ganha.
// O lago é determinístico: cada tela calcula onde está cada peixe a partir do relógio do anfitrião.
// Quem decide se pescou é só o anfitrião, na hora em que o anzol chega.
import { isAuto, seatName, fail } from './util.js';
import { say as castSay } from './cast.js';

const rnd = n => { const a = new Uint32Array(1); globalThis.crypto.getRandomValues(a); return a[0] % n; };
const rf = (a, b) => a + (rnd(1e6) / 1e6) * (b - a);
const clamp = (v, a, b, d) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, Math.round(+v))) : d);

// Dois anéis girando em sentidos contrários (raio em fração do lago, w em rad/s).
export const RINGS = [{ r: 0.76, n: 10, w: 0.3 }, { r: 0.42, n: 6, w: -0.46 }];
export const SLOTS = RINGS.reduce((s, r) => s + r.n, 0);
export const DROP = 380;          // tempo do anzol descer até a boca
export const READY = 3000;        // contagem antes de valer
export const LAG = 700;           // quanto atraso de rede aceitamos no toque
export const GOLD_PTS = 3;
const COOL_HIT = 650, COOL_MISS = 1100; // depois do anzol chegar, quanto falta pra lançar de novo
const RESPAWN = [2400, 4000];
const BOT = { f: { sd: 260, think: [1700, 2900], gold: 0.4 }, m: { sd: 140, think: [850, 1700], gold: 0.65 }, d: { sd: 75, think: [550, 1150], gold: 0.9 } };

export const info = { id: 'pescaria', title: 'Pescaria', minPlayers: 2, fullTable: true };
export const defaults = { size: 4, time: 60, lv: 'm', timer: 0 };
export const seatCount = s => clamp(s.size, 2, 6, 4);
export const normSettings = s => ({ size: clamp(s.size, 2, 6, 4), time: [60, 90, 120].includes(+s.time) ? +s.time : 60, lv: ['f', 'm', 'd'].includes(s.lv) ? s.lv : 'm' });
export const botNames = [['Seu Ademar', 1, 'ademar'], ['Dona Neide', 1, 'neide'], ['Quinzinho', 1, 'quinzinho'], ['Juju Boleira', 1, 'juju'], ['Doutor Lima', 1, 'lima'], ['Zé Blefe', 1, 'ze']];

// ---- o lago (mesmas contas nas telas) ----
export const ringOf = f => (f < RINGS[0].n ? 0 : 1);
export function angleAt(fish, t0, t) { return fish.a + RINGS[fish.r].w * (t - t0) / 1000; }
export function mouthPhase(fish, t0, t) { const x = ((t - t0) / fish.per + fish.ph) % 1; return x < 0 ? x + 1 : x; }
// abertura da boca de 0 a 1 (abre e fecha numa curvinha durante a fração `open` do ciclo)
export function mouthAt(fish, t0, t) { const x = mouthPhase(fish, t0, t); return x < fish.open ? Math.sin(Math.PI * x / fish.open) : 0; }
export const CATCH = 0.25; // boca pelo menos um quarto aberta pega o anzol
export const bites = (fish, t0, t) => mouthAt(fish, t0, t) >= CATCH;

function newFish(g, f, now, gold) {
  const r = ringOf(f), k = r === 0 ? f : f - RINGS[0].n, R = RINGS[r];
  const old = g.fish[f];
  const kind = gold ? 'g' : 'n';
  return {
    r, a: (k / R.n) * Math.PI * 2 + (r ? Math.PI / R.n : 0),
    per: kind === 'g' ? rf(1500, 2100) : rf(2000, 3200), ph: rf(0, 1), open: kind === 'g' ? 0.27 : 0.42,
    kind, by: -1, at: 0, back: 0, gen: (old?.gen || 0) + 1, born: now, c: rnd(6),
  };
}
const goldCount = g => g.fish.filter(x => x.by < 0 && x.kind === 'g').length;

function fx(room, ev, delay = 0) { const g = room.g; g.fx.push({ id: ++g.fxId, at: g.now + delay, ...ev }); if (g.fx.length > 30) g.fx.splice(0, g.fx.length - 30); }
function talk(room, seat, kind, mood, delay = 0, chance = 1) {
  const s = room.seats[seat];
  if (!s || !s.bot || Math.random() > chance) return;
  fx(room, { k: 'say', s: seat, t: castSay(s.ch, kind), mood }, delay);
}

export function start(room, now) {
  const n = room.seats.length, time = normSettings(room.settings).time;
  const t0 = now + READY;
  const g = room.g = {
    now, phase: 'ready', t0, endAt: t0 + time * 1000, time,
    fish: [], pts: Array(n).fill(0), gold: Array(n).fill(0), fishN: Array(n).fill(0), casts: Array(n).fill(0),
    hooks: [], cd: Array(n).fill(0), botAt: Array(n).fill(0), plan: Array(n).fill(null), hid: 0, lastCatch: null, ten: false,
    winner: null, ranking: null, draw: false, msg: 'Preparem as varas…', fx: [], fxId: 0, nextAt: 0,
  };
  const golds = new Set([rnd(RINGS[0].n), RINGS[0].n + rnd(RINGS[1].n)]);
  for (let f = 0; f < SLOTS; f++) g.fish.push(newFish(g, f, now, golds.has(f)));
  room.seats.forEach((_, s) => { g.botAt[s] = t0 + rf(300, 1400); });
  fx(room, { k: 'count', t: t0 });
  g.nextAt = t0;
}

// Lança o anzol no peixe f no instante `at` (relógio do anfitrião).
function cast(room, seat, f, at, now) {
  const g = room.g, fish = g.fish[f];
  const L = at + DROP;
  g.casts[seat]++;
  g.cd[seat] = L + COOL_HIT;
  g.hooks.push({ id: ++g.hid, s: seat, f, gen: fish.gen, at, L });
  fx(room, { k: 'cast', s: seat, f, L });
  g.nextAt = Math.min(g.nextAt || L, L);
}

function resolve(room, h) {
  const g = room.g, fish = g.fish[h.f];
  const ok = fish.gen === h.gen && fish.by < 0 && bites(fish, g.t0, h.L);
  if (ok) {
    const val = fish.kind === 'g' ? GOLD_PTS : 1;
    fish.by = h.s; fish.at = h.L; fish.back = h.L + rf(RESPAWN[0], RESPAWN[1]);
    g.pts[h.s] += val; g.fishN[h.s]++; if (fish.kind === 'g') g.gold[h.s]++;
    g.lastCatch = { s: h.s, f: h.f, gen: fish.gen, kind: fish.kind, id: h.id };
    fx(room, { k: 'catch', s: h.s, f: h.f, gen: fish.gen, kind: fish.kind, v: val });
    if (fish.kind === 'g') talk(room, h.s, 'gold', 'brag', 500, 0.7);
    else talk(room, h.s, 'fish', 'happy', 400, 0.12);
  } else {
    g.cd[h.s] = h.L + COOL_MISS;
    fx(room, { k: 'miss', s: h.s, f: h.f });
    if (fish.gen === h.gen && fish.by >= 0 && fish.by !== h.s) talk(room, h.s, 'popped', 'sad', 300, 0.3);
  }
}

function finish(room) {
  const g = room.g, n = room.seats.length;
  const order = [...Array(n).keys()].sort((a, b) => g.pts[b] - g.pts[a] || g.gold[b] - g.gold[a] || g.casts[a] - g.casts[b] || a - b);
  const same = (a, b) => g.pts[a] === g.pts[b] && g.gold[a] === g.gold[b] && g.casts[a] === g.casts[b];
  g.phase = 'over'; g.ranking = order; g.nextAt = 0; g.hooks = [];
  if (n > 1 && same(order[0], order[1])) {
    g.draw = true; g.winner = null;
    g.msg = `Empate com ${g.pts[order[0]]} ponto${g.pts[order[0]] === 1 ? '' : 's'}!`;
    fx(room, { k: 'stamp', t: 'EMPATE!' });
  } else {
    g.winner = order[0];
    g.msg = `${seatName(room, order[0])} foi quem mais pescou!`;
    fx(room, { k: 'stamp', t: 'Fim da pesca!' });
    talk(room, order[0], 'win', 'brag', 900);
  }
  room.status = 'ended';
}

// ---- bots: escolhem um peixe e lançam pra o anzol chegar no meio da boca aberta ----
function botPlan(room, s, now) {
  const g = room.g, P = BOT[room.settings.lv] || BOT.m;
  const taken = new Set(g.hooks.map(h => h.f).concat(g.plan.filter(Boolean).map(p => p.f)));
  let best = null;
  for (let f = 0; f < SLOTS; f++) {
    const fish = g.fish[f];
    if (fish.by >= 0 || taken.has(f)) continue;
    // próximo meio de janela que ainda dá tempo de mirar
    const mid = fish.open / 2;
    const k0 = Math.ceil(((now + DROP + 120 - g.t0) / fish.per) - mid + fish.ph - 1e-9);
    // tempo absoluto em que a fase vale `mid` no ciclo k: (t - t0)/per + ph = k + mid
    let tMid = g.t0 + (k0 - fish.ph + mid) * fish.per;
    while (tMid < now + DROP + 120) tMid += fish.per;
    const wait = tMid - now, val = fish.kind === 'g' ? GOLD_PTS * P.gold + (1 - P.gold) : 1;
    const score = val / (wait + 600) * (0.85 + Math.random() * 0.3);
    if (!best || score > best.score) best = { f, gen: fish.gen, tMid, score };
  }
  if (!best) return null;
  const noise = (Math.random() + Math.random() + Math.random() - 1.5) * 2 * P.sd;
  return { f: best.f, gen: best.gen, at: Math.max(now, best.tMid - DROP + noise) };
}

function botStep(room, s, now) {
  const g = room.g, P = BOT[room.settings.lv] || BOT.m;
  const p = g.plan[s];
  if (p) {
    g.plan[s] = null;
    const fish = g.fish[p.f];
    if (fish.gen === p.gen && fish.by < 0 && now >= g.cd[s]) { cast(room, s, p.f, now, now); g.botAt[s] = g.cd[s] + rf(P.think[0], P.think[1]) * 0.6; return; }
  }
  if (now < g.cd[s]) { g.botAt[s] = g.cd[s] + 50; return; }
  const np = botPlan(room, s, now);
  if (!np) { g.botAt[s] = now + 500; return; }
  g.plan[s] = np; g.botAt[s] = np.at;
}

const lazy = (room, s, now) => isAuto(room, s, now);

export function tick(room, now) {
  const g = room.g;
  if (!g || g.phase === 'over') return false;
  g.now = now;
  let changed = false;
  if (g.phase === 'ready' && now >= g.t0) { g.phase = 'play'; g.msg = 'Pesca!'; fx(room, { k: 'stamp', t: 'Pesca!' }); changed = true; }
  // anzóis que já chegaram, na ordem em que chegaram
  if (g.hooks.length) {
    g.hooks.sort((a, b) => a.L - b.L || a.id - b.id);
    while (g.hooks.length && g.hooks[0].L <= now) { resolve(room, g.hooks.shift()); changed = true; }
  }
  if (g.phase === 'play') {
    // peixes voltando pro lago (nos últimos 10 s vem mais dourado)
    const late = g.endAt - now < 10000;
    if (late && !g.ten) { g.ten = true; fx(room, { k: 'stamp', t: 'Últimos 10 segundos!', small: 1 }); changed = true; }
    g.fish.forEach((fish, f) => {
      if (fish.by >= 0 && now >= fish.back) {
        const gold = goldCount(g) < (late ? 4 : 2) && Math.random() < (late ? 0.45 : 0.16);
        g.fish[f] = newFish(g, f, now, gold); changed = true;
      }
    });
    if (now >= g.endAt) {
      // quem lançou antes da buzina ainda vê o anzol chegar
      if (!g.hooks.length) { finish(room); return true; }
    } else {
      room.seats.forEach((_, s) => { if (lazy(room, s, now) && now >= g.botAt[s]) { botStep(room, s, now); changed = true; } });
    }
  }
  schedule(room, now);
  return changed;
}

function schedule(room, now) {
  const g = room.g;
  if (g.phase === 'over') { g.nextAt = 0; return; }
  const ts = [];
  if (g.phase === 'ready') ts.push(g.t0);
  g.hooks.forEach(h => ts.push(h.L));
  if (g.phase === 'play') {
    ts.push(g.endAt);
    if (!g.ten) ts.push(g.endAt - 10000);
    g.fish.forEach(f => { if (f.by >= 0) ts.push(f.back); });
    if (now < g.endAt) room.seats.forEach((_, s) => { if (lazy(room, s, now)) ts.push(g.botAt[s]); });
  }
  g.nextAt = ts.length ? Math.max(now + 15, Math.min(...ts)) : now + 1000;
}

export function nextAt(room) { return room.g?.phase === 'over' ? 0 : room.g?.nextAt || 0; }

export function act(room, seat, a, now) {
  const g = room.g;
  if (!g || seat < 0) fail('Você não está pescando');
  g.now = now;
  if (a.t !== 'cast') fail('Jogada inválida');
  if (g.phase === 'ready') fail('Espera o apito!');
  if (g.phase !== 'play' || now >= g.endAt) fail('Acabou o tempo');
  const f = a.f;
  if (!Number.isInteger(f) || f < 0 || f >= SLOTS) fail('Jogada inválida');
  let at = Number.isFinite(+a.at) ? +a.at : now;
  at = Math.max(now - LAG, Math.min(now, at), g.t0);
  if (g.hooks.some(h => h.s === seat)) fail('Seu anzol ainda está na água');
  if (at < g.cd[seat] - 60) fail('Espera o anzol voltar');
  if (g.fish[f].by >= 0) fail('Esse peixe já foi pescado');
  cast(room, seat, f, at, now);
  // anzol que chegou no passado (toque atrasado) já se resolve agora
  tick(room, now);
  return true;
}

export function view(room, me, now = Date.now()) {
  const g = room.g;
  return {
    phase: g.phase, t0: g.t0, endAt: g.endAt, time: g.time, rings: RINGS, drop: DROP,
    fish: g.fish.map(x => ({ r: x.r, a: x.a, per: x.per, ph: x.ph, open: x.open, kind: x.kind, by: x.by, at: x.at, back: x.back, gen: x.gen, born: x.born, c: x.c })),
    hooks: g.hooks.map(h => ({ id: h.id, s: h.s, f: h.f, gen: h.gen, L: h.L })),
    pts: g.pts, gold: g.gold, fishN: g.fishN, casts: g.casts,
    cd: me >= 0 ? g.cd[me] : 0,
    can: { cast: me >= 0 && g.phase === 'play' && now < g.endAt && !g.hooks.some(h => h.s === me) },
    msg: g.msg, winner: g.winner, ranking: g.ranking, draw: g.draw, fx: g.fx,
  };
}
