// Gallery: a room you can walk around, with the pieces on pedestals.
//
// The pieces come from the shop's Google Sheet (via Shop.load). Each stands on
// its pedestal as a cut-out photograph that turns to face you; pieces with a
// second photograph show it when you walk round to the back. The Selected Work
// photographs hang on the walls and the studio video plays on the far wall.
//
//   roam   – drag to look, W A S D / arrow keys or click the floor to walk
//   focus  – click a piece (or ‹ ›) to walk up to it; its card appears
//   close  – click it again for a closer look; drag to walk round it
//   open   – click it once more (or "View piece") for its page

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const $ = (id) => document.getElementById(id);
const canvas = $('room');
const veil = $('veil');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isTouch = window.matchMedia('(pointer: coarse)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeInOut = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);

// ── The pieces ──────────────────────────────────────────────────────────────
let items = [];
try { items = await Shop.load(); } catch (e) { items = []; }

const pageFor = (p) => `product.html?id=${encodeURIComponent(p.id)}`;
// photographs listed as plain filenames have a cut-out version in images/cut
const cutFor = (src) => (/^https?:/i.test(src) ? null : `./images/cut/${src.replace(/\.[a-z]+$/i, '.webp')}`);

function showFallback() {
  const list = $('fallbackList');
  list.innerHTML = items.map((p) => `
    <li><a href="${pageFor(p)}">
      <img src="${Shop.esc(cutFor(p.images[0]) || Shop.img(p.images[0]))}" alt="${Shop.esc(p.name)}" loading="lazy">
      ${Shop.esc(p.name)}${p.status === 'sold' ? ' · Sold' : ''}</a></li>`).join('');
  $('fallback').classList.add('is-on');
  veil.classList.add('is-gone');
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  showFallback();
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#e9e8e4');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

const camera = new THREE.PerspectiveCamera(58, 1, 0.05, 80);

const manager = new THREE.LoadingManager();
const loader = new THREE.TextureLoader(manager);
function tex(url, onLoad, onError) {
  const t = loader.load(url, onLoad, undefined, onError);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

// ── The room ────────────────────────────────────────────────────────────────
const EYE = 1.6;
const PED_H = 1.0, PED_W = 0.56;
const ROW_X = 2.4, GAP = 4.2, FIRST_Z = -1.2;
const SCALE = 1.7;                                 // pieces a little larger than life, for the screen
const rows = Math.max(1, Math.ceil(items.length / 2));
const ROOM_W = 12, ROOM_H = 4.2;
const Z_FRONT = 5, Z_BACK = FIRST_Z - (rows - 1) * GAP - 5.5;
const ROOM_L = Z_FRONT - Z_BACK, Z_MID = (Z_FRONT + Z_BACK) / 2;

function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

// polished concrete
const floorTex = canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = '#c9c6c0';
  g.fillRect(0, 0, w, h);
  let s = 3;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 260; i++) {
    const x = rnd() * w, y = rnd() * h, r = 10 + rnd() * 70;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const dark = rnd() < 0.5;
    gr.addColorStop(0, dark ? 'rgba(90,88,82,0.035)' : 'rgba(255,255,255,0.035)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const im = g.getImageData(0, 0, w, h);
  for (let i = 0; i < im.data.length; i += 4) {
    const n = (rnd() - 0.5) * 10;
    im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n;
  }
  g.putImageData(im, 0, 0);
}, [ROOM_W / 3, ROOM_L / 3]);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(ROOM_W, ROOM_L),
  new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.38, metalness: 0, envMapIntensity: 0.45 }));
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, 0, Z_MID);
floor.userData.kind = 'floor';
scene.add(floor);

const wallMat = new THREE.MeshStandardMaterial({ color: '#efeee9', roughness: 0.95, envMapIntensity: 0.5 });
function wall(w, h, x, y, z, ry) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  scene.add(m);
  return m;
}
wall(ROOM_L, ROOM_H, -ROOM_W / 2, ROOM_H / 2, Z_MID, Math.PI / 2);
wall(ROOM_L, ROOM_H, ROOM_W / 2, ROOM_H / 2, Z_MID, -Math.PI / 2);
wall(ROOM_W, ROOM_H, 0, ROOM_H / 2, Z_BACK, 0);
wall(ROOM_W, ROOM_H, 0, ROOM_H / 2, Z_FRONT, Math.PI);

const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_L),
  new THREE.MeshStandardMaterial({ color: '#f4f3f0', roughness: 1 }));
