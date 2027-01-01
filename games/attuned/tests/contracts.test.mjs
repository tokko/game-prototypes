// The contract as code: commands, events, core helpers, and the stubs others build against.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT } from '../src/core/constants.js';
import { createClock } from '../src/core/clock.js';
import { cmd, validateCommand } from '../src/core/commands.js';
import { createBus, EVENT_FIELDS, validateEvent } from '../src/core/events.js';
import { makeRng } from '../src/core/rng.js';
import { contains } from '../src/core/shapes.js';
import { data } from '../src/data/index.js';
import { sceneFor } from '../src/dev/scenes.js';
import { createSim } from '../src/stubs/sim/index.js';
import { createWorldQuery, LAYOUTS } from '../src/stubs/world.js';

const newSim = (seed = 1) => createSim({ seed, world: createWorldQuery(LAYOUTS), data, dev: true });
const castable = Object.values(data.spells)
  .filter((s) => data.actors[s.owner].side === 'party' && s.kind !== 'basic');

/** Plays a dev scene the way dev.js does and returns every event, checked against the table. */
function play(name, after = 240, options, onTick) {
  const sim = newSim();
  const scene = sceneFor(name, options);
  const events = [];
  const step = (commands) => {
    for (const c of commands) assert.equal(validateCommand(c), null, `${name}: ${JSON.stringify(c)}`);
    // `view` and `play` are for the presentation only.
    sim.step(commands.filter((c) => !(c.type === 'dev' && (c.op === 'view' || c.op === 'play'))));
    for (const event of sim.drainEvents()) {
      assert.equal(validateEvent(event), null, `${name}: ${event.type}`);
      events.push(event);
    }
  };
  step([cmd.restart()]);
  for (let i = 0, tick = 0; i <= scene.tick + after; i++) {
    step(scene.steps.filter(([at]) => at === tick).flatMap(([, run]) => run(sim.snapshot)));
    onTick?.(sim);
    tick++;
    if (scene.loop && tick >= scene.loop) tick = 1;
  }
  return { sim, events };
}

test('commands: creators make valid commands, wrong ones are named', () => {
  assert.equal(validateCommand(cmd.cast({ slot: 1, x: 0, z: 0 })), null);
  assert.equal(validateCommand(cmd.stance()), null);
  assert.match(validateCommand(cmd.cast({ slot: 5, x: 0, z: 0 })), /slot/);
  assert.match(validateCommand(cmd.move({ x: 2, z: 0 })), /move/);
  assert.match(validateCommand({ type: 'fly' }), /unknown/);
});

test('events: unknown types and missing fields are named', () => {
  assert.match(validateEvent({ type: 'nothing', tick: 0, time: 0 }), /nothing/);
  assert.match(validateEvent({ type: 'hit', tick: 0, time: 0 }), /hit/);
  const bus = createBus();
  const seen = [];
  bus.on('pause', (e) => seen.push(e.type));
  bus.emit({ type: 'pause', tick: 1, time: DT });
  assert.deepEqual(seen, ['pause']);
});

test('rng, shapes and clock behave the same every time', () => {
  const a = makeRng(7);
  const b = makeRng(7);
  assert.deepEqual([a.next(), a.int(1, 9), a.fork('x').next()], [b.next(), b.int(1, 9), b.fork('x').next()]);
  assert.ok(contains({ type: 'sector', x: 0, z: 0, r: 5, yaw: 0, half: 0.5 }, 0, 4));
  assert.ok(!contains({ type: 'sector', x: 0, z: 0, r: 5, yaw: 0, half: 0.5 }, 4, 0));

  const clock = createClock();
  assert.equal(clock.advance(DT * 2.5), 2);
  assert.ok(Math.abs(clock.alpha - 0.5) < 1e-6);
  clock.pause(true);
  assert.equal(clock.advance(1), 0);
  assert.equal(createClock({ manual: true }).advance(1), 0);
});

