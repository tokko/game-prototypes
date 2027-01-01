// Mirrorpool: a still pool under mist. What it does to those in it is the ground's work (zones.js).
import { aimWithin, alliesOf, disc, inShape } from '../targeting.js';
import { arrive, marked, origin, preview } from './common.js';

export const kind = 'pool';

export function plan(ctx, a, spell, aim) {
  const at = aimWithin(a, aim, spell.range);
  const shape = disc(at, spell.args.r);
  return preview(a, spell, { shape, landing: at, targets: marked(inShape(alliesOf(ctx, a.side), shape), 'mend') });
}

export function begin(ctx, a, spell, act) {
  const at = aimWithin(origin(a, act), act, spell.range);
  const shape = disc(at, spell.args.r);
  arrive(ctx, a, spell, act, 'impact', at, shape);
  ctx.spawnZone({ kind: spell.args.zone, shape, owner: a.id, spell: spell.id, cast: act.serial, side: a.side, dur: spell.args.dur });
}
