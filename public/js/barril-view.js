// Tela do Pula Barril: barril de madeira em 3D com 18 furos, espadas com o cabo na cor de cada um
// e o Capitão Pato (chapéu de três pontas e tapa-olho) escondido lá dentro, cada vez mais nervoso.
// Arraste pra girar o barril, toque num furo pra enfiar a espada. Sem WebGL, um barril desenhado.
import { esc } from './ui.js';
import { sfx } from './truco-view.js';
import { loadThree, hasWebGL } from './three.js';
import { createToy, threeStage, canvasTex, SEAT_COLORS } from './toyframe.js';
import { HOLES } from '../lib/barril.js';

const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ROWS = [0.52, 0, -0.52], PER = HOLES / ROWS.length;
const holeAng = i => { const r = Math.floor(i / PER), k = i % PER; return (k + (r === 1 ? 0.5 : 0)) * (Math.PI * 2 / PER); };
const holeY = i => ROWS[Math.floor(i / PER)];
const radAt = y => 1.02 + 0.1 * Math.cos(y / 1.25 * Math.PI / 2); // barriga do barril

// ---------- cena 3D ----------
function scene3d(TH, host, st) {
  const S = threeStage(TH, host, { fov: 38 });
  const { scene, cam } = S;
  scene.add(new TH.HemisphereLight(0xfff4dc, 0x3a2a1a, 0.75));
  const sun = new TH.DirectionalLight(0xffffff, 0.85); sun.position.set(3, 7, 5); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 });
  scene.add(sun);
  const fill = new TH.PointLight(0xffb46b, 0.5, 14); fill.position.set(-4, 2, 3); scene.add(fill);
  // convés de madeira
  const deckTex = canvasTex(TH, 512, 512, (c, w, h) => {
    for (let k = 0; k < 8; k++) { c.fillStyle = ['#8a5a32', '#7b4e2a', '#946338', '#83552f'][k % 4]; c.fillRect(0, k * h / 8, w, h / 8); c.fillStyle = '#4a2e18'; c.fillRect(0, (k + 1) * h / 8 - 4, w, 4); }
    for (let k = 0; k < 900; k++) { c.fillStyle = `rgba(40,20,5,${Math.random() * 0.08})`; c.fillRect(Math.random() * w, Math.random() * h, 30 + Math.random() * 90, 1.5); }
  });
  deckTex.wrapS = deckTex.wrapT = TH.RepeatWrapping; deckTex.repeat.set(4, 4);
  const deck = new TH.Mesh(new TH.PlaneGeometry(30, 30), new TH.MeshStandardMaterial({ map: deckTex, roughness: 0.85 }));
  deck.rotation.x = -Math.PI / 2; deck.position.y = -1.3; deck.receiveShadow = true; scene.add(deck);

  // barril
  const rig = new TH.Group(); scene.add(rig);
  const barrel = new TH.Group(); rig.add(barrel);
  const staveTex = canvasTex(TH, 1024, 256, (c, w, h) => {
    const n = 22;
    for (let k = 0; k < n; k++) {
      const x = k * w / n, g = c.createLinearGradient(x, 0, x + w / n, 0);
      const base = ['#b9783e', '#a96a35', '#c28348', '#b07040'][k % 4];
      g.addColorStop(0, '#6b3d1c'); g.addColorStop(0.08, base); g.addColorStop(0.92, base); g.addColorStop(1, '#6b3d1c');
      c.fillStyle = g; c.fillRect(x, 0, w / n, h);
    }
    for (let k = 0; k < 600; k++) { c.fillStyle = `rgba(60,30,10,${Math.random() * 0.12})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 10 + Math.random() * 40); }
  });
  const prof = [];
  for (let k = 0; k <= 24; k++) { const y = -1.25 + 2.5 * k / 24; prof.push(new TH.Vector2(radAt(y), y)); }
  const shell = new TH.Mesh(new TH.LatheGeometry(prof, 64), new TH.MeshStandardMaterial({ map: staveTex, roughness: 0.7, side: TH.DoubleSide }));
  shell.castShadow = true; shell.receiveShadow = true; barrel.add(shell);
  const inside = new TH.Mesh(new TH.CircleGeometry(0.98, 48), new TH.MeshStandardMaterial({ color: 0x1a0f08, roughness: 1 }));
  inside.rotation.x = -Math.PI / 2; inside.position.y = 0.9; barrel.add(inside);
  const bottom = new TH.Mesh(new TH.CircleGeometry(0.98, 48), new TH.MeshStandardMaterial({ color: 0x5a3519 }));
  bottom.rotation.x = Math.PI / 2; bottom.position.y = -1.25; barrel.add(bottom);
  const hoopMat = new TH.MeshStandardMaterial({ color: 0x3b3e44, roughness: 0.35, metalness: 0.8 });
  for (const y of [1.12, 0.86, -0.86, -1.12]) { const t = new TH.Mesh(new TH.TorusGeometry(radAt(y) + 0.012, 0.035, 10, 64), hoopMat); t.rotation.x = Math.PI / 2; t.position.y = y; t.castShadow = true; barrel.add(t); }
  // furos (e alvos invisíveis maiores pra acertar com o dedo)
  const slotShape = (() => { const s = new TH.Shape(), w = 0.085, hh = 0.15; s.moveTo(-w, -hh + w); s.lineTo(-w, hh - w); s.quadraticCurveTo(-w, hh, 0, hh); s.quadraticCurveTo(w, hh, w, hh - w); s.lineTo(w, -hh + w); s.quadraticCurveTo(w, -hh, 0, -hh); s.quadraticCurveTo(-w, -hh, -w, -hh + w); return s; })();
  const slotG = new TH.ShapeGeometry(slotShape), rimG = new TH.ShapeGeometry(slotShape); rimG.scale(1.45, 1.25, 1);
  const hitG = new TH.PlaneGeometry(0.42, 0.44);
  const holes = [], hits = [];
  for (let i = 0; i < HOLES; i++) {
    const a = holeAng(i), y = holeY(i), r = radAt(y) + 0.004;
    const g = new TH.Group(); g.position.set(Math.sin(a) * r, y, Math.cos(a) * r); g.rotation.y = a;
    const rim = new TH.Mesh(rimG, new TH.MeshStandardMaterial({ color: 0x5e3416, roughness: 0.9, emissive: 0xffd35c, emissiveIntensity: 0 }));
    const hole = new TH.Mesh(slotG, new TH.MeshBasicMaterial({ color: 0x0c0603 })); hole.position.z = 0.002;
    const hit = new TH.Mesh(hitG, new TH.MeshBasicMaterial({ visible: false })); hit.position.z = 0.05; hit.userData.i = i;
    g.add(rim, hole, hit); barrel.add(g);
    holes.push({ g, rim, a, y, r }); hits.push(hit);
  }
  // espadas
  const bladeG = new TH.BoxGeometry(0.05, 0.016, 0.62); bladeG.translate(0, 0, -0.31);
  const guardG = new TH.BoxGeometry(0.36, 0.06, 0.05);
  const gripG = new TH.CylinderGeometry(0.035, 0.04, 0.3, 12); gripG.rotateX(Math.PI / 2); gripG.translate(0, 0, 0.17);
  const pomG = new TH.SphereGeometry(0.055, 12, 10); pomG.translate(0, 0, 0.34);
  const steel = new TH.MeshStandardMaterial({ color: 0xd9dde3, roughness: 0.25, metalness: 0.9 });
  const gold = new TH.MeshStandardMaterial({ color: 0xe0b040, roughness: 0.35, metalness: 0.8 });
  const gripMats = SEAT_COLORS.map(c => new TH.MeshStandardMaterial({ color: new TH.Color(c), roughness: 0.5 }));
  const swords = new Map();
  function makeSword(seat) {
    const g = new TH.Group();
    const parts = [new TH.Mesh(bladeG, steel), new TH.Mesh(guardG, gold), new TH.Mesh(gripG, gripMats[seat % gripMats.length]), new TH.Mesh(pomG, gold)];
    parts.forEach(p => { p.castShadow = true; g.add(p); });
    return g;
  }

  // Capitão Pato
  const duck = new TH.Group(); rig.add(duck);
  const yellow = new TH.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.55 });
  const orange = new TH.MeshStandardMaterial({ color: 0xff8c1a, roughness: 0.5 });
  const black = new TH.MeshStandardMaterial({ color: 0x17140f, roughness: 0.6 });
  const body = new TH.Mesh(new TH.SphereGeometry(0.62, 28, 20), yellow); body.scale.set(1, 0.9, 0.95); body.position.y = -0.05; body.castShadow = true;
  const head = new TH.Group(); head.position.y = 0.72;
  const skull = new TH.Mesh(new TH.SphereGeometry(0.42, 28, 22), yellow); skull.castShadow = true;
  const beak = new TH.Mesh(new TH.SphereGeometry(0.2, 20, 12), orange); beak.scale.set(1.15, 0.42, 1.25); beak.position.set(0, -0.08, 0.4);
  const eyeW = new TH.Mesh(new TH.SphereGeometry(0.1, 16, 12), new TH.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })); eyeW.position.set(0.16, 0.1, 0.33);
  const pupil = new TH.Mesh(new TH.SphereGeometry(0.05, 12, 10), black); pupil.position.set(0.17, 0.1, 0.42);
  const patch = new TH.Mesh(new TH.CircleGeometry(0.11, 20), black); patch.position.set(-0.17, 0.1, 0.38); patch.rotation.y = -0.4;
  const strap = new TH.Mesh(new TH.TorusGeometry(0.425, 0.018, 6, 48), black); strap.rotation.set(0.25, 0, -0.35);
  const hat = new TH.Group(); hat.position.y = 0.32;
  const brimG = new TH.CylinderGeometry(0.58, 0.6, 0.06, 3, 1); const brim = new TH.Mesh(brimG, black); brim.rotation.y = Math.PI;
  const crown = new TH.Mesh(new TH.CylinderGeometry(0.28, 0.34, 0.3, 24), black); crown.position.y = 0.17;
  const band = new TH.Mesh(new TH.TorusGeometry(0.33, 0.025, 6, 32), gold); band.rotation.x = Math.PI / 2; band.position.y = 0.06;
  const feather = new TH.Mesh(new TH.SphereGeometry(0.09, 12, 8), new TH.MeshStandardMaterial({ color: 0xe63946 })); feather.scale.set(0.6, 2.6, 0.6); feather.position.set(0.22, 0.32, -0.05); feather.rotation.z = -0.5;
  hat.add(brim, crown, band, feather);
  hat.rotation.x = -0.12;
  head.add(skull, beak, eyeW, pupil, patch, strap, hat);
  duck.add(body, head);
  const DUCK_Y = 0.95;
  duck.position.y = DUCK_Y;

  // câmera
  let camR = 6.4;
  S.onSize = asp => { cam.fov = asp < 0.8 ? 50 : 38; camR = asp < 0.8 ? 7.6 : 6.4; cam.updateProjectionMatrix(); };
  cam.position.set(0, 1.9, camR); cam.lookAt(0, 0.35, 0);

  // estado de animação
  let spin = 0, spinTo = null, wob = 0, hover = -1, pop = null, think = -1, t0 = 0;
  const parts = [];
  function frame(dt, T) {
    t0 = T;
    if (spinTo != null) { let d = spinTo - spin; d = Math.atan2(Math.sin(d), Math.cos(d)); spin += d * Math.min(1, dt * 6); if (Math.abs(d) < 0.002) spinTo = null; }
    barrel.rotation.y = spin;
    wob *= Math.pow(0.05, dt);
    rig.rotation.z = Math.sin(T * 32) * wob * 0.03;
    rig.position.y = -Math.abs(Math.sin(T * 30)) * wob * 0.02;
    // o pato fica mais nervoso quanto menos furos sobram
    const nerv = st.nervous();
    if (!pop) {
      const tremble = RM ? 0 : nerv * 0.02;
      duck.position.set(Math.sin(T * 47) * tremble, DUCK_Y + (RM ? 0 : Math.sin(T * 2.2) * 0.04) + (Math.sin(T * 0.7) > 0.6 ? 0.08 : 0), Math.cos(T * 41) * tremble);
      // olha pro furo da vez (ou pra câmera)
      const look = think >= 0 ? holes[think].a + spin : Math.sin(T * 0.6) * 0.4;
      head.rotation.y += (Math.atan2(Math.sin(look), Math.cos(look)) * 0.6 - head.rotation.y) * Math.min(1, dt * 4);
      duck.rotation.set(0, 0, 0);
    } else {
      pop.t += dt;
      if (pop.phase === 'up') {
        pop.vy -= 16 * dt; duck.position.y += pop.vy * dt; duck.position.x += pop.vx * dt; duck.position.z += pop.vz * dt;
        duck.rotation.x += pop.spin * dt; duck.rotation.z += pop.spin * 0.6 * dt;
        if (duck.position.y < -0.85 && pop.vy < 0) { duck.position.y = -0.85; pop.vy = -pop.vy * 0.35; pop.vx *= 0.5; pop.vz *= 0.5; pop.spin *= 0.4; if (Math.abs(pop.vy) < 1.2) pop.phase = 'rest'; sfx('bonk', 0, 0.5); }
      }
    }
    for (const [, sw] of swords) {
      if (sw.t < 1) { sw.t = Math.min(1, sw.t + dt / 0.32); const e = 1 - Math.pow(1 - sw.t, 3); sw.g.position.z = sw.from + (sw.to - sw.from) * e; if (sw.t >= 1 && !sw.instant) { wob = Math.min(1, wob + 0.35); sfx('clack'); } }
      if (sw.out) { sw.vy -= 12 * dt; sw.g.position.y += sw.vy * dt; sw.g.position.z += 2.4 * dt; sw.g.rotation.x += 6 * dt; }
    }
    for (let k = parts.length - 1; k >= 0; k--) { const q = parts[k]; q.life += dt; q.vy -= 9 * dt; q.m.position.x += q.vx * dt; q.m.position.y += q.vy * dt; q.m.position.z += q.vz * dt; q.m.rotation.z += q.r * dt; if (q.life > 1.4) { scene.remove(q.m); parts.splice(k, 1); } }
    holes.forEach((h, i) => {
      const hot = (i === hover && st.canPick()) || i === think;
      const want = st.used(i) ? 0 : hot ? 0.7 + Math.sin(T * 8) * 0.25 : 0;
      h.rim.material.emissiveIntensity += (want - h.rim.material.emissiveIntensity) * Math.min(1, dt * 10);
    });
  }
  S.loop(frame);

  // a espada no furo i, cabo pra fora
  function addSword(i, seat, instant) {
    if (swords.has(i)) return;
    const h = holes[i], g = makeSword(seat);
    const holder = new TH.Group(); holder.position.copy(h.g.position); holder.rotation.y = h.a; barrel.add(holder);
    holder.add(g);
    const to = 0.32, from = instant ? to : 1.4;
    g.position.z = from; g.rotation.z = (Math.random() - 0.5) * 0.3;
    swords.set(i, { g, holder, t: instant ? 1 : 0, from, to, instant });
  }
  function confetti(n) {
    const cols = [0xffd23f, 0xe63946, 0x3a86ff, 0x2bb673, 0xffffff];
    for (let k = 0; k < n; k++) {
      const m = new TH.Mesh(new TH.PlaneGeometry(0.08, 0.05), new TH.MeshBasicMaterial({ color: cols[k % cols.length], side: TH.DoubleSide }));
      m.position.set(duck.position.x, duck.position.y + 0.6, duck.position.z);
      scene.add(m);
      const a = Math.random() * Math.PI * 2;
      parts.push({ m, vx: Math.cos(a) * (1 + Math.random() * 2), vz: Math.sin(a) * (1 + Math.random() * 2), vy: 3 + Math.random() * 4, r: (Math.random() - 0.5) * 20, life: 0 });
    }
  }
  return {
    pick(e) { const h = S.pick(e, hits); return h ? h.object.userData.i : -1; },
    hover(i) { hover = i; },
    think(i) { think = i; },
    rotate(d) { spinTo = null; spin += d; },
    face(i) { spinTo = -holes[i].a; },
    // furo mais virado pra câmera (teclado)
    front() { let best = -1, bd = 9; holes.forEach((h, i) => { if (st.used(i)) return; let d = h.a + spin; d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) + Math.abs(h.y) * 0.3; if (d < bd) { bd = d; best = i; } }); return best; },
    add: addSword,
    pop() {
      pop = { phase: 'up', t: 0, vy: 8.5, vx: (Math.random() - 0.5) * 1.6, vz: 1.2, spin: (Math.random() < 0.5 ? -1 : 1) * (7 + Math.random() * 4) };
      wob = 1; confetti(40);
      sfx('whoosh'); sfx('quack', 0.25); sfx('pop', 0.05);
    },
    reset(instant) {
      for (const [, sw] of swords) { if (instant) barrel.remove(sw.holder); else { sw.out = true; sw.vy = 2 + Math.random() * 2; later(() => barrel.remove(sw.holder), 1400); } }
      swords.clear(); pop = null; duck.rotation.set(0, 0, 0); duck.position.set(0, DUCK_Y, 0); spinTo = 0;
    },
    destroy() { S.destroy(); },
  };
  function later(f, ms) { setTimeout(f, ms); }
}

// ---------- barril desenhado (sem 3D) ----------
function scene2d(host, st) {
  host.innerHTML = `<div class="br-flat"><div class="br-body"><div class="br-duck2" id="brDuck">🦆<i>🏴‍☠️</i></div>${Array.from({ length: HOLES }, (_, i) => `<button class="br-hole" data-i="${i}" aria-label="Furo ${i + 1}"></button>`).join('')}</div></div>`;
  const els = [...host.querySelectorAll('.br-hole')], duck = host.querySelector('#brDuck');
  const iv = setInterval(() => els.forEach((b, i) => { b.classList.toggle('can', !st.used(i) && st.canPick()); b.classList.toggle('think', i === th); }), 120);
  let th = -1;
  return {
    pick(e) { const b = e.target.closest('.br-hole'); return b ? +b.dataset.i : -1; },
    hover() {}, think(i) { th = i; }, rotate() {}, face() {}, front() { return els.findIndex((b, i) => !st.used(i)); },
    add(i, seat, instant) { const b = els[i]; if (b.firstChild) return; b.innerHTML = `<i style="--sc:${SEAT_COLORS[seat % SEAT_COLORS.length]}"></i>`; if (!instant) { b.classList.add('in'); sfx('clack'); } },
    pop() { duck.classList.remove('fly'); void duck.offsetWidth; duck.classList.add('fly'); sfx('whoosh'); sfx('quack', 0.25); },
    reset() { els.forEach(b => { b.innerHTML = ''; b.classList.remove('in'); }); duck.classList.remove('fly'); },
    destroy() { clearInterval(iv); },
  };
}

export function mount(root, ctx) {
  const F = createToy(root, { cls: 'br', ctx, loadText: 'Enchendo o barril…' });
  F.ctl.innerHTML = '<p class="ty-tip" id="brTip"></p><button class="btn gold small" id="brRand" hidden>🎲 Sorteia pra mim</button>';
  let V = null, G = null, me = -1, S = null, dead = false, rid = -1, lastId = 0, popped = 0, thinkT = 0;
  const st = {
    used: i => (G ? G.used[i] >= 0 : false),
    canPick: () => !!G?.can.pick,
    nervous: () => (G ? Math.max(0, 1 - G.left / HOLES) : 0),
  };
  function useScene(sc) { S = sc; F.loaded(); rid = -1; lastId = 0; if (G) sync(true); }
  const flat = () => { if (!dead) useScene(scene2d(F.scene, st)); };
  if (hasWebGL()) loadThree().then(TH => { if (dead) return; try { useScene(scene3d(TH, F.scene, st)); } catch (err) { console.warn(err); flat(); } }).catch(flat);
  else flat();

  let anim = -1;
  function sync(instant) {
    if (!S || !G) return;
    // rodada nova: as espadas saem voando e a última jogada (a que fez pular) já foi mostrada
    if (G.rid !== rid) { S.reset(instant || rid < 0); rid = G.rid; lastId = G.last?.id || 0; anim = -1; }
    const L = G.last;
    if (L && L.id > lastId) {
      lastId = L.id;
      if (!instant && G.used[L.i] >= 0) {
        anim = L.i; S.face(L.i);
        setTimeout(() => { if (dead) return; S.add(L.i, L.s, false); if (anim === L.i) anim = -1; }, 260);
      }
    }
    G.used.forEach((u, i) => { if (u >= 0 && i !== anim) S.add(i, u, true); });
  }

  // quem está na vez "escolhendo": o pato olha os furos
  function thinker() {
    const on = G && G.phase === 'play' && G.turn !== me;
    if (!on) { clearInterval(thinkT); thinkT = 0; S?.think(-1); return; }
    if (thinkT) return;
    const jump = () => { if (!G) return; const f = G.used.map((u, i) => (u < 0 ? i : -1)).filter(i => i >= 0); S?.think(f.length ? f[(Math.random() * f.length) | 0] : -1); };
    jump(); thinkT = setInterval(jump, 420);
  }

  function tryPick(i) {
    if (!G?.can.pick || i < 0 || G.used[i] >= 0) return;
    ctx.act({ t: 'pick', i });
  }
  // arrastar gira o barril; tocar escolhe o furo
  let down = null;
  F.stage.addEventListener('pointerdown', e => { if (e.target.closest('button:not(.br-hole)') || e.target.closest('.ty-ctl')) return; down = { x: e.clientX, y: e.clientY, moved: false }; });
  F.stage.addEventListener('pointermove', e => {
    if (down && e.buttons) { const dx = e.clientX - down.x; if (Math.abs(dx) > 6 || down.moved) { down.moved = true; S?.rotate(dx * 0.012); down.x = e.clientX; } return; }
    if (S && e.pointerType === 'mouse') S.hover(S.pick(e));
  });
  F.stage.addEventListener('pointerup', e => { if (down && !down.moved && S) tryPick(S.pick(e)); down = null; });
  F.stage.addEventListener('pointercancel', () => { down = null; });
  F.q('brRand').onclick = () => { if (!G?.can.pick) return; const f = G.used.map((u, i) => (u < 0 ? i : -1)).filter(i => i >= 0); tryPick(f[(Math.random() * f.length) | 0]); };
  const onKey = e => {
    if (e.target.closest?.('input,textarea,[contenteditable]') || !S) return;
    if (e.key === 'ArrowLeft') { S.rotate(-0.35); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { S.rotate(0.35); e.preventDefault(); }
    else if ((e.key === 'Enter' || e.key === ' ') && G?.can.pick) { tryPick(S.front()); e.preventDefault(); }
  };
  addEventListener('keydown', onKey);

  const hearts = s => (G.lives[s] > 0 ? '❤️'.repeat(G.lives[s]) + '🤍'.repeat(Math.max(0, G.maxLives - G.lives[s])) : '💀 fora');
  function update(v) {
    V = v; G = v.g;
    if (!G) return {};
    me = v.me.seat;
    F.update(v);
    sync(false);
    thinker();
    F.cards(v, { info: s => `<span class="ty-lives">${hearts(s)}</span>`, active: G.phase === 'play' ? G.turn : -1, deadline: G.deadline, out: s => G.lives[s] <= 0 });
    F.runFx(G.fx, e => {
      if (e.k === 'boom') { if (popped !== G.last?.id) { popped = G.last?.id; S?.pop(); } F.setExpr(e.s, 'shout', 2200); }
      else if (e.k === 'out') F.big(`${v.seats[e.s]?.name || '?'} saiu!`, '', 1600, 'small');
    });
    const tip = G.can.pick ? 'Toque num furo pra enfiar a espada · arraste pra girar o barril' : '';
    const tEl = F.q('brTip'); if (tEl.textContent !== tip) tEl.textContent = tip;
    tEl.hidden = !tip;
    F.q('brRand').hidden = !G.can.pick;
    F.msg(G.phase === 'play' && !G.can.pick ? G.msg : G.phase === 'boom' ? G.msg : G.can.pick ? `Sua vez · sobram ${G.left} furos` : '');
    if (v.status === 'ended') {
      const order = G.ranking || [];
      F.over(v, {
        title: G.winner === me ? 'Você venceu!' : `${v.seats[G.winner]?.name || '?'} venceu!`,
        text: 'O último a não fazer o Capitão Pato pular leva.', win: G.winner === me,
        rows: order.map((s, k) => ({ s, text: k === 0 ? `${G.lives[s]} ${G.lives[s] === 1 ? 'vida' : 'vidas'} sobrando` : '' })),
      });
    } else F.over(v, {});
    return { myTurn: !!G.can.pick };
  }
  return {
    update,
    destroy() { dead = true; clearInterval(thinkT); removeEventListener('keydown', onKey); S?.destroy(); F.destroy(); },
  };
}
