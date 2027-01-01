// Casting in the stub simulation: one script per spell kind with the times, shapes and reach
// of data/spells.js, so that effects and HUD can be built before the real rules exist.
import { DT } from '../../core/constants.js';
import { clamp, lerp, wrapAngle } from '../../core/math.js';
import { centre, contains } from '../../core/shapes.js';
import {
  addStatus, blocked, byId, gainMana, heal, hit, removeStatus, standing,
} from './actors.js';

const DEG = Math.PI / 180;
const RECOVER = 0.15;

const yawTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const step = (from, yaw, d) => ({ x: from.x + Math.sin(yaw) * d, z: from.z + Math.cos(yaw) * d });
const capsule = (a, b, r) => ({ type: 'capsule', ax: a.x, az: a.z, bx: b.x, bz: b.z, r });
const disc = (p, r) => ({ type: 'disc', x: p.x, z: p.z, r });
const sector = (p, yaw, deg, r, r0) => ({ type: 'sector', x: p.x, z: p.z, yaw, half: (deg * DEG) / 2, r, r0 });

export function spellFor(S, a, slot) {
  const def = S.data.actors[a.kind];
  // Five elements of four spells: the wolf, and the Magister who copies him.
  if (a.kind === 'wolf' || a.kind === 'magister') {
    return slot === 'sig' ? null : def.spells[def.elements.indexOf(a.element) * 4 + slot - 1];
  }
  if (a.side === 'party') return def.spells[slot === 'sig' ? 4 : slot - 1];
  return def.spells[(slot === 'sig' ? 1 : slot) - 1] ?? null;
}

/** The aim pulled in to the spell's reach. */
function within(a, aim, range, least = 0) {
  const d = Math.hypot(aim.x - a.x, aim.z - a.z);
  return step(a, d > 0.01 ? yawTo(a, aim) : a.yaw, clamp(d, least, range));
}

const enemies = (S, a) => S.actors.filter((o) => o.side !== a.side && standing(o));
const allies = (S, a) => S.actors.filter((o) => o.side === a.side);
const inShape = (list, shape) => list.filter((o) => contains(shape, o.x, o.z, o.r));
const nearest = (list, p, range = Infinity) => list
  .map((o) => ({ o, d: Math.hypot(o.x - p.x, o.z - p.z) }))
  .filter((e) => e.d <= range)
  .sort((x, y) => x.d - y.d)[0]?.o ?? null;

/** The ground shape of a spell cast by `a` at `aim`: used by the preview and by tells. */
export function shapeFor(S, spell, a, aim) {
  const yaw = Math.hypot(aim.x - a.x, aim.z - a.z) > 0.01 ? yawTo(a, aim) : a.yaw;
  const near = within(a, aim, spell.range);
  const args = spell.args;
  if (spell.shape) {
    const s = spell.shape;
    if (s.type === 'sector') return sector(a, yaw, s.arcDeg, s.r);
    if (s.type === 'disc') return disc(s.offset === undefined ? near : step(a, yaw, s.offset), s.r);
    return capsule(a, step(a, yaw, s.length), s.r);
  }
  const p = spell.preview ?? { type: 'lane', w: 0.4 };
  const dash = spell.kind.startsWith('dash');
  const reach = dash ? within(a, aim, spell.range, 2) : step(a, yaw, spell.range);
  switch (p.type) {
    case 'lane':
    case 'hook':
    case 'corridor':
      return capsule(a, reach, p.w / 2);
    case 'curves':
      return { type: 'multi', items: [-1, 0, 1].map((i) => capsule(a, step(a, yaw + i * args.spreadDeg * DEG, spell.range), p.w / 2)) };
    case 'sector':
      return sector(a, yaw, p.arcDeg, spell.range);
    case 'self':
      return disc(a, p.r);
    case 'blink':
      return { type: 'multi', items: [disc(a, args.startR), disc(near, p.r)] };
    case 'bulwark':
      return sector(near, yaw, p.arcDeg, p.r, p.r - 0.3);
    case 'chain': {
      const marks = chainTargets(S, a, args, spell.range, near);
      return marks.length ? { type: 'multi', items: marks.map((o) => disc(o, 0.7)) } : capsule(a, near, 0.15);
    }
    case 'tether':
    case 'ally': {
      const friend = nearest(allies(S, a), near, 3) ?? a;
      return disc(friend, 0.8);
    }
    default:
      return disc(dash ? reach : near, p.r);
  }
}

function chainTargets(S, a, args, range, aim) {
  const found = [];
  let from = nearest(enemies(S, a).filter((o) => Math.hypot(o.x - a.x, o.z - a.z) <= range), aim);
  while (from && found.length < args.targets) {
    found.push(from);
    from = nearest(enemies(S, a).filter((o) => !found.includes(o)), from, args.jumpR);
  }
  return found;
}

export function refusal(S, a, spell) {
  if (!spell) return 'locked';
  if (!standing(a) || a.hold || a.ritual || a.act?.phase === 'tell' || a.act?.phase === 'hold') return 'busy';
  if (blocked(S, a, 'cast')) return 'silenced';
  if (a.ward.committing) return 'warding';
  const again = a.again?.spell === spell.id && S.time < a.again.until;
  if (!again && !S.freeCasts && (a.cd[spell.id]?.readyAt ?? 0) > S.time) return 'cooldown';
  if (!S.freeCasts && a.mana < (again ? spell.args.againMana : spell.mana)) return 'mana';
  return null;
}

