// Marrowhold: a squat keep of dark stone with one siphon tower. The tower
// is 30 m here instead of 40, in step with the halved land. The four threads meet at its top.
import { farMesh } from './kit.js';

export function buildFar({ world }) {
  const { x, y, z } = world.landmarks.marrowhold;
  return farMesh((b) => {
    const dark = '#4A4450';
    b.block(30, 15, 22, { x, y: y - 6, z }, { tint: dark, taper: 0.9, rough: 0.6 });
    for (const [dx, dz, h] of [[-14, 10, 17], [14, 10, 20], [-14, -10, 19], [14, -10, 15]]) {
      b.block(6.5, h, 6.5, { x: x + dx, y: y - 6, z: z + dz }, { tint: '#524B58', taper: 0.86, rough: 0.3 });
      b.block(6.4, 1.2, 6.4, { x: x + dx, y: y - 6 + h, z: z + dz }, { tint: dark, rough: 0.2 });
    }
    b.block(8, 29, 8, { x, y, z: z - 2, yaw: 0.35 }, { tint: '#554E5C', taper: 0.62, rough: 0.3 });
    b.block(6.6, 1.6, 6.6, { x, y: y + 28.4, z: z - 2, yaw: 0.35 }, { tint: dark, rough: 0.2 });
    // Three horns hold the place where the threads meet.
    for (let i = 0; i < 3; i++) {
      const a = 0.35 + (i * Math.PI * 2) / 3;
      b.block(1.1, 4.5, 1.1, { x: x + Math.sin(a) * 2.6, y: y + 29.5, z: z - 2 + Math.cos(a) * 2.6, yaw: a, tilt: 0.12 }, { tint: dark, taper: 0.3 });
    }
  });
}
