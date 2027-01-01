// The Sear: the nine ribs of Cinder Hall, burnt pines, and the smoke that never stops.
import * as THREE from 'three';
import { farMesh } from './kit.js';

// The smoke rises where the northern edge still burns. From Lingmoor the hall itself lies outside
// the view that VISUAL.md 16 asks for; the column does not.
const SMOKE = { x: 194, z: 106, height: 66 };

function smokeColumn({ render, world }) {
  const rows = 14;
  const position = [];
  const uv = [];
  const index = [];
  for (let i = 0; i <= rows; i++) {
    for (const side of [-1, 1]) {
      position.push(SMOKE.x, world.groundY(SMOKE.x, SMOKE.z), SMOKE.z);
      uv.push(side, i / rows);
    }
    if (i < rows) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const material = render.makeFx({
    uniforms: { uTime: render.PAINT.uTime },
    vertex: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vAt;
      void main() {
        vUv = uv;
        float t = uv.y;
        vec3 p = position + vec3(t * t * 34.0 + sin(t * 7.0 - uTime * 0.25) * 2.5 * t, t * ${SMOKE.height.toFixed(1)}, 0.0);
        vec2 across = normalize(vec2(p.z - cameraPosition.z, cameraPosition.x - p.x));
        p.xz += across * uv.x * (3.0 + 15.0 * pow(t, 0.8));
        vAt = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragment: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vAt;
      void main() {
        vec2 flow = vec2(vUv.x * 0.22, vUv.y * 0.9 - uTime * 0.012);
        float a = texture2D(uBrush, flow).r;
        float b = texture2D(uBrush, flow * 2.3 + 0.37).g;
        float body = 1.0 - abs(vUv.x + (a - 0.5) * 0.7);
        float cover = smoothstep(0.12, 0.4, body * (0.7 + 0.6 * b)) * smoothstep(0.0, 0.05, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y + (b - 0.5) * 0.3));
        // Lit from the west, red at the foot.
        vec3 color = mix(vec3(0.03, 0.019, 0.03), vec3(0.2, 0.085, 0.075), smoothstep(-0.1, 0.8, -vUv.x + (a - 0.5) * 0.8) * 0.75);
        color = mix(color, vec3(0.5, 0.10, 0.03), 0.6 * (1.0 - smoothstep(0.0, 0.16, vUv.y)));
        gl_FragColor = vec4(mix(attunedFog(color, vAt), color, 0.55), cover * 0.9);
      }`,
  });
  // It is part of the scene, not of the effects: the character mask in alpha must survive.
  Object.assign(material, {
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide, toneMapped: true,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'sear-smoke';
  mesh.frustumCulled = false;
  return mesh;
}

export function buildFar({ render, world }) {
  const { x, z } = world.landmarks.cinder_hall;
  const group = new THREE.Group();
  group.add(farMesh((b) => {
    const { rng } = b;
    for (let i = 0; i < 9; i++) {
      const pz = z + (i - 4) * 3.4;
      for (const side of [-1, 1]) {
        const px = x + side * 5.4;
        b.block(0.8, 9.4, 0.7, { x: px, y: world.groundY(px, pz) - 0.4, z: pz, roll: side * 0.62 }, { tint: '#2A2226', rough: 0.12, taper: 0.7 });
      }
    }
    for (let i = 0; i < 9; i++) {
      const px = x + rng.range(-70, 60);
      const pz = z + rng.range(-52, 30);
      b.block(0.9, rng.range(7, 14), 0.9, { x: px, y: world.groundY(px, pz) - 0.5, z: pz, roll: rng.range(-0.12, 0.12) }, { tint: '#1E1A1C', taper: 0.25 });
    }
  }), smokeColumn({ render, world }));
  return group;
}