export function startCast(S, a, spell, slot, request) {
  const why = refusal(S, a, spell);
  if (why) {
    if (spell?.kind !== 'basic') S.emit('cast.refused', { actor: a.id, slot, spell: spell?.id, reason: why });
    return false;
  }
  const again = a.again?.spell === spell.id && S.time < a.again.until;
  const aim = {
    x: request.x ?? a.x + Math.sin(a.yaw) * spell.range,
    z: request.z ?? a.z + Math.cos(a.yaw) * spell.range,
  };
  const target = request.target ? byId(S, request.target) : null;
  if (target) Object.assign(aim, { x: target.x, z: target.z });
  const yaw = request.yaw ?? (Math.hypot(aim.x - a.x, aim.z - a.z) > 0.01 ? yawTo(a, aim) : a.yaw);
  a.yaw = yaw;
  const element = spell.element ?? a.element;
  const sheath = a.afterglow && spell.kind !== 'basic' ? a.afterglow.element : null;
  const speed = 1 - S.data.tuning.cadence.speedPerStep * a.cadence.steps;
  const lasts = spell.cast * speed;
  const serial = ++a.serial;
  a.act = {
    kind: spell.kind.startsWith('dash') ? 'mobility' : spell.kind === 'basic' ? 'basic' : 'cast',
    spell: spell.id, serial, phase: 'tell', t0: S.time, releaseAt: S.time + lasts, until: S.time + lasts + RECOVER,
    x: aim.x, z: aim.z, targetId: target?.id ?? 0, k: 0,
    // Stub only.
    sheath, element, yaw, ended: false, hold: null,
  };
  if (sheath) {
    S.emit('afterglow.used', { actor: a.id, element: sheath, cast: serial });
    a.afterglow = null;
  }
  if (!S.freeCasts) {
    a.mana -= again ? spell.args.againMana : spell.mana;
    if (spell.cd && !again) a.cd[spell.id] = { readyAt: S.time + spell.cd, dur: spell.cd };
  }
  const fields = {
    actor: a.id, spell: spell.id, cast: serial, element, sheath, releaseAt: a.act.releaseAt, x: a.x, y: a.y, z: a.z,
    tx: aim.x, tz: aim.z,
  };
  if (target) fields.target = target.id;
  S.emit('cast.start', fields);
  a.act.fields = fields;
  if (a.side === 'ashen') {
    S.startTell(a, spell, shapeFor(S, spell, a, aim), a.act.releaseAt);
  }
  return true;
}

function makeContext(S, a, spell, act) {
  const element = act.element;
  const prime = spell.prime
    ? { id: spell.prime.id ?? S.data.elements[element]?.prime, stacks: spell.prime.stacks }
    : null;
  return { S, a, spell, act, element, prime: prime?.id ? prime : null, aim: { x: act.x, z: act.z }, yaw: act.yaw };
}

function arrive(c, part, shape, x, z, y) {
  c.S.emit('spell.arrive', {
    actor: c.a.id, spell: c.spell.id, cast: c.act.serial, part, shape: shape ?? undefined, x,
    y: y ?? c.S.world.groundY(x, z), z, element: c.element, sheath: c.act.sheath,
  });
}

function strike(c, victim, extra = {}) {
  hit(c.S, {
    src: c.a.id, victim: victim.id, spell: c.spell.id, cast: c.act.serial,
    cls: c.spell.kind === 'basic' ? 'basic' : 'spell', element: c.element, sheath: c.act.sheath, tags: c.spell.tags,
    damage: c.spell.damage, heal: c.spell.heal, poise: c.spell.poise, prime: c.prime,
    x: victim.x, y: victim.y + victim.h * 0.6, z: victim.z, ...extra,
  });
}

function burst(c, shape, extra, part = 'impact') {
  const middle = centre(shape);
  arrive(c, part, shape, middle.x, middle.z);
  const victims = inShape(enemies(c.S, c.a), shape);
  victims.forEach((v) => strike(c, v, extra));
  return victims;
}

/** A flying bolt. Projectiles with `to` follow a lobbed arc instead of a straight line. */
function shoot(c, { yaw = c.yaw, from, speed, r = 0.2, range = c.spell.range, pierce = 1, homing = 0, targetId = 0, to = null, apex = 0, onHit = (v) => strike(c, v), onEnd = null, tick = null, both = false }) {
  const { S, a } = c;
  const start = from ?? { x: a.x + Math.sin(yaw) * 0.6, y: a.y + a.h * 0.6, z: a.z + Math.cos(yaw) * 0.6 };
  const dur = to ? Math.max(0.2, Math.hypot(to.x - start.x, to.z - start.z) / speed) : 0;
  const p = {
    id: S.nextId++, spell: c.spell.id, cast: c.act.serial, owner: a.id, side: a.side,
    x: start.x, y: start.y, z: start.z, px: start.x, py: start.y, pz: start.z,
    vx: Math.sin(yaw) * speed, vy: 0, vz: Math.cos(yaw) * speed, r, element: c.element, sheath: c.act.sheath,
    returned: false, targetId,
    // Stub only.
    t0: S.time, dur, from: start, to, apex, left: range, pierce, homing, struck: new Set(), onHit, onEnd, tick,
    both, damage: c.spell.damage,
  };
  S.projectiles.push(p);
  S.emit('projectile.spawn', { id: p.id, spell: p.spell, cast: p.cast, owner: p.owner, element: p.element, x: p.x, y: p.y, z: p.z });
  return p;
}

