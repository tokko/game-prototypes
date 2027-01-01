// The geometry of the mobility spells (TECH 17): where a dash would go and where it would land.
// Pure: preview, AI and the cast itself ask the same function.
import { clamp, lerp } from '../core/math.js';
import { along, facing } from './targeting.js';

const STEP = 0.25;
const HEIGHT = { slide: 0.6, charge: 0.6, flight: 1.2, ride: 0.8, glide: 1.0 };
const DRY_LANDING = ['flight', 'glide', 'leap'];

export const dashType = (spell) => spell.kind.slice('dash.'.length);

export const deep = (ctx, x, z) => ctx.world.waterDepth(x, z) > ctx.tune.move.maxWade && !ctx.onIce(x, z);

const steep = (ctx, x, z) => ctx.world.waterDepth(x, z) <= 0 &&
  ctx.world.normal(x, z).y < Math.cos((ctx.tune.move.maxSlopeDeg * Math.PI) / 180);

/** The ground, or the water's surface where the ground is under it. */
const surfaceY = (ctx, x, z) => ctx.world.groundY(x, z) + ctx.world.waterDepth(x, z);

function free(ctx, a, p) {
  if (!ctx.canStand(p.x, p.z, a) && !(ctx.world.waterDepth(p.x, p.z) > 0 && !deep(ctx, p.x, p.z))) return false;
  const out = ctx.world.resolveCircle(p.x, p.z, a.r, ctx.world.groundY(p.x, p.z));
  return Math.hypot(out.x - p.x, out.z - p.z) < 0.01;
}

/** The nearest free spot within 1.5 m of where a blink or a strike aims. */
function spotNear(ctx, a, target) {
  for (const r of [0, 0.5, 1, 1.5]) {
    for (let i = 0; i < (r ? 8 : 1); i++) {
      const p = along(target, (i / 8) * Math.PI * 2, r);
      if (free(ctx, a, p)) return p;
    }
  }
  return null;
}

/** How high above the start level the path runs at fraction `k`. */
function rise(type, apex, k) {
  if (type === 'leap') return apex * 4 * k * (1 - k);
  if (type === 'flight' || type === 'ride' || type === 'glide') return HEIGHT[type] * Math.min(1, 6 * k * (1 - k));
  return 0;
}

/** How far along the aim the way is open. */
function reach(ctx, a, spell, yaw, distance) {
  const type = dashType(spell);
  const height = HEIGHT[type];
  let previous = { x: a.x, z: a.z, y: surfaceY(ctx, a.x, a.z) };
  // The last level ground: a steep bank no higher than the move itself can be crossed.
  let foot = previous.y;
  for (let s = STEP; s <= distance + 1e-6; s += STEP) {
    const p = along(a, yaw, s);
    p.y = surfaceY(ctx, p.x, p.z);
    const k = s / distance;
    const from = type === 'leap' ? previous.y + 0.5 + rise(type, spell.args.apex, (s - STEP) / distance) : previous.y + height;
    const to = type === 'leap' ? p.y + 0.5 + rise(type, spell.args.apex, k) : p.y + height;
    const solid = ctx.world.segmentHit(previous.x, from, previous.z, p.x, to, p.z, a.r * 0.6);
    const rough = steep(ctx, p.x, p.z);
    if (!rough) foot = p.y;
    const grounded = type === 'slide' || type === 'charge';
    const climbs = type !== 'leap' && rough && p.y > previous.y && (grounded || p.y - foot > height);
    if (solid || climbs || (type === 'charge' && deep(ctx, p.x, p.z))) return Math.max(0, s - STEP);
    previous = p;
  }
  return distance;
}

/** A landing that needs dry ground: up to 3 m further to the shore, else short of the water. */
function ashore(ctx, a, yaw, distance) {
  if (!deep(ctx, ...at(a, yaw, distance))) return distance;
  for (let d = distance + STEP; d <= distance + 3; d += STEP) if (!deep(ctx, ...at(a, yaw, d))) return d;
  let d = distance;
  while (d > 0 && deep(ctx, ...at(a, yaw, d))) d -= STEP;
  return Math.max(0, d);
}

