// World view: painted pass, block-jointed cliffs, forest, near-edge dressing,
// portal, ice walls and preview, phase lighting, fog and backdrop.
import * as THREE from 'three';
import {
  createGradientMap, createRim, createParticles, createEffects, createPhaseClock, disposeTree,
  glowTexture, starTexture, canvasTexture, additiveMaterial, rng, clamp, lerp, smoothstep, TAU,
} from './toon.js';
import { createSite } from './world/site.js';
import { createAtmosphere, PHASE_LOOK, colorLook, mixLook } from './world/atmosphere.js';
import { createCliffs } from './world/cliffs.js';
import { createGround } from './world/ground.js';
import { createForest } from './world/forest.js';
import { createDressing } from './world/dressing.js';
import { createPortal } from './world/portal.js';
import { createIce } from './world/ice.js';

const LOOKS = {
  dusk: colorLook(PHASE_LOOK.dusk),
  night: colorLook(PHASE_LOOK.night),
  dawn: colorLook(PHASE_LOOK.dawn),
  day: colorLook(PHASE_LOOK.day),
};

export function createWorldView({ scene, layout }) {
  const root = new THREE.Group();
  root.name = 'world';
  scene.add(root);
  const seed = (layout.seed || 1) >>> 0;
  const gradient = createGradientMap();
  const rim = createRim();
  const textures = [gradient];

  const softTex = glowTexture(64);
  const starTex = starTexture(64);
  textures.push(softTex, starTex);
  const particles = createParticles({ count: 900, texture: softTex, additive: true });
  const sparks = createParticles({ count: 300, texture: starTex, additive: true, renderOrder: 21 });
  root.add(particles.points, sparks.points);
  const effects = createEffects(root);

  const site = createSite(layout);
  const atmosphere = createAtmosphere({ root, scene, layout });
  const cliffs = createCliffs({ root, layout, site, gradient, rim, seed });
  const solids = Object.assign((x, z, margin = 0) => cliffs.solid(x, z, margin), { rects: cliffs.rects.filter(r => !r.layout && !r.sparse) });
  const ground = createGround({ root, layout, site, solids, gradient, rim, seed });
  const forest = createForest({ root, layout, site, cliffs, gradient, rim, seed });
  const dressing = createDressing({ root, layout, site, gradient, rim, seed });
  const portal = createPortal({ root, layout, gradient, rim, seed, particles, effects });
  const ice = createIce({ root, particles, sparks, effects, seed });
  textures.push(...ground.textures, ...cliffs.textures, ...dressing.textures, ...portal.textures, ...ice.textures);

  // Dawn shafts: additive ground bands sliding in along the sun's ground direction.
  const shaftTex = canvasTexture(64, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.3, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.85)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-in';
    const v = ctx.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(0.2, 'rgba(0,0,0,1)');
    v.addColorStop(0.8, 'rgba(0,0,0,1)');
    v.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  });
  textures.push(shaftTex);
  const shafts = [];
  const sunGround = new THREE.Vector3(1, 0, -1).normalize();
  const across = new THREE.Vector3(1, 0, 1).normalize();
  [[-3.2, 1.6], [0.2, 2.2], [3.1, 1.2]].forEach(([offset, width]) => {
    const mat = additiveMaterial({ map: shaftTex, color: 0xf7be2d, opacity: 0 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, 16).rotateX(-Math.PI / 2), mat);
    mesh.rotation.y = Math.atan2(sunGround.x, sunGround.z);
    mesh.renderOrder = 3;
    mesh.visible = false;
    mesh.userData = { offset, mat };
    root.add(mesh);
    shafts.push(mesh);
  });
  let shaftT = -1;
  const random = rng(seed * 3 + 1);

  const phaseClock = createPhaseClock();
  const look = {};
  const tmpLook = {};
  const sunColor = new THREE.Color();
  const litTint = new THREE.Color();
  const LIT_DUSK = new THREE.Color().setRGB(0.95, 0.8, 1.2);
  const LIT_NIGHT = new THREE.Color().setRGB(0.6, 0.75, 1.9);
  const LIT_DAY = new THREE.Color(1, 1, 1);
  const sunDir = new THREE.Vector3();
  let clock = 0;

  function update(snapshot, dt) {
    if (!snapshot) return;
    clock += dt;
    const p = phaseClock(snapshot, dt);
    // Blended look.
    if (p.phase === 'dawn') {
      mixLook(LOOKS.night, LOOKS.dawn, p.dawn, tmpLook);
      mixLook(tmpLook, LOOKS.day, p.day, look);
    } else {
      mixLook(LOOKS.dusk, LOOKS.night, p.night, look);
    }
    let sunI; let moonI;
    if (p.phase === 'dawn') {
      sunColor.copy(LOOKS.dawn.key).lerp(LOOKS.day.key, p.day);
      sunDir.copy(LOOKS.dawn.keyDir).lerp(LOOKS.day.keyDir, p.day).normalize();
      sunI = lerp(LOOKS.dawn.keyI, LOOKS.day.keyI, p.day) * p.dawn;
      moonI = LOOKS.night.keyI * (1 - p.dawn);
    } else {
      sunColor.copy(LOOKS.dusk.key);
      sunDir.copy(LOOKS.dusk.keyDir);
      sunI = LOOKS.dusk.keyI * (1 - p.night);
      moonI = LOOKS.night.keyI * p.night;
    }
    atmosphere.apply(look, { sunDir, sunColor, sunI, moonI, moonVis: p.night * (1 - p.dawn) });
    rim.color.value.copy(look.rim).multiplyScalar(look.rimS);
    rim.dir.value.copy(look.rimDir);
    forest.update(look.fog, 0.08 * p.night * (1 - p.dawn));
    // Rock grade: tint only the direct (key) light on rock, so lit faces go
    // moon-blue while hemisphere-lit shadow faces stay grey-navy.
    if (p.phase === 'dawn') litTint.copy(LIT_NIGHT).lerp(LIT_DAY, p.dawn);
    else litTint.copy(LIT_DUSK).lerp(LIT_NIGHT, p.night);
    for (const m of [cliffs.material, ground.stoneMat, portal.slabMaterial]) m.userData.u.uLitTint.value.copy(litTint);

    const lantern = p.phase === 'dawn' ? 3 * clamp(1 - p.elapsed / 6) : lerp(2.5, 3, p.night);
    dressing.update(clock, lantern);
    cliffs.update(clock);
    portal.update(snapshot, dt);
    ice.update(snapshot, dt, clock);

    if (shaftT >= 0) {
      shaftT += dt;
      const slide = smoothstep(0, 2.5, shaftT);
      const fade = shaftT < 2.5 ? slide : 1 - smoothstep(6, 12, shaftT);
      for (const s of shafts) {
        s.visible = fade > 0.002;
        const along = lerp(-7, 0, slide);
        s.position.copy(across).multiplyScalar(s.userData.offset).addScaledVector(sunGround, along);
        s.position.y = 0.04;
        s.userData.mat.opacity = 0.14 * fade;
      }
      if (shaftT < 9 && random() < dt * 8) {
        const s = shafts[Math.floor(random() * shafts.length)];
        const t = random.range(-5, 5);
        particles.emit({
          x: s.position.x + sunGround.x * t, y: random.range(0.2, 2.5), z: s.position.z + sunGround.z * t,
          vx: sunGround.x * 0.3, vy: random.range(0.05, 0.25), vz: sunGround.z * 0.3,
          life: random.range(2, 3.5), size: random.range(0.04, 0.08), color: '#fcd36a', color1: '#f7be2d', alpha: 0.9,
        });
      }
      if (shaftT > 12) {
        shaftT = -1;
        shafts.forEach(s => { s.visible = false; });
      }
    }

    effects.update(dt);
    particles.update(dt);
    sparks.update(dt);
  }

  function handleEvents(events) {
    ice.beginEvents();
    for (const event of events) {
      switch (event.type) {
        case 'wallBuilt': ice.onBuilt(event); break;
        case 'wallHit': ice.onHit(event); break;
        case 'wallBroken': ice.onBroken(event); break;
        case 'sunfall': portal.ignite(); break;
        case 'dawn':
          portal.collapse();
          shaftT = 0;
          break;
        default: break;
      }
    }
  }

  return {
    update,
    handleEvents,
    setWallPreview(preview) { ice.setPreview(preview); },
    dispose() {
      effects.clear();
      ice.dispose();
      atmosphere.dispose();
      particles.dispose();
      sparks.dispose();
      disposeTree(root, textures);
    },
  };
}