function endProjectile(S, p, why) {
  S.projectiles.splice(S.projectiles.indexOf(p), 1);
  S.emit('projectile.end', { id: p.id, spell: p.spell, cast: p.cast, owner: p.owner, element: p.element, x: p.x, y: p.y, z: p.z, why });
  p.onEnd?.(p, why);
}

export function spawnZone(S, { kind, spell, cast, owner, x, z, r, shape, dur, element, every = 0, onTick = null }) {
  const surface = S.data.surfaces.kinds[kind];
  const source = byId(S, owner);
  const area = shape ?? disc({ x, z }, r);
  const middle = centre(area);
  const zone = {
    id: S.nextId++, kind, spell, cast, owner, side: source?.side ?? 'party', shape: area,
    y: S.world.groundY(middle.x, middle.z), t0: S.time, until: S.time + (dur ?? (surface?.dur || 4)),
    element: element ?? surface?.element ?? null, body: 0, electrified: false,
    // Stub only.
    every: every || (surface?.water || surface?.damagePerS ? 0.5 : 0), next: S.time + (every || 0.5), onTick,
  };
  zone.body = zone.id;
  S.zones.push(zone);
  S.emit('zone.start', { id: zone.id, kind, spell, owner, shape: area, y: zone.y, until: zone.until });
  return zone;
}

function beam(c, targetId = 0) {
  const { S, a } = c;
  const b = {
    id: S.nextId++, spell: c.spell.id, cast: c.act.serial, owner: a.id,
    ax: a.x, ay: a.y + a.h * 0.65, az: a.z, bx: a.x, by: a.y + a.h * 0.65, bz: a.z, targetId, ramp: 0,
  };
  S.beams.push(b);
  S.emit('beam.start', { id: b.id, spell: b.spell, cast: b.cast, owner: b.owner });
  return b;
}

function endBeam(S, b) {
  const at = S.beams.indexOf(b);
  if (at < 0) return;
  S.beams.splice(at, 1);
  S.emit('beam.end', { id: b.id, spell: b.spell, cast: b.cast, owner: b.owner });
}

export function raiseBulwark(c, x, z, yaw) {
  const { S, a } = c;
  const args = S.data.spells.bulwark.args;
  const b = {
    id: S.nextId++, owner: a.id, x, y: S.world.groundY(x, z), z, yaw, r: args.r, half: (args.arcDeg * DEG) / 2,
    h: args.h, t0: S.time, perfectUntil: S.time + args.perfect, until: S.time + args.dur, absorbed: 0, side: a.side,
  };
  S.bulwarks.push(b);
  S.emit('bulwark.raise', { id: b.id, owner: a.id, x, y: b.y, z, yaw });
}

function dash(c) {
  const { S, a, spell, act } = c;
  const args = spell.args;
  const from = { x: a.x, z: a.z };
  const wanted = within(a, c.aim, spell.range, 2);
  const out = S.world.resolveCircle(wanted.x, wanted.z, a.r, a.y);
  const to = { x: out.x, z: out.z };
  const height = args.height ?? 0;
  const apex = args.apex ?? 0;
  const count = Math.max(1, Math.round(args.dur / DT));
  const path = new Float32Array((count + 1) * 3);
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const x = lerp(from.x, to.x, t);
    const z = lerp(from.z, to.z, t);
    path.set([x, S.world.groundY(x, z) + height * Math.min(1, 4 * t * (1 - t) * 2) + apex * 4 * t * (1 - t), z], i * 3);
  }
  const line = capsule(from, to, (args.w ?? 1) / 2);
  act.until = S.time + args.dur + RECOVER;
  a.immuneUntil = S.time + S.data.tuning.combat.mobilityImmune;
  a.airborne = height + apex > 0;
  S.emit('mobility.start', {
    actor: a.id, spell: spell.id, cast: act.serial, path, dur: args.dur, x: to.x, y: S.world.groundY(to.x, to.z), z: to.z,
  });
  if (spell.kind === 'dash.blink') burst(c, disc(from, args.startR), {}, 'launch');
  if (args.zone) {
    spawnZone(S, { kind: args.zone, spell: spell.id, cast: act.serial, owner: a.id, shape: line });
  }
  if (spell.kind === 'dash.glide') {
    for (const friend of inShape(allies(S, a), line)) {
      if (friend.down) revive(S, a, friend, args.reviveFrac);
      else if (friend !== a) strike(c, friend);
    }
  }
  if (['dash.glide', 'dash.charge', 'dash.ride', 'dash.slide', 'dash.flight'].includes(spell.kind) && spell.damage) {
    burst(c, line, spell.kind === 'dash.charge' ? { push: { x: args.toss * 3, z: 0, up: 0 } } : {});
  }
  a.path = {
    t0: S.time, dur: args.dur, points: path, count,
    land: () => {
      S.emit('mobility.land', {
        actor: a.id, spell: spell.id, cast: act.serial, path, dur: args.dur, x: a.x, y: a.y, z: a.z,
      });
      if (args.r) burst(c, disc(a, args.r), {}, 'land');
      else arrive(c, 'land', disc(a, a.r + 0.4), a.x, a.z);
      if (spell.kind === 'dash.strike') {
        const left = a.again?.spell === spell.id && S.time < a.again.until ? a.again.left - 1 : args.steps - 1;
        a.again = left > 0 ? { spell: spell.id, until: S.time + args.againWindow, left } : null;
        if (a.again) S.emit('spell.again', { actor: a.id, spell: spell.id, until: a.again.until, left });
      }
    },
  };
}

