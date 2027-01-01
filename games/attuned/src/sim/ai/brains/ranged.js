// Where Ysra and Hernshaw stand in a fight: in reach of their man, out of reach of his blades.
import { distance } from '../../targeting.js';
import { roleOf } from './common.js';

export function standOff({ ctx, a, leader, foe, foes }, keep, side) {
  if (!foe) return null;
  const blade = foes.filter((f) => roleOf(ctx, f) === 'melee' && distance(a, f) < 4.5)
    .sort((p, q) => distance(a, p) - distance(a, q))[0];
  if (blade) {
    const d = Math.max(0.1, distance(a, blade));
    const x = a.x + ((a.x - blade.x) / d) * 3 + ((a.z - blade.z) / d) * side;
    const z = a.z + ((a.z - blade.z) / d) * 3 - ((a.x - blade.x) / d) * side;
    if (Math.hypot(x - leader.x, z - leader.z) < 14) return { x, z };
  }
  // A little behind the leader and to her own side of him, going forward only to stay in reach.
  const d = Math.max(0.1, distance(leader, foe));
  const back = Math.max(-2.5, d - keep - 3);
  const x = leader.x + ((foe.x - leader.x) / d) * back - ((foe.z - leader.z) / d) * side * 2.5;
  const z = leader.z + ((foe.z - leader.z) / d) * back + ((foe.x - leader.x) / d) * side * 2.5;
  return { x, z };
}
