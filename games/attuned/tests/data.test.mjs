import assert from 'node:assert/strict';
import { test } from 'node:test';
import { data } from '../src/data/index.js';

const values = (o) => Object.values(o);
const spells = values(data.spells);
const bySide = (side) => Object.keys(data.actors).filter((k) => data.actors[k].side === side);

test('32 spells, 3 signatures and 4 basic attacks for the party', () => {
  const party = spells.filter((s) => data.actors[s.owner].side === 'party');
  assert.equal(party.filter((s) => s.kind !== 'basic' && s.slot !== 'sig').length, 32);
  assert.equal(party.filter((s) => s.slot === 'sig').length, 3);
  assert.equal(party.filter((s) => s.kind === 'basic').length, 4);
});

test('21 reactions plus quench', () => {
  const ids = Object.keys(data.reactions);
  assert.equal(ids.filter((id) => id !== 'quench').length, 21);
  assert.ok(ids.includes('quench'));
});

test('5 shifts, one for each of the wolf elements', () => {
  assert.deepEqual(Object.keys(data.clips.shift), [...data.actors.wolf.elements]);
  assert.equal(Object.keys(data.clips.shift).length, 5);
  for (const element of data.actors.wolf.elements) assert.ok(data.elements[element], element);
});

test('20 cataclysms, each with an effect on health, ward, status or position', () => {
  const acting = new Set([
    'area', 'burst', 'heal', 'healParty', 'revive', 'transferLife',
    'drainWard', 'commitWard',
    'prime', 'blind', 'root', 'stun', 'silence', 'knockdown',
    'push', 'pull', 'lift',
  ]);
  const all = values(data.cataclysms);
  assert.equal(all.length, 20);
  for (const c of all) {
    assert.ok(c.effects.some((e) => acting.has(e.op)), `${c.id} only changes the scenery`);
    for (const prime of c.primes) assert.ok(data.statuses[prime.id], `${c.id} primes ${prime.id}`);
  }
});

test('6 enemy types', () => {
  assert.equal(bySide('ashen').filter((k) => k !== 'anchor').length, 6);
});

test('spells, actors, reactions and statuses refer to each other correctly', () => {
  for (const [id, spell] of Object.entries(data.spells)) {
    assert.equal(spell.id, id);
    assert.ok(data.actors[spell.owner], `${id}: owner ${spell.owner}`);
    if (spell.element) assert.ok(data.elements[spell.element], `${id}: element ${spell.element}`);
    if (spell.prime?.id) assert.ok(data.statuses[spell.prime.id], `${id}: prime ${spell.prime.id}`);
  }
  for (const [kind, actor] of Object.entries(data.actors)) {
    for (const id of actor.spells ?? []) assert.equal(data.spells[id]?.owner, kind, `${kind} lists ${id}`);
  }
  for (const reaction of values(data.reactions)) {
    // Quench starts from a status that is not a prime.
    for (const part of reaction.pair) {
      assert.ok(part === 'impact' || data.elements[part] || data.statuses[part], `${reaction.id}: ${part}`);
    }
  }
  for (const element of values(data.elements)) {
    if (element.prime) assert.ok(data.statuses[element.prime], element.prime);
  }
});

test('every spell and every clip it names exists', () => {
  for (const spell of values(data.spells)) {
    const row = data.clips.spell[spell.id];
    assert.ok(row, `${spell.id} has no clip`);
    const known = new Set(data.clips.required[spell.owner].map((c) => c.name));
    for (const name of [row.clip, row.then, row.alt, row.end].filter(Boolean)) {
      assert.ok(known.has(name), `${spell.id}: ${spell.owner} has no clip ${name}`);
    }
  }
});

test('exactly his ten pairs carry the flag that Cadence counts', () => {
  assert.equal(values(data.reactions).filter((r) => r.wolfPair).length, 10);
  assert.equal(data.reactions.quench.wolfPair, false);
});

test('every Ashen attack marks its ground, and the Magister hits at 0.7', () => {
  const ashen = spells.filter((s) => s.side === 'ashen');
  for (const s of ashen) assert.ok(s.shape?.type, `${s.id} has no shape`);
  const copies = ashen.filter((s) => s.base);
  assert.equal(copies.length, 20);
  for (const copy of copies) {
    const his = data.spells[copy.base];
    const hurts = Object.keys(his.args).filter((key) => /damage/i.test(key)).map((key) => [key, his.args[key], copy.args[key]]);
    for (const [key, full, weak] of [['damage', his.damage, copy.damage], ...hurts]) {
      assert.ok(Math.abs(weak - full * 0.7) < 0.06, `${copy.id} ${key}: ${weak} of ${full}`);
    }
  }
});

test('tables are frozen', () => {
  assert.ok(Object.isFrozen(data));
  assert.ok(Object.isFrozen(data.spells));
});