export function updateDash(S, a) {
  const { path } = a;
  if (!path) return;
  const i = Math.min(path.count, Math.round((S.time - path.t0) / DT));
  a.x = path.points[i * 3];
  a.y = path.points[i * 3 + 1];
  a.z = path.points[i * 3 + 2];
  a.speed = 0;
  if (i < path.count) return;
  a.path = null;
  a.airborne = false;
  a.y = S.world.groundY(a.x, a.z);
  path.land();
}

export function revive(S, by, friend, frac = S.data.tuning.combat.reviveFrac) {
  friend.down = false;
  friend.hp = friend.hpMax * frac;
  S.emit('revive', { actor: friend.id, by: by.id });
}

function holdState(S, other, role, phase, until) {
  return { role, otherId: other.id, phase, t0: S.time, until, squeezes: 0, lastSqueeze: -1 };
}

function constrict(c) {
  const { S, a, spell, act } = c;
  const args = spell.args;
  const victim = byId(S, act.targetId) ?? nearest(inShape(enemies(S, a), disc(within(a, c.aim, spell.range), 1.5)), a, spell.range);
  if (!victim || victim.side === a.side || Math.hypot(victim.x - a.x, victim.z - a.z) > spell.range + 0.5) {
    S.emit('hold.miss', { holder: a.id });
    addStatus(S, a, 'exposed', { dur: args.missExposed, owner: a.id });
    return;
  }
  const limit = args.maxHoldBy[victim.kind] ?? args.maxHold;
  const coilAt = S.time + args.strikeTime;
  const holdAt = coilAt + args.windTime;
  let next = holdAt + args.every;
  let winding = false;
  S.emit('hold.strike', { holder: a.id, victim: victim.id });
  a.hold = holdState(S, victim, 'holder', 'strike', holdAt);
  victim.hold = holdState(S, a, 'held', 'strike', holdAt);
  act.until = holdAt + limit;
  const both = (change) => [a.hold, victim.hold].forEach((h) => h && Object.assign(h, change));
  act.hold = {
    update() {
      if (!winding && S.time >= coilAt) {
        winding = true;
        S.emit('hold.wind', { holder: a.id, victim: victim.id });
        both({ phase: 'wind' });
        victim.act = null;
        S.endTell(victim.id);
        addStatus(S, victim, 'bound', { dur: args.windTime + limit, owner: a.id });
        addStatus(S, a, 'holding', { dur: args.windTime + limit, owner: a.id });
        strike(c, victim);
      }
      if (a.hold.phase === 'wind' && S.time >= holdAt) both({ phase: 'hold', t0: S.time, until: holdAt + limit });
      if (a.hold.phase === 'hold' && S.time >= next) {
        next += args.every;
        const n = a.hold.squeezes + 1;
        const damage = spell.damage + (n - 1) * args.damageStep;
        both({ squeezes: n, lastSqueeze: S.time });
        S.emit('hold.squeeze', { holder: a.id, victim: victim.id, n, damage });
        a.mana = Math.max(0, a.mana - spell.manaPerS * args.every);
        strike(c, victim, { damage, tags: ['squeeze', 'impact'] });
      }
      return !standing(victim) || (act.ended && a.hold.phase === 'hold');
    },
    end(why) {
      S.emit('hold.release', { holder: a.id, victim: victim.id, why });
      removeStatus(S, victim, 'bound', why);
      removeStatus(S, a, 'holding', why);
      a.hold = null;
      victim.hold = null;
    },
  };
}

function eclipse(c) {
  const { S, a, spell, act } = c;
  const args = spell.args;
  const b = beam(c);
  const start = S.time;
  let next = S.time + args.every;
  act.until = start + args.dur;
  act.hold = {
    update() {
      const t = clamp((S.time - start) / args.dur, 0, 1);
      const yaw = yawTo(a, act);
      a.yaw = yaw;
      const end = step(a, yaw, spell.range);
      Object.assign(b, { ax: a.x, ay: a.y + a.h * 0.65, az: a.z, bx: end.x, by: a.y + 1, bz: end.z, ramp: t });
      if (!S.freeCasts) a.mana = Math.max(0, a.mana - spell.manaPerS * DT);
      if (S.time >= next) {
        next += args.every;
        const width = lerp(args.w, args.wMax, t) / 2;
        const damage = lerp(spell.damage, args.damageMax, t) * args.every;
        inShape(enemies(S, a), capsule(a, end, width)).forEach((v) => strike(c, v, { damage }));
      }
      return (act.ended && S.time - start >= args.minDur) || a.mana <= 0;
    },
    end() { endBeam(S, b); },
  };
}

