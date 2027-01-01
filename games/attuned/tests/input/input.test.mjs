// Every command of ARCHITECTURE.md 6 from both arrangements, and the rules of the hand (P08).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SKY, createRig, px, types } from './rig.mjs';

// `dev` belongs to the dev tooling, not to the player's hands.
const PLAYER = ['move', 'aim', 'cast', 'castEnd', 'basic', 'callBulwark', 'shift', 'ward', 'stance', 'inscribe',
  'stroke', 'select', 'pause', 'order', 'orderClear', 'interact', 'restart'].sort();

function onlyOne(rig, type) {
  const found = rig.take().filter((c) => c.type === type);
  assert.equal(found.length, 1, `one ${type}`);
  return found[0];
}

test('desktop keys and mouse produce every player command', () => {
  const rig = createRig('desktop');
  const seen = new Set();
  const collect = () => rig.take(true).forEach((c) => seen.add(c.type));
  const foe = rig.foe();

  rig.key('KeyW');
  rig.wait(20);
  assert.ok(rig.sent.some((c) => c.type === 'move' && c.z !== 0), 'walks ahead');
  rig.key('KeyW', false);
  rig.wait(20);
  assert.deepEqual(rig.sent.filter((c) => c.type === 'move').at(-1), { type: 'move', x: 0, z: 0 });

  const at = px(foe.x, foe.z);
  rig.point(at.x, at.y);
  rig.step();
  assert.equal(rig.input.ui.hoverId, foe.id);
  assert.ok(rig.sent.some((c) => c.type === 'aim' && c.target === foe.id), 'aims at the one under the cursor');

  rig.tapKey('Digit1');
  const button = rig.down('canvas', at.x, at.y);
  button.up();
  rig.tapKey('KeyE');
  rig.key('ShiftLeft');
  rig.key('ShiftLeft', false);
  rig.tapKey('KeyB');
  rig.tapKey('KeyG');
  rig.tapKey('KeyX');
  collect();
  rig.step();
  assert.equal(rig.me.kind, 'minotaur');
  rig.tapKey('KeyZ');
  rig.step();

  rig.tapKey('Tab');
  rig.step(90);
  rig.tapKey('Digit1');
  rig.step(40);
  const line = rig.down('canvas', at.x, at.y);
  line.move(at.x + 300, at.y);
  line.up();
  collect();
  rig.tapKey('Tab');
  rig.step(5);

  rig.tapKey('Space');
  rig.step();
  assert.equal(rig.s.paused, true);
  rig.tap('canvas', 5000, 5000);
  const move = onlyOne(rig, 'order');
  assert.deepEqual([move.order.kind, move.order.x, move.order.z], ['move', 50, 50]);
  seen.add('order').add('pause');
  rig.tapKey('Delete');
  collect();
  rig.tap('restart');
  collect();
  assert.deepEqual([...seen].sort(), PLAYER);
});

test('phone buttons and fingers produce every player command', () => {
  const rig = createRig('phone');
  const seen = new Set();
  const collect = () => rig.take(true).forEach((c) => seen.add(c.type));
  const foe = rig.foe();

  const stick = rig.down('canvas', 140, 285);
  stick.move(140, 240);
  rig.wait(20);
  assert.ok(rig.input.ui.stick, 'the stick is up');
  assert.ok(rig.sent.some((c) => c.type === 'move' && c.z !== 0), 'walks ahead');
  assert.ok(rig.sent.some((c) => c.type === 'aim' && c.target === foe.id), 'aims for the thumb');
  stick.up();
  rig.wait(20);
  assert.equal(rig.input.ui.stick, null);

  rig.tap('1');
  rig.tap('basic');
  rig.tap('ward');
  rig.tap('call');
  const wheel = rig.down('att', 610, 236);
  wheel.move(610, 190);
  assert.equal(rig.input.ui.flick.sector, 'fire');
  wheel.up();
  assert.ok(rig.sent.some((c) => c.type === 'shift' && c.element === 'fire'));
  rig.tap('interact');
  rig.tap('party:1');
  collect();
  rig.step();
  assert.equal(rig.me.kind, 'minotaur');
  rig.tap('party:2');
  rig.step();
  rig.tap('2');          // riptide is held, so it also ends
  collect();
  rig.tap('party:0');
  rig.step();

  rig.tap('stance');
  rig.step(90);
  rig.tap('1');
  rig.step(40);
  const line = rig.down('canvas', 300, 200);
  line.move(700, 200);
  line.up();
  collect();
  rig.tap('stance');
  rig.step(5);

  rig.tap('pause');
  rig.step();
  assert.equal(rig.s.paused, true);
  rig.tap('canvas', 5000, 5000);
  assert.equal(onlyOne(rig, 'order').order.kind, 'move');
  seen.add('order').add('pause');
  rig.step(1);
  rig.tap('order:0:0');
  rig.tap('restart');
  collect();
  assert.deepEqual([...seen].sort(), PLAYER);
});

