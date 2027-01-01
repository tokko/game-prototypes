// The ground: zones and solids, what they do to those on them, and what each element does to
// them (data/surfaces.js).
import { bounds, contains, centre } from '../core/shapes.js';
import { DT } from '../core/constants.js';
import { EPS, later, newId, send } from './state.js';
import { disc, inShape, overlaps, standing } from './targeting.js';
import { addStatus, has } from './statuses.js';
import { dropAgain } from './actors.js';

const ICE = ['ice_ribbon', 'ice_sheet'];
const HAZARD_BEAT = 0.5;
const ICE_DUST = 2;

const kindOf = (ctx, zone) => ctx.data.surfaces.kinds[zone.kind];
const isWater = (ctx, zone) => !!kindOf(ctx, zone)?.water;
const view = (z) => ({ id: z.id, kind: z.kind, spell: z.spell, owner: z.owner, shape: z.shape, y: z.y, until: z.until });

/** Height of the ground, or of the water over it, under the middle of a shape. */
function levelAt(ctx, shape) {
  const p = centre(shape);
  return ctx.world.groundY(p.x, p.z) + ctx.world.waterDepth(p.x, p.z);
}

export function spawnZone(ctx, { kind, shape, owner = 0, spell = null, cast = 0, side = 'party', dur, ...more }) {
  const def = ctx.data.surfaces.kinds[kind];
  const zone = {
    id: newId(ctx), kind, spell, cast, owner, side, shape, y: levelAt(ctx, shape), t0: ctx.time,
    until: ctx.time + (dur ?? def?.dur ?? 1), element: def ? def.element : ctx.data.spells[spell]?.element ?? null,
    body: null, electrified: false, seen: new Map(), echoed: new Set(), dustUntil: 0, ...more,
  };
  ctx.state.zones.push(zone);
  if (def?.water) joinWaters(ctx);
  send(ctx, 'zone.start', view(zone));
  return zone;
}

export function endZone(ctx, zone) {
  const at = ctx.state.zones.indexOf(zone);
  if (at < 0) return;
  ctx.state.zones.splice(at, 1);
  send(ctx, 'zone.end', view(zone));
  if (isWater(ctx, zone)) joinWaters(ctx);
}

/** Whether any part of a shape is over water: its bounds are sampled. */
function overLake(ctx, shape) {
  const b = bounds(shape);
  const cells = 10;
  for (let i = 0; i <= cells; i++) {
    for (let j = 0; j <= cells; j++) {
      const x = b.minX + ((b.maxX - b.minX) * i) / cells;
      const z = b.minZ + ((b.maxZ - b.minZ) * j) / cells;
      if (ctx.world.waterDepth(x, z) > 0 && contains(shape, x, z, 0.05)) return true;
    }
  }
  return false;
}

/** Water that touches is one body; what touches the lake belongs to the lake. */
function joinWaters(ctx) {
  const waters = ctx.state.zones.filter((z) => isWater(ctx, z));
  const parent = waters.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < waters.length; i++) {
    for (let j = i + 1; j < waters.length; j++) {
      if (overlaps(waters[i].shape, waters[j].shape)) parent[find(j)] = find(i);
    }
  }
  const lake = new Set(waters.map((z, i) => (overLake(ctx, z.shape) ? find(i) : -1)));
  waters.forEach((z, i) => {
    z.body = lake.has(find(i)) ? 'lake' : `w${waters[find(i)].id}`;
  });
}

/** Who shares the water standing at (x, z): whoever its zones reach and, in the lake, whoever wades it. */
export function sameWater(ctx, x, z) {
  const here = ctx.state.zones.find((zone) => isWater(ctx, zone) && contains(zone.shape, x, z));
  const body = here?.body ?? (ctx.world.waterDepth(x, z) > 0 ? 'lake' : null);
  const shapes = body ? ctx.state.zones.filter((zone) => zone.body === body).map((zone) => zone.shape) : [];
  return (a) => (body === 'lake' && ctx.world.waterDepth(a.x, a.z) > 0 && !onIce(ctx, a.x, a.z)) ||
    shapes.some((shape) => inShape([a], shape).length > 0);
}

export const onIce = (ctx, x, z) => ctx.state.zones.some((zone) => ICE.includes(zone.kind) && contains(zone.shape, x, z));

/** Ice, or what the world lets the actor walk on. */
export const canStand = (ctx, x, z, a) => onIce(ctx, x, z) || ctx.world.walkable(x, z, a?.kind);

