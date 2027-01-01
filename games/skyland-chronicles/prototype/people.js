import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Blender-authored bodies and portraits share one vertex-coloured skinned draw.
// Geometry/material are cached; poses and skeletons belong to each actor.
const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, metalness: .04, flatShading: false, side: THREE.DoubleSide });
const templates = new Map();
const bodyAssets = new Map(), faceAssets = new Map();
const jointNames = ['hips', 'chest', 'head', 'leftArm', 'leftElbow', 'rightArm', 'rightElbow', 'leftThigh', 'leftKnee', 'rightThigh', 'rightKnee', 'hem', 'weapon', 'cargo', 'leftCane', 'leftFoot', 'rightFoot', 'pickedMushroom', 'leftHand', 'rightHand'];
const GOLD = '#dbaa53', WHITE = '#e5d6c6', BOOT = '#352733';
const named = {
  greg: { height: 2.02, build: 1.25, skin: '#dca075', hair: '#d6a440', style: 'braids', beard: 'full', coat: '#48346c', accent: '#863460', sleeveless: true, armor: true, eyes: '#4995d6' },
  ghost: { height: 1.82, build: .88, skin: '#d7a07d', hair: '#51404d', style: 'swept', beard: 'moustache', coat: '#285363', accent: '#676074', tails: true, suit: true, nervous: true },
  kendall: { height: 1.87, build: .92, skin: '#e5ae86', hair: '#c99541', style: 'quiff', coat: '#363478', accent: '#725292', suit: true, tails: true, glasses: true, cane: true, caneLeft: true, eyes: '#3e95d8' },
  mother: { height: 1.59, build: .87, skin: '#ddb28e', hair: '#b6b0bd', style: 'bun', coat: '#784276', accent: '#a9568e', female: true, skirt: true, shawl: true, old: true },
  marissa: { height: 1.13, build: .82, skin: '#f0bca5', hair: '#282234', style: 'braid', coat: '#3d4699', accent: '#6467b5', female: true, skirt: true, child: true, eyes: '#348bd1' },
  anton: { height: 2.08, build: 1.57, skin: '#d49268', hair: '#7c3926', style: 'crop', beard: 'full', coat: '#6b303c', accent: '#8b4346', sleeveless: true },
  ford: { height: 1.8, build: 1.06, skin: '#98694f', hair: '#797888', style: 'crop', beard: 'goatee', coat: '#34314f', accent: '#56506f', suit: true, tails: true, officer: true, old: true },
  raynard: { height: 1.83, build: 1.16, skin: '#d49672', hair: '#372b31', style: 'bald', coat: '#74314b', accent: '#492737', sleeveless: true, bracer: true, sneer: true },
  darius: { height: 1.81, build: 1.15, skin: '#bc805c', hair: '#302833', style: 'bun', beard: 'full', coat: '#86503d', accent: '#426c6a', rolled: true, sash: true },
  markus: { height: 1.9, build: 1.2, skin: '#ba8566', hair: '#342934', style: 'bald', coat: '#294b5a', accent: '#4f7480', suit: true, tails: true, cane: true, caneLeft: true },
  june: { height: 1.77, build: 1.03, skin: '#d7a17e', hair: '#62233e', style: 'updo', coat: '#70203e', accent: '#a43e66', female: true, skirt: true, keys: true },
  colonel: { height: 1.86, build: 1.12, skin: '#c99c80', hair: '#a6a3b6', style: 'swept', beard: 'full', coat: '#303469', accent: '#85345d', officer: true, tails: true, sash: true, old: true },
};
const citizens = {
  farmer: { coat: '#564363', accent: '#aa4c79', rolled: true, apron: true, cap: true },
  porter: { coat: '#423752', accent: '#97633e', rolled: true, basket: true, cap: true },
  worker: { coat: '#b3783d', accent: '#5d4b68', rolled: true, suspenders: true },
  seller: { coat: '#74463e', accent: '#d1ac85', female: true, skirt: true, apron: true, bonnet: true, rolled: true },
  shopkeeper: { coat: '#643954', accent: '#88627b', rolled: true, suit: true, keys: true, beard: 'moustache' },
  vendor: { coat: '#3e696a', accent: '#9e7148', female: true, tails: true, satchel: true, basketHand: true },
  gentleman: { coat: '#3a4064', accent: '#86728d', suit: true, tails: true, cane: true },
  lady: { coat: '#7757a0', accent: '#a582bd', female: true, skirt: true, hat: true },
  clerk: { coat: '#3e566b', accent: '#789496', female: true, glasses: true, suit: true, tails: true, folio: true, satchel: true },
  dockhand: { coat: '#395e72', accent: '#8b3c66', female: true, hair: '#aaa6b4', rolled: true, sash: true, build: 1.12 },
  apprentice: { coat: '#887591', accent: '#ab795d', satchel: true, goggles: true, rolled: true, height: 1.63, hair: '#a35532' },
  artisan: { coat: '#514563', accent: '#93553e', rolled: true, apron: true, tools: true, old: true, hair: '#b9adb3', beard: 'moustache', build: 1.16 },
  guard: { coat: '#383e83', accent: '#9a92b1', armor: true, tails: true, helmet: true },
  musketeer: { coat: '#3b3b76', accent: '#ad976c', tails: true, musket: true, hair: '#be9248', style: 'swept' },
  bandit: { height: 1.87, build: 1.3, coat: '#624037', accent: '#9b3b64', sleeveless: true, sash: true, sword: true, style: 'messy', sneer: true, beard: 'goatee', hair: '#382b2c', skin: '#c88c6a' },
  mage: { coat: '#443a73', accent: '#6f67aa', skirt: true, shawl: true, hood: true, staff: true },
};

