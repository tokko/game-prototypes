// Arcane knight: rigid-group procedural model (reference 09) with layered
// locomotion (distance-driven legs) and action poses (sword, cast, hurt, dead).
import * as THREE from 'three';
import { toonMaterial, inkMaterial, flat, TAU, clamp, lerp, smoothstep, easeOut, dampAngle } from '../toon.js';
import { part, rigGroup, limb, torus, sphere, oct, cone, createChannels } from './rig.js';

const SKIN = '#e0a07a';
const SKIN_SHADE = '#c58560';
const SKIN_DEEP = '#9c5a44';
const LIP = '#b05a56';
const LIP_DARK = '#8c3e44';
const LINE = '#3a1a20';
const BROW = '#2e1420';
const SCLERA = '#d9c2b4';
const IRIS = '#c98a2e';
const HAIR_DARK = '#34152b';
const CORSET = '#4a4350';
const CORSET_DARK = '#352f3b';
const CORSET_HI = '#6a6272';
const HAIR = '#5a2646';
const STREAK = '#8a3a72';
const ARMOR = '#544c5a';
const ARMOR_LIGHT = '#716b72';
const BOOT = '#4a4350';
const BOOT_DARK = '#352f3b';
const PLATE = '#716b72';
const GLOVE = '#4a4350';
const GLOVE_DARK = '#352f3b';
const GOLD = '#c9965e';
const GOLD_HI = '#eacf90';
const ROBE = '#8f2a40';
const ROBE_DARK = '#6c1d32';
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
    ...briefParts().map(([g, c]) => part(g, c)),
    part(torus(0.186, 0.022, [0, 1.475, 0], [0, 0, 0], [1, 1, 0.131 / 0.186]), LEATHER),
    part(torus(0.192, 0.02, [0, 1.43, 0], [0.09, 0, 0.1], [1, 1, 0.135 / 0.192]), LEATHER),
    part(oct(0.04, [0, 1.47, 0.14], [1, 1.2, 0.4]), GOLD, { flat: true }),
    // Pouch and flask sit forward of the side panels (at the hip sides they poked through).
    part(new THREE.BoxGeometry(0.08, 0.09, 0.05).rotateY(-40 * D2R).translate(-0.135, 1.41, 0.125), LEATHER, { flat: true }),
    part(oct(0.018, [-0.151, 1.42, 0.144], [1, 1.2, 0.5], [0, -40 * D2R, 0]), GOLD, { flat: true }),
    part(sphere(0.04, [0.145, 1.39, 0.13]), CYAN, { glow: true }),
    part(new THREE.CylinderGeometry(0.016, 0.02, 0.035, 6).translate(0.145, 1.44, 0.13), GOLD),
  ], material, ink, W, 'hips');

  // --- chest: one torso skin grid (bust included), corset shell, trims ------
  const WAIST = [0, 1.5, 0];
  const chest = rigGroup(hips, WAIST, HIP, [
    part(torsoSkin(), undefined),
    part(cleftLine(), undefined, { outline: false }),
    part(corsetShell(), undefined),
    ...corsetTrims().map(g => part(g, undefined, { outline: false })),
    part(neckGeometry(), undefined),
    ...collarParts().map(([g, c]) => part(g, c)),
  ], material, ink, W, 'chest');
  // Pauldron on the left shoulder: two nested angular plates. Its own group at
  // the shoulder pivot so a raised arm can lift it instead of poking through.
  const PAULDRON_PIVOT = [0.2, 1.95, 0];
  const pauldron = rigGroup(chest, PAULDRON_PIVOT, WAIST, [
    part(pauldronPlate(0.19, 0.1, 0.17, [0.245, 2.0, 0]), GOLD, { flat: true }),
    // Inset panels: same centre, slightly taller, narrower, so only a patch shows.
    part(pauldronPlate(0.12, 0.106, 0.055, [0.245, 2.0, 0.075]), ARMOR_LIGHT, { flat: true }),
    part(pauldronPlate(0.12, 0.106, 0.055, [0.245, 2.0, -0.075]), ARMOR_LIGHT, { flat: true }),
    part(pauldronPlate(0.15, 0.07, 0.14, [0.29, 1.92, 0]), ARMOR_LIGHT, { flat: true }),
    part(limb([0.3, 2.03, -0.01], [0.368, 2.1, -0.015], 0.04, 0.022, 5), GOLD, { flat: true }),
    part(limb([0.368, 2.1, -0.015], [0.412, 2.18, -0.02], 0.022, 0.004, 5), GOLD, { flat: true }),
    part(torus(0.165, 0.022, [0.255, 1.95, 0], [0, 0, 0.55], [1.05, 1, 0.95]), GOLD),
    part(pauldronPlate(0.025, 0.109, 0.045, [0.27, 2.0, 0.075]), CYAN, { glow: true, flat: true }),
  ], material, ink, W, 'pauldron');

  // --- head: one relief surface, nose wedge, eye/brow/lip forms, ridged hair ---
  const NECK = [0, 2.1, 0];
  const ponytail = new THREE.SphereGeometry(1, 12, 8);
  ponytail.scale(0.05, 0.055, 0.06);
  ponytail.rotateX(-30 * D2R);
  ponytail.translate(0, 2.4, -0.118);
  const ears = [1, -1].map(sd => part(sphere(1, [sd * 0.093, 2.25, -0.012], [0.011, 0.03, 0.02], 8, 6), SKIN_SHADE, { outline: false }));
  // Half-width ink on the head group: an outlined face part costs a quarter of the face at 0.022.
  const head = rigGroup(chest, NECK, WAIST, [
    part(headSurface(), undefined),
    ...ears,
    part(noseGeometry(), undefined, { outline: false, flat: true }),
    part(eyeGeometry(), undefined, { outline: false, flat: true }),
    part(lipGeometry(), undefined, { outline: false, flat: true }),
    part(hairCapGeometry(), undefined),
    part(hairTube([[-0.004, 2.354, 0.098], [-0.046, 2.338, 0.108], [-0.079, 2.302, 0.092], [-0.093, 2.262, 0.062]], [0.021, 0.02, 0.016, 0.009], [1, 0.45], HAIR), undefined),
    part(hairTube([[0.002, 2.354, 0.098], [0.046, 2.344, 0.099], [0.083, 2.316, 0.072]], [0.014, 0.013, 0.007], [1, 0.5], STREAK), undefined),
    ...[1, -1].map(sd => part(hairTube([[sd * 0.09, 2.3, 0.04], [sd * 0.099, 2.24, 0.058], [sd * 0.094, 2.17, 0.07], [sd * 0.103, 2.09, 0.062], [sd * 0.093, 2.02, 0.075], [sd * 0.1, 1.975, 0.07]],
      [0.013, 0.013, 0.011, 0.009, 0.006, 0.002], [0.55, 1], sd > 0 ? STREAK : HAIR), undefined)),
    part(ponytail, HAIR),
    part(torus(0.05, 0.012, [0, 2.388, -0.1], [-0.61, 0, 0]), GOLD),
  ], material, ink, 0.011, 'head');
  const braid = [];
  let braidParent = head;
  let parentPivot = NECK;
  for (let k = 0; k < 6; k++) {
    const top = [0, 2.385 - k * 0.2, -0.15];
    const r = lerp(0.075, 0.04, k / 5);
    const twist = (k % 2 ? 1 : -1) * 25 * D2R;
    const lobeA = sphere(r, [top[0] + Math.sin(twist) * r * 0.35, top[1] - 0.06, top[2]], [1, 1.4, 0.85]);
    const lobeB = sphere(r * 0.9, [top[0] - Math.sin(twist) * r * 0.35, top[1] - 0.15, top[2]], [1, 1.35, 0.85]);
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
    // Section-table skins; joint spheres share radius 0.0385 and carry no ink.
    const upperParts = [
      part(upperArmGeometry(side), undefined),
      part(sphere(0.0385, E), SKIN, { outline: false }),
    ];
    if (side > 0) upperParts.push(part(armbandGeometry(side), undefined));
    const upper = rigGroup(chest, S, WAIST, upperParts, material, ink, W, side > 0 ? 'upperL' : 'upperR');
    upper.rotation.order = 'YXZ';
    const fore = rigGroup(upper, E, S, [
      part(forearmGeometry(side), undefined),
      part(sphere(0.0385, E), SKIN, { outline: false }),
      part(sleeveGeometry(side), undefined),
      part(sleevePiping(side), GOLD),
      part(cuffGeometry(side), undefined),
      part(sphere(0.029, Wr), GLOVE_DARK, { outline: false }),
      ...vambraceParts(side),
    ], material, ink, W, side > 0 ? 'foreL' : 'foreR');
    // Hands are static pose variants under one wrist group; one is visible at a time.
    const hand = rigGroup(fore, Wr, E, [], material, ink, W, side > 0 ? 'handL' : 'handR');
    const poses = {};
    for (const name of side > 0 ? ['relaxed', 'open', 'braced', 'slack'] : ['fist', 'slack']) {
      poses[name] = rigGroup(hand, Wr, Wr, handParts(side, name, Wr), material, ink, 0.01, `hand-${name}`);
    }
    const show = name => { for (const k in poses) poses[k].visible = k === name; };
    return { upper, fore, hand, show };
  }
  const L = arm(1);
  const R = arm(-1);
  L.show('relaxed');
  R.show('fist');
  let leftHand = 'relaxed';

  // --- legs ------------------------------------------------------------------
  function leg(side) {
    const H = [side * 0.09, 1.3, 0];
    const K = [side * 0.095, 0.78, 0.005];
    const A = [side * 0.095, 0.23, -0.01];
    const thigh = rigGroup(hips, H, HIP, [
      part(thighGeometry(side), undefined),
      ...garterStrips(side).map(g => part(g, undefined, { outline: false })),
      part(sphere(1, [side * 0.09, 1.355, -0.004], [0.082, 0.03, 0.1], 12, 6), SKIN),
    ], material, ink, W, side > 0 ? 'thighL' : 'thighR');
    // Kneeguard follows half the knee bend so it bridges thigh and boot.
    const knee = rigGroup(thigh, K, H, kneeguardParts(side), material, ink, W, side > 0 ? 'kneeL' : 'kneeR');
    const shin = rigGroup(thigh, K, H, [
      part(bootShaft(side), undefined),
      part(bootPiping(side), GOLD),
      part(bootAnkleBand(side), GOLD, { outline: false }),
      part(sphere(0.058, K), BOOT),
    ], material, ink, W, side > 0 ? 'shinL' : 'shinR');
    const foot = rigGroup(shin, A, K, footParts(side, A), material, ink, W, side > 0 ? 'footL' : 'footR');
    return { thigh, knee, shin, foot };
  }
  const LL = leg(1);
  const LR = leg(-1);

  // --- loincloth: two rigid leaves hinged end to end under the buckle --------------
  const HINGE = [0, 1.462, 0.138];
  const HINGE2 = [0, HINGE[1] - LOIN_L1, HINGE[2]];
  const loinUpper = rigGroup(hips, HINGE, HIP, [part(loinGeometry(0, LOIN_L1), undefined)], material, ink, W, 'loinUpper');
  const loinLower = rigGroup(loinUpper, HINGE2, HINGE, [part(loinGeometry(LOIN_L1, LOIN_L1 + LOIN_L2), undefined)], material, ink, W, 'loinLower');

  // --- robe panels: a side pair and a back pair; the front stays open ---------------
  const panels = [];
  for (const [index, [deg, length, w0, w1]] of [[-82, 1.0, 0.16, 0.4], [82, 1.0, 0.16, 0.4], [-135, 1.16, 0.2, 0.46], [135, 1.16, 0.2, 0.46]].entries()) {
    const a = deg * D2R;
    const pivot = new THREE.Group();
    pivot.position.set(Math.sin(a) * 0.172, 1.465 - HIP[1], Math.cos(a) * 0.126);
    pivot.rotation.order = 'YZX';
    pivot.rotation.y = a;
    hips.add(pivot);
    const swing = new THREE.Group();
    swing.rotation.x = (Math.abs(deg) < 90 ? -14 : -20) * D2R;
    pivot.add(swing);
    const geo = panelGeometry(length, index, w0, w1);
    const g = rigGroup(swing, O, O, [part(geo, undefined)], material, ink, W, 'panel');
    panels.push({ pivot, swing, base: a, front: Math.abs(deg) < 90, side: Math.sign(deg), group: g });
  }

  // --- sword -----------------------------------------------------------------
  const swordPivot = new THREE.Group();
  R.hand.add(swordPivot);
  // Pivot at the grip centre in the hand frame (palm normal +X for the right hand).
  swordPivot.position.set(0.031, -0.088, 0.003);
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
  // Painted braid path (root space): over the back of the right shoulder,
  // hanging outside the arm to hip height. Resampled to one direction per link.
  const braidPath = [[0, 2.385, -0.15], [-0.03, 2.27, -0.205], [-0.12, 2.1, -0.215], [-0.27, 1.95, -0.19],
    [-0.39, 1.76, -0.16], [-0.46, 1.55, -0.13], [-0.495, 1.37, -0.11], [-0.505, 1.24, -0.1]].map(p => new THREE.Vector3(...p));
  const braidRest = (() => {
    const cum = [0];
    for (let i = 1; i < braidPath.length; i++) cum.push(cum[i - 1] + braidPath[i].distanceTo(braidPath[i - 1]));
    const at = d => {
      let i = 1;
      while (i < cum.length - 1 && cum[i] < d) i++;
      const t = (d - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
      return braidPath[i - 1].clone().lerp(braidPath[i], Math.min(1, t));
    };
    const total = cum[cum.length - 1];
    const pts = Array.from({ length: braid.length + 1 }, (_, k) => at((k / braid.length) * total));
    return braid.map((_, k) => pts[k + 1].clone().sub(pts[k]).normalize());
  })();
  const braidState = braidRest.map(d => d.clone());
  const qChest = new THREE.Quaternion();
  const qHand = new THREE.Quaternion();
  const qDir = new THREE.Quaternion();
  const qChestInv = new THREE.Quaternion();
  const CAMERA_DIR = new THREE.Vector3(1, Math.SQRT2, 1).normalize();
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
    t.hipsRZ = runK ? 0 : 5 * D2R;
    t.chestRX = runK ? 0.04 : 0.02 + 0.015 * breath;
    t.chestRY = runK ? -6 * D2R * s : 0;
    t.chestRZ = runK ? 0 : -3.5 * D2R;
    t.headRX = runK ? -0.2 : -0.35;
    t.headRY = runK ? 0 : 6 * D2R;
    t.headRZ = runK ? 0 : 0.04;
    const swingA = 0.62;
    t.thighLRX = runK ? -swingA * s : 0.02;
    t.thighLRZ = runK ? 0 : -0.03;
    t.kneeL = runK ? 0.15 + 1.35 * Math.max(0, c) ** 1.4 : 0.03;
    t.footL = runK ? -0.25 * Math.max(0, c) + 0.2 * Math.max(0, -s) : 0;
    t.thighRRX = runK ? -swingA * s2 : -0.16;
    t.thighRRY = runK ? 0 : -25 * D2R;
    t.thighRRZ = runK ? 0 : 0.05;
    t.kneeR = runK ? 0.15 + 1.35 * Math.max(0, c2) ** 1.4 : 0.21;
    t.footR = runK ? -0.25 * Math.max(0, c2) + 0.2 * Math.max(0, -s2) : -0.12;
    // Upper body defaults.
    const ice = player.preparedSpell === 'ice';
    leftHand = ice && !runK ? 'open' : 'relaxed';
    if (runK) {
      t.lPhi = 0.15; t.lE = -1.5 - 0.6 * s; t.lElbow = 0.7 + 0.2 * Math.max(0, -s); t.lHandRX = 0; t.lHandRY = 0;
      t.rPhi = -2.3; t.rE = -1.15; t.rElbow = 0.25; t.rHandRX = 0;
      setSword(t, -0.25, -0.45, -0.85);
    } else {
      if (ice) {
        t.lPhi = 0.55; t.lE = -1.25; t.lElbow = 1.22; t.lHandRX = -0.5; t.lHandRY = 90 * D2R;
      } else {
        t.lPhi = 0.9; t.lE = -1.38; t.lElbow = 0.4; t.lHandRX = 0; t.lHandRY = 0;
      }
      t.rPhi = -0.9; t.rE = -1.22; t.rElbow = 0.4; t.rHandRX = 0;
      setSword(t, -0.38, -0.82, 0.48);
    }
    t.panelOpen = runK ? 0.55 : 0;
    t.panelLift = runK ? 0.5 : 0;
    // Cloth extras on top of the leg-driven floors (applied in apply()).
    t.loinKick = 0;
    t.sideTrail = runK ? 20 * D2R : 0;
    t.sideFlare = 14 * D2R;
    t.sideSway = 3 * D2R;
    t.braidBack = runK ? 0.75 : 0.12;
    t.deadRX = 0;
    t.deadY = 0;

    const a = player.action;
    const at = player.actionT;
    if (a === 'sword' || a === 'hurt') leftHand = 'braced';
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
        t.sideTrail = 8 * D2R * k;
      } else if (at < 0.26) {
        t.sideTrail = 8 * D2R;
        t.loinKick = 8 * D2R * Math.sin(Math.PI * (at - 0.16) / 0.1);
        t.chestRY = 50 * D2R;
        t.rPhi = 0.6; t.rE = -0.6; t.rElbow = 0.15;
        const d = armDir(0.6, -0.6);
        setSword(t, d[0], d[1] + 0.1, d[2] + 0.15);
        t.thighLRX = -0.55; t.kneeL = 0.45; t.thighRRX = 0.25; t.kneeR = 0.35;
        t.bodyY = -0.08; t.bodyFwd = 0.15;
        t.panelOpen = 0.35; t.braidBack = 0.4;
      } else {
        const k = smoothstep(0.26, 0.4, at);
        t.sideTrail = lerp(8 * D2R, t.sideTrail, k);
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
      t.lPhi = lerp(t.lPhi, 0.12, k); t.lE = lerp(t.lE, 0.06, k); t.lElbow = lerp(t.lElbow, 0.04, k); t.lHandRX = lerp(t.lHandRX, -80 * D2R, k); t.lHandRY = lerp(t.lHandRY, -90 * D2R, k);
      if (k > 0.3) leftHand = 'open';
      t.rPhi = lerp(t.rPhi, -2.5, k); t.rE = lerp(t.rE, -0.9, k);
      if (k > 0.01) setSwordLerp(t, -0.3, -0.6, -0.75, k);
      // Brace outward: the old inward roll crossed the fuller thighs at the knee.
      if (!runK) { t.thighLRZ = lerp(t.thighLRZ, 0.1, k); t.thighRRZ = lerp(t.thighRRZ, -0.1, k); t.thighLRX = lerp(t.thighLRX, -0.12, k); }
      t.loinKick = 6 * D2R * (at < 0.07 ? at / 0.07 : 1 - smoothstep(0.07, 0.22, at));
      t.sideSway = 5 * D2R;
    } else if (a === 'hurt') {
      const k = at < 0.08 ? at / 0.08 : 1 - smoothstep(0.08, 0.3, at);
      t.loinKick = 12 * D2R * k;
      t.sideFlare += 6 * D2R * k;
      t.chestRX = lerp(t.chestRX, -15 * D2R, k);
      t.headRX = lerp(t.headRX, -0.55, k);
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
      // Legs fall open; the old inward roll crossed the thighs.
      t.thighLRZ = 0.12 * k2; t.thighRRZ = -0.15 * k2;
      t.sideFlare = lerp(14, 25, k2) * D2R; t.sideTrail = 8 * D2R * k2; t.loinKick = 0;
      t.lPhi = lerp(t.lPhi, 1.6, k2); t.lE = lerp(t.lE, 0.25, k2); t.lElbow = 0.3;
      t.rPhi = lerp(t.rPhi, -1.7, k2); t.rE = lerp(t.rE, 0.1, k2); t.rElbow = 0.4;
      leftHand = 'slack';
      t.deadRX = -82 * D2R * k2;
      t.deadY = -0.12 * k1 * (1 - k2);
      t.bodyY = 0; t.bodyRX = 0; t.bodyFwd = 0;
      t.panelOpen = 0.2; t.panelLift = 0.3 * k2; t.braidBack = 0.1;
    }
    return t;
  }

  function setSword(t, x, y, z) { t.swX = x; t.swY = y; t.swZ = z; }
  function setSwordLerp(t, x, y, z, k) { t.swX = lerp(t.swX, x, k); t.swY = lerp(t.swY, y, k); t.swZ = lerp(t.swZ, z, k); }

  const qPa = new THREE.Quaternion();
  const qPb = new THREE.Quaternion();
  const X_AXIS = new THREE.Vector3(1, 0, 0);
  const Y_AXIS = new THREE.Vector3(0, 1, 0);
  function apply(v) {
    body.position.y = v.bodyY + v.deadY;
    body.position.z = v.bodyFwd;
    body.rotation.x = v.bodyRX + v.deadRX;
    hips.rotation.set(v.hipsRX, v.hipsRY, v.hipsRZ);
    chest.rotation.set(v.chestRX, v.chestRY, v.chestRZ);
    head.rotation.set(v.headRX, v.headRY, v.headRZ);
    L.upper.rotation.set(-(Math.PI / 2 + v.lE), v.lPhi, 0);
    // Lift the pauldron by 0.4 of the arm's elevation above 35 degrees, in the arm's swing plane.
    qPa.setFromAxisAngle(Y_AXIS, v.lPhi);
    pauldron.quaternion.copy(qPa).multiply(qPb.setFromAxisAngle(X_AXIS, -0.4 * Math.max(0, Math.PI / 2 + v.lE - 35 * D2R))).multiply(qPa.invert());
    L.fore.rotation.set(-v.lElbow, 0, 0);
    L.hand.rotation.set(v.lHandRX, v.lHandRY, 0);
    R.upper.rotation.set(-(Math.PI / 2 + v.rE), v.rPhi, 0);
    R.fore.rotation.set(-v.rElbow, 0, 0);
    R.hand.rotation.set(v.rHandRX, 0, 0);
    LL.thigh.rotation.set(v.thighLRX, 0, v.thighLRZ);
    LL.shin.rotation.set(v.kneeL, 0, 0);
    LL.knee.rotation.set(v.kneeL * 0.5, 0, 0);
    LL.foot.rotation.set(v.footL, 0, 0);
    LR.thigh.rotation.set(v.thighRRX, v.thighRRY ?? 0, v.thighRRZ);
    LR.shin.rotation.set(v.kneeR, 0, 0);
    LR.knee.rotation.set(v.kneeR * 0.5, 0, 0);
    LR.foot.rotation.set(v.footR, 0, 0);
    // Cloth floors from the smoothed leg angles; extras only ever add to them,
    // so neither lag nor sway can pull a leaf or panel into a leg.
    let phi1 = 5 * D2R; let phi2 = 0; let beta = 20 * D2R;
    for (const [th, kn] of [[-v.thighLRX, v.kneeL], [-v.thighRRX, v.kneeR]]) {
      const zk = 0.52 * Math.sin(th); const yk = 1.3 - 0.52 * Math.cos(th);
      const za = zk - 0.55 * Math.sin(kn - th); const ya = yk - 0.55 * Math.cos(kn - th);
      phi1 = Math.max(phi1, Math.atan2(zk + 0.15 - 0.138, 1.462 - yk));
      phi2 = Math.max(phi2, th - kn + 0.1);
      beta = Math.max(beta, Math.atan2(-za - 0.09 + 0.13, 1.465 - ya));
    }
    const kick = Math.max(0, v.loinKick);
    const sway = deadT >= 0 ? 0 : 2 * D2R * (1 + Math.sin(clock * 1.3));
    const up = phi1 + kick + sway;
    const low = Math.max(phi2 + 1.3 * kick + 0.5 * sway, up - 0.2);
    loinUpper.rotation.x = -up;
    loinLower.rotation.x = -(low - up);
    for (const p of panels) {
      const wave = Math.sin(clock * 1.7 + p.base * 2.3);
      if (p.front) {
        p.pivot.rotation.set(0, p.base, p.side * v.sideTrail);
        p.swing.rotation.x = -(v.sideFlare + v.sideSway * wave);
      } else {
        p.pivot.rotation.y = p.base + p.side * v.panelOpen * 0.35 * 0.7;
        p.swing.rotation.x = -Math.max(beta, 21.5 * D2R + v.panelLift * 0.7 + 1.5 * D2R * wave);
      }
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
    // Roll the blade so its flat faces the camera (edge-on reads as a hairline).
    vz.copy(CAMERA_DIR).applyQuaternion(qChestInv.copy(qChest).invert());
    vx.crossVectors(vy, vz);
    if (vx.lengthSq() < 1e-6) vx.set(0, 0, 1);
    vx.normalize();
    vz.crossVectors(vx, vy).normalize();
    m4.makeBasis(vx, vy, vz);
    qDir.setFromRotationMatrix(m4);
    qDir.premultiply(qChest);
    // Solve the fist on the grip: the canted grip axis on the blade, the hand's
    // long axis as near the forearm as it can be.
    R.fore.getWorldQuaternion(qFore);
    gd.copy(vy).applyQuaternion(qChest);
    gf.set(0, 1, 0).applyQuaternion(qFore);
    gw.copy(gf).addScaledVector(gd, -gf.dot(gd));
    if (gw.lengthSq() > 0.0025) gripW2.copy(gw.normalize());
    gw.crossVectors(gd, gripW2);
    m4.makeBasis(gd, gripW2, gw);
    qHand.setFromRotationMatrix(m4).multiply(qGripInv);
    R.hand.quaternion.copy(qFore).invert().multiply(qHand);
    qHand.invert();
    swordPivot.quaternion.copy(qHand).multiply(qDir);
  }
  const qFore = new THREE.Quaternion();
  const gd = new THREE.Vector3();
  const gf = new THREE.Vector3();
  const gw = new THREE.Vector3();
  const gripW2 = new THREE.Vector3(0, 1, 0);
  // Grip frame in the hand: blade direction toward fingers and thumb (45 degrees).
  const qGripInv = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, -Math.SQRT1_2, Math.SQRT1_2), new THREE.Vector3(0, Math.SQRT1_2, Math.SQRT1_2), new THREE.Vector3(-1, 0, 0))).invert();

  const DOWN = new THREE.Vector3(0, -1, 0);
  const qBraid = new THREE.Quaternion();
  const qRoot = new THREE.Quaternion();
  const braidTmp = new THREE.Vector3();
  function updateBraid(dt, v, localVel) {
    root.getWorldQuaternion(qRoot);
    for (let k = 0; k < braid.length; k++) {
      // Target direction in root space: the painted rest pose, streaming back
      // when running and swaying with sideways motion; draped when dead.
      const target = braidTmp.copy(braidRest[k]);
      if (deadT >= 0.5) target.set(-0.2, -0.1, -1);
      target.z -= v.braidBack * (0.25 + 0.12 * k) + clamp(localVel.z * 0.04, -0.3, 0.3);
      target.x -= clamp(localVel.x * 0.05, -0.3, 0.3) * (0.4 + 0.15 * k);
      target.y += 0.02 * Math.sin(clock * 1.7 + k);
      target.normalize();
      const lag = 1 + k * 0.6;
      braidState[k].lerp(target, 1 - Math.exp(-dt * 10 / lag)).normalize();
      braid[k].parent.getWorldQuaternion(qBraid);
      const local = braidTmp.copy(braidState[k]).applyQuaternion(qRoot).applyQuaternion(qBraid.invert());
      braid[k].quaternion.setFromUnitVectors(DOWN, local.normalize());
      braid[k].updateMatrixWorld(true);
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
    L.show(leftHand);
    R.show(swordPivot.userData.attached ? 'fist' : 'slack');
    apply(ch.value);
    orientSword(ch.value);
    updateBraid(dt, ch.value, localVel);

    // Shading state: phase lift, flash, accent glow.
    flash = Math.max(0, flash - dt / 0.3);
    if (player.action === 'hurt' && player.actionT < 0.1) flash = Math.max(flash, 0.35 * (1 - player.actionT / 0.1));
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
      sword.localToWorld(baseOut.set(0, 0.198, 0));
      sword.localToWorld(tipOut.set(0, 1.228, 0));
    },
    hurtFlash() { flash = 0.35; },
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

// --- face, bust and corset construction (see review/knight-face-bust spec) ---

const gauss = (v, c, sg) => Math.exp(-(((v - c) / sg) ** 2));
function interp(x, xs, ys) {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return lerp(ys[i - 1], ys[i], (x - xs[i - 1]) / (xs[i] - xs[i - 1]));
  return ys[ys.length - 1];
}
const TORSO = [[1.235, 0.115, 0.1], [1.28, 0.16, 0.118], [1.34, 0.18, 0.126], [1.4, 0.184, 0.127], [1.47, 0.178, 0.123],
  [1.52, 0.17, 0.119], [1.56, 0.14, 0.102], [1.62, 0.108, 0.083], [1.66, 0.098, 0.077], [1.7, 0.105, 0.082],
  [1.75, 0.122, 0.088], [1.8, 0.14, 0.095], [1.86, 0.156, 0.1],
  [1.92, 0.158, 0.098], [1.96, 0.15, 0.092], [2.0, 0.105, 0.075], [2.03, 0.062, 0.058], [2.045, 0.05, 0.052]];
const TY = TORSO.map(r => r[0]); const TRX = TORSO.map(r => r[1]); const TRZ = TORSO.map(r => r[2]);
const colorOf = new Map();
const C = hex => { if (!colorOf.has(hex)) colorOf.set(hex, new THREE.Color(hex)); return colorOf.get(hex); };

function torsoBase(a, y) {
  const rx = interp(y, TY, TRX);
  const rz = interp(y, TY, TRZ);
  return [rx * Math.sin(a), y, rz * Math.cos(a) + 0.01 * gauss(y, 1.66, 0.08)];
}

// Two push-up mounds: steep lower rim, long upper slope, overlapping in a cleft.
function bustHeight(x, y) {
  let best = 0; let side = 1;
  for (const sd of [1, -1]) {
    const u = (x - sd * 0.062) / 0.094;
    const v = (y - 1.872) / (y > 1.872 ? 0.108 : 0.076);
    const d = Math.sqrt(u * u + v * v) + 1e-9;
    const q = clamp(1 - d, 0, 1);
    const e = 0.6 + 0.6 * (0.5 + 0.5 * v / d);
    const h = 0.084 * Math.sin(q * Math.PI / 2) ** e;
    if (h > best) { best = h; side = sd; }
  }
  return [best, side];
}

function torsoPoint(a, y) {
  const p = torsoBase(a, y);
  const front = smoothstep(0, 0.35, Math.cos(a));
  const [h, sd] = bustHeight(p[0], p[1]);
  const dl = Math.hypot(sd * 0.16, 0.12, 1);
  p[0] += (sd * 0.16 / dl) * h * front;
  p[1] += (0.12 / dl) * h * front;
  p[2] += (1 / dl) * h * front;
  const ax = Math.abs(p[0]);
  const cb = 0.004 * gauss(p[1], 1.998 - 0.07 * ax, 0.008) * smoothstep(0.02, 0.05, ax) * smoothstep(0.16, 0.12, ax) * front;
  p[2] += cb - 0.004 * gauss(p[0], 0, 0.014) * gauss(p[1], 2.0, 0.012) * front;
  // Flesh pressed up over the cup edge: a soft roll just above the neckline.
  p[2] += 0.005 * gauss(p[1] - neckline(p[0]), 0.016, 0.014) * smoothstep(0.15, 0.11, ax) * front;
  return p;
}

function torsoNormal(a, y) {
  const e = 1e-3;
  const p = torsoPoint(a, y);
  const pa = torsoPoint(a + e, y);
  const py = torsoPoint(a, y + e);
  const da = [pa[0] - p[0], pa[1] - p[1], pa[2] - p[2]];
  const dy = [py[0] - p[0], py[1] - p[1], py[2] - p[2]];
  const n = [da[1] * dy[2] - da[2] * dy[1], da[2] * dy[0] - da[0] * dy[2], da[0] * dy[1] - da[1] * dy[0]];
  const l = Math.hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}

const neckline = x => interp(Math.abs(x), [0, 0.03, 0.075, 0.125, 0.15, 0.2], [1.795, 1.836, 1.876, 1.918, 1.945, 1.945]);
function corsetTop(a) {
  const front = neckline(torsoBase(a, 1.86)[0]);
  const k = smoothstep(0.15, -0.35, Math.cos(a));
  return front * (1 - k) + (1.9 - 0.1 * smoothstep(-0.35, -0.9, Math.cos(a))) * k;
}
const corsetBottom = a => 1.52 - 0.022 * gauss(a, 0, 0.35) - 0.012 * gauss(Math.abs(a), Math.PI, 0.35);
const packed = (n, k) => Array.from({ length: n }, (_, i) => { const u = -1 + (2 * i) / (n - 1); return Math.PI * Math.sign(u) * Math.abs(u) ** k; });

// Indexed grid over P[i][j] (i around, j up) with smooth normals and vertex colours.
function gridGeometry(P, colorFn) {
  const n = P.length; const m = P[0].length;
  const pos = []; const col = []; const idx = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      const q = P[i][j];
      pos.push(q[0], q[1], q[2]);
      const c = colorFn(q, i, j);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < m - 1; j++) {
      const a = i * m + j; const b = (i + 1) * m + j; const c = (i + 1) * m + j + 1; const d = i * m + j + 1;
      idx.push(a, b, c, a, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Non-indexed triangle soup with per-triangle colour, oriented toward a hint.
function soup() {
  const pos = []; const col = [];
  return {
    tri(a, b, c, hex, hint = [0, 0, 1]) {
      const ux = b[0] - a[0]; const uy = b[1] - a[1]; const uz = b[2] - a[2];
      const vx = c[0] - a[0]; const vy = c[1] - a[1]; const vz = c[2] - a[2];
      const nx = uy * vz - uz * vy; const ny = uz * vx - ux * vz; const nz = ux * vy - uy * vx;
      if (nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) [b, c] = [c, b];
      pos.push(...a, ...b, ...c);
      const k = C(hex);
      for (let t = 0; t < 3; t++) col.push(k.r, k.g, k.b);
    },
    quad(a, b, c, d, hex, hint) { this.tri(a, b, c, hex, hint); this.tri(a, c, d, hex, hint); },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.computeVertexNormals();
      return g;
    },
  };
}

// Flat strip along a polyline lying on a surface (normals per point).
function ribbon(acc, pts, normals, width, lift, hex, taper = [1, 1]) {
  const L = []; const R = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]; const n = normals[i];
    const a = pts[Math.max(0, i - 1)]; const b = pts[Math.min(pts.length - 1, i + 1)];
    const t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    let sd = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
    const sl = Math.hypot(...sd) || 1;
    sd = sd.map(v => v / sl);
    const w = (width / 2) * lerp(taper[0], taper[1], i / Math.max(1, pts.length - 1));
    const c = [p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift];
    L.push([c[0] - sd[0] * w, c[1] - sd[1] * w, c[2] - sd[2] * w]);
    R.push([c[0] + sd[0] * w, c[1] + sd[1] * w, c[2] + sd[2] * w]);
  }
  for (let i = 0; i < pts.length - 1; i++) acc.quad(L[i], R[i], R[i + 1], L[i + 1], hex, normals[i]);
}

