// Kiln Roar: everyone near turns on Borran, and the ground around him burns.
import { DT } from '../../core/constants.js';
import { addStatus } from '../statuses.js';
import { disc, enemiesOf, inShape, standing } from '../targeting.js';
import { arrive, burst, marked, preview, strike } from './common.js';

export const kind = 'taunt';

export function plan(ctx, a, spell) {
  const shape = disc(a, spell.args.r);
  return preview(a, spell, { shape, targets: marked(inShape(enemiesOf(ctx, a.side), shape)) });
}

export function begin(ctx, a, spell, act) {
  const { r, tauntDur, auraR, auraDur, every } = spell.args;
  const shape = disc(a, r);
  arrive(ctx, a, spell, act, 'impact', { x: a.x, z: a.z }, shape);
  for (const v of burst(ctx, a, spell, act, shape)) {
    addStatus(ctx, v, 'taunted', { dur: tauntDur, owner: a.id });
    v.sim.tauntBy = a.id;
  }
  const beats = Math.round(auraDur / every);
  const step = Math.round(every / DT);
  let ticks = 0;
  ctx.addEffect(() => {
    if (!standing(a)) return false;
    if (++ticks % step) return ticks / step < beats;
    strike(ctx, a, spell, act, inShape(enemiesOf(ctx, a.side), disc(a, auraR)), {
      cls: 'tick', sheath: null, damage: spell.damage * every * act.scale, poise: 0,
    });
    return ticks / step < beats;
  });
}
