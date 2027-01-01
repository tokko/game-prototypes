// Wards and Bulwark trade at their exact rates.
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, game, near } from './helpers.mjs';

const DT = 1 / 60;
const ashen = Object.values(data.spells).filter((s) => data.actors[s.owner].side === 'ashen' && s.damage > 0);
const slotOf = (spell) => (spell.owner === 'magister' ? spell.slot ?? 1 : data.actors[spell.owner].spells.indexOf(spell.id) + 1);

const raise = (g, borran, x, z) => g.send({ type: 'cast', actor: borran.id, slot: 'sig', x, z, yaw: Math.PI, target: 0 });

/** The wolf commits a full ward from his own mana; the cost is checked against his regeneration. */
function raiseWard(g, wolf) {
  g.set(wolf, { mana: 100 });
  const start = wolf.mana;
  g.send({ type: 'ward', actor: wolf.id, on: true });
  let ticks = 1;
  while (wolf.ward.v < wolf.ward.max) {
    g.step();
    ticks++;
    assert.ok(ticks < 200);
  }
  g.send({ type: 'ward', actor: wolf.id, on: false });
  ticks++;
  near(start - wolf.mana, data.tuning.ward.manaPerPoint * wolf.ward.max - data.actors.wolf.manaPerS * DT * ticks, 1e-6, 'commit');
}

/** The magister copies the wolf, so his slot depends on the element he holds. */
function attacker(g, spell) {
  const range = spell.kind.startsWith('dash') ? 6 : Math.min(5, spell.range * 0.7);
  const near_ = spell.owner === 'reaver' ? 2 : spell.owner === 'brute' ? 2.2 : range;
  const foe = g.foe(spell.owner, 0, -near_);
  g.dev('immortal', { actor: foe.id });
  if (spell.owner === 'magister') g.element(spell.element, foe);
  return foe;
}

const slotFor = (spell) => (spell.owner === 'magister' ? spell.slot ?? data.actors.wolf.spells.indexOf(spell.id.slice(5)) % 4 + 1 : slotOf(spell));

for (const spell of ashen) {
  test(`${spell.id}: the ward loses what it absorbs, one for one`, () => {
    const g = game();
    const wolf = g.at(g.actor('wolf'), 0, 0);
    raiseWard(g, wolf);
    const foe = attacker(g, spell);
    g.clear();
    const health = wolf.hp;
    const slot = slotFor(spell);
    g.cast(foe, slot, wolf);
    let ward = wolf.ward.v;
    let seen = 0;
    let absorbed = 0;
    let damage = 0;
    for (let tick = 0; tick < 240; tick++) {
      if (spell.kind === 'obelisk' && tick === 60) g.cast(foe, slot, wolf);
      else g.step();
      if (spell.input === 'hold' && tick === 60) g.castEnd(foe, slot);
      const hits = g.of('hit').slice(seen).filter((e) => e.victim === wolf.id);
      seen = g.of('hit').length;
      const took = hits.reduce((sum, e) => sum + e.absorbed, 0);
      // Hollow eats the ward on its own and a ward leaks out of a fight; neither is an attack.
      const eaten = (g.status(wolf, 'hollow') ? -data.statuses.hollow.wardPerS * DT : 0) +
        (wolf.ward.leaking ? data.tuning.ward.leakPerS * DT : 0);
      near(ward - wolf.ward.v, took + Math.min(eaten, Math.max(0, ward - took)), 1e-6, `tick ${tick}`);
      ward = wolf.ward.v;
      absorbed += took;
      damage += hits.reduce((sum, e) => sum + e.damage, 0);
    }
    assert.ok(damage > 0, `${spell.id} never hit: ${g.of('cast.refused').map((e) => e.reason)}`);
    near(health - wolf.hp, damage - absorbed, 1e-6, 'health');
    assert.ok(absorbed > 0);
  });
}

