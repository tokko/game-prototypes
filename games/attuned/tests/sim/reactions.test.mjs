// The reactions, each with its prime and hit in both orders, and what each does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, game, near } from './helpers.mjs';

const WITH = {
  frost: 'ice_lance', fire: 'cinder_trio', storm: 'arc', stone: 'spine_ridge', void: 'null_dart', tide: 'tidehook',
  lifedeath: 'pinions', impact: 'thunderclap',
};
const PRIMED = { frost: 'chill', fire: 'burn', storm: 'charge', stone: 'cracked', void: 'hollow', tide: 'soaked', lifedeath: 'wither' };

/** A tough dummy five metres ahead of the spell's owner, primed, then hit. */
function meet(status, spellId, { stacks = 1, setup } = {}) {
  const g = game();
  const spell = data.spells[spellId];
  const caster = g.at(g.actor(spell.owner), 0, 0);
  const foe = g.foe('brute', 0, -5);
  g.dev('immortal', { actor: foe.id });
  setup?.(g, foe, caster);
  if (status) g.prime(foe, status, stacks, 10, caster.id);
  g.clear();
  g.spell(caster, spellId, foe);
  g.run(1.2);
  return { g, foe, caster };
}

const table = [];
for (const def of Object.values(data.reactions)) {
  if (def.ordered) continue;
  const [a, b] = def.pair;
  if (b === 'impact') {
    table.push([def.id, PRIMED[a], WITH.impact]);
    for (const [c, d] of def.alt ?? []) table.push([def.id, PRIMED[d], WITH[c]]);
  } else {
    table.push([def.id, PRIMED[a], WITH[b]], [def.id, PRIMED[b], WITH[a]]);
  }
}

for (const [id, status, spell] of table) {
  test(`${id}: ${status} met by ${spell}`, () => {
    const { g, foe } = meet(status, spell);
    assert.equal(g.reactions(foe)[0], id, JSON.stringify(g.reactions(foe)));
  });
}

test('a frozen victim shatters on stone and on impact for three times the damage', () => {
  for (const spell of ['spine_ridge', 'thunderclap', 'boulder']) {
    const { g, foe } = meet('frozen', spell);
    assert.equal(g.reactions(foe)[0], 'shatter');
    near(g.hits(spell, foe)[0].damage, data.spells[spell].damage * 3, 0.01, spell);
    assert.ok(!g.status(foe, 'frozen'));
  }
});

test('quench: a slagged victim hit by frost freezes; the other order does not', () => {
  const { g, foe } = meet('slagged', 'ice_lance');
  assert.equal(g.reactions(foe)[0], 'quench');
  assert.ok(g.status(foe, 'frozen') && !g.status(foe, 'slagged'));
  const other = meet('chill', 'spine_ridge');
  assert.ok(!other.g.reactions(other.foe).includes('quench'));
});

/** Dummies around the first one, to see what spreads. */
const crowd = (spots) => (g) => {
  g.others = spots.map(([x, z]) => {
    const foe = g.foe('brute', x, z);
    g.dev('immortal', { actor: foe.id });
    return foe;
  });
};
const of = (g, type, id) => g.of(type).filter((e) => e.victim === id || e.id === id);
const hexer = (g) => {
  const foe = g.foe('hexer', 0, -5, { element: 'frost' });
  g.dev('immortal', { actor: foe.id });
  g.set(foe, { ward: 40 });
  return foe;
};

test('shatter bursts onto neighbours and chills them', () => {
  const { g } = meet('frozen', 'thunderclap', { setup: crowd([[2.5, -7]]) });
  const [next] = g.others;
  assert.ok(g.hits('thunderclap', next).some((e) => e.damage === 8 || e.damage > 0));
  assert.ok(g.status(next, 'chill') || g.status(next, 'charge'));
});

test('thaw leaves steam, blinds and soaks', () => {
  const { g, foe } = meet('chill', 'cinder_trio');
  assert.ok(g.of('zone.start').some((e) => e.kind === 'steam'));
  assert.ok(g.status(foe, 'blinded') && g.status(foe, 'soaked'));
});

test('superconduct passes an Ashen ward and strips it by its own damage', () => {
  const g = game();
  const wolf = g.at(g.actor('wolf'), 0, 0);
  const foe = hexer(g);
  g.prime(foe, 'chill', 1, 10, wolf.id);
  g.spell(wolf, 'arc', foe);
  g.run(0.4);
  assert.equal(g.reactions(foe)[0], 'superconduct');
  near(foe.hpMax - foe.hp, data.spells.arc.damage * 1.25, 0.5);
  near(foe.ward.v, 40 - data.spells.arc.damage * 1.25, 0.5);
});

