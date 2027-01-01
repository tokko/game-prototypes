import { aim, eye } from './combat.js';
import { canStand, floorHeightAt, move, traceWorld, wheelPose } from './geometry.js';
import { layout } from './layout.js';

const RANGE = 6;
const MIN_TRAVEL = 1.25;
const MAX_RISE_OR_DROP = 2.5;
const PERCH_RANGE = 8;
const PERCH_RISE_OR_DROP = 5.5;
const PERCH_AIM_COS = Math.cos(8 * Math.PI / 180);
const LIP_AIM_HEIGHT = 0.07;
const LIP_CLEARANCE = 0.19;
const SURFACE_NUDGE = 1.2;
const OPEN_AIM_NUDGE = 2.6;
const SEARCH_STEP = 0.20;
const FLOOR_EPSILON = 1e-6;
const GUARD_RADIUS = 0.27;
const GUARD_HEIGHT = 1.78;
const floorIds = new Set(layout.floors.map(floor => floor.id));

const floors = layout.floors.map(floor => ({
  ...floor,
  left: floor.x - floor.w / 2,
  right: floor.x + floor.w / 2,
  far: floor.z - floor.d / 2,
  near: floor.z + floor.d / 2,
  slopeX: ((floor.xp ?? floor.y) - (floor.xn ?? floor.y)) / floor.w,
  slopeZ: ((floor.ys ?? floor.y) - (floor.yn ?? floor.y)) / floor.d,
}));
const perches = floors.filter(floor => floor.blinkPerch);

function standsOn(player, floor) {
  return player.x >= floor.left && player.x <= floor.right && player.z >= floor.far && player.z <= floor.near
    && Math.abs(player.y - floorHeightAt(floor, player.x, player.z)) < 0.08;
}

const offsets = [];
const steps = Math.round(OPEN_AIM_NUDGE / SEARCH_STEP);
for (let ix = -steps; ix <= steps; ix++) {
  for (let iz = -steps; iz <= steps; iz++) {
    const distanceSquared = (ix * ix + iz * iz) * SEARCH_STEP ** 2;
    if (distanceSquared <= OPEN_AIM_NUDGE ** 2 + FLOOR_EPSILON) {
      offsets.push({ x: ix * SEARCH_STEP, z: iz * SEARCH_STEP, distanceSquared });
    }
  }
}
offsets.sort((a, b) => a.distanceSquared - b.distanceSquared);

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

function crossesDisk(x, z, dx, dz, near, far, cx, cz, radius) {
  const lengthSquared = dx * dx + dz * dz;
  const along = lengthSquared ? ((cx - x) * dx + (cz - z) * dz) / lengthSquared : 0;
  const t = clamp(along, near, far);
  return (x + dx * t - cx) ** 2 + (z + dz * t - cz) ** 2 < radius ** 2;
}

function crossesRectangle(x, z, dx, dz, near, far, left, right, back, front) {
  if ((!dx && (x < left || x > right)) || (!dz && (z < back || z > front))) return false;
  if (dx) {
    const tx = (left - x) / dx;
    const ux = (right - x) / dx;
    near = Math.max(near, Math.min(tx, ux));
    far = Math.min(far, Math.max(tx, ux));
  }
  if (dz) {
    const tz = (back - z) / dz;
    const uz = (front - z) / dz;
    near = Math.max(near, Math.min(tz, uz));
    far = Math.min(far, Math.max(tz, uz));
  }
  return near <= far;
}

function verticalOverlap(y, dy, height, bottom, top) {
  if (!dy) return y < top && y + height > bottom ? [0, 1] : null;
  const enter = (bottom - y - height) / dy;
  const leave = (top - y) / dy;
  const near = Math.max(0, Math.min(enter, leave));
  const far = Math.min(1, Math.max(enter, leave));
  return near < far ? [near, far] : null;
}

