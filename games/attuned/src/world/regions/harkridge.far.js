// The Harkstones: nine standing stones of 5 to 8 m in a ring 26 m across, one fallen.
import { farMesh } from './kit.js';

// A little taller than the stones themselves, so that nine teeth still count at 300 m.
const HEIGHTS = [8, 9.4, 7, 10, 8.4, 0, 9, 7.4, 9.6];

export function buildFar({ world }) {
  const { x, z } = world.landmarks.harkstones;
  return farMesh((b) => {
    const { rng } = b;
    HEIGHTS.forEach((h, i) => {
      // One stands a little out of the ring and leaves a way in from the west.
      const aside = i === 7 ? 1 : 0;
      const a = (i / HEIGHTS.length) * Math.PI * 2 + 0.2 + 0.11 * aside;
      const px = x + Math.sin(a) * (13 + 1.6 * aside);
      const pz = z + Math.cos(a) * (13 + 1.6 * aside);
      const y = world.groundY(px, pz) - 0.6;
      const tint = ['#FFB478', '#F0A066', '#FFC288'][i % 3];
      if (!h) {
        b.block(2.6, 1.6, 6.4, { x: px, y: y + 0.3, z: pz, yaw: a + 0.7, tilt: 0.08 }, { tint, rough: 0.25 });
        return;
      }
      b.shard(2.4, h, 1.5, { x: px, y, z: pz, yaw: a, tilt: rng.range(-0.07, 0.07), roll: rng.range(-0.06, 0.06) }, { tint, rough: 0.15, taper: rng.range(0.5, 0.75) });
    });
  });
}
