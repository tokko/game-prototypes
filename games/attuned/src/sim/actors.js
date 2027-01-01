// The actor view objects, which are also the rules' own record of a character. What only the
// rules need sits under `sim`.
import { EPS, newId, send } from './state.js';

export function makeActor(ctx, kind, x, z, { yaw = 0, element, hp } = {}) {
  const def = ctx.data.actors[kind];
  const y = ctx.world.groundY(x, z);
  const own = element ?? (kind === 'wolf' ? 'frost' : def.elements[0] ?? null);
  return {
    id: newId(ctx), kind, side: def.side, name: def.name, phase: 1,
    x, y, z, px: x, py: y, pz: z, yaw, pyaw: yaw, moveYaw: yaw, speed: 0, airborne: false, water: 0,
    r: def.r, h: def.h, alive: true, down: false, hp: hp ?? def.hp, hpMax: hp ?? def.hp, mana: def.mana,
    manaMax: def.mana, poise: 0, poiseMax: def.poise, element: own, shift: null, afterglow: null,
    cadence: { steps: 0, until: 0 }, coin: kind === 'heron' ? ctx.tune.coin.start : null,
    ward: { v: 0, max: def.ward, element: own, committing: false, lockUntil: 0, leaking: false },
    act: null, hold: null, ritual: 0, stance: 'tactical', statuses: [], cd: {}, again: null, orders: [],
    targetId: 0, engaged: false, ai: false, immuneUntil: 0, hidden: false, swimming: false, ritualReadyAt: 0,
    sim: {
      input: { x: 0, z: 0 }, aim: null, goal: null, basicOn: false, push: { x: 0, z: 0 }, vel: { x: 0, z: 0 },
      dash: null, lift: null, slowUntil: 0, slow: 0, slip: false, stepsLeft: 0, back: null, path: null,
      reactedAt: -100, reactedBy: null, reactedCast: 0, woundAt: -100, pyre: null, poiseAt: -100, hurtAt: -100,
      shiftAt: -100, shiftScale: 1, frontSent: false, nextShift: null, poolRegen: 1, poolGained: 0, pourFrom: 0,
      buffer: null, stored: [], storeMult: 1, wetBy: 0, soakAt: 0, revivedAt: -100, diedAt: 0, immortal: false,
      steady: false, again: {}, wardAsked: false, wardKey: false, biting: null,
      home: { x, z }, brain: {}, tauntBy: 0, running: null, waiting: null, stood: null,
    },
  };
}

/** Second casts are kept one per spell; `again` shows the one of the attunement worn, else any. */
export function showAgain(ctx, a) {
  let shown = null;
  for (const id in a.sim.again) {
    const open = a.sim.again[id];
    if (ctx.time >= open.until - EPS) delete a.sim.again[id];
    else if (!shown || ctx.data.spells[id].element === a.element) shown = open;
  }
  a.again = shown;
}

export const openAgain = (ctx, a, spell) => {
  const open = a.sim.again[spell.id];
  return open && ctx.time < open.until + EPS ? open : null;
};

export function offerAgain(ctx, a, spell, dur, left) {
  const open = { spell: spell.id, until: ctx.time + dur, left };
  a.sim.again[spell.id] = open;
  showAgain(ctx, a);
  send(ctx, 'spell.again', { actor: a.id, ...open });
}

export function dropAgain(ctx, a, spellId) {
  delete a.sim.again[spellId];
  showAgain(ctx, a);
}

export function setElement(a, element) {
  a.element = element;
  a.ward.element = element;
}

/** The spell id of a slot. Five elements of four spells for the wolf and the Magister who copies him. */
export function spellFor(ctx, a, slot) {
  const def = ctx.data.actors[a.kind];
  if (a.kind === 'wolf' || a.kind === 'magister') {
    return slot === 'sig' ? null : def.spells[def.elements.indexOf(a.element) * 4 + slot - 1] ?? null;
  }
  if (a.side === 'party') return def.spells[slot === 'sig' ? 4 : slot - 1] ?? null;
  return def.spells[(slot === 'sig' ? 1 : slot) - 1] ?? null;
}

export function gainMana(ctx, a, amount, why, from) {
  const got = Math.min(amount, a.manaMax - a.mana);
  if (got <= 0) return 0;
  a.mana += got;
  send(ctx, 'mana.gain', from ? { actor: a.id, amount: got, why, from } : { actor: a.id, amount: got, why });
  return got;
}
