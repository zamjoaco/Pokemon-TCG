// The look shared by the platform and the trainer, and the helpers to build and merge their parts.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const INK = 0x16120f;

/* ---------- Look: three flat tones and an ink outline, like the drawn arena ---------- */
const tones = new THREE.DataTexture(new Uint8Array([95, 175, 255]), 3, 1, THREE.RedFormat);
tones.minFilter = tones.magFilter = THREE.NearestFilter;
tones.needsUpdate = true;
export const toon = (color, extra) => new THREE.MeshToonMaterial({ color, gradientMap: tones, ...extra });

export function outlineMaterial(width) {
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

export function part(parent, geometry, material, ink, [x = 0, y = 0, z = 0] = [], [rx = 0, ry = 0, rz = 0] = []) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = mesh.receiveShadow = true;
  if (ink) mesh.add(new THREE.Mesh(smooth(geometry), ink));
  parent.add(mesh);
  return mesh;
}

// One mesh per material and moving group, instead of one per part: far fewer draw calls.
export function bake(group) {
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
        const { paint, pen } = material.userData;
        if (paint) { // the color goes to the vertices, so all the plain paint is one material
          const { r, g, b } = material.color;
          geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: geometry.attributes.position.count }, () => [r, g, b]).flat(), 3));
        }
        if (pen) geometry.attributes.normal.array.forEach((n, i, list) => { list[i] = n * pen.scale; }); // and the width of the pen to the normals
        const target = paint ? sharedPaint() : pen ? pen.main : material;
        const key = target.uuid + casts;
        if (!buckets.has(key)) buckets.set(key, { material: target, casts, parts: [] });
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

/* ---------- Painted by hand, like the art of the arena ---------- */
export const BROWN_INK = 0x2b1c19;

const NOISE = `
varying vec3 vPaint;
float grain(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float brush(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(grain(i), grain(i + vec3(1, 0, 0)), f.x), mix(grain(i + vec3(0, 1, 0)), grain(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(grain(i + vec3(0, 0, 1)), grain(i + vec3(1, 0, 1)), f.x), mix(grain(i + vec3(0, 1, 1)), grain(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`;

// Flat tones with a loose edge, brush strokes inside, and shadows that go to violet while the light stays warm.
export function painted(color, extra) {
  const material = toon(color, extra);
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPaint;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>' + NOISE)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float wash = brush(vPaint * vec3(19.0, 8.0, 19.0)), hair = brush(vPaint * vec3(85.0, 15.0, 85.0) + 7.0);
        normal = normalize(normal + (vec3(wash, brush(vPaint * 15.0 + 3.0), hair) - 0.5) * vec3(0.55, 0.55, 0.3));`)
      .replace('#include <opaque_fragment>', `
        const vec3 LUMA = vec3(0.3, 0.6, 0.1);
        float lit = smoothstep(0.35, 0.95, dot(outgoingLight, LUMA) / max(dot(diffuseColor.rgb, LUMA), 0.001));
        outgoingLight *= mix(vec3(0.88, 0.78, 0.94), vec3(1.05, 1.0, 0.9), lit) * (0.86 + 0.2 * wash + 0.12 * hair);
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'painted';
  material.userData.paint = !material.map;
  return material;
}
let shared = null;
const sharedPaint = () => (shared ??= painted(0xffffff, { vertexColors: true }));

// Outline of a pen that presses more in some places than in others. A second width of the same pen goes into its mesh when baked.
export function penMaterial(width, main) {
  const material = new THREE.MeshBasicMaterial({ color: BROWN_INK, side: THREE.BackSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
      `float press = 0.5 + 0.5 * sin(position.x * 23.0 + position.y * 17.0 + position.z * 19.0);
      vec3 transformed = position + normal * ${width.toFixed(4)} * (0.55 + 0.8 * press);`);
  };
  material.customProgramCacheKey = () => 'pen' + width;
  if (main) material.userData.pen = { main, scale: width / main.userData.width };
  material.userData.width = width;
  return material;
}
