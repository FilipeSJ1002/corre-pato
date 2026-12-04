// Tela do Cidade Dorme: céu que vira noite e dia, moradores em roda, narrador com voz e chat.
import { esc, clock } from './ui.js';
import { ROLES } from '../lib/cidade.js';
import { toon } from './toons.js';
import { lookOf, voiceOf } from '../lib/cast.js';
import { speak, sfx } from './truco-view.js';
import { createThrows, createTalk } from './fun.js';

const NONO = { skin: '#f0c39a', hair: 'bald', hc: '#eeeae2', shirt: '#2a2116', stache: 1 };
const PH = { intro: 'Começando', night: 'Noite', dawn: 'Amanhecer', day: 'Debate', vote: 'Votação', result: 'Resultado', over: 'Fim' };

export function mount(root, ctx) {
  root.innerHTML = `<div class="cd night"><div class="cd-sky" aria-hidden="true"><i class="moon"></i><i class="sun"></i><div class="stars"></div>
    <svg class="town" viewBox="0 0 400 60" preserveAspectRatio="none"><path d="M0 60V38h20V26l12-10 12 10v12h16V30h22v8h14V18l16-14 16 14v20h18V28h26v10h12V22l10-8 10 8v16h22V30h18v8h16V20l14-12 14 12v18h20V32h22v28z" fill="currentColor"/></svg></div>
    <div class="cd-narr"><span class="cd-nono">${toon(NONO, 'laugh')}</span><div><small>Seu Nonô, o narrador</small><p id="cdNarr"></p></div><b class="cd-timer" id="cdTimer"></b></div>
    <div class="cd-ring table3d" id="cdRing"></div>
    <div class="cd-panel" id="cdPanel"></div>
    <div class="cd-chat"><ul id="cdChat"></ul><form id="cdForm"><input id="cdIn" maxlength="140" placeholder="Falar com a cidade…" autocomplete="off"><button class="btn felt small">Enviar</button></form></div>
    <div id="cdOver"></div></div>`;
  const q = id => root.querySelector('#' + id);
  let V = null, G = null, me = -1, lastFx = null, peek = false, lastNarr = '', dead = false, lastPhase = '';
  const seatEl = s => q('cdRing')?.querySelector(`[data-seat="${s}"]`);
  const talk = createTalk(s => seatEl(s), { info: true });

  function layout(n) {
    const pos = [], meIdx = me >= 0 ? me : 0;
    for (let i = 0; i < n; i++) {
      const k = (i - meIdx + n) % n, a = Math.PI / 2 + k * 2 * Math.PI / n;
      pos[i] = { x: 50 + 40 * Math.cos(a), y: 50 + 38 * Math.sin(a) };
    }
    return pos;
  }
  function render() {
    if (!G || dead) return;
    const cd = root.querySelector('.cd');
    const isNight = G.phase === 'night' || G.phase === 'intro';
    cd.classList.toggle('night', isNight); cd.classList.toggle('day', !isNight);
    q('cdNarr').textContent = G.narr || '';
    // roda de moradores
    const n = V.seats.length, pos = layout(n);
    const tally = {};
    if (G.phase === 'result' || G.phase === 'over') Object.values(G.votes || {}).forEach(t => { if (t >= 0) tally[t] = (tally[t] || 0) + 1; });
    q('cdRing').innerHTML = V.seats.map((s, i) => {
      if (!s) return '';
      const r = i === me && !peek && !G.meDead && G.phase !== 'over' ? null : G.roles[i], alive = G.alive[i];
      const voted = G.phase === 'vote' && G.votes[i] ? '<span class="cd-voted">✔ votou</span>' : '';
      const mark = G.myAct === i || (G.myAct == null && G.mateAct === i) ? ' picked' : '';
      return `<div class="cd-p${alive ? '' : ' dead'}${i === me ? ' me' : ''}${mark}" style="left:${pos[i].x}%;top:${pos[i].y}%" data-seat="${i}">
        <button class="toon" aria-label="${i === me ? 'Você' : esc(s.name)}">${alive ? toon(lookOf(s), 'none') : '<span class="ghost">👻</span>'}</button>
        <b>${esc(s.name)}${i === me ? ' (você)' : ''}</b>${r ? `<span class="cd-role ${ROLES[r].team}">${ROLES[r].e} ${ROLES[r].name}</span>` : ''}${voted}${tally[i] ? `<span class="cd-tally">${tally[i]} ${tally[i] > 1 ? 'votos' : 'voto'}</span>` : ''}</div>`;
    }).join('');
    // painel de ação
    const role = G.myRole ? ROLES[G.myRole] : null;
    let card = '';
    if (role) {
      const mates = G.myRole === 'assassino' ? G.roles.map((r, i) => (r === 'assassino' && i !== me ? V.seats[i]?.name : null)).filter(Boolean) : [];
      const checks = G.checks.map(c => `${esc(V.seats[c.t]?.name)}: ${c.isK ? '🔪 ASSASSINO' : '✅ inocente'}`);
      card = `<button class="cd-card${peek ? ' open' : ''}" id="cdPeek">${peek ? `<span class="e">${role.e}</span><span><b>Você é ${role.name}${G.meDead ? ' (morto 👻)' : ''}</b><small>${role.tip}${mates.length ? ` Seu parceiro: ${esc(mates.join(', '))}.` : ''}${checks.length ? `<br>Investigações: ${checks.join(' · ')}` : ''}</small></span>` : '<span class="e">🂠</span><span><b>Seu papel</b><small>Toque pra ver (cuidado com quem tá do lado!)</small></span>'}</button>`;
    }
    let act = '';
    const targets = (filter) => V.seats.map((s, i) => (s && G.alive[i] && filter(i) ? `<button data-t="${i}" class="${G.myAct === i ? 'on' : ''}">${toon(lookOf(s), 'none')}<span>${esc(s.name)}</span></button>` : '')).join('');
    if (G.phase === 'night') {
      if (G.can.night) {
        const what = { assassino: 'Quem vai dormir pra sempre? 🔪', medico: 'Quem você protege hoje? 💉', xerife: 'Quem você investiga? ⭐' }[G.myRole];
        act = `<p class="cd-q">${what}</p><div class="cd-pick" data-kind="night">${targets(i => !(G.myRole === 'assassino' && G.roles[i] === 'assassino') && !(G.myRole === 'xerife' && i === me))}</div>${G.myRole === 'assassino' && G.mateAct != null ? `<p class="cd-note">Seu parceiro escolheu ${esc(V.seats[G.mateAct]?.name)}.</p>` : ''}`;
      } else act = `<p class="cd-q">${G.meDead ? 'Você é um fantasma 👻 — assista em silêncio.' : 'Você está dormindo… 😴 Não vale espiar!'}</p>`;
    } else if (G.phase === 'day') {
      act = G.can.ready ? '<p class="cd-q">Debatam! Quem é o assassino?</p><button class="btn gold" id="cdNext">Pronto pra votar</button>' : `<p class="cd-q">${G.meDead ? 'Fantasma não vota 👻' : 'Esperando os outros…'}</p>`;
    } else if (G.phase === 'vote') {
      act = G.can.vote ? `<p class="cd-q">${G.myVote !== undefined ? 'Voto registrado — dá pra trocar até o fim.' : 'Em quem você vota?'}</p><div class="cd-pick" data-kind="vote">${targets(i => i !== me).replace(/class="(on)?"/g, (m, on) => m)}<button data-t="-1" class="skip${G.myVote === -1 ? ' on' : ''}">🙈<span>Pular</span></button></div>` : `<p class="cd-q">${G.meDead ? 'Fantasma não vota 👻' : 'Votação rolando…'}</p>`;
    } else act = `<p class="cd-q">${PH[G.phase] || ''}</p>`;
    q('cdPanel').innerHTML = card + `<div class="cd-act">${act}</div>`;
    if (G.phase === 'vote' && G.myVote !== undefined) q('cdPanel').querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', +b.dataset.t === G.myVote));
    // chat
    const ul = q('cdChat');
    const atBottom = ul.scrollTop + ul.clientHeight >= ul.scrollHeight - 30;
    ul.innerHTML = G.chat.map(m => `<li class="${m.k}"><b>${esc(V.seats[m.s]?.name || '?')}${m.k === 'ghost' ? ' 👻' : ''}:</b> ${esc(m.t)}</li>`).join('') || '<li class="hint">O chat da cidade aparece aqui.</li>';
    if (atBottom) ul.scrollTop = ul.scrollHeight;
    q('cdIn').disabled = !G.can.chat;
    // fim
    const o = q('cdOver');
    if (V.status === 'ended' && G.winner) {
      if (!o.innerHTML) {
        const myTeam = G.myRole ? ROLES[G.myRole].team : null;
        o.innerHTML = `<div class="cd-over"><div class="box"><div style="font-size:56px">${G.winner === 'town' ? '🏘️🎉' : '🔪😈'}</div><h2>${G.winner === 'town' ? 'A cidade venceu!' : 'Os assassinos venceram!'}</h2><p>${myTeam ? (myTeam === G.winner ? 'Você ganhou! 🏆' : 'Você perdeu 😭') : ''}</p>
          <ul class="cd-all">${V.seats.map((s, i) => `<li><span>${esc(s?.name)}</span><span>${ROLES[G.roles[i]].e} ${ROLES[G.roles[i]].name}</span></li>`).join('')}</ul>
          ${V.host ? '<div class="row center"><button class="btn gold" data-op="restart">Jogar de novo</button><button class="btn line" data-op="lobby">Lobby</button></div>' : '<p>Esperando o anfitrião…</p>'}</div></div>`;
      }
    } else o.innerHTML = '';
    tickTimer();
  }
  function tickTimer() {
    if (!G) return;
    const s = G.deadline && G.phase !== 'over' ? Math.max(0, Math.ceil((G.deadline - clock.now()) / 1000)) : '';
    q('cdTimer').textContent = s === '' ? '' : s + 's';
  }
  const timer = setInterval(tickTimer, 500);

  root.addEventListener('click', e => {
    if (e.target.closest('#cdPeek')) { peek = !peek; render(); return; }
    const t = e.target.closest('.cd-pick [data-t]');
    if (t) { const kind = t.closest('.cd-pick').dataset.kind; ctx.act({ t: kind === 'night' ? 'night' : 'vote', target: +t.dataset.t }); return; }
    if (e.target.id === 'cdNext') { e.target.disabled = true; ctx.act({ t: 'ready' }); return; }
    const op = e.target.closest('[data-op]'); if (op) ctx.send(op.dataset.op);
  });
  q('cdForm').onsubmit = e => { e.preventDefault(); const v = q('cdIn').value.trim(); if (v) { ctx.act({ t: 'chat', text: v }); q('cdIn').value = ''; } };
  const throws = createThrows({ anchor: s => seatEl(s)?.querySelector('.toon'), send: ctx.send, stage: root, onHit: () => {} });
  throws.setMe(() => me);
  q('cdRing').addEventListener('click', e => { const f = e.target.closest('.toon'); if (!f) return; const s = +f.closest('[data-seat]').dataset.seat; if (s !== me) throws.menu(s, f); });

  function runFx() {
    const nowHost = clock.now();
    if (lastFx === null) lastFx = Math.max(0, ...G.fx.filter(e => e.at < nowHost - 1500).map(e => e.id));
    for (const e of G.fx) {
      if (e.id <= lastFx) continue;
      lastFx = e.id;
      const wait = Math.max(0, clock.toLocal(e.at) - Date.now());
      setTimeout(() => {
        if (dead) return;
        if (e.k === 'narr') speak(e.t, 4, 'normal', 3);
        else if (e.k === 'sfx') sfx(e.s);
        else if (e.k === 'say') { const s = V.seats[e.s]; talk(e.s, e.t, 'normal', s?.bot ? voiceOf(s.ch) : 0); }
        else if (e.k === 'death' || e.k === 'exec') { const el = seatEl(e.s); if (el) { el.classList.add('boom'); setTimeout(() => el.classList.remove('boom'), 1200); } }
      }, wait);
    }
  }

  return {
    update(view) {
      V = view; G = view.g; me = view.me.seat;
      if (G.phase !== lastPhase) { if (G.phase === 'night') peek = false; lastPhase = G.phase; }
      render(); runFx(); throws.update(view);
      return { myTurn: !!(G.can.night && G.myAct == null) || !!(G.can.vote && G.myVote === undefined) };
    },
    destroy() { dead = true; clearInterval(timer); throws.destroy(); },
  };
}
