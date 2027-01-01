import { traceWorld } from './geometry.js';

export const DT = 1 / 60;
const GUARD_GRAVITY = 13.5;
const BOW_GRAVITY = 5.5;
const CROSSBOW_GRAVITY = 3.0;
const BOW_SPEED = 48;
const CROSSBOW_SPEED = 57;
const GUARD_CROSSBOW_SPEED = 42;
const BOW_ZERO = 25;
const CROSSBOW_ZERO = 26;
// Match the rendered canal surface and its visible extent.
const WATER_Y = -1.52;
const WATER_HALF_SPAN = 75;
const DRAW_TIME = 1.08;
const RELOAD_TICKS = 108;
const NOCK_TICKS = 33;
const KNIFE_TICKS = 29;
const KNIFE_CONTACT_TICKS = 11;
const KNIFE_REACH = 1.58;
const GUARD_STRIDE = 1.48;
const NEAR_MISS_RADIUS = 0.39;
const SINGLE_LUNG_TICKS = 240;
const DOUBLE_LUNG_TICKS = 90;
const EXHAUSTED_WOUND_TICKS = 72;
const RECOVERABLE_WOOD_KINDS = new Set(['bridge', 'crate', 'landing', 'loft', 'post', 'roof', 'screen', 'stair']);
const RECOVERABLE_WOOD_WALLS = new Set(['loft-back', 'loft-east-wall']);

const volume = (part, x, y, z, width, height, depth, side) => (
  { part, x, y, z, width, height, depth, side }
);
// The rig faces local +Z, with anatomical left on +X. These volumes follow its
// standing proportions and separate the body shell from penetrable internal zones.
const HEAD = volume('head', 0, 1.674, 0.012, 0.118, 0.146, 0.136);
const FACE = volume('head', 0, 1.590, 0.058, 0.101, 0.094, 0.089);
const HELMET = volume('head', 0, 1.731, 0.005, 0.146, 0.093, 0.154);
const COURIER_CAP = volume('head', -0.015, 1.727, -0.015, 0.127, 0.073, 0.127);
const NECK = volume('neck', 0, 1.533, 0.010, 0.074, 0.069, 0.080);
const GUARD_BODY = [
  NECK,
  volume('body', 0, 1.307, 0.002, 0.237, 0.218, 0.170),
  volume('body', 0, 1.087, 0, 0.181, 0.218, 0.144),
  volume('body', 0, 0.906, 0, 0.204, 0.147, 0.150),
];
for (const [sign, side] of [[1, 'left'], [-1, 'right']]) {
  GUARD_BODY.push(
    volume('arm', sign * 0.249, 1.271, 0.024, 0.102, 0.220, 0.121, side),
    volume('arm', sign * 0.278, 1.030, 0.086, 0.079, 0.194, 0.123, side),
    volume('arm', sign * 0.289, 0.841, 0.121, 0.057, 0.089, 0.095, side),
    volume('leg', sign * 0.104, 0.714, 0.013, 0.101, 0.260, 0.136, side),
    volume('leg', sign * 0.105, 0.316, 0.003, 0.075, 0.241, 0.091, side),
    volume('leg', sign * 0.105, 0.071, 0.054, 0.076, 0.080, 0.145, side),
  );
}
const HEART = volume('heart', 0.074, 1.246, 0.046, 0.066, 0.078, 0.062);
const LUNGS = [
  volume('lung', 0.129, 1.323, 0.010, 0.086, 0.131, 0.101, 'left'),
  volume('lung', -0.129, 1.323, 0.010, 0.086, 0.131, 0.101, 'right'),
];

const pointAt = (p, direction, distance) => ({
  x: p.x + direction.x * distance,
  y: p.y + direction.y * distance,
  z: p.z + direction.z * distance,
});
const difference = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const unit = (v) => pointAt({ x: 0, y: 0, z: 0 }, v, 1 / (Math.hypot(v.x, v.y, v.z) || 1));

export function aim(yaw, pitch = 0) {
  const horizontal = Math.cos(pitch);
  return { x: Math.sin(yaw) * horizontal, y: Math.sin(pitch), z: -Math.cos(yaw) * horizontal };
}