ceiling.rotation.x = Math.PI / 2;
ceiling.position.set(0, ROOM_H, Z_MID);
scene.add(ceiling);

// two long light slots in the ceiling
for (const x of [-1.6, 1.6]) {
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, ROOM_L - 1.2),
    new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  slot.position.set(x, ROOM_H - 0.01, Z_MID);
  scene.add(slot);
}

// the spectrum, as a thin inlay running round the room just above the floor
const SPECTRUM = ['#2f6fb8', '#1c9ad6', '#4bae5a', '#b9c23a', '#f3b72b', '#f08a24', '#e2523a', '#c23b5a', '#8e3f8f'];
const bandTex = canvasTexture(4, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  SPECTRUM.forEach((c, i) => gr.addColorStop(i / (SPECTRUM.length - 1), c));
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
});
const bandMat = new THREE.MeshBasicMaterial({ map: bandTex, toneMapped: false });
function band(len, x, z, ry) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.035), bandMat);
  m.position.set(x, 0.16, z);
  m.rotation.y = ry;
  scene.add(m);
}
band(ROOM_L, -ROOM_W / 2 + 0.005, Z_MID, Math.PI / 2);
band(ROOM_L, ROOM_W / 2 - 0.005, Z_MID, -Math.PI / 2);
band(ROOM_W, 0, Z_BACK + 0.005, 0);
band(ROOM_W, 0, Z_FRONT - 0.005, Math.PI);

scene.add(new THREE.HemisphereLight('#ffffff', '#cfcac0', 0.6));

// soft round shadow, used under pedestals and under the pieces
const shadowTex = canvasTexture(128, 128, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)');
  gr.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
});
function softShadow(w, d, x, y, z, opacity) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  scene.add(m);
  return m;
}

// things you can click to walk up to: pieces, pictures, the video
const clickable = [floor];

// ── Pedestals and pieces ────────────────────────────────────────────────────
const pedMat = new THREE.MeshStandardMaterial({ color: '#f4f3ef', roughness: 0.55, envMapIntensity: 0.7 });

function sizeOf(p, aspect) {
  const H = parseFloat((p.dimensions.match(/H:\s*([\d.]+)/i) || [])[1]) || 18;
  const Wd = parseFloat((p.dimensions.match(/W:\s*([\d.]+)/i) || [])[1]);
  let w = Wd ? (Wd / 100) * SCALE : ((H / 100) * SCALE) * aspect;
  let h = w / aspect;
  if (h > 0.62) { h = 0.62; w = h * aspect; }
  return { w, h };
}

const pieces = items.map((p, i) => {
  const row = Math.floor(i / 2);
  const side = i % 2 === 0 ? -1 : 1;              // left, then right, then on down the hall
  const x = side * ROW_X, z = FIRST_Z - row * GAP;

  const ped = new THREE.Mesh(new THREE.BoxGeometry(PED_W, PED_H, PED_W), pedMat);
  ped.position.set(x, PED_H / 2, z);
  scene.add(ped);
  softShadow(1.15, 1.15, x, 0.002, z, 0.55);

  // a spotlight from the ceiling, angled from the aisle
  const spot = new THREE.SpotLight('#fff3e2', 70, 8, 0.34, 0.6, 1.5);
  spot.position.set(x - side * 0.9, ROOM_H - 0.1, z);
  spot.target.position.set(x, PED_H + 0.15, z);
  scene.add(spot, spot.target);

  const group = new THREE.Group();
  group.position.set(x, PED_H, z);
  scene.add(group);

  const piece = { p, i, x, z, side, group, ped, w: 0.3, h: 0.3, planes: [], shadow: null };

  // front photograph, and the second one (seen from behind) if there is one
  p.images.slice(0, 2).forEach((src, k) => {
    const mat = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.04, toneMapped: false, color: '#f4f4f4' });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    plane.userData = { kind: 'piece', index: i };
    plane.visible = k === 0;
    group.add(plane);
    piece.planes.push(plane);
    clickable.push(plane);
    const place = (t) => {
      const img = t.image;
      const aspect = img.width / img.height;
      if (k === 0) {
        const s = sizeOf(p, aspect);
        piece.w = s.w; piece.h = s.h;
        piece.shadow.scale.set(s.w * 1.25, s.w * 0.55, 1);
        layoutBack(piece);
      }
      const h = piece.h, w = h * aspect;
      plane.scale.set(w, h, 1);
      plane.position.y = h / 2 - 0.004;
      mat.map = t;
      mat.needsUpdate = true;
      if (k === 1) layoutBack(piece);
    };
    const cut = cutFor(src);
    const photo = () => tex(Shop.img(src), place);
    if (cut) tex(cut, place, () => photo()); else photo();
  });
  piece.shadow = softShadow(1, 1, x, PED_H + 0.003, z, 0.5);
  piece.shadow.rotation.z = Math.PI / 2;
  ped.userData = { kind: 'piece', index: i };
  clickable.push(ped);

  makeLabel(piece);
  return piece;
});

