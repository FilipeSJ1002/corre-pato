// Tela do Mau-Mau: mesa de plástico amarela de boteco, monte, descarte e muita gritaria.
import { esc } from './ui.js';
import { createTable, layout, card, timer } from './table.js';

const SYM = { s: '♠', h: '♥', d: '♦', c: '♣' }, SNAME = { s: 'Espadas', h: 'Copas', d: 'Ouros', c: 'Paus' };

export function mount(root, ctx) {
  const T = createTable(root, { theme: 'maumau', ctx });
  const q = T.q;
  let V = null, G = null, me = -1, lastRound = -1, lastTop = null, pickK = -1;

  function render() {
    const pos = layout(V.seats, me);
    const dealt = G.roundNo !== lastRound;
    if (dealt) lastRound = G.roundNo;
    q('tbSeats').innerHTML = T.seatsHtml(V, pos, i => {
      if (!G.in[i]) return { info: 'entra na próxima' };
      const n = G.hands[i].length;
      const fan = i !== me ? `<div class="minifan">${G.hands[i].slice(0, 9).map(() => '<i></i>').join('')}</div>` : '';
      const one = G.one && G.one.seat === i ? `<span class="tb-badge ${G.one.called ? 'ok' : 'warn'}">${G.one.called ? 'MAU-MAU!' : '1 carta!'}</span>` : '';
      const turn = G.phase === 'play' && G.turn === i;
      return {
        cls: `${turn ? 'turn' : ''} ${G.winner === i && G.phase === 'round' ? 'win' : ''}`,
        info: `${n} ${n === 1 ? 'carta' : 'cartas'} · ${'🏆'.repeat(G.wins[i]) || '—'}`,
        above: fan, below: one, timer: turn ? timer(G.deadline, V.settings.timer) : '',
      };
    });
    // centro
    const newTop = G.top !== lastTop; lastTop = G.top;
    const red = G.suit === 'h' || G.suit === 'd';
    let msg = G.msg;
    if (G.phase === 'play' && G.turn === me) msg = G.pending ? `Jogue um 2 ou compre ${G.pending}!` : G.drew ? 'Jogue a carta ou passe' : 'Sua vez!';
    q('tbMid').innerHTML = `<div class="piles">
        <button class="drawpile" id="tbDraw" ${G.can.draw && !G.drew ? '' : 'disabled'} aria-label="Comprar carta">${card(null)}${card(null, { cls: 'b2' })}<span>${G.drawLeft}</span></button>
        <div class="discard${newTop ? ' new' : ''}">${card(G.top)}</div>
        <div class="suitnow ${red ? 'red' : ''}" title="Naipe da vez: ${SNAME[G.suit]}">${SYM[G.suit]}</div>
      </div>
      <div class="dir ${G.dir < 0 ? 'ccw' : ''}" aria-label="Sentido do jogo">${G.dir > 0 ? '↻' : '↺'}</div>
      ${G.pending ? `<div class="pending">+${G.pending}</div>` : ''}
      <div class="tb-msg">${esc(msg)}</div>`;
    q('tbPlays').innerHTML = '';
    // mão
    const mine = me >= 0 ? G.hands[me] : [];
    const hand = q('tbHand');
    hand.className = 'tb-hand fan' + (dealt ? ' deal' : '');
    hand.innerHTML = mine.map((c, k) => card(c, { btn: 1, k, dis: !G.can.play.includes(k), cls: G.can.play.includes(k) ? 'ok' : '', style: `--i:${k}` })).join('');
    // controles
    const b = [];
    if (G.can.mau) b.push('<button class="btn big mau" data-a="mau">MAU-MAU!</button>');
    if (G.can.catch != null) b.push(`<button class="btn danger catch" data-a="catch">PEGA ${esc(V.seats[G.can.catch]?.name || '')}!</button>`);
    if (G.phase === 'play' && G.turn === me) {
      b.push(`<button class="btn felt" data-a="draw" ${G.drew && !G.pending ? 'disabled' : ''}>${G.pending ? `Comprar ${G.pending}` : 'Comprar'}</button>`);
      if (G.can.pass) b.push('<button class="btn line" data-a="pass">Passar</button>');
    }
    q('tbCtrl').innerHTML = b.join('') + (pickK >= 0 ? `<div class="suitpick"><b>O 8 é curinga: qual naipe?</b><div class="row center">${'shdc'.split('').map(s => `<button data-suit="${s}" class="${s === 'h' || s === 'd' ? 'red' : ''}" aria-label="${SNAME[s]}">${SYM[s]}</button>`).join('')}</div></div>` : '');
    // rodapé
    const foot = q('tbFoot');
    if (G.phase === 'round') {
      const ready = G.ready.includes(me);
      foot.innerHTML = `${me >= 0 && !ready ? '<button class="btn gold" id="tbNext">Próxima rodada</button>' : ''}<span class="countdown" id="tbCount">${ready ? 'Esperando os outros…' : 'Próxima rodada em'} ${T.countdown(G.nextAt)}s</span>`;
    } else foot.innerHTML = `<span class="countdown">Vence quem ganhar ${G.target} ${G.target === 1 ? 'rodada' : 'rodadas'} · 8 curinga · 2 compra 2 · Dama pula · Ás inverte</span>`;
    if (V.status === 'ended' && G.ranking) T.overlay(T.rankingHtml(V, G.ranking, i => '🏆'.repeat(G.wins[i]) || '0'));
    else T.overlay(null);
    T.spectate(V);
    q('tbLog').innerHTML = G.log.slice(0, 5).map(x => `<li>${esc(x)}</li>`).join('');
  }

  q('tbHand').addEventListener('click', e => {
    const c = e.target.closest('button.card');
    if (!c || c.disabled) return;
    const k = +c.dataset.k;
    if (G.hands[me][k][0] === '8' && !G.pending) { pickK = k; render(); return; }
    ctx.act({ t: 'play', k });
  });
  q('tbCtrl').addEventListener('click', e => {
    const s = e.target.closest('[data-suit]');
    if (s) { const k = pickK; pickK = -1; ctx.act({ t: 'play', k, suit: s.dataset.suit }); return; }
    const a = e.target.closest('[data-a]');
    if (a && !a.disabled) { a.disabled = true; ctx.act({ t: a.dataset.a }); }
  });
  q('tbMid').addEventListener('click', e => { if (e.target.closest('#tbDraw:not([disabled])')) ctx.act({ t: 'draw' }); });
  q('tbFoot').addEventListener('click', e => { if (e.target.id === 'tbNext') { e.target.remove(); ctx.act({ t: 'ready' }); } });
  const ticker = setInterval(() => { const el = q('tbCount'); if (el && G) el.textContent = el.textContent.replace(/\d+s$/, T.countdown(G.nextAt) + 's'); }, 500);
  const onResize = () => { if (V) render(); };
  addEventListener('resize', onResize);

  return {
    update(view) {
      V = view; G = view.g; me = view.me.seat; T.view = view;
      if (G.turn !== me || G.phase !== 'play') pickK = -1;
      render();
      T.runFx(G.fx);
      T.throws.update(view);
      return { myTurn: !!(G.can.play.length || G.can.mau || (G.phase === 'play' && G.turn === me)) };
    },
    destroy() { clearInterval(ticker); removeEventListener('resize', onResize); T.destroy(); },
  };
}
