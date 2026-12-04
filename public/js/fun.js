// Diversão compartilhada por todos os jogos: arremessos, balões com voz, câmera e visão 3D.
import { THROWABLES } from '../lib/cast.js';
import { PHRASES, isSticker } from '../lib/phrases.js';
import { sfx, speak } from './truco-view.js';
import { allowLine, expectReply, resetChatter } from './chatter.js';
import { clock, esc } from './ui.js';

const HIT = {
  tomate: { fx: '💥', word: 'SPLAT!', s: 'bonk' }, chinelo: { fx: '💢', word: 'PAFT!', s: 'slap' },
  ovo: { fx: '🍳', word: 'CRÁC!', s: 'bonk' }, paodequeijo: { fx: '😋', word: 'NHAC!', s: 'pop' },
  rosa: { fx: '💕', word: 'OWN!', s: 'ding', nice: 1 }, beijo: { fx: '💋', word: 'SMACK!', s: 'pop', nice: 1 },
};

// ---- câmera e 3D ----
export function camMode() { try { return localStorage.getItem('mv_cam') || '3d'; } catch { return '3d'; } }
export function applyCam(mode = camMode()) { document.body.dataset.cam = mode; return mode; }
export function toggleCam() {
  const m = camMode() === '3d' ? '2d' : '3d';
  try { localStorage.setItem('mv_cam', m); } catch { /* sem armazenamento */ }
  return applyCam(m);
}
export function shake(el, kind = 'camshake') {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.classList.remove(kind); void el.offsetWidth; el.classList.add(kind);
  setTimeout(() => el.classList.remove(kind), 700);
}

// ---- balões com voz (no máximo 2 ao mesmo tempo; grito sempre entra) ----
// Quem decide se o bot fala agora (e se é em voz alta) é o chatter.js: comentário demais cansa.
// info: as falas desse jogo são jogada (palpites, acusações) e aparecem sempre.
const PRI = { shout: 3, mock: 2, sad: 2, brag: 1, normal: 1 };
export function createTalk(getAnchor, { info = false } = {}) {
  const live = new Map();
  resetChatter();
  return function talk(seat, text, mood = 'normal', voice = 0) {
    const host = getAnchor(seat);
    if (!host || !text) return false;
    const pri = PRI[mood] || 1;
    if (!allowLine(seat, pri, { info })) return false;
    const others = [...live.entries()].filter(([s]) => s !== seat);
    if (others.length >= 2) {
      const worst = others.sort((a, b) => a[1].pri - b[1].pri || a[1].at - b[1].at)[0];
      if (worst[1].pri > pri || (worst[1].pri === pri && pri < 3)) return false;
      worst[1].el.remove(); live.delete(worst[0]);
    }
    live.get(seat)?.el.remove();
    const el = document.createElement('div');
    el.className = `say ${mood}`;
    el.textContent = text;
    host.append(el);
    const rec = { el, pri, at: Date.now() };
    live.set(seat, rec);
    speak(text, voice, mood, pri);
    setTimeout(() => { el.remove(); if (live.get(seat) === rec) live.delete(seat); }, Math.min(3400, 1400 + text.length * 40));
    return true;
  };
}

// ---- frases rápidas: balão em cima da cara de quem mandou ----
// O jogo aberto empresta a função que acha a cara de cada lugar (a mesma dos arremessos).
let faceOf = null;
let chatLayer = null;
export function showChat(f) {
  const text = PHRASES[f.i];
  if (!text) return;
  if (!chatLayer || !chatLayer.isConnected) { chatLayer = document.createElement('div'); chatLayer.className = 'chat-layer'; document.body.append(chatLayer); }
  const el = f.seat >= 0 && faceOf ? faceOf(f.seat) : null;
  const r = el && el.getBoundingClientRect();
  const visible = r && r.width && r.bottom > 0 && r.top < innerHeight;
  const b = document.createElement('div');
  const big = isSticker(f.i);
  b.className = `chat-bub${big ? ' sticker' : ''}${visible ? '' : ' loose'}`;
  b.innerHTML = `${visible ? '' : `<small>${esc(f.name || '')}</small>`}<span>${esc(text)}</span>`;
  if (visible) {
    const x = Math.min(innerWidth - 70, Math.max(70, r.left + r.width / 2));
    const below = r.top < 90; // cara colada no topo: o balão sai por baixo
    b.style.left = x + 'px';
    b.style.top = (below ? r.bottom + 10 : r.top - 10) + 'px';
    if (below) b.classList.add('below');
  }
  chatLayer.querySelectorAll('.chat-bub').forEach(o => { if (o.dataset.seat === String(f.seat)) o.remove(); });
  b.dataset.seat = f.seat;
  chatLayer.append(b);
  sfx(big ? 'pop' : 'ding');
  setTimeout(() => b.remove(), big ? 2400 : 2900);
}