function pour(c) {
  const { S, a, spell, act } = c;
  const others = allies(S, a).filter((o) => o !== a && standing(o));
  const friend = byId(S, act.targetId) ?? nearest(others, c.aim, spell.range);
  if (!friend) return;
  const b = beam(c, friend.id);
  let pending = 0;
  act.until = S.time + 6;
  act.hold = {
    update() {
      Object.assign(b, { ax: a.x, ay: a.y + a.h * 0.65, az: a.z, bx: friend.x, by: friend.y + friend.h * 0.6, bz: friend.z, ramp: 0.3 });
      const amount = Math.min(spell.args.rate * DT, a.mana, friend.manaMax - friend.mana);
      a.mana -= amount;
      friend.mana += amount;
      pending += amount;
      if (pending >= spell.args.rate / 4) {
        S.emit('mana.gain', { actor: friend.id, amount: pending, why: 'pour', from: a.id });
        pending = 0;
      }
      return act.ended || a.mana <= 0 || friend.mana >= friend.manaMax;
    },
    end() { endBeam(S, b); },
  };
}

function stillpoint(c) {
  const { S, a, spell, act } = c;
  const start = S.time;
  act.until = start + spell.args.maxWait;
  act.hold = {
    update: () => act.ended,
    end() {
      const friend = byId(S, act.targetId);
      const wait = clamp((S.time - start) / spell.args.maxWait, 0, 1);
      if (friend && friend.side === a.side) {
        const share = Math.max(wait, 1 - friend.hp / friend.hpMax);
        arrive(c, 'impact', disc(friend, 0.6), friend.x, friend.z);
        heal(S, a, friend, lerp(spell.heal, spell.args.healMax, share), spell.id);
        return;
      }
      const line = capsule(a, step(a, a.yaw, spell.range), 0.6);
      const victim = friend ?? nearest(inShape(enemies(S, a), line), a, spell.range);
      if (!victim) return;
      const share = Math.max(wait, 1 - victim.hp / victim.hpMax);
      arrive(c, 'impact', disc(victim, 0.6), victim.x, victim.z);
      strike(c, victim, { damage: lerp(spell.damage, spell.args.damageMax, share) });
    },
  };
}

