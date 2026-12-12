import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;

// All surfaces are painted locally; no image downloads or asynchronous scene changes.
function paintTexture(size, paint, repeat = false) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  paint(canvas.getContext('2d'), size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function randomSource(seed) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}

function stoneTexture(base, light, dark, seed) {
  return paintTexture(256, (ctx, size) => {
    const random = randomSource(seed);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 560; i++) {
      const x = random() * size, y = random() * size, r = 1 + random() * 15;
      ctx.globalAlpha = .04 + random() * .13;
      ctx.fillStyle = i % 3 ? light : dark;
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.lineTo(x + r * .2, y - r * .5);
      ctx.lineTo(x + r, y + r * .1);
      ctx.lineTo(x - r * .15, y + r * .6);
      ctx.fill();
    }
    ctx.globalAlpha = .32;
    ctx.lineWidth = .6;
    ctx.strokeStyle = dark;
    for (let i = 0; i < 19; i++) {
      const x = random() * size, y = random() * size;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + 8, y - 3); ctx.lineTo(x + 15, y + 2); ctx.lineTo(x + 25, y - 1); ctx.stroke();
    }
  }, true);
}

function inlayTexture() {
  return paintTexture(2048, (ctx, size) => {
    const c = size / 2, unit = size / 16.5;
    ctx.translate(c, c);
    ctx.strokeStyle = '#d4ad63'; ctx.fillStyle = '#d4ad63';
    ctx.lineWidth = 2.8;
    const circle = (r) => { ctx.beginPath(); ctx.arc(0, 0, r * unit, 0, TAU); ctx.stroke(); };
    for (const r of [1.05, 3.65, 3.72, 6.7, 6.76, 7.85]) circle(r);
    for (let i = 0; i < 96; i++) {
      const a = i * TAU / 96;
      ctx.save(); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(0, 6.68 * unit);
      ctx.lineTo(0, (i % 4 ? 6.61 : 6.47) * unit); ctx.stroke(); ctx.restore();
    }
    for (let i = 0; i < 8; i++) {
      ctx.save(); ctx.rotate(i * TAU / 8);
      ctx.beginPath(); ctx.moveTo(0, 1.1 * unit); ctx.lineTo(0, 6.45 * unit); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 1.1 * unit); ctx.lineTo(.1 * unit, .2 * unit);
      ctx.lineTo(0, .06 * unit); ctx.lineTo(-.1 * unit, .2 * unit); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(0, 4.8 * unit, .14 * unit, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 5.75 * unit, .22 * unit, -.5, Math.PI + .5);
      ctx.quadraticCurveTo(.12 * unit, 5.75 * unit, .19 * unit, 5.64 * unit); ctx.fill();
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'destination-out';
    const random = randomSource(27);
    for (let i = 0; i < 5500; i++) {
      ctx.globalAlpha = .15 + random() * .45;
      ctx.fillRect(random() * size - c, random() * size - c, 1 + random() * 6, 1 + random() * 3);
    }
  });
}

function bevelBlock(width, height, depth, bevel = .025) {
  const b = Math.min(bevel, width / 5, height / 5, depth / 5);
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2 + b, -height / 2 + b);
  shape.lineTo(width / 2 - b, -height / 2 + b);
  shape.lineTo(width / 2 - b, height / 2 - b);
  shape.lineTo(-width / 2 + b, height / 2 - b); shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: depth - b * 2, bevelEnabled: true,
    bevelSize: b, bevelThickness: b, bevelSegments: 1, steps: 1, curveSegments: 1 });
  geometry.translate(0, 0, -depth / 2 + b);
  return geometry;
}

