// Building with the pieces of props.glb and with stones made in code. Everything one builder
// collects becomes one mesh, because all of it shares the props atlas.
import * as THREE from 'three';
import { makeRng } from '../../core/rng.js';

const ATLAS = 1024;
// Plain surfaces in the atlas, in pixels: [x, y, size].
export const SURFACES = {
  stone: [520, 8, 240], stoneWorn: [776, 8, 240], stoneMoss: [520, 264, 240], stoneDark: [776, 264, 240],
  wood: [264, 520, 240], bark: [520, 520, 240], cloth: [776, 520, 200], red: [136, 776, 112], iron: [520, 776, 112],
  rust: [648, 776, 112], pale: [776, 776, 112], straw: [136, 904, 112], coal: [648, 904, 112],
};

const matrix = new THREE.Matrix4();
const turn = new THREE.Quaternion();
const euler = new THREE.Euler(0, 0, 0, 'YXZ');
const at = new THREE.Vector3();
const size = new THREE.Vector3();
const point = new THREE.Vector3();
const normal = new THREE.Vector3();
const normalMatrix = new THREE.Matrix3();
const color = new THREE.Color();

function place({ x, y, z, yaw = 0, tilt = 0, roll = 0, scale = 1 }) {
  at.set(x, y, z);
  turn.setFromEuler(euler.set(tilt, yaw, roll));
  if (Array.isArray(scale)) size.set(...scale);
  else size.setScalar(scale);
  matrix.compose(at, turn, size);
  normalMatrix.getNormalMatrix(matrix);
}

const facetted = new WeakMap();
function facets(geometry) {
  if (!facetted.has(geometry)) {
    const flat = geometry.toNonIndexed();
    flat.computeVertexNormals();
    facetted.set(geometry, flat);
  }
  return facetted.get(geometry);
}

