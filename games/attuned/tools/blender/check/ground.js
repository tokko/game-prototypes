// How deep a clip pushes feet, limbs, body and held weapons into the ground. Loose cloth, mane and tail are left out:
// the springs of the game move them.
import * as THREE from 'three';

const LOOSE = /Skirt|Cloak|Mane|Crest|Tail|Charm/;

/** The vertices to follow: [mesh, indices, bone of each]. Weapons hang under a socket and follow as a whole. */
function followed(level, robe) {
  const out = [];
  level.root.traverse((mesh) => {
    if (!mesh.isMesh || mesh.name.startsWith('Bow_String')) return;
    const count = mesh.geometry.attributes.position.count;
    if (!mesh.isSkinnedMesh) {
      out.push({ mesh, index: Array.from({ length: count }, (_, i) => i), part: () => mesh.name });
      return;
    }
    const { skinIndex, skinWeight, _manet } = mesh.geometry.attributes;
    const bone = Array.from({ length: count }, (_, i) => {
      let best = 0;
      for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k;
      return mesh.skeleton.bones[skinIndex.getComponent(i, best)].name;
    });
    const index = bone.flatMap((name, i) => (LOOSE.test(name) || robe?.test(name) || _manet?.getX(i) > 0 ? [] : [i]));
    out.push({ mesh, index, part: (i) => bone[i] });
  });
  return out;
}

/** Deepest point per part over the stored frames of a clip: { part: { y, t } }, only what is below `from`.
 *  `robe`: bones that carry more cloth than limb. */
export function depths(level, clip, show, robe, from = -0.03) {
  const sets = followed(level, robe), v = new THREE.Vector3(), deepest = {};
  for (let f = 0; f < clip.frames; f++) {
    const t = clip.dur * f / (clip.frames - 1) * 0.99999;
    show(t);
    level.root.updateMatrixWorld(true);
    for (const { mesh, index, part } of sets) {
      if (!mesh.visible) continue;
      for (const i of index) {
        v.fromBufferAttribute(mesh.geometry.attributes.position, i);
        if (mesh.isSkinnedMesh) mesh.applyBoneTransform(i, v);
        v.applyMatrix4(mesh.matrixWorld);
        if (v.y < from && v.y < (deepest[part(i)]?.y ?? 0)) deepest[part(i)] = { y: Number(v.y.toFixed(3)), t: Number(t.toFixed(2)) };
      }
    }
  }
  return deepest;
}
