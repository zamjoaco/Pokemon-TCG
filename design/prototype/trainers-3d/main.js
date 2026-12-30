// Trial: the trainers and their platforms of the match board in 3D, over the arena and under the cards.
// Built into js/pages/trainers-3d.js (see README.md). The trainer is made in code (trainer.js); the final one may be another model.
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { BROWN_INK, bake, outlineMaterial, part, toon } from './look.js';
import { buildTrainer } from './trainer.js';
import * as Stone from './stone.js';
import { broken, crackable, topCracks, sideCracks, stepCracks } from './cracks.js';

const viewport = document.querySelector('.bd-viewport');
const canvas = document.createElement('canvas');
canvas.className = 't3d';
canvas.setAttribute('aria-hidden', 'true');
viewport.append(canvas);

// Without WebGL nothing is built: the board keeps the 2D figures and the page stays clean.
let renderer = null;
function createRenderer() {
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' }); }
  catch { canvas.remove(); return false; }
  renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.autoClear = false;
  return true;
}

/* ---------- Platform ---------- */
// The stone and its cracks are the same for both platforms: painted once, and only the materials go per platform.
let sheets = null;
const stoneSheets = () => sheets ??= {
  lower: [Stone.lowerSide(), sideCracks(13)], upper: [Stone.upperSide(), sideCracks(47)],
  top: [Stone.top(), topCracks()], tread: [Stone.tread(), stepCracks(31)], riser: [Stone.step(), stepCracks(58)]
};

function buildPlatform() {
  const group = new THREE.Group();
  const ink = outlineMaterial(0.014);
  const sheet = stoneSheets();
  const painted = ([map, cracks], shade = 0xffffff) => crackable(toon(shade, { map }), cracks);
  const top = painted(sheet.top), tread = painted(sheet.tread), riser = painted(sheet.riser, 0xc9ced2);
  const stone = [painted(sheet.lower), painted(sheet.upper), top, tread, riser];
  const crease = new LineMaterial({ color: 0x23272d, linewidth: 0.017, worldUnits: true });
  const tier = (radius, height, y, sides) => part(group, new THREE.CylinderGeometry(radius, radius, height, 8).toNonIndexed(), [sides, top, top], ink, [0, y, 0], [0, Math.PI / 8, 0]);
  for (const mesh of [tier(1.18, 0.24, 0.12, stone[0]), tier(0.93, 0.26, 0.37, stone[1])]) { mesh.geometry.computeVertexNormals(); }
  [[0.36, 1.0], [0.22, 1.13], [0.09, 1.26]].forEach(([height, z]) => part(group, new THREE.BoxGeometry(0.78, height, 0.3), [riser, riser, tread, tread, riser, riser], ink, [0, height / 2, z]));
  // The outline only covers the silhouette: the inner edges are drawn apart
  const lines = group.children.flatMap((mesh) => { mesh.updateMatrix(); return [...new THREE.EdgesGeometry(mesh.geometry, 20).applyMatrix4(mesh.matrix).attributes.position.array]; });
  bake(group);
  group.userData.solid = group.children.filter((mesh) => mesh.material !== ink);
  group.add(new LineSegments2(new LineSegmentsGeometry().setPositions(lines), crease));
  group.userData.stone = stone.map((material) => ({ material, base: material.color.clone() }));
  group.userData.top = 0.5;
  return group;
}

/* ---------- One small scene per trainer ---------- */
// Where the stone is inside each 2D platform image (without its painted shadow), so the 3D one covers the same floor.
const BOX = { me: [68 / 1380, 68 / 924, 1320 / 1380, 878 / 924], foe: [88 / 1330, 97 / 840, 1230 / 1330, 738 / 840] };
const SUN = 2.1;
const FILL = 1.35;
const LAVA = [0, 0, 0.6, 1.8, 2.8, 4];
const STONE = [1, 0.84, 0.71, 0.61, 0.54, 0.46];

