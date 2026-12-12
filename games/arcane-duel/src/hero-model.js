import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadMotionPacks } from './motion-packs.js';
import { addRiggedVisual } from './rigged-visual.js';

const modelOptions = new URLSearchParams(globalThis.location?.search ?? '');
const FIDELITY_CANDIDATE = modelOptions.get('fidelity') === '1';
const UNIRIG_CANDIDATE = modelOptions.get('rig') === '1';
const BASE_MODEL = UNIRIG_CANDIDATE ? './assets/unirig-characters/player.glb'
  : FIDELITY_CANDIDATE ? './.dream-loop/hero-fidelity/heroine.glb'
    : './assets/visual-hero/arcane-heroine.glb';
const LIMB_ROOTS = {
  head: ['Head'],
  leftArm: ['upperarm_l'],
  rightArm: ['upperarm_r'],
  leftLeg: ['thigh_l'],
  rightLeg: ['thigh_r'],
};

function makeToonMaterial(THREE, source) {
  if (UNIRIG_CANDIDATE) return source;
  if (FIDELITY_CANDIDATE && source.name !== 'Hero_Plum') {
    const material = source.clone();
    material.envMapIntensity = /Steel|Gold/.test(source.name) ? .7 : .35;
    return material;
  }
  if (/Gold|Steel/.test(source.name)) {
    const plate = source.clone();
    plate.roughness = source.name === 'Hero_BlackenedSteel' ? .53 : .44;
    plate.envMapIntensity = source.name === 'Hero_BlackenedSteel' ? .38 : .55;
    return plate;
  }
  const Material = FIDELITY_CANDIDATE ? THREE.MeshStandardMaterial : THREE.MeshToonMaterial;
  const material = new Material({
    map: source.map ?? null,
    color: source.color?.clone() ?? new THREE.Color(0xffffff),
    normalMap: source.normalMap ?? null,
    aoMap: source.aoMap ?? null,
    transparent: source.transparent,
    alphaTest: source.alphaTest,
    side: source.side,
  });
  if (source.name === 'Hero_Plum') {
    if (FIDELITY_CANDIDATE) material.roughness = .74;
    material.color.setHex(0x713653);
    // The fitted bodice has no UVs. Rest-space tailoring follows its existing skinning.
    material.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vBodicePosition;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBodicePosition = position;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vBodicePosition;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float height = clamp((vBodicePosition.y - .9602) / .4204, 0.0, 1.0);
          float across = abs(vBodicePosition.x);
          float panelEdge = .066 + .105 * pow(height - .32, 2.0);
          float seamDistance = abs(across - panelEdge);
          float seam = 1.0 - smoothstep(.0014, .0036, seamDistance);
          float sidePanel = smoothstep(panelEdge + .004, panelEdge + .016, across);
          diffuseColor.rgb *= mix(1.0, .66, sidePanel);
          vec3 embroidery = vec3(.52, .29, .085);
          diffuseColor.rgb = mix(diffuseColor.rgb, embroidery, seam * .72);

          // A narrow crossed rear fastening and small paired leaf stitches flank it.
          float rear = 1.0 - smoothstep(-.065, -.025, vBodicePosition.z);
          float laceHeight = smoothstep(.10, .16, height) * (1.0 - smoothstep(.72, .80, height));
          float laceWave = abs(fract(height * 8.0) - .5) * .047;
          float lace = 1.0 - smoothstep(.0014, .0033, abs(across - laceWave));
          float eyelet = 1.0 - smoothstep(.0020, .0038,
            length(vec2(across - .026, (fract(height * 8.0 + .5) - .5) * .052)));
          diffuseColor.rgb = mix(diffuseColor.rgb, embroidery,
            max(lace * .8, eyelet) * rear * laceHeight);
          float leaf = abs((across - panelEdge - .018) / .015)
            + abs((fract(height * 4.0 + .15) - .5) / .26);
          float stitch = (1.0 - smoothstep(.09, .22, abs(leaf - 1.0)))
            * smoothstep(.012, .022, across - panelEdge)
            * smoothstep(.14, .22, height) * (1.0 - smoothstep(.84, .93, height));
          diffuseColor.rgb = mix(diffuseColor.rgb, embroidery, stitch * .58);
        `);
    };
    material.customProgramCacheKey = () => 'arcane-fitted-bodice';
  }
  return material;
}

function decorateMaterials(THREE, model) {
  model.traverse(object => {
    if (!object.isMesh) return;
    const original = Array.isArray(object.material) ? object.material : [object.material];
    const converted = original.map(source => makeToonMaterial(THREE, source));
    object.material = Array.isArray(object.material) ? converted : converted[0];
    object.castShadow = true;
    object.receiveShadow = true;
  });
}

function makeClips(animations, combatAnimations) {
  const find = name => animations.find(clip => clip.name === name) ?? null;
  const findCombat = name => combatAnimations.find(clip => clip.name === name) ?? null;
  return {
    idle: find('Sword_Idle'),
    walk: find('Walk_Loop'),
    attack: find('Sword_Attack'),
    block: findCombat('Sword_Block'),
    spell: find('Spell_Simple_Enter'),
    release: find('Spell_Simple_Shoot'),
    spellIdle: find('Spell_Simple_Idle_Loop'),
    pistol: find('Pistol_Shoot'),
    reload: find('Pistol_Reload'),
  };
}

function makeSharedMixer(THREE, rigRoots) {
  const mixers = rigRoots.map(rig => new THREE.AnimationMixer(rig));
  const actions = new Map();
  return {
    update(dt) {
      for (const mixer of mixers) mixer.update(dt);
    },
    setTime(time) {
      for (const mixer of mixers) mixer.setTime(time);
    },
    clipAction(clip) {
      if (actions.has(clip.uuid)) return actions.get(clip.uuid);
      const linked = mixers.map(mixer => mixer.clipAction(clip));
      const action = {
        set time(value) {
          for (const item of linked) item.time = value;
        },
        get time() {
          return linked[0].time;
        },
        set clampWhenFinished(value) {
          for (const item of linked) item.clampWhenFinished = value;
        },
        get clampWhenFinished() {
          return linked[0].clampWhenFinished;
        },
        reset() {
          for (const item of linked) item.reset();
          return action;
        },
        setLoop(mode, repetitions) {
          for (const item of linked) item.setLoop(mode, repetitions);
          return action;
        },
        setEffectiveWeight(weight) {
          for (const item of linked) item.setEffectiveWeight(weight);
          return action;
        },
        setEffectiveTimeScale(scale) {
          for (const item of linked) item.setEffectiveTimeScale(scale);
          return action;
        },
        fadeIn(duration) {
          for (const item of linked) item.fadeIn(duration);
          return action;
        },
        fadeOut(duration) {
          for (const item of linked) item.fadeOut(duration);
          return action;
        },
        play() {
          for (const item of linked) item.play();
          return action;
        },
        stop() {
          for (const item of linked) item.stop();
          return action;
        },
        isRunning() {
          return linked.some(item => item.isRunning());
        },
      };
      actions.set(clip.uuid, action);
      return action;
    },
  };
}

/**
 * Load the authored Quaternius derivative on one skeleton and its compatible motion.
 * Local axes are +Y up and +Z forward. The returned root sits on ground level and is sized
 * for the duel. `ready` resolves to this record after all geometry and clips are attached.
 */
export function createHeroModel(THREE, scene, equipment) {
  const root = new THREE.Group();
  root.name = 'ArcaneKnight';
  scene.add(root);
  const assetRoot = new THREE.Group();
  assetRoot.name = 'ArcaneKnightAssetRoot';
  root.add(assetRoot);

  const model = {
    root,
    mixer: null,
    clips: { idle: null, walk: null, attack: null, block: null, spell: null, spellIdle: null, pistol: null, pistolIdle: null },
    bones: {},
    limbs: {},
    caps: {},
    limbBranches: {},
    parts: { sword: null, pistol: null, leftPalm: null, rightPalm: null, muzzle: null, holster: null },
    poseBones(name) { return model.bones[name] ? [model.bones[name]] : []; },
    withDetachedPose(zone, snapshot) {
      const branch = model.limbBranches[zone] ?? [];
      const previous = branch.map(({ bone }) => bone.scale.clone());
      try {
        for (const { bone, scale } of branch) bone.scale.copy(scale);
        root.updateMatrixWorld(true);
        return snapshot();
      } finally {
        branch.forEach(({ bone }, index) => bone.scale.copy(previous[index]));
        root.updateMatrixWorld(true);
      }
    },
    ready: null,
    setPose(action, state = {}) {
      const rightArm = model.bones.upperarm_r;
      const leftArm = model.bones.upperarm_l;
      const rightArmDisabled = Boolean(state.limbs?.rightArm?.severed || state.limbs?.rightArm?.function < 0.2);
      const leftArmDisabled = Boolean(state.limbs?.leftArm?.severed || state.limbs?.leftArm?.function < 0.2);
      if (rightArm) rightArm.userData.weaponDisabled = rightArmDisabled;
      if (leftArm) leftArm.userData.weaponDisabled = leftArmDisabled;
      if (leftArm) leftArm.userData.handOpen = Boolean(state.wardActive || action?.kind === 'cast' || action?.kind === 'cantrip');
      if (model.parts.sword) model.parts.sword.visible = !rightArm?.userData.weaponDisabled;
      if (model.parts.pistol) {
        model.parts.pistol.visible = !leftArmDisabled && ['pistol', 'reload'].includes(action?.kind);
      }
      if (model.parts.holster) model.parts.holster.visible = !state.limbs?.leftArm?.severed;
      if (model.parts.forelock) model.parts.forelock.visible = !state.limbs?.head?.severed;
      for (const [zone, branches] of Object.entries(model.limbBranches)) {
        const limb = state.limbs?.[zone];
        const collapse = limb?.severed ? 0.001 : 1;
        for (const { bone, scale } of branches) bone.scale.copy(scale).multiplyScalar(collapse);
      }

    },
  };

  const loader = new GLTFLoader();
  model.ready = Promise.all([
    loader.loadAsync(BASE_MODEL),
    loadMotionPacks(),
    equipment,
    UNIRIG_CANDIDATE || FIDELITY_CANDIDATE ? null : loader.loadAsync('./assets/roster/arcane-knight.glb'),
  ]).then(([base, [animationPack, combatAnimations], props, cleaned]) => {
    const rig = base.scene;
    const visualRigs = [rig];
    for (const visualRig of visualRigs) assetRoot.add(visualRig);

    const bones = new Map();
    rig.traverse(object => {
      if (object.isBone) bones.set(object.name, object);
    });
    model.bones = Object.fromEntries(bones);
    model.limbBranches = Object.fromEntries(Object.entries(LIMB_ROOTS).map(([zone, roots]) => [
      zone,
      visualRigs.flatMap(visualRig => roots
        .map(name => visualRig.getObjectByName(name))
        .filter(Boolean)
        .map(bone => ({ bone, scale: bone.scale.clone() }))),
    ]));

    const detachedRoot = new THREE.Group();
    detachedRoot.name = 'HeroDetachedCounterparts';
    detachedRoot.visible = false;
    rig.add(detachedRoot);
    rig.updateMatrixWorld(true);
    for (const zone of Object.keys(LIMB_ROOTS)) {
      const meshes = [];
      rig.traverse(object => {
        if (object.isMesh && object.name.startsWith(`Detached_${zone}_`)) meshes.push(object);
      });
      const part = new THREE.Group();
      part.name = `Detached_${zone}`;
      detachedRoot.add(part);
      for (const mesh of meshes) part.attach(mesh);
      const cap = rig.getObjectByName(`StumpCap_${zone}`);
      if (meshes.length) model.limbs[zone] = part;
      if (cap) {
        cap.visible = false;
        model.caps[zone] = cap;
      }
    }

    for (const visualRig of visualRigs) decorateMaterials(THREE, visualRig);

    const head = bones.get('Head');
    const pelvis = bones.get('pelvis');
    if (!head || !pelvis) throw new Error('The Quaternius female rig is missing its head or pelvis bone');
    model.parts.forelock = rig.getObjectByName('White_Forelock');
    for (const [suffix, side] of [['l', 1], ['r', -1]]) {
      const tail = rig.getObjectByName(`Split_Robe_${suffix}`);
      if (!tail?.isSkinnedMesh) continue;
      const geometry = tail.geometry;
      const positions = geometry.attributes.position;
      const uv = geometry.attributes.uv;
      // Keep the waistband fixed, opening the two weighted panels into a soft
      // backward sweep. The authored UVs and both sides of the thin shell stay paired.
      for (let i = 0; i < positions.count; i++) {
        const u = uv.getX(i);
        const v = uv.getY(i);
        const sweep = Math.sin(v * Math.PI * .65);
        positions.setXYZ(i,
          positions.getX(i) + side * (.15 * v + .10 * (u - .5) * sweep),
          positions.getY(i) + .13 * v * v,
          positions.getZ(i) - .24 * sweep + .045 * Math.sin(u * Math.PI * 2 + v * 3) * v);
      }
      positions.needsUpdate = true;
      geometry.computeVertexNormals();
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
    }
    const bodyMeshes = [];
    if (cleaned) rig.traverse(object => { if (object.isMesh) bodyMeshes.push(object); });
    model.parts.sword = props.getObjectByName('ArcaneKnightLongsword').clone(true);
    model.parts.pistol = props.getObjectByName('ArcaneKnightFlintlock').clone(true);
    const rightPalm = bones.get('hand_r');
    const leftPalm = bones.get('hand_l');
    rig.updateMatrixWorld(true);
    if (rightPalm) {
      const parentRotation = rightPalm.getWorldQuaternion(new THREE.Quaternion());
      const forwardInHand = new THREE.Vector3(0, 0, 1).applyQuaternion(parentRotation.invert()).normalize();
      model.parts.sword.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), forwardInHand);
      model.parts.sword.position.set(0, 0.10, 0).applyQuaternion(model.parts.sword.quaternion)
        .add(new THREE.Vector3(0, 0.09, 0));
    }
    if (leftPalm) {
      const parentRotation = leftPalm.getWorldQuaternion(new THREE.Quaternion());
      const forwardInHand = new THREE.Vector3(0, 0, 1).applyQuaternion(parentRotation.invert()).normalize();
      model.parts.pistol.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), forwardInHand);
    }
    rightPalm?.add(model.parts.sword);
    leftPalm?.add(model.parts.pistol);
    model.parts.leftPalm = leftPalm ?? null;
    model.parts.rightPalm = rightPalm ?? null;
    model.parts.muzzle = model.parts.pistol.getObjectByName('PistolMuzzle');
    const holster = props.getObjectByName('ArcaneKnightPistolHolster').clone(true);
    holster.position.set(0.21, 0.09, 0.11);
    pelvis.add(holster);
    model.parts.holster = holster;

    model.mixer = makeSharedMixer(THREE, visualRigs);
    const robeSource = base.animations.find(clip => clip.name.includes('Robe_Breath_Loop'));
    if (robeSource) {
      const robeLoop = new THREE.AnimationClip('Robe_Breath_Loop', robeSource.duration,
        robeSource.tracks.filter(track => track.name.startsWith('robe_')));
      model.mixer.clipAction(robeLoop).play();
    }
    model.clips = makeClips(animationPack.animations, combatAnimations.animations);
    const eyes = rig.getObjectByName('Eyes');
    const eyebrows = rig.getObjectByName('Eyebrows');
    for (const facePart of [eyes, eyebrows]) if (facePart?.isSkinnedMesh) facePart.castShadow = false;
    model.setPose({ kind: 'idle' }, { status: 'active', limbs: {} });
    const modelBounds = new THREE.Box3().setFromObject(assetRoot);
    const modelSize = new THREE.Vector3();
    modelBounds.getSize(modelSize);
    const uniformScale = 1.85 / Math.max(modelSize.y, 0.01);
    assetRoot.scale.setScalar(uniformScale);
    assetRoot.position.y = -modelBounds.min.y * uniformScale;
    if (cleaned) {
      // Keep the authored rig's scale, motion, and equipment anchors.
      for (const mesh of bodyMeshes) mesh.visible = false;
      const roots = Object.fromEntries(Object.entries(LIMB_ROOTS).map(([zone, [bone]]) => [zone, bone]));
      model.limbs = addRiggedVisual(THREE, rig, model.bones, cleaned.scene, roots).limbs;
      model.caps = {};
      model.parts.forelock = null;
    }
    return model;
  });

  return model;
}
