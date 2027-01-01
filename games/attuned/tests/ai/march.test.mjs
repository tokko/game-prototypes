// Setting out from the start: the way is open and nobody walks between the leader and the camera.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../src/sim/index.js';
import { data } from '../../src/data/index.js';
import { world } from './fight.mjs';

for (const x of [0, 0.35, -0.35]) {
  test(`walking off from the start, ${x} to the side`, () => {
    const sim = createSim({ seed: 1, world, data, dev: true });
    const { actors } = sim.snapshot;
    for (let i = 0; i < 60; i++) sim.step([]);
    const wolf = actors.find((a) => a.kind === 'wolf');
    const borran = actors.find((a) => a.kind === 'minotaur');
    const from = { x: wolf.x, z: wolf.z };
    const yaw = Math.atan2(x, -1);
    let inTheWay = 0;
    for (let i = 0; i < 300; i++) {
      sim.step([{ type: 'move', x, z: -1 }]);
      const dx = borran.x - wolf.x;
      const dz = borran.z - wolf.z;
      const ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw);
      if (ahead < -0.5 && ahead > -8 && Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) < 1.8) inTheWay++;
    }
    assert.ok(Math.hypot(wolf.x - from.x, wolf.z - from.z) > 24, 'the wolf gets away');
    assert.equal(inTheWay, 0, 'ticks Borran stood in front of the camera');
  });
}
