// The follow camera next to walls: whoever it follows stays in the picture, and it never stands in
// the masonry. And the way to the witness view of a ritual and back.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT } from '../../src/core/constants.js';
import { data } from '../../src/data/index.js';
import { blend, createBoom, createPose, turnTo } from '../../src/render/boom.js';
import { LAYOUTS } from '../../src/world/layout/index.js';
import { GATE } from '../../src/world/layout/lingmoor.js';
import { createWorldQuery } from '../../src/world/query.js';

const { tuning } = data;
const { roam, fight, ritual, phone } = tuning.camera;
const DEG = Math.PI / 180;
const world = createWorldQuery(LAYOUTS);
const wolf = data.actors.wolf;

const PRESETS = {
  roam: { distance: roam.distance, pitch: roam.pitchDeg * DEG, fov: roam.fovDeg, lift: roam.pivot, ahead: roam.ahead, shoulder: roam.shoulder },
  fight: { distance: fight.distance, pitch: fight.pitchDeg * DEG, fov: fight.fovDeg, lift: roam.pivot, ahead: 0, shoulder: 0 },
  ritual: { distance: ritual.distance, pitch: ritual.pitchDeg * DEG, fov: ritual.fovDeg, lift: 0, ahead: ritual.ahead, shoulder: 0 },
};
const SCREENS = [
  { aspect: 16 / 9, distance: 1, fov: 0 },
  { aspect: 844 / 390, distance: phone.distance, fov: phone.fovAddDeg },
];

/** Place in the frame: x and y from -1 to 1. */
function project(pose, aspect, x, y, z) {
  const [sin, cos] = [Math.sin(pose.yaw), Math.cos(pose.yaw)];
  const [up, along] = [Math.sin(pose.pitch), Math.cos(pose.pitch)];
  const [dx, dy, dz] = [x - pose.x, y - pose.y, z - pose.z];
  const flat = dx * sin + dz * cos;
  const depth = flat * along + dy * up;
  const half = Math.tan(pose.fov * DEG * 0.5) * depth;
  return { x: (dz * sin - dx * cos) / (half * aspect), y: (dy * along - flat * up) / half, depth };
}

/** How far a ball would be pushed out of walls and big rocks; trunks and posts break up instead. */
function inWall(x, y, z, r) {
  if (world.colliders().some((c) => c.type === 'circle' && c.r < 0.9 && Math.hypot(c.x - x, c.z - z) < c.r + r)) return 0;
  const out = world.resolveCircle(x, z, r, y);
  return Math.hypot(out.x - x, out.z - z);
}

test('the wolf stays in the picture around the gate', () => {
  const boom = createBoom({ world, tuning });
  const pose = createPose();
  const pivot = { x: 0, y: 0, z: 0 };
  let places = 0;
  for (let i = 0; i < 120; i++) {
    const turn = i * 2.399;
    const { x, z } = world.resolveCircle(GATE.x + Math.cos(turn) * (1 + i * 0.09), GATE.z + Math.sin(turn) * (1 + i * 0.09), wolf.r);
    const y = world.groundY(x, z);
    if (inWall(x, y, z, wolf.r - 0.01) > 0) continue;   // from the middle of the masonry there is no way out
    places++;
    for (let k = 0; k < 16; k++) {
      for (const [name, preset] of Object.entries(PRESETS)) {
        for (const screen of SCREENS) {
          const f = { ...preset, distance: preset.distance * screen.distance, fov: preset.fov + screen.fov };
          boom.follow({ ...f, yaw: (k * Math.PI) / 8, from: { x, y: y + roam.pivot, z }, feet: y, goal: { x, y, z } }, 0, true, pose, pivot);
          const where = `${name} at ${x.toFixed(1)}, ${z.toFixed(1)}, turned ${k * 22.5}`;
          for (const h of [0, roam.pivot, wolf.h]) {
            const p = project(pose, screen.aspect, x, y + h, z);
            assert.ok(p.depth > 0.3 && Math.abs(p.x) < 0.9 && Math.abs(p.y) < 1, `${where}: ${h} m up lies at ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`);
          }
          const away = Math.hypot(pose.x - x, pose.y - y - roam.pivot, pose.z - z);
          assert.ok(away > f.distance * 0.5, `${where}: ${away.toFixed(1)} m away`);
          assert.equal(inWall(pose.x, pose.y, pose.z, 0.1), 0, `${where}: the camera stands in a wall`);
        }
      }
    }
  }
  assert.ok(places > 90, `only ${places} places`);
});

