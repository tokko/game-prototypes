// Moult: an ally sheds wounds and afflictions; the shed feathers carry them to an enemy.
import { addStatus } from '../statuses.js';
import { alliesOf, disc, enemiesOf, nearest, underCursor } from '../targeting.js';
import { arrive, hitFor, marked, mend, preview } from './common.js';

export const kind = 'heal';

const chosen = (ctx, a, aim, targetId) => underCursor(alliesOf(ctx, a.side), aim, targetId, ctx.tune.assist.ray) ?? a;

export function plan(ctx, a, spell, aim) {
  const friend = chosen(ctx, a, aim, aim.target ?? 0);
  const shape = disc(friend, 0.8);
  if (Math.hypot(friend.x - a.x, friend.z - a.z) > spell.range) return preview(a, spell, { ok: false, reason: 'range', shape });
  return preview(a, spell, { shape, targets: marked([friend], 'mend') });
}

export function begin(ctx, a, spell, act) {
  const friend = chosen(ctx, a, act, act.targetId);
  const shed = friend.statuses.filter((s) => ctx.data.statuses[s.id].side === 'foe' && !ctx.data.statuses[s.id].blocks.length)
    .map((s) => ({ id: s.id, stacks: s.stacks }));
  arrive(ctx, a, spell, act, 'impact', { x: friend.x, z: friend.z }, disc(friend, 0.8));
  mend(ctx, a, spell, act, friend, spell.heal, { cleanse: true });
  const enemy = nearest(enemiesOf(ctx, a.side), friend, spell.args.seek);
  if (!enemy) return;
  const speed = ctx.data.spells.pinions.args.speed;
  const d = Math.max(0.1, Math.hypot(enemy.x - friend.x, enemy.z - friend.z));
  ctx.spawnProjectile({
    spell, act, owner: a, x: friend.x, y: friend.y + friend.h * 0.6, z: friend.z, targetId: enemy.id, homing: 12,
    left: spell.args.seek * 2, vx: ((enemy.x - friend.x) / d) * speed, vz: ((enemy.z - friend.z) / d) * speed,
    onHit: (p, v) => {
      for (const s of shed) addStatus(ctx, v, s.id, { stacks: s.stacks, owner: a.id });
      ctx.hit(hitFor(ctx, a, spell, act, v, { x: p.x, y: p.y, z: p.z }));
    },
  });
}
