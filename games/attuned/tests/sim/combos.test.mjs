// The wolf's attunement pairs, the lines of DESIGN.md and what must never use up a prime.
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, game } from './helpers.mjs';

const ELEMENTS = data.actors.wolf.elements;
const pairReaction = (a, b) => Object.values(data.reactions).find((r) => !r.ordered &&
  [r.pair, ...(r.alt ?? [])].some(([x, y]) => (x === a && y === b) || (x === b && y === a))).id;

const AHEAD = {
  projectile: 8, cone: 4, orbit: 6, meteor: 8, chain: 8, ring: 4, orb: 7, lob: 8, line: 6, obelisk: 6, field: 8,
  beam: 8, 'dash.slide': 5, 'dash.flight': 6, 'dash.strike': 8, 'dash.leap': 6, 'dash.blink': 6,
};

const dummy = (g, x, z, kind = 'brute') => {
  const foe = g.foe(kind, x, z);
  g.dev('immortal', { actor: foe.id });
  return foe;
};

/** Casts the wolf's spell; lifts the finger for held ones and launches a standing obelisk. */
function throwSpell(g, wolf, spell, at) {
  g.cast(wolf, spell.slot, at);
  if (spell.kind === 'obelisk') {
    g.run(1);
    g.cast(wolf, spell.slot, at);
  }
  if (spell.input === 'hold') {
    g.run(1);
    g.castEnd(wolf, spell.slot);
  }
}

for (const from of ELEMENTS) {
  for (const to of ELEMENTS.filter((e) => e !== from)) {
    test(`${from} then ${to}: every new spell gives ${pairReaction(from, to)} on a clean target`, () => {
      for (const spell of Object.values(data.spells).filter((s) => s.owner === 'wolf' && s.element === to)) {
        const g = game();
        const wolf = g.at(g.actor('wolf'), 0, 0);
        g.element(from, wolf);
        const foe = dummy(g, 0, -AHEAD[spell.kind]);
        g.send({ type: 'shift', actor: wolf.id, element: to });
        g.run(0.3);
        g.clear();
        throwSpell(g, wolf, spell, foe);
        g.run(2.5);
        assert.equal(g.reactions(foe)[0], pairReaction(from, to), `${spell.id} gave ${g.reactions(foe)}`);
      }
    });
  }
}

/** Runs until `spell` of the wolf has hit something, and gives up after three seconds. */
function impact(g, spell) {
  for (let i = 0; i < 180 && !g.of('hit').some((e) => e.spell === spell); i++) g.step();
  assert.ok(g.of('hit').some((e) => e.spell === spell), `${spell} never hit`);
}

const SHIFT_AFTER = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3];
const CAST_AFTER = [0.25, 0.3, 0.35, 0.4, 0.45, 0.5];

/**
 * Plays a line at all 36 timings. `steps`: [spell id, where]; where is a point or a function of the
 * foes. Before a spell of another element the wolf shifts.
 */
function line(start, foesAt, steps, check) {
  for (const wait of SHIFT_AFTER) {
    for (const delay of CAST_AFTER) {
      const g = game();
      const wolf = g.at(g.actor('wolf'), 0, 0);
      g.element(start, wolf);
      const foes = foesAt.map(([x, z, kind]) => dummy(g, x, z, kind));
      let element = start;
      let last = null;
      g.clear();
      for (const [id, where] of steps) {
        const spell = data.spells[id];
        if (last) {
          impact(g, last);
          g.run(wait);
        }
        if (spell.element !== element) {
          element = spell.element;
          g.send({ type: 'shift', actor: wolf.id, element });
          g.run(delay);
        }
        const at = typeof where === 'function' ? where(foes, wolf) : where;
        g.cast(wolf, spell.slot, at);
        assert.equal(g.of('cast.refused').length, 0, `${id}: ${g.of('cast.refused')[0]?.reason}`);
        last = id;
      }
      g.run(2);
      check(g, foes, `shift ${wait} after, cast ${delay} after`, wait + delay);
    }
  }
}

const first = (foes) => foes[0];

test('Ice Lance, Comet, Arc: chill, thaw to soaked, fork', () => {
  line('frost', [[0, -8], [2, -10], [-2, -11]], [['ice_lance', first], ['comet', first], ['arc', first]], (g, [foe], when) => {
    const got = g.reactions(foe);
    assert.deepEqual(got.slice(0, 2), ['thaw', 'fork'], `${when}: ${got}`);
  });
});

const QUENCHED = [['comet', first], ['boulder', first], ['rime_fan', first], ['quakestep', first]];

test('Comet, Boulder, Rime Fan, Quakestep: burn, slag, quench, and a prompt leap shatters', () => {
  line('fire', [[0, -7]], QUENCHED, (g, [foe], when, waited) => {
    const got = g.reactions(foe);
    assert.deepEqual(got.slice(0, 2), ['slag', 'quench'], `${when}: ${got}`);
    if (waited < 0.69) assert.equal(got[2], 'shatter', `${when}: ${got}`);
  });
});

