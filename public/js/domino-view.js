// Tela do Dominó em dupla: a linha de peças desenhada em SVG (vira em zigue-zague pra caber na mesa),
// placar Nós × Eles, mão com as peças que encaixam acesas e as pontas pra escolher.
import { esc } from './ui.js';
import { createTable, layout, timer } from './table.js';
import { team } from '../lib/domino.js';
import { sfx } from './truco-view.js';

const U = 50; // unidades SVG por meia peça
const PIP_COLOR = ['', '#d62839', '#e76f00', '#1b9e77', '#2f6fde', '#7b2cbf', '#1d1d1b'];
const P = { a: 0.27, m: 0.5, z: 0.73 };
const PIPS = [
  [], [['m', 'm']], [['z', 'a'], ['a', 'z']], [['z', 'a'], ['m', 'm'], ['a', 'z']],
  [['a', 'a'], ['z', 'a'], ['a', 'z'], ['z', 'z']], [['a', 'a'], ['z', 'a'], ['m', 'm'], ['a', 'z'], ['z', 'z']],
  [['a', 0.24], ['z', 0.24], ['a', 'm'], ['z', 'm'], ['a', 0.76], ['z', 0.76]],
];
const pc = v => (typeof v === 'number' ? v : P[v]);
function half(v, x, y, flip) {
  return PIPS[v].map(([cx, cy]) => {
    let px = pc(cx), py = pc(cy);
    if (flip) [px, py] = [py, px];
    return `<circle cx="${(x + px * U).toFixed(1)}" cy="${(y + py * U).toFixed(1)}" r="${U * 0.095}" fill="${PIP_COLOR[v]}"/>`;
  }).join('');
}
// uma peça no retângulo (x, y, w, h) em meias-peças; v1 = metade esquerda/de cima
function tileSvg(r, cls = '', attrs = '') {
  const X = r.x * U, Y = r.y * U, W = r.w * U, H = r.h * U, hz = r.w > r.h;
  return `<g class="dmt ${cls}" ${attrs}><rect x="${X + 2}" y="${Y + 5}" width="${W - 4}" height="${H - 4}" rx="8" class="dmt-sh"/>
    <rect x="${X + 2}" y="${Y + 2}" width="${W - 4}" height="${H - 4}" rx="8" class="dmt-b"/>
    ${hz ? `<line x1="${X + U}" y1="${Y + 8}" x2="${X + U}" y2="${Y + H - 8}" class="dmt-l"/>` : `<line x1="${X + 8}" y1="${Y + U}" x2="${X + W - 8}" y2="${Y + U}" class="dmt-l"/>`}
    ${half(r.v[0], X, Y, hz)}${half(r.v[1], hz ? X + U : X, hz ? Y : Y + U, hz)}</g>`;
}
export function handTile(t, attrs = '', cls = '') {
  return `<button class="dm-tile ${cls}" data-t="${t}" ${attrs} aria-label="Peça ${t[0]} e ${t[1]}"><svg viewBox="-2 -2 54 104">${tileSvg({ x: 0, y: 0, w: 1, h: 2, v: [+t[0], +t[1]] })}</svg></button>`;
}
const miniTile = t => `<svg class="dm-mini" viewBox="-2 -2 54 104">${tileSvg({ x: 0, y: 0, w: 1, h: 2, v: [+t[0], +t[1]] })}</svg>`;

