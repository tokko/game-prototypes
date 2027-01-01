// Comet and Hex: something falls on a marked disc.
import { later } from '../state.js';
import { aimWithin, disc, enemiesOf, inShape } from '../targeting.js';
import { arrive, burst, marked, preview } from './common.js';

export const kind = 'meteor';

export function plan(ctx, a, spell, aim) {
  const shape = disc(aimWithin(a, aim, spell.range), spell.args.r);
  return preview(a, spell, { shape, targets: marked(inShape(enemiesOf(ctx, a.side), shape)) });
}

export function begin(ctx, a, spell, act) {
  const at = aimWithin(act.from ?? a, act, spell.range);
  const shape = disc(at, spell.args.r);
  const { fall, height, zone, zoneR, slow, slowDur } = spell.args;
  const ground = ctx.world.groundY(at.x, at.z);
  if (fall) arrive(ctx, a, spell, act, 'launch', { x: at.x, y: ground + height, z: at.z }, shape);
  const land = () => {
    arrive(ctx, a, spell, act, 'impact', at, shape);
    const victims = burst(ctx, a, spell, act, shape);
    if (slow) {
      for (const v of victims) Object.assign(v.sim, { slow, slowUntil: ctx.time + slowDur });
    }
    if (zone) ctx.spawnZone({ kind: zone, shape: disc(at, zoneR), owner: a.id, spell: spell.id, cast: act.serial, side: a.side });
  };
  later(ctx, fall, land);
}
