import { layout, routeNodes } from './layout.js';

const epsilon = 1e-6;
const stepHeight = 0.22;
const navRadius = 0.30;
const navHeight = 1.78;
const slabDepths = { stone: 0.4, bridge: 0.24, loft: 0.28, landing: 0.24, stair: 0.28 };
const floors = layout.floors.map(floor => ({
  ...floor,
  left: floor.x - floor.w / 2,
  right: floor.x + floor.w / 2,
  near: floor.z + floor.d / 2,
  far: floor.z - floor.d / 2,
  slopeX: floor.xn === undefined ? 0 : (floor.xp - floor.xn) / floor.w,
  slopeZ: floor.yn === undefined ? 0 : (floor.ys - floor.yn) / floor.d,
  depth: floor.thickness ?? slabDepths[floor.kind],
}));
const perches = floors.filter(floor => floor.blinkPerch);
const nodes = routeNodes.map(([x, y, z]) => ({ x, y, z }));

export function floorHeightAt(floor, x, z) {
  const slopeX = floor.slopeX ?? ((floor.xp ?? floor.y) - (floor.xn ?? floor.y)) / floor.w;
  const slopeZ = floor.slopeZ ?? ((floor.ys ?? floor.y) - (floor.yn ?? floor.y)) / floor.d;
  return (floor.xn ?? floor.yn ?? floor.y) + (x - (floor.left ?? floor.x - floor.w / 2)) * slopeX
    + (z - (floor.far ?? floor.z - floor.d / 2)) * slopeZ;
}

function covers(floor, x, z) {
  return x >= floor.left - epsilon && x <= floor.right + epsilon
    && z >= floor.far - epsilon && z <= floor.near + epsilon;
}

export function floorAt(x, z) {
  let height = null;
  for (const floor of floors) {
    if (!floor.blinkPerch && covers(floor, x, z)) {
      const top = floorHeightAt(floor, x, z);
      height = height === null ? top : Math.max(top, height);
    }
  }
  return height;
}

function perchAt(p) {
  return perches.find(floor => covers(floor, p.x, p.z) && Math.abs(floorHeightAt(floor, p.x, p.z) - p.y) <= 0.025);
}

export function onBlinkPerch(p) {
  return Boolean(perchAt(p));
}

export function inShade(p) {
  return !onBlinkPerch(p) && layout.shade.some(shade => Math.abs(p.x - shade.x) <= shade.w / 2
    && Math.abs(p.z - shade.z) <= shade.d / 2);
}

const wheelPeriod = 390;
const wheelStartAngle = 0.09;
const wheelParts = [
  { id: 'wheel-hub', offset: 0, angle: 0, w: 1.08, h: 1.08, d: 1.68, kind: 'hub' },
];
for (let index = 0; index < 9; index++) {
  const angle = index * Math.PI * 2 / 9;
  wheelParts.push(
    { id: `wheel-spoke-${index}`, offset: 2.4, angle, w: 4.12, h: 0.17, d: 0.24, kind: 'spoke' },
    { id: `wheel-paddle-${index}`, offset: 3.48, angle, w: 2.25, h: 0.44, d: 1.24, kind: 'paddle' },
  );
}
for (let index = 0; index < 24; index++) {
  const angle = (index + 0.5) * Math.PI * 2 / 24;
  for (const side of [-1, 1]) {
    wheelParts.push({
      id: `wheel-rim-${side}-${index}`, offset: layout.wheel.radius * Math.cos(Math.PI / 24) - 0.15,
      angle, z: side * 0.56, w: 0.22, h: 1.19, d: 0.14, kind: 'rim',
    });
  }
}

export function wheelPose(tick) {
  const { x, y, z } = layout.wheel;
  const spin = wheelStartAngle - ((tick % wheelPeriod) / wheelPeriod) * Math.PI * 2;
  return wheelParts.map(part => {
    const rz = part.angle + spin;
    return {
      id: part.id, kind: part.kind,
      x: x + part.offset * Math.cos(rz), y: y + part.offset * Math.sin(rz), z: z + (part.z ?? 0),
      w: part.w, h: part.h, d: part.d, rz,
    };
  });
}

