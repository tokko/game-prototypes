// Fills the snapshot: the same object for the whole session, holding the sim's own records.
import { byId, standing } from './targeting.js';
import { fighting, waystoneAt } from './flow.js';

const AHEAD = 0.6;

export function createSnapshot(state) {
  return {
    tick: 0, time: 0, paused: false, seed: state.seed, mode: 'roam', region: state.region, controlled: 0,
    actors: state.actors, projectiles: state.projectiles, zones: state.zones, beams: state.beams,
    bulwarks: state.bulwarks, rituals: [], solids: state.solids, anchors: state.anchors, waystones: state.waystones,
    threats: [], quest: null, discovered: state.discovered, interact: null,
  };
}

function mode(ctx) {
  const party = ctx.state.actors.filter((a) => a.side === 'party');
  if (!party.some(standing)) return 'defeat';
  if (byId(ctx, ctx.state.controlled)?.ritual) return 'ritual';
  return fighting(ctx) ? 'fight' : 'roam';
}

/** What is about to hurt somebody: tells, shots in the air. Rituals add their own. */
function threats(ctx, list) {
  list.length = 0;
  for (const t of ctx.state.tells.values()) {
    list.push({ id: t.id, kind: 'tell', shape: t.shape, t0: t.t0, until: t.until, actorId: t.actorId, heavy: t.heavy });
  }
  for (const p of ctx.state.projectiles) {
    if (p.side !== 'ashen') continue;
    const shape = { type: 'capsule', ax: p.x, az: p.z, bx: p.x + p.vx * AHEAD, bz: p.z + p.vz * AHEAD, r: p.r };
    list.push({ id: p.id, kind: 'projectile', shape, t0: ctx.time, until: ctx.time + AHEAD, actorId: p.owner, heavy: false });
  }
}

function interaction(ctx) {
  const stone = waystoneAt(ctx);
  return stone && !fighting(ctx) ? { id: stone.id, text: 'Rest at the waystone' } : null;
}

export function publish(ctx, snapshot) {
  const { state } = ctx;
  Object.assign(snapshot, {
    tick: state.tick, time: state.time, paused: state.paused, controlled: state.controlled, region: state.region,
    mode: state.mode ?? mode(ctx), interact: interaction(ctx),
  });
  for (const a of state.actors) a.ai = state.aiOn && a.id !== state.controlled;
  threats(ctx, snapshot.threats);
  for (const system of ctx.systems) system.publish?.(ctx, snapshot);
}
