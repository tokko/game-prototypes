import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { actors } from '../../src/data/actors.js';
import { rotateV } from '../../src/chars/flat.js';
import { createCurve, createTailMotion, fitCoil, makeTail, solveTail, squeezeAt } from '../../src/chars/tail.js';

const file = JSON.parse(readFileSync(new URL('../../assets/chars/naga.tail.json', import.meta.url)));
const tail = makeTail(file.bones);
const DT = 1 / 480;
const HOP = 0.15;
const flat = () => 0;
const point = (set, i) => [set[i * 3], set[i * 3 + 1], set[i * 3 + 2]];
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** A naga whose root follows `path(t)` = { x, z, yaw, hold? }; calls `each(motion, t, input)` after every frame. */
function play(seconds, path, each, ground = flat) {
  const motion = createTailMotion(tail, ground);
  for (let i = 0; i <= Math.round(seconds / DT); i++) {
    const t = i * DT;
    const at = { swim: 0, surface: 0, hold: null, height: 1.26, ...path(t) };
    const hips = at.hips ?? { x: at.x + Math.sin(at.yaw) * 0.165, y: ground(at.x, at.z) + at.height, z: at.z + Math.cos(at.yaw) * 0.165 };
    motion.update({ dt: i ? DT : 0, ...at, hips });
    each?.(motion, t, at);
  }
  return motion;
}

function checkChain(motion) {
  for (let i = 0; i < tail.count; i++) {
    const d = apart(point(motion.joints, i), point(motion.joints, i + 1));
    assert.ok(Math.abs(d / tail.length[i] - 1) < 0.1, `bone ${i + 1} is ${d} long`);
  }
}

/**
 * Fails when a joint hops: when it neither goes on where its last two places lead to nor stops. The tail is a
 * whip whose end may do 100 m/s while it winds, so its speed says nothing; in steps of 1/480 s a motion is
 * nearly straight.
 */
function noJump(motion, t) {
  const now = motion.joints.slice();
  const [a, b] = motion.past ?? [];
  for (let i = 1; b && i <= tail.count; i++) {
    const [p, q, r] = [point(now, i), point(a, i), point(b, i)];
    const d = Math.min(apart(p, q), Math.hypot(...p.map((v, c) => v - 2 * q[c] + r[c])));
    assert.ok(d < HOP, `joint ${i} hops ${d.toFixed(2)} m at ${t.toFixed(3)} s in ${motion.mode}`);
  }
  motion.past = [now, a];
}

test('bones are laid on a curve at their own length', () => {
  const curve = createCurve();
  for (let a = 0; a < 7; a += 0.05) curve.add(Math.cos(a), 0, Math.sin(a));
  const out = solveTail(curve, tail, new Float32Array(81));
  for (let i = 0; i < tail.count; i++) assert.ok(Math.abs(apart(point(out, i), point(out, i + 1)) - tail.length[i]) < 1e-4);
  for (let i = 0; i < 20; i++) assert.ok(Math.abs(Math.hypot(out[i * 3], out[i * 3 + 2]) - 1) < 0.01);
});

test('two loops for the slim, one for the broad, a grapple for what is too big', () => {
  for (const kind of ['bowman', 'hexer', 'ritualist']) assert.equal(fitCoil(actors[kind].coil, tail).loops, 2, kind);
  for (const kind of ['brute', 'magister']) assert.equal(fitCoil(actors[kind].coil, tail).loops, 1, kind);
  assert.equal(fitCoil({ r: 1.2, yTop: 2, lift: 0 }, tail).mode, 'grapple');
});

test('the tail lies on the way she came', () => {
  const walk = (t) => ({ x: Math.sin(t * 0.9) * 4, z: t * 4, yaw: 0 });
  const motion = play(4, walk);
  checkChain(motion);
  assert.equal(motion.mode, 'trail');
  for (let i = 8; i <= tail.count; i++) {
    const [x, , z] = point(motion.joints, i);
    let near = 9;
    for (let t = 0; t <= 4; t += 0.01) near = Math.min(near, Math.hypot(x - walk(t).x, z - walk(t).z));
    assert.ok(near < 0.4, `joint ${i} is ${near} m off the track`);
  }
});

