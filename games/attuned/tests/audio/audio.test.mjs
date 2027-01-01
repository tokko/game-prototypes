// Sound without a sound card: a stand-in AudioContext that refuses what a real one would refuse.
// What the recipes sound like, and that none is silent or clips, is checked by offline.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBus } from '../../src/core/events.js';
import { data } from '../../src/data/index.js';
import { cuesFor } from '../../src/audio/cues.js';
import { createAudio } from '../../src/audio/engine.js';
import { loopsFor } from '../../src/audio/loops.js';
import { createRig } from '../../src/audio/rig.js';
import { SOUNDS, SPELLS } from '../../src/audio/sounds.js';

const finite = (...values) => values.forEach((v) => assert.ok(Number.isFinite(v), `not a number: ${v}`));

function param(value = 0) {
  return {
    value,
    setValueAtTime(v, t) { finite(v, t); assert.ok(t >= 0); },
    linearRampToValueAtTime(v, t) { finite(v, t); },
    exponentialRampToValueAtTime(v, t) { finite(v, t); assert.ok(v > 0, `ramp to ${v}`); },
    setTargetAtTime(v, t, c) { finite(v, t, c); },
    cancelScheduledValues() {},
  };
}

function fakeContext() {
  const ctx = { sampleRate: 8000, currentTime: 0, state: 'running', destination: {}, sources: 0 };
  const node = (more) => ({ connect: (to) => { assert.ok(to, 'connected to nothing'); return to; }, ...more });
  const source = (more) => node({ start() { ctx.sources++; }, stop(t) { finite(t); }, ...more });
  Object.assign(ctx, {
    createGain: () => node({ gain: param(1) }),
    createOscillator: () => source({ frequency: param(440) }),
    createBufferSource: () => source({}),
    createBiquadFilter: () => node({ frequency: param(350), Q: param(1) }),
    createDynamicsCompressor: () => node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }),
    createWaveShaper: () => node({}),
    createConvolver: () => node({}),
    createDelay: () => node({ delayTime: param() }),
    createStereoPanner: () => node({ pan: param() }),
    createBuffer: (channels, length) => {
      const lists = Array.from({ length: channels }, () => new Float32Array(length));
      return { getChannelData: (c) => lists[c] };
    },
    resume: () => Promise.resolve(),
  });
  return ctx;
}

const party = ['wolf', 'minotaur', 'naga', 'heron'].map((kind, i) => ({
  id: i + 1, kind, side: 'party', x: i, z: 0, alive: true, down: false, coin: kind === 'heron' ? 'death' : null,
  ward: { v: 10, max: 40, committing: kind === 'wolf' }, act: null,
}));
const look = { data, actor: (id) => party.find((a) => a.id === id), controlled: 1 };

test('every sound builds its graph with valid numbers', () => {
  const rig = createRig(fakeContext(), { limit: 400 });
  const args = [
    { w: 0, side: 'life', pair: ['frost', 'impact'], element: 'void', steps: 1 },
    { w: 2, side: 'death', pair: ['tide', 'lifedeath'], element: 'fire', steps: 5, heavy: true, perfect: true, plate: 6,
      elements: ['storm', 'stone'], kind: 'naga', n: 3 },
  ];
  for (const [name, sound] of Object.entries(SOUNDS)) {
    for (const p of args) {
      const v = rig.voice();
      sound.play(v, p);
      assert.ok(v.end > v.t, `${name} makes nothing`);
    }
  }
});

test('the five shifts, each companion and each of their spells have sounds of their own', () => {
  for (const element of data.actors.wolf.elements) assert.ok(SOUNDS[`shift:${element}`], element);
  for (const kind of ['minotaur', 'naga', 'heron']) {
    assert.ok(SOUNDS[`mark:${kind}`], kind);
    for (const id of data.actors[kind].spells) {
      if (id === 'bulwark' || id === 'pour') continue;
      assert.ok(SPELLS[id], id);
    }
  }
});

test('every cast, release and arrival of every spell asks for a sound that exists', () => {
  for (const spell of Object.values(data.spells)) {
    const actor = party.find((a) => a.kind === spell.owner);
    const element = spell.element ?? (spell.side === 'ashen' ? null : 'storm');
    const event = { actor: actor?.id ?? 9, spell: spell.id, element, x: 0, z: 0 };
    for (const type of ['cast.start', 'cast.release', 'spell.arrive']) {
      for (const cue of cuesFor({ ...event, type, part: 'impact' }, look)) {
        assert.ok(SOUNDS[cue.sound], `${spell.id} ${type}: ${cue.sound}`);
      }
    }
  }
});

