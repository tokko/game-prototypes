// A skinned character: one skeleton for all levels, clips, springs, feet on the ground, coat and marks.
// `skinnedKind` loads a kind and returns the function that builds its avatars (ARCHITECTURE.md 7).
import * as THREE from 'three';
import { DT, TICK } from '../core/constants.js';
import { angleDelta, clamp, damp, lerp } from '../core/math.js';
import { applyCoat, applyMarks, bodyPatch, bodyUniforms, coatUniforms, createCoatState } from './coat.js';
import { createDirector } from './director.js';
import { axisQ, mulQ } from './flat.js';
import { createGait } from './gait.js';
import { legOf, liftFoot } from './ik.js';
import { createLayers } from './layers.js';
import { loadModel } from './model.js';
import { boneMatrices, makePose, poseBones } from './rig.js';
import { createSprings } from './springs.js';

const DEG = Math.PI / 180;
const IDENTITY = new THREE.Matrix4();
const NO_STATUS = Object.freeze([]);
const CALM = 25;                 // metres beyond which cloth rests and enemies move at 15 Hz
const BLINKS = ['boltstep', 'riftwalk'];      // he is gone here and there again: cloth does not fly along
const DISSOLVE = { plain: [1.9, 1.2], wither: [0.2, 1.1], shatter: [0, 0] };   // seconds: start, length
const half = new Float32Array(4);
const tilt = new Float32Array(4);

/** Loads one kind. Returns null when its model or clips are missing, else `(view) => Avatar`. */
export async function skinnedKind(kit, kind, spec) {
  const party = kit.data.actors[kind].side === 'party';
  const model = spec.model ?? await loadModel(kit.assets, spec, kit.levels(party));
  if (!model || !['idle', 'walk', 'run'].every((name) => model.clips.has(name))) return null;
  return (view) => createSkinned(kit, kind, spec, model, view);
}

