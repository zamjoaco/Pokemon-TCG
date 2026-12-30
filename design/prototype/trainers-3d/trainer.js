// The trainer, made in code: cap, open collar, vest over a dark shirt, wide jeans and backpack.
// He stands with his arms loose, and points at the rival when his Pokémon attacks.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BROWN_INK, bake, painted, part, penMaterial } from './look.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { lerp, smoothstep } = THREE.MathUtils;

/* ---------- Shapes ---------- */
// Skin over a row of convex sections with the same number of points, closed at both ends.
function skin(sections) {
  const n = sections[0].length, points = sections.flat(), index = [];
  for (let i = 0; i < sections.length - 1; i++) {
    for (let j = 0; j < n; j++) {
      const a = i * n + j, b = i * n + (j + 1) % n;
      index.push(a, a + n, b, b, a + n, b + n);
    }
  }
  const last = points.length - n;
  for (let j = 1; j < n - 1; j++) index.push(0, j, j + 1, last, last + j + 1, last + j);
  // Turned inside out when the sections run the other way
  let volume = 0;
  for (let i = 0; i < index.length; i += 3) volume += points[index[i]].dot(V(0, 0, 0).crossVectors(points[index[i + 1]], points[index[i + 2]]));
  if (volume < 0) index.reverse();
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// Stack of ellipses: [y, radius x, radius z, center x, center z]
const stack = (rings, sides = 28) => skin(rings.map(([y, rx, rz, x = 0, z = 0]) =>
  Array.from({ length: sides }, (_, i) => { const a = i / sides * Math.PI * 2; return V(x + Math.sin(a) * rx, y, z + Math.cos(a) * rz); })));

// Upright piece that goes around the body; at(angle) gives its four corners as [radius, y]
const around = (from, to, steps, squash, at) => crisp(skin(Array.from({ length: steps + 1 }, (_, i) => {
  const a = lerp(from, to, i / steps);
  return at(a).map(([r, y]) => V(Math.sin(a) * r, y, Math.cos(a) * r * squash));
})));

// Flat band along a curve, facing away from the center of the body
function band(points, width, thick) {
  const curve = new THREE.CatmullRomCurve3(points);
  return crisp(skin(Array.from({ length: 25 }, (_, i) => {
    const p = curve.getPoint(i / 24), side = V(1, 0, 0), along = curve.getTangent(i / 24);
    side.addScaledVector(along, -side.dot(along)).normalize();
    const out = V(0, 0, 0).crossVectors(along, side).normalize();
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, o]) => p.clone().addScaledVector(side, s * width / 2).addScaledVector(out, o * thick / 2));
  })));
}