export function createBuilder(nodes = null) {
  const position = [];
  const normals = [];
  const uv = [];
  const colours = [];
  const sway = [];
  const index = [];
  const rng = makeRng(9);

  function push(p, n, u, v, loose = 0) {
    point.fromArray(p).applyMatrix4(matrix);
    normal.fromArray(n).applyMatrix3(normalMatrix).normalize();
    position.push(point.x, point.y, point.z);
    normals.push(normal.x, normal.y, normal.z);
    uv.push(u, v);
    colours.push(color.r, color.g, color.b);
    sway.push(loose);
  }

  const builder = {
    rng,
    get triangles() { return index.length / 3; },
    /** A node of props.glb. `planes` shades it in flat faces, as rocks are painted. */
    piece(name, where, tint = '#ffffff', planes = false) {
      const mesh = nodes?.get(name);
      if (!mesh?.isMesh) return builder;
      const geometry = planes ? facets(mesh.geometry) : mesh.geometry;
      const { position: p, normal: n, uv: t } = geometry.attributes;
      place(where);
      color.set(tint);
      const base = position.length / 3;
      for (let i = 0; i < p.count; i++) push([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)], t.getX(i), t.getY(i), name === 'banner' ? 1 - p.getY(i) / 6 : 0);
      const count = geometry.index?.count ?? p.count;
      for (let i = 0; i < count; i++) index.push(base + (geometry.index ? geometry.index.getX(i) : i));
      return builder;
    },
    /**
     * A hewn block w x h x d with its middle at the bottom. `rough` moves the corners, `taper`
     * narrows the top, `surface` names a plain part of the atlas.
     */
    block(w, h, d, where, { surface = 'stone', tint = '#ffffff', rough = 0.04, taper = 1, wedge = 0 } = {}) {
      place(where);
      color.set(tint);
      const corner = [];
      for (const y of [0, 1]) {
        for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const narrow = (y ? taper : 1) * (1 + (y ? wedge : -wedge));
          corner.push([
            sx * (w / 2) * narrow + rng.range(-rough, rough), y * h + rng.range(-rough, rough) * y, sz * (d / 2) * (y ? taper : 1) + rng.range(-rough, rough),
          ]);
        }
      }
      const faces = [[3, 2, 6, 7, w, h], [2, 1, 5, 6, d, h], [1, 0, 4, 5, w, h], [0, 3, 7, 4, d, h], [7, 6, 5, 4, w, d], [0, 1, 2, 3, w, d]];
      const [ax, ay, span] = SURFACES[surface];
      for (const [a, b, c, e, fw, fh] of faces) {
        const [pa, pb, pc] = [corner[a], corner[b], corner[c]];
        const u = pb.map((v, i) => v - pa[i]);
        const v = pc.map((q, i) => q - pa[i]);
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        // 1 m of stone is about 100 pixels, so that strokes have one size on small and large blocks.
        const pw = Math.min(span, 100 * fw);
        const ph = Math.min(span, 100 * fh);
        const x0 = ax + rng.next() * (span - pw);
        const y0 = ay + rng.next() * (span - ph);
        const base = position.length / 3;
        [a, b, c, e].forEach((k, i) => push(corner[k], n, (x0 + (i === 1 || i === 2 ? pw : 0)) / ATLAS, (y0 + (i < 2 ? ph : 0)) / ATLAS));
        index.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
      return builder;
    },
    /** A rough standing stone: six uneven sides in flat facets, narrower towards a slanted top. */
    shard(w, h, d, where, { tint = '#ffffff', rough = 0.12, taper = 0.6 } = {}) {
      place(where);
      color.set(tint);
      const slant = rng.range(-0.5, 0.5);
      const rings = [[0, 1.08], [0.34, 1], [0.72, (1 + taper) / 2 + 0.08], [0.94, taper]].map(([t, wide], level) => Array.from({ length: 6 }, (_, i) => {
        const a = ((i + 0.5) / 6) * Math.PI * 2;
        const x = Math.sin(a) * 0.58 * w * wide + rng.range(-rough, rough);
        return [x, t * h + (level === 3 ? x * slant : level ? rng.range(-rough, rough) * 2 : 0), Math.cos(a) * 0.58 * d * wide + rng.range(-rough, rough)];
      }));
      const face = (...corners) => {
        const [a, b, c] = corners;
        const u = b.map((v, i) => v - a[i]);
        const v = c.map((q, i) => q - a[i]);
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const base = position.length / 3;
        corners.forEach((p) => push(p, n, 0, 0));
        index.push(base, base + 1, base + 2);
      };
      const tip = [rng.range(-0.2, 0.2) * w * taper, h, 0];
      for (let i = 0; i < 6; i++) {
        const k = (i + 1) % 6;
        for (let level = 0; level < 3; level++) {
          const [low, high] = [rings[level], rings[level + 1]];
          face(low[i], low[k], high[k]);
          face(low[i], high[k], high[i]);
        }
        face(rings[3][i], rings[3][k], tip);
      }
      return builder;
    },
    /** The collected geometry, or null when nothing was added. */
    geometry() {
      if (!index.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
      if (sway.some((v) => v > 0)) g.setAttribute('sway', new THREE.Float32BufferAttribute(sway, 1));
      g.setIndex(index);
      g.computeBoundingSphere();
      return g;
    },
    mesh(material, name) {
      const mesh = new THREE.Mesh(builder.geometry() ?? new THREE.BufferGeometry(), material);
      mesh.name = name;
      mesh.receiveShadow = true;
      return mesh;
    },
  };
  return builder;
}

// Cloth hangs from its upper edge; `sway` says how far below it a point lies.
const HANGING = {
  key: 'hanging',
  uniforms: {},
  vertexPars: 'attribute float sway;',
  vertex: /* glsl */ `
    if (sway > 0.0) {
      vec2 blow = windOffset(position.xz * 1.7 + position.y * 0.35, fract(position.x * 0.13));
      transformed.xz += blow * sway * (0.35 + 0.65 * sway) * 0.7;
      transformed.y += dot(blow, blow) * sway * sway * 0.12;
    }`,
};

const shared = new WeakMap();

/** The two materials of the props atlas, made once for each renderer. */
export async function propsKit({ render, assets }) {
  if (!shared.has(render)) {
    shared.set(render, Promise.all([assets.gltf('props/props.glb'), assets.texture('props/props_atlas.webp')]).then(([model, atlas]) => ({
      nodes: model.nodes,
      atlas,
      stone: render.makePaint({ map: atlas, vertexColor: true }),
      cloth: render.makePaint({ map: atlas, vertexColor: true, twoSided: true, patch: HANGING }),
    })));
  }
  return shared.get(render);
}

/** A far shape: plain coloured blocks. regions/index.js merges the shapes of all regions. */
export function farMesh(build) {
  const builder = createBuilder();
  build(builder);
  return new THREE.Mesh(builder.geometry(), undefined);
}
