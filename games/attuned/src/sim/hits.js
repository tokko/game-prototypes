// The hit queue (TECH 16, 17): damage, healing, wards, poise, primes, reactions and death.
import { EPS, send } from './state.js';
import { byId, standing, alliesOf, nearest, pushSpeed } from './targeting.js';
import { gainMana } from './actors.js';
import { addStatus, clearStatuses, has, otherPrime, removeStatus, stacksOf } from './statuses.js';
import { breakWard, setWard, strikeWard } from './wards.js';
import { healParty, matchCore, matchSheath, runReaction, scale } from './reactions.js';
import { breakCast } from './casts.js';
import { countReaction } from './resources.js';
import { noteHit } from './echo.js';

const WITHER_MOTE = 8;

export function newCast(ctx, serial, actor, spell) {
  const memory = {
    actor: actor?.id ?? 0, kind: actor?.kind ?? null, spell: spell?.id ?? null, t0: ctx.time, show: actor?.coin ?? null,
    basic: spell?.kind === 'basic', echo: false, sheathed: new Set(), reacted: new Set(), forked: new Set(),
    chain: null, healed: 0, harmed: 0, touched: false, turned: false,
  };
  ctx.state.casts.set(serial, memory);
  return memory;
}

export function processHits(ctx) {
  const { state } = ctx;
  const { maxHitRounds, maxHits } = ctx.tune.combat;
  let done = 0;
  for (let round = 0; round < maxHitRounds && state.hits.length && done < maxHits; round++) {
    const batch = state.hits.splice(0, maxHits - done);
    done += batch.length;
    for (const h of batch) resolve(ctx, h);
  }
}

function resolve(ctx, h) {
  const victim = byId(ctx, h.victim);
  if (!victim || !standing(victim)) return;
  const src = byId(ctx, h.src);
  h.side ??= src?.side ?? (victim.side === 'party' ? 'ashen' : 'party');
  if (ctx.state.echoes.length && h.cast > 0) noteHit(ctx, h.cast);
  if (h.side === victim.side) friendly(ctx, h, victim);
  else hostile(ctx, h, victim, src);
}

/** Whether Hernshaw's coin showed this side when the cast was made. */
function strong(ctx, h, side) {
  const memory = ctx.state.casts.get(h.cast);
  return memory?.kind === 'heron' && !memory.basic && !memory.echo && memory.show === side;
}

function remember(ctx, h, key, amount) {
  const memory = ctx.state.casts.get(h.cast);
  if (!memory) return;
  memory[key] += amount;
  memory.touched = true;
}

function friendly(ctx, h, victim) {
  if (h.cleanse) {
    for (const s of [...victim.statuses]) {
      if (ctx.data.statuses[s.id].side === 'foe') removeStatus(ctx, victim, s.id, 'cleansed');
    }
  }
  if (h.heal <= 0) return;
  const boosted = strong(ctx, h, 'life');
  const cut = Math.max(0, 1 - ctx.tune.coin.healCutPerWither * stacksOf(victim, 'wither'));
  const amount = h.heal * (boosted ? ctx.tune.coin.strong : 1) * cut;
  remember(ctx, h, 'healed', amount);
  const got = Math.min(amount, victim.hpMax - victim.hp);
  if (got > 0) {
    victim.hp += got;
    const event = { src: h.src, victim: victim.id, spell: h.spell, amount: got, x: victim.x, y: victim.y + victim.h * 0.6, z: victim.z };
    if (boosted) event.strong = true;
    send(ctx, 'heal', event);
  }
  const status = ctx.data.spells[h.spell]?.args.allyStatus;
  if (status) addStatus(ctx, victim, status, { owner: h.src });
}

/**
 * The reaction this hit causes on this victim; changes nothing. `sheath` is the prime its Afterglow
 * has to put on first, where the core finds nothing to react with. `first` is the cast's memory when
 * this is its first blow on the victim.
 */
function reactionOf(ctx, h, victim) {
  let match = matchCore(ctx, victim, h);
  const lockedNow = ctx.time - victim.sim.reactedAt < ctx.tune.reaction.lock - EPS;
  const passes = match?.def.id === 'quench' ||
    (h.tags.includes('squeeze') && ['flash_freeze', 'quench'].includes(victim.sim.reactedBy));
  const locked = lockedNow && !passes;
  const memory = ctx.state.casts.get(h.cast);
  const first = h.sheath && memory && !memory.sheathed.has(victim.id) ? memory : null;
  const sheath = first && !match && !locked ? ctx.data.elements[h.sheath].prime : null;
  if (sheath) match = matchSheath(ctx, victim, h.sheath, h.element);
  return { match: locked ? null : match, locked, sheath, first };
}

/** The sheath goes on: only a blow that reaches the victim leaves it. */
function wear(ctx, h, victim, sheath, match) {
  addStatus(ctx, victim, sheath, { owner: h.src, echo: h.echo });
  if (match) match.status = has(victim, sheath) ?? has(victim, ctx.data.statuses[sheath].becomes);
}

