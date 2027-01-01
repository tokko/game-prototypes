// Ball Lightning: a slow sphere that zaps all around it and bursts at its end.
import { later } from '../state.js';
import { along, capsule, disc, enemiesOf, facing, inShape } from '../targeting.js';
import { arrive, burst, chest, marked, origin, preview, shooter, strike, touch } from './common.js';

export const kind = 'orb';

export function plan(ctx, a, spell, aim) {
  const shape = capsule(a, along(a, facing(a, aim), spell.range), spell.preview.w / 2);
  return preview(a, spell, { shape, targets: marked(inShape(enemiesOf(ctx, a.side), shape)) });
}

export function begin(ctx, a, spell, act) {
  const from = origin(a, act);
  const { speed, height, zapR, every, endR, endDamage } = spell.args;
  const orb = ctx.spawnProjectile({
    spell, act, owner: a, x: from.x, y: chest(a, from.y), z: from.z, pierce: 99, hover: height,
    vx: Math.sin(act.yaw) * speed, vz: Math.cos(act.yaw) * speed, onHit: () => {},
    onEnd: (p) => {
      const shape = disc(p, endR);
      arrive(ctx, a, spell, act, 'end', { x: p.x, z: p.z }, shape);
      burst(ctx, shooter(ctx, a, p), spell, act, shape, { damage: endDamage * act.scale });
    },
  });
  const zap = () => {
    if (!ctx.state.projectiles.includes(orb)) return;
    const by = shooter(ctx, a, orb);
    const found = inShape(enemiesOf(ctx, by.side), disc(orb, zapR));
    for (const v of found) {
      const beam = ctx.spawnBeam({ spell: spell.id, cast: act.serial, owner: by.id, from: orb, to: { x: v.x, y: v.y + v.h * 0.6, z: v.z }, targetId: v.id, ramp: 0.5 });
      later(ctx, 0.12, () => ctx.endBeam(beam));
    }
    strike(ctx, by, spell, act, found, { from: { x: orb.x, z: orb.z } });
    touch(ctx, by, spell, act, disc(orb, 1));
    later(ctx, every, zap);
  };
  later(ctx, every, zap);
}
