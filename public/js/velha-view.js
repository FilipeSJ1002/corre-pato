// Tela do Jogo da Velha 3D. A cena é a do jogo do colega (tabuleiro de chumbo flutuando, peças pesadas
// que caem e quicam, feixe de luz na linha vencedora), agora ligada à sala: o anfitrião decide, a cena só mostra.
// Sem WebGL (aparelho antigo), cai num tabuleiro 2D com o mesmo jeitão.
import { esc, confirmDialog } from './ui.js';
import { sfx } from './truco-view.js';
import { createDuel } from './duel.js';
import { loadThree, hasWebGL } from './three.js';

const COL = { X: 0xff5a36, O: 0x4a78ff };
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tilePos = i => [((i % 3) - 1) * 2.15, (Math.floor(i / 3) - 1) * 2.15];
const markSvg = p => (p === 'X'
  ? '<svg viewBox="0 0 40 40" class="vh-m x" aria-hidden="true"><path d="M10 10L30 30M30 10L10 30"/></svg>'
  : '<svg viewBox="0 0 40 40" class="vh-m o" aria-hidden="true"><circle cx="20" cy="20" r="11"/></svg>');

// ---------- cena 3D (portada do jogo do colega) ----------
function scene3d(TH, stage, st) {
  const DIM = new TH.Color(0x4f545c);
  const R = new TH.WebGLRenderer({ antialias: true, alpha: true });
  R.setPixelRatio(Math.min(devicePixelRatio, 2));
  R.shadowMap.enabled = true; R.shadowMap.type = TH.PCFSoftShadowMap;
  stage.appendChild(R.domElement);
  const scene = new TH.Scene();
  const cam = new TH.PerspectiveCamera(38, 1, 0.1, 100);
  cam.position.set(0, 10, 7.6); cam.lookAt(0, -0.9, 0.35);
  scene.add(new TH.HemisphereLight(0xffffff, 0x2a2d33, 0.6));
  const key = new TH.DirectionalLight(0xffffff, 0.95); key.position.set(-4, 11, 6); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 }); key.shadow.bias = -0.0008;
  scene.add(key);
  const rimX = new TH.PointLight(COL.X, 0.9, 18); rimX.position.set(-6, 3, -4); scene.add(rimX);
  const rimO = new TH.PointLight(COL.O, 0.9, 18); rimO.position.set(6, 3, -4); scene.add(rimO);
  const floor = new TH.Mesh(new TH.PlaneGeometry(40, 40), new TH.ShadowMaterial({ opacity: 0.35 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.4; floor.receiveShadow = true; scene.add(floor);

  function rr(w, h, r) {
    const s = new TH.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  function slab(w, h, r, d, b) { const g = new TH.ExtrudeGeometry(rr(w, h, r), { depth: d, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 5, curveSegments: 12 }); g.rotateX(-Math.PI / 2); return g; }

  const boardG = new TH.Group(); scene.add(boardG);
  const base = new TH.Mesh(slab(7.05, 7.05, 0.6, 0.4, 0.12), new TH.MeshStandardMaterial({ color: 0x26292e, roughness: 0.55, metalness: 0.35 }));
  base.position.y = -0.62; base.castShadow = true; base.receiveShadow = true; boardG.add(base);
  const lip = new TH.Mesh(slab(6.75, 6.75, 0.5, 0.06, 0.04), new TH.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.8 }));
  lip.position.y = -0.12; lip.receiveShadow = true; boardG.add(lip);
  const tiles = [], tg = slab(1.92, 1.92, 0.32, 0.22, 0.08);
  for (let i = 0; i < 9; i++) {
    const m = new TH.Mesh(tg, new TH.MeshStandardMaterial({ color: 0x6b717b, roughness: 0.42, metalness: 0.15, emissive: 0xffffff, emissiveIntensity: 0 }));
    const [x, z] = tilePos(i); m.position.set(x, 0, z); m.castShadow = true; m.receiveShadow = true;
    m.userData = { i, y: 0, v: 0, glow: 0 }; tiles.push(m); boardG.add(m);
  }
  const gBar = slab(1.8, 0.44, 0.22, 0.2, 0.07); gBar.translate(0, -0.1, 0);
  const gO = new TH.TorusGeometry(0.6, 0.2, 28, 72); gO.rotateX(Math.PI / 2);
  const gPart = new TH.BoxGeometry(0.11, 0.11, 0.11);
  function makePiece(p, ghost = false) {
    const mat = new TH.MeshStandardMaterial({ color: COL[p], roughness: 0.28, metalness: 0.15, emissive: COL[p], emissiveIntensity: ghost ? 0.4 : 0.08, transparent: ghost, opacity: ghost ? 0.3 : 1, depthWrite: !ghost });
    const g = new TH.Group();
    if (p === 'X') { for (const a of [1, -1]) { const b = new TH.Mesh(gBar, mat); b.rotation.y = a * Math.PI / 4; b.castShadow = !ghost; g.add(b); } }
    else { const o = new TH.Mesh(gO, mat); o.castShadow = !ghost; g.add(o); }
    g.userData.mat = mat; return g;
  }
  const ghosts = { X: makePiece('X', true), O: makePiece('O', true) };
  for (const g of Object.values(ghosts)) { g.visible = false; boardG.add(g); }

  function size() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < 1 ? 44 : 40; cam.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(size); ro.observe(stage); size();

  let pieces = [], parts = [], beam = null, shake = 0, wob = 0, spin = null, tiltX = 0, tiltZ = 0, tx = 0, tz = 0, hover = -1;
  function burst(i, p, n, power = 1) {
    const [x, z] = tilePos(i), mat = new TH.MeshStandardMaterial({ color: COL[p], emissive: COL[p], emissiveIntensity: 0.6, roughness: 0.4 });
    for (let k = 0; k < n; k++) {
      const m = new TH.Mesh(gPart, mat), a = Math.random() * Math.PI * 2, sp = (2 + Math.random() * 3) * power;
      m.position.set(x + Math.cos(a) * 0.6, 0.45, z + Math.sin(a) * 0.6); boardG.add(m);
      parts.push({ m, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: (2 + Math.random() * 4) * power, life: 0, max: 0.7 * power, rx: Math.random() * 10, ry: Math.random() * 10 });
    }
  }
  function impact(pc, s) {
    tiles[pc.i].userData.v -= s * 0.32;
    shake = Math.min(0.35, shake + s * 0.012);
    if (!pc.k) sfx('bonk');
    burst(pc.i, pc.p, Math.round(6 + s * 1.2));
  }
  function removePiece(pc) { pc.st = 'out'; pc.vy = 5 + Math.random() * 3; pc.vx = (Math.random() - 0.5) * 3; pc.spin = (Math.random() - 0.5) * 14; }
  function clearBeam() { if (beam) { boardG.remove(beam); beam = null; } }
  function makeBeam(l) {
    const [a, b] = [tilePos(l[0]), tilePos(l[2])], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) + 1.6;
    const g = new TH.Group();
    const core = new TH.Mesh(new TH.CylinderGeometry(0.09, 0.09, len, 16).rotateZ(Math.PI / 2), new TH.MeshBasicMaterial({ color: 0xffffff }));
    const glow = new TH.Mesh(new TH.CylinderGeometry(0.26, 0.26, len, 24).rotateZ(Math.PI / 2), new TH.MeshBasicMaterial({ color: 0xfff1a8, transparent: true, opacity: 0.35, depthWrite: false }));
    g.add(core, glow); g.position.set((a[0] + b[0]) / 2, 1.15, (a[1] + b[1]) / 2); g.rotation.y = -Math.atan2(dz, dx);
    g.scale.x = 0.001; g.userData.t = 0; boardG.add(g); return g;
  }

  const clock = new TH.Clock(); let T = 0, raf = 0;
  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05); T += dt;
    const can = st.canPlay();
    tiltX += (tx - tiltX) * Math.min(1, dt * 5); tiltZ += (tz - tiltZ) * Math.min(1, dt * 5);
    wob *= Math.pow(0.02, dt);
    boardG.rotation.x = tiltX + (RM ? 0 : Math.sin(T * 0.9) * 0.015);
    boardG.rotation.z = tiltZ + Math.sin(T * 28) * wob * 0.07;
    boardG.position.y = RM ? 0 : Math.sin(T * 1.3) * 0.08;
    if (spin) { spin.t += dt; const p = Math.min(1, spin.t / spin.d), e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; boardG.rotation.y = e * Math.PI * 2; if (p >= 1) { boardG.rotation.y = 0; spin = null; } }
    for (const t of tiles) {
      const u = t.userData, hot = hover === u.i && !st.cells[u.i] && can;
      u.v += (120 * ((hot ? 0.14 : 0) - u.y) - 11 * u.v) * dt; u.y += u.v * dt; t.position.y = u.y;
      const gl = (hot ? 0.08 : 0) + u.glow;
      t.material.emissiveIntensity += (gl - t.material.emissiveIntensity) * Math.min(1, dt * 8);
    }
    for (const pc of pieces) {
      const g = pc.g, rest = tiles[pc.i].userData.y + 0.5;
      if (pc.st === 'fall') {
        pc.vy -= 34 * dt; g.position.y += pc.vy * dt; pc.rot *= Math.pow(0.004, dt); g.rotation.y = pc.rot;
        g.scale.setScalar(Math.min(1, g.scale.x + dt * 3));
        if (g.position.y <= rest) { g.position.y = rest; if (pc.vy < -2.2) { impact(pc, -pc.vy * (pc.k ? 0.4 : 1)); pc.vy = -pc.vy * 0.33; pc.k++; } else { pc.st = 'rest'; g.rotation.y = 0; } }
        const sq = pc.st === 'fall' && g.position.y - rest < 0.15 ? 1 - 0.25 * (1 - (g.position.y - rest) / 0.15) : 1; g.scale.y = g.scale.x * sq;
      } else if (pc.st === 'rest') {
        g.position.y = rest; g.scale.y += (1 - g.scale.y) * Math.min(1, dt * 12);
        if (pc.win) { const ph = T * 5 - pc.wk * 0.7; g.position.y = rest + Math.abs(Math.sin(ph)) * 0.55; g.rotation.y += dt * 3.2; g.userData.mat.emissiveIntensity = 0.25 + Math.abs(Math.sin(ph)) * 0.5; }
        else if (pc.dim) { g.userData.mat.color.lerp(DIM, Math.min(1, dt * 4)); g.userData.mat.emissiveIntensity *= Math.pow(0.01, dt); }
      } else if (pc.st === 'out') {
        pc.vy -= 30 * dt; g.position.y += pc.vy * dt; g.position.x += pc.vx * dt; g.rotation.y += pc.spin * dt; g.rotation.x += pc.spin * 0.4 * dt;
        const s = Math.max(0, g.scale.x - dt * 1.6); g.scale.setScalar(s); if (s <= 0) { boardG.remove(g); pc.dead = true; }
      }
    }
    pieces = pieces.filter(p => !p.dead);
    for (const q of parts) {
      q.life += dt; q.vy -= 18 * dt; q.m.position.x += q.vx * dt; q.m.position.y += q.vy * dt; q.m.position.z += q.vz * dt;
      q.m.rotation.x += q.rx * dt; q.m.rotation.y += q.ry * dt; q.m.scale.setScalar(Math.max(0, 1 - q.life / q.max));
      if (q.life > q.max) { boardG.remove(q.m); q.dead = true; }
    }
    parts = parts.filter(q => !q.dead);
    // fantasma: a sua prévia, ou o adversário "pensando"
    for (const k in ghosts) ghosts[k].visible = false;
    const hop = st.hopAt >= 0 && !st.cells[st.hopAt];
    const gi = hop ? st.hopAt : can && hover >= 0 && !st.cells[hover] ? hover : -1;
    const gm = hop ? st.hopMark : st.myMark;
    if (gi >= 0 && gm) {
      const g = ghosts[gm], [x, z] = tilePos(gi), k = Math.min(1, dt * (hop ? 14 : 30));
      if (!g.userData.on) { g.position.x = x; g.position.z = z; }
      g.visible = true; g.userData.on = true;
      g.position.x += (x - g.position.x) * k; g.position.z += (z - g.position.z) * k;
      g.position.y = tiles[gi].userData.y + 1.1 + Math.sin(T * 5) * 0.12; g.rotation.y += dt * 1.5;
    } else { ghosts.X.userData.on = ghosts.O.userData.on = false; }
    if (beam) { beam.userData.t += dt; const p = Math.min(1, Math.max(0, (beam.userData.t - 0.25) / 0.45)); beam.scale.x = Math.max(0.001, 1 - Math.pow(1 - p, 3)); beam.children[1].material.opacity = 0.25 + Math.sin(T * 8) * 0.12; }
    shake *= Math.pow(0.004, dt);
    const sx = RM ? 0 : (Math.random() - 0.5) * shake, sy = RM ? 0 : (Math.random() - 0.5) * shake;
    cam.position.set(sx, 10 + sy, 7.6); cam.lookAt(0, -0.9, 0.35);
    R.render(scene, cam);
  }
  raf = requestAnimationFrame(frame);

  const ray = new TH.Raycaster(), ndc = new TH.Vector2();
  function pick(e) {
    const r = stage.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam); const h = ray.intersectObjects(tiles, false)[0]; return h ? h.object.userData.i : -1;
  }
  stage.addEventListener('pointermove', e => {
    const r = stage.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
    if (!RM) { tx = py * 0.22; tz = -px * 0.22; }
    hover = e.pointerType === 'mouse' ? pick(e) : -1;
    stage.style.cursor = hover >= 0 && !st.cells[hover] && st.canPlay() ? 'pointer' : 'default';
  });
  stage.addEventListener('pointerleave', () => { hover = -1; tx = 0; tz = 0; });

  return {
    pick,
    place(i, p, instant) {
      const g = makePiece(p), [x, z] = tilePos(i);
      if (instant) { g.position.set(x, 0.5, z); boardG.add(g); pieces.push({ g, i, p, st: 'rest', k: 1 }); return; }
      g.position.set(x, 6 + Math.random(), z); g.rotation.y = (Math.random() < 0.5 ? -1 : 1) * Math.PI * (1.5 + Math.random());
      g.scale.setScalar(0.6); boardG.add(g);
      pieces.push({ g, i, p, st: 'fall', vy: -2, rot: g.rotation.y, k: 0 });
      sfx('whoosh');
    },
    reset(instant) {
      pieces.forEach(pc => (instant ? (boardG.remove(pc.g), (pc.dead = true)) : removePiece(pc)));
      clearBeam(); tiles.forEach(t => (t.userData.glow = 0));
      if (instant) return;
      if (!RM) spin = { t: 0, d: 0.9 };
      tiles.forEach((t, k) => setTimeout(() => { t.userData.v += 5.5; }, 120 + k * 45));
    },
    win(line, mark, party) {
      pieces.forEach(pc => { const k = line.indexOf(pc.i); if (pc.st === 'out') return; if (k >= 0) { pc.win = true; pc.wk = k; } else pc.dim = true; });
      line.forEach(i => { tiles[i].userData.glow = 0.18; });
      beam = makeBeam(line); shake = 0.3;
      if (party && !RM) line.forEach((i, k) => setTimeout(() => burst(i, k % 2 ? 'X' : 'O', 22, 1.7), 300 + k * 120));
    },
    draw() { wob = 1; shake = 0.25; },
    destroy() {
      cancelAnimationFrame(raf); ro.disconnect();
      try { R.dispose(); R.forceContextLoss(); } catch { /* nada */ }
      R.domElement.remove();
    },
  };
}

