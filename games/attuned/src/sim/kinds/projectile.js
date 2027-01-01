// Straight and homing shots: Ice Lance, Cinder Trio, Null Dart, Tidehook and the Ashen's.
import { later } from '../state.js';
import { DEG, along, capsule, enemiesOf, facing, inShape, underCursor, yawTo } from '../targeting.js';
import { chest, hitFor, marked, origin, preview } from './common.js';

export const kind = 'projectile';

function victims(ctx, a, spell, aim) {
  const yaw = facing(a, aim);
  const lane = capsule(a, along(a, yaw, spell.range), spell.preview?.w ? spell.preview.w / 2 : spell.args.r);
  const found = inShape(enemiesOf(ctx, a.side), lane).sort((u, v) => Math.hypot(u.x - a.x, u.z - a.z) - Math.hypot(v.x - a.x, v.z - a.z));
  return { lane, found: found.slice(0, spell.args.pierce * spell.args.count) };
}

export function plan(ctx, a, spell, aim) {
  const { lane, found } = victims(ctx, a, spell, aim);
  return preview(a, spell, { shape: lane, targets: marked(found) });
}

/** Tidehook drags whom it catches towards the caster. */
function drag(a, victim, spell) {
  const d = Math.hypot(a.x - victim.x, a.z - victim.z);
  const far = Math.max(0, Math.min(spell.args.drag, d - a.r - victim.r - 0.3));
  return far ? { x: ((a.x - victim.x) / d) * far, z: ((a.z - victim.z) / d) * far, up: 0 } : null;
}

export function shoot(ctx, a, spell, act, { from, yaw, target, height }, more = {}) {
  const speed = spell.args.speed;
  const x = from.x + Math.sin(yaw) * a.r;
  const z = from.z + Math.cos(yaw) * a.r;
  const y = height ?? chest(a, from.y);
  const aimY = target.id ? target.y + target.h * 0.6 : ctx.world.groundY(target.x, target.z) + 1.1;
  const flight = Math.max(0.05, Math.hypot(target.x - x, target.z - z) / speed);
  return ctx.spawnProjectile({
    spell, act, owner: a, x, y, z, vx: Math.sin(yaw) * speed, vy: (aimY - y) / flight, vz: Math.cos(yaw) * speed,
    pierce: spell.args.pierce ?? 1, homing: spell.args.homing ?? 0, targetId: target.id ?? 0,
    onHit: (p, victim) => ctx.hit(hitFor(ctx, a, spell, act, victim, {
      x: p.x, y: p.y, z: p.z, push: spell.args.drag ? drag(origin(a, act), victim, spell) : null,
    })),
    ...more,
  });
}

export function begin(ctx, a, spell, act) {
  // Where a tell marked a line, the shot flies that line, wherever its mark has gone since.
  const { lane } = act;
  const from = lane ? { x: lane.ax, z: lane.az } : origin(a, act);
  const { count = 1, spreadDeg = 0, gap = 0, homing } = spell.args;
  const foes = enemiesOf(ctx, a.side);
  const aimed = lane ? null : underCursor(foes, act, act.targetId, homing ? 5 : ctx.tune.assist.ray);
  const mark = lane ? along(from, act.yaw, Math.hypot(act.x - from.x, act.z - from.z)) : { x: act.x, z: act.z };
  const target = aimed && !aimed.hidden ? aimed : mark;
  const base = lane ? act.yaw : act.from ? yawTo(from, target) : facing(a, target);
  for (let i = 0; i < count; i++) {
    const yaw = base + (count > 1 ? (i / (count - 1) - 0.5) * spreadDeg * DEG : 0);
    later(ctx, i * gap, () => shoot(ctx, a, spell, act, { from, yaw, target }));
  }
}
