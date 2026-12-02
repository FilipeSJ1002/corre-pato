// Tela do poker (Texas Hold'em). Desenha o estado que chega do anfitrião.
// Mesa e controles vêm do protótipo "Mesa Verde Poker", agora com 2 a 6 lugares.
import { esc, fmt, clock } from './ui.js';
import { toon } from './toons.js';
import { lookOf, voiceOf } from '../lib/cast.js';
import { createTalk, createThrows, shake } from './fun.js';
import { sfx } from './truco-view.js';

const SYM = { s: '♠︎', h: '♥︎', d: '♦︎', c: '♣︎' };
// Ângulos dos lugares (90° = embaixo, sentido horário na tela), com você sempre embaixo.
const ANG = { 2: [90, 270], 3: [90, 210, 330], 4: [90, 180, 270, 0], 5: [90, 162, 234, 306, 18], 6: [90, 150, 210, 270, 330, 30] };

function card(c, anim, d) {
  if (!c) return `<div class="card back ${anim ? 'deal' : ''}" style="--d:${d}ms"></div>`;
  const red = c[1] === 'h' || c[1] === 'd', r = c[0] === 'T' ? '10' : c[0];
  return `<div class="card ${red ? 'red' : ''} ${anim ? 'deal' : ''}" style="--d:${d}ms"><span class="r">${r}</span><span class="su">${SYM[c[1]]}</span><span class="big">${SYM[c[1]]}</span></div>`;
}

