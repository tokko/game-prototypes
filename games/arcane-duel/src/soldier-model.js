import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadMotionPacks } from './motion-packs.js';
import { addRiggedVisual } from './rigged-visual.js';

const LIMBS = {
  head: 'Head', rightArm: 'UpperArm.r', leftArm: 'UpperArm.l',
  rightLeg: 'UpperLeg.r', leftLeg: 'UpperLeg.l',
};

const PACK_JOINTS = {
  Body: 'spine_03', Head: 'Head',
  'UpperArm.r': 'upperarm_r', 'LowerArm.r': 'lowerarm_r', 'Hand.r': 'hand_r',
  'UpperArm.l': 'upperarm_l', 'LowerArm.l': 'lowerarm_l', 'Hand.l': 'hand_l',
  'UpperLeg.r': 'thigh_r', 'LowerLeg.r': 'calf_r', 'Foot.r': 'foot_r',
  'UpperLeg.l': 'thigh_l', 'LowerLeg.l': 'calf_l', 'Foot.l': 'foot_l',
};

const OPPONENTS = [
  { id: 'barbarian', name: 'Barbarian', weapon: 'barbarian-axe', grip: .255, scale: 1.07 },
  { id: 'aristocratic-fencer', name: 'Aristocratic Fencer', weapon: 'aristocratic-fencer-rapier', grip: .125, scale: .94 },
  { id: 'swashbuckler', name: 'Swashbuckler', weapon: 'swashbuckler-sabre', grip: .12, scale: 1.08 },
  { id: 'dark-elf', name: 'Dark Elf', weapon: 'dark-elf-dagger', grip: .146, scale: 1.13, paired: true },
];

function objectBelongsToProp(object, sword, buckler) {
  while (object) {
    if (object === sword || object === buckler) return true;
    object = object.parent;
  }
  return false;
}

function fitHeldProp(THREE, prop, anchor, grip, scale) {
  const held = new THREE.Group();
  held.position.copy(anchor.position);
  held.quaternion.copy(anchor.quaternion);
  prop.scale.setScalar(scale);
  prop.position.y = -grip * scale;
  prop.traverse(object => {
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow = true;
  });
  held.add(prop);
  anchor.parent.add(held);
  return held;
}

function retargetClip(THREE, model, source, clips, reference) {
  const mixer = new THREE.AnimationMixer(source);
  const setTime = (action, time) => {
    action.time = time;
    mixer.update(0);
    source.updateMatrixWorld(true);
  };
  if (reference) setTime(mixer.clipAction(reference).play(), 0);
  const pelvis = source.getObjectByName('pelvis');
  const pelvisHeight = pelvis.getWorldPosition(new THREE.Vector3()).y;
  const body = model.bones.Body;
  const bodyRotation = body.getWorldQuaternion(new THREE.Quaternion());
  const inverseBodyRotation = bodyRotation.clone().invert();
  const bodyOffset = new THREE.Vector3(0, 1, 0)
    .applyQuaternion(body.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
  const bindPosition = body.position.clone();
  const rotations = new Map();
  const pairs = Object.entries(PACK_JOINTS).map(([key, sourceName]) => {
    const bone = model.bones[key];
    const sourceBone = source.getObjectByName(sourceName);
    const offset = sourceBone.getWorldQuaternion(new THREE.Quaternion()).invert()
      .multiply(bone.getWorldQuaternion(new THREE.Quaternion()));
    const parentRotation = bone.parent.getWorldQuaternion(new THREE.Quaternion());
    const rotation = new THREE.Quaternion();
    rotations.set(bone, rotation);
    return { bone, sourceBone, offset, parentRotation, rotation, values: [] };
  });
  mixer.stopAllAction();

  const times = [];
  const heights = [];
  const local = new THREE.Quaternion();
  const position = new THREE.Vector3();
  const turn = new THREE.Euler(0, 0, 0, 'YXZ');
  let start = 0;
  for (const [index, clip] of clips.entries()) {
    const action = mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1).play();
    const frames = Math.ceil(clip.duration * 30);
    for (let i = index === 0 ? 0 : 1; i <= frames; i++) {
      const time = clip.duration * i / frames;
      setTime(action, time);
      times.push(start + time);
      for (const pair of pairs) {
        const { bone, sourceBone, offset, parentRotation, rotation, values } = pair;
        sourceBone.getWorldQuaternion(rotation).multiply(offset);
        local.copy(rotations.get(bone.parent) ?? parentRotation).invert();
        if (reference && bone === body) {
          // The pack's spins turn away from a locked opponent. Keep their weight shift and shoulder lead.
          turn.setFromQuaternion(rotation.clone().multiply(inverseBodyRotation));
          turn.y = Math.sin(turn.y) * .88;
          turn.x = THREE.MathUtils.clamp(turn.x, -.32, .32);
          turn.z = THREE.MathUtils.clamp(turn.z, -.22, .22);
          const facing = new THREE.Quaternion().setFromEuler(turn).multiply(bodyRotation);
          local.multiply(facing);
        } else {
          local.multiply(rotation);
        }
        values.push(local.x, local.y, local.z, local.w);
      }
      const rise = THREE.MathUtils.clamp(pelvis.getWorldPosition(position).y - pelvisHeight, -.12, .10);
      position.copy(bindPosition).addScaledVector(bodyOffset, rise);
      heights.push(position.x, position.y, position.z);
    }
    action.stop();
    start += clip.duration;
  }

  return new THREE.AnimationClip(clips[0].name, start, [
    new THREE.VectorKeyframeTrack(`${body.name}.position`, times, heights),
    ...pairs.map(({ bone, values }) => new THREE.QuaternionKeyframeTrack(`${bone.name}.quaternion`, times, values)),
  ]);
}

