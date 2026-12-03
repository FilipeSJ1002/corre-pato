// Moldura dos jogos de tabuleiro 1 contra 1 (xadrez, damas, Go): adversário em cima, você embaixo,
// tabuleiro no meio, histórico ao lado. Caras clicáveis para arremessos, balões com voz e efeitos.
import { toon } from './toons.js';
import { lookOf, voiceOf } from '../lib/cast.js';
import { esc, clock } from './ui.js';
import { sfx } from './truco-view.js';
import { createTalk, createThrows, shake } from './fun.js';

export function timerBar(deadline, totalS) {
  if (!deadline || !totalS) return '';
  const total = totalS * 1000, el = Math.max(0, total - (deadline - clock.now()));
  return `<span class="du-timer"><i style="animation-duration:${total}ms;animation-delay:-${el}ms"></i></span>`;
}

export function createDuel(root, { theme, ctx, side = 'Lances' }) {
  root.innerHTML = `<div class="du ${theme}">
    <div class="du-main">
      <div class="du-p top" id="duTop"></div>
      <div class="du-bw table3d" id="duBw"><div class="du-board" id="duBoard"></div><div class="du-fx" id="duFx"></div></div>
      <div class="du-p bot" id="duBot"></div>
    </div>
    <aside class="du-side"><div class="du-ctrl" id="duCtrl"></div><h3>${esc(side)}</h3><div class="du-list" id="duList"></div></aside>
    <div class="du-over" id="duOver" hidden><div class="du-over-in" id="duOverIn"></div></div>
    <div class="du-spect" id="duSpect" hidden></div>
  </div>`;
  const q = id => root.querySelector('#' + id);
  const expr = {};
  let V = null, lastFx = null, topSeat = 1, botSeat = 0;
  const timers = new Set();
  const later = (f, ms) => { const t = setTimeout(() => { timers.delete(t); f(); }, Math.max(0, ms)); timers.add(t); };
  const barEl = s => (s === topSeat ? q('duTop') : s === botSeat ? q('duBot') : null);
  const faceEl = s => barEl(s)?.querySelector('.toon');
  const faceSvg = s => toon(lookOf(V?.seats[s]), expr[s] || 'none');

  function setExpr(s, e, ms = 1500) {
    expr[s] = e;
    const el = faceEl(s); if (el && V) el.innerHTML = faceSvg(s);
    const k = Math.random(); expr['k' + s] = k;
    later(() => { if (expr['k' + s] === k) { expr[s] = 'none'; const f = faceEl(s); if (f && V) f.innerHTML = faceSvg(s); } }, ms);
  }
  const talkRaw = createTalk(s => barEl(s)?.querySelector('.du-face'));
  const MOODEXP = { shout: 'shout', mock: 'laugh', brag: 'smug', sad: 'sad', normal: 'smug' };
  function talk(s, text, mood = 'normal') {
    const info = V?.seats[s];
    if (talkRaw(s, text, mood, info?.bot ? voiceOf(info.ch) : 0)) setExpr(s, MOODEXP[mood] || 'smug', 1600);
  }
  function stamp(text, small) {
    const d = document.createElement('div');
    d.className = 'du-stamp' + (small ? ' small' : '');
    d.textContent = text;
    q('duFx').append(d);
    later(() => d.remove(), 1500);
    if (!small) shake(q('duBw'));
  }
  const throws = createThrows({
    anchor: s => faceEl(s), send: ctx.send, stage: q('duBw'),
    onHit: (s, nice, line) => { setExpr(s, nice ? 'love' : 'hit', 1600); if (line) later(() => talk(s, line, nice ? 'normal' : 'sad'), 250); },
  });
  throws.setMe(() => V?.me.seat ?? -1);
  root.addEventListener('click', e => {
    const f = e.target.closest('.du-p .toon');
    if (f && V) { const s = +f.closest('[data-seat]').dataset.seat; if (s !== V.me.seat) throws.menu(s, f); return; }
    const op = e.target.closest('[data-op]'); if (op) { ctx.send(op.dataset.op); return; }
    const sit = e.target.closest('[data-sit]'); if (sit) ctx.send('sit', { seat: +sit.dataset.sit });
  });

  function runFx(list, play) {
    const nowHost = clock.now();
    if (lastFx === null) lastFx = Math.max(0, ...list.filter(e => e.at < nowHost - 1200).map(e => e.id));
    for (const e of list) {
      if (e.id <= lastFx) continue;
      lastFx = Math.max(lastFx, e.id);
      const wait = clock.toLocal(e.at) - Date.now();
      const go = () => {
        if (e.k === 'say') talk(e.s, e.t, e.mood);
        else if (e.k === 'stamp') stamp(e.t, e.small);
        else if (e.k === 'sfx') sfx(e.s);
        play?.(e);
      };
      if (wait > 20) later(go, wait); else go();
    }
  }

  // Barras dos dois jogadores. o.info(seat) → html extra; o.active = lugar da vez; o.chip(seat) → html da cor.
  function bars(view, o) {
    V = view;
    const me = view.me.seat;
    botSeat = me >= 0 ? me : (o.bottom ?? 0); topSeat = 1 - botSeat;
    for (const [el, s] of [[q('duTop'), topSeat], [q('duBot'), botSeat]]) {
      const p = view.seats[s];
      if (!p) { el.innerHTML = ''; continue; }
      const act = o.active === s;
      el.dataset.seat = s;
      el.classList.toggle('on', act);
      el.innerHTML = `<div class="du-face"><button class="toon" aria-label="${s === me ? 'Você' : 'Jogar algo em ' + esc(p.name)}">${faceSvg(s)}</button></div>
        <div class="du-who"><b>${o.chip ? o.chip(s) : ''}${esc(p.name)}${s === me ? ' <small>(você)</small>' : ''}${p.away ? ' 💤' : ''}</b><span>${o.info ? o.info(s) : ''}</span></div>
        ${act && o.deadline ? timerBar(o.deadline, view.settings.timer) : ''}`;
    }
  }
  function list(html) { const l = q('duList'); if (l.innerHTML !== html) { l.innerHTML = html; l.scrollTop = l.scrollHeight; } }
  function overlay(html) { const o = q('duOver'); if (!html) { o.hidden = true; return; } if (q('duOverIn').innerHTML !== html) q('duOverIn').innerHTML = html; o.hidden = false; }
  function endHtml(view, title, sub) {
    return `<h2>${esc(title)}</h2>${sub ? `<p>${sub}</p>` : ''}
      ${view.host ? '<div class="row center"><button class="btn gold" data-op="restart">Revanche</button><button class="btn line" data-op="lobby">Voltar ao lobby</button></div>' : '<p class="hint">Esperando o anfitrião decidir a revanche…</p>'}
      <button class="btn ghost small du-peek" data-peek>Ver o tabuleiro</button>`;
  }
  q('duOver').addEventListener('click', e => { if (e.target.closest('[data-peek]')) { q('duOver').classList.toggle('peek'); } });
  function spectate(view) {
    const sp = q('duSpect');
    if (view.me.seat >= 0 || view.status !== 'playing') { sp.hidden = true; return; }
    const bots = view.seats.map((s, i) => (s && s.bot ? i : -1)).filter(i => i >= 0);
    sp.innerHTML = `<span>Você está assistindo.</span>${bots.map(i => `<button class="btn line small" data-sit="${i}">Assumir ${esc(view.seats[i].name)}</button>`).join('')}`;
    sp.hidden = false;
  }

  return {
    q, later, talk, stamp, setExpr, runFx, bars, list, overlay, endHtml, spectate, throws,
    board: () => q('duBoard'), ctrl: () => q('duCtrl'), fxLayer: () => q('duFx'),
    destroy() { timers.forEach(clearTimeout); timers.clear(); throws.destroy(); },
  };
}