test('stasis holds back what comes and gives it back a third larger', () => {
  const g = game();
  const wolf = g.at(g.actor('wolf'), 0, 0);
  const foe = g.foe('brute', 0, -5);
  g.prime(foe, 'chill', 1, 10, wolf.id);
  g.spell(wolf, 'null_dart', foe);
  g.run(0.6);
  assert.ok(g.status(foe, 'stasis'));
  const hp = foe.hp;
  g.spell(wolf, 'ice_lance', foe);
  g.run(0.4);
  assert.equal(foe.hp, hp);
  g.run(1.5);
  near(hp - foe.hp, data.spells.ice_lance.damage * 1.3, 0.5);
});

test('flashover spreads the fire along the chain and bursts', () => {
  const { g } = meet('burn', 'arc', { setup: crowd([[3, -6], [6, -7]]) });
  for (const other of g.others) assert.ok(of(g, 'status.add', other.id).some((e) => e.status === 'burn'), 'burn spread');
});

test('slag slags', () => {
  const { g, foe } = meet('burn', 'spine_ridge');
  assert.ok(g.status(foe, 'slagged'));
});

test('backdraft takes the burn left in one blow and pulls neighbours in', () => {
  const { g, foe } = meet('burn', 'null_dart', { setup: crowd([[4, -5]]) });
  assert.ok(g.hits('null_dart', foe)[0].damage > data.spells.null_dart.damage + 10);
  assert.ok(g.others[0].x < 3, `pulled to ${g.others[0].x}`);
});

test('magnetise pulls the neighbours in and hurts them', () => {
  const { g, foe } = meet('charge', 'spine_ridge', { setup: crowd([[5, -5]]) });
  assert.ok(g.status(foe, 'magnetised'));
  assert.ok(g.others[0].x < 2.5 && g.others[0].hp < g.others[0].hpMax);
});

test('blackout takes the whole Ashen ward, turns it on its owner and silences', () => {
  const g = game();
  const wolf = g.at(g.actor('wolf'), 0, 0);
  const foe = hexer(g);
  g.prime(foe, 'charge', 1, 10, wolf.id);
  g.clear();
  g.spell(wolf, 'null_dart', foe);
  g.run(0.6);
  assert.equal(g.reactions(foe)[0], 'blackout');
  assert.ok(foe.hp < foe.hpMax - 30, `${foe.hp}`);
  assert.equal(foe.ward.v, 0);
  assert.ok(g.status(foe, 'silenced'));
  assert.ok(g.of('ward.break').some((e) => e.actor === foe.id));
});

test('deadfall drops the victim for 35 and knocks down those around', () => {
  const { g, foe } = meet('cracked', 'null_dart', { setup: crowd([[3, -6]]) });
  assert.ok(foe.hpMax - foe.hp >= 45, `${foe.hpMax - foe.hp}`);
  assert.ok(of(g, 'status.add', g.others[0].id).some((e) => e.status === 'knockdown'));
});

test('fork jumps through the soaked and uses them up', () => {
  const { g } = meet('soaked', 'arc', {
    setup: (game_, f, caster) => {
      crowd([[5, -5], [9, -5]])(game_);
      for (const other of game_.others) game_.prime(other, 'soaked', 1, 10, caster.id);
    },
  });
  for (const other of g.others) {
    assert.ok(g.reactions(other).includes('fork'), 'forked');
    assert.ok(!g.status(other, 'soaked'));
    assert.ok(other.hp < other.hpMax);
  }
});

test('flash freeze, mire and scald', () => {
  assert.ok(meet('soaked', 'ice_lance').g.of('status.add').some((e) => e.status === 'frozen'));
  assert.ok(meet('soaked', 'spine_ridge').g.of('zone.start').some((e) => e.kind === 'mire'));
  const { g, foe } = meet('soaked', 'cinder_trio', { setup: crowd([[2, -6]]) });
  assert.ok(!g.status(foe, 'soaked'));
  assert.ok(g.others[0].hp < g.others[0].hpMax && g.status(g.others[0], 'blinded'));
});

test('undertow drags the soaked in and leaves the dry', () => {
  const { g } = meet('soaked', 'null_dart', {
    setup: (game_, f, caster) => {
      crowd([[6, -5], [-6, -5]])(game_);
      game_.prime(game_.others[0], 'soaked', 1, 10, caster.id);
    },
  });
  const [wet, dry] = g.others;
  assert.ok(wet.x < 3, `${wet.x}`);
  near(dry.x, -6, 0.05);
});

test('floodplain withers enemies, mends allies and grows reeds', () => {
  const g = game();
  const heron = g.at(g.actor('heron'), 0, 0);
  const borran = g.at(g.actor('minotaur'), 2, -5);
  const foe = g.foe('brute', 0, -5);
  const other = g.foe('brute', -3, -5);
  g.prime(foe, 'soaked', 1, 10, heron.id);
  g.clear();
  g.spell(heron, 'pinions', foe);
  g.run(1);
  assert.equal(g.reactions(foe)[0], 'floodplain');
  assert.ok(g.status(other, 'wither'));
  assert.ok(g.status(borran, 'mend'));
  assert.ok(g.of('zone.start').some((e) => e.kind === 'reedbed'));
});

