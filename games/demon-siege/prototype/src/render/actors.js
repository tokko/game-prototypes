// Actor view: arcane knight, horde beasts, ice bolts and loose souls, plus the
// combat, pickup, burn and death effects this module owns.
import * as THREE from 'three';
import {
  createGradientMap, createRim, createParticles, createEffects, createPhaseClock, disposeTree,
  glowTexture, starTexture, ringTexture, canvasTexture, additiveMaterial, basicMaterial, inkMaterial, buildHull,
  rng, clamp, lerp, smoothstep, easeOut, TAU,
} from './toon.js';
import { createKnight } from './actors/knight.js';
import { createBeast } from './actors/beast.js';
import { boltGeometry, createBoltMesh, soulGeometries, createSoulMesh, soulBob } from './actors/projectiles.js';

const RIM = {
  dusk: { color: new THREE.Color('#ffb07a'), dir: new THREE.Vector3(0.6, 0.7, 0.2).normalize(), s: 1 },
  night: { color: new THREE.Color('#9fc4ff'), dir: new THREE.Vector3(0.6, 0.7, 0.2).normalize(), s: 1 },
  dawn: { color: new THREE.Color('#ffe1a0'), dir: new THREE.Vector3(-0.6, 0.7, 0.2).normalize(), s: 1 },
  day: { color: new THREE.Color('#fff3d6'), dir: new THREE.Vector3(-0.6, 0.7, 0.2).normalize(), s: 0.5 },
};
const LIFT = { dusk: [0.12, 0.06], night: [0.25, 0.12], dawn: [0, 0], day: [0, 0] };
const BURN = ['#fcf5a9', '#f7dd67', '#fac428', '#eda121', '#ba6a35'];

