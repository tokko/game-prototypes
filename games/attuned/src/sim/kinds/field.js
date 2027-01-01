// Gravity Well and Reedbed: a patch of ground that keeps working.
import { aimWithin, disc, enemiesOf, inShape } from '../targeting.js';
import { arrive, marked, origin, preview, strike, touch } from './common.js';

export const kind = 'field';

export function plan(ctx, a, spell, aim) {
  const at = aimWithin(a, aim, spell.range);
  const shape = disc(at, spell.args.r);
  return preview(a, spell, { shape, landing: at, targets: marked(inShape(enemiesOf(ctx, a.side), shape)) });
}

export function begin(ctx, a, spell, act) {
  const at = aimWithin(origin(a, act), act, spell.range);
  const shape = disc(at, spell.args.r);
  const { dur, every, pull, zone } = spell.args;
  arrive(ctx, a, spell, act, 'impact', at, shape);
  const work = () => {
    strike(ctx, a, spell, act, inShape(enemiesOf(ctx, a.side), shape), { from: at });
    touch(ctx, a, spell, act, shape);
  };
  // The reedbed's own workings belong to the ground (zones.js); the well pulls and strikes here.
  const well = !zone && { centre: at, pull, every, next: ctx.time + every, onTick: work };
  ctx.spawnZone({ kind: zone ?? spell.id, shape, owner: a.id, spell: spell.id, cast: act.serial, side: a.side, dur, ...well });
  if (well) work();
}
