// Which clip an actor's state starts, with a body that only takes notes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createDirector } from '../../src/chars/director.js';
import { data } from '../../src/data/index.js';

const DT = 1 / 60;

function actor(kind) {
  const rows = new Map(data.clips.required[kind].map((c) => [c.name, c]));
  const on = { full: null, upper: null };
  const log = [];
  let now = 10;
  const body = {
    play(clip, options = {}) {
      assert.ok(rows.has(clip), `${kind} has no clip ${clip}`);
      const layer = options.layer ?? rows.get(clip).layer;
      log.push([clip, layer, options]);
      if (layer !== 'add') on[layer] = { clip, start: now, hold: options.hold || rows.get(clip).loop };
    },
    stop(layer) {
      log.push([`-${layer}`]);
      if (layer in on) on[layer] = null;
    },
    has: (clip) => rows.has(clip),
    playing(layer) {
      const p = on[layer];
      if (p && !p.hold && now - p.start > rows.get(p.clip).dur) on[layer] = null;
      return on[layer]?.clip ?? null;
    },
  };
  const view = {
    id: 1, kind, act: null, hold: null, ritual: 0, stance: 'tactical', statuses: [], shift: null, ward: null, again: null, alive: true, down: false,
    airborne: false, speed: 0, engaged: false,
  };
  const director = createDirector(kind, data, body);
  return {
    view, log, director, on,
    get now() { return now; },
    names: () => log.map(([clip]) => clip),
    /** Lets `seconds` pass with these changes to the view. */
    pass(seconds, change = {}, frame = {}) {
      Object.assign(view, change);
      for (let i = 0; i < Math.max(1, Math.round(seconds / DT)); i++) {
        now += DT;
        director.update(view, { now, ritual: null, slippery: false, ...frame });
      }
    },
  };
}

const act = (kind, spell, now, more) => ({
  kind, spell, serial: 7, phase: 'tell', t0: now, releaseAt: now + 0.2, until: now + 0.5, ...more,
});

test('every spell and basic of every kind starts a clip that the kind has', () => {
  for (const spell of Object.values(data.spells)) {
    const who = actor(spell.owner);
    const kind = spell.kind === 'basic' ? 'basic' : data.clips.spell[spell.id]?.layer === 'full' && spell.kind.startsWith('dash') ? 'mobility' : 'cast';
    who.pass(DT, { act: act(kind, spell.id, who.now) });
    assert.equal(who.log.length, 1, `${spell.id}: ${who.names()}`);
    assert.equal(who.log[0][2].releaseAt, who.view.act.releaseAt, spell.id);
    for (const phase of ['run', 'hold', 'recover']) who.pass(0.1, { act: { ...who.view.act, phase } });
    who.pass(DT, { act: null });
  }
});

test('an upper-body cast leaves the legs free, a mobility spell takes them and gives them back', () => {
  const who = actor('wolf');
  who.pass(DT, { act: act('cast', 'comet', who.now), speed: 5.6 });
  assert.equal(who.director.busy, false);
  who.pass(DT, { act: null });
  who.pass(DT, { act: act('mobility', 'glissade', who.now, { serial: 8 }) });
  assert.equal(who.director.busy, true);
  who.pass(2, { act: null, speed: 5.6 });
  assert.equal(who.director.busy, false);
});

test('the second half of a two-part spell follows the release or the end of the hold', () => {
  const bowman = actor('bowman');
  bowman.pass(0.5, { act: act('cast', 'bowman_shot', bowman.now) });
  assert.deepEqual(bowman.names(), ['draw']);
  bowman.pass(0.3, { act: { ...bowman.view.act, phase: 'recover' } });
  bowman.pass(0.1, { act: null });
  assert.deepEqual(bowman.names(), ['draw', 'loose']);

  const heron = actor('heron');
  heron.pass(0.2, { act: act('cast', 'stillpoint', heron.now) });
  heron.pass(0.5, { act: { ...heron.view.act, phase: 'hold' } });
  assert.deepEqual(heron.names(), ['stillpoint_hold']);
  heron.pass(0.1, { act: null });
  assert.deepEqual(heron.names(), ['stillpoint_hold', 'stillpoint_strike']);

  const broken = actor('bowman');
  broken.pass(0.2, { act: act('cast', 'bowman_shot', broken.now) });
  broken.pass(0.1, { act: null });
  assert.ok(!broken.names().includes('loose'));
});

test('a shift plays once, on top of whatever else runs', () => {
  const who = actor('wolf');
  const shift = { from: 'frost', to: 'fire', t0: who.now, readyAt: who.now + 0.25, until: who.now + 0.7 };
  who.pass(0.1, { act: act('mobility', 'glissade', who.now) });
  who.pass(0.5, { shift });
  const plays = who.log.filter(([clip]) => clip === 'shift_fire');
  assert.equal(plays.length, 1);
  assert.equal(plays[0][1], 'add');
  assert.equal(plays[0][2].releaseAt, shift.readyAt);
});

test('a party member falls, lies, and gets up when revived', () => {
  const who = actor('wolf');
  who.pass(3, { down: true });
  assert.deepEqual(who.names(), [data.clips.act.fall, data.clips.act.down]);
  who.pass(0.1, { down: false });
  assert.equal(who.log.at(-1)[0], data.clips.act.revived);
  who.pass(3, { speed: 5 });
  assert.equal(who.director.busy, false);
});

test('an enemy that is caught shows it as long as it is held', () => {
  const who = actor('reaver');
  who.pass(1, { hold: { role: 'held', otherId: 2, phase: 'hold', t0: who.now, until: who.now + 3, squeezes: 0, lastSqueeze: 0 } });
  assert.equal(who.log.length, 1);
  assert.equal(who.on.full.clip, data.clips.act.held.default);
  who.pass(0.1, { hold: null });
  assert.equal(who.director.busy, false);
});

test('a cast that is broken off stops its clip', () => {
  const who = actor('hexer');
  const spell = data.actors.hexer.spells[0];
  who.pass(0.1, { act: act('cast', spell, who.now) });
  who.director.on({ type: 'cast.end', actor: 1, why: 'interrupted', time: who.now });
  who.pass(DT, { act: null });
  assert.equal(who.on.upper?.clip, 'fizzle');
});

test('nothing restarts while nothing changes', () => {
  for (const kind of Object.keys(data.actors).filter((k) => k !== 'anchor')) {
    const who = actor(kind);
    who.pass(5);
    assert.equal(who.log.length, 0, `${kind}: ${who.names()}`);
  }
});