function applyPackMotion(THREE, model, [universal, combat]) {
  const find = (pack, name) => pack.animations.find(clip => clip.name === name);
  const reference = find(universal, 'Sword_Idle');
  model.clips.walk = retargetClip(THREE, model, universal.scene, [find(universal, 'Walk_Loop')]);
  model.clips.slashes = Object.fromEntries([
    ['right', combat, 'Sword_Regular_A', .35, .60, 'Sword_Regular_A_Rec'],
    ['left', combat, 'Sword_Regular_B', .22, .48, 'Sword_Regular_B_Rec'],
    ['high', universal, 'Sword_Attack', .25, .48, null],
  ].map(([line, pack, name, windup, contact, recovery]) => {
    const strike = find(pack, name);
    const clips = recovery ? [strike, find(pack, recovery)] : [strike];
    const clip = retargetClip(THREE, model, pack.scene, clips, reference);
    const fraction = strike.duration / clip.duration;
    return [line, { clip, samples: [0, windup * fraction, contact * fraction, recovery ? fraction : .67, 1] }];
  }));
}

function fitSoldierArmor(THREE, scene) {
  // Shape the authored bind-space surfaces together with their seams. Skin weights,
  // limb groups and equipment sockets retain the original animation contract.
  scene.traverse(mesh => {
    if (!mesh.isMesh) return;
    const material = mesh.material;
    if (!material.roughnessMap && material.name === 'Blackened forged steel') material.roughness = .49;
    if (!material.roughnessMap && material.name === 'Polished plate edges') material.roughness = .39;
    if (!material.map && material.name === 'Vermilion padded wool') material.color.setRGB(.32, .035, .026);
    if (!mesh.isSkinnedMesh) return;
    const zone = mesh.userData.limbZone ?? mesh.parent.userData.limbZone;
    if (!['torso', 'rArm', 'lArm', 'rLeg', 'lLeg'].includes(zone)) return;
    const { position } = mesh.geometry.attributes;
    const steel = material.name === 'Blackened forged steel';
    const padded = ['Vermilion padded wool', 'Quilt shadow cord'].includes(material.name);
    const side = zone.startsWith('r') ? -1 : 1;
    const shoulder = new THREE.Vector3(side * .245, 1.46, 0);
    const sleeve = new THREE.Vector3(side * .155, -.235, .055);
    const point = new THREE.Vector3();
    const radial = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      if (zone === 'torso') {
        // Pinch the waist, retaining the chest breadth and flaring the fauld.
        const waist = Math.max(0, 1 - Math.abs(point.y - 1.10) / .22);
        point.x *= 1 - .09 * waist;
        if (steel && point.y < 1.025) {
          const flare = (1.025 - point.y) / .083;
          point.x *= 1 + .16 * flare;
          point.z *= 1 + .23 * flare;
        }
        if (padded && point.y < 1.0) {
          const hem = THREE.MathUtils.clamp((1 - point.y) / .225, 0, 1);
          point.x *= 1 + .16 * hem;
          point.z += .014 * hem;
          point.y -= .022 * hem * (1 - Math.min(1, Math.abs(point.x) / .22));
        }
      } else if (zone.endsWith('Arm') && padded) {
        radial.copy(point).sub(shoulder);
        const t = THREE.MathUtils.clamp(radial.dot(sleeve) / sleeve.lengthSq(), 0, 1);
        radial.addScaledVector(sleeve, -t);
        // Fuller quilted sleeves emerge between the shoulder lames and elbow cop.
        const padding = Math.sin(Math.PI * t) * (.19 + .035 * Math.cos(t * Math.PI * 8));
        point.addScaledVector(radial, padding);
      } else if (zone.endsWith('Leg') && steel && point.y > .80) {
        // The existing thigh-weighted tassets sit outside the red skirt, with a
        // broader lower edge instead of disappearing into the trouser silhouette.
        const hem = THREE.MathUtils.clamp((.985 - point.y) / .145, 0, 1);
        point.x = side * .155 + (point.x - side * .155) * (1.12 + .12 * hem);
        point.z += .035 + .018 * hem;
      }
      position.setXYZ(i, point.x, point.y, point.z);
    }
    position.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();
  });
}

