// The moving shadows: one map round what the camera looks at, seen from the raised sun of
// VISUAL.md 2.7. Only layer 1 is drawn into it.
import * as THREE from 'three';
import { SHADOW_DIR } from '../core/constants.js';

const UP = new THREE.Vector3(0, 1, 0);

export function createShadow({ scene, tier }) {
  const sun = new THREE.DirectionalLight('#ffffff', 1);
  const dir = new THREE.Vector3(SHADOW_DIR.x, SHADOW_DIR.y, SHADOW_DIR.z).normalize();
  const right = new THREE.Vector3().crossVectors(UP, dir).normalize();
  const up = new THREE.Vector3().crossVectors(dir, right);
  const middle = new THREE.Vector3();
  sun.castShadow = true;
  sun.shadow.camera.layers.set(1);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  sun.shadow.radius = 1.4;
  scene.add(sun, sun.target);
  let range = 60;

  /** `detail`: share of the size that the tier gives the map. */
  function setTier({ shadow }, detail = 1) {
    range = shadow.range;
    const half = range / 2;
    sun.shadow.mapSize.setScalar(shadow.size * detail);
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 160 });
    sun.shadow.camera.updateProjectionMatrix();
  }
  setTier(tier);

  return {
    sun,
    setTier,
    /** Centres the map in whole texels, so that edges do not crawl when the camera moves. */
    follow(x, y, z) {
      const texel = range / sun.shadow.mapSize.x;
      middle.set(x, y, z);
      const a = Math.round(middle.dot(right) / texel) * texel;
      const b = Math.round(middle.dot(up) / texel) * texel;
      const c = middle.dot(dir);
      sun.target.position.set(0, 0, 0).addScaledVector(right, a).addScaledVector(up, b).addScaledVector(dir, c);
      sun.position.copy(sun.target.position).addScaledVector(dir, 80);
      sun.updateMatrixWorld();
      sun.target.updateMatrixWorld();
    },
    caster(mesh, { shadowOnly = false } = {}) {
      mesh.castShadow = true;
      if (shadowOnly) mesh.layers.set(1);
      else mesh.layers.enable(1);
    },
  };
}
