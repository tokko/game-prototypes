// Stand-in for src/render: flat shading, one sun with shadows, a follow camera. It keeps the
// whole interface of ARCHITECTURE.md 4.4, including makePaint's `patch` hook and makeFx.
import * as THREE from 'three';
import { DT, SHADOW_DIR, SUN_DIR, WORLD } from '../core/constants.js';
import { clamp, damp, lerp, wrapAngle } from '../core/math.js';
import { TIERS } from '../core/tiers.js';
import { data } from '../data/index.js';

const DEG = Math.PI / 180;
const SKY = data.palette.sky.mid;

const FOG_CHUNK = /* glsl */ `
#ifndef ATTUNED_CHUNKS
#define ATTUNED_CHUNKS
uniform vec3 uFogNear;
uniform vec3 uFogFar;
uniform float uFogDensity;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
vec3 attunedFog(vec3 color, vec3 worldPos) {
  vec3 ray = worldPos - cameraPosition;
  float dist = length(ray);
  float f = 1.0 - exp(-pow(dist * 0.0052 * uFogDensity, 1.6));
  vec3 fog = mix(uFogNear, uFogFar, smoothstep(0.2, 0.9, f));
  fog += uSunColor * pow(max(dot(ray / max(dist, 0.001), uSunDir), 0.0), 6.0) * 0.35 * f;
  return mix(color, fog, f);
}
// Fragments are depth tested by the hardware here; the real renderer reads scene depth.
float attunedDepth() { return 1.0; }
#endif
`;

function makePaintUniforms() {
  const value = (v) => ({ value: v });
  const colour = (hex) => value(new THREE.Color(hex));
  const vec4s = () => value(Array.from({ length: 4 }, () => new THREE.Vector4()));
  const brush = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  brush.needsUpdate = true;
  return {
    uTime: value(0),
    uSunDir: value(new THREE.Vector3(SUN_DIR.x, SUN_DIR.y, SUN_DIR.z)),
    uSunColor: colour('#FFB978'),
    uFogNear: colour(data.palette.fog.near),
    uFogFar: colour(data.palette.fog.far),
    uFogDensity: value(1),
    uAnchors: vec4s(),           // x, z, radius, strength of the drained look
    uSkyTint: value(new THREE.Vector4(0, 0, 0, 0)),
    uRitualLight: value(new THREE.Vector4(0, 0, 0, 0)),
    uBrush: value(brush),
    uWind: value(new THREE.Vector3(1, 0, 0.6)),
    uWetness: value(0),
  };
}

function groundTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const v = 205 + ((i * 97) % 50);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect((i * 89) % 253, (i * 151) % 251, 3 + (i % 5), 2 + (i % 3));
  }
  g.strokeStyle = 'rgba(60,40,50,0.35)';
  g.lineWidth = 2;
  g.strokeRect(1, 1, 254, 254);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(WORLD.half / 2, WORLD.half / 2);   // one square is 4 m
  texture.anisotropy = 4;
  return texture;
}