const HOLDS = [
  { who: 'wolf', element: 'void', slot: 3, key: 'Digit3', button: '3' },
  { who: 'naga', slot: 2, key: 'Digit2', button: '2' },
  { who: 'naga', slot: 'sig', key: 'KeyQ', button: 'att' },
  { who: 'heron', slot: 3, key: 'Digit3', button: '3' },
];

function ready(layout, hold) {
  const rig = createRig(layout);
  rig.foe();
  rig.dev('cooldowns', { off: true });
  if (hold.element) rig.dev('shift', { actor: rig.me.id, element: hold.element });
  if (hold.who !== rig.me.kind) {
    rig.tap(`party:${['wolf', 'minotaur', 'naga', 'heron'].indexOf(hold.who)}`);
    rig.step();
  }
  assert.equal(rig.me.kind, hold.who);
  rig.take();
  return rig;
}

for (const hold of HOLDS) {
  test(`desktop: ${hold.who} ${hold.slot} casts while the key is down and ends on release`, () => {
    const rig = ready('desktop', hold);
    rig.key(hold.key);
    const down = rig.take();
    assert.deepEqual([types(down), down[0].slot], [['cast'], hold.slot]);
    rig.wait(600);
    assert.deepEqual(rig.take(), []);
    rig.key(hold.key, false);
    assert.deepEqual(types(rig.take()), ['castEnd']);
    rig.tapKey(hold.key);
    assert.deepEqual(types(rig.take()), ['cast', 'castEnd']);
  });

  test(`phone: ${hold.who} ${hold.slot} casts while the finger is down and ends on lift`, () => {
    const rig = ready('phone', hold);
    const finger = rig.down(hold.button);
    rig.wait(200);
    const down = rig.take();
    assert.deepEqual([types(down), down[0].slot], [['cast'], hold.slot]);
    rig.wait(600);
    assert.deepEqual(rig.take(), []);
    finger.up();
    assert.deepEqual(types(rig.take()), ['castEnd']);
    rig.tap(hold.button);
    assert.deepEqual(types(rig.take()), ['cast', 'castEnd']);
  });
}

function drawing() {
  const rig = createRig('phone');
  rig.plant();
  rig.tap('1');
  rig.step(40);
  rig.take();
  return rig;
}

const phases = (rig) => rig.take().filter((c) => c.type === 'stroke').map((c) => c.phase);

test('a stray touch of 0.2 s cancels, a press of 0.25 s is a Pillar', () => {
  const rig = drawing();
  const stray = rig.down('canvas', 400, 200);
  rig.wait(200);
  stray.up();
  assert.deepEqual(phases(rig), ['start', 'cancel']);
  const press = rig.down('canvas', 400, 200);
  rig.wait(250);
  assert.equal(rig.input.ui.stroke.form, 'pillar');
  press.up();
  assert.deepEqual(phases(rig), ['start', 'end']);
});

test('a second finger turns drawing into a camera gesture and keeps the ink', () => {
  const rig = drawing();
  const first = rig.down('canvas', 300, 200);
  const second = rig.down('canvas', 500, 200);
  second.move(600, 200);
  first.up();
  second.up();
  assert.deepEqual(phases(rig), ['start', 'cancel']);
  assert.ok(rig.camera.some(([what]) => what === 'zoom'), 'pinch zooms');
  assert.ok(!rig.sent.some((c) => c.type === 'pause'));
});

test('a two-finger tap pauses, and a tap on a foe picks it', () => {
  const rig = createRig('phone');
  const foe = rig.foe();
  const at = px(foe.x, foe.z);
  rig.tap('canvas', at.x, at.y);
  assert.equal(rig.input.ui.targetId, foe.id);
  rig.take();
  const first = rig.down('canvas', 300, 200);
  const second = rig.down('canvas', 340, 200);
  first.up();
  second.up();
  assert.deepEqual(types(rig.take()), ['pause']);
});

