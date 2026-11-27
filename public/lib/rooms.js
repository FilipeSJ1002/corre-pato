// Salas: lobby, lugares, bots, anfitrião e roteamento das jogadas para o jogo.
// Motor puro: quem hospeda a sala (o navegador do anfitrião, ou a página no modo offline)
// chama handle()/tick() e manda para cada jogador o resultado de viewFor().
import * as poker from './poker.js';
import * as truco from './truco.js';
import { rid, cleanName, isAuto, seatName, fail } from './util.js';

export const GAMES = { poker, truco };
export const REACTIONS = ['👏', '😂', '😱', '😡', '🤔', '🔥'];
const MAX_PEOPLE = 16;

const G = room => GAMES[room.game];
const seatOf = (room, pid) => room.seats.findIndex(s => s && !s.bot && s.pid === pid);
const humans = room => Object.keys(room.players);

export function createRoom({ code, game, name, offline = false, now = Date.now() }) {
  const Game = GAMES[game];
  if (!Game) fail('Jogo indisponível');
  const pid = rid(6), token = rid(12);
  const settings = { ...Game.defaults, timer: offline ? 0 : 45 };
  const room = {
    code, game, offline, created: now, ver: 1, status: 'lobby', hostId: pid, settings,
    players: { [pid]: { name: cleanName(name), token, lastSeen: now, strikes: 0, afk: false } },
    seats: Array(Game.seatCount(settings)).fill(null), g: null, feed: [], kicked: [],
  };
  room.seats[0] = { pid };
  return { room, pid, token };
}

function freeBotName(room) {
  const used = new Set(room.seats.filter(s => s && s.bot).map(s => s.name));
  const pool = G(room).botNames;
  const pick = pool.find(([n]) => !used.has(n)) || pool[used.size % pool.length];
  return { bot: true, name: pick[0], agg: pick[1], ch: pick[2] || 0 };
}

function needHost(room, pid) { if (room.hostId !== pid) fail('Só o anfitrião pode fazer isso'); }
function needLobby(room) { if (room.status !== 'lobby') fail('A partida já começou'); }

// Humano sai do lugar durante a partida: um bot assume para não travar o jogo.
function botTakeover(room, seat) {
  const s = room.seats[seat];
  const name = seatName(room, seat);
  room.seats[seat] = { bot: true, name: `${name} 🤖`.slice(0, 20), agg: 1, was: s && s.pid };
}

function transferHost(room) {
  if (room.players[room.hostId]) return;
  const seated = room.seats.filter(s => s && !s.bot).map(s => s.pid);
  room.hostId = seated[0] || humans(room)[0] || null;
}

