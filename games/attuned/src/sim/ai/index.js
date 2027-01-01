// Who thinks for whom. Every brain decides on one tick in six, each actor on its own.
import { loadOptional } from '../../modules.js';
import { standing } from '../targeting.js';
import { brains as slice } from './slice.js';

const more = await loadOptional('sim/ai/brains/index.js');
const brains = { ...slice, ...more?.brains };

export function think(ctx, apply) {
  const { state } = ctx;
  if (!state.aiOn) return;
  const every = ctx.tune.combat.aiInterval;
  for (const a of state.actors) {
    if (a.id === state.controlled || !standing(a) || (state.tick + a.id) % every) continue;
    const brain = brains[a.kind] ?? (a.side === 'party' ? brains.companion : null);
    for (const command of brain?.think(ctx, a) ?? []) apply(ctx, { ...command, actor: a.id, byAi: true });
  }
}
