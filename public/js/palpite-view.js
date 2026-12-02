// Tela da Fodinha: toalha xadrez da vó, vidas em corações, palpites e a carta na testa.
import { esc } from './ui.js';
import { createTable, layout, card, timer } from './table.js';
import { sfx } from './truco-view.js';

export function mount(root, ctx) {
  const T = createTable(root, { theme: 'palpite', ctx });
  const q = T.q;
  let V = null, G = null, me = -1, lastRound = -1, lastTrick = 0;

  function render() {
    const pos = layout(V.seats, me);
    const n = G.n, dealt = G.roundNo !== lastRound;
    if (dealt) lastRound = G.roundNo;
    q('tbSeats').innerHTML = T.seatsHtml(V, pos, i => {
      if (G.lives[i] == null) return {};
      const dead = G.lives[i] <= 0;
      const hearts = `<em class="hearts">${'❤'.repeat(Math.max(0, G.lives[i]))}<s>${'❤'.repeat(Math.max(0, G.maxLives - G.lives[i]))}</s></em>`;
      const bet = G.bets[i];
      let badge = '';
      if (!dead && bet != null) badge = `<span class="tb-badge${G.won[i] > bet ? ' over' : G.won[i] === bet ? ' ok' : ''}" title="feitas / palpite">${G.won[i]}/${bet}</span>`;
      else if (!dead && G.phase === 'bet' && G.turn === i) badge = '<span class="tb-badge think">🤔</span>';
      let above = '';
      if (!dead && G.hands[i].length) {
        if (n === 1) above = `<div class="forehead">${card(G.hands[i][0], { q: i === me })}</div>`;
        else if (i !== me) above = `<div class="minifan">${G.hands[i].map(() => '<i></i>').join('')}</div>`;
      }
      const loss = G.phase === 'score' && G.last && G.last.loss[i] ? `<span class="tb-loss">−${G.last.loss[i]}</span>` : '';
      const turn = G.turn === i && (G.phase === 'bet' || G.phase === 'play');
      return { cls: `${dead ? 'out' : ''} ${turn ? 'turn' : ''}`, info: dead ? 'fora 💀' : hearts, above, below: badge + loss, timer: turn ? timer(G.deadline, V.settings.timer) : '' };
    });
    // centro: vira e mensagem
    let msg = G.msg;
    if (G.can.bet) msg = n === 1 ? 'Olhe as cartas dos outros… quantas você faz?' : 'Sua vez: quantas você faz?';
    else if (G.can.play) msg = n === 1 ? 'Jogue a carta da testa — no escuro!' : 'Sua vez: jogue uma carta';
    q('tbMid').innerHTML = `<div class="vira">${G.vira ? card(G.vira) : ''}<span>vira · manilha <b>${G.manilha === 'T' ? '10' : G.manilha || ''}</b></span></div><div class="tb-msg">${esc(msg)}</div>`;
    // cartas da vaza
    q('tbPlays').innerHTML = G.trick.map((p, k) => {
      const P = pos[p.seat]; if (!P) return '';
      const cls = `${G.trickWin === p.seat ? ' win' : ''}${G.cancelled.includes(p.seat) ? ' cancel' : ''}${k >= lastTrick ? ' new' : ''}`;
      return `<div class="tb-play${cls}" style="left:${P.px}%;top:${P.py}%;--r:${(p.seat * 37 % 14) - 7}deg">${card(p.card)}</div>`;
    }).join('');
    lastTrick = G.trick.length;
    // minha mão
    const mine = me >= 0 ? G.hands[me] : [];
    const hand = q('tbHand');
    hand.className = 'tb-hand' + (dealt ? ' deal' : '') + (n === 1 ? ' blind' : '');
    hand.innerHTML = mine.map((c, k) => card(c, { btn: 1, k, dis: !G.can.play, q: n === 1, style: `--i:${k}` })).join('');
    // controles
    const ctrl = q('tbCtrl');
    if (G.can.bet) {
      const f = G.can.bet.forbidden;
      ctrl.innerHTML = `<div class="betbox"><b>Quantas vazas você faz?</b><div class="row center">${[...Array(G.can.bet.max + 1).keys()]
        .map(v => `<button class="betn" data-bet="${v}" ${v === f ? 'disabled title="Você é o pé: a soma não pode fechar"' : ''}>${v}</button>`).join('')}</div>
        ${f != null ? `<small>Você é o pé: não pode pedir ${f} (a soma fecharia ${n}).</small>` : ''}</div>`;
    } else ctrl.innerHTML = '';
    // rodapé
    const foot = q('tbFoot');
    if (G.phase === 'score') {
      const ready = G.ready.includes(me), alive = me >= 0 && G.lives[me] > 0;
      foot.innerHTML = `${alive && !ready ? '<button class="btn gold" id="tbNext">Próxima rodada</button>' : ''}<span class="countdown" id="tbCount">${ready ? 'Esperando os outros…' : 'Próxima rodada em'} ${T.countdown(G.nextAt)}s</span>`;
    } else foot.innerHTML = me >= 0 && G.lives[me] <= 0 && V.status === 'playing' ? '<span class="countdown">Você morreu 💀 — assistindo até o fim.</span>' : '';
    // fim
    if (V.status === 'ended' && G.ranking) T.overlay(T.rankingHtml(V, G.ranking, i => (G.lives[i] > 0 ? '❤'.repeat(G.lives[i]) : '💀')));
    else T.overlay(null);
    T.spectate(V);
    q('tbLog').innerHTML = G.log.slice(0, 5).map(x => `<li>${esc(x)}</li>`).join('');
  }

  q('tbHand').addEventListener('click', e => { const b = e.target.closest('button.card'); if (b && !b.disabled) { b.disabled = true; ctx.act({ t: 'play', k: +b.dataset.k }); } });
  q('tbCtrl').addEventListener('click', e => { const b = e.target.closest('[data-bet]'); if (b && !b.disabled) { q('tbCtrl').innerHTML = ''; ctx.act({ t: 'bet', v: +b.dataset.bet }); } });
  q('tbFoot').addEventListener('click', e => { if (e.target.id === 'tbNext') { e.target.remove(); ctx.act({ t: 'ready' }); } });
  const ticker = setInterval(() => { const el = q('tbCount'); if (el && G) el.textContent = el.textContent.replace(/\d+s$/, T.countdown(G.nextAt) + 's'); }, 500);
  const onResize = () => { if (V) render(); };
  addEventListener('resize', onResize);

  return {
    update(view) {
      V = view; G = view.g; me = view.me.seat; T.view = view;
      render();
      T.runFx(G.fx, e => { if (e.k === 'bet') sfx('pop'); });
      T.throws.update(view);
      return { myTurn: !!(G.can.bet || G.can.play) };
    },
    destroy() { clearInterval(ticker); removeEventListener('resize', onResize); T.destroy(); },
  };
}