test('in the open nothing moves the camera', () => {
  const boom = createBoom({ world, tuning });
  const pose = createPose();
  const { x, z } = data.world.start;
  const y = world.groundY(x, z);
  boom.follow({ ...PRESETS.roam, yaw: Math.PI, from: { x, y: y + roam.pivot, z }, feet: y, goal: { x, y, z } }, 0, true, pose, { x: 0, y: 0, z: 0 });
  const p = project(pose, 16 / 9, x, y + roam.pivot, z);
  assert.ok(Math.abs(p.x + 0.153) < 0.01, `the wolf stands at ${p.x.toFixed(3)}`);
  assert.equal(pose.pitch, PRESETS.roam.pitch);
});

test('the lens turns until the wolf stands where the frame wants him', () => {
  const boom = createBoom({ world, tuning });
  const pose = createPose();
  const turn = { yaw: 0, pitch: 0 };
  const { x, z } = data.world.start;
  const y = world.groundY(x, z);
  const chest = { x, y: y + roam.pivot, z };
  for (const [i, screen] of SCREENS.entries()) {
    for (const preset of [PRESETS.roam, PRESETS.fight]) {
      for (const distance of [preset.distance, 24]) {
        const f = { ...preset, distance: distance * screen.distance, fov: preset.fov + screen.fov };
        boom.follow({ ...f, yaw: 2.2, from: chest, feet: y, goal: { x, y, z } }, 0, true, pose, { x: 0, y: 0, z: 0 });
        const before = project(pose, screen.aspect, chest.x, chest.y, chest.z);
        turnTo(pose, screen.aspect, chest, phone.anchorX, i ? phone.anchorY : undefined, turn);
        const turned = { ...pose, yaw: pose.yaw + turn.yaw, pitch: pose.pitch + turn.pitch };
        const p = project(turned, screen.aspect, chest.x, chest.y, chest.z);
        assert.ok(Math.abs(p.x - (phone.anchorX * 2 - 1)) < 1e-6, `across: ${p.x}`);
        assert.ok(Math.abs(p.y - (i ? 1 - phone.anchorY * 2 : before.y)) < 1e-6, `down: ${p.y}`);
      }
    }
  }
});

test('the witness view arrives before the held breath and leaves without a jump', () => {
  const boom = createBoom({ world, tuning });
  const [own, witness, shown] = [createPose(), createPose(), createPose()];
  const [x, z] = [-80, 130];
  const y = world.groundY(x, z);
  const from = { x, y: y + roam.pivot, z };
  boom.follow({ ...PRESETS.fight, yaw: 0.4, from, feet: y, goal: { x, y, z } }, 0, true, own, { x: 0, y: 0, z: 0 });
  boom.witness(from, y, { x: -80, z: 106 }, 0.4, witness);
  const { gatherBase, gatherPer, breath } = tuning.ritual;
  const until = 10 + gatherBase + gatherPer * 2;
  let share = 0;
  let last = null;
  let still = 0;
  for (let now = 10; now < until + 3; now += DT) {
    const phase = now < until ? 'gathering' : now < until + 1 ? 'striking' : 'dwelling';
    share = boom.release({ phase, t0: 10, until }, now, DT, share);
    blend(own, witness, share, from, shown);
    const moved = last ? Math.hypot(shown.x - last.x, shown.y - last.y, shown.z - last.z) : 0;
    assert.ok(moved < 0.6, `${moved.toFixed(2)} m in one tick at ${(now - until).toFixed(2)} s`);
    if (now > until - breath + DT && now < until + 1) {
      assert.ok(moved < 1e-9, 'the camera moves in the held breath');
      still++;
    }
    last = { ...shown };
  }
  assert.ok(still > 60);
  assert.equal(share, 0);
  assert.ok(Math.abs(shown.x - own.x) < 1e-9);
});
