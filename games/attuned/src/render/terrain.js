// The valley's ground: one mesh per kind of patch, one instance per chunk, and the hills beyond the border.
import * as THREE from 'three';
import { WORLD } from '../core/constants.js';
import { clamp, lerp, smoothstep } from '../core/math.js';
import { noise } from '../world/height.js';
import { FOG } from './chunks/fog.js';
import { GROUND_COLOR, GROUND_PARS, HEIGHTS } from './chunks/ground.js';
import { SHADE } from './chunks/shade.js';
import { buildPatch, CHUNK, CHUNK_CELLS, CHUNKS, PATCHES, patchAt } from './patch.js';
import { linear } from './uniforms.js';

const LAYERS = ['ground-heath', 'ground-leaflitter', 'ground-shore', 'ground-scree', 'ground-ash', 'ground-snow', 'rock-paint'];
const HEM = 1.5;

/** All ground pictures as the layers of one texture. */
export async function loadLayers({ assets, size }) {
  const canvas = new OffscreenCanvas(size, size);
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const bytes = new Uint8Array(size * size * 4 * LAYERS.length);
  const pictures = await Promise.all(LAYERS.map((name) => assets.texture(`art/${name}.webp`)));
  pictures.forEach((picture, i) => {
    const { image } = picture;
    if (image.data) return bytes.fill(128, i * size * size * 4, (i + 1) * size * size * 4);   // the grey placeholder
    g.drawImage(image, 0, 0, size, size);
    return bytes.set(g.getImageData(0, 0, size, size).data, i * size * size * 4);
  });
  const texture = new THREE.DataArrayTexture(bytes, size, size, LAYERS.length);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export function heightTextures(world) {
  const exact = new THREE.DataTexture(world.heights, world.size, world.size, THREE.RedFormat, THREE.FloatType);
  exact.minFilter = exact.magFilter = THREE.NearestFilter;
  exact.needsUpdate = true;
  // Half floats can be filtered on every device. 512 texels, so that uv = position.
  const n = world.size - 1;
  const half = new Uint16Array(n * n);
  for (let z = 0; z < n; z++) {
    for (let x = 0; x < n; x++) {
      const at = z * world.size + x;
      const mean = (world.heights[at] + world.heights[at + 1] + world.heights[at + world.size] + world.heights[at + world.size + 1]) / 4;
      half[z * n + x] = THREE.DataUtils.toHalfFloat(mean);
    }
  }
  const soft = new THREE.DataTexture(half, n, n, THREE.RedFormat, THREE.HalfFloatType);
  soft.minFilter = soft.magFilter = THREE.LinearFilter;
  soft.needsUpdate = true;
  return { exact, soft };
}

export function createTerrain({ world, data, paint, heights, splat, layers }) {
  const group = new THREE.Group();
  const lingmoor = data.world.regions.lingmoor.palette;
  const uniforms = {
    uHeights: { value: heights.exact },
    uLayers: { value: layers },
    uSurface: { value: splat.surface },
    uSplatA: { value: splat.splatA },
    uSplatB: { value: splat.splatB },
    uHeather: { value: linear(lingmoor.heather) },
    uHeatherLight: { value: linear(lingmoor.heatherLight) },
    uTrail: { value: linear('#8A6456') },
    uPeat: { value: linear(lingmoor.peat) },
  };
  const material = paint.makePaint({
    terrain: true,
    patch: {
      key: 'terrain',
      uniforms,
      vertexPars: `attribute vec2 chunk;\n${HEIGHTS}`,
      vertex: /* glsl */ `
        vec2 grid = position.xz + chunk;
        transformed = vec3(grid.x * CELL - ${WORLD.half.toFixed(1)}, texelFetch(uHeights, ivec2(grid), 0).r - position.y * ${HEM.toFixed(1)}, grid.y * CELL - ${WORLD.half.toFixed(1)});`,
      fragmentPars: GROUND_PARS,
      fragment: GROUND_COLOR,
    },
  });
  material.defines.PAINT_BRUSH_OWN = '';

  const patches = PATCHES.map(([step, hem]) => {
    const patch = buildPatch(step, hem);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(patch.vertices, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(patch.vertices.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    geometry.setIndex(new THREE.BufferAttribute(patch.index, 1));
    const chunk = new THREE.InstancedBufferAttribute(new Float32Array(CHUNKS * CHUNKS * 2), 2).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('chunk', chunk);
    geometry.instanceCount = 0;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `terrain-${step}${hem ? '' : '-far'}`;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    return { mesh, chunk, geometry };
  });

  const boxes = [];
  for (let cz = 0; cz < CHUNKS; cz++) {
    for (let cx = 0; cx < CHUNKS; cx++) {
      let lo = Infinity;
      let hi = -Infinity;
      for (let z = 0; z <= CHUNK_CELLS; z++) {
        for (let x = 0; x <= CHUNK_CELLS; x++) {
          const h = world.heights[(cz * CHUNK_CELLS + z) * world.size + cx * CHUNK_CELLS + x];
          lo = Math.min(lo, h);
          hi = Math.max(hi, h);
        }
      }
      const x = cx * CHUNK - WORLD.half;
      const z = cz * CHUNK - WORLD.half;
      boxes.push({
        cx, cz,
        box: new THREE.Box3(new THREE.Vector3(x, lo - HEM, z), new THREE.Vector3(x + CHUNK, hi, z + CHUNK)),
      });
    }
  }

  return {
    group,
    material,
    /** Picks the chunks in view and how finely each is drawn. */
    update(eye, frustum, near) {
      const counts = PATCHES.map(() => 0);
      for (const { cx, cz, box } of boxes) {
        if (!frustum.intersectsBox(box)) continue;
        const level = patchAt(box.distanceToPoint(eye), near);
        patches[level].chunk.array.set([cx * CHUNK_CELLS, cz * CHUNK_CELLS], counts[level] * 2);
        counts[level]++;
      }
      patches.forEach(({ mesh, chunk, geometry }, i) => {
        geometry.instanceCount = counts[i];
        mesh.visible = counts[i] > 0;
        chunk.needsUpdate = true;
      });
    },
  };
}

/** Bare hills round the valley, out to 1.5 km. They only have to be a quiet edge. */
export function createHills({ world, PAINT }) {
  const around = 192;
  const out = [-6, 14, 50, 95, 150, 215, 290, 380, 480, 600, 760, 950, 1200];
  const position = [];
  const index = [];
  for (const [ring, d] of out.entries()) {
    for (let i = 0; i <= around; i++) {
      const angle = (i / around) * Math.PI * 2;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const border = WORLD.half / Math.max(Math.abs(c), Math.abs(s));
      // The square of the valley turns into a circle on the way out.
      const r = lerp(border, WORLD.half * 1.2, smoothstep(0, 400, d)) + d;
      const x = c * r;
      const z = s * r;
      const edge = world.groundY(clamp(c * border, -249, 249), clamp(s * border, -249, 249));
      const north = smoothstep(0.1, 0.9, -s);
      const east = smoothstep(0.3, 1, c);
      const rolling = Math.pow(noise(x / 150 + 7, z / 150, 201), 1.6) * (34 + 30 * north - 12 * east) + noise(x / 45, z / 45, 202) * 8;
      const wave = 10 + rolling * smoothstep(0, 260, d) + d * 0.012;
      position.push(x, ring ? lerp(edge - 1, wave, smoothstep(0, 130, d)) : edge - 5, z);
      if (ring === 0 || i === around) continue;
      const a = ring * (around + 1) + i;
      const b = a - around - 1;
      index.push(b, b + 1, a, b + 1, a + 1, a);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const material = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec3 vAt;
      varying vec3 vN;
      void main() {
        vAt = position;
        vN = normal;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vAt;
      varying vec3 vN;
      ${FOG}
      ${SHADE}
      void main() {
        vec3 n = normalize(vN);
        vec3 brush = texture2D(uBrush, vAt.xz * 0.004 + vAt.y * 0.01).rgb;
        float tone = dot(n, normalize(uLightDir.xyz + vec3(0.0, 0.12, 0.0))) * 0.5 + 0.5 + (brush.r - 0.5) * 0.12;
        vec3 color = vec3(0.17, 0.095, 0.085) * (bandTint(tone, 0.02) + ambientTint(n.y));
        color = worldGrade(color, 0.0);
        gl_FragColor = vec4(attunedFog(color, vAt), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    uniforms: PAINT,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'hills';
  mesh.frustumCulled = false;
  return mesh;
}
