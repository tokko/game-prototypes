import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const UP = new THREE.Vector3(0, 1, 0);
const BACK = new THREE.Vector3(0, 0, 1);
const along = new THREE.Vector3();
const TAU = 2 * Math.PI;
const BOW_RECOVERY = 0.55;
const CROSSBOW_RELOAD = 1.8;
const KNIFE_CONTACT = 11 / 60;
const KNIFE_RECOVERY = 29 / 60;
const mix = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;
const smooth = (value, start, end) => THREE.MathUtils.smoothstep(value, start, end);
const approach = (value, target, rate, dt) => mix(value, target, 1 - Math.exp(-rate * dt));

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

function rod(parent, material, radius) {
  return mesh(parent, new THREE.CylinderGeometry(radius, radius, 1, 8), material);
}

function stretch(part, a, b) {
  along.subVectors(b, a);
  part.position.copy(a).lerp(b, 0.5);
  part.scale.y = along.length();
  part.quaternion.setFromUnitVectors(UP, along.normalize());
}

// Rounded sections carry the bevels as part of the silhouette.
function section(width, bottom, top) {
  const bevel = Math.min(width * 0.27, (top - bottom) * 0.26);
  return [
    [-width + bevel, bottom], [width - bevel, bottom],
    [width, bottom + bevel], [width, top - bevel],
    [width - bevel, top], [-width + bevel, top],
    [-width, top - bevel], [-width, bottom + bevel],
  ];
}

