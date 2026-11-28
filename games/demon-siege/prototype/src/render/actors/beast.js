// Horde beast (reference 11): low, deep-chested quadruped with horns, spiked
// mane, shoulder plates, glowing eyes and rib fissures; lope, prowl, attack
// crouch with event-cued strikes, hurt, death roll and husk.
import * as THREE from 'three';
import { toonMaterial, TAU, clamp, lerp, smoothstep, easeOut, dampAngle } from '../toon.js';
import { part, rigGroup, limb, sphere, oct, cone, createChannels } from './rig.js';

const HIDE = new THREE.Color('#c2473f');
const BELLY = new THREE.Color('#9a6a66');
const DAPPLE = new THREE.Color('#7a2a2e');
const PLATE = '#5f5b68';
const PLATE_EDGE = '#8a8790';
const SPINE = '#3a2226';
const MOUTH = '#2a0d12';
const FANG = '#eadaca';
const CLAW = '#ba957c';
const CLAW_TIP = '#3d2a23';
const EYE = '#ffb020';
const FISSURE = '#f59610';
const FISSURE_EDGE = '#bd4511';
const HUSK = new THREE.Color('#4a2a30');

export function createBeast({ gradient, rim, ink, glowTex, seed }) {
  const root = new THREE.Group();
  root.name = 'beast';
  const wrap = new THREE.Group();
  root.add(wrap);
  const roll = new THREE.Group();
  wrap.add(roll);
  const BODY = [0, 0.8, 0];
  const body = new THREE.Group();
  body.position.set(...BODY);
  roll.add(body);
  const material = toonMaterial({ gradient, rim, rimStrength: 1, glow: true });
  const W = 0.022;

  // --- torso ---------------------------------------------------------------
  const torso = rigGroup(body, BODY, BODY, [
    part(torsoGeometry(seed), undefined),
    ...plateParts(1), ...plateParts(-1),
    ...spineParts(),
    ...fissureParts(1), ...fissureParts(-1),
  ], material, ink, W, 'torso');

  // --- head and jaw -----------------------------------------------------------
  const NECK = [0, 0.88, 0.44];
  const skull = new THREE.BoxGeometry(0.3, 0.24, 0.3);
  taper(skull, z => (z > 0 ? 0.88 : 1), (y, z) => (y > 0 && z > 0 ? -0.05 : 0));
  skull.translate(0, 0.76, 0.69);
  const muzzle = new THREE.BoxGeometry(0.16, 0.12, 0.24);
  taper(muzzle, z => lerp(1, 0.72, (z + 0.12) / 0.24), (y, z) => (y > 0 ? -0.025 * (z + 0.12) / 0.24 : 0.01));
  muzzle.translate(0, 0.715, 0.885);
  const horn = side => {
    const pts = [[side * 0.09, 0.85, 0.66], [side * 0.15, 0.96, 0.6], [side * 0.19, 1.05, 0.5], [side * 0.19, 1.11, 0.39], [side * 0.15, 1.15, 0.44]];
    const radii = [0.055, 0.042, 0.03, 0.02, 0.012];
    const out = [];
    for (let k = 0; k < 4; k++) {
      const c = new THREE.Color('#6a4a3c').lerp(new THREE.Color('#c8a187'), k / 3);
      out.push(part(limb(pts[k], pts[k + 1], radii[k], radii[k + 1], 6), c, { flat: true }));
    }
    return out;
  };
  const head = rigGroup(body, NECK, BODY, [
    part(limb([0, 0.9, 0.38], [0, 0.78, 0.66], 0.18, 0.13, 10), HIDE),
    part(skull, HIDE, { flat: true }),
    part(muzzle, HIDE, { flat: true }),
    part(new THREE.BoxGeometry(0.12, 0.04, 0.2).translate(0, 0.655, 0.86), MOUTH, { outline: false }),
    part(new THREE.BoxGeometry(0.07, 0.015, 0.05).translate(0, 0.66, 0.79), FISSURE_EDGE, { glow: true }),
    ...horn(1), ...horn(-1),
    part(cone(0.045, 0.16, [0.11, 0.85, 0.62], [0.45, 0.55, -0.75], 3), HIDE, { flat: true }),
    part(cone(0.045, 0.16, [-0.11, 0.85, 0.62], [-0.45, 0.55, -0.75], 3), HIDE, { flat: true }),
    part(oct(0.045, [0.085, 0.785, 0.835], [1, 0.45, 0.35], [0, 0, -0.45]), EYE, { glow: true }),
    part(oct(0.045, [-0.085, 0.785, 0.835], [1, 0.45, 0.35], [0, 0, 0.45]), EYE, { glow: true }),
    part(new THREE.BoxGeometry(0.2, 0.025, 0.07).translate(0, 0.825, 0.81).rotateX(0), SPINE, { flat: true }),
    ...[-0.055, -0.02, 0.02, 0.055].map((x, k) => part(cone(0.014, 0.065, [x, 0.665, k % 3 === 0 ? 0.93 : 0.97], [0, -1, 0.1], 4), FANG, { outline: false })),
    part(zigzag(1), FISSURE, { glow: true }),
    part(zigzag(-1), FISSURE, { glow: true }),
    ...headSpines(),
  ], material, ink, W, 'head');
  const JAW = [0, 0.67, 0.74];
  const jawGeo = new THREE.BoxGeometry(0.13, 0.05, 0.27);
  taper(jawGeo, z => lerp(1, 0.7, (z + 0.135) / 0.27), () => 0);
  jawGeo.translate(0, 0.64, 0.87);
  const jaw = rigGroup(head, JAW, NECK, [
    part(jawGeo, HIDE, { flat: true }),
    part(cone(0.013, 0.055, [0.035, 0.66, 0.97], [0, 1, 0.1], 4), FANG, { outline: false }),
    part(cone(0.013, 0.055, [-0.035, 0.66, 0.97], [0, 1, 0.1], 4), FANG, { outline: false }),
  ], material, ink, W, 'jaw');
  const eyeHalos = [];
  for (const side of [1, -1]) {
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xe5710a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 }));
    halo.material.toneMapped = false;
    halo.scale.setScalar(0.17);
    halo.position.set(side * 0.09 - NECK[0], 0.785 - NECK[1], 0.86 - NECK[2]);
    halo.renderOrder = 12;
    head.add(halo);
    eyeHalos.push(halo);
  }

  // --- legs ------------------------------------------------------------------
  function frontLeg(side) {
    const S = [side * 0.24, 0.74, 0.3];
    const E = [side * 0.25, 0.39, 0.25];
    const Wr = [side * 0.25, 0.07, 0.31];
    const upper = rigGroup(body, S, BODY, [
      part(limb(S, E, 0.1, 0.075, 8), HIDE),
      part(sphere(0.12, [side * 0.22, 0.72, 0.3], [0.8, 1.1, 1]), HIDE),
    ], material, ink, W, 'frontUpper');
    const lower = rigGroup(upper, E, S, [
      part(limb(E, Wr, 0.07, 0.05, 7), HIDE),
      part(sphere(0.07, E), HIDE),
      ...pawParts(Wr, side, 0.06),
    ], material, ink, W, 'frontLower');
    return { upper, lower };
  }
  function hindLeg(side) {
    const H = [side * 0.19, 0.74, -0.62];
    const K = [side * 0.2, 0.44, -0.5];
    const Hk = [side * 0.2, 0.21, -0.79];
    const P = [side * 0.2, 0.07, -0.73];
    const thigh = rigGroup(body, H, BODY, [
      part(limb(H, K, 0.13, 0.085, 8), HIDE),
      part(sphere(0.15, [side * 0.17, 0.76, -0.6], [0.8, 1.05, 1.1]), DAPPLE),
    ], material, ink, W, 'hindThigh');
    const shank = rigGroup(thigh, K, H, [
      part(limb(K, Hk, 0.075, 0.05, 7), HIDE),
      part(sphere(0.075, K), HIDE),
      part(limb(Hk, P, 0.05, 0.045, 6), HIDE),
      part(sphere(0.05, Hk), HIDE),
      ...pawParts(P, side, 0.05),
    ], material, ink, W, 'hindShank');
    return { thigh, shank };
  }
  const FL = frontLeg(1);
  const FR = frontLeg(-1);
  const HL = hindLeg(1);
  const HR = hindLeg(-1);

  // --- tail ------------------------------------------------------------------
  const tp = [[0, 0.93, -0.86], [0, 0.86, -1.0], [0, 0.75, -1.1], [0, 0.66, -1.22], [0, 0.65, -1.35], [0, 0.74, -1.45]];
  const tr = [0.07, 0.058, 0.045, 0.034, 0.024, 0.015];
  const tail1 = rigGroup(body, tp[0], BODY, [
    part(limb(tp[0], tp[1], tr[0], tr[1], 7), HIDE), part(limb(tp[1], tp[2], tr[1], tr[2], 7), HIDE), part(sphere(tr[1], tp[1]), HIDE),
  ], material, ink, W, 'tail1');
  const tail2 = rigGroup(tail1, tp[2], tp[0], [
    part(limb(tp[2], tp[3], tr[2], tr[3], 6), HIDE), part(limb(tp[3], tp[4], tr[3], tr[4], 6), '#7a3432'), part(sphere(tr[3], tp[3]), HIDE), part(sphere(tr[2], tp[2]), HIDE),
  ], material, ink, W, 'tail2');
  const tail3 = rigGroup(tail2, tp[4], tp[2], [
    part(limb(tp[4], tp[5], tr[4], tr[5], 6), '#251d1c'),
    part(cone(0.03, 0.12, tp[5], [0, 0.7, -0.6], 4), '#251d1c', { flat: true }),
  ], material, ink, W, 'tail3');

  // --- animation -------------------------------------------------------------
  const ch = createChannels({});
  let yaw = null;
  let lastX = null;
  let lastZ = null;
  let gait = Math.random() * TAU;
  let clock = Math.random() * 10;
  let age = 0;
  let strikeT = -1;
  let deadT = -1;
  let hurtSide = 1;
  let hurtT = -1;
  let flash = 0;
  const rollSide = Math.random() < 0.5 ? 1 : -1;
  const flashColor = new THREE.Color('#dff8ff');
  const orange = new THREE.Color('#ff7a3c');

  function pose(demon) {
    const t = {};
    const moving = demon.moving && demon.action !== 'dead';
    const s = th => Math.sin(gait + th);
    const c = th => Math.cos(gait + th);
    const off = 0.12 * TAU;
    const run = moving ? 1 : 0;
    const breath = Math.sin(clock * TAU * 0.45);
    t.bodyY = run ? 0.04 * Math.sin(gait * 2) : 0.008 * breath;
    t.bodyRX = run ? 0.07 * Math.sin(gait) : 0;
    t.bodyRZ = run ? 0 : 0.03 * Math.sin(clock * 0.5);
    t.bodyZ = 0;
    t.headRX = run ? -0.05 + 0.05 * Math.sin(gait * 2) : 0.05 + 0.04 * Math.sin(clock * 0.9);
    t.headRY = run ? 0 : 0.12 * Math.sin(clock * 0.7);
    t.headZ = run ? 0.05 * Math.sin(gait * 2 + 0.6) : 0;
    t.jaw = run ? 0.12 : 0.06 + 0.04 * Math.max(0, Math.sin(clock * 1.3));
    const fA = 0.6;
    t.flU = run ? -fA * s(0) : 0.02; t.flL = run ? 0.15 + 0.9 * Math.max(0, c(0)) : 0.02;
    t.frU = run ? -fA * s(off) : -0.02; t.frL = run ? 0.15 + 0.9 * Math.max(0, c(off)) : 0.02;
    t.hlU = run ? -0.5 * s(Math.PI) : 0.0; t.hlL = run ? -0.55 * Math.max(0, c(Math.PI)) : 0;
    t.hrU = run ? -0.5 * s(Math.PI + off) : 0.0; t.hrL = run ? -0.55 * Math.max(0, c(Math.PI + off)) : 0;
    t.tailRY = run ? 0.26 * Math.sin(gait) : 0.15 * Math.sin(clock * 1.1);
    t.tailRX = run ? 0.1 : 0.05 + 0.1 * Math.max(0, Math.sin(clock * 2.3)) ** 4;
    t.roll = 0;
    t.husk = 0;
    if (demon.action === 'attack') {
      const feint = Math.sin(clock * TAU * 1.5);
      t.bodyY = -0.07; t.bodyRX = 0.08; t.bodyZ = 0.04 * feint;
      t.hlU = 0.35; t.hrU = 0.35; t.hlL = -0.55; t.hrL = -0.55;
      t.flU = -0.15; t.frU = -0.1; t.flL = 0.3; t.frL = 0.25;
      t.headRX = 0.3; t.jaw = 0.44 + 0.08 * feint; t.tailRX = -0.1;
    }
    if (strikeT >= 0) {
      const k = strikeT < 0.12 ? easeOut(strikeT / 0.12) : 1 - smoothstep(0.12, 0.42, strikeT);
      t.bodyZ = 0.45 * k;
      t.jaw = strikeT < 0.08 ? 0.7 : lerp(0.7, 0.05, clamp((strikeT - 0.08) / 0.1));
      t.flU = lerp(t.flU, -0.85, k); t.frU = lerp(t.frU, -0.75, k);
      t.flL = lerp(t.flL, 0.1, k); t.frL = lerp(t.frL, 0.1, k);
      t.headRX = lerp(t.headRX, 0.05, k);
      t.bodyY = lerp(t.bodyY, 0.02, k);
    }
    if (hurtT >= 0 && hurtT < 0.25 && deadT < 0) {
      // Flinch is keyed to the hit event (the sim's hurt state is too brief).
      const k = hurtT < 0.05 ? hurtT / 0.05 : 1 - smoothstep(0.05, 0.25, hurtT);
      t.bodyZ = -0.15 * k;
      t.headRY = hurtSide * 0.52 * k;
      t.bodyRX = -0.1 * k;
      t.jaw = 0.5 * k;
    }
    if (deadT >= 0) {
      const k1 = clamp(deadT / 0.12);
      const k2 = smoothstep(0.12, 0.5, deadT);
      t.bodyZ = -0.06 * k1 * (1 - k2);
      t.roll = rollSide * 80 * Math.PI / 180 * k2;
      t.bodyY = -0.42 * k2;
      t.flU = lerp(-0.2, 0.5, k2); t.frU = lerp(-0.2, 0.3, k2); t.flL = 0.9 * k2; t.frL = 0.6 * k2;
      t.hlU = lerp(0.2, -0.3, k2); t.hrU = lerp(0.2, -0.1, k2); t.hlL = -0.4 * k2; t.hrL = -0.2 * k2;
      t.headRX = lerp(0.1, 0.35, k2); t.headRY = 0; t.jaw = 0.4 * k2;
      t.tailRX = -0.2 * k2; t.tailRY = 0.3 * k2;
      t.bodyRX = 0; t.bodyRZ = 0;
      t.husk = smoothstep(0.6, 1.2, deadT);
    }
    return t;
  }

  function apply(v) {
    roll.rotation.z = v.roll;
    body.position.set(0, BODY[1] + v.bodyY, v.bodyZ);
    body.rotation.set(v.bodyRX, 0, v.bodyRZ);
    head.position.z = (NECK[2] - BODY[2]) + v.headZ;
    head.rotation.set(v.headRX, v.headRY, 0);
    jaw.rotation.x = v.jaw;
    FL.upper.rotation.x = v.flU; FL.lower.rotation.x = v.flL;
    FR.upper.rotation.x = v.frU; FR.lower.rotation.x = v.frL;
    HL.thigh.rotation.x = v.hlU; HL.shank.rotation.x = v.hlL;
    HR.thigh.rotation.x = v.hrU; HR.shank.rotation.x = v.hrL;
    tail1.rotation.set(v.tailRX * 0.5, v.tailRY * 0.6, 0);
    tail2.rotation.set(v.tailRX * 0.6, v.tailRY * 0.8, 0);
    tail3.rotation.set(v.tailRX, v.tailRY, 0);
    wrap.scale.y = lerp(1, 0.8, v.husk);
  }

  function update(demon, dt, ctx) {
    clock += dt;
    age += dt;
    if (yaw === null) yaw = demon.yaw;
    if (demon.action === 'dead' && deadT < 0) deadT = ctx.fresh ? 3 : 0;
    if (deadT >= 0) deadT += dt;
    if (deadT < 0) yaw = dampAngle(yaw, demon.yaw, 10, dt);
    const dx = lastX === null ? 0 : demon.x - lastX;
    const dz = lastZ === null ? 0 : demon.z - lastZ;
    lastX = demon.x;
    lastZ = demon.z;
    if (demon.moving) gait += (Math.hypot(dx, dz) / 1.2) * TAU;
    if (strikeT >= 0) {
      // The sim resets actionT to 0 at each bite; follow it while attacking.
      strikeT = demon.action === 'attack' && demon.actionT < 0.5 ? Math.max(strikeT + dt * 0.25, demon.actionT) : strikeT + dt;
      if (strikeT > 0.45) strikeT = -1;
    }
    if (hurtT >= 0) hurtT += dt;
    root.position.set(demon.x, 0, demon.z);
    root.rotation.y = yaw;
    const target = pose(demon);
    ch.step(target, deadT >= 0 || strikeT >= 0 ? 30 : 18, dt);
    apply(ch.value);
    // Scale-in and orange portal tint for fresh IDs.
    const born = ctx.spawned ? clamp(age / 0.25) : 1;
    root.scale.setScalar(lerp(0.6, 1, easeOut(born)));
    flash = Math.max(0, flash - dt / 0.07);
    const u = material.userData.u;
    u.uLift.value = ctx.lift;
    u.uFlash.value.copy(flashColor);
    u.uFlashAmt.value = flash * 0.75 + (deadT >= 0 && deadT < 0.12 ? 0.5 : 0);
    const huskK = ch.value.husk;
    if (born < 1) { u.uTint.value.copy(orange); u.uTintAmt.value = 0.55 * (1 - born); } else { u.uTint.value.copy(HUSK); u.uTintAmt.value = 0.45 * huskK; }
    const glowOut = deadT >= 0 ? clamp(1 - deadT / 0.6) : 1;
    u.uGlowGain.value = (0.875 + 0.125 * Math.sin(clock * TAU * 0.8)) * glowOut;
    for (const halo of eyeHalos) {
      halo.material.opacity = 0.9 * glowOut;
      halo.visible = glowOut > 0.01;
    }
  }

  return {
    root,
    material,
    update,
    strike() { if (deadT < 0) strikeT = 0; },
    muzzle(out = new THREE.Vector3()) { return head.localToWorld(out.set(0, 0.68 - NECK[1], 0.98 - NECK[2])); },
    kill() { if (deadT < 0) deadT = 0; },
    flinch() { hurtT = 0; hurtSide = Math.random() < 0.5 ? -1 : 1; flash = 1; },
    get dead() { return deadT >= 0; },
    get husk() { return deadT > 1; },
    eyeHalos,
  };
}

