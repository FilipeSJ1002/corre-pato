// Tela da Sinuca 3D: mesa de bar debaixo de um lustre, bolas numeradas que giram de verdade (o giro
// vem da física), taco, linha de mira com bola fantasma, efeito (onde o taco pega na branca) e força
// puxando o taco. Cada aparelho recalcula a tacada que o anfitrião mandou, quadro a quadro.
// Sem WebGL, a mesma mesa aparece vista de cima, desenhada em 2D, com os mesmos controles.
import { esc, clock } from './ui.js';
import { sfx } from './truco-view.js';
import { toon } from './toons.js';
import { lookOf, voiceOf } from '../lib/cast.js';
import { createTalk, createThrows } from './fun.js';
import { loadThree, hasWebGL } from './three.js';
import * as B from '../lib/bilhar.js';
import { VMAX, groupOf, GROUP, lines } from '../lib/sinuca.js';

const { R, HL, HW, POCKETS, HEAD_X } = B;
const BASE = { 1: '#f3c419', 2: '#1d4fbf', 3: '#d42a1f', 4: '#5b2a90', 5: '#f06c10', 6: '#14814a', 7: '#7c1d22', 8: '#141414' };
export const ballColor = n => (n === 0 ? '#f7f3e8' : BASE[n > 8 ? n - 8 : n]);
const powerToV = p => 0.25 + (VMAX - 0.25) * p * p;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DEBUG = /[?&]debug/.test(location.search);

