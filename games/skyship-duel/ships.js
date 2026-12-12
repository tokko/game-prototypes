import * as THREE from 'three';
import { DECK_GUN, SHOT } from './world-model.js';

const brass = 0x9a7444;
const fineBrass = 0xd2aa69;
const darkWood = 0x302824;
const colors = {
  teal: [0x155965, 0x24727a, 0x338b91, 0x276e76],
  linen: [0xbaab8c, 0xd5c6a6, 0xf1e4c8, 0xcaba9b],
  claret: [0x632d38, 0x804047, 0xab5050, 0x71323d],
  copper: 0xb4774d,
  deck: 0x806044,
};

const makeMat = (color, roughness = 0.72, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, ...extra });

function addMesh(parent, geometry, material, position = [0, 0, 0], rotation) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  if (rotation) mesh.rotation.set(...rotation);
  parent.add(mesh);
  return mesh;
}

function line(parent, points, material, closed = false) {
  const geometry = new THREE.BufferGeometry().setFromPoints(
    points.map(point => new THREE.Vector3(...point)),
  );
  const curve = new THREE.Line(geometry, material);
  parent.add(curve);
  return curve;
}

const HULL_STATIONS = [
  [-36, .18, 3.2], [-31, 3.8, 2.1], [-24, 6.6, 1.5], [-12, 8.2, 1.2],
  [6, 8.5, 1.3], [20, 8.0, 2.1], [30, 7.2, 3.1], [34, 6.4, 3.8],
];

function hullWidth(z) {
  for (let i = 1; i < HULL_STATIONS.length; i++) {
    const a = HULL_STATIONS[i - 1];
    const b = HULL_STATIONS[i];
    if (z <= b[0]) return THREE.MathUtils.lerp(a[1], b[1], (z - a[0]) / (b[0] - a[0]));
  }
  return HULL_STATIONS.at(-1)[1];
}

