import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let packs;

export function loadMotionPacks() {
  if (!packs) {
    const loader = new GLTFLoader();
    packs = Promise.all([
      loader.loadAsync('./assets/hero/motion/UAL1_Standard.glb'),
      loader.loadAsync('./assets/hero/motion/UAL2_Standard.glb'),
    ]);
  }
  return packs;
}
