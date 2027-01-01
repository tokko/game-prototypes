// The rules of the game (ARCHITECTURE.md 5.1): commands in, a snapshot and events out.
import { makeRng } from '../core/rng.js';
import { loadOptional } from '../modules.js';
import { createContext, later } from './state.js';
import { alliesOf, byId, enemiesOf, inShape, nearest } from './targeting.js';
import { kinds } from './kinds/index.js';
import { step } from './step.js';
import { createSnapshot, publish } from './publish.js';
import { hashState } from './hash.js';
import { interrupt } from './interrupt.js';
import { preview, predictReaction } from './preview.js';
import { populate, removeActor, restart, spawnActor } from './setup.js';
import { announce, newCast } from './hits.js';
import { finishCast } from './casts.js';
import { releaseHold } from './holds.js';
import { dropGuard, guard, guardProjectile, raiseBulwark } from './bulwark.js';
import { endBeam, endProjectile, spawnBeam, spawnProjectile } from './projectiles.js';
import { sameWater, canStand, endSolid, onIce, spawnSolid, spawnZone, touch } from './zones.js';
import { alert, anchorBroken, breakAnchor, rest, revive } from './flow.js';
import { armEcho } from './echo.js';

const ritual = await loadOptional('sim/ritual/sequence.js');
const story = await Promise.all(['encounters', 'quest', 'save', 'barks'].map((name) => loadOptional(`sim/${name}.js`)));

/** What kinds, modules and systems may call. */
function bind(ctx) {
  const on = (fn) => (...args) => fn(ctx, ...args);
  Object.assign(ctx, {
    kinds,
    interrupt: on(interrupt), releaseHold: on(releaseHold), dropGuard: on(dropGuard), finishCast: on(finishCast),
    alert: on(alert), guard: on(guard), guardProjectile: on(guardProjectile), raiseBulwark: on(raiseBulwark),
    anchorBroken: on(anchorBroken), breakAnchor: on(breakAnchor), revive: on(revive), rest: on(rest),
    announce: on(announce), newCast: on(newCast), armEcho: on(armEcho), later: on(later), restart: on(restart),
    spawnActor: on(spawnActor), removeActor: on(removeActor),
    spawnZone: on(spawnZone), spawnSolid: on(spawnSolid), endSolid: on(endSolid), touch: on(touch),
    sameWater: on(sameWater), canStand: on(canStand), onIce: on(onIce),
    spawnProjectile: on(spawnProjectile), endProjectile: on(endProjectile), spawnBeam: on(spawnBeam), endBeam: on(endBeam),
    addEffect: (fn) => ctx.state.effects.push(fn),
    query: {
      enemiesIn: (shape, side) => inShape(enemiesOf(ctx, side), shape),
      alliesIn: (shape, side) => inShape(alliesOf(ctx, side), shape),
      nearest: (point, side, range) => nearest(enemiesOf(ctx, side), point, range),
    },
  });
}

export function createSim({ seed = 1, world, data, dev = false, save = null }) {
  const ctx = createContext({ world, data, seed });
  const { state } = ctx;
  const root = makeRng(seed);
  state.rng = { combat: root.fork('combat'), ai: root.fork('ai'), world: root.fork('world') };
  ctx.dev = dev;
  ctx.systems = [ritual, ...story].flatMap((module) => (module?.system ? [module.system] : []));
  state.encounterSystem = !!story[0];
  bind(ctx);
  const snapshot = createSnapshot(state);
  populate(ctx, save);
  for (const system of ctx.systems) system.init?.(ctx, save);
  publish(ctx, snapshot);

  return {
    step: (commands = []) => step(ctx, snapshot, commands),
    snapshot,
    drainEvents() {
      const out = state.events;
      state.events = [];
      return out;
    },
    preview: (actorId, slot, aim) => preview(ctx, actorId, slot, aim),
    predictReaction: (victimId, element, tags, sheath) => predictReaction(ctx, victimId, element, tags, sheath),
    readStroke(points, count, ritualId) {
      const r = snapshot.rituals.find((x) => x.id === ritualId);
      if (!ritual?.readLine || !r || count < 1) return { form: null, footprint: null, ink: { used: 0, max: 0 }, valid: false };
      const { form, footprint, used } = ritual.readLine(r, Array.from(points).slice(0, count * 2));
      return { form, footprint, ink: { used, max: r.ink.max }, valid: r.sigils.length > 0 };
    },
    canStand: (x, z, actorId) => canStand(ctx, x, z, byId(ctx, actorId)),
    hash: () => hashState(state, snapshot),
    toSave: () => ({
      v: data.tuning.save.version, waystone: state.waystone,
      broken: state.anchors.filter((a) => a.broken).map((a) => a.id),
    }),
  };
}