function createActor(name, { colors, pitch, facing, turn, size }) {
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xfff3df, SUN);
  sun.position.set(-2.4, 4.2, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2.6, bottom: -1.6, near: 0.5, far: 10 });
  sun.shadow.bias = -0.004;
  sun.shadow.normalBias = 0.05;
  sun.shadow.autoUpdate = false; // draw() asks for it
  const fill = new THREE.HemisphereLight(0xdfeaf5, 0x8a6a50, FILL);
  const lava = new THREE.PointLight(0xff6a1f, 0, 6, 1.2);
  lava.position.set(1.7, 0.1, 1.2);
  scene.add(sun, fill, lava);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShadowMaterial({ opacity: 0.34 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const platform = buildPlatform();
  platform.rotation.y = turn;
  scene.add(floor, platform);
  const camera = new THREE.PerspectiveCamera(16, 1, 1, 40);
  camera.position.set(0, 0.9 + Math.sin(pitch) * 13, Math.cos(pitch) * 13);
  camera.lookAt(0, 0.9, 0);
  camera.updateMatrixWorld(); // place() projects with it before the first render
  const actor = { name, scene, camera, platform, sun, fill, lava, rect: null, trainer: null };
  actor.trainer = buildTrainer(colors);
  const { root } = actor.trainer;
  root.position.y = platform.userData.top;
  root.scale.setScalar(size);
  root.rotation.y = facing;
  scene.add(root);
  return actor;
}

// You stand with your back to us, turned to the rival; the rival looks back at you.
let actors = null;
const createActors = () => ({
  me: createActor('me', { colors: { vest: 0xbd4433, pants: 0x6c9fb6, hair: 0x5a4034, strap: 0xd2a448, pack: 0xa07a46 }, pitch: 0.42, facing: Math.PI - 0.5, turn: -0.12, size: 0.96 }),
  foe: createActor('foe', { colors: { vest: 0x44709f, pants: 0x6a6c7c, hair: 0x3d3338, strap: 0xc9c8c2, pack: 0x858a90 }, pitch: 0.34, facing: -0.42, turn: 0.14, size: 0.79 })
});

/* ---------- Placing: the 3D platform takes the box of the 2D one, which board.js already keeps off the circle ---------- */
const corner = new THREE.Vector3();
function bounds(actor) {
  const box = { x0: 9, x1: -9, y0: 9, y1: -9 };
  actor.scene.updateMatrixWorld(true);
  actor.platform.userData.solid.forEach((mesh) => {
    const p = mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      corner.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld).project(actor.camera);
      box.x0 = Math.min(box.x0, corner.x); box.x1 = Math.max(box.x1, corner.x);
      box.y0 = Math.min(box.y0, corner.y); box.y1 = Math.max(box.y1, corner.y);
    }
  });
  return box;
}

function place(actor) {
  const flat = viewport.querySelector(actor.name === 'me' ? '.bd-trainer--me .bd-platform' : '.bd-trainer--foe .bd-platform');
  const shaken = flat.style.translate; // a quake moves it, and that is added on every frame
  flat.style.translate = '';
  const image = flat.getBoundingClientRect();
  flat.style.translate = shaken;
  const [l, t, r, b] = BOX[actor.name];
  const stone = { x0: image.x + l * image.width, x1: image.x + r * image.width, y0: image.y + t * image.height, y1: image.y + b * image.height };
  const w = stone.x1 - stone.x0;
  // Room for the figure above and the shadow at the right
  const rect = { x: stone.x0 - w * 0.15, y: stone.y1 - w * 1.5, w: w * 1.45, h: w * 1.58 };
  const { camera } = actor;
  camera.aspect = rect.w / rect.h;
  camera.zoom = 1;
  camera.updateProjectionMatrix();
  let box = bounds(actor);
  camera.zoom = (2 * w / rect.w) / (box.x1 - box.x0);
  camera.updateProjectionMatrix();
  box = bounds(actor);
  camera.projectionMatrix.elements[8] -= (2 * (stone.x0 - rect.x) / rect.w - 1) - box.x0;
  camera.projectionMatrix.elements[9] -= (1 - 2 * (stone.y1 - rect.y) / rect.h) - box.y0;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  actor.rect = rect;
}

function layout() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  Object.values(actors).forEach(place);
  still = true;
}

/* ---------- Ranked: the platform loses light with the arena, and the lava lights both ---------- */
const between = (list, at) => { const i = Math.min(Math.floor(at), list.length - 2); return list[i] + (list[i + 1] - list[i]) * (at - i); };
function light(level) {
  const dim = between(STONE, level);
  Object.values(actors).forEach((actor) => {
    actor.platform.userData.stone.forEach(({ material, base }) => material.color.copy(base).multiplyScalar(0.35 + 0.65 * dim));
    actor.sun.intensity = SUN * (0.3 + 0.7 * dim);
    actor.fill.intensity = FILL * (0.45 + 0.55 * dim);
    actor.lava.intensity = between(LAVA, level);
  });
  broken.value = level / 5;
}

const START = 0.4, LENGTH = 3.6; // seconds of the quake in each change video (see board-ranked.js)

// The damage goes from one stage to the next during the quake of the change video, and follows its clock.
const arena = { from: 0, to: 0, level: 0, shake: [0, 0] };
function follow() {
  const stage = Number(viewport.dataset.stage || 0);
  if (stage !== arena.to) { arena.from = arena.level; arena.to = stage; }
  const video = stage ? viewport.querySelector(`.bd-arena[data-stage="${stage}"] video[src*="change"]`) : null;
  const time = video ? video.currentTime : Infinity;
  const level = arena.from + (arena.to - arena.from) * THREE.MathUtils.clamp((time - START) / LENGTH, 0, 1);
  arena.shake = video ? PD.quakeAt(time) : [0, 0];
  if (level !== arena.level) { arena.level = level; light(level); }
  return time < START + LENGTH;
}