// --- builders --------------------------------------------------------------

function taper(geometry, widthAt, yShift) {
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    const y = p.getY(i);
    p.setX(i, p.getX(i) * widthAt(z));
    p.setY(i, y * (y > 0 ? 1 : 1) + yShift(y, z));
  }
  geometry.computeVertexNormals();
}

function torsoGeometry(seed) {
  const prof = [[0.58, 0.12], [0.55, 0.18], [0.4, 0.29], [0.22, 0.33], [-0.05, 0.27], [-0.32, 0.19], [-0.55, 0.22], [-0.75, 0.2], [-0.9, 0.09], [-0.95, 0.02]];
  const N = 12;
  const pos = [];
  const col = [];
  const index = [];
  let s = (seed >>> 0) || 7;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const tmp = new THREE.Color();
  for (const [z, r] of prof) {
    const back = lerp(1.05, 0.98, clamp((0.4 - z) / 1.15));
    const cy = back - r;
    for (let j = 0; j < N; j++) {
      const a = (j / N) * TAU;
      const cosA = Math.cos(a);
      pos.push(Math.sin(a) * r * 0.8, cy + cosA * r, z);
      tmp.copy(HIDE);
      if (cosA < -0.35) tmp.lerp(BELLY, smoothstep(-0.35, -0.8, cosA));
      if (z < -0.3 && cosA > -0.3 && rand() < 0.45) tmp.lerp(DAPPLE, 0.7);
      if (z > -0.1 && z < 0.4 && cosA > 0.6) tmp.multiplyScalar(0.92);
      col.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let ring = 0; ring < prof.length - 1; ring++) {
    for (let j = 0; j < N; j++) {
      const a = ring * N + j;
      const b = ring * N + ((j + 1) % N);
      const c = (ring + 1) * N + j;
      const d = (ring + 1) * N + ((j + 1) % N);
      index.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  // Make sure normals point outward (winding check on one vertex).
  const n = g.attributes.normal;
  if (n.getY(N * 3) < 0) {
    for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
    g.setIndex(index);
    g.computeVertexNormals();
  }
  return g;
}

// Curved, faceted shoulder shell with an edge rim and two rear lamellae.
function plateParts(side) {
  const shell = (rx, ry, rz, at, tilt, lift = 0) => {
    const g = new THREE.SphereGeometry(1, 10, 3, 0, Math.PI * 2, 0, Math.PI * 0.42);
    g.scale(rx, ry, rz);
    // Cap axis +Y -> outward and slightly up over the shoulder.
    g.rotateZ(-side * (Math.PI / 2 - tilt));
    g.translate(at[0], at[1] + lift, at[2]);
    return g;
  };
  return [
    part(shell(0.25, 0.1, 0.27, [side * 0.245, 0.86, 0.24], 0.5), PLATE, { flat: true }),
    part(shell(0.27, 0.07, 0.29, [side * 0.228, 0.86, 0.24], 0.5, -0.012), PLATE_EDGE, { flat: true }),
    part(shell(0.13, 0.06, 0.16, [side * 0.235, 0.74, 0.02], 0.35), PLATE, { flat: true }),
    part(shell(0.11, 0.05, 0.13, [side * 0.21, 0.68, -0.1], 0.3), PLATE_EDGE, { flat: true }),
  ];
}

function spike(x, y, z, h, rake = 0.09, thick = 0.02) {
  const g = new THREE.BufferGeometry();
  const a = [x, y, z + 0.065];
  const b = [x, y, z - 0.065];
  const l = [x - thick, y, z];
  const r = [x + thick, y, z];
  const t = [x, y + h, z - rake];
  const tris = [a, l, t, l, b, t, b, r, t, r, a, t];
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  g.computeVertexNormals();
  // Outward winding fix per face.
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 3) {
    const v0 = new THREE.Vector3().fromBufferAttribute(p, i);
    const v1 = new THREE.Vector3().fromBufferAttribute(p, i + 1);
    const v2 = new THREE.Vector3().fromBufferAttribute(p, i + 2);
    const n = v1.clone().sub(v0).cross(v2.clone().sub(v0));
    const m = v0.clone().add(v1).add(v2).divideScalar(3).sub(new THREE.Vector3(x, y + h * 0.3, z - rake * 0.3));
    if (n.dot(m) < 0) { p.setXYZ(i + 1, v2.x, v2.y, v2.z); p.setXYZ(i + 2, v1.x, v1.y, v1.z); }
  }
  g.computeVertexNormals();
  return g;
}

function spineParts() {
  const out = [];
  const zs = [0.42, 0.3, 0.18, 0.04, -0.1, -0.24, -0.38, -0.52, -0.66];
  for (const z of zs) {
    const back = lerp(1.05, 0.98, clamp((0.4 - z) / 1.15));
    const h = 0.08 + 0.14 * clamp(1 - Math.abs(z - 0.3) / 0.9);
    out.push(part(spike(0, back - 0.02, z, h), SPINE, { flat: true }));
  }
  for (const z of [0.36, 0.24, 0.12]) {
    for (const x of [0.09, -0.09]) out.push(part(spike(x, 1.0, z, 0.12, 0.08, 0.016), SPINE, { flat: true }));
  }
  return out;
}

function headSpines() {
  const out = [];
  const line = [[0.62, 0.9, 0.1], [0.55, 0.97, 0.13], [0.48, 1.03, 0.17]];
  for (const [z, y, h] of line) out.push(part(spike(0, y, z, h, 0.1), SPINE, { flat: true }));
  return out;
}

function fissureParts(side) {
  const out = [];
  [-0.02, -0.12, -0.22, -0.32].forEach((z, k) => {
    const r = lerp(0.27, 0.19, clamp((-z - 0.05) / 0.27));
    const x = side * (r * 0.8 + 0.004);
    const core = new THREE.BoxGeometry(0.012, 0.2 - k * 0.02, 0.026);
    core.rotateX(0.45);
    core.translate(x, 0.79 - k * 0.01, z);
    const edge = new THREE.BoxGeometry(0.008, 0.22 - k * 0.02, 0.05);
    edge.rotateX(0.45);
    edge.translate(x - side * 0.003, 0.79 - k * 0.01, z);
    out.push(part(edge, FISSURE_EDGE, { glow: true }), part(core, FISSURE, { glow: true }));
  });
  return out;
}

function zigzag(side) {
  const g = new THREE.BufferGeometry();
  const x = side * 0.078;
  const pts = [[x, 0.69, 0.79], [x, 0.675, 0.83], [x, 0.69, 0.86], [x, 0.672, 0.9]];
  const tris = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]; const b = pts[i + 1];
    tris.push([a[0], a[1] - 0.006, a[2]], [b[0], b[1] - 0.006, b[2]], [b[0], b[1] + 0.006, b[2]]);
    tris.push([a[0], a[1] - 0.006, a[2]], [b[0], b[1] + 0.006, b[2]], [a[0], a[1] + 0.006, a[2]]);
    tris.push([a[0], a[1] - 0.006, a[2]], [b[0], b[1] + 0.006, b[2]], [b[0], b[1] - 0.006, b[2]]);
    tris.push([a[0], a[1] - 0.006, a[2]], [a[0], a[1] + 0.006, a[2]], [b[0], b[1] + 0.006, b[2]]);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  g.computeVertexNormals();
  return g;
}

function pawParts(at, side, size) {
  const out = [part(sphere(1, [at[0], 0.035, at[2] + 0.03], [size * 1.25, 0.04, size * 1.5]), HIDE)];
  for (const dx of [-0.035, 0, 0.035]) {
    out.push(part(cone(0.014, 0.08, [at[0] + dx, 0.04, at[2] + 0.09], [0, -0.5, 1], 4), CLAW, { outline: false }));
    out.push(part(cone(0.006, 0.03, [at[0] + dx, 0.006, at[2] + 0.165], [0, -0.6, 1], 4), CLAW_TIP, { outline: false }));
  }
  return out;
}
