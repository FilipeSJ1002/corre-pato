// Peças comuns das mesas de desenho (Fodinha e Mau-Mau): lugares, caras, cartas, efeitos.
import { toon } from './toons.js';
import { lookOf, voiceOf } from '../lib/cast.js';
import { esc, clock } from './ui.js';
import { sfx } from './truco-view.js';
import { createTalk, createThrows, shake } from './fun.js';

const ANG = { 1: [90], 2: [90, 270], 3: [90, 210, 330], 4: [90, 180, 270, 0], 5: [90, 162, 234, 306, 18], 6: [90, 150, 210, 270, 330, 30] };
const SYM = { s: '♠', h: '♥', d: '♦', c: '♣' };

export function layout(seats, me) {
  const n = seats.length, idx = seats.map((s, i) => (s ? i : -1)).filter(i => i >= 0);
  const start = me >= 0 && seats[me] ? me : idx[0];
  const order = idx.slice().sort((a, b) => ((a - start + n) % n) - ((b - start + n) % n));
  const ang = ANG[Math.max(1, Math.min(6, order.length))];
  const narrow = matchMedia('(max-width:600px)').matches;
  const pos = {};
  order.forEach((s, k) => {
    const a = ang[k] * Math.PI / 180;
    const x = 50 + (narrow ? 34 : 42) * Math.cos(a), y = k === 0 ? (narrow ? 88 : 86) : 47 + (narrow ? 38 : 38) * Math.sin(a);
    const f = narrow ? 0.55 : 0.42;
    pos[s] = { x, y, px: 50 + (x - 50) * f, py: 47 + (y - 50) * f, up: y < 40 };
  });
  return pos;
}

export function card(c, o = {}) {
  const cls = ['card', o.cls || ''];
  if (!c) return `<${o.btn ? 'button' : 'div'} class="${cls.join(' ')} back"${o.btn ? ` data-k="${o.k}" ${o.dis ? 'disabled' : ''} aria-label="Carta ${o.k + 1}"` : ''}${o.style ? ` style="${o.style}"` : ''}>${o.q ? '<i>?</i>' : ''}</${o.btn ? 'button' : 'div'}>`;
  const red = c[1] === 'h' || c[1] === 'd', r = c[0] === 'T' ? '10' : c[0];
  if (red) cls.push('red');
  const inner = `<span class="r">${r}</span><span class="su">${SYM[c[1]]}</span><span class="big">${SYM[c[1]]}</span>`;
  if (o.btn) return `<button class="${cls.join(' ')}" data-k="${o.k}" ${o.dis ? 'disabled' : ''}${o.style ? ` style="${o.style}"` : ''} aria-label="Jogar ${r}${SYM[c[1]]}">${inner}</button>`;
  return `<div class="${cls.join(' ')}"${o.style ? ` style="${o.style}"` : ''}>${inner}</div>`;
}

export function timer(deadline, totalS) {
  if (!deadline || !totalS) return '';
  const total = totalS * 1000, el = Math.max(0, total - (deadline - clock.now()));
  return `<span class="tb-timer"><i style="animation-duration:${total}ms;animation-delay:-${el}ms"></i></span>`;
}

