// Tela das Damas: tabuleiro verde de clube, pedras de marfim e de ébano, captura casa por casa.
import { esc, confirmDialog } from './ui.js';
import { sfx } from './truco-view.js';
import { createDuel } from './duel.js';
import { legalMoves, colorOf, isKing, sqName } from '../lib/damas.js';

const CROWN = '<path class="cr" d="M11 25l-2-10 6 5 5-8 5 8 6-5-2 10z"/>';
export function discSvg(p) {
  if (!p) return '';
  const W = colorOf(p) === 'w';
  return `<svg class="dm ${W ? 'w' : 'b'}${isKing(p) ? ' k' : ''}" viewBox="0 0 40 40" aria-hidden="true">
    <ellipse class="sh" cx="20" cy="24" rx="16" ry="13"/><circle class="o" cx="20" cy="20" r="16"/><circle class="i" cx="20" cy="20" r="11.5"/><circle class="i2" cx="20" cy="20" r="7"/>${isKing(p) ? CROWN : ''}</svg>`;
}

export function mount(root, ctx) {
  const D = createDuel(root, { theme: 'du-damas', ctx });
  let V = null, G = null, me = -1, myCol = null, flip = false, sel = -1, path = [], moves = [], lastId = -1, built = false;

  function build() {
    let h = '';
    for (let k = 0; k < 64; k++) h += `<button class="sq" data-k="${k}"></button>`;
    D.board().innerHTML = h;
    built = true;
  }
  const idxOf = k => (flip ? 63 - k : k);
  const kOf = i => (flip ? 63 - i : i);
  // lances que começam em `sel` e seguem o caminho já clicado
  const following = () => moves.filter(m => m.f === sel && path.every((q, k) => m.path[k] === q));

  function draw(anim) {
    const b = D.board(), pos = G.pos, last = G.last;
    const nexts = new Set(sel >= 0 ? following().map(m => m.path[path.length]).filter(x => x != null) : []);
    const hopCaps = new Set(sel >= 0 && path.length ? following()[0]?.caps.slice(0, path.length) || [] : []);
    const movable = new Set(moves.map(m => m.f));
    const forced = moves.length && moves[0].caps.length > 0;
    b.querySelectorAll('.sq').forEach(el => {
      const k = +el.dataset.k, i = idxOf(k), r = i >> 3, c = i & 7;
      const here = sel >= 0 && path.length ? (i === sel ? '' : i === path[path.length - 1] ? pos.b[sel] : pos.b[i]) : pos.b[i];
      const cls = ['sq', (r + c) % 2 ? 'dk' : 'lt'];
      if (last && (i === last.f || i === last.t || last.path.includes(i))) cls.push('last');
      if (i === sel && !path.length) cls.push('sel');
      if (path.length && i === path[path.length - 1]) cls.push('sel');
      if (nexts.has(i)) cls.push(forced ? 'cap' : 'tgt');
      if (hopCaps.has(i)) cls.push('gone');
      if (G.can.move && sel < 0 && movable.has(i)) cls.push('mine', forced ? 'must' : '');
      el.className = cls.filter(Boolean).join(' ');
      el.innerHTML = discSvg(here);
      el.setAttribute('aria-label', `${sqName(i)}${here ? (colorOf(here) === 'w' ? ' branca' : ' preta') + (isKing(here) ? ' dama' : '') : ''}`);
    });
    if (anim && last) {
      const el = b.querySelector(`.sq[data-k="${kOf(last.t)}"] .dm`);
      if (el) {
        const pts = [last.f, ...last.path];
        const off = i => `translate(${((kOf(i) & 7) - (kOf(last.t) & 7)) * 100}%,${((kOf(i) >> 3) - (kOf(last.t) >> 3)) * 100}%)`;
        el.animate(pts.map((i, n) => ({ transform: off(i) + (n && n < pts.length - 1 ? ' scale(1.15)' : ''), offset: n / (pts.length - 1) })), { duration: 260 * last.path.length, easing: 'ease-in-out' });
      }
      last.caps.forEach((ci, n) => {
        const sq = b.querySelector(`.sq[data-k="${kOf(ci)}"]`);
        if (!sq) return;
        const ghost = document.createElement('span');
        ghost.className = 'dm-gone';
        ghost.innerHTML = discSvg(G.pos.turn === 'w' ? 'w' : 'b');
        sq.append(ghost);
        ghost.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 1, transform: 'scale(1.2)', offset: 0.5 }, { opacity: 0, transform: 'scale(.2) rotate(90deg)' }], { duration: 420, delay: 200 + n * 260, fill: 'both' }).onfinish = () => ghost.remove();
        setTimeout(() => sfx('knock'), 200 + n * 260);
      });
    }
  }

  function controls() {
    const opp = 1 - (me >= 0 ? me : 0);
    let h = `<p class="du-msg">${esc(G.msg)}</p>`;
    if (G.can.move && moves.length && moves[0].caps.length) h += `<p class="dm-must">Captura obrigatória: ${moves[0].caps.length > 1 ? `tem que comer ${moves[0].caps.length} peças` : 'tem que comer'}!</p>`;
    if (me >= 0 && G.phase === 'play') {
      if (G.offer === opp) h += `<div class="du-ask"><span>${esc(V.seats[opp]?.name)} propõe empate</span><button class="btn gold small" data-a="accept">Aceitar</button><button class="btn line small" data-a="decline">Recusar</button></div>`;
      h += `<div class="du-btns"><button class="btn line small" data-a="offer" ${G.offer === me ? 'disabled' : ''}>${G.offer === me ? 'Empate proposto…' : '🤝 Propor empate'}</button><button class="btn ghost small" data-a="resign">🏳️ Desistir</button></div>`;
    }
    const c = D.ctrl();
    if (c.innerHTML !== h) c.innerHTML = h;
  }
  D.ctrl().addEventListener('click', async e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'resign' && !(await confirmDialog({ title: 'Desistir da partida?', text: 'O adversário ganha na hora.', yes: 'Desistir', no: 'Continuar' }))) return;
    ctx.act({ t: a });
  });

  D.board().addEventListener('click', e => {
    const sq = e.target.closest('.sq'); if (!sq || !G?.can.move) return;
    const i = idxOf(+sq.dataset.k);
    if (sel >= 0) {
      const opts = following().filter(m => m.path[path.length] === i);
      if (opts.length) {
        path.push(i);
        const done = opts.find(m => m.path.length === path.length);
        if (done) { const send = { t: 'move', f: sel, path: path.slice() }; sel = -1; path = []; sfx('clack'); draw(false); ctx.act(send); return; }
        sfx('pop'); draw(false); return;
      }
    }
    path = [];
    if (moves.some(m => m.f === i) && sel !== i) { sel = i; sfx('pop'); }
    else sel = -1;
    draw(false);
  });

  function update(v) {
    V = v; G = v.g;
    if (!G) return {};
    me = v.me.seat;
    myCol = me >= 0 ? (G.white === me ? 'w' : 'b') : null;
    flip = myCol === 'b';
    if (!built) build();
    const fresh = G.last && G.last.id !== lastId;
    if (fresh) { sel = -1; path = []; if (lastId >= 0) sfx('clack'); if (G.last.crowned) sfx('ding', 0.3); }
    moves = G.can.move ? legalMoves(G.pos) : [];
    const count = col => G.pos.b.filter(p => p && colorOf(p) === col).length, kings = col => G.pos.b.filter(p => p && colorOf(p) === col && isKing(p)).length;
    D.bars(v, {
      active: G.phase === 'play' ? G.turn : -1, deadline: G.deadline,
      chip: s => `<i class="xz-chip ${G.white === s ? 'w' : 'b'}"></i>`,
      info: s => { const col = G.white === s ? 'w' : 'b', k = kings(col); return `<span class="dm-count">${discSvg(col)} ${count(col)}${k ? ` · ${discSvg(col.toUpperCase())} ${k}` : ''}</span>`; },
    });
    draw(fresh && lastId >= 0);
    lastId = G.last ? G.last.id : 0;
    controls();
    let h = '<ol class="xz-moves">';
    for (let k = 0; k < G.log.length; k += 2) h += `<li><span>${esc(G.log[k])}</span><span>${esc(G.log[k + 1] || '')}</span></li>`;
    D.list(h + '</ol>' + (G.log.length ? '' : '<p class="hint">As brancas começam. Pedra anda pra frente e come pra frente e pra trás.</p>'));
    D.runFx(G.fx);
    D.throws.update(v);
    D.spectate(v);
    if (v.status === 'ended') {
      const title = G.draw ? 'Empate!' : G.winner === me ? 'Você venceu!' : `${V.seats[G.winner]?.name || '?'} venceu!`;
      if (!D.q('duOver').dataset.done) { sfx(G.draw ? 'ooh' : G.winner === me || me < 0 ? 'fanfare' : 'wah', 0.4); D.q('duOver').dataset.done = 1; }
      D.overlay(D.endHtml(v, title, esc(G.msg)));
    } else { D.overlay(null); delete D.q('duOver').dataset.done; }
    return { myTurn: G.can.move };
  }
  return { update, destroy: () => D.destroy() };
}