test('Bulwark costs a quarter of a mana for each point it stops, of shots and of blows', () => {
  for (const [kind, distance] of [['bowman', 10], ['reaver', 2.8], ['hexer', 8], ['brute', 3]]) {
    // Cooldowns and costs on: the Bulwark is paid for.
    const g = game({ free: false });
    const wolf = g.at(g.actor('wolf'), 0, 0);
    const borran = g.at(g.actor('minotaur'), 4, 0);
    const foe = g.foe(kind, 0, -distance);
    g.set(borran, { mana: 60 });
    // The arc stands half way between them, facing north.
    const stop = data.tuning.bulwark.radius - distance / 2;
    g.clear();
    g.cast(foe, 1, wolf);
    // Raised late, so that a shot meets it after the moment in which it would be sent back.
    g.run(kind === 'bowman' ? 0.7 : kind === 'hexer' ? 0.5 : kind === 'brute' ? 0.6 : 0.2);
    const before = borran.mana;
    raise(g, borran, 0, stop);
    g.run(0.9);
    const stopped = g.of('bulwark.absorb').reduce((sum, e) => sum + e.amount, 0);
    assert.ok(stopped > 0, `${kind} was not stopped`);
    assert.equal(wolf.hp, wolf.hpMax, kind);
    const ticks = 0.9 * 60 + 1;
    const regen = data.actors.minotaur.manaPerS * DT * ticks;
    near(before - borran.mana, stopped * data.tuning.bulwark.manaPerPoint - regen, data.actors.minotaur.manaPerS * DT * 2, kind);
  }
});

test('a shot met in the first moment goes back to its sender and belongs to Borran', () => {
  const g = game();
  const wolf = g.at(g.actor('wolf'), 0, 0);
  const borran = g.at(g.actor('minotaur'), 4, 0);
  const foe = g.foe('bowman', 0, -10);
  g.cast(foe, 1, wolf);
  g.run(data.spells.bowman_shot.cast + 0.03);
  raise(g, borran, 0, data.tuning.bulwark.radius - 3);
  g.run(1.2);
  assert.equal(g.of('projectile.returned').length, 1);
  const hit = g.of('hit').find((e) => e.victim === foe.id);
  assert.equal(hit.src, borran.id);
  assert.equal(wolf.hp, wolf.hpMax);
});

test('an Ashen ward loses double to its one answer and single to everything else', () => {
  const by = { frost: 'ice_lance', fire: 'cinder_trio', storm: 'arc', stone: 'spine_ridge', void: 'null_dart' };
  for (const element of Object.keys(by)) {
    for (const [attack, id] of Object.entries(by)) {
      const g = game();
      const wolf = g.at(g.actor('wolf'), 0, 0);
      const foe = g.foe('hexer', 0, -6, { element });
      g.dev('immortal', { actor: foe.id });
      g.set(foe, { ward: 40 });
      g.clear();
      g.spell(wolf, id, foe);
      let ward = foe.ward.v;
      for (let i = 0; i < 40 && !g.of('ward.hit').length; i++) {
        ward = foe.ward.v;
        g.step();
      }
      const [first] = g.of('ward.hit');
      const factor = data.elements[element].strippedBy === attack ? data.tuning.ward.stripMult : 1;
      const drained = id === 'null_dart' ? data.spells.null_dart.args.drainWard : 0;
      near(ward - first.v - first.amount * factor, 0, 1e-6, `${attack} on ${element}`);
      assert.equal(first.stripped, factor > 1);
      assert.ok(drained >= 0);
    }
  }
});

test('a Frost sheath with Arc on a Fire Hexer with 40 ward is Superconduct and reaches his health', () => {
  const g = game();
  const wolf = g.at(g.actor('wolf'), 0, 0);
  const foe = g.foe('hexer', 0, -7, { element: 'fire' });
  g.set(foe, { ward: 40 });
  g.send({ type: 'shift', actor: wolf.id, element: 'storm' });
  g.run(0.3);
  g.clear();
  g.cast(wolf, 1, foe);
  g.run(0.5);
  assert.deepEqual(g.reactions(foe), ['superconduct']);
  assert.ok(foe.hp < foe.hpMax - 10, `${foe.hp}`);
  assert.ok(foe.ward.v < 40 && foe.ward.v > 0);
});

