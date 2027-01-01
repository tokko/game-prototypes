// Fills the valley: the near version of each region where its file exists, and the far shape of
// every landmark in one mesh, so that the skyline costs one draw call.
import * as THREE from 'three';
import { loadOptional } from '../../modules.js';

const NEAR = { lingmoor: 190, silverholt: 170, vespermere: 170, harkridge: 170, sear: 170, pass: 170, marrowhold: 170 };
const HEART = {
  lingmoor: 'wether_gate', silverholt: 'mother_birch', vespermere: 'abbey', harkridge: 'harkstones', sear: 'cinder_hall',
  pass: null, marrowhold: 'marrowhold',
};

const FAR_PATCH = {
  key: 'far',
  vertexPars: 'attribute float region;\nuniform float uFarShown[7];',
  vertex: 'if (uFarShown[int(region)] < 0.5) transformed = vec3(0.0, -500.0, 0.0);',
  // From afar a tint that holds through the haze. Close by it is painted rock: the warm tints, which stand
  // for stone in the last light, give way to the grey violet of the picture, the others keep their hue.
  fragment: /* glsl */ `
    {
      float top = max(vColor.r, max(vColor.g, vColor.b));
      float warm = smoothstep(0.35, 0.6, 1.0 - min(vColor.r, min(vColor.g, vColor.b)) / top) * step(0.1, top);
      // Less lichen than on the ground, so that whoever stands before a stone stays clear of it.
      float grey = dot(paintAlbedo, vec3(0.3, 0.55, 0.15));
      float lichen = smoothstep(0.0, 0.06, paintAlbedo.g - paintAlbedo.b);
      vec3 stone = mix(paintAlbedo, vec3(0.96, 0.98, 0.92) * grey, lichen * 0.75);
      stone = mix(vec3(0.13, 0.12, 0.155), stone, 0.7) * (0.25 + 0.9 * dot(vColor.rgb, vec3(0.3, 0.55, 0.15)));
      vec3 rock = mix(paintAlbedo / 0.17 * vColor.rgb, stone, warm);
      // Damp and dark where it stands in the ground; the top catches the last light.
      float up = vPaintAt.y - texture2D(uGroundMap, valleyUv(vPaintAt.xz)).r;
      rock *= (0.6 + 0.5 * smoothstep(0.0, 1.6, up)) * mix(vec3(1.0), vec3(1.5, 1.12, 0.92), warm * smoothstep(2.5, 8.0, up));
      vec3 afar = vColor.rgb * (0.7 + 0.3 * min(grey / 0.17, 1.6));
      diffuseColor.rgb = mix(rock, afar, smoothstep(90.0, 210.0, distance(cameraPosition, vPaintAt)));
    }`,
};

/** Merges every mesh of kit.js farMesh into the lists; anything with its own material stays as it is. */
function collect(root, region, lists) {
  root.updateMatrixWorld(true);
  const own = [];
  root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    if (!mesh.material.isMeshBasicMaterial || !mesh.geometry.attributes.color) {
      own.push(mesh);
      return;
    }
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    g.applyMatrix4(mesh.matrixWorld);
    lists.position.push(...g.attributes.position.array);
    lists.normal.push(...g.attributes.normal.array);
    lists.color.push(...g.attributes.color.array);
    for (let i = 0; i < g.attributes.position.count; i++) lists.region.push(region);
  });
  return own;
}

export async function buildRegions({ render, assets, world, data }) {
  const group = new THREE.Group();
  group.name = 'regions';
  const ids = Object.keys(data.world.regions);
  const parts = { render, assets, world, data };
  const load = (name) => loadOptional(new URL(name, import.meta.url).href);
  const [near, far] = await Promise.all([
    Promise.all(ids.map((id) => load(`./${id}.js`))),
    Promise.all(ids.map((id) => load(`./${id}.far.js`))),
  ]);
  const rock = await assets.texture('art/rock-paint.webp', { repeat: true });
  const built = await Promise.all(near.map((m) => m?.buildRegion(parts) ?? null));

  const lists = { position: [], normal: [], color: [], region: [] };
  const own = far.map((m, i) => (m ? collect(m.buildFar(parts), i, lists) : []));
  const geometry = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) geometry.setAttribute(name, new THREE.Float32BufferAttribute(lists[name], 3));
  geometry.setAttribute('region', new THREE.Float32BufferAttribute(lists.region, 1));
  const shown = ids.map(() => 1);
  const material = render.makePaint({ map: rock, triplanar: 0.19, vertexColor: true, patch: { ...FAR_PATCH, uniforms: { uFarShown: { value: shown } } } });
  material.defines.PAINT_LANDMARK = '';
  const skyline = new THREE.Mesh(geometry, material);
  skyline.name = 'far-shapes';
  skyline.frustumCulled = false;
  group.add(skyline);

  const regions = ids.map((id, i) => {
    const heart = world.landmarks[HEART[id]] ?? null;
    const at = heart ?? { x: (data.world.regions[id].bounds.minX + data.world.regions[id].bounds.maxX) / 2, z: (data.world.regions[id].bounds.minZ + data.world.regions[id].bounds.maxZ) / 2 };
    if (built[i]) group.add(built[i].group);
    own[i].forEach((mesh) => group.add(mesh));
    return { near: built[i], far: own[i], x: at.x, z: at.z, reach: NEAR[id] };
  });

  return {
    group,
    update(s, dt, eye) {
      regions.forEach((r, i) => {
        const close = r.near !== null && Math.hypot(eye.x - r.x, eye.z - r.z) < r.reach;
        shown[i] = close ? 0 : 1;
        r.far.forEach((mesh) => { mesh.visible = !close; });
        if (!r.near) return;
        r.near.group.visible = close;
        if (close) r.near.update(s, dt);
      });
    },
  };
}