function createSkinned(kit, kind, spec, model, first) {
  const { render, data, world, shared } = kit;
  const { rig, clips } = model;
  const { id } = first;
  const row = data.actors[kind];
  const party = row.side === 'party';
  const order = data.actors.wolf.elements;

  const root = new THREE.Group();
  root.name = kind;
  root.userData.share = 'characters';
  const skeleton = new THREE.Skeleton(model.bones, model.inverses);
  skeleton.computeBoneTexture();
  skeleton.update = () => {};              // the matrices below are written straight from the pose
  const bounds = new THREE.Sphere(new THREE.Vector3(0, row.h * 0.5, 0), row.h * 1.05);

  // Uniforms, materials, meshes.
  const chest = model.rest(rig.names[rig.role('upperChest')]);
  const uniforms = {
    ...bodyUniforms(shared, { height: row.h, chest: chest[1] }),
    ...(spec.coat && coatUniforms(shared)),
    ...spec.uniforms?.(kit, model),
  };
  const materials = new Map();
  function materialOf(part) {
    if (!materials.has(part.name)) {
      const { variant, own, ...options } = spec.paint(part.name);
      const material = render.makePaint({
        map: part.map, orm: part.orm, normal: part.normal, alphaTest: part.alphaTest, ...options,
        patch: bodyPatch(variant, own ? { ...uniforms, ...own } : uniforms),
      });
      // The id of characters in the picture (contour, little blur), which the material takes from fur alone.
      const { paint } = material.userData;
      if (paint) paint.uPaintId.value = 0.5;
      materials.set(part.name, material);
    }
    return materials.get(part.name);
  }
  const levels = new Map();
  for (const [n, parts] of model.levels) {
    levels.set(n, parts.map((part) => {
      const mesh = new THREE.SkinnedMesh(part.geometry, materialOf(part));
      mesh.name = `${part.name}.${n}`;
      mesh.bindMode = THREE.DetachedBindMode;
      mesh.bind(skeleton, IDENTITY);
      mesh.boundingSphere = bounds;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.visible = false;
      root.add(mesh);
      return mesh;
    }));
  }

  const sockets = {};
  const sources = {};
  for (const [name, bone] of Object.entries(spec.sockets)) {
    const i = rig.index(bone);
    if (i < 0) continue;
    sockets[name] = new THREE.Object3D();
    sockets[name].name = name;
    root.add(sockets[name]);
    sources[name] = i;
  }

  // Motion.
  const layers = createLayers(rig, clips);
  const gait = createGait({ walk: clips.get('walk'), run: clips.get('run'), swim: clips.get('swim') ?? null });
  const pose = makePose(rig);
  const springs = createSprings(rig, spec.springs ?? [], spec.thighs);
  const legs = ['L', 'R'].map((side) => legOf(rig, side)).filter(Boolean);
  const lifts = legs.map(() => 0);
  const spine = ['spine', 'chest', 'upperChest'].map(rig.role);
  const neck = rig.role('neck');
  const head = rig.role('head');
  const points = spec.points.map(rig.index).filter((i) => i >= 0);
  const place = { x: 0, y: 0, z: 0, yaw: 0 };
  const wind = { x: 0, z: 0 };
  const normal = { x: 0, y: 1, z: 0 };
  let level = -1;
  let shadow = -1;
  let stopLeft = 0;
  let held = false;
  let sink = 0;
  let hang = 0;                    // how high the naga's coil holds him
  let lookYaw = 0;
  let lookPitch = 0;
  let fate = null;
  let ghost = null;
  let solved = false;
  let skipped = 0;

  const coat = spec.coat ? createCoatState(first.element ?? order[0]) : null;
  const director = createDirector(kind, data, {
    play: (clip, options) => layers.play(clip, options, kit.frame.now),
    stop: (layer, fade) => layers.stop(layer, kit.frame.now, fade),
    has: (clip) => clips.has(clip),
    playing: layers.playing,
  });

  /** Shows level `n`; `cast` is the level that throws the shadow, -1 for none. */
  function show(n, cast) {
    if (n === level && cast === shadow) return;
    level = n;
    shadow = cast;
    for (const [at, meshes] of levels) {
      for (const mesh of meshes) {
        mesh.visible = at === n || at === cast;
        mesh.castShadow = false;
        mesh.layers.set(0);
        if (at === cast) render.caster(mesh, { shadowOnly: at !== n });
      }
    }
    spec.shown?.(avatar, n);
  }

  function turnBone(bone, yaw, pitch) {
    if (bone < 0) return;
    pose.turned[bone] = 1;
    axisQ(0, 1, 0, yaw, half, 0);
    axisQ(1, 0, 0, pitch, tilt, 0);
    mulQ(half, 0, tilt, 0, pose.turn, bone * 4);
  }

  /** Hips to the course, chest to the aim, head to the target, and what a status does to the posture. */
  function posture(view, now, dt) {
    const free = !layers.playing('full') && !layers.playing('base');
    const hip = gait.hip;
    turnBone(rig.hips, hip, 0);
    const target = free && view.targetId ? kit.frame.actor(view.targetId) : null;
    let yaw = 0;
    let pitch = 0;
    if (target) {
      yaw = angleDelta(view.yaw, Math.atan2(target.x - place.x, target.z - place.z));
      if (Math.abs(yaw) > 105 * DEG) yaw = 0;
      else pitch = -Math.atan2(target.y + target.h * 0.75 - place.y - row.h * 0.9, Math.max(Math.hypot(target.x - place.x, target.z - place.z), 1));
    }
    for (const s of view.statuses) if (s.id === 'blinded') yaw = Math.sin(now * 5) * 0.8;
    lookYaw = damp(lookYaw, clamp(yaw, -70 * DEG, 70 * DEG), 8, dt);
    lookPitch = damp(lookPitch, clamp(pitch, -0.5, 0.4), 8, dt);
    const beat = (now + id * 0.37) % 1;
    const breath = 0.012 * Math.sin(now * 1.9 + id);
    const bow = uniforms.uHollow.value * 0.14 + uniforms.uWither.value * 0.3 + uniforms.uBurn.value * 0.3 * Math.exp(-beat * 9) + breath;
    for (const bone of spine) turnBone(bone, -hip / 3, bow / 3);
    turnBone(neck, lookYaw * 0.4, lookPitch * 0.4 + bow * 0.5);
    turnBone(head, lookYaw * 0.6, lookPitch * 0.6);
  }

  function feetOnGround(view, dt) {
    const on = legs.length && kit.frame.tier !== 'low' && !view.airborne && hang < 0.01 && gait.swimming === 0 && view.alive && !view.down;
    let lowest = 0;
    let highest = 0;
    const sin = Math.sin(place.yaw);
    const cos = Math.cos(place.yaw);
    for (let i = 0; i < legs.length; i++) {
      let want = 0;
      if (on) {
        const a = legs[i].ankle * 3;
        const x = place.x + pose.p[a] * cos + pose.p[a + 2] * sin;
        const z = place.z - pose.p[a] * sin + pose.p[a + 2] * cos;
        want = clamp(world.groundY(x, z) - place.y, -0.4, 0.4);
      }
      lifts[i] = damp(lifts[i], want, 25, dt);
      lowest = Math.min(lowest, lifts[i]);
      highest = Math.max(highest, Math.abs(lifts[i]));
    }
    sink = damp(sink, lowest, 14, dt);
    if (highest < 0.004) return;
    for (let i = 1; i < pose.p.length; i += 3) pose.p[i] += sink;
    if (on) world.normal(place.x, place.z, normal);
    const sx = -normal.x / normal.y;
    const sz = -normal.z / normal.y;
    for (let i = 0; i < legs.length; i++) {
      liftFoot(rig, legs[i], pose, layers.q, lifts[i] - sink, on ? sx * cos - sz * sin : 0, on ? sx * sin + sz * cos : 0);
    }
  }

  function solve(view, now, dt, far) {
    layers.update(now, gait);
    posture(view, now, dt);
    poseBones(rig, layers.q, layers.hips, pose);
    feetOnGround(view, dt);
    if (springs.count) {
      if (gait.jumped || far) springs.reset();
      wind.x = shared.wind.x;
      wind.z = shared.wind.z;
      const element = coat?.to;
      const stiff = element === 'storm' ? 1.6 : element === 'stone' ? 3 : 1;
      springs.update({
        q: layers.q, pose, place, dt, wind, solve: !far && (kit.frame.tier !== 'low' || (kit.frame.count + id) % 2 === 0),
        stiff: (group) => (group.mane ? stiff : 1),
        weight: 1 - gait.swimming,
      });
    }
    spec.solve?.(avatar, view, dt);
    boneMatrices(rig, pose, skeleton.boneMatrices);
    spec.settle?.(avatar, skeleton.boneMatrices);
    skeleton.boneTexture.needsUpdate = true;
    for (const name in sources) {
      const i = sources[name];
      sockets[name].position.fromArray(pose.p, i * 3);
      sockets[name].quaternion.fromArray(pose.q, i * 4);
    }
  }

  function footsteps(view, now) {
    if (!gait.steps || !party && kit.frame.distance(place) > CALM) return;
    for (let i = 0; i < 2; i++) {
      if (!(gait.steps & (1 << i))) continue;
      const foot = i ? 'R' : 'L';
      const at = avatar.socket(`Foot_${foot}`);
      const wet = world.waterDepth(at.x, at.z) > 0.03;
      kit.bus.emit({
        type: 'footstep', tick: Math.round(now * TICK), time: now, local: true, actor: id, foot,
        x: at.x, y: world.groundY(at.x, at.z), z: at.z, element: view.element, ground: wet ? 'water' : world.regionAt(at.x, at.z),
      });
    }
  }

  function vanish(now) {
    if (!fate) return;
    const [start, length] = DISSOLVE[fate.way] ?? DISSOLVE.plain;
    const k = length ? clamp((now - fate.at - start) / length, 0, 1) : 1;
    uniforms.uGone.value = k;
    root.visible = k < 1;
    avatar.gone = k >= 1;
  }

  const avatar = {
    id, kind, root, height: row.h, radius: row.r, sockets, show, pose, rig, uniforms, layers, gait,
    /** Room for what a kind adds. */
    extra: {},
    /** True once a dead body has dissolved. */
    gone: false,
    get dying() { return fate !== null; },
    socket(name, out = new THREE.Vector3()) {
      const i = (sources[name] ?? sources.Cast_Chest ?? rig.role('upperChest')) * 3;
      const sin = Math.sin(place.yaw);
      const cos = Math.cos(place.yaw);
      const { p } = pose;
      out.x = place.x + p[i] * cos + p[i + 2] * sin;
      out.y = place.y + p[i + 1];
      out.z = place.z - p[i] * sin + p[i + 2] * cos;
      return out;
    },
    bonePoints(out) {
      const sin = Math.sin(place.yaw);
      const cos = Math.cos(place.yaw);
      const { p } = pose;
      const count = Math.min(points.length, 24);
      for (let n = 0; n < count; n++) {
        const i = points[n] * 3;
        out[n * 3] = place.x + p[i] * cos + p[i + 2] * sin;
        out[n * 3 + 1] = place.y + p[i + 1];
        out[n * 3 + 2] = place.z - p[i] * sin + p[i + 2] * cos;
      }
      return count;
    },
    play(clip, options) { layers.play(clip, options, kit.frame.now); },
    stop(layer) { for (const name of layer ? [layer] : ['base', 'full', 'upper', 'add']) layers.stop(name, kit.frame.now); },
    has: (clip) => clips.has(clip),
    freeze(seconds) { stopLeft = Math.max(stopLeft, seconds); },
    on(event) {
      if (event.type === 'death') fate ??= { way: event.way, at: event.time };
      else {
        if (event.type.startsWith('mobility.') && BLINKS.some((name) => event.spell.endsWith(name))) springs.reset();
        director.on(event);
      }
    },
    /** `view` is null for a body that has left the simulation and still has to fall and dissolve. */
    update(view, alpha, dt) {
      const { now } = kit.frame;
      if (view) {
        place.x = lerp(view.px, view.x, alpha);
        place.y = lerp(view.py, view.y, alpha);
        place.z = lerp(view.pz, view.z, alpha);
        place.yaw = view.pyaw + angleDelta(view.pyaw, view.yaw) * alpha;
        const { hold } = view;
        const lifted = hold?.role === 'held' && (hold.phase === 'hold' || (hold.phase === 'wind' && hold.until - now < 0.15));
        hang = damp(hang, lifted ? row.coil?.lift ?? 0 : 0, 14, dt);
        place.y += hang;
        if (gait.swimming > 0) place.y = lerp(place.y, view.y + view.water - spec.swimDepth, gait.swimming);
      } else {
        view = ghost ??= {
          id, kind, side: row.side, element: coat?.to ?? null, yaw: place.yaw, moveYaw: place.yaw, speed: 0, statuses: NO_STATUS,
          act: null, hold: null, shift: null, afterglow: null, ward: null, alive: false, down: false, airborne: false, swimming: false, targetId: 0,
        };
      }
      if (!view.alive) fate ??= { way: 'plain', at: now };
      root.position.set(place.x, place.y, place.z);
      root.rotation.y = place.yaw;

      gait.update({ x: place.x, z: place.z, yaw: view.yaw, moveYaw: view.moveYaw, speed: view.speed, swimming: view.swimming, free: !director.busy, dt });
      if (dt > 0 || level < 0) director.update(view, kit.frame.of(view));

      const distance = kit.frame.distance(place);
      const far = distance > CALM;
      stopLeft -= dt;
      let stops = stopLeft > 0 || fate?.way === 'wither';
      for (const s of view.statuses) {
        if (s.id === 'frozen' || s.id === 'stasis') stops = view.alive && !view.down;
        // Charged: a two-frame freeze every 0.6 s, together with the yellow rim of the shader.
        else if (s.id === 'charge' && now % 0.6 < 2 * DT) stops = true;
      }
      if (held && !stops) layers.resume(0.08);
      held = stops;
      const rests = far && !party && ++skipped % 4 !== 0;
      if (!solved || (!stops && !rests)) solve(view, now, far && !party ? dt * 4 : dt, far);
      solved = true;

      applyMarks(uniforms, view, dt || DT);
      if (coat) applyCoat(uniforms, coat.update(view, now, dt), view, now, dt, order);
      spec.update?.(avatar, view, dt);
      footsteps(view, now);
      vanish(now);
    },
    dispose() {
      render.solid.remove(root);
      spec.dispose?.(avatar);
      for (const material of materials.values()) material.dispose();
      skeleton.dispose();
    },
  };
  spec.build?.(avatar, first);
  render.solid.add(root);
  return avatar;
}