test('pyre burns by the stack and feeds the party when the victim dies of it', () => {
  const { g, foe } = meet('wither', 'cinder_trio', { stacks: 4 });
  near(g.hits('cinder_trio', foe)[0].damage, 8 + 6 * 4, 0.01);
  const w = game();
  const wolf = w.at(w.actor('wolf'), 0, 0);
  w.set(wolf, { hp: 20 });
  const frail = w.foe('brute', 0, -5, { hp: 20 });
  w.prime(frail, 'wither', 4, 10, wolf.id);
  w.spell(wolf, 'cinder_trio', frail);
  w.run(1);
  assert.ok(!frail.alive);
  assert.ok(wolf.hp >= 32 - 0.01, `${wolf.hp}`);
});

test('galvanise spreads the wither along the chain', () => {
  const { g } = meet('wither', 'arc', { stacks: 3, setup: crowd([[3, -6]]) });
  assert.ok((g.status(g.others[0], 'wither')?.stacks ?? 0) >= 3);
});

test('winterkill keeps the wither under the cold, never twice, and a shatter throws it around', () => {
  const { g, foe } = meet('wither', 'ice_lance', { stacks: 2, setup: crowd([[3, -5]]) });
  assert.ok(g.status(foe, 'wither') && g.status(foe, 'chill'));
  assert.ok(!g.status(g.others[0], 'wither'));
  g.clear();
  g.spell(g.actor('wolf'), 'ice_lance', foe);
  g.run(1);
  assert.ok(!g.reactions(foe).includes('winterkill'));
  g.spell(g.actor('wolf'), 'rime_fan', foe);
  g.run(0.5);
  assert.ok(g.status(foe, 'frozen'));
  g.spell(g.actor('wolf'), 'boulder', foe);
  g.run(1);
  assert.ok(g.reactions(foe).includes('shatter'));
  assert.ok(g.status(g.others[0], 'wither').stacks >= 2);
  assert.ok(!g.status(foe, 'wither'));
});

test('open wound doubles the wither, once in three seconds', () => {
  const { g, foe } = meet('wither', 'thunderclap', { stacks: 3 });
  assert.equal(g.status(foe, 'wither').stacks, 6);
  g.clear();
  g.spell(g.actor('wolf'), 'thunderclap', foe);
  g.run(0.6);
  assert.ok(!g.reactions(foe).includes('open_wound'));
});

test('reap eats the wither and heals the party three a stack', () => {
  const { g, foe } = meet('wither', 'null_dart', { stacks: 5, setup: (game_, f, caster) => game_.set(caster, { hp: 30 }) });
  assert.ok(!g.status(foe, 'wither'));
  assert.ok(g.actor('wolf').hp >= 45 - 0.01);
});

test('Wither, Rime Fan, Ice Lance freezes and keeps the Wither; Boulder shatters and sprays the stacks', () => {
  const { g, foe } = meet(null, 'rime_fan', { setup: (game_, f, caster) => {
    game_.foe('brute', 3, -5);
    game_.prime(f, 'wither', 3, 10, caster.id);
  } });
  const other = g.s.actors.find((a) => a.side === 'ashen' && a.id !== foe.id);
  g.spell(g.actor('wolf'), 'ice_lance', foe);
  g.run(0.6);
  assert.ok(g.status(foe, 'frozen'), 'frozen');
  assert.equal(g.status(foe, 'wither')?.stacks, 3, 'with the wither held');
  g.spell(g.actor('wolf'), 'boulder', foe);
  g.run(1.2);
  assert.ok(g.reactions(foe).includes('shatter'));
  assert.equal(g.status(other, 'wither')?.stacks, 3, 'sprayed');
  assert.ok(!g.status(foe, 'wither'));
});

test('an enemy that dies withered leaves a mote, also when he dies frozen', () => {
  for (const frozen of [false, true]) {
    const g = game();
    const wolf = g.at(g.actor('wolf'), 0, 0);
    g.set(wolf, { hp: 40 });
    const foe = g.foe('reaver', 0, -6);
    g.set(foe, { hp: 5 });
    g.prime(foe, 'wither');
    if (frozen) g.prime(foe, 'frozen');
    g.clear();
    g.spell(wolf, 'boulder', foe);
    g.run(2);
    assert.equal(g.of('death')[0].way, frozen ? 'shatter' : 'wither');
    assert.equal(g.of('mote').length, 1, `frozen ${frozen}`);
    assert.ok(wolf.hp > 40);
  }
});

test('only a reaction of the party counts as a discovery', () => {
  const g = game();
  const wolf = g.at(g.actor('wolf'), 0, 0);
  const hexers = [-3, 0, 3].map((x) => g.foe('hexer', x, -8, { element: 'fire' }));
  g.clear();
  for (const foe of hexers) {
    g.prime(wolf, 'chill');
    g.cast(foe, 1, wolf);
    g.run(1.5);
  }
  assert.ok(g.of('reaction').length > 0);
  assert.ok(g.of('reaction').every((e) => e.first === false));
  assert.equal(g.s.discovered.size, 0);
});
