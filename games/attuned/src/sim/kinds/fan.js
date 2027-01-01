// Pinions: a fan of feathers that wither whom they meet of the enemy and mend the others.
import { DEG, alliesOf, enemiesOf, facing, inShape, sector } from '../targeting.js';
import { chest, hitFor, marked, mend, origin, preview } from './common.js';

export const kind = 'fan';

export function plan(ctx, a, spell, aim) {
  const shape = sector(a, facing(a, aim), spell.args.arcDeg, spell.range);
  const foes = marked(inShape(enemiesOf(ctx, a.side), shape));
  const friends = marked(inShape(alliesOf(ctx, a.side).filter((v) => v !== a), shape), 'mend');
  return preview(a, spell, { shape, targets: [...foes, ...friends] });
}

export function begin(ctx, a, spell, act) {
  const from = origin(a, act);
  const { count, arcDeg, speed, perTarget } = spell.args;
  const met = new Map();
  const onHit = (p, v) => {
    const n = (met.get(v.id) ?? 0) + 1;
    met.set(v.id, n);
    if (n > perTarget) return;
    const at = { x: p.x, y: p.y, z: p.z };
    if (v.side === a.side) mend(ctx, a, spell, act, v, spell.heal, at);
    else ctx.hit(hitFor(ctx, a, spell, act, v, n === 1 ? at : { ...at, prime: null }));
  };
  for (let i = 0; i < count; i++) {
    const yaw = act.yaw + (i / (count - 1) - 0.5) * arcDeg * DEG;
    ctx.spawnProjectile({
      spell, act, owner: a, x: from.x + Math.sin(yaw) * a.r, y: chest(a, from.y), z: from.z + Math.cos(yaw) * a.r,
      vx: Math.sin(yaw) * speed, vz: Math.cos(yaw) * speed, pierce: 99, both: true, onHit,
    });
  }
}
