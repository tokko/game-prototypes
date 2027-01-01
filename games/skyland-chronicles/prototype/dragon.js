import * as THREE from 'three';
import {clone as cloneSkeleton} from 'three/addons/utils/SkeletonUtils.js';

// Original Blender meshes and bind poses live in art/characters/dragon.glb.
let dragonSource;
let dragonkinSource;

export function prepareDragons(scene) {
  const adult = scene.getObjectByName('Dragon');
  const young = scene.getObjectByName('Dragonkin');
  if (!adult || !young) throw new Error('dragon.glb must contain Dragon and Dragonkin roots');
  dragonSource = adult;
  dragonkinSource = young;
}

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

function creature(source, prefix) {
  if (!source) throw new Error('Load dragon.glb and call prepareDragons(scene) before spawning creatures');
  const root = new THREE.Group();
  const model = cloneSkeleton(source);
  const restPosition = model.position.clone();
  root.add(model);
  root.name = prefix === 'D_' ? 'Great bound dragon' : 'Dragonkin';
  const bones = new Map();
  const materials = new Map();
  model.updateMatrixWorld(true);
  model.traverse(object => {
    if (object.isBone) {
      const inverse = object.getWorldQuaternion(new THREE.Quaternion()).invert();
      bones.set(object.name, {
        object,
        rotation: object.quaternion.clone(),
        position: object.position.clone(),
        scale: object.scale.clone(),
        axes: [X.clone().applyQuaternion(inverse), Y.clone().applyQuaternion(inverse), Z.clone().applyQuaternion(inverse)],
      });
    }
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow = true;
    object.frustumCulled = false;
    const copyMaterial = material => {
      if (!materials.has(material)) {
        const copy = material.clone();
        copy.envMapIntensity = .65;
        materials.set(material, copy);
      }
      return materials.get(material);
    };
    object.material = Array.isArray(object.material)
      ? object.material.map(copyMaterial) : copyMaterial(object.material);
  });
  const q = new THREE.Quaternion();
  function rotate(name, x = 0, y = 0, z = 0) {
    const state = bones.get(prefix + name);
    if (!state) return;
    state.object.quaternion.copy(state.rotation);
    for (const [axis, angle] of [[0, x], [1, y], [2, z]]) {
      if (angle) state.object.quaternion.multiply(q.setFromAxisAngle(state.axes[axis], angle));
    }
  }
  function anchor(name, boneName, point) {
    const bone = bones.get(prefix + boneName)?.object;
    if (!bone) throw new Error(`Missing ${prefix + boneName} in dragon.glb`);
    const socket = new THREE.Object3D();
    socket.name = name;
    socket.position.copy(bone.worldToLocal(model.localToWorld(new THREE.Vector3(...point))));
    bone.add(socket);
    return socket;
  }
  return {root, model, restPosition, bones, materials, rotate, anchor};
}