export function createObservatory(scene) {
  const arena = new THREE.Group(); arena.name = 'Ruined observatory';
  scene.add(arena);
  const random = randomSource(1093);
  const slateMap = stoneTexture('#333b55', '#596079', '#293249', 95);
  const sandstoneMap = stoneTexture('#c6a080', '#f1d5b0', '#806752', 18);
  const bronzeMap = stoneTexture('#547f78', '#83a28c', '#293f39', 112);
  const slate = new THREE.MeshStandardMaterial({ map: slateMap, bumpMap: slateMap, bumpScale: .009, roughness: .92, vertexColors: true });
  const stone = new THREE.MeshStandardMaterial({ map: sandstoneMap, bumpMap: sandstoneMap, bumpScale: .025, roughness: .86, vertexColors: true });
  const bronze = new THREE.MeshStandardMaterial({ map: bronzeMap, roughness: .66, metalness: .45, vertexColors: true });
  const gold = new THREE.MeshStandardMaterial({ color: 0xb18c49, roughness: .38, metalness: .68, vertexColors: true });
  const dark = new THREE.MeshStandardMaterial({ color: 0x292f37, roughness: .7, metalness: .35, vertexColors: true });
  const green = new THREE.MeshStandardMaterial({ color: 0x697834, roughness: .95, side: THREE.DoubleSide, vertexColors: true });
  const flower = new THREE.MeshStandardMaterial({ color: 0xb07cda, roughness: .9, side: THREE.DoubleSide, vertexColors: true });
  const batches = new Map();
  const transform = new THREE.Object3D();

  // Static geometry shares one draw per material, rather than one per masonry block.
  function place(geometry, material, position = [0, 0, 0], rotation = [0, 0, 0], tint = 1, parentMatrix = null) {
    transform.position.set(...position); transform.rotation.set(...rotation); transform.scale.set(1, 1, 1); transform.updateMatrix();
    geometry.applyMatrix4(parentMatrix ? new THREE.Matrix4().multiplyMatrices(parentMatrix, transform.matrix) : transform.matrix);
    if (geometry.index) { const unindexed = geometry.toNonIndexed(); geometry.dispose(); geometry = unindexed; }
    geometry.clearGroups();
    const count = geometry.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < colors.length; i++) colors[i] = tint;
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (!geometry.attributes.uv) geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(geometry);
  }
  function block(mat, p, size, rotation = [0, 0, 0], parent = null, tint = 1) {
    place(bevelBlock(...size), mat, p, rotation, tint, parent);
  }
  function cylinder(mat, p, top, bottom, height, rotation = [0, 0, 0], parent = null, segments = 16) {
    place(new THREE.CylinderGeometry(top, bottom, height, segments), mat, p, rotation, 1, parent);
  }
  function beam(mat, start, end, radius, parent = null) {
    const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end), delta = b.clone().sub(a);
    const geometry = new THREE.CylinderGeometry(radius, radius, delta.length(), 8);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()));
    place(geometry, mat, a.add(b).multiplyScalar(.5).toArray(), [0, 0, 0], 1, parent);
  }
  function assembly(name, position, rotation = [0, 0, 0]) {
    const anchor = new THREE.Group(); anchor.name = name;
    anchor.position.set(...position); anchor.rotation.set(...rotation); arena.add(anchor); anchor.updateMatrix();
    return anchor.matrix.clone();
  }
  function hoop(mat, radius, width, depth, position, rotation, parent = null, arc = TAU) {
    // Flat faced bronze bands catch light on their wide faces and bevelled edges.
    const shape = new THREE.Shape();
    const steps = Math.ceil(64 * arc / TAU);
    for (let i = 0; i <= steps; i++) {
      const a = i * arc / steps;
      if (!i) shape.moveTo(Math.cos(a) * radius, Math.sin(a) * radius);
      else shape.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    }
    for (let i = steps; i >= 0; i--) {
      const a = i * arc / steps; shape.lineTo(Math.cos(a) * (radius - width), Math.sin(a) * (radius - width));
    }
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: .008, bevelSize: .008, bevelSegments: 1, steps: 1 });
    geometry.translate(0, 0, -depth / 2);
    place(geometry, mat, position, rotation, 1, parent);
  }

  // The plinth reaches beneath every perimeter support; only the top paving reaches y=0.
  cylinder(stone, [0, -.46, 0], 13.5, 13.8, .85, [0, Math.PI / 8, 0], null, 8);
  cylinder(slate, [0, -.08, 0], 12.9, 12.9, .12, [0, Math.PI / 8, 0], null, 8);
  for (let row = -13; row <= 13; row++) {
    for (let col = -13; col <= 13; col++) {
      const x = col * .94 + (row % 2 ? .47 : 0), z = row * .94;
      if (Math.max(Math.abs(x), Math.abs(z)) > 11.7 || Math.abs(x) + Math.abs(z) > 16.4) continue;
      const tile = bevelBlock(.914 + random() * .012, .065, .914 + random() * .012, .016);
      const uv = tile.attributes.uv, pos = tile.attributes.position;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + x) / 1.8, (pos.getZ(i) + z) / 1.8);
      place(tile, slate, [x, -.034 + random() * .008, z], [0, (random() - .5) * .012, 0], .84 + random() * .25);
    }
  }
  // A worn octagonal curb gives the astronomical ring a clear physical edge.
  for (let side = 0; side < 8; side++) {
    const angle = side * TAU / 8;
    const matrix = assembly('Astronomical court border', [Math.sin(angle) * 8.35, 0, Math.cos(angle) * 8.35], [0, angle, 0]);
    for (let j = -4; j <= 4; j++) {
      block(stone, [j * .766, .018, 0], [.748, .09, .36], [0, 0, 0], matrix, .76 + random() * .25);
      for (let sprig = 0; sprig < 5; sprig++) {
        const leaf = new THREE.Shape();
        leaf.moveTo(0, 0); leaf.quadraticCurveTo(.045, .04, .022, .10); leaf.quadraticCurveTo(-.025, .05, 0, 0);
        place(new THREE.ShapeGeometry(leaf, 3), green, [j * .766 + .38 + (random() - .5) * .10, .06, (random() - .5) * .38], [-.7, random() * TAU, random() * 2], .7 + random() * .5, matrix);
      }
    }
  }
  const inlay = new THREE.Mesh(new THREE.CircleGeometry(8.2, 128), new THREE.MeshStandardMaterial({
    map: inlayTexture(), transparent: true, opacity: .9, depthWrite: false, roughness: .66, metalness: .35,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }));
  inlay.name = 'Weathered astronomical inlay'; inlay.rotation.x = -Math.PI / 2; inlay.position.y = .004;
  inlay.receiveShadow = true; arena.add(inlay);

  // Broken Gothic bays. Individual voussoirs expose joints and fracture ends.
  function arch(x, z, yaw, broken = false, scale = 1) {
    const matrix = assembly('Broken sandstone arch', [x, 0, z], [0, yaw, 0]);
    for (const side of [-1, 1]) {
      const px = side * 1.45 * scale;
      block(stone, [px, .12, 0], [.9, .24, .92], [0, 0, 0], matrix);
      for (let j = 0; j < 8; j++) {
        if (broken && side === 1 && j > 4) break;
        block(stone, [px, .48 + j * .43, 0], [.57 + (j % 3 === 0 ? .08 : 0), .413, .65], [0, 0, 0], matrix, .91 + random() * .14);
        if (j < 7) cylinder(stone, [px - side * .3, .48 + j * .43, .18], .085, .085, .422, [0, 0, 0], matrix, 8);
      }
      if (!broken || side < 0) block(stone, [px, 3.8, 0], [.85, .2, .86], [0, 0, 0], matrix);
      const count = broken ? (side < 0 ? 6 : 0) : 11;
      for (let j = 0; j < count; j++) {
        const t0 = j / 11, t1 = (j + .95) / 11;
        const point = (t, outward) => {
          const x1 = side * (1.45 * scale * (1 - t * t) + outward * (1 - .45 * t));
          const y1 = 3.9 + 1.98 * t + outward * .7 * t;
          return [x1, y1];
        };
        const a = point(t0, -.16), b = point(t1, -.16), c = point(t1, .18), d = point(t0, .18);
        const shape = new THREE.Shape(); shape.moveTo(...a); shape.lineTo(...b); shape.lineTo(...c); shape.lineTo(...d); shape.closePath();
        const g = new THREE.ExtrudeGeometry(shape, { depth: .56, bevelEnabled: true, bevelSize: .018, bevelThickness: .018, bevelSegments: 1, steps: 1 });
        g.translate(0, 0, -.28); place(g, stone, [0, 0, 0], [0, 0, 0], .95 + random() * .1, matrix);
      }
    }
    if (!broken) {
      block(stone, [0, 5.94, 0], [.38, .3, .7], [0, 0, 0], matrix);
      // Tracery hangs from the keystone and branches into the surrounding arch.
      cylinder(stone, [0, 5.2, 0], .065, .09, 1.35, [0, 0, 0], matrix, 8);
      for (const side of [-1, 1]) beam(stone, [0, 4.65, 0], [side * 1.08 * scale, 4.88, 0], .07, matrix);
    }
  }
  arch(-6.6, -10.0, -.12);
  arch(-10.2, -5.7, -.7, true);
  arch(8.4, -9.6, .25);
  arch(11.3, -3.5, 1.1, true);
  arch(-10.4, 5.4, -1.0, true);
  arch(-4.6, 11.1, .3);
  arch(5.6, 10.5, -.5, true);

  // Low balustrades stay out of the combat silhouettes; deliberate missing runs reveal sky.
  const baluster = new THREE.LatheGeometry([
    new THREE.Vector2(.12, 0), new THREE.Vector2(.12, .06), new THREE.Vector2(.065, .11),
    new THREE.Vector2(.055, .22), new THREE.Vector2(.105, .37), new THREE.Vector2(.09, .45),
    new THREE.Vector2(.055, .5), new THREE.Vector2(.07, .61), new THREE.Vector2(.12, .65),
  ], 8);
  for (let sector = 0; sector < 16; sector++) {
    const a = sector * TAU / 16;
    const matrix = assembly('Low broken balustrade', [Math.sin(a) * 11.55, 0, Math.cos(a) * 11.55], [0, a, 0]);
    block(stone, [0, .12, 0], [4.15, .24, .6], [0, 0, 0], matrix, .92);
    for (const side of [-1, 1]) {
      const height = sector % 5 === 0 && side > 0 ? .43 : .97;
      block(stone, [side * 1.98, height / 2 + .24, 0], [.45, height, .48], [0, 0, 0], matrix);
      block(stone, [side * 1.98, height + .29, 0], [.58, .12, .62], [0, 0, 0], matrix);
    }
    for (let j = -3; j <= 3; j++) {
      if ((sector % 4 === 0 && j > 0) || (sector % 5 === 0 && j === -1)) continue;
      place(baluster.clone(), stone, [j * .47, .24, 0], [0, 0, 0], .93 + random() * .1, matrix);
    }
    block(stone, [sector % 4 ? 0 : -.55, .95, 0], [sector % 4 ? 3.65 : 2.4, .15, .48], [0, 0, 0], matrix);
  }
  baluster.dispose();

  const astrolabe = assembly('Astrolabe level pedestal', [-8.9, 0, -6.3], [0, .2, 0]);
  for (const [y, size, h] of [[.13, 2.5, .26], [.33, 2.32, .14], [1.22, 1.94, 1.64], [2.03, 2.12, .12], [2.17, 2.3, .16]]) {
    block(stone, [0, y, 0], [size, h, size], [0, 0, 0], astrolabe, y === 1.22 ? .83 : 1);
  }
  for (const y of [.48, 1.93]) {
    block(bronze, [0, y, 0], [2.12, .13, 2.12], [0, 0, 0], astrolabe);
    block(gold, [0, y + .075, 0], [2.15, .025, 2.15], [0, 0, 0], astrolabe);
  }
  // Relief wraps every face so the oblique combat view never exposes a blank slab.
  for (let side = 0; side < 4; side++) {
    const face = new THREE.Matrix4().multiplyMatrices(astrolabe, new THREE.Matrix4().makeRotationY(side * Math.PI / 2));
    block(dark, [0, 1.23, .98], [1.68, 1.29, .045], [0, 0, 0], face);
    block(bronze, [0, 1.23, 1.01], [1.5, 1.17, .055], [0, 0, 0], face);
    for (const x of [-.77, .77]) block(gold, [x, 1.23, 1.05], [.025, 1.21, .025], [0, 0, 0], face);
    for (const y of [.63, 1.83]) block(gold, [0, y, 1.05], [1.56, .025, .025], [0, 0, 0], face);
    hoop(gold, .31, .045, .04, [0, 1.23, 1.075], [0, 0, 0], face);
    cylinder(gold, [0, 1.23, 1.09], .225, .25, .055, [Math.PI / 2, 0, 0], face, 24);
    hoop(bronze, .19, .018, .018, [0, 1.23, 1.126], [0, 0, 0], face);
    for (let j = 0; j < 16; j++) {
      const ray = new THREE.Shape();
      ray.moveTo(.35, -.047); ray.lineTo(j % 2 ? .48 : .57, 0); ray.lineTo(.35, .047); ray.closePath();
      place(new THREE.ExtrudeGeometry(ray, { depth: .035, bevelEnabled: false, steps: 1 }), gold,
        [0, 1.23, 1.065], [0, 0, j * TAU / 16], 1, face);
    }
    // Squared stone quoins and shallow brackets give the cornice a supported profile.
    for (const x of [-.91, .91]) {
      for (let course = 0; course < 3; course++) {
        block(stone, [x, .78 + course * .44, .98], [.22, .42, .23], [0, 0, 0], face, .88 + course * .05);
      }
      block(stone, [x, 1.89, 1.015], [.3, .16, .3], [0, 0, 0], face);
    }
    for (const x of [-.62, -.31, 0, .31, .62]) {
      block(bronze, [x, 2.17, 1.153], [.17, .095, .018], [0, 0, 0], face);
    }
  }
  cylinder(bronze, [0, 2.38, 0], .52, .76, .35, [0, 0, 0], astrolabe, 24);
  cylinder(gold, [0, 2.62, 0], .46, .5, .13, [0, 0, 0], astrolabe, 24);
  cylinder(bronze, [0, 2.9, 0], .18, .28, .5, [0, 0, 0], astrolabe);
  const ringCenter = [0, 4.6, 0];
  for (const [radius, tilt, yaw] of [[2.0, .1, 0], [1.7, 1.06, .28], [1.42, -.65, .6]]) {
    hoop(bronze, radius, .17, .10, ringCenter, [tilt, yaw, .25], astrolabe);
    hoop(gold, radius + .012, .028, .125, ringCenter, [tilt, yaw, .25], astrolabe);
    hoop(gold, radius - .14, .022, .123, ringCenter, [tilt, yaw, .25], astrolabe);
  }
  cylinder(gold, [0, 4.6, 0], .035, .035, 3.9, [.2, 0, -.5], astrolabe);
  place(new THREE.SphereGeometry(.62, 24, 16), bronze, ringCenter, [0, 0, 0], 1, astrolabe);
  for (const tilt of [0, Math.PI / 2]) hoop(gold, .63, .025, .03, ringCenter, [tilt, .3, .2], astrolabe);
  for (const y of [-.32, .32]) hoop(gold, .55, .018, .025, [0, 4.6 + y, 0], [Math.PI / 2, 0, 0], astrolabe);
  for (let j = 0; j < 32; j++) {
    const a = j * TAU / 32;
    const local = new THREE.Vector3(Math.cos(a) * 1.91, Math.sin(a) * 1.91, .07);
    local.applyEuler(new THREE.Euler(.1, 0, .25)).add(new THREE.Vector3(...ringCenter));
    place(new THREE.SphereGeometry(.025, 6, 4), gold, local.toArray(), [0, 0, 0], 1, astrolabe);
  }

  const dome = assembly('Open observatory dome', [4.7, 0, -11]);
  cylinder(stone, [0, -.3, 0], 2.95, 3.1, .6, [0, 0, 0], dome, 12);
  for (let i = 0; i < 6; i++) {
    const angle = i * TAU / 6;
    const x = Math.cos(angle) * 2.45, z = Math.sin(angle) * 2.45;
    block(stone, [x, .14, z], [.72, .28, .72], [0, angle, 0], dome);
    for (let j = 0; j < 6; j++) block(stone, [x, .52 + j * .47, z], [.4, .45, .45], [0, angle, 0], dome, .95 + random() * .1);
    block(stone, [x, 3.23, z], [.7, .22, .73], [0, angle, 0], dome);
    // Masonry arches carry the open dome, with their open bays preserving the view.
    const nextAngle = (i + 1) * TAU / 6;
    const nextX = Math.cos(nextAngle) * 2.45, nextZ = Math.sin(nextAngle) * 2.45;
    const bay = new THREE.Matrix4().multiplyMatrices(dome, new THREE.Matrix4().compose(
      new THREE.Vector3((x + nextX) / 2, 0, (z + nextZ) / 2),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -Math.atan2(nextZ - z, nextX - x), 0)), new THREE.Vector3(1, 1, 1)));
    for (let voussoir = 0; voussoir < 11; voussoir++) {
      if (i === 4 && voussoir > 6) continue;
      const a = (voussoir + .5) * Math.PI / 11;
      block(stone, [Math.cos(a) * 1.18, 2.25 + Math.sin(a) * .95, 0], [.33, .31, .46], [0, 0, a - Math.PI / 2], bay, .86 + random() * .18);
    }
    const points = [];
    const extent = i === 1 || i === 4 ? 1.05 : Math.PI / 2;
    for (let j = 0; j <= 20; j++) {
      const t = j / 20 * extent;
      points.push(new THREE.Vector3(Math.cos(angle) * 2.45 * Math.cos(t), 3.4 + 2.7 * Math.sin(t), Math.sin(angle) * 2.45 * Math.cos(t)));
    }
    place(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, .072, 6, false), bronze, [0, 0, 0], [0, 0, 0], 1, dome);
  }
  hoop(stone, 2.65, .35, .25, [0, 3.37, 0], [Math.PI / 2, 0, 0], dome, TAU * .82);
  hoop(bronze, 1.85, .065, .085, [0, 5.15, 0], [Math.PI / 2, 0, 0], dome, TAU * .74);
  hoop(gold, .4, .06, .06, [0, 6.05, 0], [Math.PI / 2, 0, 0], dome);

  const telescope = assembly('Telescope grounded tripod', [3.6, 0, -10.5], [0, -.7, 0]);
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3;
    const foot = [Math.cos(a) * .66, .07, Math.sin(a) * .66];
    beam(bronze, foot, [Math.cos(a) * .13, 1.65, Math.sin(a) * .13], .06, telescope);
    beam(gold, [foot[0] * .75, .48, foot[2] * .75], [0, .75, 0], .022, telescope);
    block(gold, foot, [.2, .12, .2], [0, a, 0], telescope);
  }
  cylinder(gold, [0, 1.7, 0], .18, .18, .18, [Math.PI / 2, 0, 0], telescope);
  const tubeMatrix = new THREE.Matrix4().multiplyMatrices(telescope, new THREE.Matrix4().compose(
    new THREE.Vector3(0, 1.95, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -1.0)), new THREE.Vector3(1, 1, 1)));
  cylinder(bronze, [0, .15, 0], .23, .145, 1.8, [0, 0, 0], tubeMatrix, 24);
  for (const y of [-.68, -.25, .6, 1.02]) cylinder(gold, [0, y, 0], y > .5 ? .25 : .18, y > .5 ? .25 : .18, .09, [0, 0, 0], tubeMatrix, 24);
  cylinder(dark, [0, 1.07, 0], .205, .205, .012, [0, 0, 0], tubeMatrix, 24);
  cylinder(gold, [0, -.93, 0], .085, .07, .28, [0, 0, 0], tubeMatrix);

  // Rubble and leaves collect in selected cracks, rather than a uniform plant fence.
  for (const [cx, cz] of [[-8.8, -4.8], [-6.2, -10.2], [7.7, -8.4], [10, 1.7], [-10.7, 3.1], [2.6, 10.6]]) {
    for (let i = 0; i < 9; i++) {
      const x = cx + (random() - .5) * 2, z = cz + (random() - .5) * 1.2;
      block(stone, [x, .13, z], [.18 + random() * .28, .22, .16 + random() * .26], [0, random() * 3, .08], null, .8 + random() * .2);
    }
    for (let i = 0; i < 55; i++) {
      const x = cx + (random() - .5) * 2.3, z = cz + (random() - .5) * 1.4;
      const y = .04 + random() * .3, angle = random() * TAU;
      const leaf = new THREE.Shape(); leaf.moveTo(0, 0); leaf.quadraticCurveTo(.13, .02, .08, .24); leaf.quadraticCurveTo(-.09, .17, 0, 0);
      place(new THREE.ShapeGeometry(leaf, 3), i % 9 === 0 ? flower : green, [x, y, z], [-.5 + random(), angle, -.5 + random()], .7 + random() * .6);
    }
  }
  // Ivy clings to the left pedestal and selected columns; hanging growth has a support.
  for (const [cx, cz, height] of [[-9.85, -5.3, 2.1], [-7.9, -5.3, 2], [-8.1, -9.7, 3.5], [2.25, -11, 3]]) {
    for (let j = 0; j < 24; j++) {
      const y = height * j / 24;
      const leaf = new THREE.Shape(); leaf.moveTo(0, -.11); leaf.lineTo(-.1, 0); leaf.lineTo(-.07, .1); leaf.lineTo(0, .07); leaf.lineTo(.08, .13); leaf.lineTo(.11, .01); leaf.closePath();
      place(new THREE.ShapeGeometry(leaf), green, [cx + Math.sin(j * .7) * .15, y, cz + .04], [0, -.4 + random(), j * .8], .8 + random() * .5);
    }
  }

  for (const [mat, parts] of batches) {
    const combined = mergeGeometries(parts, false);
    const mesh = new THREE.Mesh(combined, mat);
    mesh.name = mat === slate ? 'Slate paving' : mat === stone ? 'Sandstone masonry' : 'Observatory fittings';
    mesh.castShadow = mat !== slate; mesh.receiveShadow = true; arena.add(mesh);
    for (const part of parts) part.dispose();
  }
  addHorizon(arena);
  return arena;
}