function wheelSweep(from, to, radius, height, wheel) {
  const dz = to.z - from.z;
  for (const board of wheel()) {
    const halfDepth = board.d / 2 + radius;
    const nearZ = board.z - halfDepth;
    const farZ = board.z + halfDepth;
    if (Math.max(from.z, to.z) < nearZ || Math.min(from.z, to.z) > farZ) continue;

    let first = 0;
    let last = 1;
    if (dz) {
      const a = (nearZ - from.z) / dz;
      const b = (farZ - from.z) / dz;
      first = Math.max(0, Math.min(a, b));
      last = Math.min(1, Math.max(a, b));
    }

    // Clip travel to the board's depth. In the board's XY plane, the upright
    // body axis sweeps a parallelogram. Project its horizontal radius onto the
    // board's local axes to include the full width down to the player's feet.
    const cos = Math.cos(board.rz);
    const sin = Math.sin(board.rz);
    const dx = (to.x - from.x) / 2;
    const dy = (to.y - from.y) / 2;
    const x = from.x - board.x + dx * (first + last);
    const y = from.y + height / 2 - board.y + dy * (first + last);
    const centerX = x * cos + y * sin;
    const centerY = y * cos - x * sin;
    const travelX = (dx * cos + dy * sin) * (last - first);
    const travelY = (dy * cos - dx * sin) * (last - first);
    const spine = height / 2;
    const spineX = sin * spine;
    const spineY = cos * spine;
    const halfWidth = board.w / 2 + radius * Math.abs(cos);
    const halfHeight = board.h / 2 + radius * Math.abs(sin);
    if (Math.abs(centerX) > Math.abs(travelX) + Math.abs(spineX) + halfWidth
        || Math.abs(centerY) > Math.abs(travelY) + Math.abs(spineY) + halfHeight) continue;

    // The remaining separating axes are perpendicular to the travel and spine.
    const cross = Math.abs(travelX * spineY - travelY * spineX);
    if (Math.abs(centerX * travelY - centerY * travelX)
        > cross + halfWidth * Math.abs(travelY) + halfHeight * Math.abs(travelX)) continue;
    if (Math.abs(centerX * spineY - centerY * spineX)
        > cross + halfWidth * Math.abs(spineY) + halfHeight * Math.abs(spineX)) continue;
    return true;
  }
  return false;
}

function clearCorridor(from, target, guards, radius, height) {
  const { x, y, z } = from;
  const dx = target.x - x;
  const dy = target.y - y;
  const dz = target.z - z;
  for (const guard of guards) {
    if (!guard.alive) continue;
    const overlap = verticalOverlap(y, dy, height, guard.y, guard.y + GUARD_HEIGHT);
    if (overlap && crossesDisk(x, z, dx, dz, ...overlap, guard.x, guard.z, radius + GUARD_RADIUS)) {
      return false;
    }
  }
  for (const box of layout.blocks) {
    const left = box.x - box.w / 2;
    const right = box.x + box.w / 2;
    const back = box.z - box.d / 2;
    const front = box.z + box.d / 2;
    if (Math.max(x, target.x) + radius <= left || Math.min(x, target.x) - radius >= right
        || Math.max(z, target.z) + radius <= back || Math.min(z, target.z) - radius >= front) continue;
    const overlap = verticalOverlap(y, dy, height, box.y - box.h / 2, box.y + box.h / 2);
    if (!overlap) continue;
    // A disk swept against a box reaches its faces and the four rounded corners.
    if (crossesRectangle(x, z, dx, dz, ...overlap, left - radius, right + radius, back, front)
        || crossesRectangle(x, z, dx, dz, ...overlap, left, right, back - radius, front + radius)) {
      return false;
    }
    for (const cx of [left, right]) {
      for (const cz of [back, front]) {
        if (crossesDisk(x, z, dx, dz, ...overlap, cx, cz, radius)) return false;
      }
    }
  }
  return true;
}