function appearance(role, variant) {
  if (named[role]) return { ...named[role] };
  const n = Math.abs(Math.trunc(variant)) % 6;
  const s = { height: [1.73, 1.82, 1.67, 1.78, 1.86, 1.7][n], build: [.95, 1.08, .9, 1.13, .98, 1.04][n],
    skin: ['#d3a181', '#85563f', '#bd8365', '#e4b79a', '#714a39', '#b48f78'][n],
    hair: ['#3a2a2a', '#282430', '#8d5b39', '#a8a0a9', '#382a31', '#a28450'][n],
    style: ['swept', 'crop', 'bun', 'swept', 'braid', 'quiff'][n], beard: n === 0 || n === 3 ? 'full' : null,
    ...citizens[role] };
  if (role === 'farmer' && n % 2) { s.female = true; s.skirt = true; s.bonnet = true; s.cap = false; }
  if (s.female) { s.beard = null; s.style = n % 2 ? 'bun' : 'braid'; }
  if (role === 'lady') { s.coat = ['#944c87', '#368f8e', '#c17983', '#dcc8a4', '#69469a', '#4266ab'][n]; s.accent = ['#e1afc5', '#a8d7b6', '#e9b781', '#a97994', '#c6a0dc', '#c4c6e4'][n]; }
  if (role === 'gentleman') {
    s.coat = ['#405f91', '#34817b', '#885979', '#416cba', '#9d7654', '#6c467c'][n];
    s.height = [1.86, 1.9, 1.84, 1.88, 1.87, 1.85][n];
  }
  s.hem = role === 'lady' ? [.13, .2, .14, .26, .12, .18][n] : undefined;
  s.flare = role === 'lady' ? [.32, .27, .35, .29, .33, .28][n] : undefined;
  s.tail = role === 'gentleman' ? [.9, 1.08, .95, 1.03, .86, 1][n] : role === 'clerk' ? .82 : 1;
  return s;
}

/** Load the two Blender GLTF scenes once before constructing the world. */
export function preparePeople(bodyScene, faceScene) {
  for (const template of templates.values()) template.geometry.dispose();
  templates.clear();
  for (const assets of [bodyAssets, faceAssets]) {
    for (const asset of assets.values()) asset.geometry.dispose();
    assets.clear();
  }
  function collect(scene, prefix, assets) {
    scene.updateMatrixWorld(true);
    scene.traverse(object => {
      if (!object.isMesh || !object.name.startsWith(prefix)) return;
      const source = object.geometry.clone().applyMatrix4(object.matrixWorld);
      const raw = source.index ? source.toNonIndexed() : source;
      if (raw !== source) source.dispose();
      const count = raw.attributes.position.count;
      const region = new Float32Array(count), colors = new Float32Array(count * 3);
      const rgb = raw.attributes.color, mask = raw.attributes._face_region;
      for (let i = 0; i < count; i++) {
        colors.set([rgb.getX(i), rgb.getY(i), rgb.getZ(i)], i * 3);
        region[i] = mask ? mask.getX(i) : raw.attributes.uv?.getX(i) || 0;
      }
      raw.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      if (prefix === 'Body_') {
        if (!object.isSkinnedMesh) throw new Error(`Missing Blender body rig: ${object.name}`);
        const remap = object.skeleton.bones.map(bone => jointNames.indexOf(bone.name.split('__').pop()));
        const original = raw.attributes.skinIndex;
        const indices = new Uint16Array(count * 4);
        for (let i = 0; i < count; i++) for (let j = 0; j < 4; j++) {
          const bone = remap[original.getComponent(i, j)];
          if (bone < 0 || bone === undefined) throw new Error(`Unknown Blender joint in ${object.name}`);
          indices[i * 4 + j] = bone;
        }
        raw.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4));
      } else {
        raw.translate(0, 1.405, 0);
        const indices = new Uint16Array(count * 4), weights = new Float32Array(count * 4);
        for (let i = 0; i < count; i++) { indices[i * 4] = 2; weights[i * 4] = 1; }
        raw.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4));
        raw.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
      }
      for (const name of Object.keys(raw.attributes)) if (!['position', 'normal', 'color', 'skinIndex', 'skinWeight'].includes(name)) raw.deleteAttribute(name);
      assets.set(object.name.slice(prefix.length), { geometry: raw, region, meta: object.userData });
    });
  }
  collect(bodyScene, 'Body_', bodyAssets);
  collect(faceScene, 'Head_', faceAssets);
  for (const role of [...Object.keys(named), ...Object.keys(citizens)]) {
    if (!bodyAssets.has(role) || !faceAssets.has(role)) throw new Error(`Incomplete Blender person assets: ${role}`);
  }
  if (!bodyAssets.has('farmer_female')) throw new Error('Missing female farmer Blender body');
}

function tintRegions(geometry, regions, palettes) {
  const color = geometry.attributes.color;
  const ratios = new Map(Object.entries(palettes).map(([id, [from, to]]) => {
    const a = new THREE.Color(from), b = new THREE.Color(to);
    return [Number(id), [b.r / Math.max(a.r, .002), b.g / Math.max(a.g, .002), b.b / Math.max(a.b, .002)]];
  }));
  for (let i = 0; i < color.count; i++) {
    const ratio = ratios.get(Math.round(regions[i]));
    if (ratio) color.setXYZ(i, color.getX(i) * ratio[0], color.getY(i) * ratio[1], color.getZ(i) * ratio[2]);
  }
}

function bodyGeometry(s) {
  const asset = bodyAssets.get(s.role === 'farmer' && s.female ? 'farmer_female' : s.role);
  if (!asset) throw new Error('Call preparePeople(bodyScene, faceScene) before createPerson()');
  const geometry = asset.geometry.clone(), base = asset.meta;
  geometry.scale((s.build || 1) / base.canonical_build, 1, 1);
  tintRegions(geometry, asset.region, {
    1: [base.canonical_skin, s.skin], 2: [base.canonical_coat, s.coat],
    3: [base.canonical_accent, s.accent], 4: [s.suit ? base.canonical_coat : '#393243', s.suit ? s.coat : '#393243'],
    6: [base.canonical_coat, s.coat],
  });
  // Keep the six civilian cuts varied without changing the bind-pose joints.
  if (s.role === 'lady' || s.role === 'gentleman' || s.role === 'clerk') {
    const positions = geometry.attributes.position, joints = geometry.attributes.skinIndex, weights = geometry.attributes.skinWeight;
    for (let i = 0; i < positions.count; i++) {
      let hem = false;
      for (let j = 0; j < 4; j++) if (joints.getComponent(i, j) === 11 && weights.getComponent(i, j) > .05) hem = true;
      if (!hem) continue;
      const y = positions.getY(i), blend = THREE.MathUtils.clamp((1 - y) / .7, 0, 1);
      if (s.role === 'lady') {
        positions.setY(i, y + ((s.hem ?? .13) - .13) * blend);
        positions.setX(i, positions.getX(i) * (1 + ((s.flare ?? .32) / .32 - 1) * blend));
      } else positions.setY(i, .99 + (y - .99) * (s.tail || 1));
    }
    geometry.computeVertexNormals();
  }
  return geometry;
}

