// The lake: one plane, cut to the shore by the ground below it. It mirrors the painted sky, not the
// scene.
import * as THREE from 'three';
import { world as DATA } from '../data/world.js';
import { WORLD } from '../core/constants.js';
import { FOG } from './chunks/fog.js';
import { SHADE } from './chunks/shade.js';
import { SKY } from './chunks/sky.js';
import { linear } from './uniforms.js';

export function createWater({ PAINT, skyUniforms, data, simple }) {
  const { lake } = DATA;
  const geometry = new THREE.PlaneGeometry(lake.rx * 2 + 60, lake.rz * 2 + 60).rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec3 vAt;
      void main() {
        vAt = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vAt;
      uniform float uTime;
      uniform vec3 uDeep;
      ${FOG}
      ${SHADE}
      ${SKY}
      void main() {
        float depth = -texture2D(uGroundMap, valleyUv(vAt.xz)).r;
        if (depth < 0.0) discard;
        vec3 ray = vAt - cameraPosition;
        float dist = length(ray);
        ray /= dist;
        // Strokes grow with distance, one size fading into the next; the flat view lays them across.
        float o = max(log2(dist / 14.0), 0.0);
        vec2 local = vAt.xz * 0.075 * exp2(-floor(o));
        vec2 drift = vec2(uTime * 0.004, uTime * 0.007);
        float next = smoothstep(0.3, 1.0, fract(o));
        vec3 a = mix(texture2D(uBrush, local + drift).rgb, texture2D(uBrush, local * 0.5 + drift).rgb, next);
        vec3 b = mix(texture2D(uBrush, local.yx * 1.9 - drift).rgb, texture2D(uBrush, local.yx * 0.95 - drift).rgb, next);
        float wave = (a.r + b.g) * 0.5 - 0.5;

        vec3 mirror = vec3(ray.x, max(-ray.y, 0.0), ray.z);
        // The painter keeps the glow of the horizon on the whole lake: the mirrored ray is held low.
        mirror = normalize(vec3(mirror.x, mirror.y * 0.35 + 0.02 + abs(wave) * 0.22, mirror.z));
        vec3 sky = skyGradient(mirror) * 2.45 * (1.0 - 0.75 * uSkyDark);
        float glance = 0.3 + 0.7 * pow(1.0 - max(-ray.y, 0.0), 2.5);
        vec3 body = mix(uDeep * 1.7, uDeep, smoothstep(0.2, 3.0, depth));
        vec3 color = mix(body, sky, clamp(glance + wave * 0.35, 0.0, 1.0));
        float toSun = max(dot(normalize(mirror.xz), normalize(uSunDir.xz)), 0.0);
        color += uSunColor * step(0.62, pow(toSun, 24.0) * (0.55 + a.r * 0.9)) * (1.0 - uSkyDark) * 0.8;

        float foam = smoothstep(0.13, 0.02, depth + (a.g - 0.5) * 0.12) * step(0.5, b.r + 0.2 * sin(uTime * 0.8 + a.r * 6.0));
        color = mix(color, vec3(0.72, 0.79, 0.72) * 0.75, foam * 0.6);
        color += body * pointTint(vAt, vec3(0.0, 1.0, 0.0)) * 4.0;
        color = worldGrade(color, drained(vAt.xz));

        // The lake keeps the light of the sky longer than the land keeps its own.
        float f = attunedFogAmount(vAt, dist, a.g) * 0.12;
        color = mix(color, attunedFogColor(ray, f), f);
        color = attunedFogBalls(color, ray, dist, a.g);
        float shore = smoothstep(0.0, 0.1, depth + (a.g - 0.5) * 0.05);
        gl_FragColor = vec4(color, max(shore * smoothstep(-0.2, 0.7, depth + 0.35), foam * 0.7));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    uniforms: { ...PAINT, ...skyUniforms, uDeep: { value: linear(data.world.regions.vespermere.palette.water) } },
    defines: simple ? { SKY_SIMPLE: '' } : {},
    transparent: true,
    depthWrite: false,
    // The alpha of the scene target says what is a character. Where the lake hides a body it is the lake
    // that counts, or the contour would be drawn round legs that nobody sees.
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'lake';
  mesh.position.set(lake.x, WORLD.lakeY, lake.z);
  return mesh;
}
