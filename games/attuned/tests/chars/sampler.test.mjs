// Clips, layers and legs on the real files: what a player would see as sliding feet, a broken run or a jump.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { data } from '../../src/data/index.js';
import { createGait } from '../../src/chars/gait.js';
import { createLayers } from '../../src/chars/layers.js';
import { isBelow, makePose, makeRig, poseBones } from '../../src/chars/rig.js';
import { readClips, sampleClip } from '../../src/chars/sampler.js';
import { createSprings } from '../../src/chars/springs.js';

const DT = 1 / 60;
const file = (path) => new URL(`../../assets/${path}`, import.meta.url);

function readSet(path) {
  const set = JSON.parse(readFileSync(file(path.replace('.bin', '.json')), 'utf8'));
  const bin = readFileSync(file(path));
  return { ...set, bin: bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) };
}

/** The skeleton of a .glb file, without its bind pose. */
function readRig(path, roles) {
  const glb = readFileSync(file(path));
  const { nodes, skins } = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
  const { joints } = skins[0];
  return makeRig(joints.map((node) => {
    const { name, translation = [0, 0, 0], rotation = [0, 0, 0, 1] } = nodes[node];
    return {
      name, parent: joints.findIndex((j) => nodes[j].children?.includes(node)), p: translation, q: rotation,
      bindP: [0, 0, 0], bindQ: [0, 0, 0, 1],
    };
  }), roles);
}

function load(kind) {
  const party = kind === 'wolf';
  const sets = (party ? ['chars/wolf'] : [`enemies/${kind}`, 'enemies/ashen']).map((path) => readSet(`${path}.clips.bin`));
  const rig = readRig(party ? 'chars/wolf.L1.glb' : `enemies/${kind}.E1.glb`, sets[0].roles);
  return { rig, clips: readClips(sets, rig) };
}

const kinds = ['wolf', 'reaver', 'bowman', 'brute', 'hexer', 'ritualist', 'magister'].filter((kind) => (
  existsSync(file(kind === 'wolf' ? 'chars/wolf.clips.bin' : `enemies/${kind}.clips.bin`))
  && existsSync(file(kind === 'wolf' ? 'chars/wolf.L1.glb' : `enemies/${kind}.E1.glb`))));
const loaded = new Map(kinds.map((kind) => [kind, load(kind)]));
const wolf = loaded.get('wolf');

/** Runs straight ahead for `ticks`; `each` sees the pose of every tick. `at` starts clips: { tick: (layers, now) }. */
function run({ rig, clips }, { ticks, speed, at = {}, each }) {
  const layers = createLayers(rig, clips);
  const gait = createGait({ walk: clips.get('walk'), run: clips.get('run') });
  const pose = makePose(rig);
  for (let i = 0; i < ticks; i++) {
    const now = i * DT;
    at[i]?.(layers, now);
    gait.update({ x: 0, z: i * speed * DT, yaw: 0, moveYaw: 0, speed, swimming: false, free: !layers.playing('full'), dt: DT });
    layers.update(now, gait);
    poseBones(rig, layers.q, layers.hips, pose);
    each({ tick: i, now, layers, gait, pose, z: i * speed * DT });
  }
}

const turnBetween = (a, b, i) => 2 * Math.acos(Math.min(1, Math.abs(a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3])));

test('a clip gives unit turns at any time, and a loop closes', () => {
  for (const [kind, { rig, clips }] of loaded) {
    const q = new Float32Array(rig.restQ);
    const end = new Float32Array(rig.restQ);
    for (const clip of clips.values()) {
      for (const t of [-1, 0, clip.dur * 0.37, clip.dur, clip.dur + 9]) {
        sampleClip(clip, t, q, null);
        for (const bone of clip.bones) {
          if (bone < 0) continue;
          const n = Math.hypot(...q.subarray(bone * 4, bone * 4 + 4));
          assert.ok(Math.abs(n - 1) < 1e-4, `${kind} ${clip.name}: ${n}`);
        }
      }
      if (!clip.loop) continue;
      sampleClip(clip, 0, q, null);
      sampleClip(clip, clip.dur - 1e-4, end, null);
      for (const bone of clip.bones) if (bone >= 0) assert.ok(turnBetween(q, end, bone * 4) < 0.06, `${kind} ${clip.name}: ${rig.names[bone]} jumps`);
    }
  }
});

