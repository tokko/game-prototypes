// Draws characters into a grid of cells. run.mjs opens this page and calls window.check.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { depths } from './ground.js';
import { COATS, coatUniforms, paint } from './paint.js';
import { Pose, loadClips, read, upperMask } from './sampler.js';
import { selftest } from './selftest.js';
import { layTail } from './tail.js';

const BRACE = -0.165;   // the string at rest, in the space of the bow
const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('/vendor/three/examples/jsm/libs/draco/gltf/'));
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#8E7A70');
const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7A6258' }));
const grid = new THREE.GridHelper(20, 40, '#5A4840', '#6C564C');
grid.position.y = 0.002;
scene.add(ground, grid);

const VIEWS = {
  front: { yaw: 0, pitch: 4, dist: 6, fov: 25 }, quarter: { yaw: 38, pitch: 8, dist: 6, fov: 27, up: 0.55 },
  side: { yaw: 90, pitch: 4, dist: 6, fov: 25 }, back: { yaw: 180, pitch: 6, dist: 6, fov: 25 },
  quarterBack: { yaw: 205, pitch: 10, dist: 6, fov: 25 }, game: { yaw: 195, pitch: 22, dist: 9, fov: 19, up: 0.55 },
  face: { yaw: 25, pitch: 5, dist: 2.4, fov: 20, up: 0.88 }, crown: { yaw: 200, pitch: 25, dist: 2.6, fov: 30, up: 0.8 },
  hands: { yaw: 30, pitch: 5, dist: 2.6, fov: 34, up: 0.62 }, feet: { yaw: 60, pitch: 12, dist: 2.6, fov: 30, up: 0.1 },
  low: { yaw: 62, pitch: 6, dist: 6, fov: 24, up: 0.3 }
};

function camera(view, height, aspect, x = 0) {
  const v = VIEWS[view], cam = new THREE.PerspectiveCamera(v.fov * Math.max(1, height / 2.2), aspect, 0.1, 80);
  const yaw = THREE.MathUtils.degToRad(v.yaw), pitch = THREE.MathUtils.degToRad(v.pitch), y = height * (v.up ?? 0.5);
  cam.position.set(x + Math.sin(yaw) * Math.cos(pitch) * v.dist, y + Math.sin(pitch) * v.dist, Math.cos(yaw) * Math.cos(pitch) * v.dist);
  cam.lookAt(x, y, 0);
  return cam;
}

function approach(cam, bone, near) {
  const at = bone.getWorldPosition(new THREE.Vector3()), back = cam.getWorldDirection(new THREE.Vector3()).negate();
  cam.position.copy(at).addScaledVector(back, near);
}

async function texture(url) {
  const t = await new THREE.TextureLoader().loadAsync(url);
  t.flipY = false;
  return t;
}

async function loadLevel(entry, level, shared) {
  const { scene: root } = await loader.loadAsync(entry.path.replace('{level}', level));
  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const mesh of meshes) {
    mesh.frustumCulled = false;
    let m = mesh.material;
    if (shared && !m.map) m = shared[m.name];
    if (!m.userData.painted) {
      const coat = entry.coat && (mesh.name.endsWith('_body') ? entry.coat : mesh.name.endsWith('_all') ? entry.coatAll : null);
      paint(m, { coat, allFur: entry.robeCoat || (Boolean(entry.coat) && mesh.name.endsWith('_hair')), element: Boolean(mesh.geometry.attributes._glow) });
      m.userData.painted = true;
    }
    mesh.material = m;
  }
  const bones = [];
  root.traverse((o) => { if (o.isBone) bones.push(o); });
  return { root, meshes, bones };
}

const cache = new Map();
async function character(kind) {
  if (cache.has(kind)) return cache.get(kind);
  const setup = await (await fetch('./kinds.json')).json();
  const entry = { ...setup[kind] };
  if (entry.coat) { entry.coatAll = await texture(entry.coatAll); entry.coat = await texture(entry.coat); }
  const levels = {};
  for (const level of entry.levels) {
    const shared = level === entry.levels[2] ? Object.fromEntries(levels[entry.levels[1]].meshes.map((m) => [m.material.name, m.material])) : null;
    levels[level] = await loadLevel(entry, level, shared);
  }
  const c = { kind, entry, levels, clips: null };
  if (entry.weapons) await hold(c);
  if (entry.tail) c.tail = await (await fetch(entry.tail)).json();
  cache.set(kind, c);
  return c;
}