// ---------- tabuleiro 2D (quando não tem 3D) ----------
function scene2d(stage, st) {
  stage.innerHTML = `<div class="vh-flat">${Array.from({ length: 9 }, (_, i) => `<button class="vh-c" data-i="${i}" aria-label="Casa ${i + 1}"></button>`).join('')}</div>`;
  const cells = [...stage.querySelectorAll('.vh-c')];
  let hop = -1;
  const paintHop = () => {
    const at = st.hopAt >= 0 && !st.cells[st.hopAt] ? st.hopAt : -1;
    if (at === hop) return;
    if (hop >= 0 && !st.cells[hop]) cells[hop].innerHTML = '';
    cells.forEach(c => c.classList.remove('hop'));
    hop = at;
    if (at >= 0) { cells[at].innerHTML = markSvg(st.hopMark); cells[at].classList.add('hop'); }
  };
  const iv = setInterval(() => {
    paintHop();
    cells.forEach((c, i) => c.classList.toggle('can', !st.cells[i] && st.canPlay()));
  }, 80);
  return {
    pick: e => { const c = e.target.closest('.vh-c'); return c ? +c.dataset.i : -1; },
    place(i, p, instant) { cells[i].classList.remove('hop'); cells[i].innerHTML = markSvg(p); if (!instant) { cells[i].classList.add('drop'); sfx('bonk', 0.18); } },
    reset() { cells.forEach(c => { c.innerHTML = ''; c.className = 'vh-c'; }); hop = -1; },
    win(line) { cells.forEach((c, i) => c.classList.add(line.includes(i) ? 'win' : 'dim')); },
    draw() { stage.querySelector('.vh-flat').animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-2deg)' }, { transform: 'rotate(2deg)' }, { transform: 'rotate(0)' }], { duration: 400 }); },
    destroy() { clearInterval(iv); },
  };
}

