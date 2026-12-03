// Tela da Forca: Campanha — a lousa verde com moldura de madeira do jogo do colega (forca e boneco a giz,
// cenário que vira pista), com a turma em cima: caras, pontos, vez e relógio. O anfitrião decide tudo.
import { esc, clock } from './ui.js';
import { sfx } from './truco-view.js';
import { toon } from './toons.js';
import { lookOf, voiceOf } from '../lib/cast.js';
import { createTalk, createThrows, shake } from './fun.js';
import { timerBar } from './duel.js';
import { PARTS, MAXL } from '../lib/forca.js';

const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const SVG = `<svg viewBox="0 0 240 260" aria-hidden="true">
<g opacity=".55">
<g class="scene" data-sc="campo"><circle cx="214" cy="48" r="15" fill="#ffd35c"/><path d="M0 232Q80 200 240 222V260H0Z" fill="#3f7a3a"/><path d="M196 214v-22M214 216v-22M232 218v-22M190 200h48" stroke="#c98a4b" stroke-width="4"/><path d="M100 70q10-10 20 0q10-10 20 0" stroke="#f4f1e6" stroke-width="3" fill="none"/></g>
<g class="scene" data-sc="cozinha"><path d="M0 40h240M0 80h240M0 120h240M0 160h240M0 200h240M40 0v226M80 0v226M120 0v226M160 0v226M200 0v226" stroke="#ffffff24" stroke-width="2"/><rect x="0" y="226" width="240" height="34" fill="#7a4718"/><rect x="200" y="200" width="30" height="24" rx="4" fill="#a9c2b4"/><path d="M196 204h-6M234 204h6" stroke="#a9c2b4" stroke-width="4"/><path d="M208 194q4-8 0-14M220 194q4-8 0-14" stroke="#f4f1e6" stroke-width="2" fill="none"/></g>
<g class="scene" data-sc="casa"><rect x="198" y="40" width="34" height="28" rx="3" fill="none" stroke="#c98a4b" stroke-width="4"/><path d="M202 64l9-10 7 6 5-5 6 9" stroke="#8fe08a" stroke-width="3" fill="none"/><path d="M0 230h240" stroke="#c98a4b" stroke-width="6"/><path d="M222 228v-40" stroke="#a9c2b4" stroke-width="3"/><path d="M210 188h24l-6-16h-12z" fill="#ffd35c"/></g>
<g class="scene" data-sc="cidade"><path d="M0 260V200h22v-30h26v40h20V185h14V160h30v100zM180 260V190h20v-40h20v30h20v80z" fill="#16302a"/><g fill="#ffd35c"><rect x="6" y="210" width="5" height="6"/><rect x="28" y="180" width="5" height="6"/><rect x="38" y="200" width="5" height="6"/><rect x="186" y="200" width="5" height="6"/><rect x="206" y="165" width="5" height="6"/><rect x="226" y="195" width="5" height="6"/></g></g>
<g class="scene" data-sc="mar"><circle cx="214" cy="46" r="15" fill="#ffd35c"/><path d="M0 214q20-10 40 0t40 0t40 0t40 0t40 0t40 0V260H0Z" fill="#2f86b8"/><path d="M0 232q20-10 40 0t40 0t40 0t40 0t40 0t40 0" stroke="#bfe3ee" stroke-width="3" fill="none"/><circle cx="210" cy="190" r="3" fill="#bfe3ee"/><circle cx="220" cy="176" r="4" fill="none" stroke="#bfe3ee" stroke-width="2"/></g>
<g class="scene" data-sc="esporte"><path d="M0 222h240v38H0Z" fill="#3f7a3a"/><path d="M0 240h240" stroke="#f4f1e6" stroke-width="2"/><path d="M196 222v-48h40v48" stroke="#f4f1e6" stroke-width="4" fill="none"/><path d="M200 178h32M200 190h32M200 202h32M200 214h32M206 174v48M216 174v48M226 174v48" stroke="#f4f1e6" stroke-width="1" opacity=".6"/><circle cx="120" cy="214" r="8" fill="#f4f1e6"/></g>
<g class="scene" data-sc="ceu"><path d="M222 32a16 16 0 1 0 6 26a13 13 0 1 1-6-26z" fill="#ffd35c"/><g fill="#f4f1e6"><circle cx="100" cy="60" r="2"/><circle cx="130" cy="90" r="1.6"/><circle cx="215" cy="110" r="2"/><circle cx="20" cy="150" r="1.6"/><circle cx="110" cy="150" r="2"/><circle cx="225" cy="200" r="1.6"/></g><circle cx="110" cy="210" r="12" fill="#ff7b6b"/><ellipse cx="110" cy="210" rx="22" ry="6" fill="none" stroke="#f4f1e6" stroke-width="2"/></g>
</g>
<rect x="18" y="238" width="150" height="14" rx="5" fill="#7a4718"/>
<rect x="48" y="18" width="14" height="226" rx="5" fill="#a8692e"/>
<rect x="48" y="18" width="142" height="14" rx="5" fill="#a8692e"/>
<path d="M62 64L98 32" stroke="#7a4718" stroke-width="9" stroke-linecap="round"/>
<line class="fc-rope" x1="172" y1="32" x2="172" y2="60" stroke="#d9c79a" stroke-width="4"/>
<g class="fc-man" stroke="#f4f1e6" stroke-width="7" stroke-linecap="round" fill="none">
<line class="part" data-p="1" x1="172" y1="106" x2="172" y2="168"/>
<line class="part" data-p="2" x1="172" y1="122" x2="146" y2="150"/>
<line class="part" data-p="3" x1="172" y1="122" x2="198" y2="150"/>
<line class="part" data-p="4" x1="172" y1="166" x2="152" y2="206"/>
<line class="part" data-p="5" x1="172" y1="166" x2="192" y2="206"/>
<g class="part" data-p="0" stroke-width="3">
<circle cx="172" cy="83" r="23" fill="#ffd35c" stroke="#5a3d08" stroke-width="4"/>
<g class="face" data-f="fOk" stroke="#3a2a05"><circle cx="164" cy="80" r="2.5" fill="#3a2a05"/><circle cx="180" cy="80" r="2.5" fill="#3a2a05"/><path d="M162 91Q172 99 182 91"/></g>
<g class="face" data-f="fWorry" stroke="#3a2a05"><path d="M159 73l9 3M185 73l-9 3"/><circle cx="164" cy="81" r="2.5" fill="#3a2a05"/><circle cx="180" cy="81" r="2.5" fill="#3a2a05"/><path d="M163 95Q167 91 172 95Q177 99 181 95"/></g>
<g class="face" data-f="fSweat" stroke="#3a2a05"><circle cx="164" cy="80" r="5" fill="#fff"/><circle cx="180" cy="80" r="5" fill="#fff"/><circle cx="164" cy="81" r="2" fill="#3a2a05"/><circle cx="180" cy="81" r="2" fill="#3a2a05"/><ellipse cx="172" cy="95" rx="5" ry="6" fill="#3a2a05"/><path d="M193 66q5 8 0 11q-5-3 0-11z" fill="#7cc8ff" stroke="#3b8fd0" stroke-width="1.5"/></g>
<g class="face" data-f="fDead" stroke="#3a2a05"><path d="M159 76l9 9M168 76l-9 9M176 76l9 9M185 76l-9 9"/><path d="M163 96h18"/><path d="M174 96q0 8 5 8q4 0 3-8" fill="#ff7b9c"/></g>
<g class="face" data-f="fWin" stroke="#3a2a05"><path d="M159 82q5-7 10 0M175 82q5-7 10 0"/><path d="M161 89Q172 104 183 89Z" fill="#3a2a05"/></g>
</g>
</g>
</svg>`;
const LVNAME = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil' };

