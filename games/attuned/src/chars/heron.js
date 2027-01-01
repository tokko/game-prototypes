// Hernshaw, built in code: a rod puppet of faceted wood and stiff painted paper (VISUAL.md 10). Every part is
// rigid on one joint; they share one mesh, so that she costs as many draw calls as the modelled characters
// and uses the same layers, springs, feet and marks. Her clips are poses on those joints, baked at loading.
import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/math.js';
import { skinnedKind } from './avatar.js';
import { axisQ, mulQ } from './flat.js';
import { makeRig, placeBone } from './rig.js';

const DEG = Math.PI / 180;
const SIDES = [['L', 1], ['R', -1]];
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Q = (x, y, z, degrees) => new THREE.Quaternion().setFromAxisAngle(V(x, y, z), degrees * DEG);
const UP = V(0, 1, 0);

// Measures in metres. Left is +x, ahead is +z.
const HIPS = V(0, 1.15, 0);
const WAIST = 1.5;
const NECK = { base: V(0, 1.96, 0.09), piece: 0.082, curve: [0.62, 0.75, 0.3, -0.4, -0.85, -0.65, 0] };
const LEG = { shin: 0.58, tarsus: 0.56 };
const ARM = { shoulder: V(0.2, 1.9, 0), pieces: [0.32, 0.32, 0.16] };
const BLADES = 18;               // per wing, from the body (0) to the tip
const PANELS = 8;
const PANEL = { length: 0.32, slant: 0.14, rx: 0.19, rz: 0.165, widths: [0.155, 0.2, 0.235, 0.26] };

// ---------------------------------------------------------------------------------------------- poses

const HANG = { e: 21, b: -7, c: -3, f: 0, a: 4, o: 0 };
const HALF = { e: 42, b: 18, c: 2, f: 8, a: 4, o: 0.5 };
const OPEN = { e: 66, b: 24, c: 6, f: 10, a: 0, o: 1 };
/**
 * `hips` place, `pitch yaw roll` of the hips, `lean twist tilt` of the body above them (degrees). `feet` are
 * x, y, z and the droop of the toes. `head` is where the head is from the base of the neck, `look` its yaw and
 * pitch. Wings: elevation of upper arm, and what forearm and hand add; sweep to the front; swing of the
 * hanging arm; 0 sleeve to 1 wing. `splay` opens the skirt, `crest` lifts the plumes.
 */
const STAND = {
  hips: [0, 1.15, 0], pitch: 0, yaw: 0, roll: 0, lean: 2, twist: 0, tilt: 0,
  feet: { L: [0.1, 0.03, 0.03, 0], R: [-0.1, 0.03, -0.03, 0] },
  head: [0, 0.4, 0.1], look: [0, 5], L: HANG, R: HANG, splay: 0, crest: 0,
};

const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
function pose(patch, from = STAND) {
  const out = { ...from };
  for (const [key, value] of Object.entries(patch)) out[key] = isPlain(value) ? pose(value, from[key]) : value;
  return out;
}
function mix(a, b, k) {
  if (typeof a === 'number') return lerp(a, b, k);
  if (Array.isArray(a)) return a.map((v, i) => lerp(v, b[i], k));
  return Object.fromEntries(Object.keys(a).map((key) => [key, mix(a[key], b[key], k)]));
}
/** A motion through poses at given seconds. */
const keys = (...list) => (t) => {
  let i = 0;
  while (i < list.length - 2 && t >= list[i + 1][0]) i++;
  const [t0, a] = list[i];
  const [t1, b] = list[i + 1];
  return mix(a, b, smoothstep(t0, t1, t));
};
const wings = (w) => ({ L: w, R: w });
const still = (p) => () => p;

const COIL = pose({ lean: -5, head: [0, 0.2, -0.06], look: [0, 10], ...wings({ ...HANG, f: -14, e: 19 }), crest: 0.3 });
const STRIKE = pose({ lean: 21, head: [0, 0.16, 0.6], look: [0, 14], R: { ...HALF, f: -32, e: 30 }, crest: -0.3 });
const ON_ONE_LEG = pose({ hips: [0.05, 1.15, 0], feet: { L: [0.05, 0.03, 0, 0], R: [-0.07, 0.5, 0.1, 62] } });
const PLANTED = pose({ ...wings(HALF), head: [0, 0.42, 0.06], look: [0, 12] }, ON_ONE_LEG);
const RISEN = pose({ ...wings({ ...OPEN, e: 92, b: 20, f: 6 }), lean: -5, head: [0, 0.6, 0.02], look: [0, -8], crest: 0.6 }, ON_ONE_LEG);
const DOWN = pose({
  hips: [0, 0.3, -0.05], lean: 62, feet: { L: [0.13, 0.03, 0.3, 0], R: [-0.13, 0.03, 0.24, 0] },
  head: [0.13, 0.08, -0.24], look: [140, 30], ...wings({ e: 38, b: -14, c: -6, f: 22, a: 34, o: 0.5 }), splay: 12, crest: -0.4,
});
const GLIDE = pose({
  hips: [0, 0.85, -0.1], pitch: 68, lean: 6, head: [0, 0.18, 0.3], look: [0, 4], ...wings({ ...OPEN, e: 80, b: 8, c: 2, f: 0 }),
  feet: { L: [0.07, 0.45, -1.15, 75], R: [-0.07, 0.4, -1.15, 75] }, crest: -0.3,
});
const WARD = pose({
  lean: 5, head: [0, 0.27, 0.03], look: [0, 16], L: { e: 56, b: 6, c: 4, f: 112, a: 0, o: 0.7 }, R: { ...HANG, e: 30, a: 22, f: 20 },
});

/** One leg of a gait at phase `u`, where 0 is the moment it touches the ground. */
function step(x, u, { duty, half, lift, droop }) {
  const at = u - Math.floor(u);
  if (at < duty) return [x, 0.03, half * (1 - (2 * at) / duty), 0];
  const v = (at - duty) / (1 - duty);
  const high = Math.sin(Math.PI * v ** 0.8);
  return [x, 0.03 + lift * high, half * (2 * smoothstep(0.05, 1, v) - 1), droop * high];
}

const WALK = { speed: 1, duty: 0.62, half: 0.37, lift: 0.3, droop: 58 };
/** Her head stays where it is in the world for 60 % of a step and then slides on to its next place. */
function stalk(t, dur) {
  const u = t / dur;
  const pace = (WALK.speed * dur) / 2;
  const v = (u * 2 + 0.25) % 1;
  const held = pace * 0.6;
  const away = v < 0.6 ? held * (0.5 - v / 0.6) : held * (smoothstep(0.6, 1, v) - 0.5);
  const sway = Math.sin(u * 2 * Math.PI);
  return pose({
    hips: [-0.025 * sway, 1.08, 0], lean: 5,
    feet: { L: step(0.08, u, WALK), R: step(-0.08, u + 0.5, WALK) },
    head: [0.025 * sway, 0.43, 0.13 + away], ...wings({ ...HANG, f: -6 }),
  });
}

const RUN = { speed: 5.4, duty: 0.27, half: 0.52, lift: 0.34, droop: 66 };
function lope(t, dur) {
  const u = t / dur;
  const hop = Math.cos((u * 2 - 0.68) * 2 * Math.PI);
  const beat = Math.sin(u * 4 * Math.PI);
  const wing = { ...HANG, e: 32 + 5 * beat, a: -40 - 5 * beat, o: 0.28 };
  return pose({
    hips: [0, 1.02 + 0.05 * hop, 0], lean: 20, feet: { L: step(0.07, u, RUN), R: step(-0.07, u + 0.5, RUN) },
    head: [0, 0.36 - 0.05 * hop, 0.26], look: [0, 3], ...wings(wing), crest: -0.2,
  });
}

function paddle(t, dur) {
  const u = t / dur;
  const wave = Math.sin(u * 2 * Math.PI);
  return pose({
    hips: [0, 1.13 + 0.02 * wave, 0], lean: 12, ...wings({ ...HALF, e: 52 + 6 * wave, f: 4, o: 0.6 }), head: [0, 0.42, 0.18], splay: 14,
    feet: { L: [0.1, 0.16 + 0.1 * wave, -0.16 - 0.22 * wave, 30], R: [-0.1, 0.16 - 0.1 * wave, -0.16 + 0.22 * wave, 30] },
  });
}