test('Esc and MENU open the pause page, from there map, help and settings', () => {
  for (const layout of ['desktop', 'phone']) {
    const rig = createRig(layout);
    const { ui } = rig.input;
    if (layout === 'desktop') rig.tapKey('Escape');
    else rig.tap('menu:pause');
    assert.equal(ui.menu, 'pause');
    assert.deepEqual(rig.take(), [{ type: 'pause', on: true }]);
    rig.step();
    for (const page of ['map', 'help', 'settings']) {
      rig.tap(`menu:${page}`);
      assert.equal(ui.menu, page);
    }
    rig.tapKey('Digit1');
    rig.tap('1');
    assert.deepEqual(rig.take(), [], 'nothing is cast from behind a menu');
    if (layout === 'desktop') rig.tapKey('Escape');
    else rig.tap('menu:close');
    assert.equal(ui.menu, null);
    assert.deepEqual(rig.take(), [{ type: 'pause', on: false }]);
  }
  const rig = createRig('desktop');
  rig.tapKey('KeyM');
  assert.equal(rig.input.ui.menu, 'map');
  rig.tapKey('KeyH');
  assert.equal(rig.input.ui.menu, 'help');
});

test('closing a menu opened while paused leaves the game paused', () => {
  const rig = createRig('desktop');
  rig.tapKey('Space');
  rig.step();
  rig.tapKey('Escape');
  rig.tapKey('Escape');
  assert.deepEqual(types(rig.take()), ['pause']);
});

test('Tab, Space and Shift do nothing else in the browser', () => {
  const rig = createRig('desktop');
  for (const code of ['Tab', 'Space', 'ShiftLeft', 'ShiftRight']) {
    assert.equal(rig.key(code).defaultPrevented, true, code);
    assert.equal(rig.key(code, false).defaultPrevented, true, code);
    assert.equal(rig.key(code, true, { repeat: true }).defaultPrevented, true, code);
    rig.key(code, false);
  }
  assert.equal(rig.key('KeyR', true, { ctrlKey: true }).defaultPrevented, false, 'the browser keeps its own shortcuts');
});

test('losing the window releases what was held', () => {
  const rig = createRig('desktop');
  rig.key('ShiftLeft');
  rig.down('canvas', 100, 100);
  rig.take();
  window.dispatchEvent(new Event('blur'));
  assert.deepEqual(rig.take(), [{ type: 'ward', on: false }, { type: 'basic', on: false }]);
});

test('a thumb dragged onto Cancel casts nothing', () => {
  const rig = createRig('phone');
  rig.button('cancel', [700, 100, 56, 56]);
  const tap = rig.down('1', 650, 330);
  tap.move(720, 120);
  tap.up();
  assert.deepEqual(rig.take(), []);
  assert.equal(rig.input.ui.aiming, null);
});

test('a drag aims by the screen direction and the full drag reaches the full range', () => {
  const rig = createRig('phone');
  const finger = rig.down('1', 650, 330);
  finger.move(650, 258);
  finger.up();
  const [cast] = rig.take();
  const me = rig.me;
  const { range } = rig.data.spells[rig.data.actors.wolf.spells[0]];
  assert.ok(Math.abs(cast.x - me.x) < 1e-6 && Math.abs(cast.z - (me.z + range)) < 1e-6, `${cast.x},${cast.z}`);
});

test('paused: a spell is armed, then queued where the world is tapped', () => {
  for (const layout of ['desktop', 'phone']) {
    const rig = createRig(layout);
    const foe = rig.foe();
    rig.tap('pause');
    rig.step();
    rig.take();
    if (layout === 'desktop') rig.tapKey('Digit1');
    else rig.tap('1');
    assert.equal(rig.input.ui.orderCursor?.slot, 1);
    const at = px(foe.x, foe.z);
    rig.tap('canvas', at.x, at.y);
    const { order, actor } = onlyOne(rig, 'order');
    assert.deepEqual([order.kind, order.slot, order.targetId, actor], ['cast', 1, foe.id, rig.me.id]);
    assert.equal(rig.input.ui.orderCursor, null);
    rig.tap('canvas', at.x, at.y);
    assert.equal(onlyOne(rig, 'order').order.kind, 'attack');
  }
});