// Um braço da linha saindo do centro. tiles = [[dentro, fora], ...] do centro pra fora.
function arm(tiles, x0, d, vdir, L, out, tag) {
  let x = x0, y = 0, last = 0.5;
  tiles.forEach(([i, o], k) => {
    const dub = i === o, w = dub ? 1 : 2;
    if (!dub && d * (x + d * w) > L) { // vira: peça em pé descendo (ou subindo)
      const cx = d > 0 ? x - 1 : x, top = vdir > 0 ? y + last : y - last - 2;
      out.push({ x: cx, y: top, w: 1, h: 2, v: vdir > 0 ? [i, o] : [o, i], tag: tag(k) });
      y += vdir * (last + 1.5); x = d > 0 ? cx : cx + 1; d = -d; last = 0.5;
      return;
    }
    if (dub) { out.push({ x: d > 0 ? x : x - 1, y: y - 1, w: 1, h: 2, v: [i, i], tag: tag(k) }); x += d; last = 1; }
    else { out.push({ x: d > 0 ? x : x - 2, y: y - 0.5, w: 2, h: 1, v: d > 0 ? [i, o] : [o, i], tag: tag(k) }); x += d * 2; last = 0.5; }
  });
}
export function boardLayout(line, c, L, ghost = {}) {
  const out = [];
  if (!line.length) return out;
  const [a, b] = line[c], dub = a === b;
  out.push(dub ? { x: -0.5, y: -1, w: 1, h: 2, v: [a, b], tag: 'c' } : { x: -1, y: -0.5, w: 2, h: 1, v: [a, b], tag: 'c' });
  const right = line.slice(c + 1).map(([l, r]) => [l, r]);
  const left = line.slice(0, c).reverse().map(([l, r]) => [r, l]);
  const nR = right.length, nL = left.length;
  if (ghost.R) right.push(ghost.R);
  if (ghost.L) left.push(ghost.L);
  arm(right, dub ? 0.5 : 1, 1, 1, L, out, k => (k === nR ? 'gR' : k === nR - 1 ? 'R' : ''));
  arm(left, dub ? -0.5 : -1, -1, -1, L, out, k => (k === nL ? 'gL' : k === nL - 1 ? 'L' : ''));
  return out;
}
const bbox = rs => rs.reduce((b, r) => ({ x0: Math.min(b.x0, r.x), y0: Math.min(b.y0, r.y), x1: Math.max(b.x1, r.x + r.w), y1: Math.max(b.y1, r.y + r.h) }), { x0: 0, y0: 0, x1: 0, y1: 0 });