test('the other events ask for sounds that exist', () => {
  const base = { actor: 2, victim: 2, holder: 3, src: 1, x: 0, z: 0, time: 1, strikeAt: 1.12, amount: 12, to: 'frost' };
  const events = [
    ['hit', { element: 'stone', cls: 'spell' }], ['hit', { element: 'fire', cls: 'tick' }], ['heal'], ['shift.start'],
    ['shift.ready', { actor: 1 }], ['coin.turn', { side: 'life' }], ['ward.full'], ['ward.stop', { actor: 1 }], ['ward.hit'],
    ['ward.break'], ['ward.unlock'], ['bulwark.raise'], ['bulwark.absorb', { plate: 2 }], ['bulwark.end'],
    ['reaction', { id: 'shatter' }], ['cadence.step', { steps: 3 }], ['down'], ['rise'], ['revive'], ['death', { way: 'wither' }],
    ['hold.strike'], ['hold.squeeze', { n: 2 }], ['hold.release'], ['mote', { to: { x: 1, z: 1 } }], ['stagger'], ['knockdown'],
    ['ritual.plant'], ['ritual.ready'], ['ritual.sigil', { element: 'frost' }], ['ritual.crack'], ['ritual.form'],
    ['ritual.breath'], ['ritual.strike', { cataclysm: 'long_winter', index: 0 }], ['ritual.done'], ['ritual.broken'],
    ['anchor.break'], ['encounter.start'], ['encounter.clear'], ['waystone'], ['quest.step'], ['bark'], ['control'],
    ['order.add'], ['pause'], ['resume'], ['cast.refused', { actor: 1 }], ['footstep'], ['zone.electrify'],
  ];
  for (const [type, more] of events) {
    const cues = cuesFor({ ...base, ...more, type }, look);
    assert.ok(cues.length, type);
    for (const cue of cues) assert.ok(SOUNDS[cue.sound], `${type}: ${cue.sound}`);
  }
});

test('silent until started; then events play, loops follow the snapshot and mute is kept', () => {
  const bus = createBus();
  const ctx = fakeContext();
  const audio = createAudio({ data, bus, createContext: () => ctx });
  const snapshot = { actors: party, rituals: [], paused: false, controlled: 1, mode: 'roam', time: 0 };
  bus.emit({ type: 'ward.break', actor: 1, x: 0, z: 0 });
  audio.update(snapshot, null, 0.016);
  assert.equal(audio.stats().played, 0);

  audio.start();
  audio.update(snapshot, null, 0.016);
  const before = ctx.sources;
  bus.emit({ type: 'ward.break', actor: 1, x: 0, z: 0 });
  assert.ok(ctx.sources > before);
  assert.equal(audio.stats().played, 1);
  assert.ok(loopsFor(snapshot, { spells: data.spells, controlled: 1 }).has('ward:1'));
  assert.equal(loopsFor({ ...snapshot, paused: true }, { spells: data.spells, controlled: 1 }).size, 0);

  bus.emit({ type: 'ui:settings', volume: 0.5, muted: true });
  assert.equal(audio.stats().volume, 0);
  bus.emit({ type: 'ui:settings', volume: 0.5, muted: false });
  assert.equal(audio.stats().volume, 0.5);
});

test('the voice limit drops the less important sound', () => {
  const rig = createRig(fakeContext(), { limit: 2 });
  for (const priority of [3, 3]) SOUNDS['ui:press'].play(rig.voice({ priority }), {});
  assert.equal(rig.voice({ priority: 1 }), null);
  SOUNDS['ui:press'].play(rig.voice({ priority: 5 }), {});
  assert.equal(rig.voices(), 2);
});

test('the real fight: every party spell and the scripted battles sound, and nothing throws', async () => {
  const [{ createSim }, { createWorldQuery }, { LAYOUTS }, { sceneFor }, { cmd }] = await Promise.all([
    import('../../src/sim/index.js'), import('../../src/world/query.js'), import('../../src/world/layout/index.js'),
    import('../../src/dev/scenes.js'), import('../../src/core/commands.js'),
  ]);
  const heard = new Set();
  const party = ['minotaur', 'naga', 'heron'].flatMap((kind) => data.actors[kind].spells);
  for (const name of ['bench', ...party.map((id) => `spell:${id}`), 'spell:eclipse', 'spell:comet']) {
    const sim = createSim({ seed: 1, world: createWorldQuery(LAYOUTS), data, dev: true });
    const bus = createBus();
    const ctx = fakeContext();
    const audio = createAudio({ data, bus, createContext: () => ctx });
    audio.start();
    const play = (commands) => {
      sim.step(commands.filter((c) => !(c.type === 'dev' && (c.op === 'view' || c.op === 'play'))));
      audio.update(sim.snapshot, null, 1 / 60);
      for (const event of sim.drainEvents()) bus.emit(event);
      ctx.currentTime += 1 / 60;
    };
    const scene = sceneFor(name);
    play([cmd.restart()]);
    for (let i = 0, tick = 0; i < scene.tick + 400; i++, tick++) {
      play(scene.steps.filter(([at]) => at === tick).flatMap(([, run]) => run(sim.snapshot)));
      if (scene.loop && tick >= scene.loop) tick = 0;
    }
    assert.ok(audio.stats().played > 0, `${name} is silent`);
    heard.add(name);
  }
  assert.equal(heard.size, party.length + 3);
});