export const eye = (p) => ({ x: p.x, y: p.y + p.eyeHeight, z: p.z });
export const heightPoint = (p, height) => ({ x: p.x, y: p.y + height, z: p.z });
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export function rearReach(player, guard, reach, tick) {
  const offset = difference(player, guard);
  offset.y = 0;
  const separation = Math.hypot(offset.x, offset.z);
  if (separation < 0.05 || separation > reach || Math.abs(player.y - guard.y) > 0.64) return false;
  const towardPlayer = unit(offset);
  return dot(aim(guard.yaw), towardPlayer) < -0.46
    && dot(aim(player.yaw), towardPlayer) < -0.60
    && !traceWorld(eye(player), heightPoint(guard, 1.14), tick);
}

// A sphere in scaled coordinates is an ellipsoid in world space.
function ellipsoidTime(a, delta, c, width, height, depth = width) {
  const x = (a.x - c.x) / width;
  const y = (a.y - c.y) / height;
  const z = (a.z - c.z) / depth;
  const dx = delta.x / width;
  const dy = delta.y / height;
  const dz = delta.z / depth;
  const exterior = x * x + y * y + z * z - 1;
  if (exterior <= 0) return 0;
  const speedSquared = dx * dx + dy * dy + dz * dz;
  const approach = x * dx + y * dy + z * dz;
  const discriminant = approach * approach - speedSquared * exterior;
  if (speedSquared < 1e-10 || approach >= 0 || discriminant < 0) return Infinity;
  const contact = (-approach - Math.sqrt(discriminant)) / speedSquared;
  return contact <= 1 ? contact : Infinity;
}

function playerHit(a, delta, actor, scale) {
  const head = ellipsoidTime(a, delta, heightPoint(actor, 1.63 * scale), 0.18, 0.207 * scale);
  const torso = ellipsoidTime(a, delta, heightPoint(actor, 1.065 * scale), 0.30, 0.465 * scale);
  const legs = ellipsoidTime(a, delta, heightPoint(actor, 0.40 * scale), 0.218, 0.37 * scale);
  const body = Math.min(torso, legs);
  return head < body ? { t: head, part: 'head' } : { t: body, part: 'body' };
}

function guardAxes(guard) {
  const sin = Math.sin(guard.yaw);
  const cos = Math.cos(guard.yaw);
  return (v) => ({ x: -cos * v.x - sin * v.z, y: v.y, z: sin * v.x - cos * v.z });
}

const volumeHit = (a, delta, v) => ellipsoidTime(a, delta, v, v.width, v.height, v.depth);