function faceGeometry(s) {
  const asset = faceAssets.get(s.role), geometry = asset.geometry.clone();
  tintRegions(geometry, asset.region, {
    1: [asset.meta.skin_srgb || s.skin, s.skin],
    2: [asset.meta.hair_srgb || s.hair, s.hair],
  });
  return geometry;
}

function makeTemplate(s) {
  const parts = [];
  const b = (s.build || 1) * 1.1, shoulder = .207 * b;
  // hips, chest, head, upper/lower arms, upper/lower legs, coat hem.
  const joints = [
    [-1, 0, .9, 0], [0, 0, .19, 0], [1, 0, .315, 0],
    [1, -shoulder, .265, 0], [3, -.015, -.27, 0],
    [1, shoulder, .265, 0], [5, .015, -.27, 0],
    [0, -.095 * b, -.035, 0], [7, 0, -.39, 0],
    [0, .095 * b, -.035, 0], [9, 0, -.39, 0], [0, 0, 0, 0],
    [6, .015, -.295, -.015], [1, 0, -.08, -.34],
    [4, -.015, -.295, -.015],
    [8, 0, -.395, 0], [10, 0, -.395, 0],
    [6, .015, -.295, -.015],
    [4, -.015, -.295, -.015], [6, .015, -.295, -.015],
  ];
  const col = new THREE.Color();
  function add(g, color, bone = 1) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const raw = g.index ? g.toNonIndexed() : g;
    if (raw !== g) g.dispose();
    raw.deleteAttribute('uv');
    const count = raw.attributes.position.count;
    const colors = new Float32Array(count * 3);
    const indices = new Uint16Array(count * 4), weights = new Float32Array(count * 4);
    col.set(color).multiplyScalar(1.14);
    for (let i = 0; i < count; i++) {
      const facet = .985 + ((Math.floor(i / 3) * 7) % 9) * .004;
      colors.set([col.r * facet, col.g * facet, col.b * facet], i * 3);
      indices[i * 4] = bone; weights[i * 4] = 1;
      if (bone === 1) {
        const chest = THREE.MathUtils.clamp((raw.attributes.position.getY(i) - .94) / .27, 0, 1);
        indices[i * 4 + 1] = 0; weights[i * 4] = chest; weights[i * 4 + 1] = 1 - chest;
      }
    }
    raw.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    raw.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4));
    raw.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
    parts.push(raw);
  }
  function box(x, y, z, w, h, d, color, bone = 1, rz = 0) {
    const g = new THREE.BoxGeometry(w, h, d); g.rotateZ(rz); g.translate(x, y, z); add(g, color, bone);
  }
  function gem(x, y, z, w, h, d, color, bone = 1, rz = 0) {
    const g = new THREE.IcosahedronGeometry(1, 0); g.scale(w, h, d); g.rotateZ(rz); g.translate(x, y, z); add(g, color, bone);
  }
  function rod(a, c, radius, color, bone = 1, radiusTop = radius) {
    const va = new THREE.Vector3(...a), vc = new THREE.Vector3(...c), dir = vc.clone().sub(va);
    const g = new THREE.CylinderGeometry(radiusTop, radius, dir.length(), 6);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    g.translate(...va.add(vc).multiplyScalar(.5).toArray()); add(g, color, bone);
  }
  // Horizontal elliptical sections give clothing actual waist, hip and shoulder cuts.
  function rings(sections, color, bone = 1, count = 10) {
    const vertices = [], indices = [];
    for (const [y, rx, rz, cx = 0, cz = 0] of sections) {
      for (let i = 0; i < count; i++) {
        const a = i * Math.PI * 2 / count;
        vertices.push(cx + Math.sin(a) * rx, y, cz - Math.cos(a) * rz);
      }
    }
    for (let j = 0; j < sections.length - 1; j++) for (let i = 0; i < count; i++) {
      const a = j * count + i, k = j * count + (i + 1) % count;
      indices.push(a, a + count, k, k, a + count, k + count);
    }
    const bottom = sections[0], top = sections[sections.length - 1];
    const bi = vertices.length / 3; vertices.push(bottom[3] || 0, bottom[0], bottom[4] || 0);
    const ti = vertices.length / 3; vertices.push(top[3] || 0, top[0], top[4] || 0);
    for (let i = 0; i < count; i++) {
      indices.push(bi, i, (i + 1) % count);
      indices.push(ti, (sections.length - 1) * count + (i + 1) % count, (sections.length - 1) * count + i);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); g.setIndex(indices); add(g, color, bone);
  }
  function panel(points, z, depth, color, bone = 1) {
    const shape = new THREE.Shape(); points.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y)); shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1, curveSegments: 1 });
    g.translate(0, 0, z < 0 && bone === 1 ? z - .022 : z); add(g, color, bone);
  }
  // Bodies and faces are newly authored Blender assets. Only held accessories
  // below are constructed here, then everything shares one skinned draw.
  parts.push(bodyGeometry(s));
  parts.push(faceGeometry(s));
  if (s.keys || s.tools || s.satchel) {
    const x = .18 * b;
    box(x, .83, .005, .11, .17, .085, '#78533f');
    box(x, .91, -.045, .12, .035, .015, '#a37750');
    if (s.keys) for (let i = 0; i < 3; i++) {
      rod([x + (i - 1) * .026, .88, -.059], [x + (i - 1) * .026, .76 - i * .012, -.059], .005, GOLD);
      box(x + (i - 1) * .026 + .008, .775 - i * .012, -.059, .02, .009, .012, GOLD);
    }
    if (s.tools) { rod([x, .85, -.06], [x, 1.02, -.06], .011, '#b38a58'); box(x, 1.025, -.06, .07, .027, .028, '#87879a'); }
  }
  if (s.folio) box(shoulder + .025, .79, -.055, .045, .23, .17, '#745946', 6);
  if (s.basket || s.basketHand || s.role === 'farmer' || s.role === 'seller') {
    const cx = s.basketHand ? shoulder + .02 : 0, cy = s.basketHand ? .53 : .99, cz = s.basketHand ? -.04 : -.36;
    const bone = s.basketHand ? 6 : 13;
    rings([[cy - .14, .14, .1, cx, cz], [cy + .13, .205, .14, cx, cz]], '#95633e', bone, 10);
    rings([[cy + .115, .209, .144, cx, cz], [cy + .148, .21, .145, cx, cz]], '#ba8855', bone, 10);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      rod([cx + Math.sin(a) * .14, cy - .14, cz + Math.cos(a) * .1], [cx + Math.sin(a) * .209, cy + .12, cz + Math.cos(a) * .145], .009, '#b18454', bone);
    }
    for (const side of [-1, 1]) {
      rod([cx + side * .19, cy + .13, cz - .055], [cx + side * .23, cy + .22, cz - .055], .016, '#b78146', bone);
      rod([cx + side * .23, cy + .22, cz - .055], [cx + side * .23, cy + .22, cz + .055], .016, '#b78146', bone);
      rod([cx + side * .23, cy + .22, cz + .055], [cx + side * .19, cy + .13, cz + .055], .016, '#b78146', bone);
    }
    for (let i = 0; i < 7; i++) {
      const x = cx + Math.sin(i * 2.4) * .13, z = cz + Math.cos(i * 2.4) * .08, y = cy + .15 + (i % 2) * .065;
      rod([x, y - .03, z], [x, y + .035, z], .015, WHITE, bone);
      const cap = new THREE.SphereGeometry(.082, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2);
      cap.scale(1.1, .62, .9); cap.translate(x, y + .025, z); add(cap, i % 2 ? '#f0d7b4' : '#ee8d46', bone);
    }
  }
  if (s.role === 'farmer') {
    rod([shoulder + .03, .76, -.04], [shoulder + .03, .9, -.04], .022, '#ead3ad', 17);
    const cap = new THREE.SphereGeometry(.083, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2);
    cap.scale(1, .6, 1); cap.translate(shoulder + .03, .9, -.04); add(cap, '#f19a51', 17);
  }
  if (s.cane || s.staff) {
    const x = (shoulder + .04) * (s.caneLeft ? -1 : 1), y = s.staff ? 1.72 : .85, bone = s.caneLeft ? 14 : 12;
    rod([x, .025, -.025], [x, y, -.025], .019, s.staff ? '#70503f' : GOLD, bone);
    gem(x, y + .025, -.025, .05, s.staff ? .09 : .045, .05, s.role === 'kendall' || s.staff ? '#bcb1df' : GOLD, bone);
    rod([x, .026, -.025], [x, .071, -.025], .024, GOLD, bone);
  }
  if (s.musket) {
    // Muzzle down at rest; flexing the elbow raises it toward forward -Z.
    box(shoulder + .03, .89, -.065, .062, .34, .081, '#95603e', 12);
    box(shoulder + .03, .61, -.065, .048, .25, .063, '#a77648', 12);
    rod([shoulder + .03, .73, -.065], [shoulder + .03, -.03, -.065], .023, '#a19aad', 12);
    for (const y of [.27, .48, .7]) box(shoulder + .03, y, -.065, .065, .025, .076, GOLD, 12);
    box(shoulder + .065, .75, -.062, .057, .044, .04, GOLD, 12);
  }
  if (s.sword) {
    panel([[shoulder, .7], [shoulder + .06, .7], [shoulder + .048, .05], [shoulder + .03, -.05], [shoulder + .012, .05]], -.047, .029, '#c6bfd5', 12);
    rod([shoulder + .03, .74, -.03], [shoulder + .03, .9, -.03], .024, '#5e3a37', 12);
    box(shoulder + .03, .72, -.03, .2, .036, .05, GOLD, 12);
    gem(shoulder + .03, .905, -.03, .035, .028, .03, GOLD, 12);
  }
  if (['worker', 'dockhand', 'apprentice'].includes(s.role)) {
    box(0, 1.02, -.34, .39, .26, .28, '#a97746', 13);
    for (const x of [-.16, 0, .16]) box(x, 1.02, -.489, .028, .27, .018, '#d2a16a', 13);
    for (const y of [.9, 1.14]) box(0, y, -.493, .4, .024, .025, '#795035', 13);
  }
  if (s.tails && s.tail && s.tail !== 1) for (const part of parts) {
    if (part.attributes.skinIndex.getX(0) !== 11) continue;
    const position = part.attributes.position;
    for (let i = 0; i < position.count; i++) position.setY(i, .94 + (position.getY(i) - .94) * s.tail);
  }
  const geometry = mergeGeometries(parts, false); parts.forEach(g => g.dispose());
  geometry.computeBoundingSphere();
  return { geometry, joints, spec: s };
}

