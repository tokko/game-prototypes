// Which reaction a hit causes (TECH 16) and what each reaction does (data/reactions.js).
import { send } from './state.js';
import { byId, disc, distance, enemiesOf, inShape, alliesOf, standing, pushSpeed } from './targeting.js';
import { addStatus, has, removeStatus, stacksOf } from './statuses.js';
import { breakWard } from './wards.js';

const ELEMENT_ORDER = ['frost', 'fire', 'storm', 'stone', 'void', 'tide', 'lifedeath'];
const cold = (a) => !!(has(a, 'chill') || has(a, 'frozen'));

/** The elements a hit can trigger with: its own, and 'impact' when it is tagged so. */
const triggers = (h) => [h.element, h.tags.includes('impact') ? 'impact' : null].filter(Boolean);

const pairs = (def) => [def.pair, ...(def.alt ?? [])];
const matches = (def, prime, trigger) => pairs(def).some(([a, b]) => (a === prime && b === trigger) || (b === prime && a === trigger));

/** Winterkill never twice on one victim, Open Wound only once in a while. */
function allowed(ctx, def, victim) {
  if (def.id === 'winterkill') return !(cold(victim) && has(victim, 'wither'));
  return def.id !== 'open_wound' || ctx.time - victim.sim.woundAt >= def.every - 1e-9;
}

function reactionFor(ctx, victim, prime, trigger, cause) {
  const found = Object.values(ctx.data.reactions)
    .filter((def) => !def.ordered && def.id !== cause && matches(def, prime, trigger) && allowed(ctx, def, victim));
  return found.sort((a, b) => b.priority - a.priority)[0] ?? null;
}

/**
 * Rules 1 to 3: Quench, then Shatter of the frozen, then the newest prime.
 * Returns { def, status, prime, trigger } or null; changes nothing.
 */
export function matchCore(ctx, victim, h) {
  if (h.element === 'frost' && has(victim, 'slagged') && h.cause !== 'quench') {
    return { def: ctx.data.reactions.quench, status: has(victim, 'slagged'), prime: 'slagged', trigger: 'frost' };
  }
  const own = triggers(h);
  if (has(victim, 'frozen') && h.cause !== 'shatter' && (h.tags.includes('impact') || h.element === 'stone')) {
    return { def: ctx.data.reactions.shatter, status: has(victim, 'frozen'), prime: 'frost', trigger: h.tags.includes('impact') ? 'impact' : 'stone' };
  }
  let best = null;
  for (const status of victim.statuses) {
    const prime = ctx.data.statuses[status.id].prime;
    // What a cast threw onto its own targets is not its to use: the chain keeps what it spread.
    if (!prime || (status.spread && status.spread === h.cast)) continue;
    for (const trigger of own) {
      const def = reactionFor(ctx, victim, prime, trigger, h.cause);
      if (!def) continue;
      const newer = !best || status.t0 > best.status.t0 || (status.t0 === best.status.t0 &&
        (def.priority - best.def.priority || ELEMENT_ORDER.indexOf(best.prime) - ELEMENT_ORDER.indexOf(prime)) > 0);
      if (newer) best = { def, status, prime, trigger };
    }
  }
  return best;
}

/** Rule 4: an Afterglow sheath primes, and the core reacts with it. */
export function matchSheath(ctx, victim, sheath, element) {
  if (!sheath || !element) return null;
  const def = Object.values(ctx.data.reactions)
    .filter((d) => !d.ordered && matches(d, sheath, element) && allowed(ctx, d, victim))
    .sort((a, b) => b.priority - a.priority)[0];
  return def ? { def, status: null, prime: sheath, trigger: element } : null;
}

/** Damage multiplier and damage added by a reaction, before ward and armour. */
export function scale(ctx, match, victim, h) {
  const { def } = match;
  const rules = ctx.tune.reaction;
  let mult = def.mult;
  let extra = 0;
  if (def.id === 'shatter') mult = has(victim, 'frozen') ? rules.shatter : rules.shatterChilled;
  if (def.id === 'pyre') extra = def.effects[0].damagePerStack * (stacksOf(victim, 'wither') + (h.prime?.id === 'wither' ? h.prime.stacks : 0));
  if (def.id === 'backdraft') {
    const burn = has(victim, 'burn');
    const tick = ctx.data.statuses.burn.tick;
    // The burn may still be on its way: with the hit, or with its Afterglow sheath.
    const coming = h.prime?.id === 'burn' ? h.prime.stacks : match.prime === 'fire' ? 1 : 0;
    if (burn) extra = Math.ceil((burn.until - ctx.time) / tick.every) * tick.damage * burn.stacks;
    else extra = (ctx.data.statuses.burn.dur / tick.every) * tick.damage * coming;
  }
  return { mult, extra };
}

const others = (ctx, victim, r) => inShape(ctx.state.actors.filter((a) => a.side === victim.side && a !== victim && standing(a)), disc(victim, r));
const movable = (a) => !a.sim.steady && !a.hold && a.kind !== 'anchor';

