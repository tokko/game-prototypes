// Plants and trees: positions are fixed at load, one instanced mesh per species holds those of the
// tiles in view.
import * as THREE from 'three';
import { makeRng } from '../core/rng.js';
import { WORLD } from '../core/constants.js';
import { clamp } from '../core/math.js';
import { BIRCHES } from '../world/layout/birches.js';
import { noise, shoreDistance } from '../world/height.js';

const TILE = 25;
const TILES = Math.ceil((WORLD.half * 2) / TILE);

// Cells of foliage.webp in pixels: x0, top, x1, ground line; and the size of the card in metres.
const CELLS = {
  tussock: { box: [50, 110, 490, 494], w: 1.15, h: 0.95, cards: 3 },
  heather: { box: [534, 180, 1010, 497], w: 1.05, h: 0.6, cards: 3 },
  bracken: { box: [50, 110, 490, 494], w: 1.4, h: 0.85, cards: 3 },
  reed: { box: [550, 524, 960, 1006], w: 1.3, h: 1.95, cards: 2 },
};

/** Crossed cards. Their normals point up and a little outwards, so a cushion is lit as one form. */
function cardGeometry({ box, w, h, cards }) {
  const position = [];
  const normal = [];
  const uv = [];
  const index = [];
  const [u0, v0, u1, v1] = box.map((p) => p / 1024);
  for (let c = 0; c < cards; c++) {
    const angle = (c / cards) * Math.PI + 0.3;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const lean = (c - (cards - 1) / 2) * 0.12;
    const base = position.length / 3;
    for (const [side, up] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) {
      position.push(cos * side * w / 2 - sin * lean * up, up * h, sin * side * w / 2 + cos * lean * up);
      normal.push(cos * side * 0.45, 0.85, sin * side * 0.45);
      uv.push(side < 0 ? u0 : u1, up ? v0 : v1);
    }
    index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

function trunkGeometry() {
  const geometry = new THREE.CylinderGeometry(0.42, 1, 1, 6, 5, true).translate(0, 0.5, 0);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    // A slight bend, and roots that flare; x and z are in trunk radii.
    const flare = 1 + 0.7 * Math.max(0, 1 - y * 9);
    p.setX(i, p.getX(i) * flare + Math.sin(y * 3.2) * 1.6);
    p.setZ(i, p.getZ(i) * flare + Math.sin(y * 2.1 + 1) * 1.1 - 0.9);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Hanging sprays round the upper half of the tree, in units of its height. */
function crownGeometry(cards) {
  const rng = makeRng(41);
  const position = [];
  const normal = [];
  const uv = [];
  const index = [];
  for (let c = 0; c < cards; c++) {
    const level = c / (cards - 1);
    const y = 0.42 + 0.62 * level;
    const angle = c * 2.4 + rng.range(-0.3, 0.3);
    const out = (0.1 + 0.05 * rng.next()) * Math.sin(Math.PI * (0.2 + 0.72 * level));
    const size = (0.3 - 0.09 * level) * rng.range(0.9, 1.15);
    const cx = Math.sin(angle) * out;
    const cz = Math.cos(angle) * out;
    const turn = angle + rng.range(-0.8, 0.8);
    const base = position.length / 3;
    for (const [side, up] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) {
      const x = cx + Math.cos(turn) * side * size / 2 + Math.sin(angle) * (1 - up) * size * 0.25;
      const z = cz - Math.sin(turn) * side * size / 2 + Math.cos(angle) * (1 - up) * size * 0.25;
      position.push(x, y - (1 - up) * size, z);
      normal.push(x * 6, 0.35 + (level - 0.5) * 0.8, z * 6);
      uv.push(side < 0 ? 0.015 : 0.475, up ? 0.512 : 0.97);
    }
    index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

/** Two whole trees painted from the same sprays, for the wood seen from afar. */
function paintFarBirches(foliage) {
  const w = 256;
  const h = 512;
  const canvas = new OffscreenCanvas(w * 2, h);
  const g = canvas.getContext('2d');
  const rng = makeRng(77);
  for (let tree = 0; tree < 2; tree++) {
    const middle = w * tree + w / 2;
    const bend = tree ? 14 : -10;
    const at = (t) => middle + Math.sin(t * 2.6) * bend;
    for (let y = 0; y < 100; y++) {
      const t = y / 100;
      const wide = 12 * (1 - t * 0.72);
      const shade = rng.next();
      g.fillStyle = shade < 0.16 ? '#2A2628' : shade < 0.4 ? '#B9AFA8' : '#E6E0D6';
      g.fillRect(at(t) - wide / 2, h - 6 - (t * (h - 90)) - 6, wide, 6);
      g.fillStyle = 'rgba(74,60,84,0.55)';
      g.fillRect(at(t) + wide * 0.1, h - 6 - (t * (h - 90)) - 6, wide * 0.4, 6);
    }
    if (!foliage.image?.width || foliage.image.data) continue;
    // Loose tiers of sprays with air between them, smaller and closer towards the top.
    for (let i = 0; i < 17; i++) {
      const level = i / 16;
      const size = 104 - 50 * level;
      const spread = Math.sin(Math.PI * (0.2 + 0.72 * level)) * 74;
      const x = at(level) + (i % 2 ? 1 : -1) * rng.range(0.25, 1) * spread;
      const y = h * 0.6 - level * (h * 0.58) + rng.range(-8, 8);
      g.save();
      g.translate(x, y);
      g.rotate((x - middle) / 160 + rng.range(-0.25, 0.25));
      g.drawImage(foliage.image, 16, 524, 470, 470, -size / 2, 0, size, size);
      g.restore();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  texture.anisotropy = 4;
  return texture;
}

function farGeometry() {
  const geometry = new THREE.BufferGeometry();
  const position = [];
  const normal = [];
  const uv = [];
  const index = [];
  for (let c = 0; c < 2; c++) {
    const [x, z] = c ? [0, 1] : [1, 0];
    for (const [side, up] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) {
      position.push(x * side * 0.27, up * 1.06, z * side * 0.27);
      normal.push(x * side * 0.8, 0.25 + up * 0.3, z * side * 0.8);
      uv.push((c + (side < 0 ? 0 : 1)) / 2, up ? 0 : 1);
    }
    index.push(c * 4, c * 4 + 1, c * 4 + 2, c * 4 + 1, c * 4 + 3, c * 4 + 2);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

/** All plants of the valley: species -> list of { x, z, size, turn, tint }. */
function plant(world, splat) {
  const rng = makeRng(311);
  const out = { tussock: [], heather: [], bracken: [], reed: [] };
  const at = (data, x, z, channel) => {
    const u = clamp(Math.floor(((x + WORLD.half) / (WORLD.half * 2)) * 512), 0, 511);
    const v = clamp(Math.floor(((z + WORLD.half) / (WORLD.half * 2)) * 512), 0, 511);
    return data[(v * 512 + u) * 4 + channel] / 255;
  };
  const add = (kind, x, z, lo, hi) => out[kind].push({ x, z, size: rng.range(lo, hi), turn: rng.range(0, 6.283), tint: rng.next() });
  const step = 1.05;
  for (let gz = -WORLD.half + 1; gz < WORLD.half - 1; gz += step) {
    for (let gx = -WORLD.half + 1; gx < WORLD.half - 1; gx += step) {
      const x = gx + rng.next() * step;
      const z = gz + rng.next() * step;
      const roll = rng.next();
      const heather = at(splat.splatAData, x, z, 0);
      const growth = at(splat.surfaceData, x, z, 3);
      const litter = at(splat.splatAData, x, z, 1);
      if (heather > 0.35 && roll < heather * 0.62) add('heather', x, z, 0.55, 1.15);
      else if (litter > 0.45 && growth > 0.2 && roll < 0.05 * noise(x / 14, z / 14, 120)) add('bracken', x, z, 0.7, 1.25);
      else if (growth > 0.6 && roll < 0.028) add('tussock', x, z, 0.55, 1.1);
      if (Math.abs(x) < 120 && Math.abs(z) < 100) {
        const d = shoreDistance(x, z);
        if (d > -5 && d < 2.5 && noise(x / 13, z / 13, 121) > 0.56 && roll < 0.75 && world.waterDepth(x, z) < 0.6) add('reed', x, z, 0.75, 1.15);
      }
    }
  }
  return out;
}

const matrix = new THREE.Matrix4();
const turn = new THREE.Quaternion();
const lean = new THREE.Quaternion();
const where = new THREE.Vector3();
const scale = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const EAST = new THREE.Vector3(1, 0, 0);

/** Instances sorted by tile, so that a tile is copied in one go. */
function sortTiles(items, write) {
  const tileOf = (p) => clamp(Math.floor((p.z + WORLD.half) / TILE), 0, TILES - 1) * TILES
    + clamp(Math.floor((p.x + WORLD.half) / TILE), 0, TILES - 1);
  const sorted = [...items].sort((a, b) => tileOf(a) - tileOf(b));
  const matrices = new Float32Array(sorted.length * 16);
  const colours = new Float32Array(sorted.length * 3);
  const start = new Int32Array(TILES * TILES + 1);
  const color = new THREE.Color();
  sorted.forEach((item, i) => {
    color.setRGB(1, 1, 1);
    write(item, color);
    matrix.compose(where, turn, scale).toArray(matrices, i * 16);
    color.toArray(colours, i * 3);
    start[tileOf(item) + 1]++;
  });
  for (let i = 0; i < TILES * TILES; i++) start[i + 1] += start[i];
  return { matrices, colours, start };
}

function instanced(geometry, material, sorted, name) {
  const capacity = Math.max(1, sorted.matrices.length / 16);
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.count = 0;
  mesh.name = name;
  return mesh;
}

function fill(mesh, { matrices, colours, start }, tiles) {
  let n = 0;
  for (const t of tiles) {
    const a = start[t];
    const b = start[t + 1];
    if (a === b) continue;
    mesh.instanceMatrix.array.set(matrices.subarray(a * 16, b * 16), n * 16);
    mesh.instanceColor.array.set(colours.subarray(a * 3, b * 3), n * 3);
    n += b - a;
  }
  mesh.count = n;
  mesh.visible = n > 0;
  if (!n) return;
  for (const [attribute, size] of [[mesh.instanceMatrix, 16], [mesh.instanceColor, 3]]) {
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, n * size);
    attribute.needsUpdate = true;
  }
}

// A birch that stands beside the line from the camera to the one it follows goes as a whole, trunk
// and crown: half a trunk would hide him as well as a whole one.
const STAND = {
  key: 'stand',
  uniforms: {},
  vertexPars: 'uniform vec3 uEyeLine;\nvarying float vStand;',
  vertex: /* glsl */ `
    {
      vec2 sight = uEyeLine.xz - cameraPosition.xz;
      vec2 from = instanceMatrix[3].xz - cameraPosition.xz;
      float along = clamp(dot(from, sight) / max(dot(sight, sight), 0.01), 0.0, 0.85);
      vStand = smoothstep(1.7, 2.6, length(from - sight * along));
    }`,
  fragmentPars: 'varying float vStand;',
  fragment: 'if (vStand < 1.0 && texture2D(uBrush, gl_FragCoord.xy / 180.0).g >= vStand) discard;',
};

const BARK = {
  ...STAND,
  key: 'bark',
  // Dark cross marks, denser towards the foot.
  fragment: /* glsl */ `
    ${STAND.fragment}
    float barkUp = vPaintAt.y;
    float barkMark = texture2D(uBrush, vec2(vPaintAt.x * 0.55 + vPaintAt.z * 0.55, barkUp * 0.62)).r;
    float barkFine = texture2D(uBrush, vec2(vPaintAt.x * 1.7 - vPaintAt.z * 1.7, barkUp * 2.1)).b;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.023, 0.019, 0.021), smoothstep(0.62, 0.7, barkMark) * step(0.35, barkFine));
    diffuseColor.rgb *= 0.82 + 0.36 * barkFine;`,
};

export function createScatter({ render, world, splat, foliage, tier }) {
  const group = new THREE.Group();
  const { makePaint } = render;
  const plants = plant(world, splat);
  const cards = makePaint({ map: foliage, alphaTest: true, twoSided: true, wind: 0.1 });
  const kinds = [];
  const add = (geometry, material, items, write, name, near, far) => {
    const sorted = sortTiles(items, write);
    const mesh = instanced(geometry, material, sorted, name);
    group.add(mesh);
    kinds.push({ mesh, sorted, near, far });
    return mesh;
  };

  const reach = tier.plants;
  const tints = {
    heather: (c, t) => c.setRGB(0.86 + 0.24 * t, 0.98 + 0.2 * t, 0.62 + 0.24 * (1 - t)),
    tussock: (c, t) => c.setRGB(0.86 + 0.34 * t, 0.8 + 0.26 * t, 0.7 + 0.2 * t),
    bracken: (c, t) => c.setRGB(0.78 + 0.3 * t, 0.62 + 0.25 * t, 0.4 + 0.15 * t),
    reed: (c, t) => c.setRGB(0.9 + 0.2 * t, 0.9 + 0.15 * t, 0.85 + 0.15 * t),
  };
  for (const [kind, cell] of Object.entries(CELLS)) {
    add(cardGeometry(cell), cards, plants[kind], (item, color) => {
      where.set(item.x, world.groundY(item.x, item.z) - 0.05, item.z);
      turn.setFromAxisAngle(UP, item.turn);
      scale.setScalar(item.size);
      tints[kind](color, item.tint);
    }, kind, 0, kind === 'reed' ? Math.max(reach, tier.reeds) : reach);
  }

  // Birches: whole trees near the camera, painted cards behind.
  const { birchNear } = tier;
  const stand = (wide) => (item, color) => {
    where.set(item.x, world.groundY(item.x, item.z) - 0.1, item.z);
    turn.setFromAxisAngle(UP, item.yaw).multiply(lean.setFromAxisAngle(EAST, item.lean));
    scale.set(wide ? item.h : item.r, item.h, wide ? item.h : item.r);
    if (wide) color.setRGB(0.95 + 0.4 * item.tint, 0.92 + 0.1 * (1 - item.tint), 0.55 + 0.35 * (1 - item.tint));
  };
  const bark = makePaint({ patch: BARK });
  bark.color.set('#E6E0D6');
  add(trunkGeometry(), bark, BIRCHES, stand(false), 'birch-trunks', 0, birchNear);
  const crowns = makePaint({ map: foliage, alphaTest: true, twoSided: true, wind: 0.1, patch: STAND });
  add(crownGeometry(tier.post === 'none' ? 10 : 20), crowns, BIRCHES, stand(true), 'birch-crowns', 0, birchNear);
  const farCards = makePaint({ map: paintFarBirches(foliage), alphaTest: true, twoSided: true });
  farCards.defines.PAINT_LANDMARK = '';
  add(farGeometry(), farCards, BIRCHES, (item, color) => {
    stand(true)(item, color);
    color.setRGB(1.45 + 0.35 * item.tint, 1.2 + 0.12 * (1 - item.tint), 0.95);
  }, 'birches-far', birchNear, 600);

  const boxes = [];
  for (let tz = 0; tz < TILES; tz++) {
    for (let tx = 0; tx < TILES; tx++) {
      const x = tx * TILE - WORLD.half;
      const z = tz * TILE - WORLD.half;
      const ys = [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]].map(([u, v]) => world.groundY(x + u * TILE, z + v * TILE));
      boxes.push(new THREE.Box3(new THREE.Vector3(x - 3, Math.min(...ys) - 2, z - 3), new THREE.Vector3(x + TILE + 3, Math.max(...ys) + 20, z + TILE + 3)));
    }
  }
  const shown = new Uint8Array(TILES * TILES);   // bit per kind
  const lists = kinds.map(() => []);

  return {
    group,
    dispose() {
      for (const { mesh } of kinds) [mesh, mesh.geometry].forEach((o) => o.dispose());
      [cards, crowns, bark, farCards.map, farCards].forEach((o) => o.dispose());
    },
    update(eye, frustum) {
      let changed = 0;
      for (let t = 0; t < boxes.length; t++) {
        let bits = 0;
        if (frustum.intersectsBox(boxes[t])) {
          const d = Math.hypot(Math.max(boxes[t].min.x - eye.x, eye.x - boxes[t].max.x, 0), Math.max(boxes[t].min.z - eye.z, eye.z - boxes[t].max.z, 0));
          kinds.forEach(({ near, far }, k) => { if (d < far && (d >= near || near === 0)) bits |= 1 << k; });
        }
        changed |= bits ^ shown[t];
        shown[t] = bits;
      }
      if (!changed) return;
      kinds.forEach((kind, k) => {
        if (!(changed & (1 << k))) return;
        const list = lists[k];
        list.length = 0;
        for (let t = 0; t < shown.length; t++) if (shown[t] & (1 << k)) list.push(t);
        fill(kind.mesh, kind.sorted, list);
      });
    },
  };
}
