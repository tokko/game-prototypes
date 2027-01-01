// Keening Pass: the row of iron poles that marks the climb.
import { data } from '../../data/index.js';
import { pathPoints } from '../height.js';
import { farMesh } from './kit.js';

export function buildFar({ world }) {
  const climb = pathPoints(data.world.paths[6], 16).filter((p) => p.z < -125);
  return farMesh((b) => {
    climb.forEach((p, i) => {
      const x = p.x + (i % 2 ? 3 : -3);
      const y = world.groundY(x, p.z) - 0.4;
      b.block(0.45, 6.4, 0.45, { x, y, z: p.z, roll: b.rng.range(-0.08, 0.08) }, { tint: '#2F2C3A', taper: 0.6 });
      b.block(1.7, 0.3, 0.3, { x, y: y + 5.6, z: p.z }, { tint: '#2F2C3A' });
    });
  });
}