function followsRamp(from, target, guards, tick, radius, height) {
  const count = Math.ceil(Math.hypot(target.x - from.x, target.z - from.z) / 0.16);
  let feet = from;
  for (let step = 1; step <= count; step++) {
    const fraction = step / count;
    const x = from.x + (target.x - from.x) * fraction;
    const z = from.z + (target.z - from.z) * fraction;
    const next = move(feet, { x: x - feet.x, y: 0, z: z - feet.z }, radius, height, tick);
    if (Math.abs(next.x - x) > FLOOR_EPSILON || Math.abs(next.z - z) > FLOOR_EPSILON
        || !clearCorridor(feet, next, guards, radius, height)) return false;
    feet = next;
  }
  return Math.abs(feet.y - target.y) <= FLOOR_EPSILON;
}

function clearPath(player, target, guards, tick, radius, height, wheel, canFollowRamp = true) {
  if (!clearCorridor(player, target, guards, radius, height)) return false;
  const axle = layout.wheel;
  if (Math.max(player.x, target.x) + radius >= axle.x - axle.radius - 0.05
      && Math.min(player.x, target.x) - radius <= axle.x + axle.radius + 0.05
      && Math.max(player.z, target.z) + radius >= axle.z - 0.85
      && Math.min(player.z, target.z) - radius <= axle.z + 0.85
      && wheelSweep(player, target, radius, height, wheel)) return false;

  const left = Math.min(player.x, target.x) - radius;
  const right = Math.max(player.x, target.x) + radius;
  const far = Math.min(player.z, target.z) - radius;
  const near = Math.max(player.z, target.z) + radius;
  const verticalLeg = player.x === target.x && player.z === target.z;
  // The foot ring sits level with the center of the slope. Its uphill half
  // shares the same small support allowance that is used when standing still.
  const slopeLift = verticalLeg ? floors.reduce((highest, floor) =>
    standsOn(player, floor) || standsOn(target, floor)
      ? Math.max(highest, radius * Math.hypot(floor.slopeX, floor.slopeZ)) : highest, 0) : 0;
  const lowLift = canFollowRamp ? radius : 0.02 + slopeLift;
  const lowestTrace = Math.min(player.y, target.y) + lowLift;
  const mayHitSlab = floors.some(floor => {
    if (floor.left > right || floor.right < left || floor.far > near || floor.near < far) return false;
    const highX = floor.slopeX >= 0 ? Math.min(right, floor.right) : Math.max(left, floor.left);
    const highZ = floor.slopeZ >= 0 ? Math.min(near, floor.near) : Math.max(far, floor.far);
    return floorHeightAt(floor, highX, highZ) >= lowestTrace;
  });
  if (!mayHitSlab) return true;

  // Keep the shared ramp and slab checks along the actual travel direction.
  const { x, y, z } = player;
  if (verticalLeg) {
    const top = Math.max(y, target.y) + height;
    for (const floor of floors) {
      // Check the part of each slab closest to the body's axis. Fixed sample
      // directions alone can miss a corner that cuts diagonally into the disk.
      const closestX = clamp(x, floor.left, floor.right);
      const closestZ = clamp(z, floor.far, floor.near);
      if ((closestX - x) ** 2 + (closestZ - z) ** 2 >= radius ** 2) continue;
      if (traceWorld({ x: closestX, y: lowestTrace, z: closestZ }, { x: closestX, y: top, z: closestZ }, tick)) {
        return false;
      }
    }
    return true;
  }

  const dx = target.x - x;
  const dz = target.z - z;
  const length = Math.hypot(dx, dz);
  const sides = [[-dz / length, dx / length], [0, 0], [dz / length, -dx / length]];
  for (const [sideX, sideZ] of sides) {
    for (const lift of [lowLift, height / 2, height - 0.04]) {
      const start = { x: x + sideX * radius, y: y + lift, z: z + sideZ * radius };
      const end = { x: target.x + sideX * radius, y: target.y + lift, z: target.z + sideZ * radius };
      const hit = traceWorld(start, end, tick);
      if (hit) {
        return canFollowRamp && floorIds.has(hit.id) && Math.abs(player.y - target.y) > FLOOR_EPSILON
          && followsRamp(player, target, guards, tick, radius, height);
      }
    }
  }
  return true;
}