/** Whether the feet at (x, z) are in water: a water zone, or the lake without ice on it. */
function inBody(ctx, body, x, z) {
  if (body === 'lake' && ctx.world.waterDepth(x, z) > 0 && !onIce(ctx, x, z)) return true;
  return ctx.state.zones.some((zone) => zone.body === body && contains(zone.shape, x, z));
}

const wetPoint = (ctx, x, z) => (ctx.world.waterDepth(x, z) > 0 && !onIce(ctx, x, z)) ||
  ctx.state.zones.some((zone) => isWater(ctx, zone) && contains(zone.shape, x, z));

export function spawnSolid(ctx, { kind, shape, h, owner = 0, dur, collider, at, spell = null }) {
  const solid = {
    id: newId(ctx), kind, shape, h, owner, t0: ctx.time, until: ctx.time + dur, at: at ?? centre(shape), spell,
    colliderId: collider ? ctx.world.addDynamic(collider) : 0,
  };
  ctx.state.solids.push(solid);
  send(ctx, 'solid.start', { id: solid.id, kind, shape, h });
  return solid;
}

export function endSolid(ctx, solid, why) {
  const at = ctx.state.solids.indexOf(solid);
  if (at < 0) return;
  ctx.state.solids.splice(at, 1);
  if (solid.colliderId) ctx.world.removeDynamic(solid.colliderId);
  send(ctx, 'solid.end', { id: solid.id, kind: solid.kind, shape: solid.shape, h: solid.h, why });
}

const foes = (ctx, side) => ctx.state.actors.filter((a) => a.side !== side && standing(a));

/** A hit of the ground or of what was done to it. */
function groundHit(ctx, by, victim, more) {
  ctx.hit({
    src: by.owner, victim: victim.id, spell: by.spell, cast: by.cast, cls: 'tick', element: null, sheath: null, tags: [],
    damage: 0, heal: 0, poise: 0, prime: null, push: null, x: victim.x, y: victim.y + 0.2, z: victim.z, echo: !!by.echo,
    side: by.side, ...more,
  });
}

/** A water body carries a charge: it warns, then arcs to every enemy in it, once. */
function electrify(ctx, body, by, rule) {
  const zones = ctx.state.zones.filter((z) => z.body === body);
  if (ctx.state.charged.has(body)) return;
  const strikeAt = ctx.time + ctx.tune.reaction.electrifyWarn;
  ctx.state.charged.add(body);
  for (const z of zones) z.electrified = true;
  send(ctx, 'zone.electrify', { body, zones: zones.map((z) => z.id), strikeAt });
  later(ctx, ctx.tune.reaction.electrifyWarn, () => {
    ctx.state.charged.delete(body);
    for (const z of zones) z.electrified = false;
    for (const v of foes(ctx, by.side)) {
      if (inBody(ctx, body, v.x, v.z)) groundHit(ctx, by, v, { element: 'storm', damage: rule.damage });
    }
  });
}

/**
 * A surface turns into another where it lies. The new one is a zone of its own, so that whoever draws
 * zones starts afresh; `zone.change` carries the old id and both kinds.
 */
function turn(ctx, zone, next) {
  const turned = spawnZone(ctx, { shape: zone.shape, ...next });
  send(ctx, 'zone.change', { ...view(turned), id: zone.id, from: zone.kind });
  endZone(ctx, zone);
}

const kept = (zone) => ({ owner: zone.owner, spell: zone.spell, cast: zone.cast, side: zone.side });

/** What each effect of data/surfaces.js does to a zone that an element has reached. */
const CHANGES = {
  steam(ctx, zone, rule) {
    // Ice on the lake just melts back into it.
    if (ctx.world.waterDepth(...Object.values(centre(zone.shape))) > 0) return endZone(ctx, zone);
    turn(ctx, zone, { kind: rule.to, ...kept(zone) });
    spawnZone(ctx, { kind: 'steam', shape: zone.shape, ...kept(zone) });
  },
  electrify(ctx, zone, rule, by) {
    electrify(ctx, zone.body, by, rule);
  },
  freeze(ctx, zone, rule, by) {
    turn(ctx, zone, { kind: rule.to, ...kept(by) });
  },
  charged(ctx, zone, rule, by) {
    electrify(ctx, zone.body, by, ctx.data.surfaces.rules.find((r) => r.effect === 'electrify'));
  },
  ice_dust(ctx, zone) {
    zone.dustUntil = ctx.time + ICE_DUST;
    zone.seen.clear();
  },
  scald(ctx, zone, rule, by) {
    const { damage } = ctx.data.reactions.scald.effects[0];
    for (const v of foes(ctx, by.side)) {
      if (contains(zone.shape, v.x, v.z, v.r)) groundHit(ctx, by, v, { element: 'fire', damage });
    }
    turn(ctx, zone, { kind: rule.to, ...kept(zone) });
  },
  become(ctx, zone, rule) {
    turn(ctx, zone, { kind: rule.to, ...kept(zone), dur: rule.dur });
  },
};