function diskOverlaps(p, radius, block) {
  const dx = Math.max(0, Math.abs(p.x - block.x) - block.w / 2);
  const dz = Math.max(0, Math.abs(p.z - block.z) - block.d / 2);
  return dx * dx + dz * dz < radius * radius;
}

function boxLocal(p, box) {
  const dx = p.x - box.x;
  const dy = p.y - box.y;
  const cos = Math.cos(box.rz);
  const sin = Math.sin(box.rz);
  return { x: dx * cos + dy * sin, y: dy * cos - dx * sin, z: p.z - box.z };
}

function overlapsWheel(p, radius, height, tick) {
  const wheel = layout.wheel;
  if (Math.abs(p.z - wheel.z) > 0.85 + radius
      || Math.abs(p.x - wheel.x) > wheel.radius + radius
      || p.y > wheel.y + wheel.radius || p.y + height < wheel.y - wheel.radius) return false;
  for (const board of wheelPose(tick)) {
    const a = boxLocal({ ...p, y: p.y + radius }, board);
    const b = boxLocal({ ...p, y: p.y + Math.max(radius, height - radius) }, board);
    if (clipBox(a, b, board.w / 2 + radius, board.h / 2 + radius, board.d / 2 + radius) !== null) return true;
  }
  return false;
}

function supportedNear(p, x, z) {
  return floors.some(floor => covers(floor, x, z) && Math.abs(floorHeightAt(floor, x, z) - p.y) <= stepHeight + epsilon);
}

function hasRoom(p, radius, height, tick) {
  const supportRadius = radius * 0.71;
  if (!supportedNear(p, p.x - supportRadius, p.z)
      || !supportedNear(p, p.x + supportRadius, p.z)
      || !supportedNear(p, p.x, p.z - supportRadius)
      || !supportedNear(p, p.x, p.z + supportRadius)) return false;
  return hasClearance(p, radius, height, tick);
}

function hasClearance(p, radius, height, tick) {
  for (const block of layout.blocks) {
    if (block.y + block.h / 2 <= p.y + epsilon || block.y - block.h / 2 >= p.y + height) continue;
    if (diskOverlaps(p, radius, block)) return false;
  }
  for (const floor of floors) {
    if (!diskOverlaps(p, radius, floor)) continue;
    const x = Math.max(floor.left, Math.min(floor.right, p.x));
    const z = Math.max(floor.far, Math.min(floor.near, p.z));
    const top = floorHeightAt(floor, x, z);
    if (top <= p.y + stepHeight || top - floor.depth >= p.y + height) continue;
    // At a shared ridge the body reaches the other slope before its feet do.
    const support = floor.blinkPerch ? perchAt(p) : null;
    if (!support || !covers(support, x, z) || Math.abs(floorHeightAt(support, x, z) - top) > 0.025) return false;
  }
  return !overlapsWheel(p, radius, height, tick);
}

export function canStand(p, radius, height, tick) {
  return floors.some(floor => covers(floor, p.x, p.z) && Math.abs(floorHeightAt(floor, p.x, p.z) - p.y) <= 0.025)
    && hasRoom(p, radius, height, tick);
}

function walkTo(p, x, z, radius, height, tick) {
  let best = null;
  for (const floor of floors) {
    if (!covers(floor, x, z)) continue;
    const y = floorHeightAt(floor, x, z);
    if (Math.abs(y - p.y) > stepHeight + epsilon || (best && y <= best.y)) continue;
    const next = { x, y, z };
    if (hasRoom(next, radius, height, tick)) best = next;
  }
  return best;
}

export function move(p, delta, radius, height, tick) {
  const count = Math.ceil(Math.hypot(delta.x, delta.z) / 0.17);
  if (count === 0) return { ...p };
  const dx = delta.x / count;
  const dz = delta.z / count;
  let next = { ...p };
  for (let index = 0; index < count; index++) {
    const diagonal = walkTo(next, next.x + dx, next.z + dz, radius, height, tick);
    if (diagonal) {
      next = diagonal;
    } else {
      if (dx) next = walkTo(next, next.x + dx, next.z, radius, height, tick) ?? next;
      if (dz) next = walkTo(next, next.x, next.z + dz, radius, height, tick) ?? next;
    }
  }
  return next;
}

