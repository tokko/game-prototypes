// Who is where: queries over actors, aim points and the shapes spells are aimed with.
import { clamp } from '../core/math.js';
import { contains, distanceTo } from '../core/shapes.js';
import { DT } from '../core/constants.js';

export const DEG = Math.PI / 180;

export const standing = (a) => a.alive && !a.down;
/** The starting speed of a shove that friction brings to rest after `metres`. */
export const pushSpeed = (ctx, metres) => (metres * (1 - Math.exp(-ctx.tune.combat.friction * DT))) / DT;
export const byId = (ctx, id) => (id ? ctx.state.actors.find((a) => a.id === id) ?? null : null);
export const enemiesOf = (ctx, side) => ctx.state.actors.filter((a) => a.side !== side && standing(a));
export const alliesOf = (ctx, side) => ctx.state.actors.filter((a) => a.side === side && standing(a));
export const inShape = (list, shape) => list.filter((a) => contains(shape, a.x, a.z, a.r));
export const touches = (shape, a) => contains(shape, a.x, a.z, a.r);

export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const yawTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
export const along = (from, yaw, d) => ({ x: from.x + Math.sin(yaw) * d, z: from.z + Math.cos(yaw) * d });

export const disc = (p, r) => ({ type: 'disc', x: p.x, z: p.z, r });
export const capsule = (a, b, r) => ({ type: 'capsule', ax: a.x, az: a.z, bx: b.x, bz: b.z, r });
export const sector = (p, yaw, deg, r, r0) => ({ type: 'sector', x: p.x, z: p.z, yaw, half: (deg * DEG) / 2, r, r0: r0 ?? 0 });

export function nearest(list, p, range = Infinity) {
  let best = null;
  let at = range;
  for (const a of list) {
    const d = Math.hypot(a.x - p.x, a.z - p.z);
    if (d <= at) {
      best = a;
      at = d;
    }
  }
  return best;
}

/** Facing from `a` towards the aim; keeps the actor's facing when the aim is on top of him. */
export const facing = (a, aim) => (Math.hypot(aim.x - a.x, aim.z - a.z) > 0.01 ? yawTo(a, aim) : a.yaw);

/** The aim pulled in to between `least` and `range` metres from `a`. */
export function aimWithin(a, aim, range, least = 0) {
  return along(a, facing(a, aim), clamp(Math.hypot(aim.x - a.x, aim.z - a.z), least, range));
}

/** The actor the player means: the given id, else the one of `list` nearest to the aim. */
export function underCursor(list, aim, targetId, reach) {
  return (targetId && list.find((a) => a.id === targetId)) || nearest(list, aim, reach);
}

/** Targets of a jumping bolt: the one aimed at, then each nearest one still unvisited. */
export function chainTargets(list, from, aim, targetId, range, jump, count) {
  const inReach = list.filter((a) => distance(from, a) <= range + a.r);
  let next = underCursor(inReach, aim, targetId, 6);
  const found = [];
  while (next && found.length < count) {
    found.push(next);
    next = nearest(list.filter((a) => !found.includes(a)), next, jump);
  }
  return found;
}

/** True when two shapes overlap: the one is sampled as discs and measured against the other. */
export function overlaps(a, b) {
  if (a.type === 'multi') return a.items.some((item) => overlaps(item, b));
  if (b.type === 'multi') return b.items.some((item) => overlaps(a, item));
  if (b.type === 'disc') return distanceTo(a, b.x, b.z) <= b.r;
  // Both ways round, or a shape smaller than the other's sample spacing slips through.
  return samples(a).some(([x, z, r]) => distanceTo(b, x, z) <= r) || samples(b).some(([x, z, r]) => distanceTo(a, x, z) <= r);
}

function samples(s) {
  if (s.type === 'disc') return [[s.x, s.z, s.r]];
  if (s.type === 'capsule') {
    const n = Math.max(1, Math.ceil(Math.hypot(s.bx - s.ax, s.bz - s.az) / Math.max(0.3, s.r)));
    return Array.from({ length: n + 1 }, (_, i) => [s.ax + ((s.bx - s.ax) * i) / n, s.az + ((s.bz - s.az) * i) / n, s.r]);
  }
  if (s.type === 'sector') {
    const out = [[s.x, s.z, 0.1]];
    for (const f of [0.35, 0.7, 1]) {
      for (let i = -2; i <= 2; i++) {
        const yaw = s.yaw + (s.half * i) / 2;
        out.push([s.x + Math.sin(yaw) * s.r * f, s.z + Math.cos(yaw) * s.r * f, 0.1]);
      }
    }
    return out;
  }
  if (s.type === 'ring') {
    return Array.from({ length: 16 }, (_, i) => {
      const yaw = (i / 16) * Math.PI * 2;
      const r = (s.r + s.r0) / 2;
      return [s.x + Math.sin(yaw) * r, s.z + Math.cos(yaw) * r, (s.r - s.r0) / 2];
    });
  }
  const out = [];
  for (let i = 0; i < s.pts.length; i += 2) out.push([s.pts[i], s.pts[i + 1], 0.1]);
  out.push([out.reduce((k, p) => k + p[0], 0) / out.length, out.reduce((k, p) => k + p[1], 0) / out.length, 0.1]);
  return out;
}
