// One tick, in the order of TECH 15. A paused tick only takes commands.
import { DT } from '../core/constants.js';
import { runDelayed } from './state.js';
import { standing } from './targeting.js';
import { applyCommand } from './commands.js';
import { think } from './ai/index.js';
import { runOrders } from './orders.js';
import { bite, refusal, startCast, updateAct, updateBuffer } from './casts.js';
import { turnCoins, updateResources, updateShift } from './resources.js';
import { move, separate } from './movement.js';
import { updateBulwarks } from './bulwark.js';
import { updateProjectiles } from './projectiles.js';
import { updateEchoes } from './echo.js';
import { updateZones } from './zones.js';
import { processHits } from './hits.js';
import { updateStatuses } from './statuses.js';
import { updateWard } from './wards.js';
import { updateFlow } from './flow.js';
import { publish } from './publish.js';

/** The basic attack goes on while its button is held. */
function basics(ctx) {
  for (const a of ctx.state.actors) {
    const { aim, basicOn } = a.sim;
    const holding = a.hold?.role === 'holder' && a.hold.phase !== 'torn';
    if (!basicOn || !aim || (a.act && !holding) || a.ward.committing || a.swimming || !standing(a)) continue;
    const spell = ctx.data.spells[ctx.data.actors[a.kind].basic];
    if (!spell) continue;
    if (holding) bite(ctx, a, spell);
    else if (!refusal(ctx, a, spell)) startCast(ctx, a, spell, { slot: 'basic', x: aim.x, z: aim.z, target: aim.target });
  }
}

function tick(ctx) {
  const { state } = ctx;
  state.tick++;
  state.time = state.tick * DT;
  for (const a of state.actors) {
    a.px = a.x;
    a.py = a.y;
    a.pz = a.z;
    a.pyaw = a.yaw;
  }
  think(ctx, applyCommand);
  runOrders(ctx);
  runDelayed(ctx);
  for (const a of state.actors) {
    updateShift(ctx, a);
    updateAct(ctx, a, DT);
    updateBuffer(ctx, a);
  }
  basics(ctx);
  for (const a of state.actors) move(ctx, a);
  separate(ctx);
  updateBulwarks(ctx);
  updateProjectiles(ctx, DT);
  updateEchoes(ctx);
  updateZones(ctx);
  for (const system of ctx.systems) if (system.after === 'zones') system.update?.(ctx, DT);
  processHits(ctx);
  for (const a of state.actors) {
    updateStatuses(ctx, a);
    updateWard(ctx, a, DT);
    updateResources(ctx, a);
  }
  turnCoins(ctx);
  updateFlow(ctx);
}

export function step(ctx, snapshot, commands) {
  for (const command of commands) applyCommand(ctx, command);
  if (!ctx.state.paused) tick(ctx);
  publish(ctx, snapshot);
}