/** The rule an element has for a zone: its own kind's before the one for all water. */
function ruleFor(ctx, zone, element) {
  const rules = ctx.data.surfaces.rules.filter((r) => r.element === element);
  return rules.find((r) => r.on === zone.kind) ?? (isWater(ctx, zone) ? rules.find((r) => r.on === 'water') : undefined);
}

/** The pillar goes to shards, and whoever raised it can no longer launch it. */
function burstObelisk(ctx, solid, rule, element, by) {
  endSolid(ctx, solid, 'burst');
  const owner = ctx.state.actors.find((a) => a.id === solid.owner);
  if (owner) dropAgain(ctx, owner, solid.spell);
  const shape = disc(solid.at, rule.r);
  for (const v of foes(ctx, by.side)) {
    if (contains(shape, v.x, v.z, v.r)) {
      groundHit(ctx, by, v, { cls: 'spell', element, tags: rule.tags, damage: rule.damage, cause: 'obelisk' });
    }
  }
}

/**
 * An element reaches a patch of ground: a hit area, a projectile's end, a beam, a dash or a
 * landing. `by` = { owner, spell, cast, side }.
 */
export function touch(ctx, shape, element, by) {
  if (!element) return;
  const overWater = overLake(ctx, shape);
  let wetted = false;
  for (const zone of [...ctx.state.zones]) {
    const rule = ruleFor(ctx, zone, element);
    if (!rule || !overlaps(shape, zone.shape)) continue;
    wetted ||= isWater(ctx, zone);
    CHANGES[rule.effect ?? 'become'](ctx, zone, rule, by);
  }
  for (const solid of [...ctx.state.solids]) {
    const rule = ctx.data.surfaces.rules.find((r) => r.on === solid.kind && r.element === element);
    if (rule && overlaps(shape, solid.shape)) burstObelisk(ctx, solid, rule, element, by);
  }
  if (!overWater) return;
  const rule = ctx.data.surfaces.rules.find((r) => r.on === 'water' && r.element === element);
  if (rule?.effect === 'electrify') electrify(ctx, 'lake', by, rule);
  else if (rule?.effect === 'freeze' && !wetted) {
    spawnZone(ctx, { kind: rule.to, shape, owner: by.owner, spell: by.spell, cast: by.cast, side: by.side });
  }
}

/** True once a beat for each actor and zone; true at once on first contact. */
function beat(ctx, zone, a, every) {
  const next = zone.seen.get(a.id);
  if (next !== undefined && ctx.time < next - EPS) return false;
  zone.seen.set(a.id, ctx.time + every);
  return true;
}

const enemyOf = (zone, a) => a.side !== zone.side;
const own = (zone, more) => ({ spell: zone.spell, cast: zone.cast, owner: zone.owner, side: zone.side, ...more });

function hazard(ctx, zone, def, a) {
  if (!enemyOf(zone, a) || wetPoint(ctx, a.x, a.z) || !beat(ctx, zone, a, HAZARD_BEAT)) return;
  const prime = def.prime ? { id: def.prime, stacks: 1 } : null;
  groundHit(ctx, own(zone), a, { element: def.element, damage: def.damagePerS * HAZARD_BEAT, prime });
}