/** Spread, and shaken twice. */
const SHED = { ...OPEN, e: 84, b: 22 };
const fallen = (length) => keys(
  [0, STAND],
  [length * 0.3, pose({ hips: [0, 0.95, -0.05], lean: 22, head: [0, 0.3, 0.3], ...wings({ ...HALF, e: 50 }), look: [0, 30], crest: 0.6 })],
  [length * 0.75, pose({ ...wings({ ...HALF, e: 46, o: 0.6 }), head: [0.06, 0.16, 0.2], look: [60, 30] }, DOWN)],
  [length, DOWN],
);
const blow = (tilt) => keys(
  [0, STAND], [0.06, pose({ tilt: tilt / 2 }, COIL)], [0.1, pose({ tilt, twist: -tilt }, STRIKE)], [0.18, pose({ tilt, twist: -tilt }, STRIKE)], [0.35, STAND],
);

/** Clip name -> (seconds, length) => pose. Lengths, layers and loops are those of data/clips.js. */
const MOTIONS = {
  idle: still(STAND), still: still(STAND), walk: stalk, run: lope, swim: paddle,
  look: keys([0, STAND], [0.18, pose({ look: [38, 2], head: [0.02, 0.42, 0.1] })], [0.6, pose({ look: [34, 3], head: [0.02, 0.42, 0.1] })]),
  one_leg: keys([0, STAND], [0.45, pose({ feet: { R: [-0.08, 0.62, 0.2, 80] } }, ON_ONE_LEG)], [0.8, ON_ONE_LEG]),
  hit: keys([0, STAND], [0.06, pose({ lean: -7, head: [0, 0.36, -0.06], look: [0, -10], crest: 1 })], [0.25, STAND]),
  stagger: keys(
    [0, STAND],
    [0.14, pose({ hips: [0, 1.06, -0.05], lean: -14, head: [0, 0.34, -0.14], look: [0, -16], ...wings({ ...HALF, f: 26 }), feet: { R: [-0.14, 0.14, -0.3, 30] }, crest: 1 })],
    [0.34, pose({ hips: [0, 1.02, -0.08], lean: 16, head: [0, 0.3, 0.4], look: [0, 22], ...wings({ ...HALF, e: 56, f: -10 }), feet: { R: [-0.14, 0.03, -0.36, 0], L: [0.12, 0.2, -0.05, 40] } })],
    [0.54, pose({ hips: [0, 1.08, -0.04], lean: 3, head: [0, 0.38, 0.02], ...wings(HALF), feet: { R: [-0.13, 0.03, -0.2, 0], L: [0.12, 0.03, -0.1, 0] } })],
    [0.8, STAND],
  ),
  knockdown: fallen(0.8), fall: fallen(1), down: still(DOWN),
  rise: keys(
    [0, DOWN], [0.3, pose({ head: [0, 0.36, 0.1], look: [0, 8], lean: 56 }, DOWN)],
    [0.8, pose({ hips: [0, 0.95, 0], lean: 16, ...wings(HALF), head: [0, 0.5, 0.14] })],
    [0.95, pose({ ...wings({ ...HALF, e: 54, o: 0.7 }), head: [0, 0.48, 0.1] })], [1.2, STAND],
  ),
  revived: keys([0, DOWN], [0.26, pose({ ...wings({ ...OPEN, e: 92 }), head: [0, 0.58, 0], look: [0, -14], lean: -9, hips: [0, 1.15, 0], crest: 1 })],
    [0.5, pose({ ...wings({ ...OPEN, e: 84 }), head: [0, 0.54, 0.02], look: [0, -8], lean: -6, crest: 0.6 })], [0.8, STAND]),
  strike: keys([0, STAND], [0.09, COIL], [0.14, STRIKE], [0.25, STRIKE], [0.5, STAND]),
  basic_1: blow(9), basic_2: blow(-9),
  ward_hold: (t, dur) => pose({ L: { e: WARD.L.e + 1.5 * Math.sin((t / dur) * 2 * Math.PI) } }, WARD),
  pinions: keys(
    [0, STAND], [0.14, pose({ twist: -20, tilt: 4, R: { ...OPEN, f: -34, e: 74 }, L: { ...HALF, o: 0.2, e: 26 }, head: [0, 0.38, 0.02] })],
    [0.22, pose({ twist: 20, lean: 9, R: { ...OPEN, f: 52, e: 64 }, L: { ...HALF, e: 30, f: -20 }, head: [0, 0.38, 0.22] })],
    [0.38, pose({ twist: 24, lean: 8, R: { ...OPEN, f: 62, e: 58 }, L: { ...HALF, e: 28, f: -16, o: 0.3 }, head: [0, 0.39, 0.2] })], [0.6, STAND],
  ),
  reedbed: keys(
    [0, STAND], [0.28, pose({ lean: 26, head: [0, 0.12, 0.46], look: [0, 46], ...wings({ ...HALF, e: 36, f: 44, o: 0.75 }) })],
    [0.46, pose({ lean: 12, head: [0, 0.36, 0.26], look: [0, 18], ...wings({ ...OPEN, e: 62, f: 34, o: 0.9 }) })], [0.7, STAND],
  ),
  stillpoint_hold: still(COIL),
  stillpoint_strike: keys([0, COIL], [0.05, STRIKE], [0.17, STRIKE], [0.3, pose({ lean: 8, head: [0, 0.38, 0.2] })]),
  moult: keys(
    [0, STAND], [0.16, pose({ ...wings(SHED), lean: -7, head: [0, 0.5, 0.02], look: [0, -6], crest: 0.6 })],
    [0.25, pose({ ...wings({ ...SHED, f: 44, e: 70 }), lean: 9, crest: 1 })], [0.33, pose({ ...wings({ ...SHED, f: 18 }), lean: 2, crest: 0.8 })],
    [0.41, pose({ ...wings({ ...SHED, f: 40, e: 74 }), lean: 7, crest: 0.6 })], [0.5, pose({ ...wings({ ...SHED, f: 22 }), lean: 3 })], [0.7, STAND],
  ),
  revive: keys(
    [0, STAND], [0.28, pose({ lean: 34, head: [0, 0.2, 0.4], look: [0, 44], L: { ...HANG, a: 50 }, R: { ...HALF, f: -20 } })],
    [0.5, pose({ ...wings({ ...OPEN, e: 88 }), lean: -7, head: [0, 0.56, 0.02], look: [0, -10], crest: 0.8 })], [0.62, pose({ ...wings({ ...OPEN, e: 82 }), lean: -4 })], [0.8, STAND],
  ),
  crossing: keys(
    [0, STAND], [0.1, pose({ hips: [0, 0.9, 0], lean: 20, ...wings(SHED), head: [0, 0.24, 0.24], feet: { R: [-0.1, 0.03, -0.2, 20] } })],
    [0.24, GLIDE], [0.4, pose({ ...wings({ e: 62 }) }, GLIDE)], [0.56, pose({ ...wings({ e: 92 }) }, GLIDE)],
    [0.68, pose({ hips: [0, 1.0, 0], pitch: -14, lean: 4, ...wings({ ...SHED, f: 46 }), head: [0, 0.42, 0.14], feet: { L: [0.1, 0.06, 0.34, 0], R: [-0.1, 0.1, 0.2, 10] } })],
    [0.8, STAND],
  ),
  ritual_plant: keys(
    [0, STAND], [0.35, pose({ lean: 40, hips: [0, 1.05, -0.06], head: [0, 0.22, 0.42], look: [0, 50], L: { ...HANG, a: 62, e: 8 }, R: { ...HALF, f: -24, o: 0.3 } })],
    [0.6, pose({ lean: 32, hips: [0, 1.07, -0.05], head: [0, 0.26, 0.4], look: [0, 46], L: { ...HANG, a: 52, e: 8 }, R: { ...HALF, f: -20, o: 0.3 } })], [1.2, PLANTED],
  ),
  ritual_idle: (t, dur) => pose({ ...wings({ o: 0.5 + 0.05 * Math.sin((t / dur) * 2 * Math.PI) }) }, PLANTED),
  ritual_inscribe: keys(
    [0, PLANTED], [0.14, pose({ head: [-0.2, 0.16, 0.22], look: [-66, 40], R: { ...HALF, f: 40, e: 54 } }, PLANTED)],
    [0.28, pose({ lean: 20, head: [0, 0.14, 0.5], look: [0, 54] }, PLANTED)], [0.45, PLANTED],
  ),
  ritual_gather: (t, dur) => {
    const wave = Math.sin((t / dur) * 2 * Math.PI);
    return pose({ ...wings({ e: RISEN.L.e + 4 * wave, f: 6 - 4 * wave }) }, RISEN);
  },
  ritual_strike: keys(
    [0, RISEN], [0.1, pose({ lean: 36, head: [0, 0.02, 0.56], look: [0, 62], ...wings({ ...HANG, a: 12 }), crest: -0.4 }, ON_ONE_LEG)],
    [0.3, pose({ lean: 34, head: [0, 0.04, 0.55], look: [0, 60], ...wings({ ...HANG, a: 10 }) }, ON_ONE_LEG)], [0.6, PLANTED],
  ),
  ritual_leave: keys([0, PLANTED], [0.3, pose({ lean: 20, L: { ...HANG, a: 40 }, feet: { R: [-0.1, 0.2, 0.1, 30] } })], [0.6, STAND]),
};

