// Tela do Tubarão Dentuço: cabeça de tubarão em 3D, bocarra aberta e 14 dentes na gengiva de baixo.
// Toque num dente pra apertar. Com ⭐, ligue a cutucada e toque num dente pra testar (só você vê se morde).
// A mandíbula treme mais quando sobram poucos dentes; o dente bravo fecha a boca num NHAC.
// Sem WebGL, uma boca desenhada com os mesmos dentes.
import { sfx } from './truco-view.js';
import { loadThree, hasWebGL } from './three.js';
import { createToy, threeStage, SEAT_COLORS } from './toyframe.js';
import { TEETH, STAR_CAP } from '../lib/tubarao.js';

const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
// dentes num U: da esquerda (fundo) pela frente até a direita (fundo)
const toothAng = i => -1.45 + 2.9 * i / (TEETH - 1);
// no 3D os dentes seguem o meio da ferradura da mandíbula
const toothPos3 = i => { const t = Math.PI - 0.1 + (Math.PI + 0.2) * i / (TEETH - 1); return [Math.cos(t) * 1.31, -Math.sin(t) * 0.96]; };

function scene3d(TH, host, st) {
  const S = threeStage(TH, host, { fov: 40 });
  const { scene, cam } = S;
  scene.add(new TH.HemisphereLight(0xcfefff, 0x1b3550, 0.55));
  const sun = new TH.DirectionalLight(0xffffff, 0.75); sun.position.set(2, 8, 5); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 }); scene.add(sun);
  const mouthLight = new TH.PointLight(0xffb0b0, 0.45, 4); mouthLight.position.set(0, 0.9, 0.4); scene.add(mouthLight);
  const sand = new TH.Mesh(new TH.CircleGeometry(4.2, 48), new TH.MeshStandardMaterial({ color: 0xb89a5c, roughness: 1 }));
  sand.rotation.x = -Math.PI / 2; sand.position.y = -0.5; sand.receiveShadow = true; scene.add(sand);
  for (let k = 0; k < 9; k++) { const a = k * 0.7 + 0.3, r = 2.6 + (k % 3) * 0.45; const rock = new TH.Mesh(new TH.DodecahedronGeometry(0.12 + (k % 4) * 0.06), new TH.MeshStandardMaterial({ color: [0x8a7a62, 0x6f6352, 0x9c8b6e][k % 3], roughness: 1 })); rock.position.set(Math.cos(a) * r, -0.45, -Math.abs(Math.sin(a)) * r * 0.8 - 0.4); scene.add(rock); }

  const skin = new TH.MeshStandardMaterial({ color: 0x5b84a8, roughness: 0.45 });
  const belly = new TH.MeshStandardMaterial({ color: 0xe9eef2, roughness: 0.55 });
  const gum = new TH.MeshStandardMaterial({ color: 0xd65a70, roughness: 0.55 });
  const throat = new TH.MeshStandardMaterial({ color: 0x4a0d1a, roughness: 0.9 });
  const ivory = () => new TH.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.3, emissive: 0x000000 });
  // mandíbula em ferradura: em cima é gengiva, dos lados é pele
  function horseshoe(rx, ry, ix, iy, depth) {
    const sh = new TH.Shape();
    sh.absellipse(0, 0, rx, ry, Math.PI - 0.32, 2 * Math.PI + 0.32, false);
    sh.absellipse(0, 0, ix, iy, 2 * Math.PI + 0.32, Math.PI - 0.32, true);
    const g = new TH.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3, curveSegments: 40 });
    g.rotateX(-Math.PI / 2);
    return g;
  }

  const shark = new TH.Group(); scene.add(shark);
  const lower = new TH.Group(); shark.add(lower);
  const jawLo = new TH.Mesh(horseshoe(1.62, 1.22, 1.0, 0.7, 0.26), [gum, skin]); jawLo.castShadow = true; lower.add(jawLo);
  const chin = new TH.Mesh(new TH.SphereGeometry(1, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), belly);
  chin.scale.set(1.66, 0.42, 1.26); chin.position.y = 0.02; chin.castShadow = true; lower.add(chin);
  const floorIn = new TH.Mesh(new TH.CircleGeometry(1, 40), throat); floorIn.rotation.x = -Math.PI / 2; floorIn.scale.set(1.04, 0.76, 1); floorIn.position.y = 0.1; lower.add(floorIn);
  const tongue = new TH.Mesh(new TH.SphereGeometry(0.5, 24, 12), new TH.MeshStandardMaterial({ color: 0xb8334d, roughness: 0.6 })); tongue.scale.set(1.1, 0.25, 0.9); tongue.position.set(0, 0.12, -0.05); lower.add(tongue);
  // dentes de apertar
  const toothG = new TH.ConeGeometry(0.1, 0.3, 14); toothG.translate(0, 0.15, 0);
  const hitG = new TH.SphereGeometry(0.2, 8, 6);
  const teeth = [], hits = [];
  const TOP = 0.32;
  for (let i = 0; i < TEETH; i++) {
    const [x, z] = toothPos3(i);
    const m = new TH.Mesh(toothG, ivory()); m.position.set(x, TOP, z); m.castShadow = true;
    const hit = new TH.Mesh(hitG, new TH.MeshBasicMaterial({ visible: false })); hit.position.set(x, TOP + 0.15, z); hit.userData.i = i;
    lower.add(m, hit);
    teeth.push({ m, y: 0, v: 0, down: false }); hits.push(hit);
  }
  // cabeça (parte de cima), presa por uma dobradiça lá atrás
  const hinge = new TH.Group(); hinge.position.set(0, 0.34, -0.95); shark.add(hinge);
  const upper = new TH.Group(); upper.position.set(0, 0, 0.95); hinge.add(upper);
  const jawUp = new TH.Mesh(horseshoe(1.66, 1.26, 1.02, 0.72, 0.2), [gum, skin]); jawUp.rotation.x = Math.PI; jawUp.position.y = 0.26; upper.add(jawUp);
  const dome = new TH.Mesh(new TH.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2), skin);
  dome.scale.set(1.74, 0.92, 1.36); dome.position.set(0, 0.26, -0.04); dome.castShadow = true; upper.add(dome);
  const roof = new TH.Mesh(new TH.CircleGeometry(1, 40), throat); roof.rotation.x = Math.PI / 2; roof.scale.set(1.04, 0.76, 1); roof.position.y = 0.2; upper.add(roof);
  const upTooth = new TH.ConeGeometry(0.085, 0.24, 12); upTooth.rotateX(Math.PI); upTooth.translate(0, -0.12, 0);
  for (let k = 0; k < 16; k++) { const t = Math.PI - 0.12 + (Math.PI + 0.24) * k / 15; const m = new TH.Mesh(upTooth, ivory()); m.position.set(Math.cos(t) * 1.34, 0.0, -Math.sin(t) * 1.0); upper.add(m); }
  const eyeG = new TH.SphereGeometry(0.17, 18, 14), pupG = new TH.SphereGeometry(0.09, 12, 10);
  const eyes = [];
  for (const sx of [-1, 1]) {
    const e = new TH.Mesh(eyeG, new TH.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })); e.position.set(sx * 1.12, 0.72, 0.42);
    const p = new TH.Mesh(pupG, new TH.MeshStandardMaterial({ color: 0x111111, roughness: 0.2 })); p.position.set(sx * 1.2, 0.74, 0.53);
    const lid = new TH.Mesh(new TH.SphereGeometry(0.18, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), skin); lid.position.copy(e.position); lid.rotation.x = -0.9;
    upper.add(e, p, lid); eyes.push(lid);
  }
  const fin = new TH.Mesh(new TH.ConeGeometry(0.42, 0.95, 4), skin); fin.scale.set(0.35, 1, 1.1); fin.position.set(0, 1.4, -0.7); fin.rotation.x = -0.35; fin.castShadow = true; upper.add(fin);
  const gill = new TH.MeshStandardMaterial({ color: 0x3f6383 });
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { const g = new TH.Mesh(new TH.TorusGeometry(0.2, 0.02, 6, 20, Math.PI * 0.8), gill); g.position.set(sx * (1.6 - k * 0.07), 0.45, -0.35 - k * 0.2); g.rotation.set(0, sx * Math.PI / 2, -Math.PI / 2 + 0.3); upper.add(g); }
  // dedo que cutuca
  const finger = new TH.Group(); finger.visible = false; scene.add(finger);
  const tip = new TH.Mesh(TH.CapsuleGeometry ? new TH.CapsuleGeometry(0.09, 0.5, 6, 12) : new TH.CylinderGeometry(0.09, 0.09, 0.7, 12), new TH.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.6 }));
  tip.position.y = 0.35; finger.add(tip);
  const nail = new TH.Mesh(new TH.SphereGeometry(0.06, 10, 8), new TH.MeshStandardMaterial({ color: 0xffe4e1 })); nail.scale.set(1, 0.4, 1); nail.position.set(0, 0.1, 0.07); finger.add(nail);

  let camR = 1;
  S.onSize = asp => { const port = asp < 0.8; cam.fov = port ? 50 : 38; camR = port ? 1.45 : 1; cam.position.set(0, 3.6 * camR, 4.6 * camR); cam.lookAt(0, 0.25, -0.15); cam.updateProjectionMatrix(); };

  let open = 1, openTo = 1, snapV = 0, hover = -1, poke = null, think = -1, bob = 0;
  const OPEN_ANG = -0.78;
  S.loop((dt, T) => {
    // abre devagar, fecha de uma vez
    if (openTo < open) { snapV += 40 * dt; open = Math.max(openTo, open - snapV * dt); if (open === openTo && snapV > 6) { snapV = 0; } }
    else { snapV = 0; open += (openTo - open) * Math.min(1, dt * 2.2); }
    const nerv = st.nervous();
    const jitter = RM ? 0 : Math.sin(T * 38) * 0.012 * nerv * nerv;
    hinge.rotation.x = OPEN_ANG * open + jitter;
    bob = RM ? 0 : Math.sin(T * 1.4) * 0.04;
    shark.position.y = bob;
    eyes.forEach(l => { l.rotation.x = -0.9 + nerv * 0.5 + (Math.sin(T * 0.9) > 0.97 ? 0.9 : 0); });
    teeth.forEach((t, i) => {
      const want = t.down ? -0.24 : (i === hover && st.canPick()) || i === think ? 0.05 : 0;
      t.v += (160 * (want - t.y) - 14 * t.v) * dt; t.y += t.v * dt; t.m.position.y = TOP + t.y;
      const mark = st.mark(i);
      const col = mark === 'bad' ? 0xff3030 : mark === 'ok' ? 0x2bd46b : 0x000000;
      const glow = mark ? 0.55 + Math.sin(T * 6) * 0.2 : ((i === hover && st.canPick()) || i === think) ? 0.25 : 0;
      t.m.material.emissive.setHex(mark ? col : 0xffd35c);
      t.m.material.emissiveIntensity += (glow - t.m.material.emissiveIntensity) * Math.min(1, dt * 10);
    });
    if (poke) {
      poke.t += dt;
      const [x, z] = toothPos3(poke.i), p = poke.t / 0.9;
      const d = p < 0.4 ? 1 - p / 0.4 : p < 0.6 ? 0 : (p - 0.6) / 0.4;
      finger.visible = p < 1;
      finger.position.set(x + 0.05, TOP + 0.3 + d * 1.2 + bob, z + 0.25 + d * 0.8); finger.rotation.set(-0.5, 0, 0.1);
      if (p >= 0.4 && !poke.hit) { poke.hit = true; teeth[poke.i].v -= 1.2; sfx('knock', 0, 0.6); poke.done?.(); }
      if (p >= 1) poke = null;
    }
  });
  return {
    pick(e) { const h = S.pick(e, hits); return h ? h.object.userData.i : -1; },
    hover(i) { hover = i; }, think(i) { think = i; },
    press(i, instant) { const t = teeth[i]; if (t.down) return; t.down = true; if (instant) { t.y = -0.24; t.v = 0; } else sfx('clack'); },
    poke(i, done) { poke = { i, t: 0, done }; },
    snap() { openTo = 0; sfx('slap'); sfx('bonk', 0.05); },
    reset(instant) { teeth.forEach(t => { t.down = false; if (instant) { t.y = 0; t.v = 0; } else t.v = 2.5 + Math.random(); }); openTo = 1; if (instant) open = 1; },
    destroy() { S.destroy(); },
  };
}

