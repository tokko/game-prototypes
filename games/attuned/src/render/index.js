// The renderer (ARCHITECTURE.md 4.4): builds the valley, follows the snapshot and draws the passes
// of TECH.md 5.
import * as THREE from 'three';
import { DT } from '../core/constants.js';
import { damp } from '../core/math.js';
import { buildRegions } from '../world/regions/index.js';
import { createBend } from './bend.js';
import { createCamera } from './camera.js';
import { installTone } from './chunks/tone.js';
import { createGrass } from './grass.js';
import { createMirror } from './mirror.js';
import { createMood } from './mood.js';
import { createPaint } from './paint.js';
import { createPost } from './post.js';
import { createScatter } from './scatter.js';
import { createShadow } from './shadow.js';
import { createSky } from './sky.js';
import { buildSplat } from './splat.js';
import { createSunBaker, readSunMap } from './sunmap.js';
import { createHills, createTerrain, heightTextures, loadLayers } from './terrain.js';
import { createController, createTrial, looksOf, renderTier } from './tiers.js';
import { createTimer } from './timer.js';
import { createUniforms } from './uniforms.js';
import { createWater } from './water.js';

const DEG = Math.PI / 180;
// The shader has no pi in its falloff; this makes an intensity mean what it means to three.
const CANDELA = 0.4;
const INTO_SUN = Math.cos(30 * DEG);