// --------------------------------------------------------------------------------------- joints

/** How far the neck reaches, and where to, when its curve is bent by `b` radians. */
function neckReach(b) {
  let y = 0;
  let z = 0;
  for (const c of NECK.curve) {
    y += Math.cos(c * b) * NECK.piece;
    z += Math.sin(c * b) * NECK.piece;
  }
  return { far: Math.hypot(y, z), way: Math.atan2(z, y) };
}

/** The pitch of each piece of the neck (radians from upright to the front) that brings the head `far` away. */
function neckPitch(y, z) {
  const far = Math.hypot(y, z);
  let low = 0;
  let high = 2.1;
  for (let i = 0; i < 24; i++) {
    const b = (low + high) / 2;
    if (neckReach(b).far > far) low = b;
    else high = b;
  }
  const turn = Math.atan2(z, y) - neckReach(low).way;
  return NECK.curve.map((c) => c * low + turn);
}

/** Where the backwards joint of a leg is, between its joint at the hips and the foot. */
function ankleOf(hip, foot, back) {
  const way = foot.clone().sub(hip);
  const { shin, tarsus } = LEG;
  const far = clamp(way.length(), Math.abs(shin - tarsus) + 0.02, shin + tarsus - 0.001);
  way.normalize();
  const along = (shin * shin - tarsus * tarsus + far * far) / (2 * far);
  const side = back.clone().addScaledVector(way, -back.dot(way)).normalize();
  return hip.clone().addScaledVector(way, along).addScaledVector(side, Math.sqrt(Math.max(shin * shin - along * along, 0)));
}

const AHEAD = V(0, 0, 1);
const hipOf = (side) => V(0.1 * side, 1.15, 0);
const panelAngle = (i) => ((i + 0.5) / PANELS) * 2 * Math.PI;
/** Share of the way from the body to the tip, and the place on the hanging arm where a blade is fixed. */
const bladeShare = (i) => i / (BLADES - 1);
function bladeRoot(i) {
  const [bone, n, of] = i < 5 ? [0, i, 5] : i < 11 ? [1, i - 5, 6] : [2, i - 11, 7];
  const above = ARM.pieces.slice(0, bone).reduce((a, b) => a + b, 0);
  return { bone, y: ARM.shoulder.y - above - ARM.pieces[bone] * ((n + 0.3) / of) };
}

/** The joints in the bind pose: [name, parent, place, way?]. Cloth and plumes point along +y of their bone. */
function joints() {
  const list = [];
  const add = (name, parent, at, way = null) => {
    list.push({ name, parent, at: at.clone(), turn: way ? new THREE.Quaternion().setFromUnitVectors(UP, way.clone().normalize()) : new THREE.Quaternion() });
  };
  const chain = (name, parent, at, ways) => {
    const from = at.clone();
    ways.forEach((way, i) => {
      add(`${name}_${i + 1}`, i ? `${name}_${i}` : parent, from, way);
      from.add(way);
    });
    return from;
  };
  add('Hips', null, HIPS);
  add('Spine', 'Hips', V(0, 1.4, 0));
  add('Waist', 'Spine', V(0, WAIST, 0));
  add('Body', 'Waist', V(0, WAIST, 0));
  const head = NECK.base.clone();
  neckPitch(STAND.head[1], STAND.head[2]).forEach((a, i) => {
    add(`Neck_${i + 1}`, i ? `Neck_${i}` : 'Body', head);
    head.add(V(0, Math.cos(a), Math.sin(a)).multiplyScalar(NECK.piece));
  });
  add('Head', `Neck_${NECK.curve.length}`, head);
  add('Beak_Tip', 'Head', head.clone().add(V(0, 0.01, 0.5)));
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.014;
    const long = [0.17, 0.24, 0.3, 0.26, 0.15][i];
    chain(`Crest_${i}`, 'Head', head.clone().add(V(x, 0.055, -0.05)), [V(x * 4, -0.03, -1).multiplyScalar(long), V(x * 6, -0.75, -0.75).multiplyScalar(long)]);
  }
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.05;
    chain(`Plume_${i}`, 'Body', V(x, 1.97, 0.15 - Math.abs(x) * 0.4), [V(x * 0.2, -1, 0.16).multiplyScalar(0.44 - Math.abs(i - 2) * 0.06)]);
  }
  add('Cast_Chest', 'Body', V(0, 1.82, 0.26));
  for (const [side, s] of SIDES) {
    const { shoulder, pieces } = ARM;
    const at = V(shoulder.x * s, shoulder.y, shoulder.z);
    const bones = ['UpperArm', 'Forearm', 'Hand'].map((name) => `${name}_${side}`);
    bones.forEach((name, i) => {
      add(name, i ? bones[i - 1] : 'Body', at);
      at.y -= pieces[i];
    });
    add(`Cast_${side}`, bones[2], at);
    for (let i = 0; i < BLADES; i++) {
      const { bone, y } = bladeRoot(i);
      add(`Blade_${side}_${i}`, bones[bone], V(shoulder.x * s, y, -0.02 - 0.004 * i));
    }
    add(`Wing_${side}`, `Blade_${side}_${BLADES - 1}`, V(shoulder.x * s, at.y - 0.45, -0.09));
  }
  for (const [side, s] of SIDES) {
    const hip = hipOf(s);
    const foot = V(...STAND.feet[side].slice(0, 3));
    add(`Shin_${side}`, 'Hips', hip);
    add(`Tarsus_${side}`, `Shin_${side}`, ankleOf(hip, foot, V(0, 0, -1)));
    add(`Toes_${side}`, `Tarsus_${side}`, foot);
  }
  for (let i = 0; i < PANELS; i++) {
    const a = panelAngle(i);
    const way = V(Math.sin(a) * PANEL.slant, -1, Math.cos(a) * PANEL.slant).normalize().multiplyScalar(PANEL.length);
    chain(`Skirt_${i}`, 'Hips', V(Math.sin(a) * PANEL.rx, WAIST, Math.cos(a) * PANEL.rz), [way, way, way]);
  }
  chain('Cord', 'Hips', V(0.24, WAIST, 0.14), [V(0.06, -0.3, 0.05)]);
  add('Lantern', 'Cord_1', V(0.3, WAIST - 0.3, 0.19), V(0, -1, 0));
  add('Flame', 'Lantern', V(0.3, WAIST - 0.46, 0.19));
  [[-0.09, 0.3], [-0.05, 0.38]].forEach(([x, long], i) => chain(`Rope_${i}`, 'Hips', V(x, WAIST, 0.21), [V(-0.02, -long, 0.06)]));
  add('Coin', 'Hips', V(0.06, WAIST, 0.25));
  return list;
}

/**
 * Turns a pose into turns in the space of the character for the joints it moves. Everything else keeps its
 * place on its parent.
 */