test('feet slide less than 4 cm per step at run speed', () => {
  for (const [kind, set] of loaded) {
    const speed = data.actors[kind].run;
    for (const side of ['L', 'R']) {
      const toe = set.rig.role(`toes${side}`) * 3;
      const path = [];
      run(set, { ticks: 240, speed, each: ({ tick, pose, z }) => { if (tick > 60) path.push([pose.p[toe], pose.p[toe + 1], pose.p[toe + 2] + z]); } });
      // A foot stands for about a quarter of the cycle, so the middle of that quarter is the height of standing.
      const floor = path.map((p) => p[1]).sort((a, b) => a - b)[Math.floor(path.length * 0.12)] + 0.008;
      let step = [];
      let steps = 0;
      for (const p of path) {
        if (p[1] < floor) {
          step.push(p);
          continue;
        }
        if (step.length > 2) {
          steps++;
          // The first tick on the ground still belongs to the landing.
          const slide = Math.max(...step.slice(1).map((a) => Math.hypot(a[0] - step[1][0], a[2] - step[1][2])));
          assert.ok(slide < 0.04, `${kind} ${side}: ${(slide * 100).toFixed(1)} cm`);
        }
        step = [];
      }
      assert.ok(steps >= 3, `${kind} ${side}: only ${steps} steps found`);
    }
  }
});

test('casts and shifts leave the running legs alone', () => {
  const { rig, clips } = wolf;
  const legs = [...rig.names.keys()].filter((i) => isBelow(rig, i, rig.role('upperLegL')) || isBelow(rig, i, rig.role('upperLegR')));
  const plain = [];
  run(wolf, { ticks: 90, speed: 5.6, each: ({ layers }) => plain.push(Float32Array.from(layers.q)) });
  for (const clip of clips.values()) {
    if (clip.layer !== 'upper' && clip.layer !== 'add') continue;
    run(wolf, {
      ticks: 90, speed: 5.6, at: { 30: (layers, now) => layers.play(clip.name, { releaseAt: now + 0.2 }, now) },
      each: ({ tick, layers }) => {
        for (const i of legs) assert.ok(turnBetween(layers.q, plain[tick], i * 4) < 0.01, `${clip.name} moves ${rig.names[i]}`);
      },
    });
  }
});

test('the release mark of a clip falls on the release of the spell', () => {
  const { rig, clips } = wolf;
  const want = new Float32Array(rig.restQ);
  const hand = rig.role('handR');
  for (const tell of [0.12, 0.2, 0.35]) {
    const clip = clips.get('throw_overarm');
    run(wolf, {
      ticks: 80, speed: 0, at: { 30: (layers, now) => layers.play(clip.name, { releaseAt: now + tell, fade: 0.05 }, now) },
      each: ({ now, layers }) => {
        if (Math.abs(now - 30 * DT - tell) > DT / 2) return;
        sampleClip(clip, clip.at.release + (now - 30 * DT - tell), want, null);
        for (let i = hand; i !== rig.role('upperChest'); i = rig.parents[i]) assert.ok(turnBetween(layers.q, want, i * 4) < 0.1, `${tell}: ${rig.names[i]}`);
      },
    });
  }
});

