// Combination, stroke reading and footprints, as pure functions.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { data } from '../../src/data/index.js';
import { combine } from '../../src/sim/ritual/combine.js';
import { readForm } from '../../src/sim/ritual/stroke.js';
import { delayAt, footprint } from '../../src/sim/ritual/footprint.js';
import { makeRng } from '../../src/core/rng.js';
import { contains } from '../../src/core/shapes.js';

const sig = (...elements) => elements.map((element) => ({ element, type: 'strike' }));

test('the pair names the cataclysm and ties go to the first inscribed', () => {
  const elements = data.actors.wolf.elements;
  for (const a of elements) {
    for (const b of elements) {
      const made = combine(sig(a, b), 'any');
      assert.ok(made.cataclysm, `${a}+${b}`);
      assert.equal(made.cataclysm, combine(sig(b, a), 'any').cataclysm);
      assert.equal(made.dominant, a);
    }
  }
  assert.equal(combine(sig('frost', 'fire', 'fire'), 'any').dominant, 'fire');
  assert.equal(combine(sig(...elements), 'any').cataclysm, 'confluence');
  assert.equal(combine(sig('tide', 'tide'), 'naga').cataclysm, 'spring_tide');
  const coin = (...sides) => combine(sides.map((side) => ({ side, element: 'lifedeath' })), 'heron').cataclysm;
  assert.equal(coin('death'), 'last_autumn');
  assert.equal(coin('life', 'life', 'life'), 'second_spring');
  assert.equal(coin('life', 'death'), 'the_turning');
  assert.equal(coin('life', 'death', 'death'), 'the_turning');
});

/** A drawn figure: points every 0.25 m or so, with a hand's jitter. */
function drawn(vertices, rng, jitter = 0.08) {
  const out = [];
  for (let i = 1; i < vertices.length; i++) {
    const [ax, az] = vertices[i - 1];
    const [bx, bz] = vertices[i];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 0.25));
    for (let k = i > 1 ? 1 : 0; k <= n; k++) {
      out.push(ax + ((bx - ax) * k) / n + (rng.next() - 0.5) * 2 * jitter, az + ((bz - az) * k) / n + (rng.next() - 0.5) * 2 * jitter);
    }
  }
  return out;
}

const curve = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const FIGURES = {
  rift: [[0, 0], [16, 2]],
  wave: curve(24, (t) => [t * 14 - 7, Math.sin(t * Math.PI) * 4]),
  field: curve(48, (t) => [Math.cos(t * Math.PI * 2) * 6, Math.sin(t * Math.PI * 2) * 6]),
  chain: [[0, 0], [4, 6], [8, 0], [12, 6], [16, 0]],
  vortex: curve(72, (t) => [Math.cos(t * Math.PI * 4) * (8 - 7 * t), Math.sin(t * Math.PI * 4) * (8 - 7 * t)]),
};

test('each figure is read as its form', () => {
  const rng = makeRng(7);
  for (const [form, vertices] of Object.entries(FIGURES)) {
    let right = 0;
    for (let i = 0; i < 100; i++) {
      const points = drawn(vertices, rng);
      if (readForm(points, points.length / 2) === form) right++;
    }
    assert.ok(right >= 95, `${form}: ${right} of 100`);
  }
  assert.equal(readForm([0, 0, 0.5, 0.3], 2), 'pillar');
});

test('footprints cover what was drawn', () => {
  const from = { x: 0, z: -20 };
  const of = (form, points = drawn(FIGURES[form], makeRng(1), 0)) => footprint(form, points, 3, 0, from);
  assert.ok(contains(of('field').shape, 0, 0));
  assert.ok(contains(of('rift').shape, 8, 3));
  assert.equal(of('chain').steps.length, 5);
  assert.equal(of('vortex').steps[0].at, data.tuning.ritual.forms.vortex.pull);
  assert.equal(of('pillar', [0, 0]).shape.r, 4);
  const wave = of('wave');
  assert.equal(wave.outward, 1);
  assert.ok(contains(wave.shape, 0, 12) && !contains(wave.shape, 0, -2));
  assert.ok(delayAt(wave, from, 0, 0, 14) > delayAt(wave, from, 0, 0, 6));
  for (const form of Object.keys(FIGURES)) assert.ok(of(form).area > 10, form);
});