function smooth(value, start, end) {
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

function guardFootstep(phase, weight, running) {
  const stance = 0.56;
  const span = stance * GUARD_STRIDE;
  if (phase < stance) return { z: weight * span * (0.5 - phase / stance), lift: 0 };
  const swing = (phase - stance) / (1 - stance);
  const progress = swing * swing * (3 - 2 * swing);
  const toeOff = -GUARD_STRIDE * (1 - stance) * swing * (1 - swing) * (1 - 2 * swing);
  return {
    z: weight * (span * (progress - 0.5) + toeOff),
    lift: weight * (0.105 + 0.105 * running) * Math.sin(swing * Math.PI) ** 1.5,
  };
}

export function guardStridePose(speed, distance, weight = 1) {
  const phase = (distance / GUARD_STRIDE) % 1;
  const footWeight = smooth(speed, 0.04, 0.94) * weight;
  const run = smooth(speed, 1.5, 2.85) * weight;
  const step = [guardFootstep(phase, footWeight, run), guardFootstep((phase + 0.5) % 1, footWeight, run)];
  const reach = Math.max(Math.abs(step[0].z), Math.abs(step[1].z));
  const sway = Math.sin(phase * Math.PI * 2) * footWeight;
  return { phase, footWeight, run, step, reach, sway };
}

export function guardWoundPose(guard, tick, weight = 1) {
  const lungs = guard.lungs ?? 0;
  const deadline = guard.collapseTick;
  const remaining = deadline == null ? Infinity : Math.max(0, deadline - tick) * DT;
  const duration = (lungs === 3 ? DOUBLE_LUNG_TICKS : SINGLE_LUNG_TICKS) * DT;
  const onset = smooth(duration - remaining, 0, 0.15);
  const distress = lungs ? onset * (0.32 + 0.68 * (1 - smooth(remaining, 0.13, duration - 0.20))) * weight : 0;
  const failing = deadline == null ? 0 : (1 - smooth(remaining, 0.08, lungs ? 0.84 : 1.18)) * weight;
  const gasp = distress * Math.max(0, Math.sin(Math.min(tick, deadline ?? tick) * 0.18));
  const side = lungs === 1 ? 1 : lungs === 2 ? -1 : 0;
  const torsoYaw = -side * distress * 0.22;
  return {
    distress, failing, gasp,
    drop: 0.135 * distress + 0.145 * failing - 0.027 * gasp,
    torsoPitch: 0.50 * distress - 0.16 * gasp + 0.20 * failing,
    torsoYaw,
    torsoRoll: -side * distress * 0.21,
    headPitch: 0.17 * distress - 0.17 * gasp + 0.17 * failing,
    headYaw: -torsoYaw * 0.38,
    headRoll: -side * distress * 0.10,
  };
}

function inverseEuler(x, y, z) {
  const cx = Math.cos(x), sx = Math.sin(x);
  const cy = Math.cos(y), sy = Math.sin(y);
  const cz = Math.cos(z), sz = Math.sin(z);
  return (v) => {
    const py = v.y * cx + v.z * sx;
    const pz = v.z * cx - v.y * sx;
    const px = v.x * cy - pz * sy;
    return { x: px * cz + py * sz, y: py * cz - px * sz, z: v.x * sy + pz * cy };
  };
}

function inverseJoint(ray, pivotY, pitch, yaw, roll, drop = 0, shiftX = 0, shiftZ = 0) {
  const rotate = inverseEuler(pitch, yaw, roll);
  const from = rotate({ x: ray.from.x - shiftX, y: ray.from.y + drop - pivotY, z: ray.from.z - shiftZ });
  from.y += pivotY;
  return { from, along: rotate(ray.along) };
}

function guardHeadJoints(guard, tick, viewer) {
  const { footWeight, run, reach, sway } = guardStridePose(guard.speed, guard.distance);
  const idle = 1 - footWeight;
  const seconds = tick * DT;
  const breath = Math.sin(seconds * 2.67 + guard.x * 0.21);
  const wound = guardWoundPose(guard, tick);
  const hitAge = guard.hit ? (tick - guard.hit.tick) * DT : 1;
  const recoil = smooth(hitAge, 0, 0.078) * (1 - smooth(hitAge, 0.084, 0.30));
  const stagger = smooth(hitAge, 0, 0.065) * (1 - smooth(hitAge, 0.16, 0.55));
  const incident = guard.hit ? guardAxes(guard)(guard.hit.dir) : { x: 0, z: 0 };
  const side = guard.hit?.side === 'left' ? 1 : guard.hit?.side === 'right' || incident.x < 0 ? -1 : 1;
  const limp = Number(Boolean(guard.legWounds & 1)) - Number(Boolean(guard.legWounds & 2));
  const attention = guard.lungs ? 0 : smooth(guard.awareness, 0.06, 0.43);
  const follow = guard.lungs ? 0 : smooth(guard.awareness, 0.32, 0.85);
  const scanning = !guard.lungs && (guard.mode === 'investigate' || guard.mode === 'patrol');
  const scan = scanning ? Math.sin(seconds * (guard.mode === 'investigate' ? 3.2 : 1.25)) : 0;
  const lookingAtPlayer = !guard.lungs && guard.seesPlayer && viewer;
  const bearing = lookingAtPlayer ? guard.yaw - Math.atan2(viewer.x - guard.x, guard.z - viewer.z) : 0;
  const sightTurn = Math.max(-0.88, Math.min(0.88, Math.atan2(Math.sin(bearing), Math.cos(bearing))));
  const searching = !lookingAtPlayer && (guard.sense === 'search' || guard.sense === 'sound');
  const searchTurn = scan * (searching ? 0.76 : 0.13 + 0.4 * attention);
  const stun = smooth(guard.stun, 0, 0.53);
  const attackProgress = guard.attackProgress ?? 0;
  const swing = guard.attackKind === 'melee'
    ? smooth(attackProgress, 0, 0.64) * (1 - smooth(attackProgress, 0.77, 1.1)) : 0;

  const drop = reach * reach * 0.73 + run * 0.053 + stun * 0.09 + stagger * 0.19
    + idle * (0.007 + breath * 0.005) + wound.drop + Math.abs(limp * sway) * 0.034;
  const hipX = sway * 0.025 + side * (0.024 * recoil + 0.085 * stagger) - limp * footWeight * 0.034;
  const hipZ = 0.014 * footWeight + (0.044 * recoil + 0.15 * stagger) * incident.z;
  const torsoYaw = -sway * 0.25 + (lookingAtPlayer ? sightTurn : scan * 0.58) * follow * 0.41
    - side * (0.13 * recoil + 0.35 * stagger) + 0.20 * swing + wound.torsoYaw;
  return [
    [0.93, 0.07 * run, sway * 0.13, -side * 0.06 * recoil, drop, hipX, hipZ],
    [1.05, 0.14 * run + 0.13 * stun - (0.21 * recoil + 0.32 * stagger) * incident.z
      + 0.18 * stagger - idle * breath * 0.017 + wound.torsoPitch, torsoYaw,
    side * (0.05 * recoil - 0.26 * stagger) + wound.torsoRoll - limp * footWeight * 0.10],
    [1.53, -0.06 * run + 0.17 * stun - 0.23 * recoil * incident.z
      + (guard.sense === 'body' ? 0.19 * attention : 0) + wound.headPitch,
    -torsoYaw * 0.38 + (lookingAtPlayer ? sightTurn * (0.56 + attention * 0.44) : searchTurn) - side * 0.21 * recoil,
    side * (0.16 * recoil + 0.18 * stagger) + wound.headRoll],
  ];
}

function guardHeadCenter(guard, tick, viewer) {
  let point = { x: HEAD.x, y: HEAD.y, z: HEAD.z };
  const joints = guardHeadJoints(guard, tick, viewer);
  for (let i = joints.length - 1; i >= 0; i--) {
    const [pivot, pitch, yaw, roll, drop = 0, shiftX = 0, shiftZ = 0] = joints[i];
    const cx = Math.cos(pitch), sx = Math.sin(pitch);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cz = Math.cos(roll), sz = Math.sin(roll);
    const y = point.y - pivot;
    const tx = point.x * cz - y * sz;
    const ty = point.x * sz + y * cz;
    const tz = -tx * sy + point.z * cy;
    point = {
      x: tx * cy + point.z * sy + shiftX,
      y: ty * cx - tz * sx + pivot - drop,
      z: ty * sx + tz * cx + shiftZ,
    };
  }
  const sin = Math.sin(guard.yaw);
  const cos = Math.cos(guard.yaw);
  return { x: guard.x - cos * point.x + sin * point.z, y: guard.y + point.y, z: guard.z - sin * point.x - cos * point.z };
}

function guardRays(a, delta, guard, tick, viewer) {
  const local = guardAxes(guard);
  const neutral = { from: local(difference(a, guard)), along: local(delta) };
  const head = guardHeadJoints(guard, tick, viewer).reduce((ray, joint) => inverseJoint(ray, ...joint), neutral);
  if (guard.collapseTick == null) return { neutral, torso: neutral, head };
  const pose = guardWoundPose(guard, tick);
  const torso = inverseJoint(neutral, 1.05, pose.torsoPitch, pose.torsoYaw, pose.torsoRoll, pose.drop);
  return { neutral, torso, head };
}

function headTime(ray, guard) {
  return Math.min(
    volumeHit(ray.from, ray.along, HEAD), volumeHit(ray.from, ray.along, FACE),
    volumeHit(ray.from, ray.along, guard.role === 'courier' ? COURIER_CAP : HELMET),
  );
}

function guardHit(a, delta, guard, tick, viewer) {
  if (Math.abs(a.x - guard.x) > Math.abs(delta.x) + 0.65
      || Math.abs(a.z - guard.z) > Math.abs(delta.z) + 0.65
      || Math.max(a.y, a.y + delta.y) < guard.y
      || Math.min(a.y, a.y + delta.y) > guard.y + 1.86) return null;
  const rays = guardRays(a, delta, guard, tick, viewer);
  let t = headTime(rays.head, guard);
  let entry = t < Infinity ? HEAD : null;
  for (const shape of GUARD_BODY) {
    const ray = shape.part === 'leg' ? rays.neutral : rays.torso;
    const contact = volumeHit(ray.from, ray.along, shape);
    if (contact < t) {
      t = contact;
      entry = shape;
    }
  }
  return entry && { t, part: entry.part, side: entry.side };
}

function firstHit(state, shot, a, b) {
  const delta = difference(b, a);
  const world = traceWorld(a, b, state.tick);
  let nearest = world && { ...world, part: 'world', target: null };
  for (const guard of state.guards) {
    if (!guard.alive || guard.id === shot.ownerId) continue;
    const hit = guardHit(a, delta, guard, state.tick, state.player);
    if (hit && hit.t < (nearest?.t ?? Infinity)) {
      nearest = { ...hit, point: pointAt(a, delta, hit.t), target: guard };
    }
  }
  if (shot.ownerId !== 'player') {
    const hit = playerHit(a, delta, state.player, state.player.eyeHeight / 1.62);
    if (hit.t < (nearest?.t ?? Infinity)) {
      nearest = { ...hit, point: pointAt(a, delta, hit.t), target: state.player };
    }
  }
  return nearest;
}

function guardInjury(state, shot, hit, dir) {
  const penetration = shot.weapon === 'crossbow' ? 0.68 : 0.094 + 0.54 * shot.draw;
  const depthLimit = traceWorld(hit.point, pointAt(hit.point, dir, penetration), state.tick);
  const range = penetration * (depthLimit?.t ?? 1);
  const delta = pointAt({ x: 0, y: 0, z: 0 }, dir, range);
  const { head, torso } = guardRays(hit.point, delta, hit.target, state.tick, state.player);
  const heartTime = volumeHit(torso.from, torso.along, HEART);
  const skullTime = headTime(head, hit.target);
  const neckTime = volumeHit(torso.from, torso.along, NECK);
  let lungs = 0;
  for (let index = 0; index < LUNGS.length; index++) {
    if (volumeHit(torso.from, torso.along, LUNGS[index]) < Infinity) lungs |= 1 << index;
  }
  const vital = Math.min(skullTime, neckTime, heartTime);
  let part = hit.part;
  if (vital < Infinity) part = vital === skullTime ? 'head' : vital === neckTime ? 'neck' : 'heart';
  else if (lungs) part = 'lung';
  return { part, entryPart: hit.part, side: hit.side, lungs };
}

function muzzle(player, weapon) {
  const bow = weapon === 'bow';
  const forward = aim(player.yaw, player.pitch);
  const right = aim(player.yaw + Math.PI / 2);
  const up = aim(player.yaw, player.pitch + Math.PI / 2);
  const tip = pointAt(eye(player), forward, bow ? 0.976 : 0.67);
  return pointAt(pointAt(tip, right, bow ? 0.130 : 0.010), up, bow ? -0.110 : -0.040);
}

function firePlayerMissile(state, events, noises, weapon, draw = 1) {
  const { player } = state;
  const bow = weapon === 'bow';
  const fullSpeed = bow ? BOW_SPEED : CROSSBOW_SPEED;
  const gravity = bow ? BOW_GRAVITY : CROSSBOW_GRAVITY;
  const origin = eye(player);
  const tip = muzzle(player, weapon);
  const sight = aim(player.yaw, player.pitch);
  const zero = pointAt(origin, sight, bow ? BOW_ZERO : CROSSBOW_ZERO);
  const offset = difference(zero, tip);
  const rangeSquared = dot(offset, offset);
  const launchEnergy = fullSpeed * fullSpeed - gravity * offset.y;
  // Solve the low ballistic arc to a fixed point on the sight line. A rushed draw
  // changes launch speed alone, so it still falls short of its full-draw zero.
  const timeSquared = 2 * rangeSquared
    / (launchEnergy + Math.sqrt(launchEnergy * launchEnergy - gravity ** 2 * rangeSquared));
  const dir = unit({ ...offset, y: offset.y + 0.5 * gravity * timeSquared });
  const speed = bow ? 13 + (BOW_SPEED - 13) * draw : fullSpeed;
  launch(state, events, noises, weapon, 'player', origin, tip, dir, speed, draw);
}

function playerDamage(state, events, amount, weapon, point, dir, sourceId) {
  const player = state.player;
  player.hp = Math.max(0, player.hp - amount);
  events.push({ type: 'hurt', damage: amount, hp: player.hp, weapon, pos: point, dir, sourceId });
  if (player.hp === 0) {
    state.phase = 'lost';
    state.reason = 'You fell before reaching the spillway.';
  }
}

function killGuard(state, guard) {
  guard.hp = 0;
  guard.alive = false;
  guard.mode = 'dead';
  guard.speed = 0;
  guard.bellProgress = 0;
  guard.attackKind = null;
  guard.attackProgress = 0;
  guard.deathTick = state.tick;
}

function delayCollapse(state, guard, ticks) {
  guard.collapseTick = Math.min(guard.collapseTick ?? Infinity, state.tick + ticks);
}

function woundGuard(state, shot, guard, impact) {
  const { tick, point, dir, part, entryPart, side, lungs, weapon } = impact;
  guard.hit = { tick, point, dir, part, entryPart, side, lungs, weapon };
  if (part === 'head' || part === 'neck' || part === 'heart') {
    killGuard(state, guard);
    return true;
  }

  const sideBit = side === 'left' ? 1 : 2;
  if (entryPart === 'arm') guard.armWounds = (guard.armWounds ?? 0) | sideBit;
  if (entryPart === 'leg') guard.legWounds = (guard.legWounds ?? 0) | sideBit;
  if (lungs) {
    const previousLungs = guard.lungs ?? 0;
    guard.lungs = previousLungs | lungs;
    if (guard.lungs !== previousLungs) {
      delayCollapse(state, guard, guard.lungs === 3 ? DOUBLE_LUNG_TICKS : SINGLE_LUNG_TICKS);
    }
  }
  const strength = shot.weapon === 'crossbow' ? 1 : 0.25 + 0.75 * shot.draw;
  const limit = part === 'arm' || part === 'leg' ? 32 : 43;
  guard.hp = Math.max(1, guard.hp - Math.round(limit * strength));
  if (guard.hp === 1) delayCollapse(state, guard, EXHAUSTED_WOUND_TICKS);
  guard.staggerUntil = Math.max(guard.staggerUntil ?? 0, tick + (lungs ? 24 : 16));
  return false;
}

export function advanceGuardWounds(state, events) {
  for (const guard of state.guards) {
    if (!guard.alive || guard.collapseTick == null || state.tick < guard.collapseTick) continue;
    guard.collapseSpeed = guard.speed;
    killGuard(state, guard);
    events.push({ type: 'collapse', targetId: guard.id, pos: heightPoint(guard, 0) });
  }
}

function impact(state, events, noises, shot, hit, velocity) {
  const { point, part, target } = hit;
  const dir = unit(velocity);
  const targetId = target === state.player ? 'player' : target?.id ?? null;
  const recoverable = shot.ownerId === 'player'
    && Boolean(target || RECOVERABLE_WOOD_KINDS.has(hit.kind) || RECOVERABLE_WOOD_WALLS.has(hit.id));
  const record = {
    id: shot.id, ownerId: shot.ownerId, weapon: shot.weapon, point, dir, part, targetId,
    tick: state.tick, recoverable,
  };
  if (!target) {
    record.kind = hit.kind;
    record.worldId = hit.id;
  }
  let lethal = false;
  if (target === state.player) {
    playerDamage(state, events, part === 'head' ? 46 : 34, shot.weapon, point, dir, shot.ownerId);
  } else if (target) {
    const {
      x, y, z, yaw, speed, distance, mode, awareness, attackKind, attackProgress, stun,
      lungs, collapseTick, legWounds, armWounds, sense, seesPlayer,
    } = target;
    record.targetPose = {
      x, y, z, yaw, speed, distance, mode, awareness, attackKind, attackProgress, stun,
      lungs, collapseTick, legWounds, armWounds, sense, seesPlayer,
    };
    Object.assign(record, guardInjury(state, shot, hit, dir));
    lethal = woundGuard(state, shot, target, record);
  }
  if (target !== state.player) state.impacts.push(record);
  events.push({ type: 'impact', ...record, lethal });
  const radius = target ? (lethal ? 2.8 : 5.5) : (hit.id?.startsWith('wheel-') ? 7 : 4);
  noises.push({ pos: point, radius, kind: 'impact', sourceId: shot.ownerId === 'player' ? null : shot.ownerId });
}

function launch(state, events, noises, weapon, ownerId, origin, tip, dir, speed, draw = 1) {
  const id = `missile-${++state.missileId}`;
  const vel = pointAt({ x: 0, y: 0, z: 0 }, dir, speed);
  const shot = { id, weapon, ownerId, pos: tip, vel, draw, firedTick: state.tick };
  if (ownerId === 'player') shot.nearMissed = new Set();
  events.push({ type: 'shot', id, weapon, ownerId, pos: tip, vel: { ...vel }, dir, draw });
  const obstruction = firstHit(state, shot, origin, tip);
  if (obstruction) {
    impact(state, events, noises, shot, obstruction, vel);
  } else {
    state.projectiles.push(shot);
  }
}

function hearNearMisses(state, shot, next, hit, stop, noises) {
  if (!shot.nearMissed) return;
  const start = shot.pos;
  const delta = difference(next, start);
  const lengthSquared = dot(delta, delta);
  for (const guard of state.guards) {
    if (!guard.alive || hit?.target === guard || shot.nearMissed.has(guard.id)
        || Math.abs(start.x - guard.x) > Math.abs(delta.x) + 1.04
        || Math.abs(start.z - guard.z) > Math.abs(delta.z) + 1.04) continue;
    const head = guardHeadCenter(guard, state.tick, state.player);
    const t = dot(difference(head, start), delta) / lengthSquared;
    if (t <= 0 || t >= stop) continue;
    const pos = pointAt(start, delta, t);
    if (distance(head, pos) > NEAR_MISS_RADIUS || traceWorld(pos, head, state.tick)) continue;
    // Let a direct graze continuing into the next sweep produce only its impact.
    const continuation = pointAt({ x: 0, y: 0, z: 0 }, unit(delta), NEAR_MISS_RADIUS);
    if (guardHit(pos, continuation, guard, state.tick, state.player)) continue;
    shot.nearMissed.add(guard.id);
    noises.push({ pos, radius: 2, kind: 'near-miss', targetId: guard.id });
  }
}

export function advanceProjectiles(state, events, noises) {
  state.projectiles = state.projectiles.filter((shot) => {
    if (state.phase !== 'playing') return true;
    const gravity = shot.ownerId === 'player'
      ? (shot.weapon === 'bow' ? BOW_GRAVITY : CROSSBOW_GRAVITY)
      : GUARD_GRAVITY;
    const next = pointAt(shot.pos, shot.vel, DT);
    next.y -= 0.5 * gravity * DT * DT;
    const hit = firstHit(state, shot, shot.pos, next);
    if (shot.pos.y > WATER_Y && next.y <= WATER_Y) {
      const t = (shot.pos.y - WATER_Y) / (shot.pos.y - next.y);
      if (t < (hit?.t ?? Infinity)) {
        const point = pointAt(shot.pos, difference(next, shot.pos), t);
        if (Math.abs(point.x) <= WATER_HALF_SPAN && Math.abs(point.z) <= WATER_HALF_SPAN) {
          hearNearMisses(state, shot, next, hit, t, noises);
          const dir = unit({ ...shot.vel, y: shot.vel.y - gravity * DT * t });
          events.push({ type: 'splash', id: shot.id, ownerId: shot.ownerId, weapon: shot.weapon, point, dir });
          return false;
        }
      }
    }
    hearNearMisses(state, shot, next, hit, hit?.t ?? 1, noises);
    if (hit) {
      const velocity = { ...shot.vel, y: shot.vel.y - gravity * DT * hit.t };
      impact(state, events, noises, shot, hit, velocity);
      return false;
    }
    if (state.tick - shot.firedTick > 180 || next.y < -12) return false;
    shot.pos = next;
    shot.vel.y -= gravity * DT;
    return true;
  });
}

export function takedownTarget(state) {
  const { player } = state;
  if (state.phase !== 'playing' || state.knifeReadyTick > state.tick) return null;
  let target = null;
  let nearest = KNIFE_REACH;
  for (const guard of state.guards) {
    const separation = distance(guard, player);
    if (!guard.alive || separation > nearest || !rearReach(player, guard, KNIFE_REACH, state.tick)) continue;
    target = guard;
    nearest = separation;
  }
  return target;
}

function knifeContact(state, events, noises) {
  const { player } = state;
  const target = state.guards.find(({ id }) => id === state.knifeTargetId);
  state.knifeTargetId = null;
  if (!target?.alive || distance(target, player) > KNIFE_REACH || !rearReach(player, target, KNIFE_REACH, state.tick)) {
    events.push({ type: 'knife', stage: 'miss', pos: eye(player), targetId: null });
    return;
  }
  const dir = unit(difference(heightPoint(target, 1.14), eye(player)));
  const point = pointAt(heightPoint(target, 1.14), dir, -0.25);
  target.hit = { tick: state.tick, point, dir, part: 'body', weapon: 'knife' };
  killGuard(state, target);
  events.push({ type: 'knife', stage: 'hit', pos: point, point, dir, targetId: target.id });
  noises.push({ pos: point, radius: 2.2, kind: 'impact' });
}

export function coolWeapons(state, events, noises) {
  const { player } = state;
  if (state.reloadTick && state.tick >= state.reloadTick) {
    state.reloadTick = 0;
    player.bolts--;
    player.loaded = true;
    events.push({ type: 'reload', stage: 'complete', pos: eye(player) });
  }
  if (state.knifeContactTick && state.tick >= state.knifeContactTick) {
    state.knifeContactTick = 0;
    knifeContact(state, events, noises);
  }
  player.reload = Math.max(0, state.reloadTick - state.tick) * DT;
  player.cooldown = Math.max(0, state.readyTick - state.tick) * DT;
}

function cancelWeapon(state) {
  state.drawing = false;
  state.player.draw = 0;
  state.player.reload = 0;
  state.reloadTick = 0;
}

export function updateDraw(state, fire) {
  if (state.drawing && fire) state.player.draw = Math.min(1, state.player.draw + DT / DRAW_TIME);
}

function startReload(state, events, noises, action) {
  const { player } = state;
  if (player.weapon !== 'crossbow' || player.loaded || player.reload > 0) return;
  if (!player.bolts) {
    events.push({ type: 'reject', action, reason: 'No bolts left.' });
    return;
  }
  const pos = eye(player);
  state.reloadTick = state.tick + RELOAD_TICKS;
  player.reload = RELOAD_TICKS * DT;
  events.push({ type: 'reload', stage: 'start', pos });
  noises.push({ pos, radius: 12, kind: 'reload' });
}

export function weaponEdge(state, events, noises, edge) {
  const player = state.player;
  const position = eye(player);
  const reject = (reason) => events.push({ type: 'reject', action: edge, reason });
  if (state.knifeReadyTick > state.tick && edge !== 'cancel') return;
  switch (edge) {
    case 'cancel':
      state.drawing = false;
      player.draw = 0;
      return;
    case 'bow':
    case 'crossbow':
      if (edge === player.weapon) return;
      cancelWeapon(state);
      player.weapon = edge;
      events.push({ type: 'equip', weapon: edge });
      return;
    case 'knife': {
      const target = takedownTarget(state);
      if (!target) return;
      cancelWeapon(state);
      state.knifeReadyTick = state.tick + KNIFE_TICKS;
      state.readyTick = Math.max(state.readyTick, state.knifeReadyTick);
      player.cooldown = (state.readyTick - state.tick) * DT;
      state.knifeContactTick = state.tick + KNIFE_CONTACT_TICKS;
      state.knifeTargetId = target.id;
      events.push({ type: 'knife', stage: 'start', pos: position, targetId: target.id });
      return;
    }
    case 'reload':
      startReload(state, events, noises, edge);
      return;
    case 'fireDown':
      if (player.cooldown > 0 || player.reload > 0) return;
      if (player.weapon === 'bow') {
        if (!player.arrows) return reject('No arrows left.');
        state.drawing = true;
      } else if (player.weapon === 'crossbow') {
        if (!player.loaded) {
          startReload(state, events, noises, edge);
          return;
        }
        player.loaded = false;
        firePlayerMissile(state, events, noises, 'crossbow');
        noises.push({ pos: position, radius: 11, kind: 'crossbow' });
      }
      return;
    case 'fireUp': {
      if (!state.drawing) return;
      const draw = player.draw;
      state.drawing = false;
      player.draw = 0;
      if (draw < 0.15) return reject('Draw the string farther.');
      player.arrows--;
      state.readyTick = state.tick + NOCK_TICKS;
      player.cooldown = NOCK_TICKS * DT;
      firePlayerMissile(state, events, noises, 'bow', draw);
      return;
    }
  }
}

export function guardCrossbowAim(guard, player) {
  const origin = heightPoint(guard, 1.39);
  const target = heightPoint(player, player.eyeHeight * 0.71);
  const time = distance(origin, target) / GUARD_CROSSBOW_SPEED;
  const lead = { ...target, y: target.y + 0.5 * GUARD_GRAVITY * time * time };
  const dir = unit(difference(lead, origin));
  return { origin, target, dir, tip: pointAt(origin, dir, 0.38) };
}

export function guardAttack(state, events, noises, guard, kind) {
  if (state.phase !== 'playing') return;
  const player = state.player;
  const shot = kind === 'melee' ? null : guardCrossbowAim(guard, player);
  const origin = shot?.origin ?? heightPoint(guard, 1.39);
  const target = shot?.target ?? heightPoint(player, player.eyeHeight * 0.71);
  if (traceWorld(origin, target, state.tick)) return;
  if (!shot) {
    if (distance(origin, target) > 1.72) return;
    playerDamage(state, events, 28, 'melee', target, unit(difference(target, origin)), guard.id);
    return;
  }
  launch(state, events, noises, 'crossbow', guard.id, origin, shot.tip, shot.dir, GUARD_CROSSBOW_SPEED);
  noises.push({ pos: origin, radius: 11, kind: 'crossbow', sourceId: guard.id });
}