function layoutBack(piece) {
  const front = piece.planes[0], back = piece.planes[1];
  if (!back || !back.material.map) return;
  const img = back.material.map.image;
  const aspect = img.width / img.height;
  back.scale.set(piece.h * aspect, piece.h, 1);
  back.position.y = piece.h / 2 - 0.004;
  if (front) front.position.y = piece.h / 2 - 0.004;
}

// a museum label on the face of each pedestal
function makeLabel(piece) {
  const { p, x, z, side } = piece;
  const draw = () => canvasTexture(640, 220, (g, w, h) => {
    g.fillStyle = '#f7f6f2';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2f3338';
    g.font = '500 40px Inter, sans-serif';
    g.fillText(p.name, 34, 74, w - 68);
    g.fillStyle = '#6b7076';
    g.font = '22px Michroma, sans-serif';
    g.fillText((p.type || '').toUpperCase(), 34, 120, w - 68);
    g.fillStyle = '#2f3338';
    g.font = '500 30px Inter, sans-serif';
    const price = Shop.price(p);
    g.fillText(price, 34, 180);
    if (p.status === 'sold' || p.status === 'reserved') {
      const px = 34 + g.measureText(price).width + 30;
      g.beginPath();
      g.arc(px, 170, 11, 0, Math.PI * 2);
      if (p.status === 'sold') { g.fillStyle = '#c8102e'; g.fill(); }
      else { g.strokeStyle = '#c8102e'; g.lineWidth = 4; g.stroke(); }
      g.fillStyle = '#6b7076';
      g.font = '24px Inter, sans-serif';
      g.fillText(p.status === 'sold' ? 'Sold' : 'Reserved', px + 24, 179);
    }
  });
  const mat = new THREE.MeshStandardMaterial({ map: draw(), roughness: 0.6 });
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.103), mat);
  label.position.set(x - side * (PED_W / 2 + 0.002), 0.84, z);
  label.rotation.y = -side * Math.PI / 2;
  scene.add(label);
  // redraw once the fonts have arrived
  document.fonts.ready.then(() => { mat.map.dispose(); mat.map = draw(); mat.needsUpdate = true; });
}

// ── On the walls ────────────────────────────────────────────────────────────
const frameMat = new THREE.MeshStandardMaterial({ color: '#26282b', roughness: 0.5, metalness: 0.2 });
const works = Array.from({ length: 8 }, (_, k) => `./images/work-0${k + 1}.jpg`);
works.forEach((src, k) => {
  const row = Math.floor(k / 2);
  const side = k % 2 === 0 ? -1 : 1;
  const z = FIRST_Z - row * GAP;
  if (z < Z_BACK + 1.5) return;
  const x = side * (ROOM_W / 2 - 0.03);
  const ry = -side * Math.PI / 2;
  const w = 0.72, h = 1.08, y = 1.72;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.04), frameMat);
  frame.position.set(x, y, z);
  frame.rotation.y = ry;
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex(src), toneMapped: false, color: '#f0f0f0' }));
  pic.position.set(x - side * 0.022, y, z);
  pic.rotation.y = ry;
  const look = { x, y, z };
  const stand = { x: x - side * 2.4, z };
  pic.userData = frame.userData = { kind: 'wall', look, stand };
  scene.add(frame, pic);
  clickable.push(pic, frame);
});

// the studio video on the far wall
const video = document.createElement('video');
video.src = './images/vid.mp4';
video.muted = true;
video.loop = true;
video.playsInline = true;
video.setAttribute('playsinline', '');
video.play().catch(() => {});
const vtex = new THREE.VideoTexture(video);
vtex.colorSpace = THREE.SRGBColorSpace;
{
  const w = 3.2, h = 1.8, y = 1.85, z = Z_BACK + 0.03;
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.05), frameMat);
  bezel.position.set(0, y, z);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: vtex, toneMapped: false }));
  screen.position.set(0, y, z + 0.027);
  const look = { x: 0, y, z };
  screen.userData = bezel.userData = { kind: 'wall', look, stand: { x: 0, z: z + 4.2 } };
  scene.add(bezel, screen);
  clickable.push(screen, bezel);
}