// ---------- boca desenhada (sem 3D) ----------
function scene2d(host, st) {
  host.innerHTML = `<div class="tb-flat"><div class="tb-up" id="tbUp"><i></i></div><div class="tb-lo">${Array.from({ length: TEETH }, (_, i) => { const a = toothAng(i); return `<button class="tb-t" data-i="${i}" style="left:${50 + Math.sin(a) * 40}%;top:${32 + Math.cos(a) * 40}%" aria-label="Dente ${i + 1}"></button>`; }).join('')}</div></div>`;
  const els = [...host.querySelectorAll('.tb-t')], up = host.querySelector('#tbUp');
  let th = -1;
  const iv = setInterval(() => els.forEach((b, i) => { b.classList.toggle('can', st.canPick() && !b.classList.contains('down')); b.classList.toggle('think', i === th); const m = st.mark(i); b.dataset.m = m || ''; }), 120);
  return {
    pick(e) { const b = e.target.closest('.tb-t'); return b ? +b.dataset.i : -1; },
    hover() {}, think(i) { th = i; },
    press(i, instant) { if (els[i].classList.contains('down')) return; els[i].classList.add('down'); if (!instant) sfx('clack'); },
    poke(i, done) { els[i].animate([{ transform: 'translate(-50%,-50%)' }, { transform: 'translate(-50%,-30%)' }, { transform: 'translate(-50%,-50%)' }], { duration: 300 }); sfx('knock', 0, 0.6); setTimeout(() => done?.(), 300); },
    snap() { up.classList.add('shut'); sfx('slap'); },
    reset() { els.forEach(b => b.classList.remove('down')); up.classList.remove('shut'); },
    destroy() { clearInterval(iv); },
  };
}

