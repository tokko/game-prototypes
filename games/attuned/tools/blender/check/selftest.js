// The assertions of package P02: what the game relies on in every character file.
import * as THREE from 'three';
import { clips as table } from '../../../src/data/clips.js';
import { Pose, read } from './sampler.js';

const LEVEL_KB = {   // TECH.md 7.2; 15 % over is allowed
  wolf: { L0: 1472, L1: 606, L2: 436 }, minotaur: { L0: 1717, L1: 647, L2: 460 }, naga: { L0: 1610, L1: 633, L2: 526 }
};
const TRIANGLES = { E0: 22000, E1: 6000, E2: 2500 };   // TECH.md 12; 2 % over is allowed
const SLIDE = 0.04;   // metres a planted foot may slip in one step
const SNAP = { walk: { turn: 15, move: 0.15 }, run: { turn: 35, move: 0.2 } };   // degrees and metres a foot may go in a frame of 1/30 s
const NEAR = 0.03;    // of the range: the lowest value of a thinned level may lie between two vertices
const SUNK = 0.08;    // metres anything but loose cloth may go through the ground: claws dig, fur gives way
const LIFTED = ['swim', 'mob_phoenix', 'mob_quake', 'bound', 'float'];   // the game lifts the origin of these, or it is water
const ATTRIBUTES = ['position', 'normal', 'uv', 'skinIndex', 'skinWeight', '_glow', '_sash', '_chest', '_manet', '_maneh'];

export async function selftest({ character, clips, ground, kind }) {
  const c = await character(kind);
  const failures = [], facts = {};
  const check = (ok, text) => { if (!ok) failures.push(text); };
  const [first, ...others] = c.entry.levels.map((name) => ({ name, ...c.levels[name] }));

  const skins = (level) => level.meshes.filter((m) => m.isSkinnedMesh);
  const skeletonOf = (level) => skins(level)[0].skeleton;
  const bones = skeletonOf(first).bones.map((b) => b.name), inverses = skeletonOf(first).boneInverses;
  facts.bones = bones.length;
  for (const level of [first, ...others]) {
    for (const mesh of skins(level)) {
      const names = mesh.skeleton.bones.map((b) => b.name);
      check(names.join() === bones.join(), `${level.name} ${mesh.name}: other bones or order`);
      const off = Math.max(...mesh.skeleton.boneInverses.map((m, i) => Math.max(...m.elements.map((e, k) => Math.abs(e - inverses[i].elements[k])))));
      check(off < 1e-5, `${level.name} ${mesh.name}: inverse binds differ by ${off}`);
    }
    for (const mesh of level.meshes) {
      const extra = Object.keys(mesh.geometry.attributes).filter((name) => !ATTRIBUTES.includes(name));
      check(!extra.length, `${level.name} ${mesh.name}: left over ${extra}`);
      check(!mesh.material.vertexColors, `${level.name} ${mesh.name}: vertex colours tint it`);
    }
    facts[level.name] = {
      meshes: level.meshes.map((m) => m.name), triangles: level.meshes.reduce((n, m) => n + m.geometry.index.count / 3, 0),
      maps: [...new Set(level.meshes.map((m) => m.material.map?.image?.width))]
    };
  }
  for (const name of c.entry.nodes ?? []) {
    for (const level of [first, ...others]) check(level.root.getObjectByName(name)?.isMesh, `${level.name}: no node ${name}`);
  }
  for (const name of c.entry.sockets) check(bones.includes(name) || first.bones.some((b) => b.name === name), `socket ${name} is missing`);

  for (const [name, top] of Object.entries(c.entry.attributes ?? {})) {
    for (const level of [first, ...others]) {
      let low = Infinity, high = -Infinity;
      for (const mesh of skins(level)) {
        const a = mesh.geometry.getAttribute(name);
        check(Boolean(a), `${level.name} ${mesh.name}: no ${name}`);
        for (let i = 0; a && i < a.count; i++) { low = Math.min(low, a.getX(i)); high = Math.max(high, a.getX(i)); }
      }
      check(Math.abs(low) < NEAR && Math.abs(high - top) < NEAR, `${level.name} ${name} spans ${low} to ${high}`);
      (facts.attributes ??= {})[`${level.name}.${name}`] = [low, high];
    }
  }
  if (c.entry.mergedLevels) {
    for (const level of others) check(skins(level).length === c.entry.mergedLevels, `${level.name}: ${skins(level).length} meshes`);
  }

  for (const { name } of [first, ...others]) {
    check(!(facts[name].triangles > TRIANGLES[name] * 1.02), `${name}: ${facts[name].triangles} triangles`);
  }

  if (LEVEL_KB[kind]) {
    for (const { name } of [first, ...others]) {
      const kb = (await (await fetch(c.entry.path.replace('{level}', name))).arrayBuffer()).byteLength / 1024;
      check(kb < LEVEL_KB[kind][name] * 1.15, `${name}: ${kb.toFixed(0)} KB`);
      facts[name].kb = Math.round(kb);
    }
  }

  const sets = await clips(c), setOf = (name) => sets.find((s) => s.meta.clips[name]);
  for (const set of sets) {
    for (const name of [...set.meta.bones, ...Object.values(set.meta.roles)]) {
      check(first.bones.some((b) => b.name === name), `bone ${name} of ${set.meta.kind}.clips is not in the model`);
    }
  }
  let seen = 0;
  for (const { name, dur, loop, layer, free, release } of table.required[kind]) {
    const clip = setOf(name)?.meta.clips[name];
    if (!clip) { check(false, `clip ${name} is missing`); continue; }
    seen++;
    check(free || Math.abs(clip.dur - dur) <= 0.02, `${name}: ${clip.dur} s instead of ${dur}`);
    check(clip.layer === layer, `${name}: layer ${clip.layer} instead of ${layer}`);
    check(clip.loop === loop, `${name}: loop ${clip.loop}`);
    check(!release || clip.events.some((e) => e.name === 'release' && Math.abs(e.t - release) < 0.02), `${name}: release is not at ${release}`);
  }
  for (const name of sets[0].meta.roles.toesL ? ['walk', 'run'] : []) {
    const slide = slip(first, setOf(name), name);
    check(slide < SLIDE, `${name}: a foot slips ${slide.toFixed(3)} m`);
    (facts.slip ??= {})[name] = Number(slide.toFixed(3));
    const { turn, move } = snap(first, setOf(name), name);
    check(turn < Math.max(SNAP[name].turn, c.entry.snapTurn ?? 0), `${name}: a foot turns ${turn.toFixed(0)} degrees in a frame`);
    check(move < SNAP[name].move, `${name}: a foot jumps ${move.toFixed(2)} m in a frame`);
    (facts.snap ??= {})[name] = [Number(turn.toFixed(1)), Number(move.toFixed(3))];
  }
  for (const [name, parts] of Object.entries(await ground({ kind }))) {
    const [part, { y, t }] = Object.entries(parts).sort((a, b) => a[1].y - b[1].y)[0];
    check(LIFTED.includes(name) || y > -SUNK, `${name}: ${part} is ${-y} m in the ground at ${t} s`);
    (facts.ground ??= {})[name] = `${part} ${y}`;
  }
  facts.clips = seen;
  return { kind, failures, facts };
}