export function handle(room, msg, now = Date.now()) {
  const op = msg.op;
  let pid = msg.pid;
  let changed = false;

  if (op === 'join') {
    const known = pid && room.players[pid];
    if (known && known.token === msg.token) {
      known.lastSeen = now; known.afk = false; known.strikes = 0;
      bump(room);
      return { pid, res: { pid, token: known.token } };
    }
    if (room.kicked.includes(msg.token)) fail('Você foi removido desta sala', 403);
    if (humans(room).length >= MAX_PEOPLE) fail('A sala está lotada');
    pid = rid(6);
    const token = rid(12);
    room.players[pid] = { name: cleanName(msg.name), token, lastSeen: now, strikes: 0, afk: false };
    if (room.status === 'lobby') {
      const free = room.seats.indexOf(null);
      if (free >= 0) room.seats[free] = { pid };
    }
    feedPush(room, { kind: 'join', name: room.players[pid].name, t: now });
    bump(room);
    return { pid, res: { pid, token } };
  }

  const me = room.players[pid];
  if (!me || me.token !== msg.token) fail('Sessão inválida — entre de novo na sala', 401);
  if (now - me.lastSeen > 1000 || msg.touch) me.lastSeen = now;
  const seat = seatOf(room, pid);
  const isHost = room.hostId === pid;

  switch (op) {
    case 'sync': break;
    case 'back': if (me.afk || me.strikes) { me.afk = false; me.strikes = 0; changed = true; } break;
    case 'react': {
      const e = REACTIONS.includes(msg.e) ? msg.e : null;
      if (e) { feedPush(room, { kind: 'react', pid, seat, e, t: now }); changed = true; }
      break;
    }
    case 'settings': {
      needHost(room, pid); needLobby(room);
      const Game = G(room);
      const s = { ...room.settings, ...(Game.normSettings ? Game.normSettings({ ...room.settings, ...msg.settings }) : {}) };
      s.timer = [0, 20, 45, 90].includes(+msg.settings?.timer) ? +msg.settings.timer : room.settings.timer;
      room.settings = s;
      const n = Game.seatCount(s);
      if (n !== room.seats.length) {
        const keep = room.seats.filter(Boolean);
        room.seats = Array(n).fill(null).map((_, i) => keep[i] || null);
      }
      changed = true; break;
    }
    case 'addBot': {
      needHost(room, pid); needLobby(room);
      const i = +msg.seat;
      if (room.seats[i] !== null) fail('Lugar ocupado');
      room.seats[i] = freeBotName(room); changed = true; break;
    }
    case 'fillBots': {
      needHost(room, pid); needLobby(room);
      room.seats.forEach((s, i) => { if (!s) room.seats[i] = freeBotName(room); });
      changed = true; break;
    }
    case 'remove': {
      needHost(room, pid);
      const i = +msg.seat, s = room.seats[i];
      if (!s) break;
      if (s.bot) { needLobby(room); room.seats[i] = null; }
      else {
        if (s.pid === pid) fail('Use "Sair" para deixar a sala');
        const kickedName = room.players[s.pid]?.name;
        room.kicked.push(room.players[s.pid]?.token);
        delete room.players[s.pid];
        if (room.status === 'lobby') room.seats[i] = null; else botTakeover(room, i);
        feedPush(room, { kind: 'leave', name: kickedName, t: now });
      }
      changed = true; break;
    }
    case 'sit': {
      const i = +msg.seat, s = room.seats[i];
      if (!(i >= 0 && i < room.seats.length)) fail('Lugar inválido');
      if (room.status === 'lobby') {
        if (s) fail('Lugar ocupado');
        if (seat >= 0) room.seats[seat] = null;
        room.seats[i] = { pid };
      } else {
        if (seat >= 0) fail('Você já está sentado');
        if (s && !s.bot) fail('Lugar ocupado');
        if (!s && room.game !== 'poker') fail('Lugar indisponível');
        room.seats[i] = { pid };
        if (!s && room.status === 'playing' && G(room).onSit) G(room).onSit(room, i, now);
      }
      me.afk = false; me.strikes = 0;
      changed = true; break;
    }
    case 'stand': {
      needLobby(room);
      if (seat >= 0) { room.seats[seat] = null; changed = true; }
      break;
    }
    case 'start': case 'restart': {
      needHost(room, pid);
      if (op === 'start') needLobby(room);
      const Game = G(room);
      const filled = room.seats.filter(Boolean).length;
      if (filled < Game.info.minPlayers) fail(`Precisa de pelo menos ${Game.info.minPlayers} jogadores — complete com bots`);
      if (Game.info.fullTable && filled < room.seats.length) fail('Todos os lugares precisam estar ocupados — complete com bots');
      Object.values(room.players).forEach(p => { p.afk = false; p.strikes = 0; });
      room.status = 'playing';
      Game.start(room, now);
      changed = true; break;
    }
    case 'lobby': {
      needHost(room, pid);
      room.status = 'lobby'; room.g = null;
      room.seats = room.seats.map(s => (s && s.bot && s.was && room.players[s.was] ? { pid: s.was } : s));
      changed = true; break;
    }
    case 'leave': {
      delete room.players[pid];
      if (seat >= 0) { if (room.status === 'lobby') room.seats[seat] = null; else botTakeover(room, seat); }
      transferHost(room);
      feedPush(room, { kind: 'leave', name: me.name, t: now });
      changed = true; break;
    }
    case 'act': {
      if (room.status !== 'playing' || !room.g) fail('A partida não está rolando');
      if (seat < 0) fail('Você está só assistindo');
      me.afk = false; me.strikes = 0;
      changed = !!G(room).act(room, seat, msg.a || {}, now);
      break;
    }
    default: fail('Operação desconhecida');
  }
  if (changed) bump(room);
  return { pid, res: {} };
}

function feedPush(room, item) {
  room.feed.push(item);
  if (room.feed.length > 12) room.feed.splice(0, room.feed.length - 12);
}
function bump(room) { room.ver = (room.ver || 0) + 1; }

export function tick(room, now = Date.now()) {
  if (room.status !== 'playing' || !room.g) return false;
  let changed = false;
  for (let k = 0; k < 6 && G(room).tick(room, now); k++) changed = true;
  if (changed) bump(room);
  return changed;
}

export function nextAt(room) {
  if (room.status !== 'playing' || !room.g) return null;
  return G(room).nextAt(room);
}

export function viewFor(room, pid, now = Date.now()) {
  const me = room.players[pid];
  const seat = seatOf(room, pid);
  return {
    code: room.code, game: room.game, status: room.status, offline: room.offline, now, ver: room.ver,
    host: room.hostId === pid,
    me: { pid, seat, name: me?.name || '', afk: !!me?.afk },
    settings: room.settings,
    seats: room.seats.map((s, i) => s && {
      name: seatName(room, i), bot: !!s.bot, host: !s.bot && s.pid === room.hostId, me: !s.bot && s.pid === pid,
      away: !s.bot && isAuto(room, i, now),
    }),
    spectators: Object.entries(room.players)
      .filter(([id]) => seatOf(room, id) < 0)
      .map(([id, q]) => ({ name: q.name, me: id === pid, host: id === room.hostId })),
    g: room.g && room.status !== 'lobby' ? G(room).view(room, seat, now) : null,
    feed: room.feed.filter(f => now - f.t < 6000),
    nextAt: nextAt(room),
  };
}