function createPoser(list) {
  const index = new Map(list.map((j, i) => [j.name, i]));
  const place = list.map(() => V(0, 0, 0));
  const turn = list.map(() => new THREE.Quaternion());
  const driven = new Set();
  const neckRest = neckPitch(STAND.head[1], STAND.head[2]);
  const restWay = (from, to) => list[index.get(to)].at.clone().sub(list[index.get(from)].at).normalize();

  function put(name, q) {
    const i = index.get(name);
    const joint = list[i];
    if (joint.parent) {
      const up = index.get(joint.parent);
      place[i].copy(joint.at).sub(list[up].at).applyQuaternion(turn[up]).add(place[up]);
    }
    if (q) driven.add(i);
    turn[i].copy(q ?? turn[index.get(joint.parent)]);
    return turn[i];
  }

  function wing(p, side, s, body) {
    const w = p[side];
    const frame = body.clone().multiply(Q(0, 1, 0, -s * w.f)).multiply(Q(1, 0, 0, -w.a));
    const raised = [w.e, w.e + w.b, w.e + w.b + w.c];
    ['UpperArm', 'Forearm', 'Hand'].forEach((name, i) => put(`${name}_${side}`, frame.clone().multiply(Q(0, 0, 1, s * raised[i]))));
    for (let i = 0; i < BLADES; i++) {
      const k = bladeShare(i);
      // The wing opens tip first, so that the pale inside runs along it.
      const open = smoothstep(0, 1, w.o * 1.35 - 0.35 * (1 - k));
      const fan = lerp(lerp(3, 18, k), lerp(4, raised[2] - 2, k ** 0.85), open);
      const facing = lerp(lerp(-12, -82, k ** 1.3), 0, open);
      // At rest the inner feathers lie further back: seen from behind, two sleeves close over the robe.
      const back = lerp(24 * (1 - k) ** 0.8 - 3, 0, open);
      put(`Blade_${side}_${i}`, frame.clone().multiply(Q(1, 0, 0, back)).multiply(Q(0, 0, 1, s * fan)).multiply(Q(0, 1, 0, s * facing)));
    }
  }

  function leg(p, side, s, hips) {
    const [x, y, z, droop] = p.feet[side];
    const foot = V(x, y, z);
    const hip = hipOf(s).sub(HIPS).applyQuaternion(hips).add(place[0]);
    const ankle = ankleOf(hip, foot, V(0, 0, -1).applyQuaternion(hips));
    const names = [`Shin_${side}`, `Tarsus_${side}`, `Toes_${side}`];
    put(names[0], new THREE.Quaternion().setFromUnitVectors(restWay(names[0], names[1]), ankle.clone().sub(hip).normalize()));
    put(names[1], new THREE.Quaternion().setFromUnitVectors(restWay(names[1], names[2]), foot.sub(ankle).normalize()));
    put(names[2], Q(1, 0, 0, droop));
  }

  return {
    driven, place, turn,
    solve(p) {
      place[0].fromArray(p.hips);
      const hips = put('Hips', Q(0, 1, 0, p.yaw).multiply(Q(1, 0, 0, p.pitch)).multiply(Q(0, 0, 1, p.roll))).clone();
      put('Spine');
      put('Waist');
      const body = put('Body', hips.clone().multiply(Q(0, 1, 0, p.twist)).multiply(Q(1, 0, 0, p.lean)).multiply(Q(0, 0, 1, p.tilt))).clone();
      const [hx, hy, hz] = p.head;
      const aside = Q(0, 0, 1, -Math.atan2(hx, Math.hypot(hy, hz)) / DEG);
      neckPitch(hy, hz).forEach((a, i) => put(`Neck_${i + 1}`, aside.clone().multiply(Q(1, 0, 0, (a - neckRest[i]) / DEG))));
      const head = put('Head', Q(0, 1, 0, p.look[0]).multiply(Q(1, 0, 0, p.look[1]))).clone();
      for (let i = 0; i < 5; i++) put(`Crest_${i}_1`, head.clone().multiply(Q(1, 0, 0, 40 * p.crest)).multiply(Q(0, 1, 0, (2 - i) * 8 * Math.max(p.crest, 0))));
      for (const [side, s] of SIDES) {
        wing(p, side, s, body);
        leg(p, side, s, hips);
      }
      for (let i = 0; i < PANELS; i++) {
        const a = panelAngle(i);
        put(`Skirt_${i}_1`, hips.clone().multiply(Q(Math.cos(a), 0, -Math.sin(a), -p.splay)));
      }
    },
    /** The turn of joint `i` on its parent, as the rig wants it. */
    local(i, out) {
      out.copy(turn[i]).multiply(list[i].turn);
      const { parent } = list[i];
      if (!parent) return out;
      const up = index.get(parent);
      return out.premultiply(turn[up].clone().multiply(list[up].turn).invert());
    },
  };
}

// Time in a clip that falls on the moment the simulation calls.
const LANDS = { crossing: 0.68 };
const GAITS = { walk: { speed: WALK.speed, dur: 1.2 }, run: { speed: RUN.speed, dur: 0.72 } };
const STRIKES = { strike: 0.14, basic_1: 0.1, basic_2: 0.1, pinions: 0.2, reedbed: 0.3, moult: 0.25, crossing: 0.1 };

/** Bakes the motions as the clips that layers.js plays. */
function bake(list, rows) {
  const poser = createPoser(list);
  poser.solve(STAND);
  const bones = Int16Array.from(poser.driven);
  const q = new THREE.Quaternion();
  const rest = Array.from(bones, (i) => poser.local(i, new THREE.Quaternion()).clone().invert());
  const clips = new Map();
  for (const { name, loop, layer, dur: length } of rows) {
    const dur = GAITS[name]?.dur ?? length;
    const frames = Math.ceil(dur * 60) + 1;
    const turns = new Int16Array(bones.length * frames * 4);
    const hips = new Float32Array(frames * 3);
    for (let f = 0; f < frames; f++) {
      poser.solve(MOTIONS[name]((f / (frames - 1)) * dur, dur));
      poser.place[0].toArray(hips, f * 3);
      bones.forEach((bone, n) => {
        poser.local(bone, q);
        if (layer === 'add') q.premultiply(rest[n]);
        for (const [c, v] of q.toArray().entries()) turns[(n * frames + f) * 4 + c] = Math.round(v * 32767);
      });
    }
    const at = {};
    if (name in STRIKES) at.release = STRIKES[name];
    if (name in LANDS) at.land = LANDS[name];
    if (name in GAITS) Object.assign(at, { footL: 0, footR: dur / 2 });
    clips.set(name, {
      name, dur, loop, layer, speed: GAITS[name]?.speed ?? 0, frames, turns, bones, hips, at,
      events: Object.entries(at).map(([event, t]) => ({ name: event, t })),
    });
  }
  return clips;
}

// ---------------------------------------------------------------------------------------- shapes

const paint = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
const INK = paint('#463D3B');
const SOOT = paint('#5A504E');
const ASH = paint('#786C6A');
const BONE = paint('#EDE3CC', 0.66);
const LINEN = paint('#CDBF9A', 0.85);
const QUILL = paint('#DCC594');    // the lining of her wings
const GOLD = paint('#D9B25A', 0.85);
const TRIM = paint('#B8975A', 0.9);
const BRONZE = paint('#7A5A32');
const ROPE = paint('#8A6E48');
const NECK_GREY = paint('#C4BEB6', 0.72);
const STREAK = paint('#57525A');
const LEGS = paint('#8A8070', 0.9);
const HORN = paint('#D0A23E', 0.95);
const shade = (c, k) => c.clone().multiplyScalar(k);
const between = (a, b, k) => a.clone().lerp(b, k);
/** Small steady differences between neighbours, so that facets and blades stay apart. */
const vary = (n) => 0.86 + 0.28 * ((n * 0.618034) % 1);

