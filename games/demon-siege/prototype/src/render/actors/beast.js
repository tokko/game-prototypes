// Horde beast (reference 11): low, deep-chested quadruped with horns, spiked
// mane, shoulder plates, glowing eyes and rib fissures; lope, prowl, attack
// crouch with event-cued strikes, hurt, death roll and husk.
import * as THREE from 'three';
import { toonMaterial, TAU, clamp, lerp, smoothstep, easeOut, dampAngle } from '../toon.js';
import { part, rigGroup, limb, sphere, cone, createChannels } from './rig.js';

const HIDE = new THREE.Color('#c2473f');
const BELLY = new THREE.Color('#9a6a66');
const DAPPLE = new THREE.Color('#7a2a2e');
const PLATE = '#4a4654';
const PLATE_LIGHT = '#625e6e';
const PLATE_DARK = '#3b3845';
const RIB = '#a83c37';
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
  const material = toonMaterial({ gradient, rim, rimStrength: 0.75, rimEdge: 0.68, glow: true });
  const W = 0.022;

  // --- torso ---------------------------------------------------------------
  const torso = rigGroup(body, BODY, BODY, [
    part(torsoGeometry(seed), undefined),
    ...ribStrokes(1), ...ribStrokes(-1),
    ...plateParts(1), ...plateParts(-1),
    ...spineParts(),
    ...fissureParts(1), ...fissureParts(-1),
  ], material, ink, W, 'torso');

  // --- head and jaw (painted proportions, rounded forms, scaled 1.28) -------------
  const NECK = [0, 0.88, 0.44];
  const HP = [0, 0.8, 0.76];
  const HS = 1.28;
  const hs = g => g.translate(-HP[0], -HP[1], -HP[2]).scale(HS, HS, HS).translate(...HP);
  const hpt = q => [HP[0] + (q[0] - HP[0]) * HS, HP[1] + (q[1] - HP[1]) * HS, HP[2] + (q[2] - HP[2]) * HS];
  const ell = (at, r, rot = null) => {
    const g = new THREE.SphereGeometry(1, 14, 10);
    g.scale(...r);
    if (rot) g.rotateX(rot[0]).rotateY(rot[1]);
    return g.translate(...at);
  };
  const headParts = [
    part(loft([[0, 0.9, 0.38], [0, 0.85, 0.6], [0, 0.8, 0.8]], [[0.19, 0.21], [0.17, 0.185], [0.15, 0.15]], 12), HIDE),
    part(ell([0, 0.94, 0.5], [0.13, 0.11, 0.17]), HIDE),
    part(hs(ell([0, 0.8, 0.9], [0.128, 0.118, 0.165])), HIDE),
    part(hs(ell([0, 0.856, 1.0], [0.104, 0.038, 0.075])), '#a83a36'),
    part(hs(ell([0.085, 0.755, 0.93], [0.075, 0.085, 0.11])), HIDE),
    part(hs(ell([-0.085, 0.755, 0.93], [0.075, 0.085, 0.11])), HIDE),
    part(hs(loft([[0, 0.79, 1.0], [0, 0.768, 1.14], [0, 0.752, 1.27]], [[0.098, 0.086], [0.078, 0.066], [0.056, 0.046]], 12)), HIDE),
    part(hs(ell([0, 0.715, 1.1], [0.062, 0.034, 0.15])), MOUTH, { outline: false }),
  ];
  for (const side of [1, -1]) {
    headParts.push(
      part(hs(ell([side * 0.09, 0.812, 1.04], [0.03, 0.024, 0.048], [-0.2, side * 0.35])), MOUTH, { outline: false }),
      part(hs(ell([side * 0.106, 0.812, 1.05], [0.024, 0.016, 0.04], [-0.2, side * 0.35])), EYE, { glow: true }),
      part(hs(loft([[side * 0.105, 0.87, 0.84], [side * 0.15, 0.91, 0.76], [side * 0.185, 0.95, 0.66]], [0.035, 0.022, 0.004], 5)), HIDE, { flat: true }),
      part(hs(loft([[side * 0.08, 0.9, 0.88], [side * 0.165, 1.03, 0.8], [side * 0.215, 1.17, 0.74], [side * 0.215, 1.29, 0.79], [side * 0.18, 1.37, 0.93]],
        [0.058, 0.047, 0.034, 0.02, 0.005], 6, ['#6a4a3c', '#9a755f', '#c8a187', '#c8a187', '#d8b597'])), undefined, { flat: true }),
      part(hs(loft([[side * 0.046, 0.735, 1.225], [side * 0.048, 0.65, 1.235]], [0.018, 0.003], 5)), FANG, { outline: false }),
      part(hs(loft([[side * 0.07, 0.745, 0.98], [side * 0.066, 0.725, 1.04], [side * 0.058, 0.74, 1.1]], [0.008, 0.008, 0.006], 4)), FISSURE, { glow: true }),
    );
    for (const [k, zt] of [1.16, 1.11, 1.06].entries()) {
      headParts.push(part(hs(loft([[side * (0.058 + 0.006 * k), 0.735, zt], [side * (0.06 + 0.006 * k), 0.69, zt]], [0.012, 0.003], 4)), FANG, { outline: false }));
    }
  }
  const head = rigGroup(body, NECK, BODY, headParts, material, ink, W, 'head');
  const JAW = hpt([0, 0.74, 0.96]);
  const jawParts = [part(hs(loft([[0, 0.715, 0.97], [0, 0.7, 1.11], [0, 0.695, 1.24]], [[0.085, 0.048], [0.066, 0.038], [0.046, 0.03]], 10)), HIDE)];
  for (const side of [1, -1]) {
    jawParts.push(part(hs(loft([[side * 0.038, 0.71, 1.2], [side * 0.04, 0.78, 1.21]], [0.015, 0.003], 5)), FANG, { outline: false }));
    for (const zt of [1.13, 1.07]) jawParts.push(part(hs(loft([[side * 0.052, 0.715, zt], [side * 0.054, 0.752, zt]], [0.01, 0.003], 4)), FANG, { outline: false }));
  }
  const jaw = rigGroup(head, JAW, NECK, jawParts, material, ink, W, 'jaw');
  const eyeHalos = [];
  for (const side of [1, -1]) {
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xe5710a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 }));
    halo.material.toneMapped = false;
    halo.scale.setScalar(0.24);
    const e = hpt([side * 0.106, 0.812, 1.05]);
    halo.position.set(e[0] - NECK[0], e[1] - NECK[1], e[2] + 0.03 - NECK[2]);
    halo.renderOrder = 12;
    head.add(halo);
    eyeHalos.push(halo);
  }
  const NOSE = hpt([0, 0.75, 1.28]);

  // --- legs: muscled shoulder and haunch masses, bent hock, big paws -------------
  function frontLeg(side) {
    const S = [side * 0.25, 0.72, 0.32];
    const E = [side * 0.26, 0.44, 0.24];
    const Wr = [side * 0.26, 0.15, 0.3];
    const P = [side * 0.26, 0.06, 0.34];
    const upper = rigGroup(body, S, BODY, [
      part(loft([S, E], [0.13, 0.098], 10), HIDE),
      part(ell([S[0] - side * 0.01, S[1] + 0.02, S[2]], [0.105, 0.16, 0.135]), HIDE),
      part(ell([S[0] + side * 0.02, S[1] - 0.12, S[2] - 0.04], [0.07, 0.12, 0.08]), RIB),
    ], material, ink, W, 'frontUpper');
    const lower = rigGroup(upper, E, S, [
      part(loft([E, Wr, P], [0.095, 0.075, 0.07], 9, [HIDE, '#a63a3a', '#8c2e33']), undefined),
      part(sphere(0.09, E), HIDE),
      ...pawParts(P, side),
    ], material, ink, W, 'frontLower');
    return { upper, lower };
  }
  function hindLeg(side) {
    const H = [side * 0.2, 0.76, -0.6];
    const K = [side * 0.22, 0.5, -0.42];
    const Hk = [side * 0.22, 0.27, -0.76];
    const P = [side * 0.22, 0.06, -0.69];
    const thigh = rigGroup(body, H, BODY, [
      part(loft([H, K], [0.15, 0.105], 10), HIDE),
      part(ell([H[0] - side * 0.02, H[1], H[2] + 0.02], [0.115, 0.18, 0.2]), HIDE),
      ...[[0.06, -0.04], [-0.05, 0.06], [0.0, 0.1], [-0.08, -0.06]].map(([dy, dz]) => part(ell([H[0] + side * 0.085, H[1] + dy, H[2] + 0.02 + dz], [0.04, 0.035, 0.05]), DAPPLE, { outline: false })),
      part(ell([H[0] + side * 0.015, H[1] - 0.1, H[2] + 0.1], [0.08, 0.13, 0.1]), HIDE),
    ], material, ink, W, 'hindThigh');
    const shank = rigGroup(thigh, K, H, [
      part(loft([K, Hk], [0.098, 0.068], 9, [HIDE, '#a63a3a']), undefined),
      part(sphere(0.098, K), HIDE),
      part(loft([Hk, P], [0.068, 0.062], 8, ['#a63a3a', '#8c2e33']), undefined),
      part(sphere(0.068, Hk), HIDE),
      ...pawParts(P, side),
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
    t.headRX = run ? 0.16 + 0.05 * Math.sin(gait * 2) : 0.26 + 0.04 * Math.sin(clock * 0.9);
    t.headRY = run ? 0 : 0.12 * Math.sin(clock * 0.7);
    t.headZ = run ? 0.05 * Math.sin(gait * 2 + 0.6) : 0;
    t.jaw = run ? 0.38 : 0.35 + 0.05 * Math.max(0, Math.sin(clock * 1.3));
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
    muzzle(out = new THREE.Vector3()) { return head.localToWorld(out.set(NOSE[0] - NECK[0], NOSE[1] - 0.03 - NECK[1], NOSE[2] - NECK[2])); },
    kill() { if (deadT < 0) deadT = 0; },
    flinch() { hurtT = 0; hurtSide = Math.random() < 0.5 ? -1 : 1; flash = 1; },
    get dead() { return deadT >= 0; },
    get husk() { return deadT > 1; },
    eyeHalos,
  };
}

// --- builders --------------------------------------------------------------

function torsoGeometry(seed) {
  const prof = [[0.58, 0.12], [0.55, 0.18], [0.4, 0.3], [0.22, 0.36], [-0.05, 0.27], [-0.32, 0.16], [-0.55, 0.22], [-0.75, 0.2], [-0.9, 0.09], [-0.95, 0.02]];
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
      if (cosA < -0.42) tmp.copy(BELLY);
      else if (cosA < -0.25) tmp.lerp(BELLY, 0.5);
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

// Tube through points with elliptical (or round) radii and smooth normals.
function loft(points, radii, sides = 8, colors = null) {
  const P = points.map(p => new THREE.Vector3(...p));
  const pos = [];
  const col = [];
  const idx = [];
  const up = new THREE.Vector3(0, 1, 0);
  const tmpC = new THREE.Color();
  for (let i = 0; i < P.length; i++) {
    const T = P[Math.min(P.length - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize();
    let S = new THREE.Vector3().crossVectors(T, up);
    if (S.lengthSq() < 1e-6) S = new THREE.Vector3(1, 0, 0);
    S.normalize();
    const U = new THREE.Vector3().crossVectors(S, T).normalize();
    const r = radii[i];
    const rx = Array.isArray(r) ? r[0] : r;
    const ry = Array.isArray(r) ? r[1] : r;
    if (colors) tmpC.set(colors[Math.min(colors.length - 1, i)]);
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const v = P[i].clone().addScaledVector(S, Math.cos(a) * rx).addScaledVector(U, Math.sin(a) * ry);
      pos.push(v.x, v.y, v.z);
      if (colors) col.push(tmpC.r, tmpC.g, tmpC.b);
    }
  }
  for (let i = 0; i < P.length - 1; i++) {
    for (let k = 0; k < sides; k++) {
      const a = i * sides + k; const b = i * sides + ((k + 1) % sides);
      const c = (i + 1) * sides + k; const d = (i + 1) * sides + ((k + 1) % sides);
      idx.push(a, b, c, b, d, c);
    }
  }
  // End caps.
  for (const [ring, centre, flip] of [[0, P[0], true], [P.length - 1, P[P.length - 1], false]]) {
    const ci = pos.length / 3;
    pos.push(centre.x, centre.y, centre.z);
    if (colors) col.push(tmpC.r, tmpC.g, tmpC.b);
    for (let k = 0; k < sides; k++) {
      const a = ring * sides + k; const b = ring * sides + ((k + 1) % sides);
      if (flip) idx.push(ci, b, a); else idx.push(ci, a, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Fix winding if the tube came out inside-out (check one side vertex).
  const n = g.attributes.normal;
  const v0 = new THREE.Vector3().fromBufferAttribute(g.attributes.position, 0);
  const nv = new THREE.Vector3().fromBufferAttribute(n, 0);
  if (nv.dot(v0.sub(P[0])) < 0) {
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  return g;
}

// Plate laid on an ellipsoid shell that follows the shoulder: the outline
// polygon (z, y) is triangulated in rings toward its centroid and each point
// is projected onto the shell's outer side, so the edge stays clean. The
// outer ring is the bright bevel; inner facets split into a lighter upper
// facet and a darker trailing facet.
function shellPlate(side, centre, radii, poly) {
  const [cx, cy, cz] = centre;
  const [rx, ry, rz] = radii;
  const zc = poly.reduce((acc, q) => acc + q[0], 0) / poly.length;
  const yc = poly.reduce((acc, q) => acc + q[1], 0) / poly.length;
  const project = (z, y, lift = 0) => {
    const u = (y - cy) / ry;
    const w = (z - cz) / rz;
    const k = Math.sqrt(Math.max(0.02, 1 - u * u - w * w));
    return [cx + side * (rx * k + lift), y, z];
  };
  const rings = [1, 0.86, 0.55, 0.22];
  const ringPts = rings.map((sc, ri) => poly.map(([z, y]) => project(zc + (z - zc) * sc, yc + (y - yc) * sc, ri === 0 ? -0.01 : 0)));
  const apex = project(zc, yc, 0.01);
  const pos = [];
  const col = [];
  const cBase = new THREE.Color(PLATE); const cLight = new THREE.Color(PLATE_LIGHT);
  const cDark = new THREE.Color(PLATE_DARK); const cEdge = new THREE.Color(PLATE_EDGE);
  const outward = [side, 0, 0];
  const push = (a, b2, c, color) => {
    const ux = b2[0] - a[0]; const uy = b2[1] - a[1]; const uz = b2[2] - a[2];
    const vx = c[0] - a[0]; const vy = c[1] - a[1]; const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    if (nx * outward[0] < 0) [b2, c] = [c, b2];
    pos.push(...a, ...b2, ...c);
    for (let k = 0; k < 3; k++) col.push(color.r, color.g, color.b);
  };
  const facetColor = (pts, ring) => {
    if (ring === 0) return cEdge;
    const z = pts.reduce((acc, q) => acc + q[2], 0) / pts.length - zc;
    const y = pts.reduce((acc, q) => acc + q[1], 0) / pts.length - yc;
    if (z < -0.1 + 0.45 * y) return cDark;
    if (y > 0.12 - 0.35 * z) return cEdge;
    return cBase;
  };
  const n = poly.length;
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < n; i++) {
      const i2 = (i + 1) % n;
      const a = ringPts[r][i]; const b2 = ringPts[r][i2]; const c = ringPts[r + 1][i2]; const d = ringPts[r + 1][i];
      const color = facetColor([a, b2, c, d], r);
      push(a, b2, c, color);
      push(a, c, d, color);
    }
  }
  const last = ringPts[rings.length - 1];
  for (let i = 0; i < n; i++) push(apex, last[i], last[(i + 1) % n], facetColor([apex, last[i], last[(i + 1) % n]], 1));
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeVertexNormals();
  return out;
}

// Three or four slanted dark strokes between the plate and the haunch: rib shadows.
function ribStrokes(side) {
  const out = [];
  const slant = -Math.atan(0.45);
  for (const [z, y, r] of [[-0.46, 0.8, 0.17], [-0.53, 0.78, 0.18], [-0.6, 0.79, 0.2], [-0.07, 0.62, 0.25]]) {
    const g = new THREE.SphereGeometry(1, 8, 6);
    g.scale(0.012, 0.11, 0.02);
    g.rotateX(slant);
    g.translate(side * (r * 0.8 + 0.004), y, z);
    out.push(part(g, DAPPLE, { outline: false }));
  }
  return out;
}

function plateParts(side) {
  return [
    part(shellPlate(side, [side * 0.17, 0.8, 0.24], [0.185, 0.36, 0.4],
      [[0.6, 0.82], [0.5, 1.02], [0.22, 1.065], [-0.07, 1.0], [-0.105, 0.82], [0.0, 0.62], [0.22, 0.53], [0.46, 0.62]]), undefined, { flat: true }),
    part(shellPlate(side, [side * 0.15, 0.86, -0.02], [0.16, 0.2, 0.22],
      [[0.16, 0.84], [0.1, 0.975], [-0.06, 0.965], [-0.25, 0.9], [-0.08, 0.78], [0.1, 0.74]]), undefined, { flat: true }),
  ];
}

function spike(x, y, z, h, rake = 0.09, thick = 0.02, base = 0.065) {
  const g = new THREE.BufferGeometry();
  const a = [x, y, z + base];
  const b = [x, y, z - base];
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

// Mane per the painting: a centre row of raked blades (up to 0.34 tall on a
// 0.21 base) and two shoulder rows.
function spineParts() {
  const out = [];
  const back = z => lerp(1.05, 0.98, clamp((0.4 - z) / 1.15));
  for (const [z, h] of [[0.52, 0.2], [0.38, 0.3], [0.24, 0.34], [0.1, 0.3], [-0.04, 0.24], [-0.18, 0.2], [-0.32, 0.17], [-0.46, 0.15], [-0.6, 0.13], [-0.74, 0.1]]) {
    out.push(part(spike(0, back(z) - 0.03, z, h, 0.12, 0.03, 0.105), SPINE, { flat: true }));
  }
  for (const [z, h] of [[0.45, 0.2], [0.31, 0.26], [0.17, 0.24], [0.03, 0.18]]) {
    for (const x of [0.1, -0.1]) out.push(part(spike(x, back(z) - 0.03 - 0.025, z, h, 0.12, 0.025, 0.085), SPINE, { flat: true }));
  }
  return out;
}

// Four slanted slits (0.024 wide, 0.012 bright core) behind the plate, each
// with a raised rib ridge in front so the flank carries contour bands.
function fissureParts(side) {
  const out = [];
  const prof = [[0.22, 0.36], [-0.05, 0.27], [-0.32, 0.16], [-0.55, 0.22]];
  const radius = z => {
    for (let i = 0; i < prof.length - 1; i++) {
      const [z0, r0] = prof[i]; const [z1, r1] = prof[i + 1];
      if (z <= z0 && z >= z1) return lerp(r0, r1, (z0 - z) / (z0 - z1));
    }
    return 0.2;
  };
  const slant = -Math.atan(0.45);
  for (const sk of [-0.14, -0.22, -0.3, -0.38]) {
    const x = side * (radius(sk) * 0.8 + 0.006);
    const edge = new THREE.BoxGeometry(0.008, 0.3, 0.024);
    edge.rotateX(slant);
    edge.translate(x, 0.75, sk);
    const core = new THREE.BoxGeometry(0.01, 0.28, 0.012);
    core.rotateX(slant);
    core.translate(x + side * 0.002, 0.75, sk);
    const ridge = new THREE.SphereGeometry(1, 8, 6);
    ridge.scale(0.018, 0.15, 0.026);
    ridge.rotateX(slant);
    ridge.translate(x - side * 0.004, 0.75, sk + 0.045);
    out.push(part(ridge, RIB), part(edge, FISSURE_EDGE, { glow: true }), part(core, FISSURE, { glow: true }));
  }
  return out;
}

// Paw 0.2 wide by 0.26 long with three curved claws.
function pawParts(at, side) {
  const P = [at[0], at[1] - 0.01, at[2] + 0.03];
  const out = [part(sphere(1, P, [0.1, 0.056, 0.13]), '#8c2e33')];
  for (const k of [-1, 0, 1]) {
    const base = [P[0] + 0.05 * k, P[1], P[2] + 0.08];
    const tip = [base[0] + 0.018 * k, base[1] - 0.035, base[2] + 0.085];
    const mid = [(base[0] + tip[0]) / 2, (base[1] + tip[1]) / 2 + 0.014, (base[2] + tip[2]) / 2];
    out.push(part(loft([base, mid, tip], [0.027, 0.02, 0.005], 5, [CLAW, CLAW, CLAW_TIP]), undefined, { outline: false }));
  }
  return out;
}
