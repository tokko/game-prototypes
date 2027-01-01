// Hail Crown: shards circling the caster that leave one by one for whoever comes near.
import { later } from '../state.js';
import { byId, disc, enemiesOf, inShape, nearest, standing } from '../targeting.js';
import { arrive, hitFor, marked, origin, preview } from './common.js';

export const kind = 'orbit';

export function plan(ctx, a, spell) {
  const shape = disc(a, spell.range);
  return preview(a, spell, { shape, targets: marked(inShape(enemiesOf(ctx, a.side), shape)) });
}

export function begin(ctx, a, spell, act) {
  const { count, dur, radius, height, speed, gap } = spell.args;
  const centre = act.from ?? null;
  const at = origin(a, act);
  arrive(ctx, a, spell, act, 'launch', { x: at.x, z: at.z }, disc(at, radius));
  const shards = Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    return ctx.spawnProjectile({
      spell, act, owner: a, x: at.x + Math.sin(angle) * radius, y: a.y + height, z: at.z + Math.cos(angle) * radius,
      orbit: { angle, radius, height, centre }, onHit: (p, v) => ctx.hit(hitFor(ctx, a, spell, act, v, { x: p.x, y: p.y, z: p.z })),
    });
  });
  const until = ctx.time + dur;
  const drop = () => shards.forEach((p) => {
    if (p.orbit) {
      p.onEnd = () => {};
      ctx.endProjectile(p, 'range');
    }
  });
  const fire = () => {
    const shard = shards.find((p) => p.orbit);
    if (!shard) return;
    if (ctx.time >= until || !standing(byId(ctx, a.id) ?? a)) return drop();
    const from = centre ?? a;
    const target = nearest(enemiesOf(ctx, a.side).filter((e) => !e.hidden), from, spell.range);
    if (target) {
      const flight = Math.max(0.05, Math.hypot(target.x - shard.x, target.z - shard.z) / speed);
      const yaw = Math.atan2(target.x - shard.x, target.z - shard.z);
      Object.assign(shard, {
        orbit: null, targetId: target.id, homing: 8, left: 30, vx: Math.sin(yaw) * speed,
        vy: (target.y + target.h * 0.6 - shard.y) / flight, vz: Math.cos(yaw) * speed,
      });
    }
    later(ctx, gap, fire);
  };
  later(ctx, gap, fire);
}