function createShapes(index) {
  const parts = new Map();
  const a = V(0, 0, 0);
  const b = V(0, 0, 0);

  /** A flat triangle whose front looks along `facing`. A corner is [point, colour, bone or two bones]. */
  function tri(part, facing, ...corners) {
    if (!parts.has(part)) parts.set(part, { position: [], normal: [], color: [], skinIndex: [], skinWeight: [] });
    const out = parts.get(part);
    a.copy(corners[1][0]).sub(corners[0][0]);
    b.copy(corners[2][0]).sub(corners[0][0]);
    const normal = a.cross(b).normalize();
    if (normal.lengthSq() < 0.5) return;
    if (normal.dot(facing) < 0) {
      corners.reverse();
      normal.negate();
    }
    for (const [point, colour, bone] of corners) {
      const [one, two = one] = [bone].flat().map((name) => index.get(name));
      out.position.push(point.x, point.y, point.z);
      out.normal.push(normal.x, normal.y, normal.z);
      out.color.push(colour.r, colour.g, colour.b);
      out.skinIndex.push(one, two, 0, 0);
      out.skinWeight.push(one === two ? 1 : 0.5, one === two ? 0 : 0.5, 0, 0);
    }
  }
  const quad = (part, facing, p, q, r, s) => {
    tri(part, facing, p, q, r);
    tri(part, facing, p, r, s);
  };

  /**
   * Rings [centre, radius x, radius across, colour or (side) => colour, bone, way?] joined to a faceted solid.
   * A ring lies square to its piece, or to `way` where a row of solids bends.
   */
  function solid(part, sides, rings, { from = 0, skip = () => false, jag = null } = {}) {
    for (let r = 0; r < rings.length - 1; r++) {
      const axis = rings[r + 1][0].clone().sub(rings[r][0]).normalize();
      const wide = Math.abs(axis.x) > 0.9 ? V(0, 0, 1) : V(1, 0, 0);
      const acrossOf = (way) => {
        const across = wide.clone().cross(way).normalize();
        return across.z < 0 ? across.negate() : across;
      };
      const deep = acrossOf(axis);
      const corner = ([centre, rx, rz, colour, bone, way], n, last) => {
        const t = from + (n / sides) * 2 * Math.PI;
        const point = centre.clone().addScaledVector(wide, Math.sin(t) * rx).addScaledVector(way ? acrossOf(way) : deep, Math.cos(t) * rz);
        if (last && jag) point.addScaledVector(axis, jag(n));
        return [point, colour, bone];
      };
      for (let n = 0; n < sides; n++) {
        if (skip(n)) continue;
        const tone = (row) => [row[0], row[1], row[2], typeof row[3] === 'function' ? row[3](n) : row[3], row[4], row[5]];
        const last = r === rings.length - 2;
        const [p, q] = [tone(rings[r]), tone(rings[r + 1])];
        const t = from + ((n + 0.5) / sides) * 2 * Math.PI;
        const facing = wide.clone().multiplyScalar(Math.sin(t)).addScaledVector(deep, Math.cos(t));
        quad(part, facing, corner(p, n), corner(p, n + 1), corner(q, n + 1, last), corner(q, n, last));
      }
    }
  }
  const rod = (bone, from, to, r0, r1, colour, tip = colour, sides = 5) => (
    solid('heron', sides, [[from, r0, r0, colour, bone], [to, r1, r1, tip, bone]]));

  /**
   * A creased blade from `at` along `way`. `front` and `back` are colours by share of its length; the front
   * looks along `facing`.
   */
  function blade(bone, at, way, facing, long, wide, front, back, { crease = 0.1, tip = 1 } = {}) {
    const along = way.clone().normalize();
    const side = along.clone().cross(facing).normalize();
    const normal = side.clone().cross(along).normalize();
    if (normal.dot(facing) < 0) normal.negate();
    const rows = [[0, 0.4], [0.25, 0.86], [0.6, 1], [0.84, 0.72], [1, 0]].map(([t, w]) => {
      const middle = at.clone().addScaledVector(along, t * long * tip);
      const half = (w * wide) / 2;
      return { t, middle: middle.clone().addScaledVector(normal, -half * 2 * crease), left: middle.clone().addScaledVector(side, -half), right: middle.clone().addScaledVector(side, half) };
    });
    for (let i = 0; i < rows.length - 1; i++) {
      const [p, q] = [rows[i], rows[i + 1]];
      for (const [face, sign] of [[front, 1], [back, -1]]) {
        if (!face) continue;
        const out = normal.clone().multiplyScalar(sign);
        for (const [edge, k] of [['left', 1], ['right', 0.84]]) {
          const c = (row, mid) => shade(face(row.t), mid ? k * 0.8 : k);
          quad('heron', out, [p[edge], c(p), bone], [p.middle, c(p, true), bone], [q.middle, c(q, true), bone], [q[edge], c(q), bone]);
        }
      }
    }
  }
  return { parts, tri, quad, solid, rod, blade };
}

function torso({ solid, blade, rod }) {
  const back = (n) => shade(n % 9 < 2 || n > 8 ? NECK_GREY : INK, vary(n));
  solid('heron', 10, [
    [V(0, 1.4, 0), 0.17, 0.15, back, 'Body'], [V(0, 1.68, 0), 0.2, 0.17, back, 'Body'],
    [V(0, 1.88, 0), 0.19, 0.16, back, 'Body'], [V(0, 2.02, 0.03), 0.08, 0.08, back, 'Body'],
  ], { from: -Math.PI / 5 });
  for (let i = 0; i < 5; i++) {
    const long = 0.5 - Math.abs(i - 2) * 0.07;
    blade(`Plume_${i}_1`, V((i - 2) * 0.05, 1.99, 0.155 - Math.abs(i - 2) * 0.02), V((i - 2) * 0.03, -1, 0.14), AHEAD, long, 0.085,
      (t) => between(shade(NECK_GREY, vary(i)), STREAK, t > 0.8 ? 0.5 : 0), () => STREAK);
  }

  // The mantle is open in front, where the breast plumes hang.
  const open = (n) => n === 0 || n === 13;
  const cloth = (k) => (n) => shade(between(INK, SOOT, k), vary(n + 3));
  const jag = (n) => (n % 2 ? 0.05 : -0.02);
  solid('heron', 14, [
    [V(0, 2.07, 0.02), 0.07, 0.075, cloth(0.8), 'Body'], [V(0, 2.0, 0), 0.17, 0.14, cloth(0.9), 'Body'],
    [V(0, 1.9, 0), 0.285, 0.2, cloth(0.6), 'Body'], [V(0, 1.76, 0), 0.345, 0.245, cloth(0.2), 'Body'],
  ], { skip: open, jag });
  const line = (drop, grow) => [V(0, 1.76 + drop, 0), 0.345 + grow, 0.245 + grow, TRIM, 'Body'];
  solid('heron', 14, [[V(0, 1.782, 0), 0.342, 0.243, TRIM, 'Body'], line(0, 0.004)], { skip: open, jag: (n) => jag(n) - 0.006 });
  solid('heron', 14, [line(0.04, -0.02), [V(0, 1.755, 0), 0.34, 0.24, INK, 'Body']], { skip: open, jag });
  for (const z of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      if (z > 0 && !i) continue;
      // Sprigs: a stem with a leaf on either side.
      const x = i * (z > 0 ? 0.2 : 0.13);
      const at = V(x, 1.8, z * (z > 0 ? 0.225 : 0.245)).add(V(0, i ? 0.01 : -0.02, i && z < 0 ? 0.03 : 0));
      for (const lean of [-0.55, 0, 0.55]) {
        blade('Body', at, V(lean - i * 0.35, 1, -z * 0.42), V(x, 0.5, z), lean ? 0.07 : 0.12, 0.02, () => TRIM, null, { crease: -0.1 });
      }
    }
  }
  // A ruff of grey feathers where the neck comes out of the mantle.
  for (let i = 0; i < 9; i++) {
    const t = (i / 9) * 2 * Math.PI;
    const out = V(Math.sin(t), 0, Math.cos(t));
    blade('Body', V(0, 2.07, 0.07).addScaledVector(out, 0.045), out.clone().multiplyScalar(0.62).add(V(0, -1, 0)), out, 0.2, 0.1,
      (k) => shade(between(NECK_GREY, ASH, k * 0.7), vary(i)), null);
  }
  // Belt, reeds, marigold.
  const coil = (n) => shade(ROPE, n % 2 ? 1.15 : 0.75);
  solid('heron', 12, [
    [V(0, WAIST + 0.035, 0), 0.195, 0.17, coil, 'Hips'], [V(0, WAIST + 0.012, 0), 0.222, 0.198, coil, 'Hips'],
    [V(0, WAIST - 0.012, 0), 0.222, 0.198, coil, 'Hips'], [V(0, WAIST - 0.035, 0), 0.195, 0.17, coil, 'Hips'],
  ]);
  [-0.42, -0.18, 0.08, 0.3].forEach((x, i) => blade('Hips', V(-0.11, WAIST, 0.2), V(x - 0.15, 1, 0.1), AHEAD, 0.34 - 0.03 * Math.abs(i - 1.5), 0.05,
    (t) => between(ROPE, GOLD, t), () => ROPE));
  for (let ring = 0; ring < 2; ring++) {
    for (let i = 0; i < 8; i++) {
      const t = (i / 8 + ring / 16) * 2 * Math.PI;
      blade('Hips', V(-0.11, WAIST + 0.01, 0.225 + ring * 0.014), V(Math.sin(t), Math.cos(t), 0.25), AHEAD, 0.068 - ring * 0.022, 0.05,
        () => paint('#E8C07A', 0.8 - ring * 0.1), null);
    }
  }
  for (const [i, x] of [-0.09, -0.05].entries()) {
    const long = [0.3, 0.38][i];
    rod(`Rope_${i}_1`, V(x, WAIST, 0.215), V(x - 0.02, WAIST - long, 0.275), 0.012, 0.011, ROPE);
    rod(`Rope_${i}_1`, V(x - 0.02, WAIST - long, 0.275), V(x - 0.022, WAIST - long - 0.09, 0.28), 0.012, 0.03, TRIM, ROPE);
  }
}

