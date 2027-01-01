// Everything in flight (straight, homing, lobbed and circling) and the beams.
import { angleDelta, clamp, lerp } from '../core/math.js';
import { EPS, newId, send } from './state.js';
import { byId, disc, standing } from './targeting.js';
import { has } from './statuses.js';

/** A Magnetised body draws hostile shots this near, this fast (TECH 15). */
const MAGNET = { radius: 5, turn: Math.PI };

const view = (p) => ({ id: p.id, spell: p.spell, cast: p.cast, owner: p.owner, element: p.element, x: p.x, y: p.y, z: p.z });

export function spawnProjectile(ctx, { spell, act, owner, x, y, z, ...more }) {
  const p = {
    id: newId(ctx), spell: spell.id, cast: act.serial, owner: owner.id, side: owner.side, x, y, z, px: x, py: y, pz: z,
    vx: 0, vy: 0, vz: 0, r: spell.args.r ?? 0.2, element: act.element ?? null, sheath: act.sheath ?? null, returned: false,
    targetId: 0, act, left: spell.range, pierce: 1, homing: 0, hit: new Set(), both: false, onHit: null, onEnd: null,
    orbit: null, arc: null, hover: 0, scale: 1, ...more,
  };
  ctx.state.projectiles.push(p);
  send(ctx, 'projectile.spawn', view(p));
  return p;
}

export function endProjectile(ctx, p, why) {
  const at = ctx.state.projectiles.indexOf(p);
  if (at < 0) return;
  ctx.state.projectiles.splice(at, 1);
  send(ctx, 'projectile.end', { ...view(p), why });
  if (!p.onEnd) {
    ctx.touch(disc(p, Math.max(0.5, p.r * 2)), p.element, { owner: p.owner, spell: p.spell, cast: p.cast, side: p.side });
    return;
  }
  const { hits } = ctx.state;
  const queued = hits.length;
  p.onEnd(p, why);
  // Borran has paid for a shot his Bulwark stopped: what it bursts into reaches nobody.
  if (why === 'bulwark') hits.length = queued;
}

/** Turns the flight towards a body by at most `rate` radians a second. */
function bend(p, target, rate, dt) {
  const speed = Math.hypot(p.vx, p.vz);
  const yaw = Math.atan2(p.vx, p.vz);
  const want = Math.atan2(target.x - p.x, target.z - p.z);
  const next = yaw + clamp(angleDelta(yaw, want), -rate * dt, rate * dt);
  p.vx = Math.sin(next) * speed;
  p.vz = Math.cos(next) * speed;
  const d = Math.hypot(target.x - p.x, target.z - p.z);
  p.vy = (target.y + target.h * 0.6 - p.y) / Math.max(dt, d / Math.max(1, speed));
}

function steer(ctx, p, dt) {
  const target = byId(ctx, p.targetId);
  if (target && standing(target) && !target.hidden && !p.hit.has(target.id)) bend(p, target, p.homing, dt);
}

function magnet(ctx, p, dt) {
  const pole = ctx.state.actors.find((a) => a.side !== p.side && standing(a) && !p.hit.has(a.id) && has(a, 'magnetised') &&
    Math.hypot(a.x - p.x, a.z - p.z) <= MAGNET.radius);
  if (pole) bend(p, pole, MAGNET.turn, dt);
}

