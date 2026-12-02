// Tela de Patópolis: tabuleiro de 24 casas, peões com cara, dados, fofocas e grana voando.
import { esc, clock, toast } from './ui.js';
import { BOARD, GROUPS, houseCost, rentOf } from '../lib/magnata.js';
import { toon } from './toons.js';
import { lookOf } from '../lib/cast.js';
import { sfx } from './truco-view.js';
import { createThrows, createTalk, shake } from './fun.js';

const PCOL = ['#ff5a5f', '#4aa8ff', '#38b000', '#ffc93c', '#b388ff', '#ff8fa3'];
const DIE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
const fmt = n => Math.round(n).toLocaleString('pt-BR');
// casa i → [linha, coluna] na grade 7×7 (0 no canto de baixo à direita, sentido horário pra esquerda)
function cell(i) {
  if (i <= 6) return [6, 6 - i];
  if (i <= 12) return [6 - (i - 6), 0];
  if (i <= 18) return [0, i - 12];
  return [i - 18, 6];
}

export function mount(root, ctx) {
  // carta de Fofoca ilustrada: aparece grande em cima do tabuleiro e some sozinha (ou num toque)
  function fofoca(text) {
    q('mgBoard').querySelector('.mg-fofoca')?.remove();
    const d = document.createElement('button');
    d.className = 'mg-fofoca'; d.type = 'button'; d.setAttribute('aria-label', 'Fofoca: ' + text + '. Toque pra fechar');
    d.innerHTML = `<img src="/img/mg-fofoca.webp" alt="" width="600" height="400"><b>Fofoca!</b><span>${esc(text)}</span>`;
    d.onclick = () => d.remove();
    q('mgBoard').append(d);
    setTimeout(() => d.remove(), 3400);
  }
  root.innerHTML = `<div class="mg"><div class="mg-players" id="mgPlayers"></div>
    <div class="mg-board table3d" id="mgBoard"><div class="mg-center" id="mgCenter"></div><div id="mgPawns"></div></div>
    <ul class="log" id="mgLog"></ul><div id="mgOver"></div></div>`;
  const q = id => root.querySelector('#' + id);
  let V = null, G = null, me = -1, D = null, lastMove = 0, lastFx = null, dead = false, anim = false;
  const colorOf = s => PCOL[G.players.indexOf(s) % PCOL.length];
  const plEl = s => q('mgPlayers')?.querySelector(`[data-seat="${s}"]`);
  const talk = createTalk(s => plEl(s));

  // casas do tabuleiro (fixas)
  q('mgBoard').insertAdjacentHTML('afterbegin', BOARD.map((b, i) => {
    const [r, c] = cell(i), corner = i % 6 === 0;
    return `<div class="mg-sq${corner ? ' corner' : ''} ${b[1]}" data-i="${i}" style="grid-row:${r + 1};grid-column:${c + 1}">${b[2] ? `<i class="band" style="background:${GROUPS[b[2]]}"></i>` : ''}<span class="e">${b[5]}</span><b>${esc(b[0])}</b><small class="pr">${b[1] === 'prop' ? fmt(b[3]) : b[1] === 'tax' ? '−' + fmt(b[3]) : ''}</small><span class="own"></span></div>`;
  }).join(''));

  function placePawns() {
    if (!G || !D) return;
    const byCell = {};
    G.players.forEach(s => { if (!G.out.includes(s)) (byCell[D[s]] ||= []).push(s); });
    q('mgPawns').innerHTML = G.players.filter(s => !G.out.includes(s)).map(s => {
      const [r, c] = cell(D[s]), grp = byCell[D[s]], k = grp.indexOf(s), n = grp.length;
      const x = (c + 0.5) / 7 * 100 + (k - (n - 1) / 2) * 3.2, y = (r + 0.62) / 7 * 100 + (k % 2 ? 1.5 : -1.5);
      return `<div class="mg-pawn${G.turn === s ? ' act' : ''}${G.jail[s] ? ' jail' : ''}" style="left:${x}%;top:${y}%;--pc:${colorOf(s)}" data-seat="${s}">${toon(lookOf(V.seats[s] || {}), 'none')}</div>`;
    }).join('');
  }
  async function animate(m) {
    anim = true;
    if (m.jail || m.steps === 0) { D[m.s] = G.pos[m.s]; placePawns(); sfx('whoosh'); }
    else {
      await new Promise(r => setTimeout(r, 1100)); // dados rolando
      const dir = m.steps > 0 ? 1 : -1;
      for (let k = 1; k <= Math.abs(m.steps); k++) { if (dead) return; D[m.s] = (m.from + dir * k + 24) % 24; placePawns(); sfx('flick'); await new Promise(r => setTimeout(r, 170)); }
    }
    D = G.pos.slice(); anim = false; render();
  }
  function moneyFx(s, v) {
    const el = plEl(s); if (!el) return;
    const d = document.createElement('span'); d.className = 'mg-money ' + (v >= 0 ? 'up' : 'down'); d.textContent = (v >= 0 ? '+' : '−') + fmt(Math.abs(v));
    el.append(d); setTimeout(() => d.remove(), 1500);
  }
  function render() {
    if (!G || dead) return;
    q('mgPlayers').innerHTML = G.players.map(s => {
      const info = V.seats[s] || {}, out = G.out.includes(s), w = (G.worth.find(x => x[0] === s) || [0, 0])[1];
      return `<div class="mg-pl${G.turn === s && G.phase !== 'over' ? ' act' : ''}${out ? ' out' : ''}" data-seat="${s}" style="--pc:${colorOf(s)}">
        <button class="toon" aria-label="${s === me ? 'Você' : 'Jogar algo em ' + esc(info.name)}">${toon(lookOf(info), out ? 'sad' : 'none')}</button>
        <div><b>${esc(info.name)}${s === me ? ' (você)' : ''}</b><span class="cash">${out ? 'falido 💸' : '🪙 ' + fmt(G.cash[s])}</span><small>${G.jail[s] ? '🦆 na Lagoa · ' : ''}patrimônio ${fmt(w)}</small></div></div>`;
    }).join('');
    // donos e casas
    q('mgBoard').querySelectorAll('.mg-sq').forEach(sq => {
      const i = +sq.dataset.i, o = G.owner[i], own = sq.querySelector('.own');
      sq.style.setProperty('--oc', o != null ? colorOf(o) : 'transparent');
      sq.classList.toggle('owned', o != null);
      sq.classList.toggle('here', G.pos[G.turn] === i && !anim);
      sq.classList.toggle('can-build', !anim && G.can.build.includes(i));
      sq.title = G.can.build.includes(i) ? `Construir casa (−${fmt(houseCost(i))})` : '';
      own.innerHTML = o != null ? `${'🏠'.repeat(G.houses[i] || 0)}<em>${fmt(rentOf(G, i))}</em>` : '';
    });
    placePawns();
    // centro
    const c = G.can, b = [];
    if (c.roll) b.push('<button class="btn gold" data-a="roll">🎲 Jogar dados</button>');
    if (c.bail) b.push('<button class="btn line" data-a="bail">Pagar o bote (50)</button>');
    if (c.skip) b.push(`<button class="btn felt" data-a="buy" ${c.buy ? '' : 'disabled'}>Comprar ${esc(BOARD[G.offer][0])} por ${fmt(BOARD[G.offer][3])}</button><button class="btn line" data-a="skip">Não comprar</button>`);
    if (c.build.length && c.build.length <= 2) c.build.forEach(i => b.push(`<button class="btn line small" data-a="build" data-i="${i}">🏠 Construir em ${esc(BOARD[i][0])} (−${fmt(houseCost(i))})</button>`));
    if (c.end) b.push('<button class="btn gold" data-a="end">Terminar a vez</button>');
    const who = V.seats[G.turn]?.name || '';
    q('mgCenter').innerHTML = `<div class="mg-hud"><h2>Patópolis</h2><div class="mg-dice">${DIE[G.dice[0]]}${DIE[G.dice[1]]}</div>
      ${G.card ? `<div class="mg-card"><img src="/img/mg-fofoca.webp" alt="" width="36" height="24">${esc(G.card.t)}</div>` : ''}
      <p class="mg-msg">${esc(G.turn === me && G.phase === 'roll' ? (G.jail[me] ? 'Você está na Lagoa: tire dupla ou pague o bote.' : 'Sua vez! Jogue os dados.') : G.msg || `Vez de ${who}`)}</p>
      <div class="mg-act">${anim ? '' : b.join('')}</div>${!anim && c.build.length > 2 ? '<small class="mg-hint">🔨 Toque num imóvel seu que está brilhando pra construir uma casinha</small>' : ''}<small class="mg-round">Rodada ${G.round}${G.rounds ? ` de ${G.rounds}` : ''}</small></div>`;
    q('mgLog').innerHTML = G.log.slice(0, 5).map(x => `<li>${esc(x)}</li>`).join('');
    const o = q('mgOver');
    if (V.status === 'ended' && G.ranking) {
      if (!o.innerHTML) o.innerHTML = `<div class="mg-over"><div class="box"><h2>${G.winner === me ? 'Você é o magnata! 🏆' : esc(V.seats[G.winner]?.name) + ' é o magnata! 🏆'}</h2>
        <ol class="rank">${G.ranking.map((s, k) => `<li><span>${k + 1}º ${esc(V.seats[s]?.name)}</span><span>${G.out.includes(s) ? 'falido' : '🪙 ' + fmt((G.worth.find(x => x[0] === s) || [0, 0])[1])}</span></li>`).join('')}</ol>
        ${V.host ? '<div class="row center"><button class="btn gold" data-op="restart">Jogar de novo</button><button class="btn line" data-op="lobby">Lobby</button></div>' : '<p>Esperando o anfitrião…</p>'}</div></div>`;
    } else o.innerHTML = '';
  }
  root.addEventListener('click', e => {
    const sq = e.target.closest('.mg-sq.can-build');
    if (sq) { sq.classList.remove('can-build'); ctx.act({ t: 'build', i: +sq.dataset.i }); return; }
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.a) { b.disabled = true; ctx.act({ t: b.dataset.a, i: b.dataset.i != null ? +b.dataset.i : undefined }); return; }
    if (b.dataset.op) { ctx.send(b.dataset.op); return; }
    if (b.classList.contains('toon')) { const s = +b.closest('[data-seat]').dataset.seat; if (s !== me) throws.menu(s, b); }
  });
  const throws = createThrows({ anchor: s => plEl(s)?.querySelector('.toon'), send: ctx.send, stage: root, onHit: () => {} });
  throws.setMe(() => me);

  return {
    update(view) {
      V = view; G = view.g; me = view.me.seat;
      if (!D || (G.move && G.move.id < lastMove)) { D = G.pos.slice(); lastMove = G.move?.id || 0; }
      if (G.move && G.move.id !== lastMove) { lastMove = G.move.id; animate(G.move); }
      else if (!anim) D = G.pos.slice();
      render();
      const nowHost = clock.now();
      if (lastFx === null) lastFx = Math.max(0, ...G.fx.filter(e => e.at < nowHost - 1200).map(e => e.id));
      for (const e of G.fx) {
        if (e.id <= lastFx) continue; lastFx = e.id;
        setTimeout(() => {
          if (dead) return;
          if (e.k === 'money') moneyFx(e.s, e.v);
          else if (e.k === 'sfx') sfx(e.s);
          else if (e.k === 'say') talk(e.s, e.t, e.mood);
          else if (e.k === 'toast') toast(e.t);
          else if (e.k === 'card') { sfx('ding'); const c = q('mgCenter')?.querySelector('.mg-card'); if (c) { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); } fofoca(e.t); }
          else if (e.k === 'dice') { const d = q('mgCenter')?.querySelector('.mg-dice'); if (d) { d.classList.remove('roll'); void d.offsetWidth; d.classList.add('roll'); } sfx('flick'); }
          else if (e.k === 'stamp') { const d = document.createElement('div'); d.className = 'tb-stamp' + (e.small ? ' small' : ''); d.textContent = e.t; q('mgBoard').append(d); setTimeout(() => d.remove(), 1400); if (!e.small) shake(q('mgBoard')); }
        }, Math.max(0, clock.toLocal(e.at) - Date.now()));
      }
      throws.update(view);
      return { myTurn: !!(G.can.roll || G.can.skip || G.can.end) };
    },
    destroy() { dead = true; throws.destroy(); },
  };
}