test('no change of clip makes a limb jump', () => {
  const { rig, clips } = wolf;
  const limbs = ['upperArmL', 'lowerArmL', 'upperArmR', 'lowerArmR', 'upperLegL', 'lowerLegL', 'upperLegR', 'lowerLegR', 'spine', 'head'].map(rig.role);
  const before = new Float32Array(rig.count * 4);
  const changes = new Set([30, 40]);
  for (const name of ['throw_overarm', 'stagger', 'mob_glissade', 'beam_hold']) {
    run(wolf, {
      ticks: 120, speed: 5.6, at: {
        30: (layers, now) => layers.play(name, {}, now),
        40: (layers, now) => layers.stop(clips.get(name).layer, now, 0.12),
      },
      each: ({ tick, layers }) => {
        if (changes.has(tick)) for (const i of limbs) assert.ok(turnBetween(layers.q, before, i * 4) < 0.3, `${name} at ${tick}: ${rig.names[i]}`);
        before.set(layers.q);
      },
    });
  }
});

// The mane and the kilt as in src/chars/skinned/wolf.js.
const SKIRT = Array.from({ length: 8 }, (_, i) => [1, 2, 3].map((k) => `Skirt_${i}_${k}`));
const clothOf = (rig) => createSprings(rig, [
  { bones: [['ManeBack1', 'ManeBack2', 'ManeBack3']], stiffness: 90, damping: 12, gravity: 2, air: 1.6, swing: 0.8 },
  { thighs: true, bones: SKIRT, stiffness: 60, damping: 13, gravity: 6, air: 0.45, swing: 0.7 },
], { thighs: [['UpperLeg_L', 'LowerLeg_L'], ['UpperLeg_R', 'LowerLeg_R']], radius: 0.18 });
const CALM = { wind: { x: 0, z: 0 }, stiff: () => 1, dt: DT };

test('the kilt stays down at a start, at a stop and in a dash', () => {
  const { rig, clips } = wolf;
  const ends = SKIRT.map((chain) => [rig.index(chain[0]) * 3, rig.index(chain[2]) * 3]);
  const paces = { start: (t) => (t < 30 ? 0 : 5.6), stop: (t) => (t < 90 ? 5.6 : 0), dash: (t) => (t >= 30 && t < 38 ? 90 : 0) };
  for (const [name, pace] of Object.entries(paces)) {
    const layers = createLayers(rig, clips);
    const gait = createGait({ walk: clips.get('walk'), run: clips.get('run') });
    const pose = makePose(rig);
    const springs = clothOf(rig);
    const place = { x: 0, y: 0, z: 0, yaw: 0 };
    for (let tick = 0; tick < 160; tick++) {
      place.z += pace(tick) * DT;
      gait.update({ ...place, moveYaw: 0, speed: Math.min(pace(tick), 5.6), swimming: false, free: true, dt: DT });
      layers.update(tick * DT, gait);
      poseBones(rig, layers.q, layers.hips, pose);
      springs.update({ ...CALM, q: layers.q, pose, place });
      const tilts = ends.map(([a, b]) => {
        const [x, y, z] = [0, 1, 2].map((c) => pose.p[b + c] - pose.p[a + c]);
        return Math.atan2(Math.hypot(x, z), -y) * 57.3;
      });
      const mean = tilts.reduce((sum, tilt) => sum + tilt, 0) / tilts.length;
      assert.ok(mean < 65, `${name}: ${mean.toFixed(0)} degrees at tick ${tick}`);
    }
  }
});

test('a pose takes less than 0.15 ms', () => {
  const { rig } = wolf;
  const springs = clothOf(rig);
  const place = { x: 0, y: 0, z: 0, yaw: 0 };
  const times = [];
  run(wolf, {
    ticks: 1500, speed: 5.6, at: { 100: (layers, now) => layers.play('beam_hold', {}, now) },
    each: ({ layers, pose }) => {
      springs.update({ ...CALM, q: layers.q, pose, place });
      times.push(performance.now());
    },
  });
  const spent = times.slice(301).map((t, i) => t - times[300 + i]).sort((a, b) => a - b);
  assert.ok(spent[spent.length >> 1] < 0.15, `${spent[spent.length >> 1].toFixed(3)} ms`);
});
