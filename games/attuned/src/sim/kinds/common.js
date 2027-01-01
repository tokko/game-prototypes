// What every spell kind needs: hits, heals, the arrive event and the preview record.
import { send } from '../state.js';
import { byId, enemiesOf, inShape } from '../targeting.js';

export const origin = (a, act) => act.from ?? a;
export const chest = (a, ground) => (ground ?? a.y) + a.h * 0.6;

/** The prime a spell leaves. Ashen spells name none: it is the caster's element's. */
export function primeOf(ctx, spell, element) {
  if (!spell.prime) return null;
  const id = spell.prime.id ?? ctx.data.elements[element]?.prime;
  return id ? { id, stacks: spell.prime.stacks } : null;
}

export function hitFor(ctx, a, spell, act, victim, more = {}) {
  return {
    src: a.id, victim: victim.id, spell: spell.id, cast: act.serial, cls: spell.kind === 'basic' ? 'basic' : 'spell',
    element: act.element, sheath: act.sheath, tags: spell.tags, damage: spell.damage * act.scale, heal: 0,
    poise: spell.poise * act.scale, prime: primeOf(ctx, spell, act.element), push: null, x: victim.x,
    y: victim.y + victim.h * 0.6, z: victim.z, echo: act.echo, side: a.side, ...more,
  };
}

export function strike(ctx, a, spell, act, victims, more) {
  for (const v of victims) ctx.hit(hitFor(ctx, a, spell, act, v, typeof more === 'function' ? more(v) : more));
}

export function mend(ctx, a, spell, act, ally, amount = spell.heal, more = {}) {
  ctx.hit(hitFor(ctx, a, spell, act, ally, {
    cls: 'spell', damage: 0, heal: amount * act.scale, poise: 0, prime: null, sheath: null, tags: [], ...more,
  }));
}

/** Whose a shot is now: a perfect block hands it, and all it still does, to the blocker. */
export const shooter = (ctx, a, p) => (p.returned ? byId(ctx, p.owner) : a);

/** Strikes every standing enemy in `shape` and lets the ground there feel the element. */
export function burst(ctx, a, spell, act, shape, more) {
  const victims = inShape(enemiesOf(ctx, a.side), shape);
  // The blow comes from the middle of the shape or from where it starts: a Bulwark across that way takes it.
  const from = { x: shape.x ?? shape.ax, z: shape.z ?? shape.az };
  strike(ctx, a, spell, act, victims, (v) => ({ from, ...(typeof more === 'function' ? more(v) : more) }));
  touch(ctx, a, spell, act, shape);
  return victims;
}

export function touch(ctx, a, spell, act, shape, element = act.element) {
  ctx.touch(shape, element, { owner: a.id, spell: spell.id, cast: act.serial, side: a.side, echo: act.echo });
}

export function arrive(ctx, a, spell, act, part, at, shape) {
  const event = {
    actor: a.id, spell: spell.id, cast: act.serial, part, x: at.x, y: at.y ?? ctx.world.groundY(at.x, at.z), z: at.z,
    element: act.element ?? null,
  };
  if (shape) event.shape = shape;
  if (act.sheath) event.sheath = act.sheath;
  if (spell.owner === 'heron' && spell.slot !== null) Object.assign(event, { side: a.coin, strong: true });
  send(ctx, 'spell.arrive', event);
}

export const marked = (list, effect = 'hit') => list.map((a) => ({ id: a.id, effect }));

/** A CastPreview (ARCHITECTURE 5.1). */
export function preview(a, spell, more) {
  return {
    ok: true, reason: null, spell: spell.id, shape: null, origin: { x: a.x, y: a.y + a.h * 0.6, z: a.z },
    landing: null, path: null, targets: [], range: spell.range, ...more,
  };
}
