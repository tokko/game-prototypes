// A strike lands (TECH.md 14.1): damage by the sigils, every prime it finds set off, then the
// row's effects, Bind, Dwell and the primes it leaves behind.
import { DT } from '../../core/constants.js';
import { contains } from '../../core/shapes.js';
import { data } from '../../data/index.js';
import { standing } from '../targeting.js';
import { addStatus } from '../statuses.js';
import { healParty, pullTo, runReaction, scale } from '../reactions.js';
import { touch } from '../zones.js';
import { delayAt } from './footprint.js';
import { applyEffects, blow, countOf } from './effects.js';

const rules = data.tuning.ritual;
const BEAT = 0.5;

/** Fewer sigils, a smaller and weaker thing; the Ashen's is smaller still. */
export const sizeOf = (r) => (1 - rules.sizeStep * (rules.maxSigils - r.sigils.length)) * (r.side === 'ashen' ? rules.ashenSize : 1);

/** Damage is spread over the ground covered: a small shape hits harder. */
export const areaOf = (r) => Math.min(rules.areaMax, Math.max(rules.areaMin, Math.sqrt(rules.areaRef / r.footprint.area)));

export function damageOf(r) {
  const strikes = countOf(r, 'strike');
  const raw = rules.damageBase + rules.damagePerStrike * strikes + rules.damagePerOther * (r.sigils.length - strikes);
  return raw * sizeOf(r) * areaOf(r);
}

/** On the ground of the shape, not far above it on a wall nor below it. */
function inside(ctx, shape, a) {
  if (!contains(shape, a.x, a.z, a.r)) return false;
  const up = a.y - ctx.world.groundY(a.x, a.z);
  return a.swimming || (up <= rules.targetAbove && up >= -rules.targetBelow);
}

const pairs = (def) => [def.pair, ...(def.alt ?? [])];
const reactionOf = (prime, trigger) => Object.values(data.reactions)
  .filter((d) => !d.ordered && pairs(d).some(([a, b]) => (a === prime && b === trigger) || (b === prime && a === trigger)))
  .sort((a, b) => b.priority - a.priority)[0];

/** One reaction for every prime the victim carries, oldest first; none twice. */
function matches(ctx, r, victim, element, undertone) {
  const found = [];
  const impact = countOf(r, 'strike') > 0;
  for (const status of victim.statuses) {
    const prime = status.id === 'slagged' ? 'slagged' : data.statuses[status.id].prime;
    if (!prime) continue;
    // A prime of the striking element is answered by the other one drawn into the circle.
    const other = prime === element ? undertone : element;
    const triggers = status.id === 'frozen' && impact ? ['impact', other] : [other, impact ? 'impact' : null];
    for (const trigger of triggers) {
      if (!trigger) continue;
      const def = prime === 'slagged' ? (trigger === 'frost' ? data.reactions.quench : null) : reactionOf(prime, trigger);
      if (!def || found.some((m) => m.def === def)) continue;
      if (def.id === 'open_wound' && ctx.time - victim.sim.woundAt < def.every) continue;
      found.push({ def, status, prime, trigger });
      break;
    }
  }
  return found;
}

/** The blow on one enemy: only the largest multiplier counts, every reaction happens. */
function smite(ctx, r, victim, damage, element, undertone, from) {
  if (!standing(victim) || victim.immuneUntil > ctx.time) return;
  const h = {
    src: r.owner, victim: victim.id, spell: r.cataclysm, cast: -r.id, cls: 'spell', element, sheath: null,
    tags: countOf(r, 'strike') ? ['ritual', 'impact'] : ['ritual'], damage, base: damage, prime: null, side: r.side,
    echo: false,
  };
  const found = matches(ctx, r, victim, element, undertone);
  const as = (m) => ({ ...h, element: m.trigger === 'impact' ? element : m.trigger });
  let mult = 1;
  let extra = 0;
  if (found.length) {
    const scaled = found.map((m) => scale(ctx, m, victim, as(m)));
    mult = Math.max(...scaled.map((s) => s.mult));
    extra = scaled.reduce((sum, s) => sum + s.extra, 0);
  }
  for (const m of found) {
    if (standing(victim)) runReaction(ctx, m, victim, as(m), { damage: damage * mult, ward: victim.ward.v });
  }
  // The lock: what has just reacted must not react again to the same blow.
  Object.assign(victim.sim, { reactedAt: ctx.time, reactedCast: -r.id });
  blow(ctx, r, victim, {
    element, tags: h.tags, damage: damage * mult + extra, poise: 40,
    // The party's Bulwark can stand against what the Ashen draw.
    ...(r.side === 'ashen' && { from }),
  });
}

const prime = (ctx, r, victims, primes) => {
  for (const v of victims) {
    if (!standing(v)) continue;
    for (const p of primes) addStatus(ctx, v, p.id, { stacks: p.stacks, owner: r.owner });
  }
};

