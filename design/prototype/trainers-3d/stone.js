// The concrete of the arena wall, painted in code: bluish grey, vertical streaks, plaster peeled to brown, dark chips and a lit top edge.
import * as THREE from 'three';

const CONCRETE = '#a3adb2', PALE = '#c3ccd0', DEEP = '#7c878f', PEELED = '#857d71', PEELED_DARK = '#6c655b', INK = '#23272d', DIRT = '#7a5636';

function randomFrom(seed) { // same stone on every load
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function sheet(width, height, seed, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const g = canvas.getContext('2d');
  const random = randomFrom(seed);
  const between = (a, b) => a + (b - a) * random();
  g.fillStyle = CONCRETE;
  g.fillRect(0, 0, width, height);

  // Irregular outline, for clouds and peeled plaster
  const blob = (x, y, rx, ry, rough) => {
    const points = [];
    const n = 22;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = 1 + between(-rough, rough); points.push([x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r]); }
    return points;
  };
  const trace = (points) => { g.beginPath(); points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
  const tools = {
    g, between, random,
    clouds(count, size) {
      for (let i = 0; i < count; i++) { g.globalAlpha = between(0.08, 0.24); g.fillStyle = random() < 0.55 ? PALE : DEEP; trace(blob(between(0, width), between(0, height), between(0.4, 1) * size, between(0.25, 0.7) * size, 0.35)); g.fill(); }
      g.globalAlpha = 1;
    },
    streaks(count, wide) {
      for (let i = 0; i < count; i++) {
        const x = between(0, width), w = between(0.3, 1) * wide, top = between(-0.2, 0.55) * height, long = between(0.25, 0.9) * height;
        const fade = g.createLinearGradient(0, top, 0, top + long);
        const color = random() < 0.6 ? '95,106,116' : '208,216,220';
        fade.addColorStop(0, `rgba(${color},0)`); fade.addColorStop(0.2, `rgba(${color},.32)`); fade.addColorStop(1, `rgba(${color},0)`);
        g.fillStyle = fade; g.fillRect(x, top, w, long);
      }
    },
    peel(x, y, rx, ry, line) {
      const edge = blob(x, y, rx, ry, 0.24);
      g.fillStyle = PEELED; trace(edge); g.fill();
      g.save(); trace(edge); g.clip(); g.globalAlpha = 0.6; g.fillStyle = PEELED_DARK;
      for (let i = 0; i < 4; i++) { trace(blob(x + between(-rx, rx), y + between(-ry, ry), rx * 0.4, ry * 0.3, 0.4)); g.fill(); }
      g.restore();
      // The edge is inked in loose strokes, not all around
      g.strokeStyle = INK; g.lineCap = 'round'; g.lineJoin = 'round';
      for (let i = 0; i < edge.length; i++) if (random() < 0.8) { g.lineWidth = between(0.7, 1.9) * line; g.beginPath(); g.moveTo(...edge[i]); g.lineTo(...edge[(i + 1) % edge.length]); g.stroke(); }
    },
    chips(count, size) {
      g.fillStyle = INK;
      for (let i = 0; i < count; i++) {
        const x = between(0, width), y = between(0, height), near = 1 + Math.floor(between(0, 4));
        for (let k = 0; k < near; k++) { trace(blob(x + between(-5, 5) * size, y + between(-3, 3) * size, between(0.4, 1.6) * size, between(0.3, 0.8) * size, 0.45)); g.fill(); }
      }
    }
  };
  paint(tools);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Lit edge above and dust from the floor below, as in the drawn wall
function edges({ g }, width, height, lit, dust) {
  g.globalAlpha = 0.8; g.fillStyle = PALE; g.fillRect(0, 0, width, height * lit); g.globalAlpha = 1;
  if (!dust) return;
  const fade = g.createLinearGradient(0, height * (1 - dust), 0, height);
  fade.addColorStop(0, 'rgba(122,86,54,0)'); fade.addColorStop(1, DIRT + 'b0');
  g.fillStyle = fade; g.fillRect(0, height * (1 - dust), width, height * dust);
}

// A cylinder of eight sides unrolls into one strip: each side is an eighth of the width.
const side = (seed, dust) => sheet(2048, 256, seed, (t) => {
  t.clouds(46, 90); t.streaks(80, 26);
  for (let face = 0; face < 8; face++) {
    const x = face * 256;
    if (t.random() < 0.75) t.peel(x + (t.random() < 0.5 ? 14 : 242), t.random() < 0.6 ? 236 : 40, t.between(34, 74), t.between(34, 70), 6);
  }
  t.chips(26, 5);
  t.g.fillStyle = 'rgba(70,82,96,.24)'; t.g.fillRect(0, 0, 2048, 256); // the sides get less sky
  edges(t, 2048, 256, 0.15, dust);
});

export const lowerSide = () => side(11, 0.5);
export const upperSide = () => side(29, 0.18);
export const top = () => { const texture = sheet(1024, 1024, 5, (t) => {
  t.clouds(60, 150); t.streaks(90, 44);
  t.peel(130, 640, 120, 84, 9); t.peel(840, 250, 110, 76, 9); t.peel(700, 905, 130, 60, 9);
  t.chips(22, 8);
});
  texture.center.set(0.5, 0.5);
  texture.rotation = Math.PI / 2 - 0.25; // the streaks run away from the viewer, as in the drawing
  return texture; };
export const step = () => sheet(512, 256, 17, (t) => { t.clouds(18, 90); t.streaks(26, 24); t.peel(486, 226, 54, 46, 6); t.chips(5, 5); edges(t, 512, 256, 0.14, 0.3); });
export const tread = () => sheet(512, 256, 23, (t) => { t.clouds(18, 90); t.streaks(18, 26); t.peel(24, 60, 46, 40, 6); t.chips(5, 5); });
