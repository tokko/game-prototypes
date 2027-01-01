// Signed distances of free shapes for the decals: eight layers of 128 x 128, one byte each, clamped
// at 4 m. A small fragment pass measures them from the points, once per shape.
import * as THREE from 'three';
import { bounds } from '../../core/shapes.js';

const LAYERS = 8;
const SIZE = 128;
const POINTS = 96;
const ROUNDS = 24;
export const CLAMP = 4;

const vertex = /* glsl */ `
varying vec2 vLocal;
uniform float uHalf;
void main() {
  vLocal = position.xy * uHalf;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const fragment = /* glsl */ `
varying vec2 vLocal;
uniform vec2 uPoints[${POINTS}];
uniform int uCount;
uniform vec4 uLines[${ROUNDS}];
uniform float uRadii[${ROUNDS}];
uniform int uRounds;
float reach(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
  return length(p - a - ab * t);
}
void main() {
  float best = 1e6;
  int winding = 0;
  for (int i = 0; i < uCount; i++) {
    vec2 a = uPoints[i];
    vec2 b = uPoints[i + 1 == uCount ? 0 : i + 1];
    best = min(best, reach(vLocal, a, b));
    float side = (b.x - a.x) * (vLocal.y - a.y) - (vLocal.x - a.x) * (b.y - a.y);
    if (a.y <= vLocal.y && b.y > vLocal.y && side > 0.0) winding++;
    else if (a.y > vLocal.y && b.y <= vLocal.y && side < 0.0) winding--;
  }
  if (winding != 0) best = -best;
  for (int i = 0; i < uRounds; i++) best = min(best, reach(vLocal, uLines[i].xy, uLines[i].zw) - uRadii[i]);
  gl_FragColor = vec4(clamp(best / ${(CLAMP * 2).toFixed(1)} + 0.5, 0.0, 1.0), 0.0, 0.0, 1.0);
}
`;

export function createPolygons({ render }) {
  const target = new THREE.WebGLArrayRenderTarget(SIZE, SIZE, LAYERS, {
    format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false,
  });
  const uniforms = {
    uHalf: { value: 1 },
    uPoints: { value: Array.from({ length: POINTS }, () => new THREE.Vector2()) },
    uCount: { value: 0 },
    uLines: { value: Array.from({ length: ROUNDS }, () => new THREE.Vector4()) },
    uRadii: { value: new Float32Array(ROUNDS) },
    uRounds: { value: 0 },
  };
  const material = render.makeFx({ vertex, fragment, uniforms, blend: 'alpha' });
  material.blending = THREE.NoBlending;
  material.depthTest = false;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const triangle = new THREE.Mesh(geometry, material);
  triangle.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(triangle);
  const camera = new THREE.Camera();
  const used = new Array(LAYERS).fill(0);
  let serial = 0;

  function addItem(item, cx, cz) {
    if (item.type === 'multi') {
      item.items.forEach((inner) => addItem(inner, cx, cz));
    } else if (item.type === 'poly' && uniforms.uCount.value === 0) {
      const n = item.pts.length / 2;
      const kept = Math.min(n, POINTS);
      for (let i = 0; i < kept; i++) {
        const from = Math.floor((i * n) / kept) * 2;
        uniforms.uPoints.value[i].set(item.pts[from] - cx, item.pts[from + 1] - cz);
      }
      uniforms.uCount.value = kept;
    } else if ((item.type === 'capsule' || item.type === 'disc') && uniforms.uRounds.value < ROUNDS) {
      const i = uniforms.uRounds.value++;
      const line = uniforms.uLines.value[i];
      if (item.type === 'disc') line.set(item.x - cx, item.z - cz, item.x - cx, item.z - cz);
      else line.set(item.ax - cx, item.az - cz, item.bx - cx, item.bz - cz);
      uniforms.uRadii.value[i] = item.r;
    }
  }

  return {
    texture: target.texture,

    /** Measures a `poly` or a `multi` of polygons, discs and capsules. Returns { layer, x, z, half }. */
    measure(shape) {
      const b = bounds(shape);
      const x = (b.minX + b.maxX) / 2;
      const z = (b.minZ + b.maxZ) / 2;
      const half = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) / 2 + 0.5;
      let layer = 0;
      for (let i = 1; i < LAYERS; i++) if (used[i] < used[layer]) layer = i;
      used[layer] = ++serial;
      uniforms.uCount.value = uniforms.uRounds.value = 0;
      uniforms.uHalf.value = half;
      addItem(shape, x, z);
      const { renderer } = render;
      const before = renderer.getRenderTarget();
      const { autoClear } = renderer;
      renderer.autoClear = false;
      renderer.setRenderTarget(target, layer);
      renderer.render(scene, camera);
      renderer.setRenderTarget(before);
      renderer.autoClear = autoClear;
      return { layer, x, z, half };
    },

    free(layer) { used[layer] = 0; },
  };
}
