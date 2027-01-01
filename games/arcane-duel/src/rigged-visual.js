/** Bind an exported visual to the existing action rig and retain its detachable limbs. */
export function addRiggedVisual(THREE, parent, bones, source, limbRoots) {
  const visual = new THREE.Group();
  const limbs = {};
  const zones = Object.keys(limbRoots);
  const zoneByBone = new Map();
  const groups = zones.map((zone, i) => {
    const group = new THREE.Group();
    limbs[zone] = group;
    visual.add(group);
    bones[limbRoots[zone]]?.traverse(bone => zoneByBone.set(bone, i));
    return group;
  });
  groups.push(visual);

  const namedBones = new Map(Object.values(bones).map(bone => [bone.name, bone]));
  let meshCount = 0;
  source.updateMatrixWorld(true);
  source.traverse(original => {
    if (!original.isSkinnedMesh) return;
    meshCount++;
    const mappedBones = original.skeleton.bones.map(bone => namedBones.get(bone.name));
    if (mappedBones.some(bone => !bone)) throw new Error('Fighter skin has joints outside the duel rig');
    const skeleton = new THREE.Skeleton(mappedBones, original.skeleton.boneInverses);
    const jointZones = mappedBones.map(bone => zoneByBone.get(bone) ?? zones.length);
    const { skinIndex, skinWeight } = original.geometry.attributes;
    const index = original.geometry.index;
    const triangles = groups.map(() => []);
    const scores = new Float32Array(groups.length);
    const corners = new Uint32Array(3);
    const count = index?.count ?? skinIndex.count;
    for (let first = 0; first < count; first += 3) {
      scores.fill(0);
      for (let corner = 0; corner < 3; corner++) {
        const vertex = index ? index.getX(first + corner) : first + corner;
        corners[corner] = vertex;
        for (let slot = 0; slot < 4; slot++) {
          scores[jointZones[skinIndex.getComponent(vertex, slot)]] += skinWeight.getComponent(vertex, slot);
        }
      }
      let zone = 0;
      for (let i = 1; i < scores.length; i++) {
        if (scores[i] > scores[zone]) zone = i;
      }
      triangles[zone].push(...corners);
    }
    triangles.forEach((indices, zone) => {
      if (!indices.length) return;
      const geometry = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries(original.geometry.attributes)) {
        geometry.setAttribute(name, attribute);
      }
      geometry.setIndex(indices);
      const mesh = new THREE.SkinnedMesh(geometry, original.material);
      original.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
      mesh.bind(skeleton, original.bindMatrix);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      groups[zone].add(mesh);
    });
  });
  if (!meshCount) throw new Error('Fighter export has no skinned surface');
  parent.add(visual);
  return { visual, limbs };
}