/** What standing in a zone of this kind does, every tick. */
const GROUND = {
  ice_ribbon(ctx, zone, def, a) {
    if (enemyOf(zone, a)) {
      a.sim.slip = true;
      if (!has(a, 'chill') && !has(a, 'frozen') && beat(ctx, zone, a, HAZARD_BEAT)) {
        groundHit(ctx, own(zone), a, { element: 'frost', prime: { id: def.prime, stacks: 1 } });
      }
    } else addStatus(ctx, a, 'hasted', { owner: zone.owner });
  },
  ice_sheet(ctx, zone, def, a) {
    if (enemyOf(zone, a)) a.sim.slip = true;
  },
  burning: hazard,
  slag: hazard,
  reedbed(ctx, zone, def, a) {
    const spell = ctx.data.spells.reedbed;
    if (enemyOf(zone, a)) {
      Object.assign(a.sim, { slow: def.walk.slow, slowUntil: ctx.time + 2 * DT });
      const first = !zone.seen.has(a.id);
      if (beat(ctx, zone, a, spell.args.every)) {
        groundHit(ctx, own(zone), a, {
          cls: first ? 'spell' : 'tick', element: 'lifedeath', damage: spell.damage, prime: { id: def.prime, stacks: 1 },
        });
      }
    } else if (beat(ctx, zone, a, spell.args.every)) {
      groundHit(ctx, own(zone), a, { heal: spell.heal, spell: spell.id });
    }
  },
  mire(ctx, zone, def, a) {
    if (!enemyOf(zone, a)) return;
    if (!zone.seen.has(a.id)) addStatus(ctx, a, 'rooted', { dur: ctx.data.statuses.mired.rootFirst, owner: zone.owner });
    zone.seen.set(a.id, ctx.time);
    addStatus(ctx, a, 'mired', { owner: zone.owner });
  },
  dim(ctx, zone, def, a) {
    if (enemyOf(zone, a)) addStatus(ctx, a, 'silenced', { dur: 0.3, owner: zone.owner });
  },
  mirrorpool(ctx, zone, def, a) {
    const { args } = ctx.data.spells.mirrorpool;
    if (!enemyOf(zone, a)) {
      a.hidden = true;
      a.sim.poolRegen = args.manaRegen;
      addStatus(ctx, a, args.allyStatus, { dur: 0.5, owner: zone.owner });
    } else if (ctx.time < zone.dustUntil && beat(ctx, zone, a, ICE_DUST)) {
      groundHit(ctx, own(zone), a, { element: 'frost', prime: { id: 'chill', stacks: 1 } });
    }
  },
};

/** Water wets the Ashen who stand in it (TECH 16). */
function soak(ctx, a) {
  if (a.side !== 'ashen' || a.kind === 'anchor' || ctx.time < a.sim.soakAt - EPS) return;
  if (ctx.time - a.sim.reactedAt < ctx.tune.reaction.lock) return;
  const zone = ctx.state.zones.find((z) => isWater(ctx, z) && contains(z.shape, a.x, a.z));
  if (!zone && !(ctx.world.waterDepth(a.x, a.z) > 0 && !onIce(ctx, a.x, a.z))) return;
  a.sim.soakAt = ctx.time + ctx.tune.reaction.soakEvery;
  const by = zone ? own(zone) : { spell: null, cast: 0, owner: a.sim.wetBy, side: 'party' };
  groundHit(ctx, by, a, { element: 'tide', prime: { id: 'soaked', stacks: 1 } });
}

export function updateZones(ctx) {
  const { state } = ctx;
  for (const zone of [...state.zones]) {
    if (ctx.time >= zone.until - EPS) {
      endZone(ctx, zone);
      continue;
    }
    if (zone.pull) pull(ctx, zone);
    if (zone.onTick && ctx.time >= zone.next - EPS) {
      zone.next += zone.every;
      zone.onTick();
    }
  }
  for (const solid of [...state.solids]) if (ctx.time >= solid.until - EPS) endSolid(ctx, solid, 'expired');
  for (const a of state.actors) {
    a.hidden = false;
    a.sim.slip = false;
    a.sim.poolRegen = 1;
    if (!standing(a) || a.airborne) continue;
    for (const zone of state.zones) {
      if (GROUND[zone.kind] && contains(zone.shape, a.x, a.z)) GROUND[zone.kind](ctx, zone, kindOf(ctx, zone), a);
    }
    soak(ctx, a);
  }
  state.effects = state.effects.filter((effect) => effect());
}

/** The Gravity Well drags enemies to its middle. */
function pull(ctx, zone) {
  for (const a of foes(ctx, zone.side)) {
    if (a.hold || a.sim.steady || a.kind === 'anchor' || !contains(zone.shape, a.x, a.z, a.r)) continue;
    const dx = zone.centre.x - a.x;
    const dz = zone.centre.z - a.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.3) continue;
    const speed = Math.min(zone.pull, d / DT);
    a.sim.push.x = (dx / d) * speed;
    a.sim.push.z = (dz / d) * speed;
  }
}
