// Tela do Xadrez: tabuleiro de madeira, peças desenhadas aqui mesmo, toque ou arraste para mover.
import { esc, confirmDialog } from './ui.js';
import { sfx } from './truco-view.js';
import { createDuel } from './duel.js';
import { legalMoves, colorOf, sqName } from '../lib/xadrez.js';

const BASE = '<path d="M10.5 39.5h24a2.5 2.5 0 0 0 2.5-2.5v-.5a2.5 2.5 0 0 0-2.5-2.5h-24a2.5 2.5 0 0 0-2.5 2.5v.5a2.5 2.5 0 0 0 2.5 2.5z"/>';
const SHAPES = {
  P: `<path d="M14.5 34c0-7 2.5-10.5 5-12.5h6c2.5 2 5 5.5 5 12.5z"/><ellipse cx="22.5" cy="21.5" rx="6.5" ry="2.2"/><circle cx="22.5" cy="14" r="5.6"/>`,
  R: `<path d="M13.5 34l2-15h14l2 15z"/><rect x="13" y="16.5" width="19" height="3.5" rx="1"/><path d="M12.5 17V9.5H17v3h3.5v-3h4v3H28v-3h4.5V17z"/><path class="d" d="M15 29h15"/>`,
  B: `<path d="M15.5 34c-2.5-5-1.5-9.5 2-12h10c3.5 2.5 4.5 7 2 12z"/><path d="M22.5 7.5c-5 3.5-7 8-6 11.5.7 2.4 3 3 6 3s5.3-.6 6-3c1-3.5-1-8-6-11.5z"/><circle cx="22.5" cy="6.2" r="2.4"/><path class="d" d="M24.6 12l-4 5"/>`,
  N: `<path d="M14 34c0-5 2.5-7.5 5.5-10 1.5-1.2 1.5-2.8.1-2.6-2.6.4-5.1 1.8-7.4 1.2-2-.5-2.6-2.6-1.6-4.2 1.8-2.8 4.6-5 6.4-7.8l.4-3.4 2.8 2 1.6-2.8 1.8 3c6 1.2 9.4 6.6 9 13.6-.3 4.6-1.4 8-1.6 11z"/><circle class="e" cx="17.8" cy="14.6" r="1.2"/><circle class="e" cx="11.9" cy="20" r=".75"/><path class="d" d="M24 11c4.5 2.5 6.6 7 6.2 13"/>`,
  Q: `<path d="M14 34l-4-19 4 9 2-13 3.5 12 3-14 3 14 3.5-12 2 13 4-9-4 19z"/><circle cx="10" cy="14.5" r="2.2"/><circle cx="16" cy="10.5" r="2.2"/><circle cx="22.5" cy="8.5" r="2.2"/><circle cx="29" cy="10.5" r="2.2"/><circle cx="35" cy="14.5" r="2.2"/><path class="d" d="M14.6 29.5h15.8"/>`,
  K: `<path d="M14 34c-1.5-6-1-11 1.5-13.5h14c2.5 2.5 3 7.5 1.5 13.5z"/><path d="M15.5 20.5c0-4.5 3.5-6.5 7-4 3.5-2.5 7-.5 7 4z"/><path d="M21 3.5h3V7h3.5v3H24v5.5h-3V10h-3.5V7H21z"/><path class="d" d="M14.4 29h16.2"/>`,
};
export function pieceSvg(p) {
  if (!p) return '';
  const W = p === p.toUpperCase();
  return `<svg class="pc ${W ? 'w' : 'b'}" viewBox="0 0 45 45" aria-hidden="true">${BASE}${SHAPES[p.toUpperCase()]}</svg>`;
}
const NAME = { P: 'peão', N: 'cavalo', B: 'bispo', R: 'torre', Q: 'dama', K: 'rei' };
const START_COUNT = { P: 8, N: 2, B: 2, R: 2, Q: 1 };
const VAL = { P: 1, N: 3, B: 3, R: 5, Q: 9 };