// Tube through points; `flat` scales the two cross-section axes (side axis
// from the tangent and +Z, as in the target build). Round when flat = [1, 1].
function tubeGeometry(points, radii, flatK, hex, sides = 8) {
  const pos = []; const col = []; const idx = [];
  const k = C(hex);
  const P = points.map(q => new THREE.Vector3(...q));
  const Z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < P.length; i++) {
    const T = P[Math.min(P.length - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize();
    let S = new THREE.Vector3().crossVectors(T, Z);
    if (S.lengthSq() < 1e-6) S = new THREE.Vector3(1, 0, 0);
    S.normalize();
    const U = new THREE.Vector3().crossVectors(S, T).normalize();
    const r = Array.isArray(radii) ? radii[i] : radii;
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * TAU;
      const v = P[i].clone().addScaledVector(S, Math.cos(a) * r * flatK[0]).addScaledVector(U, Math.sin(a) * r * flatK[1]);
      pos.push(v.x, v.y, v.z);
      col.push(k.r, k.g, k.b);
    }
  }
  for (let i = 0; i < P.length - 1; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j; const b = i * sides + ((j + 1) % sides);
      const c = (i + 1) * sides + j; const d = (i + 1) * sides + ((j + 1) % sides);
      idx.push(a, b, c, b, d, c);
    }
  }
  for (const [ring, ctr, flip] of [[0, P[0], true], [P.length - 1, P[P.length - 1], false]]) {
    const ci = pos.length / 3;
    pos.push(ctr.x, ctr.y, ctr.z);
    col.push(k.r, k.g, k.b);
    for (let j = 0; j < sides; j++) {
      const a = ring * sides + j; const b = ring * sides + ((j + 1) % sides);
      if (flip) idx.push(ci, b, a); else idx.push(ci, a, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const n0 = new THREE.Vector3().fromBufferAttribute(g.attributes.normal, 0);
  const v0 = new THREE.Vector3().fromBufferAttribute(g.attributes.position, 0).sub(P[0]);
  if (n0.dot(v0) < 0) {
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  return g;
}
const hairTube = (pts, radii, flatK, hex) => tubeGeometry(pts, radii, flatK, hex, 8);

// --- torso skin ---------------------------------------------------------------
const SKIN_COLS = packed(49, 1.5);
function torsoSkin() {
  const P = SKIN_COLS.map(a => Array.from({ length: 27 }, (_, j) => torsoPoint(a, 1.74 + (0.305 * j) / 26)));
  return gridGeometry(P, ([x, y]) => {
    const ax = Math.abs(x);
    if (y > 1.79 && y < 1.945) {
      const fade = clamp((1.945 - y) / 0.05, 0, 1);
      if (ax < 0.011 * fade) return C(SKIN_DEEP);
      if (ax < 0.03 * fade) return C(SKIN_SHADE);
    }
    if (y > 2.012 && ax < 0.07) return C(SKIN_SHADE);
    return C(SKIN);
  });
}

function cleftLine() {
  const acc = soup();
  const pts = []; const nrm = [];
  for (let k = 0; k < 14; k++) {
    const y = 1.808 + (0.12 * k) / 13;
    pts.push(torsoPoint(0, y));
    nrm.push([0, 0, 1]);
  }
  ribbon(acc, pts, nrm, 0.0045, 0.0015, LINE, [1, 0.15]);
  return acc.geometry();
}

// --- corset -------------------------------------------------------------------
function onCorset(a, y, lift = 0) {
  const p = torsoPoint(a, y);
  const n = torsoNormal(a, y);
  // Offset 0.006, biting in to 0.002 over the top 15% so the edge presses the flesh.
  const bot = corsetBottom(a);
  const t = clamp((y - bot) / (corsetTop(a) - bot), 0, 1);
  const d = 0.006 - 0.004 * smoothstep(0.85, 1, t) + lift;
  return [[p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d], n];
}

function corsetShell() {
  const P = SKIN_COLS.map(a => {
    const bot = corsetBottom(a); const top = corsetTop(a);
    return Array.from({ length: 30 }, (_, j) => onCorset(a, bot + ((top - bot) * j) / 29)[0]);
  });
  return gridGeometry(P, ([x, y]) => {
    const ax = Math.abs(x);
    if (((ax - 0.082) / 0.022) ** 2 + ((y - 1.858) / 0.012) ** 2 < 1) return C(CORSET_HI);
    if (y > 1.755 && y < 1.806 && ax > 0.015 && ax < 0.135) return C(CORSET_DARK);
    if (y > 1.645 && y < 1.675) return C(CORSET_DARK);
    return C(CORSET);
  });
}

function corsetTrims() {
  const acc = soup();
  // Boning: gold busk and princess seams, dark lines elsewhere.
  for (const deg of [0, 24, -24, 52, -52, 90, -90, 128, -128]) {
    const sa = deg * D2R;
    const n = 22;
    const pts = []; const nrm = [];
    const princess = Math.abs(Math.abs(deg) - 24) < 1;
    const aEnd = princess ? Math.sign(sa) * 26 * D2R : sa;
    const b0 = corsetBottom(sa);
    const t0 = deg === 0 ? 1.775 : corsetTop(aEnd);
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1);
      const a = princess ? Math.sign(sa) * (24 + 2 * smoothstep(0.45, 0.8, t)) * D2R : sa;
      const [p, nn] = onCorset(a, b0 + (t0 - b0) * t);
      pts.push(p); nrm.push(nn);
    }
    const gold = Math.abs(deg) < 30;
    ribbon(acc, pts, nrm, deg === 0 ? 0.009 : gold ? 0.006 : 0.004, 0.0025, gold ? GOLD : CORSET_DARK);
  }
  // Busk clasps.
  for (const y of [1.53, 1.59, 1.65, 1.71]) {
    const pts = []; const nrm = [];
    for (let k = 0; k < 5; k++) { const [p, nn] = onCorset(-0.09 + (0.18 * k) / 4, y); pts.push(p); nrm.push(nn); }
    ribbon(acc, pts, nrm, 0.008, 0.004, GOLD);
  }
  // Sternum dart bridging the cups at the bottom of the V.
  const [d0] = onCorset(0, 1.835, 0.012); const [d1] = onCorset(0, 1.745, 0.004);
  const [dl] = onCorset(0.24, 1.812, 0.01); const [dr] = onCorset(-0.24, 1.812, 0.01);
  const [mid] = onCorset(0, 1.805, 0.022);
  acc.tri(d0, dl, mid, GOLD); acc.tri(dl, d1, mid, GOLD); acc.tri(d1, dr, mid, GOLD); acc.tri(dr, d0, mid, GOLD);
  // Halter straps from the cups to the collar.
  for (const sd of [1, -1]) {
    const raw = [[sd * 0.15, 1.945], [sd * 0.128, 1.985], [sd * 0.09, 2.02], [sd * 0.058, 2.043]];
    const pts = []; const nrm = [];
    for (const [x, y] of raw) {
      const a = Math.asin(clamp(x / interp(y, TY, TRX), -1, 1));
      const [p, nn] = onCorset(a, y);
      pts.push(p); nrm.push(nn);
    }
    ribbon(acc, pts, nrm, 0.042, 0, GOLD);
    ribbon(acc, pts, nrm, 0.034, 0.0015, CORSET);
  }
  const out = [acc.geometry()];
  // Gold piping along the top edge and the hem.
  for (const [edge, r] of [[corsetTop, 0.006], [corsetBottom, 0.005]]) {
    const pts = SKIN_COLS.map(a => { const [p, nn] = onCorset(a, edge(a)); return [p[0] + nn[0] * 0.001, p[1] + nn[1] * 0.001, p[2] + nn[2] * 0.001]; });
    out.push(tubeGeometry(pts, r, [1, 1], GOLD, 6));
  }
  return out;
}

function neckGeometry() {
  const g = new THREE.CylinderGeometry(0.047, 0.052, 0.12, 12, 12);
  g.translate(0, 2.09, -0.002);
  const p = g.attributes.position;
  const col = [];
  for (let i = 0; i < p.count; i++) { const c = C(p.getY(i) > 2.085 ? SKIN_SHADE : SKIN); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

// Open standing collar: radius 0.060 to 0.074, open across the front 68 degrees, top fifth gold.
function collarParts() {
  const arc = (TAU * 292) / 360;
  const start = (34 * Math.PI) / 180;
  const body = new THREE.LatheGeometry([new THREE.Vector2(0.054, 2.035), new THREE.Vector2(0.06, 2.035), new THREE.Vector2(0.0712, 2.095), new THREE.Vector2(0.0652, 2.095)], 20, start, arc);
  const band = new THREE.LatheGeometry([new THREE.Vector2(0.0652, 2.095), new THREE.Vector2(0.0712, 2.095), new THREE.Vector2(0.074, 2.11), new THREE.Vector2(0.068, 2.11)], 20, start, arc);
  for (const g of [body, band]) { g.translate(0, 0, -0.004); g.computeVertexNormals(); }
  return [[body, CORSET], [band, GOLD]];
}

// --- lower body: brief, bare thighs, boots, loincloth (see review/knight-costume spec) ---
const LOIN_L1 = 0.7;
const LOIN_L2 = 0.17;
const LEG_COLS = Array.from({ length: 29 }, (_, i) => -Math.PI + (TAU * i) / 28);
const columns = T => T[0].map((_, k) => T.map(r => r[k]));
// y, centre z, outer, inner, front, back half-extents (ascending y).
const THIGH_C = columns([[0.74, 0.004, 0.046, 0.045, 0.053, 0.049], [0.76, 0.005, 0.052, 0.05, 0.06, 0.054], [0.8, 0.007, 0.056, 0.054, 0.067, 0.058],
  [0.86, 0.005, 0.06, 0.059, 0.071, 0.064], [0.94, 0.006, 0.068, 0.062, 0.083, 0.074], [1.05, 0.006, 0.076, 0.07, 0.095, 0.086],
  [1.16, 0.004, 0.083, 0.078, 0.103, 0.098], [1.24, 0.001, 0.086, 0.083, 0.105, 0.106], [1.3, -0.003, 0.085, 0.083, 0.101, 0.108],
  [1.36, -0.006, 0.082, 0.08, 0.094, 0.104]]);
// y, centre z, half-width, front, back.
const BOOT_C = columns([[0.21, -0.008, 0.038, 0.047, 0.044], [0.28, -0.008, 0.036, 0.04, 0.042], [0.38, -0.007, 0.042, 0.044, 0.05],
  [0.5, -0.007, 0.051, 0.05, 0.064], [0.62, -0.006, 0.058, 0.056, 0.074], [0.72, -0.001, 0.057, 0.061, 0.064],
  [0.8, 0.004, 0.06, 0.068, 0.06], [0.88, 0.005, 0.063, 0.071, 0.06]]);
// z from the ankle, half-width, sole y, top y.
const FOOT = [[-0.05, 0.024, 0.07, 0.2], [-0.02, 0.033, 0.066, 0.215], [0.03, 0.037, 0.046, 0.17], [0.08, 0.038, 0.022, 0.098],
  [0.125, 0.035, 0.008, 0.056], [0.17, 0.023, 0.004, 0.036], [0.212, 0.005, 0.004, 0.016]];
const legX = y => interp(y, [0.21, 0.78, 1.36], [0.095, 0.095, 0.09]);
const bootTop = a => { const ca = Math.cos(a); return 0.8 + 0.04 * Math.max(0, ca) ** 2 - 0.07 * Math.max(0, -ca) ** 1.5; };

// Leg cross-section with separate outer/inner and front/back extents (a = 0 front).
function legSection(Tc, y, a, side, x0, grow = 0) {
  const at = k => interp(y, Tc[0], Tc[k]);
  const six = Tc.length === 6;
  const out = at(2) + grow; const inn = at(six ? 3 : 2) + grow;
  const fr = at(six ? 4 : 3) + grow; const bk = at(six ? 5 : 4) + grow;
  const sa = Math.sin(a); const ca = Math.cos(a);
  return [side * (x0 + (sa > 0 ? out : inn) * sa), y, at(1) + (ca > 0 ? fr : bk) * ca];
}

// Average the normals of a closed grid's first and last columns (the back seam).
function weldSeam(g, n, m) {
  const nrm = g.attributes.normal;
  for (let j = 0; j < m; j++) {
    const a = j; const b = (n - 1) * m + j;
    const x = nrm.getX(a) + nrm.getX(b); const y = nrm.getY(a) + nrm.getY(b); const z = nrm.getZ(a) + nrm.getZ(b);
    const l = Math.hypot(x, y, z) || 1;
    nrm.setXYZ(a, x / l, y / l, z / l);
    nrm.setXYZ(b, x / l, y / l, z / l);
  }
}

// Grid around a leg, rows ascending in y; columns run so normals face out on either side.
function legGrid(side, rows, pt, colorFn, around = LEG_COLS) {
  const cols = side > 0 ? around : [...around].reverse();
  const P = cols.map(a => Array.from({ length: rows }, (_, j) => pt(a, j)));
  const g = gridGeometry(P, colorFn);
  weldSeam(g, P.length, rows);
  return g;
}

function briefParts() {
  const legLine = a => 1.235 + 0.125 * Math.abs(Math.sin(a)) ** 1.2;
  const cols = Array.from({ length: 49 }, (_, i) => -Math.PI + (TAU * i) / 48);
  const P = cols.map(a => { const yb = legLine(a); return Array.from({ length: 14 }, (_, j) => torsoBase(a, yb + ((1.53 - yb) * j) / 13)); });
  const g = gridGeometry(P, () => C(CORSET));
  weldSeam(g, cols.length, 14);
  const pipe = tubeGeometry(cols.map(a => torsoBase(a, legLine(a))), 0.005, [1, 1], GOLD, 6);
  return [[g, undefined], [pipe, undefined], [sphere(1, [0, 1.245, 0], [0.085, 0.03, 0.1], 12, 6), CORSET]];
}

function thighPoint(a, y, side, grow = 0) {
  const p = legSection(THIGH_C, y, a, side, legX(y), grow);
  p[2] += 0.008 * gauss(y, 0.79, 0.035) * smoothstep(0.3, 0.9, Math.cos(a));
  p[0] -= side * 0.005 * gauss(y, 0.86, 0.04) * smoothstep(0.2, 0.8, -Math.sin(a));
  return p;
}

function thighGeometry(side) {
  // Row 0 closes the end inside the boot.
  return legGrid(side, 21, (a, j) => (j === 0 ? [side * 0.095, 0.735, 0.004] : thighPoint(a, 0.74 + (0.62 * (j - 1)) / 19, side)),
    ([x, y]) => (side * x < 0.045 && y > 0.8 && y < 1.22 ? C(SKIN_SHADE) : C(SKIN)));
}

// Garter on her right thigh: dark band with gold edges, as raised strips.
function garterStrips(side) {
  if (side > 0) return [];
  return [[1.058, 1.066, GOLD, 0.003], [1.066, 1.094, CORSET_DARK, 0.002], [1.094, 1.102, GOLD, 0.003]]
    .map(([y0, y1, hex, grow]) => legGrid(side, 2, (a, j) => thighPoint(a, j ? y1 : y0, side, grow), () => C(hex)));
}

function kneeguardParts(side) {
  const x0 = side * 0.095;
  const M = [x0, 0.82, 0.1];
  const base = [[x0, 0.935, 0.07], [x0 - 0.054, 0.815, 0.058], [x0, 0.7, 0.066], [x0 + 0.054, 0.815, 0.058]];
  const diamond = (pts, apex, hex) => {
    const acc = soup();
    for (let k = 0; k < 4; k++) {
      const p = pts[k]; const q = pts[(k + 1) % 4];
      acc.tri(p, q, apex, hex, [(p[0] + q[0]) / 2 - x0, (p[1] + q[1]) / 2 - 0.82, 0.05]);
    }
    acc.quad(pts[0], pts[3], pts[2], pts[1], hex, [0, 0, -1]);
    return acc.geometry();
  };
  const back = base.map(p => [M[0] + (p[0] - M[0]) * 1.2, M[1] + (p[1] - M[1]) * 1.2, M[2] + (p[2] - M[2]) * 1.2 - 0.008]);
  return [part(diamond(back, [M[0], M[1], M[2] - 0.006], GOLD), undefined), part(diamond(base, M, PLATE), undefined)];
}

// t: 0 at the top edge, 1 at y 0.21; t = 2 is a slightly narrower row at 0.14
// that closes the ankle front against the foot.
function bootPoint(a, t, side, grow = 0) {
  if (t > 1) return legSection(BOOT_C, 0.14, a, side, 0.095, grow - 0.006);
  const p = legSection(BOOT_C, lerp(bootTop(a), 0.21, t), a, side, 0.095, grow);
  const flare = 0.005 * smoothstep(0.06, 0, t);
  const dx = p[0] - side * 0.095; const dz = p[2]; const l = Math.hypot(dx, dz) || 1;
  p[0] += (dx / l) * flare; p[2] += (dz / l) * flare;
  return p;
}
const bootShaft = side => legGrid(side, 19, (a, j) => bootPoint(a, j === 0 ? 2 : 1 - (j - 1) / 17, side), () => C(BOOT));
const bootPiping = side => tubeGeometry(LEG_COLS.map(a => bootPoint(a, 0, side, 0.001)), 0.006, [1, 1], GOLD, 6);
const bootAnkleBand = side => legGrid(side, 2, (a, j) => legSection(BOOT_C, j ? 0.285 : 0.262, a, side, 0.095, 0.0015), () => C(GOLD));

function footParts(side, A) {
  const x0 = A[0];
  const ring = ([z, w, sole, top], b) => [x0 + w * Math.cos(b), sole + (top - sole) * Math.sin(b), A[2] + z];
  const bs = Array.from({ length: 11 }, (_, i) => (Math.PI * i) / 10);
  const P = bs.map(b => FOOT.map(r => ring(r, b)));
  const upper = gridGeometry(P, () => C(BOOT));
  const acc = soup();
  const Rt = FOOT.map(r => ring(r, 0)); const Lt = FOOT.map(r => ring(r, Math.PI));
  for (let k = 0; k < FOOT.length - 1; k++) acc.quad(Rt[k], Rt[k + 1], Lt[k + 1], Lt[k], BOOT, [0, -1, 0]);
  for (const [k, hz] of [[0, -1], [FOOT.length - 1, 1]]) {
    const ctr = [x0, (FOOT[k][2] + FOOT[k][3]) / 2, A[2] + FOOT[k][0]];
    for (let i = 0; i < bs.length - 1; i++) acc.tri(ctr, P[i][k], P[i + 1][k], BOOT, [0, 0, hz]);
    acc.tri(ctr, Lt[k], Rt[k], BOOT, [0, 0, hz]);
  }
  // Heel block, 0.067 high.
  const hz = A[2];
  const hp = [[x0 - 0.018, 0.068, hz - 0.052], [x0 + 0.018, 0.068, hz - 0.052], [x0 + 0.02, 0.066, hz - 0.012], [x0 - 0.02, 0.066, hz - 0.012],
    [x0 - 0.012, 0, hz - 0.048], [x0 + 0.012, 0, hz - 0.048], [x0 + 0.012, 0, hz - 0.026], [x0 - 0.012, 0, hz - 0.026]];
  const hc = [x0, 0.034, hz - 0.035];
  const heel = soup();
  for (const q of [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [0, 1, 2, 3], [4, 5, 6, 7]]) {
    const pts = q.map(i => hp[i]);
    const mid = [0, 1, 2].map(c => pts.reduce((s, p) => s + p[c], 0) / 4);
    heel.quad(...pts, BOOT_DARK, [mid[0] - hc[0], mid[1] - hc[1], mid[2] - hc[2]]);
  }
  return [part(upper, undefined), part(acc.geometry(), undefined), part(heel.geometry(), undefined)];
}

// One loincloth leaf from s0 to s1 along its length: robe outside with fold
// bands and a gold border, lining inside; the upper leaf carries the diamond.
function loinGeometry(s0, s1) {
  const total = LOIN_L1 + LOIN_L2;
  const width = f => interp(f, [0, 0.55, 0.82, 1], [0.15, 0.19, 0.17, 0]);
  const surf = (x, s, lift = 0) => [x, 1.462 - s, 0.138 - 1.2 * x * x + 0.012 * Math.sin((s / total) * 7) + lift];
  const normalAt = (x, s, sign) => {
    const n = new THREE.Vector3(2.4 * x, (0.084 / total) * Math.cos((s / total) * 7), 1).normalize().multiplyScalar(sign);
    return [n.x, n.y, n.z];
  };
  const us = s => {
    const ub = Math.max(0.56, 1 - 0.028 / Math.max(1e-3, width(s / total)));
    return [-1, -ub, -0.5, -0.35, -0.17, 0, 0.17, 0.35, 0.5, ub, 1];
  };
  const pos = []; const col = []; const nrm = [];
  const push = (p, n, c) => { pos.push(...p); nrm.push(...n); col.push(c.r, c.g, c.b); };
  const rows = 14;
  for (let r = 0; r < rows - 1; r++) {
    const sa = lerp(s0, s1, r / (rows - 1)); const sb = lerp(s0, s1, (r + 1) / (rows - 1));
    const ua = us(sa); const ub = us(sb);
    const wa = width(sa / total) / 2; const wb = width(sb / total) / 2;
    for (let c = 0; c < ua.length - 1; c++) {
      const a = surf(ua[c] * wa, sa); const b = surf(ua[c + 1] * wa, sa);
      const cc = surf(ub[c + 1] * wb, sb); const d = surf(ub[c] * wb, sb);
      const outer = c === 0 || c === ua.length - 2 ? C(GOLD) : (c === 2 || c === 7) && sa / total > 0.1 ? C(ROBE_DARK) : C(ROBE);
      for (const p of [a, d, cc, a, cc, b]) push(p, normalAt(p[0], 1.462 - p[1], 1), outer);
      for (const p of [a, cc, d, a, b, cc]) push([p[0], p[1], p[2] - 0.008], normalAt(p[0], 1.462 - p[1], -1), C(LINING));
    }
  }
  if (s0 === 0) {
    // Gold diamond outline at f 0.60, half-extents 0.028 x 0.05.
    const sc = 0.6 * total;
    const dia = k => [[0, -0.05], [-0.028, 0], [0, 0.05], [0.028, 0]].map(([x, ds]) => surf(x * k, sc + ds * k, 0.002));
    const o = dia(1); const i = dia(0.55);
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      for (const p of [o[k], o[k2], i[k2], o[k], i[k2], i[k]]) push(p, normalAt(p[0], 1.462 - p[1], 1), C(GOLD));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

// --- arms and hands (see review/knight-arms spec) ---------------------------------
const ARM_COLS = Array.from({ length: 25 }, (_, i) => -Math.PI + (TAU * i) / 24);
// y, centre x, centre z, outer, inner, front, back (ascending y; left arm, x mirrored for the right).
const UPPER_C = columns([[1.59, 0.232, -0.01, 0.037, 0.037, 0.039, 0.042], [1.62, 0.229, -0.009, 0.038, 0.037, 0.041, 0.043],
  [1.66, 0.226, -0.008, 0.04, 0.038, 0.045, 0.043], [1.72, 0.221, -0.005, 0.043, 0.041, 0.052, 0.047],
  [1.78, 0.215, -0.003, 0.046, 0.043, 0.055, 0.051], [1.83, 0.211, -0.002, 0.05, 0.044, 0.052, 0.053],
  [1.88, 0.207, -0.001, 0.059, 0.046, 0.055, 0.054], [1.93, 0.203, 0, 0.062, 0.048, 0.058, 0.055],
  [1.972, 0.2, 0, 0.054, 0.045, 0.053, 0.051], [1.998, 0.198, 0, 0.037, 0.034, 0.038, 0.038], [2.01, 0.197, 0, 0.01, 0.01, 0.01, 0.01]]);
const FORE_C = columns([[1.275, 0.2425, 0, 0.026, 0.025, 0.032, 0.03], [1.305, 0.2415, -0.001, 0.027, 0.026, 0.033, 0.031],
  [1.35, 0.24, -0.002, 0.031, 0.03, 0.037, 0.034], [1.41, 0.238, -0.004, 0.037, 0.035, 0.042, 0.038],
  [1.47, 0.236, -0.006, 0.043, 0.039, 0.046, 0.042], [1.52, 0.2345, -0.008, 0.045, 0.041, 0.048, 0.044],
  [1.56, 0.233, -0.009, 0.042, 0.039, 0.044, 0.043], [1.59, 0.232, -0.01, 0.037, 0.037, 0.039, 0.042]]);
const UPPER_YS = [...Array.from({ length: 19 }, (_, j) => 1.59 + (0.36 * j) / 18), 1.972, 1.986, 1.998, 2.004, 2.01];

// Arm cross-section; `grow` offsets every extent outward, so shells stay outside on both arms.
function armSection(Tc, y, a, side, grow = 0) {
  const at = k => interp(y, Tc[0], Tc[k]);
  const sa = Math.sin(a); const ca = Math.cos(a);
  return [side * (at(1) + ((sa > 0 ? at(3) : at(4)) + grow) * sa), y, at(2) + ((ca > 0 ? at(5) : at(6)) + grow) * ca];
}
const armGrid = (side, rows, pt, colorFn) => legGrid(side, rows, pt, colorFn, ARM_COLS);

function upperArmGeometry(side) {
  const n = UPPER_YS.length;
  return armGrid(side, n + 1, (a, j) => {
    if (j === n) return [side * 0.197, 2.013, 0];
    const y = UPPER_YS[j];
    const p = armSection(UPPER_C, y, a, side);
    p[2] -= 0.004 * gauss(y, 1.602, 0.022) * smoothstep(0.2, 0.8, -Math.cos(a));
    return p;
  }, ([x, y]) => {
    const rel = side * x - interp(y, UPPER_C[0], UPPER_C[1]);
    if (rel < -0.02 && y > 1.62 && y < 1.9) return C(SKIN_SHADE);
    const v = 1.1 * Math.abs(rel - 0.028) + (1.8 - y);
    if (v > -0.04 && v < -0.03 && y > 1.8 && y < 1.86 && rel > -0.005) return C(SKIN_SHADE);
    return C(SKIN);
  });
}

// Armband 0.05 lower than the spec's 1.732 to 1.798: the real pauldron hangs
// lower than the stand-in and hides that band from the game camera.
function armbandGeometry(side) {
  const ys = [1.682, 1.6905, 1.6915, 1.715, 1.7385, 1.7395, 1.748];
  return armGrid(side, ys.length, (a, j) => armSection(UPPER_C, ys[j], a, side, 0.004), ([, y]) => C(y < 1.691 || y > 1.739 ? GOLD : CORSET));
}

const forearmGeometry = side => armGrid(side, 7, (a, j) => armSection(FORE_C, 1.47 + (0.12 * j) / 6, a, side), () => C(SKIN));
// Sleeve top edge rises at the outer back (a = +120 on both arms) to meet the plate.
const sleeveTop = a => 1.515 + 0.04 * Math.max(0, Math.cos(a - 120 * D2R)) ** 1.5;
const sleeveGeometry = side => armGrid(side, 15, (a, j) => armSection(FORE_C, lerp(1.275, sleeveTop(a), j / 14), a, side, 0.004), () => C(GLOVE));
const sleevePiping = side => tubeGeometry(ARM_COLS.map(a => armSection(FORE_C, sleeveTop(a), a, side, 0.005)), 0.005, [1, 1], GOLD, 6);
const cuffGeometry = side => armGrid(side, 5, (a, j) => {
  const y = 1.28 + (0.042 * j) / 4;
  return armSection(FORE_C, y, a, side, 0.007 + (0.005 * (1.322 - y)) / 0.042);
}, () => C(GOLD));

// Faceted vambrace on the outer back; its top point is the elbow cop.
function vambraceParts(side) {
  const a0 = 112 * D2R;
  const n0 = [side * Math.sin(a0), 0, Math.cos(a0)]; const t0 = [side * Math.cos(a0), 0, -Math.sin(a0)];
  const onArm = (y, w, lift) => {
    const at = k => interp(Math.min(y, 1.59), FORE_C[0], FORE_C[k]);
    const r = Math.hypot(at(3) * Math.sin(a0), at(6) * Math.cos(a0));
    return [side * at(1) + n0[0] * (r + lift) + t0[0] * w, y, at(2) + n0[2] * (r + lift) + t0[2] * w];
  };
  const back = [-n0[0], 0, -n0[2]];
  const outline = [[1.668, 0], [1.575, 0.04], [1.385, 0.031], [1.305, 0], [1.385, -0.031], [1.575, -0.04]];
  const ridge = [[1.668, 0.014], [1.575, 0.026], [1.385, 0.022], [1.305, 0.012]];
  const out = [];
  for (const [scale, lift, hex] of [[1.22, 0.006, GOLD], [1, 0.014, PLATE]]) {
    const pts = outline.map(([y, w]) => onArm(w === 0 ? y : 1.48 + (y - 1.48) * (1 + (scale - 1) * 0.35), w * scale, lift));
    if (scale !== 1) { pts[0] = onArm(1.682, 0, lift); pts[3] = onArm(1.291, 0, lift); }
    const rd = ridge.map(([y, l]) => onArm(y, 0, l - (scale !== 1 ? 0.008 : 0)));
    const acc = soup();
    for (const [a, b, c] of [[rd[0], pts[1], rd[1]], [rd[1], pts[1], pts[2]], [rd[1], pts[2], rd[2]], [rd[2], pts[2], rd[3]],
      [rd[0], rd[1], pts[5]], [rd[1], pts[4], pts[5]], [rd[1], rd[2], pts[4]], [rd[2], rd[3], pts[4]]]) acc.tri(a, b, c, hex, n0);
    // Closed back so the ink hull can outline the plate.
    const ctr = onArm(1.48, 0, lift - 0.004);
    for (let k = 0; k < 6; k++) acc.tri(ctr, pts[k], pts[(k + 1) % 6], hex, back);
    out.push(part(acc.geometry(), undefined));
  }
  const s0 = onArm(1.535, 0, 0.0285); const s1 = onArm(1.405, 0, 0.0255);
  const off = (q, k) => [q[0] + t0[0] * k, q[1], q[2] + t0[2] * k];
  const strip = soup();
  strip.quad(off(s0, -0.007), off(s0, 0.007), off(s1, 0.006), off(s1, -0.006), CYAN, n0);
  out.push(part(strip.geometry(), undefined, { glow: true }));
  return out;
}

const FINGER_Z = [0.0345, 0.0135, -0.0075, -0.0285];
const FINGER_Y = [-0.094, -0.098, -0.094, -0.086];
const FINGER_L = [0.086, 0.094, 0.088, 0.07];
const HAND_POSES = {
  relaxed: { mcp: 18, pip: 28, dip: 17, spread: 2, th: [35, 15, 15] },
  open: { mcp: -6, pip: 6, dip: 4, spread: 11, th: [62, 5, 5] },
  braced: { mcp: 48, pip: 62, dip: 40, spread: 0, th: [22, 40, 35] },
  slack: { mcp: 10, pip: 18, dip: 10, spread: 4, th: [42, 8, 10] },
  fist: { mcp: [0, 20, 50, 75], pip: [30, 75, 75, 40], dip: [50, 55, 45, 45], spread: 0, th: [12, 30, 12] },
};

// One static hand pose in the hand frame (origin at the wrist, fingers along -Y,
// thumb toward +Z, palm normal (-side, 0, 0)), placed at the wrist pivot Wr.
function handParts(side, name, Wr) {
  const P = HAND_POSES[name];
  const px = -side;
  const at = q => [q[0] + Wr[0], q[1] + Wr[1], q[2] + Wr[2]];
  // Palm: a boxy tapered block; rows (y, half-thickness, half-width, centre z), descending.
  const rows = [[0.014, 0.021, 0.027, 0], [-0.02, 0.016, 0.032, 0.002], [-0.055, 0.015, 0.04, 0.003], [-0.097, 0.013, 0.042, 0.003]];
  const ry = rows.map(r => r[0]).reverse();
  const rowAt = (y, k) => interp(y, ry, rows.map(r => r[k]).reverse());
  const ys = [0.014, -0.02, -0.055, -0.068, -0.072, -0.088, -0.092, -0.097];
  const sp = v => Math.sign(v) * Math.abs(v) ** 0.6;
  const ts = Array.from({ length: 17 }, (_, i) => -Math.PI + (TAU * i) / 16);
  const Pm = ts.map(t => [...ys.map(y => at([rowAt(y, 1) * sp(Math.cos(t)), y, rowAt(y, 3) + rowAt(y, 2) * sp(Math.sin(t))])), at([0, -0.099, 0.003])]);
  const palm = gridGeometry(Pm, ([x, y]) => {
    const lx = (x - Wr[0]) * px; const ly = y - Wr[1];
    if (lx > 0.004) return C(GLOVE_DARK);
    if (ly < -0.07 && ly > -0.09) return C(GOLD);
    return C(GLOVE);
  });
  weldSeam(palm, ts.length, ys.length + 1);
  const parts = [part(palm, undefined), part(sphere(1, at([px * 0.008, -0.036, 0.034]), [0.015, 0.03, 0.016], 10, 6), GLOVE_DARK, { outline: false })];
  // Fingers: one tapered tube through the three curled segments.
  const curlK = name === 'relaxed' || name === 'slack' ? [0.85, 1, 1.08, 1.18] : [1, 1, 1, 1];
  const per = (v, i) => (Array.isArray(v) ? v[i] : v * curlK[i]);
  for (let i = 0; i < 4; i++) {
    const sg = P.spread * [1.5, 0.5, -0.5, -1.5][i] * D2R;
    let q = [px * 0.003, FINGER_Y[i], FINGER_Z[i]];
    const pts = [at(q)];
    let ang = 0;
    [0.42, 0.3, 0.28].forEach((frac, k) => {
      ang += per([P.mcp, P.pip, P.dip][k], i) * D2R;
      const len = FINGER_L[i] * frac;
      q = [q[0] + px * Math.sin(ang) * len, q[1] - Math.cos(sg) * Math.cos(ang) * len, q[2] + Math.sin(sg) * Math.cos(ang) * len];
      pts.push(at(q));
    });
    parts.push(part(tubeGeometry(pts, [0.0098, 0.009, 0.0082, 0.0074], [0.92, 1], GLOVE, 6), undefined));
  }
  // Thumb: two segments from the front edge of the palm.
  const [th, ps, bend] = P.th.map(d => d * D2R);
  const dir = (a, b) => [px * Math.sin(b), -Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a)];
  const base = [px * 0.006, -0.03, 0.036];
  const d1 = dir(th, ps); const d2 = dir(th * (name === 'fist' ? 2.6 : 0.6), ps + bend);
  const mid = base.map((v, k) => v + d1[k] * 0.044);
  const tip = mid.map((v, k) => v + d2[k] * 0.032);
  parts.push(part(tubeGeometry([at(base), at(mid), at(tip)], [0.0125, 0.0105, 0.0085], [1, 1], GLOVE, 6), undefined));
  return parts;
}

// --- head ---------------------------------------------------------------------
const jawK = y => 1 - 0.12 * smoothstep(0, 1, (2.25 - y) / 0.126);
function faceD(x, y) {
  const ax = Math.abs(x);
  let d = 0.012 * gauss(x, 0, 0.075) * gauss(y, 2.292, 0.016);
  d -= 0.016 * gauss(ax, 0.043, 0.026) * gauss(y, 2.262, 0.017);
  d += 0.01 * gauss(ax, 0.062, 0.028) * gauss(y, 2.232, 0.024);
  d -= 0.003 * gauss(ax, 0.055, 0.025) * gauss(y, 2.185, 0.022);
  d += 0.008 * gauss(x, 0, 0.048) * gauss(y, 2.186, 0.032);
  d += 0.009 * gauss(x, 0, 0.036) * gauss(y, 2.146, 0.022);
  d -= 0.005 * gauss(x, 0, 0.03) * gauss(y, 2.16, 0.008);
  d -= 0.006 * gauss(ax, 0.082, 0.02) * gauss(y, 2.3, 0.04);
  return d;
}
function faceZ(x, y) {
  const sv = 1 - (x / (jawK(y) * 0.097)) ** 2 - ((y - 2.262) / 0.138) ** 2;
  return -0.012 + 0.118 * Math.sqrt(Math.max(0, sv)) + faceD(x, y);
}
const onFace = (x, y, lift) => [x, y, faceZ(x, y) + lift];
const HEAD_COLS = packed(37, 1.3);
function headPoints() {
  return HEAD_COLS.map(a => Array.from({ length: 35 }, (_, j) => {
    const y = 2.262 - 0.138 * 0.999 + (2 * 0.138 * 0.999 * j) / 34;
    const ce = Math.sqrt(Math.max(0, 1 - ((y - 2.262) / 0.138) ** 2));
    const x = 0.097 * ce * Math.sin(a) * jawK(y);
    const z = -0.012 + 0.118 * ce * Math.cos(a) + faceD(x, y) * smoothstep(0, 0.5, Math.cos(a));
    return [x, y, z];
  }));
}

function headSurface() {
  const P = headPoints();
  const g = gridGeometry(P, ([x, y, z], i) => {
    if (Math.cos(HEAD_COLS[i]) < 0.2) return C(SKIN);
    const ax = Math.abs(x);
    if (((ax - 0.043) / 0.027) ** 2 + ((y - 2.268) / 0.014) ** 2 < 1) return C(SKIN_SHADE);
    if (ax < 0.012 && y > 2.196 && y < 2.208) return C(SKIN_SHADE);
    if (ax < 0.022 && y > 2.153 && y < 2.163) return C(SKIN_SHADE);
    if (y < 2.215 && ((ax - 0.062) / 0.015) ** 2 + ((y - 2.197) / 0.022) ** 2 < 1) return C(SKIN_SHADE);
    return C(SKIN);
  });
  // Face normals blended halfway toward the head's forward axis so the toon
  // terminator does not split the face; the baked tones carry the form.
  const nrm = g.attributes.normal;
  const m = P[0].length;
  for (let i = 0; i < P.length; i++) {
    const w = 0.5 * smoothstep(0.35, 0.75, Math.cos(HEAD_COLS[i]));
    for (let j = 0; j < m; j++) {
      const k = i * m + j;
      const ww = w * smoothstep(2.14, 2.17, P[i][j][1]) * smoothstep(2.33, 2.3, P[i][j][1]);
      const nx = nrm.getX(k) * (1 - ww); const ny = nrm.getY(k) * (1 - ww); const nz = nrm.getZ(k) * (1 - ww) + ww;
      const l = Math.hypot(nx, ny, nz) || 1;
      nrm.setXYZ(k, nx / l, ny / l, nz / l);
    }
  }
  return g;
}

function noseGeometry() {
  const acc = soup();
  const B0 = [0, 2.284, 0.104]; const B1 = [0, 2.246, 0.119]; const T = [0, 2.219, 0.139]; const Sn = [0, 2.207, 0.11];
  for (const sd of [1, -1]) {
    const f0 = [sd * 0.0035, 2.284, 0.104]; const f1 = [sd * 0.0045, 2.246, 0.119]; const ft = [sd * 0.007, 2.217, 0.135];
    const a0 = [sd * 0.011, 2.284, 0.097]; const a1 = [sd * 0.015, 2.246, 0.103]; const wg = [sd * 0.018, 2.212, 0.108];
    acc.quad(B0, f0, f1, B1, SKIN, [0, 0.2, 1]);
    acc.quad(B1, f1, ft, T, SKIN, [0, 0.4, 1]);
    acc.quad(f0, a0, a1, f1, SKIN, [sd, 0, 0.6]);
    acc.quad(f1, a1, wg, ft, SKIN, [sd, 0, 0.6]);
    acc.tri(T, ft, Sn, SKIN_DEEP, [0, -1, 0.3]);
    acc.tri(ft, wg, Sn, SKIN_DEEP, [0, -1, 0.3]);
  }
  return acc.geometry();
}

function eyeGeometry() {
  const acc = soup();
  const band = (lo, up, lift, hex) => {
    const a = lo.map(([x, y]) => onFace(x, y, lift));
    const b = up.map(([x, y]) => onFace(x, y, lift));
    for (let i = 0; i < a.length - 1; i++) acc.quad(a[i], a[i + 1], b[i + 1], b[i], hex, [0, 0, 1]);
  };
  const disc = (cx, cy, r, lift, hex) => {
    const n = 12;
    const ctr = onFace(cx, clamp(cy, 2.2556, 2.269), lift);
    for (let k = 0; k < n; k++) {
      const t0 = (k / n) * TAU; const t1 = ((k + 1) / n) * TAU;
      const p0 = onFace(cx + r * Math.cos(t0), clamp(cy + r * Math.sin(t0), 2.2556, 2.269), lift);
      const p1 = onFace(cx + r * Math.cos(t1), clamp(cy + r * Math.sin(t1), 2.2556, 2.269), lift);
      acc.tri(ctr, p0, p1, hex, [0, 0, 1]);
    }
  };
  for (const sd of [1, -1]) {
    const m = pts => pts.map(([x, y]) => [sd * x, y]);
    const lidLo = [[0.022, 2.258], [0.031, 2.2558], [0.044, 2.255], [0.056, 2.258], [0.065, 2.266]];
    const lidUp = [[0.022, 2.258], [0.03, 2.266], [0.044, 2.2695], [0.056, 2.2685], [0.065, 2.266]];
    band(m(lidLo), m(lidUp), 0.0015, SCLERA);
    disc(sd * 0.0445, 2.2628, 0.0088, 0.002, BROW);
    disc(sd * 0.0445, 2.2628, 0.0064, 0.0024, IRIS);
    disc(sd * 0.0445, 2.2628, 0.003, 0.0028, BROW);
    band(m(lidUp), m([[0.02, 2.26], [0.03, 2.2702], [0.044, 2.2745], [0.058, 2.274], [0.073, 2.2722]]), 0.0034, BROW);
    band(m([[0.015, 2.2835], [0.03, 2.2885], [0.046, 2.2915], [0.062, 2.2905], [0.077, 2.2868]]),
      m([[0.015, 2.2935], [0.03, 2.299], [0.046, 2.3005], [0.062, 2.2965], [0.077, 2.2882]]), 0.002, BROW);
  }
  return acc.geometry();
}

function lipGeometry() {
  const acc = soup();
  const pt = [[-0.027, 2.1815], [-0.016, 2.188], [-0.008, 2.1925], [0, 2.19], [0.008, 2.1925], [0.016, 2.188], [0.027, 2.1815]].map(([x, y]) => onFace(x, y, 0.002));
  const pln = [[-0.027, 2.1815], [-0.013, 2.1803], [0, 2.181], [0.013, 2.1803], [0.027, 2.1815]].map(([x, y]) => onFace(x, y, 0.0065));
  const pb = [[-0.027, 2.1815], [-0.017, 2.1715], [-0.007, 2.167], [0.007, 2.167], [0.017, 2.1715], [0.027, 2.1815]].map(([x, y]) => onFace(x, y, 0.002));
  const cu = onFace(0, 2.186, 0.005);
  for (let i = 0; i < pt.length - 1; i++) acc.tri(pt[i], pt[i + 1], cu, LIP_DARK);
  for (let i = 0; i < pln.length - 1; i++) acc.tri(pln[i], cu, pln[i + 1], LIP_DARK);
  acc.tri(pt[0], cu, pln[1], LIP_DARK); acc.tri(pt[pt.length - 1], pln[pln.length - 2], cu, LIP_DARK);
  const cl = onFace(0, 2.1745, 0.0105);
  for (let i = 0; i < pln.length - 1; i++) acc.tri(pln[i], pln[i + 1], cl, LIP);
  for (let i = 0; i < pb.length - 1; i++) acc.tri(pb[i], cl, pb[i + 1], LIP);
  const line = [[-0.03, 2.1815], [-0.013, 2.1803], [0, 2.181], [0.013, 2.1803], [0.03, 2.1815]].map(([x, y]) => onFace(x, y, 0.0072));
  ribbon(acc, line, line.map(() => [0, 0, 1]), 0.0022, 0, LINE);
  return acc.geometry();
}

const hairline = a => interp(Math.abs(a) * 180 / Math.PI, [0, 25, 50, 68, 80, 110, 180], [2.352, 2.345, 2.305, 2.262, 2.235, 2.175, 2.16]);
// Hair cap as ridged strand columns: the head grid pushed out along its
// normals, alternate columns raised further, each column one flat colour.
function hairCapGeometry() {
  const P = headPoints();
  const base = gridGeometry(P, () => C(SKIN));
  const nrm = base.attributes.normal;
  base.dispose();
  const n = P.length; const m = P[0].length;
  const centre = (n - 1) / 2;
  const H = P.map((col, i) => col.map((q, j) => {
    const k = i * m + j;
    const lift = 0.014 + 0.012 * smoothstep(2.33, 2.4, q[1]) + (i % 2 ? 0.005 : 0);
    return [q[0] + nrm.getX(k) * lift, q[1] + nrm.getY(k) * lift, q[2] + nrm.getZ(k) * lift];
  }));
  const keep = (i, j) => P[i][j][1] > hairline(HEAD_COLS[i]) - 0.004;
  const pos = []; const idx = []; const cellCol = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) pos.push(...H[i][j]);
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < m - 1; j++) {
      if (!(keep(i, j) && keep(i + 1, j) && keep(i + 1, j + 1) && keep(i, j + 1))) continue;
      const a = i * m + j; const b = (i + 1) * m + j; const c = (i + 1) * m + j + 1; const d = i * m + j + 1;
      idx.push(a, b, c, a, c, d);
      const hex = (i - centre >= -4 && i - centre <= -2) ? STREAK : i % 4 === 0 ? HAIR_DARK : HAIR;
      cellCol.push(hex, hex);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const flatG = g.toNonIndexed();
  g.dispose();
  const col = [];
  for (const hex of cellCol) { const k = C(hex); for (let t = 0; t < 3; t++) col.push(k.r, k.g, k.b); }
  flatG.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return flatG;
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
  const sections = [[0.04, 0.11], [0.5, 0.1], [0.97, 0.085], [1.17, 0.0]];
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
    for (let d = 0; d < 7; d++) parts.push(part(new THREE.BoxGeometry(0.022, 0.085, 0.003).translate(0, 0.14 + d * 0.11, z), CYAN, { glow: true }));
  }
  parts.push(part(new THREE.BoxGeometry(0.34, 0.04, 0.05).translate(0, 0.0, 0), GOLD, { flat: true }));
  parts.push(part(cone(0.025, 0.09, [0.17, 0.0, 0], [0.5, 1, 0], 4), GOLD_HI, { flat: true }));
  parts.push(part(cone(0.025, 0.09, [-0.17, 0.0, 0], [-0.5, 1, 0], 4), GOLD_HI, { flat: true }));
  parts.push(part(oct(0.032, [0, 0.0, 0.026], [1, 1.2, 0.5]), CYAN, { glow: true }));
  parts.push(part(oct(0.032, [0, 0.0, -0.026], [1, 1.2, 0.5]), CYAN, { glow: true }));
  // Origin at the grip centre: blade and guard sit 0.078 up the grip; the hilt is 0.08 shorter.
  for (const p of parts) p.geo.translate(0, 0.078, 0);
  parts.push(part(new THREE.CylinderGeometry(0.017, 0.017, 0.13, 8).translate(0, -0.007, 0), GRIP));
  parts.push(part(oct(0.035, [0, -0.092, 0], [1, 1.3, 1]), GOLD, { flat: true }));
  parts.push(part(oct(0.014, [0, -0.092, 0.03], [1, 1, 0.5]), CYAN, { glow: true }));
  return parts;
}

// Curved robe panel hanging from its pivot along -Y, outward normal +Z.
function panelGeometry(length, index = 0, w0 = 0.2, w1 = 0.47) {
  const pos = [];
  const col = [];
  const nrm = [];
  const robe = new THREE.Color(ROBE);
  const lining = new THREE.Color(LINING);
  const gold = new THREE.Color(GOLD);
  const us = [-0.5, -0.44, -0.35, -0.25, -0.15, -0.05, 0.05, 0.15, 0.25, 0.35, 0.44, 0.5];
  const fold = new THREE.Color('#6c1d32');
  const phase = [0.4, 2.1, 3.3, 5.0][index % 4];
  const fs = [0, 0.14, 0.28, 0.42, 0.56, 0.7, 0.84, 0.95, 1.0];
  // Curvature wraps the top row around the hip arc and eases flat by f = 0.5.
  const kAt = f => lerp(4.2, 1.4, smoothstep(0, 0.5, f));
  const point = (u, f) => {
    const w = lerp(w0, w1, f);
    const x = u * w;
    const pointed = 1 + 0.2 * (1 - Math.abs(u) * 2) * smoothstep(0.6, 1, f);
    const hemWave = 0.025 * Math.sin(u * 9 + index * 1.7) * smoothstep(0.8, 1, f);
    return [x, -length * f * pointed + hemWave, -kAt(f) * x * x + f * 0.02 + 0.03 * Math.sin(f * 4.7 + index)];
  };
  let k = 1.4;
  const normalAt = (x, sign) => {
    const n = new THREE.Vector3(2 * k * x, 0, 1).normalize().multiplyScalar(sign);
    return [n.x, n.y, n.z];
  };
  for (let r = 0; r < fs.length - 1; r++) {
    k = kAt(fs[r]);
    for (let cIdx = 0; cIdx < us.length - 1; cIdx++) {
      const a = point(us[cIdx], fs[r]);
      const b = point(us[cIdx + 1], fs[r]);
      const c = point(us[cIdx + 1], fs[r + 1]);
      const d = point(us[cIdx], fs[r + 1]);
      const border = cIdx === 0 || cIdx === us.length - 2 || r === fs.length - 2;
      const uc = us[cIdx] + us[cIdx + 1];
      const folded = fs[r] >= 0.18 && Math.sin(uc * 4.4 + phase) < -0.6;
      const outerColor = border ? gold : folded ? fold : robe;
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
