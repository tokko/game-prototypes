// Stand-in for src/sim: the same interface, snapshot and events, driven by simple scripts.
// Party and enemies stand on the flat ground, spells run their data, nothing is balanced.
import { DT } from '../../core/constants.js';
import { makeRng } from '../../core/rng.js';
import { contains } from '../../core/shapes.js';
import { loadOptional } from '../../modules.js';
import {
  addStatus, byId, hit, makeActor, matchReaction, removeStatus, standing, updateMovement, updateResources,
  updateShift, updateStatuses,
} from './actors.js';
import {
  refusal, shapeFor, spawnZone, spellFor, startCast, updateAct, updateDash, updateGround, updateProjectiles,
} from './casts.js';

// The real ritual machine runs here too; with no zones or reactions a strike is the blow alone.
const ritualModule = await loadOptional('sim/ritual/sequence.js');

const PARTY = [['wolf', 0, 0], ['minotaur', -2.5, -2], ['naga', 2.5, -2], ['heron', 0, -3.8]];

export function createSim({ seed = 1, world, data, dev = false, save = null }) {
  const S = { data, world, seed };
  const snapshot = {
    tick: 0, time: 0, paused: false, seed, mode: 'roam', region: 'lingmoor', controlled: 0,
    actors: [], projectiles: [], zones: [], beams: [], bulwarks: [], rituals: [], solids: [],
    anchors: [], waystones: [], threats: [],
    quest: { step: 'start', text: 'Go north to the Wether Gate.', target: { x: -80, z: 100 } },
    discovered: new Set(), interact: null,
  };
  const ritual = ritualModule?.system ?? null;

  S.emit = (type, fields) => S.events.push({ type, tick: S.tick, time: S.time, ...fields });
  S.later = (seconds, fn) => S.delayed.push({ at: S.time + seconds, fn });
  S.spawnZone = (args) => spawnZone(S, args);
  S.startTell = (actor, spell, shape, until) => {
    const tell = { id: S.nextId++, actor: actor.id, spell: spell.id, shape, until, heavy: !!spell.heavy, t0: S.time };
    S.tells.set(actor.id, tell);
    S.emit('tell.start', { id: tell.id, actor: tell.actor, spell: tell.spell, shape, until, heavy: tell.heavy });
  };
  S.endTell = (actorId) => {
    const tell = S.tells.get(actorId);
    if (!tell) return;
    S.tells.delete(actorId);
    S.emit('tell.end', { id: tell.id, actor: tell.actor, spell: tell.spell, shape: tell.shape, until: tell.until, heavy: tell.heavy });
  };

  const ctx = {
    state: S, world, data,
    get rng() { return S.rng; },
    get time() { return S.time; },
    emit: (event) => S.events.push(event),
    hit: (h) => hit(S, h),
    query: {
      enemiesIn: (shape, side) => S.actors.filter((a) => a.side !== side && standing(a) && contains(shape, a.x, a.z, a.r)),
      alliesIn: (shape, side) => S.actors.filter((a) => a.side === side && standing(a) && contains(shape, a.x, a.z, a.r)),
    },
  };

  const controlled = () => byId(S, S.controlled);
  const party = () => S.actors.filter((a) => a.side === 'party');

  function reset(fromSave) {
    // A solid's collider would otherwise stay in the world, invisible.
    for (const solid of snapshot.solids) world.removeDynamic(solid.colliderId);
    Object.assign(S, {
      rng: makeRng(seed).fork('combat'), tick: 0, time: 0, paused: false, events: [], delayed: [],
      tells: new Map(), seen: new Set(), nextId: 1, freeCasts: false, aiOn: true, mode: null,
      waystone: fromSave?.waystone ?? null, downSince: 0,
      actors: snapshot.actors, projectiles: snapshot.projectiles, zones: snapshot.zones, beams: snapshot.beams,
      bulwarks: snapshot.bulwarks, solids: snapshot.solids,
    });
    for (const list of [snapshot.actors, snapshot.projectiles, snapshot.zones, snapshot.beams, snapshot.bulwarks, snapshot.solids, snapshot.rituals]) list.length = 0;
    const at = data.world.waystones.find((w) => w.id === S.waystone) ?? data.world.start;
    const yaw = data.world.start.yaw;
    for (const [kind, side, back] of PARTY) {
      const x = at.x - Math.cos(yaw) * side + Math.sin(yaw) * back;
      const z = at.z + Math.sin(yaw) * side + Math.cos(yaw) * back;
      S.actors.push(makeActor(S, kind, x, z, { yaw }));
    }
    S.controlled = S.actors[0].id;
    for (const encounter of [data.encounters.slice_gate]) {
      for (const foe of encounter.waves[0]) S.actors.push(makeActor(S, foe.kind, foe.x, foe.z, { element: foe.element }));
    }
    snapshot.anchors = data.world.anchors.map((a) => ({
      id: a.id, x: a.x, y: world.groundY(a.x, a.z), z: a.z, broken: fromSave?.broken?.includes(a.id) ?? false, brokenAt: 0,
    }));
    snapshot.waystones = data.world.waystones.map((w) => ({
      id: w.id, x: w.x, y: world.groundY(w.x, w.z), z: w.z, lit: w.id === S.waystone,
    }));
    snapshot.discovered = S.seen;
    snapshot.region = world.regionAt(at.x, at.z);
    ritual?.init(ctx, fromSave);
  }

  function setElement(a, element) {
    a.element = element;
    a.ward.element = element;
  }

  function startShift(a, element) {
    const at = data.tuning.shift;
    if (a.kind !== 'wolf' || a.element === element || !standing(a)) return;
    if (a.shift && S.time - a.shift.t0 < at.minGap) return;
    a.shift = { from: a.element, to: element, t0: S.time, readyAt: S.time + at.ready, until: S.time + at.end };
    S.emit('shift.start', { actor: a.id, from: a.element, to: element, dur: at.end });
  }

  function setWard(a, on) {
    if (on === a.ward.committing || (on && (S.time < a.ward.lockUntil || !standing(a) || a.ward.max === 0))) return;
    a.ward.committing = on;
    S.emit(on ? 'ward.commit' : 'ward.stop', { actor: a.id, v: a.ward.v, max: a.ward.max });
  }

  function cast(a, c) {
    // Her signature turns the coin when aimed at herself, and wherever it is aimed from inside her circle.
    if (a.kind === 'heron' && c.slot === 'sig' && (a.ritual || Math.hypot(c.x - a.x, c.z - a.z) < 1)) {
      a.coin = a.coin === 'life' ? 'death' : 'life';
      S.emit('coin.turn', { actor: a.id, side: a.coin });
      return;
    }
    const id = spellFor(S, a, c.slot);
    if (id === 'constrict' && a.hold?.role === 'holder') a.act.ended = true;
    else startCast(S, a, data.spells[id], c.slot, c);
  }

  function select(id, why) {
    const a = byId(S, id);
    if (!a || a.side !== 'party' || !standing(a) || id === S.controlled) return;
    const from = S.controlled;
    const before = controlled();
    if (before) Object.assign(before, { input: { x: 0, z: 0 }, basicOn: false });
    S.controlled = id;
    a.goal = null;
    S.emit('control', { actor: id, from, why });
  }

  const orderEvent = (type, a, order, why) => S.emit(type, { actor: a.id, index: 0, order, why });

  function devOp(c) {
    const args = c.args ?? {};
    const target = byId(S, args.actor ?? c.actor ?? S.controlled);
    switch (c.op) {
      case 'spawn':
        S.actors.push(makeActor(S, args.kind, args.x, args.z, args));
        break;
      case 'remove':
        for (let i = S.actors.length - 1; i >= 0; i--) {
          const a = S.actors[i];
          if (a.id !== args.actor && a.side !== args.side) continue;
          S.tells.delete(a.id);
          S.actors.splice(i, 1);
        }
        break;
      case 'set':
        if (!target) break;
        if (args.clear) [...target.statuses].forEach((s) => removeStatus(S, target, s.id, 'dev'));
        for (const key of ['hp', 'mana', 'yaw', 'coin', 'down']) if (args[key] !== undefined) target[key] = args[key];
        if (args.ward !== undefined) target.ward.v = Math.min(args.ward, target.ward.max);
        if (args.element) setElement(target, args.element);
        if (args.x !== undefined) Object.assign(target, { x: args.x, px: args.x, z: args.z, pz: args.z, y: world.groundY(args.x, args.z) });
        if (args.yaw !== undefined) target.pyaw = args.yaw;
        if (args.afterglow) target.afterglow = { element: args.afterglow, until: S.time + data.tuning.afterglow.dur };
        if (args.cadence !== undefined) target.cadence = { steps: args.cadence, until: S.time + data.tuning.cadence.fade };
        break;
      case 'prime':
        if (target) addStatus(S, target, args.status, { stacks: args.stacks, dur: args.dur, owner: args.owner ?? S.controlled });
        break;
      case 'teleport':
        if (!target) break;
        Object.assign(target, { x: args.x, z: args.z, px: args.x, pz: args.z, path: null, goal: null, airborne: false });
        target.y = target.py = world.groundY(args.x, args.z);
        if (args.yaw !== undefined) target.yaw = target.pyaw = target.moveYaw = args.yaw;
        break;
      case 'shift':
        if (target) setElement(target, args.element);
        break;
      case 'cooldowns':
        S.freeCasts = !!args.off;
        if (args.off) S.actors.forEach((a) => { a.cd = {}; });
        break;
      case 'anchor': {
        const anchor = snapshot.anchors.find((a) => a.id === args.id);
        if (!anchor) break;
        anchor.broken = args.broken ?? true;
        anchor.brokenAt = S.time;
        if (anchor.broken) S.emit('anchor.break', { id: anchor.id, x: anchor.x, y: anchor.y, z: anchor.z });
        break;
      }
      case 'mode':
        S.mode = args.mode ?? null;
        break;
      case 'ai':
        S.aiOn = !!args.on;
        break;
      case 'immortal':
        for (const a of S.actors) {
          if (!(args.actor === undefined ? a.side === 'ashen' : a.id === args.actor)) continue;
          a.immortal = args.on ?? true;
          a.steady = a.immortal && !!args.steady;
        }
        break;
      default:
    }
  }

  function apply(c) {
    if (c.type === 'dev') {
      if (!dev) return;
      if (c.op === 'ritual') ritual?.command(ctx, c);
      else devOp(c);
      return;
    }
    const a = c.type !== 'select' && c.actor !== undefined ? byId(S, c.actor) : controlled();
    switch (c.type) {
      case 'move':
        if (a) {
          a.input = { x: c.x, z: c.z };
          if (c.x || c.z) a.orders.length = 0;
        }
        break;
      case 'aim':
        if (!a) break;
        a.aim = { x: c.x, y: c.y, z: c.z };
        a.targetId = c.target;
        if (a.act?.phase === 'hold') Object.assign(a.act, { x: c.x, z: c.z, targetId: c.target || a.act.targetId });
        break;
      case 'cast':
        if (a) cast(a, c);
        break;
      case 'castEnd':
        if (a?.act && a.act.spell === spellFor(S, a, c.slot) && a.act.spell !== 'constrict') a.act.ended = true;
        break;
      case 'basic':
        if (a) a.basicOn = c.on;
        break;
      case 'callBulwark': {
        const minotaur = party().find((p) => p.kind === 'minotaur');
        if (minotaur) startCast(S, minotaur, data.spells.bulwark, 'sig', c);
        break;
      }
      case 'shift':
        if (a) startShift(a, c.element);
        break;
      case 'ward':
        if (a) setWard(a, c.on);
        break;
      case 'stance':
      case 'inscribe':
      case 'stroke':
        ritual?.command(ctx, c);
        break;
      case 'select':
        select(c.actor, 'select');
        break;
      case 'pause': {
        const on = c.on ?? !S.paused;
        if (on === S.paused) break;
        S.paused = on;
        S.emit(on ? 'pause' : 'resume', {});
        break;
      }
      case 'order':
        if (!a) break;
        if (c.replace) a.orders.length = 0;
        if (a.orders.length < data.tuning.pause.maxOrders) {
          a.orders.push({ ...c.order });
          orderEvent('order.add', a, c.order);
        }
        break;
      case 'orderClear':
        if (!a) break;
        if (c.index === undefined) a.orders.length = 0;
        else a.orders.splice(c.index, 1);
        break;
      case 'restart':
        reset({ waystone: S.waystone });
        break;
      default:
    }
  }

  function updateOrders(a) {
    const order = a.orders[0];
    if (!order || a.act || a.path || !standing(a)) return;
    let done = true;
    if (order.kind === 'move') {
      a.goal = { x: order.x, z: order.z };
      done = Math.hypot(order.x - a.x, order.z - a.z) < 0.3;
    } else if (order.kind === 'cast') {
      const spell = data.spells[order.spell ?? spellFor(S, a, order.slot)];
      if (refusal(S, a, spell)) {
        order.waited = (order.waited ?? 0) + DT;
        if (order.waited < data.tuning.pause.orderWait) return;
        a.orders.shift();
        orderEvent('order.drop', a, order, refusal(S, a, spell));
        return;
      }
      startCast(S, a, spell, order.slot, { x: order.x, z: order.z, yaw: order.yaw, target: order.targetId });
      a.act.ended = spell.kind === 'dash.ride' && !order.ride;
    } else if (order.kind === 'shift') startShift(a, order.element);
    else if (order.kind === 'ward') setWard(a, true);
    else if (order.kind === 'attack') {
      a.basicOn = true;
      a.targetId = order.targetId ?? 0;
    } else {
      a.goal = null;
    }
    if (!done) return;
    a.orders.shift();
    orderEvent('order.done', a, order);
  }

  function updateBasic(a) {
    if (!a.basicOn || a.act || S.time < (a.cd[`basic_${a.kind}`]?.readyAt ?? 0)) return;
    const spell = data.spells[`basic_${a.kind}`];
    const target = byId(S, a.targetId);
    const aim = target ?? a.aim ?? { x: a.x + Math.sin(a.yaw) * spell.range, z: a.z + Math.cos(a.yaw) * spell.range };
    startCast(S, a, spell, undefined, { x: aim.x, z: aim.z });
  }

  function updateCompanion(a) {
    const lead = controlled();
    if (!S.aiOn || !lead || a === lead || a.side !== 'party' || a.orders.length || a.act) return;
    const [, side, back] = PARTY.find(([kind]) => kind === a.kind);
    const x = lead.x - Math.cos(lead.yaw) * side + Math.sin(lead.yaw) * back;
    const z = lead.z + Math.sin(lead.yaw) * side + Math.cos(lead.yaw) * back;
    const far = Math.hypot(x - a.x, z - a.z);
    if (far > 3) a.goal = { x, z };
  }

  function updateFoe(a) {
    const near = party().filter(standing)
      .sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z))[0];
    a.engaged = !!near && Math.hypot(near.x - a.x, near.z - a.z) < data.tuning.camera.fight.within;
    a.targetId = a.engaged ? near.id : 0;
    if (a.engaged && standing(a) && S.aiOn) a.yaw = Math.atan2(near.x - a.x, near.z - a.z);
  }

  function updateParty() {
    const lead = controlled();
    if (!lead || standing(lead)) {
      S.downSince = 0;
    } else {
      S.downSince ||= S.time;
      const next = party().find(standing);
      if (next && S.time - S.downSince >= data.tuning.combat.downControlDelay) select(next.id, 'down');
    }
    const head = controlled();
    if (!head) return;
    const region = world.regionAt(head.x, head.z);
    if (region !== snapshot.region) {
      S.emit('region.enter', { region, from: snapshot.region });
      snapshot.region = region;
    }
    for (const stone of snapshot.waystones) {
      if (stone.lit || Math.hypot(head.x - stone.x, head.z - stone.z) > 4) continue;
      stone.lit = true;
      S.waystone = stone.id;
      S.emit('waystone', { id: stone.id, x: stone.x, y: stone.y, z: stone.z });
    }
  }

  function publish() {
    snapshot.tick = S.tick;
    snapshot.time = S.time;
    snapshot.paused = S.paused;
    snapshot.controlled = S.controlled;
    const fighting = S.actors.some((a) => a.side === 'ashen' && a.engaged && a.alive);
    const lead = controlled();
    snapshot.threats.length = 0;
    for (const tell of S.tells.values()) {
      snapshot.threats.push({ id: tell.id, kind: 'tell', shape: tell.shape, t0: tell.t0, until: tell.until, actorId: tell.actor, heavy: tell.heavy });
    }
    for (const p of S.projectiles) {
      if (p.side !== 'ashen') continue;
      snapshot.threats.push({
        id: p.id, kind: 'projectile', shape: { type: 'capsule', ax: p.x, az: p.z, bx: p.x + p.vx, bz: p.z + p.vz, r: p.r },
        t0: p.t0, until: S.time + 1, actorId: p.owner, heavy: false,
      });
    }
    for (const a of S.actors) a.ai = S.aiOn && a.id !== S.controlled;
    ritual?.publish(ctx, snapshot);
    snapshot.mode = S.mode ?? (party().every((a) => !standing(a)) ? 'defeat'
      : lead?.ritual ? 'ritual' : fighting ? 'fight' : 'roam');
  }

  function step(commands) {
    for (const c of commands) apply(c);
    if (S.paused) {
      publish();
      return;
    }
    S.tick++;
    S.time = S.tick * DT;
    for (const a of S.actors) {
      a.px = a.x;
      a.py = a.y;
      a.pz = a.z;
      a.pyaw = a.yaw;
    }
    const due = S.delayed.filter((d) => d.at <= S.time + 1e-9);
    S.delayed = S.delayed.filter((d) => d.at > S.time + 1e-9);
    due.forEach((d) => d.fn());
    for (const a of [...S.actors]) {
      if (a.side === 'ashen') updateFoe(a);
      else updateCompanion(a);
      updateShift(S, a);
      updateStatuses(S, a);
      updateResources(S, a);
      updateOrders(a);
      updateBasic(a);
      updateAct(S, a);
      updateDash(S, a);
      updateMovement(S, a);
    }
    updateProjectiles(S);
    updateGround(S);
    ritual?.update(ctx, DT);
    for (let i = S.actors.length - 1; i >= 0; i--) {
      const a = S.actors[i];
      if (a.side === 'ashen' && !a.alive && S.time - a.diedAt > 3) S.actors.splice(i, 1);
    }
    updateParty();
    publish();
  }

  function preview(actorId, slot, aim) {
    const a = byId(S, actorId);
    const spell = a && data.spells[spellFor(S, a, slot)];
    if (!spell) {
      return { ok: false, reason: 'locked', spell: null, shape: null, origin: null, landing: null, path: null, targets: [], range: 0 };
    }
    const reason = refusal(S, a, spell);
    const shape = shapeFor(S, spell, a, aim);
    const moves = spell.kind.startsWith('dash');
    const d = Math.hypot(aim.x - a.x, aim.z - a.z) || 1;
    const far = Math.min(d, spell.range);
    const spot = { x: a.x + ((aim.x - a.x) / d) * far, z: a.z + ((aim.z - a.z) / d) * far };
    const landing = moves || spell.preview?.type === 'lob' || spell.preview?.type === 'target'
      ? { ...spot, y: world.groundY(spot.x, spot.z) } : null;
    const path = moves ? Float32Array.from([a.x, a.y, a.z, landing.x, landing.y, landing.z]) : null;
    const targets = S.actors.filter((o) => standing(o) && o !== a && contains(shape, o.x, o.z, o.r)
      && (o.side !== a.side || spell.heal > 0))
      .map((o) => ({ id: o.id, effect: spell.kind === 'constrict' ? 'hold' : o.side === a.side ? 'mend' : 'hit' }));
    return { ok: !reason, reason, spell: spell.id, shape, origin: { x: a.x, y: a.y, z: a.z }, landing, path, targets, range: spell.range };
  }

  function hash() {
    let h = 2166136261;
    const add = (value) => {
      const text = typeof value === 'number' ? Math.round(value * 1000).toString(36) : String(value);
      for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
      h = Math.imul(h ^ 31, 16777619);
    };
    add(S.tick);
    add(S.rng.state);
    for (const a of S.actors) {
      [a.id, a.kind, a.x, a.y, a.z, a.yaw, a.hp, a.mana, a.ward.v, a.element, a.act?.spell].forEach(add);
      a.statuses.forEach((s) => [s.id, s.stacks, s.until].forEach(add));
    }
    for (const p of S.projectiles) [p.id, p.x, p.y, p.z].forEach(add);
    for (const z of S.zones) [z.id, z.kind, z.until].forEach(add);
    for (const r of snapshot.rituals) [r.id, r.phase, r.sigils.length].forEach(add);
    return (h >>> 0).toString(16).padStart(8, '0');
  }

  function toSave() {
    return {
      v: data.tuning.save.version, waystone: S.waystone,
      broken: snapshot.anchors.filter((a) => a.broken).map((a) => a.id),
    };
  }

  reset(save);
  publish();

  return {
    step,
    snapshot,
    drainEvents() {
      const out = S.events;
      S.events = [];
      return out;
    },
    preview,
    predictReaction(victimId, element, tags = [], sheath) {
      const victim = byId(S, victimId);
      if (!victim) return null;
      const found = matchReaction(S, victim, element, tags);
      if (found) return found.reaction.id;
      // Left out, the sheath is the caster's Afterglow; null asks about the bare hit.
      const glow = sheath === undefined ? controlled()?.afterglow?.element : sheath;
      if (!glow) return null;
      const pair = [glow, element];
      return Object.values(data.reactions).find((r) => r.pair.every((p) => pair.includes(p)))?.id ?? null;
    },
    readStroke(points, count, ritualId) {
      const r = snapshot.rituals.find((x) => x.id === ritualId);
      if (!ritualModule || !r || count < 1) return { form: null, footprint: null, ink: { used: 0, max: 0 }, valid: false };
      const { form, footprint, used } = ritualModule.readLine(r, Array.from(points).slice(0, count * 2));
      return { form, footprint, ink: { used, max: r.ink.max }, valid: r.sigils.length > 0 };
    },
    canStand(x, z, actorId) {
      const onIce = S.zones.some((zone) => (zone.kind === 'ice_ribbon' || zone.kind === 'ice_sheet') && contains(zone.shape, x, z));
      return onIce || world.walkable(x, z, byId(S, actorId)?.kind);
    },
    hash,
    toSave,
  };
}
