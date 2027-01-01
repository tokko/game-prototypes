// Slag Barrage: five lumps that leave the ground burning.
import { later } from '../state.js';
import { along, aimWithin, disc, enemiesOf, inShape, standing } from '../targeting.js';
import { arrive, burst, marked, preview } from './common.js';
import { toss } from './lob.js';

export const kind = 'lobs';

export function plan(ctx, a, spell, aim) {
  const landing = aimWithin(a, aim, spell.range);
  const shape = disc(landing, spell.args.spread + spell.args.r / 2);
  return preview(a, spell, { shape, landing, targets: marked(inShape(enemiesOf(ctx, a.side), shape)) });
}

export function begin(ctx, a, spell, act) {
  const { count, spread, r, gap, fall, apex, zone, zoneR } = spell.args;
  const from = act.from ?? a;
  const at = aimWithin(from, act, spell.range);
  for (let i = 0; i < count; i++) {
    const to = i ? along(at, ctx.rng.range(0, Math.PI * 2), ctx.rng.range(0.4, spread)) : at;
    later(ctx, i * gap, () => {
      if (!standing(a)) return;
      toss(ctx, a, spell, act, act.from ?? a, to, fall, apex, {
        r: 0.3,
        onHit: () => {},
        onEnd: (p) => {
          const shape = disc(p, r);
          arrive(ctx, a, spell, act, 'impact', { x: p.x, z: p.z }, shape);
          burst(ctx, a, spell, act, shape);
          ctx.spawnZone({ kind: zone, shape: disc(p, zoneR), owner: a.id, spell: spell.id, cast: act.serial, side: a.side });
        },
      });
    });
  }
}