// Monta a mesa e devolve utilitários: caras com expressão, falas, arremessos, carimbos e fila de efeitos.
export function createTable(root, { theme, ctx }) {
  root.innerHTML = `<div class="tb ${theme}"><div class="tb-stage" id="tbStage"><div class="table table3d" id="tbTable">
    <div class="tb-top"></div><div class="tb-mid" id="tbMid"></div><div id="tbPlays"></div><div id="tbSeats"></div><div id="tbFx"></div>
    <div class="tb-over" id="tbOver" hidden><div id="tbOverIn"></div></div></div></div>
    <div class="tb-hand" id="tbHand"></div><div class="tb-ctrl" id="tbCtrl"></div><div class="tb-foot" id="tbFoot"></div>
    <div class="tb-spect" id="tbSpect" hidden></div><ul class="log" id="tbLog"></ul></div>`;
  const q = id => root.querySelector('#' + id);
  const expr = {};
  let V = null, lastFx = null;
  const timers = new Set();
  const later = (f, ms) => { const t = setTimeout(() => { timers.delete(t); f(); }, Math.max(0, ms)); timers.add(t); };

  const seatEl = s => q('tbSeats')?.querySelector(`[data-seat="${s}"]`);
  const faceEl = s => seatEl(s)?.querySelector('.toon');
  const faceSvg = (s, info) => toon(lookOf(info), expr[s] || 'none');
  function setExpr(s, e, ms = 1500) {
    expr[s] = e;
    const el = faceEl(s);
    if (el && V) el.innerHTML = faceSvg(s, V.seats[s]);
    const k = Math.random(); expr['k' + s] = k;
    later(() => { if (expr['k' + s] === k) { expr[s] = 'none'; const f = faceEl(s); if (f && V) f.innerHTML = faceSvg(s, V.seats[s]); } }, ms);
  }
  const talkRaw = createTalk(s => seatEl(s));
  const MOODEXP = { shout: 'shout', mock: 'laugh', brag: 'smug', sad: 'sad', normal: 'smug' };
  function talk(s, text, mood = 'normal') {
    const info = V?.seats[s];
    if (talkRaw(s, text, mood, info?.bot ? voiceOf(info.ch) : 0)) setExpr(s, MOODEXP[mood] || 'smug', 1600);
  }
  function stamp(text, small) {
    const d = document.createElement('div');
    d.className = 'tb-stamp' + (small ? ' small' : '');
    d.textContent = text;
    q('tbFx').append(d);
    later(() => d.remove(), 1400);
    if (!small) shake(q('tbStage'));
  }
  const throws = createThrows({
    anchor: s => faceEl(s), send: ctx.send, stage: q('tbStage'),
    onHit: (s, nice, line) => { setExpr(s, nice ? 'love' : 'hit', 1600); if (line) later(() => talk(s, line, nice ? 'normal' : 'sad'), 250); },
  });
  throws.setMe(() => V?.me.seat ?? -1);
  q('tbSeats').addEventListener('click', e => {
    const f = e.target.closest('.toon');
    if (!f || !V) return;
    const s = +f.closest('[data-seat]').dataset.seat;
    if (s !== V.me.seat) throws.menu(s, f);
  });

  // Fila de efeitos do anfitrião (falas, carimbos, sons) tocada na hora marcada.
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
        else if (e.k === 'deal') for (let k = 0; k < 8; k++) sfx('flick', k * 0.07);
        play?.(e);
      };
      if (wait > 20) later(go, wait); else go();
    }
  }

  function seatsHtml(view, pos, extra) {
    return view.seats.map((s, i) => {
      if (!s || !pos[i]) return '';
      const P = pos[i], x = extra(i) || {};
      return `<div class="tb-seat${P.up ? ' up' : ''}${i === view.me.seat ? ' me' : ''}${x.cls ? ' ' + x.cls : ''}" style="left:${P.x}%;top:${P.y}%" data-seat="${i}">
        ${x.above || ''}<button class="toon" aria-label="${i === view.me.seat ? 'Você' : 'Jogar algo em ' + esc(s.name)}">${faceSvg(i, s)}</button>
        <div class="tb-name"><b>${esc(s.name)}${s.away ? ' 💤' : ''}</b>${x.info ? `<span>${x.info}</span>` : ''}</div>${x.timer || ''}${x.below || ''}</div>`;
    }).join('');
  }

  function overlay(html) { const o = q('tbOver'); if (!html) { o.hidden = true; return; } q('tbOverIn').innerHTML = html; o.hidden = false; }
  function countdown(nextAt) { return Math.max(0, Math.ceil((nextAt - clock.now()) / 1000)); }

  root.addEventListener('click', e => {
    const op = e.target.closest('[data-op]'); if (op) ctx.send(op.dataset.op);
    const sit = e.target.closest('[data-sit]'); if (sit) ctx.send('sit', { seat: +sit.dataset.sit });
  });

  function spectate(view) {
    const sp = q('tbSpect');
    if (view.me.seat >= 0 || view.status !== 'playing') { sp.hidden = true; return; }
    const bots = view.seats.map((s, i) => (s && s.bot ? i : -1)).filter(i => i >= 0);
    sp.innerHTML = `<span>Você está assistindo.</span>${bots.map(i => `<button class="btn line small" data-sit="${i}">Assumir ${esc(view.seats[i].name)}</button>`).join('')}`;
    sp.hidden = false;
  }
  function rankingHtml(view, list, fmt) {
    const w = list[0], me = view.me.seat;
    return `<h2>${w === me ? 'Você ganhou!' : `${esc(view.seats[w]?.name || '?')} ganhou!`}</h2>
      <ol class="rank">${list.map((i, k) => `<li><span>${k + 1}º ${esc(view.seats[i]?.name || '—')}</span><span>${fmt(i)}</span></li>`).join('')}</ol>
      ${view.host ? '<div class="row center"><button class="btn gold" data-op="restart">Jogar de novo</button><button class="btn line" data-op="lobby">Voltar ao lobby</button></div>' : '<p>Esperando o anfitrião decidir a revanche…</p>'}`;
  }

  return {
    q, later, setExpr, talk, stamp, runFx, seatsHtml, overlay, countdown, spectate, rankingHtml,
    seatEl, stage: () => q('tbStage'),
    set view(v) { V = v; }, get view() { return V; },
    throws,
    destroy() { timers.forEach(clearTimeout); timers.clear(); throws.destroy(); },
  };
}
