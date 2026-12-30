// Cracks that grow with the arena. One texture per sheet holds all of them: red is the ink
// and green says how broken the arena must be (0 to 1) for each point to open, so a single number makes them advance.
import * as THREE from 'three';

function randomFrom(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

function crackSheet(width, height, cracks) {
  const make = () => { const c = document.createElement('canvas'); c.width = width; c.height = height; return c; };
  const birth = make(), ink = make();
  const g = birth.getContext('2d'), k = ink.getContext('2d');
  k.fillStyle = '#000'; k.fillRect(0, 0, width, height);
  k.globalCompositeOperation = 'lighter';
  for (const c of [g, k]) { c.lineCap = 'round'; c.lineJoin = 'round'; }
  // Latest first: where two cross, the older one stays
  for (const { points, stage, line } of [...cracks].sort((a, b) => b.stage - a.stage)) {
    const last = points.length - 1;
    for (let i = 0; i < last; i++) {
      const thin = 1 - 0.7 * i / last;
      const stroke = (ctx, color, w) => { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(...points[i]); ctx.lineTo(...points[i + 1]); ctx.stroke(); };
      stroke(g, `rgb(0,${Math.round(255 * ((stage - 1) / 5 + 0.02 + 0.16 * i / last))},0)`, line * thin + 16);
      stroke(k, '#f00', line * thin);
    }
  }
  g.globalCompositeOperation = 'lighter';
  g.drawImage(ink, 0, 0);
  const texture = new THREE.CanvasTexture(birth);
  texture.anisotropy = 8;
  return texture;
}

function walk(random, x, y, angle, steps, length, bend) {
  const points = [[x, y]];
  for (let i = 0; i < steps; i++) {
    const turn = angle + (random() - 0.5) * bend;
    x += Math.cos(turn) * length * (0.6 + random() * 0.8); y += Math.sin(turn) * length * (0.6 + random() * 0.8);
    points.push([x, y]);
  }
  return points;
}

// Where each crack breaks the rim, in turns around the platform (0 is the front), and the stage that opens it
const RIM = [[0.13, 1], [0.86, 2], [0.31, 2], [0.2, 3], [0.62, 3], [0.94, 3], [0.09, 4], [0.77, 4], [0.45, 4], [0.24, 5], [0.9, 5], [0.55, 5], [0.03, 5]];

export function topCracks() {
  const random = randomFrom(77), cracks = [];
  for (const [turn, stage] of RIM) {
    const a = turn * Math.PI * 2, x = 512 + Math.cos(a) * 512, y = 512 - Math.sin(a) * 512;
    const inward = Math.atan2(512 - y, 512 - x) + (random() - 0.5) * 0.7;
    const main = walk(random, x, y, inward, 7 + stage, 46, 1.5);
    const line = 11 + stage * 1.6;
    cracks.push({ points: main, stage, line });
    for (const at of [3, 6]) cracks.push({ points: walk(random, ...main[at], inward + (random() < 0.5 ? -1 : 1) * (0.7 + random() * 0.5), 3 + Math.floor(random() * 3), 38, 1.3), stage: Math.min(5, stage + 1), line: line * 0.6 });
  }
  return crackSheet(1024, 1024, cracks);
}

export function sideCracks(seed) {
  const random = randomFrom(seed);
  return crackSheet(2048, 256, RIM.map(([turn, stage]) => ({ points: walk(random, turn * 2048, -4, Math.PI / 2 + (random() - 0.5) * 0.5, 6, 46, 1.5), stage, line: 9 + stage * 1.4 })));
}

export function stepCracks(seed) {
  const random = randomFrom(seed);
  return crackSheet(512, 256, [2, 3, 5].map((stage, i) => ({ points: walk(random, 70 + i * 165 + random() * 60, -4, Math.PI / 2 + (random() - 0.5) * 0.6, 6, 48, 1.6), stage, line: 8 + stage })));
}

export const broken = { value: 0 }; // shared by every stone material

export function crackable(material, map) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.crackMap = { value: map };
    shader.uniforms.broken = broken;
    shader.vertexShader = 'varying vec2 vCrackUv;\n' + shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvCrackUv = uv;');
    shader.fragmentShader = 'varying vec2 vCrackUv;\nuniform sampler2D crackMap;\nuniform float broken;\n' + shader.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 crack = texture2D(crackMap, vCrackUv).rgb;
        float open = step(0.012, broken) * step(crack.g, broken);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.012, 0.016), crack.r * open * 0.94);`);
  };
  material.customProgramCacheKey = () => 'cracked';
  return material;
}
