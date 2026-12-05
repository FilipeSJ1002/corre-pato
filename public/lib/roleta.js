// Roleta de brinquedo: um buraco (ou dente) secreto entre vários. Cada um na sua vez escolhe um;
// quem acertar o secreto leva o susto e perde uma vida. Sobra um? Ganhou. Serve para o Pula Barril
// (uma espada por vez) e para o Tubarão Dentuço (1 a 3 dentes por vez, com estrelas de coragem:
// cada dente a mais na vez vale uma estrela, e uma estrela paga uma cutucada — testar um dente com
// o dedo e descobrir, só você, se ele morde).
// O buraco secreto só existe aqui no anfitrião: cada tela só sabe o que o próprio dono cutucou.
import { isAuto, isBot, seatName, strike, humanTimer, humanDueAt, fail } from './util.js';
import { say as castSay } from './cast.js';

const rnd = n => { const a = new Uint32Array(1); globalThis.crypto.getRandomValues(a); return a[0] % n; };
const clamp = (v, a, b, d) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, Math.round(+v))) : d);
export const STAR_CAP = 3;

// cfg: id, title, holes, maxPick (1 = uma por vez), stars (coragem), boomMs, stamp, hitText(nome), bots
export function makeRoleta(cfg) {
  const info = { id: cfg.id, title: cfg.title, minPlayers: 2, fullTable: true };
  const defaults = { size: 4, lives: 2, lv: 'm', timer: 20 };
  const seatCount = s => clamp(s.size, 2, 6, 4);
  const normSettings = s => ({ size: clamp(s.size, 2, 6, 4), lives: clamp(s.lives, 1, 3, 2), lv: ['f', 'm', 'd'].includes(s.lv) ? s.lv : 'm' });

  function fx(room, ev, delay = 0) { const g = room.g; g.fx.push({ id: ++g.fxId, at: g.now + delay, ...ev }); if (g.fx.length > 30) g.fx.splice(0, g.fx.length - 30); }
  function talk(room, seat, kind, mood, delay = 0, chance = 1) {
    const s = room.seats[seat];
    if (!s || !s.bot || Math.random() > chance) return;
    fx(room, { k: 'say', s: seat, t: castSay(s.ch, kind), mood }, delay);
  }
  const alive = g => g.lives.map((l, i) => (l > 0 ? i : -1)).filter(i => i >= 0);
  const free = g => g.used.map((u, i) => (u < 0 ? i : -1)).filter(i => i >= 0);
  const nextAlive = (g, s) => { for (let k = 1; k <= g.lives.length; k++) { const t = (s + k) % g.lives.length; if (g.lives[t] > 0) return t; } return s; };

  function newRound(room, now, starter, extra) {
    const g = room.g;
    g.used = Array(cfg.holes).fill(-1);
    g.trap = rnd(cfg.holes);
    g.know = g.lives.map(() => ({ trap: -1, safe: [] }));
    g.round++; g.rid++;
    g.phase = 'play';
    beginTurn(room, now, starter, extra);
  }

  function start(room, now) {
    const n = room.seats.length, lives = clamp(room.settings.lives, 1, 3, 2);
    room.g = {
      now, phase: 'play', used: [], trap: 0, lives: Array(n).fill(lives), maxLives: lives, stars: Array(n).fill(0), out: [], know: [], poked: false,
      turn: 0, pressed: 0, round: 0, rid: 0, last: null, lastId: 0, boomSeat: -1,
      winner: null, ranking: null, msg: '', fx: [], fxId: 0, nextAt: 0, deadline: 0, turnAt: 0, autoTurn: false,
    };
    fx(room, { k: 'stamp', t: 'Valendo!' });
    newRound(room, now, rnd(n), 1200);
  }

  function beginTurn(room, now, seat, extra = 0) {
    const g = room.g;
    g.turn = seat; g.pressed = 0; g.poked = false; g.turnAt = now + extra;
    g.autoTurn = isAuto(room, seat, now);
    g.msg = `Vez de ${seatName(room, seat)}`;
    schedule(room, now, extra);
  }
  // o relógio vale para cada escolha (no tubarão, cada dente da vez)
  function schedule(room, now, extra) {
    const g = room.g;
    if (g.autoTurn) { g.deadline = 0; g.nextAt = now + extra + 700 + rnd(900); }
    else { const t = humanTimer(room); g.deadline = t ? now + extra + t : 0; g.nextAt = g.deadline; }
  }

  function pick(room, seat, i, now) {
    const g = room.g;
    g.used[i] = seat; g.pressed++;
    const boom = i === g.trap, left = free(g).length;
    g.last = { i, s: seat, id: ++g.lastId, boom };
    if (boom) {
      g.phase = 'boom'; g.boomSeat = seat; g.lives[seat]--;
      g.deadline = 0; g.nextAt = now + cfg.boomMs;
      g.msg = cfg.hitText(seatName(room, seat));
      fx(room, { k: 'boom', s: seat, i }, cfg.hitDelay);
      fx(room, { k: 'stamp', t: cfg.stamp }, cfg.hitDelay + 150);
      talk(room, seat, 'popped', 'shout', cfg.hitDelay + 700, 0.8);
      const other = alive(g).filter(s => s !== seat);
      if (other.length) talk(room, other[rnd(other.length)], 'win', 'mock', cfg.hitDelay + 1700, 0.35);
      return;
    }
    // coragem: cada dente a mais que o primeiro, na mesma vez, vale uma estrela
    if (cfg.stars && g.pressed > 1 && g.stars[seat] < STAR_CAP) { g.stars[seat]++; fx(room, { k: 'star', s: seat }, cfg.hitDelay); }
    if (g.pressed > 1 || rnd(3) === 0) talk(room, seat, 'phew', 'normal', cfg.hitDelay + 200, 0.25);
    if (g.pressed >= cfg.maxPick || left === 0) { endTurn(room, now, cfg.hitDelay + 250); return; }
    g.msg = `${seatName(room, seat)} pode apertar mais um ou passar`;
    schedule(room, now, cfg.hitDelay);
  }
  function endTurn(room, now, extra = 300) {
    const g = room.g;
    beginTurn(room, now, nextAlive(g, g.turn), extra);
  }
  function afterBoom(room, now) {
    const g = room.g, s = g.boomSeat;
    if (g.lives[s] <= 0) {
      g.out.push(s);
      fx(room, { k: 'out', s });
      talk(room, s, 'out', 'sad', 300, 0.6);
    }
    const left = alive(g);
    if (left.length <= 1) {
      const w = left[0] ?? s;
      g.phase = 'over'; g.winner = w; g.deadline = 0; g.nextAt = 0;
      g.ranking = [w, ...g.out.slice().reverse().filter(x => x !== w)];
      g.msg = `${seatName(room, w)} foi o último a sobrar!`;
      fx(room, { k: 'stamp', t: 'Venceu!' }, 400);
      talk(room, w, 'win', 'brag', 900);
      room.status = 'ended';
      return;
    }
    // quem levou o susto começa a próxima (se ainda estiver no jogo)
    newRound(room, now, g.lives[s] > 0 ? s : nextAlive(g, s), 900);
  }

  // ---- bots ----
  // Tubarão: no começo (risco baixo) aperta mais pra juntar estrela; no fim cutuca antes de apertar.
  // Sabendo qual morde, aperta só os outros — e, se der, deixa o próximo só com o dente bravo.
  const BOT = { f: { pokeAt: 0, more: 0.08, greed: 0.4, smart: false }, m: { pokeAt: 5, more: 0.1, greed: 0.8, smart: false }, d: { pokeAt: 7, more: 0.125, greed: 1, smart: true } };
  function botAct(room, now, lv) {
    const g = room.g, seat = g.turn, f = free(g), P = BOT[lv] || BOT.m, K = g.know[seat];
    if (cfg.stars) {
      const sure = f.filter(i => i !== K.trap && (K.trap >= 0 || K.safe.includes(i)));
      if (g.pressed === 0 && !g.poked && K.trap < 0 && !sure.length && g.stars[seat] > 0 && f.length <= P.pokeAt && f.length > 1) return poke(room, seat, f[rnd(f.length)], now);
      if (g.pressed > 0) {
        if (!sure.length) {
          const risk = 1 / f.length;
          if (g.stars[seat] >= STAR_CAP || risk > P.more || Math.random() > P.greed) return stop(room, seat, now);
          talk(room, seat, 'brave', 'normal', 0, 0.3);
        } else if (K.trap >= 0 && P.smart) {
          // sabe qual morde: aperta os outros; se sobrar só o bravo, melhor ainda (pro próximo)
        } else if (K.trap < 0 && g.stars[seat] >= STAR_CAP) return stop(room, seat, now);
      }
      if (sure.length) { pick(room, seat, sure[rnd(sure.length)], now); return; }
    }
    if (f.length <= 3 && g.pressed === 0) talk(room, seat, 'risk', 'normal', 0, 0.5);
    const pool = f.filter(i => i !== K?.trap);
    const choice = pool.length ? pool : f;
    pick(room, seat, choice[rnd(choice.length)], now);
  }
  function stop(room, seat, now) {
    const g = room.g;
    if (g.pressed < 1) fail('Aperte pelo menos um');
    endTurn(room, now, 250);
  }
  // cutucada: gasta uma estrela e descobre (só você) se aquele dente morde
  function poke(room, seat, i, now) {
    const g = room.g;
    if (!cfg.stars) fail('Jogada inválida');
    if (g.pressed > 0 || g.poked) fail('Só dá pra cutucar no começo da vez');
    if (g.stars[seat] < 1) fail('Você não tem estrela de coragem');
    if (!Number.isInteger(i) || i < 0 || i >= cfg.holes || g.used[i] >= 0) fail(cfg.taken);
    g.stars[seat]--; g.poked = true;
    const K = g.know[seat];
    if (i === g.trap) K.trap = i; else if (!K.safe.includes(i)) K.safe.push(i);
    fx(room, { k: 'poke', s: seat, i });
    g.msg = `${seatName(room, seat)} cutucou um dente…`;
    schedule(room, now, 900);
  }

  function act(room, seat, a, now) {
    const g = room.g;
    if (!g || seat < 0) fail('Você não está jogando');
    g.now = now;
    if (g.phase !== 'play') fail('Espera um pouquinho');
    if (g.turn !== seat) fail('Não é a sua vez');
    const p = room.players[room.seats[seat]?.pid]; if (p) p.strikes = 0;
    if (a.t === 'pick') {
      const i = +a.i;
      if (!Number.isInteger(i) || i < 0 || i >= cfg.holes || g.used[i] >= 0) fail(cfg.taken);
      if (g.pressed >= cfg.maxPick) fail('Já deu nesta vez');
      pick(room, seat, i, now); return true;
    }
    if (a.t === 'stop' && cfg.maxPick > 1) { stop(room, seat, now); return true; }
    if (a.t === 'poke') { poke(room, seat, +a.i, now); return true; }
    fail('Jogada inválida');
  }

  function tick(room, now) {
    const g = room.g;
    if (!g) return false;
    g.now = now;
    if (g.phase === 'boom') { if (now >= g.nextAt) { afterBoom(room, now); return true; } return false; }
    if (g.phase !== 'play') return false;
    const lv = room.seats[g.turn]?.bot ? room.settings.lv || 'm' : 'f';
    if (g.autoTurn) { if (now >= g.nextAt) { botAct(room, now, lv); return true; } return false; }
    if (isAuto(room, g.turn, now)) { if (now >= g.turnAt + 600) { g.autoTurn = true; botAct(room, now, 'f'); return true; } return false; }
    if (g.deadline && now >= g.deadline) {
      strike(room, g.turn);
      if (g.pressed > 0 && cfg.maxPick > 1) stop(room, g.turn, now); else botAct(room, now, 'f');
      return true;
    }
    return false;
  }

  function nextAt(room) {
    const g = room.g;
    if (!g || g.phase === 'over') return null;
    let t;
    if (g.phase === 'boom' || g.autoTurn) t = g.nextAt;
    else t = Math.min(g.deadline || Infinity, humanDueAt(room, g.turn, 0));
    return Number.isFinite(t) && t ? t : null;
  }

  function view(room, me) {
    const g = room.g;
    const mine = me >= 0 && me === g.turn && g.phase === 'play' && !isBot(room, me);
    const reveal = g.phase === 'boom' || g.phase === 'over';
    return {
      holes: cfg.holes, maxPick: cfg.maxPick, used: g.used, lives: g.lives, maxLives: g.maxLives, stars: cfg.stars ? g.stars : null, out: g.out,
      turn: g.turn, pressed: g.pressed, round: g.round, rid: g.rid, last: g.last, phase: g.phase,
      trap: reveal && g.last?.boom ? g.last.i : -1,
      can: {
        pick: mine && g.pressed < cfg.maxPick,
        stop: mine && cfg.maxPick > 1 && g.pressed > 0,
        poke: mine && !!cfg.stars && g.pressed === 0 && !g.poked && g.stars[me] > 0,
      },
      know: cfg.stars && me >= 0 && g.know[me] && g.phase !== 'over' ? g.know[me] : null,
      left: g.used.filter(u => u < 0).length,
      msg: g.msg, deadline: g.phase === 'play' ? g.deadline : 0, timer: room.offline ? 0 : room.settings.timer || 0,
      winner: g.winner, ranking: g.ranking, fx: g.fx,
    };
  }

  return { info, defaults, seatCount, normSettings, start, act, tick, nextAt, view, botNames: cfg.bots };
}