/** The fastest a foot turns and travels from one frame to the next, seen from the body. */
function snap(level, set, name) {
  const clip = set.meta.clips[name], pose = new Pose(level.bones, set.meta), frames = Math.round(clip.dur * 30);
  let turn = 0, move = 0;
  for (const side of ['L', 'R']) {
    const foot = level.bones.find((b) => b.name === set.meta.roles[`foot${side}`]);
    let before = null;
    for (let i = 0; i <= frames; i++) {
      pose.reset();
      pose.apply(read(set, name, clip.dur * i / frames));
      level.root.updateMatrixWorld(true);
      const now = { at: foot.getWorldPosition(new THREE.Vector3()), to: foot.getWorldQuaternion(new THREE.Quaternion()) };
      if (before) {
        turn = Math.max(turn, THREE.MathUtils.radToDeg(before.to.angleTo(now.to)));
        move = Math.max(move, before.at.distanceTo(now.at));
      }
      before = now;
    }
  }
  pose.reset();
  return { turn, move };
}

/** How far the ball of a foot moves over the ground while it carries the body, at the clip's own speed. */
function slip(level, set, name) {
  const clip = set.meta.clips[name], pose = new Pose(level.bones, set.meta), steps = 120;
  let worst = 0;
  for (const side of ['L', 'R']) {
    const ball = level.bones.find((b) => b.name === set.meta.roles[`toes${side}`]), path = [];
    for (let i = 0; i < steps; i++) {
      const t = clip.dur * i / steps;
      pose.reset();
      pose.apply(read(set, name, t));
      level.root.updateMatrixWorld(true);
      path.push(ball.getWorldPosition(new THREE.Vector3()));
    }
    const low = Math.min(...path.map((p) => p.y)), down = path.map((p) => p.y < low + 0.008);
    const start = path.findIndex((_, i) => down[i] && !down[(i + steps - 1) % steps]);
    let near = Infinity, far = -Infinity;
    for (let k = 0; k < steps && down[(start + k) % steps]; k++) {
      const z = path[(start + k) % steps].z + clip.speed * clip.dur * k / steps;
      near = Math.min(near, z);
      far = Math.max(far, z);
    }
    worst = Math.max(worst, far - near);
  }
  pose.reset();
  return worst;
}