// Pen strokes on a stack, thin at both ends: points are [angle, y], the angle from the front. With shade, a soft fold under the line.
const pen = new THREE.MeshBasicMaterial({ color: BROWN_INK, side: THREE.DoubleSide });
const fold = new THREE.MeshBasicMaterial({ color: 0x3b2036, side: THREE.DoubleSide, transparent: true, opacity: 0.26, depthWrite: false });
function strokes(parent, rings, list, { mirror = 1, width = 0.009, shade = true } = {}) {
  const on = (angle, y, lift) => {
    const i = Math.max(0, Math.min(rings.length - 2, rings.findLastIndex((ring) => ring[0] <= y)));
    const t = (y - rings[i][0]) / (rings[i + 1][0] - rings[i][0]);
    const [rx, rz, x, z] = [1, 2, 3, 4].map((k) => lerp(rings[i][k] ?? 0, rings[i + 1][k] ?? 0, t));
    return V(x + Math.sin(angle) * (rx + lift), y, z + Math.cos(angle) * (rz + lift));
  };
  const ribbon = (points, wide, lift, material, drop) => {
    const curve = new THREE.CatmullRomCurve3(points.map(([a, y]) => V(a * mirror, y - drop, 0)));
    const position = [], index = [], normal = [];
    for (let i = 0; i <= 14; i++) {
      const p = curve.getPoint(i / 14), along = curve.getTangent(i / 14), half = wide / 2 * Math.sin(Math.PI * (0.06 + 0.88 * i / 14)) ** 0.8;
      // Across the stroke, in units of length: an angle is about a tenth of its arc
      const ax = along.x * 0.13, ay = along.y, long = Math.hypot(ax, ay) || 1;
      for (const s of [-1, 1]) {
        const q = on(p.x - s * ay / long * half / 0.13, p.y + s * ax / long * half, lift);
        position.push(q.x, q.y, q.z); normal.push(Math.sin(p.x), 0, Math.cos(p.x));
      }
      if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setIndex(index);
    part(parent, geometry, material, null).castShadow = false;
  };
  for (const points of list) {
    if (shade) ribbon(points, width * 4.5, 0.004, fold, 0.014);
    ribbon(points, width, 0.006, pen, 0);
  }
}

function crisp(geometry) {
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/* ---------- Drawings laid on the front of a shape ---------- */
function drawing(size, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  g.scale(size / 100, size / 100);
  g.lineCap = g.lineJoin = 'round';
  paint(g);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return painted(0xffffff, { map, transparent: true, depthWrite: false });
}

// Copies the front of a shape, a hair above it, with the drawing projected on [x0, y0, x1, y1]
function decal(parent, geometry, material, [x0, y0, x1, y1]) {
  const source = geometry.toNonIndexed(), { position: p, normal: n } = source.attributes;
  const position = [], normal = [], uv = [];
  for (let i = 0; i < p.count; i += 3) {
    if (n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2) < 0.45) continue;
    for (let j = i; j < i + 3; j++) {
      position.push(p.getX(j) + n.getX(j) * 0.003, p.getY(j) + n.getY(j) * 0.003, p.getZ(j) + n.getZ(j) * 0.003);
      normal.push(n.getX(j), n.getY(j), n.getZ(j));
      uv.push((p.getX(j) - x0) / (x1 - x0), (p.getY(j) - y0) / (y1 - y0));
    }
  }
  const front = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2]]) front.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  part(parent, front, material, null).castShadow = false;
}

const LINE = '#2b1c19';
function path(g, points, { fill, stroke, width = 1.6 }) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (fill) { g.closePath(); g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(); }
}