const RIGHT = { button: 2 };
const MIDDLE = { button: 1 };

test('a held mouse button leaves the other two working', () => {
  const rig = createRig('desktop');
  const turn = rig.down('canvas', 600, 600, RIGHT);
  const attack = rig.down('canvas', 600, 600);
  assert.deepEqual(rig.take(), [{ type: 'basic', on: true }]);
  turn.move(700, 600);
  assert.ok(rig.camera.some(([what]) => what === 'orbit'), 'turns while attacking');
  rig.down('canvas', 700, 600, MIDDLE).up();
  assert.deepEqual(types(rig.take()), ['callBulwark']);
  rig.step();
  rig.take();
  attack.up();
  assert.deepEqual(rig.take(), [{ type: 'basic', on: false }], 'the attack ends with its own button');
  rig.down('shift:fire').up();
  assert.deepEqual(types(rig.take()), ['shift'], 'a HUD button answers beside a held one');
  turn.up();
  assert.deepEqual(rig.take(), []);
  // Left first and released first, with the right still down: the attack stops at once.
  const left = rig.down('canvas', 600, 600);
  const right = rig.down('canvas', 600, 600, RIGHT);
  rig.step();
  rig.take();
  left.up();
  assert.deepEqual(rig.take(), [{ type: 'basic', on: false }]);
  right.up();
  assert.deepEqual(rig.take(), []);
});

test('over the sky the aim and the wall follow the bearing of the cursor', () => {
  const rig = createRig('desktop');
  const me = rig.me;
  const bearing = (c) => Math.atan2(c.x - me.x, c.z - me.z);
  rig.point(200, SKY + 200);
  rig.wait(20);
  const casts = [1700, 200].map((x) => {
    rig.point(x, SKY - 100);
    rig.step();
    rig.tapKey('Digit1');
    rig.tapKey('KeyB');
    rig.down('canvas', x, SKY - 100, MIDDLE).up();
    return rig.take();
  });
  for (const commands of casts) assert.deepEqual(types(commands), ['cast', 'castEnd', 'callBulwark', 'callBulwark']);
  assert.ok(bearing(casts[0][0]) > 0 && bearing(casts[1][0]) < 0, 'right of the middle, then left of it');
  assert.ok(Math.abs(bearing(casts[0][2]) - bearing(casts[0][0])) < 1e-6);
});

test('a thumb in its place walks while the other hand turns the camera or lands with it', () => {
  for (const order of ['camera first', 'together', 'stick first']) {
    const rig = createRig('phone');
    let camera;
    if (order === 'camera first') {
      camera = rig.down('canvas', 560, 120);
      camera.move(600, 120);
      rig.wait(200);
    }
    const stick = rig.down('canvas', 140, 285);
    if (order === 'stick first') rig.wait(20);
    camera ??= rig.down('canvas', 560, 120);
    stick.move(140, 240);
    camera.move(660, 120);
    rig.wait(20);
    assert.ok(rig.sent.some((c) => c.type === 'move' && c.z !== 0), `walks, ${order}`);
    assert.ok(rig.camera.some(([what]) => what === 'orbit'), `turns, ${order}`);
    assert.ok(!rig.camera.some(([what]) => what === 'zoom'), `no pinch, ${order}`);
    stick.up();
    camera.up();
  }
});

test('a two-finger tap pauses also with one finger in the stick\'s place', () => {
  for (const [a, b] of [[[140, 285], [470, 150]], [[470, 150], [140, 285]]]) {
    const rig = createRig('phone');
    const first = rig.down('canvas', ...a);
    const second = rig.down('canvas', ...b);
    first.up();
    second.up();
    assert.deepEqual(types(rig.take()).filter((t) => t !== 'move'), ['pause']);
  }
});

const PARTY = ['wolf', 'minotaur', 'naga', 'heron'];

/** `caster` looks up the screen, the others stand behind, to its left and to its right: none of them
 *  in the cone a tap searches for enemies. Each is short of something; a foe stands ahead if asked. */