export function mount(root, ctx) {
  const D = createDuel(root, { theme: 'du-velha', ctx, side: 'Placar' });
  D.board().innerHTML = '<div class="vh-stage" id="vhStage" tabindex="0" aria-label="Tabuleiro do jogo da velha. Teclas de 1 a 9 jogam."></div><p class="vh-load" id="vhLoad">Montando o tabuleiro 3D…</p>';
  const stage = D.q('vhStage');
  let V = null, G = null, me = -1, S = null, dead = false;
  let rid = 0, endShown = 0, hopTimer = 0;
  // estado que a cena lê a cada quadro
  const st = { cells: Array(9).fill(null), myMark: null, hopAt: -1, hopMark: null, canPlay: () => !!G?.can.play };

  function useScene(sc) {
    S = sc; D.q('vhLoad')?.remove();
    rid = 0; st.cells = Array(9).fill(null);
    if (G) sync(true);
  }
  function flat() { if (!dead) useScene(scene2d(stage, st)); }
  if (hasWebGL()) loadThree().then(TH => { if (dead) return; try { useScene(scene3d(TH, stage, st)); } catch { flat(); } }).catch(flat);
  else flat();

  // traz a cena pro estado do anfitrião
  function sync(instant) {
    if (!S || !G) return;
    if (G.rid !== rid) {
      const first = rid === 0;
      S.reset(first || instant); st.cells = Array(9).fill(null); endShown = 0;
      if (!first && !instant) sfx('pop');
      rid = G.rid;
    }
    let added = false;
    G.b.forEach((p, i) => { if (p && !st.cells[i]) { st.cells[i] = p; S.place(i, p, instant); added = true; } });
    const e = G.roundEnd;
    if (e && e.rid === G.rid && endShown !== G.rid) {
      endShown = G.rid;
      const show = () => {
        if (dead || rid !== e.rid) return;
        if (e.line) { const mine = me < 0 || e.w === me; S.win(e.line, e.mark, mine); if (!instant) sfx(mine ? 'ding' : 'bonk'); }
        else { S.draw(); if (!instant) sfx('ooh'); }
      };
      if (instant || !added) show(); else D.later(show, 520);
    }
  }

  // adversário "pensando": o fantasma dele pula de casa em casa
  function hopper() {
    const thinking = G && G.phase === 'play' && G.turn >= 0 && G.turn !== me;
    if (!thinking) { clearInterval(hopTimer); hopTimer = 0; st.hopAt = -1; return; }
    st.hopMark = G.mark;
    if (hopTimer) return;
    const jump = () => { const f = st.cells.map((v, i) => (v ? -1 : i)).filter(i => i >= 0); st.hopAt = f.length ? f[(Math.random() * f.length) | 0] : -1; };
    jump(); hopTimer = setInterval(jump, 240);
  }

  function tryPlay(i) {
    if (!G?.can.play || i < 0 || st.cells[i]) return;
    sfx('clack');
    ctx.act({ t: 'play', i });
  }
  stage.addEventListener('click', e => { if (S) tryPlay(S.pick(e)); });
  const onKey = e => {
    if (e.target.closest?.('input,textarea,[contenteditable]')) return;
    if (e.key >= '1' && e.key <= '9' && !e.ctrlKey && !e.metaKey && !e.altKey) tryPlay(+e.key - 1);
  };
  addEventListener('keydown', onKey);

  D.ctrl().addEventListener('click', async e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'resign' && !(await confirmDialog({ title: 'Desistir da série?', text: 'O adversário leva a série na hora.', yes: 'Desistir', no: 'Continuar' }))) return;
    ctx.act({ t: b.dataset.a });
  });

  const markOf = s => (G.xSeat === s ? 'X' : 'O');
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  function update(v) {
    V = v; G = v.g;
    if (!G) return {};
    me = v.me.seat;
    st.myMark = me >= 0 ? markOf(me) : null;
    sync(false);
    hopper();
    const sx = G.xSeat, so = 1 - G.xSeat;
    D.bars(v, {
      active: G.turn, deadline: G.phase === 'play' ? G.deadline : 0,
      chip: s => `<i class="vh-chip ${markOf(s).toLowerCase()}">${markOf(s)}</i>`,
      info: s => plural(G.score[s], 'vitória', 'vitórias'),
    });
    let c = `<p class="du-msg">${esc(G.msg)}</p>`;
    if (G.can.play) c += '<p class="hint vh-tip">Toque numa casa do tabuleiro (ou aperte 1 a 9).</p>';
    if (me >= 0 && G.phase !== 'over') c += '<div class="du-btns"><button class="btn ghost small" data-a="resign">🏳️ Desistir</button></div>';
    if (D.ctrl().innerHTML !== c) D.ctrl().innerHTML = c;
    const nm = s => esc(v.seats[s]?.name || '?');
    D.list(`<div class="vh-score"><div class="x"><span>${nm(sx)}</span><b>${G.score[sx]}</b><i>X</i></div><div class="d"><span>Velhas</span><b>${G.draws}</b><i>#</i></div><div class="o"><span>${nm(so)}</span><b>${G.score[so]}</b><i>O</i></div></div>
      <p class="hint">Rodada ${G.round} · ganha a série quem fizer ${plural(G.need, 'rodada', 'rodadas')} primeiro. Quem começa troca a cada rodada.</p>
      <ol class="vh-hist">${G.history.map((h, k) => `<li><span>Rodada ${k + 1}</span><b>${h === 'velha' ? 'Deu velha' : esc(h)}</b></li>`).join('')}</ol>`);
    D.runFx(G.fx);
    D.throws.update(v);
    D.spectate(v);
    if (v.status === 'ended') {
      const title = G.draw ? 'Empate na série!' : G.winner === me ? 'Você levou a série!' : `${v.seats[G.winner]?.name || '?'} levou a série!`;
      if (!D.q('duOver').dataset.done) { sfx(G.draw ? 'ooh' : G.winner === me || me < 0 ? 'fanfare' : 'wah', 0.3); D.q('duOver').dataset.done = 1; }
      D.overlay(D.endHtml(v, title, `${esc(G.msg)}${G.draws ? ` · ${plural(G.draws, 'velha', 'velhas')}` : ''}`));
    } else { D.overlay(null); delete D.q('duOver').dataset.done; }
    return { myTurn: G.can.play };
  }
  return {
    update,
    destroy() { dead = true; clearInterval(hopTimer); removeEventListener('keydown', onKey); S?.destroy(); D.destroy(); },
  };
}
