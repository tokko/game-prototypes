// Borran's Bulwark: an arc of 100 degrees that stops what crosses it from outside, for a quarter
// of a mana per point, and sends shots back in its first moment.
import { angleDelta, clamp, lerp } from '../core/math.js';
import { EPS, newId, send } from './state.js';
import { byId } from './targeting.js';

const view = (b) => ({ id: b.id, owner: b.owner, x: b.x, y: b.y, z: b.z, yaw: b.yaw });

export function raiseBulwark(ctx, owner, at, yaw) {
  const rules = ctx.tune.bulwark;
  dropGuard(ctx, owner, 'replaced');
  const b = {
    id: newId(ctx), owner: owner.id, x: at.x, y: ctx.world.groundY(at.x, at.z), z: at.z, yaw, r: rules.radius,
    half: (rules.arcDeg * Math.PI) / 360, h: rules.height, t0: ctx.time, perfectUntil: ctx.time + rules.perfect,
    until: ctx.time + rules.dur, absorbed: 0, side: owner.side,
  };
  ctx.state.bulwarks.push(b);
  owner.cd.bulwark = { readyAt: ctx.time + rules.cd, dur: rules.cd };
  send(ctx, 'bulwark.raise', view(b));
}

function end(ctx, b, why) {
  ctx.state.bulwarks.splice(ctx.state.bulwarks.indexOf(b), 1);
  send(ctx, 'bulwark.end', { ...view(b), why });
}

export function dropGuard(ctx, owner, why = 'broken') {
  for (const b of ctx.state.bulwarks.filter((x) => x.owner === owner.id)) end(ctx, b, why);
}

export function updateBulwarks(ctx) {
  for (const b of [...ctx.state.bulwarks]) if (ctx.time >= b.until - EPS) end(ctx, b, 'expired');
}

/** Where the way a -> c enters the arc from outside: the fraction of the way, or null. */
export function crossing(b, ax, az, cx, cz) {
  const dx = cx - ax;
  const dz = cz - az;
  const fx = ax - b.x;
  const fz = az - b.z;
  const a = dx * dx + dz * dz;
  const half = fx * dx + fz * dz;
  const out = fx * fx + fz * fz - b.r * b.r;
  if (out <= 0 || a < 1e-9) return null;
  const root = half * half - a * out;
  if (root < 0) return null;
  const t = (-half - Math.sqrt(root)) / a;
  if (t < 0 || t > 1) return null;
  const angle = angleDelta(b.yaw, Math.atan2(fx + dx * t, fz + dz * t));
  return Math.abs(angle) <= b.half ? { t, angle } : null;
}

/** Takes what Borran's mana pays for; returns the damage that passes. */
function absorb(ctx, b, at, damage, perfect) {
  const owner = byId(ctx, b.owner);
  const price = ctx.data.spells.bulwark.args.manaPerPoint;
  const free = ctx.state.freeCasts;
  const taken = free ? damage : Math.min(damage, owner.mana / price);
  if (!free) owner.mana = Math.max(0, owner.mana - taken * price);
  b.absorbed += taken;
  const plates = ctx.tune.bulwark.plates;
  const plate = clamp(Math.floor(((at.angle + b.half) / (2 * b.half)) * plates), 0, plates - 1);
  send(ctx, 'bulwark.absorb', { id: b.id, owner: b.owner, amount: taken, perfect, plate, x: at.x, y: at.y, z: at.z });
  if (!free && owner.mana <= EPS) end(ctx, b, 'dry');
  return damage - taken;
}

/** A melee or ritual hit coming from `from`: returns what of `damage` still reaches the victim. */
export function guard(ctx, victim, from, damage) {
  let left = damage;
  for (const b of [...ctx.state.bulwarks]) {
    if (b.side !== victim.side || left <= 0) continue;
    const at = crossing(b, from.x, from.z, victim.x, victim.z);
    if (!at) continue;
    const spot = { angle: at.angle, x: lerp(from.x, victim.x, at.t), y: victim.y + victim.h * 0.6, z: lerp(from.z, victim.z, at.t) };
    left = absorb(ctx, b, spot, left, false);
  }
  return left;
}

/** 'blocked', 'returned' or null for a projectile that has just moved. */
export function guardProjectile(ctx, p) {
  for (const b of [...ctx.state.bulwarks]) {
    if (b.side === p.side) continue;
    const at = crossing(b, p.px, p.pz, p.x, p.z);
    if (!at) continue;
    const spot = { angle: at.angle, x: lerp(p.px, p.x, at.t), y: lerp(p.py, p.y, at.t), z: lerp(p.pz, p.z, at.t) };
    if (spot.y > ctx.world.groundY(spot.x, spot.z) + b.h) continue;
    const damage = ctx.data.spells[p.spell].damage * p.act.scale * p.scale;
    const perfect = ctx.time <= b.perfectUntil + EPS;
    const rest = damage > 0 ? absorb(ctx, b, spot, damage, perfect) : 0;
    if (rest > EPS) {
      p.scale *= rest / damage;
      return null;
    }
    Object.assign(p, { x: spot.x, y: spot.y, z: spot.z });
    return perfect && sendBack(ctx, p, b) ? 'returned' : 'blocked';
  }
  return null;
}

/** A perfect catch: the shot flies back to its sender, faster, and is Borran's now. */
function sendBack(ctx, p, b) {
  const sender = byId(ctx, p.owner);
  if (!sender) return false;
  const speed = (Math.hypot(p.vx, p.vz) || 20) * ctx.tune.bulwark.returnSpeed;
  const dx = sender.x - p.x;
  const dz = sender.z - p.z;
  const d = Math.hypot(dx, dz) || 1;
  Object.assign(p, {
    owner: b.owner, side: b.side, returned: true, targetId: sender.id, homing: 0, arc: null, orbit: null, hover: 0,
    pierce: 1, left: 40, hit: new Set(), vx: (dx / d) * speed, vz: (dz / d) * speed,
    vy: (sender.y + sender.h * 0.6 - p.y) / (d / speed),
  });
  send(ctx, 'projectile.returned', { id: p.id, by: b.owner, x: p.x, y: p.y, z: p.z });
  return true;
}
