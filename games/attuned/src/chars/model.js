// Loads the levels and clips of one kind and prepares what its avatars share: rig, geometry, textures.
import * as THREE from 'three';
import { makeRig } from './rig.js';
import { readClips } from './sampler.js';

const at = new THREE.Vector3();
const turn = new THREE.Quaternion();
const size = new THREE.Vector3();

function readRig(skeleton, roles) {
  const { bones, boneInverses } = skeleton;
  return makeRig(bones.map((bone, i) => {
    boneInverses[i].decompose(at, turn, size);
    return {
      name: bone.name, parent: bones.indexOf(bone.parent),
      p: bone.position.toArray(), q: bone.quaternion.toArray(), bindP: at.toArray(), bindQ: turn.toArray(),
    };
  }), roles);
}

/** 1 on vertices that hang on a bone whose name starts with `prefix`, otherwise 0. */
function markBones(geometry, bones, prefix) {
  const { skinIndex, skinWeight, position } = geometry.attributes;
  const values = new Float32Array(position.count);
  for (let v = 0; v < position.count; v++) {
    for (let k = 0; k < 4; k++) {
      if (bones[skinIndex.getComponent(v, k)].name.startsWith(prefix)) values[v] += skinWeight.getComponent(v, k);
    }
  }
  return new THREE.BufferAttribute(values, 1);
}

/** Rest-pose distance from the chest, 0..1, for models that were exported without it. */
function addChest(geometry, chest) {
  const { position } = geometry.attributes;
  const values = Float32Array.from({ length: position.count }, (_, v) => at.fromBufferAttribute(position, v).distanceTo(chest));
  const far = values.reduce((a, b) => Math.max(a, b), 0);
  geometry.setAttribute('_chest', new THREE.BufferAttribute(values.map((d) => d / far), 1));
  for (const name of ['_manet', '_maneh']) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(position.count), 1));
}

/** A copy of an occlusion texture (red channel) that is nowhere darker than `least`. */
function liftOcclusion(texture, least) {
  const { image } = texture;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const pen = canvas.getContext('2d');
  pen.drawImage(image, 0, 0);
  pen.globalCompositeOperation = 'lighten';
  pen.fillStyle = `rgb(${Math.round(least * 255)}, 0, 0)`;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  const lifted = texture.clone();
  lifted.source = new THREE.Source(canvas);
  lifted.needsUpdate = true;
  return lifted;
}

function readParts(gltf, rig, { gem, coated, occlusion }) {
  const parts = [];
  gltf.scene.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    const { bones } = mesh.skeleton;
    if (bones.some((bone, i) => bone.name !== rig.names[i])) throw new Error(`${mesh.name}: its bones differ from those of the first level`);
    if (gem) mesh.geometry.setAttribute('gem', markBones(mesh.geometry, bones, gem));
    if (coated && !mesh.geometry.attributes._chest) {
      const chest = rig.role('upperChest') * 3;
      addChest(mesh.geometry, new THREE.Vector3(...restPlace(rig, chest / 3)));
    }
    const { map, normalMap, aoMap, emissiveMap, alphaTest } = mesh.material;
    parts.push({
      name: mesh.material.name, geometry: mesh.geometry, map, normal: normalMap, orm: aoMap && occlusion ? liftOcclusion(aoMap, occlusion) : aoMap, glow: emissiveMap, alphaTest: alphaTest > 0,
    });
  });
  return parts;
}

function restPlace(rig, bone) {
  // The bind pose holds the inverse: minus its shift, turned back.
  const q = new THREE.Quaternion().fromArray(rig.bindQ, bone * 4).invert();
  return new THREE.Vector3().fromArray(rig.bindP, bone * 3).negate().applyQuaternion(q).toArray();
}

/**
 * `spec` = { path: 'chars/wolf', letter: 'L', clips: ['chars/wolf.clips.json', ...], gem?, coated?, occlusion? } and
 * `levels` the numbers to load. Returns { rig, clips, bones, inverses, levels: Map(number -> parts), rest(name) }.
 */
export async function loadModel(assets, spec, levels) {
  const [sets, gltfs] = await Promise.all([
    Promise.all(spec.clips.map((path) => assets.clips(path))),
    Promise.all(levels.map((n) => assets.gltf(`${spec.path}.${spec.letter}${n}.glb`))),
  ]);
  let first = null;
  gltfs[0].scene.traverse((o) => { if (o.isSkinnedMesh) first ??= o; });
  if (!first) return null;                   // the file is missing: assets gave a placeholder
  const { roles } = sets[0];
  const rig = readRig(first.skeleton, roles);
  const parts = new Map(levels.map((n, i) => [n, readParts(gltfs[i], rig, spec)]));
  // A level without images takes those of the next finer one.
  for (const n of [...levels].sort((a, b) => a - b)) {
    for (const part of parts.get(n)) {
      if (part.map) continue;
      const donor = levels.filter((m) => m < n).sort((a, b) => b - a)
        .map((m) => parts.get(m).find((p) => p.name === part.name && p.map)).find(Boolean);
      if (donor) Object.assign(part, { map: donor.map, normal: donor.normal, orm: donor.orm, glow: donor.glow });
    }
  }
  return {
    rig, clips: readClips(sets, rig), bones: first.skeleton.bones, inverses: first.skeleton.boneInverses, levels: parts,
    rest: (name) => restPlace(rig, rig.index(name)),
  };
}