const KINDS = {
  projectile(c) {
    const { args } = c.spell;
    for (let i = 0; i < args.count; i++) {
      const spread = args.count > 1 ? (i - (args.count - 1) / 2) * args.spreadDeg * DEG : 0;
      const target = c.act.targetId ? byId(c.S, c.act.targetId) : null;
      c.S.later(i * (args.gap ?? 0), () => shoot(c, {
        yaw: c.yaw + spread, speed: args.speed, r: args.r, pierce: args.pierce, homing: args.homing ?? 0,
        targetId: target?.id ?? nearest(enemies(c.S, c.a), c.aim, 3)?.id ?? 0,
        onHit: (v) => {
          strike(c, v, args.drag ? { push: { x: -args.drag / args.dragTime, z: 0, up: 0 } } : {});
          if (args.drainMana) v.mana = Math.max(0, v.mana - args.drainMana);
        },
      }));
    }
  },
  basic(c) {
    const { args } = c.spell;
    const gain = () => gainMana(c.S, c.a, args.gain, 'basic');
    if (args.arcDeg) {
      if (burst(c, sector(c.a, c.yaw, args.arcDeg, c.spell.range)).length) gain();
      return;
    }
    shoot(c, { speed: args.speed ?? 30, r: args.r ?? 0.15, onHit: (v) => { strike(c, v); gain(); } });
  },
  melee(c) {
    burst(c, shapeFor(c.S, c.spell, c.a, c.aim));
  },
  cone(c) {
    burst(c, sector(c.a, c.yaw, c.spell.args.arcDeg, c.spell.range));
  },
  ring(c) {
    burst(c, disc(c.a, c.spell.args.r), { push: { x: c.spell.args.push * 3, z: 0, up: 0 } });
  },
  taunt(c) {
    const { args } = c.spell;
    burst(c, disc(c.a, args.r)).forEach((v) => addStatus(c.S, v, 'taunted', { dur: args.tauntDur, owner: c.a.id }));
  },
  orbit(c) {
    const { S, a, spell } = c;
    const { args } = spell;
    arrive(c, 'launch', disc(a, args.radius), a.x, a.z);
    let shards = args.count;
    const fire = () => {
      const target = nearest(enemies(S, a), a, spell.range);
      if (target && standing(a)) {
        shards--;
        shoot(c, { yaw: yawTo(a, target), speed: args.speed, r: args.r, targetId: target.id, homing: 8 });
      }
      if (shards > 0 && S.time - c.act.releaseAt < args.dur) S.later(args.gap, fire);
    };
    S.later(args.gap, fire);
  },
  meteor(c) {
    const { args } = c.spell;
    const at = within(c.a, c.aim, c.spell.range);
    const shape = disc(at, args.r);
    const land = () => {
      burst(c, shape, args.slow ? { poise: c.spell.poise } : {});
      if (args.zone) spawnZone(c.S, { kind: args.zone, spell: c.spell.id, cast: c.act.serial, owner: c.a.id, x: at.x, z: at.z, r: args.zoneR });
    };
    arrive(c, 'launch', shape, at.x, at.z, c.S.world.groundY(at.x, at.z) + (args.height ?? 0));
    if (args.fall) c.S.later(args.fall, land);
    else land();
  },
  lobs(c) {
    const { args } = c.spell;
    const at = within(c.a, c.aim, c.spell.range);
    for (let i = 0; i < args.count; i++) {
      const angle = c.S.rng.range(0, Math.PI * 2);
      const spot = step(at, angle, i === 0 ? 0 : c.S.rng.range(0.4, args.spread));
      c.S.later(i * args.gap, () => {
        shoot(c, {
          speed: Math.hypot(spot.x - c.a.x, spot.z - c.a.z) / args.fall, r: 0.3, apex: args.apex, pierce: 99,
          to: { ...spot, y: c.S.world.groundY(spot.x, spot.z) },
          onHit: () => {},
          onEnd: () => {
            burst(c, disc(spot, args.r));
            spawnZone(c.S, { kind: args.zone, spell: c.spell.id, cast: c.act.serial, owner: c.a.id, x: spot.x, z: spot.z, r: args.zoneR });
          },
        });
      });
    }
  },
  lob(c) {
    const { args } = c.spell;
    const at = within(c.a, c.aim, c.spell.range);
    shoot(c, {
      speed: args.speed, r: args.size, apex: args.apex, pierce: 99, onHit: () => {},
      to: { ...at, y: c.S.world.groundY(at.x, at.z) + 0.3 },
      onEnd: () => burst(c, disc(at, args.r)),
    });
  },
  chain(c) {
    const { S, a, spell } = c;
    const targets = chainTargets(S, a, spell.args, spell.range, within(a, c.aim, spell.range));
    if (!targets.length) {
      const end = within(a, c.aim, spell.range);
      arrive(c, 'end', disc(end, 0.4), end.x, end.z);
      return;
    }
    targets.forEach((v, i) => {
      S.later(i * spell.args.gap, () => {
        const from = i ? targets[i - 1] : a;
        const link = beam(c, v.id);
        Object.assign(link, { ax: from.x, ay: from.y + from.h * 0.65, az: from.z, bx: v.x, by: v.y + v.h * 0.6, bz: v.z, ramp: 0.2 });
        S.later(0.15, () => endBeam(S, link));
        arrive(c, i === targets.length - 1 ? 'end' : 'bounce', disc(v, 0.6), v.x, v.z);
        strike(c, v, { damage: spell.damage * spell.args.falloff ** i });
      });
    });
  },
  orb(c) {
    const { args } = c.spell;
    let next = c.S.time + args.every;
    shoot(c, {
      speed: args.speed, r: args.r, pierce: 99, onHit: () => {},
      tick: (p) => {
        if (c.S.time < next) return;
        next += args.every;
        const victim = nearest(enemies(c.S, c.a), p, args.zapR);
        if (victim) {
          arrive(c, 'bounce', disc(victim, 0.5), victim.x, victim.z);
          strike(c, victim);
        }
      },
      onEnd: (p) => burst(c, disc(p, args.endR), { damage: args.endDamage }, 'end'),
    });
  },
  line(c) {
    const { args } = c.spell;
    const length = c.spell.range / args.steps;
    for (let i = 0; i < args.steps; i++) {
      c.S.later(i * args.stepTime, () => {
        const shape = capsule(step(c.a, c.yaw, i * length), step(c.a, c.yaw, (i + 1) * length), args.w / 2);
        burst(c, shape, {}, i === args.steps - 1 ? 'end' : 'impact');
      });
    }
  },
  obelisk(c) {
    const { S, a, spell, act } = c;
    const { args } = spell;
    const standingStone = S.solids.find((s) => s.owner === a.id && s.kind === 'obelisk');
    if (standingStone) {
      const from = centre(standingStone.shape);
      removeSolid(S, standingStone, 'launched');
      shoot(c, {
        yaw: yawTo(from, c.aim), from: { x: from.x, y: S.world.groundY(from.x, from.z) + 1, z: from.z },
        speed: args.launchSpeed, r: args.size / 2, range: args.launchRange, pierce: 99,
        onEnd: (p) => burst(c, disc(p, args.launchR), {}, 'end'),
      });
      return;
    }
    const at = within(a, c.aim, spell.range);
    const h = args.size / 2;
    const shape = { type: 'poly', pts: [at.x - h, at.z - h, at.x + h, at.z - h, at.x + h, at.z + h, at.x - h, at.z + h] };
    addSolid(S, { kind: 'obelisk', shape, h: args.h, owner: a.id, dur: args.dur });
    arrive(c, 'impact', disc(at, args.size), at.x, at.z);
    inShape(enemies(S, a), disc(at, args.size)).forEach((v) => strike(c, v, { damage: 16 }));
    a.cd[spell.id] = { readyAt: S.time, dur: spell.cd };
    act.until = S.time + args.rise;
  },
  field(c) {
    const { S, a, spell, act } = c;
    const { args } = spell;
    const at = within(a, c.aim, spell.range);
    const shape = disc(at, args.r);
    arrive(c, 'impact', shape, at.x, at.z);
    const tick = (first) => () => {
      for (const v of inShape(enemies(S, a), shape)) {
        strike(c, v, { cls: first ? 'spell' : 'tick' });
        if (args.pull) {
          const d = Math.hypot(at.x - v.x, at.z - v.z) || 1;
          v.push.x += ((at.x - v.x) / d) * args.pull;
          v.push.z += ((at.z - v.z) / d) * args.pull;
        }
      }
      if (spell.heal) inShape(allies(S, a), shape).forEach((v) => strike(c, v, { heal: spell.heal * args.every }));
    };
    tick(true)();
    spawnZone(S, {
      kind: args.zone ?? spell.id, spell: spell.id, cast: act.serial, owner: a.id, shape, dur: args.dur,
      element: c.element, every: args.every, onTick: tick(false),
    });
  },
  pool(c) {
    const { S, a, spell, act } = c;
    const at = within(a, c.aim, spell.range);
    const shape = disc(at, spell.args.r);
    arrive(c, 'impact', shape, at.x, at.z);
    spawnZone(S, {
      kind: spell.args.zone, spell: spell.id, cast: act.serial, owner: a.id, shape, dur: spell.args.dur,
      every: 0.5,
      onTick: () => inShape(allies(S, a).filter(standing), shape)
        .forEach((v) => addStatus(S, v, spell.args.allyStatus, { dur: 1, owner: a.id })),
    });
  },
  fan(c) {
    const { S, a, spell } = c;
    const { args } = spell;
    const perTarget = new Map();
    for (let i = 0; i < args.count; i++) {
      const spread = (i / (args.count - 1) - 0.5) * args.arcDeg * DEG;
      shoot(c, {
        yaw: c.yaw + spread, speed: args.speed, r: args.r, both: true,
        onHit: (v) => {
          const n = (perTarget.get(v.id) ?? 0) + 1;
          perTarget.set(v.id, n);
          if (n > args.perTarget) return;
          strike(c, v);
        },
      });
    }
  },
  heal(c) {
    const { S, a, spell, act } = c;
    const hurt = allies(S, a).filter(standing).sort((x, y) => x.hp / x.hpMax - y.hp / y.hpMax);
    const friend = byId(S, act.targetId) ?? hurt[0] ?? a;
    arrive(c, 'impact', disc(friend, 0.8), friend.x, friend.z);
    heal(S, a, friend, spell.heal, spell.id);
    for (const status of [...friend.statuses]) {
      if (S.data.statuses[status.id].side === 'foe') removeStatus(S, friend, status.id, 'cleanse');
    }
    const victim = nearest(enemies(S, a), friend, spell.args.seek);
    if (victim) {
      S.emit('mote', { from: { x: friend.x, y: friend.y + 1.2, z: friend.z }, to: victim.id, kind: 'wither', amount: spell.damage });
      strike(c, victim);
    }
  },
  bulwark(c) {
    const at = within(c.a, c.aim, c.spell.range);
    raiseBulwark(c, at.x, at.z, c.yaw);
  },
  riptide(c) {
    // Released early it is a wave; held, she rides it.
    if (!c.act.ended) {
      dash(c);
      return;
    }
    const line = capsule(c.a, within(c.a, c.aim, c.spell.range, 4), c.spell.args.w / 2);
    burst(c, line);
    spawnZone(c.S, { kind: c.spell.args.zone, spell: c.spell.id, cast: c.act.serial, owner: c.a.id, shape: line });
  },
  constrict,
  beam: eclipse,
  tether: pour,
  strike: stillpoint,
  'dash.slide': dash,
  'dash.flight': dash,
  'dash.strike': dash,
  'dash.leap': dash,
  'dash.blink': dash,
  'dash.charge': dash,
  'dash.glide': dash,
  'dash.ride': (c) => KINDS.riptide(c),
};

