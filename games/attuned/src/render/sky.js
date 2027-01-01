// The dome with its slots for rituals, the four siphon threads and the two fog volumes.
import * as THREE from 'three';
import { clamp } from '../core/math.js';
import { FOG } from './chunks/fog.js';
import { SKY } from './chunks/sky.js';
import { linear } from './uniforms.js';

const BODY_PARS = /* glsl */ `
uniform vec4 uBodyAt[2];       // direction, radius
uniform vec4 uBodyColor[2];    // colour, opacity
uniform vec4 uBodyCorona[2];   // colour, width in radii
uniform float uBodyMoon[2];    // 1: painted moon, 0: flat disc
uniform sampler2D uMoon;
uniform vec4 uNightAt;         // direction, radius of the window
uniform float uNightShare;
`;

const DOME_FRAGMENT = /* glsl */ `
varying vec3 vDir;
${FOG}
${SKY}
${BODY_PARS}
uniform vec4 uSkyTint;
float skyHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

vec3 night(vec3 dir) {
  vec2 cell = dir.xz / (abs(dir.y) + 0.35) * 46.0;
  vec2 id = floor(cell);
  float star = skyHash(id);
  float d = length(fract(cell) - vec2(skyHash(id + 3.1), skyHash(id + 7.7)) * 0.6 - 0.2);
  return vec3(0.008, 0.007, 0.022) + vec3(0.85, 0.9, 1.0) * step(0.86, star) * smoothstep(0.09 * star, 0.0, d) * 1.4;
}

/** A disc in the sky: an eclipse, a moon, a second sun. */
vec3 skyBody(vec3 color, vec3 dir, float stroke, vec4 at, vec4 face, vec4 corona, float moon) {
  if (face.a <= 0.0) return color;
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), at.xyz) + vec3(1e-4, 0.0, 0.0));
  vec2 p = vec2(dot(dir, side), dot(dir, cross(at.xyz, side))) / sin(at.w);
  float r = dot(dir, at.xyz) > 0.0 ? length(p) : 9.0;
  vec3 skin = mix(vec3(1.0), textureLod(uMoon, clamp(p * 0.4 + 0.5, 0.0, 1.0), 0.0).rgb * 1.3, moon);
  color += corona.rgb * face.a * pow(clamp(1.0 - (r - 1.0) / max(corona.a, 0.01), 0.0, 1.0), 2.0) * step(1.0, r);
  return mix(color, face.rgb * skin, face.a * (1.0 - smoothstep(0.97, 1.0, r + stroke * 0.03)));
}

void main() {
  vec3 dir = normalize(vDir);
  // Strokes: the picture is read a little beside where it is.
  vec3 stroke = texture2D(uBrush, vec2(atan(dir.x, dir.z) * 1.6, dir.y * 3.2)).rgb - 0.5;
  dir = normalize(dir + vec3(stroke.r, stroke.g * 0.45, -stroke.r) * 0.008);
  vec3 color = skyColor(dir);
  color *= 1.0 + stroke.g * 0.08;
  float sun = degrees(acos(clamp(dot(normalize(vDir), uSunDir), -1.0, 1.0)));
  float disc = 1.0 - smoothstep(1.0, 1.25, sun + stroke.r * 0.25);
  color = mix(color, mix(vec3(1.0, 0.54, 0.2), vec3(1.25, 1.0, 0.62), 1.0 - smoothstep(0.2, 1.0, sun)) * 1.15, disc * (1.0 - uSkyDark));
  if (uNightShare > 0.0) {
    float d = acos(clamp(dot(dir, uNightAt.xyz), -1.0, 1.0));
    color = mix(color, night(dir), uNightShare * (1.0 - smoothstep(uNightAt.w * 0.92, uNightAt.w, d + stroke.r * 0.05)));
  }
  color = skyBody(color, dir, stroke.r, uBodyAt[0], uBodyColor[0], uBodyCorona[0], uBodyMoon[0]);
  color = skyBody(color, dir, stroke.r, uBodyAt[1], uBodyColor[1], uBodyCorona[1], uBodyMoon[1]);
  color = mix(color, dot(color, vec3(0.33)) * uSkyTint.rgb * 1.6, uSkyTint.a);
  // Haze: the land's last fog colour carries on a little above the skyline.
  color = mix(color, uFogFar, (1.0 - smoothstep(-1.0, 3.2, degrees(asin(clamp(dir.y, -1.0, 1.0))))) * 0.55 * min(uFogDensity, 1.4));
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const THREAD_SEGMENTS = 64;

/** Four arcs in one strip mesh, and the glint where they meet. */
function createThreads({ render, world, data, tower }) {
  const { anchors } = data.world;
  const position = [];
  const next = [];
  const kind = [];               // share along the arc, side, which thread; the glint is thread 4
  const index = [];
  // The arcs meet a little above the tower and run down to it together. VISUAL.md 2.11 lets them rise
  // to 180 m; with the land halved they peak just above the meeting point, inside the Roam frame.
  const meet = tower.clone().setY(tower.y + 4);
  const at = ({ foot }, t, out = new THREE.Vector3()) => {
    if (t > 0.94) return out.lerpVectors(meet, tower, (t - 0.94) / 0.06);
    const v = t / 0.94;
    const u = 1 - v;
    for (const axis of ['x', 'z']) out[axis] = foot[axis] * u * u + (foot[axis] * 0.68 + meet[axis] * 0.32) * 2 * u * v + meet[axis] * v * v;
    out.y = foot.y * u * u + (meet.y + 3) * 2 * u * v + meet.y * v * v;
    return out;
  };
  anchors.forEach((anchor, n) => {
    const a = { foot: new THREE.Vector3(anchor.x, world.groundY(anchor.x, anchor.z) + 8, anchor.z) };
    for (let i = 0; i <= THREAD_SEGMENTS; i++) {
      const t = i / THREAD_SEGMENTS;
      const p = at(a, t);
      const q = at(a, t + 0.001);
      for (const side of [-1, 1]) {
        position.push(p.x, p.y, p.z);
        next.push(q.x, q.y, q.z);
        kind.push(t, side, n);
      }
      if (i < THREAD_SEGMENTS) {
        const v = (n * (THREAD_SEGMENTS + 1) + i) * 2;
        index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
    }
  });
  const first = position.length / 3;
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    position.push(meet.x, meet.y, meet.z);
    next.push(x, y, 0);
    kind.push(0, 0, 4);
  }
  index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('ahead', new THREE.Float32BufferAttribute(next, 3));
  geometry.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 3));
  geometry.setIndex(index);
  const uniforms = {
    uTime: render.PAINT.uTime,
    uBroken: { value: new THREE.Vector4(-1, -1, -1, -1) },   // when each thread snapped, plus 10 s; -1 while it holds
    uPixel: { value: 1 / 540 },
  };
  const material = render.makeFx({
    blend: 'add',
    uniforms,
    vertex: /* glsl */ `
      attribute vec3 ahead;
      attribute vec3 kind;
      uniform float uTime;
      uniform vec4 uBroken;
      uniform float uPixel;
      varying vec3 vThread;     // share along, across, brightness
      varying vec3 vAt;
      varying vec2 vGlint;
      void main() {
        vec3 p = position;
        vGlint = vec2(0.0);
        vThread = vec3(kind.xy, 1.0);
        if (kind.z > 3.5) {
          vec4 view = viewMatrix * vec4(p, 1.0);
          float a = uTime * 0.785;
          vGlint = mat2(cos(a), sin(a), -sin(a), cos(a)) * ahead.xy;
          view.xy += ahead.xy * max(3.0, -view.z * uPixel * 9.0);
          vAt = p;
          vThread = vec3(0.0, 0.0, step(uBroken.x, 0.0) * 0.25 + step(uBroken.y, 0.0) * 0.25 + step(uBroken.z, 0.0) * 0.25 + step(uBroken.w, 0.0) * 0.25);
          gl_Position = projectionMatrix * view;
          return;
        }
        float t = kind.x;
        float sway = sin(t * 9.0 + uTime * 0.7 + kind.z * 2.0) * 0.8 + sin(t * 23.0 - uTime * 1.1) * 0.3;
        p.xz += vec2(sway, -sway) * sin(t * 3.14159);
        float snapped = uBroken[int(kind.z)];
        if (snapped >= 0.0) {
          float gone = clamp((uTime + 10.0 - snapped) / 1.5, 0.0, 1.0);
          float loose = smoothstep(gone * 1.2 - 0.2, gone * 1.2, t);
          p.y += (1.0 - loose) * 30.0 * gone;
          p.xz += vec2(sin(t * 14.0 + gone * 9.0), cos(t * 11.0 + gone * 7.0)) * 14.0 * gone * (1.0 - t);
          vThread.z = loose * (1.0 - gone);
        }
        vec4 here = viewMatrix * vec4(p, 1.0);
        vec4 there = viewMatrix * vec4(p + ahead - position, 1.0);
        vec2 along = normalize(there.xy / -there.z - here.xy / -here.z + 1e-7);
        here.xy += vec2(-along.y, along.x) * kind.y * max(0.3, -here.z * uPixel * 0.85);
        vAt = p;
        gl_Position = projectionMatrix * here;
      }`,
    fragment: /* glsl */ `
      varying vec3 vThread;
      varying vec3 vAt;
      varying vec2 vGlint;
      void main() {
        vec3 color = mix(vec3(0.686, 0.645, 0.578), vec3(0.888, 0.723, 0.434), smoothstep(0.55, 0.2, vThread.x));
        float k = 0.85 * vThread.z * (1.0 - 0.4 * abs(vThread.y));
        if (dot(vGlint, vGlint) > 0.0) {
          vec2 g = abs(vGlint);
          k = vThread.z * (0.05 / (g.x * g.y * 14.0 + 0.035)) * smoothstep(1.0, 0.1, max(g.x, g.y)) * 0.9;
        }
#ifdef ATTUNED_HARDWARE_DEPTH
        k *= 0.55;                 // light adds up in display values here, and there more quickly
#endif
        gl_FragColor = vec4(color * k * attunedDepth(), 1.0);
      }`,
  });
  material.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'threads';
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.userData.share = 'world';
  return { mesh, uniforms };
}

export async function createSky({ render, world, data, assets, simple }) {
  const { PAINT } = render;
  const { palette } = data;
  const [clouds, moon] = await Promise.all([assets.texture('art/sky-clouds.webp'), assets.texture('art/sky-moon.webp')]);
  clouds.wrapS = THREE.MirroredRepeatWrapping;
  clouds.flipY = true;
  clouds.needsUpdate = true;
  const colours = (list) => ({ value: list.map(linear) });
  const vec4s = () => ({ value: [new THREE.Vector4(0, 1, 0, 0.1), new THREE.Vector4(0, 1, 0, 0.1)] });
  const uniforms = {
    uSkyStops: colours([palette.sky.zenith, palette.sky.upper, palette.sky.mid, palette.sky.horizon]),
    uCloudTint: colours([palette.cloud.shadow, palette.cloud.body, palette.cloud.lit]),
    uClouds: { value: clouds },
    uCloudTime: { value: 0 },
    uCloudNear: { value: 1 },
    uSkyDark: { value: 0 },
    uSwirl: { value: new THREE.Vector4(0, 0, 0, 0) },
    uBodyAt: vec4s(),
    uBodyColor: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    uBodyCorona: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    uBodyMoon: { value: [0, 0] },
    uMoon: { value: moon },
    uNightAt: { value: new THREE.Vector4(0, 1, 0, 0.3) },
    uNightShare: { value: 0 },
  };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 12), new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 at = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = at.xyww;
      }`,
    fragmentShader: DOME_FRAGMENT,
    uniforms: { ...PAINT, ...uniforms },
    defines: simple ? { SKY_SIMPLE: '' } : {},
    side: THREE.BackSide,
    depthWrite: false,
  }));
  dome.material.depthFunc = THREE.LessEqualDepth;
  dome.name = 'sky';
  dome.frustumCulled = false;
  dome.renderOrder = 1000;       // last of the opaque things: only where nothing else is

  const keep = world.landmarks.marrowhold;
  const threads = createThreads({ render, world, data, tower: new THREE.Vector3(keep.x, keep.y + 34, keep.z - 2) });
  const direction = new THREE.Vector3();
  const setDirection = (target, p) => {
    direction.set(p.dir?.x ?? 0, p.dir?.y ?? 1, p.dir?.z ?? 0).normalize();
    target.set(direction.x, direction.y, direction.z, p.radius ?? 0.1);
  };

  /** The thread of anchor `n` snapped at `time` (simulation seconds); null makes it whole again. */
  function snap(n, time) {
    const { value } = threads.uniforms.uBroken;
    if (n < 0) return;
    if (time === null) value.setComponent(n, -1);
    else if (value.getComponent(n) < 0) value.setComponent(n, time + 10);
  }

  return {
    dome,
    threads: threads.mesh,
    uniforms,
    setPixel(v) { threads.uniforms.uPixel.value = v; },
    api: {
      darken(v) { uniforms.uSkyDark.value = clamp(v, 0, 1); },
      tint(hex, k) {
        const c = linear(hex);
        PAINT.uSkyTint.value.set(c.r, c.g, c.b, k);
      },
      /** Turns the clouds about the sky above (x, z); `eye` is the clear middle in radians. */
      swirl(params) {
        if (!params) return uniforms.uSwirl.value.set(0, 0, 0, 0);
        const { x, z, turn, eye } = params;
        const d = Math.max(60, Math.hypot(x - render.camera.position.x, z - render.camera.position.z));
        return uniforms.uSwirl.value.set((x - render.camera.position.x) / d, (z - render.camera.position.z) / d, turn, Math.max(eye, 0.001));
      },
      /** { dir: {x, y, z}, radius (radians), hex, k, moon?, corona?: { hex, width } } or null */
      body(slot, params) {
        const color = uniforms.uBodyColor.value[slot];
        if (!params) return color.set(0, 0, 0, 0);
        setDirection(uniforms.uBodyAt.value[slot], params);
        const c = linear(params.hex ?? '#ffffff');
        const corona = linear(params.corona?.hex ?? '#000000');
        uniforms.uBodyCorona.value[slot].set(corona.r, corona.g, corona.b, params.corona?.width ?? 0);
        uniforms.uBodyMoon.value[slot] = params.moon ? 1 : 0;
        return color.set(c.r, c.g, c.b, params.k ?? 1);
      },
      /** A round window into the night: { dir, radius (radians), k } or null. */
      window(params) {
        uniforms.uNightShare.value = params ? params.k ?? 1 : 0;
        if (params) setDirection(uniforms.uNightAt.value, params);
      },
      threadBreak(anchorId) {
        snap(data.world.anchors.findIndex((a) => a.id === anchorId), PAINT.uTime.value);
      },
      fogVolume(slot, params) {
        const ball = PAINT.uFogBall.value[slot];
        if (!ball) return;
        if (!params) {
          ball.w = 0;
          return;
        }
        const { x, z, r, height, density, hex } = params;
        ball.set(x, world.groundY(x, z), z, density);
        PAINT.uFogBallShape.value[slot].set(r, height, 0, 0);
        PAINT.uFogBallColor.value[slot].set(hex);
      },
    },
    snap,
  };
}
