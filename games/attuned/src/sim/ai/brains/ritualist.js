// The Ritualist: keeps far off and takes the stance when its circle is ready. The ritual system
// writes and draws an Ashen's rite by itself, on whoever of the party is nearest.
import { ashen, walk } from '../slice.js';

const stop = { type: 'move', x: 0, z: 0 };
const REST = 7;

export const ritualist = {
  think(ctx, a) {
    const s = ashen(ctx, a);
    if (s.idle) return s.idle;
    const { min, prefer, max } = ctx.data.actors.ritualist.ai;
    // Planted in its circle: it does nothing else, and rests after it.
    if (a.ritual) {
      a.sim.brain.next = ctx.time + REST;
      return [stop];
    }
    if (ctx.time >= (a.sim.brain.next ?? 1) && s.d <= max + 4 && !a.act) {
      a.sim.brain.next = ctx.time + 2;
      return [stop, { type: 'stance' }];
    }
    if (s.d < min) return [walk(a, a.x + (a.x - s.spot.x), a.z + (a.z - s.spot.z))];
    return [s.d > prefer ? walk(a, s.spot.x, s.spot.z) : stop];
  },
};
