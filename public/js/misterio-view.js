// Tela do Mistério do Pão de Queijo: planta da casa, palpites, cartas e bloquinho de anotações.
import { esc } from './ui.js';
import { SUSPECTS, ITEMS, PLACES, cardName } from '../lib/misterio.js';
import { toon } from './toons.js';
import { lookOf } from '../lib/cast.js';
import { createThrows, createTalk } from './fun.js';
import { sfx } from './truco-view.js';
import { clock, confirmDialog } from './ui.js';

const face = key => toon(lookOf({ ch: key }), 'none');
function cardHtml(c, extra = '') {
  const [t, id] = c.split(':');
  if (t === 's') return `<div class="ms-card s${extra}">${face(id)}<b>${esc(cardName(c))}</b></div>`;
  if (t === 'p') return `<div class="ms-card p${extra}"><i class="pic" style="background-image:url(/img/ms-${id}.webp)"></i><b>${esc(cardName(c))}</b></div>`;
  const e = ITEMS.find(x => x[0] === id)[1];
  return `<div class="ms-card ${t}${extra}"><span class="e">${e}</span><b>${esc(cardName(c))}</b></div>`;
}

export function mount(root, ctx) {
  root.innerHTML = `<div class="ms"><div class="ms-players" id="msPlayers"></div>
    <div class="ms-msg" id="msMsg"></div>
    <div class="ms-house table3d" id="msHouse"></div>
    <div class="ms-panel" id="msPanel"></div>
    <div class="ms-hand"><h3>Suas cartas</h3><div id="msHand"></div></div>
    <details class="ms-notes" open><summary>📒 Bloquinho de anotações</summary><div id="msNotes"></div><small>Toque pra marcar: ✗ não foi · ✓ foi · ? dúvida. O que você já viu aparece marcado sozinho.</small></details>
    <ul class="log" id="msLog"></ul><div id="msOver"></div></div>`;
  const q = id => root.querySelector('#' + id);
  let V = null, G = null, me = -1, sel = { s: null, i: null, p: null }, notes = {}, lastFx = null, dead = false, notesKey = '';
  const seatEl = s => q('msPlayers')?.querySelector(`[data-seat="${s}"]`);
  const talk = createTalk(s => seatEl(s));
  const loadNotes = () => { try { notes = JSON.parse(localStorage.getItem(notesKey) || '{}'); } catch { notes = {}; } };
  const saveNotes = () => { try { localStorage.setItem(notesKey, JSON.stringify(notes)); } catch { /* sem armazenamento */ } };

  function render() {
    if (!G || dead) return;
    q('msPlayers').innerHTML = G.players.map(s => {
      const info = V.seats[s] || {}, out = G.out.includes(s);
      return `<div class="ms-pl${G.turn === s && G.phase !== 'over' ? ' act' : ''}${out ? ' out' : ''}${G.sugg?.shower === s ? ' showing' : ''}" data-seat="${s}">
        <button class="toon" aria-label="${s === me ? 'Você' : 'Jogar algo em ' + esc(info.name)}">${toon(lookOf(info), 'none')}</button>
        <b>${esc(info.name)}${s === me ? ' (você)' : ''}</b><small>${out ? 'fora 🙈' : `${Array.isArray(G.hands[s]) ? G.hands[s].length : G.hands[s]} cartas`}</small></div>`;
    }).join('');
    q('msMsg').textContent = G.msg;
    // casa
    const myTurn = G.can.suggest || G.can.end;
    q('msHouse').innerHTML = PLACES.map(([id, e, n]) => {
      const here = G.players.filter(s => G.where[s] === 'p:' + id);
      return `<button class="ms-room${sel.p === 'p:' + id ? ' on' : ''}${G.sugg?.p === 'p:' + id && G.phase !== 'turn' ? ' hot' : ''}" data-p="p:${id}" ${myTurn ? '' : 'tabindex="-1"'}>
        <span class="e">${e}</span><b>${n}</b><span class="tok">${here.map(s => `<i>${toon(lookOf(V.seats[s] || {}), 'none')}</i>`).join('')}</span></button>`;
    }).join('');
    q('msHouse').classList.toggle('pickable', myTurn);
    // painel
    let p = '';
    if (G.can.show) {
      const sg = G.sugg;
      p = `<div class="ms-show"><b>${esc(V.seats[sg.by]?.name)} perguntou: ${esc(cardName(sg.s))}, ${esc(cardName(sg.i))}, ${esc(cardName(sg.p))}.</b><span>Escolha UMA carta pra mostrar só pra ele:</span>
        <div class="row center">${G.can.show.map(c => `<button data-show="${c}">${cardHtml(c)}</button>`).join('')}</div></div>`;
    } else if (G.can.suggest || G.can.end) {
      p = `<div class="ms-pick"><b>Quem foi?</b><div class="row">${SUSPECTS.map(([k, n]) => `<button class="ms-opt${sel.s === 's:' + k ? ' on' : ''}" data-s="s:${k}">${face(k)}<span>${n}</span></button>`).join('')}</div>
        <b>Com o quê?</b><div class="row">${ITEMS.map(([k, e, n]) => `<button class="ms-opt${sel.i === 'i:' + k ? ' on' : ''}" data-i="i:${k}"><span class="e">${e}</span><span>${n}</span></button>`).join('')}</div>
        <b>Onde?</b><p class="hint">${sel.p ? 'Na ' + esc(cardName(sel.p)) : 'Toque num cômodo da casa'}</p>
        <div class="row center">${G.can.suggest ? `<button class="btn gold go" id="msGo" ${sel.s && sel.i && sel.p ? '' : 'disabled'}>Palpitar 🔎</button>` : ''}<button class="btn danger" id="msAcc" ${sel.s && sel.i && sel.p ? '' : 'disabled'}>Acusar! ⚖️</button>${G.can.end ? '<button class="btn line" id="msEnd">Terminar a vez</button>' : ''}</div></div>`;
    } else if (G.phase === 'reveal' && G.sugg) {
      const sg = G.sugg;
      if (sg.by === me) p = sg.shown && sg.shown !== true ? `<div class="ms-reveal"><span>${esc(V.seats[sg.shower]?.name)} te mostrou:</span>${cardHtml(sg.shown, ' big')}</div>` : `<div class="ms-reveal"><span>Ninguém tinha nenhuma dessas cartas! 🤯 Será que…</span></div>`;
      else p = `<div class="ms-reveal"><span>${esc(G.msg)}</span></div>`;
    } else if (G.sugg && G.phase === 'show') p = `<div class="ms-reveal"><span>${esc(V.seats[G.sugg.shower]?.name)} está escolhendo uma carta pra mostrar…</span></div>`;
    q('msPanel').innerHTML = p;
    // mão
    q('msHand').innerHTML = (Array.isArray(G.hands[me]) ? G.hands[me] : []).map(c => cardHtml(c)).join('') || '<p class="hint">Você está só assistindo.</p>';
    // bloquinho
    const mark = c => (G.known.includes(c) ? (Array.isArray(G.hands[me]) && G.hands[me].includes(c) ? 'mine' : 'seen') : notes[c] || '');
    const row = (c, label) => { const m = mark(c); return `<button class="ms-n ${m}" data-n="${c}" ${m === 'mine' || m === 'seen' ? 'disabled' : ''}><span>${label}</span><i>${{ mine: '✗ minha', seen: '✗ vi', x: '✗', ok: '✓', q: '?' }[m] || ''}</i></button>`; };
    q('msNotes').innerHTML = `<div><h4>Quem</h4>${SUSPECTS.map(([k, n]) => row('s:' + k, n)).join('')}</div><div><h4>Com o quê</h4>${ITEMS.map(([k, e, n]) => row('i:' + k, e + ' ' + n)).join('')}</div><div><h4>Onde</h4>${PLACES.map(([k, e, n]) => row('p:' + k, e + ' ' + n)).join('')}</div>`;
    q('msLog').innerHTML = G.log.slice(0, 5).map(x => `<li>${esc(x)}</li>`).join('');
    const o = q('msOver');
    if (V.status === 'ended' && G.secret) {
      if (!o.innerHTML) o.innerHTML = `<div class="ms-over"><div class="box"><h2>Caso resolvido! 🕵️</h2><p>${G.winner === me ? 'Você desvendou o mistério!' : G.winner != null ? esc(V.seats[G.winner]?.name) + ' desvendou!' : 'Ninguém acertou…'}</p>
        <div class="row center">${[G.secret.s, G.secret.i, G.secret.p].map(c => cardHtml(c)).join('')}</div>
        ${V.host ? '<div class="row center"><button class="btn gold" data-op="restart">Jogar de novo</button><button class="btn line" data-op="lobby">Lobby</button></div>' : '<p>Esperando o anfitrião…</p>'}</div></div>`;
    } else o.innerHTML = '';
  }

  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.s) { sel.s = b.dataset.s; render(); return; }
    if (b.dataset.i) { sel.i = b.dataset.i; render(); return; }
    if (b.dataset.p && (G?.can.suggest || G?.can.end)) { sel.p = b.dataset.p; render(); return; }
    if (b.dataset.show) { ctx.act({ t: 'show', card: b.dataset.show }); return; }
    if (b.dataset.n) { const order = ['', 'x', 'ok', 'q']; notes[b.dataset.n] = order[(order.indexOf(notes[b.dataset.n] || '') + 1) % 4]; saveNotes(); render(); return; }
    if (b.id === 'msGo') { ctx.act({ t: 'suggest', ...sel }); return; }
    if (b.id === 'msAcc') {
      const s = sel; if (!s.s || !s.i || !s.p) return;
      if (await confirmDialog({ title: 'Acusar mesmo?', text: `${cardName(s.s)}, com ${cardName(s.i)}, na ${cardName(s.p)}. Se errar, você sai da investigação!`, yes: 'Acusar!', no: 'Pensar mais' })) ctx.act({ t: 'accuse', ...s });
      return;
    }
    if (b.id === 'msEnd') { ctx.act({ t: 'end' }); return; }
    if (b.dataset.op) { ctx.send(b.dataset.op); return; }
    if (b.classList.contains('toon')) { const s = +b.closest('[data-seat]').dataset.seat; if (s !== me) throws.menu(s, b); }
  });
  const throws = createThrows({ anchor: s => seatEl(s)?.querySelector('.toon'), send: ctx.send, stage: root, onHit: () => {} });
  throws.setMe(() => me);

  return {
    update(view) {
      V = view; G = view.g; me = view.me.seat;
      const key = 'ms_notes_' + view.code + '_' + G.players.join('') + (G.secret ? 'x' : '');
      if (key !== notesKey) { notesKey = key; loadNotes(); }
      if (G.phase === 'turn' && G.turn !== me) sel = { s: null, i: null, p: null };
      if (G.can.end && !sel.s && G.sugg) sel = { s: G.sugg.s, i: G.sugg.i, p: G.sugg.p };
      render();
      const nowHost = clock.now();
      if (lastFx === null) lastFx = Math.max(0, ...G.fx.filter(e => e.at < nowHost - 1200).map(e => e.id));
      for (const e of G.fx) {
        if (e.id <= lastFx) continue; lastFx = e.id;
        setTimeout(() => {
          if (dead) return;
          if (e.k === 'sfx') sfx(e.s);
          else if (e.k === 'say') talk(e.s, e.t, e.mood);
          else if (e.k === 'stamp') { const d = document.createElement('div'); d.className = 'tb-stamp' + (e.small ? ' small' : ''); d.textContent = e.t; root.querySelector('.ms').append(d); setTimeout(() => d.remove(), 1400); }
        }, Math.max(0, clock.toLocal(e.at) - Date.now()));
      }
      throws.update(view);
      return { myTurn: !!(G.can.suggest || G.can.show || G.can.end) };
    },
    destroy() { dead = true; throws.destroy(); },
  };
}