function loft(parent, rings, material, edgeMaterial = material) {
  const positions = [];
  const uvs = [];
  const geometry = new THREE.BufferGeometry();
  const sides = rings[0].length;
  function face(corners, uv, finish) {
    const start = positions.length / 3;
    for (const index of corners.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) {
      positions.push(...corners[index]);
      uvs.push(...uv[index]);
    }
    geometry.addGroup(start, positions.length / 3 - start, finish);
  }
  for (let ring = 1; ring < rings.length; ring++) {
    for (let side = 0; side < sides; side++) {
      const next = (side + 1) % sides;
      const u1 = side / sides;
      const u2 = (side + 1) / sides;
      const v1 = (ring - 1) / (rings.length - 1);
      const v2 = ring / (rings.length - 1);
      face([rings[ring - 1][side], rings[ring - 1][next], rings[ring][next], rings[ring][side]],
        [[u1, v1], [u2, v1], [u2, v2], [u1, v2]], side % 2);
    }
  }
  for (let side = 1; side < sides - 1; side++) {
    for (const [ring, first, second] of [[0, side + 1, side], [rings.length - 1, side, side + 1]]) {
      const uv = [[0, 0], [1, 0], [1, 1]];
      face([rings[ring][0], rings[ring][first], rings[ring][second]], uv, 0);
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  // Batch facets by material so small close-up bevels need only two draw calls.
  const groups = geometry.groups.slice();
  const indices = [];
  geometry.clearGroups();
  for (let finish = 0; finish < 2; finish++) {
    const start = indices.length;
    for (const group of groups) {
      if (group.materialIndex !== finish) continue;
      for (let i = group.start; i < group.start + group.count; i++) indices.push(i);
    }
    geometry.addGroup(start, indices.length - start, finish);
  }
  geometry.setIndex(indices);
  return mesh(parent, geometry, [material, edgeMaterial]);
}

function stock(parent, rings, material, edge) {
  return loft(parent, rings.map(([z, width, bottom, top]) =>
    section(width, bottom, top).map(([x, y]) => [x, y, z])), material, edge);
}

function woodGrain() {
  const width = 64;
  const height = 128;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const v = y / height;
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const grain = Math.sin(55 * u + 2.4 * Math.sin(TAU * v + TAU * u));
      const fine = Math.sin(159 * u + 0.9 * Math.sin(TAU * v * 3));
      const band = Math.sin(19 * u + 0.8 * Math.cos(TAU * v));
      const shade = Math.round(181 + 16 * grain + 8 * fine + 14 * band);
      const i = (y * width + x) * 4;
      data.set([shade + 15, shade + 5, shade - 3, 255], i);
    }
  }
  const texture = new THREE.DataTexture(data, width, height);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function finishes() {
  const surface = (color, roughness, metalness = 0, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const grain = woodGrain();
  return {
    wood: surface(0x754533, 0.73, 0, { map: grain }),
    woodEdge: surface(0x97644c, 0.63, 0, { map: grain }),
    brass: surface(0xa98250, 0.48, 0.42),
    iron: surface(0x45535e, 0.56, 0.49),
    steel: surface(0x78838b, 0.45, 0.47),
    edge: surface(0xa9bbc0, 0.33, 0.45),
    wrap: surface(0x422624, 0.87),
    seams: surface(0x93746a, 0.84),
    ash: surface(0x9b7756, 0.79),
    cord: surface(0xb39c77, 0.84),
    serving: surface(0x453e39, 0.79),
    feather: surface(0x66544b, 0.94, 0, { side: THREE.DoubleSide }),
    featherEdge: surface(0xa89880, 0.94, 0, { side: THREE.DoubleSide }),
  };
}

function makeShaft(parent, m, length, radius, flights) {
  const shaft = new THREE.Group();
  parent.add(shaft);
  const wood = mesh(shaft, new THREE.CylinderGeometry(radius, radius * 0.85, length - 0.047, 8),
    m.ash, 0, 0, length * 0.5 + 0.019);
  wood.rotation.x = Math.PI / 2;

  const width = length > 0.5 ? 0.0105 : 0.0075;
  const head = loft(shaft, [
    [0, 0.0001, 0.0001], [0.029, width, radius],
    [0.035, width * 0.64, radius * 1.05], [0.049, radius * 1.18, radius * 1.18],
  ].map(([z, x, y]) => [[-x, 0, z], [0, -y, z], [x, 0, z], [0, y, z]]), m.steel, m.edge);
  head.rotation.z = -0.49;
  for (const z of [0.048, length - 0.093, length - 0.019]) {
    const binding = mesh(shaft, new THREE.CylinderGeometry(radius + 0.0007, radius + 0.0007, 0.008, 8),
      m.serving, 0, 0, z);
    binding.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < flights; i++) {
    const vane = new THREE.Group();
    vane.rotation.z = (i / flights) * TAU + 0.2;
    shaft.add(vane);
    const shape = new THREE.Shape();
    shape.moveTo(length - 0.104, radius);
    shape.lineTo(length - 0.073, 0.014);
    shape.quadraticCurveTo(length - 0.047, 0.022, length - 0.022, 0.014);
    shape.lineTo(length - 0.017, radius);
    shape.closePath();
    const vaneMesh = mesh(vane, new THREE.ShapeGeometry(shape, 4), m.feather);
    vaneMesh.rotation.y = -Math.PI / 2;
    for (let barb = 0; barb < 4; barb++) {
      const z = length - 0.076 + barb * 0.011;
      const edge = rod(vane, m.featherEdge, 0.0003);
      stretch(edge, new THREE.Vector3(0, radius + 0.001, z), new THREE.Vector3(0, 0.0135, z + 0.012));
    }
  }
  return shaft;
}

function makeCrossbow(parent, m) {
  const rig = new THREE.Group();
  rig.name = 'HandCrossbow';
  parent.add(rig);
  stock(rig, [
    [-0.333, 0.014, 0.034, 0.066], [-0.310, 0.022, 0.017, 0.070],
    [-0.208, 0.024, 0.019, 0.070], [-0.106, 0.031, 0.008, 0.066],
    [-0.026, 0.027, 0.008, 0.057], [0.049, 0.023, 0.027, 0.054],
    [0.062, 0.019, 0.033, 0.049],
  ], m.wood, m.woodEdge);
  stock(rig, [
    [-0.036, 0.014, -0.084, 0.010], [-0.023, 0.016, -0.086, 0.029],
    [0.008, 0.017, -0.087, 0.041], [0.026, 0.015, -0.077, 0.027],
  ], m.wrap, m.wood);

  for (const x of [-0.010, 0.010]) {
    mesh(rig, new THREE.BoxGeometry(0.007, 0.006, 0.282), m.iron, x, 0.071, -0.183);
    mesh(rig, new THREE.BoxGeometry(0.004, 0.002, 0.206), m.steel, x, 0.074, -0.212);
  }
  for (const z of [-0.302, -0.114]) {
    stock(rig, [[z - 0.007, 0.026, 0.018, 0.070], [z + 0.007, 0.026, 0.018, 0.070]], m.brass);
    for (const side of [-1, 1]) {
      const pin = mesh(rig, new THREE.CylinderGeometry(0.004, 0.004, 0.004, 8),
        m.iron, side * 0.026, 0.043, z);
      pin.rotation.z = Math.PI / 2;
    }
  }

  const tips = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    rig.add(arm);
    arm.position.set(0, 0.053, -0.303);
    arm.scale.x = side;
    const sections = [
      [0.012, 0.016, 0, -0.007, 0.007],
      [0.058, 0.015, -0.006, -0.006, 0.006],
      [0.114, 0.012, 0.003, -0.005, 0.005],
      [0.164, 0.009, 0.025, -0.004, 0.004],
      [0.201, 0.004, 0.035, -0.003, 0.003],
    ];
    loft(arm, sections.map(([x, width, z, bottom, top]) =>
      section(width, bottom, top).map(([depth, y]) => [x, y, z - depth])), m.iron, m.steel);
    mesh(arm, new THREE.SphereGeometry(0.0054, 8, 6), m.brass, 0.199, 0, 0.035);
    tips.push({ arm, at: new THREE.Vector3(0.199, 0, 0.035) });
  }

  const lever = new THREE.Group();
  lever.position.set(0, 0.044, -0.105);
  rig.add(lever);
  for (const x of [-0.022, 0.022]) {
    const hinge = mesh(lever, new THREE.CylinderGeometry(0.012, 0.011, 0.008, 12), m.iron, x, 0, 0);
    hinge.rotation.z = Math.PI / 2;
    const bar = rod(lever, m.iron, 0.006);
    stretch(bar, new THREE.Vector3(x, 0, 0), new THREE.Vector3(x, -0.012, 0.108));
    const grip = rod(lever, m.brass, 0.0067);
    stretch(grip, new THREE.Vector3(x, -0.012, 0.108), new THREE.Vector3(x, -0.012, 0.128));
  }
  const bridge = rod(lever, m.iron, 0.007);
  stretch(bridge, new THREE.Vector3(-0.022, -0.012, 0.128), new THREE.Vector3(0.022, -0.012, 0.128));

  return {
    rig, tips, lever,
    string: [rod(rig, m.cord, 0.0015), rod(rig, m.cord, 0.0015)],
    bolt: makeShaft(rig, m, 0.30, 0.0043, 3),
  };
}

function makeKnife(parent, m) {
  const rig = new THREE.Group();
  rig.name = 'Knife';
  parent.add(rig);
  const blade = [
    // Height, spine, edge, thickness of the raised central facet.
    [0.056, -0.012, 0.013, 0.0045], [0.085, -0.016, 0.020, 0.0045],
    [0.188, -0.016, 0.025, 0.0034], [0.258, -0.012, 0.018, 0.0021],
    [0.306, 0.005, 0.0053, 0.0001],
  ];
  loft(rig, blade.map(([y, spine, edge, thickness]) => {
    const ridge = mix(spine, edge, 0.38);
    return [
      [spine, y, 0], [ridge, y, thickness], [edge, y, 0], [ridge, y, -thickness],
    ];
  }), m.steel, m.edge);

  const handle = mesh(rig, new THREE.CapsuleGeometry(0.013, 0.083, 4, 12), m.wrap);
  handle.scale.z = 0.78;
  for (let coil = 0; coil < 8; coil++) {
    const band = mesh(rig, new THREE.TorusGeometry(0.013, 0.0009, 5, 14), m.seams, 0, coil * 0.010 - 0.034, 0);
    band.rotation.set(Math.PI / 2, 0.15, 0.11);
    band.scale.y = 0.82;
  }
  const pommel = mesh(rig, new THREE.SphereGeometry(0.015, 10, 6), m.brass, 0, -0.048, 0);
  pommel.scale.set(0.99, 0.65, 0.81);
  const guard = rod(rig, m.brass, 0.007);
  stretch(guard, new THREE.Vector3(-0.027, 0.052, 0), new THREE.Vector3(0.027, 0.055, 0));
  return rig;
}

function assetNode(asset, name) {
  const node = asset.scene.getObjectByName(name);
  if (!node) throw new Error(`Viewmodel asset is missing "${name}".`);
  return node;
}

function rightGrip(parent, left) {
  const mount = new THREE.Group();
  const mirrored = left.clone(true);
  mirrored.scale.x *= -1;
  mount.add(mirrored);
  parent.add(mount);
  return mount;
}

function pointIn(ref, from, out) {
  return ref.worldToLocal(from.getWorldPosition(out));
}

function preload(loader, name) {
  return loader.loadAsync(new URL(`./assets/${name}.glb`, import.meta.url).href);
}

function disposeView(root, materials) {
  const geometries = new Set();
  const textures = new Set();
  const used = new Set(Object.values(materials));
  root.traverse(object => {
    if (!object.isMesh) return;
    geometries.add(object.geometry);
    for (const material of [].concat(object.material)) used.add(material);
  });
  for (const material of used) {
    for (const property of Object.values(material)) {
      if (property?.isTexture) textures.add(property);
    }
    material.dispose();
  }
  for (const geometry of geometries) geometry.dispose();
  for (const texture of textures) texture.dispose();
  root.removeFromParent();
}

export async function createWeaponView({ scene }) {
  const loader = new GLTFLoader();
  const [bowAsset, handsAsset] = await Promise.all([preload(loader, 'bow'), preload(loader, 'hands')]);
  const bow = assetNode(bowAsset, 'BowRoot');
  const upper = assetNode(bowAsset, 'LimbUpper');
  const lower = assetNode(bowAsset, 'LimbLower');
  const top = assetNode(bowAsset, 'TipUpper');
  const bottom = assetNode(bowAsset, 'TipLower');
  const rest = assetNode(bowAsset, 'Rest');
  const nock = assetNode(bowAsset, 'Nock');
  const left = assetNode(handsAsset, 'LeftArm');
  const pinch = assetNode(handsAsset, 'RightArm');

  const root = new THREE.Group();
  root.name = 'FirstPersonWeapons';
  const moon = new THREE.DirectionalLight(0xc5d8ff, 2.07);
  moon.position.set(-1.6, 2.8, -2.7);
  const woodBounce = new THREE.DirectionalLight(0xebaf7b, 0.72);
  woodBounce.position.set(2.5, 0.4, 0.8);
  root.add(moon, woodBounce, new THREE.HemisphereLight(0xd0e0ec, 0x6a483d, 1.3));
  const motion = new THREE.Group();
  root.add(motion);
  const ranged = new THREE.Group();
  motion.add(ranged);

  const m = finishes();
  const bowRig = new THREE.Group();
  bowRig.name = 'Bow';
  ranged.add(bowRig);
  bowRig.add(bow, left, pinch);
  const upperNeutral = upper.rotation.x;
  const lowerNeutral = lower.rotation.x;
  const bowString = [rod(bowRig, m.cord, 0.00125), rod(bowRig, m.cord, 0.00125)];
  const serving = [rod(bowRig, m.serving, 0.00185), rod(bowRig, m.serving, 0.00185)];
  const arrow = makeShaft(bowRig, m, 0.76, 0.0036, 3);
  const crossbow = makeCrossbow(ranged, m);
  rightGrip(crossbow.rig, left);
  const recockHand = left.clone(true);
  crossbow.rig.add(recockHand);
  const knife = makeKnife(motion, m);
  rightGrip(knife, left);
  scene.add(root);

  let weapon = 'bow';
  let previousTick = -1;
  let previousYaw = 0;
  let previousPitch = 0;
  let yawSway = 0;
  let pitchSway = 0;
  let time = 0;
  let gait = 0;
  let travel = 0;
  let aimed = 0;
  let draw = 0;
  let ready = 0;
  let swap = 0;
  let bowShot = Infinity;
  let bowLetoff = 0;
  let crossbowShot = Infinity;
  let knifeStart = -Infinity;
  let knifeResolved = false;

  // Keep the entire bow on the right as it rises. At full draw the shaft points
  // along the nominal flight direction from the muzzle to the zeroed sightline.
  const shelfAtAim = new THREE.Vector3(0.13073, -0.11449, -0.84108);
  const shelfAtRest = new THREE.Vector3(0.203, -0.240, -0.658);
  const pinchAtAim = new THREE.Vector3(0.13411, -0.13528, -0.21643);
  const boltSeat = new THREE.Vector3(0, 0.079, -0.341);
  // Align the seated bolt with the nominal 26 m zero while keeping its tip
  // at the simulation's muzzle origin.
  const crossbowSight = new THREE.Euler(0.013274806, 0.000394789, 0);
  const crossbowAtAim = new THREE.Vector3(0.010, -0.040, -0.670)
    .sub(boltSeat.clone().applyEuler(crossbowSight));
  const shelf = new THREE.Vector3();
  const brace = new THREE.Vector3();
  const hand = new THREE.Vector3();
  const stringCenter = new THREE.Vector3();
  const topPoint = new THREE.Vector3();
  const bottomPoint = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const v = new THREE.Vector3();
  const w = new THREE.Vector3();

  function poseBow(player) {
    const shooting = bowShot < 0.28;
    const recoil = shooting ? Math.sin(bowShot * 22) * Math.exp(-bowShot * 14) : 0;
    const tension = Math.max(draw, bowLetoff * (1 - smooth(bowShot, 0, 0.105)));
    const up = Math.max(ready, tension);
    bow.rotation.set(mix(-0.09, 0, up) + recoil * 0.025, mix(-0.13, 0, up), mix(-0.62, -0.18, up));
    bow.position.set(0, 0, 0);
    pointIn(bowRig, rest, shelf);
    bow.position.copy(shelfAtRest).lerp(shelfAtAim, up).sub(shelf);
    bow.position.z += recoil * 0.026;
    bow.position.y -= recoil * 0.009;
    const bend = tension * tension * 0.192 + recoil * 0.033;
    upper.rotation.x = upperNeutral + bend;
    lower.rotation.x = lowerNeutral - bend;
    pointIn(bowRig, rest, shelf);
    pointIn(bowRig, nock, brace);

    stringCenter.copy(brace).lerp(pinchAtAim, tension);
    stringCenter.z += recoil * 0.019;
    if (tension > 0.85 && !shooting) {
      stringCenter.x += Math.sin(time * 17) * 0.00055 * tension;
      stringCenter.y += Math.sin(time * 13) * 0.00055 * tension;
    }
    pointIn(bowRig, top, topPoint);
    pointIn(bowRig, bottom, bottomPoint);
    stretch(bowString[0], stringCenter, topPoint);
    stretch(bowString[1], bottomPoint, stringCenter);
    v.subVectors(topPoint, stringCenter).setLength(0.016).add(stringCenter);
    w.subVectors(bottomPoint, stringCenter).setLength(0.014).add(stringCenter);
    stretch(serving[0], stringCenter, v);
    stretch(serving[1], w, stringCenter);
    left.position.copy(bow.position);
    left.quaternion.copy(bow.quaternion);

    const fetching = player.cooldown > 0 && bowShot < BOW_RECOVERY && player.draw === 0;
    const reach = fetching ? smooth(bowShot, 0, 0.18) * (1 - smooth(bowShot, 0.29, BOW_RECOVERY)) : 0;
    hand.copy(stringCenter);
    hand.x += reach * 0.27;
    hand.y -= reach * 0.12;
    hand.z += reach * 0.32;
    pinch.position.copy(hand);
    pinch.rotation.set(-reach * 0.33, mix(0.22, 0, tension), mix(-0.22, 0, tension) - reach * 0.22);
    pinch.visible = player.arrows > 0 || fetching;
    const threading = fetching && player.arrows > 0 && bowShot > 0.49;
    const nocked = player.arrows > 0 && !fetching;
    arrow.visible = nocked || threading;
    if (arrow.visible) {
      direction.subVectors(hand, shelf).normalize();
      arrow.position.copy(hand).addScaledVector(direction, -0.76);
      arrow.quaternion.setFromUnitVectors(BACK, direction);
    }
  }

  function poseCrossbow(player) {
    const recoil = crossbowShot < 0.28 ? Math.sin(crossbowShot * 25) * Math.exp(-crossbowShot * 13) : 0;
    const reloading = player.reload > 0;
    const progress = reloading ? clamp(1 - player.reload / CROSSBOW_RELOAD, 0, 1) : 0;
    const present = smooth(progress, 0, 0.19) * (1 - smooth(progress, 0.78, 1));
    const lever = smooth(progress, 0.20, 0.38) * (1 - smooth(progress, 0.46, 0.62));
    const feeding = smooth(progress, 0.61, 0.74) * (1 - smooth(progress, 0.83, 0.95));
    const ads = aimed * (1 - present);
    crossbow.rig.position.set(
      mix(0.213, crossbowAtAim.x, ads) + present * 0.043,
      mix(-0.207, crossbowAtAim.y, ads) + present * 0.037,
      mix(-0.354, crossbowAtAim.z, ads) + recoil * 0.058,
    );
    crossbow.rig.rotation.set(
      mix(-0.10, crossbowSight.x, ads) - recoil * 0.10 + present * 0.18,
      mix(0.22, crossbowSight.y, ads) + present * 0.19,
      mix(-0.19, 0, ads) + present * 0.82,
    );
    crossbow.lever.rotation.x = -lever * 1.18;
    const taut = player.loaded ? 1 : smooth(progress, 0.27, 0.48);
    stringCenter.set(0, 0.079, mix(-0.268, -0.041, taut) + recoil * 0.011);
    for (const [i, tip] of crossbow.tips.entries()) {
      tip.arm.rotation.y = (i === 0 ? 1 : -1) * (taut * 0.066 + recoil * 0.015);
      tip.arm.updateMatrix();
      v.copy(tip.at).applyMatrix4(tip.arm.matrix);
      stretch(crossbow.string[i], v, stringCenter);
    }

    recockHand.visible = reloading && progress > 0.06 && progress < 0.97;
    v.set(0, -0.012, 0.128).applyEuler(crossbow.lever.rotation).add(crossbow.lever.position);
    w.set(-0.005, 0.099, -0.044);
    recockHand.position.set(-0.21, -0.20, 0.15).lerp(v, present).lerp(w, feeding);
    // The palm closes around the lever's transverse handle, then turns back for the bolt.
    recockHand.rotation.set(mix(0.61, -0.10, feeding), 0.03, mix(-Math.PI / 2, 0.10, feeding));

    crossbow.bolt.visible = player.loaded || (reloading && progress > 0.65);
    crossbow.bolt.position.copy(boltSeat);
    if (!player.loaded && reloading) {
      const seat = smooth(progress, 0.69, 0.84);
      crossbow.bolt.position.set(mix(-0.073, 0, seat), mix(0.106, 0.079, seat), mix(-0.299, -0.341, seat));
      crossbow.bolt.rotation.y = mix(-0.29, 0, seat);
    } else {
      crossbow.bolt.rotation.y = 0;
    }
  }

  function poseKnife(elapsed, raised) {
    const action = knifeResolved ? elapsed : Math.min(elapsed, KNIFE_CONTACT - 1 / 60);
    const wind = smooth(action, 0, 0.11) * (1 - smooth(action, 0.11, KNIFE_CONTACT));
    const strike = smooth(action, 0.11, KNIFE_CONTACT) * (1 - smooth(action, 0.20, 0.36));
    const follow = smooth(action, KNIFE_CONTACT, 0.235) * (1 - smooth(action, 0.235, 0.36));
    // Keep the cuff pointed toward the player's lower right as the blade
    // travels diagonally across the back in the frame.
    knife.position.set(0.23 + 0.024 * wind - 0.040 * strike,
      -0.184 - 0.018 * wind - 0.066 * strike - 0.36 * (1 - raised),
      -0.54 + 0.045 * wind - 0.14 * strike);
    knife.rotation.set(0.027 + 0.212 * strike + 0.07 * follow,
      -0.288 - 0.066 * strike, 0.454 - 0.13 * wind + 0.269 * strike + 0.12 * follow);
  }

  function resetPose(player) {
    previousTick = -1;
    time = gait = travel = swap = yawSway = pitchSway = 0;
    aimed = Number(player.aimed);
    draw = player.draw;
    ready = Math.max(aimed * 0.84, draw);
    weapon = player.weapon;
    bowShot = crossbowShot = Infinity;
    knifeStart = -Infinity;
    knifeResolved = false;
    bowLetoff = 0;
  }

  const view = {
    reset(snapshot) {
      resetPose(snapshot.player);
      view.update(snapshot, 0);
    },
    update(snapshot, dt) {
      const player = snapshot.player;
      dt = clamp(dt, 0, 0.08);
      if (snapshot.tick < previousTick) {
        resetPose(player);
      } else if (weapon !== player.weapon) {
        swap = 1;
      }
      weapon = player.weapon;
      bowRig.visible = weapon === 'bow';
      crossbow.rig.visible = weapon === 'crossbow';
      const knifeElapsed = (snapshot.tick - knifeStart) / 60;
      const holster = smooth(knifeElapsed, 0, 0.105)
        * (1 - smooth(knifeElapsed, 0.29, KNIFE_RECOVERY));
      ranged.position.y = -0.75 * holster;
      ranged.rotation.z = -0.9 * holster;
      ranged.visible = holster < 1;
      const knifeRaised = smooth(knifeElapsed, 0, 0.07) * (1 - smooth(knifeElapsed, 0.36, 0.45));
      knife.visible = knifeRaised > 0;

      const advancing = previousTick >= 0 && snapshot.tick > previousTick;
      const yawDelta = advancing ? Math.sin(player.yaw - previousYaw) : 0;
      const pitchDelta = advancing ? player.pitch - previousPitch : 0;
      yawSway = approach(yawSway, clamp(yawDelta * 0.66, -0.078, 0.078), 14, dt);
      pitchSway = approach(pitchSway, clamp(pitchDelta * 0.68, -0.071, 0.071), 14, dt);
      previousYaw = player.yaw;
      previousPitch = player.pitch;
      previousTick = snapshot.tick;

      time += dt;
      swap = Math.max(0, swap - dt * 3.6);
      aimed = approach(aimed, Number(player.aimed), 12, dt);
      draw = approach(draw, player.draw, 28, dt);
      if (player.draw >= 0.999 && draw > 0.984) draw = 1;
      const offered = Math.max(aimed * 0.84, draw);
      ready = approach(ready, offered, offered > ready ? 21 : 8, dt);
      bowShot += dt;
      crossbowShot += dt;

      const steady = Math.max(aimed, draw);
      travel = approach(travel, Math.min(player.speed / 3.9, 1), 8, dt);
      gait += player.speed * dt * 4.7;
      const step = travel * (1 - steady * 0.82);
      const settle = Math.sin(time * (player.crouched ? 1.7 : 2.6)) * 0.0016;
      const lookLag = weapon === 'bow' ? 0.28 : 1;
      motion.position.set(Math.sin(gait * 0.5) * 0.014 * step - yawSway * 0.09 * lookLag,
        -swap * swap * 0.23 + Math.cos(gait) * 0.009 * step + settle - pitchSway * 0.06 * lookLag,
        Math.sin(gait) * 0.009 * step + swap * 0.048);
      motion.rotation.set(pitchSway * lookLag + 0.024 * Math.sin(gait) * step,
        -yawSway * lookLag, -0.021 * Math.sin(gait * 0.5) * step - swap * 0.10);
      if (weapon === 'bow') poseBow(player);
      if (weapon === 'crossbow') poseCrossbow(player);
      if (knife.visible) poseKnife(knifeElapsed, knifeRaised);
    },
    handleEvents(events) {
      for (const event of events) {
        if (event.type === 'shot' && event.ownerId === 'player') {
          if (event.weapon === 'bow') {
            bowLetoff = event.draw ?? draw;
            bowShot = 0;
          }
          if (event.weapon === 'crossbow') crossbowShot = 0;
        }
        if (event.type === 'knife') {
          if (event.stage === 'start') {
            knifeStart = event.tick;
            knifeResolved = false;
          } else if (event.stage === 'hit' || event.stage === 'miss') {
            knifeResolved = true;
          }
        }
      }
    },
    dispose() {
      disposeView(root, m);
    },
  };
  return view;
}