/** Whether the hit's own prime still goes on after what the reaction did. */
function primeAfter(h, match, locked, victim) {
  if (match) {
    const { leaves } = match.def;
    if (leaves === 'own') return h.prime;
    return leaves ? { id: leaves, stacks: 1 } : null;
  }
  return locked && h.cast === victim.sim.reactedCast ? null : h.prime;
}

function hostile(ctx, h, victim, src) {
  if (victim.immuneUntil > ctx.time + EPS) return;
  if (has(victim, 'stasis') && !h.stored) {
    victim.sim.stored.push({ ...h });
    return;
  }
  h.base = h.damage;
  const { match, locked, sheath, first } = h.cls === 'spell' ? reactionOf(ctx, h, victim) : { match: null, locked: false };
  let damage = h.damage * (strong(ctx, h, 'death') ? ctx.tune.coin.strong : 1);
  if (match) {
    const { mult, extra } = scale(ctx, match, victim, h);
    damage = damage * mult + extra;
  }
  for (const s of victim.statuses) damage *= ctx.data.statuses[s.id].armour;
  // The armour the sheath is about to split counts already.
  if (sheath && !has(victim, sheath)) damage *= ctx.data.statuses[sheath].armour;
  if (h.from && damage > 0) {
    damage = ctx.guard(victim, h.from, damage);
    if (damage <= EPS) return;
  }
  first?.sheathed.add(victim.id);
  if (sheath) wear(ctx, h, victim, sheath, match);
  const flags = {
    frozen: !!has(victim, 'frozen'), wither: !!has(victim, 'wither'), cracked: !!has(victim, 'cracked'),
    ward: victim.ward.v,
  };
  const absorbed = h.through ? 0 : strikeWard(ctx, victim, h, damage, match?.def.id === 'superconduct');
  const through = damage - absorbed;
  victim.hp -= through;
  if (victim.sim.immortal) victim.hp = Math.max(1, victim.hp);
  if (h.damage > 0 || h.cls === 'spell') {
    ctx.state.lastFightAt = ctx.time;
    victim.sim.hurtAt = ctx.time;
    ctx.alert(victim, src);
  }
  remember(ctx, h, 'harmed', damage);
  announceHit(ctx, h, victim, src, damage, absorbed);
  poise(ctx, h, victim, flags);
  if (match) runReaction(ctx, match, victim, h, { damage, ward: flags.ward });
  const prime = h.cls === 'basic' ? null : primeAfter(h, match, locked, victim);
  if (prime) applyPrime(ctx, h, victim, prime, absorbed, through);
  push(ctx, h, victim);
  afterwards(ctx, h, victim, src, damage);
  if (victim.hp <= EPS) {
    const way = flags.frozen || match?.def.id === 'shatter' ? 'shatter' : flags.wither ? 'wither' : 'plain';
    fall(ctx, victim, h, way, flags.wither);
  }
}

function announceHit(ctx, h, victim, src, damage, absorbed) {
  const dx = victim.x - (src?.x ?? h.x);
  const dz = victim.z - (src?.z ?? h.z);
  const d = Math.hypot(dx, dz) || 1;
  const event = {
    src: h.src, victim: victim.id, spell: h.spell, cast: h.cast, cls: h.cls, element: h.element ?? null,
    tags: h.tags, damage, absorbed, x: h.x, y: h.y, z: h.z, dirX: dx / d, dirZ: dz / d,
    heavy: damage >= ctx.tune.combat.heavyHit, echo: !!h.echo,
  };
  if (h.sheath) event.sheath = h.sheath;
  send(ctx, 'hit', event);
}

/** Stone and impact fill the bar; a full bar staggers. */
function poise(ctx, h, victim, flags) {
  const rules = ctx.tune.combat;
  if (ctx.time - victim.sim.poiseAt > rules.poiseReset) victim.poise = 0;
  victim.sim.poiseAt = ctx.time;
  if (!(h.poise > 0) || !victim.poiseMax || victim.sim.steady || victim.hold?.role === 'held') return;
  if (!h.tags.includes('impact') && h.element !== 'stone') return;
  victim.poise += h.poise * (flags.cracked ? ctx.data.statuses.cracked.poiseMult : 1);
  const limit = victim.poiseMax * (1 - ctx.data.statuses.wither.poiseCut * stacksOf(victim, 'wither'));
  if (victim.poise >= limit - EPS) {
    victim.poise = 0;
    stagger(ctx, victim, h.src);
  }
}

export function stagger(ctx, victim, src) {
  if (!standing(victim)) return;
  if (victim.hold?.role === 'holder') ctx.releaseHold(victim, 'torn');
  breakCast(ctx, victim);
  ctx.dropGuard(victim);
  setWard(ctx, victim, false);
  const dur = ctx.tune.combat.staggerDur;
  victim.act = {
    kind: 'stagger', spell: null, serial: 0, phase: 'recover', t0: ctx.time, releaseAt: ctx.time,
    until: ctx.time + dur, x: victim.x, z: victim.z, targetId: 0, k: 0,
  };
  send(ctx, 'stagger', { victim: victim.id, src });
}