// a ring on the floor where you would walk to
const marker = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.2, 40),
  new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false }));
marker.rotation.x = -Math.PI / 2;
marker.visible = false;
scene.add(marker);

// ── Camera ──────────────────────────────────────────────────────────────────
const cam = { x: 0, y: EYE, z: 3.4, yaw: 0, pitch: -0.08 };
let mode = 'roam';          // roam | focus | close
let cur = -1;               // the piece being looked at
let orbit = 0;              // how far round the piece you have walked
let tween = null;

function applyCamera() {
  const cp = Math.cos(cam.pitch);
  camera.position.set(cam.x, cam.y, cam.z);
  camera.lookAt(cam.x - Math.sin(cam.yaw) * cp, cam.y + Math.sin(cam.pitch), cam.z - Math.cos(cam.yaw) * cp);
}

function aim(from, to) {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}

function moveTo(to, speed = 1.6) {
  const d = Math.hypot(to.x - cam.x, to.z - cam.z);
  let dyaw = to.yaw - cam.yaw;
  while (dyaw > Math.PI) dyaw -= 2 * Math.PI;
  while (dyaw < -Math.PI) dyaw += 2 * Math.PI;
  const dur = reduceMotion ? 0 : clamp(d / speed + Math.abs(dyaw) * 0.25, 0.5, 2.6);
  tween = { from: { ...cam }, to: { ...to, yaw: cam.yaw + dyaw }, t0: performance.now(), dur };
}

function stepTween(now) {
  if (!tween) return;
  const t = tween.dur ? clamp((now - tween.t0) / 1000 / tween.dur, 0, 1) : 1;
  const e = easeInOut(t);
  for (const k of ['x', 'y', 'z', 'yaw', 'pitch']) cam[k] = tween.from[k] + (tween.to[k] - tween.from[k]) * e;
  if (t >= 1) tween = null;
}

// where to stand to look at a piece
function viewOf(piece, how, around) {
  const a0 = Math.atan2(-piece.side, 0);          // facing out into the aisle
  const a = a0 + around;
  const centre = { x: piece.x, y: PED_H + piece.h * 0.5, z: piece.z };
  const R = how === 'close' ? 0.55 + piece.w * 0.9 : 1.85;
  const y = how === 'close' ? centre.y + 0.1 : EYE - 0.05;
  const pos = { x: piece.x + Math.sin(a) * R, y, z: piece.z + Math.cos(a) * R };
  pos.x = clamp(pos.x, -ROOM_W / 2 + 0.4, ROOM_W / 2 - 0.4);
  return { ...pos, ...aim(pos, centre) };
}

// ── Modes ───────────────────────────────────────────────────────────────────
const card = $('card');

function focus(i, how = 'focus') {
  if (!pieces.length) return;
  i = ((i % pieces.length) + pieces.length) % pieces.length;
  if (i !== cur) orbit = 0;
  cur = i;
  mode = how;
  moveTo(viewOf(pieces[i], how, orbit), how === 'close' ? 1.2 : 1.8);
  try { sessionStorage.setItem('gallery-piece', pieces[i].p.id); } catch (e) { /* storage unavailable */ }
  showCard();
  doneHelp();
}

function roam() {
  mode = 'roam';
  cur = -1;
  card.classList.remove('is-open');
  updateCount();
}

function back() {
  if (mode === 'close') focus(cur, 'focus');
  else if (mode === 'focus') roam();
}

function showCard() {
  const piece = pieces[cur];
  if (!piece) return;
  const p = piece.p;
  $('cardType').textContent = p.type;
  $('cardName').textContent = p.name;
  $('cardMeta').textContent = [p.dimensions, p.material].filter(Boolean).join(' · ');
  const price = $('cardPrice');
  price.textContent = Shop.price(p);
  if (p.status === 'sold' || p.status === 'reserved') {
    const dot = document.createElement('span');
    dot.className = 'dot' + (p.status === 'reserved' ? ' is-reserved' : '');
    price.append(dot, p.status === 'sold' ? 'Sold' : 'Reserved');
  }
  $('cardOpen').href = pageFor(p);
  $('cardCloser').textContent = mode === 'close' ? 'Step back' : 'Take a closer look';
  card.classList.add('is-open');
  updateCount();
}