function terrain(world) {
  const step = 4;
  const n = (world.size - 1) / step + 1;
  const geometry = new THREE.PlaneGeometry(WORLD.half * 2, WORLD.half * 2, n - 1, n - 1);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) position.setY(iz * n + ix, world.heights[iz * step * world.size + ix * step]);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export async function createRender({ canvas, tier, world, clock }) {
  const config = TIERS[tier];
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: config.antialias || config.msaa > 0, powerPreference: 'high-performance', preserveDrawingBuffer: false,
  });
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(data.palette.fog.far, 40, 320);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.3, 1200);
  const solid = new THREE.Group();
  const water = new THREE.Group();
  const fx = new THREE.Group();
  const held = new THREE.Group();
  held.visible = false;
  scene.add(solid, water, fx, held);

  const hemisphere = new THREE.HemisphereLight('#8C7AB8', '#6A5240', 1.5);
  const sun = new THREE.DirectionalLight('#FFB978', 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(config.shadow.size);
  const half = config.shadow.range / 2;
  Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 200 });
  sun.shadow.camera.layers.set(1);
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.05;
  scene.add(hemisphere, sun, sun.target);
  const points = Array.from({ length: config.pointLights }, () => {
    const light = new THREE.PointLight('#ffffff', 0, 10, 1.5);
    scene.add(light);
    return light;
  });

  const PAINT = makePaintUniforms();

  function caster(mesh, { shadowOnly = false } = {}) {
    mesh.castShadow = true;
    if (shadowOnly) mesh.layers.set(1);
    else mesh.layers.enable(1);
  }

  function makePaint({ map = null, alphaTest = false, vertexColor = false, twoSided = false, glow = null, patch = null } = {}) {
    const material = new THREE.MeshStandardMaterial({
      map, vertexColors: vertexColor, roughness: 1, metalness: 0,
      alphaTest: alphaTest ? 0.5 : 0, side: twoSided ? THREE.DoubleSide : THREE.FrontSide,
    });
    if (glow) material.emissive.set(glow.hex);
    if (patch) {
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, patch.uniforms);
        shader.vertexShader = shader.vertexShader
          .replace('void main() {', `${patch.vertexPars ?? ''}\nvoid main() {`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>\n${patch.vertex ?? ''}`);
        shader.fragmentShader = shader.fragmentShader
          .replace('void main() {', `${patch.fragmentPars ?? ''}\nvoid main() {`)
          .replace('#include <color_fragment>', `#include <color_fragment>\n${patch.fragment ?? ''}`);
      };
      material.customProgramCacheKey = () => patch.key;
    }
    return material;
  }

  function makeFx({ vertex, fragment, uniforms = {}, blend = 'alpha', defines = {} }) {
    const shared = {};
    for (const name of ['uFogNear', 'uFogFar', 'uFogDensity', 'uSunDir', 'uSunColor']) shared[name] = PAINT[name];
    return new THREE.ShaderMaterial({
      vertexShader: `${FOG_CHUNK}\n${vertex}`,
      fragmentShader: `${FOG_CHUNK}\n${fragment}`,
      uniforms: { ...shared, ...uniforms },
      defines,
      transparent: true,
      depthWrite: false,
      blending: blend === 'add' ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
  }

  // The stage.
  const ground = new THREE.Mesh(terrain(world), makePaint({ map: groundTexture() }));
  ground.material.color.set('#9A7A5C');
  ground.receiveShadow = true;
  solid.add(ground);
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.half * 2, WORLD.half * 2).rotateX(-Math.PI / 2),
    makePaint({}));
  lake.material.color.set('#1E4A46');
  lake.position.y = WORLD.lakeY - 0.06;
  water.add(lake);
  for (const c of world.colliders?.() ?? []) {
    const geometry = c.type === 'box' ? new THREE.BoxGeometry(c.hx * 2, c.h, c.hz * 2)
      : new THREE.CylinderGeometry(c.r, c.r, c.h, 16);
    const mesh = new THREE.Mesh(geometry, makePaint({}));
    mesh.material.color.set(data.palette.rock.light);
    mesh.position.set(c.x, world.groundY(c.x, c.z) + c.h / 2, c.z);
    mesh.rotation.y = c.yaw ?? 0;
    mesh.receiveShadow = true;
    caster(mesh);
    solid.add(mesh);
  }

  // Camera. yaw is the heading it looks along, pitch is negative looking down.
  const wheel = data.tuning.camera.wheel;
  let pinned = null;
  let snap = true;
  let wheelSteps = 0;
  let tilt = 0;
  let punch = { fov: 0, left: 0, dur: 1 };
  let shake = { size: 0, left: 0 };
  let phone = false;
  const pivot = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const panOffset = new THREE.Vector3();
  const state = { distance: 10, pitch: -20 * DEG, fov: 50 };

  const cam = {
    mode: 'roam',
    yaw: Math.PI,
    pitch: -20 * DEG,
    orbit(dx, dy) {
      cam.yaw = wrapAngle(cam.yaw + dx);
      tilt = clamp(tilt + dy, -40 * DEG, 16 * DEG);
    },
    zoom(d) { wheelSteps = clamp(wheelSteps + d, -2, 2); },
    pan(dx, dz) { panOffset.x += dx; panOffset.z += dz; },
    shake(size, s) { shake = { size: Math.min(size, data.tuning.camera.shakeMaxDeg), left: s }; },
    punch(fovDeg, s) { punch = { fov: fovDeg, left: s, dur: s }; },
    setMode(mode, args = null) {
      pinned = mode === 'auto' && !args ? null : { ...args, ...(mode !== 'auto' && { preset: mode }) };
      cam.mode = pinned?.preset ?? mode;
      if (args?.yaw !== undefined) cam.yaw = args.yaw;
      panOffset.set(0, 0, 0);
      wheelSteps = 0;
      tilt = 0;
      snap = true;
    },
  };

  function framing(s, me) {
    const near = s.actors.some((a) => a.side === 'ashen' && a.alive && a.engaged
      && Math.hypot(a.x - me.x, a.z - me.z) < data.tuning.camera.fight.within);
    let preset = near || s.mode === 'fight' ? 'fight' : 'roam';
    if (me.ritual) {
      const ritual = s.rituals.find((r) => r.id === me.ritual);
      if (ritual?.phase === 'striking') preset = 'witness';
      else if (ritual) preset = 'ritual';
    }
    preset = pinned?.preset ?? preset;
    cam.mode = preset;
    const c = data.tuning.camera;
    const base = c[preset] ?? c.fight;
    const out = {
      distance: base.distance ?? base.back ?? 10,
      pitch: (base.pitchDeg ?? -24) * DEG + tilt,
      fov: base.fovDeg,
      pivot: preset === 'roam' ? c.roam.pivot : 1.5,
      ahead: base.ahead ?? 0,
      shoulder: preset === 'roam' ? c.roam.shoulder : 0,
    };
    if (preset === 'fight' && wheelSteps) {
      const point = wheel[2 + wheelSteps];
      out.distance = point[0];
      out.pitch = point[1] * DEG;
    }
    if (pinned?.distance !== undefined) out.distance = pinned.distance;
    if (pinned?.pitch !== undefined) out.pitch = pinned.pitch;
    if (pinned?.fov !== undefined) out.fov = pinned.fov;
    if (phone) {
      out.distance *= c.phone.distance;
      out.fov += c.phone.fovAddDeg;
    }
    return out;
  }

  function placeCamera(s, alpha, dt) {
    const me = s.actors.find((a) => a.id === s.controlled) ?? s.actors[0];
    if (!me) return;
    const f = framing(s, me);
    const sin = Math.sin(cam.yaw);
    const cos = Math.cos(cam.yaw);
    const x = pinned?.x ?? lerp(me.px, me.x, alpha);
    const z = pinned?.z ?? lerp(me.pz, me.z, alpha);
    goal.set(
      x + sin * f.ahead - cos * f.shoulder + panOffset.x,
      (pinned?.y ?? lerp(me.py, me.y, alpha)) + f.pivot,
      z + cos * f.ahead + sin * f.shoulder + panOffset.z,
    );
    const lambda = 1 / data.tuning.camera.spring * 3;
    if (snap) {
      pivot.copy(goal);
      Object.assign(state, { distance: f.distance, pitch: f.pitch, fov: f.fov });
      snap = false;
    } else {
      pivot.lerp(goal, 1 - Math.exp(-lambda * dt));
      state.distance = damp(state.distance, f.distance, 4, dt);
      state.pitch = damp(state.pitch, f.pitch, 4, dt);
      state.fov = damp(state.fov, f.fov, 4, dt);
    }
    cam.pitch = state.pitch;
    const flat = Math.cos(state.pitch) * state.distance;
    camera.position.set(pivot.x - sin * flat, pivot.y - Math.sin(state.pitch) * state.distance, pivot.z - cos * flat);
    camera.position.y = Math.max(camera.position.y,
      world.groundY(camera.position.x, camera.position.z) + data.tuning.camera.ground);
    camera.lookAt(pivot);
    if (shake.left > 0) {
      shake.left -= dt;
      camera.rotateX(Math.sin(s.time * 97) * shake.size * DEG);
      camera.rotateY(Math.sin(s.time * 71) * shake.size * DEG);
    }
    let fov = state.fov;
    if (punch.left > 0) {
      punch.left -= dt;
      fov += punch.fov * Math.max(0, punch.left / punch.dur);
    }
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    sun.target.position.set(pivot.x, pivot.y - f.pivot, pivot.z);
    sun.position.set(SHADOW_DIR.x, SHADOW_DIR.y, SHADOW_DIR.z).multiplyScalar(80).add(sun.target.position);
  }

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const projected = new THREE.Vector3();

  function rayFromScreen(px, py, out = { ox: 0, oy: 0, oz: 0, dx: 0, dy: 0, dz: 0 }) {
    ndc.set((px / canvas.clientWidth) * 2 - 1, 1 - (py / canvas.clientHeight) * 2);
    camera.updateMatrixWorld();
    raycaster.setFromCamera(ndc, camera);
    const { origin, direction } = raycaster.ray;
    return Object.assign(out, { ox: origin.x, oy: origin.y, oz: origin.z, dx: direction.x, dy: direction.y, dz: direction.z });
  }

  const quality = {
    tier,
    scale: config.scale,
    density: 1,
    set(name) {
      quality.tier = name;
      quality.scale = TIERS[name].scale;
      resize();
    },
  };

  function resize() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    const cap = TIERS[quality.tier];
    let ratio = Math.min(window.devicePixelRatio || 1, cap.maxDpr) * quality.scale;
    if (cap.maxLongSide) ratio = Math.min(ratio, cap.maxLongSide / Math.max(width, height));
    renderer.setSize(Math.round(width * ratio), Math.round(height * ratio), false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    phone = height < 500;
  }

  let cpuMs = 0;
  let frameMs = 0;
  let lastDraw = 0;

  function draw() {
    const began = performance.now();
    renderer.info.reset();
    renderer.render(scene, camera);
    cpuMs = performance.now() - began;
    if (lastDraw) frameMs = began - lastDraw;
    lastDraw = began;
  }

  function stats() {
    const calls = { world: 0, characters: 0, shadow: 0, effects: 0, total: renderer.info.render.calls };
    const visit = (object, share) => {
      if (!object.visible) return;
      const mine = object.userData.share ?? share;
      if (object.isMesh || object.isLine || object.isPoints || object.isSprite) {
        if (object.layers.mask & 1) calls[mine]++;
        if (object.castShadow) calls.shadow++;
      }
      for (const child of object.children) visit(child, mine);
    };
    visit(solid, 'world');
    visit(water, 'world');
    visit(fx, 'effects');
    return {
      calls,
      triangles: renderer.info.render.triangles,
      frameMs,
      cpuMs,
      gpuMs: null,
      overdraw: null,
      textures: renderer.info.memory.textures,
      programs: renderer.info.programs?.length ?? 0,
      tier: quality.tier,
      scale: quality.scale,
    };
  }

  /** Sun visibility over the valley (0 shadow, 255 lit), for the Low tier's baked map. */
  async function sunmap(size = 1024) {
    const map = new Uint8Array(size * size);
    const metres = (WORLD.half * 2) / size;
    for (let iz = 0; iz < size; iz++) {
      for (let ix = 0; ix < size; ix++) {
        const x = -WORLD.half + (ix + 0.5) * metres;
        const z = -WORLD.half + (iz + 0.5) * metres;
        const y = world.groundY(x, z) + 0.3;
        const hit = world.segmentHit(x, y, z, x + SHADOW_DIR.x * 60, y + SHADOW_DIR.y * 60, z + SHADOW_DIR.z * 60, 0);
        map[iz * size + ix] = hit ? 0 : 255;
      }
    }
    return { size, data: map };
  }

  resize();
  return {
    renderer, scene, camera, solid, water, fx, PAINT, makePaint, makeFx, cam, quality, resize, draw, stats,
    caster, sunmap,
    sky: {
      darken(v) {
        hemisphere.intensity = 1.5 * (1 - 0.7 * v);
        sun.intensity = 2.4 * (1 - 0.8 * v);
        scene.background.set(SKY).multiplyScalar(1 - 0.7 * v);
      },
      tint(hex, k) { PAINT.uSkyTint.value.set(...new THREE.Color(hex).toArray(), k); },
      swirl() {},
      body() {},
      window() {},
      threadBreak() {},
      fogVolume() {},
    },
    light: {
      override({ color, dir, intensity, k }) {
        sun.color.set('#FFB978').lerp(new THREE.Color(color), k);
        sun.intensity = lerp(2.4, intensity, k);
        if (dir && k > 0) sun.position.copy(sun.target.position).addScaledVector(dir, 80);
      },
      point(slot, params) {
        const light = points[slot];
        if (!light) return;
        light.intensity = params?.intensity ?? 0;
        if (!params) return;
        light.color.set(params.hex);
        light.position.set(params.x, params.y, params.z);
        light.distance = params.range;
      },
    },
    screen: { flash() {}, lens() {}, pauseLook() {} },
    bend: { stamp() {} },
    rayFromScreen,
    groundFromScreen(px, py, out = { x: 0, y: 0, z: 0 }) {
      const r = rayFromScreen(px, py);
      return world.rayGround(r.ox, r.oy, r.oz, r.dx, r.dy, r.dz, 300, out);
    },
    project(x, y, z, out = { px: 0, py: 0, visible: false }) {
      camera.updateMatrixWorld();
      projected.set(x, y, z).project(camera);
      out.px = ((projected.x + 1) / 2) * canvas.clientWidth;
      out.py = ((1 - projected.y) / 2) * canvas.clientHeight;
      out.visible = projected.z > -1 && projected.z < 1 && Math.abs(projected.x) <= 1 && Math.abs(projected.y) <= 1;
      return out;
    },
    update(s, alpha, dt) {
      PAINT.uTime.value = s.time + (alpha - 1) * DT * (clock?.paused ? 0 : 1);
      placeCamera(s, alpha, dt);
    },
    hold(object) { held.add(object); },
    async compile() {
      held.visible = true;
      await renderer.compileAsync(scene, camera);
      held.visible = false;
    },
    warm() {
      held.visible = true;
      renderer.render(scene, camera);
      held.visible = false;
    },
  };
}