const at = (a, yaw, d) => [a.x + Math.sin(yaw) * d, a.z + Math.cos(yaw) * d];

function samples(ctx, a, type, apex, to) {
  const length = Math.hypot(to.x - a.x, to.z - a.z);
  const n = Math.max(2, Math.ceil(length / STEP) + 1);
  const path = new Float32Array(n * 3);
  const y0 = surfaceY(ctx, a.x, a.z);
  const y1 = surfaceY(ctx, to.x, to.z);
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    const x = lerp(a.x, to.x, k);
    const z = lerp(a.z, to.z, k);
    const flat = type === 'leap' || type === 'blink' || type === 'strike' ? lerp(y0, y1, k) : surfaceY(ctx, x, z);
    path.set([x, flat + rise(type, apex, k), z], i * 3);
  }
  return path;
}

const clearOfWalls = (ctx, a, p) => {
  const out = ctx.world.resolveCircle(p.x, p.z, a.r, ctx.world.groundY(p.x, p.z));
  return Math.hypot(out.x - p.x, out.z - p.z) < 0.01;
};

/** Where a flight broken off at fraction `k` comes down: there, or the nearest point of its way outside any wall. */
export function comeDown(ctx, a, path, k) {
  const p = { x: a.x, y: a.y, z: a.z };
  if (clearOfWalls(ctx, a, p)) return p;
  for (let off = 0.02; off <= 1; off += 0.02) {
    for (const at of [k - off, k + off]) {
      if (at >= 0 && at <= 1 && clearOfWalls(ctx, a, pointOn(path, at, p))) return p;
    }
  }
  return pointOn(path, 0, p);
}

/** Point of a path at fraction `k` of its length. */
export function pointOn(path, k, out = { x: 0, y: 0, z: 0 }) {
  const last = path.length / 3 - 1;
  const f = clamp(k, 0, 1) * last;
  const i = Math.min(last - 1, Math.floor(f));
  const t = f - i;
  out.x = lerp(path[i * 3], path[i * 3 + 3], t);
  out.y = lerp(path[i * 3 + 1], path[i * 3 + 4], t);
  out.z = lerp(path[i * 3 + 2], path[i * 3 + 5], t);
  return out;
}

/**
 * { ok, reason, landing, path, yaw, stopped } for a mobility spell aimed at `aim`. `back` is the spot
 * a second Riftwalk returns to.
 */
export function planDash(ctx, a, spell, aim, back = null) {
  const type = dashType(spell);
  const target = back ?? aim;
  const yaw = facing(a, target);
  let distance = clamp(Math.hypot(target.x - a.x, target.z - a.z), back ? 0 : 2, back ? Infinity : spell.range);
  let stopped = false;
  let landing;
  if (type === 'blink' || type === 'strike') {
    landing = spotNear(ctx, a, along(a, yaw, distance));
  } else {
    const wanted = distance;
    distance = reach(ctx, a, spell, yaw, distance);
    stopped = distance < wanted - 1e-6;
    if (DRY_LANDING.includes(type)) distance = ashore(ctx, a, yaw, distance);
    while (distance > 0 && type !== 'slide' && steep(ctx, ...at(a, yaw, distance))) distance -= STEP;
    landing = along(a, yaw, distance);
    const clear = ctx.world.resolveCircle(landing.x, landing.z, a.r, ctx.world.groundY(landing.x, landing.z));
    landing = { x: clear.x, z: clear.z };
  }
  if (!landing || (!back && Math.hypot(landing.x - a.x, landing.z - a.z) < 0.5)) {
    return { ok: false, reason: 'blocked', landing: null, path: null, yaw, stopped };
  }
  landing.y = surfaceY(ctx, landing.x, landing.z);
  return { ok: true, reason: null, landing, path: samples(ctx, a, type, spell.args.apex ?? 0, landing), yaw, stopped };
}