// Metres, grounded, facing +Z. Authored equipment inherits the final hand transform.
export function createSoldierModel(THREE, scene, equipment) {
  const root = new THREE.Group();
  root.name = 'AuthoredSoldier';
  root.visible = false;
  scene?.add(root);
  const result = {
    root, model: null, bones: {}, rest: {}, clips: {}, mixer: null,
    sword: null, buckler: null, sockets: {}, limbs: {}, caps: {}, limbBranches: {},
  };
  const packs = loadMotionPacks().catch(() => null);
  const options = new URLSearchParams(location.search);
  const generated = options.get('rig') === '1';
  const fidelity = options.get('fidelity') === '1';
  const useRoster = !generated && !fidelity;
  const asset = generated ? './assets/unirig-characters/enemy.glb'
    : fidelity ? './.dream-loop/soldier-fidelity/soldier.glb'
      : './assets/roster/enemy-knight.glb';
  const loader = new GLTFLoader();
  const candidates = useRoster ? OPPONENTS.map(opponent => Promise.all([
    loader.loadAsync(`./assets/roster/${opponent.id}.glb`),
    loader.loadAsync(`./assets/roster/${opponent.weapon}.glb`),
  ])) : [];
  result.ready = Promise.all([loader.loadAsync(asset), equipment, Promise.all(candidates)]).then(([gltf, props, alternatives]) => {
    result.model = gltf.scene;
    root.add(gltf.scene);
    gltf.scene.traverse(object => {
      if (object.isBone) {
        // GLTFLoader strips dots from joint names. Keep the loaded names for animation binding.
        const poseName = object.name.replace(/^(UpperArm|LowerArm|Hand|UpperLeg|LowerLeg|Foot)([lr])$/, '$1.$2');
        result.bones[poseName] = object;
        result.rest[poseName] = {
          position: object.position.clone(), quaternion: object.quaternion.clone(), scale: object.scale.clone(),
        };
      }
      if (object.isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
      if (object.userData.cutCap) {
        object.visible = false;
        result.caps[object.userData.cutCap] = object;
      }
    });
    if (fidelity) fitSoldierArmor(THREE, gltf.scene);
    for (const [key, name] of Object.entries({
      rightGrip: 'SwordGrip', swordBase: 'SwordBase', swordTip: 'SwordTip',
      bucklerGrip: 'BucklerGrip', leftPalm: 'LeftPalm',
    })) result.sockets[key] = gltf.scene.getObjectByName(name);
    const oldSword = gltf.scene.getObjectByName('SoldierSword');
    const oldBuckler = gltf.scene.getObjectByName('SoldierBuckler');
    result.sword = props.getObjectByName('SoldierSword').clone(true);
    result.sword.position.copy(oldSword.position);
    result.sword.quaternion.copy(oldSword.quaternion);
    oldSword.parent.add(result.sword);
    result.buckler = props.getObjectByName('SoldierBuckler').clone(true);
    // Clear the clenched gauntlet while keeping the rear handle near the grip.
    result.buckler.position.z = .045;
    result.sockets.bucklerGrip.add(result.buckler);
    oldSword.removeFromParent();
    oldBuckler.removeFromParent();
    for (const [zone, boneName] of Object.entries(LIMBS)) {
      result.limbs[zone] = gltf.scene.getObjectByName(zone);
      const branch = [];
      result.bones[boneName]?.traverse(bone => {
        if (bone.isBone) branch.push({ bone, scale: bone.scale.clone() });
      });
      result.limbBranches[zone] = branch;
    }
    for (const name of ['idle', 'walk']) result.clips[name] = gltf.animations.find(clip => clip.name.toLowerCase() === name);
    root.updateMatrixWorld(true);
    result.groundedFeet = Object.fromEntries(['left', 'right'].map(side => {
      const foot = result.bones[`Foot.${side[0]}`];
      return [side, foot.getWorldQuaternion(new THREE.Quaternion())];
    }));
    result.bootVertices = Object.fromEntries(['left', 'right'].map(side => {
      const foot = result.bones[`Foot.${side[0]}`];
      const vertices = [];
      result.limbs[`${side}Leg`].traverse(mesh => {
        if (!mesh.isSkinnedMesh) return;
        const joint = mesh.skeleton.bones.indexOf(foot);
        const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
        // The authored sabatons and their bands are rigidly weighted to the foot.
        for (let i = 0; i < position.count; i++) {
          if (skinIndex.getX(i) !== joint || skinWeight.getX(i) < .999) continue;
          vertices.push(new THREE.Vector3().fromBufferAttribute(position, i)
            .applyMatrix4(mesh.bindMatrix).applyMatrix4(mesh.skeleton.boneInverses[joint]));
        }
      });
      return [side, vertices];
    }));
    const baseSword = result.sword;
    const baseBuckler = result.buckler;
    result.parts = {
      sword: baseSword, buckler: baseBuckler,
      leftPalm: result.sockets.leftPalm, rightPalm: result.sockets.rightGrip,
    };
    const originalMeshes = new Map();
    gltf.scene.traverse(object => {
      if (object.isMesh && !objectBelongsToProp(object, baseSword, baseBuckler)) originalMeshes.set(object, object.visible);
    });
    const choices = [{
      name: 'Knight', limbs: result.limbs, caps: result.caps, sword: baseSword, buckler: baseBuckler,
    }];
    alternatives.forEach(([body, weapon], index) => {
      const { name, grip, scale, paired } = OPPONENTS[index];
      const { visual, limbs } = addRiggedVisual(THREE, gltf.scene, result.bones, body.scene, LIMBS);
      const offhand = paired ? weapon.scene.clone(true) : null;
      const sword = fitHeldProp(THREE, weapon.scene, result.sockets.rightGrip, grip, scale);
      const buckler = offhand ? fitHeldProp(THREE, offhand, result.sockets.leftPalm, grip, scale) : null;
      choices.push({ name, visual, limbs, caps: {}, sword, buckler });
    });
    gltf.scene.traverse(object => {
      if (!object.isMesh) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) material.envMapIntensity = .7;
    });
    let knightSlashes;
    result.chooseOpponent = () => {
      const choice = choices[Math.floor(Math.random() * choices.length)];
      for (const other of choices) {
        if (other.visual) other.visual.visible = other === choice;
        if (other.sword) other.sword.visible = other === choice;
        if (other.buckler) other.buckler.visible = other === choice;
      }
      const showKnight = choice === choices[0];
      for (const [mesh, visible] of originalMeshes) {
        mesh.visible = showKnight && visible && !mesh.userData.cutCap;
      }
      for (const limb of Object.values(choice.limbs)) if (limb) limb.visible = true;
      for (const cap of Object.values(choice.caps)) cap.visible = false;
      result.limbs = choice.limbs;
      result.caps = choice.caps;
      result.parts.sword = choice.sword;
      result.parts.buckler = choice.buckler;
      // The generated skirts and fitted sleeves deform better in the grounded procedural strikes.
      result.clips.slashes = showKnight ? knightSlashes : undefined;
      return choice.name;
    };
    return packs.then(motion => {
      if (motion) applyPackMotion(THREE, result, motion);
      knightSlashes = result.clips.slashes;
      result.mixer = new THREE.AnimationMixer(gltf.scene);
      root.visible = true;
      return result;
    });
  });
  return result;
}