function robe({ tri, quad, blade }) {
  const steps = PANEL.widths.length - 1;
  for (let i = 0; i < PANELS; i++) {
    for (const linen of [true, false]) {
      // Linen shows between two dark panels, so it hangs on the joints of both.
      const a = panelAngle(i) + (linen ? Math.PI / PANELS : 0);
      const out = V(Math.sin(a), 0, Math.cos(a));
      const side = V(Math.cos(a), 0, -Math.sin(a));
      const chains = linen ? [i, (i + 1) % PANELS] : [i];
      const row = (k, more = 0) => {
        const down = k * PANEL.length + more;
        const middle = V(Math.sin(a) * PANEL.rx, WAIST - down, Math.cos(a) * PANEL.rz).addScaledVector(out, down * PANEL.slant - (linen ? 0.012 + 0.008 * k : 0));
        const half = PANEL.widths[k] * (linen ? 0.6 : 0.47 - 0.03 * (i % 2));
        const bones = linen ? chains.map((c) => `Skirt_${c}_${Math.min(k + 1, 3)}`)
          : [`Skirt_${i}_${Math.max(k, 1)}`, `Skirt_${i}_${Math.min(k + 1, 3)}`];
        const colour = linen ? shade(LINEN, 0.55 + 0.17 * k) : shade(between(SOOT, INK, k / 3), vary(i * 2));
        const at = (x, lift = 0) => middle.clone().addScaledVector(side, x * half).addScaledVector(out, lift - Math.abs(x) * half * 0.3);
        return { at, bones, colour };
      };
      for (let k = 0; k < steps; k++) {
        const [p, q] = [row(k), row(k + 1)];
        for (const face of [1, -1]) {
          const facing = out.clone().multiplyScalar(face);
          const tone = (r, x) => shade(r.colour, (face > 0 ? 1 : 0.55) * (x < 0 ? 1.12 : 0.88));
          for (const x of [-1, 0]) {
            quad('heron', facing, [p.at(x), tone(p, x), p.bones], [p.at(x + 1), tone(p, x), p.bones], [q.at(x + 1), tone(q, x), q.bones], [q.at(x), tone(q, x), q.bones]);
            if (k < steps - 1) continue;
            // A torn hem: two teeth of unequal length per half.
            for (const [from, to, more] of [[x, x + 0.5, 0.07 + 0.05 * ((i + x + 4) % 3)], [x + 0.5, x + 1, 0.05 + 0.04 * ((i * 2 + x + 4) % 3)]]) {
              const low = row(steps, more + (linen ? 0.09 : 0));
              tri('heron', facing, [q.at(from), tone(q, x), q.bones], [q.at(to), tone(q, x), q.bones], [low.at((from + to) / 2), tone(q, x), low.bones]);
            }
          }
        }
        // A reed in gold thread near the hem of the panels in front and behind.
        if (!linen && k === 2 && [0, 3, 4, 7].includes(i)) {
          for (const [x, turn, up, long] of [[-0.1, 0.12, 0.02, 0.24], [0.02, 0.7, 0.06, 0.1], [-0.16, -0.6, 0.08, 0.1], [0.04, 0.6, 0.13, 0.08], [-0.1, -0.55, 0.15, 0.08]]) {
            const from = q.at(x, 0.014).add(V(0, up, 0)).addScaledVector(out, -up * PANEL.slant);
            blade(q.bones[0], from, side.clone().multiplyScalar(turn).add(V(0, 1, 0)).addScaledVector(out, -PANEL.slant), out, long, 0.02, () => TRIM, null, { crease: -0.1 });
          }
        }
        if (linen || i % 2) continue;
        // Gold along one edge of every other panel.
        quad('heron', out, [p.at(0.84, 0.012), TRIM, p.bones], [p.at(0.98, 0.012), TRIM, p.bones], [q.at(0.98, 0.012), TRIM, q.bones], [q.at(0.84, 0.012), TRIM, q.bones]);
      }
    }
  }
}

function headAndNeck(shapes, list) {
  const { solid, blade, quad } = shapes;
  const at = (name) => list.find((j) => j.name === name).at;
  const bones = NECK.curve.map((_, i) => `Neck_${i + 1}`);
  const radius = [0.088, 0.076, 0.064, 0.054, 0.048, 0.045, 0.045, 0.047];
  bones.forEach((name, i) => {
    const streak = (n) => ((n === 0 || n === 7) && i < 6 ? between(NECK_GREY, STREAK, i % 2 ? 0.75 : 0.3) : shade(NECK_GREY, vary(n + i * 3)));
    const next = bones[i + 1] ?? 'Head';
    const way = at(next).clone().sub(at(name)).normalize();
    const before = i ? at(name).clone().sub(at(bones[i - 1])).normalize() : way;
    const after = bones[i + 2] ? at(bones[i + 2]).clone().sub(at(next)).normalize() : bones[i + 1] ? at('Head').clone().sub(at(next)).normalize() : UP;
    // The ring between two pieces hangs on both, or the neck would open where it bends.
    solid('heron', 8, [
      [at(name), radius[i], radius[i], streak, i ? [bones[i - 1], name] : 'Body', before.add(way)],
      [at(next), radius[i + 1], radius[i + 1], streak, [name, next], way.clone().add(after)],
    ]);
  });
  const head = at('Head');
  const on = (x, y, z) => head.clone().add(V(x, y, z));
  const face = (k) => (n) => shade(n === 0 || n === 7 ? BONE : NECK_GREY, k * vary(n));
  // Cheeks pale, a dark cap from the eye to the crest.
  solid('heron', 8, [
    [on(0, 0.018, -0.1), 0.012, 0.012, INK, 'Head'], [on(0, 0.022, -0.055), 0.05, 0.05, (n) => (n > 1 && n < 6 ? INK : face(1)(n)), 'Head'],
    [on(0, 0.018, 0.02), 0.062, 0.062, (n) => (n > 1 && n < 6 ? shade(BONE, 0.9) : face(1.05)(n)), 'Head'],
    [on(0, 0.01, 0.1), 0.036, 0.036, (n) => (n > 1 && n < 6 ? shade(BONE, 0.9) : face(1)(n)), 'Head'],
    [on(0, 0.006, 0.145), 0.022, 0.024, HORN, 'Head'],
  ]);
  for (const s of [1, -1]) {
    const point = (x, y, z) => [on(x * s, y, z), INK, 'Head'];
    quad('heron', V(s, 0.5, 0), point(0.037, 0.034, 0.105), point(0.066, 0.022, 0.03), point(0.05, 0.072, 0.01), point(0.026, 0.052, 0.09));
    quad('heron', V(s, 0.5, 0), point(0.066, 0.022, 0.03), point(0.06, 0.03, -0.07), point(0.034, 0.078, -0.07), point(0.05, 0.072, 0.01));
    solid('lamp', 4, [[on(0.045 * s, 0.033, 0.056), 0.012, 0.012, HORN, 'Head'], [on(0.06 * s, 0.033, 0.056), 0.012, 0.012, HORN, 'Head'], [on(0.064 * s, 0.033, 0.056), 0.001, 0.001, HORN, 'Head']]);
  }
  const bill = on(0, -0.006, 0.52);
  const horn = (n) => shade(HORN, [0.82, 1.05, 0.82, 0.5][n]);
  solid('heron', 4, [[on(0, 0.01, 0.12), 0.03, 0.03, horn, 'Head'], [on(0, 0.008, 0.3), 0.019, 0.019, horn, 'Head'], [bill, 0.001, 0.001, paint('#8A6A2E'), 'Head']], { from: Math.PI / 4 });
  for (let i = 0; i < 5; i++) {
    const colour = i === 0 || i === 4 ? BONE : INK;
    for (const n of [1, 2]) {
      const joint = list.find((j) => j.name === `Crest_${i}_${n}`);
      const way = UP.clone().applyQuaternion(joint.turn);
      const long = [0.17, 0.24, 0.3, 0.26, 0.15][i] * (n === 1 ? 1.25 : 1.35);
      blade(joint.name, joint.at.clone().addScaledVector(way, n === 1 ? 0 : -0.015), way, V(i < 2 ? -1 : 1, 0.7, 0), long, n === 1 ? 0.045 : 0.034, () => colour, () => shade(colour, 0.7));
    }
  }
}