export function mount(root, ctx) {
  const T = createTable(root, { theme: 'domino', ctx });
  const q = T.q;
  let V = null, G = null, me = -1, sel = null, lastLen = 0, lastHand = -1, fresh = null;
  const narrow = () => matchMedia('(max-width:600px)').matches;
  const rel = i => (me < 0 ? (team(i) ? 'B' : 'A') : team(i) === team(me) ? 'us' : 'them');
  const teamName = t => (me < 0 ? (t ? 'Dupla B' : 'Dupla A') : t === team(me) ? 'Nós' : 'Eles');

  function positions() {
    const pos = layout(V.seats, me);
    if (!narrow()) return pos;
    const start = me >= 0 ? me : 0;
    for (const s of Object.keys(pos)) {
      const k = (+s - start + 4) % 4;
      if (k === 1) pos[s] = { ...pos[s], x: 13, y: 22, up: true };
      if (k === 2) pos[s] = { ...pos[s], x: 50, y: 8, up: true };
      if (k === 3) pos[s] = { ...pos[s], x: 87, y: 22, up: true };
    }
    return pos;
  }

  function board() {
    const tb = q('tbTable'), nw = narrow();
    const W = tb.clientWidth * (nw ? 0.92 : 0.64), H = tb.clientHeight * (nw ? 0.36 : 0.44);
    let ghost = {};
    if (sel) {
      const ms = G.moves.filter(m => m.t === sel), [L, R] = G.ends || [];
      if (ms.length > 1) {
        const t = [+sel[0], +sel[1]];
        ghost = { L: t[0] === L ? [t[0], t[1]] : [t[1], t[0]], R: t[0] === R ? [t[0], t[1]] : [t[1], t[0]] };
      }
    }
    if (!G.line.length) return `<div class="dm-board dm-empty" style="width:${W | 0}px;height:${H | 0}px"><span>${G.forced ? 'Abre com a carroça de sena' : 'Mesa vazia: abre quem bateu'}</span>${G.forced ? miniTile('66') : ''}</div>`;
    // escolhe a largura da fileira que deixa as peças maiores
    let best = null;
    for (let L = 3; L <= 16; L++) {
      const rs = boardLayout(G.line, G.c, L, ghost), b = bbox(rs);
      const s = Math.min(W / ((b.x1 - b.x0 + 0.6) * U), H / ((b.y1 - b.y0 + 0.6) * U), nw ? 0.62 : 0.72);
      if (!best || s >= best.s - 1e-6) best = { s, rs, b }; // empate: fileira mais comprida (menos curvas)
    }
    const { rs, b } = best;
    const vb = [(b.x0 - 0.3) * U, (b.y0 - 0.3) * U, (b.x1 - b.x0 + 0.6) * U, (b.y1 - b.y0 + 0.6) * U];
    const newTag = fresh === 'L' ? 'L' : fresh === 'R' ? 'R' : fresh === 'C' ? 'c' : null;
    const tiles = rs.map(r => {
      if (r.tag === 'gL' || r.tag === 'gR') return tileSvg(r, 'ghost', `data-end="${r.tag[1]}" role="button" aria-label="Jogar na ponta ${r.tag === 'gL' ? 'esquerda' : 'direita'}"`);
      return tileSvg(r, `${r.tag === newTag ? 'new' : ''} ${(r.tag === 'L' || r.tag === 'R') && G.phase === 'play' ? 'end' : ''}`);
    }).join('');
    return `<svg class="dm-board" viewBox="${vb.map(n => n.toFixed(1)).join(' ')}" style="width:${(vb[2] * best.s) | 0}px;height:${(vb[3] * best.s) | 0}px">${tiles}</svg>`;
  }

  function render() {
    const pos = positions(), open = G.phase !== 'play';
    q('tbSeats').innerHTML = T.seatsHtml(V, pos, i => {
      const h = G.hands[i], n = h.length, turn = G.phase === 'play' && G.turn === i;
      const pips = open ? h.reduce((a, t) => a + +t[0] + +t[1], 0) : 0;
      const above = i === me && !open ? '' : open ? `<div class="dm-reveal">${h.map(miniTile).join('')}</div>` : `<div class="dm-backs">${'<i></i>'.repeat(n)}</div>`;
      const no = G.knownNo[i].length && G.phase === 'play' ? `<span class="dm-no" title="Passou nesses números">sem ${G.knownNo[i].map(v => `<b>${v}</b>`).join('')}</span>` : '';
      return {
        cls: `dm-${rel(i)} ${turn ? 'turn' : ''} ${G.winner != null && team(i) === G.winner ? 'win' : ''}`,
        info: open ? `${n} ${n === 1 ? 'peça' : 'peças'} · ${pips} pintas` : `${n} ${n === 1 ? 'peça' : 'peças'}`,
        above, below: no, timer: turn && !G.mustPass ? timer(G.deadline, V.settings.timer) : '',
      };
    });
    // placar
    const my = me >= 0 ? team(me) : 0;
    q('tbPlays').innerHTML = `<div class="dm-score"><div class="dm-sc us"><span>${teamName(my)}</span><b>${G.score[my]}</b></div><i>×</i><div class="dm-sc them"><span>${teamName(1 - my)}</span><b>${G.score[1 - my]}</b></div>
      <small>até ${G.target}${G.mult > 1 ? ` · <em>vale ${G.mult}×</em>` : ''}</small></div>`;
    // centro
    let msg = G.msg;
    if (G.phase === 'play' && G.moves.length) msg = G.forced ? 'Sua vez! Abra com a carroça de sena [6|6]' : sel && G.moves.filter(m => m.t === sel).length > 1 ? 'Em qual ponta? Toque na peça apagadinha' : 'Sua vez!';
    if (G.phase === 'end' && G.result) {
      const R = G.result, left = T.countdown(G.nextAt);
      msg = `${R.team === null ? R.why : `${teamName(R.team)} +${R.pts} · ${R.why}`} · próxima mão em ${left}s`;
    }
    q('tbMid').innerHTML = `${board()}<div class="tb-msg">${esc(msg)}</div>`;
    fresh = null;
    // mão
    const mine = me >= 0 ? G.hands[me] : [];
    if (sel && (!mine.includes(sel) || !G.moves.some(m => m.t === sel))) sel = null;
    const hand = q('tbHand');
    hand.className = 'tb-hand dm-hand' + (G.hand !== lastHand ? ' deal' : '');
    lastHand = G.hand;
    const myTurn = G.moves.length > 0;
    hand.innerHTML = open && me >= 0 ? '' : mine.map((t, k) => {
      const ok = G.moves.some(m => m.t === t);
      return handTile(t, `style="--i:${k}" ${myTurn && !ok ? 'disabled' : ''}`, `${ok ? 'ok' : ''} ${sel === t ? 'sel' : ''} ${myTurn ? '' : 'wait'}`);
    }).join('');
    // controles
    const b = [];
    if (sel) {
      const [L, R] = G.ends;
      b.push(`<button class="btn felt" data-end="L">◀ Na ponta do ${L}</button><button class="btn felt" data-end="R">Na ponta do ${R} ▶</button><button class="btn line" data-a="clear">Outra peça</button>`);
    } else if (G.phase === 'play' && G.mustPass && G.turn === me) b.push('<span class="dm-wait">Não tem peça… toc toc, passou! ✊</span>');
    q('tbCtrl').innerHTML = b.join('');
    q('tbFoot').innerHTML = `<span class="countdown">Mão ${G.hand} · batida 1 · carroça 2 · lá e lô 3 · cruzada 4 · trancou: menos pintas leva 1</span>`;
    if (V.status === 'ended' && G.winner != null) {
      const won = me >= 0 && team(me) === G.winner;
      T.overlay(`<h2>${me < 0 ? `${teamName(G.winner)} venceu!` : won ? 'Nós ganhamos! 🎉' : 'Eles ganharam…'}</h2>
        <p class="dm-final"><b>${G.score[my]}</b> × <b>${G.score[1 - my]}</b></p>
        <ol class="rank">${[G.winner, 1 - G.winner].map(t => `<li><span>${teamName(t)}: ${[t, t + 2].map(i => esc(V.seats[i]?.name || '—')).join(' e ')}</span><span>${G.score[t]} pts</span></li>`).join('')}</ol>
        ${V.host ? '<div class="row center"><button class="btn gold" data-op="restart">Jogar de novo</button><button class="btn line" data-op="lobby">Voltar ao lobby</button></div>' : '<p>Esperando o anfitrião decidir a revanche…</p>'}`);
    } else T.overlay(null);
    T.spectate(V);
    q('tbLog').innerHTML = G.log.map(x => `<li>${esc(x)}</li>`).join('');
  }

  function playTile(t, end) { sel = null; ctx.act({ t: 'play', tile: t, end }); }
  q('tbHand').addEventListener('click', e => {
    const b = e.target.closest('button.dm-tile');
    if (!b || b.disabled || !G?.moves.length) return;
    const t = b.dataset.t, ms = G.moves.filter(m => m.t === t);
    if (!ms.length) return;
    if (ms.length === 1) { b.disabled = true; playTile(t, ms[0].end); return; }
    sel = sel === t ? null : t;
    render();
  });
  q('tbCtrl').addEventListener('click', e => {
    const a = e.target.closest('[data-end],[data-a]');
    if (!a) return;
    if (a.dataset.a === 'clear') { sel = null; render(); return; }
    if (sel) { a.disabled = true; playTile(sel, a.dataset.end); }
  });
  q('tbMid').addEventListener('click', e => {
    const g = e.target.closest('[data-end]');
    if (g && sel) playTile(sel, g.dataset.end);
  });
  const onResize = () => { if (V) render(); };
  addEventListener('resize', onResize);
  let tickT = setInterval(() => { if (G?.phase === 'end') render(); }, 1000);

  function knock(s) {
    const el = T.seatEl(s);
    if (!el) return;
    const d = document.createElement('span');
    d.className = 'dm-toc'; d.textContent = 'toc toc ✊';
    el.append(d);
    T.later(() => d.remove(), 1300);
  }
  const STAMP = { simples: 'BATEU!', carroca: 'CARROÇA!', laelo: 'LÁ E LÔ!', cruzada: 'CRUZADA!', tranca: 'TRANCOU!' };
  function play(e) {
    if (e.k === 'play') { T.setExpr(e.s, 'smug', 900); }
    else if (e.k === 'pass') { knock(e.s); T.setExpr(e.s, 'sad', 1300); }
    else if (e.k === 'end') {
      T.stamp(STAMP[e.kind] || 'FIM!');
      const us = me >= 0 && e.team === team(me);
      if (e.team === null) sfx('ooh');
      for (let i = 0; i < 4; i++) if (e.team !== null) T.setExpr(i, team(i) === e.team ? 'laugh' : 'sad', 2600);
      sfx(e.team === null ? 'bonk' : me < 0 || us ? 'coins' : 'wah', 0.3);
    }
  }
  const SFX = { play: 'clack', pass: 'knock' };

  return {
    update(view) {
      V = view; G = view.g; me = view.me.seat; T.view = view;
      const L = G.line.length;
      if (L > lastLen && G.last) fresh = G.last.end; // anima a peça que acabou de cair
      lastLen = L;
      render();
      T.runFx(G.fx.map(e => (SFX[e.k] ? [e, { ...e, k: 'sfx', s: SFX[e.k], id: e.id + 0.5 }] : [e])).flat(), play);
      T.throws.update(view);
      return { myTurn: G.moves.length > 0 };
    },
    destroy() { clearInterval(tickT); removeEventListener('resize', onResize); T.destroy(); },
  };
}
