// Tela do Rabisco do Pato: folha de desenho, ferramentas de quem desenha, placar e chat de palpites.
import { esc, clock } from './ui.js';
import { W, H, COLORS, SIZES, enc, dec } from '../lib/rabisco.js';
import { toon } from './toons.js';
import { lookOf, voiceOf } from '../lib/cast.js';
import { sfx } from './truco-view.js';
import { createTalk, createThrows } from './fun.js';

const rid = () => 'h' + Math.random().toString(36).slice(2, 8);

export function mount(root, ctx) {
  root.innerHTML = `<div class="rb">
    <div class="rb-top"><span class="rb-round" id="rbRound"></span><div class="rb-word" id="rbWord"></div><span class="rb-time" id="rbTime"></span></div>
    <div class="rb-bar"><i id="rbBar"></i></div>
    <div class="rb-main">
      <div class="rb-left">
        <div class="rb-paper" id="rbPaper"><canvas id="rbCv" width="${W}" height="${H}" aria-label="Folha de desenho"></canvas><div class="rb-over" id="rbOver"></div></div>
        <div class="rb-tools" id="rbTools" hidden></div>
      </div>
      <aside class="rb-side">
        <ol class="rb-players" id="rbPlayers"></ol>
        <div class="rb-chat"><ul id="rbChat" aria-live="polite"></ul>
          <form id="rbForm" autocomplete="off"><input id="rbIn" maxlength="60" placeholder="Seu palpite…" enterkeyhint="send"><button class="btn felt small">Chutar</button></form></div>
      </aside>
    </div></div>`;
  const q = id => root.querySelector('#' + id);
  const cv = q('rbCv'), c2 = cv.getContext('2d');
  let V = null, G = null, me = -1, dead = false, lastFx = null, sig = '', overKey = '';
  const tool = { c: 0, w: 1, erase: false };
  let cur = null; const pending = [];
  const rowEl = s => q('rbPlayers').querySelector(`[data-seat="${s}"]`);
  const talk = createTalk(s => rowEl(s), { info: true });

  // ---------- desenho ----------
  function line(pts, c, w) {
    c2.strokeStyle = c2.fillStyle = COLORS[c] || COLORS[0];
    c2.lineWidth = SIZES[w] || SIZES[1];
    c2.lineCap = 'round'; c2.lineJoin = 'round';
    if (pts.length === 1) { c2.beginPath(); c2.arc(pts[0][0], pts[0][1], c2.lineWidth / 2, 0, Math.PI * 2); c2.fill(); return; }
    c2.beginPath(); c2.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c2.lineTo(pts[i][0], pts[i][1]);
    c2.stroke();
  }
  function redraw() {
    c2.fillStyle = '#fff'; c2.fillRect(0, 0, W, H);
    const mine = new Set(pending.map(p => p.id));
    for (const [id, c, w, p] of G?.strokes || []) if (!mine.has(id)) line(dec(p), c, w);
    for (const p of pending) line(p.pts, p.c, p.w);
  }
  function confirm() {
    const now = Date.now();
    for (let k = pending.length - 1; k >= 0; k--) {
      const p = pending[k];
      if (p === cur) continue;
      const s = G.strokes.find(x => x[0] === p.id);
      if ((s && s[3].length / 4 >= p.pts.length) || now - p.at > 6000 || !G.can.draw) pending.splice(k, 1);
    }
  }
  const pt = e => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(W, (e.clientX - r.left) / r.width * W)), Math.max(0, Math.min(H, (e.clientY - r.top) / r.height * H))]; };
  function flush() {
    if (!cur || cur.pts.length <= cur.sent) return;
    const chunk = cur.pts.slice(cur.sent);
    cur.sent = cur.pts.length;
    ctx.act({ t: 'draw', id: cur.id, c: cur.c, w: cur.w, p: chunk.map(([x, y]) => enc(x, y)).join('') });
  }
  const pump = setInterval(flush, 140);
  cv.addEventListener('pointerdown', e => {
    if (!G?.can.draw) return;
    e.preventDefault();
    cv.setPointerCapture?.(e.pointerId);
    cur = { id: rid(), c: tool.erase ? 1 : tool.c, w: tool.erase ? Math.max(2, tool.w) : tool.w, pts: [pt(e)], sent: 0, at: Date.now() };
    pending.push(cur);
    line(cur.pts, cur.c, cur.w);
  });
  cv.addEventListener('pointermove', e => {
    if (!cur) return;
    for (const ev of e.getCoalescedEvents?.() || [e]) {
      const p = pt(ev), last = cur.pts[cur.pts.length - 1];
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 4) continue;
      cur.pts.push(p);
      line([last, p], cur.c, cur.w);
      if (cur.pts.length - cur.sent > 380) flush();
    }
  });
  const up = () => { if (!cur) return; flush(); cur.at = Date.now(); cur = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('lostpointercapture', up);

  function tools() {
    const t = q('rbTools');
    t.hidden = !G.can.draw;
    if (t.hidden) return;
    t.innerHTML = `<div class="rb-colors">${COLORS.map((c, i) => (i === 1 ? '' : `<button class="rb-sw${!tool.erase && tool.c === i ? ' on' : ''}" data-c="${i}" style="--c:${c}" aria-label="Cor ${i}"></button>`)).join('')}</div>
      <div class="rb-sizes">${SIZES.map((s, i) => `<button class="rb-sz${tool.w === i ? ' on' : ''}" data-w="${i}" aria-label="Espessura ${i + 1}"><i style="width:${Math.min(26, 4 + s / 2)}px;height:${Math.min(26, 4 + s / 2)}px"></i></button>`).join('')}
      <button class="rb-tool${tool.erase ? ' on' : ''}" data-tool="erase" title="Borracha">🧽</button><button class="rb-tool" data-tool="undo" title="Desfazer">↩️</button><button class="rb-tool" data-tool="clear" title="Limpar tudo">🗑️</button></div>`;
  }
  q('rbTools').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.c) { tool.c = +b.dataset.c; tool.erase = false; }
    else if (b.dataset.w) tool.w = +b.dataset.w;
    else if (b.dataset.tool === 'erase') tool.erase = !tool.erase;
    else if (b.dataset.tool === 'undo') { pending.length = 0; ctx.act({ t: 'undo' }); }
    else if (b.dataset.tool === 'clear') { pending.length = 0; ctx.act({ t: 'clear' }); }
    tools();
  });

  // ---------- telas ----------
  const name = s => esc(V.seats[s]?.name || '?');
  function render() {
    if (!G || dead) return;
    q('rbRound').textContent = G.turn >= 0 && G.phase !== 'over' ? `Rodada ${G.turn + 1}/${G.turns}` : '';
    const w = q('rbWord');
    if (G.phase === 'draw' && G.can.draw) w.innerHTML = `<small>Desenhe:</small> <b>${esc(G.word)}</b>`;
    else if (G.phase === 'draw' && G.word) w.innerHTML = `<b class="ok">${esc(G.word)}</b> <small>✓ você acertou</small>`;
    else if (G.phase === 'draw') w.innerHTML = `<span class="mask">${[...G.mask].map(ch => (ch === ' ' ? '<i class="sp"></i>' : `<i>${ch === '_' ? '' : esc(ch)}</i>`)).join('')}</span><small>${G.mask.replace(/[ -]/g, '').length} letras</small>`;
    else if (G.phase === 'reveal') w.innerHTML = `<small>Era:</small> <b>${esc(G.word)}</b>`;
    else w.textContent = G.phase === 'over' ? 'Fim de jogo!' : '';
    // jogadores
    const order = V.seats.map((s, i) => (s ? i : -1)).filter(i => i >= 0).sort((a, b) => G.score[b] - G.score[a]);
    q('rbPlayers').innerHTML = order.map((i, k) => {
      const s = V.seats[i], got = G.guessed.includes(i), drawing = i === G.drawer && G.phase !== 'over';
      const gain = G.gain[i] ? `<em>+${G.gain[i]}</em>` : '';
      return `<li class="${got ? 'got' : ''}${drawing ? ' drawing' : ''}${i === me ? ' me' : ''}" data-seat="${i}"><span class="pos">${k + 1}</span><button class="toon" aria-label="${esc(s.name)}">${toon(lookOf(s), got ? 'laugh' : drawing ? 'smug' : 'none')}</button>
        <span class="who"><b>${esc(s.name)}${i === me ? ' (você)' : ''}</b><small>${G.score[i]} pts ${gain}</small></span>${drawing ? '<span class="tag">✏️</span>' : got ? '<span class="tag">✓</span>' : ''}${s.away ? '<span class="tag">💤</span>' : ''}</li>`;
    }).join('');
    // chat
    const ul = q('rbChat'), atBottom = ul.scrollTop + ul.clientHeight >= ul.scrollHeight - 30;
    ul.innerHTML = G.chat.map(m => (m.k === 'sys' || m.k === 'ok') ? `<li class="${m.k}">${esc(m.t)}</li>` : `<li class="${m.k}"><b>${m.s >= 0 ? name(m.s) : ''}:</b> ${esc(m.t)}</li>`).join('') || '<li class="sys">Os palpites aparecem aqui.</li>';
    if (atBottom) ul.scrollTop = ul.scrollHeight;
    const inp = q('rbIn');
    inp.disabled = !G.can.guess;
    inp.placeholder = me < 0 ? 'Você está assistindo' : G.can.draw ? 'Você está desenhando 🎨' : G.phase === 'draw' && G.word ? 'Converse com quem acertou…' : 'Seu palpite…';
    tools();
    // camada por cima da folha
    const key = `${G.phase}|${G.turn}|${!!G.choices}|${V.status}`;
    if (key !== overKey) { overKey = key; q('rbOver').innerHTML = overlay(); }
    q('rbOver').hidden = !q('rbOver').innerHTML;
    cv.classList.toggle('can', !!G.can.draw);
    const s2 = G.strokes.length + ':' + (G.strokes[G.strokes.length - 1]?.[3].length || 0);
    confirm();
    if (s2 !== sig || pending.length) { sig = s2; redraw(); }
    clockTick();
  }
  function overlay() {
    if (G.phase === 'start') return '<div class="rb-card"><div class="big">✏️🦆</div><h2>Rabisco do Pato</h2><p>Preparando os lápis…</p></div>';
    if (G.phase === 'choose') {
      if (G.choices) return `<div class="rb-card"><h2>Sua vez de desenhar!</h2><p>Escolha uma palavra:</p><div class="rb-pick">${G.choices.map((w, k) => `<button class="btn gold" data-pick="${k}">${esc(w)}</button>`).join('')}</div></div>`;
      const s = V.seats[G.drawer];
      return `<div class="rb-card"><span class="face">${toon(lookOf(s), 'smug')}</span><p><b>${name(G.drawer)}</b> está escolhendo a palavra…</p></div>`;
    }
    if (G.phase === 'reveal') {
      const gains = Object.entries(G.gain).sort((a, b) => b[1] - a[1]);
      return `<div class="rb-card reveal"><p>A palavra era</p><h2>${esc(G.word)}</h2>${gains.length ? `<ul>${gains.map(([s, p]) => `<li><span>${name(+s)}${+s === G.drawer ? ' ✏️' : ''}</span><b>+${p}</b></li>`).join('')}</ul>` : '<p>Ninguém acertou! 😅</p>'}</div>`;
    }
    if (G.phase === 'over' && G.ranking) {
      const medal = ['🥇', '🥈', '🥉'];
      return `<div class="rb-card over"><h2>${G.ranking[0] === me ? 'Você venceu! 🏆' : `${name(G.ranking[0])} venceu!`}</h2><ol>${G.ranking.map((s, k) => `<li><span class="m">${medal[k] || k + 1}</span><span class="face">${toon(lookOf(V.seats[s]), k === 0 ? 'laugh' : 'none')}</span><span class="n">${name(s)}</span><b>${G.score[s]}</b></li>`).join('')}</ol>
        ${V.host ? '<div class="row center"><button class="btn gold" data-op="restart">Jogar de novo</button><button class="btn line" data-op="lobby">Lobby</button></div>' : '<p>Esperando o anfitrião…</p>'}</div>`;
    }
    return '';
  }
  function clockTick() {
    if (!G) return;
    const left = G.deadline && G.phase !== 'over' ? Math.max(0, G.deadline - clock.now()) : 0;
    q('rbTime').textContent = left ? Math.ceil(left / 1000) + 's' : '';
    q('rbTime').classList.toggle('hurry', G.phase === 'draw' && left < 10000 && left > 0);
    q('rbBar').style.width = G.total && left ? Math.min(100, left / G.total * 100) + '%' : '0%';
  }
  const timer = setInterval(clockTick, 250);

  root.addEventListener('click', e => {
    const p = e.target.closest('[data-pick]'); if (p) { ctx.act({ t: 'pick', k: +p.dataset.pick }); return; }
    const op = e.target.closest('[data-op]'); if (op) ctx.send(op.dataset.op);
  });
  q('rbForm').onsubmit = e => { e.preventDefault(); const v = q('rbIn').value.trim(); if (v) { ctx.act({ t: 'guess', text: v }); q('rbIn').value = ''; } };
  const throws = createThrows({ anchor: s => rowEl(s)?.querySelector('.toon'), send: ctx.send, stage: root, onHit: () => {} });
  throws.setMe(() => me);
  q('rbPlayers').addEventListener('click', e => { const f = e.target.closest('.toon'); if (!f) return; const s = +f.closest('[data-seat]').dataset.seat; if (s !== me) throws.menu(s, f); });

  function runFx() {
    const nowHost = clock.now();
    if (lastFx === null) lastFx = Math.max(0, ...G.fx.filter(e => e.at < nowHost - 1500).map(e => e.id));
    for (const e of G.fx) {
      if (e.id <= lastFx) continue;
      lastFx = e.id;
      setTimeout(() => {
        if (dead) return;
        if (e.k === 'sfx') sfx(e.s);
        else if (e.k === 'say') { const s = V.seats[e.s]; talk(e.s, e.t, 'normal', s?.bot ? voiceOf(s.ch) : 0); }
        else if (e.k === 'ok') {
          sfx(e.s === me ? 'ding' : 'pop');
          const r = rowEl(e.s); if (r) { r.classList.add('flash'); setTimeout(() => r.classList.remove('flash'), 1200); }
          if (e.s === me) { const b = document.createElement('div'); b.className = 'rb-stamp'; b.textContent = `Acertou! +${e.pts}`; q('rbPaper').append(b); setTimeout(() => b.remove(), 1800); }
        }
      }, Math.max(0, clock.toLocal(e.at) - Date.now()));
    }
  }

  return {
    update(view) {
      V = view; G = view.g; me = view.me.seat;
      render(); runFx(); throws.update(view);
      return { myTurn: !!(G.can.pick || (G.can.draw && !G.strokes.length)) };
    },
    destroy() { dead = true; clearInterval(timer); clearInterval(pump); throws.destroy(); },
  };
}
