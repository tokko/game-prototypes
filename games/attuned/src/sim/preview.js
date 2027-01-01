// What a cast would do if it were made now: the aim markers and the name of the reaction.
import { byId, standing } from './targeting.js';
import { spellFor } from './actors.js';
import { refusal } from './casts.js';
import { matchCore, matchSheath } from './reactions.js';

const NOTHING = { ok: false, reason: 'locked', spell: null, shape: null, origin: null, landing: null, path: null, targets: [], range: 0 };

export function preview(ctx, actorId, slot, aim) {
  const a = byId(ctx, actorId);
  const spell = a && ctx.data.spells[spellFor(ctx, a, slot)];
  if (!spell) return { ...NOTHING };
  const target = byId(ctx, aim.target);
  const at = target ? { ...aim, x: target.x, z: target.z } : aim;
  const plan = ctx.kinds[spell.kind].plan(ctx, a, spell, at);
  const reason = refusal(ctx, a, spell) ?? plan.reason;
  return { ...plan, ok: !reason, reason };
}

/**
 * The reaction a hit of this element would cause now, without the lock. A sheath left out is the
 * controlled character's Afterglow, or the element he would be shifting away from; null is none.
 */
export function predictReaction(ctx, victimId, element, tags = [], sheath) {
  const victim = byId(ctx, victimId);
  if (!victim || !standing(victim)) return null;
  const caster = byId(ctx, ctx.state.controlled);
  const glow = sheath === undefined ? caster?.afterglow?.element ?? caster?.element ?? null : sheath;
  const h = { element, tags, cause: null };
  const match = matchCore(ctx, victim, h) ?? (glow !== element ? matchSheath(ctx, victim, glow, element) : null);
  return match?.def.id ?? null;
}