export function createDragon() {
  const {root, model, restPosition, bones, materials, rotate, anchor} = creature(dragonSource, 'D_');
  anchor('dragon-head', 'Head', model.userData.head_anchor || [0, 14, -9]);
  anchor('dragon-mouth', 'Head', model.userData.mouth_anchor || [0, 13.35, -12.25]);
  const magic = [...materials.values()].filter(m => m.name === 'Golden binding magic');

  function update({time = 0, dt = 0, speed = 0, action = 'idle', phase = 0} = {}) {
    const p = THREE.MathUtils.clamp(phase, 0, 1);
    const walk = action === 'walk' || speed > .1;
    const strike = action === 'fight' ? Math.sin(Math.PI * THREE.MathUtils.clamp((p - .18) / .82, 0, 1)) : 0;
    const gather = action === 'fight' ? Math.sin(Math.PI * Math.min(p / .32, 1)) : 0;
    const recoil = action === 'hurt' ? Math.sin(Math.PI * p) : 0;
    const fall = action === 'fall' ? p * p * (3 - 2 * p) : 0;
    const breathing = Math.sin(time * 1.05);
    // Parent owns world position and yaw. All performance stays inside that pose.
    model.position.set(restPosition.x, restPosition.y - fall * 3.8, restPosition.z - strike * .45);
    model.rotation.set(fall * .12, 0, -fall * .47);
    rotate('Body', strike * .018 - recoil * .018, 0, 0);
    const chest = bones.get('D_Body');
    chest.object.scale.copy(chest.scale).multiply(new THREE.Vector3(1 + breathing * .006, 1, 1 + breathing * .003));
    rotate('Neck', gather * .055 - strike * .14 + recoil * .11 + fall * .22 + breathing * .004, Math.sin(time * .31) * .02);
    rotate('Head', strike * .055 + fall * .12, Math.sin(time * .48) * .027, recoil * .025);
    rotate('Jaw', -gather * .055 - strike * .3 - recoil * .09 + Math.sin(time * .9) * .009);
    rotate('Tail', 0, Math.sin(time * .56) * .085 + strike * .08, fall * .08);
    rotate('TailTip', 0, Math.sin(time * .56 - .6) * .12, 0);
    for (const [side, sign] of [['L', -1], ['R', 1]]) {
      rotate('Wing' + side, Math.sin(time * .8) * .012, sign * .015,
        sign * (.009 * Math.sin(time * .82 + sign * .2) + gather * .045 + strike * .075 - fall * .43));
      rotate('WingFan' + side, Math.sin(time * 1.15 + sign * .7) * .008,
        sign * (.012 * Math.sin(time * 1.4 - sign * .4) + strike * .025),
        sign * (.018 * Math.sin(time * 1.1 + sign * .6) + strike * .035 - fall * .17));
      for (const [limb, offset] of [['Front', 0], ['Hind', Math.PI]]) {
        const step = walk ? Math.sin(time * 2.7 + offset + (sign > 0 ? Math.PI : 0)) : 0;
        rotate(limb + side, step * .14 - strike * (limb === 'Front' ? .045 : 0), 0, sign * fall * .2);
        rotate(limb + side + 'Shin', -step * .12 + fall * .38);
        rotate(limb + side + 'Foot', step * .025 - fall * .15);
      }
    }
    for (let i = 0; i < 5; i++) {
      rotate('Mage' + i, Math.sin(time * 1.15 + i * .6) * .012 + gather * .025 + strike * .045, 0,
        Math.sin(time * 1.3 + i) * .02);
    }
    for (const material of magic) material.emissiveIntensity = 3.4 + Math.sin(time * 2.7) * .35 + strike * 1.3;
    root.updateMatrixWorld(true);
  }
  update();
  return {root, update};
}

export function createDragonkin() {
  const {root, model, restPosition, rotate} = creature(dragonkinSource, 'K_');
  function update({time = 0, dt = 0, speed = 0, action = 'idle', phase = 0} = {}) {
    const p = THREE.MathUtils.clamp(phase, 0, 1);
    const walk = action === 'walk' || speed > .05;
    const strike = action === 'fight' ? Math.sin(p * Math.PI) : 0;
    const recoil = action === 'hurt' ? Math.sin(p * Math.PI) : 0;
    const fall = action === 'fall' ? p * p * (3 - 2 * p) : 0;
    const gait = time * 6.8;
    model.position.set(restPosition.x, restPosition.y + (walk ? Math.abs(Math.sin(gait)) * .022 : 0) - fall * .6, restPosition.z - strike * .18);
    model.rotation.set(fall * 1.1 + recoil * .12 - strike * .08, 0, fall * .25);
    rotate('Body', Math.sin(time * 1.7) * .012 - strike * .07);
    rotate('Neck', strike * .1, Math.sin(time * .8) * .055);
    rotate('Head', -strike * .08, Math.sin(time * .65) * .045);
    rotate('Jaw', -strike * .3 - .03 * Math.sin(time * 1.3));
    rotate('Tail', 0, Math.sin(time * 1.6) * .16);
    rotate('TailTip', 0, Math.sin(time * 1.6 - .7) * .2);
    for (const [side, sign] of [['L', -1], ['R', 1]]) {
      const step = walk ? Math.sin(gait + (sign > 0 ? Math.PI : 0)) : 0;
      rotate('Hind' + side, step * .27, 0, sign * fall * .2);
      rotate('Hind' + side + 'Shin', -step * .24 + fall * .35);
      rotate('Hind' + side + 'Foot', step * .05);
      rotate('Arm' + side, -strike * .8 - step * .14, 0, -sign * strike * .16);
      rotate('Wing' + side, 0, 0, sign * (Math.sin(time * 2.3) * .035 + strike * .18 - fall * .55));
    }
    root.updateMatrixWorld(true);
  }
  update();
  return {root, update};
}