test('every spell scene emits a whole cast, for all 35 party spells', () => {
  assert.equal(castable.length, 35);
  for (const spell of castable) {
    const { events, sim } = play(`spell:${spell.id}`, 600);
    const caster = sim.snapshot.actors.find((a) => a.kind === spell.owner);
    const own = events.filter((e) => e.actor === caster.id && e.spell === spell.id);
    const at = (type) => own.findIndex((e) => e.type === type);
    assert.ok(at('cast.start') >= 0, `${spell.id}: no cast.start`);
    assert.ok(at('cast.release') > at('cast.start'), `${spell.id}: no cast.release`);
    assert.equal(at('cast.refused'), -1, `${spell.id}: refused`);
    // Riptide and other held spells end when the key is let go, which a scene never does.
    if (spell.input !== 'hold') assert.ok(at('cast.end') > at('cast.release'), `${spell.id}: no cast.end`);
  }
});

test('every reaction and cataclysm scene shows what it names', () => {
  for (const id of Object.keys(data.reactions)) {
    if (id === 'quench') continue;
    const { events } = play(`react:${id}`, 60);
    assert.ok(events.some((e) => e.type === 'reaction' && e.id === id), `react:${id}`);
  }
  for (const id of Object.keys(data.cataclysms)) {
    const { events } = play(`cata:${id}:field`, 300);
    assert.ok(events.some((e) => e.type === 'ritual.strike' && e.cataclysm === id), `cata:${id}`);
  }
});

test('every other scene runs', () => {
  const names = [
    ...Array.from({ length: 10 }, (_, i) => `target-${String(i + 1).padStart(2, '0')}`),
    ...data.actors.wolf.elements.flatMap((e) => [`coat:${e}`, `shift:fire:${e}`]),
    ...Object.keys(data.world.regions).map((id) => `region:${id}`),
    ...Object.keys(data.clips.required).map((kind) => `avatar:${kind}:idle`),
    'constrict:brute',
  ];
  for (const name of names) play(name, 30);
  for (const tier of ['high', 'medium', 'low']) play('bench', 1200, { tier });
});

test('each element has a ward scene in which a party ward of that element is up', () => {
  for (const element of Object.keys(data.elements)) {
    const { sim } = play(`ward:${element}`, 0);
    const up = sim.snapshot.actors.filter((a) => a.side === 'party' && a.ward.committing);
    assert.deepEqual(up.map((a) => a.ward.element), [element]);
  }
});

test('a scene name with a wrong part is refused', () => {
  const wrong = [
    'spell:nothing', 'spell:comet:x', 'avatar:wolf:typo', 'coat:tide', 'shift:fire:tide', 'cata:sunfall:badform',
    'ward:nothing', 'region:nowhere',
  ];
  for (const name of wrong) assert.throws(() => sceneFor(name), /unknown scene/, name);
});

test('the ritual fake emits every ritual event', () => {
  const sim = newSim();
  const seen = new Set();
  const step = (commands = [], ticks = 1) => {
    for (let i = 0; i < ticks; i++) {
      sim.step(i ? [] : commands);
      for (const event of sim.drainEvents()) {
        assert.equal(validateEvent(event), null, event.type);
        if (event.type.startsWith('ritual.')) seen.add(event.type);
      }
    }
  };
  const wolf = () => sim.snapshot.actors[0];
  const ritual = (args) => cmd.dev({ op: 'ritual', args: { actor: wolf().id, ...args } });
  step([cmd.dev({ op: 'ai', args: { on: false } })]);
  step([ritual({ cataclysm: 'sunfall', form: 'field', n: 3, crack: true })], 900);
  step([cmd.dev({ op: 'cooldowns', args: { off: true } })]);
  step([ritual({ cataclysm: 'sunfall', form: 'field', n: 3, end: 'broken' })], 600);
  const expected = Object.keys(EVENT_FIELDS).filter((type) => type.startsWith('ritual.'));
  assert.ok(expected.length >= 10);
  assert.deepEqual(expected.filter((type) => !seen.has(type)), []);
});

/** A sim with the companions idle, stepped by hand. */
function idle() {
  const sim = newSim();
  const events = [];
  const step = (commands = [], ticks = 1) => {
    for (let i = 0; i < ticks; i++) {
      sim.step(i ? [] : commands);
      events.push(...sim.drainEvents());
    }
  };
  step([cmd.dev({ op: 'ai', args: { on: false } })]);
  const who = (kind) => sim.snapshot.actors.find((a) => a.kind === kind);
  return { sim, events, step, who };
}

