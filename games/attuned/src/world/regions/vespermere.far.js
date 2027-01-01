// Vesper Abbey: a roofless nave of 40 x 14 m and the bell tower that leans 8 degrees to the west.
import { farMesh } from './kit.js';

const LEAN = (8 * Math.PI) / 180;

export function buildFar({ world }) {
  const { abbey, abbey_tower: tower } = world.landmarks;
  const y = Math.min(abbey.y, 0.4) - 1.5;
  return farMesh((b) => {
    const stone = (i) => ['#E0A070', '#C48A66', '#F0B07C'][i % 3];
    for (const side of [-1, 1]) {
      const z = abbey.z + side * 7;
      for (let i = 0; i < 8; i++) {
        const x = abbey.x - 20 + i * 5.7;
        const h = [11, 10.6, 11, 8.4, 10.8, 11, 6.5, 9.4][(i + (side > 0 ? 3 : 0)) % 8];
        b.block(1.7, h + 1.5, 1.3, { x, y, z }, { tint: stone(i), rough: 0.2, taper: 0.85 });
        // Two leaning stones make the head of a pointed window.
        if (i < 7 && h > 8 && i !== 3) b.block(4.4, 1.5, 1.1, { x: x + 2.85, y: y + 9.6, z }, { tint: stone(i + 1), rough: 0.35 });
      }
    }
    b.block(1.3, 13.5, 12, { x: abbey.x + 20.5, y, z: abbey.z }, { tint: '#C48A66', rough: 0.3, taper: 0.7 });
    const at = (up) => ({ x: tower.x - Math.sin(LEAN) * up, y: y + Math.cos(LEAN) * up, z: tower.z, roll: LEAN });
    b.block(6.2, 21, 6.2, at(0), { tint: '#E8A674', rough: 0.15, taper: 0.92 });
    b.block(6.4, 0.9, 6.4, at(20.6), { tint: '#F8BE8A', rough: 0.1 });
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = at(21.4);
      b.block(1.5, 4.4, 1.5, { ...p, x: p.x + dx * 2.1 * Math.cos(LEAN), y: p.y + dx * 2.1 * Math.sin(LEAN), z: p.z + dz * 2.1 }, { tint: '#E8A674', rough: 0.12 });
    }
    b.block(5.9, 0.9, 5.9, at(25.6), { tint: '#F8BE8A', rough: 0.12 });
    b.block(5.4, 4.2, 5.4, at(26.4), { tint: '#B0705E', rough: 0.2, taper: 0.12 });
  });
}
