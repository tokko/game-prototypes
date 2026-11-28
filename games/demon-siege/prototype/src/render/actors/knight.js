// Arcane knight: rigid-group procedural model (reference 09) with layered
// locomotion (distance-driven legs) and action poses (sword, cast, hurt, dead).
import * as THREE from 'three';
import { toonMaterial, inkMaterial, flat, TAU, clamp, lerp, smoothstep, easeOut, dampAngle } from '../toon.js';
import { part, lathe, rigGroup, limb, capsule, torus, sphere, oct, cone, createChannels } from './rig.js';

const SKIN = '#e0a07a';
const SKIN_SHADE = '#c98a68';
const HAIR = '#5a2646';
const STREAK = '#8a3a72';
const ARMOR = '#3a3439';
const ARMOR_LIGHT = '#6a6468';
const LEGGINGS = '#2b262b';
const GOLD = '#c9965e';
const GOLD_HI = '#eacf90';
const ROBE = '#8f2a40';
const LINING = '#14585c';
const LEATHER = '#6b4034';
const GRIP = '#7a2636';
const CYAN = '#37d6e6';
const BLADE = '#7f93ad';
const EDGE = '#cfe6f5';

const D2R = Math.PI / 180;

export function createKnight({ gradient, rim }) {
  const root = new THREE.Group();
  root.name = 'knight';
  const body = new THREE.Group();
  root.add(body);
  const material = toonMaterial({ gradient, rim, rimStrength: 1, glow: true });
  const swordMat = toonMaterial({ gradient, rim, rimStrength: 1, glow: true });
  const ink = inkMaterial(0x1a1016);
  const W = 0.022;
  const O = [0, 0, 0];

  // --- hips ----------------------------------------------------------------
  const HIP = [0, 1.3, 0];
  const hips = rigGroup(body, HIP, O, [
    part(lathe([[0.0, 1.21], [0.1, 1.24], [0.155, 1.3], [0.175, 1.38], [0.17, 1.52], [0.0, 1.53]], 14, 0.7), LEGGINGS),
    part(torus(0.172, 0.022, [0, 1.5, 0], [0, 0, 0], [1, 1, 0.74]), LEATHER),
    part(torus(0.176, 0.02, [0, 1.45, 0], [0.12, 0, 0.06], [1, 1, 0.74]), LEATHER),
    part(oct(0.04, [0, 1.48, 0.132], [1, 1.2, 0.4]), GOLD, { flat: true }),
    part(new THREE.BoxGeometry(0.1, 0.11, 0.07).translate(-0.17, 1.4, 0.045), LEATHER, { flat: true }),
    part(oct(0.02, [-0.17, 1.41, 0.083], [1, 1.2, 0.5]), GOLD, { flat: true }),
    part(sphere(0.045, [0.17, 1.38, 0.06]), CYAN, { glow: true }),
    part(new THREE.CylinderGeometry(0.018, 0.022, 0.035, 6).translate(0.17, 1.435, 0.06), GOLD),
  ], material, ink, W, 'hips');

  // --- chest -----------------------------------------------------------------
  const WAIST = [0, 1.5, 0];
  const cup = side => {
    const g = new THREE.SphereGeometry(0.106, 12, 8, 0, TAU, Math.PI * 0.42, Math.PI * 0.58);
    g.rotateZ(-side * 0.5);
    g.rotateX(-0.25);
    g.translate(side * 0.084, 1.862, 0.1);
    return g;
  };
  const chest = rigGroup(hips, WAIST, HIP, [
    part(lathe([[0.17, 1.5], [0.14, 1.58], [0.105, 1.66], [0.13, 1.75], [0.15, 1.82]], 14, 0.72), ARMOR),
    part(torus(0.168, 0.012, [0, 1.505, 0], [0, 0, 0], [1, 1, 0.73]), GOLD),
    part(torus(0.148, 0.011, [0, 1.815, 0], [0, 0, 0], [1, 1, 0.73]), GOLD),
    part(oct(0.035, [0, 1.64, 0.078], [1, 1.5, 0.4]), GOLD, { flat: true }),
    part(lathe([[0.155, 1.8], [0.162, 1.88], [0.15, 1.95], [0.1, 2.0], [0.06, 2.03], [0.0, 2.035]], 14, 0.62), SKIN),
    part(sphere(0.1, [0.082, 1.86, 0.1], [1, 1, 0.92]), SKIN),
    part(sphere(0.1, [-0.082, 1.86, 0.1], [1, 1, 0.92]), SKIN),
    part(cup(1), ARMOR),
    part(cup(-1), ARMOR),
    part(torus(0.075, 0.008, [0.1, 1.85, 0.135], [0.3, 0, -0.5], [1, 1, 0.6], Math.PI), GOLD),
    part(torus(0.075, 0.008, [-0.1, 1.85, 0.135], [0.3, 0, 0.5], [1, 1, 0.6], Math.PI), GOLD),
    part(new THREE.CylinderGeometry(0.048, 0.054, 0.16, 10).translate(0, 2.06, -0.005), SKIN),
    part(collar(), ARMOR),
    part(torus(0.07, 0.007, [0, 2.095, -0.005], [0, 0, 0], [1, 1, 1], Math.PI * 1.4), GOLD),
    // Pauldron on the left shoulder: two nested angular plates.
    part(pauldronPlate(0.15, 0.085, 0.13, [0.245, 2.0, 0]), ARMOR_LIGHT, { flat: true }),
    part(pauldronPlate(0.13, 0.065, 0.12, [0.27, 1.93, 0]), ARMOR_LIGHT, { flat: true }),
    part(cone(0.04, 0.12, [0.36, 2.02, 0], [0.7, 1, 0], 4), ARMOR_LIGHT, { flat: true }),
    part(torus(0.135, 0.01, [0.255, 1.955, 0], [0, 0, 0.55], [1.05, 1, 0.95]), GOLD),
    part(torus(0.12, 0.009, [0.28, 1.885, 0], [0, 0, 0.7], [1.05, 1, 0.95]), GOLD),
    part(oct(0.03, [0.375, 1.96, 0.0], [0.4, 1.3, 1], [0, 0, 0.6]), CYAN, { glow: true }),
  ], material, ink, W, 'chest');

  // --- head, hair, braid -----------------------------------------------------
  const NECK = [0, 2.1, 0];
  const headGeo = sphere(1, [0, 0, 0], [0.125, 0.14, 0.135], 16, 12);
  {
    const p = headGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y < 0) {
        const k = 1 - 0.15 * Math.min(1, -y / 0.14);
        p.setX(i, p.getX(i) * k);
        p.setZ(i, p.getZ(i) * (1 - 0.06 * Math.min(1, -y / 0.14)) + (-y / 0.14) * 0.012);
      }
    }
    headGeo.translate(0, 2.26, 0.0);
    headGeo.computeVertexNormals();
  }
  const hairCap = new THREE.SphereGeometry(1, 16, 10, 0, TAU, 0, Math.PI * 0.6);
  hairCap.scale(0.138, 0.152, 0.148);
  hairCap.rotateX(-0.75);
  hairCap.translate(0, 2.28, -0.012);
  const head = rigGroup(chest, NECK, WAIST, [
    part(headGeo, SKIN),
    part(hairCap, HAIR),
    part(sphere(0.06, [0, 2.4, -0.1]), HAIR),
    part(torus(0.045, 0.012, [0, 2.385, -0.135], [-0.9, 0, 0]), GOLD),
    part(sphere(0.04, [0.112, 2.2, 0.06], [0.7, 1.8, 0.8]), STREAK),
    part(sphere(0.04, [-0.112, 2.2, 0.06], [0.7, 1.8, 0.8]), HAIR),
    part(sphere(0.02, [0.046, 2.27, 0.122], [1.3, 0.55, 0.4]), '#2a1418', { outline: false }),
    part(sphere(0.02, [-0.046, 2.27, 0.122], [1.3, 0.55, 0.4]), '#2a1418', { outline: false }),
    part(sphere(0.008, [0.048, 2.268, 0.129]), '#ffb84a', { glow: true }),
    part(sphere(0.008, [-0.044, 2.268, 0.129]), '#ffb84a', { glow: true }),
    part(cone(0.016, 0.04, [0, 2.215, 0.128], [0, 1, 0.3], 3), SKIN_SHADE, { outline: false, flat: true }),
    part(sphere(0.012, [0, 2.17, 0.118], [1.6, 0.5, 0.5]), '#9a4a4a', { outline: false }),
  ], material, ink, W, 'head');
  const braid = [];
  let braidParent = head;
  let parentPivot = NECK;
  for (let k = 0; k < 6; k++) {
    const top = [0, 2.36 - k * 0.17, -0.15 - Math.min(k, 3) * 0.012];
    const r = lerp(0.075, 0.04, k / 5) * 0.8;
    const twist = (k % 2 ? 1 : -1) * 25 * D2R;
    const lobeA = sphere(r, [top[0] + Math.sin(twist) * r * 0.35, top[1] - 0.05, top[2]], [1, 1.35, 0.85]);
    const lobeB = sphere(r * 0.9, [top[0] - Math.sin(twist) * r * 0.35, top[1] - 0.13, top[2]], [1, 1.3, 0.85]);
    const parts = [part(lobeA, k % 3 === 1 ? STREAK : HAIR), part(lobeB, HAIR)];
    if (k === 4) parts.push(part(new THREE.CylinderGeometry(r * 0.85, r * 0.85, 0.05, 10).translate(top[0], top[1] - 0.09, top[2]), GOLD));
    if (k === 5) parts.push(part(cone(r * 0.8, 0.12, [top[0], top[1] - 0.15, top[2]], [0, -1, 0], 6), HAIR));
    const link = rigGroup(braidParent, top, parentPivot, parts, material, ink, W, `braid${k}`);
    braid.push(link);
    braidParent = link;
    parentPivot = top;
  }

  // --- arms ------------------------------------------------------------------
  function arm(side) {
    const S = [side * 0.2, 1.95, 0];
    const E = [side * 0.232, 1.59, -0.01];
    const Wr = [side * 0.242, 1.29, 0.0];
    const upperParts = [
      ...capsule(S, E, 0.05, 0.044).map(g => part(g, SKIN)),
      part(sphere(0.058, [side * 0.205, 1.935, 0], [1, 0.95, 0.95]), SKIN),
    ];
    if (side > 0) upperParts.push(part(torus(0.05, 0.012, [side * 0.224, 1.8, -0.004], [0, 0, side * 0.08]), ARMOR));
    if (side > 0) upperParts.push(part(torus(0.051, 0.006, [side * 0.224, 1.78, -0.004], [0, 0, side * 0.08]), GOLD));
    const upper = rigGroup(chest, S, WAIST, upperParts, material, ink, W, side > 0 ? 'upperL' : 'upperR');
    upper.rotation.order = 'YXZ';
    const bracer = lathe([[0.046, 0.0], [0.058, -0.03], [0.066, -0.2], [0.072, -0.29], [0.05, -0.3]], 10, 0.9, [E[0], E[1], E[2]]);
    const fore = rigGroup(upper, E, S, [
      ...capsule(E, [side * 0.24, 1.33, 0], 0.044, 0.038).map(g => part(g, SKIN)),
      part(bracer, ARMOR),
      part(torus(0.07, 0.008, [side * 0.241, 1.305, 0], [0, 0, 0], [1, 1, 0.9]), GOLD),
      part(torus(0.058, 0.007, [side * 0.233, 1.565, -0.01], [0, 0, 0], [1, 1, 0.9]), GOLD),
      part(cone(0.035, 0.09, [side * 0.232, 1.59, -0.04], [0, 0.4, -1], 4), ARMOR_LIGHT, { flat: true }),
      part(new THREE.BoxGeometry(0.012, 0.16, 0.02).translate(side * (0.24 + 0.068), 1.43, 0), CYAN, { glow: true }),
    ], material, ink, W, side > 0 ? 'foreL' : 'foreR');
    const hand = rigGroup(fore, Wr, E, [
      part(sphere(0.042, [side * 0.244, 1.235, 0.008], [0.85, 1.3, 0.55]), LEGGINGS),
      part(sphere(0.02, [side * 0.22, 1.25, 0.03], [1, 1.6, 1]), LEGGINGS),
    ], material, ink, W, side > 0 ? 'handL' : 'handR');
    return { upper, fore, hand };
  }
  const L = arm(1);
  const R = arm(-1);

  // --- legs ------------------------------------------------------------------
  function leg(side) {
    const H = [side * 0.09, 1.3, 0];
    const K = [side * 0.095, 0.78, 0.005];
    const A = [side * 0.095, 0.23, -0.01];
    const thigh = rigGroup(hips, H, HIP, [
      part(limb(H, K, 0.105, 0.078, 10), LEGGINGS),
      part(sphere(0.105, H, [1, 0.8, 0.9]), LEGGINGS),
      part(torus(0.092, 0.012, [side * 0.093, 1.02, 0.0], [0.35, 0, side * 0.2], [1, 1, 0.95]), GOLD),
    ], material, ink, W, side > 0 ? 'thighL' : 'thighR');
    const shin = rigGroup(thigh, K, H, [
      part(lathe([[0.07, 0.0], [0.075, -0.12], [0.068, -0.3], [0.05, -0.55]], 10, 0.95, K), ARMOR),
      part(torus(0.072, 0.009, [K[0], 0.66, K[2]], [0, 0, 0], [1, 1, 0.95]), GOLD),
      part(oct(0.075, [K[0], 0.78, 0.065], [0.85, 1.15, 0.42]), ARMOR_LIGHT, { flat: true }),
      part(sphere(0.07, K, [1, 0.8, 0.9]), LEGGINGS),
    ], material, ink, W, side > 0 ? 'shinL' : 'shinR');
    const footGeo = new THREE.BoxGeometry(0.085, 0.09, 0.24, 1, 1, 2);
    {
      const p = footGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const z = p.getZ(i);
        const y = p.getY(i);
        if (z > 0.05) { p.setY(i, y * 0.55 - 0.02); p.setX(i, p.getX(i) * 0.75); }
      }
    }
    footGeo.translate(A[0], 0.05, A[2] + 0.07);
    const foot = rigGroup(shin, A, K, [
      part(footGeo, ARMOR, { flat: true }),
      part(new THREE.BoxGeometry(0.06, 0.09, 0.06).translate(A[0], 0.045, A[2] - 0.04), ARMOR, { flat: true }),
      part(new THREE.CylinderGeometry(0.052, 0.058, 0.12, 8).translate(A[0], 0.2, A[2]), ARMOR),
      part(torus(0.056, 0.007, [A[0], 0.15, A[2]], [0.15, 0, 0]), GOLD),
    ], material, ink, W, side > 0 ? 'footL' : 'footR');
    return { thigh, shin, foot };
  }
  const LL = leg(1);
  const LR = leg(-1);

  // --- robe panels -------------------------------------------------------------
  const panels = [];
  for (const [deg, length] of [[-55, 1.03], [55, 1.03], [-130, 1.16], [130, 1.16]]) {
    const a = deg * D2R;
    const pivot = new THREE.Group();
    pivot.position.set(Math.sin(a) * 0.165, 1.49 - HIP[1], Math.cos(a) * 0.165 * 0.75);
    pivot.rotation.y = a;
    hips.add(pivot);
    const swing = new THREE.Group();
    swing.rotation.x = -14 * D2R;
    pivot.add(swing);
    const geo = panelGeometry(length);
    const g = rigGroup(swing, O, O, [part(geo, undefined)], material, ink, W, 'panel');
    panels.push({ pivot, swing, base: a, front: Math.abs(deg) < 90, side: Math.sign(deg), group: g });
  }

  // --- sword -----------------------------------------------------------------
  const swordPivot = new THREE.Group();
  R.hand.add(swordPivot);
  swordPivot.position.set(0.0, -0.065, 0.012);
  const sword = rigGroup(swordPivot, O, O, swordParts(), swordMat, ink, 0.012, 'sword');
  swordPivot.userData.attached = true;

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0a0812, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false }));
  shadow.position.y = 0.012;
  shadow.renderOrder = 1;
  root.add(shadow);

  // --- animation state ---------------------------------------------------------
  const ch = createChannels({});
  let yaw = null;
  let lastX = null;
  let lastZ = null;
  let speed = 0;
  let runPhase = 0;
  let clock = 0;
  let deadT = -1;
  let flash = 0;
  let accentBoost = 0;
  let survivedT = -1;
  let swordDrop = null;
  const braidState = braid.map(() => ({ x: 0, z: 0 }));
  const qChest = new THREE.Quaternion();
  const qHand = new THREE.Quaternion();
  const qDir = new THREE.Quaternion();
  const m4 = new THREE.Matrix4();
  const vx = new THREE.Vector3();
  const vy = new THREE.Vector3();
  const vz = new THREE.Vector3();
  const flashColor = new THREE.Color('#ffd0c8');

  const armDir = (phi, e) => [Math.sin(phi) * Math.cos(e), Math.sin(e), Math.cos(phi) * Math.cos(e)];

  function pose(player, dt) {
    const t = {};
    const moving = player.moving && player.action !== 'dead';
    const runK = moving ? 1 : 0;
    const breath = Math.sin(clock * TAU * 0.25);
    // Lower body: idle contrapposto blended with the run cycle.
    const s = Math.sin(runPhase);
    const c = Math.cos(runPhase);
    const s2 = Math.sin(runPhase + Math.PI);
    const c2 = Math.cos(runPhase + Math.PI);
    t.bodyY = runK ? -0.03 + 0.05 * Math.abs(c) : 0;
    t.bodyRX = runK ? 12 * D2R : 0;
    t.bodyFwd = 0;
    t.hipsRX = 0;
    t.hipsRY = runK ? 8 * D2R * s : 0;
    t.hipsRZ = runK ? 0 : 4 * D2R;
    t.chestRX = runK ? 0.04 : 0.02 + 0.015 * breath;
    t.chestRY = runK ? -6 * D2R * s : 0;
    t.chestRZ = runK ? 0 : -3 * D2R;
    t.headRX = runK ? -0.12 : 0.04;
    t.headRY = 0;
    t.headRZ = runK ? 0 : 0.04;
    const swingA = 0.62;
    t.thighLRX = runK ? -swingA * s : 0.02;
    t.thighLRZ = runK ? 0 : -0.03;
    t.kneeL = runK ? 0.15 + 1.35 * Math.max(0, c) ** 1.4 : 0.03;
    t.footL = runK ? -0.25 * Math.max(0, c) + 0.2 * Math.max(0, -s) : 0;
    t.thighRRX = runK ? -swingA * s2 : -0.09;
    t.thighRRZ = runK ? 0 : 0.05;
    t.kneeR = runK ? 0.15 + 1.35 * Math.max(0, c2) ** 1.4 : 0.21;
    t.footR = runK ? -0.25 * Math.max(0, c2) + 0.2 * Math.max(0, -s2) : -0.12;
    // Upper body defaults.
    const ice = player.preparedSpell === 'ice';
    if (runK) {
      t.lPhi = 0.15; t.lE = -1.5 - 0.6 * s; t.lElbow = 0.7 + 0.2 * Math.max(0, -s); t.lHandRX = 0;
      t.rPhi = -2.3; t.rE = -1.15; t.rElbow = 0.25; t.rHandRX = 0;
      setSword(t, -0.25, -0.45, -0.85);
    } else {
      if (ice) {
        t.lPhi = 0.55; t.lE = -1.25; t.lElbow = 1.22; t.lHandRX = -0.5;
      } else {
        t.lPhi = 1.45; t.lE = -1.38; t.lElbow = 0.22; t.lHandRX = 0;
      }
      t.rPhi = -0.9; t.rE = -1.22; t.rElbow = 0.35; t.rHandRX = 0;
      setSword(t, -0.38, -0.82, 0.48);
    }
    t.panelOpen = runK ? 0.55 : 0;
    t.panelLift = runK ? 0.5 : 0;
    t.braidBack = runK ? 0.75 : 0.12;
    t.deadRX = 0;
    t.deadY = 0;

    const a = player.action;
    const at = player.actionT;
    if (a === 'sword') {
      if (at < 0.06) {
        const k = at / 0.06;
        t.chestRY = lerp(0, -35 * D2R, easeOut(k));
        t.rPhi = lerp(-1.2, -2.1, k); t.rE = lerp(-0.6, 0.95, k); t.rElbow = 0.6;
        setSword(t, -0.45, 0.8, -0.45);
      } else if (at < 0.16) {
        const k = easeOut((at - 0.06) / 0.1);
        t.chestRY = lerp(-35 * D2R, 50 * D2R, k);
        const phi = lerp(-2.1, 0.55, k);
        const e = lerp(0.85, -0.55, k);
        t.rPhi = phi; t.rE = e; t.rElbow = 0.15;
        const d = armDir(phi, e);
        setSword(t, d[0], d[1] + 0.1, d[2] + 0.15);
        t.thighLRX = -0.55 * k; t.kneeL = 0.45 * k; t.thighRRX = 0.25 * k; t.kneeR = 0.35;
        t.bodyY = -0.08 * k; t.bodyFwd = 0.15 * k;
      } else if (at < 0.26) {
        t.chestRY = 50 * D2R;
        t.rPhi = 0.6; t.rE = -0.6; t.rElbow = 0.15;
        const d = armDir(0.6, -0.6);
        setSword(t, d[0], d[1] + 0.1, d[2] + 0.15);
        t.thighLRX = -0.55; t.kneeL = 0.45; t.thighRRX = 0.25; t.kneeR = 0.35;
        t.bodyY = -0.08; t.bodyFwd = 0.15;
        t.panelOpen = 0.35; t.braidBack = 0.4;
      } else {
        const k = smoothstep(0.26, 0.4, at);
        t.chestRY = lerp(50 * D2R, t.chestRY, k);
        t.bodyY = lerp(-0.08, t.bodyY, k);
        t.bodyFwd = lerp(0.15, 0, k);
        if (!runK) { t.thighLRX = lerp(-0.55, t.thighLRX, k); t.kneeL = lerp(0.45, t.kneeL, k); }
        const d = armDir(0.6, -0.6);
        t.rPhi = lerp(0.6, t.rPhi, k); t.rE = lerp(-0.6, t.rE, k);
        t.swX = lerp(d[0], t.swX, k); t.swY = lerp(d[1] + 0.1, t.swY, k); t.swZ = lerp(d[2] + 0.15, t.swZ, k);
      }
    } else if (a === 'cast') {
      const k = at < 0.07 ? easeOut(at / 0.07) : at < 0.22 ? 1 : 1 - smoothstep(0.22, 0.35, at);
      t.chestRY = lerp(t.chestRY, -20 * D2R, k);
      t.lPhi = lerp(t.lPhi, 0.12, k); t.lE = lerp(t.lE, 0.06, k); t.lElbow = lerp(t.lElbow, 0.04, k); t.lHandRX = lerp(t.lHandRX, -1.2, k);
      t.rPhi = lerp(t.rPhi, -2.5, k); t.rE = lerp(t.rE, -0.9, k);
      if (k > 0.01) setSwordLerp(t, -0.3, -0.6, -0.75, k);
      if (!runK) { t.thighLRZ = lerp(t.thighLRZ, -0.12, k); t.thighRRZ = lerp(t.thighRRZ, 0.12, k); t.thighLRX = lerp(t.thighLRX, -0.12, k); }
    } else if (a === 'hurt') {
      const k = at < 0.08 ? at / 0.08 : 1 - smoothstep(0.08, 0.3, at);
      t.chestRX = lerp(t.chestRX, -15 * D2R, k);
      t.headRX = lerp(t.headRX, -0.3, k);
      t.bodyY -= 0.06 * k;
      t.kneeL += 0.25 * k; t.kneeR += 0.25 * k; t.thighLRX -= 0.12 * k; t.thighRRX -= 0.12 * k;
    }
    if (survivedT >= 0 && a !== 'dead') {
      t.chestRX = -0.02; t.headRX = -0.04;
      if (!runK) { t.rE = -1.45; t.rPhi = -0.5; setSword(t, -0.2, -0.97, 0.15); }
    }
    if (deadT >= 0) {
      const k1 = clamp(deadT / 0.25);
      const k2 = smoothstep(0.25, 0.8, deadT);
      t.chestRX = lerp(-0.3, 0.1, k2);
      t.headRX = lerp(-0.35, -0.1, k2);
      t.kneeL = lerp(0.6 * k1, 0.15, k2); t.kneeR = lerp(0.7 * k1, 0.3, k2);
      t.thighLRX = lerp(-0.2, -0.1, k2); t.thighRRX = lerp(-0.1, 0.12, k2);
      t.thighLRZ = -0.15 * k2; t.thighRRZ = 0.2 * k2;
      t.lPhi = lerp(t.lPhi, 1.6, k2); t.lE = lerp(t.lE, 0.25, k2); t.lElbow = 0.3;
      t.rPhi = lerp(t.rPhi, -1.7, k2); t.rE = lerp(t.rE, 0.1, k2); t.rElbow = 0.4;
      t.deadRX = -82 * D2R * k2;
      t.deadY = -0.12 * k1 * (1 - k2);
      t.bodyY = 0; t.bodyRX = 0; t.bodyFwd = 0;
      t.panelOpen = 0.2; t.panelLift = 0.3 * k2; t.braidBack = 0.1;
    }
    return t;
  }

  function setSword(t, x, y, z) { t.swX = x; t.swY = y; t.swZ = z; }
  function setSwordLerp(t, x, y, z, k) { t.swX = lerp(t.swX, x, k); t.swY = lerp(t.swY, y, k); t.swZ = lerp(t.swZ, z, k); }

  function apply(v) {
    body.position.y = v.bodyY + v.deadY;
    body.position.z = v.bodyFwd;
    body.rotation.x = v.bodyRX + v.deadRX;
    hips.rotation.set(v.hipsRX, v.hipsRY, v.hipsRZ);
    chest.rotation.set(v.chestRX, v.chestRY, v.chestRZ);
    head.rotation.set(v.headRX, v.headRY, v.headRZ);
    L.upper.rotation.set(-(Math.PI / 2 + v.lE), v.lPhi, 0);
    L.fore.rotation.set(-v.lElbow, 0, 0);
    L.hand.rotation.set(v.lHandRX, 0, 0);
    R.upper.rotation.set(-(Math.PI / 2 + v.rE), v.rPhi, 0);
    R.fore.rotation.set(-v.rElbow, 0, 0);
    R.hand.rotation.set(v.rHandRX, 0, 0);
    LL.thigh.rotation.set(v.thighLRX, 0, v.thighLRZ);
    LL.shin.rotation.set(v.kneeL, 0, 0);
    LL.foot.rotation.set(v.footL, 0, 0);
    LR.thigh.rotation.set(v.thighRRX, 0, v.thighRRZ);
    LR.shin.rotation.set(v.kneeR, 0, 0);
    LR.foot.rotation.set(v.footR, 0, 0);
    for (const p of panels) {
      const open = v.panelOpen * (p.front ? 1 : 0.35);
      p.pivot.rotation.y = p.base + p.side * open * 0.7;
      p.swing.rotation.x = -14 * D2R - v.panelLift * (p.front ? 0.35 : 0.7) - 0.04 * Math.sin(clock * 2 + p.base);
    }
  }

  function orientSword(v) {
    if (!swordPivot.userData.attached) return;
    root.updateMatrixWorld(true);
    chest.getWorldQuaternion(qChest);
    R.hand.getWorldQuaternion(qHand);
    vy.set(v.swX, v.swY, v.swZ);
    if (vy.lengthSq() < 1e-6) vy.set(0, -1, 0);
    vy.normalize();
    vz.set(1, 0, 0);
    vx.crossVectors(vy, vz);
    if (vx.lengthSq() < 1e-6) vx.set(0, 0, 1);
    vx.normalize();
    vz.crossVectors(vx, vy).normalize();
    m4.makeBasis(vx, vy, vz);
    qDir.setFromRotationMatrix(m4);
    qDir.premultiply(qChest);
    qHand.invert();
    swordPivot.quaternion.copy(qHand).multiply(qDir);
  }

  function updateBraid(dt, v, localVel) {
    for (let k = 0; k < braid.length; k++) {
      const st = braidState[k];
      const lag = 1 + k * 0.6;
      const targetX = v.braidBack * (0.35 + 0.1 * k) * 0.9 + clamp(-localVel.z * 0.03, -0.2, 0.3) + 0.02 * Math.sin(clock * 1.7 + k);
      const targetZ = clamp(localVel.x * 0.05, -0.35, 0.35) * (0.4 + k * 0.15);
      st.x += (targetX - st.x) * (1 - Math.exp(-dt * 9 / lag));
      st.z += (targetZ - st.z) * (1 - Math.exp(-dt * 7 / lag));
      braid[k].rotation.set(k === 0 ? st.x + 0.12 : (st.x - braidState[k - 1].x) + 0.04, 0, k === 0 ? st.z : st.z - braidState[k - 1].z);
    }
  }

  const localVel = new THREE.Vector3();

  function update(player, dt, ctx) {
    clock += dt;
    if (yaw === null) yaw = player.yaw;
    const dead = player.action === 'dead' || ctx.outcome === 'dead';
    if (dead && deadT < 0) deadT = ctx.instantDead ? 2 : 0;
    if (deadT >= 0) deadT += dt;
    if (!dead) yaw = dampAngle(yaw, player.yaw, 18, dt);
    const dx = lastX === null ? 0 : player.x - lastX;
    const dz = lastZ === null ? 0 : player.z - lastZ;
    const dist = Math.hypot(dx, dz);
    lastX = player.x;
    lastZ = player.z;
    speed += ((dt > 0 ? dist / dt : 0) - speed) * (1 - Math.exp(-dt * 10));
    if (player.moving) runPhase += (dist / 2.8) * TAU;
    root.position.set(player.x, 0, player.z);
    root.rotation.y = yaw;
    const cs = Math.cos(yaw); const sn = Math.sin(yaw);
    localVel.set(dx * cs - dz * sn, 0, dx * sn + dz * cs).multiplyScalar(dt > 0 ? 1 / dt : 0);

    const target = pose(player, dt);
    const fast = player.action === 'sword' || player.action === 'cast';
    ch.step(target, fast ? 50 : 25, dt);
    apply(ch.value);
    updateBraid(dt, ch.value, localVel);
    orientSword(ch.value);

    // Shading state: phase lift, flash, accent glow.
    flash = Math.max(0, flash - dt / 0.3);
    if (player.action === 'hurt' && player.actionT < 0.1) flash = Math.max(flash, 0.55 * (1 - player.actionT / 0.1));
    accentBoost = Math.max(0, accentBoost - dt / 0.3);
    const deadFade = deadT >= 0 ? clamp(1 - (deadT - 0.8) / 1.0) : 1;
    const u = material.userData.u;
    u.uLift.value = ctx.lift;
    u.uFlash.value.copy(flashColor);
    u.uFlashAmt.value = flash;
    u.uGlowGain.value = (1 + accentBoost) * (0.15 + 0.85 * deadFade);
    const su = swordMat.userData.u;
    su.uLift.value = ctx.lift;
    su.uFlashAmt.value = flash;
    su.uFlash.value.copy(flashColor);
    su.uGlowGain.value = (player.preparedSpell === 'ice' ? 1.6 : 1) * (1 + accentBoost) * (0.15 + 0.85 * deadFade);
    if (survivedT >= 0) survivedT += dt;

    if (deadT >= 0.25 && swordPivot.userData.attached) dropSword(ctx.parent);
    if (swordDrop) {
      swordDrop.t = Math.min(1, swordDrop.t + dt / 0.5);
      const k = easeOut(swordDrop.t);
      swordPivot.position.lerpVectors(swordDrop.from, swordDrop.to, k);
      swordPivot.position.y = lerp(swordDrop.from.y, 0.03, k * k) + Math.sin(k * Math.PI) * 0.15;
      swordPivot.quaternion.slerpQuaternions(swordDrop.q0, swordDrop.q1, k);
    }
  }

  function dropSword(parent) {
    swordPivot.updateMatrixWorld(true);
    const from = new THREE.Vector3();
    const q0 = new THREE.Quaternion();
    swordPivot.getWorldPosition(from);
    swordPivot.getWorldQuaternion(q0);
    parent.add(swordPivot);
    swordPivot.position.copy(from);
    swordPivot.quaternion.copy(q0);
    swordPivot.userData.attached = false;
    const side = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
    const to = from.clone().addScaledVector(side, 0.6);
    to.y = 0.03;
    const q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, yaw + 0.8, 0));
    swordDrop = { from, to, q0, q1, t: 0 };
  }

  const tmp = new THREE.Vector3();
  return {
    root,
    sword: swordPivot,
    update,
    palm(out = new THREE.Vector3()) { return L.hand.localToWorld(out.set(0.0, -0.09, 0.03)); },
    chestPoint(out = new THREE.Vector3()) { return chest.localToWorld(out.set(0, 0.38, 0.12)); },
    blade(baseOut, tipOut) {
      sword.localToWorld(baseOut.set(0, 0.12, 0));
      sword.localToWorld(tipOut.set(0, 1.15, 0));
    },
    hurtFlash() { flash = 0.6; },
    soulBoost() { accentBoost = 1; },
    survive() { survivedT = 0; },
    die() { if (deadT < 0) deadT = 0; },
    get dead() { return deadT >= 0; },
    // A dropped sword is parented to the actor root, so the root's tree
    // disposal already covers it; nothing extra to release here.
    dispose() {},
    tmp,
  };
}