function wingsAndLegs(shapes, list) {
  const { solid, blade, rod } = shapes;
  const at = (name) => list.find((j) => j.name === name).at;
  for (const [side, s] of SIDES) {
    const radii = [[0.075, 0.06], [0.06, 0.042], [0.036, 0.03]];
    ['UpperArm', 'Forearm', 'Hand'].forEach((name, i) => {
      const bone = `${name}_${side}`;
      const from = at(bone);
      const to = from.clone().add(V(0, -ARM.pieces[i] - 0.015, 0));
      const colour = i < 2 ? (n) => shade(SOOT, vary(n + i)) : LEGS;
      solid('heron', 6, [[from, radii[i][0], radii[i][0] * 0.7, colour, bone], [to, radii[i][1], radii[i][1] * 0.7, colour, bone]]);
    });
    const palm = at(`Hand_${side}`).clone().add(V(0, -0.14, 0.01));
    for (let i = 0; i < 4; i++) {
      const to = palm.clone().add(V((i - 1.5) * 0.03 - 0.01 * s, -0.13, 0.05 + (i === 3 ? 0.04 : 0)));
      rod(`Hand_${side}`, palm, to, 0.013, 0.003, LEGS, INK, 4);
    }

    for (let i = 0; i < BLADES; i++) {
      const bone = `Blade_${side}_${i}`;
      const root = at(bone);
      const k = bladeShare(i);
      const long = i < 5 ? 0.62 + 0.03 * i : i < 11 ? 0.74 + 0.01 * (i - 5) : 0.8 + 0.035 * Math.sin(((i - 11) / 6) * Math.PI);
      const wide = i < 11 ? 0.15 : 0.125;
      const dark = shade(between(SOOT, INK, k), vary(i));
      // The innermost feathers belong to the lining: pale on both sides, longer than the dark ones over them.
      const lining = i < 2;
      const pale = (t) => between(shade(QUILL, 0.82 + 0.18 * vary(i * 3)), GOLD, smoothstep(0.62, 0.88, t));
      const outer = lining ? (t) => shade(between(pale(t), LINEN, 0.5), 0.6) : (t) => between(dark, TRIM, t > 0.9 ? 0.55 : 0);
      blade(bone, root, V(0, -1, 0), AHEAD, lining ? long + 0.12 : long, wide, pale, outer);
      // Coverts: a shorter, lighter row outside and a linen one inside.
      const covert = shade(between(SOOT, ASH, 0.35 + 0.3 * (i % 2)), vary(i + 5));
      const over = root.clone().add(V(0, 0.05, -0.012));
      blade(bone, over, V(0, -1, -0.02), V(0, 0, -1), 0.34, wide * 1.05, (t) => between(covert, INK, t * 0.5), null, { crease: -0.1 });
      blade(bone, root.clone().add(V(0, 0.04, 0.012)), V(0, -1, 0.02), AHEAD, 0.27, wide, () => shade(LINEN, 0.75 * vary(i + 2)), null, { crease: -0.1 });
    }

    const [hip, ankle, foot] = [`Shin_${side}`, `Tarsus_${side}`, `Toes_${side}`].map(at);
    rod(`Shin_${side}`, hip, ankle, 0.034, 0.022, LEGS, LEGS, 6);
    rod(`Tarsus_${side}`, ankle, foot, 0.022, 0.019, LEGS, shade(LEGS, 0.8), 6);
    solid('heron', 6, [[ankle.clone().add(V(0, 0.03, 0)), 0.018, 0.018, STREAK, `Shin_${side}`], [ankle, 0.032, 0.034, LEGS, `Tarsus_${side}`], [ankle.clone().add(V(0, -0.035, 0)), 0.018, 0.018, STREAK, `Tarsus_${side}`]]);
    for (const k of [0.3, 0.55, 0.8]) {
      const ring = ankle.clone().lerp(foot, k);
      rod(`Tarsus_${side}`, ring, ring.clone().lerp(foot, 0.08), 0.024, 0.024, STREAK, STREAK, 6);
    }
    for (const [degrees, long] of [[-36, 0.19], [0, 0.22], [36, 0.19], [180, 0.11]]) {
      const way = V(Math.sin(degrees * DEG), 0, Math.cos(degrees * DEG));
      const knuckle = foot.clone().addScaledVector(way, long * 0.55).add(V(0, 0, 0));
      const tip = foot.clone().addScaledVector(way, long).add(V(0, -0.018, 0));
      rod(`Toes_${side}`, foot, knuckle, 0.019, 0.015, LEGS, LEGS, 4);
      rod(`Toes_${side}`, knuckle, tip, 0.015, 0.003, LEGS, INK, 4);
    }
  }
}

const COIN = 0.1;
function lanternAndCoin(shapes, list) {
  const { solid, rod, tri } = shapes;
  const at = (name) => list.find((j) => j.name === name).at;
  const top = at('Lantern');
  rod('Cord_1', at('Cord_1'), top, 0.009, 0.009, ROPE);
  const lamp = (part, rows) => solid(part, 4, rows.map(([y, r, colour]) => [top.clone().add(V(0, y, 0)), r, r, colour, 'Lantern']), { from: Math.PI / 4 });
  lamp('heron', [[0, 0.012, BRONZE], [-0.03, 0.03, TRIM], [-0.075, 0.095, BRONZE], [-0.088, 0.095, TRIM], [-0.09, 0.06, BRONZE]]);
  lamp('lamp', [[-0.088, 0.064, GOLD], [-0.24, 0.072, GOLD]]);
  lamp('heron', [[-0.238, 0.07, BRONZE], [-0.24, 0.092, TRIM], [-0.262, 0.092, BRONZE], [-0.285, 0.02, BRONZE]]);
  for (let i = 0; i < 4; i++) {
    const t = (i / 4) * 2 * Math.PI + Math.PI / 4;
    const bar = (y, r) => top.clone().add(V(Math.sin(t) * r, y, Math.cos(t) * r));
    rod('Lantern', bar(-0.08, 0.07), bar(-0.25, 0.078), 0.01, 0.01, BRONZE, BRONZE, 4);
  }

  // Two halves with an S between them, each its own part because each has its own light.
  const middle = at('Coin');
  const curve = Array.from({ length: 13 }, (_, i) => {
    const t = (i / 12) * 2 - 1;
    return new THREE.Vector2(Math.sin(t * Math.PI) * 0.48 * Math.sqrt(1 - t * t) * COIN, t * COIN);
  });
  for (const [part, s, colour] of [['coinLife', 1, GOLD], ['coinDeath', -1, paint('#1C1A1C')]]) {
    const arc = Array.from({ length: 11 }, (_, i) => new THREE.Vector2(Math.cos((i / 12 + 1 / 12) * Math.PI - Math.PI / 2) * COIN * s, Math.sin((i / 12 + 1 / 12) * Math.PI - Math.PI / 2) * COIN));
    const outline = [...curve, ...arc.reverse()];
    const faces = THREE.ShapeUtils.triangulateShape(outline, []);
    for (const z of [1, -1]) {
      for (const face of faces) tri(part, V(0, 0, z), ...face.map((n) => [middle.clone().add(V(outline[n].x, outline[n].y, z * 0.012)), colour, 'Coin']));
    }
  }
  for (let i = 0; i < 16; i++) {
    const [p, q] = [i, i + 1].map((n) => V(Math.sin((n / 16) * 2 * Math.PI), Math.cos((n / 16) * 2 * Math.PI), 0));
    const corner = (way, r, z) => [middle.clone().addScaledVector(way, r).add(V(0, 0, z)), i % 2 ? TRIM : BRONZE, 'Coin'];
    for (const z of [1, -1]) shapes.quad('heron', V(0, 0, z), corner(p, COIN * 0.94, z * 0.016), corner(q, COIN * 0.94, z * 0.016), corner(q, COIN * 1.12, z * 0.012), corner(p, COIN * 1.12, z * 0.012));
    shapes.quad('heron', p, corner(p, COIN * 1.12, 0.012), corner(q, COIN * 1.12, 0.012), corner(q, COIN * 1.12, -0.012), corner(p, COIN * 1.12, -0.012));
  }
}

const ROLES = {
  hips: 'Hips', spine: 'Spine', chest: 'Waist', upperChest: 'Body', neck: 'Neck_4', head: 'Head',
  upperLegL: 'Shin_L', lowerLegL: 'Tarsus_L', footL: 'Toes_L', upperLegR: 'Shin_R', lowerLegR: 'Tarsus_R', footR: 'Toes_R',
};

/** Everything `loadModel` reads from files for the others. */
export function buildHeron(data, levels = [0]) {
  const list = joints();
  const index = new Map(list.map((j, i) => [j.name, i]));
  const shapes = createShapes(index);
  torso(shapes);
  robe(shapes);
  headAndNeck(shapes, list);
  wingsAndLegs(shapes, list);
  lanternAndCoin(shapes, list);
  const parts = [...shapes.parts].map(([name, arrays]) => {
    const geometry = new THREE.BufferGeometry();
    for (const [key, values] of Object.entries(arrays)) {
      const size = key.startsWith('skin') ? 4 : 3;
      geometry.setAttribute(key, key === 'skinIndex' ? new THREE.Uint16BufferAttribute(values, size) : new THREE.Float32BufferAttribute(values, size));
    }
    return { name, geometry };
  });
  const rig = makeRig(list.map((joint) => {
    const up = joint.parent ? list[index.get(joint.parent)] : null;
    const back = joint.turn.clone().invert();
    const upBack = up?.turn.clone().invert();
    return {
      name: joint.name, parent: up ? index.get(joint.parent) : -1,
      p: (up ? joint.at.clone().sub(up.at).applyQuaternion(upBack) : joint.at).toArray(),
      q: (up ? upBack.multiply(joint.turn) : joint.turn).toArray(),
      bindP: joint.at.clone().negate().applyQuaternion(back).toArray(), bindQ: back.toArray(),
    };
  }), ROLES);
  return {
    rig, clips: bake(list, data.clips.required.heron), levels: new Map(levels.map((n) => [n, parts])),
    bones: list.map((joint) => Object.assign(new THREE.Bone(), { name: joint.name })), inverses: list.map(() => new THREE.Matrix4()),
    rest: (name) => list[index.get(name)].at.toArray(),
  };
}