function addSolid(S, { kind, shape, h, owner, dur }) {
  const middle = centre(shape);
  const colliderId = S.world.addDynamic({ type: 'circle', x: middle.x, z: middle.z, r: 0.5, h });
  const solid = { id: S.nextId++, kind, shape, h, owner, t0: S.time, until: S.time + dur, colliderId };
  S.solids.push(solid);
  S.emit('solid.start', { id: solid.id, kind, shape, h });
}

export function removeSolid(S, solid, why) {
  S.world.removeDynamic(solid.colliderId);
  S.solids.splice(S.solids.indexOf(solid), 1);
  S.emit('solid.end', { id: solid.id, kind: solid.kind, shape: solid.shape, h: solid.h, why });
}

/** Releases, runs and ends the act of one actor. */
export function updateAct(S, a) {
  const act = a.act;
  if (!act) return;
  const spell = S.data.spells[act.spell];
  if (!spell) return;
  if (act.phase === 'tell') {
    if (S.time < act.releaseAt - DT / 2) return;
    S.emit('cast.release', act.fields);
    S.endTell(a.id);
    act.phase = 'run';
    act.until = S.time + RECOVER;
    KINDS[spell.kind](makeContext(S, a, spell, act));
    if (act.hold) act.phase = 'hold';
    return;
  }
  act.k = clamp((S.time - act.releaseAt) / Math.max(DT, act.until - act.releaseAt), 0, 1);
  let why = null;
  if (act.phase === 'hold') {
    const released = act.hold.update();
    if (released || S.time >= act.until - DT / 2) {
      why = released ? 'released' : 'done';
      act.hold.end(why);
    }
  } else if (S.time >= act.until - DT / 2 && !a.path) {
    why = 'done';
  }
  if (!why) return;
  S.emit('cast.end', { actor: a.id, spell: act.spell, cast: act.serial, why });
  a.act = null;
}

