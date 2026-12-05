// Tela da Pescaria: laguinho de plástico em cima de uma toalha de piquenique, dois anéis de peixes
// girando em sentidos contrários e um patinho na ilha do meio. Cada peixe fica em pé, de boca pra
// cima, abrindo e fechando. Toque num peixe: o anzol (na sua cor) desce e, se a boca estiver
// aberta quando chegar, o peixe sobe pendurado. Sem WebGL, o mesmo lago visto de cima num canvas.
import { esc, clock } from './ui.js';
import { sfx } from './truco-view.js';
import { loadThree, hasWebGL } from './three.js';
import { createToy, threeStage, canvasTex, SEAT_COLORS } from './toyframe.js';
import { angleAt, mouthAt, SLOTS, GOLD_PTS } from '../lib/pescaria.js';

const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FISH_COLORS = ['#ff6b6b', '#4dabf7', '#69db7c', '#ffa94d', '#b197fc', '#f783ac'];
const GOLD = '#ffcf33';
const POND = 2.2; // raio do lago na cena 3D
const FLY_MS = 900, SPAWN_MS = 650;
const clamp01 = x => Math.max(0, Math.min(1, x));
const ease = x => 1 - (1 - x) * (1 - x);

// ---------- cena 3D ----------
function scene3d(TH, host, st) {
  const S = threeStage(TH, host, { fov: 40 });
  const { scene, cam } = S;
  scene.add(new TH.HemisphereLight(0xf4fbff, 0x4a5a3a, 0.72));
  const sun = new TH.DirectionalLight(0xffffff, 0.8); sun.position.set(3, 8, 4); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 22 });
  scene.add(sun);
  const fill = new TH.PointLight(0xffe2b0, 0.35, 14); fill.position.set(-4, 3, 3); scene.add(fill);

  // toalha xadrez
  const clothTex = canvasTex(TH, 256, 256, (c, w, h) => {
    c.fillStyle = '#fbf3e4'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(214,48,49,.55)';
    for (let k = 0; k < 8; k += 2) { c.fillRect(k * w / 8, 0, w / 8, h); c.fillRect(0, k * h / 8, w, h / 8); }
    c.fillStyle = 'rgba(160,20,30,.35)';
    for (let a = 0; a < 8; a += 2) for (let b = 0; b < 8; b += 2) c.fillRect(a * w / 8, b * h / 8, w / 8, h / 8);
  });
  clothTex.wrapS = clothTex.wrapT = TH.RepeatWrapping; clothTex.repeat.set(5, 5);
  const ground = new TH.Mesh(new TH.PlaneGeometry(30, 30), new TH.MeshStandardMaterial({ map: clothTex, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.42; ground.receiveShadow = true; scene.add(ground);

  // banheira de plástico do lago
  const plastic = new TH.MeshStandardMaterial({ color: 0x2ec4b6, roughness: 0.45 });
  const tub = new TH.Mesh(new TH.CylinderGeometry(POND + 0.22, POND + 0.3, 0.62, 64, 1, true), plastic);
  tub.position.y = -0.11; tub.castShadow = true; scene.add(tub);
  const inner = new TH.Mesh(new TH.CylinderGeometry(POND + 0.1, POND + 0.1, 0.6, 64, 1, true), new TH.MeshStandardMaterial({ color: 0x1b9e92, roughness: 0.6, side: TH.BackSide }));
  inner.position.y = -0.11; scene.add(inner);
  const rim = new TH.Mesh(new TH.TorusGeometry(POND + 0.16, 0.11, 12, 72), new TH.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.4 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.2; rim.castShadow = true; scene.add(rim);
  const floor = new TH.Mesh(new TH.CircleGeometry(POND + 0.12, 64), new TH.MeshStandardMaterial({ color: 0x0e5a7a, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.38; scene.add(floor);

  // anéis que giram debaixo d'água (dá pra ver o movimento pelas listras)
  const ringTex = canvasTex(TH, 512, 64, (c, w, h) => {
    c.fillStyle = '#7fd3e8'; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 24; k++) { c.fillStyle = k % 2 ? '#62c1da' : '#93dced'; c.fillRect(k * w / 24, 0, w / 24, h); }
  });
  const rings = st.rings().map((R, k) => {
    const g = new TH.RingGeometry((R.r - 0.15) * POND, (R.r + 0.15) * POND, 72, 1);
    const m = new TH.Mesh(g, new TH.MeshStandardMaterial({ map: ringTex, roughness: 0.7 }));
    m.rotation.x = -Math.PI / 2; m.position.y = -0.3 + k * 0.01; scene.add(m);
    return m;
  });
  // água
  const waterTex = canvasTex(TH, 256, 256, (c, w, h) => {
    const gr = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
    gr.addColorStop(0, '#5fd0f0'); gr.addColorStop(1, '#2a9fd0'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 2;
    for (let k = 0; k < 40; k++) { c.beginPath(); const x = Math.random() * w, y = Math.random() * h, r = 6 + Math.random() * 18; c.arc(x, y, r, Math.random() * 3, Math.random() * 3 + 1.4); c.stroke(); }
  });
  waterTex.center.set(0.5, 0.5);
  const water = new TH.Mesh(new TH.CircleGeometry(POND + 0.1, 64), new TH.MeshStandardMaterial({ map: waterTex, transparent: true, opacity: 0.62, roughness: 0.15, metalness: 0.1 }));
  water.rotation.x = -Math.PI / 2; water.position.y = 0; water.receiveShadow = true; scene.add(water);

  // ilha do meio com o patinho
  const island = new TH.Mesh(new TH.CylinderGeometry(0.34, 0.42, 0.62, 32), new TH.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.5 }));
  island.position.y = -0.12; island.castShadow = true; scene.add(island);
  const grass = new TH.Mesh(new TH.CylinderGeometry(0.35, 0.35, 0.06, 32), new TH.MeshStandardMaterial({ color: 0x51cf66, roughness: 0.8 }));
  grass.position.y = 0.2; scene.add(grass);
  const duck = new TH.Group();
  const yel = new TH.MeshStandardMaterial({ color: 0xffd43b, roughness: 0.5 });
  const dBody = new TH.Mesh(new TH.SphereGeometry(0.17, 20, 14), yel); dBody.scale.set(1, 0.8, 1.25); dBody.castShadow = true;
  const dHead = new TH.Mesh(new TH.SphereGeometry(0.11, 18, 12), yel); dHead.position.set(0, 0.16, 0.12);
  const dBeak = new TH.Mesh(new TH.ConeGeometry(0.045, 0.1, 10), new TH.MeshStandardMaterial({ color: 0xff8c1a })); dBeak.rotation.x = Math.PI / 2; dBeak.position.set(0, 0.15, 0.24);
  const dEyeM = new TH.MeshStandardMaterial({ color: 0x111111 });
  for (const sx of [-1, 1]) { const e = new TH.Mesh(new TH.SphereGeometry(0.02, 8, 6), dEyeM); e.position.set(sx * 0.07, 0.19, 0.2); duck.add(e); }
  const hat = new TH.Mesh(new TH.CylinderGeometry(0.06, 0.09, 0.08, 16), new TH.MeshStandardMaterial({ color: 0xe03131 })); hat.position.set(0, 0.27, 0.1);
  duck.add(dBody, dHead, dBeak, hat); duck.position.y = 0.34; scene.add(duck);

  // varinha de pescar do jogador (canto de baixo)
  const rod = new TH.Group();
  const rodLen = 2.6;
  const pole = new TH.Mesh(new TH.CylinderGeometry(0.018, 0.04, rodLen, 10), new TH.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.6 }));
  pole.position.y = rodLen / 2; rod.add(pole);
  const reel = new TH.Mesh(new TH.CylinderGeometry(0.09, 0.09, 0.07, 18), new TH.MeshStandardMaterial({ color: 0x343a40, metalness: 0.5, roughness: 0.4 }));
  reel.rotation.z = Math.PI / 2; reel.position.set(0.07, 0.45, 0); rod.add(reel);
  const grip = new TH.Mesh(new TH.CylinderGeometry(0.05, 0.05, 0.4, 12), new TH.MeshStandardMaterial({ color: 0x212529, roughness: 0.9 }));
  grip.position.y = 0.2; rod.add(grip);
  const tipMark = new TH.Object3D(); tipMark.position.y = rodLen; rod.add(tipMark);
  scene.add(rod);
  let rodAim = 0, rodKick = 0;

  // ---------- peixes ----------
  const OPEN = 0.62, LIP_Y = Math.cos(OPEN), LIP_R = Math.sin(OPEN);
  const geo = {
    body: new TH.SphereGeometry(1, 26, 18, 0, Math.PI * 2, OPEN, Math.PI - OPEN),
    lipF: new TH.SphereGeometry(1, 26, 8, 0, Math.PI, 0, OPEN),
    lipB: new TH.SphereGeometry(1, 26, 8, Math.PI, Math.PI, 0, OPEN),
    throat: new TH.CircleGeometry(LIP_R * 0.98, 24),
    ring: new TH.TorusGeometry(LIP_R * 0.5, 0.06, 8, 24),
    eye: new TH.SphereGeometry(0.2, 14, 10), pupil: new TH.SphereGeometry(0.1, 10, 8),
    tail: new TH.ConeGeometry(0.5, 0.8, 4), fin: new TH.ConeGeometry(0.25, 0.5, 4),
    hit: new TH.SphereGeometry(1.5, 10, 8),
  };
  const throatM = new TH.MeshStandardMaterial({ color: 0x6b0f1a, roughness: 0.9 });
  const ringM = new TH.MeshStandardMaterial({ color: 0xd9d9d9, metalness: 0.8, roughness: 0.25 });
  const eyeM = new TH.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }), pupM = new TH.MeshStandardMaterial({ color: 0x111111, roughness: 0.3 });
  const hitM = new TH.MeshBasicMaterial({ visible: false });
  const fishes = [];
  for (let f = 0; f < SLOTS; f++) {
    const mat = new TH.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const lipM = new TH.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const g = new TH.Group(), body = new TH.Group();
    const b = new TH.Mesh(geo.body, mat); b.castShadow = true;
    const th = new TH.Mesh(geo.throat, throatM); th.rotation.x = -Math.PI / 2; th.position.y = LIP_Y - 0.02;
    const ring = new TH.Mesh(geo.ring, ringM); ring.rotation.x = Math.PI / 2; ring.position.y = LIP_Y;
    const pf = new TH.Group(), pb = new TH.Group(); pf.position.y = pb.position.y = LIP_Y;
    const lf = new TH.Mesh(geo.lipF, lipM), lb = new TH.Mesh(geo.lipB, lipM);
    lf.position.y = lb.position.y = -LIP_Y; lf.castShadow = lb.castShadow = true;
    pf.add(lf); pb.add(lb);
    for (const sx of [-1, 1]) {
      const e = new TH.Mesh(geo.eye, eyeM); e.position.set(sx * 0.68, 0.42, 0.5); body.add(e);
      const p = new TH.Mesh(geo.pupil, pupM); p.position.set(sx * 0.8, 0.44, 0.6); body.add(p);
      const fin = new TH.Mesh(geo.fin, mat); fin.position.set(sx * 0.95, -0.15, 0); fin.rotation.z = sx * -1.2; fin.scale.set(1, 1, 0.35); body.add(fin);
    }
    const tail = new TH.Mesh(geo.tail, mat); tail.position.set(0, -0.35, -0.95); tail.rotation.x = -2.2; tail.scale.set(1, 1, 0.3); body.add(tail);
    const hit = new TH.Mesh(geo.hit, hitM); hit.userData.f = f;
    body.add(b, th, ring, pf, pb, hit);
    g.add(body);
    g.scale.set(0.25, 0.32, 0.25);
    scene.add(g);
    fishes.push({ g, body, mat, lipM, pf, pb, hit, gen: -1, kind: 'n', fly: null, spawn: 0, hover: false, seen: false, pos: new TH.Vector3() });
  }
  const hitList = fishes.map(x => x.hit);

  // ---------- anzóis ----------
  const hooks = new Map(); // key → { s, f, L, mine, mesh, line, state, t }
  const hookGeo = new TH.TorusGeometry(0.06, 0.014, 6, 14, Math.PI * 1.4), sinkGeo = new TH.SphereGeometry(0.045, 12, 8);
  function makeHook(s) {
    const g = new TH.Group();
    const col = new TH.Color(SEAT_COLORS[s % SEAT_COLORS.length]);
    const hk = new TH.Mesh(hookGeo, new TH.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.8, roughness: 0.3 })); hk.position.y = -0.05; hk.rotation.y = Math.PI / 2;
    const sk = new TH.Mesh(sinkGeo, new TH.MeshStandardMaterial({ color: col, roughness: 0.4 })); sk.position.y = 0.06;
    g.add(hk, sk); scene.add(g);
    const lg = new TH.BufferGeometry(); lg.setAttribute('position', new TH.BufferAttribute(new Float32Array(6), 3));
    const line = new TH.Line(lg, new TH.LineBasicMaterial({ color: col.clone().lerp(new TH.Color(0xffffff), 0.35) })); scene.add(line);
    return { mesh: g, line };
  }

  const tmp = new TH.Vector3(), tip = new TH.Vector3(), top = new TH.Vector3();
  function fishPos(f, t, out) {
    const d = st.fish()[f]; if (!d) return out.set(0, -5, 0);
    const R = st.rings()[d.r].r * POND, a = angleAt(d, st.t0(), t);
    return out.set(Math.cos(a) * R, 0, Math.sin(a) * R);
  }
  const mouthY = 0.1 + 0.32 * (LIP_Y + 0.06);

  let portrait = false;
  S.onSize = asp => {
    portrait = asp < 0.9;
    const k = asp < 1.3 ? 1.18 : 1;
    cam.fov = portrait ? 50 : 40; cam.updateProjectionMatrix();
    // em pé, a câmera sobe e olha mais de cima: o lago fica redondo e ocupa a tela
    const d = portrait ? Math.min(13, 2.75 / (Math.tan(25 * Math.PI / 180) * asp)) : 0;
    if (portrait) cam.position.set(0, d * 0.93, d * 0.36); else cam.position.set(0, 5.1 * k, 4.3 * k);
    cam.lookAt(0, -0.1, portrait ? 0.5 : 0.2);
    rod.position.set(portrait ? 1.2 : 2.3, -0.2, portrait ? 3.0 : 3.1);
  };

  S.loop((dt, T) => {
    const now = clock.now(), t0 = st.t0();
    waterTex.rotation = T * 0.02;
    rings.forEach((m, k) => { m.rotation.z = -st.rings()[k].w * (now - t0) / 1000; });
    duck.rotation.y = T * 0.6; duck.position.y = 0.34 + Math.sin(T * 2.4) * 0.015;
    const data = st.fish();
    fishes.forEach((F, f) => {
      const d = data[f];
      if (!d) { F.g.visible = false; return; }
      if (F.gen !== d.gen) {
        const wasSeen = F.gen >= 0;
        F.gen = d.gen; F.kind = d.kind;
        const c = d.kind === 'g' ? GOLD : FISH_COLORS[d.c % FISH_COLORS.length];
        F.mat.color.set(c); F.lipM.color.set(c).offsetHSL(0, 0, 0.08);
        F.mat.metalness = F.lipM.metalness = d.kind === 'g' ? 0.2 : 0;
        F.mat.roughness = F.lipM.roughness = d.kind === 'g' ? 0.25 : 0.4;
        F.spawn = wasSeen && d.by < 0 ? performance.now() : 0;
      }
      fishPos(f, now, F.pos);
      const m = mouthAt(d, t0, now);
      let y = 0.08 + Math.sin(T * 2.2 + f) * 0.025 + m * 0.05, sc = 1, vis = d.by < 0;
      if (F.spawn) { const p = clamp01((performance.now() - F.spawn) / SPAWN_MS); sc = ease(p); y -= (1 - p) * 0.4; if (p >= 1) F.spawn = 0; }
      if (F.fly) {
        const p = clamp01((performance.now() - F.fly.t) / FLY_MS);
        vis = p < 1;
        if (p >= 1) F.fly = null;
        else {
          const k = ease(p), lift = Math.min(1, p * 2.2);
          F.pos.copy(F.fly.from).lerp(F.fly.to, Math.max(0, (p - 0.3) / 0.7) ** 1.4);
          y = F.fly.from.y + lift * 0.9 + (F.pos.y - F.fly.from.y) + Math.sin(p * Math.PI) * 0.3;
          sc = 1 - k * 0.55;
          F.body.rotation.y += dt * 9;
        }
      } else F.body.rotation.y = 0;
      F.g.visible = vis;
      F.g.position.set(F.pos.x, y, F.pos.z);
      F.g.rotation.y = Math.PI / 2 - Math.atan2(F.pos.z, F.pos.x);
      F.g.scale.set(0.25 * sc, 0.32 * sc, 0.25 * sc).multiplyScalar(d.kind === 'g' ? 1.08 : 1);
      const open = (F.fly ? 0.2 : m) * 0.95;
      F.pf.rotation.x = open; F.pb.rotation.x = -open;
      const gold = d.kind === 'g' ? 0.22 + 0.14 * Math.sin(T * 6 + f) : 0, hov = F.hover && !F.fly ? 0.18 : 0;
      F.mat.emissive.setRGB(hov + gold, hov + gold * 0.7, hov); F.lipM.emissive.copy(F.mat.emissive);
    });
    // anzóis
    rod.updateMatrixWorld(true);
    tipMark.getWorldPosition(tip);
    for (const [key, h] of hooks) {
      const F = fishes[h.f];
      let pos;
      if (h.state === 'caught' && F.fly) { pos = tmp.copy(F.g.position); pos.y += 0.42; }
      else {
        const p = clamp01((now - (h.L - st.drop())) / st.drop());
        fishPos(h.f, Math.min(now, h.L), tmp);
        let yy = 2.6 - (2.6 - mouthY) * ease(p);
        if (h.state === 'miss' || h.state === 'gone') { const q = clamp01((performance.now() - h.t) / 450); yy = mouthY + q * 2.4; if (q >= 1) h.state = 'gone'; }
        else if (p >= 1) yy = mouthY + Math.sin(T * 20) * 0.01;
        pos = tmp.set(tmp.x, yy, tmp.z);
      }
      h.mesh.position.copy(pos);
      const from = h.mine ? tip : top.set(pos.x * 0.7, 4.5, pos.z * 0.7 - 0.6);
      const arr = h.line.geometry.attributes.position.array;
      arr[0] = from.x; arr[1] = from.y; arr[2] = from.z; arr[3] = pos.x; arr[4] = pos.y + 0.08; arr[5] = pos.z;
      h.line.geometry.attributes.position.needsUpdate = true;
      const stale = h.state === 'gone' || (h.state === 'drop' && now > h.L + 1500) || (h.state === 'caught' && !F.fly);
      if (stale) { scene.remove(h.mesh, h.line); h.line.geometry.dispose(); hooks.delete(key); }
    }
    // varinha mira no último anzol meu
    const mine = [...hooks.values()].filter(h => h.mine).pop();
    if (mine) { fishPos(mine.f, now, tmp); rodAim += (Math.atan2(tmp.x - rod.position.x, rod.position.z - tmp.z) - rodAim) * Math.min(1, dt * 8); }
    rodKick = Math.max(0, rodKick - dt * 3);
    rod.rotation.set(-0.62 - rodKick * 0.5, 0, 0); rod.rotation.order = 'YXZ'; rod.rotation.y = -rodAim;
  });

  // peixe debaixo do dedo: o mais perto na tela (dedo não precisa ser preciso)
  function pickAt(e) {
    const hitObj = S.pick(e, hitList);
    if (hitObj && st.fish()[hitObj.object.userData.f]?.by < 0) return hitObj.object.userData.f;
    const r = S.R.domElement.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = -1, bd = Math.max(38, Math.min(r.width, r.height) * 0.07);
    fishes.forEach((F, f) => {
      if (!F.g.visible || F.fly || st.fish()[f]?.by >= 0) return;
      const p = S.toScreen(tmp.copy(F.g.position).setY(0.25)), d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) { bd = d; best = f; }
    });
    return best;
  }

  return {
    pick: pickAt,
    hover(f) { fishes.forEach((F, k) => { F.hover = k === f; }); },
    hook(key, s, f, L, mine) {
      if (hooks.has(key)) return;
      const h = { s, f, L, mine, state: 'drop', t: 0, ...makeHook(s) };
      hooks.set(key, h);
      if (mine) rodKick = 1;
    },
    rekey(oldKey, newKey) { const h = hooks.get(oldKey); if (h) { hooks.delete(oldKey); hooks.set(newKey, h); } },
    has: key => hooks.has(key),
    findHook(s, f) { let k = null; for (const [key, h] of hooks) if (h.s === s && h.f === f && h.state === 'drop') k = key; return k; },
    caught(key, f, s) {
      const F = fishes[f], h = hooks.get(key);
      if (h) h.state = 'caught';
      const from = F.g.position.clone();
      const a = st.anchor(s); let to = from.clone().setY(2.5);
      if (a) {
        const r = S.R.domElement.getBoundingClientRect();
        const dir = new TH.Vector3((a.x - r.left) / r.width * 2 - 1, -((a.y - r.top) / r.height) * 2 + 1, 0.5).unproject(cam).sub(cam.position).normalize();
        to = cam.position.clone().add(dir.multiplyScalar(cam.position.distanceTo(from) * 0.6));
      }
      F.fly = { t: performance.now(), from, to };
      F.gen = st.fish()[f]?.gen ?? F.gen;
    },
    missed(key) { const h = hooks.get(key); if (h) { h.state = 'miss'; h.t = performance.now(); } },
    screen(f) {
      const F = fishes[f]; const p = S.toScreen(tmp.copy(F.g.position).setY(0.5));
      const r = S.R.domElement.getBoundingClientRect();
      return { x: p.x, y: p.y, w: r.width, h: r.height };
    },
    destroy() { S.destroy(); },
  };
}