function clearDropColumn(landing, edge, support, radius, height) {
  const top = edge.y + height;
  for (const block of layout.blocks) {
    if (block.y + block.h / 2 > landing.y + epsilon && block.y - block.h / 2 < top
        && diskOverlaps(landing, radius, block)) return false;
  }
  for (const floor of floors) {
    if (floor === support || !diskOverlaps(landing, radius, floor)) continue;
    const x = Math.max(floor.left, Math.min(floor.right, landing.x));
    const z = Math.max(floor.far, Math.min(floor.near, landing.z));
    const surface = floorHeightAt(floor, x, z);
    const rise = radius * Math.hypot(floor.slopeX, floor.slopeZ);
    if (surface + rise > landing.y + stepHeight && surface - rise - floor.depth < top) return false;
  }
  // A falling player can't wait for the wheel to turn clear after stepping off.
  const wheel = layout.wheel;
  return Math.abs(landing.x - wheel.x) > wheel.radius + radius
    || Math.abs(landing.z - wheel.z) > 0.85 + radius
    || landing.y > wheel.y + wheel.radius || top < wheel.y - wheel.radius;
}

export function dropOff(p, delta, radius, height, tick) {
  const roof = perchAt(p);
  const travel = Math.hypot(delta.x, delta.z);
  if (!roof || travel < epsilon) return null;

  const dx = delta.x / travel;
  const dz = delta.z / travel;
  const u = dx ? ((dx > 0 ? roof.right : roof.left) - p.x) / dx : Infinity;
  const v = dz ? ((dz > 0 ? roof.near : roof.far) - p.z) / dz : Infinity;
  const boundary = Math.min(u, v);
  const normalSpeed = Math.abs(u < v ? dx : dz);
  if (normalSpeed < 0.45 || (boundary - travel) * normalSpeed > radius * 0.71 + epsilon) return null;

  const y = Math.max(p.y, floorHeightAt(roof, p.x + boundary * dx, p.z + boundary * dz));
  // Give the east mill's narrow gap to the bank enough space for the whole body.
  for (let beyond = radius + 0.04; beyond <= radius + 0.64; beyond += 0.10) {
    const along = boundary + beyond / normalSpeed;
    const edge = { x: p.x + along * dx, y, z: p.z + along * dz };
    if (diskOverlaps(edge, radius, roof)) continue;

    let support = null;
    let landing = null;
    for (const floor of floors) {
      if (!covers(floor, edge.x, edge.z)) continue;
      const lower = floorHeightAt(floor, edge.x, edge.z);
      if (lower >= y - stepHeight) {
        support = null;
        break;
      }
      if (y - lower > 5.5 || (landing && lower <= landing.y)) continue;
      support = floor;
      landing = { ...edge, y: lower };
    }
    if (!support || !canStand(landing, radius, height, tick)
        || !clearDropColumn(landing, edge, support, radius, height)) continue;

    const count = Math.ceil(along / 0.10);
    for (let index = 1; index <= count; index++) {
      const t = index / count;
      if (!hasClearance({
        x: p.x + (edge.x - p.x) * t,
        y: p.y + (edge.y - p.y) * t,
        z: p.z + (edge.z - p.z) * t,
      }, radius, height, tick)) return null;
    }
    return { edge, landing };
  }
  return null;
}

// Each axis clips the segment against one pair of parallel planes.
function clipSlabs(axes) {
  let enter = 0;
  let leave = 1;
  for (const [a, b, low, high] of axes) {
    const delta = b - a;
    if (Math.abs(delta) < epsilon) {
      if (a < low || a > high) return null;
      continue;
    }
    const first = (low - a) / delta;
    const last = (high - a) / delta;
    enter = Math.max(enter, Math.min(first, last));
    leave = Math.min(leave, Math.max(first, last));
    if (enter > leave) return null;
  }
  return enter;
}

function clipBox(a, b, halfWidth, halfHeight, halfDepth) {
  return clipSlabs([
    [a.x, b.x, -halfWidth, halfWidth],
    [a.y, b.y, -halfHeight, halfHeight],
    [a.z, b.z, -halfDepth, halfDepth],
  ]);
}