function party(layout, caster, { foe = false } = {}) {
  const rig = createRig(layout);
  rig.dev('ai', { on: false });
  rig.dev('cooldowns', { off: true });
  rig.dev('remove', { side: 'ashen' });
  rig.tap(`party:${PARTY.indexOf(caster)}`);
  rig.step();
  const me = rig.me;
  rig.dev('set', { actor: me.id, yaw: 0 });
  const [back, left, right] = PARTY.filter((kind) => kind !== caster).map((kind) => rig.actor(kind));
  [[back, 0, -3], [left, 4, 0], [right, -4, 0]].forEach(([a, x, z]) => rig.dev('teleport', { actor: a.id, x: me.x + x, z: me.z + z }));
  rig.dev('set', { actor: back.id, hp: back.hpMax * 0.9, mana: back.manaMax * 0.8 });
  rig.dev('set', { actor: left.id, hp: left.hpMax * 0.3, mana: left.manaMax * 0.9 });
  rig.dev('set', { actor: right.id, hp: right.hpMax * 0.8, mana: right.manaMax * 0.1 });
  let enemy = null;
  if (foe) {
    rig.dev('spawn', { kind: 'reaver', x: me.x, z: me.z + 4 });
    enemy = rig.s.actors.find((a) => a.side === 'ashen');
  }
  rig.take();
  return { rig, enemy, back, left, right };
}

const castOf = (commands) => commands.find((c) => c.type === 'cast');

test('phone: a tap sends Moult to the most hurt and Pour to the lowest on mana, with a foe ahead or not', () => {
  for (const foe of [false, true]) {
    const moult = party('phone', 'heron', { foe });
    moult.rig.tap('4');
    assert.equal(castOf(moult.rig.take()).target, moult.left.id, `Moult, foe ${foe}`);

    const pour = party('phone', 'naga', { foe });
    const finger = pour.rig.down('att', 610, 236);
    pour.rig.wait(200);
    assert.equal(castOf(pour.rig.take(true)).target, pour.right.id, `Pour, foe ${foe}`);
    for (let i = 0; i < 30; i++) pour.rig.step();
    const aims = pour.rig.take(true).filter((c) => c.type === 'aim');
    assert.ok(aims.every((c) => c.target === pour.right.id), 'the held thread is not aimed at an enemy');
    finger.up();
  }
});

test('phone: Mirrorpool lands on the caster, a drag puts it where it is pulled', () => {
  const { rig, left } = party('phone', 'naga', { foe: true });
  rig.tap('4');
  assert.equal(castOf(rig.take()).target, rig.me.id);
  const finger = rig.down('4', 700, 200);
  finger.move(628, 200);                 // a full drag to the left of the screen: +x
  finger.up();
  const cast = castOf(rig.take());
  assert.equal(cast.target, undefined);
  assert.ok(cast.x > left.x && Math.abs(cast.z - rig.me.z) < 1e-6, `${cast.x},${cast.z}`);
});

test('phone: a drag sends Moult and Pour to the ally in that direction', () => {
  for (const [caster, button] of [['heron', '4'], ['naga', 'att']]) {
    const { rig, back, left, right } = party('phone', caster, { foe: true });
    for (const [to, ally] of [[[610, 280], back], [[570, 236], left], [[650, 240], right]]) {
      const finger = rig.down(button, 610, 236);
      finger.move(...to);
      finger.up();
      assert.equal(castOf(rig.take()).target, ally.id, `${caster} towards ${ally.kind}`);
      rig.step();
    }
  }
});

test('phone: a held spell dragged onto an ally is not taken off him by the release', () => {
  const { rig, left } = party('phone', 'heron', { foe: true });
  const finger = rig.down('3', 650, 330);
  finger.move(626, 330);                 // Stillpoint, pulled a third of its range to the left: onto him
  rig.wait(300);
  rig.step();
  const offHim = (c) => c.type === 'aim' && Math.hypot(c.x - left.x, c.z - left.z) > 0.5;
  assert.ok(!offHim({ type: 'aim', ...rig.input.ui.aim }), 'aimed at him');
  rig.take(true);
  rig.sim.step([]);                      // as boot.js: a tick runs, the lift lands before the next frame
  finger.up();
  rig.wait(16);
  assert.ok(!rig.take(true).some(offHim), 'no other aim goes out with the release');
  for (let i = 0; i < 2; i++) rig.step();
  assert.ok(rig.take(true).some(offHim), 'then the aim is free again');
});