function surfaceTexture(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d7c9b0';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1800; i++) {
    const x = (i * 137.31) % 512;
    const y = (i * 61.17) % 512;
    ctx.globalAlpha = .025 + (i % 7) * .006;
    ctx.strokeStyle = i % 3 ? '#5a4330' : '#ffffff';
    ctx.lineWidth = .5 + i % 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 9 + i % 81, y + Math.sin(i) * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = kind === 'wood' ? .42 : .12;
  ctx.strokeStyle = '#423326';
  for (let row = 0; row < 512; row += kind === 'wood' ? 32 : 64) {
    ctx.beginPath(); ctx.moveTo(0, row); ctx.lineTo(512, row); ctx.stroke();
    if (kind === 'wood') {
      const joint = (row * 7 + 76) % 512;
      ctx.beginPath(); ctx.moveTo(joint, row); ctx.lineTo(joint, row + 32); ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

function makeHullGeometry() {
  const profile = [[1,0], [1.02,-.2], [1,-.42], [.87,-.77], [.53,-1], [0,-1.1], [-.53,-1], [-.87,-.77], [-1,-.42], [-1.02,-.2], [-1,0]];
  const positions = [], uvs = [], indices = [];
  for (const [z, width, top] of HULL_STATIONS) {
    for (let i = 0; i < profile.length; i++) {
      positions.push(width * profile[i][0], top + profile[i][1] * 12, z);
      uvs.push((z + 36) / 18, i / (profile.length - 1));
    }
  }
  const stride = profile.length;
  for (let row = 0; row < HULL_STATIONS.length - 1; row++) {
    for (let i = 0; i < stride - 1; i++) {
      const a = row * stride + i, b = a + stride;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  for (let i = 1; i < stride - 1; i++) {
    const offset = (HULL_STATIONS.length - 1) * stride;
    indices.push(offset, offset + i, offset + i + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createEnvelope(parent, isPlayer, canvasMap) {
  const group = new THREE.Group();
  group.position.y = 32;
  parent.add(group);
  const palette = isPlayer ? [0x267b83, 0xfff0ce] : [0x8e3c44, 0xaf5a52];
  const cloth = palette.map(color => makeMat(color, .82, { map: canvasMap, bumpMap: canvasMap, bumpScale: .055 }));
  const radiusAt = t => .65 + 15 * Math.pow(Math.sin(Math.PI * t), .53);
  for (let band = 0; band < 10; band++) {
    const positions = [], uvs = [], indices = [];
    const rows = 8, sides = 64;
    for (let row = 0; row <= rows; row++) {
      const t = (band + row / rows) / 10;
      const radius = radiusAt(t);
      for (let side = 0; side <= sides; side++) {
        const angle = side / sides * Math.PI * 2;
        positions.push(Math.cos(angle) * radius, Math.sin(angle) * radius * .94, (t * 2 - 1) * 43);
        uvs.push(t * 7, side / sides * 4);
        if (row < rows && side < sides) {
          const a = row * (sides + 1) + side, b = a + sides + 1;
          indices.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, cloth[band % 2]));
  }
  const metal = makeMat(0xbba05d, .3, { metalness: .55 });
  for (let band = 1; band < 10; band++) {
    const t = band / 10;
    const hoop = addMesh(group, new THREE.TorusGeometry(radiusAt(t) + .035, .14, 6, 72), metal, [0, 0, (t * 2 - 1) * 43]);
    hoop.scale.y = .94;
  }
  const seamMaterial = new THREE.LineBasicMaterial({ color: 0xb5a37b, transparent: true, opacity: .62 });
  for (let seam = 0; seam < 12; seam++) {
    const angle = seam / 12 * Math.PI * 2;
    const points = [];
    for (let i = 0; i <= 80; i++) {
      const t = i / 80, radius = radiusAt(t) + .05;
      points.push([Math.cos(angle) * radius, Math.sin(angle) * radius * .94, (t * 2 - 1) * 43]);
    }
    line(group, points, seamMaterial);
  }
  for (const end of [-1, 1]) {
    addMesh(group, new THREE.SphereGeometry(1.25, 16, 12), metal, [0, 0, end * 43]).scale.set(1, .94, 1.5);
    addMesh(group, new THREE.ConeGeometry(.65, 3, 12), metal, [0, 0, end * 45], [end * Math.PI / 2, 0, 0]);
  }
  return group;
}

function makePropeller(parent, position, radius, material, metal, vertical = false) {
  const mount = new THREE.Group();
  mount.position.set(...position);
  if (vertical) mount.rotation.x = -Math.PI / 2;
  parent.add(mount);
  const rotor = new THREE.Group();
  rotor.name = 'propeller';
  mount.add(rotor);
  for (let blade = 0; blade < 3; blade++) {
    const arm = new THREE.Group();
    arm.rotation.z = blade * Math.PI * 2 / 3;
    rotor.add(arm);
    addMesh(arm, new THREE.BoxGeometry(radius * .25, radius * .83, radius * .045), material,
      [0, radius * .55, 0], [0, .33, .13]);
  }
  addMesh(rotor, new THREE.SphereGeometry(radius * .19, 12, 8), metal).scale.set(1, 1, 1.4);
  return rotor;
}

function makeCrewGeometry(uniform) {
  const positions = [], normals = [], colors = [];
  function part(shape, color, x, y, z, tilt = 0) {
    const geometry = shape.index ? shape.toNonIndexed() : shape;
    geometry.rotateZ(tilt).translate(x, y, z);
    positions.push(...geometry.attributes.position.array);
    normals.push(...geometry.attributes.normal.array);
    const tint = new THREE.Color(color);
    for (let i = 0; i < geometry.attributes.position.count; i++) colors.push(tint.r, tint.g, tint.b);
    geometry.dispose();
    if (geometry !== shape) shape.dispose();
  }
  part(new THREE.CylinderGeometry(.43, .36, 1.02, 7), uniform, 0, 1.62, 0);
  part(new THREE.SphereGeometry(.29, 8, 6), 0xd3a878, 0, 2.34, -.02);
  part(new THREE.CylinderGeometry(.29, .44, .15, 3), 0x22232a, 0, 2.60, 0);
  for (const side of [-1, 1]) {
    part(new THREE.CylinderGeometry(.15, .12, .79, 6), uniform, side * .53, 1.58, -.03, side * .36);
    part(new THREE.SphereGeometry(.12, 6, 4), 0xd3a878, side * .67, 1.15, -.04);
    part(new THREE.CylinderGeometry(.16, .125, .86, 6), 0xc4b79c, side * .23, .66, 0, side * .11);
    part(new THREE.BoxGeometry(.32, .30, .48), 0x302720, side * .27, .16, -.10);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

function createAirship(team, textures) {
  const isPlayer = team === 'player';
  const group = new THREE.Group();
  group.name = `${team}-dirigible`;
  const wood = makeMat(isPlayer ? 0x795034 : 0x3b3030, .43, { map: textures.wood, bumpMap: textures.wood, bumpScale: .12 });
  const deckMat = makeMat(0xb89262, .82, { map: textures.wood });
  const brassMat = makeMat(0xc49a50, .32, { metalness: .48 });
  const darkMetal = makeMat(0x252c30, .46, { metalness: .4 });
  const rope = new THREE.LineBasicMaterial({ color: 0x65533d });
  const goldLine = new THREE.LineBasicMaterial({ color: 0xc9a55d });
  const glass = makeMat(0xffad35, .25, { emissive: 0xff8515, emissiveIntensity: 1.3 });
  const hull = addMesh(group, makeHullGeometry(), wood);
  const deckShape = new THREE.Shape();
  HULL_STATIONS.forEach(([z,w], index) => index ? deckShape.lineTo(w,z) : deckShape.moveTo(w,z));
  [...HULL_STATIONS].reverse().forEach(([z,w]) => deckShape.lineTo(-w,z));
  deckShape.closePath();
  const deckGeometry = new THREE.ShapeGeometry(deckShape);
  deckGeometry.rotateX(Math.PI / 2);
  const deck = addMesh(group, deckGeometry, deckMat, [0,1.35,0]);
  deck.material.side = THREE.DoubleSide;
  const envelope = createEnvelope(group, isPlayer, textures.canvas);

  for (const side of [-1,1]) {
    for (const y of [.55,-3.3,-6.7]) {
      const pts = HULL_STATIONS.map(([z,w,top]) => [side*w*(y < -5 ? .93 : 1.025), y + (top - 1.3)*.8, z]);
      line(group, pts, goldLine);
    }
    const rail = [];
    for (let z=-31;z<=32;z+=3) {
      const x=side*(hullWidth(z)-.3), y=3.1+(Math.max(0,z-17)/15);
      rail.push([x,y,z]);
      addMesh(group,new THREE.CylinderGeometry(.075,.075,1.65,5),brassMat,[x,y-.8,z]);
    }
    line(group,rail,goldLine);
    for (let gun=0;gun<12;gun++) {
      const z=-25+gun*4.5, x=side*(hullWidth(z)*1.015);
      addMesh(group,new THREE.BoxGeometry(.22,2.0,2.3),darkMetal,[x,-1.0,z]);
      for(const edge of [-1,1]) addMesh(group,new THREE.BoxGeometry(.3,.18,2.65),brassMat,[x,-1+edge*1.08,z]);
      addMesh(group,new THREE.CylinderGeometry(.35,.48,2.4,12),darkMetal,[x+side*.9,-.6,z],[0,0,Math.PI/2]);
      addMesh(group,new THREE.TorusGeometry(.36,.08,5,12),brassMat,[x+side*2.0,-.6,z],[0,Math.PI/2,0]);
    }
    for(const z of [-29,-16,0,17,30]) {
      const x=side*(hullWidth(z)-.3);
      line(group,[[x,3,z],[side*8,21,z],[side*11,24,z-4]],rope);
      line(group,[[x,3,z],[side*7,20,z+8]],rope);
    }
  }

  // A raised, windowed transom gives the ship the weight of an armed frigate.
  addMesh(group,new THREE.BoxGeometry(12.7,6.4,11.5),wood,[0,3.2,27]);
  addMesh(group,new THREE.BoxGeometry(14,.5,13),deckMat,[0,6.65,27]);
  for(const x of [-5,-2.5,0,2.5,5]) {
    addMesh(group,new THREE.BoxGeometry(1.75,2.5,.16),glass,[x,3.35,32.85]);
    for(const edge of [-1,1]) addMesh(group,new THREE.BoxGeometry(.13,2.8,.25),brassMat,[x+edge*.93,3.35,33]);
    addMesh(group,new THREE.BoxGeometry(2,.16,.25),brassMat,[x,4.7,33]);
    addMesh(group,new THREE.BoxGeometry(2,.16,.25),brassMat,[x,2,33]);
  }
  for(const side of [-1,1]) for(const z of [23,26,29]) {
    addMesh(group,new THREE.BoxGeometry(.16,2.5,1.65),glass,[side*6.43,3.3,z]);
    addMesh(group,new THREE.BoxGeometry(.23,2.8,.13),brassMat,[side*6.55,3.3,z-1]);
  }
  for(const y of [1.7,5.1,6.6]) addMesh(group,new THREE.BoxGeometry(13.7,.22,.28),brassMat,[0,y,33]);
  addMesh(group,new THREE.BoxGeometry(.65,7.5,2.8),wood,[0,-7.5,34]);

  for(const z of [-11,11]) {
    addMesh(group,new THREE.SphereGeometry(2.5,20,16),glass,[0,16,z]).scale.set(1,1.3,1);
    for(const y of [13,16,19]) {
      addMesh(group,new THREE.TorusGeometry(y===16?2.8:1.8,.15,6,24),brassMat,[0,y,z],[Math.PI/2,0,0]);
    }
    for(let i=0;i<6;i++) {
      const angle=i*Math.PI/3;
      const pts=[];
      for(let j=0;j<=16;j++) {
        const t=j/16, r=1.65+1.25*Math.sin(t*Math.PI);
        pts.push([Math.cos(angle)*r,13+t*6,z+Math.sin(angle)*r]);
      }
      line(group,pts,goldLine);
    }
    addMesh(group,new THREE.CylinderGeometry(1.7,2,.8,16),brassMat,[0,19.4,z]);
    addMesh(group,new THREE.CylinderGeometry(1.4,1,.75,16),brassMat,[0,12.6,z]);
    line(group,[[0,12.3,z],[0,2,z]],goldLine);
  }

  const propellerBlades=[];
  for(const side of [-1,1]) {
    const x=side*15;
    addMesh(group,new THREE.CylinderGeometry(2.05,2.25,7.5,24),makeMat(0xc68a57,.32,{metalness:.43}),[x,12,1],[Math.PI/2,0,0]);
    addMesh(group,new THREE.SphereGeometry(2.05,20,12),brassMat,[x,12,-2.8]).scale.z=.6;
    for(const z of [-2,3.8]) addMesh(group,new THREE.TorusGeometry(2.2,.16,6,24),brassMat,[x,12,z]);
    addMesh(group, new THREE.CylinderGeometry(.32, .39, 2.8, 10), darkMetal, [x, 12, 5.55], [Math.PI / 2, 0, 0]);
    line(group,[[side*7,4,-5],[x,12,-1],[side*10,24,0]],goldLine);
    line(group,[[side*7,4,8],[x,12,4]],goldLine);
    propellerBlades.push(makePropeller(group, [x, 12, 7.0], 4.55, wood, brassMat));
  }
  addMesh(group,new THREE.TorusGeometry(1.1,.12,6,20),brassMat,[0,8,23]);
  addMesh(group,new THREE.CylinderGeometry(.2,.3,2.2,8),brassMat,[0,7.3,23]);
  const uniform = makeCrewGeometry(isPlayer ? 0x286884 : 0xa34a4b);
  const crewMaterial = makeMat(0xffffff, .9, { vertexColors: true });
  const crew = [];
  for (const side of [-1, 1]) for (const z of [-20, -9, 3, 15, 27]) {
    const x = side * (z > 20 ? 4.9 : hullWidth(z) - 1.5);
    crew.push(addMesh(group, uniform, crewMaterial, [x, z > 20 ? 6.90 : 1.35, z], [0, side * -1.3, 0]));
  }
  crew.push(addMesh(group, uniform, crewMaterial, [.25, 6.9, 25.4]));
  const defenses = [-1, 1].map(side => {
    const base = new THREE.Group();
    base.position.set(side * DECK_GUN.x, 1.35, DECK_GUN.z);
    group.add(base);
    addMesh(base, new THREE.CylinderGeometry(1.16, 1.4, .48, 10), darkMetal, [0, .24, 0]);
    const gun = new THREE.Group();
    gun.position.set(0, DECK_GUN.y - 1.35, 0);
    base.add(gun);
    addMesh(gun, new THREE.CylinderGeometry(.42, .55, 1.7, 10), brassMat, [0, -.85, 0]);
    addMesh(gun, new THREE.BoxGeometry(1.32, .95, 1.5), brassMat);
    addMesh(gun, new THREE.BoxGeometry(1.75, 1.5, .22), darkMetal, [0, .25, -.38]);
    for (const x of [-.38, .38]) {
      addMesh(gun, new THREE.CylinderGeometry(.17, .22, 2.8, 8), darkMetal, [x, .48, -1.6], [Math.PI / 2, 0, 0]);
    }
    return { side, gun };
  });
  const flag=new THREE.Group();flag.position.set(0,7,30);group.add(flag);
  addMesh(flag,new THREE.CylinderGeometry(.09,.13,8,7),brassMat,[0,3,0]);
  const pennantGeom=new THREE.BufferGeometry();
  pennantGeom.setAttribute('position',new THREE.Float32BufferAttribute([0,6.65,0,5.5,5.5,0,8.2,3.8,0,0,4.8,0],3));
  pennantGeom.setIndex([0,1,3,1,2,3]);pennantGeom.computeVertexNormals();
  const flagMesh=new THREE.Mesh(pennantGeom,makeMat(isPlayer?0x318e91:0xa4494b,.8,{side:THREE.DoubleSide}));flag.add(flagMesh);
  const flagBase=pennantGeom.attributes.position.array.slice();
  return { group, crew, defenses, envelope, scars: [], smokeTimer: 0, animationBits: { propellerBlades, flag, flagMesh, flagBase, hull } };
}

function makeSideCone(side) {
  const sign = side === 'starboard' ? 1 : -1;
  const start = 9;
  const end = SHOT.range;
  const geometry = new THREE.CylinderGeometry(start, end, end - start, 28, 1, true);
  geometry.rotateZ(sign * Math.PI / 2);
  geometry.translate(sign * (start + end) / 2, 0, 0);
  const group = new THREE.Group();
  const fill = new THREE.MeshBasicMaterial({color: 0x74d4cd, transparent: true, side: THREE.DoubleSide, depthWrite: false});
  group.add(new THREE.Mesh(geometry, fill));
  const edges = new THREE.LineBasicMaterial({color: 0x9ce6dc, transparent: true, depthWrite: false});
  const center = new THREE.LineBasicMaterial({color: 0xffdf9e, transparent: true, depthWrite: false});
  for (const offset of [-1, 1]) {
    line(group, [[sign * start, 0, offset * start], [sign * end, 0, offset * end]], edges);
  }
  for (const range of [end * .42, end * .72, end]) {
    const rim = [];
    for (let i = 0; i <= 28; i++) {
      const a = i * Math.PI * 2 / 28;
      rim.push([sign * range, Math.sin(a) * range, Math.cos(a) * range]);
    }
    line(group, rim, edges);
  }
  line(group, [[sign * start, 0, 0], [sign * end, 0, 0]], center);
  return { group, fill, edges, center };
}

function createAircraft(unit) {
  const isPlayer = unit.team === 'player';
  const palette = colors[isPlayer ? 'teal' : 'claret'];
  const airplane = new THREE.Group();
  const linen = makeMat(0xc7b995, .8);
  const wingMat = makeMat(palette[2], .78, { side: THREE.DoubleSide });
  const aircraftBrass = makeMat(brass, .32, { metalness: .65 });
  const dark = makeMat(0x332b27, .45);
  if (unit.kind === 'gyrocopter') {
    addMesh(airplane, new THREE.CylinderGeometry(.4, .55, 4, 9), dark, [0, 0, 0], [Math.PI / 2, 0, 0]);
    addMesh(airplane, new THREE.SphereGeometry(.65, 10, 8), linen, [0, .15, -.1]);
    addMesh(airplane, new THREE.CylinderGeometry(.12, .16, 1.4, 8), aircraftBrass, [0, .72, 0]);
    makePropeller(airplane, [0, 1.52, 0], 4.25, linen, aircraftBrass, true).name = 'rotor';
    makePropeller(airplane, [0, 0, 2.32], 1.15, dark, aircraftBrass).name = 'propeller';
    addMesh(airplane, new THREE.BoxGeometry(.15, 1.5, 1.1), aircraftBrass, [0, .5, 3], [.2, 0, 0]);
  } else {
    addMesh(airplane, new THREE.CylinderGeometry(.35, .55, 6.6, 8), dark, [0, 0, 0], [Math.PI / 2, 0, 0]);
    addMesh(airplane, new THREE.BoxGeometry(13.2, .3, 3.8), wingMat, [0, .65, .4]);
    addMesh(airplane, new THREE.BoxGeometry(10.1, .28, 3.25), linen, [0, -1.45, .1]);
    addMesh(airplane, new THREE.BoxGeometry(6.2, .24, 2.6), linen, [0, 0, 3.6]);
    addMesh(airplane, new THREE.BoxGeometry(.25, 2.2, 4.8), linen, [0, 0, 3.1]);
    addMesh(airplane, new THREE.SphereGeometry(.52, 9, 7), makeMat(0x7c5438, .36), [0, .04, -.35]);
    for (const x of [-3.8, 3.8]) {
      line(airplane, [[x * .45, .65, -1.1], [x, -1.43, .4]], aircraftBrass);
      line(airplane, [[x * .5, .65, 1.7], [x, -1.43, 1.5]], aircraftBrass);
    }
    makePropeller(airplane, [0, 0, -3.75], 2.1, dark, aircraftBrass).name = 'propeller';
  }
  return airplane;
}

function makeMuzzleFlash() {
  const group = new THREE.Group();
  const flash = addMesh(group, new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({
    color: 0xffe8a2,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  }));
  flash.scale.set(1, .72, 1);
  const core = addMesh(group, new THREE.SphereGeometry(1, 8, 7), new THREE.MeshBasicMaterial({
    color: 0xffa735,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  }));
  core.scale.set(1.5, .48, .48);
  return { group, flash, core };
}

function makeSmokePuff() {
  const puff = new THREE.Group();
  const pieces = [];
  for (let i = 0; i < 4; i++) {
    const material = new THREE.MeshBasicMaterial({
      color: [0xe6e1d4, 0xd7d9d7, 0xece6da, 0xc9d0d1][i],
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const radius = .8 + i * .17;
    const mesh = addMesh(puff, new THREE.SphereGeometry(radius, 9, 7), material, [
      (i - 1.5) * .7, (i % 2) * .55, (1 - i) * .45,
    ]);
    mesh.scale.set(1.1, .82, 1);
    pieces.push(mesh);
  }
  return { puff, pieces };
}

function makeImpact() {
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({
    color: 0xffcb72,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  addMesh(group, new THREE.SphereGeometry(1, 10, 8), material, [0, 0, 0]);
  return { group, material };
}

export function createShips(scene) {
  const textures = { wood: surfaceTexture('wood'), canvas: surfaceTexture('canvas') };
  const fleet = {
    player: createAirship('player', textures),
    rival: createAirship('rival', textures),
  };
  scene.add(fleet.player.group, fleet.rival.group);

  const cones = {
    port: makeSideCone('port'),
    starboard: makeSideCone('starboard'),
  };
  fleet.player.group.add(cones.port.group, cones.starboard.group);

  const aircraft = new Map();
  const effects = [];
  const splinterGeometry = new THREE.BoxGeometry(.34, .22, 1.25);
  const splinterMaterial = makeMat(0x9c6335, .92);
  const scorchGeometry = new THREE.CircleGeometry(1, 9);
  const scorchMaterial = new THREE.MeshBasicMaterial({ color: 0x211711, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  const smokeCanvas = document.createElement('canvas');
  smokeCanvas.width = smokeCanvas.height = 64;
  const smokeContext = smokeCanvas.getContext('2d');
  const smokeGradient = smokeContext.createRadialGradient(32, 32, 1, 32, 32, 31);
  smokeGradient.addColorStop(0, 'rgba(255,255,255,1)');
  smokeGradient.addColorStop(.53, 'rgba(255,255,255,.57)');
  smokeGradient.addColorStop(1, 'rgba(255,255,255,0)');
  smokeContext.fillStyle = smokeGradient;
  smokeContext.fillRect(0, 0, 64, 64);
  const smokeTexture = new THREE.CanvasTexture(smokeCanvas);
  const clock = new THREE.Clock();
  let previousTime = 0;

  function removeEffect(effect) {
    if (effect.type === 'fragments') {
      scene.remove(effect.group);
      return;
    }
    if (effect.type === 'smoke' || effect.type === 'tracer' || effect.type === 'downed') {
      scene.remove(effect.model);
      effect.model.traverse(object => { object.geometry?.dispose(); object.material?.dispose(); });
      return;
    }
    const roots = effect.type === 'shot' ? [effect.smoke.puff, effect.flash.group] : [effect.impact.group];
    for (const root of roots) {
      scene.remove(root);
      root.traverse(object => { object.geometry?.dispose(); object.material?.dispose(); });
    }
  }

  function buildAircraft(aircraftState) {
    const wanted = new Set(aircraftState.units.map(unit => unit.id));
    for (const [id, model] of aircraft) {
      if (wanted.has(id)) continue;
      scene.remove(model);
      model.traverse(object => { object.geometry?.dispose(); object.material?.dispose(); });
      aircraft.delete(id);
    }
    for (const unit of aircraftState.units) {
      let model = aircraft.get(unit.id);
      if (!model) {
        model = createAircraft(unit);
        model.name = unit.id;
        aircraft.set(unit.id, model);
        scene.add(model);
      }
      model.userData.unit = unit;
    }
  }

  function spawnBroadside(event, wind) {
    const ship = fleet[event.actor];
    if (!ship) return;
    const sequence = Math.min(12, Math.max(1, event.guns || 12));
    const side = event.side === 'port' ? -1 : 1;
    const angle = THREE.MathUtils.degToRad(event.heading);
    const rotation = ship.group.quaternion.clone();
    const start = new THREE.Vector3(event.x, event.y, event.z);
    for (let i = 0; i < sequence; i++) {
      const z = -23 + i * (47 / Math.max(1, sequence - 1));
      const local = new THREE.Vector3(side * (hullWidth(z) + 2), -.6, z).applyQuaternion(rotation).add(start);
      const puff = makeSmokePuff();
      const flash = makeMuzzleFlash();
      scene.add(puff.puff, flash.group);
      const velocity = new THREE.Vector3(wind?.vx || 0, wind?.vy || 0, wind?.vz || 0);
      puff.puff.position.copy(local);
      flash.group.position.copy(local);
      flash.group.position.addScaledVector(new THREE.Vector3(side, .08, 0).applyQuaternion(rotation), 1.3);
      flash.group.quaternion.copy(rotation);
      effects.push({
        type: 'shot', age: -i * SHOT.stagger, lifetime: 4.5, smoke: puff, flash, position: local,
        velocity: velocity.multiplyScalar(.56).add(new THREE.Vector3(side * Math.cos(angle) * 4.2, .8, side * Math.sin(angle) * 4.2)),
        rotation: rotation.clone(),
      });
    }
  }

  function spawnImpact(event, state) {
    const ship = fleet[event.actor];
    if (!ship?.group.visible) return;
    const { group: model, crew } = ship;
    const hitOrigin = new THREE.Vector3(event.x, event.y, event.z);
    const source = new THREE.Vector3(event.sourceX - event.x, 0, event.sourceZ - event.z)
      .applyQuaternion(model.quaternion.clone().invert());
    const side = source.x < 0 ? -1 : 1;
    const z = THREE.MathUtils.clamp((Number.isFinite(source.z) ? source.z * .07 : 0)
      + Math.sin(event.x * .07 + event.z * .021) * 13, -24, 26);
    const deck = z > 21 ? 6.9 : 1.35;
    const hitPoint = new THREE.Vector3(side * hullWidth(z), deck, z).applyQuaternion(model.quaternion).add(hitOrigin);
    const impact = makeImpact();
    impact.group.position.copy(hitPoint);
    scene.add(impact.group);
    effects.push({ type: 'impact', age: 0, lifetime: .65, impact });
    if (event.cause !== 'aircraft' || ship.scars.length < 4) {
      const scar = ship.scars.length === 10 ? ship.scars.shift() : addMesh(model, scorchGeometry, scorchMaterial);
      scar.position.set(side * (hullWidth(z) - .04), -1.25 + Math.sin(state.time * 2) * 1.6, z);
      scar.rotation.y = side * Math.PI / 2;
      scar.scale.set(event.hits ? 1.2 + Math.min(event.hits, 6) * .42 : 1.2, event.hits ? 2.05 : 1.0, 1);
      ship.scars.push(scar);
    }

    const group = new THREE.Group();
    group.name = 'impact debris';
    scene.add(group);
    const fragments = [];
    const shipVelocity = state[event.actor];
    function eject(mesh, index, force) {
      group.add(mesh);
      const splay = Math.sin(index * 2.4 + event.x * .013);
      mesh.quaternion.premultiply(model.quaternion);
      const velocity = new THREE.Vector3(side * force * (1.1 + splay * .32), 4 + (index % 5) * 2.7, splay * force * .75);
      velocity.applyQuaternion(model.quaternion).add(new THREE.Vector3(shipVelocity.vx, shipVelocity.vy, shipVelocity.vz));
      fragments.push({ mesh, velocity, spin: splay * 3.4 + .6 });
    }
    for (let index = 0; index < (event.hits ? 10 : 4); index++) {
      const chip = new THREE.Mesh(splinterGeometry, splinterMaterial);
      chip.position.copy(hitPoint);
      chip.rotation.set(index * 1.7, index * .9, index * .52);
      chip.scale.setScalar(.65 + (index % 4) * .32);
      eject(chip, index, 10.5);
    }
    if (event.hits) {
      const exposed = crew.filter(member => member.visible && member.position.x * side > 0)
        .sort((a, b) => Math.abs(a.position.z - z) - Math.abs(b.position.z - z));
      for (const [index, member] of exposed.slice(0, event.hits >= 6 ? 2 : 1).entries()) {
        const falling = member.clone();
        falling.name = 'falling crew';
        falling.position.applyQuaternion(model.quaternion).add(hitOrigin);
        eject(falling, index + 2, 10);
        member.visible = false;
      }
    }
    effects.push({ type: 'fragments', age: 0, lifetime: 4.1, group, fragments });
  }

  function spawnAircraftFire(event) {
    const impact = makeImpact();
    impact.group.scale.setScalar(.5);
    impact.group.position.set(event.x, event.y, event.z);
    scene.add(impact.group);
    effects.push({ type: 'impact', age: 0, lifetime: .46, impact });
  }

  function smokeAt(point, wind, strength, color = 0x352e32) {
    const model = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTexture, color, opacity: 0, depthWrite: false }));
    model.position.copy(point);
    model.scale.setScalar(strength);
    scene.add(model);
    const velocity = new THREE.Vector3(wind?.vx * .5 || 0, 4.5, wind?.vz * .5 || 0);
    effects.push({ type: 'smoke', model, velocity, strength, age: 0, lifetime: 3.5 });
  }

  function spawnWreckBurst(event, wind) {
    const point = new THREE.Vector3(event.x, event.y, event.z);
    const cookoff = event.type === 'cookoff';
    const strength = cookoff ? 50 : event.type === 'crash' ? 40 : 12;
    const impact = makeImpact();
    impact.group.position.copy(point);
    if (event.type === 'crash') impact.material.color.setHex(0xa39882);
    if (cookoff) {
      impact.material.color.setHex(0xff8533);
      impact.material.toneMapped = false;
      const core = makeImpact();
      core.group.position.copy(point);
      core.material.color.setHex(0xffedd5);
      core.material.toneMapped = false;
      scene.add(core.group);
      effects.push({ type: 'impact', age: 0, lifetime: .34, impact: core, strength: 23, flash: true });
    }
    scene.add(impact.group);
    effects.push({ type: 'impact', age: 0, lifetime: cookoff ? 1.2 : .7, impact, strength, flash: cookoff, opacity: event.type === 'crash' ? .34 : .96 });
    const group = new THREE.Group();
    const fragments = [];
    const count = event.type === 'defense-disabled' ? 7 : 19;
    for (let i = 0; i < count; i++) {
      const angle = i * 2.4;
      const radius = strength * (.19 + (i % 4) * .08);
      const mesh = new THREE.Mesh(splinterGeometry, splinterMaterial);
      mesh.position.copy(point);
      mesh.scale.setScalar(strength * .08 + i % 3);
      group.add(mesh);
      fragments.push({ mesh, velocity: new THREE.Vector3(Math.cos(angle) * radius, 5 + i % 7 * 2.7, Math.sin(angle) * radius), spin: 2 + i % 3 });
      if (i % 3 === 0) smokeAt(point.clone().addScaledVector(fragments[i].velocity, .3), wind, strength * .48);
    }
    scene.add(group);
    effects.push({ type: 'fragments', group, fragments, age: 0, lifetime: 4.1 });
  }

  function spawnDeckTracer(event) {
    const start = new THREE.Vector3(event.x, event.y, event.z);
    const end = new THREE.Vector3(event.targetX, event.targetY, event.targetZ);
    const model = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([start, start.clone()]),
      new THREE.LineBasicMaterial({ color: 0xffd380, transparent: true, depthWrite: false, toneMapped: false }));
    scene.add(model);
    effects.push({ type: 'tracer', model, start, end, age: 0, lifetime: .28 });
  }

  function updateEffects(events, state, dt) {
    for (const event of events || []) {
      if (event.type === 'broadside') spawnBroadside(event, state.wind);
      else if (event.type === 'impact') spawnImpact(event, state);
      else if (event.type === 'aircraft-fire') spawnAircraftFire(event);
      else if (event.type === 'deck-fire' && (event.actor === 'player' || state.rivalVisible)) spawnDeckTracer(event);
      else if (event.type === 'cookoff' || event.type === 'crash' || event.type === 'defense-disabled' && (event.actor === 'player' || state.rivalVisible)) spawnWreckBurst(event, state.wind);
      else if (event.type === 'aircraft-down' && (event.team === 'player' || state.rivalVisible)) {
        const model = createAircraft(event);
        model.position.set(event.x, event.y, event.z);
        model.rotation.y = -THREE.MathUtils.degToRad(event.heading);
        scene.add(model);
        spawnAircraftFire(event);
        effects.push({ type: 'downed', model, age: 0, lifetime: 3.3 });
      }
    }
    for (let i = effects.length - 1; i >= 0; i--) {
      const effect = effects[i];
      effect.age += dt;
      if (effect.age >= effect.lifetime) {
        removeEffect(effect);
        effects.splice(i, 1);
        continue;
      }
      if (effect.age < 0) {
        if (effect.type === 'shot') {
          effect.flash.flash.material.opacity = 0;
          effect.flash.core.material.opacity = 0;
        }
        continue;
      }
      if (effect.type === 'shot') {
        const t = effect.age;
        effect.position.addScaledVector(effect.velocity, dt);
        effect.smoke.puff.position.copy(effect.position);
        effect.smoke.puff.scale.setScalar(.8 + t * .95);
        for (let j = 0; j < effect.smoke.pieces.length; j++) {
          const piece = effect.smoke.pieces[j];
          piece.material.opacity = Math.max(0, .48 * (1 - t / effect.lifetime));
          piece.position.x = (j - 1.5) * (.7 + t * .45);
          piece.position.y = (j % 2) * (.55 + t * .24) + Math.sin(t * 2 + j) * .12;
          piece.position.z = (1 - j) * (.45 + t * .35);
          piece.rotation.z += dt * (j % 2 ? .35 : -.28);
        }
        const flashLife = Math.max(0, 1 - t / .23);
        effect.flash.flash.material.opacity = .88 * flashLife;
        effect.flash.core.material.opacity = flashLife;
        effect.flash.group.scale.setScalar(2.4 - flashLife * .55);
      } else if (effect.type === 'fragments') {
        for (const { mesh, velocity, spin } of effect.fragments) {
          velocity.y -= 20 * dt;
          mesh.position.addScaledVector(velocity, dt);
          mesh.rotateX(spin * dt);
          mesh.rotateZ((spin + .85) * dt);
        }
      } else if (effect.type === 'smoke') {
        const t = effect.age / effect.lifetime;
        effect.model.position.addScaledVector(effect.velocity, dt);
        effect.model.scale.setScalar(effect.strength * (1 + t * 2.2));
        effect.model.material.opacity = .84 * Math.min(1, t * 10) * (1 - t);
      } else if (effect.type === 'tracer') {
        const t = effect.age / effect.lifetime;
        const positions = effect.model.geometry.attributes.position;
        const tail = effect.start.clone().lerp(effect.end, Math.max(0, t - .27));
        const tip = effect.start.clone().lerp(effect.end, Math.min(1, t + .27));
        positions.setXYZ(0, tail.x, tail.y, tail.z);
        positions.setXYZ(1, tip.x, tip.y, tip.z);
        positions.needsUpdate = true;
        effect.model.frustumCulled = false;
        effect.model.material.opacity = 1 - t;
      } else if (effect.type === 'downed') {
        effect.model.translateZ(-dt * 23);
        effect.model.position.y -= dt * (13 + effect.age * 16);
        effect.model.rotateZ(dt * 1.5);
        effect.model.rotateX(-dt * .45);
      } else {
        const t = effect.age / effect.lifetime;
        effect.impact.material.opacity = (effect.flash ? (1 - t) ** 2 : Math.sin(t * Math.PI)) * (effect.opacity ?? .88);
        effect.impact.group.scale.setScalar(.45 + (effect.strength ?? 4.5) * (effect.flash ? .27 + .73 * Math.sqrt(t) : Math.sqrt(t)));
      }
    }
  }

  function setShipVisual(model, animationBits, data, wind, dt, time) {
    if (!data) return;
    model.visible = true;
    model.position.set(data.x, data.y, data.z);
    model.rotation.order = 'YXZ';
    model.rotation.y = -THREE.MathUtils.degToRad(data.heading || 0);
    model.rotation.x = data.pitch || 0;
    model.rotation.z = data.roll || 0;
    const speed = Math.hypot(data.vx || 0, data.vz || 0);
    const propSpeed = { fast: 22, normal: 16, slow: 9, drift: 1.8, reverse: -11 }[data.engine ?? 'normal'];
    for (let i = 0; i < animationBits.propellerBlades.length; i++) {
      animationBits.propellerBlades[i].rotation.z += dt * propSpeed * (i === 0 ? 1 : -1);
    }
    const pennant = animationBits.flagMesh.geometry.attributes.position;
    const strength = Math.min(1.5, (wind?.speed || speed) / 15);
    const phase = time * 4.2 + data.z * .02 + data.x * .017;
    for (let i = 0; i < 4; i++) {
      const t = i / 3;
      pennant.setXYZ(
        i,
        animationBits.flagBase[i * 3] + (t * t) * (strength * 1.4 + Math.sin(phase - t * 3.8) * .72),
        animationBits.flagBase[i * 3 + 1] + Math.sin(phase - t * 3.8) * t * .24,
        animationBits.flagBase[i * 3 + 2],
      );
    }
    pennant.needsUpdate = true;
    animationBits.flagMesh.geometry.computeVertexNormals();
  }

  function showDamage(ship, data, wind, time, dt, loss) {
    const model = ship.group;
    for (const [index, mount] of ship.defenses.entries()) {
      const gun = data.defenses[index];
      mount.gun.visible = gun.hp > 0;
      if (gun.aim && gun.hp > 0) {
        const aim = new THREE.Vector3(gun.aim.x - data.x, gun.aim.y - data.y, gun.aim.z - data.z)
          .applyQuaternion(model.quaternion.clone().invert());
        aim.sub(mount.gun.parent.position).sub(mount.gun.position);
        mount.gun.rotation.order = 'YXZ';
        mount.gun.rotation.y = Math.atan2(-aim.x, -aim.z);
        mount.gun.rotation.x = Math.atan2(aim.y, Math.hypot(aim.x, aim.z));
      } else mount.gun.rotation.set(.12, mount.side * -Math.PI / 2, 0);
    }
    ship.envelope.scale.y = loss?.cookedOff ? .49 : loss ? .79 : 1;
    if (!model.visible || data.hp > 71 && !loss) return;
    ship.smokeTimer -= dt;
    if (ship.smokeTimer > 0) return;
    ship.smokeTimer = loss ? .13 : data.hp < 35 ? .26 : .43;
    const point = new THREE.Vector3(Math.sin(time * 5) * 5, 8, Math.cos(time * 2.4) * 18).applyQuaternion(model.quaternion).add(model.position);
    smokeAt(point, wind, loss ? 12 : 7);
  }

  return {
    update(state, events = [], dt = clock.getDelta(), camera) {
      const safeDt = Math.min(dt || 0, .1);
      const time = state.time || 0;
      if (time < previousTime) {
        effects.forEach(removeEffect);
        effects.length = 0;
        for (const ship of Object.values(fleet)) {
          for (const member of ship.crew) member.visible = true;
          for (const scar of ship.scars) ship.group.remove(scar);
          ship.scars.length = 0;
          ship.smokeTimer = 0;
        }
      }
      previousTime = time;
      setShipVisual(fleet.player.group, fleet.player.animationBits, state.player, state.wind, safeDt, time);
      if (state.rivalVisible) setShipVisual(fleet.rival.group, fleet.rival.animationBits, state.rival, state.wind, safeDt, time + 1.8);
      else fleet.rival.group.visible = false;
      for (const actor of ['player', 'rival']) showDamage(fleet[actor], state[actor], state.wind, time, safeDt, state.loss?.actor === actor ? state.loss : null);

      const spread = state.shot.spread;
      for (const [side, cone] of Object.entries(cones)) {
        cone.group.visible = Boolean(spread) && !state.loss;
        if (!spread) continue;
        const facing = state.shot.side === side;
        cone.group.scale.set(1, Math.tan(THREE.MathUtils.degToRad(spread.elevation * SHOT.spreadSigma)),
          Math.tan(THREE.MathUtils.degToRad(spread.azimuth * SHOT.spreadSigma)));
        cone.fill.opacity = facing ? .085 : .025;
        cone.edges.opacity = facing ? .40 : .13;
        cone.center.opacity = facing ? .73 : .22;
      }

      buildAircraft(state.aircraft || { units: [] });
      for (const model of aircraft.values()) {
        const unit = model.userData.unit;
        model.visible = unit.team === 'player' || state.rivalVisible;
        model.position.set(unit.x, unit.y, unit.z);
        model.rotation.y = -THREE.MathUtils.degToRad(unit.heading || 0);
        const rotor = model.getObjectByName('rotor');
        if (rotor) rotor.rotation.z += safeDt * 15;
        const body = model.getObjectByName('propeller');
        if (body) body.rotation.z += safeDt * 16;
      }
      updateEffects(events, state, safeDt);
    },
  };
}
