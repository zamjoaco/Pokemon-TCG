// Trial: the trainers and their platforms of the match board in 3D, over the arena and under the cards.
// Built into js/pages/trainers-3d.js (see README.md). The trainer is a stand-in made in code; the final one is another model.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import * as Stone from './stone.js';
import { broken, crackable, topCracks, sideCracks, stepCracks } from './cracks.js';

const INK = 0x16120f;
const viewport = document.querySelector('.bd-viewport');
const canvas = document.createElement('canvas');
canvas.className = 't3d';
canvas.setAttribute('aria-hidden', 'true');
viewport.append(canvas);

const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
renderer.setClearColor(0, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.autoClear = false;

/* ---------- Look: three flat tones and an ink outline, like the drawn arena ---------- */
const tones = new THREE.DataTexture(new Uint8Array([95, 175, 255]), 3, 1, THREE.RedFormat);
tones.minFilter = tones.magFilter = THREE.NearestFilter;
tones.needsUpdate = true;
const toon = (color, extra) => new THREE.MeshToonMaterial({ color, gradientMap: tones, ...extra });

function outlineMaterial(width) {
  const material = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${width.toFixed(4)};`);
  };
  material.customProgramCacheKey = () => 'ink' + width;
  return material;
}

// Shared normals, so the outline does not open at hard edges.
function smooth(geometry) {
  const copy = geometry.clone();
  copy.deleteAttribute('normal');
  copy.deleteAttribute('uv');
  const merged = mergeVertices(copy, 1e-3);
  merged.computeVertexNormals();
  return merged;
}

function part(parent, geometry, material, ink, [x = 0, y = 0, z = 0] = [], [rx = 0, ry = 0, rz = 0] = []) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = mesh.receiveShadow = true;
  if (ink) mesh.add(new THREE.Mesh(smooth(geometry), ink));
  parent.add(mesh);
  return mesh;
}

// One mesh per material and moving group, instead of one per part: far fewer draw calls.
function bake(group) {
  const buckets = new Map();
  for (const mesh of [...group.children]) {
    if (!mesh.isMesh) { bake(mesh); continue; }
    mesh.updateMatrix();
    for (const [source, casts] of [[mesh, mesh.castShadow], ...mesh.children.map((hull) => [hull, false])]) {
      const whole = (source.geometry.index ? source.geometry.toNonIndexed() : source.geometry.clone()).applyMatrix4(mesh.matrix);
      const many = Array.isArray(source.material);
      for (const { start, count, materialIndex } of many ? whole.groups : [{ start: 0, count: Infinity, materialIndex: 0 }]) {
        const material = many ? source.material[materialIndex] : source.material;
        const geometry = new THREE.BufferGeometry();
        for (const name of material.map ? ['position', 'normal', 'uv'] : ['position', 'normal']) {
          const { array, itemSize } = whole.attributes[name];
          geometry.setAttribute(name, new THREE.BufferAttribute(array.slice(start * itemSize, (start + count) * itemSize), itemSize));
        }
        const key = material.uuid + casts;
        if (!buckets.has(key)) buckets.set(key, { material, casts, parts: [] });
        buckets.get(key).parts.push(geometry);
      }
    }
    group.remove(mesh);
  }
  for (const { material, casts, parts } of buckets.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(parts), material);
    mesh.castShadow = casts;
    mesh.receiveShadow = material.isMeshToonMaterial === true;
    group.add(mesh);
  }
}

/* ---------- Platform ---------- */
function buildPlatform() {
  const group = new THREE.Group();
  const ink = outlineMaterial(0.014);
  const painted = (map, cracks, shade = 0xffffff) => crackable(toon(shade, { map }), cracks);
  const top = painted(Stone.top(), topCracks()), tread = painted(Stone.tread(), stepCracks(31)), riser = painted(Stone.step(), stepCracks(58), 0xc9ced2);
  const stone = [painted(Stone.lowerSide(), sideCracks(13)), painted(Stone.upperSide(), sideCracks(47)), top, tread, riser];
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

/* ---------- Trainer made in code ---------- */
function limb(parent, from, to, radius, material, ink) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const mesh = part(parent, new THREE.CapsuleGeometry(radius, a.distanceTo(b), 4, 12), material, ink);
  mesh.position.copy(a).lerp(b, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return mesh;
}

function buildTrainer(colors) {
  const root = new THREE.Group();
  const ink = outlineMaterial(0.016);
  const m = {
    jacket: toon(colors.jacket), dark: toon(0x23262e), pants: toon(0x2b3346), skin: toon(0xd9a47c), hair: toon(colors.hair),
    trim: toon(0xe9e6de), pack: toon(0xb8862f), shoe: toon(0x1d2026)
  };
  // Wide stance, weight on the back leg
  for (const side of [-1, 1]) {
    const knee = [side * 0.21, 0.5, side * 0.05 + 0.07];
    limb(root, [side * 0.12, 0.92, 0], knee, 0.105, m.pants, ink);
    limb(root, knee, [side * 0.27, 0.13, side * 0.07], 0.085, m.pants, ink);
    part(root, new RoundedBoxGeometry(0.17, 0.13, 0.34, 3, 0.05), m.shoe, ink, [side * 0.28, 0.065, side * 0.07 + 0.06], [0, side * 0.3, 0]);
    part(root, new RoundedBoxGeometry(0.18, 0.04, 0.35, 2, 0.015), m.trim, null, [side * 0.28, 0.02, side * 0.07 + 0.06], [0, side * 0.3, 0]);
  }
  const torso = new THREE.Group();
  torso.position.y = 0.92;
  root.add(torso);
  // Jacket: broad shoulders, narrow waist
  const chest = part(torso, new THREE.CylinderGeometry(0.29, 0.19, 0.56, 16), m.jacket, ink, [0, 0.3, 0]);
  chest.scale.z = 0.68;
  part(torso, new THREE.CylinderGeometry(0.2, 0.2, 0.08, 16), m.dark, ink, [0, 0.01, 0]).scale.z = 0.72;
  part(torso, new THREE.TorusGeometry(0.115, 0.045, 8, 18), m.trim, ink, [0, 0.6, 0.01], [Math.PI / 2 - 0.15, 0, 0]);
  part(torso, new RoundedBoxGeometry(0.035, 0.5, 0.03, 1, 0.01), m.trim, null, [0, 0.31, 0.175], [-0.12, 0, 0]);
  part(torso, new RoundedBoxGeometry(0.36, 0.44, 0.2, 3, 0.07), m.pack, ink, [0, 0.33, -0.26]);
  part(torso, new RoundedBoxGeometry(0.25, 0.17, 0.08, 2, 0.03), m.dark, ink, [0, 0.23, -0.37]);

  const arms = [-1, 1].map((side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.29, 0.5, 0);
    torso.add(shoulder);
    part(shoulder, new THREE.SphereGeometry(0.115, 16, 12), m.jacket, ink);
    limb(shoulder, [0, 0, 0], [side * 0.1, -0.27, -0.02], 0.082, m.jacket, ink);
    const elbow = new THREE.Group();
    elbow.position.set(side * 0.1, -0.27, -0.02);
    shoulder.add(elbow);
    limb(elbow, [0, 0, 0], [side * 0.01, -0.22, 0.1], 0.07, m.jacket, ink);
    part(elbow, new THREE.CylinderGeometry(0.082, 0.082, 0.05, 14), m.trim, ink, [side * 0.012, -0.24, 0.11], [-0.42, 0, 0]);
    part(elbow, new RoundedBoxGeometry(0.13, 0.14, 0.14, 3, 0.05), m.dark, ink, [side * 0.012, -0.33, 0.15], [-0.42, 0, 0]);
    return { side, shoulder, elbow };
  });

  const head = new THREE.Group();
  head.position.set(0, 0.64, 0.02);
  torso.add(head);
  part(head, new THREE.CylinderGeometry(0.07, 0.08, 0.12, 12), m.skin, ink, [0, 0, 0]);
  part(head, new THREE.SphereGeometry(0.175, 24, 18), m.skin, ink, [0, 0.2, 0.01]).scale.set(0.93, 1.08, 0.98);
  // Hair behind and at the sides, under the cap
  part(head, new THREE.SphereGeometry(0.19, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.68), m.hair, ink, [0, 0.205, -0.025], [-0.42, 0, 0]);
  for (let i = -2; i <= 2; i++) part(head, new THREE.ConeGeometry(0.05, 0.15, 6), m.hair, ink, [i * 0.065, 0.09, -0.16 + Math.abs(i) * 0.022], [Math.PI + 0.35, 0, i * 0.12]);
  // Cap low over the eyes
  part(head, new THREE.SphereGeometry(0.202, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), m.jacket, ink, [0, 0.245, 0], [0.1, 0, 0]);
  part(head, new THREE.CylinderGeometry(0.17, 0.17, 0.022, 24, 1, false, -Math.PI / 2, Math.PI), m.dark, ink, [0, 0.265, 0.12], [0.06, 0, 0]).castShadow = false; // it would leave the face black
  part(head, new THREE.CircleGeometry(0.055, 16), m.trim, null, [0, 0.335, 0.187], [-0.42, 0, 0]);
  // Eyes and brows: narrow, looking straight at the rival
  for (const side of [-1, 1]) {
    part(head, new RoundedBoxGeometry(0.05, 0.022, 0.012, 1, 0.005), m.shoe, null, [side * 0.066, 0.185, 0.178], [0, side * 0.3, side * 0.28]);
  }
  part(head, new RoundedBoxGeometry(0.06, 0.009, 0.01, 1, 0.003), m.shoe, null, [0.008, 0.098, 0.168], [0, 0, 0.1]);

  bake(root);

  let point = 0, sway = 0, lean = 0;
  return {
    root, materials: m, ink,
    command() { point = 1.6; },
    update(time, delta, [sx, sy] = [0, 0]) {
      // Braces against the quake: leans the other way, arms out
      sway += (Math.hypot(sx, sy) / 9 - sway) * Math.min(1, delta * 9);
      lean += (-sx * 0.028 - lean) * Math.min(1, delta * 14);
      point = Math.max(0, point - delta);
      const raise = THREE.MathUtils.smoothstep(Math.min(point / 0.35, (1.6 - point) / 0.22), 0, 1);
      const breath = Math.sin(time * 1.9);
      torso.scale.y = 1 + breath * 0.012;
      torso.rotation.set(0.07 + breath * 0.008 + sway * 0.22, Math.sin(time * 0.6) * 0.035 - colors.arm * raise * 0.25, lean);
      head.rotation.set(-0.06, Math.sin(time * 0.45) * 0.09 + colors.arm * raise * 0.2, 0);
      for (const { side, shoulder, elbow } of arms) {
        const up = side === colors.arm ? raise : 0;
        shoulder.rotation.set(-0.08 + breath * 0.02 - up * 1.6, 0, side * (0.1 + breath * 0.012) * (1 - up) + side * up * 0.75 + side * sway * 0.55 * (1 - up));
        elbow.rotation.x = -0.32 * (1 - up) + up * 0.4;
      }
    }
  };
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
const actors = {
  me: createActor('me', { colors: { jacket: 0xb52a1c, hair: 0x2a1d18, arm: -1 }, pitch: 0.42, facing: Math.PI - 0.5, turn: -0.12, size: 0.96 }),
  foe: createActor('foe', { colors: { jacket: 0x2f5fa8, hair: 0x1c1a22, arm: -1 }, pitch: 0.34, facing: -0.42, turn: 0.14, size: 0.79 })
};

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
const CAP = 1000 / 30 - 4; // the figures move slowly: 30 per second look the same and cost half

function draw(now) {
  frame = requestAnimationFrame(draw);
  const quiet = viewport.classList.contains('no-motion') || PD.reducedMotion.matches;
  if (quiet && !still) return;
  const quake = follow();
  if (!still && !quake && now - drawn < CAP) return;
  const step = Math.min(0.1, (now - drawn) / 1000);
  drawn = now;
  still = false;
  const art = parseFloat(viewport.style.getPropertyValue('--arena-w')) / 1262;
  renderer.setScissorTest(false);
  renderer.clear();
  renderer.setScissorTest(true);
  for (const actor of Object.values(actors)) {
    actor.trainer.update(quiet ? 0 : now / 1000, quiet ? 0 : step, arena.shake);
    // Same pixels as the floor of the art, so the stone never slides on it
    const { w, h } = actor.rect, x = actor.rect.x + arena.shake[0] * art, y = actor.rect.y + arena.shake[1] * art;
    renderer.setViewport(x, window.innerHeight - y - h, w, h);
    renderer.setScissor(x, window.innerHeight - y - h, w, h);
    renderer.render(actor.scene, actor.camera);
  }
}

// Performance mode always shows the 2D figures: on a slow computer the 3D keeps the browser busy.
function show(next) {
  next = next && !document.documentElement.hasAttribute('data-performance') && !renderer.getContext().isContextLost();
  if (next !== on) {
    on = next;
    viewport.classList.toggle('is-3d', on);
    cancelAnimationFrame(frame);
    if (on) { layout(); frame = requestAnimationFrame(draw); }
  }
  document.dispatchEvent(new CustomEvent('pd:trainers3d', { detail: on }));
}
new MutationObserver(() => { if (on) show(true); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-performance'] });
canvas.addEventListener('webglcontextlost', () => show(false));

window.addEventListener('resize', () => { if (on) layout(); });
document.addEventListener('pd:turn', (event) => actors[event.detail.turn % 2 ? 'me' : 'foe'].trainer.command());
new MutationObserver(() => { still = true; }).observe(viewport, { attributes: true, attributeFilter: ['data-stage', 'class'] });
// Same hint as the 2D figure: the rival opens the profile
viewport.addEventListener('pointerover', (event) => { actors.foe.trainer.ink.color.set(event.target.closest('.bd-rival') ? 0xff6a3a : INK); still = true; });

light(0);
PD.trainers3d = { show, actors, arena };
