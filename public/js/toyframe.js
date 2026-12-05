// Moldura dos brinquedos (Pula Barril, Tubarão Dentuço, Pescaria): cartões dos jogadores em cima
// (cara clicável pra arremessos, balão com voz, vez e relógio), palco 3D no meio, recado e botões
// por cima do palco, carimbo grande, placar final e barra de quem está só assistindo.
import { toon } from './toons.js';
import { lookOf, voiceOf } from '../lib/cast.js';
import { esc, clock } from './ui.js';
import { sfx } from './truco-view.js';
import { createTalk, createThrows, shake } from './fun.js';

export const SEAT_COLORS = ['#e63946', '#3a86ff', '#2bb673', '#ffbe0b', '#9b5de5', '#f77f00'];

export function createToy(root, { cls, ctx, loadText = 'Montando o brinquedo…' }) {
  root.innerHTML = `<div class="ty ${cls}">
    <div class="ty-hud" id="tyHud"></div>
    <div class="ty-stage" id="tyStage">
      <div class="ty-scene" id="tyScene"></div>
      <div class="ty-msg" id="tyMsg" hidden></div>
      <div class="ty-ctl" id="tyCtl"></div>
      <div class="ty-big" id="tyBig"></div>
      <p class="ty-load" id="tyLoad">${esc(loadText)}</p>
    </div>
    <div class="du-over" id="tyOver" hidden><div class="du-over-in" id="tyOverIn"></div></div>
    <div class="du-spect" id="tySpect" hidden></div>
  </div>`;
  const q = id => root.querySelector('#' + id);
  const hud = q('tyHud'), stage = q('tyStage');
  let V = null;
  const timers = new Set(), expr = {}, cardEls = new Map();
  const later = (f, ms) => { const t = setTimeout(() => { timers.delete(t); f(); }, Math.max(0, ms)); timers.add(t); };

  // ---------- rostos, balões e arremessos ----------
  const cardOf = s => cardEls.get(s);
  const faceSvg = s => toon(lookOf(V?.seats[s]), expr[s] || 'none');
  function setExpr(s, e, ms = 1500) {
    expr[s] = e;
    const f = cardOf(s)?.querySelector('.toon'); if (f && V) f.innerHTML = faceSvg(s);
    const k = Math.random(); expr['k' + s] = k;
    later(() => { if (expr['k' + s] === k) { expr[s] = 'none'; const el = cardOf(s)?.querySelector('.toon'); if (el && V) el.innerHTML = faceSvg(s); } }, ms);
  }
  const talkRaw = createTalk(s => cardOf(s)?.querySelector('.ty-face'));
  const MOODEXP = { shout: 'shout', mock: 'laugh', brag: 'smug', sad: 'sad', normal: 'smug' };
  function talk(s, text, mood = 'normal') {
    const info = V?.seats[s];
    if (talkRaw(s, text, mood, info?.bot ? voiceOf(info.ch) : 0)) setExpr(s, MOODEXP[mood] || 'smug', 1600);
  }
  const throws = createThrows({
    anchor: s => cardOf(s)?.querySelector('.toon'), send: ctx.send, stage,
    onHit: (s, nice, line) => { setExpr(s, nice ? 'love' : 'hit', 1600); if (line) later(() => talk(s, line, nice ? 'normal' : 'sad'), 250); },
  });
  throws.setMe(() => V?.me.seat ?? -1);
  root.addEventListener('click', e => {
    const f = e.target.closest('.ty-card .toon');
    if (f && V) { const s = +f.closest('[data-seat]').dataset.seat; if (s !== V.me.seat) throws.menu(s, f); return; }
    const op = e.target.closest('[data-op]'); if (op) { ctx.send(op.dataset.op); return; }
    const sit = e.target.closest('[data-sit]'); if (sit) { ctx.send('sit', { seat: +sit.dataset.sit }); return; }
    if (e.target.closest('[data-peek]')) q('tyOver').classList.toggle('peek');
  });

  function big(text, small = '', ms = 1700, kind = '') {
    const el = q('tyBig');
    el.innerHTML = `${esc(text)}${small ? `<small>${esc(small)}</small>` : ''}`;
    el.className = 'ty-big on ' + kind;
    const k = String(Math.random()); el.dataset.k = k;
    later(() => { if (el.dataset.k === k) el.className = 'ty-big'; }, ms);
    if (kind === 'boom') shake(stage);
  }
  function msg(text) {
    const m = q('tyMsg');
    if (m.textContent !== (text || '')) m.textContent = text || '';
    m.hidden = !text;
  }

  // ---------- cartões ----------
  // info(s) → html curto debaixo do nome; out(s) → já saiu do jogo
  function cards(v, { info = () => '', active = -1, deadline = 0, out = () => false } = {}) {
    V = v;
    const n = v.seats.length;
    hud.dataset.n = n;
    for (const [s, el] of cardEls) if (s >= n) { el.remove(); cardEls.delete(s); }
    for (let s = 0; s < n; s++) {
      const p = v.seats[s];
      let el = cardEls.get(s);
      if (!el) { el = document.createElement('div'); el.className = 'ty-card'; el.dataset.seat = s; el.style.setProperty('--sc', SEAT_COLORS[s % SEAT_COLORS.length]); hud.append(el); cardEls.set(s, el); }
      const key = `${p?.name}|${s === v.me.seat}|${JSON.stringify(p?.av || p?.ch || '')}`;
      if (el.dataset.key !== key) {
        el.dataset.key = key;
        el.innerHTML = p ? `<div class="ty-face"><button class="toon" aria-label="${s === v.me.seat ? 'Você' : 'Jogar algo em ' + esc(p.name)}">${faceSvg(s)}</button></div>
          <div class="ty-who"><b>${esc(p.name)}${s === v.me.seat ? ' <small>(você)</small>' : ''}</b><span class="ty-info"></span></div><em class="ty-clock"></em>` : '';
      }
      if (!p) continue;
      const inf = el.querySelector('.ty-info'), h = info(s);
      if (inf.innerHTML !== h) inf.innerHTML = h;
      el.classList.toggle('turn', active === s);
      el.classList.toggle('out', !!out(s));
      el.classList.toggle('me', s === v.me.seat);
      el.classList.toggle('away', !!p.away && !p.bot);
      const cl = el.querySelector('.ty-clock');
      const secs = active === s && deadline ? Math.max(0, Math.ceil((clock.toLocal(deadline) - Date.now()) / 1000)) : 0;
      const t = secs ? String(secs) : '';
      if (cl.textContent !== t) cl.textContent = t;
      cl.classList.toggle('hurry', secs > 0 && secs <= 5);
    }
  }
  // centro do cartão de um lugar, em coordenadas da tela (para animações que voam até ele)
  function anchor(s) {
    const el = cardOf(s)?.querySelector('.toon') || cardOf(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  // ---------- efeitos do anfitrião ----------
  let lastFx = null;
  function runFx(list, handle = () => {}) {
    const nowHost = clock.now();
    if (lastFx === null) lastFx = Math.max(0, ...list.filter(e => e.at < nowHost - 1200).map(e => e.id));
    for (const e of list) {
      if (e.id <= lastFx) continue;
      lastFx = Math.max(lastFx, e.id);
      const go = () => {
        if (e.k === 'say') talk(e.s, e.t, e.mood);
        else if (e.k === 'stamp') big(e.t, '', 1700, e.small ? 'small' : '');
        else handle(e);
      };
      const wait = clock.toLocal(e.at) - Date.now();
      if (wait > 20) later(go, wait); else go();
    }
  }

  // ---------- fim de partida ----------
  // rows: [{ s, text }] na ordem de chegada
  function over(v, { title, text = '', rows = [], win = false }) {
    const o = q('tyOver');
    if (v.status !== 'ended') { o.hidden = true; o.classList.remove('peek'); delete o.dataset.done; return; }
    const medal = ['🥇', '🥈', '🥉'];
    const html = `<h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}
      ${rows.length ? `<ol class="ty-rank">${rows.map((r, k) => `<li style="--sc:${SEAT_COLORS[r.s % SEAT_COLORS.length]}"><span>${medal[k] || k + 1 + 'º'}</span><b>${esc(v.seats[r.s]?.name || '?')}</b><em>${esc(r.text || '')}</em></li>`).join('')}</ol>` : ''}
      ${v.host ? '<div class="row center"><button class="btn gold" data-op="restart">Jogar de novo</button><button class="btn line" data-op="lobby">Voltar ao lobby</button></div>' : '<p class="hint">Esperando o anfitrião decidir…</p>'}
      <button class="btn ghost small du-peek" data-peek>Ver o brinquedo</button>`;
    if (q('tyOverIn').innerHTML !== html) q('tyOverIn').innerHTML = html;
    if (o.hidden) later(() => { if (V?.status === 'ended') o.hidden = false; }, 1400);
    if (!o.dataset.done) { o.dataset.done = 1; later(() => sfx(win || v.me.seat < 0 ? 'fanfare' : 'wah', 0.1), 1300); }
  }
  function spectate(v) {
    const sp = q('tySpect');
    if (v.me.seat >= 0 || v.status !== 'playing') { sp.hidden = true; return; }
    const bots = v.seats.map((s, i) => (s && s.bot ? i : -1)).filter(i => i >= 0);
    const html = `<span>Você está assistindo.</span>${bots.map(i => `<button class="btn line small" data-sit="${i}">Assumir ${esc(v.seats[i].name)}</button>`).join('')}`;
    if (sp.innerHTML !== html) sp.innerHTML = html;
    sp.hidden = false;
  }

  return {
    q, stage, scene: q('tyScene'), ctl: q('tyCtl'), later, talk, setExpr, big, msg, cards, anchor, runFx, over, spectate, throws,
    loaded() { q('tyLoad')?.remove(); },
    update(v) { V = v; throws.update(v); spectate(v); },
    destroy() { timers.forEach(clearTimeout); timers.clear(); throws.destroy(); },
  };
}

// ---------- ajuda para as cenas 3D ----------
// Renderizador, câmera, luzes, tamanho e laço de quadros, iguais nos três brinquedos.
export function threeStage(TH, host, { fov = 40, bg = null, shadows = true } = {}) {
  const R = new TH.WebGLRenderer({ antialias: true, alpha: !bg });
  R.setPixelRatio(Math.min(devicePixelRatio, 2));
  if (shadows) { R.shadowMap.enabled = true; R.shadowMap.type = TH.PCFSoftShadowMap; }
  host.appendChild(R.domElement);
  const scene = new TH.Scene();
  if (bg) scene.background = new TH.Color(bg);
  const cam = new TH.PerspectiveCamera(fov, 1, 0.05, 200);
  let w = 1, h = 1, onSize = () => {};
  function size() {
    w = host.clientWidth; h = host.clientHeight; if (!w || !h) return;
    R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); onSize(w / h);
  }
  const ro = new ResizeObserver(size); ro.observe(host);
  const ray = new TH.Raycaster(), v2 = new TH.Vector2();
  // o que está debaixo do dedo (lista de objetos que podem ser tocados)
  function pick(e, list) {
    const r = R.domElement.getBoundingClientRect();
    v2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v2, cam);
    return ray.intersectObjects(list, true)[0] || null;
  }
  // ponto da cena → posição na tela (px dentro do palco)
  const tmp = new TH.Vector3();
  function toScreen(p) { tmp.copy(p).project(cam); return { x: (tmp.x + 1) / 2 * w, y: (1 - tmp.y) / 2 * h, z: tmp.z }; }
  let raf = 0, last = performance.now(), stopped = false;
  function loop(frame) {
    const step = t => {
      if (stopped) return;
      raf = requestAnimationFrame(step);
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      frame(dt, t / 1000);
      R.render(scene, cam);
    };
    raf = requestAnimationFrame(step);
  }
  return {
    R, scene, cam, pick, toScreen, loop,
    set onSize(f) { onSize = f; size(); },
    size,
    destroy() { stopped = true; cancelAnimationFrame(raf); ro.disconnect(); R.dispose(); R.domElement.remove(); },
  };
}
// textura de canvas (madeira, água, listras…)
export function canvasTex(TH, w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new TH.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}