function advance(ctx, p, dt) {
  if (p.arc) {
    const a = p.arc;
    a.t = Math.min(a.dur, a.t + dt);
    const k = a.t / a.dur;
    const x = lerp(a.x0, a.x1, k);
    const y = lerp(a.y0, a.y1, k) + a.apex * 4 * k * (1 - k);
    const z = lerp(a.z0, a.z1, k);
    p.vx = (x - p.x) / dt;
    p.vy = (y - p.y) / dt;
    p.vz = (z - p.z) / dt;
  } else {
    if (p.homing) steer(ctx, p, dt);
    magnet(ctx, p, dt);
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.z += p.vz * dt;
  if (p.hover) p.y = Math.max(ctx.world.groundY(p.x, p.z), 0) + p.hover;
}

/** Bodies on the segment just flown, the first one first. */
function bodies(ctx, p) {
  const dx = p.x - p.px;
  const dz = p.z - p.pz;
  const length = dx * dx + dz * dz || 1;
  const found = [];
  for (const a of ctx.state.actors) {
    if (!standing(a) || p.hit.has(a.id) || a.id === p.owner || (!p.both && a.side === p.side)) continue;
    const t = clamp(((a.x - p.px) * dx + (a.z - p.pz) * dz) / length, 0, 1);
    if (Math.hypot(p.px + dx * t - a.x, p.pz + dz * t - a.z) > a.r + p.r) continue;
    const y = lerp(p.py, p.y, t);
    if (y < a.y - 0.4 || y > a.y + a.h + 0.4) continue;
    found.push({ a, t });
  }
  return found.sort((u, v) => u.t - v.t);
}

/** What the projectile does to a body, as weakened or as turned around as a Bulwark left it. */
function strikeBody(ctx, p, victim) {
  const { hits } = ctx.state;
  const first = hits.length;
  p.onHit(p, victim);
  for (let i = first; i < hits.length; i++) {
    hits[i].damage *= p.scale;
    if (p.returned) Object.assign(hits[i], { src: p.owner, side: p.side });
  }
}

function moveOne(ctx, p, dt) {
  p.px = p.x;
  p.py = p.y;
  p.pz = p.z;
  advance(ctx, p, dt);
  const block = ctx.guardProjectile(p);
  if (block === 'blocked') return endProjectile(ctx, p, 'bulwark');
  if (block === 'returned') return;
  const solid = ctx.world.segmentHit(p.px, p.py, p.pz, p.x, p.y, p.z, p.r);
  const stop = solid ? solid.t : 1;
  if (!p.arc || p.arc.t > p.arc.dur / 2) {
    for (const { a, t } of bodies(ctx, p)) {
      if (t > stop + EPS) break;
      p.hit.add(a.id);
      strikeBody(ctx, p, a);
      if (a.side !== p.side && --p.pierce <= 0) return endProjectile(ctx, p, 'hit');
    }
  }
  if (solid) {
    p.x = lerp(p.px, p.x, stop);
    p.y = lerp(p.py, p.y, stop);
    p.z = lerp(p.pz, p.z, stop);
    return endProjectile(ctx, p, solid.colliderId ? 'solid' : 'ground');
  }
  p.left -= Math.hypot(p.x - p.px, p.z - p.pz);
  if (p.arc && p.arc.t >= p.arc.dur - EPS) return endProjectile(ctx, p, 'ground');
  if (!p.arc && p.left <= EPS) return endProjectile(ctx, p, 'range');
}

/** A shard still circling: around its keeper, or around the spot an echo was cast from. */
function circle(ctx, p, dt) {
  const o = p.orbit;
  const centre = o.centre ?? byId(ctx, p.owner);
  o.angle += dt * 2.5;
  p.px = p.x;
  p.py = p.y;
  p.pz = p.z;
  p.x = centre.x + Math.sin(o.angle) * o.radius;
  p.y = (centre.y ?? ctx.world.groundY(centre.x, centre.z)) + o.height;
  p.z = centre.z + Math.cos(o.angle) * o.radius;
}

export function updateProjectiles(ctx, dt) {
  for (const p of [...ctx.state.projectiles]) {
    if (p.orbit) circle(ctx, p, dt);
    else moveOne(ctx, p, dt);
  }
}

export function spawnBeam(ctx, { spell, cast, owner, from, to, targetId = 0, ramp = 0 }) {
  const beam = { id: newId(ctx), spell, cast, owner, ax: from.x, ay: from.y, az: from.z, bx: to.x, by: to.y, bz: to.z, targetId, ramp };
  ctx.state.beams.push(beam);
  send(ctx, 'beam.start', { id: beam.id, spell, cast, owner });
  return beam;
}

export function endBeam(ctx, beam) {
  const at = ctx.state.beams.indexOf(beam);
  if (at < 0) return;
  ctx.state.beams.splice(at, 1);
  send(ctx, 'beam.end', { id: beam.id, spell: beam.spell, cast: beam.cast, owner: beam.owner });
}
