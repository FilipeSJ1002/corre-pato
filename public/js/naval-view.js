// Tela da Batalha Naval — navios de borracha, mar quadriculado e efeitos vêm do protótipo.
import { esc } from './ui.js';
import { LEVELS, cellsOf, fits, randomFleet } from '../lib/naval.js';
import { toon } from './toons.js';
import { lookOf } from '../lib/cast.js';
import { sound } from './truco-view.js';
import { createThrows } from './fun.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const PAL = [{ hull: '#ff8a5c', win: '#ffd760', flag: '#ffd760' }, { hull: '#7c6cf0', win: '#ffd760', flag: '#53e0a8' }, { hull: '#ffc93c', win: '#3a8de2', flag: '#e8452c' }, { hull: '#35c49a', win: '#fff3b0', flag: '#ff8a5c' }, { hull: '#ff6fa3', win: '#fff3b0', flag: '#7c6cf0' }, { hull: '#4fc3f7', win: '#fff3b0', flag: '#ffd760' }, { hull: '#b5e05a', win: '#3a8de2', flag: '#ff6fa3' }];
function shipInner(len, c, dead) {
  const cell = 30, L = len * cell, h = cell; let g = '';
  const hull = dead ? '#5b4b4b' : c.hull, stripe = dead ? '#3e3030' : '#e8452c', wh = dead ? '#8f8585' : '#fff', win = dead ? '#3e3030' : c.win;
  g += `<ellipse cx="${L / 2}" cy="${h * 0.9}" rx="${L / 2 - 2}" ry="3" fill="#1f5fae" opacity=".6"/>`;
  g += `<path d="M3,${h * 0.48} L${L - 2},${h * 0.48} Q${L - 4},${h * 0.78} ${L - 10},${h * 0.86} L8,${h * 0.86} Q4,${h * 0.8} 3,${h * 0.48}Z" fill="${hull}"/>`;
  g += `<path d="M5,${h * 0.72} L${L - 6},${h * 0.72} Q${L - 8},${h * 0.82} ${L - 10},${h * 0.86} L8,${h * 0.86} Q6,${h * 0.8} 5,${h * 0.72}Z" fill="${stripe}"/>`;
  g += `<rect x="3" y="${h * 0.44}" width="${L - 5}" height="3" rx="1.5" fill="${wh}"/>`;
  const cw = Math.min(L * 0.38, 52), cx = L * 0.3;
  g += `<rect x="${cx}" y="${h * 0.22}" width="${cw}" height="${h * 0.24}" rx="3" fill="${wh}"/>`;
  const nw = Math.max(1, Math.floor((cw - 4) / 9)); for (let i = 0; i < nw; i++) g += `<rect x="${cx + 4 + i * 9}" y="${h * 0.27}" width="5" height="4" rx="1" fill="${win}"/>`;
  const px = cx + cw + 5;
  g += `<rect x="${px}" y="${h * 0.08}" width="6" height="${h * 0.38}" rx="1.5" fill="${hull}"/><rect x="${px}" y="${h * 0.14}" width="6" height="3" fill="${wh}"/>`;
  if (!dead) g += `<circle cx="${px + 8}" cy="1" r="3.2" fill="#fff" opacity=".85"><animate attributeName="cy" values="2;-6" dur="2s" repeatCount="indefinite"/><animate attributeName="opacity" values=".9;0" dur="2s" repeatCount="indefinite"/></circle><circle cx="${px + 12}" cy="-3" r="2.4" fill="#fff" opacity=".6"><animate attributeName="cy" values="-1;-10" dur="2s" begin="-1s" repeatCount="indefinite"/><animate attributeName="opacity" values=".7;0" dur="2s" begin="-1s" repeatCount="indefinite"/></circle>`;
  const n = len * 2 - 1; for (let i = 0; i < n; i++) { const x = 10 + i * (L - 22) / Math.max(1, n - 1); g += `<circle cx="${x}" cy="${h * 0.6}" r="1.8" fill="#fff" opacity="${dead ? 0.25 : 0.9}"/>`; }
  g += `<line x1="${cx + 4}" y1="${h * 0.22}" x2="${cx + 4}" y2="0" stroke="${wh}" stroke-width="1.2"/><path d="M${cx + 4},0 l8,2.5 l-8,2.5Z" fill="${dead ? '#3e3030' : c.flag}"/>`;
  return g;
}
function shipSVG(len, ci, v, dead) {
  const L = len * 30, c = PAL[ci % PAL.length];
  return v ? `<svg viewBox="0 0 30 ${L}" aria-hidden="true"><g transform="translate(30,0) rotate(90)">${shipInner(len, c, dead)}</g></svg>` : `<svg viewBox="0 0 ${L} 30" aria-hidden="true">${shipInner(len, c, dead)}</svg>`;
}
const FIRE = '<svg viewBox="0 0 20 20"><path d="M10,19 C3,18 3,11 7,7 C7,10 9,11 9,11 C9,7 11,3 14,1 C13,5 18,9 16,14 C15,17 13,19 10,19Z" fill="#ff6b3d"/><path d="M10,18 C7,17 7,13 9,11 C9,13 11,13 11,13 C11,11 12,9 13,8 C14,11 15,14 13,16 C12,17.5 11,18 10,18Z" fill="#ffd760"/></svg>';
const pct = (v, n) => v / n * 100 + '%';
function makeBoard(el, n) {
  el.style.gridTemplateColumns = `repeat(${n},minmax(0,1fr))`; el.style.gap = n > 14 ? '1px' : n > 10 ? '1.5px' : '2px';
  let h = ''; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) h += `<div class="cell${(r + c) % 2 ? ' o' : ''}${(r * 7 + c * 3) % 11 === 0 ? ' w' : ''}" data-r="${r}" data-c="${c}"></div>`;
  el.innerHTML = h + '<div class="layer"></div>';
}
function posShip(el, s, n) { el.style.left = pct(s.c, n); el.style.top = pct(s.r, n); el.style.width = pct(s.v ? 1 : s.len, n); el.style.height = pct(s.v ? s.len : 1, n); }
function drawShip(layer, s, n, dead) { const el = document.createElement('div'); el.className = 'ship' + (s.v ? ' v' : '') + (dead ? ' dead' : ''); el.dataset.i = s.id; posShip(el, s, n); el.innerHTML = shipSVG(s.len, s.id, s.v, dead); layer.appendChild(el); return el; }
function marker(layer, r, c, n, type) {
  const m = document.createElement('div'); m.className = 'mk ' + type; m.style.left = pct(c + 0.5, n); m.style.top = pct(r + 0.5, n);
  m.style.width = (type === 'hit' ? 75 : 55) / n + '%'; if (type === 'hit') m.innerHTML = FIRE; layer.appendChild(m);
}

