// Tela do Ludo — tabuleiro, peões pulando e dado 3D vêm do protótipo "Ludo a dois".
import { esc, clock } from './ui.js';
import { PATH, OFF, NAME } from '../lib/ludo.js';
import { toon } from './toons.js';
import { lookOf } from '../lib/cast.js';
import { sound } from './truco-view.js';
import { createThrows } from './fun.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const TC = { r: '#d92a46', g: '#23843a', b: '#2369e0', y: '#c97c00' };
const BASE = [[1.9, 1.9], [4.1, 1.9], [1.9, 4.1], [4.1, 4.1]];
const FIN = [[6.45, 7.05], [6.45, 7.95], [6.95, 7.3], [6.95, 7.7]];
const BOFF = { r: [0, 0], g: [9, 0], b: [9, 9], y: [0, 9] };
function xy(c, p, i) {
  if (p < 0) { const [x, y] = BASE[i]; return [x + BOFF[c][0], y + BOFF[c][1]]; }
  if (p <= 50) { const [r, cc] = PATH[(OFF[c] + p) % 52]; return [cc + 0.5, r + 0.5]; }
  if (p <= 55) { const k = p - 50; return { r: [k + 0.5, 7.5], g: [7.5, k + 0.5], b: [14 - k + 0.5, 7.5], y: [7.5, 14 - k + 0.5] }[c]; }
  const dx = FIN[i][0] - 7.5, dy = FIN[i][1] - 7.5;
  return { r: [7.5 + dx, 7.5 + dy], g: [7.5 - dy, 7.5 + dx], b: [7.5 - dx, 7.5 - dy], y: [7.5 + dy, 7.5 - dx] }[c];
}
function boardSVG() {
  const G = { r: ['#ff8a8e', '#d92a46'], g: ['#86e070', '#2b9a46'], y: ['#ffd760', '#ee9b16'], b: ['#74c4ff', '#2369e0'] };
  let h = '<svg viewBox="0 0 600 600" aria-hidden="true"><defs>';
  for (const k in G) h += `<linearGradient id="lg${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${G[k][0]}"/><stop offset="1" stop-color="${G[k][1]}"/></linearGradient>`;
  h += '<radialGradient id="lslot" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#e9e1cf"/></radialGradient>';
  h += '<radialGradient id="lmid" cx=".5" cy=".4" r=".6"><stop offset="0" stop-color="#fff6c9"/><stop offset="1" stop-color="#ffc83d"/></radialGradient></defs>';
  h += '<rect width="600" height="600" fill="#f2e8d5"/>';
  [['r', 0, 0], ['g', 360, 0], ['b', 360, 360], ['y', 0, 360]].forEach(([k, x, y]) => {
    h += `<rect x="${x}" y="${y}" width="240" height="240" fill="url(#lg${k})"/><path d="M${x} ${y}h240v240h-240z" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="2"/>`;
    // a base é um cantinho ilustrado (ninho, lagoa, lago e terreiro) com as 4 casinhas dos peões
    h += `<rect x="${x + 28}" y="${y + 32}" width="184" height="184" rx="34" fill="rgba(0,0,0,.18)"/><rect x="${x + 28}" y="${y + 28}" width="184" height="184" rx="34" fill="#fffaf0"/>`;
    h += `<clipPath id="lc${k}"><rect x="${x + 28}" y="${y + 28}" width="184" height="184" rx="34"/></clipPath><image href="/img/ld-${k}.webp" x="${x + 28}" y="${y + 28}" width="184" height="184" preserveAspectRatio="xMidYMid slice" clip-path="url(#lc${k})"/>`;
    h += `<rect x="${x + 29.5}" y="${y + 29.5}" width="181" height="181" rx="33" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="3"/>`;
    [[76, 76], [164, 76], [76, 164], [164, 164]].forEach(([a, b]) => { h += `<circle cx="${x + a}" cy="${y + b}" r="29" fill="#fffaf0" opacity=".55"/><circle cx="${x + a}" cy="${y + b}" r="23" fill="url(#lslot)" stroke="url(#lg${k})" stroke-width="4"/>`; });
  });
  const home = (i, j) => (i === 7 && j >= 1 && j <= 5 ? 'r' : j === 7 && i >= 1 && i <= 5 ? 'g' : i === 7 && j >= 9 && j <= 13 ? 'b' : j === 7 && i >= 9 && i <= 13 ? 'y' : '');
  const start = { '6,1': 'r', '1,8': 'g', '8,13': 'b', '13,6': 'y' };
  const star = (cx, cy, r, f) => { let p = ''; for (let k = 0; k < 10; k++) { const rr = k % 2 ? r * 0.45 : r, a = -Math.PI / 2 + k * Math.PI / 5; p += (cx + rr * Math.cos(a)).toFixed(1) + ',' + (cy + rr * Math.sin(a)).toFixed(1) + ' '; } return `<polygon points="${p}" fill="${f}"/>`; };
  for (let i = 0; i < 15; i++) for (let j = 0; j < 15; j++) {
    const arm = (i >= 6 && i <= 8) || (j >= 6 && j <= 8), corner = (i < 6 || i > 8) && (j < 6 || j > 8), mid = i >= 6 && i <= 8 && j >= 6 && j <= 8;
    if (!arm || corner || mid) continue;
    const k = home(i, j) || start[i + ',' + j] || '';
    h += `<rect x="${j * 40 + 2}" y="${i * 40 + 4}" width="36" height="36" rx="8" fill="rgba(0,0,0,.08)"/><rect x="${j * 40 + 2}" y="${i * 40 + 2}" width="36" height="36" rx="8" fill="${k ? `url(#lg${k})` : '#fffdf7'}"/>`;
    if (start[i + ',' + j]) h += star(j * 40 + 20, i * 40 + 20, 12, 'rgba(255,255,255,.9)');
  }
  [[2, 6], [6, 12], [12, 8], [8, 2]].forEach(([i, j]) => { h += star(j * 40 + 20, i * 40 + 20, 12, '#cbbd9f'); });
  h += '<polygon points="240,240 300,300 240,360" fill="url(#lgr)"/><polygon points="240,240 300,300 360,240" fill="url(#lgg)"/><polygon points="360,240 300,300 360,360" fill="url(#lgb)"/><polygon points="240,360 300,300 360,360" fill="url(#lgy)"/>';
  h += '<path d="M240 240L360 360M360 240L240 360" stroke="rgba(255,255,255,.5)" stroke-width="2"/><circle cx="300" cy="300" r="24" fill="url(#lmid)" stroke="#fff" stroke-width="4"/>' + star(300, 300, 13, '#fff') + '</svg>';
  return h;
}
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const FACE = { 1: 'rotateY(0deg)', 6: 'rotateY(180deg)', 2: 'rotateY(90deg)', 5: 'rotateY(-90deg)', 3: 'rotateX(90deg)', 4: 'rotateX(-90deg)' };
const SHOW = { 1: [0, 0], 6: [0, 180], 2: [0, -90], 5: [0, 90], 3: [-90, 0], 4: [90, 0] };

export function mount(root, ctx) {
  root.innerHTML = `<div class="ld"><div class="ld-players" id="ldPlayers"></div>
    <div class="ld-frame table3d"><div class="ld-board" id="ldBoard">${boardSVG()}<div class="ld-toast" id="ldToast"></div><div id="ldOver"></div></div></div>
    <div class="ld-bar"><button class="ld-dice" id="ldDice" aria-label="Jogar o dado"><div class="ld-cube" id="ldCube">${[1, 2, 3, 4, 5, 6].map(v => `<div class="ld-face" style="transform:${FACE[v]} translateZ(25px)">${Array.from({ length: 9 }, (_, k) => (PIPS[v].includes(k) ? '<b></b>' : '<span></span>')).join('')}</div>`).join('')}</div></button>
    <div class="ld-hint" id="ldHint">…</div></div><ul class="log" id="ldLog"></ul></div>`;
  const q = id => root.querySelector('#' + id);
  let V = null, G = null, me = -1, D = null, busy = false, lastRoll = 0, lastMove = 0, spin = 0, lastFx = null, dead = false;
  const Qs = [];
  const pawnEls = {};
  // ---- som (beeps do protótipo) ----
  let AC = null;
  const beep = (f, d, type = 'sine') => {
    if (!sound.on) return;
    try { AC ||= new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.08, AC.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + d); o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + d + 0.02); } catch { /* sem som */ }
  };
  function toast(t) { const el = q('ldToast'); if (!el) return; el.textContent = t; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
  function pawnEl(c, i) {
    const k = c + i;
    if (!pawnEls[k]) { const el = document.createElement('div'); el.className = 'ld-pawn ' + c; el.innerHTML = '<div class="pb"></div>'; el.onclick = () => pick(c, i); q('ldBoard').appendChild(el); pawnEls[k] = el; }
    return pawnEls[k];
  }
  const hop = (c, i) => { const el = pawnEl(c, i); el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); };
  function ring(x, y) { const r = document.createElement('div'); r.className = 'ld-ring go'; r.style.left = x / 15 * 100 + '%'; r.style.top = y / 15 * 100 + '%'; q('ldBoard').appendChild(r); setTimeout(() => r.remove(), 700); }
  function setCube(v, anim) {
    const [x, y] = SHOW[v], cube = q('ldCube');
    if (!anim) cube.style.transition = 'none';
    cube.style.transform = `rotateX(${spin * 360 + x - 18}deg) rotateY(${spin * 360 + y + 22}deg)`;
    if (!anim) { void cube.offsetWidth; cube.style.transition = ''; }
  }
  setCube(1, false);
  async function rollAnim(v, c) {
    q('ldCube').style.setProperty('--tc', TC[c]); spin += 2; setCube(v, true);
    for (let k = 0; k < 6; k++) setTimeout(() => beep(200 + Math.random() * 300, 0.03, 'square'), k * 90);
    await sleep(1050); beep(v === 6 ? 880 : 440, 0.12);
  }
  async function moveAnim(L) {
    const steps = []; if (L.from < 0) steps.push(0); else for (let p = L.from + 1; p <= L.to; p++) steps.push(p);
    for (const p of steps) { if (dead) return; D[L.c][L.i] = p; render(); hop(L.c, L.i); beep(380 + p * 4, 0.05, 'triangle'); await sleep(190); }
    if (L.caps.length) {
      const [x, y] = xy(L.c, L.to, L.i); ring(x, y); beep(160, 0.25, 'sawtooth'); toast('Comeu! 😈'); await sleep(250);
      for (const [c, i] of L.caps) { pawnEl(c, i).classList.add('fly'); D[c][i] = -1; }
      render(); await sleep(700);
      L.caps.forEach(([c, i]) => pawnEl(c, i).classList.remove('fly'));
    }
    if (L.to === 56) { const [x, y] = xy(L.c, 56, L.i); ring(x, y); beep(660, 0.1); setTimeout(() => beep(880, 0.15), 110); toast('Chegou em casa! 🏠'); await sleep(500); }
  }
  async function pump() {
    if (busy) return;
    busy = true; render();
    while (Qs.length && !dead) {
      const s = Qs.shift();
      if (s.roll !== lastRoll && s.dice) { lastRoll = s.roll; await rollAnim(s.dice, s.cols[s.turn]); }
      if (s.last && s.last.id !== lastMove) { lastMove = s.last.id; await moveAnim(s.last); }
      D = JSON.parse(JSON.stringify(s.pos));
    }
    busy = false;
    if (!dead) render();
  }
  function pick(c, i) {
    if (busy || !G || !G.can.move.includes(i) || G.cols[me] !== c) return;
    ctx.act({ t: 'move', i });
  }
  function confetti(c) {
    const cv = document.createElement('canvas'); cv.className = 'ld-conf'; document.body.appendChild(cv);
    const x = cv.getContext('2d'), W = cv.width = innerWidth * devicePixelRatio, H = cv.height = innerHeight * devicePixelRatio;
    const cols = { r: ['#ff5a5f', '#ffd760', '#fff', '#ff9aa0'], b: ['#4aa8ff', '#ffd760', '#fff', '#9fd2ff'], g: ['#4fc95a', '#ffd760', '#fff', '#b8f0b0'], y: ['#ffc93c', '#ff8a5c', '#fff', '#fff0b8'] }[c];
    const P = Array.from({ length: 170 }, () => ({ x: Math.random() * W, y: -Math.random() * H * 0.6, vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 5, r: Math.random() * 6, s: (4 + Math.random() * 7) * devicePixelRatio, c: cols[Math.random() * 4 | 0] }));
    const t0 = performance.now();
    (function f(t) { x.clearRect(0, 0, W, H); P.forEach(p => { p.x += p.vx; p.y += p.vy * devicePixelRatio; p.r += 0.1; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); }); if (t - t0 < 4200) requestAnimationFrame(f); else cv.remove(); })(t0);
  }

  function render() {
    if (!G || !D || dead) return;
    const can = !busy ? G.can.move : [];
    const myC = me >= 0 ? G.cols[me] : null;
    for (const c of G.cols) {
      const groups = {};
      D[c].forEach((p, i) => { if (p >= 0 && p < 56) { const k = xy(c, p, i).join(); (groups[k] ||= []).push(i); } });
      D[c].forEach((p, i) => {
        const el = pawnEl(c, i); let [x, y] = xy(c, p, i); const g = groups[[x, y].join()];
        let w = 6.4; if (g && g.length > 1) { const n = g.length, idx = g.indexOf(i); x += (idx - (n - 1) / 2) * 0.32; y += (idx % 2 ? 0.12 : -0.12); w = 5.2; }
        el.style.left = x / 15 * 100 + '%'; el.style.top = y / 15 * 100 + '%'; el.style.width = w + '%';
        const mine = c === myC && can.includes(i);
        el.style.zIndex = mine ? 40 : Math.round(y * 2) + 5;
        el.classList.toggle('can', mine); el.classList.toggle('done', p === 56);
      });
    }
    q('ldPlayers').className = 'ld-players' + (G.cols.length === 4 ? ' four' : '');
    q('ldPlayers').innerHTML = G.cols.map((c, s) => {
      const info = V.seats[s] || {}, done = G.pos[c].filter(p => p === 56).length;
      const act = G.phase !== 'over' && G.turn === s;
      return `<div class="pl ${c}${act ? ' act' : ''}" data-seat="${s}"><button class="toon" aria-label="${s === me ? 'Você' : 'Jogar algo em ' + esc(info.name)}">${toon(lookOf(info), 'none')}</button>
        <div><div class="nm">${esc(info.name || NAME[c])}</div><div class="sub">${s === me ? 'Você · ' : ''}${NAME[c]}${info.bot ? ' 🤖' : ''}</div></div>
        <span class="home">${[0, 1, 2, 3].map(k => `<i class="${k < done ? 'f' : ''}"></i>`).join('')}</span></div>`;
    }).join('');
    const ready = !busy && G.can.roll;
    q('ldDice').classList.toggle('ready', ready);
    q('ldCube').style.setProperty('--tc', TC[G.cols[G.turn]]);
    const who = V.seats[G.turn]?.name || NAME[G.cols[G.turn]];
    let h;
    if (G.phase === 'over') h = `${esc(V.seats[G.winner]?.name || '')} venceu! 🏆`;
    else if (busy) h = G.rolled ? 'Rolando…' : 'Andando…';
    else if (G.turn === me && G.can.roll) h = 'Sua vez!<small>Toque no dado pra jogar</small>';
    else if (G.turn === me && G.can.move.length) h = `Tirou ${G.dice}!<small>Toque num peão que está pulando</small>`;
    else if (G.turn === me && G.rolled) h = `Tirou ${G.dice}<small>${G.phase === 'pass' ? 'Nenhum peão pode andar' : 'Andando…'}</small>`;
    else h = `Vez de ${esc(who)}${V.seats[G.turn]?.bot ? ' 🤖' : ''}<small>${G.rolled ? `Tirou ${G.dice}` : 'Jogando o dado…'}</small>`;
    q('ldHint').innerHTML = h;
    // fim de jogo
    const o = q('ldOver');
    if (V.status === 'ended' && G.winner != null && !busy) {
      if (!o.innerHTML) {
        const c = G.cols[G.winner];
        o.innerHTML = `<div class="ld-over"><div class="box"><div style="font-size:54px;line-height:1">🏆</div><div style="font-size:26px;font-weight:800;margin:6px 0 2px">${G.winner === me ? 'Você venceu!' : esc(V.seats[G.winner]?.name || NAME[c]) + ' venceu!'}</div><div style="color:var(--ld-mut);margin-bottom:14px">levou os 4 peões pra casa!</div>
          ${V.host ? '<button class="ld-btn pri" data-op="restart">Jogar de novo</button><button class="ld-btn" data-op="lobby" style="margin-top:8px">Voltar ao lobby</button>' : '<p>Esperando o anfitrião…</p>'}</div></div>`;
        confetti(c);
        [523, 659, 784, 1047].forEach((f, k) => setTimeout(() => beep(f, k === 3 ? 0.3 : 0.15), k * 150));
      }
    } else o.innerHTML = '';
    q('ldLog').innerHTML = G.log.slice(0, 4).map(x => `<li>${esc(x)}</li>`).join('');
  }

  const throws = createThrows({
    anchor: s => q('ldPlayers')?.querySelector(`[data-seat="${s}"] .toon`), send: ctx.send, stage: root,
    onHit: () => {},
  });
  throws.setMe(() => me);
  q('ldPlayers').addEventListener('click', e => { const f = e.target.closest('.toon'); if (!f || !V) return; const s = +f.closest('[data-seat]').dataset.seat; if (s !== me) throws.menu(s, f); });
  q('ldDice').onclick = () => { if (!busy && G?.can.roll) ctx.act({ t: 'roll' }); };
  root.addEventListener('click', e => { const op = e.target.closest('[data-op]'); if (op) ctx.send(op.dataset.op); });

  return {
    update(view) {
      V = view; G = view.g; me = view.me.seat;
      if (!D) { D = JSON.parse(JSON.stringify(G.pos)); lastRoll = G.roll; lastMove = G.last?.id || 0; if (G.dice) setCube(G.dice, false); }
      if (G.roll === 0 && lastRoll > 0) { lastRoll = 0; lastMove = 0; D = JSON.parse(JSON.stringify(G.pos)); q('ldOver').innerHTML = ''; } // revanche
      Qs.push({ roll: G.roll, dice: G.dice, cols: G.cols, turn: G.turn, last: G.last, pos: G.pos });
      pump();
      // toasts agendados pelo anfitrião
      const nowHost = clock.now();
      if (lastFx === null) lastFx = Math.max(0, ...G.fx.filter(e => e.at < nowHost - 1200).map(e => e.id));
      for (const e of G.fx) {
        if (e.id <= lastFx) continue;
        lastFx = e.id;
        if (e.k !== 'toast' && e.k !== 'turn') continue;
        const t = e.k === 'turn' ? (e.s === me ? 'Sua vez!' : `Vez de ${V.seats[e.s]?.name || ''}`) : e.t;
        setTimeout(() => toast(t), Math.max(0, clock.toLocal(e.at) - Date.now()));
      }
      render();
      throws.update(view);
      return { myTurn: !!(G.can.roll || G.can.move.length) };
    },
    destroy() { dead = true; throws.destroy(); document.querySelectorAll('.ld-conf').forEach(c => c.remove()); },
  };
}
