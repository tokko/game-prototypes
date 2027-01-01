// Arc: a bolt that jumps from enemy to enemy.
import { EPS, later } from '../state.js';
import { aimWithin, capsule, chainTargets, disc, enemiesOf, standing } from '../targeting.js';
import { arrive, chest, marked, origin, preview, strike, touch } from './common.js';

export const kind = 'chain';

const LINK_SHOWN = 0.15;

function targets(ctx, a, spell, aim, from) {
  const { jumpR, targets: count } = spell.args;
  return chainTargets(enemiesOf(ctx, a.side), from, aim, aim.target ?? aim.targetId, spell.range, jumpR, count);
}

export function plan(ctx, a, spell, aim) {
  const found = targets(ctx, a, spell, aim, a);
  const end = found[0] ?? aimWithin(a, aim, spell.range);
  return preview(a, spell, { shape: capsule(a, end, 0.3), targets: marked(found) });
}

function link(ctx, spell, act, owner, from, to, targetId) {
  const beam = ctx.spawnBeam({ spell: spell.id, cast: act.serial, owner, from, to, targetId, ramp: 1 });
  later(ctx, LINK_SHOWN, () => ctx.endBeam(beam));
}

export function begin(ctx, a, spell, act) {
  const from = origin(a, act);
  const found = targets(ctx, a, spell, act, from);
  const memory = ctx.state.casts.get(act.serial);
  memory.chain = found.map((v) => v.id);
  const start = { x: from.x, y: chest(a, from.y), z: from.z };
  if (!found.length) {
    const end = aimWithin(from, act, spell.range);
    const point = { x: end.x, y: ctx.world.groundY(end.x, end.z) + 1, z: end.z };
    link(ctx, spell, act, a.id, start, point, 0);
    arrive(ctx, a, spell, act, 'end', point);
    touch(ctx, a, spell, act, disc(end, 0.6));
    return;
  }
  let previous = start;
  found.forEach((v, i) => {
    const source = previous;
    previous = { x: v.x, y: v.y + v.h * 0.6, z: v.z };
    const point = previous;
    later(ctx, i * spell.args.gap - EPS, () => {
      if (!standing(v)) return;
      link(ctx, spell, act, a.id, source, point, v.id);
      arrive(ctx, a, spell, act, i ? 'bounce' : 'impact', point);
      strike(ctx, a, spell, act, [v], { damage: spell.damage * act.scale * spell.args.falloff ** i, from: source });
      touch(ctx, a, spell, act, disc(v, 0.6));
    });
  });
}
