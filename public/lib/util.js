// Utilidades compartilhadas entre o servidor (Vercel) e o navegador (modo offline).

export const STALE_MS = 40000; // humano sem sinal há mais que isso joga no piloto automático
export const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

const rnd = n => {
  const a = new Uint8Array(n);
  globalThis.crypto.getRandomValues(a);
  return a;
};
export const rid = (n = 8) => [...rnd(n)].map(b => b.toString(16).padStart(2, '0')).join('');
export const newCode = () => [...rnd(4)].map(b => CODE_CHARS[b % CODE_CHARS.length]).join('');
export const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

export function shuffle(arr) {
  const a = arr.slice();
  const r = new Uint32Array(a.length);
  globalThis.crypto.getRandomValues(r);
  for (let i = a.length - 1; i > 0; i--) {
    const j = r[i] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class GameError extends Error {
  constructor(msg, status = 400) { super(msg); this.status = status; }
}
export const fail = (msg, status) => { throw new GameError(msg, status); };

export const cleanName = n => String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) || 'Jogador';

// Quem controla o lugar agora? Bot, ou humano ausente, joga no automático.
export function isAuto(room, seat, now) {
  const s = room.seats[seat];
  if (!s || s.bot) return true;
  const p = room.players[s.pid];
  if (!p) return true;
  if (room.offline) return false;
  return !!p.afk || now - p.lastSeen > STALE_MS;
}
export const isBot = (room, seat) => { const s = room.seats[seat]; return !s || !!s.bot; };
export function seatName(room, seat) {
  const s = room.seats[seat];
  if (!s) return '—';
  if (s.bot) return s.name;
  return room.players[s.pid]?.name || s.name || 'Jogador';
}
// Atraso "humano" para jogadas de bot.
export const botDelay = (base = 650, spread = 700) => base + Math.random() * spread;

// Registra um tempo esgotado: depois de 2 seguidos o jogador vira "ausente" (piloto automático).
export function strike(room, seat) {
  const s = room.seats[seat];
  const p = s && !s.bot && room.players[s.pid];
  if (!p) return;
  p.strikes = (p.strikes || 0) + 1;
  if (p.strikes >= 2 && !p.afk) { p.afk = true; p.naps = (p.naps || 0) + 1; } // cochilos contam no placar da noite
}
export function humanTimer(room) {
  return room.offline ? 0 : (room.settings.timer || 0) * 1000;
}
// Próximo instante em que um humano precisa de atenção do relógio (prazo ou sumiço).
export function humanDueAt(room, seat, deadline) {
  const s = room.seats[seat];
  const p = s && !s.bot && room.players[s.pid];
  let t = deadline || Infinity;
  if (p && !room.offline && !p.afk) t = Math.min(t, p.lastSeen + STALE_MS + 50);
  return t;
}
