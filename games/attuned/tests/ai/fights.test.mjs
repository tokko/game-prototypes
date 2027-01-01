// The two fights of Lingmoor: the party wins them, pays for the second, and every companion uses
// all of its spells.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { data } from '../../src/data/index.js';
import { play } from './fight.mjs';

const SEEDS = 10;
const runs = Object.fromEntries(['slice_gate', 'moor_road'].map((id) =>
  [id, Array.from({ length: SEEDS }, (_, i) => play(id, { seed: i + 1 }))]));
// The second fight with the player's wolf standing idle: the companions have to work for it.
const alone = Array.from({ length: SEEDS }, (_, i) => play('moor_road', { seed: i + 1, wolf: false }));
const all = [...Object.values(runs).flat(), ...alone];
const count = (list, type) => list.reduce((n, r) => n + r.events.filter((e) => e.type === type).length, 0);

test('the party wins both fights most of the time', () => {
  for (const [id, list] of Object.entries(runs)) {
    const wins = list.filter((r) => r.won).length;
    assert.ok(wins >= SEEDS * 0.75, `${id}: ${wins} of ${SEEDS}`);
  }
});

test('the party is not immortal: the second fight costs blood', () => {
  assert.ok([...runs.moor_road, ...alone].some((r) => r.downs > 0), 'nobody ever falls');
  assert.ok(runs.moor_road.filter((r) => r.least < 0.6).length >= SEEDS / 2, 'nobody is ever badly hurt');
});

test('each companion uses every spell it has', () => {
  for (const kind of ['minotaur', 'naga', 'heron']) {
    for (const spell of data.actors[kind].spells) {
      assert.ok(all.some((r) => r.casts[kind]?.[spell]), `${kind} never casts ${spell}`);
    }
  }
});

test('the Bulwark catches blows, rites are broken and the fallen are raised', () => {
  assert.ok(count(all, 'bulwark.absorb') > SEEDS);
  assert.ok(count(runs.moor_road, 'ritual.broken') > 0);
  assert.ok(count(runs.moor_road, 'ritual.gather') > 0, 'the Ritualist never gets to draw');
  assert.ok(count(alone, 'revive') > 0, 'nobody is ever raised');
});

test('a fight is announced once when it starts and once when it is won', () => {
  for (const [id, list] of Object.entries(runs)) {
    for (const r of list.filter((x) => x.won)) {
      for (const type of ['encounter.start', 'encounter.clear']) {
        assert.equal(r.events.filter((e) => e.type === type && e.id === id).length, 1, `${id} ${type}`);
      }
    }
  }
});

test('the companions do not stand inside each other, nor behind the wolf on the line to the camera', () => {
  const sum = (key) => all.reduce((n, r) => n + r[key], 0);
  assert.ok(sum('crowded') / sum('samples') < 0.03, `crowded ${sum('crowded') / sum('samples')}`);
  assert.ok(sum('blocking') / sum('seen') < 0.08, `blocking ${sum('blocking') / sum('seen')}`);
});
