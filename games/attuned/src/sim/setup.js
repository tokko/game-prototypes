// Putting the party, the camp and the fixtures of the map in place, at the start and on restart.
import { send } from './state.js';
import { makeActor } from './actors.js';
import { releaseHold } from './holds.js';
import { endBite, endTell, finishCast } from './casts.js';
import { dropGuard } from './bulwark.js';
import { endProjectile, endBeam } from './projectiles.js';
import { endSolid, endZone } from './zones.js';

// Kind, metres to the right and ahead of the leader: nobody between him and the camera.
// The minotaur stands past the waystone of the start, or he has to walk round it.
const PARTY = [['wolf', 0, 0], ['minotaur', -3.4, 4.4], ['naga', 4.4, 0.2], ['heron', -5.4, 0.6]];
const LOOKS = Math.PI;             // the way the camera looks at the start

export function spawnActor(ctx, kind, x, z, options) {
  const a = makeActor(ctx, kind, x, z, options);
  ctx.state.actors.push(a);
  return a;
}

export function removeActor(ctx, a) {
  releaseHold(ctx, a, 'dead');
  dropGuard(ctx, a);
  endTell(ctx, a, 'broken');
  endBite(ctx, a, 'broken');
  finishCast(ctx, a, 'broken');
  const at = ctx.state.actors.indexOf(a);
  if (at >= 0) ctx.state.actors.splice(at, 1);
}

export function populate(ctx, save) {
  const { state, data, world } = ctx;
  const kept = save?.v === data.tuning.save.version ? save : null;
  state.waystone = kept?.waystone ?? null;
  const { start } = data.world;
  const at = data.world.waystones.find((w) => w.id === state.waystone) ?? start;
  for (const [kind, side, back] of PARTY) {
    const x = at.x - Math.cos(LOOKS) * side + Math.sin(LOOKS) * back;
    const z = at.z + Math.sin(LOOKS) * side + Math.cos(LOOKS) * back;
    spawnActor(ctx, kind, x, z, { yaw: LOOKS });
  }
  state.controlled = state.actors[0].id;
  state.setOut = false;
  const broken = new Set(kept?.broken ?? []);
  state.anchors.length = 0;
  for (const p of data.world.anchors) {
    state.anchors.push({ id: p.id, x: p.x, y: world.groundY(p.x, p.z), z: p.z, broken: broken.has(p.id), brokenAt: 0 });
  }
  state.waystones.length = 0;
  for (const p of data.world.waystones) {
    state.waystones.push({ id: p.id, x: p.x, y: world.groundY(p.x, p.z), z: p.z, lit: p.id === state.waystone });
  }
  state.region = world.regionAt(state.actors[0].x, state.actors[0].z);
  // Without the encounter system the first camp stands ready.
  if (state.encounterSystem) return;
  for (const foe of data.encounters.slice_gate.waves[0]) spawnActor(ctx, foe.kind, foe.x, foe.z, { element: foe.element });
}

/** Back to the last waystone with everything in the field gone. */
export function restart(ctx) {
  const { state } = ctx;
  const save = {
    v: ctx.data.tuning.save.version, waystone: state.waystone,
    broken: state.anchors.filter((a) => a.broken).map((a) => a.id),
  };
  for (const a of [...state.actors]) removeActor(ctx, a);
  for (const p of [...state.projectiles]) endProjectile(ctx, Object.assign(p, { onEnd: () => {} }), 'range');
  for (const zone of [...state.zones]) endZone(ctx, zone);
  for (const solid of [...state.solids]) endSolid(ctx, solid, 'restart');
  for (const beam of [...state.beams]) endBeam(ctx, beam);
  for (const list of [state.hits, state.delayed, state.echoes, state.effects]) list.length = 0;
  state.casts.clear();
  state.charged.clear();
  Object.assign(state, { mode: null, lastFightAt: -100, calmSince: state.time });
  populate(ctx, save);
  for (const system of ctx.systems) system.init?.(ctx, save);
  send(ctx, 'control', { actor: state.controlled, from: 0, why: 'restart' });
}
