// Thunderclap: a ring around the caster that throws back what it catches.
import { disc, enemiesOf, inShape } from '../targeting.js';
import { arrive, burst, marked, origin, preview } from './common.js';

export const kind = 'ring';

export function plan(ctx, a, spell) {
  const shape = disc(a, spell.args.r);
  return preview(a, spell, { shape, targets: marked(inShape(enemiesOf(ctx, a.side), shape)) });
}

export function begin(ctx, a, spell, act) {
  const from = origin(a, act);
  const shape = disc(from, spell.args.r);
  arrive(ctx, a, spell, act, 'impact', { x: from.x, z: from.z }, shape);
  burst(ctx, a, spell, act, shape, (v) => {
    const d = Math.hypot(v.x - from.x, v.z - from.z) || 1;
    return { push: { x: ((v.x - from.x) / d) * spell.args.push, z: ((v.z - from.z) / d) * spell.args.push, up: 0 } };
  });
}