/** Bind holds by the element that leads. */
function bind(ctx, r, victims, centre) {
  const binds = countOf(r, 'bind');
  if (!binds) return;
  const dur = rules.bindBase + rules.bindPer * binds;
  for (const v of victims) {
    if (!standing(v)) continue;
    const hold = (id) => addStatus(ctx, v, id, { dur, owner: r.owner });
    if (r.dominant === 'frost') hold('frozen');
    else {
      if (r.dominant === 'void') pullTo(ctx, v, centre, rules.bindPull);
      hold('rooted');
      if (r.dominant === 'storm') hold('silenced');
    }
  }
}

/** Dwell: the shape goes on working, for harm or, on the Life side, for healing. */
function dwell(ctx, r, cataclysm) {
  const n = countOf(r, 'dwell');
  if (!n) return;
  const damage = damageOf(r) * (rules.dwellDamage + rules.dwellDamageStep * (n - 1)) * BEAT;
  const shape = r.footprint.shape;
  // Last Autumn: whoever dies in the shape while it lies there still feeds the party.
  const reap = cataclysm.effects.find((op) => op.op === 'healParty');
  const held = new Set();
  const zone = ctx.spawnZone({
    kind: 'dwell', shape, owner: r.owner, spell: r.cataclysm, cast: -r.id, side: r.side,
    dur: cataclysm.harms ? rules.dwellPer * n : rules.meadowPer * n, every: BEAT, next: ctx.time + BEAT,
    onTick() {
      for (const a of held) {
        if (a.alive) continue;
        held.delete(a);
        if (reap) healParty(ctx, r.side, reap.amount, a, 'reap', r.owner, r.cataclysm);
      }
      for (const a of ctx.state.actors) {
        if ((a.side === r.side) === cataclysm.harms || !standing(a) || !inside(ctx, shape, a)) continue;
        held.add(a);
        if (cataclysm.harms) blow(ctx, r, a, { cls: 'tick', damage });
        else blow(ctx, r, a, { cls: 'tick', element: null, heal: rules.meadowHeal * BEAT });
      }
    },
  });
  zone.element = r.dominant;
}

/** One entry of the ritual's schedule. `tell(ids)` announces it before anything of it happens. */
export function land(ctx, r, index, tell) {
  const s = r.strikes[index];
  const cataclysm = data.cataclysms[r.cataclysm];
  const harms = cataclysm.harms;
  const echo = countOf(r, 'echo');
  const everyone = ctx.state.actors;
  const struck = (r.struck[s.repeat] ??= new Set());
  const victims = everyone.filter((a) => a.side !== r.side && standing(a) && !struck.has(a.id) && inside(ctx, s.shape, a));
  for (const v of victims) struck.add(v.id);
  const allies = everyone.filter((a) => a.side === r.side && a.alive && inside(ctx, s.shape, a));
  const damage = damageOf(r) * (s.repeat ? rules.echoDamage : 1);
  const from = { x: r.footprint.centre.x, z: r.footprint.centre.z };
  const before = new Map(victims.map((v) => [v.id, v.hp]));
  const fifths = cataclysm.effects.find((op) => op.damage === 'fifth');
  let last = 0;
  tell((harms ? victims : allies).map((a) => a.id));

  if (harms && fifths) {
    // Confluence: five blows, each answering what the ones before it left.
    fifths.elements.forEach((element, i) => {
      last = i * fifths.gap;
      ctx.later(last, () => {
        for (const v of victims) smite(ctx, r, v, damage / fifths.elements.length, element, null, from);
        ctx.later(DT, () => prime(ctx, r, victims, [{ id: data.elements[element].prime, stacks: 1 }]));
      });
    });
  } else if (harms) {
    for (const v of victims) {
      const delay = delayAt(r.footprint, r, echo, v.x, v.z);
      last = Math.max(last, delay);
      ctx.later(delay, () => smite(ctx, r, v, damage, r.dominant, r.undertone, from));
    }
  }

  // Long Winter freezes the water itself, for longer than a frost spell would.
  if (!cataclysm.effects.some((op) => op.op === 'surface' && op.from === 'water')) {
    touch(ctx, s.shape, r.dominant, { owner: r.owner, spell: r.cataclysm, cast: -r.id, side: r.side });
  }

  // The rest waits until the blows are in, so that it falls on the survivors.
  ctx.later(last + 2 * DT, () => {
    const dealt = victims.reduce((sum, v) => sum + Math.max(0, before.get(v.id) - Math.max(0, v.hp)), 0);
    applyEffects(ctx, cataclysm.effects, {
      r, shape: s.shape, centre: centreOfStrike(r, s), victims, allies, size: sizeOf(r), area: areaOf(r),
      first: index === 0, repeat: s.repeat, dealt,
    });
    if (harms) {
      prime(ctx, r, victims, cataclysm.primes);
      bind(ctx, r, victims, centreOfStrike(r, s));
    }
    if (index === 0) dwell(ctx, r, cataclysm);
  });
}

function centreOfStrike(r, s) {
  return s.shape.type === 'disc' ? { x: s.shape.x, z: s.shape.z } : r.footprint.centre;
}

