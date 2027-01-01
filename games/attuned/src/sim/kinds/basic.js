// The free attacks: a thrown claw, a backhand, a bite, a stab of the beak. They never react.
import { along, capsule, enemiesOf, facing, inShape, sector, underCursor } from '../targeting.js';
import { hitFor, marked, preview, strike } from './common.js';
import { shoot } from './projectile.js';

export const kind = 'basic';

function shapeFor(a, spell, yaw) {
  if (spell.args.arcDeg) return sector(a, yaw, spell.args.arcDeg, spell.range);
  return capsule(a, along(a, yaw, spell.range), spell.args.r ?? 0.4);
}

export function plan(ctx, a, spell, aim) {
  const shape = shapeFor(a, spell, facing(a, aim));
  return preview(a, spell, { shape, targets: marked(inShape(enemiesOf(ctx, a.side), shape)) });
}

export function begin(ctx, a, spell, act) {
  const foes = enemiesOf(ctx, a.side);
  const pointed = underCursor(foes, act, act.targetId, ctx.tune.assist.ray);
  if (spell.args.speed) {
    const target = pointed ?? { x: act.x, z: act.z };
    shoot(ctx, a, spell, act, { from: a, yaw: facing(a, target), target }, { onEnd: () => {} });
    return;
  }
  if (spell.args.arcDeg) {
    strike(ctx, a, spell, act, inShape(foes, shapeFor(a, spell, act.yaw)));
    return;
  }
  const target = pointed ?? inShape(foes, shapeFor(a, spell, act.yaw))[0];
  if (target && Math.hypot(target.x - a.x, target.z - a.z) <= spell.range + target.r) ctx.hit(hitFor(ctx, a, spell, act, target));
}
