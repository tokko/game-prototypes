// Boulder: a heavy throw that bursts where it comes down.
import { aimWithin, disc, enemiesOf, inShape } from '../targeting.js';
import { arrive, burst, chest, marked, origin, preview, shooter } from './common.js';

export const kind = 'lob';

export function plan(ctx, a, spell, aim) {
  const landing = aimWithin(a, aim, spell.range);
  const shape = disc(landing, spell.args.r);
  return preview(a, spell, { shape, landing, targets: marked(inShape(enemiesOf(ctx, a.side), shape)) });
}

/** A ballistic flight from `from` to the ground at `to`. */
export function toss(ctx, a, spell, act, from, to, dur, apex, more) {
  const y0 = chest(a, from.y);
  const y1 = ctx.world.groundY(to.x, to.z);
  return ctx.spawnProjectile({
    spell, act, owner: a, x: from.x, y: y0, z: from.z, pierce: 99,
    arc: { x0: from.x, y0, z0: from.z, x1: to.x, y1, z1: to.z, apex, dur, t: 0 }, ...more,
  });
}

export function begin(ctx, a, spell, act) {
  const from = origin(a, act);
  const to = aimWithin(from, act, spell.range);
  const { speed, apex, size, r } = spell.args;
  const dur = Math.max(0.2, Math.hypot(to.x - from.x, to.z - from.z) / speed);
  let landed = false;
  const land = (p) => {
    if (landed) return;
    landed = true;
    const shape = disc(p, r);
    arrive(ctx, a, spell, act, 'impact', { x: p.x, z: p.z }, shape);
    burst(ctx, shooter(ctx, a, p), spell, act, shape);
  };
  toss(ctx, a, spell, act, from, to, dur, apex, { r: size, onHit: (p) => ctx.endProjectile(p, 'hit'), onEnd: land });
}