function paintFace(g) {
  path(g, [[0, 0], [100, 0], [100, 24], [82, 31], [66, 27], [50, 33], [30, 28], [14, 32], [0, 25]], { fill: 'rgba(116,58,74,.34)' }); // shadow of the brim
  path(g, [[50, 60], [57, 66], [49, 67]], { fill: 'rgba(150,80,70,.35)' });
  for (const side of [-1, 1]) {
    g.save();
    g.translate(50, 0);
    g.scale(side, 1);
    path(g, [[11, 35], [29, 29], [30, 47], [26, 55], [14, 55], [11, 47]], { fill: '#f7f5f2' });
    g.fillStyle = '#4a3a34';
    g.beginPath(); g.ellipse(19, 43, 5.4, 10.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = LINE;
    g.beginPath(); g.ellipse(19, 43, 2.6, 6, 0, 0, Math.PI * 2); g.fill();
    path(g, [[9, 36], [30, 28]], { stroke: LINE, width: 4 }); // lid, low towards the nose
    path(g, [[14, 56], [25, 56]], { stroke: LINE, width: 1.5 });
    path(g, [[7, 27], [30, 17]], { stroke: LINE, width: 4 }); // brow
    g.restore();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(50 + side * 19 - 2, 38, 1.8, 2.8, 0, 0, Math.PI * 2); g.fill();
  }
  path(g, [[51, 58], [48, 65]], { stroke: LINE, width: 1.6 });
  path(g, [[41, 77], [50, 76], [60, 78]], { stroke: LINE, width: 2.2 });
}

const BOLT = [[58, 8], [26, 55], [47, 55], [38, 92], [76, 40], [54, 40], [66, 8]];
const paintBolt = (g) => { path(g, BOLT, { fill: LINE, stroke: LINE, width: 9 }); path(g, BOLT, { fill: '#e6e0d3' }); };

function paintZip(g) {
  g.fillStyle = LINE; g.fillRect(34, 0, 32, 100);
  g.fillStyle = '#dcd6c9'; g.fillRect(36.5, 0, 27, 100);
  g.fillStyle = LINE; g.fillRect(49, 0, 2, 100);
}

/* ---------- Hands: fingers go down the arm (-y), the palm looks to +z ---------- */
const LOOSE = [-0.28, -0.42]; // index and the other fingers
function buildHand(side, material, ink) {
  const hand = new THREE.Group(), index = new THREE.Group(), others = new THREE.Group();
  part(hand, new RoundedBoxGeometry(0.088, 0.095, 0.046, 3, 0.02), material, ink, [0, -0.05, 0]);
  part(hand, new THREE.CapsuleGeometry(0.0145, 0.05, 3, 8), material, ink, [-side * 0.045, -0.068, 0.024], [-0.3, 0, -side * 0.25]);
  // The fingers hang from the knuckles, so they close by turning
  for (let i = 0; i < 4; i++) {
    const length = 0.05 - Math.abs(i - 1.5) * 0.006;
    part(i === (side > 0 ? 0 : 3) ? index : others, new THREE.CapsuleGeometry(0.013, length, 3, 8), material, ink, [(i - 1.5) * 0.023, -length / 2 - 0.004, 0]);
  }
  for (const fingers of [index, others]) { fingers.position.set(0, -0.09, 0.004); hand.add(fingers); }
  if (side > 0) { // this hand never points: its fingers stay half closed, in one piece with it
    [index, others].forEach((fingers, i) => {
      fingers.rotation.x = LOOSE[i];
      fingers.updateMatrix();
      for (const mesh of [...fingers.children]) { mesh.applyMatrix4(fingers.matrix); hand.add(mesh); }
      hand.remove(fingers);
    });
  }
  return { hand, index, others };
}

/* ---------- Arms: from the place of the wrist, the shoulder and the elbow bend by themselves ---------- */
const UPPER = 0.28, FORE = 0.27;
const basis = new THREE.Matrix4(), reach = V(), bend = V(), elbowAt = V(), sideways = V(), front = V(), down = V();

// Turns a part whose length runs down -y towards `along`, with its front to `facing`
function aim(quaternion, along, facing) {
  down.copy(along).normalize().negate();
  sideways.crossVectors(down, facing).normalize();
  front.crossVectors(sideways, down);
  return quaternion.setFromRotationMatrix(basis.makeBasis(sideways, down, front));
}

const chestTurn = new THREE.Quaternion(), foreTurn = new THREE.Quaternion();
// Gives the turns of the three joints; the poses are written for the arm at +x and mirrored for the other one.
function solve({ side, shoulder, elbow, hand }, target) {
  const [wrist, pole, fingers, palm] = target.map(([x, y, z]) => V(x * side, y, z));
  reach.copy(wrist).sub(shoulder.position);
  const far = Math.min(reach.length(), UPPER + FORE - 0.002);
  reach.normalize();
  bend.copy(pole).addScaledVector(reach, -pole.dot(reach)).normalize();
  const cos = (UPPER * UPPER + far * far - FORE * FORE) / (2 * UPPER * far);
  elbowAt.copy(reach).multiplyScalar(UPPER * cos).addScaledVector(bend, UPPER * Math.sqrt(Math.max(0, 1 - cos * cos)));
  reach.multiplyScalar(far).sub(elbowAt);
  aim(chestTurn, elbowAt, palm);
  aim(foreTurn, reach, palm);
  shoulder.quaternion.copy(chestTurn);
  elbow.quaternion.copy(chestTurn).invert().multiply(foreTurn);
  aim(hand.quaternion, fingers, palm).premultiply(foreTurn.invert());
  return [shoulder, elbow, hand].map((joint) => joint.quaternion.clone());
}

/* ---------- The trainer ---------- */
export function buildTrainer(colors) {
  const root = new THREE.Group();
  const ink = penMaterial(0.012), thin = penMaterial(0.007, ink);
  const m = {
    vest: painted(colors.vest), pants: painted(colors.pants), hair: painted(colors.hair), strap: painted(colors.strap), pack: painted(colors.pack),
    dark: painted(0x45434a), trim: painted(0xe0dacd), sole: painted(0x9aa7ab), // grey: white turns to skin under the lava
    skin: painted(0xe6b48e)
  };

  // Jeans: wide, bunched over the shoes; the weight on the back leg
  part(root, stack([[0.84, 0.15, 0.12], [0.88, 0.215, 0.145], [0.96, 0.212, 0.145], [1.03, 0.2, 0.138]]), m.pants, ink);
  for (const side of [-1, 1]) {
    const lead = side * 0.05;
    const leg = [
      [0.09, 0.125, 0.14, side * 0.262, lead], [0.13, 0.142, 0.158, side * 0.258, lead], [0.19, 0.122, 0.138, side * 0.25, lead],
      [0.24, 0.134, 0.146, side * 0.242, lead + 0.01], [0.31, 0.114, 0.126, side * 0.23, lead + 0.015], [0.52, 0.112, 0.122, side * 0.19, lead + 0.035],
      [0.75, 0.118, 0.132, side * 0.13, lead * 0.5 + 0.01], [0.92, 0.112, 0.135, side * 0.1, 0]
    ];
    part(root, stack(leg), m.pants, ink);
    strokes(root, leg, [
      [[-0.7, 0.52], [-0.2, 0.46], [0.4, 0.45]], [[0.8, 0.35], [0.3, 0.28], [-0.2, 0.29]], [[-1, 0.27], [-0.5, 0.2], [0.1, 0.17]], [[-0.8, 0.83], [-0.3, 0.76], [0.1, 0.75]],
      [[2.5, 0.55], [3, 0.5], [3.7, 0.52]], [[2.3, 0.35], [2.9, 0.28], [3.4, 0.27]], [[4, 0.25], [3.4, 0.19], [2.9, 0.2]], [[2.5, 0.8], [3.1, 0.74], [3.6, 0.76]]
    ], { mirror: side });
    strokes(root, leg, [[[1.6, 0.85], [1.5, 0.6], [1.6, 0.32]]], { mirror: side, width: 0.006, shade: false }); // seam
    const at = [side * 0.275, 0, lead + 0.055], turn = [0, side * 0.3, 0];
    part(root, new RoundedBoxGeometry(0.175, 0.13, 0.36, 4, 0.06), m.dark, ink, [at[0], 0.085, at[2]], turn);
    part(root, new RoundedBoxGeometry(0.15, 0.09, 0.16, 3, 0.04), m.vest, ink, [at[0] - side * 0.005, 0.125, at[2] - 0.01], turn);
    part(root, new RoundedBoxGeometry(0.19, 0.05, 0.375, 3, 0.02), m.sole, ink, [at[0], 0.028, at[2]], turn);
  }
  part(root, new RoundedBoxGeometry(0.07, 0.11, 0.1, 3, 0.02), m.trim, thin, [0.225, 0.97, 0.05], [0, 0.2, -0.06]); // deck box on the belt
  part(root, new RoundedBoxGeometry(0.076, 0.035, 0.106, 2, 0.012), m.vest, thin, [0.223, 1.015, 0.05], [0, 0.2, -0.06]);

  const torso = new THREE.Group();
  torso.position.y = 1;
  root.add(torso);
  const vest = [[0.02, 0.212, 0.152], [0.2, 0.2, 0.145], [0.38, 0.212, 0.146], [0.49, 0.205, 0.132], [0.55, 0.15, 0.105], [0.58, 0.085, 0.08]], chest = stack(vest);
  part(torso, chest, m.vest, ink);
  decal(torso, chest, drawing(256, paintZip), [-0.12, 0, 0.12, 0.56]);
  part(torso, stack([[-0.02, 0.21, 0.15], [0.03, 0.217, 0.157]]), m.dark, ink);
  for (const mirror of [-1, 1]) strokes(torso, vest, [[[0.45, 0.13], [0.8, 0.09], [1.1, 0.1]], [[0.5, 0.3], [0.62, 0.22], [0.55, 0.16]], [[1.9, 0.3], [2.1, 0.2], [2, 0.1]]], { mirror });
  // Collar: open at the front, with its two tips up
  part(torso, around(0.42, Math.PI * 2 - 0.42, 30, 0.86, (a) => {
    const tip = Math.max(0, Math.cos(a)), low = 0.55 - tip * 0.075, high = 0.655 + tip * 0.02;
    return [[0.105 + tip * 0.035, low], [0.125 + tip * 0.035, low], [0.158 + tip * 0.03, high], [0.138 + tip * 0.03, high]];
  }), m.trim, ink);
  part(torso, stack([[0.5, 0.09, 0.075, 0, 0.035], [0.575, 0.07, 0.065, 0, 0.025]]), m.dark, null);

  // Backpack and its straps
  const bag = [[0.02, 0.13, 0.08, 0, -0.24], [0.06, 0.168, 0.115, 0, -0.245], [0.28, 0.172, 0.12, 0, -0.24], [0.42, 0.15, 0.1, 0, -0.225], [0.49, 0.09, 0.055, 0, -0.21]];
  part(torso, stack(bag), m.pack, ink);
  strokes(torso, bag, [[[2.1, 0.26], [2.3, 0.2], [2.25, 0.12]], [[4.2, 0.27], [4, 0.2], [4.05, 0.1]], [[1.5, 0.22], [1.7, 0.16], [1.9, 0.15]]]);
  const flap = [[0.31, 0.182, 0.13, 0, -0.24], [0.42, 0.16, 0.112, 0, -0.226], [0.5, 0.098, 0.062, 0, -0.21]];
  part(torso, stack(flap), m.strap, ink);
  strokes(torso, flap, [[[2.2, 0.36], [2.5, 0.4], [2.6, 0.45]], [[4.1, 0.35], [3.8, 0.38], [3.7, 0.43]]]);
  part(torso, new RoundedBoxGeometry(0.21, 0.16, 0.08, 3, 0.03), m.strap, ink, [0, 0.14, -0.36]);
  part(torso, new RoundedBoxGeometry(0.05, 0.075, 0.03, 2, 0.01), m.dark, thin, [0, 0.3, -0.375]);
  for (const side of [-1, 1]) {
    part(torso, band([V(side * 0.12, 0.44, -0.17), V(side * 0.135, 0.545, -0.08), V(side * 0.14, 0.565, 0.01), V(side * 0.142, 0.49, 0.108),
      V(side * 0.148, 0.34, 0.125), V(side * 0.175, 0.17, 0.1), V(side * 0.21, 0.08, 0), V(side * 0.17, 0.07, -0.17)], 0.06, 0.022), m.strap, thin);
  }

  const arms = [-1, 1].map((side) => {
    const shoulder = new THREE.Group(), elbow = new THREE.Group();
    shoulder.position.set(side * 0.215, 0.475, 0);
    elbow.position.y = -UPPER;
    torso.add(shoulder);
    shoulder.add(elbow);
    const sleeve = [[-0.205, 0.092, 0.092], [-0.12, 0.085, 0.087], [-0.02, 0.08, 0.084], [0.04, 0.062, 0.066], [0.065, 0.03, 0.03]];
    part(shoulder, stack(sleeve, 20), m.dark, ink);
    strokes(shoulder, sleeve, [0, 1.57, 3.14, 4.71].map((a) => [[a - 0.5, -0.17 + (a % 3) * 0.02], [a, -0.13], [a + 0.5, -0.09]]), { width: 0.007 });
    part(shoulder, new THREE.CapsuleGeometry(0.052, 0.16, 4, 14), m.skin, ink, [0, -0.19, 0]);
    part(elbow, stack([[0.03, 0.035, 0.035], [0, 0.053, 0.053], [-0.08, 0.054, 0.054], [-FORE, 0.036, 0.034]], 18), m.skin, ink);
    part(elbow, stack([[-0.24, 0.052, 0.05], [-0.195, 0.056, 0.054]], 18), m.dark, thin);
    const { hand, index, others } = buildHand(side, m.skin, thin);
    hand.position.y = -FORE;
    elbow.add(hand);
    return { side, shoulder, elbow, hand, index, others };
  });

  const head = new THREE.Group();
  head.position.set(0, 0.6, 0.02);
  torso.add(head);
  part(head, new THREE.CylinderGeometry(0.052, 0.06, 0.16, 14), m.skin, ink, [0, 0, -0.01]);
  const face = stack([[0.015, 0.03, 0.03, 0, 0.085], [0.04, 0.07, 0.07, 0, 0.06], [0.09, 0.122, 0.118, 0, 0.025], [0.16, 0.15, 0.148], [0.26, 0.158, 0.16], [0.34, 0.14, 0.14]], 36);
  part(head, face, m.skin, ink);
  decal(head, face, drawing(512, paintFace), [-0.15, 0.01, 0.15, 0.29]);
  for (const side of [-1, 1]) part(head, new THREE.SphereGeometry(0.036, 12, 10), m.skin, ink, [side * 0.156, 0.15, -0.005]).scale.set(0.5, 1.15, 0.8);

  // Hair: a mass at the back and spikes that come out from under the cap
  const mass = [[0.05, 0.075, 0.06, 0, -0.07], [0.11, 0.135, 0.11, 0, -0.06], [0.2, 0.163, 0.135, 0, -0.045], [0.31, 0.165, 0.15, 0, -0.025]];
  part(head, stack(mass), m.hair, ink);
  strokes(head, mass, [2.3, 2.75, 3.3, 3.9].map((a) => [[a, 0.26], [a + 0.08, 0.18], [a - 0.04, 0.1]]), { width: 0.008 });
  const spike = (at, to, width) => {
    const from = V(...at), tip = V(...to);
    const mesh = part(head, new THREE.ConeGeometry(width, from.distanceTo(tip), 5), m.hair, ink);
    mesh.position.copy(from).lerp(tip, 0.5);
    mesh.quaternion.setFromUnitVectors(V(0, 1, 0), tip.sub(from).normalize());
  };
  for (const side of [-1, 1]) {
    spike([side * 0.13, 0.26, 0.0], [side * 0.265, 0.2, 0.01], 0.05);
    spike([side * 0.13, 0.22, -0.04], [side * 0.25, 0.125, -0.05], 0.052);
    spike([side * 0.11, 0.16, -0.08], [side * 0.195, 0.03, -0.12], 0.052);
    spike([side * 0.148, 0.28, 0.07], [side * 0.158, 0.165, 0.085], 0.024);
    spike([side * 0.05, 0.14, -0.13], [side * 0.075, -0.005, -0.21], 0.055);
  }
  spike([0, 0.17, -0.14], [0, 0.03, -0.25], 0.055);

  // Cap: tall crown, short pale brim, and our own bolt
  const dome = [[0.265, 0.178, 0.183, 0, -0.005], [0.35, 0.187, 0.19, 0, -0.008], [0.42, 0.178, 0.178, 0, -0.014], [0.468, 0.13, 0.128, 0, -0.022], [0.485, 0.05, 0.05, 0, -0.025]], crown = stack(dome, 36);
  part(head, crown, m.vest, ink);
  decal(head, crown, drawing(256, paintBolt), [-0.085, 0.3, 0.085, 0.465]);
  strokes(head, dome, [0.95, 2.1, 3.14, 4.18, 5.33].map((a) => [[a, 0.275], [a, 0.36], [a, 0.45]]), { width: 0.006, shade: false }); // panels
  strokes(head, dome, [[[1.2, 0.33], [1.6, 0.3], [1.9, 0.31]], [[2.4, 0.31], [2.7, 0.33], [2.95, 0.31]], [[3.4, 0.3], [3.8, 0.33], [4.05, 0.32]]], { width: 0.007 });
  part(head, around(-1.35, 1.35, 24, 1, (a) => {
    const out = Math.max(0, Math.cos(a * 1.16)) ** 0.7 * 0.115, y = 0.268 + Math.cos(a) * 0.02;
    return [[0.165, y], [0.19 + out, y - out * 0.05], [0.19 + out, y + 0.014 - out * 0.05], [0.165, y + 0.022]];
  }), m.trim, ink).castShadow = false; // it would leave the face black

  bake(root);

  // Each pose: wrist, where the elbow goes, fingers, palm
  const POSES = {
    rest: [[0.3, -0.035, 0.05], [0.4, 0, -1], [-0.02, -1, 0.1], [-1, 0, -0.15]],
    brace: [[0.47, 0.06, 0.1], [0.6, 0, -0.8], [0.15, -1, 0.1], [-1, 0, -0.1]],
    ready: [[0.235, 0.33, 0.2], [0.7, -0.6, -0.6], [-0.1, 0.35, 1], [-0.8, -0.6, 0.1]],
    order: [[0.32, 0.525, 0.53], [0.6, -1, 0], [0.08, 0.05, 1], [-0.35, -1, 0]]
  };
  for (const arm of arms) {
    arm.poses = {};
    for (const name in POSES) arm.poses[name] = solve(arm, POSES[name]);
  }
  const ease = (t) => smoothstep(t, 0, 1);

  // The order: draws the fist to the chest, throws the arm, holds it and lets it fall. Quick at first, so the arm arrives with the hit.
  const DRAW = 0.13, THRUST = 0.14, HOLD = 0.75, FALL = 0.8;
  let clock = Infinity;
  let ready = 0, order = 0, from = [0, 0];
  let sway = 0, lean = 0;
  return {
    root, ink,
    command() {
      from = [ready, order]; // it may start in the middle of the last one
      clock = 0;
    },
    // Without motion: ends any gesture and stands still, so a still frame never keeps the arm in the air
    rest() { clock = Infinity; ready = 0; order = 0; sway = 0; lean = 0; },
    get busy() { return clock < DRAW + THRUST + HOLD + FALL; },
    update(time, delta, [sx, sy] = [0, 0]) {
      // Braces against the quake: leans the other way, arms out
      sway += (Math.hypot(sx, sy) / 9 - sway) * Math.min(1, delta * 9);
      lean += (-sx * 0.028 - lean) * Math.min(1, delta * 14);
      clock += delta;
      const thrown = clock - DRAW, fallen = thrown - THRUST - HOLD;
      if (thrown < 0) { ready = lerp(from[0], 1, ease(clock / DRAW)); order = lerp(from[1], 0, ease(clock / DRAW)); }
      else if (fallen < 0) { ready = 1; order = 1 - (1 - Math.min(1, thrown / THRUST)) ** 3; }
      else { ready = 0; order = 1 - ease(fallen / FALL); }
      const back = ready * (1 - order), breath = Math.sin(time * 1.9);
      torso.scale.y = 1 + breath * 0.008;
      torso.rotation.set(0.01 + breath * 0.006 + sway * 0.2 + order * 0.05 - back * 0.03, Math.sin(time * 0.6) * 0.03 + order * 0.2 - back * 0.16, lean);
      head.rotation.set(-0.05 - order * 0.03, Math.sin(time * 0.45) * 0.08 * (1 - order) - order * 0.18 + back * 0.14, 0);
      for (const arm of arms) {
        const lead = arm.side < 0, { rest, brace } = arm.poses;
        const open = sway + (1 + breath) * 0.025 + (lead ? 0 : order * 0.22);
        [arm.shoulder, arm.elbow, arm.hand].forEach((joint, i) => {
          joint.quaternion.copy(rest[i]).slerp(brace[i], Math.min(1, open));
          if (lead) joint.quaternion.slerp(arm.poses.ready[i], ready).slerp(arm.poses.order[i], order);
        });
        if (!lead) continue;
        const closed = Math.max(ready, order);
        arm.index.rotation.x = lerp(LOOSE[0], lerp(-1.75, 0, order), closed);
        arm.others.rotation.x = lerp(LOOSE[1], -1.9, closed);
      }
    }
  };
}