/** A hit that a reaction deals: it can react again, but never with the same reaction. */
export function follow(ctx, h, victim, cause, damage, more = {}) {
  ctx.hit({
    src: h.src, victim: victim.id, spell: h.spell, cast: h.cast, cls: 'spell', element: h.element, sheath: null,
    tags: [], damage, heal: 0, poise: 0, prime: null, push: null, x: victim.x, y: victim.y + victim.h * 0.6,
    z: victim.z, echo: h.echo, side: h.side, cause, ...more,
  });
}

/** Drags `a` towards `to`, at most `dist` metres and never into it. */
export function pullTo(ctx, a, to, dist) {
  if (!movable(a)) return;
  const d = distance(a, to);
  const far = Math.min(dist, d - a.r - (to.r ?? 0));
  if (far <= 0.05) return;
  const speed = pushSpeed(ctx, far);
  a.sim.push.x = ((to.x - a.x) / d) * speed;
  a.sim.push.z = ((to.z - a.z) / d) * speed;
}

export function healParty(ctx, side, amount, from, kind, src, spell) {
  if (amount <= 0) return;
  for (const ally of alliesOf(ctx, side)) {
    send(ctx, 'mote', { from: { x: from.x, y: from.y + 1, z: from.z }, to: ally.id, kind, amount });
    ctx.hit({
      src, victim: ally.id, spell, cast: 0, cls: 'tick', element: null, sheath: null, tags: [], damage: 0, heal: amount,
      poise: 0, prime: null, push: null, x: ally.x, y: ally.y + ally.h * 0.6, z: ally.z, side,
    });
  }
}

/** Targets a spreading reaction reaches: those of the chain that carried it, else those near. */
function spreadTargets(ctx, victim, h) {
  const chain = ctx.state.casts.get(h.cast)?.chain;
  if (chain) return chain.filter((id) => id !== victim.id).map((id) => byId(ctx, id)).filter((a) => a && standing(a));
  return others(ctx, victim, ctx.tune.reaction.chainReach);
}

function jump(ctx, id, from, to, index) {
  send(ctx, 'reaction.jump', { id, from: from.id, to: to.id, index });
}

/** Fork: breadth first; every soaked enemy reached forks once, for one cast. */
function fork(ctx, def, victim, h, memory) {
  const op = def.effects[0];
  const forked = memory.forked;
  forked.add(victim.id);
  const queue = [victim];
  const damage = h.base * op.mult;
  let index = 0;
  while (queue.length) {
    const from = queue.shift();
    for (const next of others(ctx, from, op.r)) {
      if (forked.has(next.id)) continue;
      forked.add(next.id);
      jump(ctx, def.id, from, next, index++);
      const soaked = has(next, 'soaked');
      if (soaked) {
        removeStatus(ctx, next, 'soaked', 'reacted');
        next.sim.reactedAt = ctx.time;
        next.sim.reactedBy = def.id;
        next.sim.reactedCast = h.cast;
        queue.push(next);
        ctx.announce(def, next, h, soaked, 'tide', 'storm', damage * def.mult, [next.id]);
      }
      follow(ctx, h, next, def.id, soaked ? damage * def.mult : damage, {
        element: 'storm', prime: soaked ? null : { id: 'charge', stacks: 1 },
      });
    }
  }
}