test('at rest she coils up around her own place, and starting again pulls the coil out', () => {
  const path = (t) => ({ x: 0, z: t < 1.5 ? t * 5 : t < 4 ? 7.5 : 7.5 + (t - 4) * 5, yaw: 0 });
  play(6, path, (motion, t, at) => {
    checkChain(motion);
    noJump(motion, t);
    if (t > 3 && t < 4) {
      assert.equal(motion.mode, 'rest');
      for (let i = 0; i <= tail.count; i++) assert.ok(Math.hypot(motion.joints[i * 3] - at.x, motion.joints[i * 3 + 2] - at.z) < 1.25);
    }
  });
});

test('turning back on the spot throws the tail into a loop, not into a fold', () => {
  play(4, (t) => ({ x: 0, z: t < 1.5 ? t * 5 : 7.5 - (t - 1.5) * 5, yaw: Math.min(Math.max((t - 1.5) / 0.25, 0), 1) * Math.PI }), (motion, t) => {
    checkChain(motion);
    noJump(motion, t);
  });
});

const START = 1, WIND = 0.4;
/** She lies coiled, strikes at a victim 4 m away, holds him and lets go (or is thrown off) at `end`. */
function constrict(kind, end, torn, each) {
  const row = actors[kind];
  const stop = 4 - 0.55 - 0.5;
  return play(end + 1.5, (t) => {
    const k = Math.min(Math.max((t - START) / 0.13, 0), 1);
    const back = torn && t > end ? Math.min((t - end) / 0.4, 1) * 2 : 0;
    const held = t >= START + 0.14 && t < end;
    const squeezes = Math.max(0, Math.floor((t - START - 0.14 - WIND) / 0.5));
    const since = (t - START - 0.14 - WIND) % 0.5;
    return { x: 0, z: stop * k - back, yaw: 0, strike: t > START - 0.12 && t < START + 0.14, hold: held ? { x: 0, z: 4, ...row.coil, shrink: squeezeAt(since, squeezes) } : null };
  }, each);
}

for (const kind of ['bowman', 'reaver', 'brute', 'hexer', 'ritualist', 'magister']) {
  test(`the coil around a ${kind} stays outside his body and does not jump`, () => {
    const { r } = actors[kind].coil;
    for (const [end, torn] of [[3.6, false], [3.6, true], [1.3, true]]) {
      constrict(kind, end, torn, (motion, t) => {
        checkChain(motion);
        if (t > START + 0.2) noJump(motion, t);
        if (t < START + 0.16 || t > end + 0.1) return;
        for (let i = 1; i < tail.count; i++) {
          const [a, b] = [point(motion.joints, i), point(motion.joints, i + 1)];
          const d = Math.hypot((a[0] + b[0]) / 2, (a[2] + b[2]) / 2 - 4);
          assert.ok(d > r + tail.radius[i] * 0.35, `bone ${i + 1} is ${d.toFixed(2)} m from the axis at ${t.toFixed(2)} s`);
        }
      });
    }
  });
}

test('in a hold she stands behind her victim and the coil goes around him', () => {
  let seen = false;
  constrict('bowman', 3, false, (motion, t) => {
    if (Math.abs(t - 2.5) > DT / 2) return;
    seen = true;
    assert.ok(motion.hips.z > 4.6);
    let sum = 0;
    for (let i = 0; i < tail.count; i++) {
      const a = Math.atan2(motion.joints[i * 3 + 2] - 4, motion.joints[i * 3]), b = Math.atan2(motion.joints[i * 3 + 5] - 4, motion.joints[i * 3 + 3]);
      sum += Math.atan2(Math.sin(b - a), Math.cos(b - a));
    }
    assert.ok(sum > 1.7 * 2 * Math.PI, `${(sum / 2 / Math.PI).toFixed(2)} turns`);
  });
  assert.ok(seen);
});

test('the belly lies on the ground', () => {
  const motion = play(3, (t) => ({ x: 0, z: t * 4, yaw: 0 }));
  const down = [0, 0, 0];
  for (let i = 9; i < tail.count; i++) {
    rotateV(motion.turns, i * 4, ...tail.belly.slice(i * 3, i * 3 + 3), down, 0);
    assert.ok(down[1] < -0.85, `belly of bone ${i + 1} points to ${down}`);
  }
});