async function hold(c) {
  const { scene: all } = await loader.loadAsync('/assets/enemies/weapons.glb');
  all.traverse((o) => { if (o.isMesh && !o.material.userData.painted) { paint(o.material, { element: true }); o.material.userData.painted = true; } });
  for (const level of c.entry.levels.slice(0, 2)) {
    for (const [socket, name] of Object.entries(c.entry.weapons)) {
      c.levels[level].bones.find((b) => b.name === socket).add(all.getObjectByName(name).clone());
    }
  }
}

/** The two halves of the bow string run from the limbs to the string hand while it is behind the bow. */
function stringBow(level) {
  const bow = level.root.getObjectByName('Bow');
  if (!bow) return;
  const hand = bow.worldToLocal(level.root.getObjectByName('Focus').getWorldPosition(new THREE.Vector3()));
  const pulled = hand.z < BRACE && Math.abs(hand.x) < 0.35 && Math.abs(hand.y) < 0.3;
  const nock = pulled ? hand : new THREE.Vector3(0, 0, BRACE);
  for (const name of ['Bow_String_Upper', 'Bow_String_Lower']) {
    const half = bow.getObjectByName(name), way = nock.clone().sub(half.position);
    half.scale.set(1, way.length(), 1);
    half.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
  }
  const arrow = level.root.getObjectByName('Arrow');
  bow.add(arrow);
  arrow.visible = pulled;
  arrow.position.copy(nock);
  arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nock.clone().negate().normalize());
}

/** What the game does by code after the clips. */
function settle(c, level) {
  level.root.updateMatrixWorld(true);
  stringBow(level);
  if (!c.tail) return;
  layTail(level, c.tail);
  level.root.updateMatrixWorld(true);
}

async function clips(c) {
  if (c.clips) return c.clips;
  c.clips = [];
  for (const base of c.entry.clips) c.clips.push(await loadClips(`${base}.json`, `${base}.bin`));
  return c.clips;
}

const setOf = (c, name) => c.clips.find((s) => s.meta.clips[name]);

function sheet(columns, rows, w, h) {
  renderer.setPixelRatio(1);
  renderer.setSize(columns * w, rows * h);
  renderer.setScissorTest(true);
  return (column, row, cam) => {
    renderer.setViewport(column * w, (rows - 1 - row) * h, w, h);
    renderer.setScissor(column * w, (rows - 1 - row) * h, w, h);
    renderer.render(scene, cam);
  };
}

function only(level) {
  for (const c of cache.values()) {
    for (const l of Object.values(c.levels)) {
      scene.remove(l.root);
      if (l === level) coatUniforms.uElement.value.set(c.entry.element ?? '#8FD8FF');
    }
  }
  scene.add(level.root);
}

/** A second character ahead of the first, such as the victim of a hold: { kind, clip, z, y, phase }. `phase` (0 to 1) shifts its loop against the first one's. */
async function beside({ kind, clip, z, y = 0, phase = 0 }) {
  const c = await character(kind), l = c.levels[c.entry.levels[1]];
  await clips(c);
  const pose = new Pose(l.bones, c.clips[0].meta), stage = new THREE.Group();
  stage.position.set(0, y, z);
  stage.add(l.root);
  scene.add(stage);
  return {
    show(t) { pose.reset(); play(c, pose, l, { clip }, t + phase * setOf(c, clip).meta.clips[clip].dur); settle(c, l); },
    leave() { pose.reset(); scene.remove(stage); }
  };
}

const wear = (from, to = from, front = 1.1, show = 0) => {
  coatUniforms.uFrom.value = COATS[from].map((h) => new THREE.Color(h));
  coatUniforms.uTo.value = COATS[to].map((h) => new THREE.Color(h));
  coatUniforms.uFront.value = front;
  coatUniforms.uShow.value = show;
};

