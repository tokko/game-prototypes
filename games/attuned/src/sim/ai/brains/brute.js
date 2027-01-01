// The Brute: walks at whom it wants, brings the overhead down on one and sweeps at several.
import { distance, standing } from '../../targeting.js';
import { ashen, ready, walk } from '../slice.js';

const stop = { type: 'move', x: 0, z: 0 };
const OVERHEAD = 1;
const SWEEP = 2;
const REST = 0.7;

export const brute = {
  think(ctx, a) {
    const s = ashen(ctx, a);
    if (s.idle) return s.idle;
    if (a.act) return [stop];
    const { prefer, max } = ctx.data.actors.brute.ai;
    const close = ctx.state.actors.filter((p) => p.side === 'party' && standing(p) && distance(a, p) < max).length;
    // A breath between blows, or nothing could ever answer them.
    if (s.mayAim && s.d <= max && ctx.time >= (a.sim.brain.next ?? 0)) {
      const slot = [close > 1 ? SWEEP : OVERHEAD, OVERHEAD, SWEEP]
        .find((n) => ready(ctx, a, n) && (n === SWEEP || s.d <= ctx.data.spells.brute_overhead.range));
      if (slot) {
        a.sim.brain.next = ctx.time + ctx.data.spells[slot === SWEEP ? 'brute_sweep' : 'brute_overhead'].cast + REST;
        return [stop, { type: 'cast', slot, x: s.spot.x, z: s.spot.z, target: s.target.id }];
      }
    }
    return [s.d > prefer ? walk(a, s.spot.x, s.spot.z) : stop];
  },
};