test('a loop of several hundred points releases as it previewed', () => {
  const { sim, step, who } = idle();
  const wolf = who('wolf');
  const sigils = Array.from({ length: 5 }, () => ({ type: 'strike', element: 'fire' }));
  step([cmd.dev({ op: 'ritual', args: { actor: wolf.id, sigils, from: 'drawing', draw: false } })]);
  const points = [];
  for (let i = 0; i <= 440; i++) {
    const a = (i / 440) * Math.PI * 2;
    points.push(wolf.x + Math.sin(a) * 7, wolf.z + 12 + Math.cos(a) * 7);
  }
  const [ritual] = sim.snapshot.rituals;
  const seen = sim.readStroke(points, points.length / 2, ritual.id);
  step([cmd.stroke({ actor: wolf.id, phase: 'start', points: points.slice(0, 200) })]);
  step([cmd.stroke({ actor: wolf.id, phase: 'end', points: points.slice(200) })]);
  assert.equal(seen.form, 'field');
  assert.equal(ritual.form, seen.form);
  assert.equal(ritual.lineCount, 441);
  assert.equal(ritual.ink.used, seen.ink.used);
  assert.deepEqual(ritual.footprint.points, seen.footprint.points);
});

test('a knocked out sigil takes its ink and its element with it', () => {
  const { sim, step, who } = idle();
  const { id: actor, x, z } = who('wolf');
  const sigils = [{ type: 'strike', element: 'frost' }, { type: 'strike', element: 'storm' }];
  step([
    cmd.dev({ op: 'ritual', args: { actor, sigils, from: 'drawing', draw: false, crack: true } }),
    cmd.stroke({ actor, phase: 'start', points: [x, z, x, z + 20] }),
  ]);
  const [ritual] = sim.snapshot.rituals;
  assert.equal(ritual.ink.used, 20);
  step();
  assert.deepEqual(ritual.counts, { frost: 1 });
  assert.deepEqual([ritual.cataclysm, ritual.undertone], ['long_winter', null]);
  assert.deepEqual([ritual.ink.used, ritual.ink.max], [10, 10]);
  assert.ok(Math.abs(ritual.line.at(-1) - (z + 10)) < 1e-3);
});

test('a planted caster stays put and casts nothing until the strike is over', () => {
  const { events, step, who } = idle();
  const wolf = who('wolf');
  assert.equal(wolf.ritual, 0);
  step([cmd.stance()], 90);
  const spot = [wolf.x, wolf.z];
  step([cmd.move({ x: 0, z: -1 })], 60);
  step([cmd.cast({ slot: 1, x: wolf.x, z: wolf.z - 10 })]);
  assert.deepEqual([wolf.x, wolf.z], spot);
  assert.ok(events.some((e) => e.type === 'cast.refused' && e.reason === 'busy'));
  assert.ok(!events.some((e) => e.type === 'cast.start'));
  step([cmd.move({ x: 0, z: 0 }), cmd.dev({ op: 'ritual', args: { actor: wolf.id, n: 4, from: 'striking' } })], 60);
  assert.ok(events.some((e) => e.type === 'ritual.done'));
  assert.equal(wolf.ritual, 0);
  step([cmd.move({ x: 0, z: -1 })], 30);
  assert.ok(spot[1] - wolf.z > 1);
});

test('inside her circle the heron turns her coin wherever she aims', () => {
  const { events, step, who } = idle();
  const heron = who('heron');
  step([cmd.select({ actor: heron.id })]);
  step([cmd.stance()], 90);
  const coin = heron.coin;
  step([cmd.cast({ slot: 'sig', x: heron.x, z: heron.z - 12 })]);
  assert.notEqual(heron.coin, coin);
  assert.ok(events.some((e) => e.type === 'coin.turn'));
});