window.check = {
  /** Levels side by side as rows, views as columns. */
  async models({ kind, views, coat = 'frost', cell = [360, 460], levels, show = 0 }) {
    const c = await character(kind);
    const names = levels ?? c.entry.levels;
    const draw = sheet(views.length, names.length, ...cell);
    wear(coat, coat, 1.1, show);
    names.forEach((level, row) => {
      only(c.levels[level]);
      views.forEach((view, column) => draw(column, row, camera(view, c.entry.height, cell[0] / cell[1])));
    });
  },

  /** One row per coat, or per moment of a shift. */
  async coats({ kind, rows, views, level, cell = [360, 460] }) {
    const c = await character(kind);
    const draw = sheet(views.length, rows.length, ...cell);
    only(c.levels[level]);
    rows.forEach((r, row) => {
      wear(...r);
      views.forEach((view, column) => draw(column, row, camera(view, c.entry.height, cell[0] / cell[1])));
    });
  },

  /**
   * Eight frames of each clip. Each item: { clip, over } where `over` is the base clip below an upper or
   * additive one, `beside` a second character. A row per view. `on` names a bone the camera stays close to, `near` how far away it is.
   */
  async strips({ kind, items, views, level, coat = 'frost', cell = [230, 250], frames = 8, from = 0, to = 1, on, near = 1.2 }) {
    const c = await character(kind);
    await clips(c);
    const l = c.levels[level ?? c.entry.levels[1]];
    only(l);
    wear(coat);
    const draw = sheet(frames, items.length * views.length, ...cell);
    const pose = new Pose(l.bones, c.clips[0].meta);
    const info = [];
    for (const [n, item] of items.entries()) {
      const set = setOf(c, item.clip), clip = set.meta.clips[item.clip], other = item.beside && await beside(item.beside);
      for (let f = 0; f < frames; f++) {
        const t = clip.dur * (from + (to - from) * f / (clip.loop && to === 1 ? frames : frames - 1));
        pose.reset();
        play(c, pose, l, item, t);
        settle(c, l);
        other?.show(t);
        views.forEach((view, v) => {
          const cam = camera(view, c.entry.height, cell[0] / cell[1]);
          if (on) approach(cam, l.bones.find((b) => b.name === on), near);
          draw(f, n * views.length + v, cam);
        });
      }
      other?.leave();
      info.push({ clip: item.clip, dur: clip.dur, events: clip.events });
    }
    pose.reset();
    return info;
  },

  /** What goes below the ground in each clip, and how deep. */
  async ground({ kind, items }) {
    const c = await character(kind), sets = await clips(c), level = c.levels[c.entry.levels[1]], out = {};
    const names = items ?? [...new Set(sets.flatMap((s) => Object.keys(s.meta.clips)))];
    only(level);
    const pose = new Pose(level.bones, sets[0].meta);
    for (const name of names) {
      const found = depths(level, setOf(c, name).meta.clips[name], (t) => {
        pose.reset();
        play(c, pose, level, { clip: name }, t);
        settle(c, level);
      }, c.entry.robe && new RegExp(c.entry.robe));
      if (Object.keys(found).length) out[name] = found;
    }
    pose.reset();
    return out;
  },

  selftest: (options) => selftest({ character, clips, ground: window.check.ground, ...options }),
  read, texture
};

function play(c, pose, level, item, t) {
  const set = setOf(c, item.clip), clip = set.meta.clips[item.clip];
  if (clip.layer === 'base' || clip.layer === 'full') {
    pose.meta = set.meta;
    pose.apply(read(set, item.clip, t));
    return;
  }
  const under = setOf(c, item.over ?? 'idle');
  pose.meta = under.meta;
  pose.apply(read(under, item.over ?? 'idle', t));
  const mask = upperMask(level.root, set.meta.roles);
  if (item.upper) pose.apply(read(setOf(c, item.upper), item.upper, t), mask);
  if (clip.layer === 'add') mask.set(set.meta.roles.spine, 1);
  pose.apply(read(set, item.clip, t), mask, clip.layer === 'add');
}

window.ready = true;
