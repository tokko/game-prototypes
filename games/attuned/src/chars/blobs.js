// Shadows of the Ashen on Low: one draw call of soft ovals, stretched away from the low sun.
import * as THREE from 'three';
import { SHADOW_DIR } from '../core/constants.js';

const MOST = 16;
const LONG = 2.5;
const VERTEX = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xz * 2.0;
  // Drawn a little closer to the eye than it is, because the ground below it is not flat.
  vec4 at = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * vec4(at.xyz * 0.985, 1.0);
}`;
const FRAGMENT = /* glsl */ `
varying vec2 vAt;
void main() {
  float d = length(vAt);
  gl_FragColor = vec4(0.035, 0.02, 0.06, smoothstep(1.0, 0.35, d) * 0.6);
}`;

export function createBlobs({ render, world }) {
  const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geometry, render.makeFx({ vertex: VERTEX, fragment: FRAGMENT }), MOST);
  mesh.name = 'blob shadows';
  mesh.userData.share = 'characters';
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.renderOrder = -10;
  const flat = Math.hypot(SHADOW_DIR.x, SHADOW_DIR.z);
  const away = { x: -SHADOW_DIR.x / flat, z: -SHADOW_DIR.z / flat };
  const normal = { x: 0, y: 1, z: 0 };
  const matrix = new THREE.Matrix4();
  const long = new THREE.Vector3();
  const up = new THREE.Vector3();
  const side = new THREE.Vector3();
  const at = new THREE.Vector3();

  return {
    mesh,
    begin() { mesh.count = 0; },
    /** An oval of radius `r` that starts under the feet at x, z. */
    add(x, z, r) {
      if (mesh.count === MOST) return;
      const reach = r * (LONG - 1);
      at.set(x + away.x * reach, 0, z + away.z * reach);
      at.y = world.groundY(at.x, at.z) + 0.05;
      world.normal(at.x, at.z, normal);
      up.set(normal.x, normal.y, normal.z);
      long.set(away.x, 0, away.z).addScaledVector(up, -(up.x * away.x + up.z * away.z)).normalize();
      side.crossVectors(long, up);
      matrix.makeBasis(long.multiplyScalar(r * 2 * LONG), up, side.multiplyScalar(r * 2)).setPosition(at);
      mesh.setMatrixAt(mesh.count++, matrix);
    },
    end() {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