/** The Magister casts `id` at the wolf, who stands behind a Bulwark raised `after` seconds into the cast. */
function behindBulwark(id, after) {
  const g = game();
  const wolf = g.at(g.actor('wolf'), 0, 0);
  const borran = g.at(g.actor('minotaur'), 3, 3);
  const spell = data.spells[id];
  const foe = attacker(g, spell);
  g.clear();
  g.cast(foe, slotFor(spell), wolf);
  g.run(after);
  raise(g, borran, 0, 0);
  g.run(2.5);
  const [up] = g.of('bulwark.raise');
  const [down] = g.of('bulwark.end');
  const through = g.hits(id, wolf).filter((e) => e.cls !== 'tick' && e.tick >= up.tick && e.tick <= down.tick);
  return { g, wolf, borran, foe, through, stopped: g.of('bulwark.absorb').reduce((sum, e) => sum + e.amount, 0) };
}

test('Bulwark stops all that crosses it from the front: shots, bursts, cones, bolts, beams and ground lines', () => {
  const crossing = [
    'sorn_ice_lance', 'sorn_cinder_trio', 'sorn_null_dart', 'sorn_boulder', 'sorn_rime_fan', 'sorn_flame_lash', 'sorn_arc',
    'sorn_thunderclap', 'sorn_spine_ridge', 'sorn_eclipse', 'sorn_ball_lightning', 'sorn_glissade', 'sorn_phoenix_rush',
  ];
  for (const id of crossing) {
    const { through, stopped } = behindBulwark(id, 0.02);
    assert.ok(stopped > 0, `${id} was not stopped`);
    assert.equal(through.length, 0, `${id} reached him: ${through.map((e) => e.damage)}`);
  }
});

test('what comes down behind the Bulwark, with him, is not stopped by it', () => {
  const { through, stopped } = behindBulwark('sorn_comet', 0.02);
  assert.ok(through.length > 0);
  assert.equal(stopped, 0);
});

test('a Boulder sent back bursts on its sender and is Borran\'s', () => {
  const { g, wolf, borran, foe } = behindBulwark('sorn_boulder', data.spells.sorn_boulder.cast - 0.05);
  assert.equal(g.of('projectile.returned').length, 1);
  const hit = g.hits('sorn_boulder', foe)[0];
  assert.equal(hit?.src, borran.id);
  assert.equal(wolf.hp, wolf.hpMax);
});

test('no charging while casting: a ward pressed during a cast or a channel waits, and lets the channel go', () => {
  for (const [spell, pressed] of [['eclipse', 0.6], ['comet', 0]]) {
    const g = game();
    const wolf = g.at(g.actor('wolf'), 0, 0);
    const foe = g.foe('brute', 0, -6);
    g.dev('immortal', { actor: foe.id });
    g.spell(wolf, spell, foe);
    g.run(pressed);
    g.send({ type: 'ward', actor: wolf.id, on: true });
    for (let i = 0; i < 120; i++) {
      assert.ok(!wolf.ward.committing || !wolf.act || wolf.act.phase === 'recover', `${spell}: charging while casting`);
      g.step();
    }
    assert.ok(wolf.ward.committing || wolf.ward.v === wolf.ward.max, `${spell}: the ward never took charge`);
    assert.equal(g.of('cast.refused').length, 0);
  }
});

test('a ward let go before the cast is over never charges, and no cast starts while one charges', () => {
  const g = game();
  const wolf = g.at(g.actor('wolf'), 0, 0);
  g.spell(wolf, 'comet', { x: 0, z: -8 });
  g.send({ type: 'ward', actor: wolf.id, on: true });
  g.send({ type: 'ward', actor: wolf.id, on: false });
  g.run(1);
  assert.equal(g.of('ward.commit').length, 0);
  g.send({ type: 'ward', actor: wolf.id, on: true });
  g.clear();
  g.cast(wolf, 1, { x: 0, z: -8 });
  assert.equal(g.of('cast.refused')[0]?.reason, 'warding');
});

