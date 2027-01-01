// Moor grass: every tuft is computed in the vertex shader from its number and its cell. Each blade
// has one flat tone, so a meadow is painted in strokes.
import * as THREE from 'three';
import { WORLD } from '../core/constants.js';
import { FOG } from './chunks/fog.js';
import { HEIGHTS } from './chunks/ground.js';
import { SHADE, WIND } from './chunks/shade.js';
import { linear } from './uniforms.js';

const CELL = 8;
const BLADES = 3;
const MAX_CELLS = 256;
// The palette is measured on paper; under this light it needs a turn to red to read as VISUAL.md 3.1 asks.
const RUSSET = new THREE.Color(1.04, 0.76, 0.74);

const VERTEX = /* glsl */ `
attribute vec3 blade;          // share of the height, side, number in the tuft
uniform sampler2D uCells;
uniform sampler2D uSurface;
uniform sampler2D uSplatA;
uniform sampler2D uSplatB;
uniform sampler2D uBend;
uniform vec4 uBendAt;
uniform vec4 uRing;            // from, to, tufts in a cell, density
uniform float uReach;          // where the last tuft ends
uniform float uPixel;
uniform highp sampler2DShadow uShadowMap;
uniform mat4 uShadowMatrix;
uniform vec3 uGrass[4];        // root, dark, middle, light
varying vec3 vColor;
${HEIGHTS}
${FOG}
${SHADE}
${WIND}
float grassHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  int tufts = int(uRing.z);
  vec2 cell = texelFetch(uCells, ivec2(gl_InstanceID / tufts, 0), 0).rg;
  float n = float(gl_InstanceID % tufts);
  // A sequence that fills the cell evenly however many of its points are used.
  vec2 seed = vec2(grassHash(cell), grassHash(cell + 17.3));
  vec2 root = cell + fract(seed + n * vec2(0.75487766, 0.56984029)) * ${CELL.toFixed(1)};
  float r1 = grassHash(root + blade.z);
  float r2 = grassHash(root.yx + blade.z * 1.7);
  root += (vec2(r1, r2) - 0.5) * 0.42;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vColor = vec3(0.0);

  float d = distance(root, cameraPosition.xz);
  // The later its number, the nearer a tuft has to be.
  float rank = n / 1500.0;
  float keep = uReach * (1.0 - smoothstep(0.0, 1.0, rank) * 0.72);
  float size = (1.0 - smoothstep(keep * 0.8, keep, d)) * smoothstep(0.9, 1.7, d);
  vec2 uv = valleyUv(root);
  vec4 surface = texture2D(uSurface, uv);
  size *= smoothstep(0.08, 0.6, surface.a + (r1 - 0.5) * 0.25) * step(r2, uRing.w);
  if (size < 0.06) return;

  vec4 splatA = texture2D(uSplatA, uv);
  vec4 splatB = texture2D(uSplatB, uv);
  vec4 bent = texture2D(uBend, root / uBendAt.z);
  float near = step(max(abs(root.x - uBendAt.x), abs(root.y - uBendAt.y)), uBendAt.z * 0.5 - 1.0);
  vec3 lean = (bent.xyz * 2.0 - 1.0) * near;
  float flat_ = bent.a * near;

  vec3 at = vec3(root.x, heightAt(root), root.y);
  float tall = mix(0.24, 0.62, r2 * r2) * size * (1.0 - 0.75 * flat_) * (1.0 - 0.3 * splatA.r) * (1.0 - 0.45 * splatA.a);
  // Tussocks: here and there the grass stands in higher clumps.
  tall *= 0.75 + 0.75 * smoothstep(0.45, 0.75, texture2D(uBrush, root * 0.045).g);
  float still = drained(root);
  vec2 wind = windOffset(root, r1) * (1.0 - still);
  vec2 own = (vec2(r2, grassHash(root + 5.1)) - 0.5) * 0.9 + vec2(0.35, 0.05);
  float t = blade.x;
  vec2 push = (own + wind * 0.55 + lean.xy * 1.6) * tall * t * t;
  vec3 p = at + vec3(push.x, tall * t * (1.0 - 0.28 * dot(push, push) / max(tall * tall, 0.01)), push.y);

  vec3 toEye = cameraPosition - at;
  vec2 side = normalize(vec2(-toEye.z, toEye.x) + (vec2(r1, r2) - 0.5) * length(toEye.xz));
  float wide = max(0.026 * (0.7 + r1 * 0.7), uPixel * length(toEye) * 1.5) * (1.0 - t * (1.0 - 0.12 * step(t, 0.99)));
  p.xz += side * blade.y * wide * min(size * 1.6, 1.0);

  float shadow = bakedSun(root, tall * t, 2.5);
  vec4 inMap = uShadowMatrix * vec4(at + vec3(0.0, 0.12 + 0.3 * tall * t, 0.0), 1.0);
  if (all(lessThan(abs(inMap.xyz - 0.5), vec3(0.49)))) shadow *= texture(uShadowMap, inMap.xyz);
  vec3 up = vec3(surface.x * 2.0 - 1.0, 0.0, surface.y * 2.0 - 1.0);
  up.y = sqrt(max(1.0 - dot(up.xz, up.xz), 0.05));
  shadow = mix(shadow, 1.0, uLightDir.w);
  float tone = (dot(up, uLightDir.xyz) * 0.5 + 0.5) * shadow + (r1 - 0.5) * 0.3 + (t - 0.4) * 0.12;

  float broad = texture2D(uBrush, root * 0.021).r;
  float pick = r2 * 0.7 + broad * 0.5;
  vec3 tip = mix(uGrass[1], uGrass[2], smoothstep(0.2, 0.55, pick));
  tip = mix(tip, uGrass[3], smoothstep(0.55, 0.95, pick));
  tip = mix(tip, vec3(0.24, 0.17, 0.055), splatA.g * 0.6);
  tip = mix(tip, vec3(0.20, 0.17, 0.10), clamp(splatA.b + splatA.a * 0.7, 0.0, 1.0) * 0.7);
  tip = mix(tip, vec3(0.05, 0.035, 0.035), splatB.r);
  tip = mix(tip, vec3(0.012, 0.01, 0.01), clamp(lean.z, 0.0, 1.0));
  tip = mix(tip, vec3(0.62, 0.74, 0.86), clamp(-lean.z, 0.0, 1.0) * t);
  vec3 base = mix(uGrass[0] * mix(vec3(1.0), tip / uGrass[2], 0.4), tip, smoothstep(0.0, 0.75, t));

  // Blades in shade lose their glow as well; without this the long shadows drown in the strokes.
  vec3 color = base * ((bandTint(tone, 0.02) + ambientTint(0.7)) * mix(vec3(0.7, 0.68, 0.84), vec3(1.0), shadow) + pointTint(p, up));
  color = worldGrade(color, still);
  vColor = attunedFog(color, p);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

function tuftGeometry(segments) {
  const blade = [];
  const index = [];
  for (let b = 0; b < BLADES; b++) {
    const first = blade.length / 3;
    for (let s = 0; s < segments; s++) blade.push(s / segments, -1, b, s / segments, 1, b);
    blade.push(1, 0, b);
    for (let s = 0; s < segments - 1; s++) {
      const a = first + s * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const last = first + (segments - 1) * 2;
    index.push(last, last + 1, last + 2);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('blade', new THREE.Float32BufferAttribute(blade, 3));
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(blade.length), 3));
  geometry.setIndex(index);
  geometry.instanceCount = 0;
  return geometry;
}

export function createGrass({ PAINT, world, data, tier, heights, splat, bend, shadow }) {
  const group = new THREE.Group();
  const { palette } = data.world.regions.lingmoor;
  const shared = {
    ...PAINT,
    ...bend.uniforms,
    uHeights: { value: heights.exact },
    uSurface: { value: splat.surface },
    uSplatA: { value: splat.splatA },
    uSplatB: { value: splat.splatB },
    uGrass: { value: [linear('#4A322C'), linear(palette.grassShadow).lerp(linear(palette.grassMid), 0.45), linear(palette.grassMid), linear('#BE9A6A')].map((c) => c.multiply(RUSSET)) },
    uReach: { value: tier.grass.at(-1).to },
    uPixel: { value: 1 / 1080 },
    uShadowMap: { value: null },
    uShadowMatrix: { value: shadow.sun.shadow.matrix },
  };
  // Cells in which nothing grows are never drawn.
  const across = (WORLD.half * 2) / CELL;
  const grows = new Uint8Array(Math.ceil(across) ** 2);
  const columns = Math.ceil(across);
  for (let cz = 0; cz < columns; cz++) {
    for (let cx = 0; cx < columns; cx++) {
      for (let k = 0; k < 16 && !grows[cz * columns + cx]; k++) {
        const u = Math.min(511, Math.floor(((cx + ((k % 4) + 0.5) / 4) / across) * 512));
        const v = Math.min(511, Math.floor(((cz + (Math.floor(k / 4) + 0.5) / 4) / across) * 512));
        if (splat.surfaceData[(v * 512 + u) * 4 + 3] > 20) grows[cz * columns + cx] = 1;
      }
    }
  }

  const rings = tier.grass.map((ring) => {
    const cells = new Float32Array(MAX_CELLS * 4);
    const texture = new THREE.DataTexture(cells, MAX_CELLS, 1, THREE.RGBAFormat, THREE.FloatType);
    const uniforms = { ...shared, uCells: { value: texture }, uRing: { value: new THREE.Vector4(ring.from, ring.to, ring.tufts, 1) } };
    const geometry = tuftGeometry(ring.segments);
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      vertexShader: `#define ATTUNED_VERTEX\n${VERTEX}`,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        void main() {
          gl_FragColor = vec4(vColor, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      uniforms,
      side: THREE.DoubleSide,
    }));
    mesh.name = 'grass';
    mesh.frustumCulled = false;
    group.add(mesh);
    return { ...ring, cells, texture, geometry, mesh, uniforms };
  });

  const box = new THREE.Box3();
  const { groundY } = world;
  return {
    group,
    uniforms: shared,
    dispose() {
      for (const { texture, geometry, mesh } of rings) [texture, geometry, mesh.material].forEach((o) => o.dispose());
    },
    setDensity(k) { rings.forEach((r) => { r.uniforms.uRing.value.w = k; }); },
    update(eye, frustum, pixel) {
      shared.uPixel.value = pixel;
      shared.uShadowMap.value = shadow.sun.shadow.map?.depthTexture ?? null;
      const reach = shared.uReach.value;
      const counts = rings.map(() => 0);
      const x0 = Math.floor((eye.x - reach + WORLD.half) / CELL);
      const z0 = Math.floor((eye.z - reach + WORLD.half) / CELL);
      const span = Math.ceil((reach * 2) / CELL) + 1;
      for (let cz = Math.max(0, z0); cz < Math.min(columns, z0 + span); cz++) {
        for (let cx = Math.max(0, x0); cx < Math.min(columns, x0 + span); cx++) {
          if (!grows[cz * columns + cx]) continue;
          const x = cx * CELL - WORLD.half;
          const z = cz * CELL - WORLD.half;
          const d = Math.hypot(Math.max(x - eye.x, eye.x - x - CELL, 0), Math.max(z - eye.z, eye.z - z - CELL, 0));
          if (d > reach) continue;
          const y = groundY(x + CELL / 2, z + CELL / 2);
          box.min.set(x, y - 4, z);
          box.max.set(x + CELL, y + 4, z + CELL);
          if (!frustum.intersectsBox(box)) continue;
          const n = rings.findIndex((r) => d < r.to);
          const ring = rings[n];
          if (!ring || counts[n] === MAX_CELLS) continue;
          ring.cells[counts[n] * 4] = x;
          ring.cells[counts[n] * 4 + 1] = z;
          counts[n]++;
        }
      }
      rings.forEach((ring, i) => {
        ring.geometry.instanceCount = counts[i] * ring.tufts;
        ring.mesh.visible = counts[i] > 0;
        ring.texture.needsUpdate = true;
      });
    },
  };
}
