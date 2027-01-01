// The Wether Gate from across the valley.
import { fromGate, GATE, GATE_WALLS } from '../layout/lingmoor.js';
import { farMesh } from './kit.js';

export function buildFar({ world }) {
  const base = world.groundY(GATE.x, GATE.z) - 1;
  const { half, pier, depth, height, yaw } = GATE;
  return farMesh((b) => {
    const at = (right, y = 0) => ({ ...fromGate(right, 0), y: base + y, yaw });
    b.block(pier, height + 1, depth, at(half + pier / 2), { tint: '#8A8088', rough: 0.2 });
    b.block(pier, height + 0.2, depth, at(-half - pier / 2), { tint: '#8A8088', rough: 0.2 });
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * ((i + 0.5) / 7);
      b.block(1.4, 1.5, depth, { ...at(Math.cos(a) * half, 4.9 + Math.sin(a) * 3.1), roll: Math.PI / 2 - a }, { tint: '#8A8088', wedge: 0.12 });
    }
    for (const [from, to, h] of GATE_WALLS) b.block(to - from, h + 1, 1.2, at((from + to) / 2), { tint: '#7C727C', rough: 0.25 });
    for (const right of [half + 0.8, -half - 0.8]) {
      b.block(1.9, 5.6, 0.2, { ...fromGate(right, -depth / 2 - 0.2), y: base + 2.6, yaw }, { tint: '#8E1F2B', rough: 0.1 });
    }
  });
}