/* ---------- Loop ---------- */
let on = false;
let frame = 0;
let still = true; // draw one frame even without motion
let drawn = 0;
let shadows = false;
const CAP = 1000 / 30 - 4; // the figures move slowly: 30 per second look the same and cost half

const isQuiet = () => viewport.classList.contains('no-motion') || PD.reducedMotion.matches;

// Slow-match check: from half a second after the first frame, the page must keep 45 frames per second
// on average for 3 seconds; if not, the board goes back to 2D. Hiding the tab starts the count again.
const WATCH = { delay: 500, length: 3000, fps: 45 };
let watch = null;
function watched(now) {
  if (!watch || !watch.from || now < watch.from) return false;
  watch.frames++;
  if (now - watch.from < WATCH.length) return false;
  const slow = watch.frames / ((now - watch.from) / 1000) < WATCH.fps;
  watch = null;
  if (slow) show(false, 'slow');
  return slow;
}

function draw(now) {
  frame = requestAnimationFrame(draw);
  if (watched(now)) return;
  const quiet = isQuiet();
  if (quiet && !still) return;
  const quake = follow();
  const busy = Object.values(actors).some((actor) => actor.trainer.busy); // a fast gesture needs every frame
  if (!still && !quake && !busy && now - drawn < CAP) return;
  const step = Math.min(0.1, (now - drawn) / 1000);
  drawn = now;
  shadows = still || !shadows; // every other frame: they barely move, and they cost as much as the figure
  still = false;
  const art = parseFloat(viewport.style.getPropertyValue('--arena-w')) / 1262;
  renderer.setScissorTest(false);
  renderer.clear();
  renderer.setScissorTest(true);
  for (const actor of Object.values(actors)) {
    actor.sun.shadow.needsUpdate = shadows;
    if (quiet) actor.trainer.rest();
    actor.trainer.update(quiet ? 0 : now / 1000, quiet ? 0 : step, arena.shake);
    // Same pixels as the floor of the art, so the stone never slides on it
    const { w, h } = actor.rect, x = actor.rect.x + arena.shake[0] * art, y = actor.rect.y + arena.shake[1] * art;
    renderer.setViewport(x, window.innerHeight - y - h, w, h);
    renderer.setScissor(x, window.innerHeight - y - h, w, h);
    renderer.render(actor.scene, actor.camera);
  }
  if (watch && !watch.from) { watch.from = performance.now() + WATCH.delay; watch.frames = 0; }
}

// Performance mode always shows the 2D figures: on a slow computer the 3D keeps the browser busy.
// The reason says why it is off (lost, slow) so the settings can tell the player.
let wanted = false;
function show(next, reason = '') {
  if (!reason) wanted = next;
  if (reason === 'slow') wanted = false; // it stays off, even if the graphics card drops the 3D and restores it
  const lost = renderer.getContext().isContextLost();
  next = next && !document.documentElement.hasAttribute('data-performance') && !lost;
  if (next !== on) {
    on = next;
    viewport.classList.toggle('is-3d', on);
    cancelAnimationFrame(frame);
    watch = on ? {} : null;
    if (on) { layout(); frame = requestAnimationFrame(draw); }
  }
  document.dispatchEvent(new CustomEvent('pd:trainers3d', { detail: { on, reason: reason || (wanted && lost ? 'lost' : '') } }));
}
// The graphics card dropped the 3D: the 2D figures cover at once, and the 3D comes back when it is restored.
canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); if (on) show(false, 'lost'); });
document.addEventListener('visibilitychange', () => { if (watch) watch = {}; });
canvas.addEventListener('webglcontextrestored', () => { if (wanted) show(true); });

window.addEventListener('resize', () => { if (on) layout(); });
document.addEventListener('pd:attack', (event) => { if (on && !isQuiet()) actors[event.detail.side].trainer.command(); });
new MutationObserver(() => { still = true; }).observe(viewport, { attributes: true, attributeFilter: ['data-stage', 'class'] });
PD.reducedMotion.addEventListener('change', () => { still = true; }); // the system setting changes no class
// Same hint as the 2D figure: the rival lights up on hover and on keyboard focus, and opens the profile
function hint() {
  if (!actors) return;
  const rival = viewport.querySelector('.bd-rival');
  const lit = !!rival && (rival.matches(':hover') || rival.matches(':focus-visible'));
  actors.foe.trainer.ink.color.set(lit ? 0xff6a3a : BROWN_INK);
  still = true;
}
for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout']) viewport.addEventListener(type, () => requestAnimationFrame(hint));

if (createRenderer()) {
  actors = createActors();
  light(0);
  // The shaders compile in the background before the first 3D frame, so the board does not freeze on it.
  const ready = Promise.all(Object.values(actors).map((actor) => renderer.compileAsync(actor.scene, actor.camera))).catch(() => {});
  PD.trainers3d = { show, ready, get actors() { return actors; }, arena };
}
