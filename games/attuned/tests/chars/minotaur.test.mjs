// Borran's files and the heat of his body: every clip he needs, every bone he names, embers that follow the cast.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { data } from '../../src/data/index.js';

// The page maps `three` in its import map; node has to be told.
registerHooks({
  resolve: (name, context, next) => next(name === 'three' ? new URL('../../vendor/three/build/three.module.js', import.meta.url).href : name, context),
});
const { MINOTAUR, heatOf, layKilt } = await import('../../src/chars/skinned/minotaur.js');

const file = (path) => readFileSync(new URL(`../../assets/${path}`, import.meta.url));
const header = (path) => {
  const glb = file(path);
  return JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
};
const clips = JSON.parse(file('chars/minotaur.clips.json'));
const view = (more) => ({ alive: true, down: false, act: null, ward: null, ...more });
const act = (spell, more) => ({ kind: 'cast', spell, phase: 'tell', t0: 10, releaseAt: 10.3, ...more });

test('the file holds every clip that data/clips.js asks for, with its length and its layer', () => {
  for (const { name, dur, layer, loop } of data.clips.required.minotaur) {
    const clip = clips.clips[name];
    assert.ok(clip, `${name} is missing`);
    assert.equal(clip.layer, layer, name);
    assert.equal(Boolean(clip.loop), Boolean(loop), name);
    if (!['walk', 'run'].includes(name)) assert.ok(Math.abs(clip.dur - dur) < 0.051, `${name} lasts ${clip.dur}, not ${dur}`);
  }
});

test('all three levels share one skeleton, and every bone that is named exists', () => {
  const names = [0, 1, 2].map((n) => {
    const { nodes, skins } = header(`chars/minotaur.L${n}.glb`);
    return skins[0].joints.map((i) => nodes[i].name);
  });
  assert.deepEqual(names[1], names[0]);
  assert.deepEqual(names[2], names[0]);
  const { sockets, points, springs, thighs } = MINOTAUR;
  const used = [...Object.values(sockets), ...points, ...springs.flatMap((s) => s.bones.flat()), ...thighs.thighs.flat()];
  assert.deepEqual(used.filter((bone) => !names[0].includes(bone)), []);
  assert.ok(points.length <= 24);
});

test('embers rise with the tell, the chest burns in Kiln Roar and the horns in Horn Charge', () => {
  const rest = heatOf(view(), 10);
  assert.ok(rest.ember > 0 && rest.ember < 0.2);
  for (const spell of data.actors.minotaur.spells) {
    const early = heatOf(view({ act: act(spell) }), 10.05);
    const late = heatOf(view({ act: act(spell) }), 10.3);
    assert.ok(late.ember > early.ember && late.ember === 1, spell);
    assert.equal(late.furnace, spell === 'kiln_roar' ? 1 : 0, spell);
    assert.equal(late.horns, spell === 'horn_charge' ? 1 : 0, spell);
  }
  assert.ok(heatOf(view({ act: act('basic_minotaur', { kind: 'basic' }) }), 10.3).ember < 0.5);
  assert.ok(heatOf(view({ act: { kind: 'stagger', phase: 'run' } }), 10.3).ember < 0.2);
  assert.equal(heatOf(view({ down: true, act: act('kiln_roar') }), 10.3).ember, 0);
});

test('cloth of one who lies on the ground does not hang through it', () => {
  // A strip of three bones, 0.27 m each, hanging straight down from 0.2 m above the ground.
  const down = [1, 0, 0, 0];
  const pose = { p: Float32Array.from([0, 0.2, 0, 0.02, -0.07, 0, 0.04, -0.34, 0]), q: Float32Array.from([...down, ...down, ...down]) };
  layKilt([[0, 1, 2]], pose);
  for (const y of [pose.p[4], pose.p[7]]) assert.ok(y > 0.04, `a joint at ${y}`);
  for (const [a, b] of [[0, 3], [3, 6]]) {
    const length = Math.hypot(...[0, 1, 2].map((c) => pose.p[b + c] - pose.p[a + c]));
    assert.ok(Math.abs(length - 0.27) < 0.01, `a strip ${length} m long`);
  }
  assert.ok([...pose.p, ...pose.q].every(Number.isFinite));
});
