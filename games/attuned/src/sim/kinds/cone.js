// Swept sectors: Rime Fan, Flame Lash, Magma Maul.
import { enemiesOf, facing, inShape, sector } from '../targeting.js';
import { arrive, burst, marked, origin, preview } from './common.js';

export const kind = 'cone';

const shapeFor = (from, spell, yaw) => sector(from, yaw, spell.args.arcDeg, spell.range);

export function plan(ctx, a, spell, aim) {
  const shape = shapeFor(a, spell, facing(a, aim));
  return preview(a, spell, { shape, targets: marked(inShape(enemiesOf(ctx, a.side), shape)) });
}

export function begin(ctx, a, spell, act) {
  const from = origin(a, act);
  const shape = shapeFor(from, spell, act.yaw);
  arrive(ctx, a, spell, act, 'impact', { x: from.x, z: from.z }, shape);
  burst(ctx, a, spell, act, shape);
}