function updateCount() {
  $('count').textContent = cur >= 0
    ? `${cur + 1} / ${pieces.length} · ${pieces[cur].p.name}`
    : `Gallery · ${pieces.length} pieces`;
}

function open(i) {
  window.location.href = pageFor(pieces[i].p);
}

function nearestAhead() {
  let best = 0, bestD = Infinity;
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
  pieces.forEach((pc, i) => {
    const dx = pc.x - cam.x, dz = pc.z - cam.z;
    const d = Math.hypot(dx, dz) - (dx * fx + dz * fz) * 0.6;
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

$('cardClose').addEventListener('click', back);
$('cardCloser').addEventListener('click', () => focus(cur, mode === 'close' ? 'focus' : 'close'));
$('prev').addEventListener('click', () => focus(cur < 0 ? nearestAhead() : cur - 1));
$('next').addEventListener('click', () => focus(cur < 0 ? nearestAhead() : cur + 1));

// ── Help ────────────────────────────────────────────────────────────────────
const help = $('help');
help.textContent = isTouch
  ? 'Drag to look · tap the floor to walk · tap a piece'
  : 'Drag to look · W A S D or click the floor to walk · click a piece';
let helpTimer = setTimeout(doneHelp, 9000);
function doneHelp() { clearTimeout(helpTimer); help.classList.add('is-done'); }

// ── Pointer ─────────────────────────────────────────────────────────────────
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const tip = $('tip');

function pick(cx, cy) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(clickable, false);
  for (const h of hits) {
    const u = h.object.userData;
    if (!h.object.visible) continue;
    // see through the transparent corners of a cut-out
    if (u.kind === 'piece' && h.object.geometry.type === 'PlaneGeometry' && h.uv && h.object.material.map) {
      const img = h.object.material.map.image;
      if (img && !alphaAt(img, h.uv)) continue;
    }
    return h;
  }
  return null;
}

// read a cut-out's transparency so clicks pass through its empty corners
const alphaCache = new Map();
function alphaAt(img, uv) {
  let a = alphaCache.get(img);
  if (!a) {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, 64, 64);
    a = g.getImageData(0, 0, 64, 64).data;
    alphaCache.set(img, a);
  }
  const x = clamp(Math.floor(uv.x * 64), 0, 63), y = clamp(Math.floor((1 - uv.y) * 64), 0, 63);
  return a[(y * 64 + x) * 4 + 3] > 40;
}

let down = null;
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId);
  down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false };
  video.play().catch(() => {});
});

canvas.addEventListener('pointermove', (e) => {
  if (down) {
    const dx = e.clientX - down.lx, dy = e.clientY - down.ly;
    down.lx = e.clientX; down.ly = e.clientY;
    if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) down.moved = true;
    if (!down.moved) return;
    tween = null;
    doneHelp();
    if (mode === 'roam') {
      cam.yaw += dx * 0.0042;
      cam.pitch = clamp(cam.pitch + dy * 0.0035, -0.7, 0.6);
    } else {
      // walk round the piece
      orbit -= dx * 0.007;
      Object.assign(cam, viewOf(pieces[cur], mode, orbit));
    }
    tip.classList.remove('is-on');
    marker.visible = false;
    return;
  }
  if (isTouch) return;
  hover(e.clientX, e.clientY);
});

function hover(cx, cy) {
  const h = pick(cx, cy);
  const u = h ? h.object.userData : {};
  canvas.classList.toggle('is-pointing', u.kind === 'piece' || u.kind === 'wall');
  if (u.kind === 'piece') {
    const p = pieces[u.index].p;
    tip.textContent = p.name + (p.status === 'sold' ? ' · Sold' : '');
    tip.style.transform = `translate(${cx + 16}px, ${cy + 14}px)`;
    tip.classList.add('is-on');
  } else tip.classList.remove('is-on');
  if (u.kind === 'floor' && mode === 'roam') {
    marker.position.set(h.point.x, 0.004, h.point.z);
    marker.visible = true;
  } else marker.visible = false;
}