test('a reaction hint takes the Afterglow unless told otherwise', () => {
  const { sim, step, who } = idle();
  step([cmd.dev({ op: 'set', args: { actor: who('wolf').id, afterglow: 'fire' } })]);
  const reaver = who('reaver').id;
  assert.equal(sim.predictReaction(reaver, 'frost', []), 'thaw');
  assert.equal(sim.predictReaction(reaver, 'frost', [], null), null);
});

test('the same seed and the same commands give the same hash', () => {
  const run = () => {
    const sim = newSim(99);
    const wolf = sim.snapshot.actors[0];
    for (let tick = 0; tick < 1200; tick++) {
      sim.step(tick % 90 === 0 ? [cmd.cast({ actor: wolf.id, slot: (tick / 90) % 4 + 1, x: -80, z: 100 })]
        : tick % 90 === 45 ? [cmd.move({ x: 0, z: -1 })] : []);
      sim.drainEvents();
    }
    return sim.hash();
  };
  assert.equal(run(), run());
});

test('the stub simulation moves all four companions', () => {
  const sim = newSim();
  const before = sim.snapshot.actors.slice(0, 4).map((a) => [a.x, a.z]);
  for (let tick = 0; tick < 120; tick++) sim.step([cmd.move({ x: 1, z: 0 })]);
  sim.snapshot.actors.slice(0, 4).forEach((a, i) => {
    assert.ok(Math.hypot(a.x - before[i][0], a.z - before[i][1]) > 3, `${a.kind} did not move`);
    assert.equal(a.y, 0);
  });
});

test('both bench loops cast everything and the ritual strikes, on every tier', () => {
  for (const tier of ['high', 'medium', 'low']) {
    const { loop, tick } = sceneFor('bench', { tier });
    const { events } = play('bench', 2 * loop - tick, { tier });
    const failed = events.filter((e) => ['cast.refused', 'ritual.broken', 'down'].includes(e.type));
    assert.deepEqual(failed.map((e) => `${e.type} ${e.spell ?? ''} ${e.reason ?? ''} at ${e.time.toFixed(1)} s`), [], tier);
    const strikes = events.filter((e) => e.type === 'ritual.strike').map((e) => e.time);
    const seconds = loop * DT;
    assert.ok(strikes.some((t) => t < seconds) && strikes.some((t) => t > seconds), `${tier}: strikes at ${strikes}`);
  }
});

test('no dev ritual draws a longer line than its ink, and the bench Field is 20 m across', () => {
  let widest = 0;
  const check = (sim) => {
    for (const r of sim.snapshot.rituals) {
      assert.ok(r.ink.used <= r.ink.max, `${r.ink.used} of ${r.ink.max}`);
      if (!r.line || !r.lineCount) continue;
      const xs = Array.from(r.line.subarray(0, r.lineCount * 2)).filter((_, i) => i % 2 === 0);
      widest = Math.max(widest, Math.max(...xs) - Math.min(...xs));
    }
  };
  for (const id of Object.keys(data.cataclysms)) {
    for (const form of ['field', 'vortex', 'rift', 'wave', 'chain', 'pillar']) play(`cata:${id}:${form}`, 0, {}, check);
  }
  for (const n of ['06', '07', '08']) play(`target-${n}`, 0, {}, check);
  widest = 0;
  play('bench', 0, { tier: 'high' }, check);
  assert.ok(Math.abs(widest - 20) < 0.1, `${widest} m`);
});

test('a restart takes the colliders of solids out of the world', () => {
  const world = createWorldQuery(LAYOUTS);
  const sim = createSim({ seed: 1, world, data, dev: true });
  const scene = sceneFor('spell:obelisk');
  sim.step([cmd.restart()]);
  for (let tick = 0; tick < 120; tick++) {
    sim.step(scene.steps.filter(([at]) => at === tick).flatMap(([, run]) => run(sim.snapshot))
      .filter((c) => !(c.type === 'dev' && c.op === 'view')));
  }
  const [solid] = sim.snapshot.solids;
  assert.ok(solid, 'no obelisk stands');
  const before = world.colliders().length;
  const count = sim.snapshot.solids.length;
  sim.step([cmd.restart()]);
  assert.equal(world.colliders().length, before - count);
});