// ---------- texturas desenhadas na hora ----------
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function ballCanvas(n) {
  return canvas(256, 128, (g, w, h) => {
    const col = ballColor(n), stripe = n > 8;
    g.fillStyle = stripe || n === 0 ? '#f7f3e8' : col; g.fillRect(0, 0, w, h);
    if (stripe) { g.fillStyle = col; g.fillRect(0, h * 0.27, w, h * 0.46); }
    if (n === 0) { // branca com pintinhas vermelhas: dá pra ver o efeito girando
      g.fillStyle = '#d42a1f';
      for (const [u, v] of [[0, 0.5], [0.25, 0.5], [0.5, 0.5], [0.75, 0.5]]) { g.beginPath(); g.arc(u * w, v * h, 5, 0, 7); g.fill(); g.beginPath(); g.arc(u * w + w, v * h, 5, 0, 7); g.fill(); }
      g.fillRect(0, 0, w, 5); g.fillRect(0, h - 5, w, 5);
      return;
    }
    for (const u of [0.25, 0.75]) {
      g.fillStyle = '#f7f3e8'; g.beginPath(); g.ellipse(u * w, h / 2, 19, 19, 0, 0, 7); g.fill();
      g.fillStyle = '#141414'; g.font = `800 ${n > 9 ? 22 : 26}px Outfit, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(n), u * w, h / 2 + 1);
      if (n === 6 || n === 9) g.fillRect(u * w - 6, h / 2 + 12, 12, 2);
    }
  });
}
function clothCanvas() {
  const PX = 420; // pixels por metro
  const WD = HL * 2 + 0.36, HT = HW * 2 + 0.36;
  return canvas(Math.round(WD * PX), Math.round(HT * PX), (g, w, h) => {
    const X = x => (x + WD / 2) * PX, Y = y => (HT / 2 - y) * PX;
    g.fillStyle = '#156443'; g.fillRect(0, 0, w, h);
    const gr = g.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.6);
    gr.addColorStop(0, '#ffffff10'); gr.addColorStop(1, '#00000038');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 14000; k++) { g.fillStyle = Math.random() < 0.5 ? '#ffffff07' : '#00000010'; g.fillRect(Math.random() * w, Math.random() * h, 2, 1); }
    // linha de saída e marca do triângulo
    g.strokeStyle = '#ffffff2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(HEAD_X), Y(HW)); g.lineTo(X(HEAD_X), Y(-HW)); g.stroke();
    g.fillStyle = '#ffffff55'; g.beginPath(); g.arc(X(B.FOOT[0]), Y(0), 4, 0, 7); g.fill();
    g.beginPath(); g.arc(X(HEAD_X), Y(0), 3, 0, 7); g.fill();
    g.font = '700 26px Limelight, serif'; g.fillStyle = '#ffffff12'; g.textAlign = 'center';
    g.fillText('CORRE, PATO!', X(-HL / 2 - 0.12), Y(0) + 9);
    // bocas das caçapas
    for (const pk of POCKETS) {
      const [cx, cy] = pocketHole(pk);
      g.fillStyle = '#050505'; g.beginPath(); g.arc(X(cx), Y(cy), (pk.kind === 'c' ? 0.062 : 0.064) * PX, 0, 7); g.fill();
    }
  });
}
// centro do buraco da caçapa (um pouco pra fora da quina)
const pocketHole = pk => (pk.kind === 'c' ? [Math.sign(pk.x) * (HL + 0.03), Math.sign(pk.y) * (HW + 0.03)] : [0, Math.sign(pk.y) * (HW + 0.045)]);
function woodCanvas() {
  return canvas(512, 64, (g, w, h) => {
    g.fillStyle = '#5a2e14'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 90; k++) { g.strokeStyle = Math.random() < 0.5 ? '#3d1d0a55' : '#7a42204d'; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); g.bezierCurveTo(w / 3, y + Math.random() * 8 - 4, (2 * w) / 3, y + Math.random() * 8 - 4, w, y + Math.random() * 6 - 3); g.stroke(); }
  });
}

// ---------- cena 3D ----------
function scene3d(TH, stage) {
  const Rr = new TH.WebGLRenderer({ antialias: true });
  Rr.setPixelRatio(Math.min(devicePixelRatio, 2));
  Rr.shadowMap.enabled = true; Rr.shadowMap.type = TH.PCFSoftShadowMap;
  stage.prepend(Rr.domElement);
  const scene = new TH.Scene();
  scene.background = new TH.Color(0x0e0b0a);
  scene.fog = new TH.Fog(0x0e0b0a, 2.6, 6.5);
  const cam = new TH.PerspectiveCamera(50, 1, 0.02, 40);
  const keep = [];
  const tex = c => { const t = new TH.CanvasTexture(c); t.anisotropy = Math.min(8, Rr.capabilities.getMaxAnisotropy()); keep.push(t); return t; };
  const W2 = (x, y) => [x, -y]; // mesa (x, y) → mundo (X, Z)

  // luz: lustre em cima da mesa
  scene.add(new TH.HemisphereLight(0xffe7c4, 0x1a120c, 0.5));
  const lamp = new TH.DirectionalLight(0xfff1d6, 0.9);
  lamp.position.set(0.25, 3.2, 0.35); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 1024);
  Object.assign(lamp.shadow.camera, { left: -1.4, right: 1.4, top: 0.9, bottom: -0.9, near: 1, far: 5 });
  lamp.shadow.bias = -0.0004;
  scene.add(lamp);
  const fill = new TH.PointLight(0xffd59a, 0.55, 4.5); fill.position.set(0, 1.1, 0); scene.add(fill);
  const lamps = new TH.Group(); scene.add(lamps);
  for (const x of [-0.7, 0.7]) {
    const shade = new TH.Mesh(new TH.CylinderGeometry(0.12, 0.3, 0.2, 24, 1, true), new TH.MeshStandardMaterial({ color: 0x1f5a3a, roughness: 0.6, side: TH.DoubleSide }));
    shade.position.set(x, 1.15, 0); lamps.add(shade);
    const bulb = new TH.Mesh(new TH.CircleGeometry(0.28, 24), new TH.MeshBasicMaterial({ color: 0xfff3d6 }));
    bulb.rotation.x = Math.PI / 2; bulb.position.set(x, 1.06, 0); lamps.add(bulb);
  }
  const rod = new TH.Mesh(new TH.BoxGeometry(1.6, 0.02, 0.02), new TH.MeshStandardMaterial({ color: 0x8a6a3a, metalness: 0.7, roughness: 0.3 }));
  rod.position.set(0, 1.26, 0); lamps.add(rod);

  // pano
  const WD = HL * 2 + 0.36, HT = HW * 2 + 0.36;
  const cloth = new TH.Mesh(new TH.PlaneGeometry(WD, HT), new TH.MeshStandardMaterial({ map: tex(clothCanvas()), roughness: 0.95 }));
  cloth.rotation.x = -Math.PI / 2; cloth.receiveShadow = true; scene.add(cloth);
  // tabelas (borracha) e quinas das caçapas
  const cushMat = new TH.MeshStandardMaterial({ color: 0x0f5034, roughness: 0.9 });
  const CH = 0.04, CD = 0.05;
  B.TABLE.segs.forEach(([ax, ay, bx, by]) => {
    const len = Math.hypot(bx - ax, by - ay);
    const m = new TH.Mesh(new TH.BoxGeometry(len, CH, CD), cushMat);
    const mx = (ax + bx) / 2, my = (ay + by) / 2;
    // normal pra fora da mesa: afasta o bloco meia espessura
    let nx = -(by - ay) / len, ny = (bx - ax) / len;
    if (nx * mx + ny * my < 0) { nx = -nx; ny = -ny; }
    const [X, Z] = W2(mx + nx * CD / 2, my + ny * CD / 2);
    m.position.set(X, CH / 2, Z); m.rotation.y = Math.atan2(by - ay, bx - ax);
    m.castShadow = true; m.receiveShadow = true; scene.add(m);
  });
  // madeira em volta, com os diamantes
  const wood = tex(woodCanvas());
  const woodMat = new TH.MeshStandardMaterial({ map: wood, roughness: 0.45, metalness: 0.05 });
  const RW = 0.13, RH = 0.05, IN = 0.05; // largura, altura, começa onde a borracha acaba
  const rails = [[0, HW + IN + RW / 2, HL * 2 + 2 * (IN + RW), RW], [0, -HW - IN - RW / 2, HL * 2 + 2 * (IN + RW), RW], [HL + IN + RW / 2, 0, RW, HW * 2 + 2 * IN], [-HL - IN - RW / 2, 0, RW, HW * 2 + 2 * IN]];
  for (const [x, y, w, d] of rails) {
    const m = new TH.Mesh(new TH.BoxGeometry(w, RH, d), woodMat);
    const [X, Z] = W2(x, y); m.position.set(X, RH / 2 - 0.004, Z); m.castShadow = true; m.receiveShadow = true; scene.add(m);
  }
  const body = new TH.Mesh(new TH.BoxGeometry(HL * 2 + 0.36, 0.2, HW * 2 + 0.36), new TH.MeshStandardMaterial({ color: 0x3a1c0c, roughness: 0.6 }));
  body.position.set(0, -0.105, 0); scene.add(body);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const leg = new TH.Mesh(new TH.BoxGeometry(0.14, 0.7, 0.14), body.material); leg.position.set(x * (HL - 0.05), -0.55, z * (HW - 0.05)); scene.add(leg);
  }
  const floor = new TH.Mesh(new TH.PlaneGeometry(14, 14), new TH.MeshStandardMaterial({ color: 0x120d0a, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.9; floor.receiveShadow = true; scene.add(floor);
  const pearl = new TH.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.3 });
  const dia = new TH.CircleGeometry(0.008, 12);
  for (let k = 1; k < 8; k++) {
    if (k === 4) continue;
    for (const s of [1, -1]) { const d = new TH.Mesh(dia, pearl); const [X, Z] = W2(-HL + (k * HL) / 4, s * (HW + IN + RW / 2)); d.rotation.x = -Math.PI / 2; d.position.set(X, RH - 0.003, Z); scene.add(d); }
  }
  for (let k = 1; k < 4; k++) for (const s of [1, -1]) { const d = new TH.Mesh(dia, pearl); const [X, Z] = W2(s * (HL + IN + RW / 2), -HW + (k * HW) / 2); d.rotation.x = -Math.PI / 2; d.position.set(X, RH - 0.003, Z); scene.add(d); }
  // bocas: buraco preto em cima da madeira e aro de metal
  const holeMat = new TH.MeshBasicMaterial({ color: 0x030303 });
  const rimMat = new TH.MeshStandardMaterial({ color: 0x9a8a6a, metalness: 0.8, roughness: 0.35 });
  for (const pk of POCKETS) {
    const [hx, hy] = pocketHole(pk), r = pk.kind === 'c' ? 0.064 : 0.066;
    const [X, Z] = W2(hx, hy);
    const hole = new TH.Mesh(new TH.CylinderGeometry(r, r, 0.012, 28), holeMat); hole.position.set(X, RH - 0.002, Z); scene.add(hole);
    const ring = new TH.Mesh(new TH.TorusGeometry(r + 0.004, 0.006, 8, 28), rimMat); ring.rotation.x = Math.PI / 2; ring.position.set(X, RH + 0.002, Z); scene.add(ring);
  }

  // bolas
  const geo = new TH.SphereGeometry(R, 32, 20);
  const meshes = new Map();
  const ballMesh = n => {
    let m = meshes.get(n);
    if (m) return m;
    m = new TH.Mesh(geo, new TH.MeshStandardMaterial({ map: tex(ballCanvas(n)), roughness: 0.16, metalness: 0.02 }));
    m.castShadow = true; m.receiveShadow = true;
    m.quaternion.setFromEuler(new TH.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6));
    scene.add(m); meshes.set(n, m); return m;
  };
  for (let n = 0; n <= 15; n++) ballMesh(n).visible = false;

  // taco: ponta pra +Y (local), corpo pra trás
  const cue = new TH.Group();
  const part = (r1, r2, len, y, color, rough = 0.5) => {
    const m = new TH.Mesh(new TH.CylinderGeometry(r1, r2, len, 16), new TH.MeshStandardMaterial({ color, roughness: rough }));
    m.position.y = y; m.castShadow = true; cue.add(m); return m;
  };
  part(0.0062, 0.0064, 0.008, -0.004, 0x2a5bd7, 0.9); // giz na ponta
  part(0.0064, 0.0066, 0.025, -0.0205, 0xf4f1e6, 0.4);
  part(0.0066, 0.0105, 0.78, -0.423, 0xe8cf9a, 0.45);
  part(0.0105, 0.0145, 0.55, -1.088, 0x3b1a0a, 0.35);
  part(0.0145, 0.0148, 0.06, -1.393, 0x111111, 0.6);
  scene.add(cue); cue.visible = false;

  // guia de mira
  const lineMat = new TH.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 });
  const mkLine = mat => { const g = new TH.BufferGeometry(); g.setAttribute('position', new TH.BufferAttribute(new Float32Array(6), 3)); const l = new TH.Line(g, mat); l.frustumCulled = false; scene.add(l); return l; };
  const lAim = mkLine(lineMat), lObj = mkLine(new TH.LineBasicMaterial({ color: 0xffd35c, transparent: true, opacity: 0.9 })), lTan = mkLine(new TH.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }));
  const ghost = new TH.Mesh(new TH.SphereGeometry(R, 20, 14), new TH.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.45 }));
  scene.add(ghost);
  const setLine = (l, x1, y1, x2, y2, h = R) => { const a = l.geometry.attributes.position.array; a[0] = x1; a[1] = h; a[2] = -y1; a[3] = x2; a[4] = h; a[5] = -y2; l.geometry.attributes.position.needsUpdate = true; l.visible = true; };
  // linha da cozinha (bola na mão na saída)
  const kitchen = new TH.Mesh(new TH.PlaneGeometry(HEAD_X + HL, HW * 2), new TH.MeshBasicMaterial({ color: 0xffd35c, transparent: true, opacity: 0.08, depthWrite: false }));
  kitchen.rotation.x = -Math.PI / 2; kitchen.position.set((-HL + HEAD_X) / 2, 0.0015, 0); scene.add(kitchen);
  const handRing = new TH.Mesh(new TH.RingGeometry(R * 1.25, R * 1.6, 32), new TH.MeshBasicMaterial({ color: 0xffd35c, transparent: true, opacity: 0.8, depthWrite: false }));
  handRing.rotation.x = -Math.PI / 2; scene.add(handRing);

  // câmera
  const camPos = new TH.Vector3(-2.2, 1.6, 0), camLook = new TH.Vector3(0, 0, 0), wantPos = new TH.Vector3(), wantLook = new TH.Vector3(), wantUp = new TH.Vector3(0, 1, 0);
  let first = true, aspect = 1;
  function size() {
    const r = stage.getBoundingClientRect(); if (!r.width) return;
    Rr.setSize(r.width, r.height, false); aspect = r.width / r.height; cam.aspect = aspect; cam.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(size); ro.observe(stage); size();
  const qd = new TH.Quaternion(), ax = new TH.Vector3();
  const v3 = new TH.Vector3(), ray = new TH.Raycaster(), ndc = new TH.Vector2(), plane = new TH.Plane(new TH.Vector3(0, 1, 0), -R);

  return {
    render(fs) {
      // bolas
      const seen = new Set();
      for (const b of fs.balls) {
        const m = ballMesh(b.n); seen.add(b.n);
        if (!b.on && !b.drop) { m.visible = false; continue; }
        m.visible = true;
        if (b.drop) { const u = b.drop.u; m.position.set(b.drop.x, R - u * 0.09, -b.drop.y); m.scale.setScalar(1 - u * 0.15); }
        else { m.position.set(b.x, R, -b.y); m.scale.setScalar(1); }
        const wx = b.wx || 0, wy = b.wy || 0, wz = b.wz || 0, w = Math.sqrt(wx * wx + wy * wy + wz * wz);
        if (w > 0.01 && fs.dt > 0) { ax.set(wx / w, wz / w, -wy / w); qd.setFromAxisAngle(ax, w * fs.dt); m.quaternion.premultiply(qd); }
      }
      for (const [n, m] of meshes) if (!seen.has(n)) m.visible = false;
      // taco
      const A = fs.aim;
      if (A && A.show) {
        cue.visible = true;
        const dx = Math.cos(A.ang), dy = Math.sin(A.ang), el = 0.1 + (A.b < 0 ? -A.b * 0.12 : 0);
        const tip = new TH.Vector3(dx * Math.cos(el), -Math.sin(el), -dy * Math.cos(el));
        cue.quaternion.setFromUnitVectors(new TH.Vector3(0, 1, 0), tip);
        const gap = 0.012 + A.pull * 0.32 + (A.stroke || 0);
        const rx = dy, rz = dx; // lado direito da mira, no mundo
        cue.position.set(A.x + rx * A.a * R - tip.x * (R + gap), R + A.b * R - tip.y * (R + gap), -A.y + rz * A.a * R - tip.z * (R + gap));
      } else cue.visible = false;
      // guia
      const Gd = fs.guide;
      if (Gd) {
        setLine(lAim, Gd.x0, Gd.y0, Gd.x1, Gd.y1);
        ghost.visible = !!Gd.ball; ghost.position.set(Gd.x1, R, -Gd.y1);
        ghost.material.color.set(Gd.ball && !Gd.legal ? 0xff5a4a : 0xffffff);
        if (Gd.ball) {
          const bx = Gd.x1 + Gd.nx * 2 * R, by = Gd.y1 + Gd.ny * 2 * R;
          setLine(lObj, bx, by, bx + Gd.nx * Gd.lo, by + Gd.ny * Gd.lo);
          setLine(lTan, Gd.x1, Gd.y1, Gd.x1 + Gd.tx * Gd.lt, Gd.y1 + Gd.ty * Gd.lt);
        } else { lObj.visible = false; lTan.visible = false; }
      } else { lAim.visible = lObj.visible = lTan.visible = ghost.visible = false; }
      kitchen.visible = !!fs.kitchen;
      handRing.visible = !!fs.hand;
      if (fs.hand) { handRing.position.set(fs.hand[0], 0.002, -fs.hand[1]); handRing.material.opacity = 0.5 + 0.3 * Math.sin(performance.now() / 180); }
      // câmera
      const C = fs.cam;
      if (C.mode === 'top') {
        const fov = cam.fov * Math.PI / 360, port = aspect < 0.95;
        const ex = HL + 0.24, ey = HW + 0.24;
        const h = port ? Math.max(ey / (Math.tan(fov) * aspect), ex / Math.tan(fov)) : Math.max(ey / Math.tan(fov), ex / (Math.tan(fov) * aspect));
        wantPos.set(0, h, 0.0001); wantLook.set(0, 0, 0); wantUp.set(port ? 1 : 0, 0, port ? 0 : -1);
      } else {
        const dx = Math.cos(C.ang), dy = Math.sin(C.ang);
        const back = C.mode === 'watch' ? 1.05 : C.zoom, up = C.mode === 'watch' ? 1.05 : 0.12 + C.zoom * 0.28;
        wantPos.set(C.x - dx * back, up, -(C.y - dy * back));
        const ahead = C.mode === 'watch' ? 0.7 : 0.45;
        wantLook.set(C.x + dx * ahead, 0, -(C.y + dy * ahead));
        wantUp.set(0, 1, 0);
      }
      cam.fov = aspect < 0.95 ? 62 : 48; cam.updateProjectionMatrix();
      const k = first || RM ? 1 : 1 - Math.exp(-fs.dt * 5.5);
      first = false;
      camPos.lerp(wantPos, k); camLook.lerp(wantLook, k); cam.up.lerp(wantUp, k).normalize();
      cam.position.copy(camPos); cam.lookAt(camLook);
      lamps.visible = camPos.y < 0.95; // de cima o lustre tapa a mesa
      Rr.render(scene, cam);
    },
    toTable(cx, cy) {
      const r = stage.getBoundingClientRect();
      ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, cam);
      const hit = ray.ray.intersectPlane(plane, v3);
      return hit ? [hit.x, -hit.z] : null;
    },
    toScreen(x, y, h = R) {
      v3.set(x, h, -y).project(cam);
      const r = stage.getBoundingClientRect();
      return { x: ((v3.x + 1) / 2) * r.width, y: ((1 - v3.y) / 2) * r.height, behind: v3.z > 1 };
    },
    destroy() {
      ro.disconnect();
      scene.traverse(o => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(x => x.dispose?.()); });
      keep.forEach(t => t.dispose());
      try { Rr.dispose(); Rr.forceContextLoss(); } catch { /* nada */ }
      Rr.domElement.remove();
    },
  };
}

// ---------- mesa vista de cima, em 2D (aparelho sem WebGL) ----------
function scene2d(stage) {
  const cv = document.createElement('canvas');
  stage.prepend(cv);
  const g = cv.getContext('2d');
  const clothImg = clothCanvas();
  const imgs = new Map();
  let s = 1, ox = 0, oy = 0, port = false, dpr = 1;
  function size() {
    const r = stage.getBoundingClientRect(); if (!r.width) return;
    dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = r.width * dpr; cv.height = r.height * dpr;
    port = r.width / r.height < 0.95;
    const ex = (HL + 0.26) * 2, ey = (HW + 0.26) * 2;
    s = port ? Math.min(r.width / ey, r.height / ex) : Math.min(r.width / ex, r.height / ey);
    ox = r.width / 2; oy = r.height / 2;
  }
  const ro = new ResizeObserver(size); ro.observe(stage); size();
  // mesa (x, y) → tela; no celular em pé a mesa fica deitada na vertical
  const P = (x, y) => (port ? [ox - y * s, oy - x * s] : [ox + x * s, oy - y * s]);
  const ball = (n, x, y, sc = 1) => {
    const [X, Y] = P(x, y), r = R * s * sc;
    g.fillStyle = '#0005'; g.beginPath(); g.arc(X + r * 0.25, Y + r * 0.3, r, 0, 7); g.fill();
    const col = ballColor(n);
    g.fillStyle = n > 8 || n === 0 ? '#f7f3e8' : col; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill();
    if (n > 8) { g.save(); g.beginPath(); g.arc(X, Y, r, 0, 7); g.clip(); g.fillStyle = col; g.fillRect(X - r, Y - r * 0.5, r * 2, r); g.restore(); }
    if (n) { g.fillStyle = '#f7f3e8'; g.beginPath(); g.arc(X, Y, r * 0.48, 0, 7); g.fill(); g.fillStyle = '#141414'; g.font = `800 ${Math.max(7, r * 0.62)}px Outfit, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, X, Y + 0.5); }
    g.fillStyle = '#ffffff55'; g.beginPath(); g.arc(X - r * 0.35, Y - r * 0.35, r * 0.25, 0, 7); g.fill();
  };
  const line = (x1, y1, x2, y2, col, w = 1.5) => { const [a, b] = P(x1, y1), [c, d] = P(x2, y2); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); };
  return {
    render(fs) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = '#0e0b0a'; g.fillRect(0, 0, cv.width, cv.height);
      g.save(); g.translate(ox, oy); if (port) g.rotate(-Math.PI / 2);
      const WD = HL * 2 + 0.36, HT = HW * 2 + 0.36;
      g.fillStyle = '#5a2e14'; g.fillRect(-(WD / 2 + 0.1) * s, -(HT / 2 + 0.1) * s, (WD + 0.2) * s, (HT + 0.2) * s);
      g.drawImage(clothImg, -WD / 2 * s, -HT / 2 * s, WD * s, HT * s);
      g.restore();
      g.strokeStyle = '#136140'; g.lineWidth = Math.max(2, 0.035 * s); g.lineCap = 'round';
      for (const [ax, ay, bx, by] of B.TABLE.segs) { const [a, b] = P(ax, ay), [c, d] = P(bx, by); g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
      if (fs.kitchen) { const [a, b] = P(-HL, HW), [c, d] = P(HEAD_X, -HW); g.fillStyle = '#ffd35c18'; g.fillRect(Math.min(a, c), Math.min(b, d), Math.abs(c - a), Math.abs(d - b)); }
      const Gd = fs.guide;
      if (Gd) {
        line(Gd.x0, Gd.y0, Gd.x1, Gd.y1, '#ffffffbb');
        const [X, Y] = P(Gd.x1, Gd.y1); g.strokeStyle = Gd.ball && !Gd.legal ? '#ff5a4a' : '#ffffffaa'; g.beginPath(); g.arc(X, Y, R * s, 0, 7); g.stroke();
        if (Gd.ball) { const bx = Gd.x1 + Gd.nx * 2 * R, by = Gd.y1 + Gd.ny * 2 * R; line(bx, by, bx + Gd.nx * Gd.lo, by + Gd.ny * Gd.lo, '#ffd35c'); line(Gd.x1, Gd.y1, Gd.x1 + Gd.tx * Gd.lt, Gd.y1 + Gd.ty * Gd.lt, '#ffffff66'); }
      }
      for (const b of fs.balls) {
        if (b.drop) ball(b.n, b.drop.x, b.drop.y, 1 - b.drop.u * 0.5);
        else if (b.on) ball(b.n, b.x, b.y);
      }
      if (fs.hand) { const [X, Y] = P(fs.hand[0], fs.hand[1]); g.strokeStyle = '#ffd35c'; g.lineWidth = 2; g.beginPath(); g.arc(X, Y, R * s * 1.5, 0, 7); g.stroke(); }
      const A = fs.aim;
      if (A && A.show) {
        const dx = Math.cos(A.ang), dy = Math.sin(A.ang), gap = 0.012 + A.pull * 0.32 + (A.stroke || 0) + R;
        line(A.x - dx * gap, A.y - dy * gap, A.x - dx * (gap + 1.2), A.y - dy * (gap + 1.2), '#e8cf9a', Math.max(3, 0.018 * s));
      }
    },
    toTable(cx, cy) {
      const r = stage.getBoundingClientRect(), X = cx - r.left - ox, Y = cy - r.top - oy;
      return port ? [-Y / s, -X / s] : [X / s, -Y / s];
    },
    toScreen(x, y) { const [X, Y] = P(x, y); return { x: X, y: Y }; },
    destroy() { ro.disconnect(); cv.remove(); },
  };
}

