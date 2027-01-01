// Spine Ridge: stone teeth breaking the ground one step after the other.
import { later } from '../state.js';
import { along, capsule, enemiesOf, facing, inShape } from '../targeting.js';
import { arrive, marked, origin, preview, strike, touch } from './common.js';

export const kind = 'line';

export function plan(ctx, a, spell, aim) {
  const shape = capsule(a, along(a, facing(a, aim), spell.range), spell.args.w / 2);
  return preview(a, spell, { shape, targets: marked(inShape(enemiesOf(ctx, a.side), shape)) });
}

export function begin(ctx, a, spell, act) {
  const from = origin(a, act);
  const start = { x: from.x, z: from.z };
  const { w, steps, stepTime, toss } = spell.args;
  const length = spell.range / steps;
  const done = new Set();
  for (let i = 0; i < steps; i++) {
    later(ctx, i * stepTime, () => {
      const shape = capsule(along(start, act.yaw, i * length), along(start, act.yaw, (i + 1) * length), w / 2);
      const found = inShape(enemiesOf(ctx, a.side), shape).filter((v) => !done.has(v.id));
      found.forEach((v) => done.add(v.id));
      arrive(ctx, a, spell, act, i === steps - 1 ? 'end' : 'impact', along(start, act.yaw, (i + 1) * length), shape);
      strike(ctx, a, spell, act, found, { push: { x: 0, z: 0, up: toss }, from: start });
      touch(ctx, a, spell, act, shape);
    });
  }
}