test('while the held ward waits for a cast to end, no other spell slips in behind it', () => {
  const g = game({ free: false });
  const wolf = g.at(g.actor('wolf'), 0, 0);
  g.spell(wolf, 'comet', { x: 0, z: -8 });
  g.send({ type: 'ward', actor: wolf.id, on: true });
  g.run(data.spells.comet.cast - 0.1);
  g.clear();
  g.cast(wolf, 1, { x: 0, z: -8 });
  g.run(1);
  assert.deepEqual(g.of('cast.start'), []);
  assert.equal(g.of('cast.refused')[0]?.reason, 'warding');
  assert.equal(g.of('ward.commit').length > 0, true);
});

/** Sorn shifts from `from` and casts `spell` at the wolf, and Borran's wall goes up between them. */
function sheathed(g, from, spell) {
  const wolf = g.at(g.actor('wolf'), 0, 0);
  const borran = g.at(g.actor('minotaur'), 8, 0);
  const magister = g.foe('magister', 0, -4.6);
  g.element(from, magister);
  g.send({ type: 'shift', actor: magister.id, element: spell.element });
  g.run(data.tuning.shift.ready + 0.05);
  g.clear();
  g.cast(magister, slotFor(spell), wolf);
  raise(g, borran, 0, data.tuning.bulwark.radius - 2);
  return { wolf, borran, magister };
}

test('a blow the Bulwark takes whole leaves no Afterglow sheath behind', () => {
  const cases = [['frost', 'flame_lash'], ['fire', 'rime_fan'], ['fire', 'thunderclap'], ['frost', 'arc'], ['frost', 'eclipse'], ['void', 'flame_lash']];
  for (const [from, base] of cases) {
    const g = game();
    const spell = data.spells[`sorn_${base}`];
    const { wolf, magister } = sheathed(g, from, spell);
    g.run(0.8);
    if (spell.input === 'hold') g.castEnd(magister, slotFor(spell));
    g.run(0.3);
    assert.ok(g.of('bulwark.absorb').length, `${base} met the wall`);
    assert.equal(wolf.hp, wolf.hpMax, base);
    assert.deepEqual(g.of('status.add').filter((e) => e.victim === wolf.id), [], `${base} after ${from}`);
  }
});

test('the first blow that does arrive still carries the sheath', () => {
  const g = game();
  const { wolf } = sheathed(g, 'frost', data.spells.sorn_eclipse);
  const chills = () => g.of('status.add').filter((e) => e.victim === wolf.id && e.status === 'chill').length;
  g.run(data.tuning.bulwark.dur - 0.1);
  assert.equal(chills(), 0);
  g.run(0.5);
  assert.equal(chills(), 1, 'the beam outlasts the wall');
  assert.equal(g.reactions(wolf).length, 1);
});

test('a wall that runs dry lets the rest of the blow and its sheath through', () => {
  const g = game({ free: false });
  const { wolf, borran } = sheathed(g, 'frost', data.spells.sorn_arc);
  g.run(0.1);
  g.set(borran, { mana: 0.5 });
  g.run(0.4);
  assert.ok(g.of('bulwark.absorb').length && wolf.hp < wolf.hpMax);
  assert.deepEqual(g.reactions(wolf), ['superconduct']);
});

/** A Brute's blow that finds the wolf as `before` leaves him. */
function blow(g, wolf, before) {
  const brute = g.foe('brute', wolf.x, wolf.z - 2);
  g.dev('immortal', { actor: brute.id });
  g.cast(brute, 1, wolf);
  g.run(data.spells.brute_overhead.cast - 0.05);
  before();
  g.run(0.1);
  g.dev('remove', { actor: brute.id });
}

/** The wolf holds his ward key; nothing lifts it unless the test says so. */
function holding(options = { free: false }) {
  const g = game(options);
  const wolf = g.at(g.actor('wolf'), 0, 0);
  g.send({ type: 'ward', actor: wolf.id, on: true });
  return { g, wolf };
}

const breakIt = (g, wolf) => blow(g, wolf, () => g.set(wolf, { ward: 2 }));

