// Tela do Duvido: mesa de veludo roxo, pilha de cartas viradas, valor da vez e o botão DUVIDO!
import { esc, clock } from './ui.js';
import { createTable, layout, card, timer } from './table.js';
import { RNAME, RPLURAL, claimText } from '../lib/duvido.js';

const rn = r => RNAME[r] || r, rp = r => RPLURAL[r] || r;

export function mount(root, ctx) {
  const T = createTable(root, { theme: 'duvido', ctx });
  const q = T.q;
  let V = null, G = null, me = -1, sel = new Set(), handSig = '', lastPile = -1;

  function render() {
    const pos = layout(V.seats, me);
    q('tbSeats').innerHTML = T.seatsHtml(V, pos, i => {
      const n = G.hands[i].length;
      const fan = i !== me ? `<div class="minifan">${G.hands[i].slice(0, 9).map((_, k) => `<i style="--n:${k}"></i>`).join('')}</div>` : '';
      const turn = G.phase === 'play' && G.turn === i;
      const claim = G.last && G.last.by === i && (G.phase === 'window' || G.phase === 'reveal') ? `<span class="tb-badge dv-claim">${esc(claimText(G.last.n, G.last.claim))}</span>` : '';
      return {
        cls: `${turn ? 'turn' : ''} ${G.winner === i ? 'win' : ''}`,
        info: `${n} ${n === 1 ? 'carta' : 'cartas'}`, above: fan, below: claim,
        timer: turn ? timer(G.deadline, V.settings.timer) : '',
      };
    });
    // centro: pilha, valor da vez e a trilha de valores
    const R = G.ranks, k = R.indexOf(G.need);
    const grew = G.pile > lastPile; lastPile = G.pile;
    let pile;
    if (G.phase === 'reveal' && G.reveal) {
      pile = `<div class="dv-reveal ${G.reveal.lie ? 'lie' : 'truth'}">${G.reveal.cards.map((c, j) => `<span style="--j:${j}">${card(c)}</span>`).join('')}</div>`;
    } else {
      const stack = Math.min(6, G.pile);
      pile = `<div class="dv-pile${grew ? ' grew' : ''}">${stack ? Array.from({ length: stack }, (_, j) => card(null, { style: `--j:${j}` })).join('') : '<span class="dv-empty">mesa limpa</span>'}${G.pile ? `<b class="dv-count">${G.pile}</b>` : ''}</div>`;
    }
    const claimR = G.last && (G.phase === 'window' || G.phase === 'reveal') ? G.last.claim : G.need;
    q('tbMid').innerHTML = `<div class="dv-mid">${pile}
        <div class="dv-need"><small>${G.phase === 'play' ? 'Agora é' : 'Jogaram'}</small><b>${esc(claimR === 'T' ? '10' : claimR)}</b><small>${esc(rp(claimR))}</small></div></div>
      <div class="dv-track">${[...R].map((r, j) => `<i class="${j === k ? 'on' : ''}">${r === 'T' ? '10' : r}</i>`).join('')}</div>
      <div class="tb-msg">${esc(G.phase === 'play' && G.turn === me ? `Sua vez! Jogue ${rp(G.need)} (ou finja 😏)` : G.msg)}</div>`;
    q('tbPlays').innerHTML = '';
    // mão (com seleção)
    const mine = me >= 0 ? G.hands[me] : [];
    const sig = mine.join(',');
    if (sig !== handSig) { handSig = sig; sel = new Set(); }
    if (!G.can.play) sel.clear();
    const hand = q('tbHand');
    hand.className = 'tb-hand fan dv-hand';
    hand.innerHTML = mine.map((c, j) => card(c, { btn: 1, k: j, dis: !G.can.play, cls: `${sel.has(j) ? 'sel' : ''}${c[0] === G.need && G.can.play ? ' ok' : ''}`, style: `--i:${j}` })).join('');
    // controles
    const b = [];
    if (G.can.play) {
      const n = sel.size;
      b.push(`<button class="btn gold big" data-a="play" ${n >= 1 && n <= 4 ? '' : 'disabled'}>${n ? `Jogar ${esc(claimText(n, G.need))}` : `Escolha de 1 a 4 cartas`}</button>`);
      if (n) b.push('<button class="btn line" data-a="clear">Limpar</button>');
    }
    if (G.phase === 'window') {
      const left = Math.max(0, G.deadline - clock.now());
      if (G.can.doubt) b.push(`<button class="btn big dv-doubt" data-a="doubt">DUVIDO!<i style="animation-duration:${left}ms"></i></button>`);
      else if (G.last?.by === me) b.push('<span class="dv-wait">Será que alguém vai duvidar…? 🤞</span>');
    }
    q('tbCtrl').innerHTML = b.join('');
    q('tbFoot').innerHTML = `<span class="countdown">${G.ranks.length === 7 ? 'Baralho curto: Ás, 8 ao Rei' : 'Ás ao Rei'} · ganha quem ficar sem cartas sem ser pego</span>`;
    if (V.status === 'ended' && G.ranking) T.overlay(T.rankingHtml(V, G.ranking, i => `${G.hands[i].length} ${G.hands[i].length === 1 ? 'carta' : 'cartas'}`));
    else T.overlay(null);
    T.spectate(V);
    q('tbLog').innerHTML = G.log.map(x => `<li>${esc(x)}</li>`).join('');
  }

  q('tbHand').addEventListener('click', e => {
    const c = e.target.closest('button.card');
    if (!c || c.disabled) return;
    const k = +c.dataset.k;
    if (sel.has(k)) sel.delete(k); else if (sel.size < 4) sel.add(k);
    render();
  });
  q('tbCtrl').addEventListener('click', e => {
    const a = e.target.closest('[data-a]');
    if (!a || a.disabled) return;
    if (a.dataset.a === 'clear') { sel.clear(); render(); return; }
    a.disabled = true;
    if (a.dataset.a === 'play') { const ks = [...sel]; sel.clear(); ctx.act({ t: 'play', ks }); }
    else ctx.act({ t: a.dataset.a });
  });
  const onResize = () => { if (V) render(); };
  addEventListener('resize', onResize);

  function play(e) {
    if (e.k === 'play') { T.setExpr(e.s, 'smug', 1400); }
    else if (e.k === 'doubt') { T.stamp('DUVIDO!', true); T.setExpr(e.s, 'shout', 1500); }
    else if (e.k === 'reveal') {
      T.stamp(e.lie ? 'MENTIRA!' : 'ERA VERDADE!');
      T.setExpr(e.by, e.lie ? 'shock' : 'laugh', 2200); T.setExpr(e.doubter, e.lie ? 'laugh' : 'shock', 2200);
    } else if (e.k === 'take') T.setExpr(e.s, 'sad', 2000);
  }
  const SFX = { play: 'flick', doubt: 'slap', reveal: null, take: 'whoosh' };

  return {
    update(view) {
      V = view; G = view.g; me = view.me.seat; T.view = view;
      render();
      T.runFx(G.fx.map(e => (SFX[e.k] ? [e, { ...e, k: 'sfx', s: SFX[e.k], id: e.id + 0.5 }] : e.k === 'reveal' ? [e, { ...e, k: 'sfx', s: e.lie ? 'laugh' : 'wah', id: e.id + 0.5 }] : [e])).flat(), play);
      T.throws.update(view);
      return { myTurn: !!(G.can.play || G.can.doubt) };
    },
    destroy() { removeEventListener('resize', onResize); T.destroy(); },
  };
}