function absorb(S, p, bulwark) {
  const perfect = S.time < bulwark.perfectUntil;
  const owner = byId(S, bulwark.owner);
  bulwark.absorbed += p.damage;
  if (owner) owner.mana = Math.max(0, owner.mana - p.damage * S.data.tuning.bulwark.manaPerPoint);
  const off = wrapAngle(Math.atan2(p.x - bulwark.x, p.z - bulwark.z) - bulwark.yaw);
  const plates = S.data.tuning.bulwark.plates;
  S.emit('bulwark.absorb', {
    id: bulwark.id, owner: bulwark.owner, amount: p.damage, perfect,
    plate: clamp(Math.floor(((off + bulwark.half) / (bulwark.half * 2)) * plates), 0, plates - 1), x: p.x, y: p.y, z: p.z,
  });
  if (!perfect) {
    endProjectile(S, p, 'bulwark');
    return;
  }
  const speed = -S.data.tuning.bulwark.returnSpeed;
  Object.assign(p, { vx: p.vx * speed, vz: p.vz * speed, side: bulwark.side, owner: bulwark.owner, returned: true, targetId: 0, homing: 0, left: 30 });
  p.onHit = (v) => hit(S, {
    src: bulwark.owner, victim: v.id, spell: p.spell, cast: p.cast, cls: 'spell', element: p.element, tags: [],
    damage: p.damage, x: v.x, y: v.y + v.h * 0.6, z: v.z,
  });
  p.struck.clear();
  S.emit('projectile.returned', { id: p.id, by: bulwark.owner, x: p.x, y: p.y, z: p.z });
}

export function updateProjectiles(S) {
  for (const p of [...S.projectiles]) {
    p.px = p.x;
    p.py = p.y;
    p.pz = p.z;
    p.tick?.(p);
    if (p.to) {
      const t = clamp((S.time - p.t0) / p.dur, 0, 1);
      p.x = lerp(p.from.x, p.to.x, t);
      p.y = lerp(p.from.y, p.to.y, t) + p.apex * 4 * t * (1 - t);
      p.z = lerp(p.from.z, p.to.z, t);
      p.vx = (p.x - p.px) / DT;
      p.vy = (p.y - p.py) / DT;
      p.vz = (p.z - p.pz) / DT;
      if (t >= 1) endProjectile(S, p, 'ground');
      continue;
    }
    const target = p.homing && p.targetId ? byId(S, p.targetId) : null;
    if (target && standing(target)) {
      const speed = Math.hypot(p.vx, p.vz);
      const want = Math.atan2(target.x - p.x, target.z - p.z);
      const now = Math.atan2(p.vx, p.vz);
      const yaw = now + clamp(wrapAngle(want - now), -p.homing * DT, p.homing * DT);
      p.vx = Math.sin(yaw) * speed;
      p.vz = Math.cos(yaw) * speed;
      p.y += (target.y + target.h * 0.6 - p.y) * Math.min(1, 6 * DT);
    }
    p.x += p.vx * DT;
    p.z += p.vz * DT;
    p.left -= Math.hypot(p.vx, p.vz) * DT;
    const wall = S.bulwarks.find((b) => b.side !== p.side && p.y < b.y + b.h
      && Math.hypot(p.px - b.x, p.pz - b.z) > b.r && Math.hypot(p.x - b.x, p.z - b.z) <= b.r
      && Math.abs(wrapAngle(Math.atan2(p.x - b.x, p.z - b.z) - b.yaw)) <= b.half);
    if (wall) {
      absorb(S, p, wall);
      continue;
    }
    // Swept in three steps so that fast bolts do not pass through a body.
    const hitable = S.actors.filter((o) => standing(o) && o.id !== p.owner && !p.struck.has(o.id) && (p.both || o.side !== p.side));
    for (const o of hitable) {
      const touched = [1 / 3, 2 / 3, 1].some((t) => Math.hypot(lerp(p.px, p.x, t) - o.x, lerp(p.pz, p.z, t) - o.z) <= o.r + p.r);
      if (!touched || p.y < o.y || p.y > o.y + o.h + 0.4) continue;
      p.struck.add(o.id);
      p.onHit(o);
      if (p.struck.size >= p.pierce) break;
    }
    if (p.struck.size >= p.pierce) endProjectile(S, p, 'hit');
    else if (p.left <= 0) endProjectile(S, p, 'range');
    else if (p.y < S.world.groundY(p.x, p.z)) endProjectile(S, p, 'ground');
  }
}

export function updateGround(S) {
  for (const zone of [...S.zones]) {
    if (zone.every && S.time >= zone.next) {
      zone.next += zone.every;
      const surface = S.data.surfaces.kinds[zone.kind];
      if (zone.onTick) zone.onTick();
      else {
        for (const v of S.actors.filter((o) => standing(o) && o.side === 'ashen' && contains(zone.shape, o.x, o.z, o.r))) {
          if (surface?.water) addStatus(S, v, 'soaked', { owner: zone.owner });
          if (surface?.damagePerS) {
            hit(S, {
              src: zone.owner, victim: v.id, spell: zone.spell, cast: zone.cast, cls: 'tick', element: zone.element,
              tags: [], damage: surface.damagePerS * zone.every, x: v.x, y: v.y + 1, z: v.z,
            });
          }
        }
      }
    }
    if (S.time >= zone.until) {
      S.zones.splice(S.zones.indexOf(zone), 1);
      S.emit('zone.end', { id: zone.id, kind: zone.kind, spell: zone.spell, owner: zone.owner, shape: zone.shape, y: zone.y, until: zone.until });
    }
  }
  for (const b of [...S.bulwarks]) {
    if (S.time < b.until) continue;
    S.bulwarks.splice(S.bulwarks.indexOf(b), 1);
    S.emit('bulwark.end', { id: b.id, owner: b.owner, x: b.x, y: b.y, z: b.z, yaw: b.yaw });
  }
  for (const solid of [...S.solids]) {
    if (S.time >= solid.until) removeSolid(S, solid, 'expired');
  }
}
