// The long shadows of the evening, baked once at load: what of the valley the low sun reaches.
// First the ground alone, a strip of tiles a frame; then every solid of the layouts as a quad that
// lies along its shadow. The sun stands at 7 degrees, so a wall of 4 m shades 33 m.
//
// One channel holds two answers. From a half to one: how much light the ground gets past the solids.
// Below a half the land is in the way, and the value says how many metres above the ground the light
// begins; things that stand up ask only that, or every wall would lie in its own shadow.
import * as THREE from 'three';
import { SUN_DIR, WORLD } from '../core/constants.js';
import { SHADE_TOP } from './chunks/shade.js';

const TILES = 4;                 // per side
const FLAT = Math.hypot(SUN_DIR.x, SUN_DIR.z);
const CLIMB = SUN_DIR.y / FLAT;  // metres up per metre towards the sun
const AWAY = { x: -SUN_DIR.x / FLAT, z: -SUN_DIR.z / FLAT };

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

/** Half width of a collider across the shadow, and its middle. */
function silhouette(c) {
  const across = (x, z) => Math.abs(x * AWAY.z - z * AWAY.x);
  if (c.type === 'circle') return { x: c.x, z: c.z, half: c.r, deep: c.r };
  if (c.type === 'segment') {
    const hx = (c.bx - c.ax) / 2;
    const hz = (c.bz - c.az) / 2;
    return { x: c.ax + hx, z: c.az + hz, half: across(hx, hz) + c.r, deep: c.r };
  }
  const s = Math.sin(c.yaw);
  const k = Math.cos(c.yaw);
  return { x: c.x, z: c.z, half: across(k * c.hx, -s * c.hx) + across(s * c.hz, k * c.hz), deep: Math.min(c.hx, c.hz) };
}

