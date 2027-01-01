// Stillpoint: she stands and waits, then strikes once. The nearer to death, the harder.
import { clamp, lerp } from '../../core/math.js';
import { DT } from '../../core/constants.js';
import { EPS, later } from '../state.js';
import { callOff } from '../casts.js';
import { along, capsule, distance, enemiesOf, facing, inShape, standing, underCursor } from '../targeting.js';
import { arrive, chest, hitFor, marked, mend, preview } from './common.js';

export const kind = 'strike';

const LINE_SHOWN = 0.15;

/** The one under the cursor, else the first enemy along the line, else herself. */
function chosen(ctx, a, spell, aim, targetId) {
  const all = ctx.state.actors.filter((v) => standing(v) && distance(a, v) <= spell.range + v.r);
  const pointed = underCursor(all, aim, targetId, ctx.tune.assist.ray);
  if (pointed) return pointed;
  const lane = capsule(a, along(a, facing(a, aim), spell.range), 0.4);
  return inShape(enemiesOf(ctx, a.side), lane).sort((u, v) => distance(a, u) - distance(a, v))[0] ?? a;
}

export function plan(ctx, a, spell, aim) {
  const target = chosen(ctx, a, spell, aim, aim.target ?? 0);
  return preview(a, spell, {
    shape: capsule(a, target, 0.1), targets: marked([target], target.side === a.side ? 'mend' : 'hit'),
  });
}

export function begin(ctx, a, spell, act) {
  Object.assign(act, { phase: 'hold', until: ctx.time + spell.args.maxWait + DT });
}

export function run(ctx, a, spell, act) {
  const { maxWait, damageMax, healMax } = spell.args;
  if (act.cancel) return callOff(ctx, a, spell);
  const waited = ctx.time - act.releasedAt;
  a.yaw = facing(a, act);
  if (!act.ended && waited < maxWait - EPS) return;
  const target = chosen(ctx, a, spell, act, act.targetId);
  const missing = 1 - target.hp / target.hpMax;
  const share = clamp((missing + waited / maxWait) / 2, 0, 1);
  const beam = ctx.spawnBeam({
    spell: spell.id, cast: act.serial, owner: a.id, from: { x: a.x, y: chest(a), z: a.z },
    to: { x: target.x, y: chest(target), z: target.z }, targetId: target.id, ramp: share,
  });
  later(ctx, LINE_SHOWN, () => ctx.endBeam(beam));
  arrive(ctx, a, spell, act, 'impact', { x: target.x, z: target.z });
  if (target.side === a.side) mend(ctx, a, spell, act, target, lerp(spell.heal, healMax, share));
  else ctx.hit(hitFor(ctx, a, spell, act, target, { damage: lerp(spell.damage, damageMax, share) }));
  ctx.finishCast(a, 'done');
}