test('a ward key still down takes charge again after a break, a stagger and a freeze', () => {
  const stops = {
    break: breakIt,
    stagger: (g, wolf) => {
      // A full ward takes the whole blow, so only its weight tells.
      g.run(1);
      blow(g, wolf, () => {
        wolf.poise = data.actors.wolf.poise - 1;
        wolf.sim.poiseAt = g.s.time;
      });
      assert.ok(g.of('stagger').length && !g.of('ward.break').length);
    },
    frozen: (g, wolf) => g.prime(wolf, 'frozen', 1, 1),
  };
  for (const [what, stop] of Object.entries(stops)) {
    const { g, wolf } = holding();
    g.clear();
    stop(g, wolf);
    assert.equal(wolf.ward.committing, false, `${what} stops it`);
    g.run(what === 'break' ? data.tuning.ward.lockAfterBreak + 0.1 : 1.1);
    assert.ok(wolf.ward.committing, `${what}: the ward never took charge`);
    assert.equal(g.of('cast.refused').length, 0, what);
  }
});

test('a ward key pressed during the lock is told so and charges when the lock ends', () => {
  const { g, wolf } = holding();
  breakIt(g, wolf);
  g.send({ type: 'ward', actor: wolf.id, on: false });
  g.run(0.5);
  g.clear();
  g.send({ type: 'ward', actor: wolf.id, on: true });
  g.run(1.5);
  assert.deepEqual(g.of('cast.refused').map((e) => e.reason), ['cooldown']);
  assert.ok(wolf.ward.committing && wolf.ward.v > 0);
});

test('while a broken ward is locked the held key stops no cast; once it can charge it does', () => {
  const { g, wolf } = holding();
  breakIt(g, wolf);
  g.clear();
  g.cast(wolf, 1, { x: 0, z: -8 });
  g.run(data.tuning.ward.lockAfterBreak);
  assert.equal(g.of('cast.start').length, 1);
  assert.ok(wolf.ward.committing);
  g.cast(wolf, 1, { x: 0, z: -8 });
  assert.equal(g.of('cast.refused')[0]?.reason, 'warding');
});

test('lifting the key, leaving the character and falling forget the held ward', () => {
  const lifted = holding();
  breakIt(lifted.g, lifted.wolf);
  lifted.g.send({ type: 'ward', actor: lifted.wolf.id, on: false });
  lifted.g.run(2);
  assert.ok(!lifted.wolf.ward.committing && lifted.wolf.ward.v === 0);

  const left = holding();
  left.g.send({ type: 'select', actor: left.g.actor('naga').id });
  assert.equal(left.wolf.ward.committing, false);
  left.g.run(1);
  assert.equal(left.wolf.ward.committing, false);

  const fallen = holding();
  blow(fallen.g, fallen.wolf, () => fallen.g.set(fallen.wolf, { hp: 1, ward: 0 }));
  assert.ok(fallen.wolf.down);
  fallen.g.run(4);
  assert.ok(!fallen.wolf.down && !fallen.wolf.ward.committing);
});

test('a call for the Bulwark is answered while Borran charges a ward of his own, paused or not', () => {
  for (const paused of [false, true]) {
    const g = game();
    const borran = g.at(g.actor('minotaur'), 8, 0);
    // As his brain asks for it.
    g.send({ type: 'ward', actor: borran.id, on: true, byAi: true });
    g.run(0.1);
    assert.ok(borran.ward.committing);
    g.clear();
    const where = { x: 0, z: -3, yaw: Math.PI };
    if (paused) {
      g.send({ type: 'pause', on: true });
      g.send({ type: 'order', actor: borran.id, order: { kind: 'cast', slot: 'sig', spell: 'bulwark', ...where } });
      g.send({ type: 'pause', on: false });
    } else g.send({ type: 'callBulwark', ...where });
    g.run(0.3);
    assert.equal(g.of('bulwark.raise').length, 1, paused ? 'queued' : 'called');
    assert.equal(g.of('cast.refused').length, 0);
    assert.equal(g.of('order.drop').length, 0);
  }
});

test('a ward the player himself holds on Borran still comes before the call', () => {
  const g = game();
  const borran = g.actor('minotaur');
  g.send({ type: 'select', actor: borran.id });
  g.send({ type: 'ward', actor: borran.id, on: true });
  g.clear();
  g.send({ type: 'callBulwark', x: borran.x, z: borran.z - 3, yaw: Math.PI });
  assert.equal(g.of('cast.refused')[0]?.reason, 'warding');
});