export function mount(root, ctx) {
  root.innerHTML = `<div class="fc">
    <div class="fc-team" id="fcTeam"></div>
    <main class="fc-board" id="fcBoard">
      <div class="fc-note" id="fcNote" aria-live="polite"></div>
      <div class="fc-pic" id="fcPic">${SVG}</div>
      <div class="fc-play">
        <div class="fc-hud">
          <div class="fc-row"><span>Fase <b id="fcPh">1</b> de <b id="fcTot">25</b> · <span id="fcLv"></span></span><span class="fc-tag" id="fcCat"></span></div>
          <div class="fc-bar"><i id="fcBar"></i></div>
          <div class="fc-row"><span>Vidas <span class="fc-hearts" id="fcHearts"></span></span><span class="fc-streak" title="3 acertos seguidos tiram uma parte">Sequência <i></i><i></i><i></i></span></div>
        </div>
        <div class="fc-word" id="fcWord" aria-live="polite"></div>
        <div class="fc-wrong" id="fcWrong"></div>
        <div class="fc-hint" id="fcHint"></div>
        <p class="fc-turn" id="fcTurn"></p>
        <div class="fc-keys" id="fcKeys">${AZ.map(c => `<button data-k="${c}" aria-label="Letra ${c}">${c}</button>`).join('')}</div>
      </div>
      <div class="fc-card" id="fcCard" hidden></div>
    </main>
    <div class="fc-log" id="fcLog"></div>
    <div class="du-over" id="fcOver" hidden><div class="du-over-in" id="fcOverIn"></div></div>
    <div class="du-spect" id="fcSpect" hidden></div>
  </div>`;
  const q = id => root.querySelector('#' + id);
  const $$ = s => root.querySelectorAll(s);
  let V = null, G = null, me = -1, lastFx = null, wid = -1, noteT = 0;
  const timers = new Set();
  const later = (f, ms) => { const t = setTimeout(() => { timers.delete(t); f(); }, Math.max(0, ms)); timers.add(t); };
  const expr = {};

  // ---- turma: caras, balões e arremessos ----
  const chipEl = s => q('fcTeam').querySelector(`[data-seat="${s}"]`);
  const faceSvg = s => toon(lookOf(V?.seats[s]), expr[s] || 'none');
  function setExpr(s, e, ms = 1500) {
    expr[s] = e;
    const el = chipEl(s)?.querySelector('.toon'); if (el && V) el.innerHTML = faceSvg(s);
    const k = Math.random(); expr['k' + s] = k;
    later(() => { if (expr['k' + s] === k) { expr[s] = 'none'; const f = chipEl(s)?.querySelector('.toon'); if (f && V) f.innerHTML = faceSvg(s); } }, ms);
  }
  const talkRaw = createTalk(s => chipEl(s)?.querySelector('.fc-face'));
  const MOODEXP = { shout: 'shout', mock: 'laugh', brag: 'smug', sad: 'sad', normal: 'smug' };
  function talk(s, text, mood = 'normal') {
    const info = V?.seats[s];
    if (talkRaw(s, text, mood, info?.bot ? voiceOf(info.ch) : 0)) setExpr(s, MOODEXP[mood] || 'smug', 1600);
  }
  const throws = createThrows({
    anchor: s => chipEl(s)?.querySelector('.toon'), send: ctx.send, stage: q('fcBoard'),
    onHit: (s, nice, line) => { setExpr(s, nice ? 'love' : 'hit', 1600); if (line) later(() => talk(s, line, nice ? 'normal' : 'sad'), 250); },
  });
  throws.setMe(() => V?.me.seat ?? -1);

  function note(t) {
    const e = q('fcNote'); e.textContent = t; e.classList.add('show');
    clearTimeout(noteT); noteT = setTimeout(() => e.classList.remove('show'), 2200);
  }
  function stamp(text, small) {
    const d = document.createElement('div');
    d.className = 'du-stamp' + (small ? ' small' : '');
    d.textContent = text;
    q('fcBoard').append(d);
    later(() => d.remove(), 1500);
  }
  function runFx(list) {
    const nowHost = clock.now();
    if (lastFx === null) lastFx = Math.max(0, ...list.filter(e => e.at < nowHost - 1200).map(e => e.id));
    for (const e of list) {
      if (e.id <= lastFx) continue;
      lastFx = Math.max(lastFx, e.id);
      const go = () => {
        if (e.k === 'say') talk(e.s, e.t, e.mood);
        else if (e.k === 'stamp') stamp(e.t, e.small);
        else if (e.k === 'note') { note(e.t); sfx('ding'); }
        else if (e.k === 'hit') { sfx('pop'); if (e.n > 1) sfx('pop', 0.12); popLetter(e.c); setExpr(e.s, 'smug', 900); }
        else if (e.k === 'miss') { sfx('bonk'); shake(q('fcPic'), 'fc-shake'); setExpr(e.s, 'sad', 1100); }
      };
      const wait = clock.toLocal(e.at) - Date.now();
      if (wait > 20) later(go, wait); else go();
    }
  }
  function popLetter(c) {
    $$('#fcWord span').forEach(s => { if (s.textContent === c) s.animate([{ transform: 'translateY(-14px) scale(1.4)' }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.3,1.6,.5,1)' }); });
  }

  // ---- entrada ----
  function guess(c) {
    if (!G?.can.guess || G.got.includes(c) || G.bad.includes(c)) return;
    ctx.act({ t: 'guess', c });
  }
  q('fcKeys').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) guess(b.dataset.k); });
  q('fcHint').addEventListener('click', e => { if (e.target.closest('[data-hint]') && G?.can.hint) ctx.act({ t: 'hint' }); });
  q('fcCard').addEventListener('click', e => { if (e.target.closest('[data-next]') && G?.can.next) ctx.act({ t: 'next' }); });
  root.addEventListener('click', e => {
    const f = e.target.closest('.fc-chip .toon');
    if (f && V) { const s = +f.closest('[data-seat]').dataset.seat; if (s !== V.me.seat) throws.menu(s, f); return; }
    const op = e.target.closest('[data-op]'); if (op) { ctx.send(op.dataset.op); return; }
    const sit = e.target.closest('[data-sit]'); if (sit) ctx.send('sit', { seat: +sit.dataset.sit });
    if (e.target.closest('[data-peek]')) q('fcOver').classList.toggle('peek');
  });
  const onKey = e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,textarea,[contenteditable]')) return;
    if (e.key === 'Enter' && G?.can.next) { e.preventDefault(); ctx.act({ t: 'next' }); return; }
    const k = e.key.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
    if (/^[A-Z]$/.test(k)) guess(k);
  };
  addEventListener('keydown', onKey);

  // ---- desenho ----
  function team(v) {
    const t = q('fcTeam');
    // a estrutura só muda quando muda a turma (os balões moram dentro das caras)
    const sig = `${me}|` + G.order.map(s => `${s}:${v.seats[s]?.name}:${v.seats[s]?.away ? 1 : 0}`).join(',');
    if (t.dataset.sig !== sig) {
      t.dataset.sig = sig;
      t.innerHTML = G.order.map(s => {
        const p = v.seats[s]; if (!p) return '';
        return `<div class="fc-chip" data-seat="${s}">
          <div class="fc-face"><button class="toon" aria-label="${s === me ? 'Você' : 'Jogar algo em ' + esc(p.name)}">${faceSvg(s)}</button></div>
          <div class="fc-who"><b>${esc(p.name)}${s === me ? ' <small>(você)</small>' : ''}${p.away ? ' 💤' : ''}</b><span class="fc-pts"></span></div><span class="fc-tm"></span></div>`;
      }).join('');
    }
    for (const s of G.order) {
      const c = chipEl(s); if (!c) continue;
      const act = G.turn === s, tk = act ? G.deadline : 0;
      c.classList.toggle('on', act);
      c.querySelector('.fc-pts').textContent = `${G.pts[s]} pts`;
      if (+c.dataset.tk !== tk) { c.dataset.tk = tk; c.querySelector('.fc-tm').innerHTML = tk ? timerBar(tk, v.settings.timer) : ''; }
    }
    t.hidden = G.order.length < 2 && me >= 0;
  }
  function board() {
    q('fcPh').textContent = Math.min(G.ph + 1, G.total);
    q('fcTot').textContent = G.total;
    q('fcLv').textContent = LVNAME[G.lv];
    q('fcBar').style.width = (G.ph / G.total * 100) + '%';
    q('fcHearts').textContent = '♥'.repeat(Math.max(G.lives, 0));
    q('fcHearts').title = `${G.lives} de no máximo ${MAXL}`;
    $$('.fc-streak i').forEach((e, i) => e.classList.toggle('on', i < G.streak));
    const ct = q('fcCat'); ct.hidden = !G.cat; ct.textContent = G.cat;
    q('fcWord').innerHTML = G.word.map(x => `<span class="${x.miss ? 'miss' : ''}">${x.c || '&nbsp;'}</span>`).join('');
    q('fcWord').classList.toggle('long', G.word.length > 11);
    q('fcWrong').innerHTML = G.bad.length ? `Letras erradas: <b>${G.bad.join(' ')}</b>` : '';
    let h = '';
    const tip = { facil: 'Dica: ', medio: 'Pista do cenário: ', dificil: 'Enigma: ' }[G.lv];
    if (G.hint) h = `<p>${tip}${esc(G.hint)}</p>`;
    else if (G.over || G.phase !== 'play') h = '';
    else if (G.lv === 'facil') h = `<button data-hint ${G.can.hint ? '' : 'disabled'}>Ver dica</button>`;
    else if (G.lv === 'medio') h = `<button data-hint ${G.can.hint ? '' : 'disabled'}>Pedir ajuda (o cenário dá uma pista)</button>`;
    else if (G.parts >= PARTS - 1) h = '<p class="off">Enigma bloqueado: o boneco não aguenta mais uma parte</p>';
    else h = `<button data-hint ${G.can.hint ? '' : 'disabled'}>Pedir enigma (custa 1 parte do corpo)${G.can.hint ? '' : ' · só na sua vez'}</button>`;
    if (q('fcHint').innerHTML !== h) q('fcHint').innerHTML = h;
    const turn = G.phase !== 'play' ? '' : G.can.guess ? (G.order.length > 1 ? 'Sua vez! Escolha uma letra.' : 'Escolha uma letra.') : `Vez de ${esc(V.seats[G.turn]?.name || '?')}…`;
    q('fcTurn').innerHTML = turn;
    q('fcTurn').classList.toggle('mine', !!G.can.guess);
    $$('#fcKeys button').forEach(b => {
      const k = b.dataset.k;
      b.className = G.got.includes(k) ? 'hit' : G.bad.includes(k) ? 'no' : '';
      b.disabled = !G.can.guess || G.got.includes(k) || G.bad.includes(k);
    });
    // boneco: partes, cara, cenário
    const n = G.over && !G.won ? PARTS : G.parts;
    $$('.fc-pic [data-p]').forEach(e => e.classList.toggle('on', +e.dataset.p < n));
    const r = G.parts / PARTS;
    const f = G.won ? 'fWin' : G.over ? 'fDead' : r < 0.34 ? 'fOk' : r < 0.67 ? 'fWorry' : 'fSweat';
    $$('.fc-pic [data-f]').forEach(e => e.classList.toggle('on', e.dataset.f === f));
    root.querySelector('.fc-man').classList.toggle('free', !!G.won);
    root.querySelector('.fc-rope').style.display = G.won ? 'none' : '';
    $$('.fc-pic [data-sc]').forEach(e => e.classList.toggle('on', e.dataset.sc === G.sc));
  }
  function card() {
    const c = G.card, el = q('fcCard');
    if (G.phase !== 'gap' || !c) { el.hidden = true; el.dataset.k = ''; return; }
    const key = `${G.wid}:${c.kind}`;
    if (el.dataset.k === key) return;
    el.dataset.k = key;
    const final = c.kind === 'done' || c.kind === 'dead';
    const secs = Math.max(1, Math.round((clock.toLocal(G.nextAt) - Date.now()) / 1000));
    el.innerHTML = `<div class="fc-card-in ${c.kind}"><h2>${esc(c.title)}</h2><p>A palavra era <b>${esc(c.w)}</b>. ${esc(c.text)}</p>
      ${me >= 0 && !final ? `<button class="btn gold" data-next>Próxima fase <small>(Enter)</small></button>` : ''}
      <div class="fc-auto"><i style="animation-duration:${secs}s"></i></div></div>`;
    // o cartão aparece depois do boneco reagir
    el.hidden = true;
    later(() => { if (el.dataset.k === key) el.hidden = false; }, c.kind === 'lose' || c.kind === 'dead' ? 950 : 750);
    sfx({ perfect: 'fanfare', win: 'ding', lose: 'wah', dead: 'wah', done: 'fanfare' }[c.kind], 0.2);
  }
  function log(v) {
    const h = G.order.length > 1 || me < 0 ? `<ol>${G.log.slice(0, 8).map(t => `<li>${esc(t)}</li>`).join('')}</ol>` : '';
    if (q('fcLog').innerHTML !== h) q('fcLog').innerHTML = h;
    void v;
  }
  function spectate(v) {
    const sp = q('fcSpect');
    if (v.me.seat >= 0 || v.status !== 'playing') { sp.hidden = true; return; }
    const bots = v.seats.map((s, i) => (s && s.bot ? i : -1)).filter(i => i >= 0);
    sp.innerHTML = `<span>Você está assistindo.</span>${bots.map(i => `<button class="btn line small" data-sit="${i}">Assumir ${esc(v.seats[i].name)}</button>`).join('')}`;
    sp.hidden = false;
  }
  function over(v) {
    const o = q('fcOver');
    if (v.status !== 'ended') { o.hidden = true; delete o.dataset.done; return; }
    const won = G.result === 'done';
    const rank = G.order.length > 1 ? `<ol class="fc-rank">${G.ranking.map((s, k) => `<li><span>${['🥇', '🥈', '🥉', '4º'][k] || ''} ${esc(v.seats[s]?.name || '?')}</span><b>${G.pts[s]} pts</b></li>`).join('')}</ol>` : `<p>${G.pts[G.order[0]]} pontos na campanha.</p>`;
    const html = `<h2>${won ? 'Campanha zerada!' : 'Fim da campanha'}</h2><p>${esc(G.msg)}</p>${rank}
      ${v.host ? '<div class="row center"><button class="btn gold" data-op="restart">Nova campanha</button><button class="btn line" data-op="lobby">Voltar ao lobby</button></div>' : '<p class="hint">Esperando o anfitrião…</p>'}
      <button class="btn ghost small du-peek" data-peek>Ver a lousa</button>`;
    if (q('fcOverIn').innerHTML !== html) q('fcOverIn').innerHTML = html;
    o.hidden = false;
    if (!o.dataset.done) { o.dataset.done = 1; sfx(won ? 'fanfare' : 'wah', 0.3); }
  }

  function update(v) {
    V = v; G = v.g;
    if (!G) return {};
    me = v.me.seat;
    if (G.wid !== wid) { wid = G.wid; q('fcPic').classList.remove('fc-shake'); }
    team(v);
    board();
    card();
    log(v);
    runFx(G.fx);
    throws.update(v);
    spectate(v);
    over(v);
    return { myTurn: G.can.guess };
  }
  return {
    update,
    destroy() { timers.forEach(clearTimeout); timers.clear(); clearTimeout(noteT); throws.destroy(); removeEventListener('keydown', onKey); },
  };
}