export function mount(root, ctx) {
  root.innerHTML = `<div class="pk">
  <div class="table" id="pkTable">
   <div class="rim"><div class="felt"></div></div>
   <div class="mid"><div class="board" id="pkBoard"></div><div class="pot" id="pkPot">Pote 0</div><div class="msg" id="pkMsg" aria-live="polite"></div></div>
   <div id="pkBets"></div>
   <div id="pkSeats"></div>
   <div class="over" id="pkOver" hidden><div id="pkOverIn"></div></div>
  </div>
  <div class="ctrl" id="pkCtrl" data-on="0">
   <button id="pkFold">Desistir</button>
   <button id="pkCall">Passar</button>
   <div class="rz">
    <div class="row"><input type="range" id="pkAmt" min="0" max="100" step="10" aria-label="Valor do aumento"><output id="pkAmtv">0</output></div>
    <div class="q"><button data-q=".5">½ pote</button><button data-q="1">Pote</button><button data-q="all">All-in</button></div>
   </div>
   <button id="pkRaise">Aumentar</button>
  </div>
  <div class="foot" id="pkFoot"></div>
  <div class="spect" id="pkSpect" hidden></div>
  <ul class="log" id="pkLog"></ul>
  <p class="note">Atalhos: F desiste · C paga ou passa · R aumenta</p>
 </div>`;
  const q = id => root.querySelector('#' + id);
  let V = null, G = null, me = -1, lastHand = -1, lastBoard = 0, seenFeed = new Set(), lastReveal = false, lastFx = null;
  const expr = {};
  const seatEl = s => q('pkSeats')?.querySelector(`[data-seat="${s}"]`);
  const faceEl = s => seatEl(s)?.querySelector('.toon');
  function setExpr(s, e, ms = 1500) {
    expr[s] = e; const k = Math.random(); expr['k' + s] = k;
    const f = faceEl(s); if (f && V) f.innerHTML = toon(lookOf(V.seats[s]), e);
    setTimeout(() => { if (expr['k' + s] !== k) return; expr[s] = 'none'; const f2 = faceEl(s); if (f2 && V) f2.innerHTML = toon(lookOf(V.seats[s]), 'none'); }, ms);
  }
  const talkRaw = createTalk(s => seatEl(s));
  const MOODEXP = { shout: 'shout', mock: 'laugh', brag: 'smug', sad: 'sad', normal: 'smug' };
  const talk = (s, t, mood) => { const info = V?.seats[s]; if (talkRaw(s, t, mood, info?.bot ? voiceOf(info.ch) : 0)) setExpr(s, MOODEXP[mood] || 'smug', 1600); };
  function stamp(t) { const tb = q('pkTable'); if (!tb) return; const d = document.createElement('div'); d.className = 'tb-stamp'; d.textContent = t; tb.append(d); setTimeout(() => d.remove(), 1400); shake(tb.parentElement); }
  const throws = createThrows({
    anchor: s => faceEl(s), send: ctx.send, stage: root,
    onHit: (s, nice, line) => { setExpr(s, nice ? 'love' : 'hit', 1600); if (line) setTimeout(() => talk(s, line, nice ? 'normal' : 'sad'), 250); },
  });
  throws.setMe(() => me);
  function runFx() {
    const list = G.fx || [], nowHost = clock.now();
    if (lastFx === null) lastFx = Math.max(0, ...list.filter(e => e.at < nowHost - 1200).map(e => e.id));
    for (const e of list) {
      if (e.id <= lastFx) continue;
      lastFx = Math.max(lastFx, e.id);
      const go = () => { if (e.k === 'say') talk(e.s, e.t, e.mood); else if (e.k === 'stamp') stamp(e.t); else if (e.k === 'sfx') sfx(e.s); };
      const wait = clock.toLocal(e.at) - Date.now();
      if (wait > 20) setTimeout(go, wait); else go();
    }
  }

  function layout() {
    const idx = G.seats.map((s, i) => (s ? i : -1)).filter(i => i >= 0);
    const n = G.seats.length;
    const start = me >= 0 && G.seats[me] ? me : idx[0];
    const order = idx.slice().sort((a, b) => ((a - start + n) % n) - ((b - start + n) % n));
    const ang = ANG[Math.max(2, Math.min(6, order.length))];
    const narrow = matchMedia('(max-width:600px)').matches;
    const pos = {};
    order.forEach((seat, k) => {
      const a = ang[k] * Math.PI / 180;
      let x, y;
      if (narrow) { x = 50 + 32 * Math.cos(a); y = k === 0 ? 89 : 45 + 38 * Math.sin(a); }
      else { x = 50 + 41 * Math.cos(a); y = 50 + 40 * Math.sin(a); }
      pos[seat] = { x, y, bx: 50 + (x - 50) * 0.55, by: 47 + (y - 50) * 0.55 };
    });
    return pos;
  }

  function render() {
    const dealt = G.handNo !== lastHand;
    if (dealt) { lastHand = G.handNo; lastBoard = 0; }
    const pos = layout();
    const winCards = new Set();
    if (G.reveal) G.seats.forEach(p => { if (p && p.best) p.best.forEach(c => winCards.add(c)); });
    q('pkSeats').innerHTML = G.seats.map((p, i) => {
      if (!p) return '';
      const s = V.seats[i] || { name: 'Vago' };
      const P = pos[i];
      const cls = ['pk-seat', P.y < 40 ? 'up' : '', i === me ? 'me' : '', p.folded && !p.out ? 'fold' : '', p.out ? 'gone' : '', i === G.cur ? 'turn' : '', p.win ? 'win' : ''].join(' ');
      const flip = G.reveal && !lastReveal && i !== me;
      const hole = p.hole.map((c, k) => card(c, dealt, (k * 4 + i) * 70).replace('class="card', `class="card${c && winCards.has(c) ? ' best' : ''}${flip && c ? ' flip' : ''}`)).join('');
      let timer = '';
      if (i === G.cur && G.deadline && V.settings.timer) {
        const total = V.settings.timer * 1000, el = Math.max(0, total - (G.deadline - clock.now()));
        timer = `<span class="timer"><i style="animation-duration:${total}ms;animation-delay:-${el}ms"></i></span>`;
      }
      const info = p.res ? `<div class="res">${esc(p.res)}</div>`
        : p.waiting ? '<div class="res muted">entra na próxima</div>'
        : p.folded && !p.out && p.hole.length ? '<div class="res muted">fora da mão</div>'
        : p.last && G.phase === 'bet' ? `<div class="res muted">${esc(p.last)}</div>` : '';
      return `<div class="${cls}" style="left:${P.x}%;top:${P.y}%" data-seat="${i}"><div class="hand">${hole}</div>
        <div class="plate"><button class="toon" aria-label="${i === me ? 'Você' : 'Jogar algo em ' + esc(s.name)}">${toon(lookOf(s), expr[i] || 'none')}</button><span><b>${esc(s.name)}</b><span class="st">${p.out ? 'fora' : fmt(p.chips)}</span></span>${i === G.dealer ? '<i class="dbtn">D</i>' : ''}${s.away ? '<span class="away-dot" title="Ausente — um bot joga por enquanto"></span>' : ''}${timer}</div>
        ${info}</div>`;
    }).join('');
    let b = '';
    for (let k = 0; k < 5; k++) {
      const c = G.board[k];
      b += c ? card(c, k >= lastBoard, (k - lastBoard) * 120).replace('class="card', winCards.has(c) ? 'class="card best' : 'class="card') : '<div class="card slot"></div>';
    }
    q('pkBoard').innerHTML = b; lastBoard = G.board.length;
    q('pkPot').textContent = `Pote ${fmt(G.pot)}`;
    q('pkBets').innerHTML = G.seats.map((p, i) => (p && p.bet && pos[i] ? `<div class="bet" style="left:${pos[i].bx}%;top:${pos[i].by}%"><span class="chip"></span>${fmt(p.bet)}</div>` : '')).join('');
    q('pkMsg').textContent = G.ctl ? (G.ctl.toCall ? `Sua vez: ${fmt(G.ctl.toCall)} para continuar` : 'Sua vez') : G.msg;
    q('pkLog').innerHTML = G.log.slice(0, 6).map(x => `<li>${esc(x)}</li>`).join('');
    controls();
    foot();
    spectate();
    overlay();
    reactions(pos);
  }

  function controls() {
    const c = G.ctl, box = q('pkCtrl');
    if (!c) { box.dataset.on = '0'; return; }
    q('pkCall').textContent = !c.toCall ? 'Passar' : c.toCall >= c.chips ? `All-in ${fmt(c.maxTo)}` : `Pagar ${fmt(c.toCall)}`;
    const amt = q('pkAmt');
    [amt, q('pkRaise'), ...root.querySelectorAll('.q button')].forEach(e => { e.disabled = !c.canRaise; });
    if (box.dataset.on !== '1' || +amt.min !== c.minTo || +amt.max !== c.maxTo) {
      amt.min = c.minTo; amt.max = c.maxTo; amt.step = 1; amt.value = c.minTo;
    }
    showAmt();
    box.dataset.on = '1';
  }
  // Valor escolhido: arredonda para meio big blind, mas o fim do slider é sempre o all-in exato.
  function chosen() {
    const c = G.ctl, v = +q('pkAmt').value, unit = Math.max(1, G.bb / 2);
    if (v >= c.maxTo) return c.maxTo;
    return Math.min(c.maxTo, Math.max(c.minTo, Math.round(v / unit) * unit));
  }
  function showAmt() {
    const c = G?.ctl; if (!c) return;
    const v = chosen();
    q('pkAmtv').textContent = fmt(v);
    q('pkRaise').textContent = v >= c.maxTo ? 'All-in!' : G.curBet ? `Aumentar p/ ${fmt(v)}` : `Apostar ${fmt(v)}`;
  }
  function foot() {
    const f = q('pkFoot');
    if (G.phase !== 'handover') { f.innerHTML = ''; return; }
    const mine = me >= 0 && G.seats[me];
    const canReady = mine && !mine.out && mine.chips > 0;
    const ready = G.ready.includes(me);
    const s = Math.max(0, Math.ceil((G.nextAt - clock.now()) / 1000));
    f.innerHTML = (canReady && !ready ? '<button class="next-btn" id="pkNext">Próxima mão</button>' : '') +
      `<span class="countdown" id="pkCount">${ready ? 'Esperando os outros… ' : 'Próxima mão em '}${s}s</span>`;
    const nb = q('pkNext');
    if (nb) nb.onclick = () => { nb.disabled = true; ctx.act({ t: 'ready' }); };
  }
  function spectate() {
    const sp = q('pkSpect');
    const mine = me >= 0 ? G.seats[me] : null;
    if (V.status !== 'playing') { sp.hidden = true; return; }
    if (me < 0) {
      const free = V.seats.map((s, i) => (!s ? i : -1)).filter(i => i >= 0);
      const bots = V.seats.map((s, i) => (s && s.bot ? i : -1)).filter(i => i >= 0 && G.seats[i] && !G.seats[i].out);
      sp.innerHTML = `<span>Você está assistindo.</span>` +
        free.map(i => `<button class="btn felt small" data-sit="${i}">Sentar no lugar ${i + 1}</button>`).join('') +
        bots.map(i => `<button class="btn line small" data-sit="${i}">Assumir ${esc(V.seats[i].name)}</button>`).join('');
      sp.hidden = false;
    } else if (mine && mine.out) {
      sp.innerHTML = '<span>Suas fichas acabaram — você está assistindo até o fim.</span>';
      sp.hidden = false;
    } else sp.hidden = true;
  }
  function overlay() {
    const o = q('pkOver');
    if (V.status !== 'ended' || !G.ranking) { o.hidden = true; return; }
    const w = G.ranking[0];
    const title = w === me ? 'Você limpou a mesa!' : `${esc(V.seats[w]?.name || '?')} limpou a mesa!`;
    const sub = me >= 0 && w !== me ? `Você terminou em ${G.ranking.indexOf(me) + 1}º lugar.` : `Em ${G.handNo} ${G.handNo === 1 ? "mão" : "mãos"}.`;
    q('pkOverIn').innerHTML = `<h2>${title}</h2><p>${sub}</p>
      <ol class="rank">${G.ranking.map((i, k) => `<li><span>${k + 1}º ${esc(V.seats[i]?.name || '—')}</span><span>${G.seats[i].out ? 'fora' : fmt(G.seats[i].chips)}</span></li>`).join('')}</ol>
      ${V.host ? '<div class="row center"><button class="btn gold" data-op="restart">Jogar de novo</button><button class="btn line" data-op="lobby">Voltar ao lobby</button></div>' : '<p>Esperando o anfitrião decidir a revanche…</p>'}`;
    o.hidden = false;
  }
  function reactions(pos) {
    for (const f of V.feed) {
      if (f.kind !== 'react') continue;
      const key = `${f.t}:${f.pid}:${f.e}`;
      if (seenFeed.has(key)) continue;
      seenFeed.add(key);
      if (clock.now() - f.t > 4000) continue;
      const el = f.seat >= 0 && q('pkSeats').querySelector(`[data-seat="${f.seat}"] .plate`);
      const b = document.createElement('span');
      b.className = 'bubble'; b.textContent = f.e;
      if (el) el.append(b);
      else { b.style.cssText = 'position:absolute;left:50%;top:30%'; q('pkTable').append(b); }
      setTimeout(() => b.remove(), 2700);
    }
  }

  // ---- eventos ----
  const act = a => { q('pkCtrl').dataset.on = '0'; ctx.act(a); };
  q('pkFold').onclick = () => act({ t: 'fold' });
  q('pkCall').onclick = () => act({ t: 'call' });
  q('pkRaise').onclick = () => act({ t: 'raise', to: chosen() });
  q('pkAmt').oninput = showAmt;
  root.querySelectorAll('.q button').forEach(btn => {
    btn.onclick = () => {
      const c = G?.ctl; if (!c) return;
      const k = btn.dataset.q;
      const v = k === 'all' ? c.maxTo : Math.round((G.curBet + (G.pot + G.curBet - c.bet) * +k) / 10) * 10;
      const amt = q('pkAmt');
      amt.value = Math.max(+amt.min, Math.min(+amt.max, v));
      showAmt();
    };
  });
  q('pkSeats').addEventListener('click', e => {
    const f = e.target.closest('.toon'); if (!f || !V) return;
    const s = +f.closest('[data-seat]').dataset.seat;
    if (s !== me) throws.menu(s, f);
  });
  root.addEventListener('click', e => {
    const op = e.target.closest('[data-op]'); if (op) ctx.send(op.dataset.op);
    const sit = e.target.closest('[data-sit]'); if (sit) ctx.send('sit', { seat: +sit.dataset.sit });
  });
  const onKey = e => {
    if (q('pkCtrl').dataset.on !== '1' || e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'f') act({ t: 'fold' });
    else if (e.key === 'c') act({ t: 'call' });
    else if (e.key === 'r' && !q('pkRaise').disabled) act({ t: 'raise', to: chosen() });
  };
  document.addEventListener('keydown', onKey);
  const ticker = setInterval(() => {
    const el = q('pkCount');
    if (el && G) {
      const s = Math.max(0, Math.ceil((G.nextAt - clock.now()) / 1000));
      el.textContent = el.textContent.replace(/\d+s$/, s + 's');
    }
  }, 500);
  const onResize = () => { if (G) render(); };
  addEventListener('resize', onResize);

  return {
    update(view) {
      V = view; G = view.g; me = view.me.seat;
      render();
      lastReveal = G.reveal;
      runFx();
      throws.update(view);
      return { myTurn: !!G.ctl };
    },
    destroy() {
      clearInterval(ticker);
      throws.destroy();
      document.removeEventListener('keydown', onKey);
      removeEventListener('resize', onResize);
    },
  };
}
