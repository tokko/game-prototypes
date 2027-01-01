// Personal wards (TECH 17). A party ward always trades one point for one point of damage, so it
// costs exactly `manaPerPoint` mana for each point of health it saves.
import { EPS, send } from './state.js';
import { byId, standing } from './targeting.js';
import { blocked } from './statuses.js';
import { endHeld } from './casts.js';

const place = (a) => ({ actor: a.id, element: a.ward.element, x: a.x, y: a.y + a.h / 2, z: a.z });
const state = (a) => ({ actor: a.id, v: a.ward.v, max: a.ward.max });

/** Why this ward cannot take charge now, or null. */
export function wardRefusal(ctx, a) {
  if (ctx.time < a.ward.lockUntil) return 'cooldown';
  const busy = !standing(a) || !a.ward.max || a.swimming || a.act?.kind === 'stagger' || blocked(ctx, a, 'ward');
  return busy ? 'busy' : null;
}

/** A cast or channel under way. Beside her hold, Ysra may charge. */
const casting = (a) => (a.act?.kind === 'cast' || a.act?.kind === 'mobility') && a.act.phase !== 'recover' && !a.hold;

export function setWard(ctx, a, on) {
  const ward = a.ward;
  a.sim.wardAsked = false;
  if (on === ward.committing) return;
  const reason = on && wardRefusal(ctx, a);
  if (reason) {
    send(ctx, 'cast.refused', { actor: a.id, slot: 'ward', reason });
    return;
  }
  if (on && casting(a)) {
    // It takes charge when the cast is over; a channel is let go for it.
    a.sim.wardAsked = true;
    endHeld(ctx, a, a.act.slot);
    return;
  }
  ward.committing = on;
  send(ctx, on ? 'ward.commit' : 'ward.stop', state(a));
}

export function breakWard(ctx, a) {
  a.ward.v = 0;
  a.ward.committing = false;
  a.ward.lockUntil = ctx.time + ctx.tune.ward.lockAfterBreak;
  send(ctx, 'ward.break', place(a));
}

/**
 * Takes what the ward can of `damage`. An Ashen ward loses double to its one answer; Superconduct
 * passes through any ward and only strips an Ashen one.
 */
export function strikeWard(ctx, victim, h, damage, bypass) {
  const ward = victim.ward;
  if (ward.v <= 0 || damage <= 0) return 0;
  const ashen = victim.side === 'ashen';
  const stripped = ashen && !!ward.element && ctx.data.elements[ward.element].strippedBy === h.element;
  if (bypass && !ashen) return 0;
  const cost = stripped ? ctx.tune.ward.stripMult : 1;
  const taken = Math.min(damage, ward.v / cost);
  ward.v -= taken * cost;
  const absorbed = bypass ? 0 : taken;
  send(ctx, 'ward.hit', {
    actor: victim.id, src: h.src, amount: absorbed, v: ward.v, element: h.element, stripped: stripped || bypass,
    x: h.x, y: h.y, z: h.z,
  });
  if (ward.v <= EPS * 1e3) breakWard(ctx, victim);
  return absorbed;
}

/** Commits mana into the ward, lets it leak out of combat and unlocks a broken one. */
export function updateWard(ctx, a, dt) {
  const ward = a.ward;
  const rules = ctx.tune.ward;
  if (ward.lockUntil && ctx.time >= ward.lockUntil - EPS) {
    ward.lockUntil = 0;
    send(ctx, 'ward.unlock', place(a));
  }
  ward.leaking = false;
  if (!standing(a)) {
    a.sim.wardAsked = a.sim.wardKey = false;
    return;
  }
  // A key still down takes charge as soon as a lock, a stagger or a binding is over.
  if (a.sim.wardKey && !ward.committing && !wardRefusal(ctx, a)) a.sim.wardAsked = true;
  if (a.sim.wardAsked && !casting(a)) setWard(ctx, a, true);
  if (ward.committing) commit(ctx, a, dt);
  else if (ward.v > 0 && ctx.time - ctx.state.lastFightAt > rules.leakAfter) {
    ward.leaking = true;
    ward.v = Math.max(0, ward.v - rules.leakPerS * dt);
  }
}

function commit(ctx, a, dt) {
  const ward = a.ward;
  const perPoint = ctx.tune.ward.manaPerPoint;
  if (ward.v >= ward.max) return;
  // Pour (TECH 17): the first 40 mana a second come from her, the rest from him, at his own rate.
  const helper = byId(ctx, a.sim.pourFrom);
  const hers = helper ? Math.min(ctx.data.spells.pour.args.rate * dt, helper.mana) : 0;
  const rate = ctx.data.actors[a.kind].commit;
  const points = Math.min((rate / perPoint) * dt, ward.max - ward.v, (a.mana + hers) / perPoint);
  if (points <= 0) return;
  const fromHer = Math.min(hers, points * perPoint);
  if (helper) helper.mana -= fromHer;
  a.mana = Math.max(0, a.mana - (points * perPoint - fromHer));
  ward.v += points;
  if (ward.v >= ward.max - 1e-6) {
    ward.v = ward.max;
    send(ctx, 'ward.full', state(a));
  }
}
