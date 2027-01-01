// The heron that is built in code: her body, and the promises of her baked clips.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { data } from '../../src/data/index.js';

// The page maps `three` with an import map; here the same file is named by hand.
const three = new URL('../../vendor/three/build/three.module.js', import.meta.url).href;
registerHooks({ resolve: (name, context, next) => (name === 'three' ? { url: three, shortCircuit: true } : next(name, context)) });
const THREE = await import('three');
const { buildHeron, heronPlaceholder } = await import('../../src/chars/heron.js');
const { makePose, poseBones } = await import('../../src/chars/rig.js');
const { sampleClip } = await import('../../src/chars/sampler.js');

const model = buildHeron(data);
const { rig, clips } = model;

/** Where her joints are at `t` seconds of a clip. */
function at(name, t) {
  const q = rig.restQ.slice();
  const hips = rig.restP.slice(0, 3);
  const pose = makePose(rig);
  sampleClip(clips.get(name), t, q, hips);
  poseBones(rig, q, hips, pose);
  return (joint) => [...pose.p.subarray(rig.index(joint) * 3, rig.index(joint) * 3 + 3)];
}
const span = (place) => place('Wing_L')[0] - place('Wing_R')[0];

test('every clip of the table exists with its length, layer and loop', () => {
  for (const row of data.clips.required.heron) {
    const clip = clips.get(row.name);
    assert.ok(clip, row.name);
    assert.equal(clip.layer, row.layer, row.name);
    assert.equal(clip.loop, row.loop, row.name);
    if (!row.free) assert.equal(clip.dur, row.dur, row.name);
    if (!row.loop) continue;
    const [first, last] = [0, clip.frames - 1].map((f) => clip.bones.reduce((all, _, n) => [...all, ...clip.turns.subarray((n * clip.frames + f) * 4, (n * clip.frames + f) * 4 + 4)], []));
    first.forEach((v, i) => assert.ok(Math.abs(v - last[i]) < 80, `${row.name} does not close`));
  }
});

test('the release of every cast falls on the moment the simulation uses', () => {
  for (const id of ['pinions', 'reedbed', 'moult', 'crossing']) assert.ok(Math.abs(clips.get(id).at.release - data.spells[id].cast) < 1e-6, id);
});

test('she is as tall as the table says and every vertex hangs on a joint', () => {
  let top = 0;
  let low = 1;
  let triangles = 0;
  for (const { name, geometry } of model.levels.get(0)) {
    const { position, skinIndex, skinWeight, color, normal } = geometry.attributes;
    triangles += position.count / 3;
    for (let i = 0; i < position.count; i++) {
      top = Math.max(top, position.getY(i));
      low = Math.min(low, position.getY(i));
      assert.ok(skinIndex.getX(i) < rig.count, name);
      assert.ok(Math.abs(skinWeight.getX(i) + skinWeight.getY(i) - 1) < 1e-6);
      assert.ok([color.getX(i), normal.getX(i), position.getX(i)].every(Number.isFinite));
    }
  }
  assert.ok(Math.abs(top - data.actors.heron.h) < 0.12, `${top} m`);
  assert.ok(low > -0.02 && low < 0.03, `${low} m`);
  assert.ok(triangles < 9000, `${triangles} triangles`);
});

test('nothing in any clip is undefined or under the ground', () => {
  for (const [name, clip] of clips) {
    if (clip.layer === 'add') continue;
    for (let t = 0; t <= clip.dur; t += clip.dur / 12) {
      const place = at(name, t);
      for (const joint of ['Head', 'Beak_Tip', 'Toes_L', 'Toes_R', 'Hips', 'Cast_L', 'Cast_R']) {
        const [x, y, z] = place(joint);
        assert.ok([x, y, z].every(Number.isFinite), `${name} ${joint}`);
        assert.ok(y > -0.02, `${name} ${joint} at ${t.toFixed(2)}: ${y.toFixed(2)}`);
      }
    }
  }
});

test('her head stands still in the world for most of each step', () => {
  const { dur, speed } = clips.get('walk');
  const places = Array.from({ length: 61 }, (_, i) => at('walk', (i / 60) * dur)('Head')[2] + (i / 60) * dur * speed);
  const quiet = places.slice(1).filter((z, i) => Math.abs(z - places[i]) < 0.004).length;
  assert.ok(quiet >= 30, `${quiet} of 60`);
  assert.ok(places.at(-1) - places[0] > speed * dur * 0.9);
});