export function createSunBaker({ renderer, world, heights }) {
  const camera = new THREE.Camera();
  const triangle = new THREE.BufferGeometry();
  triangle.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const ground = new THREE.ShaderMaterial({
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform highp sampler2D uSoft;
      uniform float uSize;
      float at(vec2 xz) { return texture2D(uSoft, (xz + ${WORLD.half.toFixed(1)}) / ${(WORLD.half * 2).toFixed(1)}).r; }
      void main() {
        vec2 xz = gl_FragCoord.xy / uSize * ${(WORLD.half * 2).toFixed(1)} - ${WORLD.half.toFixed(1)};
        float from = max(at(xz), 0.0) + 0.15;
        vec2 toSun = vec2(${(-AWAY.x).toFixed(5)}, ${(-AWAY.z).toFixed(5)});
        float lit = 1.0;
        float shade = 0.0;
        float d = 1.5;
        for (int i = 0; i < 64; i++) {
          vec2 p = xz + toSun * d;
          if (abs(p.x) > ${WORLD.half.toFixed(1)} || abs(p.y) > ${WORLD.half.toFixed(1)}) break;
          float clear = from + d * ${CLIMB.toFixed(5)} - at(p);
          lit = min(lit, clear / (0.24 + d * 0.024));
          shade = max(shade, -clear);
          d += mix(2.0, 14.0, float(i) / 63.0);
        }
        gl_FragColor = vec4(shade > 0.0 ? 0.5 - 0.5 * min(shade / ${SHADE_TOP.toFixed(1)}, 1.0) : 0.5 + 0.5 * clamp(lit, 0.0, 1.0));
      }`,
    uniforms: { uSoft: { value: heights.soft }, uSize: { value: 1 } },
    depthTest: false,
    depthWrite: false,
  });
  const groundScene = new THREE.Scene();
  groundScene.add(Object.assign(new THREE.Mesh(triangle, ground), { frustumCulled: false }));

  const solids = world.colliders();
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3));
  quad.setIndex([0, 1, 2, 1, 3, 2]);
  const place = new Float32Array(solids.length * 4);
  const top = new Float32Array(solids.length * 2);
  solids.forEach((c, i) => {
    const s = silhouette(c);
    place.set([s.x, s.z, s.half, s.deep], i * 4);
    top.set([c.top ?? world.groundY(s.x, s.z) + c.h, c.h], i * 2);
  });
  quad.setAttribute('place', new THREE.InstancedBufferAttribute(place, 4));
  quad.setAttribute('top', new THREE.InstancedBufferAttribute(top, 2));
  quad.instanceCount = solids.length;
  const solid = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute vec4 place;
      attribute vec2 top;
      uniform float uSize;
      varying vec3 vShade;     // metres along, the top there, metres across
      varying float vHalf;
      varying vec2 vAt;
      void main() {
        vec2 along = vec2(${AWAY.x.toFixed(5)}, ${AWAY.z.toFixed(5)});
        float texel = ${(WORLD.half * 2).toFixed(1)} / uSize;
        vHalf = max(place.z, texel * 0.5) + texel;
        float reach = min(top.y / ${CLIMB.toFixed(5)} * 1.6, 160.0);
        float d = position.y * reach;
        vec2 at = place.xy + along * d + vec2(-along.y, along.x) * position.x * vHalf;
        vShade = vec3(d, top.x - d * ${CLIMB.toFixed(5)}, position.x * vHalf);
        vAt = at / ${(WORLD.half * 2).toFixed(1)} + 0.5;
        gl_Position = vec4(at / ${WORLD.half.toFixed(1)}, 0.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform highp sampler2D uSoft;
      uniform float uSize;
      varying vec3 vShade;
      varying float vHalf;
      varying vec2 vAt;
      void main() {
        float h = max(texture2D(uSoft, vAt).r, 0.0);
        float blur = 0.15 + vShade.x * 0.008;
        float under = smoothstep(vShade.y - blur, vShade.y + blur, h);
        float beside = smoothstep(vHalf - ${(WORLD.half * 2).toFixed(1)} / uSize, vHalf, abs(vShade.z));
        gl_FragColor = vec4(0.5 + 0.5 * max(under, beside));
      }`,
    uniforms: { uSoft: { value: heights.soft }, uSize: { value: 1 } },
    depthTest: false,
    depthWrite: false,
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendEquation: THREE.MinEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
  });
  const solidScene = new THREE.Scene();
  solidScene.add(Object.assign(new THREE.Mesh(quad, solid), { frustumCulled: false }));

  /** Renders the map; the ground takes TILES * TILES frames. */
  async function bake(size) {
    const target = new THREE.WebGLRenderTarget(size, size, {
      format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false,
    });
    ground.uniforms.uSize.value = solid.uniforms.uSize.value = size;
    const draw = (scene) => {
      const { autoClear } = renderer;
      const before = renderer.getRenderTarget();
      renderer.autoClear = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(before);
      renderer.autoClear = autoClear;
    };
    const tile = size / TILES;
    target.scissorTest = true;
    for (let i = 0; i < TILES * TILES; i++) {
      target.scissor.set((i % TILES) * tile, Math.floor(i / TILES) * tile, tile, tile);
      draw(groundScene);
      await nextFrame();
    }
    target.scissorTest = false;
    if (solids.length) draw(solidScene);
    return target;
  }

  return { bake };
}

export function readSunMap(renderer, target) {
  const { width: size } = target;
  const data = new Uint8Array(size * size);
  const rgba = new Uint8Array(size * size * 4);
  // Every WebGL 2 device can read RGBA; not every one can read a single channel.
  const copy = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false });
  const scene = new THREE.Scene();
  const material = new THREE.ShaderMaterial({
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D uFrom; void main() { gl_FragColor = vec4(texelFetch(uFrom, ivec2(gl_FragCoord.xy), 0).r); }',
    uniforms: { uFrom: { value: target.texture } },
    depthTest: false,
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  scene.add(Object.assign(new THREE.Mesh(geometry, material), { frustumCulled: false }));
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(copy);
  renderer.render(scene, new THREE.Camera());
  renderer.readRenderTargetPixels(copy, 0, 0, size, size, rgba);
  renderer.setRenderTarget(before);
  for (let i = 0; i < data.length; i++) data[i] = rgba[i * 4];
  [copy, material, geometry].forEach((o) => o.dispose());
  return data;
}