export function traceWorld(a, b, tick, ignoreFloorId) {
  let nearest = null;
  function record(t, shape) {
    if (t === null || (nearest && nearest.t <= t)) return;
    nearest = {
      t, id: shape.id, kind: shape.kind,
      point: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t },
    };
  }
  for (const block of layout.blocks) {
    record(clipSlabs([
      [a.x, b.x, block.x - block.w / 2, block.x + block.w / 2],
      [a.y, b.y, block.y - block.h / 2, block.y + block.h / 2],
      [a.z, b.z, block.z - block.d / 2, block.z + block.d / 2],
    ]), block);
  }
  for (const mill of layout.mills) {
    const slope = mill.rise / (mill.w / 2);
    for (const side of [-1, 1]) {
      const z = mill.z + side * mill.d / 2;
      const ridge = mill.eaveY + mill.rise;
      record(clipSlabs([
        [a.x, b.x, mill.x - mill.w / 2, mill.x + mill.w / 2],
        [a.y, b.y, mill.eaveY, ridge],
        [a.z, b.z, z - 0.06, z + 0.06],
        [a.y + (a.x - mill.x) * slope, b.y + (b.x - mill.x) * slope, -Infinity, ridge],
        [a.y - (a.x - mill.x) * slope, b.y - (b.x - mill.x) * slope, -Infinity, ridge],
      ]), { id: `${mill.id}-gable-${side < 0 ? 'north' : 'south'}`, kind: 'wall' });
    }
  }
  for (const floor of floors) {
    if (floor.id === ignoreFloorId) continue;
    record(clipSlabs([
      [a.x, b.x, floor.left, floor.right],
      [a.y - floorHeightAt(floor, a.x, a.z), b.y - floorHeightAt(floor, b.x, b.z), -floor.depth, 0],
      [a.z, b.z, floor.far, floor.near],
    ]), floor);
  }
  const wheel = layout.wheel;
  const region = clipSlabs([
    [a.x, b.x, wheel.x - wheel.radius - 0.05, wheel.x + wheel.radius + 0.05],
    [a.y, b.y, wheel.y - wheel.radius - 0.05, wheel.y + wheel.radius + 0.05],
    [a.z, b.z, wheel.z - 0.85, wheel.z + 0.85],
  ]);
  if (region !== null && (!nearest || region < nearest.t)) {
    for (const board of wheelPose(tick)) {
      record(clipBox(boxLocal(a, board), boxLocal(b, board), board.w / 2, board.h / 2, board.d / 2), board);
    }
  }
  return nearest;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function directWalk(a, b) {
  const count = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.17));
  let feet = a;
  for (let index = 1; index <= count; index++) {
    const fraction = index / count;
    feet = walkTo(feet, a.x + (b.x - a.x) * fraction, a.z + (b.z - a.z) * fraction, navRadius, navHeight, 0);
    if (!feet) return false;
  }
  return Math.abs(feet.y - b.y) <= 0.025;
}

function buildLinks() {
  return nodes.map((node, source) => nodes.flatMap((other, target) => {
    if (source === target || !directWalk(node, other)) return [];
    return [{ target, cost: distance(node, other) }];
  }));
}

export function route(a, b) {
  if (!canStand(b, navRadius, navHeight, 0)) return [];
  if (directWalk(a, b)) return [{ ...b }];
  const costs = nodes.map(node => directWalk(a, node) ? distance(a, node) : Infinity);
  const remaining = new Set(nodes.keys());
  const from = Array(nodes.length).fill(-1);
  while (remaining.size !== 0) {
    let best = -1;
    let estimate = Infinity;
    for (const index of remaining) {
      const score = costs[index] + distance(nodes[index], b);
      if (score < estimate) {
        estimate = score;
        best = index;
      }
    }
    if (best === -1) return [];
    remaining.delete(best);
    if (directWalk(nodes[best], b)) {
      const result = [{ ...b }];
      for (let index = best; index !== -1; index = from[index]) result.push({ ...nodes[index] });
      return result.reverse();
    }
    for (const link of links[best]) {
      if (!remaining.has(link.target)) continue;
      const cost = costs[best] + link.cost;
      if (cost < costs[link.target]) {
        costs[link.target] = cost;
        from[link.target] = best;
      }
    }
  }
  return [];
}

const links = buildLinks();