/** Feet at origin, Y up, facing -Z. Caller owns root position/rotation/scale. */
export function createPerson(role, variant = 0) {
  if (role === 'bouncer') role = 'anton';
  if (!named[role] && !citizens[role]) throw new Error(`Unknown Skyland person role: ${role}`);
  const v = Number.isFinite(variant) ? Math.abs(Math.trunc(variant)) % 6 : 0;
  const key = named[role] ? role : `${role}:${v}`;
  if (!templates.has(key)) templates.set(key, makeTemplate({ ...appearance(role, v), role }));
  const template = templates.get(key), s = template.spec;
  const root = new THREE.Group(); root.name = `person:${role}`;
  const model = new THREE.Group(); model.name = 'body'; model.scale.setScalar((s.height || 1.75) / (s.child ? 1.86 : 1.83)); root.add(model);
  const bones = template.joints.map(([, x, y, z], i) => {
    const bone = new THREE.Bone(); bone.name = jointNames[i];
    bone.position.set(x, y, z); return bone;
  });
  template.joints.forEach(([parent], i) => { if (parent >= 0) bones[parent].add(bones[i]); });
  const mesh = new THREE.SkinnedMesh(template.geometry, material); mesh.name = role; mesh.add(bones[0]);
  mesh.bind(new THREE.Skeleton(bones)); mesh.castShadow = true; mesh.receiveShadow = true;
  // A fixed animation envelope avoids per-frame skinned bounds calculations.
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.8);
  model.add(mesh);
  root.userData.role = role; root.userData.height = s.height || 1.75;
  // Two-hand sword grip is solved in chest space so elbows bend toward one hilt.
  const axis = new THREE.Vector3(), pole = new THREE.Vector3(), elbow = new THREE.Vector3();
  const target = new THREE.Vector3(), reach = new THREE.Vector3(), rest = new THREE.Vector3();
  const turn = new THREE.Quaternion(), bladeOrientation = new THREE.Quaternion();
  const ankle = new THREE.Vector3(), ankleTurn = new THREE.Quaternion();
  const ankleHeights = [0, 0];
  function grip(upper, lower, side, x, y, z, elbowSide = side, elbowDepth = .2) {
    target.set(x, y, z); axis.copy(target).sub(bones[upper].position);
    const l1 = Math.hypot(.015, .27), l2 = Math.hypot(.015, .295, .015), d = Math.min(axis.length(), l1 + l2 - .005);
    axis.normalize();
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    pole.set(elbowSide, -.7, elbowDepth).addScaledVector(axis, -pole.dot(axis)).normalize();
    elbow.copy(bones[upper].position).addScaledVector(axis, a).addScaledVector(pole, h);
    rest.set(side * .015, -.27, 0).normalize(); reach.copy(elbow).sub(bones[upper].position).normalize();
    bones[upper].quaternion.setFromUnitVectors(rest, reach);
    rest.set(side * .015, -.295, -.015).normalize(); reach.copy(target).sub(elbow).normalize();
    turn.setFromUnitVectors(rest, reach);
    bones[lower].quaternion.copy(bones[upper].quaternion).invert().multiply(turn);
  }
  function plantLeg(thigh, knee, x, y, z) {
    target.set(x, y, z); axis.copy(target).sub(bones[thigh].position);
    const d = Math.min(axis.length(), .779), a = (.39 * .39 - .395 * .395 + d * d) / (2 * d);
    axis.normalize(); pole.set(0, 0, -1).addScaledVector(axis, -pole.dot(axis)).normalize();
    elbow.copy(bones[thigh].position).addScaledVector(axis, a).addScaledVector(pole, Math.sqrt(Math.max(0, .39 * .39 - a * a)));
    rest.set(0, -1, 0); reach.copy(elbow).sub(bones[thigh].position).normalize();
    bones[thigh].quaternion.setFromUnitVectors(rest, reach);
    reach.copy(target).sub(elbow).normalize(); turn.setFromUnitVectors(rest, reach);
    bones[knee].quaternion.copy(bones[thigh].quaternion).invert().multiply(turn);
  }
  function hand(index, x, y, z) {
    const upper = index === 18 ? 3 : 5;
    turn.setFromEuler(new THREE.Euler(x, y, z));
    bones[index].quaternion.copy(bones[1].quaternion).multiply(bones[upper].quaternion).multiply(bones[upper + 1].quaternion).invert().multiply(turn);
  }
  let stride = v * .73 + (role === 'gentleman' ? 3.1 : .88);
  function update({ time = 0, dt = 0, speed = 0, action = 'idle', phase = 0 } = {}) {
    const moving = action === 'walk' || action === 'walktalk' || (speed > .1 && !['sit', 'hurt', 'chute', 'descend', 'kneel', 'pick'].includes(action));
    const threat = action === 'fight' || (s.sword && action === 'idle');
    const aiming = s.musket && (action === 'fight' || action === 'watch' || action === 'kneel');
    const run = Math.min(1, Math.max(0, (speed - 1.8) / 2.5));
    stride += Math.max(0, Math.min(dt, .1)) * (4.4 + Math.max(0, speed) * 1.6);
    const wave = Math.sin(stride), breath = Math.sin(time * 1.8 + v), gesture = Math.sin(time * 4 + phase * Math.PI * 2);
    for (const bone of bones) { bone.rotation.set(0, 0, 0); bone.scale.setScalar(1); }
    bones[15].position.set(0, -.395, 0); bones[16].position.set(0, -.395, 0);
    bones[13].scale.setScalar(action === 'carry' || action === 'offer' || s.role === 'seller' ? (s.basket || s.role === 'farmer' ? .9 : 1) : 0);
    bones[13].position.set(0, -.08, -.34);
    bones[17].scale.setScalar(action === 'pick' ? 1 : 0);
    bones[0].position.set(0, .9, 0);
    bones[1].rotation.z = breath * .004; bones[2].rotation.y = Math.sin(time * .45 + v) * .025;
    bones[3].rotation.set(.08, 0, -.09); bones[5].rotation.set(-.04, 0, .07);
    bones[4].rotation.x = .28; bones[6].rotation.x = .22;
    // A small weight shift and relaxed elbows, with feet planted under the hips.
    if (!moving) {
      bones[1].rotation.y = (v % 2 ? 1 : -1) * .035;
      bones[7].rotation.z = -.055; bones[9].rotation.z = .055;
      if (s.suit && !s.cane) { bones[3].rotation.x = .13; bones[4].rotation.x = .8; bones[3].rotation.z = .17; }
    }
    if (moving) {
      const amp = .34 + run * .49;
      bones[7].rotation.x = wave * amp; bones[9].rotation.x = -wave * amp;
      bones[8].rotation.x = -Math.max(0, -wave) * (.55 + run * .7);
      bones[10].rotation.x = -Math.max(0, wave) * (.55 + run * .7);
      bones[3].rotation.x = -wave * amp * .7; bones[5].rotation.x = wave * amp * .7;
      bones[4].rotation.x = .18 + run * .65; bones[6].rotation.x = .18 + run * .65;
      bones[0].position.y += Math.abs(wave) * (.022 + run * .027);
      bones[1].rotation.x = -.025 - run * .09; bones[1].rotation.y = wave * .085;
      bones[11].rotation.x = wave * .035; bones[11].rotation.z = wave * .025;
    }
    if (s.old) { bones[1].rotation.x -= .03; bones[2].rotation.x += .015; }
    if (s.nervous && !moving) { bones[1].rotation.y = Math.sin(time * .9) * .045; bones[2].rotation.y = Math.sin(time * .8) * .09; bones[6].rotation.x = 1.9; bones[5].rotation.x = .25; bones[5].rotation.z = -.3; }
    if (action === 'idle' && s.role === 'farmer') {
      bones[1].rotation.x = -.38; bones[2].rotation.x = -.13;
      bones[3].rotation.set(.82, 0, .08); bones[4].rotation.x = .22;
      bones[5].rotation.set(.84 + breath * .035, 0, -.06); bones[6].rotation.x = .18;
    }
    if (action === 'pick') {
      bones[1].rotation.set(-.98 + breath * .015, 0, -.025); bones[2].rotation.set(.24, .04, 0);
      bones[7].rotation.set(.87, 0, -.2); bones[8].rotation.x = -1.42;
      bones[9].rotation.set(.71, 0, .22); bones[10].rotation.x = -1.27;
      bones[0].position.z = -.2;
      grip(3, 4, -1, -.12, .35, -.4);
      grip(5, 6, 1, -.02, .31, -.39);
      bones[11].rotation.x = .2; bones[11].scale.y = .83;
      // Keep the harvested cap upright in the fingers, clear of the sleeve.
      bones[17].quaternion.copy(bones[1].quaternion).multiply(bones[5].quaternion).multiply(bones[6].quaternion).invert();
    }
    if (action === 'recoil') {
      bones[1].rotation.set(.24, -.1, .05); bones[2].rotation.set(-.03, .5, -.035);
      grip(3, 4, -1, -.055, .185, -.165);
      grip(5, 6, 1, .22, -.2, -.09);
      hand(18, .18, -.4, -.7);
      bones[7].rotation.x = .25; bones[8].rotation.x = -.4; bones[9].rotation.x = -.12;
    }
    if (action === 'restrain') {
      bones[1].rotation.set(-.1, -.18, -.035); bones[2].rotation.set(.02, -.15, 0);
      grip(3, 4, -1, -.77, .285, -.1);
      grip(5, 6, 1, .27, -.23, -.09);
      hand(18, -.08, .3, Math.PI - .24);
      bones[7].rotation.set(.15, 0, -.25); bones[8].rotation.x = -.22; bones[9].rotation.z = .25;
    }
    if (action === 'lean') {
      bones[0].position.x = .035; bones[1].rotation.set(.025, -.12, .14);
      bones[2].rotation.set(.02, .26, -.12);
      bones[7].rotation.set(.12, 0, -.035); bones[8].rotation.x = -.15;
      bones[9].rotation.set(-.18, 0, -.15); bones[10].rotation.x = -.5;
      grip(5, 6, 1, .22, -.12, .075);
      bones[3].rotation.set(.02, 0, -.05); bones[4].rotation.x = .22;
    }
    if (action === 'watch') {
      bones[2].rotation.x = .19; bones[1].rotation.x += .015;
      bones[3].rotation.x = .15; bones[4].rotation.x = .65; bones[3].rotation.z = .08;
      if (s.role === 'greg') { bones[3].rotation.x = .85; bones[4].rotation.x = .4; bones[3].rotation.z = -.35; bones[2].rotation.x = .04; }
      if (s.role === 'ghost') { bones[1].rotation.x = .1; bones[2].rotation.x = -.03; }
      if (s.role === 'markus' || s.role === 'gentleman') { bones[2].rotation.x = .07; bones[3].rotation.x = .32; bones[4].rotation.x = .95; bones[3].rotation.z = -.2; }
      if (s.role === 'kendall') { bones[2].rotation.x = .04; bones[2].rotation.y = -.12; bones[3].rotation.x = .15; bones[3].rotation.z = -.2; bones[4].rotation.x = .75; }
    }
    if (action === 'skywatch') {
      bones[1].rotation.x = .12; bones[2].rotation.x = [.29, .24, .33][v % 3];
      bones[2].rotation.y = (v % 2 ? 1 : -1) * .09;
      if (v % 3 === 0) {
        grip(3, 4, -1, -.1, .17, -.2); hand(18, .1, -.4, -.7);
        bones[5].rotation.set(.12, 0, .04); bones[6].rotation.x = .25;
      } else if (v % 3 === 1) {
        grip(3, 4, -1, -.075, .11, -.185);
        grip(5, 6, 1, .21, -.13, .065);
        hand(18, .2, -.4, -.4); hand(19, 0, .4, .25);
      } else {
        bones[3].rotation.set(.92, -.12, -.21); bones[4].rotation.x = .6;
        hand(18, 1.1, -.25, -.1);
        bones[5].rotation.set(.15, 0, -.12); bones[6].rotation.x = .75;
      }
    }
    if (action === 'cheer' || action === 'clasp' || action === 'family-clasp') {
      if (action === 'clasp' || action === 'family-clasp' || s.child || s.role === 'mother' || v % 3 === 0) {
        const clasp = s.child || s.role === 'mother';
        const inward = Math.asin(Math.min(.95, (template.joints[5][1] - .025) / .29));
        bones[3].rotation.set(.25, 0, inward + (clasp ? 0 : gesture * .04));
        bones[5].rotation.set(.25, 0, -inward - (clasp ? 0 : gesture * .04));
        bones[4].rotation.x = bones[6].rotation.x = 1.48;
        bones[2].rotation.x = s.child ? .2 : .13;
        bones[2].rotation.y = s.role === 'mother' || s.child ? .4 : .035;
      } else {
        bones[3].rotation.set(.25, 0, -2.05 + gesture * .045);
        bones[4].rotation.set(.1, -.12, -.42 + gesture * .12);
        bones[5].rotation.x = .1; bones[6].rotation.x = .85;
        bones[5].rotation.z = -.2; bones[2].rotation.x = .06;
      }
      bones[1].rotation.y = Math.sin(time * .8 + v) * .035;
      if (action === 'family-clasp') {
        const lift = s.role === 'mother' ? .105 : 0;
        grip(3, 4, -1, -.018, .19 + lift, -.235);
        grip(5, 6, 1, .018, .185 + lift, -.24);
        bones[2].rotation.set(s.child ? .27 : .25, -.87, 0); bones[1].rotation.y = -.015;
        hand(18, 0, -1.28, Math.PI); hand(19, 0, 1.28, Math.PI);
      } else if (action === 'clasp' || v % 3 === 0 || s.child || s.role === 'mother') {
        const opening = action === 'clasp' ? .028 : .035 + (gesture + 1) * .022;
        grip(3, 4, -1, -opening, .24, -.27); grip(5, 6, 1, opening, .24, -.27);
        hand(18, 0, -1.3, Math.PI); hand(19, 0, 1.3, Math.PI);
      } else {
        hand(18, .12, -.18, Math.PI + gesture * .14);
      }
    }
    if (action === 'sit') {
      bones[0].position.y = .52; bones[7].rotation.x = bones[9].rotation.x = Math.PI / 2;
      bones[8].rotation.x = bones[10].rotation.x = -Math.PI / 2;
      bones[3].rotation.x = bones[5].rotation.x = .35;
      bones[4].rotation.x = bones[6].rotation.x = .9;
      bones[11].rotation.x = s.skirt ? 1.36 : .2;
    }
    if (action === 'carry' || s.basketHand || s.role === 'seller') {
      bones[3].rotation.set(.21, 0, .07); bones[5].rotation.set(.21, 0, -.07);
      bones[4].rotation.x = 1.25; bones[6].rotation.x = 1.25;
      bones[1].rotation.x = -.035; bones[2].rotation.x = .025;
      if (s.basket) { bones[1].rotation.x = -.065; bones[2].rotation.x = .055; }
      if (s.basket || s.role === 'farmer') {
        grip(3, 4, -1, -.2, -.015, -.34); grip(5, 6, 1, .2, -.015, -.34);
        hand(18, 1.3, -.15, 0); hand(19, 1.3, .15, 0);
      }
      if (s.basketHand) { bones[5].rotation.set(0, 0, .14); bones[6].rotation.x = 0; }
    }
    if (action === 'offer') {
      bones[1].rotation.x = -.1; bones[2].rotation.x = .03;
      bones[13].position.set(0, -.03, -.49);
      const span = .2;
      grip(3, 4, -1, -span, -.01, -.47); grip(5, 6, 1, span, -.01, -.47);
      hand(18, Math.PI / 2, 0, 0); hand(19, Math.PI / 2, 0, 0);
    }
    if (threat || aiming) {
      const hit = Math.sin(Math.PI * Math.max(0, Math.min(1, phase)));
      bones[0].position.y -= s.sword ? .17 : .1; bones[1].rotation.y = -.2 + hit * .14;
      bones[7].rotation.set(.58, 0, -.28); bones[8].rotation.x = -1;
      bones[9].rotation.set(-.2, 0, .28); bones[10].rotation.x = -.55;
      bones[1].rotation.x = -.11; bones[2].rotation.x = -.045; bones[2].rotation.y = .12 - hit * .1;
      bones[3].rotation.set(.45, -.12, .48); bones[4].rotation.x = 1.8;
      bones[5].rotation.set(.35 + hit * .08, .06, -.25); bones[6].rotation.x = 2.0 - hit * .1;
      bones[12].rotation.set(.48 - hit * .07, 0, -.28);
      if (s.sword) {
        bones[1].rotation.x = -.34; bones[2].rotation.x = .19;
        bones[2].rotation.y = 0;
        plantLeg(7, 8, -.45, -.56, -.12); plantLeg(9, 10, .47, -.56, .09);
        // Raising the hips onto the planted feet must not move the blade contact.
        reach.set(0, -.06, 0).applyQuaternion(turn.copy(bones[1].quaternion).invert());
        const guardX = reach.x, guardY = reach.y, guardZ = reach.z;
        grip(5, 6, 1, -.13 + guardX, .40 + guardY, -.28 + guardZ, .25, -.25);
        turn.setFromEuler(new THREE.Euler(2.82, -.1, .465));
        bladeOrientation.copy(bones[1].quaternion).invert().multiply(turn);
        reach.set(0, .085, 0).applyQuaternion(bladeOrientation);
        grip(3, 4, -1, -.13 + guardX + reach.x, .40 + guardY + reach.y, -.28 + guardZ + reach.z, -.6, -.15);
        bones[12].quaternion.copy(bones[5].quaternion).multiply(bones[6].quaternion).invert().multiply(bladeOrientation);
        hand(18, 2.82, -.1, .465); hand(19, 2.82, -.1, .465);
      }
      if (aiming) {
        bones[1].rotation.y = -.1; bones[2].rotation.y = .1;
        bones[5].rotation.set(.82, 0, -.24); bones[6].rotation.set(1.38, 0, 0);
        bones[12].rotation.x = Math.PI / 2 - 2.2;
        bones[3].rotation.set(.92, -.2, .48); bones[4].rotation.x = .94;
      }
      if (action === 'kneel') {
        bones[0].position.y = .54;
        bones[7].rotation.set(1.35, 0, -.12); bones[8].rotation.x = -1.35;
        bones[9].rotation.set(-.25, 0, .16); bones[10].rotation.x = -1.3;
        bones[1].rotation.x = -.03;
      }
    }
    if (action === 'hurt') { bones[1].rotation.x = -.45; bones[2].rotation.x = -.22; bones[0].position.y -= .12; bones[7].rotation.x = .35; bones[8].rotation.x = -.6; bones[3].rotation.x = .7; bones[6].rotation.x = 1.2; }
    if (action === 'descend') {
      bones[1].rotation.set(-.18, -.12, .29); bones[2].rotation.set(.1, .1, -.19);
      // Landing balance: hands below shoulders, both knees bent, coat lifted.
      bones[3].rotation.set(.55, -.1, -.62); bones[5].rotation.set(.27, .08, .83);
      bones[4].rotation.set(.4, 0, -.12); bones[6].rotation.set(.6, 0, .15);
      hand(18, .4, -.2, -.25); hand(19, .45, .2, .3);
      bones[7].rotation.set(1.22 + breath * .045, 0, -.21); bones[9].rotation.set(.66 - breath * .045, 0, .2);
      bones[8].rotation.x = -1.62; bones[10].rotation.x = -1.1;
      bones[15].rotation.x = -.12; bones[16].rotation.x = -.19;
      bones[11].rotation.x = -.24; bones[11].scale.set(1.55, .76, 1.4);
    }
    if (action === 'chute') {
      bones[1].rotation.set(-.12, .08, -.08); bones[2].rotation.set(.25, -.05, .06);
      // Rising posture streams fabric and relaxed hands below the shoulders.
      bones[3].rotation.set(-.19, 0, -.23); bones[5].rotation.set(-.1, 0, .31);
      bones[4].rotation.x = .18; bones[6].rotation.x = .27;
      bones[7].rotation.x = -.16; bones[9].rotation.x = -.04;
      bones[8].rotation.x = -.27; bones[10].rotation.x = -.17;
      bones[15].rotation.x = -.32; bones[16].rotation.x = -.24;
      bones[11].rotation.x = -.25; bones[11].scale.set(1.16, 1.12, 1.2);
    }
    if (action === 'family') {
      plantLeg(7, 8, -.11, -.7, .015); plantLeg(9, 10, .14, -.7, -.025);
      bones[1].rotation.set(0, .035, -.06);
      // Keep the forearm behind Marissa, with the open palm against her upper back.
      grip(5, 6, 1, .37, -.17, .055, .15, 1);
      hand(19, 0, 0, -.15);
      bones[2].rotation.set(.25, -.87, .04);
    }
    if (s.cane && !moving && ['idle', 'watch', 'cheer', 'family', 'skywatch'].includes(action)) {
      const left = s.caneLeft;
      bones[left ? 3 : 5].rotation.set(.015, 0, left ? -.025 : .025);
      bones[left ? 4 : 6].rotation.set(0, 0, 0);
      bones[left ? 14 : 12].rotation.set(-.015, 0, left ? .025 : -.025);
      if (action === 'family') bones[14].scale.y = .86;
    }
    if (s.cane && moving) {
      const left = s.caneLeft;
      bones[left ? 3 : 5].rotation.set(wave * .1, 0, left ? -.035 : .035);
      bones[left ? 4 : 6].rotation.set(.02, 0, 0);
      bones[left ? 14 : 12].rotation.set(-wave * .1 - .02, 0, left ? .035 : -.035);
      bones[left ? 5 : 3].rotation.x = .27 + wave * .1;
      bones[left ? 6 : 4].rotation.x = .68 + breath * .08;
    }
    if (action === 'walktalk') {
      const free = s.caneLeft ? 5 : 3, side = free === 5 ? 1 : -1;
      bones[1].rotation.y = -side * .18;
      bones[2].rotation.set(.035, -side * .55, -.035);
      grip(free, free + 1, side, side * (.33 + breath * .025), .09 + wave * .025, -.25, side * .55, -.1);
      hand(free === 5 ? 19 : 18, .6 + breath * .08, -side * .65, -side * .4);
    }
    if (!['sit', 'hurt', 'chute', 'descend', 'kneel'].includes(action)) {
      let lowest = Infinity;
      for (const [thigh, knee, foot] of [[7, 8, 15], [9, 10, 16]]) {
        ankleTurn.copy(bones[thigh].quaternion).multiply(bones[knee].quaternion);
        bones[foot].quaternion.copy(ankleTurn).invert();
        if (s.sword && threat) bones[foot].quaternion.multiply(turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), foot === 15 ? .13 : -.13));
        ankle.set(0, -.395, 0).applyQuaternion(bones[knee].quaternion).add(bones[knee].position).applyQuaternion(bones[thigh].quaternion).add(bones[thigh].position);
        ankleHeights[foot - 15] = ankle.y;
        lowest = Math.min(lowest, ankle.y);
      }
      bones[0].position.y = .08 - lowest;
      for (const foot of moving ? [] : [15, 16]) {
        ankle.set(0, lowest - ankleHeights[foot - 15], 0).applyQuaternion(bones[foot].quaternion);
        bones[foot].position.add(ankle);
      }
    }
    if (s.cane && !['sit', 'hurt', 'chute', 'descend', 'fight', 'kneel'].includes(action)) {
      const upper = s.caneLeft ? 3 : 5, lower = upper + 1, cane = s.caneLeft ? 14 : 12;
      bones[cane].quaternion.copy(bones[1].quaternion).multiply(bones[upper].quaternion).multiply(bones[lower].quaternion).invert();
      ankle.copy(bones[cane].position).applyQuaternion(bones[lower].quaternion).add(bones[lower].position)
        .applyQuaternion(bones[upper].quaternion).add(bones[upper].position)
        .applyQuaternion(bones[1].quaternion).add(bones[1].position).add(bones[0].position);
      bones[cane].scale.y = THREE.MathUtils.clamp((ankle.y - .015) / .765, .72, 1.2);
    }
  }
  update();
  return { root, update };
}
