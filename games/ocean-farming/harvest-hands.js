import * as THREE from 'three';
import { kelpTiming } from './rules.js';

const handoffFrame = .60;
const withdrawalSpeed = .56;

export function createHarvestHands(camera) {
  const view = new THREE.Group();
  view.name = 'First-person kelp harvest';
  view.visible = false;
  camera.add(view);
  let mixer, action, crop, standing;
  let duration = 0;
  const standingBase = new THREE.Vector3();
  const standingTurn = new THREE.Quaternion();
  const standingScale = new THREE.Vector3();
  const tug = new THREE.Quaternion();
  const hinge = new THREE.Vector3(0,0,1);

  function loadHands() {
    import('./vendor/three/loaders/GLTFLoader.js')
      .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(new URL('./assets/kelp-harvest.glb', import.meta.url).href))
      .then(gltf => {
        const clip = THREE.AnimationClip.findByName(gltf.animations,'HarvestKelp');
        if (!clip) return;
        view.add(gltf.scene);
        mixer = new THREE.AnimationMixer(gltf.scene);
        duration = clip.duration;
        action = mixer.clipAction(clip).setLoop(THREE.LoopOnce,1).play();
        crop = gltf.scene.getObjectByName('crop-grip');
        if (crop) {
          action.time = handoffFrame;
          mixer.update(0);
          const relative = new THREE.Matrix4();
          crop.updateWorldMatrix(true,false);
          relative.copy(view.matrixWorld).invert().multiply(crop.matrixWorld);
          relative.decompose(standingBase,standingTurn,standingScale);
          standing = crop.clone();
          view.add(standing);
        }
        gltf.scene.traverse(object => {
          if (object.isSkinnedMesh) object.frustumCulled = false;
        });
      })
      .catch(() => { /* The harvest interaction also works while the gesture is unavailable. */ });
  }

  let requested = false;
  return s => {
    if (!requested && (s.wet || s.boat.aboard)) {
      requested = true;
      loadHands();
    }
    const age = s.elapsed - (s.farm.harvestAt ?? -Infinity);
    const split = kelpTiming.harvest;
    const poseTime = age < split ? age * handoffFrame / split : handoffFrame + (age-split)*withdrawalSpeed;
    view.visible = Boolean(action) && s.wet && poseTime >= 0 && poseTime < duration;
    if (!view.visible) return;
    action.time = poseTime;
    mixer.update(0);
    if (standing) {
      const rooted = age < split;
      crop.visible = !rooted;
      standing.visible = rooted;
      if (rooted) {
        const tension = 1-THREE.MathUtils.smoothstep(age,.30,split);
        const reveal = THREE.MathUtils.smoothstep(age,.06,.20);
        standing.position.copy(standingBase);
        standing.position.x += .048*tension;
        standing.position.z -= .085*tension;
        standing.quaternion.copy(standingTurn).multiply(tug.setFromAxisAngle(hinge,-.24*tension));
        standing.scale.copy(standingScale).multiplyScalar(Math.max(.001,reveal));
      }
    }
    return true;
  };
}
