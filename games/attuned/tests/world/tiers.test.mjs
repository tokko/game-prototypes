// What a tier gives up when frames get slow, in which order, and how it gets it back.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createController, createTrial, looksOf, renderTier } from '../../src/render/tiers.js';

const TIERS = ['high', 'medium', 'low'].map(renderTier);

/** Feeds frames of `ms` for some seconds. */
function play(controller, ms, seconds, hold = false) {
  for (let t = 0; t < seconds * 1000; t += ms) controller.sample(ms, hold);
}

test('every step changes something the tier has', () => {
  for (const tier of TIERS) {
    const looks = looksOf(tier);
    assert.equal(looks[0].filter, tier.filter);
    for (let i = 1; i < looks.length; i++) assert.notDeepEqual(looks[i], looks[i - 1]);
    for (const [key, value] of Object.entries(looks[0])) {
      if (typeof value === 'boolean' && !value) assert.ok(looks.every((look) => look[key] === false), `${tier.name}: ${key}`);
    }
  }
  const [high, medium, low] = TIERS.map((tier) => looksOf(tier));
  assert.deepEqual(high.slice(4, 8).map((l) => [l.scale, l.filter, l.contour]), [[0.7, 3, true], [0.7, 2, true], [0.7, 0, true], [0.7, 0, false]]);
  assert.ok(high.length > medium.length && medium.length > low.length);
});

test('slow frames take one step in 1.5 s, spare time gives it back', () => {
  const steps = [];
  const controller = createController({ apply: (look) => steps.push(look) });
  const [high] = TIERS;
  controller.reset(high);
  play(controller, 25, 1.4);
  assert.equal(steps.length, 0);
  play(controller, 25, 60);
  assert.deepEqual(steps, looksOf(high).slice(1));
  steps.length = 0;
  play(controller, 8, 12);
  assert.deepEqual(steps, [looksOf(high).at(-2)]);
});

test('a new tier starts over, with its own budget', () => {
  const steps = [];
  const controller = createController({ apply: (look) => steps.push(look) });
  const [high, , low] = TIERS;
  controller.reset(high);
  play(controller, 30, 6);
  assert.ok(steps.length > 1);
  steps.length = 0;
  controller.reset(low);
  play(controller, 30, 10);
  assert.equal(steps.length, 0);
  controller.reset(high);
  play(controller, 30, 4);
  assert.deepEqual(steps[0], looksOf(high)[1]);
  steps.length = 0;
  play(controller, 30, 10, true);
  assert.equal(steps.length, 0);
});

test('the trial of the first frames answers once, by the median', () => {
  const ask = (times) => {
    const trial = createTrial();
    return times.map((ms) => trial.sample(ms)).filter((answer) => answer !== null);
  };
  assert.deepEqual(ask(Array(60).fill(25)), [true]);
  assert.deepEqual(ask(Array.from({ length: 60 }, (_, i) => (i % 5 ? 16 : 90))), [false]);
  assert.deepEqual(ask(Array(59).fill(25)), []);
});