// The leap lands up to 103 ticks after the quench, so its Frozen has to last 1.75 s for all 36.
test('Comet, Boulder, Rime Fan, Quakestep: the leap shatters at every timing', () => {
  line('fire', [[0, -7]], QUENCHED, (g, [foe], when) => {
    assert.deepEqual(g.reactions(foe), ['slag', 'quench', 'shatter'], `${when}: ${g.reactions(foe)}`);
  });
});

test('Riftwalk behind a caster, Null Dart, Boltstep: hollow, blackout', () => {
  const behind = { x: 0, z: -9.5 };
  line('void', [[0, -8, 'hexer']], [['riftwalk', behind], ['null_dart', first], ['boltstep', first]], (g, [foe], when) => {
    assert.ok(g.of('status.add').some((e) => e.victim === foe.id && e.status === 'hollow'), when);
    assert.deepEqual(g.reactions(foe), ['blackout'], `${when}: ${g.reactions(foe)}`);
  });
});

test('Glissade through a pack, Phoenix Rush back over the ice, Boltstep home: chill all, soak all, fork all', () => {
  const pack = [[0, -4], [0.3, -5.5], [-0.3, -7]];
  const steps = [['glissade', { x: 0, z: -10 }], ['phoenix_rush', { x: 0, z: 0 }], ['boltstep', (foes) => foes[1]]];
  line('frost', pack, steps, (g, foes, when) => {
    for (const foe of foes) {
      assert.ok(g.of('status.add').some((e) => e.victim === foe.id && e.status === 'chill'), `${when}: chill`);
      assert.ok(g.reactions(foe).includes('thaw'), `${when}: ${g.reactions(foe)}`);
      assert.ok(g.reactions(foe).includes('fork'), `${when}: ${g.reactions(foe)}`);
    }
  });
});

test('Tidehook, Constrict, Ice Lance at ten offsets: held and soaked, flash frozen, the next squeeze shatters', () => {
  for (let offset = 0; offset < 10; offset++) {
    const g = game();
    const naga = g.at(g.actor('naga'), 0, 0);
    const wolf = g.at(g.actor('wolf'), 4, -1);
    const foe = dummy(g, 0, -9, 'reaver');
    g.clear();
    g.spell(naga, 'tidehook', foe);
    g.run(1);
    assert.ok(Math.hypot(foe.x, foe.z) < 4.5, `dragged to ${foe.z}`);
    g.spell(naga, 'constrict', foe);
    g.run(0.6 + offset * 0.055);
    assert.ok(g.status(foe, 'bound') && g.status(foe, 'soaked'), 'held and soaked');
    g.cast(wolf, 1, foe);
    g.run(1.5);
    const got = g.reactions(foe);
    assert.deepEqual(got.slice(0, 2), ['flash_freeze', 'shatter'], `offset ${offset}: ${got}`);
    const shatter = g.of('reaction').find((e) => e.id === 'shatter');
    assert.equal(g.of('hit').find((e) => e.cast === shatter.cast && e.tick === shatter.tick).spell, 'constrict');
  }
});

test('burning ground and basic attacks never use up a prime', () => {
  const g = game();
  const wolf = g.at(g.actor('wolf'), 0, 0);
  g.element('fire', wolf);
  g.spell(wolf, 'comet', { x: 0, z: -8 });
  g.run(1.5);
  assert.ok(g.s.zones.some((z) => z.kind === 'burning'));
  const foe = dummy(g, 0, -8);
  g.prime(foe, 'chill', 1, 8, wolf.id);
  g.clear();
  g.run(1.5);
  assert.ok(g.hits('comet', foe).length > 0, 'the ground burned it');
  assert.deepEqual(g.reactions(), []);
  assert.ok(g.status(foe, 'chill'));
  for (const element of ELEMENTS) {
    g.element(element, wolf);
    g.send({ type: 'aim', actor: wolf.id, x: foe.x, y: 1, z: foe.z, target: foe.id }, { type: 'basic', actor: wolf.id, on: true });
    g.run(1);
    g.send({ type: 'basic', actor: wolf.id, on: false });
  }
  for (const kind of ['minotaur', 'naga', 'heron']) {
    const ally = g.at(g.actor(kind), foe.x + 1.5, foe.z);
    g.send({ type: 'aim', actor: ally.id, x: foe.x, y: 1, z: foe.z, target: foe.id }, { type: 'basic', actor: ally.id, on: true });
    g.run(1);
    g.send({ type: 'basic', actor: ally.id, on: false });
  }
  assert.ok(g.of('hit').filter((e) => e.cls === 'basic').length >= 8);
  assert.deepEqual(g.reactions(), []);
});