function addHorizon(arena) {
  const skyMap = paintTexture(2048, (ctx, size) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, size);
    gradient.addColorStop(0, '#2447a1'); gradient.addColorStop(.40, '#315fc5');
    gradient.addColorStop(.5, '#5e8ad5'); gradient.addColorStop(.56, '#e9bba1'); gradient.addColorStop(1, '#8b9bc2');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, size, size);
    const random = randomSource(64);
    for (let cluster = 0; cluster < 48; cluster++) {
      // Longitude covers twice the angle of latitude on this square sky map.
      // Compact, vertically built masses avoid stretching into horizon-wide ribbons.
      const cx = (cluster + .2 + random() * .6) / 48 * size;
      const cy = size * (.385 + random() * .13);
      const width = 13 + random() * 19, height = 20 + random() * 31;
      const lobes = Array.from({ length: 7 }, (_, j) => {
        const t = j / 6;
        return {
          x: cx + (t - .5) * width * 2,
          y: cy - Math.sin(t * Math.PI) * height * (.35 + random() * .55),
          w: width * (.23 + random() * .22),
          h: height * (.28 + random() * .27),
        };
      }).sort((a, b) => b.y - a.y);
      // Wrap edge clusters so the panorama has no visible texture seam.
      for (const wrap of [-size, 0, size]) {
        ctx.save(); ctx.translate(wrap, 0);
        ctx.fillStyle = '#9a91b9';
        for (const lobe of lobes) {
          ctx.beginPath();
          ctx.ellipse(lobe.x, lobe.y + lobe.h * .14, lobe.w * 1.06, lobe.h, 0, 0, TAU);
          ctx.fill();
        }
        for (const lobe of lobes) {
          ctx.save();
          ctx.translate(lobe.x, lobe.y); ctx.scale(lobe.w, lobe.h);
          const light = ctx.createRadialGradient(-.35, -.42, .08, -.12, -.22, 1.22);
          light.addColorStop(0, '#ffe0b5');
          light.addColorStop(.48, '#f8c29e');
          light.addColorStop(.62, '#efb19f');
          light.addColorStop(.64, '#d99eaa');
          light.addColorStop(1, '#b092b5');
          ctx.fillStyle = light;
          ctx.beginPath(); ctx.ellipse(0, 0, 1, 1, 0, 0, TAU); ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
    }
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 40, 24), new THREE.MeshBasicMaterial({ map: skyMap, side: THREE.BackSide, fog: false, toneMapped: false }));
  sky.name = 'Painted cobalt apricot sky'; arena.add(sky);
  for (let layer = 0; layer < 3; layer++) {
    const positions = [], colors = [], indices = [];
    const radius = 95 - layer * 15, count = 360;
    const base = new THREE.Color([0x9b9bc9, 0x7888bd, 0x5b74a0][layer]);
    for (let i = 0; i <= count; i++) {
      const a = i * TAU / count;
      const height = -3 + Math.sin(a * 7 + layer) * 2.5 + Math.sin(a * 17 + .3) * 1.3 + Math.sin(a * 43) * .75 + Math.sin(a * 79 + layer) * .32;
      for (let band = 0; band < 3; band++) {
        const y = band === 2 ? height : band === 1 ? height - 3.2 - Math.sin(a * 23) * 1.7 : -22;
        const r = radius - (2 - band) * 3;
        positions.push(Math.sin(a) * r, y, Math.cos(a) * r);
        const facet = Math.sin(a * 43 + layer) * .12 + Math.cos(a * 17) * .09;
        const tint = band === 2 ? 1.06 + facet : band === 1 ? .81 + facet : .94;
        colors.push(base.r * tint, base.g * tint, base.b * tint);
      }
      if (i < count) {
        for (let band = 0; band < 2; band++) {
          const v = i * 3 + band;
          indices.push(v, v + 1, v + 3, v + 1, v + 4, v + 3);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geometry.setIndex(indices); geometry.computeVertexNormals();
    const ridge = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));
    ridge.name = 'Distant irregular ridge'; arena.add(ridge);
  }
  const islandPositions = [], islandColors = [];
  const ridgeHeights = [-5, -2, -.2, 1.3, 1.8, 1.2, -.5, -2, -4];
  const ridgeColor = new THREE.Color(0x8696b4);
  for (let i = 0; i < ridgeHeights.length - 1; i++) {
    const x = (i - 4) * 4.5, nextX = x + 4.5;
    islandPositions.push(x, -18, -88, nextX, ridgeHeights[i + 1], -88, x, ridgeHeights[i], -88,
      x, -18, -88, nextX, -18, -88, nextX, ridgeHeights[i + 1], -88);
    for (let j = 0; j < 6; j++) islandColors.push(ridgeColor.r * (i % 2 ? .95 : 1), ridgeColor.g, ridgeColor.b);
  }
  const island = new THREE.BufferGeometry(); island.setAttribute('position', new THREE.Float32BufferAttribute(islandPositions, 3));
  island.setAttribute('color', new THREE.Float32BufferAttribute(islandColors, 3));
  arena.add(new THREE.Mesh(island, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })));
  const castle = new THREE.Group(); castle.name = 'Distant castle silhouette'; castle.position.set(0, 1.6, -87.5); castle.scale.setScalar(.55); arena.add(castle);
  const mat = new THREE.MeshBasicMaterial({ color: 0xa09bb4, fog: false });
  const castleParts = [new THREE.BoxGeometry(13.2, 1.6, .8).translate(0, .55, 0)];
  for (let i = -5; i <= 5; i++) {
    const height = 1.8 + (5 - Math.abs(i)) * .65 + (i % 2 ? .9 : 0);
    castleParts.push(new THREE.BoxGeometry(.7, height, .7).translate(i * 1.2, height / 2, Math.abs(i) * .2));
    castleParts.push(new THREE.ConeGeometry(.58, 1.7, 4).translate(i * 1.2, height + .8, Math.abs(i) * .2));
  }
  castle.add(new THREE.Mesh(mergeGeometries(castleParts, false), mat));
  for (const part of castleParts) part.dispose();
}
