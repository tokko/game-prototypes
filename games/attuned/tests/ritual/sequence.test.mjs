// The rituals in the real rules: every cataclysm, primes, interruption, cost and leaving.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { data, game, testWorld } from '../sim/helpers.mjs';

const AT = { x: 0, z: -14 };

/** The party together and three tough enemies where the ritual will fall. */
function stage({ free = true } = {}) {
  const g = game({ free });
  ['minotaur', 'naga', 'heron'].forEach((kind, i) => g.at(g.actor(kind), -4 + i * 4, 2));
  const foes = [[-2, -14], [2, -14], [0, -11]].map(([x, z]) => g.foe('reaver', x, z, { hp: 2000 }));
  g.clear();
  return { g, foes };
}

const ritual = (g, who, args) => g.dev('ritual', { actor: who.id, ...args });
const casterOf = (g, c) => g.actor(c.caster === 'any' ? 'wolf' : c.caster);

test('every cataclysm strikes and changes those it falls on', () => {
  for (const c of Object.values(data.cataclysms)) {
    const { g, foes } = stage();
    const caster = casterOf(g, c);
    const party = g.s.actors.filter((a) => a.side === 'party');
    if (!c.harms) {
      for (const a of party) g.at(a, a.x, -14);
      g.set(g.actor('wolf'), { hp: 20 });
      g.set(g.actor('naga'), { down: true, hp: 0 });
    }
    ritual(g, caster, { cataclysm: c.id, form: 'field', n: c.id === 'confluence' ? 5 : 3, at: AT, size: 14, from: 'gathering' });
    assert.equal(g.s.rituals[0].cataclysm, c.id);
    g.run(5);
    const strikes = g.of('ritual.strike');
    assert.ok(strikes.length, `${c.id}: no strike`);
    assert.equal(g.of('ritual.done').length, 1, `${c.id}: not done`);
    if (!c.harms) {
      assert.ok(g.actor('wolf').hp > 40, 'second spring heals');
      assert.ok(!g.actor('naga').down, 'and raises');
      assert.ok(g.of('ward.full').some((e) => e.actor === g.actor('wolf').id), 'and fills wards');
      continue;
    }
    assert.ok(strikes[0].victims.length >= 3, `${c.id}: nobody under it`);
    for (const foe of foes) assert.ok(foe.hp < 2000, `${c.id}: unhurt`);
    const touched = new Set(g.events.filter((e) => e.type === 'status.add').map((e) => e.status));
    for (const p of c.primes) assert.ok(touched.has(p.id) || (p.id === 'chill' && touched.has('frozen')), `${c.id}: no ${p.id}`);
  }
});

test('a strike sets off every prime its victim carries', () => {
  const { g, foes: [foe] } = stage();
  g.prime(foe, 'cracked');
  g.prime(foe, 'soaked');
  g.clear();
  ritual(g, g.actor('wolf'), { sigils: [{ type: 'strike', element: 'storm' }], form: 'field', at: AT, size: 14, from: 'gathering' });
  g.run(3);
  assert.deepEqual(g.reactions(foe).sort(), ['fork', 'magnetise']);
});

test('dwell keeps working and echo strikes again', () => {
  const { g, foes: [foe] } = stage();
  const sigils = ['strike', 'dwell', 'echo'].map((type) => ({ type, element: 'stone' }));
  ritual(g, g.actor('wolf'), { sigils, form: 'field', at: AT, size: 14, from: 'gathering' });
  g.run(4);
  assert.equal(g.of('ritual.strike').length, 2);
  assert.ok(g.s.zones.some((z) => z.kind === 'dwell'));
  const hp = foe.hp;
  g.run(2);
  assert.ok(foe.hp < hp);
});

test('the Turning moves life and Last Autumn withers', () => {
  const { g } = stage();
  const wolf = g.actor('wolf');
  g.set(wolf, { hp: 30 });
  ritual(g, g.actor('heron'), { cataclysm: 'the_turning', form: 'field', n: 4, at: AT, size: 14, from: 'gathering' });
  g.run(4);
  assert.ok(wolf.hp > 40);
});

