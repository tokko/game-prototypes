// The Mother Birch, whose crown has gone grey. The wood around it is drawn by render/scatter.js.
import { farMesh } from './kit.js';

export function buildFar({ world }) {
  const { x, y, z } = world.landmarks.mother_birch;
  return farMesh((b) => {
    const { rng } = b;
    b.block(2.4, 14, 2.4, { x, y: y - 1, z, yaw: 0.4 }, { tint: '#D8D2CC', taper: 0.6, rough: 0.2 });
    b.block(1.4, 11, 1.4, { x: x + 0.3, y: y + 12, z, yaw: 0.9, roll: 0.06 }, { tint: '#D8D2CC', taper: 0.3, rough: 0.2 });
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      b.block(0.5, 8, 0.5, { x, y: y + 9 + i * 1.5, z, yaw: a, tilt: 0.9 }, { tint: '#C4BEBA', taper: 0.3 });
    }
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4;
      const out = 2 + 4.6 * rng.next();
      const up = 12 + 12 * (i / 17);
      const s = rng.range(2.6, 4.4) * (1.15 - 0.4 * (i / 17));
      b.block(s, s * 0.8, s * 0.9, { x: x + Math.sin(a) * out * (1.2 - i / 30), y: y + up, z: z + Math.cos(a) * out * (1.2 - i / 30), yaw: a, tilt: rng.range(-0.5, 0.5), roll: rng.range(-0.5, 0.5) }, {
        tint: rng.pick(['#A39C98', '#8E8886', '#B8B0A6']), rough: s * 0.2, taper: 0.6,
      });
    }
  });
}
