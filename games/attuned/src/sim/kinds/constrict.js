// Constrict: aimed like a strike, lived out in ../holds.js.
import { byId, capsule, along, distance, enemiesOf, facing, underCursor } from '../targeting.js';
import { releaseHold, runHold, startStrike } from '../holds.js';
import { marked, preview } from './common.js';

export const kind = 'constrict';

export function plan(ctx, a, spell, aim) {
  const shape = capsule(a, along(a, facing(a, aim), spell.range), spell.args.r);
  const foes = enemiesOf(ctx, a.side).filter((e) => e.kind !== 'anchor' && !e.hold);
  const target = byId(ctx, aim.target) ?? underCursor(foes, aim, 0, ctx.tune.assist.ray);
  if (!target || !foes.includes(target)) return preview(a, spell, { ok: false, reason: 'no-target', shape });
  if (distance(a, target) > spell.range + target.r) return preview(a, spell, { ok: false, reason: 'range', shape });
  return preview(a, spell, { shape, targets: marked([target], 'hold') });
}

export function begin(ctx, a, spell, act) {
  const foes = enemiesOf(ctx, a.side).filter((e) => e.kind !== 'anchor' && !e.hold);
  act.targetId ||= underCursor(foes, act, 0, ctx.tune.assist.ray)?.id ?? 0;
  startStrike(ctx, a, spell, act);
}

export const run = runHold;

export function end(ctx, a, spell, act, why) {
  if (why === 'broken') releaseHold(ctx, a, 'torn');
}