export function mount(root, ctx) {
  const D = createDuel(root, { theme: 'du-xadrez', ctx });
  let V = null, G = null, me = -1, myCol = null, flip = false, sel = -1, moves = [], promo = null, lastId = -1, built = false, drag = null;

  function build() {
    const b = D.board();
    let h = '';
    for (let k = 0; k < 64; k++) h += `<button class="sq" data-k="${k}"></button>`;
    b.innerHTML = h + '<div class="xz-promo" id="xzPromo" hidden></div>';
    built = true;
  }
  // k = posição na tela (0 = canto de cima à esquerda); i = casa no tabuleiro
  const idxOf = k => (flip ? 63 - k : k);
  const kOf = i => (flip ? 63 - i : i);

  function draw(anim) {
    const b = D.board(), pos = G.pos, last = G.last;
    const targets = new Map(moves.filter(m => m.f === sel).map(m => [m.t, m]));
    b.querySelectorAll('.sq').forEach(el => {
      const k = +el.dataset.k, i = idxOf(k), r = i >> 3, c = i & 7, p = pos.b[i];
      const cls = ['sq', (r + c) % 2 ? 'dk' : 'lt'];
      if (last && (i === last.f || i === last.t)) cls.push('last');
      if (i === sel) cls.push('sel');
      if (i === G.check) cls.push('chk');
      if (targets.has(i)) cls.push(p || targets.get(i).fl === 'ep' ? 'cap' : 'tgt');
      if (G.can.move && p && colorOf(p) === myCol && moves.some(m => m.f === i)) cls.push('mine');
      el.className = cls.join(' ');
      const lab = `${(k & 7) === 0 ? `<i class="rk">${8 - r}</i>` : ''}${k >> 3 === 7 ? `<i class="fl">${'abcdefgh'[c]}</i>` : ''}`;
      el.innerHTML = lab + pieceSvg(p);
      el.setAttribute('aria-label', `${sqName(i)}${p ? ' ' + NAME[p.toUpperCase()] + (colorOf(p) === 'w' ? ' branco' : ' preto') : ''}`);
    });
    if (anim && last) {
      const el = b.querySelector(`.sq[data-k="${kOf(last.t)}"] .pc`);
      if (el) {
        const dx = ((kOf(last.f) & 7) - (kOf(last.t) & 7)) * 100, dy = ((kOf(last.f) >> 3) - (kOf(last.t) >> 3)) * 100;
        el.animate([{ transform: `translate(${dx}%,${dy}%)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.3,.8,.3,1)' });
      }
      if (last.fl === 'k' || last.fl === 'q') {
        const rf = last.fl === 'k' ? last.t + 1 : last.t - 2, rt = last.fl === 'k' ? last.t - 1 : last.t + 1;
        const r = b.querySelector(`.sq[data-k="${kOf(rt)}"] .pc`);
        if (r) r.animate([{ transform: `translate(${((kOf(rf) & 7) - (kOf(rt) & 7)) * 100}%,0)` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.3,.8,.3,1)' });
      }
    }
  }

  function captured(col) {
    // peças da cor `col` que já saíram do tabuleiro
    const cnt = {}; for (const p of G.pos.b) if (p && colorOf(p) === col) cnt[p.toUpperCase()] = (cnt[p.toUpperCase()] || 0) + 1;
    const out = [];
    for (const T of ['Q', 'R', 'B', 'N', 'P']) for (let k = (cnt[T] || 0); k < START_COUNT[T]; k++) out.push(T);
    return out;
  }
  function material(col) { let s = 0; for (const p of G.pos.b) if (p && colorOf(p) === col && VAL[p.toUpperCase()]) s += VAL[p.toUpperCase()]; return s; }

  function controls() {
    const c = D.ctrl(), opp = 1 - (me >= 0 ? me : 0);
    let h = `<p class="du-msg">${esc(G.msg)}</p>`;
    if (me >= 0 && G.phase === 'play') {
      if (G.offer === opp) h += `<div class="du-ask"><span>${esc(V.seats[opp]?.name)} propõe empate</span><button class="btn gold small" data-a="accept">Aceitar</button><button class="btn line small" data-a="decline">Recusar</button></div>`;
      h += `<div class="du-btns"><button class="btn line small" data-a="offer" ${G.offer === me ? 'disabled' : ''}>${G.offer === me ? 'Empate proposto…' : '🤝 Propor empate'}</button><button class="btn ghost small" data-a="resign">🏳️ Desistir</button></div>`;
    }
    if (c.innerHTML !== h) c.innerHTML = h;
  }
  D.ctrl().addEventListener('click', async e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'resign' && !(await confirmDialog({ title: 'Desistir da partida?', text: 'O adversário ganha na hora.', yes: 'Desistir', no: 'Continuar' }))) return;
    ctx.act({ t: a });
  });

  function moveList() {
    let h = '<ol class="xz-moves">';
    for (let k = 0; k < G.sans.length; k += 2) h += `<li><span>${esc(G.sans[k])}</span><span>${esc(G.sans[k + 1] || '')}</span></li>`;
    D.list(h + '</ol>' + (G.sans.length ? '' : '<p class="hint">As brancas começam.</p>'));
  }

  function tryMove(f, t) {
    const ms = moves.filter(m => m.f === f && m.t === t);
    if (!ms.length) return false;
    if (ms[0].pr) { showPromo(f, t); return true; }
    send(f, t);
    return true;
  }
  function send(f, t, pr) {
    sel = -1; promo = null;
    D.q('xzPromo').hidden = true;
    sfx('clack');
    ctx.act({ t: 'move', f, to: t, pr });
  }
  function showPromo(f, t) {
    promo = { f, t };
    const el = D.q('xzPromo');
    const pcs = myCol === 'w' ? ['Q', 'R', 'B', 'N'] : ['q', 'r', 'b', 'n'];
    el.innerHTML = `<b>Promover a…</b><div>${pcs.map(p => `<button data-pr="${p.toUpperCase()}" aria-label="${NAME[p.toUpperCase()]}">${pieceSvg(p)}</button>`).join('')}</div><button class="btn ghost small" data-pr="x">Cancelar</button>`;
    el.hidden = false;
  }

  const board = D.board();
  board.addEventListener('click', e => {
    const pb = e.target.closest('[data-pr]');
    if (pb) { if (pb.dataset.pr === 'x') { promo = null; D.q('xzPromo').hidden = true; } else if (promo) send(promo.f, promo.t, pb.dataset.pr); return; }
    if (drag?.moved) return;
    const sq = e.target.closest('.sq'); if (!sq || !G?.can.move || promo) return;
    const i = idxOf(+sq.dataset.k), p = G.pos.b[i];
    if (sel >= 0 && tryMove(sel, i)) return;
    if (p && colorOf(p) === myCol && moves.some(m => m.f === i)) { sel = sel === i ? -1 : i; sfx('pop'); }
    else sel = -1;
    draw(false);
  });
  // arrastar a peça
  board.addEventListener('pointerdown', e => {
    const sq = e.target.closest('.sq'); if (!sq || !G?.can.move || promo) return;
    const i = idxOf(+sq.dataset.k), p = G.pos.b[i];
    if (!p || colorOf(p) !== myCol || !moves.some(m => m.f === i)) return;
    drag = { i, x: e.clientX, y: e.clientY, moved: false, ghost: null, id: e.pointerId };
  });
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
    if (!drag.moved) {
      drag.moved = true; sel = drag.i; draw(false);
      const src = board.querySelector(`.sq[data-k="${kOf(drag.i)}"] .pc`), r = src?.getBoundingClientRect();
      if (!src) return;
      const g = drag.ghost = src.cloneNode(true);
      g.classList.add('xz-ghost'); g.style.width = r.width * 1.15 + 'px'; g.style.height = r.height * 1.15 + 'px';
      document.body.append(g); src.style.opacity = '.25';
    }
    if (drag.ghost) { drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px'; }
  }
  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    d.ghost?.remove();
    if (d.moved) {
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.sq');
      const ok = el && board.contains(el) && tryMove(d.i, idxOf(+el.dataset.k));
      if (!ok) draw(false);
      setTimeout(() => { drag = null; }, 0);
    } else drag = null;
  }

  function update(v) {
    V = v; G = v.g;
    if (!G) return {};
    me = v.me.seat;
    myCol = me >= 0 ? (G.white === me ? 'w' : 'b') : null;
    flip = myCol ? myCol === 'b' : false;
    if (!built) build();
    const fresh = G.last && G.last.id !== lastId;
    if (fresh && lastId >= 0) sfx(G.last.cap ? 'knock' : 'clack');
    if (fresh && G.last.chk) sfx('ding', 0.15);
    if (G.last?.id !== lastId) { sel = -1; promo = null; D.q('xzPromo').hidden = true; }
    moves = G.can.move ? legalMoves(G.pos) : [];
    const chip = s => `<i class="xz-chip ${G.white === s ? 'w' : 'b'}"></i>`;
    D.bars(v, {
      active: G.phase === 'play' ? G.turn : -1, deadline: G.deadline, chip,
      info: s => {
        const col = G.white === s ? 'w' : 'b', oc = col === 'w' ? 'b' : 'w';
        const lost = captured(oc), adv = material(col) - material(oc);
        return `<span class="xz-cap">${lost.map(T => pieceSvg(oc === 'w' ? T : T.toLowerCase())).join('')}</span>${adv > 0 ? `<em>+${adv}</em>` : ''}`;
      },
    });
    draw(fresh && lastId >= 0);
    lastId = G.last ? G.last.id : 0;
    controls();
    moveList();
    D.runFx(G.fx);
    D.throws.update(v);
    D.spectate(v);
    if (v.status === 'ended') {
      const why = { mate: 'por xeque-mate', resign: 'por desistência', stale: 'Afogamento: quem joga não tem lance e não está em xeque.', fifty: '50 lances sem captura nem movimento de peão.', rep: 'A mesma posição apareceu 3 vezes.', material: 'Ninguém tem peças para dar mate.', agree: 'Os dois combinaram o empate.' }[G.result] || '';
      const title = G.draw ? 'Empate!' : G.winner === me ? 'Você venceu!' : `${V.seats[G.winner]?.name || '?'} venceu!`;
      if (!D.q('duOver').dataset.done) { sfx(G.draw ? 'ooh' : G.winner === me ? 'fanfare' : me >= 0 ? 'wah' : 'fanfare', 0.4); D.q('duOver').dataset.done = 1; }
      D.overlay(D.endHtml(v, title, G.draw ? why : `Venceu ${why} em ${Math.ceil(G.sans.length / 2)} lances.`));
    } else { D.overlay(null); delete D.q('duOver').dataset.done; }
    return { myTurn: G.can.move };
  }

  return {
    update,
    destroy() { removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); drag?.ghost?.remove(); D.destroy(); },
  };
}
