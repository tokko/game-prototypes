// Pour: a thread of mana from Ysra to an ally, one to one.
import { DT } from '../../core/constants.js';
import { send } from '../state.js';
import { callOff } from '../casts.js';
import { aimWithin, alliesOf, byId, capsule, distance, standing, underCursor } from '../targeting.js';
import { chest, marked, preview } from './common.js';

export const kind = 'tether';

const REPORT = 0.25;

const friends = (ctx, a) => alliesOf(ctx, a.side).filter((v) => v !== a);

export function plan(ctx, a, spell, aim) {
  const ally = underCursor(friends(ctx, a), aim, aim.target ?? 0, ctx.tune.assist.ray);
  if (!ally) {
    const shape = capsule(a, aimWithin(a, aim, spell.range), 0.1);
    return preview(a, spell, { ok: false, reason: 'no-target', shape });
  }
  const shape = capsule(a, ally, 0.1);
  if (distance(a, ally) > spell.range) return preview(a, spell, { ok: false, reason: 'range', shape });
  return preview(a, spell, { shape, targets: marked([ally], 'mend') });
}

export function begin(ctx, a, spell, act) {
  act.targetId = underCursor(friends(ctx, a), act, act.targetId, ctx.tune.assist.ray)?.id ?? 0;
  const ally = byId(ctx, act.targetId);
  if (act.cancel) return callOff(ctx, a, spell);
  if (!ally) return;
  Object.assign(act, { phase: 'hold', until: ctx.time + 3600, poured: 0, next: ctx.time + REPORT });
  act.beam = ctx.spawnBeam({
    spell: spell.id, cast: act.serial, owner: a.id, from: { x: a.x, y: chest(a), z: a.z },
    to: { x: ally.x, y: chest(ally), z: ally.z }, targetId: ally.id,
  });
}

export function run(ctx, a, spell, act) {
  const ally = byId(ctx, act.targetId);
  if (act.ended) return ctx.finishCast(a, 'released');
  if (!ally || !standing(ally) || distance(a, ally) > spell.range) return ctx.finishCast(a, 'broken');
  const charging = ally.ward.committing && ally.ward.v < ally.ward.max;
  // While the ally charges a ward, the ward takes her share as it goes (wards.js).
  ally.sim.pourFrom = charging ? a.id : 0;
  let amount = 0;
  if (!charging) {
    amount = Math.max(0, Math.min(spell.args.rate * DT, a.mana, ally.manaMax - ally.mana));
    a.mana -= amount;
    ally.mana += amount;
    act.poured += amount;
  }
  Object.assign(act.beam, {
    ax: a.x, ay: chest(a), az: a.z, bx: ally.x, by: chest(ally), bz: ally.z, ramp: amount > 0 || charging ? 1 : 0,
  });
  if (ctx.time >= act.next - 1e-9) report(ctx, a, ally, act);
  if (a.mana < 1e-6) ctx.finishCast(a, 'dry');
}

function report(ctx, a, ally, act) {
  act.next += REPORT;
  if (act.poured > 0) send(ctx, 'mana.gain', { actor: ally.id, amount: act.poured, why: 'pour', from: a.id });
  act.poured = 0;
}

export function end(ctx, a, spell, act) {
  const ally = byId(ctx, act.targetId);
  if (ally) {
    ally.sim.pourFrom = 0;
    report(ctx, a, ally, act);
  }
  ctx.endBeam(act.beam);
}