// ---------- tela ----------
export function mount(root, ctx) {
  root.innerHTML = `<div class="sn">
    <div class="sn-stage" id="snStage">
      <div class="sn-hud">
        <div class="sn-card me" id="snMe"></div>
        <div class="sn-card opp" id="snOpp"></div>
      </div>
      <div class="sn-msg" id="snMsg"></div>
      <div class="sn-calls" id="snCalls"></div>
      <div class="sn-ctl" id="snCtl" hidden>
        <div class="sn-spin" id="snSpin" role="slider" aria-label="Efeito: onde o taco pega na branca" title="Efeito: arraste o ponto (toque duplo volta pro meio)"><i></i><span>Efeito</span></div>
        <div class="sn-fine">
          <button class="btn ghost small" data-fine="-1" aria-label="Mira um pouco pra esquerda">◀</button>
          <button class="btn ghost small" id="snCam" aria-label="Trocar câmera">🎥</button>
          <button class="btn ghost small" data-fine="1" aria-label="Mira um pouco pra direita">▶</button>
        </div>
        <div class="sn-pow" id="snPow" role="slider" aria-label="Força: puxe pra baixo e solte"><div class="sn-pow-tr"><i></i><b></b></div><span>Puxe ↓</span></div>
      </div>
      <button class="btn ghost small sn-view" id="snView" aria-label="Trocar câmera">🎥</button>
      <div class="sn-big" id="snBig"></div>
      <p class="sn-load" id="snLoad">Montando a mesa…</p>
    </div>
    <div class="du-over" id="snOver" hidden><div class="du-over-in" id="snOverIn"></div></div>
    <div class="du-spect" id="snSpect" hidden></div>
  </div>`;
  const q = id => root.querySelector('#' + id);
  const stage = q('snStage');
  let V = null, G = null, me = -1, S = null, dead = false, raf = 0, lastT = performance.now(), is2d = false;
  const timers = new Set(), expr = {};
  const later = (f, ms) => { const t = setTimeout(() => { timers.delete(t); f(); }, Math.max(0, ms)); timers.add(t); };
  let camMode = (() => { try { return localStorage.getItem('mv_sn_cam') || 'aim'; } catch { return 'aim'; } })();
  let zoom = 0.62;
  // estado da minha vez
  let aimAng = 0, spin = { a: 0, b: 0 }, pull = 0, stroke = 0, hand = null, call = -1, callManual = false, turnKey = '', waitShot = 0, lastAimSent = 0, aimDirty = false;
  // o que está passando na mesa
  let play = null, statics = [], shown = { ang: 0, pull: 0 };
  const drops = new Map();

  // ---------- rostos, balões, arremessos ----------
  const cardOf = s => ((me >= 0 ? s === me : s === 0) ? q('snMe') : q('snOpp'));
  const faceSvg = s => toon(lookOf(V?.seats[s]), expr[s] || 'none');
  function setExpr(s, e, ms = 1500) {
    expr[s] = e; const el = cardOf(s).querySelector('.toon'); if (el && V) el.innerHTML = faceSvg(s);
    const k = Math.random(); expr['k' + s] = k;
    later(() => { if (expr['k' + s] === k) { expr[s] = 'none'; const f = cardOf(s).querySelector('.toon'); if (f && V) f.innerHTML = faceSvg(s); } }, ms);
  }
  const talkRaw = createTalk(s => cardOf(s).querySelector('.sn-face'));
  const MOODEXP = { shout: 'shout', mock: 'laugh', brag: 'smug', sad: 'sad', normal: 'smug' };
  const talk = (s, text, mood = 'normal') => { const info = V?.seats[s]; if (talkRaw(s, text, mood, info?.bot ? voiceOf(info.ch) : 0)) setExpr(s, MOODEXP[mood] || 'smug', 1600); };
  const throws = createThrows({
    anchor: s => cardOf(s).querySelector('.toon'), send: ctx.send, stage,
    onHit: (s, nice, line) => { setExpr(s, nice ? 'love' : 'hit', 1600); if (line) later(() => talk(s, line, nice ? 'normal' : 'sad'), 250); },
  });
  throws.setMe(() => V?.me.seat ?? -1);
  root.addEventListener('click', e => {
    const f = e.target.closest('.sn-card .toon');
    if (f && V) { const s = +f.closest('[data-seat]').dataset.seat; if (s !== V.me.seat) throws.menu(s, f); return; }
    const op = e.target.closest('[data-op]'); if (op) { ctx.send(op.dataset.op); return; }
    const sit = e.target.closest('[data-sit]'); if (sit) ctx.send('sit', { seat: +sit.dataset.sit });
    if (e.target.closest('[data-peek]')) q('snOver').classList.toggle('peek');
    const c = e.target.closest('[data-call]'); if (c) { call = +c.dataset.call; callManual = true; sfx('pop'); paintCalls(); }
  });
  function big(text, small = '', ms = 1700, cls = '') {
    const el = q('snBig'); el.innerHTML = `${esc(text)}${small ? `<small>${esc(small)}</small>` : ''}`; el.className = 'sn-big on ' + cls;
    const k = Math.random(); el.dataset.k = k; later(() => { if (el.dataset.k == k) el.className = 'sn-big'; }, ms);
  }

  // ---------- 3D (ou 2D) ----------
  function flat() {
    if (dead) return;
    S = scene2d(stage); q('snLoad')?.remove(); camMode = 'top'; is2d = true;
    q('snView').hidden = true; q('snCam').hidden = true;
  }
  if (hasWebGL()) loadThree().then(TH => { if (dead) return; try { S = scene3d(TH, stage); q('snLoad')?.remove(); } catch (e) { console.warn(e); flat(); } }).catch(flat);
  else flat();
  const setCam = m => { if (is2d) return; camMode = m; try { localStorage.setItem('mv_sn_cam', m); } catch { /* sem armazenamento */ } };
  q('snView').onclick = q('snCam').onclick = () => { setCam(camMode === 'top' ? 'aim' : 'top'); sfx('pop'); };

  // ---------- regras locais (só pra ajudar a mirar) ----------
  const myTurn = () => !!G && me >= 0 && G.phase === 'play' && G.turn === me && !waitShot;
  const cueBall = () => (hand ? { n: 0, x: hand[0], y: hand[1] } : statics.find(b => b.n === 0));
  function guide() {
    const cb = cueBall(); if (!cb) return null;
    const dx = Math.cos(aimAng), dy = Math.sin(aimAng);
    const others = statics.filter(b => b.n !== 0).map(b => ({ ...b, on: true }));
    const h = B.aimRay(others, cb.x, cb.y, dx, dy, 0);
    const out = { x0: cb.x, y0: cb.y, x1: h.x, y1: h.y, ball: h.ball ? h.ball.n : 0 };
    if (!h.ball) return out;
    const dn = dx * h.nx + dy * h.ny;
    let tx = dx - dn * h.nx, ty = dy - dn * h.ny; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    return { ...out, nx: h.nx, ny: h.ny, tx, ty, lo: 0.1 + 0.45 * dn, lt: 0.05 + 0.25 * (1 - dn), legal: (G.targets || []).includes(h.ball.n) };
  }
  // caçapa cantada automática: pra onde a mira está mandando a 8
  function autoCall(gd) {
    if (!gd || gd.ball !== 8) return call;
    const b8 = statics.find(b => b.n === 8);
    let best = call, bc = -2;
    for (const pk of POCKETS) { const [ux, uy] = [pk.aim[0] - b8.x, pk.aim[1] - b8.y], l = Math.hypot(ux, uy); const c = (ux * gd.nx + uy * gd.ny) / l; if (c > bc) { bc = c; best = pk.id; } }
    return best;
  }
  // começo da minha vez: mira já apontada pra uma bola boa
  function startTurn() {
    spin = { a: 0, b: 0 }; pull = 0; callManual = false; call = -1;
    const cb = statics.find(b => b.n === 0);
    hand = G.hand ? [cb ? cb.x : HEAD_X, cb ? cb.y : 0] : null;
    if (G.hand === 'k' && hand && !B.freeSpot(statics, hand[0], hand[1], true)) hand = [HEAD_X, 0];
    const c = cueBall();
    if (!c) return;
    if (G.brk) { aimAng = 0; paintSpin(); return; }
    const others = statics.filter(b => b.n !== 0);
    const ls = lines(others, c.x, c.y, G.targets || []);
    if (ls.length) aimAng = Math.atan2(ls[0].dy, ls[0].dx);
    else {
      const T = (G.targets || []).map(n => others.find(b => b.n === n)).filter(Boolean).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
      if (T) aimAng = Math.atan2(T.y - c.y, T.x - c.x);
    }
    shown.ang = aimAng;
    paintSpin();
  }
  function sendAim(force = false) {
    if (!myTurn()) return;
    const now = performance.now();
    if (!force && now - lastAimSent < 160) { aimDirty = true; return; }
    lastAimSent = now; aimDirty = false;
    const a = { t: 'aim', dx: Math.cos(aimAng), dy: Math.sin(aimAng), p: pull };
    if (hand) { a.cx = hand[0]; a.cy = hand[1]; }
    ctx.act(a);
  }

  // ---------- tacada ----------
  function fire(p) {
    if (!myTurn() || p < 0.02) return;
    const cb = cueBall(); if (!cb) return;
    const s = { t: 'shot', dx: Math.cos(aimAng), dy: Math.sin(aimAng), v: powerToV(p), a: spin.a, b: spin.b };
    if (hand) { s.cx = hand[0]; s.cy = hand[1]; }
    if (G.eight) { if (call < 0) { big('Escolha a caçapa', 'toque num dos círculos', 1600); return; } s.call = call; }
    ctx.act(s);
    waitShot = performance.now();
    const v = s.v;
    stroke = -(0.012 + p * 0.32); // o taco vai pra frente
    sfx('cue', 0, Math.min(1, v / 6));
    q('snCtl').hidden = true;
  }

  // ---------- filme da tacada ----------
  function onEvent(e, quiet) {
    if (e.k === 'p') {
      const b = play.balls.find(x => x.n === e.a), pk = POCKETS[e.p];
      drops.set(e.a, { t0: performance.now(), x0: b.x, y0: b.y, pk });
      if (!quiet) { sfx('drop'); if (e.a === 0) later(() => sfx('ooh'), 150); }
      return;
    }
    if (quiet) return;
    if (e.k === 'b') { if (performance.now() - (onEvent.lb || 0) > 22 || e.v > 1.5) { onEvent.lb = performance.now(); sfx('ball', 0, e.v / 3); } }
    else if (e.k === 'r') { if (performance.now() - (onEvent.lr || 0) > 30) { onEvent.lr = performance.now(); sfx('rail', 0, e.v / 3); } }
  }
  function startShot(sh) {
    const balls = sh.start.map(b => B.mk(b.n, b.x, b.y));
    let quiet = true;
    play = { id: sh.id, s: sh.s, balls, t0: clock.toLocal(sh.at), done: false, ang: Math.atan2(sh.cue.dy, sh.cue.dx), x: 0, y: 0 };
    const cb = sh.start.find(b => b.n === 0); if (cb) { play.x = cb.x; play.y = cb.y; }
    play.sim = B.createSim(balls, sh.cue, e => onEvent(e, quiet));
    drops.clear();
    const late = (Date.now() - play.t0) / 1000;
    if (late > 0.3) play.sim.advance(late);
    quiet = false;
    if (sh.s !== me) { sfx('cue', 0, Math.min(1, sh.cue.v / 6)); shown.pull = 0; }
    waitShot = 0; stroke = 0; pull = 0; hand = null;
  }

  // ---------- controles ----------
  const ctl = q('snCtl'), pow = q('snPow'), spinEl = q('snSpin');
  function paintPow() { pow.querySelector('i').style.height = (pull * 100) + '%'; pow.querySelector('b').style.top = (pull * 100) + '%'; pow.querySelector('span').textContent = pull > 0.01 ? Math.round(powerToV(pull) * 3.6) + ' km/h' : 'Puxe ↓'; pow.classList.toggle('hot', pull > 0.85); }
  function paintSpin() { const d = spinEl.querySelector('i'); d.style.left = (50 + spin.a * 2 * 38) + '%'; d.style.top = (50 - spin.b * 2 * 38) + '%'; }
  let powDrag = null;
  pow.addEventListener('pointerdown', e => {
    if (!myTurn()) return;
    e.preventDefault(); pow.setPointerCapture?.(e.pointerId);
    powDrag = { y: e.clientY, id: e.pointerId, h: pow.querySelector('.sn-pow-tr').getBoundingClientRect().height };
  });
  pow.addEventListener('pointermove', e => {
    if (!powDrag || e.pointerId !== powDrag.id) return;
    pull = clamp((e.clientY - powDrag.y) / (powDrag.h * 0.95), 0, 1); paintPow(); sendAim();
  });
  const powEnd = (e, cancel) => {
    if (!powDrag || e.pointerId !== powDrag.id) return;
    powDrag = null;
    const p = pull;
    if (cancel || p < 0.02) { pull = 0; paintPow(); sendAim(true); return; }
    fire(p); pull = 0; paintPow();
  };
  pow.addEventListener('pointerup', e => powEnd(e, false));
  pow.addEventListener('pointercancel', e => powEnd(e, true));
  let spinDrag = null, lastTap = 0;
  const setSpin = e => {
    const r = spinEl.getBoundingClientRect();
    let a = ((e.clientX - r.left) / r.width - 0.5) * 2 * 0.5 / 0.76, b = -((e.clientY - r.top) / r.height - 0.5) * 2 * 0.5 / 0.76;
    const l = Math.hypot(a, b); if (l > 0.5) { a *= 0.5 / l; b *= 0.5 / l; }
    spin = { a: Math.round(a * 100) / 100, b: Math.round(b * 100) / 100 }; paintSpin();
  };
  spinEl.addEventListener('pointerdown', e => {
    if (!myTurn()) return;
    e.preventDefault(); spinEl.setPointerCapture?.(e.pointerId); spinDrag = e.pointerId;
    const t = performance.now(); if (t - lastTap < 320) { spin = { a: 0, b: 0 }; paintSpin(); spinDrag = null; return; } lastTap = t;
    setSpin(e);
  });
  spinEl.addEventListener('pointermove', e => { if (spinDrag === e.pointerId) setSpin(e); });
  spinEl.addEventListener('pointerup', () => { spinDrag = null; });
  spinEl.addEventListener('pointercancel', () => { spinDrag = null; });
  // ajuste fino: segurando, vai girando devagar
  let fineT = 0;
  const fineGo = dir => { aimAng -= dir * 0.0012; sendAim(); fineT = setTimeout(() => fineGo(dir), fineT ? 45 : 320); };
  root.querySelectorAll('[data-fine]').forEach(b => {
    b.addEventListener('pointerdown', e => { if (!myTurn()) return; e.preventDefault(); clearTimeout(fineT); fineT = 0; fineGo(+b.dataset.fine); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => { clearTimeout(fineT); fineT = 0; });
  });
  // arrastar na mesa: mira (ou mexe a branca, se estiver na mão)
  let drag = null;
  stage.addEventListener('pointerdown', e => {
    if (!S || e.target.closest('.sn-card,.sn-ctl,button,.sn-calls')) return;
    if (!myTurn()) return;
    const cb = cueBall();
    let mode = 'aim';
    if (hand && cb) { const p = S.toScreen(cb.x, cb.y), r = stage.getBoundingClientRect(); if (Math.hypot(e.clientX - r.left - p.x, e.clientY - r.top - p.y) < 36) mode = 'hand'; }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ang: aimAng, mode, moved: false };
    stage.setPointerCapture?.(e.pointerId);
    if (mode === 'aim' && camMode === 'top') aimAt(e);
  });
  function aimAt(e) {
    const p = S.toTable(e.clientX, e.clientY), cb = cueBall();
    if (!p || !cb) return;
    const d = Math.hypot(p[0] - cb.x, p[1] - cb.y);
    if (d > 0.02) aimAng = Math.atan2(p[1] - cb.y, p[0] - cb.x);
  }
  stage.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.moved = true;
    if (drag.mode === 'hand') {
      const p = S.toTable(e.clientX, e.clientY); if (!p) return;
      const k = G.hand === 'k';
      const x = clamp(p[0], -HL + R, k ? HEAD_X : HL - R), y = clamp(p[1], -HW + R, HW - R);
      if (B.freeSpot(statics, x, y, k)) hand = [x, y];
      sendAim();
      return;
    }
    if (camMode === 'top') aimAt(e);
    else {
      const r = stage.getBoundingClientRect(), dx = e.clientX - drag.x;
      const fine = e.shiftKey ? 0.25 : 1;
      aimAng = drag.ang - (dx / r.width) * 2.4 * fine;
    }
    sendAim();
  });
  const dragEnd = e => { if (drag && e.pointerId === drag.id) { drag = null; sendAim(true); } };
  stage.addEventListener('pointerup', dragEnd);
  stage.addEventListener('pointercancel', dragEnd);
  stage.addEventListener('wheel', e => { if (camMode !== 'aim') return; e.preventDefault(); zoom = clamp(zoom + Math.sign(e.deltaY) * 0.08, 0.3, 1.4); }, { passive: false });
  // teclado: setas miram (Shift = fino), espaço segura e solta pra tacar, C troca a câmera
  let spaceT = 0;
  const onKey = e => {
    if (dead || !G || e.target.closest?.('input,textarea')) return;
    if (e.type === 'keydown' && (e.key === 'c' || e.key === 'C')) { setCam(camMode === 'top' ? 'aim' : 'top'); return; }
    if (!myTurn()) return;
    if (e.type === 'keydown' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); aimAng += (e.key === 'ArrowLeft' ? 1 : -1) * (e.shiftKey ? 0.0008 : 0.006); sendAim(); }
    if (e.key === ' ') {
      e.preventDefault();
      if (e.type === 'keydown' && !spaceT) spaceT = performance.now();
      if (e.type === 'keyup' && spaceT) { const p = pull; spaceT = 0; fire(p); pull = 0; paintPow(); }
    }
    if (e.type === 'keydown' && e.key === 'Escape' && spaceT) { spaceT = 0; pull = 0; paintPow(); }
  };
  addEventListener('keydown', onKey); addEventListener('keyup', onKey);

  // ---------- quadro a quadro ----------
  function frame() {
    raf = requestAnimationFrame(frame);
    const now = performance.now(), dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    if (!G || !S) return;
    if (spaceT) { pull = clamp((now - spaceT) / 1500, 0, 1); paintPow(); }
    if (aimDirty && now - lastAimSent > 170) sendAim();
    if (waitShot && now - waitShot > 4000) { waitShot = 0; if (myTurn()) q('snCtl').hidden = false; } // a tacada não chegou: libera de novo
    if (stroke < 0) stroke = Math.min(0, stroke + dt * 2.4);
    let balls;
    if (play) {
      const t = (Date.now() - play.t0) / 1000;
      if (t > 0 && !play.sim.done) play.sim.advance(t);
      balls = play.balls.map(b => {
        const d = drops.get(b.n);
        if (d) { const u = Math.min(1, (now - d.t0) / 260); const [hx, hy] = pocketHole(d.pk); return { n: b.n, on: false, drop: u < 1 ? { u, x: d.x0 + (hx - d.x0) * u, y: d.y0 + (hy - d.y0) * u } : null }; }
        return b;
      });
    } else balls = statics.map(b => ({ ...b, on: true, ...(hand && b.n === 0 ? { x: hand[0], y: hand[1] } : {}) }));
    if (!play && hand && !statics.some(b => b.n === 0)) balls.push({ n: 0, x: hand[0], y: hand[1], on: true });
    // taco e mira
    let aim = null, gd = null, cam;
    const mine = myTurn();
    const cb = play ? null : cueBall();
    if (mine && cb) {
      gd = guide();
      if (G.eight && !callManual) { const c = autoCall(gd); if (c !== call) { call = c; paintCalls(); } }
      aim = { show: true, x: cb.x, y: cb.y, ang: aimAng, pull, a: spin.a, b: spin.b, stroke };
      cam = { mode: camMode, x: cb.x, y: cb.y, ang: aimAng, zoom };
    } else if (!play && G.phase === 'play' && cb) {
      const A = G.aim;
      const target = A ? Math.atan2(A.dy, A.dx) : shown.ang;
      let d = target - shown.ang; d = Math.atan2(Math.sin(d), Math.cos(d));
      shown.ang += d * Math.min(1, dt * 6);
      shown.pull += ((A ? A.p : 0) - shown.pull) * Math.min(1, dt * 8);
      const hx = A && A.cx != null ? A.cx : cb.x, hy = A && A.cy != null ? A.cy : cb.y;
      if (A && A.cx != null) { const c0 = balls.find(b => b.n === 0); if (c0) { c0.x = hx; c0.y = hy; } }
      aim = { show: true, x: hx, y: hy, ang: shown.ang, pull: shown.pull, a: 0, b: 0 };
      cam = { mode: camMode === 'top' ? 'top' : 'watch', x: hx, y: hy, ang: shown.ang, zoom };
    } else if (play) {
      aim = waitShot || (now - play.t0 < 350) ? { show: true, x: play.x, y: play.y, ang: play.ang, pull: 0, a: 0, b: 0, stroke: -0.02 } : null;
      if (aim && (Date.now() - play.t0) > 250) aim = null;
      cam = { mode: camMode === 'top' ? 'top' : 'watch', x: play.x, y: play.y, ang: play.ang, zoom };
    } else {
      cam = { mode: 'top', x: 0, y: 0, ang: 0, zoom };
    }
    if (mine && waitShot && cb) aim = { show: true, x: cb.x, y: cb.y, ang: aimAng, pull: 0, a: spin.a, b: spin.b, stroke };
    S.render({ balls, dt, aim, guide: mine ? gd : null, cam, kitchen: mine && G.hand === 'k', hand: mine && hand ? hand : null });
    if (G.eight && mine) placeCalls();
  }
  raf = requestAnimationFrame(frame);

  // ---------- caçapa da 8 ----------
  function paintCalls() {
    const box = q('snCalls');
    const show = myTurn() && G.eight;
    if (!show) { if (box.innerHTML) box.innerHTML = ''; return; }
    if (!box.children.length) box.innerHTML = POCKETS.map(pk => `<button class="sn-call" data-call="${pk.id}" aria-label="Cantar a caçapa ${pk.id + 1}">8</button>`).join('');
    box.querySelectorAll('[data-call]').forEach(b => b.classList.toggle('on', +b.dataset.call === call));
  }
  function placeCalls() {
    const box = q('snCalls');
    for (const b of box.children) {
      const pk = POCKETS[+b.dataset.call], [hx, hy] = pocketHole(pk), p = S.toScreen(hx, hy, 0.05);
      b.style.left = p.x + 'px'; b.style.top = p.y + 'px'; b.hidden = !!p.behind;
    }
  }

  // ---------- placar ----------
  function card(el, s) {
    const p = V.seats[s]; if (!p) { el.innerHTML = ''; return; }
    if (el.dataset.seat != s || !el.querySelector('.toon')) {
      el.dataset.seat = s;
      el.innerHTML = `<div class="sn-face"><button class="toon" aria-label="${s === me ? 'Você' : 'Jogar algo em ' + esc(p.name)}">${faceSvg(s)}</button></div>
        <div class="sn-who"><b>${esc(p.name)}${s === me ? ' <small>(você)</small>' : ''}</b><span class="sn-grp"></span></div><em class="sn-clock"></em>`;
    }
    const grp = G.grp[s], onTable = new Set((play ? play.balls.filter(b => b.on) : statics).map(b => b.n));
    let html;
    if (!grp) html = '<small>mesa aberta</small>';
    else {
      const ns = grp === 1 ? [1, 2, 3, 4, 5, 6, 7] : [9, 10, 11, 12, 13, 14, 15];
      const left = ns.filter(n => onTable.has(n));
      html = `<small>${GROUP[grp]}</small>` + ns.map(n => `<i class="${onTable.has(n) ? '' : 'out'}${n > 8 ? ' st' : ''}" style="--c:${ballColor(n)}"></i>`).join('') + (left.length ? '' : '<i class="b8" style="--c:#141414"></i>');
    }
    const gEl = el.querySelector('.sn-grp'); if (gEl.innerHTML !== html) gEl.innerHTML = html;
    const turn = G.phase === 'play' && G.turn === s;
    el.classList.toggle('turn', turn);
    const cl = el.querySelector('.sn-clock');
    const secs = turn && G.deadline ? Math.max(0, Math.ceil((clock.toLocal(G.deadline) - Date.now()) / 1000)) : 0;
    const t = secs ? String(secs) : '';
    if (cl.textContent !== t) cl.textContent = t;
    cl.classList.toggle('hurry', secs > 0 && secs <= 10);
  }
  function hud() {
    if (!V || !G) return;
    card(q('snMe'), me >= 0 ? me : 0); card(q('snOpp'), me >= 0 ? 1 - me : 1);
    let msg = G.msg || '';
    if (myTurn()) {
      msg = G.brk ? 'Sua saída! Mire no triângulo e capriche na força'
        : G.hand === 'a' ? 'Bola na mão: arraste a branca pra onde quiser'
          : G.eight ? 'Na 8! Escolha a caçapa (círculos) e mate'
            : 'Sua vez';
    } else if (G.phase === 'roll') msg = '';
    const m = q('snMsg'); if (m.textContent !== msg) m.textContent = msg;
    m.hidden = !msg;
  }
  const hudT = setInterval(hud, 250);

  // ---------- efeitos do anfitrião ----------
  let lastFx = null;
  function runFx(list) {
    const nowHost = clock.now();
    if (lastFx === null) lastFx = Math.max(0, ...list.filter(e => e.at < nowHost - 1200).map(e => e.id));
    for (const e of list) {
      if (e.id <= lastFx) continue;
      lastFx = Math.max(lastFx, e.id);
      const go = () => {
        if (e.k === 'say') talk(e.s, e.t, e.mood);
        else if (e.k === 'stamp') { big(e.t, '', 1800, e.small ? 'small' : ''); if (e.grp) sfx('ding'); }
        else if (e.k === 'foul') { big('FALTA!', e.t, 2000, 'foul'); sfx(e.s === me ? 'wah' : 'bonk'); }
      };
      const wait = clock.toLocal(e.at) - Date.now();
      if (wait > 20) later(go, wait); else go();
    }
  }

  function over(v) {
    const o = q('snOver');
    if (v.status !== 'ended') { o.hidden = true; delete o.dataset.done; return; }
    const title = G.winner === me ? 'Você venceu!' : `${v.seats[G.winner]?.name || '?'} venceu!`;
    const [a, b] = G.series || [0, 0];
    const html = `<h2>${esc(title)}</h2><p>${esc(G.msg || '')}</p><p class="sn-series">${esc(v.seats[0]?.name)} ${a} × ${b} ${esc(v.seats[1]?.name)}</p>
      ${v.host ? '<div class="row center"><button class="btn gold" data-op="restart">Revanche</button><button class="btn line" data-op="lobby">Voltar ao lobby</button></div>' : '<p class="hint">Esperando o anfitrião decidir a revanche…</p>'}
      <button class="btn ghost small du-peek" data-peek>Ver a mesa</button>`;
    if (q('snOverIn').innerHTML !== html) q('snOverIn').innerHTML = html;
    o.hidden = false;
    if (!o.dataset.done) { o.dataset.done = 1; sfx(G.winner === me || me < 0 ? 'fanfare' : 'wah', 0.3); }
  }
  function spectate(v) {
    const sp = q('snSpect');
    if (v.me.seat >= 0 || v.status !== 'playing') { sp.hidden = true; return; }
    const bots = v.seats.map((s, i) => (s && s.bot ? i : -1)).filter(i => i >= 0);
    sp.innerHTML = `<span>Você está assistindo.</span>${bots.map(i => `<button class="btn line small" data-sit="${i}">Assumir ${esc(v.seats[i].name)}</button>`).join('')}`;
    sp.hidden = false;
  }

  function update(v) {
    V = v; G = v.g;
    if (!G) return {};
    me = v.me.seat;
    // tacada nova: roda o filme
    if (G.phase === 'roll' && G.shot && (!play || play.id !== G.shot.id)) startShot(G.shot);
    if (G.phase !== 'roll') {
      if (play) {
        // a conta daqui tem que bater com a do anfitrião (os testes conferem isso)
        if (DEBUG && G.shot && play.id === G.shot.id) {
          if (!play.sim.done) play.sim.finish();
          let worst = play.balls.filter(b => b.on).length === G.balls.length ? 0 : 1;
          for (const b of G.balls) { const m = play.balls.find(x => x.n === b.n && x.on); worst = Math.max(worst, m ? Math.hypot(m.x - b.x, m.y - b.y) : 1); }
          (window.__snSync ||= []).push(worst);
        }
        play = null; drops.clear();
      }
      statics = G.balls.map(b => ({ ...b }));
    } else if (!play) statics = G.balls.map(b => ({ ...b }));
    const key = `${G.shot ? G.shot.id : 0}:${G.turn}:${G.phase}:${G.hand}`;
    if (key !== turnKey) {
      turnKey = key;
      if (myTurn()) { startTurn(); waitShot = 0; }
      else { hand = null; pull = 0; }
      paintPow(); paintCalls();
    }
    ctl.hidden = !myTurn();
    q('snView').hidden = !ctl.hidden || is2d;
    runFx(G.fx);
    throws.update(v);
    spectate(v);
    over(v);
    hud();
    return { myTurn: myTurn() };
  }
  return {
    update,
    destroy() {
      dead = true; cancelAnimationFrame(raf); clearInterval(hudT); clearTimeout(fineT);
      removeEventListener('keydown', onKey); removeEventListener('keyup', onKey);
      timers.forEach(clearTimeout); timers.clear(); throws.destroy(); S?.destroy();
    },
  };
}
