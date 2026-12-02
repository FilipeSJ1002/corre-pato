// Tela do Stop!: letra sorteada, folha de caderno pra escrever, STOP!, votação e placar.
import { esc, clock } from './ui.js';
import { norm, LETTERS } from '../lib/stop.js';
import { toon } from './toons.js';
import { lookOf } from '../lib/cast.js';
import { sfx, speak } from './truco-view.js';
import { createThrows } from './fun.js';

const BAD = { vazio: 'em branco', letra: 'letra errada', curta: 'curta demais', mesa: 'a mesa derrubou' };
const PH = { start: 'Preparando…', letter: 'Sorteando a letra…', write: 'Escreva!', stop: 'STOP!', vote: 'Hora de conferir', score: 'Pontos da rodada', over: 'Fim de jogo' };

export function mount(root, ctx) {
  root.innerHTML = `<div class="sto">
    <div class="st-head"><div class="st-letter" id="stLetter">?</div><div class="st-info"><b id="stRound"></b><span id="stPhase"></span></div><div class="st-time" id="stTime"></div></div>
    <div class="st-bar"><i id="stBar"></i></div>
    <div class="st-players" id="stPlayers"></div>
    <div class="st-body" id="stBody"></div>
    <div class="st-over" id="stOver"></div></div>`;
  const q = id => root.querySelector('#' + id);
  let V = null, G = null, me = -1, dead = false, lastFx = null, bodyKey = '', spinning = 0, shownLetter = '';
  let sendT = 0, lastSent = '';
  const faceEl = s => q('stPlayers').querySelector(`[data-seat="${s}"] .toon`);
  const nm = s => esc(V.seats[s]?.name || '?');

  // ---------- letra (roleta) ----------
  function letter() {
    const el = q('stLetter');
    if (G.phase === 'letter' && shownLetter !== G.letter + G.round) {
      shownLetter = G.letter + G.round;
      clearInterval(spinning);
      const end = clock.toLocal(G.deadline) - 700;
      el.classList.add('spin');
      spinning = setInterval(() => {
        if (Date.now() >= end) { clearInterval(spinning); spinning = 0; el.classList.remove('spin'); el.textContent = G.letter; el.classList.add('land'); setTimeout(() => el.classList.remove('land'), 600); sfx('ding'); speak(`Letra ${G.letter}!`, 4, 'normal', 2); return; }
        el.textContent = LETTERS[Math.random() * LETTERS.length | 0]; sfx('flick');
      }, 90);
    } else if (!spinning) el.textContent = G.letter || '?';
  }

  // ---------- folha de respostas ----------
  const inputs = () => [...q('stBody').querySelectorAll('.st-sheet input')];
  const values = () => inputs().map(i => i.value);
  function push(now) {
    clearTimeout(sendT);
    const go = () => { const v = values(); const k = JSON.stringify(v); if (k === lastSent || !G?.can.write) return; lastSent = k; ctx.act({ t: 'ans', a: v }); };
    if (now) go(); else sendT = setTimeout(go, G?.phase === 'stop' ? 150 : 600);
  }
  function stopReady() {
    const b = q('stBody').querySelector('#stStop');
    if (b) b.disabled = !G.can.stop || inputs().some(i => !norm(i.value));
  }
  function sheet() {
    const mine = G.mine || [];
    return `<form class="st-sheet" id="stSheet" autocomplete="off"><div class="st-lines">${G.cats.map((c, k) => `<label><span>${esc(c)}</span><input data-k="${k}" maxlength="30" value="${esc(mine[k] || '')}" ${G.can.write ? '' : 'disabled'} autocapitalize="sentences" spellcheck="false" enterkeyhint="next" placeholder="${esc(G.letter)}…"></label>`).join('')}</div>
      <button type="submit" class="st-stopbtn" id="stStop" disabled>STOP!</button></form>`;
  }

  // ---------- conferência e pontos ----------
  function board() {
    const seats = Object.keys(G.answers).map(Number);
    const scoring = !!G.pts;
    return `<div class="st-cards">${G.cats.map((cat, c) => {
      const okNorm = {};
      seats.forEach(s => { if (!G.bad[s][c]) { const n = norm(G.answers[s][c]); okNorm[n] = (okNorm[n] || 0) + 1; } });
      return `<section class="st-card"><h3>${esc(cat)} <small>${esc(G.letter)}</small></h3><ul>${seats.map(s => {
        const a = G.answers[s][c] || '', bad = G.bad[s][c], v = G.votes?.[`${c}:${s}`], dup = !bad && okNorm[norm(a)] > 1;
        const pts = scoring ? `<b class="pts p${G.pts[s][c]}">${G.pts[s][c]}</b>` : '';
        const tag = bad ? `<em class="bad">${BAD[bad]}</em>` : dup ? '<em class="dup">repetida</em>' : '';
        const btn = G.can.vote && s !== me && !(bad && bad !== 'mesa') ? `<button class="st-no${v?.mine ? ' on' : ''}" data-c="${c}" data-s="${s}" title="Não vale!">👎${v?.n ? ` ${v.n}` : ''}</button>` : v?.n ? `<span class="st-n">👎 ${v.n}</span>` : '';
        return `<li class="${bad ? 'x' : ''}${s === me ? ' me' : ''}"><span class="f">${toon(lookOf(V.seats[s]), 'none')}</span><span class="a"><small>${nm(s)}</small><span>${a ? esc(a) : '—'}</span></span>${tag}${btn}${pts}</li>`;
      }).join('')}</ul></section>`;
    }).join('')}</div>
    ${G.phase === 'vote' ? `<div class="st-foot">${G.can.ready ? '<button class="btn gold" id="stReady">Tudo conferido ✔</button>' : '<p>Esperando os outros conferirem…</p>'}<p class="hint">Toque em 👎 nas respostas que não valem. Mais da metade da mesa votou, derrubou.</p></div>` : ''}`;
  }

  function render() {
    if (!G || dead) return;
    letter();
    q('stRound').textContent = G.round ? `Rodada ${G.round} de ${G.rounds}` : 'Stop!';
    q('stPhase').textContent = G.phase === 'stop' && G.stopBy >= 0 ? `STOP! de ${V.seats[G.stopBy]?.name}` : PH[G.phase] || '';
    // jogadores: progresso durante a escrita, pontos depois
    const total = G.cats.length;
    q('stPlayers').innerHTML = Object.keys(G.progress).map(Number).sort((a, b) => G.score[b] - G.score[a]).map(s => {
      const writing = G.phase === 'write' || G.phase === 'stop';
      const extra = writing ? `<small class="prog"><i style="width:${G.progress[s] / total * 100}%"></i></small>` : G.phase === 'vote' ? `<small>${G.ready.includes(s) ? '✔ conferiu' : '…'}</small>` : '';
      const gain = G.pts ? `<em>+${G.pts[s].reduce((a, b) => a + b, 0)}</em>` : '';
      return `<div class="st-p${s === me ? ' me' : ''}${s === G.stopBy ? ' stopper' : ''}" data-seat="${s}"><button class="toon" aria-label="${nm(s)}">${toon(lookOf(V.seats[s]), s === G.stopBy ? 'shout' : 'none')}</button><span><b>${nm(s)}</b><small>${G.score[s]} pts ${gain}</small>${extra}</span></div>`;
    }).join('');
    // corpo
    const group = G.phase === 'write' || G.phase === 'stop' ? 'sheet' : G.answers ? 'board' : 'wait';
    const key = `${group}|${G.round}|${group === 'board' ? JSON.stringify([G.votes, G.bad, G.pts, G.ready.includes(me), G.can.vote]) : ''}`;
    const body = q('stBody');
    if (key !== bodyKey) {
      const keepScroll = window.scrollY;
      bodyKey = key;
      if (group === 'sheet') { body.innerHTML = sheet(); lastSent = JSON.stringify(values()); }
      else if (group === 'board') { body.innerHTML = board(); window.scrollTo(0, keepScroll); }
      else body.innerHTML = `<div class="st-wait"><p>${G.phase === 'letter' ? 'Atenção pra letra…' : 'Pega o lápis! ✏️'}</p></div>`;
    }
    if (group === 'sheet') {
      body.querySelector('#stSheet').classList.toggle('stopped', G.phase === 'stop');
      inputs().forEach(i => { i.disabled = !G.can.write; });
      stopReady();
    }
    // fim
    const o = q('stOver');
    if (V.status === 'ended' && G.ranking) {
      if (!o.innerHTML) {
        const medal = ['🥇', '🥈', '🥉'];
        o.innerHTML = `<div class="st-final"><div class="box"><h2>${G.ranking[0] === me ? 'Você venceu! 🏆' : `${nm(G.ranking[0])} venceu!`}</h2><ol>${G.ranking.map((s, k) => `<li><span class="m">${medal[k] || k + 1}</span><span class="f">${toon(lookOf(V.seats[s]), k === 0 ? 'laugh' : 'none')}</span><span class="n">${nm(s)}</span><b>${G.score[s]}</b></li>`).join('')}</ol>
          ${V.host ? '<div class="row center"><button class="btn gold" data-op="restart">Jogar de novo</button><button class="btn line" data-op="lobby">Lobby</button></div>' : '<p>Esperando o anfitrião…</p>'}</div></div>`;
      }
    } else o.innerHTML = '';
    clockTick();
  }
  function clockTick() {
    if (!G) return;
    const left = G.deadline && G.phase !== 'over' ? Math.max(0, G.deadline - clock.now()) : 0;
    q('stTime').textContent = left ? Math.ceil(left / 1000) + 's' : '';
    q('stTime').classList.toggle('hurry', (G.phase === 'write' && left < 10000) || G.phase === 'stop');
    q('stBar').style.width = G.total && left ? Math.min(100, left / G.total * 100) + '%' : '0%';
  }
  const timer = setInterval(clockTick, 250);

  root.addEventListener('input', e => { if (e.target.matches('.st-sheet input')) { push(false); stopReady(); } });
  root.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !e.target.matches('.st-sheet input')) return;
    e.preventDefault();
    const all = inputs(), k = all.indexOf(e.target);
    if (all[k + 1]) all[k + 1].focus(); else e.target.blur();
  });
  root.addEventListener('submit', e => {
    if (!e.target.matches('#stSheet')) return;
    e.preventDefault();
    clearTimeout(sendT);
    const v = values(); lastSent = JSON.stringify(v);
    ctx.act({ t: 'stop', a: v });
  });
  root.addEventListener('click', e => {
    const no = e.target.closest('.st-no'); if (no) { ctx.act({ t: 'vote', c: +no.dataset.c, s: +no.dataset.s }); return; }
    if (e.target.closest('#stReady')) { e.target.disabled = true; ctx.act({ t: 'ready' }); return; }
    const op = e.target.closest('[data-op]'); if (op) ctx.send(op.dataset.op);
  });
  const throws = createThrows({ anchor: s => faceEl(s), send: ctx.send, stage: root, onHit: () => {} });
  throws.setMe(() => me);
  q('stPlayers').addEventListener('click', e => { const f = e.target.closest('.toon'); if (!f) return; const s = +f.closest('[data-seat]').dataset.seat; if (s !== me) throws.menu(s, f); });

  function runFx() {
    const nowHost = clock.now();
    if (lastFx === null) lastFx = Math.max(0, ...G.fx.filter(e => e.at < nowHost - 1500).map(e => e.id));
    for (const e of G.fx) {
      if (e.id <= lastFx) continue;
      lastFx = e.id;
      setTimeout(() => {
        if (dead) return;
        if (e.k === 'sfx') sfx(e.s);
        else if (e.k === 'stop') {
          push(true); // manda o que eu já escrevi antes de travar
          const b = document.createElement('div'); b.className = 'st-stamp'; b.innerHTML = `STOP!<small>${nm(e.s)}</small>`;
          root.querySelector('.sto').append(b); setTimeout(() => b.remove(), 2200);
          speak('Stop!', 4, 'shout', 3);
        }
      }, Math.max(0, clock.toLocal(e.at) - Date.now()));
    }
  }

  return {
    update(view) {
      const was = G?.phase;
      V = view; G = view.g; me = view.me.seat;
      if (was === 'write' && G.phase === 'stop') push(true);
      render(); runFx(); throws.update(view);
      return { myTurn: !!(G.can.stop && G.phase === 'write') || !!G.can.ready };
    },
    destroy() { dead = true; clearInterval(timer); clearInterval(spinning); clearTimeout(sendT); throws.destroy(); },
  };
}