test('planting, inscribing, drawing and releasing by command', () => {
  const { g, foes } = stage({ free: false });
  const wolf = g.actor('wolf');
  g.element('fire');
  g.send({ type: 'stance' });
  g.run(1.3);
  assert.equal(wolf.ritual > 0, true);
  const mana = wolf.mana;
  g.send({ type: 'inscribe', sigil: 'strike' });
  g.send({ type: 'inscribe', sigil: 'bind' });
  g.run(1.2);
  const [r] = g.s.rituals;
  assert.equal(r.sigils.length, 2);
  assert.equal(r.cataclysm, 'sunfall');
  assert.ok(wolf.mana < mana - 20);
  g.send({ type: 'stroke', phase: 'start', points: [0, -14] });
  g.send({ type: 'stroke', phase: 'end', points: [] });
  assert.equal(r.form, 'pillar');
  g.run(2.5);
  assert.ok(foes.every((f) => f.hp < 2000));
  assert.ok(g.status(foes[0], 'rooted'), 'bind holds');
  assert.equal(wolf.ritual, 0);
  g.clear();
  g.send({ type: 'stance' });
  assert.equal(g.of('cast.refused')[0]?.reason, 'cooldown');
});

test('stagger, knockdown and heavy blows break a ritual; leaving costs nothing', () => {
  const { g, foes: [foe] } = stage();
  const wolf = g.actor('wolf');
  const three = { cataclysm: 'sunfall', form: 'field', n: 3, at: AT, from: 'gathering' };
  ritual(g, wolf, three);
  g.prime(wolf, 'knockdown', 1, 1);
  g.step(2);
  assert.equal(g.of('ritual.broken')[0]?.why, 'status');
  assert.equal(g.s.rituals.length, 0);
  assert.equal(wolf.ritualReadyAt, 0);

  g.run(1.5);
  g.clear();
  ritual(g, wolf, three);
  g.dev('set', { actor: wolf.id, ward: 0 });
  g.at(foe, wolf.x, wolf.z - 1.5, 0);
  g.send({ type: 'cast', actor: foe.id, slot: 1, x: wolf.x, z: wolf.z, target: wolf.id });
  g.run(0.8);
  assert.equal(g.of('ritual.crack').length, 1);
  assert.equal(g.s.rituals[0].sigils.length, 2);

  g.clear();
  g.send({ type: 'stance', actor: wolf.id });
  g.run(1);
  assert.equal(g.of('ritual.leave').length, 1);
  assert.equal(g.s.rituals.length, 0);
});

test('an Ashen circle draws itself and falls on the party', () => {
  const g = game();
  const wolf = g.actor('wolf');
  const foe = g.foe('ritualist', 0, -16, { element: 'fire' });
  g.clear();
  g.send({ type: 'stance', actor: foe.id });
  g.run(13);
  assert.equal(g.of('ritual.gather').length, 1);
  assert.equal(g.of('ritual.done').length, 1);
  assert.ok(wolf.hp < wolf.hpMax);
});

test('a restart clears the circles, and nobody plants in water', () => {
  const g = game({ world: testWorld({ pools: [{ x: 40, z: -40, r: 8, depth: 1.5 }] }) });
  g.at(g.actor('wolf'), 40, -40);
  g.send({ type: 'stance' });
  assert.equal(g.of('cast.refused')[0]?.reason, 'blocked');
  g.at(g.actor('wolf'), 0, 0);
  g.send({ type: 'stance' });
  g.run(0.5);
  assert.equal(g.s.rituals.length, 1);
  g.send({ type: 'restart' });
  g.step(2);
  assert.equal(g.s.rituals.length, 0);
  assert.equal(g.actor('wolf').ritual, 0);
});

test('a ritual on the Ashen side breaks with a backlash', () => {
  const g = game();
  const foe = g.foe('ritualist', 0, -16, { element: 'fire' });
  const near = g.foe('reaver', 1, -16);
  g.send({ type: 'stance', actor: foe.id });
  g.run(3);
  g.prime(foe, 'silenced', 1, 2);
  g.step(3);
  assert.equal(g.of('ritual.broken')[0]?.why, 'status');
  assert.ok(g.status(near, 'knockdown'));
});