// --- part builders ---------------------------------------------------------

function collar() {
  const profile = [new THREE.Vector2(0.062, 2.02), new THREE.Vector2(0.074, 2.02), new THREE.Vector2(0.078, 2.095), new THREE.Vector2(0.066, 2.095)];
  const arc = 250 * D2R;
  const g = new THREE.LatheGeometry(profile, 14, (TAU - arc) / 2, arc);
  g.scale(1, 1, 0.9);
  g.translate(0, 0, -0.01);
  g.computeVertexNormals();
  return g;
}

function pauldronPlate(rx, ry, rz, at) {
  const g = new THREE.SphereGeometry(1, 7, 4, 0, TAU, 0, Math.PI * 0.55);
  g.scale(rx, ry, rz);
  g.rotateZ(-0.45);
  g.translate(...at);
  return g;
}

function swordParts() {
  // Blade along +Y: diamond section, 1.15 long with a 0.2 point.
  const sections = [[0.04, 0.11], [0.5, 0.1], [0.95, 0.085], [1.15, 0.0]];
  const pos = [];
  const col = [];
  const steel = new THREE.Color(BLADE);
  const edge = new THREE.Color(EDGE);
  const ring = (y, w) => [[w / 2, y, 0], [0, y, 0.011], [-w / 2, y, 0], [0, y, -0.011]];
  for (let s = 0; s < sections.length - 1; s++) {
    const a = ring(sections[s][0], sections[s][1]);
    const b = ring(sections[s + 1][0], sections[s + 1][1]);
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      const quad = [a[k], a[k2], b[k2], a[k], b[k2], b[k]];
      for (const p of quad) {
        pos.push(...p);
        const isEdge = Math.abs(p[2]) < 0.001 && Math.abs(p[0]) > 0.001;
        const c = isEdge ? edge : steel;
        col.push(c.r, c.g, c.b);
      }
    }
  }
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  blade.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  blade.computeVertexNormals();
  // Fix winding so faces point outward.
  {
    const p = blade.attributes.position;
    const c = blade.attributes.color;
    for (let i = 0; i < p.count; i += 3) {
      const ax = p.getX(i); const ay = p.getY(i); const az = p.getZ(i);
      const bx = p.getX(i + 1) - ax; const by = p.getY(i + 1) - ay; const bz = p.getZ(i + 1) - az;
      const cx = p.getX(i + 2) - ax; const cy = p.getY(i + 2) - ay; const cz = p.getZ(i + 2) - az;
      const nx = by * cz - bz * cy; const nz = bx * cy - by * cx;
      const mx = (ax + p.getX(i + 1) + p.getX(i + 2)) / 3;
      const mz = (az + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      if (nx * mx + nz * mz < 0) {
        for (const arr of [p, c]) {
          const t0 = arr.getX(i + 1); const t1 = arr.getY(i + 1); const t2 = arr.getZ(i + 1);
          arr.setXYZ(i + 1, arr.getX(i + 2), arr.getY(i + 2), arr.getZ(i + 2));
          arr.setXYZ(i + 2, t0, t1, t2);
        }
      }
    }
    blade.computeVertexNormals();
  }
  const parts = [{ geo: blade, color: undefined, glow: 0, outline: true, flat: false }];
  // Fuller rune strips (unlit cyan) on both faces.
  for (const z of [0.0125, -0.0125]) {
    parts.push(part(new THREE.BoxGeometry(0.026, 0.78, 0.003).translate(0, 0.5, z), CYAN, { glow: true }));
  }
  parts.push(part(new THREE.BoxGeometry(0.34, 0.04, 0.05).translate(0, 0.0, 0), GOLD, { flat: true }));
  parts.push(part(cone(0.025, 0.09, [0.17, 0.0, 0], [0.5, 1, 0], 4), GOLD_HI, { flat: true }));
  parts.push(part(cone(0.025, 0.09, [-0.17, 0.0, 0], [-0.5, 1, 0], 4), GOLD_HI, { flat: true }));
  parts.push(part(oct(0.032, [0, 0.0, 0.026], [1, 1.2, 0.5]), CYAN, { glow: true }));
  parts.push(part(oct(0.032, [0, 0.0, -0.026], [1, 1.2, 0.5]), CYAN, { glow: true }));
  parts.push(part(new THREE.CylinderGeometry(0.02, 0.022, 0.2, 8).translate(0, -0.12, 0), GRIP));
  parts.push(part(oct(0.035, [0, -0.25, 0], [1, 1.3, 1]), GOLD, { flat: true }));
  parts.push(part(oct(0.014, [0, -0.25, 0.03], [1, 1, 0.5]), CYAN, { glow: true }));
  return parts;
}