canvas.addEventListener('pointerup', (e) => {
  if (!down) return;
  const wasDrag = down.moved;
  down = null;
  if (wasDrag) return;
  const h = pick(e.clientX, e.clientY);
  if (!h) return;
  const u = h.object.userData;
  if (u.kind === 'piece') {
    const i = u.index;
    if (cur === i && mode === 'close') open(i);
    else if (cur === i && mode === 'focus') focus(i, 'close');
    else focus(i, 'focus');
  } else if (u.kind === 'wall') {
    roam();
    const stand = { x: u.stand.x, y: EYE, z: u.stand.z };
    moveTo({ ...stand, ...aim(stand, u.look) });
    doneHelp();
  } else if (u.kind === 'floor') {
    roam();
    const to = keepOut({ x: h.point.x, z: h.point.z });
    moveTo({ x: to.x, y: EYE, z: to.z, yaw: cam.yaw, pitch: cam.pitch * 0.5 });
    doneHelp();
  }
});

canvas.addEventListener('pointerleave', () => { tip.classList.remove('is-on'); marker.visible = false; });

// keep out of the walls and the pedestals
function keepOut(pt) {
  pt.x = clamp(pt.x, -ROOM_W / 2 + 0.5, ROOM_W / 2 - 0.5);
  pt.z = clamp(pt.z, Z_BACK + 0.6, Z_FRONT - 0.6);
  for (const pc of pieces) {
    const dx = pt.x - pc.x, dz = pt.z - pc.z, d = Math.hypot(dx, dz);
    if (d < 0.8) {
      const k = 0.8 / (d || 1);
      pt.x = pc.x + (d ? dx : 1) * k;
      pt.z = pc.z + (d ? dz : 0) * k;
    }
  }
  return pt;
}

// ── Keyboard ────────────────────────────────────────────────────────────────
const keys = new Set();
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target.closest && e.target.closest('a, button') && (e.key === 'Enter' || e.key === ' ')) return;
  const k = e.key.toLowerCase();
  if (mode !== 'roam') {
    if (k === 'arrowright' || k === ']') { focus(cur + 1); e.preventDefault(); return; }
    if (k === 'arrowleft' || k === '[') { focus(cur - 1); e.preventDefault(); return; }
    if (k === 'escape' || k === 'arrowdown' || k === 'backspace') { back(); e.preventDefault(); return; }
    if (k === 'enter') {
      if (mode === 'focus') focus(cur, 'close'); else open(cur);
      e.preventDefault();
      return;
    }
    if (['w', 'a', 's', 'd', 'arrowup'].includes(k)) roam(); else return;
  }
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
    keys.add(k);
    tween = null;
    doneHelp();
    e.preventDefault();
  } else if (k === 'enter') {
    focus(nearestAhead());
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

function walk(dt) {
  if (!keys.size) return;
  const f = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
  const s = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0);
  const turn = (keys.has('arrowleft') ? 1 : 0) - (keys.has('arrowright') ? 1 : 0);
  cam.yaw += turn * 1.6 * dt;
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
  const speed = 2.2 * dt;
  const pt = keepOut({ x: cam.x + (fx * f - fz * s) * speed, z: cam.z + (fz * f + fx * s) * speed });
  cam.x = pt.x; cam.z = pt.z;
}

// ── Frame ───────────────────────────────────────────────────────────────────
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 70 : 58;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  stepTween(now);
  walk(dt);
  applyCamera();

  // each piece turns to face you; from behind, its second photograph shows
  for (const pc of pieces) {
    const dx = cam.x - pc.x, dz = cam.z - pc.z;
    pc.group.rotation.y = Math.atan2(dx, dz);
    if (pc.planes[1] && pc.planes[1].material.map) {
      const facing = (dx * -pc.side) / (Math.hypot(dx, dz) || 1);   // 1 = from the aisle, -1 = from behind
      const behind = facing < -0.15;
      pc.planes[0].visible = !behind;
      pc.planes[1].visible = behind;
    }
  }
  marker.material.opacity = 0.55 + 0.25 * Math.sin(now / 300);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// back from a piece's page: stand where you were
let returning = null;
try { returning = sessionStorage.getItem('gallery-piece'); } catch (e) { /* storage unavailable */ }
const ri = pieces.findIndex((pc) => pc.p.id === returning);
if (ri >= 0) {
  cur = ri; mode = 'focus';
  Object.assign(cam, viewOf(pieces[ri], 'focus', 0));
  showCard();
  doneHelp();
} else updateCount();

applyCamera();
requestAnimationFrame(frame);

const lift = () => veil.classList.add('is-gone');
manager.onLoad = lift;
setTimeout(lift, 3500);