// --------------------------------------------------------------------------------------- avatar

const names = (n, name) => Array.from({ length: n }, (_, i) => name(i));
const FLIP = 0.2;                // seconds for a turn of the coin
const PATIENCE = { look: 5, leg: 11 };       // seconds of standing until she glances aside, until she draws a leg up
const LAMP = new THREE.Color('#FFC76A');
const LIT = { coinLife: new THREE.Color('#F2C76A').multiplyScalar(0.55), coinDeath: new THREE.Color('#8D86A6').multiplyScalar(0.5) };
const POOL = {
  size: 3.2,
  vertex: /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xz * 2.0;
  // Drawn a little closer to the eye than it is, because the ground below it is not flat.
  vec4 at = viewMatrix * modelMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * vec4(at.xyz * 0.985, 1.0);
}`,
  fragment: /* glsl */ `
uniform float uLamp;
varying vec2 vAt;
void main() {
  float d = length(vAt);
  float fall = smoothstep(1.0, 0.0, d);
  gl_FragColor = vec4(vec3(1.0, 0.48, 0.12) * fall * 0.13 * uLamp, 1.0);
}`,
};

/** The warm pool that her lantern throws on the ground. */
function createPool({ render, world }) {
  const light = { value: 1 };
  const material = render.makeFx({ vertex: POOL.vertex, fragment: POOL.fragment, uniforms: { uLamp: light }, blend: 'add' });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material);
  mesh.name = 'lantern pool';
  mesh.userData.share = 'characters';
  mesh.renderOrder = -9;
  mesh.visible = false;
  mesh.scale.setScalar(POOL.size);
  const slope = V(0, 1, 0);
  const normal = { x: 0, y: 1, z: 0 };
  render.fx.add(mesh);
  return {
    light,
    follow(at) {
      const y = world.groundY(at.x, at.z);
      world.normal(at.x, at.z, normal);
      mesh.quaternion.setFromUnitVectors(UP, slope.set(normal.x, normal.y, normal.z));
      mesh.position.set(at.x, y + 0.06, at.z);
      mesh.visible = at.y - y < 2.2;
    },
    dispose() {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}

/** Standing, she glances aside now and then, and after a while draws one leg up. Anything else ends it. */
function wait(avatar, view, dt) {
  const { extra, layers } = avatar;
  const calm = view.alive && !view.down && !view.act && !view.ritual && !view.engaged && !view.targetId && !view.swimming
    && view.speed < 0.05 && !view.ward?.committing && !layers.playing('full') && !layers.playing('upper');
  if (!calm) {
    if (extra.waiting) avatar.stop('base');
    extra.waiting = false;
    extra.stood = 0;
    return;
  }
  const before = extra.stood;
  extra.stood += dt;
  const past = (moment) => before < moment && extra.stood >= moment;
  if (past(PATIENCE.look)) avatar.play('look', { layer: 'base', fade: 0.3 });
  else if (past(PATIENCE.leg)) avatar.play('one_leg', { layer: 'base', hold: true, fade: 0.2 });
  else return;
  extra.waiting = true;
}

const half = new Float32Array(4);
const flame = V(0, 0, 0);

export async function heronPlaceholder(kit, kind) {
  const model = buildHeron(kit.data, kit.levels(true));
  const coin = model.rig.index('Coin');
  const light = model.rig.index('Flame');
  const glow = { lamp: '#FFC76A', coinLife: '#F2C76A', coinDeath: '#8D86A6' };
  return skinnedKind(kit, kind, {
    model, swimDepth: 1.1,
    paint: (name) => ({ variant: 'body', vertexColor: true, glow: glow[name] ? { hex: glow[name] } : null }),
    sockets: {
      Cast_L: 'Cast_L', Cast_R: 'Cast_R', Cast_Chest: 'Cast_Chest', Head: 'Head', Hips: 'Hips', Foot_L: 'Toes_L', Foot_R: 'Toes_R',
      Beak_Tip: 'Beak_Tip', Lantern: 'Flame', Coin: 'Coin', Wing_L: 'Wing_L', Wing_R: 'Wing_R',
    },
    points: [
      'Head', 'Neck_6', 'Neck_3', 'Body', 'Cast_Chest', 'Hips', 'UpperArm_L', 'Forearm_L', 'Hand_L', 'Wing_L', 'UpperArm_R', 'Forearm_R', 'Hand_R', 'Wing_R',
      'Blade_L_7', 'Blade_R_7', 'Skirt_0_2', 'Skirt_2_2', 'Skirt_4_2', 'Skirt_6_2', 'Tarsus_L', 'Tarsus_R', 'Toes_L', 'Toes_R',
    ],
    springs: [
      { stiffness: 30, damping: 6, gravity: 3, air: 1.1, swing: 0.7, bones: names(5, (i) => [`Crest_${i}_1`, `Crest_${i}_2`]) },
      { stiffness: 60, damping: 8, gravity: 4, air: 0.5, swing: 0.4, bones: names(5, (i) => [`Plume_${i}_1`]) },
      { thighs: true, stiffness: 55, damping: 9, gravity: 6, air: 0.5, swing: 0.5, bones: names(PANELS, (i) => names(3, (k) => `Skirt_${i}_${k + 1}`)) },
      { stiffness: 30, damping: 4, gravity: 9, air: 0.35, swing: 0.8, bones: [['Cord_1', 'Lantern'], ['Rope_0_1'], ['Rope_1_1']] },
    ],
    thighs: { thighs: [['Shin_L', 'Tarsus_L'], ['Shin_R', 'Tarsus_R']], radius: 0.06 },
    build(avatar, view) {
      avatar.extra = { lights: new Map(), pool: createPool(kit), stood: 0, waiting: false, coin: view.coin ?? 'life', flipped: -9, lamp: 1 };
      avatar.root.traverse((mesh) => {
        const name = mesh.name.split('.')[0];
        if (glow[name]) avatar.extra.lights.set(name, mesh.material.userData.paint.uGlow.value);
      });
    },
    solve({ rig, pose, layers, extra }) {
      placeBone(rig, light, layers.q, null, pose);
      const k = (kit.frame.now - extra.flipped) / FLIP;
      if (k >= 1) return;
      axisQ(0, 1, 0, smoothstep(0, 1, k) * 2 * Math.PI, half, 0);
      mulQ(pose.q, coin * 4, half, 0, pose.q, coin * 4);
    },
    update(avatar, view, dt) {
      const { extra } = avatar;
      const { now } = kit.frame;
      if (view.coin && view.coin !== extra.coin) {
        extra.coin = view.coin;
        extra.flipped = now;
      }
      wait(avatar, view, dt);
      const since = now - extra.flipped;
      const turned = since < 0.5 ? (extra.coin === 'life' ? 0.6 : -0.4) * (1 - since / 0.5) : 0;
      const casting = view.act?.phase === 'tell' ? 0.35 : 0;
      const lasts = view.alive && !view.down ? 1 + casting + turned : 0.3;
      extra.lamp = damp(extra.lamp, lasts, 9, dt);
      const lamp = extra.lamp * (1 + 0.05 * Math.sin(now * 9 + Math.sin(now * 5.3) * 2));
      extra.lights.get('lamp').copy(LAMP).multiplyScalar(1.5 * lamp);
      const shown = since < FLIP / 2 ? 0.2 : 1;
      for (const [name, side] of [['coinLife', 'life'], ['coinDeath', 'death']]) {
        extra.lights.get(name).copy(LIT[name]).multiplyScalar(extra.coin === side && view.alive && !view.down ? shown : 0.04);
      }
      extra.pool.light.value = lamp * (avatar.gone ? 0 : 1 - avatar.uniforms.uGone.value);
      extra.pool.follow(avatar.socket('Lantern', flame));
    },
    dispose({ extra }) { extra.pool.dispose(); },
  });
}