// ---- arremessos ----
// opts: anchor(seat) → elemento da cara; onHit(seat, nice, line); send(op, data); stage (elemento para tremer).
export function createThrows({ anchor, onHit, send, stage }) {
  const seen = new Set();
  faceOf = anchor;
  let menu = null, timers = [];
  const layer = document.createElement('div');
  layer.className = 'throw-layer';
  document.body.append(layer);

  function center(seat) {
    const el = seat >= 0 && anchor(seat);
    if (!el) return { x: innerWidth / 2, y: innerHeight + 40 };
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  function fly(f) {
    const item = THROWABLES.find(x => x.id === f.item);
    const to = anchor(f.to);
    if (!item || !to) return;
    const a = center(f.from), b = center(f.to);
    const p = document.createElement('span');
    p.className = 'projectile';
    p.textContent = item.e;
    p.style.left = a.x + 'px'; p.style.top = a.y + 'px';
    layer.append(p);
    sfx('whoosh');
    const dx = b.x - a.x, dy = b.y - a.y, lift = -Math.min(220, 90 + Math.hypot(dx, dy) * 0.35);
    const anim = p.animate([
      { transform: 'translate(-50%,-50%) scale(.6) rotate(0deg)' },
      { transform: `translate(calc(-50% + ${dx / 2}px), calc(-50% + ${dy / 2 + lift}px)) scale(1.3) rotate(360deg)`, offset: 0.5 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1) rotate(720deg)` },
    ], { duration: 720, easing: 'cubic-bezier(.3,.1,.5,1)' });
    anim.onfinish = () => {
      p.remove();
      const h = HIT[f.item] || HIT.tomate;
      sfx(h.s);
      const boom = document.createElement('span');
      boom.className = 'splat' + (h.nice ? ' nice' : '');
      boom.innerHTML = `<i>${h.fx}</i><b>${esc(h.word)}</b>`;
      boom.style.left = b.x + 'px'; boom.style.top = b.y + 'px';
      layer.append(boom);
      setTimeout(() => boom.remove(), 1400);
      to.classList.remove('wobble'); void to.offsetWidth; to.classList.add('wobble');
      expectReply(f.to);
      onHit(f.to, !!h.nice, f.line);
      if (!h.nice && stage && f.to === mySeat()) shake(stage);
    };
  }
  let mySeat = () => -1;

  function closeMenu() { menu?.remove(); menu = null; }
  function openMenu(seat, el) {
    closeMenu();
    const r = el.getBoundingClientRect();
    menu = document.createElement('div');
    menu.className = 'throw-menu';
    menu.innerHTML = `<span>Jogar em…</span>` + THROWABLES.map(t => `<button data-item="${t.id}" title="${t.name}" aria-label="Jogar ${t.name}">${t.e}</button>`).join('');
    menu.style.left = Math.min(innerWidth - 170, Math.max(10, r.left + r.width / 2 - 80)) + 'px';
    menu.style.top = Math.max(10, r.top - 64) + 'px';
    menu.onclick = e => {
      const b = e.target.closest('[data-item]');
      if (b) { send('throw', { to: seat, item: b.dataset.item }); closeMenu(); }
    };
    document.body.append(menu);
    setTimeout(() => addEventListener('pointerdown', outside, { once: true }), 0);
  }
  const outside = e => { if (menu && !menu.contains(e.target)) closeMenu(); else if (menu) addEventListener('pointerdown', outside, { once: true }); };

  return {
    setMe(fn) { mySeat = fn; },
    menu: openMenu,
    update(view) {
      for (const f of view.feed || []) {
        if (f.kind !== 'throw') continue;
        const key = `${f.t}:${f.from}:${f.to}:${f.item}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const wait = clock.toLocal(f.t) - Date.now();
        if (wait < -2500) continue;
        if (wait > 20) timers.push(setTimeout(() => fly(f), wait)); else fly(f);
      }
    },
    destroy() { closeMenu(); timers.forEach(clearTimeout); layer.remove(); if (faceOf === anchor) faceOf = null; },
  };
}