export function createActorView({ scene }) {
  const root = new THREE.Group();
  root.name = 'actors';
  scene.add(root);
  const gradient = createGradientMap();
  const rim = createRim();
  const ink = inkMaterial(0x1a1016);
  const random = rng(4242);

  const glowTex = glowTexture(64);
  const star4 = starTexture(128, 4);
  const star6 = starTexture(128, 6);
  const ringTex = ringTexture(128, 0.1);
  const trailTex = canvasTexture(16, 128, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const clawTex = canvasTexture(128, 128, (ctx, w) => {
    ctx.lineCap = 'round';
    for (let k = -1; k <= 1; k++) {
      const g = ctx.createLinearGradient(0, 0, w, w);
      g.addColorStop(0, 'rgba(255,106,60,0)');
      g.addColorStop(0.35, '#ff6a3c');
      g.addColorStop(0.75, '#c5303a');
      g.addColorStop(1, 'rgba(197,48,58,0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 9 - Math.abs(k) * 2;
      ctx.beginPath();
      ctx.moveTo(18 + k * 22, 14 - k * 4);
      ctx.quadraticCurveTo(w * 0.5 + k * 26, w * 0.42 + k * 8, w - 22 + k * 16, w - 16 + k * 6);
      ctx.stroke();
    }
  });
  const textures = [gradient, glowTex, star4, star6, ringTex, trailTex, clawTex];

  const particles = createParticles({ count: 1200, texture: glowTex, additive: true, renderOrder: 22 });
  const sparks = createParticles({ count: 500, texture: star4, additive: true, renderOrder: 23 });
  const dark = createParticles({ count: 400, texture: glowTex, additive: false, renderOrder: 21 });
  root.add(particles.points, sparks.points, dark.points);
  const effects = createEffects(root);

  // Shared projectile resources.
  const boltGeo = boltGeometry();
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.06, 0, -0.05, 0.06, 0, -0.05, 0, 0, -1.25, 0.06, 0, -0.05, 0.0, 0, -1.25, -0.06, 0, -0.05].map((v, i) => v), 3));
  trailGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1, 1, 0, 0.5, 1, 0, 0], 2));
  const shared = {
    boltGeo,
    boltHull: buildHull(boltGeo, 0.016),
    boltMat: basicMaterial({ vertexColors: true }),
    boltHullMat: basicMaterial({ color: 0xc9f6ff, side: THREE.BackSide }),
    trailGeo,
    trailTex,
    glowTex,
    soulBody: soulGeometries().body,
    groundGeo: new THREE.PlaneGeometry(0.8, 0.8).rotateX(-Math.PI / 2),
  };
  const sharedGeometries = [shared.boltGeo, shared.boltHull, shared.trailGeo, shared.soulBody, shared.groundGeo];
  const sharedMaterials = [shared.boltMat, shared.boltHullMat, ink];

  const knight = createKnight({ gradient, rim });
  root.add(knight.root);
  const beasts = new Map();
  const bolts = new Map();
  const souls = new Map();
  const phaseClock = createPhaseClock();
  let snapshot = null;
  let firstUpdate = true;
  let clock = 0;
  let lift = [0, 0];
  const palmQueue = [];
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();

  // Sword trail ribbon.
  const TRAIL_N = 24;
  const swordTrailGeo = new THREE.BufferGeometry();
  swordTrailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
  // Two layers: a normal-blended cyan ribbon (RGBA vertex colours) and an
  // additive leading edge over its outer 15 percent.
  swordTrailGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 2 * 4), 4).setUsage(THREE.DynamicDrawUsage));
  const trailIndex = [];
  for (let i = 0; i < TRAIL_N - 1; i++) trailIndex.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  swordTrailGeo.setIndex(trailIndex);
  const swordTrail = new THREE.Mesh(swordTrailGeo, basicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  swordTrail.frustumCulled = false;
  swordTrail.renderOrder = 15;
  swordTrail.visible = false;
  root.add(swordTrail);
  const trailEdgeGeo = new THREE.BufferGeometry();
  trailEdgeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
  trailEdgeGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
  trailEdgeGeo.setIndex(trailIndex);
  const trailEdge = new THREE.Mesh(trailEdgeGeo, basicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  trailEdge.frustumCulled = false;
  trailEdge.renderOrder = 16;
  trailEdge.visible = false;
  root.add(trailEdge);
  const TRAIL_BODY = new THREE.Color('#49c8ee');
  const TRAIL_EDGE = new THREE.Color('#c8f6ff');
  const trailSamples = [];
  let trailActive = false;

  // --- helpers ---------------------------------------------------------------
  function sprite(tex, color, size, pos, life, tick, rotation = 0) {
    const mat = new THREE.SpriteMaterial({ map: tex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, rotation });
    mat.toneMapped = false;
    const s = new THREE.Sprite(mat);
    s.position.copy(pos);
    s.scale.setScalar(size);
    s.renderOrder = 24;
    effects.add(s, life, (k, age, dt) => tick ? tick(s, mat, k, age, dt) : (mat.opacity = 1 - k));
    return s;
  }

  function groundRing(x, z, r0, r1, life, color, blending = THREE.AdditiveBlending, opacity = 1) {
    const mat = basicMaterial({ map: ringTex, color, transparent: true, depthWrite: false, blending, opacity });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mat);
    m.position.set(x, 0.04, z);
    m.renderOrder = 3;
    effects.add(m, life, k => {
      m.scale.setScalar(lerp(r0, r1, easeOut(k)));
      mat.opacity = opacity * (1 - k);
    });
  }

  function burst(pool, pos, count, opts) {
    for (let i = 0; i < count; i++) {
      const a = random() * TAU;
      const sp = opts.speed * random.range(0.4, 1);
      const dir = opts.dir;
      let vx = Math.cos(a) * sp;
      let vz = Math.sin(a) * sp;
      if (dir) { vx = vx * 0.5 + dir.x * sp; vz = vz * 0.5 + dir.z * sp; }
      pool.emit({
        x: pos.x + random.range(-0.1, 0.1) * (opts.spread ?? 1), y: pos.y + random.range(-0.1, 0.1) * (opts.spread ?? 1), z: pos.z + random.range(-0.1, 0.1) * (opts.spread ?? 1),
        vx, vy: random.range(opts.vy?.[0] ?? 0.5, opts.vy?.[1] ?? 2), vz,
        life: random.range(opts.life[0], opts.life[1]), size: random.range(opts.size[0], opts.size[1]), size1: opts.size1 ?? 0.01,
        color: Array.isArray(opts.color) ? random.pick(opts.color) : opts.color, color1: opts.color1, gravity: opts.gravity ?? 0, drag: opts.drag ?? 1, alpha: opts.alpha ?? 1,
      });
    }
  }

  function playerId() { return snapshot?.player?.id ?? 'player'; }

  // --- event effects -----------------------------------------------------------
  function onHit(event) {
    if (event.entityId === playerId()) {
      knight.hurtFlash();
      const p = knight.chestPoint(v1.clone());
      p.y -= 0.15;
      sprite(clawTex, 0xffffff, 0.95, p, 0.18, (s, mat, k) => { mat.opacity = 1 - k * k; s.scale.setScalar(0.8 + 0.3 * k); }, random.range(-0.6, 0.6));
      burst(sparks, p, 6, { speed: 2, life: [0.25, 0.4], size: [0.08, 0.14], color: ['#ff6a3c', '#c5303a'], gravity: 4 });
      return;
    }
    const beast = beasts.get(event.entityId);
    beast?.flinch();
    const pos = new THREE.Vector3(event.x, 0.85, event.z);
    const away = new THREE.Vector3(event.x - (snapshot?.player.x ?? 0), 0, event.z - (snapshot?.player.z ?? 0)).normalize();
    sprite(star4, 0xe8fbff, 0.6, pos, 0.08, (s, mat, k) => { mat.opacity = 1 - k; s.scale.setScalar(0.6 + 0.2 * k); }, random() * 0.5);
    burst(sparks, pos, 8, { speed: 2.6, dir: away, life: [0.2, 0.4], size: [0.06, 0.12], color: ['#e8fbff', '#7cf0f1'], drag: 3 });
    burst(dark, pos, 6, { speed: 2.2, dir: away, life: [0.3, 0.5], size: [0.05, 0.08], color: '#5a1018', gravity: 6 });
  }

  function onKilled(event) {
    const beast = beasts.get(event.entityId);
    const pos = new THREE.Vector3(event.x, 0.8, event.z);
    burst(dark, pos, 12, { speed: 2.4, life: [0.4, 0.7], size: [0.06, 0.11], color: ['#3a2226', '#2a0d12'], gravity: 7, vy: [1.5, 3] });
    burst(particles, pos, 8, { speed: 1.4, life: [0.6, 1.0], size: [0.06, 0.1], color: '#ff8a3c', color1: '#c5303a', vy: [0.8, 1.8], drag: 1.5 });
    beast?.kill();
  }

  function onSoulCollected(event) {
    const record = souls.get(event.entityId);
    if (!record) return;
    souls.delete(event.entityId);
    const mesh = record.mesh;
    const start = new THREE.Vector3();
    mesh.userData.lift.getWorldPosition(start);
    mesh.userData.ground.visible = false;
    const side = random.sign();
    const end = new THREE.Vector3();
    effects.add(mesh, 0.28, (k, age) => {
      knight.chestPoint(end);
      const e = easeOut(k);
      const dir = v2.copy(end).sub(start);
      const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
      mesh.position.set(0, 0, 0);
      const p = new THREE.Vector3().lerpVectors(start, end, e).addScaledVector(perp, Math.sin(k * TAU) * 0.35 * side);
      p.y += Math.sin(k * Math.PI) * 0.3;
      mesh.userData.lift.position.copy(p);
      mesh.userData.lift.scale.setScalar(lerp(0.9, 0.35, k));
      particles.emit({ x: p.x, y: p.y, z: p.z, life: 0.25, size: 0.16, size1: 0.02, color: '#7cf0f1', color1: '#19f1f1' });
    }, { ownGeometry: false, onEnd: () => arrive(end) });
  }

  function arrive(point) {
    const p = point.clone();
    sprite(ringTex, 0x7cf0f1, 0.4, p, 0.3, (s, mat, k) => { s.scale.setScalar(lerp(0.3, 0.9, k)); mat.opacity = 1 - k; });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      particles.emit({ x: p.x + Math.cos(a) * 0.4, y: p.y + random.range(-0.2, 0.2), z: p.z + Math.sin(a) * 0.4, vx: -Math.cos(a) * 1.2, vy: 0, vz: -Math.sin(a) * 1.2, life: 0.3, size: 0.09, size1: 0.02, color: '#e4fdfc', color1: '#19f1f1' });
    }
    knight.soulBoost();
  }

  function onDemonBurned(event) {
    const beast = beasts.get(event.entityId);
    const husk = beast ? beast.dead : false;
    const life = husk ? 0.7 : 0.9;
    const pos = new THREE.Vector3(event.x, 0.6, event.z);
    if (beast) {
      beasts.delete(event.entityId);
      const object = beast.root;
      const burnInk = ink.clone();
      burnInk.transparent = true;
      object.traverse(n => { if (n.name === 'hull') n.material = burnInk; });
      const mat = beast.material;
      mat.transparent = true;
      mat.needsUpdate = true;
      const u = mat.userData.u;
      const gold = new THREE.Color('#fcf5a9');
      const startScale = object.scale.y;
      effects.add(object, life, k => {
        u.uTint.value.copy(gold);
        u.uTintAmt.value = Math.min(1, k * 2.5);
        u.uFlash.value.copy(gold);
        u.uFlashAmt.value = 0.5 * Math.sin(Math.min(1, k * 1.5) * Math.PI / 2);
        u.uLift.value = 0.6 * k;
        const fade = 1 - smoothstep(0.35, 1, k);
        mat.opacity = fade;
        burnInk.opacity = fade;
        object.scale.y = startScale * (1 - 0.25 * k);
        beast.eyeHalos.forEach(h => { h.visible = false; });
      }, { ownGeometry: true });
    }
    const count = husk ? 24 : 40;
    for (let i = 0; i < count; i++) {
      const delay = random() * life * 0.7;
      effects.add(new THREE.Object3D(), delay + 0.001, null, { onEnd: () => {
        particles.emit({
          x: event.x + random.range(-0.5, 0.5), y: random.range(0.2, 0.9), z: event.z + random.range(-0.5, 0.5),
          vx: random.range(-0.3, 0.3), vy: random.range(1.0, 2.4), vz: random.range(-0.3, 0.3),
          life: random.range(0.7, 1.3), size: random.range(0.05, 0.11), size1: 0.01, color: random.pick(BURN), color1: '#ba6a35', drag: 0.8,
        });
      } });
    }
    burst(dark, pos, 10, { speed: 0.6, life: [0.9, 1.5], size: [0.04, 0.07], color: '#3e2e29', vy: [0.6, 1.4], drag: 1.2 });
    const discMat = additiveMaterial({ map: glowTex, color: 0xf7be2d, opacity: 0.8 });
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2).rotateX(-Math.PI / 2), discMat);
    disc.position.set(event.x, 0.04, event.z);
    disc.renderOrder = 3;
    effects.add(disc, life + 0.4, k => { discMat.opacity = 0.8 * Math.sin(Math.min(1, k * 1.4) * Math.PI); });
  }

  function onSoulBurned(event) {
    const record = souls.get(event.entityId);
    const pos = new THREE.Vector3(event.x, 0.85, event.z);
    if (record) {
      souls.delete(event.entityId);
      const mesh = record.mesh;
      const ud = mesh.userData;
      const gold = new THREE.Color('#fcf5a9');
      ud.bodyMat.color.copy(gold);
      ud.shellMat.color.set('#fac428');
      ud.haloMat.color.set('#f7dd67');
      effects.add(mesh, 0.5, k => {
        ud.lift.scale.set(lerp(1, 0, k), lerp(1, 1.8, k), lerp(1, 0, k));
        ud.groundMat.opacity = 0.5 * (1 - k);
        ud.haloMat.opacity = 0.55 * (1 - k);
      }, { ownGeometry: false });
      ud.lift.getWorldPosition(pos);
    }
    burst(sparks, pos, 10, { speed: 0.8, life: [0.4, 0.8], size: [0.06, 0.12], color: ['#fcf5a9', '#fac428'], vy: [0.8, 1.8], drag: 1 });
    burst(dark, pos, 4, { speed: 0.3, life: [0.5, 0.7], size: [0.25, 0.35], size1: 0.6, color: '#f4ecd0', alpha: 0.35, vy: [0.1, 0.3], drag: 2 });
  }

  function onPlayerDied(event) {
    knight.die();
    groundRing(event.x, event.z, 0.4, 2.0, 1.2, 0x7a1a24, THREE.NormalBlending, 0.8);
    for (let i = 0; i < 10; i++) {
      const a = random() * TAU;
      particles.emit({ x: event.x + Math.cos(a) * 0.5, y: random.range(0.3, 1.4), z: event.z + Math.sin(a) * 0.5, vx: Math.cos(a) * 0.1, vy: random.range(0.15, 0.4), vz: Math.sin(a) * 0.1, life: random.range(1.6, 2.4), size: 0.09, size1: 0.04, color: '#7cf0f1', color1: '#3a3f4a', drag: 0.5 });
    }
  }

  function onSurvived(event) {
    knight.survive();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      particles.emit({ x: event.x + Math.cos(a) * 0.55, y: 0.3, z: event.z + Math.sin(a) * 0.55, vx: 0, vy: 1.25, vz: 0, life: 1.2, size: 0.1, size1: 0.04, color: '#fcd36a', color1: '#f7be2d', drag: 0.2 });
    }
    const tip = new THREE.Vector3();
    knight.blade(new THREE.Vector3(), tip);
    sprite(star4, 0xffffff, 0.5, tip, 0.6, (s, mat, k) => { mat.opacity = Math.sin(k * Math.PI); s.scale.setScalar(0.3 + 0.4 * Math.sin(k * Math.PI)); mat.rotation = k * 0.8; });
  }

  function palmEffect(kind, event) {
    const p = knight.palm(new THREE.Vector3());
    if (kind === 'rejected') {
      burst(dark, p, 3, { speed: 0.3, life: [0.25, 0.25], size: [0.18, 0.25], size1: 0.35, color: '#9ab8c0', alpha: 0.5, vy: [0.1, 0.3], drag: 3, spread: 0.3 });
      burst(sparks, p, 3, { speed: 0.4, life: [0.25, 0.3], size: [0.05, 0.07], color: '#6f8f99', gravity: 6, vy: [0, 0.5] });
      return;
    }
    sprite(star6, 0xe8fbff, 0.5, p, 0.15, (s, mat, k) => { mat.opacity = 1 - k; s.scale.setScalar(0.35 + 0.25 * k); mat.rotation = k * 0.6; });
    burst(particles, p, 8, { speed: 1.2, life: [0.25, 0.45], size: [0.05, 0.09], color: ['#e8fbff', '#7cf0f1'], vy: [-0.3, 0.6], drag: 3, spread: 0.3 });
    if (kind === 'wall') groundRing(event.x, event.z, 0.4, 1.3, 0.35, 0x7cf0f1);
  }

  function onBite(event) {
    const beast = beasts.get(event.entityId);
    if (!beast) return;
    beast.strike();
    const muzzle = beast.muzzle(new THREE.Vector3());
    for (const rot of [-0.5, 0.4]) {
      sprite(clawTex, 0xffffff, 0.45, muzzle, 0.1, (s2, mat, k) => { mat.opacity = 1 - k; s2.scale.setScalar(0.35 + 0.2 * k); }, rot + random.range(-0.2, 0.2));
    }
  }

  function onBoltImpact(event) {
    const record = bolts.get(event.entityId);
    const pos = new THREE.Vector3(event.x, record ? record.mesh.position.y : 0.9, event.z);
    if (record) {
      record.ended = true;
      record.mesh.visible = false;
    }
    if (event.value > 0) {
      sprite(star6, 0xe8fbff, 0.7, pos, 0.2, (s2, mat, k) => { mat.opacity = 1 - k; s2.scale.setScalar(0.5 + 0.3 * k); mat.rotation = k * 0.5; });
      burst(sparks, pos, 12, { speed: 3, life: [0.25, 0.45], size: [0.07, 0.13], color: ['#e8fbff', '#a1e7fa', '#61c9f1'], gravity: 5, drag: 2, vy: [0.5, 2.5] });
      burst(particles, pos, 6, { speed: 1.2, life: [0.2, 0.35], size: [0.1, 0.18], color: '#7cf0f1', drag: 4 });
    } else {
      burst(dark, pos, 3, { speed: 0.3, life: [0.35, 0.5], size: [0.18, 0.26], size1: 0.4, color: '#cfeef5', alpha: 0.45, vy: [0.1, 0.3], drag: 3, spread: 0.3 });
      burst(sparks, pos, 3, { speed: 0.6, life: [0.35, 0.5], size: [0.06, 0.09], color: '#a1e7fa', gravity: 7, vy: [0.2, 0.8] });
    }
  }

  function handleEvents(events) {
    for (const event of events) {
      switch (event.type) {
        case 'sword':
          trailActive = true;
          trailSamples.length = 0;
          break;
        case 'cast':
          if (event.entityId === 'portal' || event.entityId === snapshot?.portal?.id) break;
          palmQueue.push(['cast', event, event.entityId === playerId() ? 'wall' : 'bolt']);
          break;
        case 'hit': onHit(event); break;
        case 'bite': onBite(event); break;
        case 'boltImpact': onBoltImpact(event); break;
        case 'demonKilled': onKilled(event); break;
        case 'soulCollected': onSoulCollected(event); break;
        case 'demonBurned': onDemonBurned(event); break;
        case 'soulBurned': onSoulBurned(event); break;
        case 'playerDied': onPlayerDied(event); break;
        case 'survived': onSurvived(event); break;
        case 'rejected': palmQueue.push(['rejected', event, 'rejected']); break;
        default: break;
      }
    }
  }

  // --- reconcile and animate -----------------------------------------------------
  function phaseLook(p) {
    const color = new THREE.Color();
    const dir = new THREE.Vector3();
    let s;
    if (p.phase === 'dawn') {
      color.copy(RIM.night.color).lerp(RIM.dawn.color, p.dawn).lerp(RIM.day.color, p.day);
      dir.copy(RIM.night.dir).lerp(RIM.dawn.dir, p.dawn).lerp(RIM.day.dir, p.day).normalize();
      s = lerp(lerp(1, 1, p.dawn), 0.5, p.day);
      lift = [lerp(LIFT.night[0], 0, p.dawn), lerp(LIFT.night[1], 0, p.dawn)];
    } else {
      color.copy(RIM.dusk.color).lerp(RIM.night.color, p.night);
      dir.copy(RIM.dusk.dir).lerp(RIM.night.dir, p.night).normalize();
      s = 1;
      lift = [lerp(LIFT.dusk[0], LIFT.night[0], p.night), lerp(LIFT.dusk[1], LIFT.night[1], p.night)];
    }
    rim.color.value.copy(color).multiplyScalar(s);
    rim.dir.value.copy(dir);
  }

  function update(next, dt) {
    if (!next) return;
    snapshot = next;
    clock += dt;
    const p = phaseClock(next, dt);
    phaseLook(p);

    knight.update(next.player, dt, { lift: lift[0], outcome: next.outcome, parent: root, instantDead: firstUpdate && next.player.action === 'dead' });
    while (palmQueue.length) {
      const [, event, kind] = palmQueue.shift();
      palmEffect(kind, event);
    }

    // Beasts.
    const seen = new Set();
    for (const demon of next.demons) {
      seen.add(demon.id);
      let record = beasts.get(demon.id);
      if (!record) {
        record = createBeast({ gradient, rim, ink, glowTex, seed: hashId(demon.id) });
        record.spawned = !firstUpdate && demon.action !== 'dead';
        record.fresh = demon.action === 'dead';
        root.add(record.root);
        beasts.set(demon.id, record);
      }
      record.update(demon, dt, { lift: lift[1], spawned: record.spawned, fresh: record.fresh });
    }
    for (const [id, record] of beasts) {
      if (seen.has(id)) continue;
      disposeBeast(record);
      beasts.delete(id);
    }

    // Bolts.
    const seenBolts = new Set();
    for (const bolt of next.bolts) {
      seenBolts.add(bolt.id);
      let record = bolts.get(bolt.id);
      if (!record) record = startBolt(bolt);
      stepBolt(record, bolt, dt);
    }
    for (const [id, record] of bolts) {
      if (seenBolts.has(id)) continue;
      record.mesh.removeFromParent();
      record.mesh.userData.trailMat.dispose();
      record.mesh.userData.glow.material.dispose();
      bolts.delete(id);
    }

    // Souls.
    const seenSouls = new Set();
    for (const soul of next.souls) {
      seenSouls.add(soul.id);
      let record = souls.get(soul.id);
      if (!record) {
        const mesh = createSoulMesh(shared);
        mesh.position.set(soul.x, 0, soul.z);
        root.add(mesh);
        record = { mesh, age: firstUpdate ? 1 : 0, moteAcc: random() };
        souls.set(soul.id, record);
      }
      record.age += dt;
      record.mesh.position.set(soul.x, 0, soul.z);
      soulBob(record.mesh, clock + hashId(soul.id) * 0.01, soul.value, record.age);
      const ud = record.mesh.userData;
      ud.halo.material.opacity = 0.5 + 0.08 * Math.sin(clock * 3 + record.age);
      record.moteAcc += dt * 4;
      if (record.moteAcc > 1) {
        record.moteAcc = 0;
        const a = clock * 3;
        particles.emit({ x: soul.x + Math.cos(a) * 0.18, y: ud.lift.position.y - 0.1, z: soul.z + Math.sin(a) * 0.18, vx: -Math.sin(a) * 0.35, vy: -0.45, vz: Math.cos(a) * 0.35, life: 0.9, size: 0.06, size1: 0.02, color: '#7cf0f1', color1: '#19f1f1', alpha: 0.8 });
      }
    }
    for (const [id, record] of souls) {
      if (seenSouls.has(id)) continue;
      disposeSoul(record.mesh);
      souls.delete(id);
    }

    updateSwordTrail(next.player);
    effects.update(dt);
    particles.update(dt);
    sparks.update(dt);
    dark.update(dt);
    firstUpdate = false;
  }

  // Bolts fly in the sim: render the snapshot position one tick behind,
  // interpolating between the last two distinct ticks.
  function startBolt(bolt) {
    const mesh = createBoltMesh(shared);
    root.add(mesh);
    const record = {
      mesh, age: 0, ended: false, motes: 0,
      prev: new THREE.Vector2(bolt.x, bolt.z), cur: new THREE.Vector2(bolt.x, bolt.z), since: 0, tick: snapshot.tick,
      origin: new THREE.Vector2(bolt.x, bolt.z), moved: false, yaw: bolt.yaw,
    };
    bolts.set(bolt.id, record);
    mesh.position.set(bolt.x, 1.6, bolt.z);
    mesh.rotation.y = bolt.yaw;
    return record;
  }

  function stepBolt(record, bolt, dt) {
    record.age += dt;
    record.since += dt;
    const { mesh } = record;
    if (record.ended) return;
    if (bolt.x !== record.cur.x || bolt.z !== record.cur.y) {
      record.prev.copy(record.cur);
      record.cur.set(bolt.x, bolt.z);
      record.since = 0;
      record.moved = true;
    }
    record.yaw = bolt.yaw;
    let x; let z;
    if (record.moved) {
      const k = Math.min(1, record.since * 60);
      x = lerp(record.prev.x, record.cur.x, k);
      z = lerp(record.prev.y, record.cur.y, k);
    } else if (record.age > 0.05) {
      // Legacy static bolt data: advance along yaw so it still reads as a shot.
      x = record.origin.x + Math.sin(bolt.yaw) * 24 * (record.age - 0.05);
      z = record.origin.y + Math.cos(bolt.yaw) * 24 * (record.age - 0.05);
    } else {
      x = bolt.x; z = bolt.z;
    }
    mesh.position.set(x, lerp(1.6, 0.9, easeOut(record.age / 0.15)), z);
    mesh.rotation.set(0, bolt.yaw, 0);
    const shed = Math.floor(record.age / 0.06);
    while (record.motes < Math.min(5, shed)) {
      record.motes++;
      particles.emit({ x: mesh.position.x, y: mesh.position.y, z: mesh.position.z, vx: random.range(-0.3, 0.3), vy: random.range(-0.4, 0.2), vz: random.range(-0.3, 0.3), life: 0.4, size: 0.07, size1: 0.02, color: '#e8fbff', color1: '#7cf0f1' });
    }
  }

  function updateSwordTrail(player) {
    const active = player.action === 'sword' && player.actionT < 0.3;
    if (!active) trailActive = false;
    if (trailActive && player.actionT >= 0.03 && player.actionT <= 0.2) {
      const base = new THREE.Vector3();
      const tip = new THREE.Vector3();
      knight.blade(base, tip);
      const last = trailSamples[trailSamples.length - 1];
      if (last) {
        // Insert a midpoint so fast sweeps stay smooth.
        const mb = last.base.clone().lerp(base, 0.5);
        const mt = last.tip.clone().lerp(tip, 0.5);
        const r = (last.tip.distanceTo(last.base) + tip.distanceTo(base)) / 2;
        mt.sub(mb).setLength(r).add(mb);
        trailSamples.push({ base: mb, tip: mt, t: player.actionT });
      }
      trailSamples.push({ base, tip, t: player.actionT });
      while (trailSamples.length > TRAIL_N) trailSamples.shift();
    }
    const pos = swordTrailGeo.attributes.position;
    const col = swordTrailGeo.attributes.color;
    const fadeOut = 1 - smoothstep(0.16, 0.26, player.actionT);
    const n = trailSamples.length;
    swordTrail.visible = trailActive && n > 1 && fadeOut > 0;
    trailEdge.visible = swordTrail.visible;
    if (!swordTrail.visible) return;
    const epos = trailEdgeGeo.attributes.position;
    const ecol = trailEdgeGeo.attributes.color;
    for (let i = 0; i < TRAIL_N; i++) {
      const s = trailSamples[Math.min(n - 1, Math.max(0, i - (TRAIL_N - n)))];
      const k = n > 1 ? Math.max(0, i - (TRAIL_N - n)) / (n - 1) : 0;
      const inner = s.base.clone().lerp(s.tip, 0.55);
      pos.setXYZ(i * 2, inner.x, inner.y, inner.z);
      pos.setXYZ(i * 2 + 1, s.tip.x, s.tip.y, s.tip.z);
      const a = k * k * fadeOut;
      col.setXYZW(i * 2, TRAIL_BODY.r, TRAIL_BODY.g, TRAIL_BODY.b, 0.55 * a * 0.6);
      col.setXYZW(i * 2 + 1, TRAIL_BODY.r, TRAIL_BODY.g, TRAIL_BODY.b, 0.55 * a);
      const lead = inner.clone().lerp(s.tip, 0.85);
      epos.setXYZ(i * 2, lead.x, lead.y, lead.z);
      epos.setXYZ(i * 2 + 1, s.tip.x, s.tip.y, s.tip.z);
      ecol.setXYZ(i * 2, 0, 0, 0);
      ecol.setXYZ(i * 2 + 1, TRAIL_EDGE.r * 0.6 * a, TRAIL_EDGE.g * 0.6 * a, TRAIL_EDGE.b * 0.6 * a);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    epos.needsUpdate = true;
    ecol.needsUpdate = true;
  }

  function disposeBeast(record) {
    record.root.removeFromParent();
    record.root.traverse(n => {
      if (n.geometry && !sharedGeometries.includes(n.geometry)) n.geometry.dispose();
      if (n.material && !sharedMaterials.includes(n.material)) n.material.dispose();
    });
  }

  function disposeSoul(mesh) {
    mesh.removeFromParent();
    mesh.traverse(n => { if (n.material) n.material.dispose(); });
  }

  return {
    update,
    handleEvents,
    dispose() {
      effects.clear();
      knight.dispose();
      for (const record of beasts.values()) disposeBeast(record);
      beasts.clear();
      particles.dispose();
      sparks.dispose();
      dark.dispose();
      disposeTree(root, textures);
      sharedGeometries.forEach(g => g.dispose());
      sharedMaterials.forEach(m => m.dispose());
    },
  };
}

function hashId(id) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
