// Tela do Go: goban de madeira em SVG, pedras com brilho, prévia ao passar o mouse e contagem no fim.
import { esc, confirmDialog } from './ui.js';
import { sfx } from './truco-view.js';
import { createDuel } from './duel.js';
import { legal, KOMI, BLACK, WHITE, coord } from '../lib/go.js';

const STARS = { 9: [[2, 2], [2, 6], [6, 2], [6, 6], [4, 4]], 13: [[3, 3], [3, 9], [9, 3], [9, 9], [6, 6], [3, 6], [6, 3], [9, 6], [6, 9]] };
const fmt = x => String(x).replace('.', ',');

export function mount(root, ctx) {
  const D = createDuel(root, { theme: 'du-go', ctx, side: 'Partida' });
  let V = null, G = null, me = -1, myCol = 0, n = 0, lastId = -1, hover = -1;

  function boardSvg() {
    const N = G.pos.n, P = 100 / N, half = P / 2;
    let h = `<svg class="go-svg" viewBox="0 0 100 100" aria-hidden="true"><defs>
      <radialGradient id="goB" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#6a6a72"/><stop offset=".45" stop-color="#1f1f24"/><stop offset="1" stop-color="#050506"/></radialGradient>
      <radialGradient id="goW" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#ecebe4"/><stop offset="1" stop-color="#bdb9ac"/></radialGradient></defs><g class="go-lines">`;
    for (let k = 0; k < N; k++) {
      const x = half + k * P;
      h += `<line x1="${half}" y1="${x}" x2="${100 - half}" y2="${x}"/><line x1="${x}" y1="${half}" x2="${x}" y2="${100 - half}"/>`;
    }
    h += '</g>';
    for (const [r, c] of STARS[N] || []) h += `<circle class="go-star" cx="${half + c * P}" cy="${half + r * P}" r="${P * 0.09}"/>`;
    // coordenadas
    for (let k = 0; k < N; k++) {
      h += `<text class="go-co" x="${half + k * P}" y="${100 - P * 0.08}">${'ABCDEFGHJKLMNOPQRST'[k]}</text>`;
      h += `<text class="go-co" x="${P * 0.12}" y="${half + k * P + P * 0.08}" text-anchor="start">${N - k}</text>`;
    }
    h += '<g id="goStones"></g><g id="goMarks"></g></svg>';
    return h;
  }
  function build() {
    n = G.pos.n;
    const b = D.board();
    let pts = '';
    for (let i = 0; i < n * n; i++) pts += `<button class="gp" data-i="${i}" style="left:${(i % n) * 100 / n}%;top:${((i / n) | 0) * 100 / n}%;width:${100 / n}%;height:${100 / n}%" aria-label="${coord(n, i)}"></button>`;
    b.innerHTML = `<div class="go-wood">${boardSvg()}<div class="go-pts">${pts}</div></div>`;
  }
  function stones(anim) {
    const N = n, P = 100 / N, half = P / 2, r = P * 0.47, pos = G.pos, dead = new Set(G.dead || []);
    let s = '', m = '';
    for (let i = 0; i < N * N; i++) {
      const col = pos.b[i];
      const cx = half + (i % N) * P, cy = half + ((i / N) | 0) * P;
      if (col) {
        const isNew = anim && G.last && G.last.i === i;
        s += `<g class="st${dead.has(i) ? ' dead' : ''}${isNew ? ' drop' : ''}" style="transform-origin:${cx}px ${cy}px"><circle cx="${cx + P * 0.05}" cy="${cy + P * 0.07}" r="${r}" class="sh"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${col === BLACK ? 'goB' : 'goW'})" class="${col === BLACK ? 'b' : 'w'}"/></g>`;
        if (G.last && G.last.i === i && G.phase === 'play') m += `<circle class="go-last ${col === BLACK ? 'onb' : 'onw'}" cx="${cx}" cy="${cy}" r="${r * 0.42}"/>`;
        if (dead.has(i)) m += `<path class="go-x" d="M${cx - r * 0.4} ${cy - r * 0.4}L${cx + r * 0.4} ${cy + r * 0.4}M${cx + r * 0.4} ${cy - r * 0.4}L${cx - r * 0.4} ${cy + r * 0.4}"/>`;
      } else if (i === hover && G.can.play && legal(G.pos, i)) {
        s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${myCol === BLACK ? 'goB' : 'goW'})" opacity=".5"/>`;
      }
      if (G.score && (G.phase === 'score' || G.phase === 'over')) {
        const o = G.score.own[i];
        if (o && (!col || dead.has(i))) m += `<rect class="go-terr ${o === BLACK ? 'b' : 'w'}" x="${cx - P * 0.14}" y="${cy - P * 0.14}" width="${P * 0.28}" height="${P * 0.28}" rx="${P * 0.04}"/>`;
      }
    }
    // pedras capturadas no último lance somem com um "puf"
    if (anim && G.last?.taken?.length) for (const i of G.last.taken) {
      const cx = half + (i % N) * P, cy = half + ((i / N) | 0) * P;
      s += `<circle class="go-poof ${G.last.col === BLACK ? 'w' : 'b'}" cx="${cx}" cy="${cy}" r="${r}" style="transform-origin:${cx}px ${cy}px" fill="url(#${G.last.col === BLACK ? 'goW' : 'goB'})"/>`;
    }
    D.q('goStones').innerHTML = s;
    D.q('goMarks').innerHTML = m;
  }

  function controls() {
    const opp = 1 - (me >= 0 ? me : 0);
    let h = `<p class="du-msg">${esc(G.msg)}</p>`;
    if (G.phase === 'score' && G.score) {
      h += `<div class="go-score"><span>⚫ ${fmt(G.score.b)}</span><span>⚪ ${fmt(G.score.w)} <small>(komi ${fmt(KOMI)})</small></span></div>`;
      if (me >= 0) h += G.agree[me] ? `<p class="hint">Você confirmou. Esperando ${esc(V.seats[opp]?.name || '')}…</p>`
        : `<div class="du-btns"><button class="btn gold small" data-a="agree">✅ Confirmar contagem</button><button class="btn line small" data-a="resume">↩️ Continuar jogando</button></div>`;
    } else if (me >= 0 && G.phase === 'play') {
      h += `<div class="du-btns"><button class="btn line small" data-a="pass" ${G.can.play ? '' : 'disabled'}>✋ Passar a vez</button><button class="btn ghost small" data-a="resign">🏳️ Desistir</button></div>`;
      if (G.pos.passes === 1 && G.can.play) h += '<p class="hint go-hint">O outro passou. Se você passar também, o jogo acaba e vai pra contagem.</p>';
    }
    const c = D.ctrl();
    if (c.innerHTML !== h) c.innerHTML = h;
  }
  D.ctrl().addEventListener('click', async e => {
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    const a = b.dataset.a;
    if (a === 'resign' && !(await confirmDialog({ title: 'Desistir da partida?', text: 'O adversário ganha na hora.', yes: 'Desistir', no: 'Continuar' }))) return;
    if (a === 'pass') sfx('knock');
    ctx.act({ t: a });
  });
  D.board().addEventListener('click', e => {
    const p = e.target.closest('.gp'); if (!p || !G) return;
    const i = +p.dataset.i;
    if (G.can.score) { if (G.pos.b[i]) { sfx('pop'); ctx.act({ t: 'toggle', i }); } return; }
    if (!G.can.play) return;
    if (!legal(G.pos, i)) { sfx('bonk'); return; }
    hover = -1;
    sfx('clack');
    ctx.act({ t: 'play', i });
  });
  D.board().addEventListener('pointerover', e => {
    const p = e.target.closest('.gp');
    const i = p ? +p.dataset.i : -1;
    if (i !== hover && e.pointerType === 'mouse') { hover = i; if (G) stones(false); }
  });
  D.board().addEventListener('pointerleave', () => { if (hover >= 0) { hover = -1; if (G) stones(false); } });

  function update(v) {
    V = v; G = v.g;
    if (!G) return {};
    me = v.me.seat;
    myCol = me >= 0 ? (G.black === me ? BLACK : WHITE) : 0;
    if (G.pos.n !== n || !D.q('goStones')) build();
    const fresh = G.last && G.last.id !== lastId;
    if (fresh && lastId >= 0 && !G.last.pass) { sfx('clack'); if (G.last.taken?.length) sfx('knock', 0.15); }
    stones(fresh && lastId >= 0);
    lastId = G.last ? G.last.id : 0;
    D.board().classList.toggle('scoring', G.phase === 'score');
    D.board().classList.toggle('myturn', !!G.can.play);
    D.bars(v, {
      active: G.phase === 'play' ? G.turn : -1, deadline: G.phase === 'play' ? G.deadline : 0,
      chip: s => `<i class="xz-chip ${G.black === s ? 'b' : 'w'}"></i>`,
      info: s => { const col = G.black === s ? BLACK : WHITE; return `Capturou ${G.pos.caps[col]}${col === WHITE ? ` · komi ${fmt(KOMI)}` : ''}`; },
    });
    controls();
    const rules = '<p class="hint">Cerque território e capture pedras sem liberdades. Ninguém pode suicidar a própria pedra, nem retomar o ko na hora. Quando os dois passarem, conta: pedras + território. As brancas ganham 6,5 de komi por começarem depois.</p>';
    D.list(`<ul class="go-log">${G.log.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` + (G.log.length < 3 ? rules : ''));
    D.runFx(G.fx);
    D.throws.update(v);
    D.spectate(v);
    if (v.status === 'ended') {
      const title = G.winner === me ? 'Você venceu!' : `${V.seats[G.winner]?.name || '?'} venceu!`;
      const sub = G.score && G.result === 'score' ? `Pretas ${fmt(G.score.b)} × Brancas ${fmt(G.score.w)} (com komi). ${esc(G.msg)}.` : esc(G.msg);
      if (!D.q('duOver').dataset.done) { sfx(G.winner === me || me < 0 ? 'fanfare' : 'wah', 0.4); D.q('duOver').dataset.done = 1; }
      D.overlay(D.endHtml(v, title, sub));
    } else { D.overlay(null); delete D.q('duOver').dataset.done; }
    return { myTurn: G.can.play || (G.can.score && !G.agree[me]) };
  }
  return { update, destroy: () => D.destroy() };
}