// Curved robe panel hanging from its pivot along -Y, outward normal +Z.
function panelGeometry(length) {
  const pos = [];
  const col = [];
  const nrm = [];
  const robe = new THREE.Color(ROBE);
  const lining = new THREE.Color(LINING);
  const gold = new THREE.Color(GOLD);
  const us = [-0.5, -0.43, 0, 0.43, 0.5];
  const fs = [0, 0.33, 0.66, 0.94, 1.0];
  const k = 1.4;
  const point = (u, f) => {
    const w = lerp(0.17, 0.34, f);
    const x = u * w;
    const pointed = 1 + 0.12 * (1 - Math.abs(u) * 2) * smoothstep(0.6, 1, f);
    return [x, -length * f * pointed, -k * x * x + f * 0.02];
  };
  const normalAt = (x, sign) => {
    const n = new THREE.Vector3(2 * k * x, 0, 1).normalize().multiplyScalar(sign);
    return [n.x, n.y, n.z];
  };
  for (let r = 0; r < fs.length - 1; r++) {
    for (let cIdx = 0; cIdx < us.length - 1; cIdx++) {
      const a = point(us[cIdx], fs[r]);
      const b = point(us[cIdx + 1], fs[r]);
      const c = point(us[cIdx + 1], fs[r + 1]);
      const d = point(us[cIdx], fs[r + 1]);
      const border = cIdx === 0 || cIdx === us.length - 2 || r === fs.length - 2;
      const outerColor = border ? gold : robe;
      // Outer face (CCW seen from +Z).
      for (const p of [a, d, c, a, c, b]) {
        pos.push(p[0], p[1], p[2]);
        nrm.push(...normalAt(p[0], 1));
        col.push(outerColor.r, outerColor.g, outerColor.b);
      }
      // Inner lining face, offset toward the body.
      for (const p of [a, c, d, a, b, c]) {
        pos.push(p[0], p[1], p[2] - 0.008);
        nrm.push(...normalAt(p[0], -1));
        col.push(lining.r, lining.g, lining.b);
      }
    }
  }
  // Gold diamond glyph near the hem.
  const gy = -length * 0.78;
  const gz = 0.012;
  const gd = [[0, gy + 0.06], [0.035, gy], [0, gy - 0.06], [-0.035, gy]];
  for (const [i0, i1, i2] of [[0, 3, 2], [0, 2, 1]]) {
    for (const idx of [i0, i1, i2]) {
      pos.push(gd[idx][0], gd[idx][1], gz - k * gd[idx][0] ** 2 + 0.78 * 0.02);
      nrm.push(0, 0, 1);
      col.push(gold.r, gold.g, gold.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
