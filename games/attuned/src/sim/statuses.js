// Statuses on actors: primes, buffs and crowd control (data/statuses.js).
import { DT } from '../core/constants.js';
import { EPS, send } from './state.js';
import { standing } from './targeting.js';

const REFRESH = 0.5;

export const has = (a, id) => a.statuses.find((s) => s.id === id) ?? null;
export const stacksOf = (a, id) => has(a, id)?.stacks ?? 0;
export const blocked = (ctx, a, what) => a.statuses.some((s) => ctx.data.statuses[s.id].blocks.includes(what));

/** Whether the victim carries a prime of another element than `element`. */
export const otherPrime = (ctx, a, element) => a.statuses.some((s) => {
  const prime = ctx.data.statuses[s.id].prime;
  return prime && prime !== element;
});

/** `spread` is the cast that threw this status onto the victim: its own later hits leave it alone. */
export function addStatus(ctx, victim, id, { stacks = 1, dur, owner = 0, echo = false, spread = 0 } = {}) {
  const def = ctx.data.statuses[id];
  if (!standing(victim) || stacks <= 0) return null;
  if (victim.sim.steady && def.side === 'foe' && def.blocks.length) return null;
  if (id === 'chill' && has(victim, 'frozen')) return null;
  if (id === 'knockdown' && victim.hold) return null;
  const until = ctx.time + (dur ?? (def.dur || 3600));
  let status = has(victim, id);
  const added = !status;
  let changed = added;
  if (status) {
    const before = status.stacks;
    status.stacks = Math.min(def.maxStacks, status.stacks + stacks);
    // A patch of ground renews its mark every tick; only a real change is told.
    changed = status.stacks !== before || until - status.until > REFRESH;
    status.until = Math.max(status.until, until);
    status.owner = owner || status.owner;
  } else {
    status = {
      id, stacks: Math.min(def.maxStacks, stacks), t0: ctx.time, until, owner, next: ctx.time + (def.tick?.every ?? 0),
      echo, spread,
    };
    victim.statuses.push(status);
  }
  if (id === 'soaked' && owner) victim.sim.wetBy = owner;
  if (changed) {
    send(ctx, added ? 'status.add' : 'status.stack', {
      victim: victim.id, status: id, stacks: status.stacks, until: status.until, owner: status.owner,
    });
  }
  if (added && id === 'knockdown') send(ctx, 'knockdown', { victim: victim.id, src: owner });
  // Her own `holding` must not break the hold that applies it.
  if (def.blocks.length && id !== 'holding') ctx.interrupt(victim, def.blocks, id);
  if (def.becomes && status.stacks >= def.maxStacks) {
    removeStatus(ctx, victim, id, 'became');
    addStatus(ctx, victim, def.becomes, { owner, echo });
  }
  return status;
}

export function removeStatus(ctx, victim, id, why) {
  const at = victim.statuses.findIndex((s) => s.id === id);
  if (at < 0) return false;
  const [status] = victim.statuses.splice(at, 1);
  send(ctx, 'status.end', {
    victim: victim.id, status: id, stacks: status.stacks, until: ctx.time, owner: status.owner, why,
  });
  return true;
}

export function clearStatuses(ctx, a, why) {
  while (a.statuses.length) removeStatus(ctx, a, a.statuses[0].id, why);
}

/** Stasis lets go: everything it stored lands at once, stronger. */
function release(ctx, a) {
  const stored = a.sim.stored.splice(0);
  for (const h of stored) ctx.hit({ ...h, damage: h.damage * a.sim.storeMult, stored: true });
}

export function updateStatuses(ctx, a) {
  if (!a.statuses.length || !standing(a)) return;
  const cold = has(a, 'chill') || has(a, 'frozen');
  for (const s of [...a.statuses]) {
    const def = ctx.data.statuses[s.id];
    // Cold keeps Wither from running out (TECH 16, Winterkill).
    if (s.id === 'wither' && cold) s.until += DT;
    if (ctx.time >= s.until - EPS) {
      removeStatus(ctx, a, s.id, 'expired');
      if (s.id === 'stasis') release(ctx, a);
      continue;
    }
    if (s.id === 'hollow') {
      a.mana = Math.max(0, a.mana + def.manaPerS * DT);
      a.ward.v = Math.max(0, a.ward.v + def.wardPerS * DT);
    }
    if (!def.tick || ctx.time < s.next - EPS) continue;
    s.next += def.tick.every;
    const base = {
      src: s.owner, victim: a.id, spell: s.id, cast: 0, cls: 'tick', element: def.prime, sheath: null, tags: [],
      damage: 0, heal: 0, poise: 0, prime: null, push: null, x: a.x, y: a.y + a.h * 0.6, z: a.z,
    };
    if (def.tick.damage) ctx.hit({ ...base, damage: def.tick.damage * s.stacks, side: a.side === 'party' ? 'ashen' : 'party' });
    if (def.tick.heal) ctx.hit({ ...base, heal: def.tick.heal * s.stacks, side: a.side });
  }
}
