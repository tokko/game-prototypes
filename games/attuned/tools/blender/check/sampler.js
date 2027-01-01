// Reference reader of the clip files. Plays them the way TECH.md 8.4 describes the layers.
import * as THREE from 'three';

export async function loadClips(json, bin) {
  const meta = await (await fetch(json)).json();
  const data = await (await fetch(bin)).arrayBuffer();
  return { meta, data };
}

const q = new THREE.Quaternion(), q2 = new THREE.Quaternion();

/** Reads one clip at time t. Returns { hips: [x, y, z] | null, rotations: Map(bone name -> Quaternion) }. */
export function read(set, name, t) {
  const clip = set.meta.clips[name];
  const at = clip.loop ? (((t % clip.dur) + clip.dur) % clip.dur) : Math.min(Math.max(t, 0), clip.dur);
  const f = at / clip.dur * (clip.frames - 1), i = Math.min(Math.floor(f), clip.frames - 2), k = f - i;
  let offset = clip.offset, hips = null;
  if (clip.hips) {
    const p = new Float32Array(set.data, offset, clip.frames * 3);
    hips = [0, 1, 2].map((c) => p[i * 3 + c] * (1 - k) + p[i * 3 + 3 + c] * k);
    offset += p.byteLength;
  }
  const rotations = new Map();
  clip.tracks.forEach((bone, n) => {
    const v = new Int16Array(set.data, offset + n * clip.frames * 8, clip.frames * 4);
    q.fromArray(v, i * 4).normalize();
    q2.fromArray(v, i * 4 + 4).normalize();
    rotations.set(set.meta.bones[bone], q.clone().slerp(q2, k));
  });
  return { hips, rotations };
}

/** Bone name -> weight of the upper-body layer: 1 from the chest up, 0.5 on the spine, 0 on hips and legs. */
export function upperMask(root, roles) {
  const mask = new Map();
  const spine = root.getObjectByName(roles.spine), chest = root.getObjectByName(roles.chest);
  chest.traverse((o) => mask.set(o.name, 1));
  mask.set(spine.name, 0.5);
  return mask;
}

export class Pose {
  constructor(bones, meta) {
    this.bones = bones;
    this.meta = meta;
    this.rest = new Map(bones.map((b) => [b.name, { q: b.quaternion.clone(), p: b.position.clone() }]));
    this.byName = new Map(bones.map((b) => [b.name, b]));
  }

  reset() {
    for (const b of this.bones) {
      b.quaternion.copy(this.rest.get(b.name).q);
      b.position.copy(this.rest.get(b.name).p);
    }
  }

  /** Positions are in the space of the hips' parent. A rig of another size moves in proportion. */
  setHips(hips) {
    const bone = this.byName.get(this.meta.roles.hips), rest = this.rest.get(bone.name).p;
    const from = new THREE.Vector3(...this.meta.hipsRest), ratio = rest.length() / from.length();
    bone.position.fromArray(hips).sub(from).multiplyScalar(ratio).add(rest);
  }

  apply(sample, mask = null, additive = false) {
    if (sample.hips && !mask) this.setHips(sample.hips);
    for (const [name, rotation] of sample.rotations) {
      const bone = this.byName.get(name), w = mask ? (mask.get(name) ?? 0) : 1;
      if (additive) bone.quaternion.multiply(q.identity().slerp(rotation, w));
      else bone.quaternion.slerp(rotation, w);
    }
  }
}