export async function createRender({ canvas, tier: tierName, world, assets, data, clock }) {
  let tier = renderTier(tierName);
  installTone();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: tier.antialias, powerPreference: 'high-performance', stencil: false });
  renderer.setPixelRatio(1);
  renderer.autoClear = false;
  renderer.setClearColor('#5F4868', 1);
  renderer.toneMapping = THREE.CustomToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;

  const scene = new THREE.Scene();
  scene.matrixWorldAutoUpdate = true;
  const solid = new THREE.Group();
  const water = new THREE.Group();
  const fx = new THREE.Group();
  const held = new THREE.Group();
  held.visible = false;
  scene.add(solid, water, fx, held);

  const PAINT = createUniforms({ data });
  const [brush, grain, layers] = await Promise.all([
    assets.texture('art/brush-strokes.webp', { srgb: false, repeat: true }),
    assets.texture('art/canvas-grain.webp', { srgb: false, repeat: true }),
    loadLayers({ assets, size: tier.layers }),
  ]);
  brush.anisotropy = 4;
  PAINT.uBrush.value = brush;
  const heights = heightTextures(world);
  PAINT.uGroundMap.value = heights.soft;

  const paint = createPaint({ PAINT, tier });
  const { makePaint, makeFx } = paint;
  const shadow = createShadow({ scene, tier });
  const bend = createBend({ size: tier.bend });
  const lens = createCamera({ world, data });
  const { camera, cam } = lens;
  const render = { renderer, scene, camera, solid, water, fx, PAINT, makePaint, makeFx, cam, caster: shadow.caster };

  const splat = buildSplat({ world, data });
  const terrain = createTerrain({ world, data, paint, heights, splat, layers });
  const sky = await createSky({ render, world, data, assets, simple: tier.simpleSky });
  const foliage = await assets.texture('art/foliage.webp');
  foliage.anisotropy = 4;
  const lake = createWater({ PAINT, skyUniforms: sky.uniforms, data, simple: tier.simpleSky });
  const regions = await buildRegions({ render, assets, world, data });
  solid.add(terrain.group, createHills({ world, PAINT }), sky.dome, regions.group);
  const mirror = createMirror({ PAINT });
  water.add(lake, mirror.group);
  if (tier.mirrors) held.add(mirror.samples);
  // A rigid figure may step into the shadow map long after the start.
  const rigid = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), makePaint({}));
  shadow.caster(rigid, { shadowOnly: true });
  held.add(rigid);
  fx.add(sky.threads);
  let grass = null;
  let scatter = null;

  /** Grass and plants are laid out anew for each tier. */
  function plant() {
    for (const old of [grass, scatter]) {
      old?.group.removeFromParent();
      old?.dispose();
    }
    grass = createGrass({ PAINT, world, data, tier, heights, splat, bend, shadow });
    scatter = createScatter({ render, world, splat, foliage, tier });
    solid.add(grass.group, scatter.group);
  }
  plant();

  const post = createPost({ renderer, canvas, PAINT, grain });
  post.setTier(tier);
  const mood = createMood({ PAINT, skyUniforms: sky.uniforms, data });
  const timer = createTimer(renderer.getContext());

  const baker = createSunBaker({ renderer, world, heights });
  async function loadSunMap() {
    if (tier.post === 'none') {
      const baked = await assets.texture('world/sunmap.webp', { srgb: false });
      if (baked.image.width > 1) return baked;
    }
    return (await baker.bake(tier.sunmap)).texture;
  }
  PAINT.uSunMap.value = await loadSunMap();

  const passes = { scene: 0, shadow: 0, effects: 0 };
  const { info } = renderer;
  const drawShadows = renderer.shadowMap.render;
  renderer.shadowMap.render = (...args) => {
    const before = info.render.calls;
    drawShadows.apply(renderer.shadowMap, args);
    passes.shadow += info.render.calls - before;
  };

  let settled = 0;                 // frames since the start or a change of tier
  let look = null;                 // what of the tier is shown
  let width = 1;
  let height = 1;
  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    let ratio = Math.min(window.devicePixelRatio || 1, tier.maxDpr) * quality.scale;
    if (tier.maxLongSide) ratio = Math.min(ratio, tier.maxLongSide / Math.max(w, h));
    width = Math.max(1, Math.round(w * ratio));
    height = Math.max(1, Math.round(h * ratio));
    renderer.setSize(width, height, false);
    lens.resize(w, h);
    post.resize(width, height);
  }

  /** Everything of a tier that can give way; see tiers.js. */
  function setLook(next) {
    look = next;
    quality.density = look.density;
    grass.setDensity(look.density);
    post.setLook(look);
    shadow.setTier(tier, look.shadow);
    sky.uniforms.uCloudNear.value = look.clouds ? 1 : 0;
    if (quality.scale === tier.scale * look.scale) return;
    quality.scale = tier.scale * look.scale;
    resize();
  }

  function changeTier(name) {
    tier = renderTier(name);
    quality.tier = name;
    paint.setTier(tier);
    post.setTier(tier);
    for (const mesh of [sky.dome, lake]) {
      if (tier.simpleSky) mesh.material.defines.SKY_SIMPLE = '';
      else delete mesh.material.defines.SKY_SIMPLE;
      mesh.material.needsUpdate = true;
    }
    for (const color of PAINT.uPointColor.value) color.setRGB(0, 0, 0);   // a slot may be gone
    plant();
    quality.scale = tier.scale;
    setLook(looksOf(tier)[0]);
    controller.reset(tier);
    settled = 0;
    resize();
  }

  const quality = {
    tier: tierName,
    scale: tier.scale,
    density: 1,
    /** The player's choice, which ends the trial of the first frames. */
    set(name) {
      trial = null;
      changeTier(name);
    },
  };

  // Scenes for pictures and tests must not change their quality by themselves.
  const params = new URLSearchParams(window.location.search);
  const fixed = params.get('dev') === '1';
  const lower = { high: 'medium', medium: 'low' };
  const controller = createController({ apply: setLook });
  controller.reset(tier);
  let trial = fixed || params.has('tier') || !lower[tierName] ? null : createTrial();
  setLook(looksOf(tier)[0]);

  const frustum = new THREE.Frustum();
  const viewProjection = new THREE.Matrix4();
  const lensAt = new THREE.Vector4(0, 0, 0.1, 0);
  let lensParams = null;
  let cpuMs = 0;
  let frameMs = 0;
  let last = 0;
  let warming = false;
  let releasing = false;

  /** Into the sun the picture gets darker and figures get a bright edge. */
  const ahead = new THREE.Vector3();
  function faceSun(dt) {
    const into = camera.getWorldDirection(ahead).dot(PAINT.uSunDir.value) > INTO_SUN ? 1 : 0;
    const { uSunward } = PAINT;
    uSunward.value = lens.cut ? into : damp(uSunward.value, into, 6, dt);
    renderer.toneMappingExposure = post.exposure = 1 - 0.12 * uSunward.value;
  }

  const projected = new THREE.Vector3();
  function project(x, y, z, out = { px: 0, py: 0, visible: false }) {
    projected.set(x, y, z).project(camera);
    out.px = ((projected.x + 1) / 2) * canvas.clientWidth;
    out.py = ((1 - projected.y) / 2) * canvas.clientHeight;
    out.visible = projected.z > -1 && projected.z < 1 && Math.abs(projected.x) <= 1 && Math.abs(projected.y) <= 1;
    return out;
  }

  function placeLens() {
    if (!lensParams || !look.lens) return void lensAt.set(0, 0, 0.1, 0);
    const { x, y, z, r, k } = lensParams;
    projected.set(x, y, z).project(camera);
    const reach = r / (Math.max(1, camera.position.distanceTo(new THREE.Vector3(x, y, z))) * 2 * Math.tan(camera.fov * DEG * 0.5));
    return void lensAt.set((projected.x + 1) / 2, (projected.y + 1) / 2, reach, projected.z < 1 ? k : 0);
  }

  function update(s, alpha, dt) {
    PAINT.uTime.value = s.time + (alpha - 1) * DT * (clock?.paused ? 0 : 1);
    sky.uniforms.uCloudTime.value = PAINT.uTime.value;
    releasing = s.rituals.some((r) => r.phase === 'gathering' || r.phase === 'striking');
    lens.update(s, alpha, dt);
    faceSun(dt);
    const { pivot } = lens;
    PAINT.uEyeLine.value.copy(pivot);
    frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    s.anchors.forEach((anchor, i) => sky.snap(i, anchor.broken ? anchor.brokenAt ?? s.time : null));
    mood.update(s, camera.position);
    terrain.update(camera.position, frustum, tier.terrain);
    grass.update(camera.position, frustum, (2 * Math.tan(camera.fov * DEG * 0.5)) / height);
    scatter.update(camera.position, frustum);
    regions.update(s, dt, camera.position);
    shadow.follow(pivot.x, pivot.y, pivot.z);
    bend.update(pivot.x, pivot.z, dt);
    mirror.update(solid, pivot, look.mirrors ? tier.mirrors : 0);
    sky.setPixel((2 * Math.tan(camera.fov * DEG * 0.5)) / height);
    placeLens();
    post.setLens(lensAt);
    post.tick(dt * 60, s.paused);
  }

  /** Is the machine up to the picture? The first frames after a start or a change are slow for other reasons. */
  function judge(ms) {
    settled++;
    if (trial && settled > 20) {
      const slow = trial.sample(ms);
      if (slow !== null) trial = null;
      if (slow) changeTier(lower[quality.tier]);
    } else if (settled > 150) controller.sample(ms, clock?.paused || releasing);
  }

  const show = (inScene, inEffects) => {
    solid.visible = water.visible = inScene;
    fx.visible = inEffects;
    held.visible = warming && inEffects;
  };

  function draw() {
    const began = performance.now();
    info.reset();
    passes.shadow = passes.effects = 0;
    renderer.shadowMap.needsUpdate = true;
    timer.begin();
    const { target } = post;
    renderer.setRenderTarget(target);
    renderer.clear();
    show(true, !target);
    renderer.render(scene, camera);
    passes.scene = info.render.calls - passes.shadow;
    if (target) {
      renderer.setRenderTarget(post.paint());
      const before = info.render.calls;
      show(false, true);
      // The held examples throw shadows too, and only this pass shows them.
      if (warming) renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
      passes.effects = info.render.calls - before;
      post.finish();
    }
    show(true, true);
    timer.end();
    cpuMs = performance.now() - began;
    if (last) {
      frameMs = began - last;
      if (!fixed && !document.hidden) judge(timer.ms === null ? frameMs : Math.max(cpuMs, timer.ms));
    }
    last = began;
  }

  /** Draws of `root` that belong to `share`; what lies outside the view is not drawn. */
  function count(root, share, own = false) {
    if (!root.visible) return 0;
    const mine = root.userData.share ? root.userData.share === share : own;
    let n = 0;
    if (mine && (root.isMesh || root.isLine || root.isPoints || root.isSprite) && root.layers.test(camera.layers)
      && (!root.frustumCulled || frustum.intersectsObject(root))) n++;
    for (const child of root.children) n += count(child, share, mine);
    return n;
  }

  function stats() {
    const characters = count(solid, 'characters');
    const effects = post.target ? passes.effects : count(fx, 'effects', true);
    return {
      calls: {
        world: Math.max(0, passes.scene - characters - (post.target ? 0 : effects)), characters, shadow: passes.shadow, effects,
        total: info.render.calls,
      },
      triangles: info.render.triangles,
      frameMs, cpuMs, gpuMs: timer.ms, overdraw: fx.userData.overdraw ?? null,
      textures: info.memory.textures, programs: info.programs?.length ?? 0,
      tier: quality.tier, scale: quality.scale,
    };
  }

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function rayFromScreen(px, py, out = { ox: 0, oy: 0, oz: 0, dx: 0, dy: 0, dz: 0 }) {
    ndc.set((px / canvas.clientWidth) * 2 - 1, 1 - (py / canvas.clientHeight) * 2);
    raycaster.setFromCamera(ndc, camera);
    const { origin, direction } = raycaster.ray;
    return Object.assign(out, { ox: origin.x, oy: origin.y, oz: origin.z, dx: direction.x, dy: direction.y, dz: direction.z });
  }

  /** Everything that can appear later is drawn once, culled or not, so that nothing is prepared in play. */
  function warm() {
    const culled = [];
    const hidden = [];
    scene.traverse((o) => {
      if (o.frustumCulled) culled.push(o);
      o.frustumCulled = false;
    });
    regions.group.traverse((o) => {
      if (!o.visible) hidden.push(o);
      o.visible = true;
    });
    warming = true;
    draw();
    warming = false;
    settled = 0;
    culled.forEach((o) => { o.frustumCulled = true; });
    hidden.forEach((o) => { o.visible = false; });
    held.visible = false;
  }

  resize();
  return Object.assign(render, {
    sky: sky.api,
    light: {
      override: mood.override,
      point(slot, params) {
        const at = PAINT.uPointAt.value[slot];
        const color = PAINT.uPointColor.value[slot];
        if (!at) return;
        if (!params || slot >= tier.pointLights) return void color.setRGB(0, 0, 0);
        at.set(params.x, params.y, params.z, Math.max(params.range, 0.1));
        color.set(params.hex).multiplyScalar(params.intensity * CANDELA);
      },
    },
    screen: { ...post.api, lens(params) { lensParams = params; } },
    bend: { stamp: bend.stamp },
    rayFromScreen,
    groundFromScreen(px, py, out = { x: 0, y: 0, z: 0 }) {
      const r = rayFromScreen(px, py);
      return world.rayGround(r.ox, r.oy, r.oz, r.dx, r.dy, r.dz, 300, out);
    },
    project,
    quality,
    resize, update, draw, stats, warm,
    hold(object) { held.add(object); },
    async compile() {
      show(true, true);
      held.visible = true;
      renderer.setRenderTarget(post.target);
      await renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      held.visible = false;
    },
    async sunmap() {
      const target = await baker.bake(1024);
      const map = { size: 1024, data: readSunMap(renderer, target) };
      target.dispose();
      return map;
    },
  });
}
