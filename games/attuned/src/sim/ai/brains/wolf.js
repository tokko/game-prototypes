// Varn while the player leads someone else: he stays back and throws what his attunement has ready.
// He does not shift on his own: the element is the player's choice.
import { distance } from '../../targeting.js';
import { cast, companion, paced, pacing } from './common.js';
import { standOff } from './ranged.js';

function focus({ ctx, a, leader, foes }) {
  const aimed = foes.find((f) => f.id === leader.sim.aim?.target);
  return aimed ?? foes.reduce((best, f) => (!best || distance(a, f) < distance(a, best) ? f : best), null);
}

function spell({ ctx, a, foe }) {
  if (!foe || pacing(ctx, a)) return null;
  const first = ctx.state.rng.ai.int(3);
  for (let i = 0; i < 3; i++) {
    const commands = cast(ctx, a, 1 + ((first + i) % 3), foe);
    if (commands) return paced(ctx, a, 2, commands);
  }
  return null;
}

export const wolf = companion({ focus, spell, stand: (s) => standOff(s, s.ctx.data.actors.wolf.ai.keep, 1) });
