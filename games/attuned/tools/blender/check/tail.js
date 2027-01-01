// Stands in for the game's tail code (src/chars/tail.js), so that the naga's clips can be judged: lays the bones
// of naga.tail.json on a curve from the hips to the ground and away behind her, belly down.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0), STEP = 0.02;

/** Points every STEP metres: an arc from the hips to the ground, then a wave. `front` is where the belly faces. */
function trail(from, hips, floor) {
  const down = UP.clone().applyQuaternion(hips).negate(), back = Math.max(0.35, from.y * 0.45);
  const landing = new THREE.Vector3(from.x, floor, from.z - back), pull = 1.6 * from.distanceTo(landing);
  const points = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60, a = t * t * (3 - 2 * t), b = t * (1 - t) ** 2, c = t * t * (t - 1);
    points.push(from.clone().lerp(landing, a).addScaledVector(down, b * pull).add(new THREE.Vector3(0, 0, -c * pull)));
  }
  for (let s = STEP; s < 8; s += STEP) {
    points.push(new THREE.Vector3(landing.x + 0.25 * Math.min(1, s / 1.5) * Math.sin(2 * Math.PI * s / 2.2), floor, landing.z - s));
  }
  return points;
}

export function layTail(level, tail) {
  const bones = tail.bones.map((b) => level.bones.find((o) => o.name === b.name));
  const hips = bones[0].parent, turned = hips.getWorldQuaternion(new THREE.Quaternion());
  const front = new THREE.Vector3(0, 0, 1).applyQuaternion(turned);
  const points = trail(bones[0].getWorldPosition(new THREE.Vector3()), turned, 0.17);
  let head = points[0], at = 0, parent = turned;
  bones.forEach((bone, i) => {
    const { length, bellyAngle } = tail.bones[i];
    while (at < points.length - 1 && points[at].distanceTo(head) < length) at++;
    const along = points[at].clone().sub(head).normalize();
    const belly = front.clone().lerp(UP.clone().negate(), THREE.MathUtils.smoothstep(at * STEP, 0.2, 1.2));
    belly.addScaledVector(along, -belly.dot(along)).normalize();
    const a = THREE.MathUtils.degToRad(bellyAngle), local = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const rest = new THREE.Matrix4().makeBasis(UP, local, UP.clone().cross(local));
    const wanted = new THREE.Matrix4().makeBasis(along, belly, along.clone().cross(belly));
    const world = new THREE.Quaternion().setFromRotationMatrix(wanted.multiply(rest.transpose()));
    bone.quaternion.copy(parent.clone().invert().multiply(world));
    parent = world;
    head = head.clone().addScaledVector(along, length);
  });
}