function closestRimPoint(source, dir, a, b) {
  const ex = b.x - a.x;
  const ey = b.y - a.y;
  const ez = b.z - a.z;
  const sx = source.x - a.x;
  const sy = source.y - a.y;
  const sz = source.z - a.z;
  const edgeInAim = ex * dir.x + ey * dir.y + ez * dir.z;
  const sourceInAim = sx * dir.x + sy * dir.y + sz * dir.z;
  const span = ex * ex + ey * ey + ez * ez - edgeInAim * edgeInAim;
  const fraction = span > FLOOR_EPSILON
    ? clamp((ex * sx + ey * sy + ez * sz - edgeInAim * sourceInAim) / span, 0, 1)
    : (edgeInAim >= 0 ? 1 : 0);
  return { x: a.x + ex * fraction, y: a.y + ey * fraction, z: a.z + ez * fraction };
}

function aimedPerchPoints(floor, source, dir) {
  const corners = [
    [floor.left, floor.far], [floor.right, floor.far],
    [floor.right, floor.near], [floor.left, floor.near],
  ].map(([x, z]) => ({ x, z, y: floorHeightAt(floor, x, z) + LIP_AIM_HEIGHT }));
  const points = corners.map((corner, index) => closestRimPoint(source, dir, corner, corners[(index + 1) % 4]));
  const vertical = dir.y - floor.slopeX * dir.x - floor.slopeZ * dir.z;
  if (Math.abs(vertical) > FLOOR_EPSILON) {
    const distance = (floorHeightAt(floor, source.x, source.z) + LIP_AIM_HEIGHT - source.y) / vertical;
    const x = source.x + dir.x * distance;
    const z = source.z + dir.z * distance;
    if (distance > 0 && x >= floor.left && x <= floor.right && z >= floor.far && z <= floor.near) {
      points.push({ x, y: source.y + dir.y * distance, z });
    }
  }
  return points;
}

function perchPath(player, target, guards, tick, radius, height, wheel, ascents, landingSlope) {
  // Lift outside the roof footprint, clear the lip, then settle onto the deck.
  const clearance = Math.max(player.y, target.y) + Math.max(LIP_CLEARANCE, landingSlope * radius + 0.04);
  const highStart = { x: player.x, y: clearance, z: player.z };
  const highEnd = { x: target.x, y: clearance, z: target.z };
  if (!ascents.has(clearance)) {
    ascents.set(clearance, clearPath(player, highStart, guards, tick, radius, height, wheel, false));
  }
  return ascents.get(clearance)
    && clearPath(highStart, highEnd, guards, tick, radius, height, wheel, false)
    && clearPath(highEnd, target, guards, tick, radius, height, wheel, false);
}

function aimedPerches(player, source, dir, tick) {
  const anchors = [];
  for (const floor of perches) {
    if (standsOn(player, floor)) continue;
    const gapX = player.x - clamp(player.x, floor.left, floor.right);
    const gapZ = player.z - clamp(player.z, floor.far, floor.near);
    if (gapX * gapX + gapZ * gapZ > PERCH_RANGE ** 2) continue;

    for (const point of aimedPerchPoints(floor, source, dir)) {
      const dx = point.x - source.x;
      const dy = point.y - source.y;
      const dz = point.z - source.z;
      const distance = Math.hypot(dx, dy, dz);
      if (distance > PERCH_RANGE + SURFACE_NUDGE) continue;
      const alignment = (dx * dir.x + dy * dir.y + dz * dir.z) / distance;
      if (!(alignment >= PERCH_AIM_COS) || traceWorld(source, point, tick)) continue;
      anchors.push({ floor, point, alignment, distance });
    }
  }
  return anchors.sort((a, b) => b.alignment - a.alignment || a.distance - b.distance);
}