export function mount(root, ctx) {
  root.innerHTML = `<div class="nv">
   <section id="nvPlace" hidden><h2>Monte sua frota</h2><p class="nv-sub">Arraste os navios. Toque num navio pra girar.</p>
    <div class="bwrap"><div class="board" id="nvPb"></div></div>
    <div class="row"><button class="nbtn" id="nvRand">🎲 Aleatório</button><button class="nbtn pri" id="nvReady">Pronto!</button></div><p class="nv-msg" id="nvPmsg"></p></section>
   <section id="nvBattle" hidden>
    <div class="players"><div class="pl" id="nvPlMe" data-seat="me"></div><div class="pl" id="nvPlOp" data-seat="op"></div></div>
    <div class="bwrap table3d" id="nvEbw"><div class="board nv-eb" id="nvEb"></div></div>
    <div class="nv-banner" id="nvBanner"></div>
    <div class="bottom"><div><div class="lbl">Seu mar</div><div class="bwrap"><div class="board" id="nvMb"></div></div></div>
     <div><div class="lbl">Frota inimiga</div><div class="fleet" id="nvFleet"></div><div class="stat" id="nvStat"></div></div></div></section>
   <div id="nvOver"></div><div class="nv-toast" id="nvToast"></div></div>`;
  const q = id => root.querySelector('#' + id);
  let V = null, G = null, me = -1, opp = 1, ships = null, placedFor = null, built = null, lastShot = 0, animating = false, dead = false, drawnOver = false;
  // ---- som ----
  let AC = null;
  const ac = () => { if (!sound.on) return null; try { AC ||= new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); return AC; } catch { return null; } };
  const beep = (f, d, type = 'sine') => { const a = ac(); if (!a) return; try { const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.08, a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + d); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + d + 0.02); } catch { /* sem som */ } };
  const noise = (d, f0, f1, vol) => { const a = ac(); if (!a) return; try { const n = a.sampleRate * d, b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = a.createBufferSource(); s.buffer = b; const fl = a.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(f0, a.currentTime); fl.frequency.exponentialRampToValueAtTime(f1, a.currentTime + d); const g = a.createGain(); g.gain.value = vol; s.connect(fl).connect(g).connect(a.destination); s.start(); } catch { /* sem som */ } };
  const whoosh = () => noise(0.5, 400, 3000, 0.12), boomSnd = () => noise(0.8, 900, 60, 0.5), splashSnd = () => noise(0.45, 2500, 500, 0.18);
  function toast(t) { const el = q('nvToast'); if (!el) return; el.textContent = t; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
  function setBanner(t, col) { const b = q('nvBanner'); if (!b || b.textContent === t) return; b.textContent = t; b.style.color = col || '#fff'; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
  function shake(el) { el.classList.remove('shakeit'); void el.offsetWidth; el.classList.add('shakeit'); }
  function boomFx(layer, x, y, small) {
    const f = document.createElement('div'); f.className = 'fx boom'; f.style.left = x + '%'; f.style.top = y + '%'; f.style.width = (small ? 30 : 24) + '%';
    let h = '<b></b>'; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, d = 60 + Math.random() * 50; h += `<s style="--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;background:${['#ffd760', '#ff6b3d', '#fff3b0'][i % 3]}"></s>`; }
    f.innerHTML = h; layer.appendChild(f); setTimeout(() => f.remove(), 800); boomSnd();
  }
  function splashFx(layer, x, y, small) {
    const f = document.createElement('div'); f.className = 'fx splash'; f.style.left = x + '%'; f.style.top = y + '%'; f.style.width = (small ? 22 : 16) + '%';
    let h = '<b></b><b></b>'; for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.35; h += `<s style="--dx:${Math.cos(a) * 40}px;--dy:${Math.sin(a) * 45}px"></s>`; }
    f.innerHTML = h; layer.appendChild(f); setTimeout(() => f.remove(), 800); splashSnd();
  }
  function flash() { const f = document.createElement('div'); f.className = 'nv-flash'; document.body.appendChild(f); setTimeout(() => f.remove(), 500); shake(root); }

  // ---- montagem da frota ----
  function drawPlace() { const L = q('nvPb').querySelector('.layer'); L.innerHTML = ''; ships.forEach(s => drawShip(L, s, G.n)); }
  function showPlace() {
    q('nvPlace').hidden = false; q('nvBattle').hidden = true;
    const key = G.gid;
    if (placedFor !== key) {
      placedFor = key; makeBoard(q('nvPb'), G.n);
      ships = G.myFleet ? G.myFleet.map(s => ({ ...s })) : randomFleet(G.lv);
      drawPlace();
    }
    const locked = !G.can.place;
    q('nvPb').classList.toggle('locked', locked);
    q('nvRand').disabled = locked; q('nvReady').disabled = locked;
    q('nvReady').textContent = locked ? 'Esperando…' : 'Pronto!';
    const oname = V.seats[opp]?.name || 'o outro jogador';
    q('nvPmsg').textContent = locked ? `Esperando ${oname} montar a frota…` : G.ready[opp] ? `${oname} já está pronto ⚓` : '';
  }
  q('nvRand').onclick = () => {
    if (!G?.can.place) return; ships = randomFleet(G.lv); drawPlace(); beep(420, 0.08);
    [...q('nvPb').querySelector('.layer').children].forEach((el, i) => el.animate([{ transform: 'scale(0) rotate(-20deg)' }, { transform: 'scale(1)' }], { duration: 400, delay: i * 60, easing: 'cubic-bezier(.2,.9,.3,1.5)', fill: 'backwards' }));
  };
  q('nvReady').onclick = () => { if (!G?.can.place) return; q('nvReady').disabled = true; beep(660, 0.1); ctx.act({ t: 'ready', ships }); };
  let drag = null;
  const pb = q('nvPb');
  pb.addEventListener('pointerdown', e => {
    const el = e.target.closest('.ship'); if (!el || !G?.can.place) return; e.preventDefault();
    const s = ships.find(x => x.id == el.dataset.i), rc = pb.getBoundingClientRect(), cs = rc.width / G.n;
    drag = { el, s, cs, rc, gr: (e.clientY - rc.top) / cs - s.r, gc: (e.clientX - rc.left) / cs - s.c, sx: e.clientX, sy: e.clientY, moved: false, cand: null };
    try { el.setPointerCapture(e.pointerId); } catch { /* ok */ }
    el.classList.add('drag');
  });
  pb.addEventListener('pointermove', e => {
    if (!drag) return; const d = drag, N = G.n;
    if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6) d.moved = true; if (!d.moved) return;
    const r = Math.round((e.clientY - d.rc.top) / d.cs - d.gr), c = Math.round((e.clientX - d.rc.left) / d.cs - d.gc);
    d.cand = { ...d.s, r: Math.max(-2, Math.min(N, r)), c: Math.max(-2, Math.min(N, c)) };
    d.el.style.left = ((e.clientX - d.rc.left) / d.cs - d.gc) / N * 100 + '%'; d.el.style.top = ((e.clientY - d.rc.top) / d.cs - d.gr) / N * 100 + '%';
    d.el.classList.toggle('bad', !fits(d.cand, ships, N, d.s.id));
  });
  const nope = el => { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); beep(140, 0.12, 'square'); };
  const endDrag = () => {
    if (!drag) return; const d = drag, N = G.n; drag = null; d.el.classList.remove('drag', 'bad');
    if (!d.moved) {
      const rot = { ...d.s, v: !d.s.v };
      if (fits(rot, ships, N, d.s.id)) { Object.assign(d.s, rot); d.el.className = 'ship' + (d.s.v ? ' v' : ''); d.el.innerHTML = shipSVG(d.s.len, d.s.id, d.s.v); posShip(d.el, d.s, N); beep(600, 0.05); d.el.animate([{ transform: 'rotate(-90deg) scale(.8)' }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.9,.3,1.4)' }); }
      else nope(d.el);
      return;
    }
    if (d.cand && fits(d.cand, ships, N, d.s.id)) { Object.assign(d.s, d.cand); beep(520, 0.05); } else nope(d.el);
    posShip(d.el, d.s, N);
  };
  pb.addEventListener('pointerup', endDrag); pb.addEventListener('pointercancel', endDrag);

  // ---- batalha ----
  function buildBattle() {
    const key = G.gid;
    if (built === key) return;
    built = key; makeBoard(q('nvEb'), G.n); makeBoard(q('nvMb'), G.n);
    lastShot = G.last ? G.last.id : 0; drawnOver = false;
    redraw(true);
    if (G.phase === 'battle' && !G.last) { toast(G.turn === me ? 'Você começa! 🎯' : `${V.seats[G.turn]?.name || ''} começa!`); beep(520, 0.1); setTimeout(() => beep(780, 0.15), 120); }
  }
  // desenha marcadores e navios a partir do estado (menos o tiro que ainda está voando)
  function redraw(all, skip) {
    const N = G.n, el = q('nvEb').querySelector('.layer'), ml = q('nvMb').querySelector('.layer');
    el.innerHTML = ''; ml.innerHTML = '';
    for (const [k, res] of Object.entries(G.myShots)) { if (k === skip?.mine) continue; const [r, c] = k.split(',').map(Number); marker(el, r, c, N, res === 'miss' ? 'miss' : 'hit'); q('nvEb').querySelector(`.cell[data-r="${r}"][data-c="${c}"]`)?.classList.add('shot'); }
    G.enemySunk.forEach(s => { if (skip?.sunk !== s.id) drawShip(el, s, N, true); });
    if (G.enemyFleet) G.enemyFleet.filter(s => !G.enemySunk.some(x => x.id === s.id)).forEach(s => { const e2 = drawShip(el, s, N); e2.classList.add('reveal'); });
    (G.myFleet || []).forEach(s => drawShip(ml, s, N, G.mySunk.some(x => x.id === s.id) && skip?.mySunk !== s.id));
    for (const [k, res] of Object.entries(G.onMe)) { if (k === skip?.theirs) continue; const [r, c] = k.split(',').map(Number); marker(ml, r, c, N, res === 'miss' ? 'miss' : 'hit'); }
  }
  async function animateShot(L) {
    animating = true;
    const N = G.n, x = (L.c + 0.5) / N * 100, y = (L.r + 0.5) / N * 100, key = L.r + ',' + L.c;
    const mine = L.by === me;
    redraw(false, mine ? { mine: key, sunk: L.ship?.id } : { theirs: key, mySunk: L.ship?.id });
    if (mine) {
      setBanner('Fogo! 💣', '#ff9a5c');
      const layer = q('nvEb').querySelector('.layer');
      const cr = document.createElement('div'); cr.className = 'cross'; cr.style.left = pct(L.c + 0.5, N); cr.style.top = pct(L.r + 0.5, N); layer.appendChild(cr);
      whoosh(); await sleep(250);
      const b = document.createElement('div'); b.className = 'ball'; b.innerHTML = '<i></i>'; b.style.width = Math.max(3.5, 40 / N) + '%'; layer.appendChild(b);
      const a1 = b.animate([{ left: '50%', top: '112%' }, { left: x + '%', top: y + '%' }], { duration: 600, easing: 'linear', fill: 'forwards' });
      b.firstChild.animate([{ transform: 'translate(-50%,-50%) translateY(0) scale(1.6)' }, { transform: 'translate(-50%,-50%) translateY(-70px) scale(1.25)', offset: 0.45 }, { transform: 'translate(-50%,-50%) translateY(0) scale(.7)' }], { duration: 600, easing: 'ease-in-out', fill: 'forwards' });
      await a1.finished.catch(() => {}); b.remove(); cr.remove();
      if (dead) return;
      redraw(false, L.res === 'sunk' ? { sunk: L.ship.id } : null);
      const ly = q('nvEb').querySelector('.layer');
      if (L.res === 'miss') { splashFx(ly, x, y); setBanner('Água! 💦', '#9fd2ff'); }
      else {
        boomFx(ly, x, y); shake(q('nvEbw'));
        if (L.res === 'sunk') { setTimeout(() => { if (!dead) redraw(false); }, 450); setBanner('Afundou um navio! 🚢💥', '#ff9a5c'); toast('Afundou! 🔥'); }
        else setBanner('Acertou! Atire de novo 💥', '#ffd760');
      }
    } else {
      await sleep(850);
      if (dead) return;
      redraw(false);
      const ml = q('nvMb').querySelector('.layer'), oname = V.seats[L.by]?.name || 'O outro';
      if (L.res === 'miss') { splashFx(ml, x, y, true); setBanner(`${oname} errou! 😅`, '#9fd2ff'); }
      else {
        boomFx(ml, x, y, true); flash();
        try { navigator.vibrate?.(L.res === 'sunk' ? [80, 60, 200] : 120); } catch { /* ok */ }
        if (L.res === 'sunk') toast('Seu navio afundou! 😱');
        setBanner(L.res === 'sunk' ? `${oname} afundou seu navio!` : `${oname} acertou você! 💥`, '#ff8a7a');
      }
    }
    await sleep(700);
    animating = false;
    if (!dead) render();
  }
  function confetti() {
    const cv = document.createElement('canvas'); cv.className = 'nv-conf'; document.body.appendChild(cv);
    const x = cv.getContext('2d'), dp = devicePixelRatio || 1, W = cv.width = innerWidth * dp, H = cv.height = innerHeight * dp;
    const cols = ['#ffd760', '#ff8a5c', '#5cb3ff', '#35c49a', '#ff6fa3', '#fff'];
    const P = Array.from({ length: 180 }, () => ({ x: Math.random() * W, y: -Math.random() * H * 0.6, vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 5, r: Math.random() * 6, s: (4 + Math.random() * 7) * dp, c: cols[Math.random() * 6 | 0] }));
    const t0 = performance.now(); (function f(t) { x.clearRect(0, 0, W, H); P.forEach(p => { p.x += p.vx; p.y += p.vy * dp; p.r += 0.1; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); }); if (t - t0 < 4200) requestAnimationFrame(f); else cv.remove(); })(t0);
  }
  function render() {
    if (!G || dead) return;
    if (G.phase === 'place') { built = null; q('nvOver').innerHTML = ''; showPlace(); return; }
    q('nvPlace').hidden = true; q('nvBattle').hidden = false;
    buildBattle();
    const pl = (s, label) => { const info = V.seats[s] || {}; const alive = G.lens.length - (s === me ? G.mySunk : G.enemySunk).length; return `<button class="toon" aria-label="${s === me ? 'Você' : 'Jogar algo em ' + esc(info.name)}">${toon(lookOf(info), 'none')}</button><div><div class="nm">${esc(info.name || label)}${s === me ? ' (você)' : ''}</div><div class="sub">${alive} navios vivos</div></div>`; };
    q('nvPlMe').innerHTML = pl(me, 'Você'); q('nvPlOp').innerHTML = pl(opp, 'Oponente');
    q('nvPlMe').dataset.seat = me; q('nvPlOp').dataset.seat = opp;
    const myTurn = G.can.shoot && !animating;
    q('nvPlMe').classList.toggle('act', G.phase !== 'over' && G.turn === me); q('nvPlOp').classList.toggle('act', G.phase !== 'over' && G.turn === opp);
    q('nvEb').classList.toggle('tgt', myTurn);
    const u = G.lens.length > 8 ? 9 : G.lens.length > 4 ? 12 : 16;
    q('nvFleet').innerHTML = G.lens.map((len, i) => `<div class="f${G.enemySunk.some(s => s.id === i) ? ' dead' : ''}" style="--w:${len * u}px;height:${u * 1.25}px"><svg viewBox="0 0 ${len * 30} 30" style="width:${len * u}px">${shipInner(len, PAL[i % PAL.length], false)}</svg></div>`).join('');
    q('nvStat').textContent = `Tiros: ${G.stats.fired} · Acertos: ${G.stats.hits}`;
    if (!animating && G.phase === 'battle') setBanner(G.turn === me ? 'Sua vez: escolha onde atirar 🎯' : `Vez de ${V.seats[G.turn]?.name || ''}… ⏳`, G.turn === me ? '#ffd760' : '#a9bfe6');
    if (V.status === 'ended' && G.winner != null && !animating && !drawnOver) {
      drawnOver = true; redraw(false);
      const won = G.winner === me;
      if (won) { confetti(); [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.18), i * 140)); } else [392, 330, 262].forEach((f, i) => setTimeout(() => beep(f, 0.25, 'triangle'), i * 220));
      q('nvOver').innerHTML = `<div class="nv-over"><div class="box"><div style="font-size:60px;line-height:1">${won ? '🏆' : '🌊'}</div><div style="font-size:28px;font-weight:800;margin:8px 0 2px">${won ? 'Você venceu!' : me < 0 ? `${esc(V.seats[G.winner]?.name)} venceu!` : 'Sua frota afundou'}</div>
        <div style="color:#a9bfe6;margin-bottom:16px">${won ? `Afundou tudo com ${G.stats.fired} tiros.` : 'Bora revanche?'}</div>
        ${V.host ? '<button class="nbtn pri" data-op="restart">Revanche</button><button class="nbtn" data-op="lobby" style="margin-top:10px">Voltar ao lobby</button>' : '<p>Esperando o anfitrião…</p>'}</div></div>`;
    }
    if (V.status !== 'ended') { q('nvOver').innerHTML = ''; drawnOver = false; }
  }
  q('nvEb').addEventListener('click', e => {
    const cell = e.target.closest('.cell'); if (!cell || !G?.can.shoot || animating) return;
    const r = +cell.dataset.r, c = +cell.dataset.c; if (G.myShots[r + ',' + c]) return;
    animating = true; q('nvEb').classList.remove('tgt');
    ctx.act({ t: 'shoot', r, c }).finally(() => { if (!G.last || G.last.id === lastShot) animating = false; });
  });
  const throws = createThrows({ anchor: s => q('nvBattle')?.querySelector(`.pl[data-seat="${s}"] .toon`), send: ctx.send, stage: root, onHit: () => {} });
  throws.setMe(() => me);
  q('nvBattle').addEventListener('click', e => { const f = e.target.closest('.pl .toon'); if (!f) return; const s = +f.closest('.pl').dataset.seat; if (s !== me) throws.menu(s, f); });
  root.addEventListener('click', e => { const op = e.target.closest('[data-op]'); if (op) ctx.send(op.dataset.op); });

  return {
    update(view) {
      V = view; G = view.g; me = view.me.seat; opp = me >= 0 ? 1 - me : 1;
      render();
      if (G.phase !== 'place' && G.last && G.last.id !== lastShot && built) { lastShot = G.last.id; animateShot(G.last); }
      throws.update(view);
      return { myTurn: !!(G.can.place || G.can.shoot) };
    },
    destroy() { dead = true; throws.destroy(); document.querySelectorAll('.nv-conf,.nv-flash').forEach(e => e.remove()); },
  };
}