function applyPrime(ctx, h, victim, prime, absorbed, through) {
  const def = ctx.data.statuses[prime.id];
  if (absorbed > 0 && through <= EPS && !def.throughWard && !prime.throughWard) return;
  if (h.cls === 'tick' && otherPrime(ctx, victim, def.prime)) return;
  addStatus(ctx, victim, prime.id, { stacks: prime.stacks, dur: prime.dur, owner: h.src, echo: h.echo });
}

function push(ctx, h, victim) {
  if (!h.push || victim.sim.steady || victim.hold || victim.kind === 'anchor') return;
  const speed = pushSpeed(ctx, 1);
  victim.sim.push.x = h.push.x * speed;
  victim.sim.push.z = h.push.z * speed;
  if (h.push.up) victim.sim.lift = { t0: ctx.time, dur: 0.5, h: h.push.up };
}

/** What a landed hit gives its source: mana from a basic, a squeeze or a drain. */
function afterwards(ctx, h, victim, src, damage) {
  if (!src) return;
  const spell = ctx.data.spells[h.spell];
  if (h.cls === 'basic') gainMana(ctx, src, spell.args.gain, 'basic');
  if (h.tags.includes('squeeze')) {
    const others = alliesOf(ctx, src.side).filter((a) => a !== src && a.mana < a.manaMax).sort((a, b) => a.mana - b.mana);
    if (others.length) gainMana(ctx, others[0], damage * spell.args.manaShare, 'squeeze', src.id);
  }
  if (spell?.args.drainMana && h.cls === 'spell' && !h.cause) drain(ctx, spell.args, victim, src);
}

/** Null Dart takes mana and the points of an Ashen ward; all it takes arrives as mana. */
function drain(ctx, args, victim, src) {
  let points = 0;
  if (victim.side === 'ashen' && victim.ward.v > 0) {
    points = Math.min(args.drainWard, victim.ward.v);
    victim.ward.v -= points;
    if (victim.ward.v <= EPS) breakWard(ctx, victim);
  }
  const mana = Math.min(args.drainMana, victim.mana);
  victim.mana -= mana;
  gainMana(ctx, src, points + mana, 'drain', victim.id);
}

/** A party member goes down and can get up again; anyone else dies. */
export function fall(ctx, victim, h, way, withered) {
  ctx.releaseHold(victim, 'dead');
  breakCast(ctx, victim);
  ctx.dropGuard(victim);
  clearStatuses(ctx, victim, 'death');
  Object.assign(victim, { hp: 0, poise: 0, act: null, airborne: false, swimming: false, hidden: false });
  victim.ward.committing = false;
  victim.sim.dash = null;
  victim.sim.stored.length = 0;
  victim.sim.diedAt = ctx.time;
  victim.sim.push = { x: 0, z: 0 };
  if (victim.side === 'party') {
    victim.down = true;
    victim.sim.input = { x: 0, z: 0 };
    victim.sim.basicOn = false;
    send(ctx, 'down', { actor: victim.id });
    return;
  }
  victim.alive = false;
  send(ctx, 'death', { victim: victim.id, src: h.src, spell: h.spell, way, x: victim.x, y: victim.y, z: victim.z });
  if (victim.kind === 'anchor') ctx.anchorBroken(victim);
  reward(ctx, victim, h, withered);
}

/** A withered death feeds the nearest ally of the killer's side; Pyre's death feeds them all. */
function reward(ctx, victim, h, withered) {
  const side = victim.side === 'ashen' ? 'party' : 'ashen';
  const pyre = victim.sim.pyre;
  if (pyre && ctx.time - pyre.at < 0.5) healParty(ctx, pyre.side, pyre.amount, victim, 'firebird', pyre.src, pyre.spell);
  if (!withered) return;
  const ally = nearest(alliesOf(ctx, side).filter((a) => a.hp < a.hpMax), victim);
  if (!ally) return;
  send(ctx, 'mote', { from: { x: victim.x, y: victim.y + 1, z: victim.z }, to: ally.id, kind: 'wither', amount: WITHER_MOTE });
  ctx.hit({
    src: h.src, victim: ally.id, spell: h.spell, cast: 0, cls: 'tick', element: null, sheath: null, tags: [],
    damage: 0, heal: WITHER_MOTE, poise: 0, prime: null, push: null, x: ally.x, y: ally.y + ally.h * 0.6, z: ally.z, side,
  });
}

/** Sends the reaction event, records the lock and discovery and counts Cadence. */
export function announce(ctx, def, victim, h, status, prime, trigger, power, targets) {
  const event = {
    id: def.id, victim: victim.id, src: h.src, cast: h.cast, prime, trigger, x: victim.x, y: victim.y + victim.h * 0.6,
    z: victim.z, power, first: h.side === 'party' && !ctx.state.discovered.has(def.id), targets, echo: !!h.echo,
  };
  if (h.side === 'party') ctx.state.discovered.add(def.id);
  send(ctx, 'reaction', event);
  Object.assign(victim.sim, { reactedAt: ctx.time, reactedBy: def.id, reactedCast: h.cast });
  countReaction(ctx, def, h, status, prime);
  return event;
}