/** The effect ops of reactions, by name. The ones only cataclysms use come with the rituals. */
export const effects = {
  burst(ctx, op, c) {
    if (!op.r) return;          // damage on the victim itself is part of the hit
    const centres = c.def.id === 'flashover' ? [c.victim, ...c.targets] : [c.victim];
    const hit = new Set();
    for (const centre of centres) {
      for (const a of inShape(ctx.state.actors.filter((x) => x.side === c.victim.side && standing(x)), disc(centre, op.r))) {
        if (hit.has(a.id) || (a === c.victim && c.def.id !== 'flashover')) continue;
        hit.add(a.id);
        follow(ctx, c.h, a, c.def.id, op.damage, op.status ? { prime: { id: op.status, stacks: op.stacks } } : {});
        c.reached.add(a.id);
      }
    }
  },
  unprime(ctx, op, c) {
    if (c.def.id === 'shatter') {
      if (c.victim.hold?.role === 'held') ctx.releaseHold(c.victim, 'shattered');
      spray(ctx, c);
    }
    for (const id of op.status) removeStatus(ctx, c.victim, id, 'reacted');
  },
  zone(ctx, op, c) {
    ctx.spawnZone({ kind: op.surface, shape: disc(c.victim, op.r), owner: c.h.src, spell: c.h.spell, cast: c.h.cast, dur: op.dur, side: c.h.side });
  },
  blind(ctx, op, c) {
    for (const a of inShape(enemiesOf(ctx, c.h.side), disc(c.victim, op.r))) addStatus(ctx, a, 'blinded', { dur: op.dur, owner: c.h.src });
  },
  prime(ctx, op, c) {
    if (op.stacks === 'double') {
      const own = stacksOf(c.victim, op.status);
      addStatus(ctx, c.victim, op.status, { stacks: own || 1, owner: c.h.src });
      c.victim.sim.woundAt = ctx.time;
    } else addStatus(ctx, c.victim, op.status, { dur: op.dur, owner: c.h.src, echo: c.h.echo });
  },
  bypassWard() {},
  store(ctx, op, c) {
    c.victim.sim.storeMult = op.mult;
    addStatus(ctx, c.victim, 'stasis', { dur: op.dur, owner: c.h.src });
  },
  spread(ctx, op, c) {
    if (op.reach === 'shatter') return;                 // Winterkill waits for the Shatter
    const stacks = op.stacks === 'own' ? Math.max(1, c.carried) : op.stacks;
    c.targets.forEach((a, i) => {
      jump(ctx, c.def.id, c.victim, a, i);
      addStatus(ctx, a, op.status, { stacks, owner: c.h.src, echo: c.h.echo, spread: c.h.cast });
      c.reached.add(a.id);
    });
  },
  pull(ctx, op, c) {
    for (const a of others(ctx, c.victim, op.r)) {
      if (op.only && !has(a, op.only)) continue;
      pullTo(ctx, a, c.victim, op.dist);
      c.reached.add(a.id);
      if (op.damage) follow(ctx, c.h, a, c.def.id, op.damage);
    }
  },
  drainWard(ctx, op, c) {
    const charge = c.ward;
    if (charge <= 0) return;
    if (c.victim.ward.v > 0) breakWard(ctx, c.victim);
    follow(ctx, c.h, c.victim, c.def.id, charge, { through: true });
  },
  silence(ctx, op, c) {
    addStatus(ctx, c.victim, 'silenced', { dur: op.dur, owner: c.h.src });
  },
  lift(ctx, op, c) {
    const { victim, h } = c;
    if (movable(victim)) {
      addStatus(ctx, victim, 'knockdown', { dur: op.dur, owner: h.src });
      victim.sim.lift = { t0: ctx.time, dur: op.dur, h: 1.6 };
    }
    ctx.later(op.dur, () => {
      if (standing(victim)) follow(ctx, h, victim, c.def.id, op.damage, { tags: ['impact'], element: 'stone' });
    });
  },
  knockdown(ctx, op, c) {
    const lift = c.def.effects.find((e) => e.op === 'lift');
    ctx.later(lift?.dur ?? 0, () => {
      for (const a of others(ctx, c.victim, op.r)) addStatus(ctx, a, 'knockdown', { dur: op.dur, owner: c.h.src });
    });
  },
  forkChain(ctx, op, c) {
    fork(ctx, c.def, c.victim, c.h, c.memory);
  },
  area(ctx, op, c) {
    const near = disc(c.victim, op.r);
    const wading = ctx.sameWater(c.victim.x, c.victim.z);
    const inside = (a) => inShape([a], near).length > 0 || wading(a);
    for (const a of ctx.state.actors) {
      if (!standing(a)) continue;
      if (a.side === c.victim.side) {
        if (inside(a)) {
          addStatus(ctx, a, op.status, { stacks: op.stacks, owner: c.h.src });
          c.reached.add(a.id);
        }
      } else if (inside(a)) addStatus(ctx, a, op.ally, { owner: c.h.src });
    }
  },
  healParty(ctx, op, c) {
    if (op.when === 'death') {
      c.victim.sim.pyre = { at: ctx.time, amount: op.amount, side: c.h.side, src: c.h.src, spell: c.h.spell };
      return;
    }
    const stacks = c.carried;
    healParty(ctx, c.h.side, op.perStack * stacks, c.victim, 'reap', c.h.src, c.h.spell);
  },
};

/** Shatter throws the victim's Wither onto those around it. */
function spray(ctx, c) {
  const wither = has(c.victim, 'wither');
  if (!wither || wither.spread === c.h.cast) return;
  const op = ctx.data.reactions.winterkill.effects[0];
  others(ctx, c.victim, op.r).forEach((a, i) => {
    jump(ctx, 'winterkill', c.victim, a, i);
    addStatus(ctx, a, 'wither', { stacks: wither.stacks, owner: wither.owner, spread: c.h.cast });
  });
  removeStatus(ctx, c.victim, 'wither', 'reacted');
}

/**
 * Consumes the prime, runs the effects and announces the reaction. `carried` counts stacks
 * including what the hit itself would have applied; `ward` is the charge before the hit.
 */
export function runReaction(ctx, match, victim, h, { damage, ward }) {
  const { def, status } = match;
  const memory = ctx.state.casts.get(h.cast) ?? ctx.newCast(h.cast, byId(ctx, h.src), null);
  const carried = stacksOf(victim, 'wither') + (h.prime?.id === 'wither' ? h.prime.stacks : 0);
  const c = { def, victim, h, memory, ward, carried, targets: [], reached: new Set([victim.id]) };
  if (def.effects.some((e) => e.op === 'spread')) c.targets = spreadTargets(ctx, victim, h);
  if (status && !def.keep && victim.statuses.includes(status)) removeStatus(ctx, victim, status.id, 'reacted');
  const announced = ctx.announce(def, victim, h, status, match.prime, match.trigger, damage, []);
  for (const op of def.effects) effects[op.op](ctx, op, c);
  announced.targets.push(...c.reached);
}
