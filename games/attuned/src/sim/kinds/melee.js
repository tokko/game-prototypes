// The Ashen's blows: the ground the tell marked is the ground they hit.
import { tellShape } from '../casts.js';
import { enemiesOf, inShape, pushSpeed } from '../targeting.js';
import { arrive, marked, preview, strike, touch } from './common.js';

export const kind = 'melee';

export function plan(ctx, a, spell, aim) {
  const shape = tellShape(a, spell, aim, aim.yaw ?? Math.atan2(aim.x - a.x, aim.z - a.z));
  return preview(a, spell, { shape, targets: marked(inShape(enemiesOf(ctx, a.side), shape)) });
}

export function begin(ctx, a, spell, act) {
  const shape = tellShape(a, spell, act, act.yaw);
  arrive(ctx, a, spell, act, 'impact', { x: a.x, z: a.z }, shape);
  // A Bulwark between the striker and his mark stops the blow.
  strike(ctx, a, spell, act, inShape(enemiesOf(ctx, a.side), shape), { from: { x: a.x, z: a.z } });
  touch(ctx, a, spell, act, shape);
  if (spell.args.lunge) {
    const speed = pushSpeed(ctx, spell.args.lunge);
    a.sim.push = { x: Math.sin(act.yaw) * speed, z: Math.cos(act.yaw) * speed };
  }
}