test('desktop: an ally spell takes the ally under the cursor and leaves the enemy beside him', () => {
  const { rig, enemy, left } = party('desktop', 'naga', { foe: true });
  rig.dev('teleport', { actor: left.id, x: enemy.x + 0.5, z: enemy.z });
  rig.point(enemy.x * 100, enemy.z * 100);
  rig.wait(20);
  rig.take();
  rig.key('KeyQ');
  assert.equal(castOf(rig.take()).target, left.id);
  for (let i = 0; i < 5; i++) {
    rig.point(enemy.x * 100 - i, enemy.z * 100);
    rig.step();
  }
  assert.ok(rig.take(true).every((c) => c.type !== 'aim' || c.target !== enemy.id), 'held, it never aims at the enemy');
  rig.key('KeyQ', false);
  rig.tapKey('Space');
  rig.step();
  rig.take();
  rig.tapKey('KeyQ');
  rig.tap('canvas', enemy.x * 100, enemy.z * 100);
  assert.equal(onlyOne(rig, 'order').order.targetId, left.id, 'the queued order too');
});

test('an anchor can be aimed at and attacked, and gives way to an enemy', () => {
  for (const layout of ['desktop', 'phone']) {
    const rig = createRig(layout);
    rig.dev('ai', { on: false });
    rig.dev('remove', { side: 'ashen' });
    const me = rig.me;
    rig.dev('set', { actor: me.id, yaw: 0 });
    rig.dev('spawn', { kind: 'anchor', x: me.x, z: me.z + 5 });
    const anchor = rig.s.actors.find((a) => a.kind === 'anchor');
    rig.take();
    rig.tap('1');
    if (layout === 'phone') assert.equal(castOf(rig.take()).target, anchor.id, 'a tap takes it');
    rig.tap('pause');
    rig.step();
    rig.take();
    rig.tap('canvas', anchor.x * 100, anchor.z * 100);
    assert.deepEqual(onlyOne(rig, 'order').order, { kind: 'attack', targetId: anchor.id });
    rig.tap('pause');
    rig.step();
    rig.dev('spawn', { kind: 'reaver', x: anchor.x + 0.8, z: anchor.z + 0.5 });
    const enemy = rig.s.actors.find((a) => a.kind === 'reaver');
    rig.take();
    if (layout === 'desktop') {
      rig.point(anchor.x * 100, anchor.z * 100);
      rig.step();
      assert.equal(rig.input.ui.aim.targetId, enemy.id, 'the enemy beside it wins');
    } else {
      rig.tap('1');
      assert.equal(castOf(rig.take()).target, enemy.id, 'the enemy beside it wins');
    }
  }
});

test('phone: a tap sends Boltstep and Quakestep to the target, the other dashes straight ahead', () => {
  const dashes = [['frost', false], ['fire', false], ['storm', true], ['stone', true], ['void', false]];
  for (const [element, strikes] of dashes) {
    const rig = createRig('phone');
    rig.dev('ai', { on: false });
    rig.dev('cooldowns', { off: true });
    rig.dev('set', { actor: rig.me.id, yaw: 0, element });
    const me = rig.me;
    const foe = rig.foe(6);
    rig.dev('teleport', { actor: foe.id, x: me.x + 2, z: me.z + 6 });
    rig.take();
    rig.tap('4');
    const cast = castOf(rig.take());
    if (strikes) assert.equal(cast.target, foe.id, element);
    else {
      const { range } = rig.data.spells[rig.data.actors.wolf.spells[rig.data.actors.wolf.elements.indexOf(element) * 4 + 3]];
      assert.equal(cast.target, undefined, element);
      assert.ok(Math.abs(cast.z - me.z - range) < 1e-6 && Math.abs(cast.x - me.x) < 1e-6, `${element} ${cast.x},${cast.z}`);
    }
  }
});

test('a click that falls inside one tick still reaches the simulation as an attack', () => {
  for (const layout of ['desktop', 'phone']) {
    const rig = createRig(layout);
    const press = () => (layout === 'desktop' ? rig.tap('canvas', 500, 500) : rig.tap('basic'));
    press();
    rig.wait(50);                        // frames in which no tick runs
    assert.deepEqual(rig.take(), [{ type: 'basic', on: true }]);
    rig.step();
    assert.deepEqual(rig.take(), [{ type: 'basic', on: false }]);
    press();
    press();                             // a double click inside a tick is one press, ended once
    rig.step();
    assert.deepEqual(types(rig.take()), ['basic', 'basic', 'basic']);
  }
});