export function mount(root, ctx) {
  const F = createToy(root, { cls: 'tb', ctx, loadText: 'Acordando o tubarão…' });
  F.ctl.innerHTML = '<p class="ty-tip" id="tbTip" hidden></p><div class="row"><button class="btn line small tb-poke" id="tbPoke" hidden aria-pressed="false">⭐ Cutucar um dente</button><button class="btn gold small" id="tbStop" hidden>✋ Parar e passar a vez</button></div>';
  let V = null, G = null, me = -1, S = null, dead = false, rid = -1, lastId = 0, snapped = 0, thinkT = 0, pokeMode = false, turnKey = '';
  const st = {
    canPick: () => !!G?.can.pick || (pokeMode && !!G?.can.poke),
    nervous: () => (G ? Math.max(0, 1 - (G.left - 1) / (TEETH - 1)) : 0),
    // o que eu sei: 'bad' (morde), 'ok' (seguro)
    mark: i => { const K = G?.know; if (!K || G.used[i] >= 0) return null; return K.trap === i ? 'bad' : K.safe.includes(i) ? 'ok' : null; },
  };
  function useScene(sc) { S = sc; F.loaded(); rid = -1; lastId = 0; if (G) sync(true); }
  const flat = () => { if (!dead) useScene(scene2d(F.scene, st)); };
  if (hasWebGL()) loadThree().then(TH => { if (dead) return; try { useScene(scene3d(TH, F.scene, st)); } catch (err) { console.warn(err); flat(); } }).catch(flat);
  else flat();

  function sync(instant) {
    if (!S || !G) return;
    if (G.rid !== rid) { S.reset(instant || rid < 0); rid = G.rid; lastId = G.last?.id || 0; }
    const L = G.last;
    if (L && L.id > lastId) { lastId = L.id; if (!instant) S.press(L.i, false); }
    G.used.forEach((u, i) => { if (u >= 0) S.press(i, true); });
  }
  function thinker() {
    const on = G && G.phase === 'play' && G.turn !== me;
    if (!on) { clearInterval(thinkT); thinkT = 0; S?.think(-1); return; }
    if (thinkT) return;
    const jump = () => { if (!G) return; const f = G.used.map((u, i) => (u < 0 ? i : -1)).filter(i => i >= 0); S?.think(f.length ? f[(Math.random() * f.length) | 0] : -1); };
    jump(); thinkT = setInterval(jump, 380);
  }
  function tap(i) {
    if (!G || i < 0 || G.used[i] >= 0) return;
    if (pokeMode && G.can.poke) { pokeMode = false; paint(); ctx.act({ t: 'poke', i }); return; }
    if (G.can.pick) ctx.act({ t: 'pick', i });
  }
  F.stage.addEventListener('pointerup', e => { if (e.target.closest('.ty-ctl') || !S) return; tap(S.pick(e)); });
  F.stage.addEventListener('pointermove', e => { if (S && e.pointerType === 'mouse') S.hover(S.pick(e)); });
  F.q('tbPoke').onclick = () => { pokeMode = !pokeMode; sfx('pop'); paint(); };
  F.q('tbStop').onclick = () => { if (G?.can.stop) ctx.act({ t: 'stop' }); };

  function paint() {
    if (!G) return;
    if (!G.can.poke) pokeMode = false;
    const pk = F.q('tbPoke'), sp = F.q('tbStop'), tip = F.q('tbTip');
    pk.hidden = !G.can.poke; pk.setAttribute('aria-pressed', String(pokeMode)); pk.classList.toggle('on', pokeMode);
    sp.hidden = !G.can.stop;
    let t = '';
    if (pokeMode) t = 'Toque no dente que você quer testar com o dedo';
    else if (G.can.pick && G.pressed === 0) t = 'Toque num dente pra apertar' + (G.can.poke ? ' · ou gaste ⭐ pra cutucar um antes' : '');
    else if (G.can.pick) t = G.stars?.[me] >= STAR_CAP ? 'Mais um? (suas ⭐ já estão no máximo)' : 'Apertar mais um vale ⭐ — ou pare aqui';
    if (tip.textContent !== t) tip.textContent = t;
    tip.hidden = !t;
  }

  const hearts = s => (G.lives[s] > 0 ? '❤️'.repeat(G.lives[s]) + '🤍'.repeat(Math.max(0, G.maxLives - G.lives[s])) : '💀 fora');
  function update(v) {
    V = v; G = v.g;
    if (!G) return {};
    me = v.me.seat;
    F.update(v);
    const key = `${G.rid}:${G.turn}:${G.phase}`;
    if (key !== turnKey) { turnKey = key; pokeMode = false; }
    sync(false);
    thinker();
    F.cards(v, {
      info: s => `<span class="ty-lives">${hearts(s)}</span>${G.lives[s] > 0 ? ` <span class="tb-stars">${'⭐'.repeat(G.stars[s])}</span>` : ''}`,
      active: G.phase === 'play' ? G.turn : -1, deadline: G.deadline, out: s => G.lives[s] <= 0,
    });
    F.runFx(G.fx, e => {
      if (e.k === 'boom') { if (snapped !== G.last?.id) { snapped = G.last?.id; S?.snap(); } F.setExpr(e.s, 'shout', 2200); }
      else if (e.k === 'out') F.big(`${v.seats[e.s]?.name || '?'} saiu!`, '', 1600, 'small');
      else if (e.k === 'star' && e.s === me) { sfx('ding'); F.big('+⭐', 'coragem', 900, 'small'); }
      else if (e.k === 'poke') S?.poke(e.i, () => { if (e.s !== me || !G?.know) return; const bad = G.know.trap === e.i; F.big(bad ? 'Esse morde! 😬' : 'Esse é seguro 🙂', 'só você sabe', 1500, 'small'); sfx(bad ? 'ooh' : 'ding'); });
    });
    // a mordida também tem que aparecer pra quem chegou depois do efeito
    if (G.phase === 'boom' && G.last?.boom && snapped !== G.last.id && !G.fx.some(e => e.k === 'boom' && e.at > Date.now() - 4000)) { snapped = G.last.id; S?.snap(); }
    paint();
    F.msg(G.phase === 'boom' ? G.msg : G.can.pick || G.can.stop ? `Sua vez · sobram ${G.left} dentes${G.pressed ? ` · apertou ${G.pressed}` : ''}` : G.phase === 'play' ? G.msg : '');
    if (v.status === 'ended') {
      const order = G.ranking || [];
      F.over(v, {
        title: G.winner === me ? 'Você venceu!' : `${v.seats[G.winner]?.name || '?'} venceu!`,
        text: 'Ninguém mais sobrou pra apertar dente.', win: G.winner === me,
        rows: order.map((s, k) => ({ s, text: k === 0 ? `${G.lives[s]} ${G.lives[s] === 1 ? 'vida' : 'vidas'} sobrando` : '' })),
      });
    } else F.over(v, {});
    return { myTurn: !!(G.can.pick || G.can.stop) };
  }
  return {
    update,
    destroy() { dead = true; clearInterval(thinkT); S?.destroy(); F.destroy(); },
  };
}