// ---------- lago visto de cima (sem 3D) ----------
function scene2d(host, st) {
  const cv = document.createElement('canvas'); host.append(cv);
  const c = cv.getContext('2d');
  let W = 1, H = 1, cx = 0, cy = 0, PR = 1, dpr = 1, raf = 0, hoverF = -1;
  const hooks = new Map(), fly = new Map(), spawn = new Map(), gens = [];
  function size() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = host.clientWidth; H = host.clientHeight; cv.width = W * dpr; cv.height = H * dpr;
    cx = W / 2; cy = H * 0.52; PR = Math.min(W * 0.46, H * 0.36);
  }
  const ro = new ResizeObserver(size); ro.observe(host); size();
  function pos(f, t) {
    const d = st.fish()[f]; if (!d) return { x: -999, y: -999 };
    const R = st.rings()[d.r].r * PR, a = angleAt(d, st.t0(), t);
    return { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R * 0.92 };
  }
  const fr = () => PR * 0.11;
  function drawFish(x, y, d, m, s, f) {
    const r = fr() * s, col = d.kind === 'g' ? GOLD : FISH_COLORS[d.c % FISH_COLORS.length];
    const a = Math.atan2(y - cy, x - cx);
    c.save(); c.translate(x, y); c.rotate(a);
    c.fillStyle = col; c.beginPath(); c.moveTo(-r * 0.8, 0); c.lineTo(-r * 1.6, -r * 0.6); c.lineTo(-r * 1.6, r * 0.6); c.closePath(); c.fill();
    c.restore();
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col; c.fill();
    c.lineWidth = f === hoverF ? 4 : 2; c.strokeStyle = f === hoverF ? '#fff' : 'rgba(0,0,0,.25)'; c.stroke();
    if (d.kind === 'g') { c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r * 1.25, 0, Math.PI * 2); c.stroke(); }
    const ex = Math.cos(a) * r * 0.55, ey = Math.sin(a) * r * 0.55;
    for (const sd of [-1, 1]) { const px = x + ex - Math.sin(a) * sd * r * 0.55, py = y + ey + Math.cos(a) * sd * r * 0.55; c.fillStyle = '#fff'; c.beginPath(); c.arc(px, py, r * 0.22, 0, 7); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(px, py, r * 0.11, 0, 7); c.fill(); }
    if (m > 0.02) { c.fillStyle = '#6b0f1a'; c.beginPath(); c.arc(x, y, r * 0.62 * m, 0, 7); c.fill(); c.strokeStyle = '#ddd'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r * 0.3 * m, 0, 7); c.stroke(); }
  }
  function frame() {
    raf = requestAnimationFrame(frame);
    const now = clock.now(), t0 = st.t0(), pn = performance.now();
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    // lago
    c.fillStyle = '#2ec4b6'; c.beginPath(); c.ellipse(cx, cy + 8, PR * 1.12, PR * 1.04, 0, 0, 7); c.fill();
    const gr = c.createRadialGradient(cx, cy, 10, cx, cy, PR * 1.05); gr.addColorStop(0, '#5fd0f0'); gr.addColorStop(1, '#2a9fd0');
    c.fillStyle = gr; c.beginPath(); c.ellipse(cx, cy, PR * 1.05, PR * 0.97, 0, 0, 7); c.fill();
    c.strokeStyle = '#ffd23f'; c.lineWidth = 8; c.stroke();
    st.rings().forEach(R => { c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = PR * 0.28; c.beginPath(); c.ellipse(cx, cy, R.r * PR, R.r * PR * 0.92, 0, 0, 7); c.stroke(); });
    c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(cx, cy, PR * 0.16, 0, 7); c.fill();
    c.font = `${PR * 0.2}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🦆', cx, cy);
    st.fish().forEach((d, f) => {
      if (gens[f] !== d.gen) { if (gens[f] !== undefined && d.by < 0) spawn.set(f, pn); gens[f] = d.gen; }
      const fl = fly.get(f);
      if (fl) {
        const p = clamp01((pn - fl.t) / FLY_MS);
        if (p >= 1) { fly.delete(f); return; }
        const x = fl.x + (fl.tx - fl.x) * ease(p), y = fl.y + (fl.ty - fl.y) * ease(p) - Math.sin(p * Math.PI) * 60;
        drawFish(x, y, fl.d, 0.2, 1 - p * 0.6, -1); return;
      }
      if (d.by >= 0) return;
      const sp = spawn.get(f); let s = 1; if (sp) { s = ease(clamp01((pn - sp) / SPAWN_MS)); if (s >= 1) spawn.delete(f); }
      const p = pos(f, now); drawFish(p.x, p.y, d, mouthAt(d, t0, now), s, f);
    });
    for (const [key, h] of hooks) {
      const p = pos(h.f, Math.min(now, h.L));
      let q = clamp01((now - (h.L - st.drop())) / st.drop());
      if (h.state === 'miss') q = 1 - clamp01((pn - h.t) / 450);
      const from = h.mine ? { x: W * 0.82, y: H + 10 } : { x: p.x + (p.x - cx) * 0.6, y: -10 };
      const hx = from.x + (p.x - from.x) * ease(q), hy = from.y + (p.y - from.y) * ease(q);
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(from.x, from.y); c.lineTo(hx, hy); c.stroke();
      c.fillStyle = SEAT_COLORS[h.s % SEAT_COLORS.length]; c.beginPath(); c.arc(hx, hy, 6 + (1 - q) * 6, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
      if ((h.state === 'miss' && q <= 0) || (h.state === 'drop' && now > h.L + 1500) || h.state === 'caught') hooks.delete(key);
    }
  }
  raf = requestAnimationFrame(frame);
  function pick(e) {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, now = clock.now();
    let best = -1, bd = Math.max(36, fr() * 1.8);
    st.fish().forEach((d, f) => { if (d.by >= 0) return; const p = pos(f, now), dd = Math.hypot(p.x - x, p.y - y); if (dd < bd) { bd = dd; best = f; } });
    return best;
  }
  return {
    pick, hover(f) { hoverF = f; },
    hook(key, s, f, L, mine) { if (!hooks.has(key)) hooks.set(key, { s, f, L, mine, state: 'drop', t: 0 }); },
    rekey(a, b) { const h = hooks.get(a); if (h) { hooks.delete(a); hooks.set(b, h); } },
    has: key => hooks.has(key),
    findHook(s, f) { let k = null; for (const [key, h] of hooks) if (h.s === s && h.f === f && h.state === 'drop') k = key; return k; },
    caught(key, f, s) {
      const h = hooks.get(key); if (h) h.state = 'caught';
      const p = pos(f, clock.now()), a = st.anchor(s), r = cv.getBoundingClientRect();
      fly.set(f, { t: performance.now(), x: p.x, y: p.y, tx: a ? a.x - r.left : p.x, ty: a ? a.y - r.top : -40, d: { ...st.fish()[f] } });
      gens[f] = st.fish()[f]?.gen;
    },
    missed(key) { const h = hooks.get(key); if (h) { h.state = 'miss'; h.t = performance.now(); } },
    screen(f) { const p = pos(f, clock.now()); return { x: p.x, y: p.y - fr() * 1.4, w: W, h: H }; },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); cv.remove(); },
  };
}

export function mount(root, ctx) {
  const F = createToy(root, { cls: 'pe', ctx, loadText: 'Enchendo o laguinho…' });
  F.ctl.innerHTML = '<p class="ty-tip" id="peTip"></p>';
  let V = null, G = null, me = -1, S = null, dead = false, countFor = 0, pk = 0, horn = false;
  const local = new Map(); // anzóis que eu lancei e o anfitrião ainda não confirmou
  const st = {
    fish: () => G?.fish || [], rings: () => G?.rings || [{ r: 0.76, w: 0 }, { r: 0.42, w: 0 }], t0: () => G?.t0 || 0, drop: () => G?.drop || 380,
    anchor: s => F.anchor(s),
  };
  function useScene(sc) { S = sc; F.loaded(); if (G) syncHooks(); }
  const flat = () => { if (!dead) useScene(scene2d(F.scene, st)); };
  if (hasWebGL()) loadThree().then(TH => { if (dead) return; try { useScene(scene3d(TH, F.scene, st)); } catch (err) { console.warn(err); flat(); } }).catch(flat);
  else flat();

  function syncHooks() {
    if (!S || !G) return;
    for (const h of G.hooks) {
      const key = 'h' + h.id;
      if (S.has(key)) continue;
      if (h.s === me) {
        // casa com o anzol que eu já tinha desenhado
        const lk = [...local.entries()].find(([, x]) => x.f === h.f);
        if (lk) { S.rekey(lk[0], key); local.delete(lk[0]); continue; }
      }
      S.hook(key, h.s, h.f, h.L, h.s === me);
      if (h.s !== me) sfx('flick', 0, 0.25);
    }
    for (const [k, x] of local) if (clock.now() > x.L + 1500) local.delete(k);
  }

  const busy = () => G && (clock.now() < (G.cd || 0) - 60 || local.size > 0 || G.hooks.some(h => h.s === me));
  function tryCast(f) {
    if (!G?.can.cast || f < 0 || busy()) return;
    if (G.fish[f]?.by >= 0) return;
    const at = Math.round(clock.now()), key = 'p' + ++pk;
    local.set(key, { f, L: at + st.drop() });
    S?.hook(key, me, f, at + st.drop(), true);
    sfx('flick', 0, 0.5); sfx('drop', 0.36, 0.35);
    ctx.act({ t: 'cast', f, at });
    refresh();
  }

  function pop(f, text, cls) {
    if (!S) return;
    const p = S.screen(f);
    const el = document.createElement('div');
    el.className = 'pe-pop ' + (cls || '');
    el.textContent = text;
    el.style.left = Math.max(30, Math.min(p.w - 30, p.x)) + 'px'; el.style.top = Math.max(40, p.y) + 'px';
    F.stage.append(el);
    setTimeout(() => el.remove(), 1200);
  }

  F.stage.addEventListener('pointerdown', e => {
    if (e.target.closest('button') || e.target.closest('.ty-ctl') || !S) return;
    tryCast(S.pick(e));
  });
  F.stage.addEventListener('pointermove', e => { if (S && e.pointerType === 'mouse') { const f = S.pick(e); S.hover(G?.can.cast ? f : -1); F.stage.style.cursor = f >= 0 && G?.can.cast ? 'pointer' : ''; } });

  const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  function refresh() {
    if (!G) return;
    const now = clock.now();
    let m = '';
    if (G.phase === 'ready') m = 'Preparem as varas…';
    else if (G.phase === 'play') m = now < G.endAt ? `⏱ ${fmt(G.endAt - now)}` : 'Recolhendo as linhas…';
    else m = G.msg;
    F.msg(m);
    F.q('tyMsg').classList.toggle('hurry', G.phase === 'play' && G.endAt - now < 10000 && now < G.endAt);
    if (G.phase === 'play' && now >= G.endAt && !horn) { horn = true; sfx('horn', 0, 0.6); }
    const tip = me < 0 ? '' : G.phase === 'ready' ? 'Toque nos peixes quando a boca estiver abrindo' : G.phase !== 'play' || now >= G.endAt ? '' : busy() ? 'Puxando a linha…' : 'Toque num peixe com a boca abrindo! Dourado vale 3';
    const tEl = F.q('peTip'); if (tEl.textContent !== tip) tEl.textContent = tip;
    tEl.hidden = !tip; tEl.classList.toggle('wait', busy());
  }
  const iv = setInterval(refresh, 200);

  function update(v) {
    V = v; G = v.g;
    if (!G) return {};
    me = v.me.seat;
    F.update(v);
    if (G.phase !== 'play') horn = false;
    // contagem 3, 2, 1
    if (G.phase === 'ready' && countFor !== G.t0) {
      countFor = G.t0;
      for (const k of [3, 2, 1]) { const at = clock.toLocal(G.t0 - k * 1000) - Date.now(); if (at > -300) F.later(() => { F.big(String(k), '', 900, 'small'); sfx('ding', 0, 0.4); }, at); }
    }
    syncHooks();
    F.cards(v, { info: s => `<span class="pe-score">🐟 ${G.fishN[s]}${G.gold[s] ? ` · ✨${G.gold[s]}` : ''} · <b>${G.pts[s]}</b> pts</span>` });
    F.runFx(G.fx, e => {
      if (e.k === 'catch') {
        const key = S?.findHook(e.s, e.f) || '';
        S?.caught(key, e.f, e.s);
        const mine = e.s === me;
        pop(e.f, `+${e.v}${e.kind === 'g' ? ' ✨' : ''}`, (mine ? 'me' : '') + (e.kind === 'g' ? ' gold' : ''));
        if (mine) { sfx('pop', 0, 0.8); if (e.kind === 'g') sfx('coins', 0.1, 0.7); else sfx('ding', 0.1, 0.3); F.setExpr(e.s, 'smug', 1100); }
        else sfx('pop', 0, 0.25);
      } else if (e.k === 'miss') {
        const key = S?.findHook(e.s, e.f); if (key) S.missed(key);
        if (e.s === me) { pop(e.f, 'Escapou!', 'miss'); sfx('drop', 0, 0.4); }
      } else if (e.k === 'count') { /* a contagem já sai pelo t0 */ }
    });
    refresh();
    if (v.status === 'ended') {
      const order = G.ranking || [];
      F.over(v, {
        title: G.draw ? 'Empate na pescaria!' : G.winner === me ? 'Você pescou mais!' : `${v.seats[G.winner]?.name || '?'} pescou mais!`,
        text: `Peixe comum vale 1 ponto, dourado vale ${GOLD_PTS}.`, win: G.winner === me,
        rows: order.map(s => ({ s, text: `${G.pts[s]} pts · ${G.fishN[s]} 🐟${G.gold[s] ? ` · ${G.gold[s]} ✨` : ''}` })),
      });
    } else F.over(v, {});
    return { myTurn: G.phase === 'play' && me >= 0 };
  }
  return {
    update,
    destroy() { dead = true; clearInterval(iv); S?.destroy(); F.destroy(); },
  };
}