test('a planted foot does not slide', () => {
  for (const name of ['walk', 'run']) {
    const { dur, speed } = clips.get(name);
    const a = at(name, 0.02 * dur)('Toes_L')[2] + 0.02 * dur * speed;
    const b = at(name, 0.24 * dur)('Toes_L')[2] + 0.24 * dur * speed;
    assert.ok(Math.abs(a - b) < 0.05, `${name}: ${(b - a).toFixed(3)} m`);
  }
});

test('the wings are sleeves at rest and wide where she opens them', () => {
  assert.ok(span(at('idle', 0)) < 1.3);
  for (const [name, t] of [['moult', 0.16], ['crossing', 0.35], ['revived', 0.3], ['ritual_gather', 0.5]]) {
    assert.ok(span(at(name, t)) > 2.3, `${name}: ${span(at(name, t)).toFixed(2)} m from wing to wing`);
  }
});

test('the strike coils before it reaches out', () => {
  const z = [0, 0.09, 0.15].map((t) => at('strike', t)('Beak_Tip')[2]);
  assert.ok(z[1] < z[0] - 0.05 && z[2] > z[0] + 0.45, z.map((v) => v.toFixed(2)).join(' '));
});

/** The avatar with a renderer that draws nothing, and a clock to move it by. */
async function onStage() {
  const material = ({ glow } = {}) => ({ userData: { paint: { uPaintId: { value: 1 }, ...(glow && { uGlow: { value: new THREE.Color(glow.hex) } }) } }, dispose() {} });
  const frame = { now: 0, count: 0, tier: 'high', actor: () => null, distance: () => 8, of: () => ({ now: frame.now, ritual: null, slippery: false }) };
  const kit = {
    data, frame, bus: { emit() {} }, levels: () => [0, 1], shared: { time: { value: 0 }, wind: { x: 0, z: 0 } },
    world: { groundY: () => 0, normal: () => {}, waterDepth: () => 0, regionAt: () => 'lingmoor' },
    render: { makePaint: material, makeFx: material, caster() {}, solid: new THREE.Group(), fx: new THREE.Group() },
  };
  const view = {
    id: 1, kind: 'heron', side: 'party', element: 'lifedeath', x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, yaw: 0, pyaw: 0, moveYaw: 0, speed: 0,
    statuses: [], act: null, hold: null, shift: null, afterglow: null, ward: null, ritual: 0, coin: 'life', alive: true, down: false, airborne: false,
    swimming: false, targetId: 0, engaged: false, water: 0,
  };
  const avatar = (await heronPlaceholder(kit, 'heron'))(view);
  const run = (seconds, speed = 0) => {
    for (let i = 0; i < seconds * 60; i++) {
      frame.now += 1 / 60;
      frame.count++;
      view.pz = view.z;
      view.speed = speed;
      view.z += speed / 60;
      avatar.update(view, 1, 1 / 60);
    }
  };
  return { kit, view, avatar, run };
}

test('she draws a leg up when she has stood for long, and sets it down to walk', async () => {
  const { avatar, run } = await onStage();
  run(13);
  assert.ok(avatar.socket('Foot_R').y > 0.3 && avatar.socket('Foot_L').y < 0.1);
  run(0.1, 1);
  assert.equal(avatar.layers.playing('base'), null);
});

test('the lantern goes low when she falls, and nothing of her stays behind', async () => {
  const { kit, view, avatar, run } = await onStage();
  for (const name of ['Cast_L', 'Cast_R', 'Cast_Chest', 'Head', 'Hips', 'Foot_L', 'Foot_R', 'Beak_Tip', 'Lantern', 'Coin', 'Wing_L', 'Wing_R']) {
    assert.ok(avatar.sockets[name], name);
  }
  run(1);
  const bright = avatar.extra.lamp;
  view.down = true;
  run(2);
  assert.ok(avatar.extra.lamp < bright * 0.4 && avatar.socket('Head').y < 1.1);
  avatar.dispose();
  assert.equal(kit.render.solid.children.length + kit.render.fx.children.length, 0);
});