function perchLanding({ floor, point }, player, guards, tick, radius, height, wheel, ascents) {
  const landingSlope = Math.hypot(floor.slopeX, floor.slopeZ);
  for (const offset of offsets) {
    if (offset.distanceSquared > SURFACE_NUDGE ** 2 + FLOOR_EPSILON) break;
    const x = point.x + offset.x;
    const z = point.z + offset.z;
    if (x < floor.left || x > floor.right || z < floor.far || z > floor.near) continue;
    const y = floorHeightAt(floor, x, z);
    const dy = y - player.y;
    const horizontal = (x - player.x) ** 2 + (z - player.z) ** 2;
    if (horizontal < MIN_TRAVEL ** 2 || horizontal + dy * dy > PERCH_RANGE ** 2 + FLOOR_EPSILON
        || Math.abs(dy) > PERCH_RISE_OR_DROP) continue;
    const target = { x, y, z };
    if (perchPath(player, target, guards, tick, radius, height, wheel, ascents, landingSlope)
        && canStand(target, radius, height, tick)) {
      return target;
    }
  }
  return null;
}

export function getBlinkTarget({ player, guards, tick, phase }, radius, height) {
  if (!player.cinders || phase !== 'playing') return null;

  const source = eye(player);
  const dir = aim(player.yaw, player.pitch);
  let boards;
  const wheel = () => boards ??= wheelPose(tick);
  const anchors = aimedPerches(player, source, dir, tick);
  const ascents = new Map();
  for (const anchor of anchors) {
    const target = perchLanding(anchor, player, guards, tick, radius, height, wheel, ascents);
    if (target) return target;
  }
  if (anchors.length || dir.y > 0.28) return null;

  const limit = { x: source.x + dir.x * RANGE, y: source.y + dir.y * RANGE, z: source.z + dir.z * RANGE };
  const hit = traceWorld(source, limit, tick);
  const focus = hit?.point ?? limit;
  const nudge = hit ? SURFACE_NUDGE : OPEN_AIM_NUDGE;
  const nearbyFloors = floors.filter(floor =>
    (!floor.blinkPerch || standsOn(player, floor))
    && focus.x + nudge >= floor.left && focus.x - nudge <= floor.right
    && focus.z + nudge >= floor.far && focus.z - nudge <= floor.near);

  if (!nearbyFloors.length) return null;
  const projectedY = hit ? focus.y : focus.y - player.eyeHeight;
  for (const offset of offsets) {
    if (offset.distanceSquared > nudge ** 2 + FLOOR_EPSILON) break;
    const x = focus.x + offset.x;
    const z = focus.z + offset.z;
    const dx = x - player.x;
    const dz = z - player.z;
    const travelSquared = dx * dx + dz * dz;
    if (travelSquared < MIN_TRAVEL ** 2 || travelSquared > RANGE ** 2 + FLOOR_EPSILON
        || dx * dir.x + dz * dir.z <= 0) continue;

    let best = null;
    let bestHeightError = Infinity;
    for (const floor of nearbyFloors) {
      if (x < floor.left || x > floor.right || z < floor.far || z > floor.near) continue;
      const y = floorHeightAt(floor, x, z);
      const dy = y - player.y;
      const heightError = Math.abs(y - projectedY);
      if (Math.abs(dy) > MAX_RISE_OR_DROP || travelSquared + dy * dy > RANGE ** 2 + FLOOR_EPSILON
          || heightError >= bestHeightError) continue;

      const target = { x, y, z };
      if (clearPath(player, target, guards, tick, radius, height, wheel) && canStand(target, radius, height, tick)) {
        best = target;
        bestHeightError = heightError;
      }
    }
    if (best) return best;
  }
  return null;
}
