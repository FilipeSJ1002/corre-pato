// Tela da Caxeta: feltro azul de clube, monte, vira, lixo e a mão já arrumada em jogos.
import { esc } from './ui.js';
import { createTable, layout, card, timer } from './table.js';
import { arrange, cardName } from '../lib/caxeta.js';

const rname = r => (r === 'T' ? '10' : r);

export function mount(root, ctx) {
  const T = createTable(root, { theme: 'caxeta', ctx });
  const q = T.q, tb = root.querySelector('.tb');
  let V = null, G = null, me = -1, sel = null, handSig = '', lastLixo = '', lastDrew = null, showKey = '';

  function pips(i) {
    const p = Math.max(0, G.pts[i]);
    if (G.start > 5) return `<span class="cx-pts">${p} ${p === 1 ? 'ponto' : 'pontos'}</span>`;
    return `<span class="cx-pips" aria-label="${p} pontos">${Array.from({ length: G.start }, (_, k) => `<i class="${k < p ? 'on' : ''}"></i>`).join('')}</span>`;
  }

  function render() {
    const pos = layout(V.seats, me), show = G.show, over = V.status === 'ended';
    q('tbSeats').innerHTML = T.seatsHtml(V, pos, i => {
      const out = G.pts[i] <= 0, n = G.hands[i].length, turn = !out && G.turn === i && (G.phase === 'draw' || G.phase === 'discard');
      const fan = i !== me && !out ? `<div class="minifan">${G.hands[i].slice(0, 10).map((_, k) => `<i style="--n:${k}"></i>`).join('')}</div>` : '';
      const badge = out ? '<span class="tb-badge over">fora</span>' : show && show.by === i ? '<span class="tb-badge ok">bateu!</span>' : G.dealer === i ? '<span class="tb-badge think" title="Deu as cartas">🂠</span>' : '';
      return {
        cls: `${turn ? 'turn' : ''} ${out ? 'out' : ''} ${G.winner === i ? 'win' : ''}`,
        info: out ? 'eliminado' : `${n} ${n === 1 ? 'carta' : 'cartas'}`, above: fan, below: pips(i) + badge,
        timer: turn ? timer(G.deadline, V.settings.timer) : '',
      };
    });
    // centro
    let mid;
    if (show && !show.void) {
      const key = G.handNo + ':' + show.by, anim = key !== showKey; showKey = key;
      mid = `<div class="cx-show${anim ? ' anim' : ''}"><b>${esc(V.seats[show.by]?.name || '?')} bateu${show.clean ? ' limpo!' : '!'}</b>
        <div class="cx-melds">${show.melds.map((m, mi) => `<span class="cx-meld" style="--n:${mi}">${m.map(c => card(c, { cls: c[0] === G.W ? 'wild' : '' })).join('')}</span>`).join('')}</div>
        <small>${show.loss === 2 ? 'Batida limpa: os outros perdem 2 pontos' : 'Os outros perdem 1 ponto'}${show.outNow.length ? ` · fora: ${show.outNow.map(j => esc(V.seats[j]?.name || '?')).join(', ')}` : ''}</small></div>`;
    } else {
      const lx = G.lixo, top = lx[lx.length - 1];
      const fresh = top && lx.join() !== lastLixo; lastLixo = lx.join();
      mid = `<div class="cx-mid">
        <button class="cx-pile cx-monte" data-a="draw" ${G.can.draw ? '' : 'disabled'} aria-label="Comprar do monte (${G.monte} cartas)">
          ${Array.from({ length: Math.min(4, Math.ceil(G.monte / 12)) }, (_, j) => card(null, { style: `--j:${j}` })).join('')}<b class="cx-count">${G.monte}</b><small>Monte</small></button>
        <div class="cx-vira">${G.vira ? card(G.vira) : ''}<small>Vira</small><span class="cx-wildtag">curinga: ${rname(G.W)}</span></div>
        <button class="cx-pile cx-lixo${fresh ? ' fresh' : ''}" data-a="take" ${G.can.take ? '' : 'disabled'} aria-label="${top ? 'Pegar ' + cardName(top) + ' do lixo' : 'Lixo vazio'}">
          ${lx.map((c, j) => `<span style="--j:${j - lx.length + 1}">${card(c, { cls: c[0] === G.W ? 'wild' : '' })}</span>`).join('') || '<span class="cx-empty">vazio</span>'}<small>Lixo</small></button>
      </div>`;
    }
    const myTurn = G.turn === me && (G.phase === 'draw' || G.phase === 'discard');
    const msg = myTurn ? (G.phase === 'draw' ? 'Sua vez! Compre do monte ou pegue a do lixo' : G.can.beat ? 'Dá pra bater! 🎉' : 'Agora descarte uma carta') : G.msg;
    q('tbMid').innerHTML = `${mid}<div class="tb-msg">${esc(msg)}</div>`;
    // no celular o centro muda de altura conforme o número de lugares, pra não ficar embaixo de ninguém
    tb.dataset.n = V.seats.filter(Boolean).length;
    q('tbMid').classList.toggle('cx-showing', !!(show && !show.void));
    q('tbPlays').innerHTML = '';
    // mão: jogos formados primeiro, cartas soltas depois
    const mine = me >= 0 ? G.hands[me] : [];
    const sig = mine.join(',') + '|' + G.W;
    if (sig !== handSig) { handSig = sig; sel = null; }
    if (!G.can.discard) sel = null;
    const ar = arrange(mine, G.W);
    const hand = q('tbHand');
    hand.className = 'tb-hand cx-hand';
    let k = 0;
    // a carta que acabou de chegar voa só uma vez, não a cada redesenho
    const fly = G.drew && G.can.discard && G.drew !== lastDrew ? G.drew : null;
    lastDrew = G.can.discard ? G.drew : null;
    const btn = (c, grp) => {
      const j = k++;
      const dis = !G.can.discard || c === G.took;
      return card(c, { btn: 1, k: j, dis, cls: `${grp ? 'in' : ''}${c[0] === G.W ? ' wild' : ''}${sel === j ? ' sel' : ''}${c === G.drew && G.can.discard ? ' new' : ''}${c === fly ? ' fly' : ''}${c === G.took ? ' took' : ''}` });
    };
    const order = [...ar.melds.flat(), ...ar.rest];
    hand.innerHTML = ar.melds.map(m => `<span class="cx-group">${m.map(c => btn(c, true)).join('')}</span>`).join('')
      + (ar.rest.length ? `<span class="cx-group loose">${ar.rest.map(c => btn(c, false)).join('')}</span>` : '');
    hand.dataset.order = order.join(',');
    // controles
    const b = [];
    if (G.can.beat) b.push('<button class="btn big cx-beat" data-a="beat">BATER! 🎉</button>');
    if (G.can.draw) {
      b.push('<button class="btn gold" data-a="draw">Comprar do monte</button>');
      if (G.can.take) b.push(`<button class="btn line" data-a="take">Pegar ${esc(cardName(G.lixo[G.lixo.length - 1]))} do lixo</button>`);
    }
    if (G.can.discard) {
      const c = sel != null ? order[sel] : null;
      b.push(`<button class="btn gold" data-a="discard" ${c ? '' : 'disabled'}>${c ? `Descartar ${esc(cardName(c))}` : 'Toque numa carta pra descartar'}</button>`);
    }
    q('tbCtrl').innerHTML = `<p class="cx-cmsg">${esc(msg)}</p>` + b.join('');
    const inGame = ar.melds.flat().length;
    q('tbFoot').innerHTML = `<span class="countdown">Mão ${G.handNo} · vira ${G.vira ? esc(cardName(G.vira)) : '—'} · curinga: os ${esc(rname(G.W))}${me >= 0 && mine.length ? ` · em jogo: ${inGame} de ${mine.length}` : ''}</span>`;
    if (over && G.ranking) T.overlay(T.rankingHtml(V, G.ranking, i => (i === G.winner ? `${Math.max(0, G.pts[i])} ${G.pts[i] === 1 ? 'ponto' : 'pontos'}` : 'fora')));
    else T.overlay(null);
    T.spectate(V);
    q('tbLog').innerHTML = G.log.map(x => `<li>${esc(x)}</li>`).join('');
  }

  q('tbHand').addEventListener('click', e => {
    const c = e.target.closest('button.card');
    if (!c || c.disabled) return;
    const j = +c.dataset.k;
    // segundo toque na mesma carta já descarta
    if (sel === j) { const card0 = q('tbHand').dataset.order.split(',')[j]; sel = null; ctx.act({ t: 'discard', c: card0 }); return; }
    sel = j; render();
  });
  const onAct = e => {
    const a = e.target.closest('[data-a]');
    if (!a || a.disabled) return;
    a.disabled = true;
    if (a.dataset.a === 'discard') {
      const c = sel != null ? q('tbHand').dataset.order.split(',')[sel] : null;
      sel = null;
      if (c) ctx.act({ t: 'discard', c });
    } else ctx.act({ t: a.dataset.a });
  };
  q('tbCtrl').addEventListener('click', onAct);
  q('tbMid').addEventListener('click', onAct);
  const onResize = () => { if (V) render(); };
  addEventListener('resize', onResize);

  function play(e) {
    if (e.k === 'take') T.setExpr(e.s, 'smug', 1400);
    else if (e.k === 'beat') { T.stamp(e.clean ? 'BATIDA LIMPA!' : 'BATEU!'); T.setExpr(e.s, 'laugh', 2400); }
    else if (e.k === 'out') { T.setExpr(e.s, 'sad', 2500); T.stamp(`${V.seats[e.s]?.name || ''} tá fora!`, true); }
    else if (e.k === 'shuffle') T.stamp('Embaralhando o lixo…', true);
  }
  const SFX = { draw: 'flick', take: 'whoosh', discard: 'flick', beat: 'fanfare', out: 'wah', shuffle: 'flick' };

  return {
    update(view) {
      V = view; G = view.g; me = view.me.seat; T.view = view;
      render();
      T.runFx(G.fx.map(e => (SFX[e.k] ? [e, { ...e, k: 'sfx', s: SFX[e.k], id: e.id + 0.5 }] : [e])).flat(), play);
      T.throws.update(view);
      return { myTurn: !!(G.can.draw || G.can.discard) };
    },
    destroy() { removeEventListener('resize', onResize); T.destroy(); },
  };
}
