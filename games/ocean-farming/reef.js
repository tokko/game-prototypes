import { plantingSand } from './workshop.js';
import { settle } from './workshop-view.js';
import * as THREE from 'three';
import { cay, ground, kelpStands, kelpTiming, leviathanAt, encounter, offshore, places, swimFloor, trenchGiant } from './rules.js';
import { createAbyssal } from './abyssal.js';
import { createHabitat, createSkiffs } from './habitat.js';
import { createSightTracking } from './survey.js';
import { createJellies, createSwordfish } from './pelagics.js';
import { createBaitBalls, createWildlife } from './wildlife.js';
import { underwaterHaze, waterScattering } from './world.js';

const TAU = Math.PI * 2;
const v = (x, y, z) => new THREE.Vector3(x, y, z);

function randomSource() {
  let state = 0x503be4c1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

class Surface {
  positions = [];
  colors = [];
  indices = [];

  vertex(x, y, z, tint, shade = 1) {
    const index = this.positions.length / 3;
    this.positions.push(x, y, z);
    this.colors.push(tint.r * shade, tint.g * shade, tint.b * shade);
    return index;
  }

  mesh() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    return geometry;
  }
}

const coralLedge = { x: -3.27, z: -10.36, width: 4.12 };

function belowCoralLedge({ x, z }) {
  return ((x - coralLedge.x) / 2.12) ** 2 + ((z - coralLedge.z) / 1.96) ** 2 < 1;
}

function createRocks(root, random) {
  const reefStone = new THREE.TextureLoader().load(new URL('./assets/rock-albedo.webp', import.meta.url).href);
  reefStone.wrapS = reefStone.wrapT = THREE.RepeatWrapping;
  reefStone.colorSpace = THREE.SRGBColorSpace;
  const geometry = new THREE.IcosahedronGeometry(1, 3);
  const positions = geometry.attributes.position;
  const normals = geometry.attributes.normal;
  const colors = [];
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const a = 4 * x + 2.7 * z;
    const b = 3 * y - 2 * z;
    const c = 7 * y + 3 * x - 3 * z;
    const radius = 1 + .19 * Math.sin(a) * Math.sin(b) + .12 * Math.sin(c);
    const gradient = v(4, 0, 2.7).multiplyScalar(0.105 * Math.cos(a) * Math.sin(b))
      .addScaledVector(v(0, 3, -2), 0.105 * Math.sin(a) * Math.cos(b))
      .addScaledVector(v(3, 7, -3), 0.065 * Math.cos(c));
    const radial = v(x, y, z);
    gradient.addScaledVector(radial, -gradient.dot(radial));
    const normal = radial.addScaledVector(gradient, -1.32 / radius).normalize();
    const shade = 0.78 + y * 0.20 + (radius - 1) * 0.48;
    const brokenLip = .13*Math.sin(x*9.+z*2.7)*Math.sin(z*7.1-x*3.2);
    positions.setXYZ(i, x * radius, y * radius + brokenLip + .07 * Math.tanh(y*8.) * Math.sin(x*11.+z*8.), z * radius);
    normals.setXYZ(i, normal.x, normal.y, normal.z);
    colors.push(shade, shade, shade);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
  material.userData.seabed = true;
  material.onBeforeCompile = shader => {
    shader.uniforms.reefStone = { value: reefStone };
    shader.vertexShader = 'varying vec3 stonePoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n stonePoint = (instanceMatrix * vec4(position, 1.)).xyz;',
    );
    shader.fragmentShader = 'uniform sampler2D reefStone; varying vec3 stonePoint;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float seams = sin(stonePoint.y * 17. + 1.7 * sin(stonePoint.x * 2.8 + stonePoint.z * 3.1));
      float grains = sin(stonePoint.x * 39. + stonePoint.z * 27.) * sin(stonePoint.y * 51. - stonePoint.z * 33.);
      float growth = sin(stonePoint.x * 6. + stonePoint.z * 3.7) * cos(stonePoint.y * 8. + stonePoint.z * 6.1);
      float crack = pow(.5+.5*seams,13.);
      vec2 stoneUV = vec2(stonePoint.x+stonePoint.z*.63, stonePoint.z*.81+stonePoint.y*.52);
      vec3 mineral = texture2D(reefStone,stoneUV*.82).rgb;
      float patina = smoothstep(-.40,.63,growth+.23*seams);
      diffuseColor.rgb *= (.91 - .34*crack + .15*seams + .095*grains)
        * mix(vec3(.52,.67,.67), vec3(1.35,1.23,.84), patina) * mix(vec3(.51),mineral*2.15,.88);
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      vec3 grad = dFdx(vViewPosition) * dFdy(seams + .3*grains) - dFdy(vViewPosition) * dFdx(seams + .3*grains);
      normal = normalize(normal + grad*.56);
    `);
  };
  const scattered = 154;
  const shelfCount = 22;
  const rocks = new THREE.InstancedMesh(geometry, material, scattered + shelfCount);
  const anchors = [];
  const overlap = [];
  const object = new THREE.Object3D();
  const palette = [0x768c77, 0x657a74, 0x84998b, 0x797e68, 0x536e61, 0x465b56];
  for (let i = 0; i < scattered; i++) {
    const bank = i % 2 ? 1 : -1;
    const depth = 4.1 + 34 * random();
    const inner = 3.8 + depth * 0.10;
    const x = bank * (inner + Math.pow(random(), 1.55) * 13 + 1.3 * Math.sin(depth * 0.42));
    const z = -depth;
    let radius = (0.25 + 2.9 * Math.pow(random(), 2.1)) * (0.75 + depth / 44);
    const castShelf = depth < 6.6 && Math.abs(x - places.fish.x) < 2.5 + radius;
    const oysterClearance = Math.hypot(x-places.oysterRack.x,z-places.oysterRack.z) < 1.65 + radius;
    // Wide, flat rocks on the sloping approach overhang the diver's swim path.
    if (oysterClearance && z > places.oysterRack.z) radius = Math.min(radius, .46);
    const dulseClearance=Math.hypot(x-places.dulseBed.x,z-places.dulseBed.z)<1.76+radius;
    const potClearance = Math.hypot(x-places.crabPot.x,z-places.crabPot.z) < .75 + radius;
    const shallows = depth < 10.6 && Math.abs(x - places.bed.x) < 2.4 + radius;
    const garden=plantingSand(x,z,1.3+radius);
    const height = radius * (0.4 + 0.45 * random()) *
      (oysterClearance || potClearance || dulseClearance ? .075 : shallows ? .20 : castShelf ? .23 : 1);
    const y = ground(x, z) + height * 0.27;
    object.position.set(x, y, z);
    const rockTilt = castShelf || shallows || oysterClearance ? 0.15 : 1;
    object.rotation.set(random() * 0.7 * rockTilt, random() * TAU, random() * 0.9 * rockTilt);
    object.scale.set(radius, height, radius * (0.65 + random() * 0.52));
    if (garden) object.scale.setScalar(0);
    object.updateMatrix();
    rocks.setMatrixAt(i, object.matrix);
    if (belowCoralLedge(object.position)) overlap.push(i);
    rocks.setColorAt(i, new THREE.Color(palette[Math.floor(random() * palette.length)]));
    if (!garden && depth < 28) anchors.push({ x, y: y + height * 0.64, z, radius, shallows: shallows || oysterClearance });
  }
  for (let i = 0; i < shelfCount; i++) {
    const tier = i % 3;
    const along = Math.floor(i / 3);
    const z = -8.7 - along*1.66 - tier*.39;
    const x = -3.2 - along*.29 - tier*.67 + (random()-.5)*.51;
    const y = ground(x,z) + .24 + (2-tier)*.27;
    const radius = 1.03 + random()*.83;
    object.position.set(x,y,z);
    object.rotation.set(.16 + (random()-.5)*.46, -.44 + random()*.98, .13);
    object.scale.set(radius, .36 + random()*.54, .69 + random()*.73);
    object.updateMatrix();
    rocks.setMatrixAt(scattered+i, object.matrix);
    if (belowCoralLedge(object.position)) overlap.push(scattered + i);
    rocks.setColorAt(scattered+i, new THREE.Color(palette[i % palette.length]));
    if (tier === 0) anchors.push({ x, y: y+.39, z, radius: .94, fan: true });
  }
  root.add(rocks);
  return { anchors, hideLedgeRocks() {
    const collapsed = new THREE.Matrix4().makeScale(0,0,0);
    for (const index of overlap) rocks.setMatrixAt(index, collapsed);
    rocks.instanceMatrix.needsUpdate = true;
  } };
}

function createDropOff(root) {
  const ledges = new Surface();
  const coralBases = [];
  const slate = new THREE.Color(0x465b56);
  const algae = new THREE.Color(0x8c9461);
  const sandstone = new THREE.Color(0x7d8170);
  const plateTints = [new THREE.Color(0xc78272), new THREE.Color(0xc29d7d), new THREE.Color(0xad7c91)];
  const shelves = [
    [-4.3, -11.4, 2.1, 1.05, 0.92], [-4.55, -14.1, 2.5, 1.55, 1.21],
    [-5.0, -16.9, 2.65, 1.47, 1.56], [-5.45, -19.8, 2.68, 1.7, 1.74],
    [-6.6, -22.9, 2.82, 1.62, 1.8], [-7.4, -26.0, 3.0, 1.8, 1.65],
    [-8.7, -29.4, 2.9, 1.7, 1.26], [-9.7, -32.9, 2.6, 1.5, 1.11],
    [6.9, -18.4, 2.16, 1.78, 1.2], [7.6, -22.5, 2.18, 1.58, 1.28],
    [8.4, -26.6, 2.28, 1.58, 1.1],
    [-3.1, -15.75, 1.22, 1.95, 1.67], [-2.9, -18.9, 1.36, 1.54, 2.03],
    [-4.6, -23.8, 2.31, 1.73, 2.76], [3.9, -17.8, 1.35, 1.63, 1.54],
    [4.1, -21.4, 1.43, 2.14, 1.86], [2.77, -25.3, 1.62, 1.51, 2.12],
    [-10.2, -36.1, 4.2, 3.4, 11.5], [-6.4, -38.5, 3.6, 3.1, 10.4],
    [-4.2, -42.1, 3.0, 3.4, 7.7], [-8.9, -46.6, 4.5, 4.3, 10.0],
    [6.8, -37.5, 3.5, 3.8, 9.5], [10.6, -41.0, 4.1, 4.1, 11.9],
    [8.6, -46.0, 4.0, 3.6, 9.5], [3.6, -47.2, 2.7, 3.5, 7.8],
  ];
  const rings = [
    [-0.32, 0.69, slate, 0.76], [0.02, 0.92, slate, 0.94], [0.25, 1.0, slate, 1.02],
    [0.33, 1.03, sandstone, 1.12], [0.45, 0.92, slate, 0.88], [0.58, 0.97, slate, 0.76],
    [0.67, 1.02, sandstone, 0.99], [0.84, 0.92, slate, 0.84], [0.92, 0.95, sandstone, 1.04],
    [1.01, 0.82, algae, 0.98], [1.13, 0.58, algae, 1.0], [1.16, 0.25, sandstone, 1.12],
  ];
  const corners = 13;
  for (const [x, z, width, length, height] of shelves) {
    // Seat the tall outer ledges at the foot of the slope. Their centres can
    // sit on the headland shelf, lifting the whole cliff through the surface.
    const seaFloor = z < -34 ? Math.min(ground(x, z), ground(x - Math.sign(x)*width, z)) : ground(x, z);
    const base = ledges.positions.length / 3;
    for (const [level, radius, tint, shade] of rings) {
      for (let edge = 0; edge < corners; edge++) {
        const angle = TAU * edge / corners;
        const shift = Math.sin(angle * 3 + z) * 0.13 + Math.cos(angle * 5 + x) * 0.08;
        const lip = radius * (1 + shift);
        const px = x + Math.cos(angle) * width * lip - Math.sin(angle) * length * 0.24 * radius;
        const pz = z + Math.sin(angle) * length * lip + Math.cos(angle) * width * 0.24 * radius;
        const brokenLayer = (0.25 * shift + 0.08 * Math.cos(px * 2.5)) * (0.4 + radius * 0.6);
        const py = seaFloor + (level + brokenLayer) * height - (px - x) * 0.10;
        ledges.vertex(px, py, pz, tint, shade * (.91 + .19 * Math.cos(angle * 2 + z)));
      }
    }
    for (let ring = 0; ring < rings.length - 1; ring++) {
      for (let edge = 0; edge < corners; edge++) {
        const a = base + ring * corners + edge;
        const b = base + ring * corners + (edge + 1) % corners;
        ledges.indices.push(a, a + corners, b, b, a + corners, b + corners);
      }
    }
    const top = ledges.vertex(x, seaFloor + 1.17 * height, z, sandstone);
    for (let edge = 0; edge < corners; edge++) {
      ledges.indices.push(top, top - corners + (edge + 1) % corners, top - corners + edge);
    }
    if (z < -34) continue;
    const face = x + (x < 0 ? 1 : -1) * width * 0.34;
    coralBases.push({ x: face, y: seaFloor + height * 1.03, z, radius: 1.19, fan: true });
    for (let tier = 0; tier < 4; tier++) {
      const tint = plateTints[(tier + Math.round(-z)) % plateTints.length];
      const tipX = face + 0.15 * Math.cos(tier * 1.7);
      const tipZ = z + 0.46 * Math.sin(tier * 1.9);
      const tipY = seaFloor + height * 1.10 + tier * 0.19;
      const plateRadius = .66 - tier * .092;
      const center = ledges.vertex(tipX, tipY, tipZ, tint, .78);
      for (let edge = 0; edge < corners; edge++) {
        const angle = TAU * edge / corners;
        const ruffle = .91 + .14 * Math.cos(angle * 4 + tier) + .11 * Math.sin(angle * 2 + z);
        const plateX = Math.cos(angle) * plateRadius * ruffle;
        const plateZ = Math.sin(angle) * plateRadius * .78 * ruffle;
        ledges.vertex(tipX + plateX, tipY + .15 - plateX * .16, tipZ + plateZ,
          tint, 1.12 + .14 * Math.cos(angle * 8 + tier));
      }
      for (let edge = 0; edge < corners; edge++) {
        ledges.indices.push(center, center + 1 + (edge + 1) % corners, center + 1 + edge);
      }
    }
  }
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97 });
  material.userData.seabed = true;
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 ledgePoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n ledgePoint = position;',
    );
    shader.fragmentShader = 'varying vec3 ledgePoint;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 stone = ledgePoint;
      float layer = sin(stone.y*23. + stone.x*1.6 + sin(stone.z*1.4)*1.5);
      float broken = sin(stone.x*15.1 + stone.z*12.3)*sin(stone.y*22.2 + stone.z*10.4);
      float speckles = sin(stone.x*81.3 + stone.z*103.7)*cos(stone.y*114.5 - stone.z*88.9);
      diffuseColor.rgb *= .90 + .10*layer + .11*broken + .04*speckles;
    `);
  };
  root.add(new THREE.Mesh(ledges.mesh(), material));
  return coralBases;
}

function taperedStem(surface, a, b, width, endWidth, tint) {
  const axis = b.clone().sub(a).normalize();
  const normal = axis.clone().cross(Math.abs(axis.y) > 0.84 ? v(1, 0, 0) : v(0, 1, 0)).normalize();
  const side = axis.clone().cross(normal);
  const base = surface.positions.length / 3;
  const sides = 6;
  for (let end = 0; end < 2; end++) {
    const origin = end ? b : a;
    const radius = end ? endWidth : width;
    for (let i = 0; i < sides; i++) {
      const angle = TAU * i / sides;
      const vertex = origin.clone().addScaledVector(normal, radius * Math.cos(angle))
        .addScaledVector(side, radius * Math.sin(angle));
      surface.vertex(vertex.x, vertex.y, vertex.z, tint, (end ? 1.24 : 0.83) + 0.12 * Math.cos(angle));
    }
  }
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    surface.indices.push(base + i, base + j, base + i + sides, base + j, base + j + sides, base + i + sides);
  }
}

function createCoral(root, anchors, random) {
  const coral = new Surface();
  const corals = [0xc87862, 0xc38f69, 0x826b9f, 0xc58ca3, 0xcaa776, 0xb47888];
  const shoulder = [
    [-3.6, -12.8], [-4.3, -14.3], [-5.0, -16.3], [-5.7, -18.4],
    [3.4, -13.6], [4.1, -15.1], [4.9, -17.5], [5.4, -20.0],
  ].map(([x, z]) => ({ x, y: ground(x, z) + 0.10, z, radius: 1.2, fan: true }));
  const fanRandom = randomSource();
  for (const anchor of [...anchors, ...shoulder]) {
    const next = anchor.fan ? fanRandom : random;
    if (!anchor.fan && next() > 0.59) continue;
    const colonies = anchor.fan ? 2 : 1 + Math.floor(next() * 3);
    const tint = new THREE.Color(corals[Math.floor(next() * corals.length)]);
    for (let clump = 0; clump < colonies; clump++) {
      const height = (0.18 + Math.min(anchor.radius, 1.9) * (0.22 + next() * 0.28)) * (anchor.fan ? 1.68 : 1);
      const a = v(anchor.x + (next() - 0.5) * anchor.radius, anchor.y - 0.1, anchor.z + (next() - 0.5) * anchor.radius);
      const branches = 4 + Math.floor(next() * 4);
      const fan = next() * TAU;
      for (let branch = 0; branch < branches; branch++) {
        const angle = fan + (branch / (branches - 1) - 0.5) * 2.2;
        const spread = height * (0.35 + next() * 0.65);
        const b = a.clone().add(v(Math.cos(angle) * spread * 0.58, height * (0.5 + next() * 0.27), Math.sin(angle) * spread * 0.58));
        const c = b.clone().add(v(Math.cos(angle) * spread * 0.43, height * (0.27 + next() * 0.29), Math.sin(angle) * spread * 0.43));
        const twig = b.clone().add(v(Math.cos(angle + 0.93) * spread * 0.62, height * 0.39, Math.sin(angle + 0.93) * spread * 0.62));
        taperedStem(coral, a, b, height * 0.11, height * 0.071, tint);
        taperedStem(coral, b, c, height * 0.071, height * 0.011, tint);
        taperedStem(coral, b, twig, height * 0.056, height * 0.01, tint);
        if (anchor.fan) {
          const fork = b.clone().lerp(c, 0.67);
          const tip = fork.clone().add(v(Math.cos(angle - 1.21) * spread * 0.38, height * 0.24, Math.sin(angle - 1.21) * spread * 0.38));
          taperedStem(coral, fork, tip, height * 0.036, height * 0.008, tint);
        }
      }
    }
  }
  root.add(new THREE.Mesh(coral.mesh(), new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.9, emissive: 0x644444, emissiveIntensity: 0.23,
  })));
  const sponges = new THREE.InstancedMesh(new THREE.LatheGeometry([
    [.04,0],[.12,.025],[.17,.23],[.16,.33],[.12,.36],[.10,.334],[.105,.27],[.05,.16],[0,.16],
  ].map(p => new THREE.Vector2(...p)), 9), new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide, roughness: .88, emissive: 0x68401c, emissiveIntensity: .16,
  }), 26);
  const object = new THREE.Object3D();
  const ledges = anchors.filter(anchor => anchor.fan);
  for (let i = 0; i < sponges.count; i++) {
    const anchor = ledges[i % ledges.length];
    object.position.set(anchor.x + (random()-.5)*.87, anchor.y-.03, anchor.z + (random()-.5)*.8);
    object.rotation.set((random()-.5)*.8, random()*TAU, (random()-.5)*.7);
    object.scale.set(.55+random(), .51+random()*1.41, .67+random()*.83);
    object.updateMatrix();
    sponges.setMatrixAt(i, object.matrix);
    sponges.setColorAt(i, new THREE.Color([0xd89a46,0xca7852,0xce9661][i%3]));
  }
  root.add(sponges);
}

function createKelp(root, anchors, random, clock, kelpAtlas) {
  const canopy = new Surface();
  const stems = new Surface();
  const atlas = kelpAtlas && new Surface();
  const flex = new Map([[canopy, []], [stems, []], [atlas, []]]);
  const uv = [];
  const colors = [0x8e922e, 0x596f21, 0x8c833d, 0x617c37, 0x918449, 0xa49854, 0x607a42];
  for (const anchor of anchors) {
    if (random() > (anchor.fan ? .84 : anchor.shallows ? .20 : .49) || anchor.z > -7 || anchor.y > -1.15) continue;
    const inWhaleView = anchor.x < 0 && anchor.x > -0.56 * (-anchor.z - 7) - 0.6;
    const stalks = inWhaleView ? 1 + Math.floor(random() * 3) : 2 + Math.floor(random() * 4);
    for (let stalk = 0; stalk < stalks; stalk++) {
      const ox = anchor.x + (random() - 0.5) * (0.8 + anchor.radius * 0.6);
      const oz = anchor.z + (random() - 0.5) * anchor.radius;
      const dx=ox-places.fishPen.x, dz=oz-places.fishPen.z;
      const gap=Math.max(.01,Math.hypot(dx,dz));
      const off=Math.max(0,2.52-gap)/gap;
      const px=ox+dx*off,pz=oz+dz*off;
      const lineDx=px-places.musselLine.x, lineDz=pz-places.musselLine.z;
      const lineGap=Math.max(.01,Math.hypot(lineDx,lineDz));
      const linePush=Math.max(0,3.8-lineGap)/lineGap;
      const fx=px+lineDx*linePush,fz=pz+lineDz*linePush;
      const dulseDx=fx-places.dulseBed.x,dulseDz=fz-places.dulseBed.z;
      const dulseGap=Math.max(.01,Math.hypot(dulseDx,dulseDz));
      const dulsePush=Math.max(0,2.75-dulseGap)/dulseGap;
      const x=fx+dulseDx*dulsePush,z=fz+dulseDz*dulsePush;
      const baseY=anchor.y+(off || linePush || dulsePush ? ground(x,z)-ground(ox,oz) : 0);
      const clearance = inWhaleView ? 3.6 : 0.65;
      const height = Math.max(.38, Math.min(-anchor.y - clearance, 1.0 + Math.pow(random(), 0.7) * 4.4));
      const bend = 0.24 + random() * 0.8;
      const angle = random() * TAU;
      const tint = new THREE.Color(colors[Math.floor(random() * colors.length)]);
      const reach = 0.27 + random() * 0.69;
      const width = 0.09 + random() * 0.18;
      const center = t => v(x + bend * t * t, baseY + height * t, z + Math.sin(t * 3.5) * t * 0.35);
      const leaves = 3 + Math.floor(height * 1.7);
      for (let leaf = 0; leaf <= leaves; leaf++) {
        const t = leaf / (leaves + 1);
        const origin = center(t);
        const axis = angle + leaf * 2.39;
        const length = height * reach * (0.27 + 0.19 * Math.sin(t * Math.PI)) * (0.65 + random() * 0.65);
        const stem = leaf === 0;
        const target = stem ? stems : canopy;
        const base = target.positions.length / 3;
        const atlasBase = atlas ? atlas.positions.length / 3 : 0;
        const tile = (stalk + leaf * 3 + Math.round(-anchor.z)) % 4;
        for (let row = 0; row <= 7; row++) {
          const u = row / 7;
          const curl = Math.sin(u * 3.4 + leaf) * u * 0.16;
          const blade = stem
            ? center(u)
            : origin.clone().add(v(Math.cos(axis) * length * u, length * (0.73 * u - 0.42 * u * u), Math.sin(axis) * length * u));
          const waviness = 1 + Math.sin(u * 26 + leaf) * .28 + Math.cos(u * 51 + leaf) * .09;
          const radius = stem ? (0.031 - 0.025 * u) : width * Math.pow(Math.sin(Math.PI * u), 0.83) * waviness + 0.003;
          const twist = Math.sin(u*4.2 + leaf*1.24) * Math.sin(u*Math.PI) * .69;
          for (let cross = -1; cross <= 1; cross++) {
            const tip = blade.clone().add(v(-Math.sin(axis) * radius * cross, curl * cross - Math.abs(cross) * radius * 0.3, Math.cos(axis) * radius * cross));
            const edge = cross === 0 ? 1.06 : 1.19;
            target.vertex(tip.x, tip.y, tip.z, tint, edge * (0.64 + 0.52 * u));
            const sway = stem ? u : t + u * 0.22;
            flex.get(target).push(sway);
            if (atlas && !stem) {
              const halfWidth = Math.max(width * 1.52, length * .205);
              const spread = halfWidth * cross * Math.cos(twist);
              atlas.vertex(blade.x - Math.sin(axis) * spread,
                blade.y + curl * cross + Math.sin(twist) * halfWidth * cross - Math.abs(cross) * halfWidth * .16,
                blade.z + Math.cos(axis) * spread, tint, .9 + .2 * u);
              flex.get(atlas).push(sway);
              uv.push((tile % 2 * 256 + 6 + (cross + 1) * 122) / 512,
                (512 - Math.floor(tile / 2) * 512 + 6 + u * 500) / 1024);
            }
          }
          if (row === 0) continue;
          const index = base + (row - 1) * 3;
          target.indices.push(index, index + 3, index + 1, index + 1, index + 3, index + 4,
            index + 1, index + 4, index + 2, index + 2, index + 4, index + 5);
          if (atlas && !stem) {
            const i = atlasBase + (row - 1) * 3;
            atlas.indices.push(i, i + 3, i + 1, i + 1, i + 3, i + 4,
              i + 1, i + 4, i + 2, i + 2, i + 4, i + 5);
          }
        }
      }
    }
  }
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.72,
    emissive: 0x6a491f, emissiveIntensity: 0.19,
  });
  const sway = shader => {
    shader.uniforms.reefClock = clock;
    shader.vertexShader = 'uniform float reefClock; attribute float flex;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      transformed.x += flex * flex * .34 * sin(reefClock * .83 + position.z * .49 + position.y * .5);
      transformed.z += flex * flex * .28 * cos(reefClock * .64 + position.x * .47);
    `);
  };
  material.onBeforeCompile = sway;
  const batch = (surface, chosenMaterial) => {
    const geometry = surface.mesh();
    geometry.setAttribute('flex', new THREE.Float32BufferAttribute(flex.get(surface), 1));
    const mesh = new THREE.Mesh(geometry, chosenMaterial);
    root.add(mesh);
    return mesh;
  };
  batch(stems, material);
  const fallback = batch(canopy, material);
  if (atlas) {
    const mapped = new THREE.MeshStandardMaterial({
      side: THREE.DoubleSide, roughness: 0.8, alphaTest: 0.42,
      emissive: 0x4c3f1c, emissiveIntensity: 0.10,
    });
    mapped.onBeforeCompile = shader => {
      sway(shader);
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 eye = normalize(vViewPosition);
        vec3 towardSun = normalize(mat3(viewMatrix)*vec3(.11,.74,-.66));
        float backlight = smoothstep(-.25,.84,dot(towardSun,-eye));
        float edgeLight = pow(1. - abs(dot(normal, eye)),1.6);
        outgoingLight += diffuseColor.rgb * vec3(1.12,.82,.39)
          * (.13 + .47*backlight + .28*edgeLight);
        float veil = smoothstep(4.5,20.,length(vViewPosition));
        outgoingLight = mix(outgoingLight,outgoingLight*vec3(.39,.66,.56)+vec3(.017,.048,.045),veil*.74);
        #include <opaque_fragment>
      `);
    };
    const textured = batch(atlas, mapped);
    textured.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    textured.visible = false;
    new THREE.TextureLoader().load(kelpAtlas, texture => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      mapped.map = texture;
      mapped.needsUpdate = true;
      textured.visible = true;
      fallback.visible = false;
    }, undefined, () => { fallback.visible = true; });
  }
}

// One continuous stipe with spiralling, ribbed blades. The instanced strands
// share the swell at their holdfast but flutter independently along each tip.
function giantKelp(root,clock,texture) {
  const rand=randomSource();
  const surface=new Surface(), uv=[], flutter=[];
  const point=(p,c,shade,u,v,f=0)=>{
    uv.push(u,v);
    flutter.push(f);
    return surface.vertex(p.x,p.y,p.z,c,shade);
  };
  const quad=(i,n)=>surface.indices.push(i,i+n,i+1,i+1,i+n,i+n+1);
  const height=26;
  const stem=t=>v(.93*t+.47*Math.sin(t*9)*t,height*t,.39*Math.sin(13*t)*t);
  const bronze=new THREE.Color(0xf5c873);
  for (let j=0;j<=32;j++) {
    const t=j/32, p=stem(t), r=.052-.031*t;
    for (let k=0;k<6;k++) {
      const a=k*TAU/5;
      const i=point(p.clone().add(v(r*Math.cos(a),0,r*Math.sin(a))),bronze,.93,.25,.31+.45*t);
      if (j && k) quad(i-7,6);
    }
  }
  for (let j=0;j<39;j++) {
    const t=.037+.962*(1-Math.pow(1-j/38,1.22));
    const a=2.4*j+rand()*.65, p=stem(t), tile=j%4;
    const dx=Math.cos(a),dz=Math.sin(a);
    const length=1.42+rand()*1.97+.54*t;
    const span=.13+rand()*.16;
    const lift=.56+rand()*.45, bend=rand()*1.7-.85;
    const tint=new THREE.Color(0xfff5aa);
    for (let row=0;row<=9;row++) {
      const u=row/9, edge=Math.sin(u*Math.PI), roll=.78*Math.sin(a+u*5)+.39;
      const reach=length*(.6*u+.15*Math.sin(u*3.1)), turn=bend*u*u+.11*Math.sin(8*u);
      const rise=length*(lift*u-.42*u*u)+.11*Math.sin(u*6);
      for (let k=-1;k<=1;k++) {
        const w=k*span*Math.pow(edge,.57)*(1+.17*Math.sin(a+u*20+k));
        const side=turn+w*Math.cos(roll);
        const pos=p.clone().add(v(dx*reach-dz*side,rise+w*Math.sin(roll)-k*k*.065*edge, dz*reach+dx*side));
        const i=point(pos,tint,(.77+.38*t+.24*Math.abs(k))*(.79+.27*u),
          (tile%2*256+126+k*78*Math.sqrt(edge))/512,
          (1024-Math.floor(tile/2)*512-465+u*418)/1024,u);
        if (row && k>-1) quad(i-4,3);
      }
    }
  }
  // Distant stands retain all their fronds with just three spans per blade.
  const coarse=[];
  const span=(i,n)=>coarse.push(i,i+n,i+1,i+1,i+n,i+n+1);
  for (let j=0;j<32;j+=2) for (let k=0;k<5;k++) span(j*6+k,12);
  for (let j=0;j<39;j++) for (let k=0;k<3;k++) {
    const i=33*6+j*30+k*9;
    span(i,9);span(i+1,9);
  }
  const geo=surface.mesh();
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute('tipFlex',new THREE.Float32BufferAttribute(flutter,1));
  const mat=new THREE.MeshStandardMaterial({map:texture,side:THREE.DoubleSide,roughness:.65,vertexColors:true});
  mat.userData.reefCaustics=.32;
  mat.onBeforeCompile=shader=>{
    shader.uniforms.kelpTime=clock;
    shader.vertexShader='uniform float kelpTime; attribute float tipFlex;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 base=instanceMatrix[3].xyz;
        float wave=kelpTime*.63+dot(base.xz,vec2(.34,.21))+position.y*.25;
        float flex=smoothstep(.0,26.,position.y);
        vec2 drift=vec2(1.75+1.18*sin(wave),1.26*cos(.74*wave))*flex;
        mat2 axes=mat2(instanceMatrix[0].xz,instanceMatrix[2].xz);
        transformed.xz+=transpose(axes)*drift;
        transformed.y+=tipFlex*.22*sin(wave*2.7+position.z*2.8);
        vec3 delta=(instanceMatrix*vec4(transformed,1.)).xyz-cameraPosition;
        float contact=1.-smoothstep(.15,1.35,length(delta));
        transformed.xz+=transpose(axes)*normalize(delta.xz+.0001)*contact*(.48+.38*tipFlex);
      `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge=1.-abs(dot(normal,normalize(vViewPosition)));
      float back=max(0.,dot(normalize(-vViewPosition),mat3(viewMatrix)*vec3(-.25,.84,-.39)));
      outgoingLight+=diffuseColor.rgb*vec3(.88,1.04,.45)*(.23+.52*edge+.7*back)*(1.-.92*night);
      #include <opaque_fragment>
    `);
  };
  const strands=[];
  kelpStands.forEach(({x,y,z},index)=>{
    const bed=y-3.4;
    const n=index===0 ? 3 : 2+Math.floor(rand()*2);
    for(let i=0;i<n;i++) {
      const angle=rand()*TAU;
      const size=i===0 ? .8+.2*rand() : .28+.66*rand();
      const high=Math.min(32,-bed-2.7);
      const color=new THREE.Color([0x93d477,0xdcdc76,0xa7c763,0x83b872,0xd9e695][strands.length%5]);
      strands.push({index,x:x+.32*Math.cos(angle),z:z+.32*Math.sin(angle),bed:bed-.38,
        angle, length:size*high, width:.77+rand()*.51, color});
    }
  });
  const distant=geo.clone();
  distant.setIndex(coarse);
  const batches=[geo,distant].map((geometry,i)=>{
    const mesh=new THREE.InstancedMesh(geometry,mat,strands.length);
    mesh.name=i ? 'Distant kelp' : 'Giant kelp forest';
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(mesh);
    return mesh;
  });
  const pivot=new THREE.Object3D();
  let last=-1,previous=1,x=Infinity,z=Infinity;
  return (s,growth)=>{
    const cut=growth<1 ? s.farm.cutStand ?? 0 : -1;
    if (last===cut && previous===growth && Math.hypot(x-s.x,z-s.z)<1) return;
    x=s.x; z=s.z;
    last=cut;
    previous=growth;
    for (const mesh of batches) mesh.count=0;
    for (const plant of strands) {
      const gap=Math.hypot(x-plant.x,z-plant.z);
      if (gap>62) continue;
      const mesh=batches[gap<21 ? 0 : 1];
      pivot.position.set(plant.x,plant.bed,plant.z);
      pivot.rotation.y=plant.angle;
      pivot.scale.set(plant.width,plant.length/height*(plant.index===cut ? growth : 1),plant.width);
      pivot.updateMatrix();
      mesh.setMatrixAt(mesh.count,pivot.matrix);
      mesh.setColorAt(mesh.count++,plant.color);
    }
    for (const mesh of batches) {
      mesh.visible=mesh.count>0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.needsUpdate=true;
    }
  };
}

function createHarvestKelp(root, clock, kelpAtlas) {
  const random = randomSource();
  const texture = kelpAtlas && new THREE.TextureLoader().load(kelpAtlas);
  if (texture) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
  }
  const tint = new THREE.Color(0xffffff);
  const stipeTint = new THREE.Color(0xa87237);
  function grove(sockets, floor) {
    const group = new THREE.Group();
    const blades = new Surface();
    const stipes = new Surface();
    const bend = new Map([[blades, []], [stipes, []]]);
    const bases = new Map([[blades, []], [stipes, []]]);
    const uv = [];
    const growth = { value: 1 };
    const add = (surface, point, anchor, color, shade, flex) => {
      surface.vertex(point.x, point.y, point.z, color, shade);
      bases.get(surface).push(anchor.x, anchor.y, anchor.z);
      bend.get(surface).push(flex);
    };
    function tube(curve, anchor, startRadius, endRadius, swayAmount, color) {
      const base = stipes.positions.length / 3;
      const rings = 9, sides = 6;
      const frames = curve.computeFrenetFrames(rings, false);
      for (let j = 0; j <= rings; j++) {
        const u = j / rings;
        const center = curve.getPointAt(u);
        const radius = THREE.MathUtils.lerp(startRadius, endRadius, u);
        for (let k = 0; k < sides; k++) {
          const angle = k * TAU / sides;
          const point = center.clone().addScaledVector(frames.normals[j], Math.cos(angle) * radius)
            .addScaledVector(frames.binormals[j], Math.sin(angle) * radius);
          add(stipes, point, anchor, color, .86 + .15 * Math.cos(angle + u * 2), swayAmount * u);
          if (j === 0) continue;
          const before = base + (j-1)*sides + k;
          const next = base + (j-1)*sides + (k+1)%sides;
          stipes.indices.push(before, before+sides, next, next, before+sides, next+sides);
        }
      }
    }
    for (const [x, z, y, height, count] of sockets) {
      const anchor = v(x, y, z);
      if (floor) {
        const rootColor = new THREE.Color(0xd0ab72);
        for (let j = 0; j < 6; j++) {
          const angle = j * TAU / 6 + random() * .42;
          const dx = Math.cos(angle), dz = Math.sin(angle);
          const heel = anchor.clone().add(v(dx*.14,.028,dz*.14));
          tube(new THREE.CatmullRomCurve3([
            anchor.clone().add(v(0,.067,0)), heel,
            anchor.clone().add(v(dx*.28,-.04,dz*.28)),
          ]), anchor, .027,.006,0,rootColor);
          tube(new THREE.QuadraticBezierCurve3(heel, heel.clone().add(v(dx*.065,.005,dz*.065)),
            heel.clone().add(v((dx-dz)*.12,-.042,(dz+dx)*.12))), anchor, .011,.003,0,rootColor);
        }
      }
      for (let i = 0; i < count; i++) {
        const angle = i * 2.4 + random() * 1.15;
        const dx = .74+.36*Math.cos(angle), dz = -.49+.39*Math.sin(angle);
        const reach = height * (.25 + random() * .26);
        const length = height * (.67 + random() * .29);
        const start = anchor.clone().add(v(dx*.035,.02,dz*.035));
        const shoulder = anchor.clone().add(v(dx*reach*.32,length*.32,dz*reach*.32));
        tube(new THREE.CatmullRomCurve3([
          start, start.clone().lerp(shoulder,.56).add(v(-dz*.035,0,dx*.035)), shoulder,
        ]), anchor, floor ? .023 : .013,.007,.22,stipeTint);
        const tile = Math.floor(random() * 4);
        const halfWidth = Math.max(.055, length * (.073 + random() * .031));
        const base = blades.positions.length / 3;
        const rows = 22, ribs = 5;
        for (let j = 0; j <= rows; j++) {
          const u = j/rows;
          const center = shoulder.clone().add(v(
            dx*reach*u - dz*reach*.43*Math.sin(u*5.7)*u,
            length * (.91*u-.29*u*u), dz*reach*u + dx*reach*.41*Math.sin(u*5.3)*u,
          ));
          const roll = .71 * Math.sin(u*5.8 + angle) + u*.46;
          const width = (.032 + .968*Math.pow(Math.sin(u*Math.PI),.67)) * halfWidth;
          for (let k = 0; k < ribs; k++) {
            const cross = k/(ribs-1)*2-1;
            const flutter = cross*cross * (.038*Math.sin(u*32.4+i+cross) + .014*Math.sin(u*58.+i)) * Math.sin(u*Math.PI);
            const margin = 1.+cross*cross*(.16*Math.sin(u*41.+i+cross)+.08*Math.sin(u*71.+i));
            const point = center.clone().add(v(
              -dz*cross*width*margin*Math.cos(roll),
              cross*width*margin*Math.sin(roll)+flutter-.026*cross*cross*Math.sin(u*Math.PI),
              dx*cross*width*margin*Math.cos(roll),
            ));
            add(blades, point, anchor, tint, .79 + .18*Math.abs(cross) + .08*u, .22+.78*u);
            uv.push((tile%2*256 + 125 + cross*62*Math.sqrt(Math.sin(u*Math.PI)))/512,
              (1024-Math.floor(tile/2)*512-452 + u*398)/1024);
            if (j === 0 || k === ribs-1) continue;
            const before = base + (j-1)*ribs+k;
            blades.indices.push(before,before+ribs,before+1,before+1,before+ribs,before+ribs+1);
          }
        }
      }
    }
    function part(surface, material, leaf) {
      const geometry = surface.mesh();
      geometry.setAttribute('bladeBase', new THREE.Float32BufferAttribute(bases.get(surface),3));
      geometry.setAttribute('bladeFlex', new THREE.Float32BufferAttribute(bend.get(surface),1));
      if (leaf) geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      material.onBeforeCompile = shader => {
        shader.uniforms.cropClock = clock;
        shader.uniforms.cropGrowth = growth;
        shader.vertexShader = 'uniform float cropClock, cropGrowth; attribute vec3 bladeBase; attribute float bladeFlex;\n'
          + shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          transformed = bladeBase + (transformed-bladeBase) * cropGrowth;
          float drift = bladeFlex*bladeFlex*cropGrowth;
          float wave = cropClock*.94+position.y*1.1+bladeBase.z*.53+bladeBase.x*.43;
          transformed.x += drift * .205*sin(wave);
          transformed.z += drift * .158*cos(wave*.83);
        `);
        if (leaf) shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
          vec3 viewer = normalize(vViewPosition);
          vec3 light = normalize(mat3(viewMatrix)*vec3(-.25,.84,-.39));
          float transmission = max(0.,dot(-viewer,light));
          float grazing = pow(1.-abs(dot(normal,viewer)),2.);
          outgoingLight += diffuseColor.rgb * vec3(1.0,.71,.29) * (.31+.59*transmission+.29*grazing);
          #include <opaque_fragment>
        `);
      };
      if (leaf) material.userData.reefCaustics = .28;
      group.add(new THREE.Mesh(geometry,material));
    }
    part(stipes, new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.74, side:THREE.DoubleSide }), false);
    part(blades, new THREE.MeshStandardMaterial({
      map:texture, color:texture ? 0xe9e9b4 : 0x87933b, vertexColors:true,
      roughness:.57, side:THREE.DoubleSide,
    }), true);
    root.add(group);
    return { group, growth };
  }
  const updateForest=giantKelp(root,clock,texture);
  const wild = places.wild;
  const wildSockets = [[-.03,.35,5.75,5],[.50,-.09,6.45,5],[.98,-.53,4.4,4],
    [1.32,-1.30,3.55,4],[.59,.94,2.44,4],[-.39,-.67,2.58,3]].map(([dx,dz,length,count]) => {
    const x = wild.x + dx, z = wild.z + dz, y = ground(x,z);
    return [x,z,y,Math.min(length,-y-.29),count];
  });
  const bed = places.bed;
  const bedSockets = [-.35,.35].flatMap(dz => [-.8,-.4,0,.4,.8].map(dx =>
    [dx, dz, .38, 1.12 + random()*.58, 4]));
  const wildCrop = grove(wildSockets.slice(0,2),true);
  wildCrop.group.name = 'Harvestable wild sugar kelp';
  const wildBorder = grove(wildSockets.slice(2),true);
  wildBorder.group.name = 'Wild sugar kelp border';
  const crop = grove(bedSockets.slice(0,5),false);
  const extra = grove(bedSockets.slice(5),false);
  extra.group.name = 'Second kelp rope';
  crop.group.name = 'Cultivated sugar kelp';
  let previousBed;
  return s => {
    const site=s.sites.bed ?? bed;
    if (previousBed!==site) {
      settle(crop.group,site);
      settle(extra.group,site);
      previousBed=site;
    }
    const f = s.farm;
    const age = s.elapsed - (f.harvestAt ?? -Infinity);
    const pulling = age < kelpTiming.harvest;
    const wildGrowth = f.wild === 'ready' ? 1 : .16 + .84 * Math.min(1,f.wildTime/kelpTiming.wild);
    const bedGrowth = f.bed === 'ready' ? 1 : .16 + .84 * Math.min(1,f.growTime/kelpTiming.grow);
    const growth=f.harvestPlot==='wild' && pulling ? 1 : wildGrowth;
    updateForest(s,growth);
    wildCrop.growth.value=f.cutStand ? 1 : growth;
    const cuttingBed = f.harvestPlot === 'bed' && pulling;
    crop.group.visible = cuttingBed || f.bed === 'growing' || f.bed === 'ready';
    crop.growth.value = cuttingBed ? 1 : bedGrowth;
    extra.group.visible = f.secondTime != null;
    extra.growth.value = cuttingBed && f.pendingYield > 2 ? 1 : .16 + .84 * (f.secondTime ?? 0)/kelpTiming.grow;
  };
}

function loft(surface, rings, sides, pigment) {
  const offset = surface.positions.length / 3;
  for (const [x, centerY, centerZ, height, width] of rings) {
    for (let side = 0; side < sides; side++) {
      const angle = side / sides * TAU;
      const up = Math.cos(angle);
      const across = Math.sin(angle);
      const tint = pigment(x, up, across);
      surface.vertex(x, centerY + up * height, centerZ + across * width, tint);
    }
  }
  for (let row = 0; row < rings.length - 1; row++) {
    for (let side = 0; side < sides; side++) {
      const a = offset + row * sides + side;
      const b = offset + row * sides + (side + 1) % sides;
      const c = a + sides;
      const d = b + sides;
      surface.indices.push(a, b, c, b, d, c);
    }
  }
}

function fin(surface, edges, middle, spread, tint) {
  const start = surface.positions.length / 3;
  for (const edge of edges) surface.vertex(...edge, tint, 0.84);
  const front = surface.vertex(...middle.map((axis, i) => axis + spread[i]), tint, 1);
  const back = surface.vertex(...middle.map((axis, i) => axis - spread[i]), tint, 0.92);
  for (let i = 0; i < edges.length; i++) {
    const j = (i + 1) % edges.length;
    surface.indices.push(front, start + i, start + j, back, start + j, start + i);
  }
}

function createFish(root, random, clock) {
  const bodies = new Surface();
  const back = new THREE.Color(0x5c8390);
  const silver = new THREE.Color(0xdfe9ed);
  const stripe = new THREE.Color(0xadd0d0);
  loft(bodies, [
    [-0.46, 0, 0, 0.031, 0.024], [-0.34, 0, 0, 0.058, 0.022], [-0.23, 0, 0, 0.105, 0.039],
    [0, 0.015, 0, 0.145, 0.056], [0.19, 0.014, 0, 0.135, 0.068],
    [0.33, 0.008, 0, 0.081, 0.049], [0.40, 0, 0, 0.013, 0.015],
  ], 10, (x, up) => Math.abs(up) < 0.16 ? stripe : silver.clone().lerp(back, Math.max(0, up) * 0.88));
  fin(bodies, [[-0.4, 0.01, 0], [-0.63, 0.15, 0], [-0.585, 0.035, 0], [-0.62, -0.13, 0]],
    [-0.51, 0.012, 0], [0, 0, 0.014], back);
  fin(bodies, [[0.15, 0.10, 0], [0.015, 0.215, 0], [-0.19, 0.09, 0]],
    [-0.016, 0.13, 0], [0, 0, 0.016], back);
  const dark = new THREE.Color(0x111f20);
  for (const side of [-1, 1]) {
    fin(bodies, [[0.222, 0.056, side * 0.057], [0.253, 0.063, side * 0.056],
      [0.279, 0.042, side * 0.053], [0.257, 0.021, side * 0.061], [0.223, 0.025, side * 0.062]],
    [0.25, 0.043, side * 0.065], [0, 0, 0.005], dark);
  }
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.38, side: THREE.DoubleSide,
    emissive: 0x68828c, emissiveIntensity: 0.26,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.reefClock = clock;
    shader.vertexShader = 'uniform float reefClock;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float swim = max(0., .14 - position.x);
      transformed.z += swim * swim * .36 * sin(reefClock * 10. + instanceMatrix[3].x * 1.2 + position.x * 6.);
    `);
  };
  const ray = new Surface();
  const rayDark = new THREE.Color(0x507578), rayLight = new THREE.Color(0x98afb0);
  loft(ray,[[-1.28,0,0,.011,.012],[-.69,0,0,.023,.021],[-.34,0,0,.092,.097],
    [0,0,0,.15,.23],[.32,.021,0,.13,.21],[.61,.011,0,.062,.105],[.69,0,0,.012,.02]],10,
  (x,up)=>up>0 ? rayDark : rayLight);
  for (const sign of [-1,1]) {
    fin(ray,[[.54,.02,sign*.15],[.27,.035,sign*.56],[-.07,-.04,sign*1.04],
      [-.38,-.005,sign*.67],[-.45,.005,sign*.15]],[.05,.01,sign*.34],[0,.055,0],rayDark);
  }
  const rayFinish = material.clone();
  rayFinish.onBeforeCompile = shader => {
    shader.uniforms.reefClock = clock;
    shader.vertexShader = 'uniform float reefClock;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      transformed.y += pow(abs(position.z),1.4)*.26*sin(reefClock*3.2-position.x*3.+instanceMatrix[3].x);
    `);
  };
  const mackerel = new Surface();
  const blue = new THREE.Color(0x346d8a), pearl = new THREE.Color(0xb9dada);
  const finGold = new THREE.Color(0x9ca757);
  loft(mackerel,[[-.68,0,0,.022,.021],[-.50,0,0,.048,.045],[-.27,.006,0,.117,.085],
    [0,.013,0,.147,.122],[.26,.012,0,.127,.096],[.49,0,0,.060,.064],[.61,-.015,0,.015,.013]],12,
  (x,up)=>pearl.clone().lerp(blue,THREE.MathUtils.smoothstep(up,-.18,.56)));
  fin(mackerel,[[-.62,0,0],[-.83,.24,0],[-.77,.035,0],[-.84,-.23,0]],
    [-.73,0,0],[0,0,.016],finGold);
  fin(mackerel,[[.13,.14,0],[-.05,.29,0],[-.09,.19,0],[-.29,.085,0]],
    [-.08,.14,0],[0,0,.018],blue);
  for (const sign of [-1,1]) {
    fin(mackerel,[[.20,.015,sign*.096],[.04,-.085,sign*.28],[-.11,-.071,sign*.105]],
      [.09,-.026,sign*.137],[0,.012,0],finGold);
    fin(mackerel,[[.416,.041,sign*.080],[.451,.045,sign*.072],[.466,.02,sign*.071],
      [.430,.01,sign*.077]],[.44,.026,sign*.081],[0,0,.005],dark);
  }
  function reefFish(barred) {
    const body=new Surface();
    const belly=new THREE.Color(barred ? 0x9fe5ee : 0xffb944);
    const top=new THREE.Color(barred ? 0xffda19 : 0xff4406);
    const accent=new THREE.Color(barred ? 0x091326 : 0xff5728);
    const rings=barred ? [
      [-.38,.05],[-.28,.11],[-.21,.17],[-.12,.213],[-.05,.234],
      [.035,.237],[.105,.219],[.17,.196],[.244,.152],[.30,.10],[.36,.017],
    ] : [[-.41,.033],[-.25,.085],[-.06,.146],[.12,.16],[.27,.116],[.38,.022]];
    loft(body,rings.map(([x,r])=>[x,0,0,r,.014+r*.32]),8,(x,up)=>{
      if (barred && [-.21,-.05,.105,.244].includes(x)) return accent;
      return belly.clone().lerp(top,THREE.MathUtils.smoothstep(up,-.68,.54));
    });
    for (const sign of [-1,1]) {
      fin(body,[[-.33,0,0],[-.6,sign*.205,0],[-.52,sign*.06,0],[-.45,0,0]],
        [-.46,sign*.054,0],[0,0,.009],top);
      fin(body,[[.20,.04,sign*.066],[.235,.093,sign*.057],[.274,.053,sign*.058],[.238,.012,sign*.069]],
        [.24,.05,sign*.078],[0,0,.005],dark);
      fin(body,[[.12,0,sign*.079],[-.045,-.1,sign*.164],[-.075,-.02,sign*.083]],
        [.03,-.034,sign*.11],[0,.01,0],top);
    }
    const h=barred ? .225 : .14;
    fin(body,[[.19,h*.68,0],[.085,h*1.35,0],[-.24,h*.75,0],[-.25,.03,0]],
      [.02,h,0],[0,0,.012],top);
    return body.mesh();
  }
  const anthias=reefFish(false), sergeant=reefFish(true);
  const reefFinish=material.clone();
  const bendTail=material.onBeforeCompile;
  reefFinish.emissive.setHex(0x000000);
  reefFinish.onBeforeCompile=shader=>{
    bendTail(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      totalEmissiveRadiance += diffuseColor.rgb * .33;
      #include <emissivemap_fragment>
    `);
  };
  const geometry = bodies.mesh();
  // Several hundred smaller fish share this slim, low-poly profile.
  const sprat=new Surface(), cobalt=new THREE.Color(0x146378), chrome=new THREE.Color(0xdbfff8);
  loft(sprat,[[-.405,0,0,.026,.015],[-.18,.004,0,.089,.036],[.109,.007,0,.121,.054],
    [.284,.004,0,.077,.045],[.39,0,0,.008,.01]],6,(x,up)=>up>.55 ? cobalt : up>.05 ? stripe : chrome);
  for (const k of [-1,1]) {
    fin(sprat,[[-.38,0,0],[-.6,.142*k,0],[-.496,0,0]],[-.48,.038*k,0],[0,0,.006],finGold);
    const n=sprat.vertex(.215,.054,.047*k,dark);
    sprat.vertex(.281,.04,.046*k,dark);
    sprat.vertex(.243,.003,.055*k,dark);
    sprat.indices.push(n,n+1,n+2);
  }
  const baitBalls=createBaitBalls(root,sprat.mesh(),material);
  const rayGeometry = ray.mesh();
  const mackerelGeometry = mackerel.mesh();
  const object = new THREE.Object3D();
  const sizes = [[.55,.60,.63],[.80,1.34,.83],[1.68,1.34,1.53],[1.54,1.47,1.54],[.28,.31,.30],[.43,.46,.43]];
  const names = ['Silver school','Gold reef fish','Large reef fish','Ray','Lyretail anthias','Sergeant majors'];
  const fixed = [
    [-2,-8,2.1,17,0], [5,-17,2.8,22,1], [-7,-23,4.2,12,2], [6,-30,5.1,3,3],
    [-1,offshore+.3,7.3,38,0], [6,offshore+1,8.5,26,1], [-7,offshore-10,10.4,18,2],
    [7,offshore-14,12.5,5,3], [-16,offshore-16,16,6,2], [14,offshore+6,10,1,3],
    [-1.4,-12.7,1.85,29,4], [2.4,-14,2.1,11,5], [-2.7,-19,3.8,46,4],
    [-2.9,offshore+7.5,4.7,38,4], [2.5,offshore+6,5.1,13,5],
    [-2.2,offshore+1.4,7.7,52,4], [3.3,offshore-.6,8.65,33,4],
    [-.4,offshore-4,9.3,14,5], [-4.3,offshore-8,8.3,57,4],
    [5.1,offshore-11,9.5,42,4], [-2,offshore-13,11.4,18,5],
    [-6.4,offshore-19,13.2,58,4], [3.3,offshore-24,16,56,0],
    [-13,offshore-53,21,32,4], [-17,offshore-60,25,17,5], [-9,offshore-63,12,43,0],
    [-24,offshore-74,16,9,2], [15,offshore-56,18,30,4], [18,offshore-67,24,16,5],
    [-1.6,-7.3,1.42,23,4],[2.5,-9.25,1.55,9,5],[-8.3,-12.1,2.4,29,4],
    [6.8,-21.6,4.55,32,5],[-10,offshore+11,3.8,24,4],
  ];
  const schools = [];
  function school(count,type,profile) {
    const tint = new THREE.Color([0xd5eef2,0xfcc46b,0x68c6ad,0xe2ece7,0xffffff,0xffffff][type]);
    const shape=type===4 ? anthias : type===5 ? sergeant : type===3 ? rayGeometry : type===2 ? mackerelGeometry : geometry;
    const mesh = new THREE.InstancedMesh(shape,type>=4 ? reefFinish : type===3 ? rayFinish : material,count);
    mesh.name = names[type];
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.visible = false;
    for (let i=0; i<count; i++) mesh.setColorAt(i,tint.clone().multiplyScalar(type>=4 ? .88+random()*.54 : .69+random()*.32));
    const fish = Array.from({length:count},()=>({
      lead:(random()-.5)*(type===0 ? 7.6 : type>=4 ? 4.1 : 5.0), lane:(random()-.5)*2.65,
      depth:(random()-.5)*1.95, beat:random()*TAU,
      size:.64+random()*.54, shiftX:0, shiftZ:0, heading:0,
    }));
    root.add(mesh);
    schools.push({fish,mesh,type,profile});
  }
  fixed.forEach(profile=>school(profile[3],profile[4],profile));
  for (let i=0; i<12; i++) school(i%4===3 ? 2 : 16,i%4,null);
  let lastTime, sectorX, sectorZ;
  return (s,consider,giant) => {
    if (s.elapsed===lastTime) return;
    baitBalls(s,consider);
    const dt = Math.min(.13,Math.max(0,s.elapsed-(lastTime ?? s.elapsed)));
    lastTime = s.elapsed;
    const x = Math.floor(s.x/38), z = Math.floor(s.z/38);
    if (x!==sectorX || z!==sectorZ) {
      sectorX=x;
      sectorZ=z;
      schools.slice(fixed.length).forEach((group,i)=>{
        const gx=x+(i%4-1.5), gz=z+(Math.floor(i/4)-1);
        const px=gx*38+8*Math.sin(gz*6.11+gx*.72), pz=gz*38+6*Math.cos(gx*4.77+gz);
        const floor=ground(px,pz);
        group.center=floor < -6 ? [px,pz,Math.min(-floor-1.6,2.3+(i%4)*3.1+(floor < -20 ? 4 : 0))] : null;
        group.fish.forEach(f=>{ f.shiftX=f.shiftZ=0; f.x=undefined; });
      });
    }
    schools.forEach(({fish,mesh,type,profile,center},index)=>{
      const location=profile ?? center;
      const resident=type>=4;
      const visible=!!location && Math.hypot(s.x-location[0],s.z-location[1])<(resident ? 33 : 58);
      mesh.visible=visible;
      if (!visible) return;
      const [cx,cz,depth]=location;
      const radius=resident ? 1.72 : profile ? 3.4+type*1.58 : 6+type*1.2;
      const crossing=profile && type===0 && cz < offshore+8;
      const speed=resident ? (index%2 ? -.43 : .38) : (crossing ? .33 : index%2 ? -.19 : .25)/(type===3 ? 1.45 : 1);
      const proportions=sizes[type];
      const headingX=Math.cos(s.yaw), headingZ=-Math.sin(s.yaw);
      // Shoals shelter at the sides of the channel as a large predator passes.
      const panic=giant && giant.kind!=='whale' ?
        1-THREE.MathUtils.smoothstep(Math.hypot((cx-giant.x)*.83,cz-giant.z),22,36) : 0;
      const refuge=panic*Math.sign(cx)*Math.max(0,8-Math.abs(cx));
      const orbit=s.elapsed*speed+index*.93+.27*Math.sin(s.elapsed*.25+index);
      fish.forEach((f,i)=>{
        const angle=orbit+(resident ? .24*Math.sin(f.beat+s.elapsed*.83) : 0);
        const weave=Math.sin(s.elapsed*1.24+f.beat);
        const stretch=radius+f.lane+.27*weave;
        const ahead=f.lead+.25*Math.sin(f.beat+s.elapsed*1.44);
        const bx=cx+refuge+(Math.cos(angle)*stretch-Math.sin(angle)*ahead)*(1-.29*panic);
        const bz=cz+(Math.sin(angle)*stretch+Math.cos(angle)*ahead)*.77;
        const bottom=swimFloor(bx,bz);
        const y=Math.min(-.46,Math.max(bottom+.76,-depth+f.depth+.32*Math.sin(angle*1.41+f.beat*.4)));
        const dx=bx-s.x, dz=bz-s.z, distance=Math.hypot(dx,dz,(y-s.y)*1.3);
        const flee=s.wet ? Math.max(0,1-distance/(resident ? 2.2+.49*Math.sin(f.beat) : type===3 ? 8.5 : 6.9+.9*Math.sin(f.beat))) : 0;
        const away=(resident ? 2.55 : type===3 ? 10 : 9)*flee/Math.max(.58,Math.hypot(dx,dz));
        const stroke=crossing ? Math.min(1,flee*1.7)*Math.tanh((headingX*dx+headingZ*dz+f.lane*.34)*1.6)*3.25 : 0;
        const ease=1-Math.exp(-dt*(flee ? 3.6 : 1.08));
        f.shiftX+=(dx*away+headingX*stroke-f.shiftX)*ease;
        f.shiftZ+=(dz*away+headingZ*stroke-f.shiftZ)*ease;
        const px=bx+f.shiftX,pz=bz+f.shiftZ;
        const vx=f.x===undefined || !dt ? -Math.sin(angle)*radius*speed : px-f.x;
        const vz=f.z===undefined || !dt ? Math.cos(angle)*radius*speed*.77 : pz-f.z;
        const heading=-Math.atan2(vz,vx);
        const turn=Math.atan2(Math.sin(heading-f.heading),Math.cos(heading-f.heading));
        if (f.x===undefined) f.heading=heading;
        else if (Math.hypot(vx,vz)>1e-4) f.heading+=turn*(1-Math.exp(-dt*9));
        f.x=px;
        f.z=pz;
        const swimY=Math.min(-.39,Math.max(y,(Math.abs(f.shiftX)+Math.abs(f.shiftZ)>.04 ? swimFloor(px,pz) : bottom)+.62));
        if (type===3) consider('ray',px,swimY,pz);
        if (type===0) consider('silver',px,swimY,pz);
        const pitch=f.y===undefined || !dt ? 0 : THREE.MathUtils.clamp((swimY-f.y)*2.3,-.17,.17);
        f.y=swimY;
        object.position.set(px,swimY,pz);
        object.rotation.set(-.19*turn,f.heading,pitch+.065*Math.sin(s.elapsed*1.5+f.beat),'YXZ');
        const s0 = f.size;
        object.scale.set(proportions[0]*s0,proportions[1]*s0,proportions[2]*s0);
        object.updateMatrix();
        mesh.setMatrixAt(i,object.matrix);
      });
      mesh.instanceMatrix.needsUpdate=true;
    });
  };
}

function createWhale(root, clock) {
  const shape = new Surface();
  const dorsal = new THREE.Color(0x253f49);
  const flank = new THREE.Color(0x456971);
  const underside = new THREE.Color(0x557578);
  const dark = new THREE.Color(0x152c32);
  const bodyRings = [
    [-9.83, -0.21, 0, 0.09, 0.20], [-8.7, -0.23, 0, 0.30, 0.38],
    [-7.3, -0.31, 0, 0.48, 0.52], [-5.7, -0.34, 0, 0.79, 0.72],
    [-4.18, -0.29, 0, 1.19, 0.99], [-2.7, -0.14, 0, 1.61, 1.28],
    [-0.9, 0.0, 0, 1.88, 1.51], [0.63, 0.04, 0, 1.86, 1.61],
    [2.27, 0.04, 0, 1.71, 1.54], [3.58, 0.01, 0, 1.47, 1.34],
    [4.67, -0.03, 0, 1.13, 1.12], [5.59, -0.12, 0, 0.83, 0.76],
    [6.22, -0.17, 0, 0.50, 0.52], [6.5, -0.17, 0, 0.15, 0.18], [6.55, -0.17, 0, 0.0, 0.0],
  ];
  const rings = [];
  for (let j = 0; j < bodyRings.length - 1; j++) {
    const a = bodyRings[Math.max(0, j - 1)];
    const b = bodyRings[j];
    const c = bodyRings[j + 1];
    const d = bodyRings[Math.min(bodyRings.length - 1, j + 2)];
    for (let sample = 0; sample < 3; sample++) {
      const t = sample / 3;
      rings.push(b.map((start, i) => {
        if (i === 0) return THREE.MathUtils.lerp(start, c[i], t);
        const m0 = (c[i] - a[i]) * 0.5;
        const m1 = (d[i] - start) * 0.5;
        return start + t * (m0 + t * (3 * (c[i] - start) - 2 * m0 - m1 + t * (2 * (start - c[i]) + m0 + m1)));
      }));
    }
  }
  rings.push(bodyRings.at(-1));
  loft(shape, rings, 36, (x, up, across) => {
    const tint = flank.clone().lerp(up > 0 ? dorsal : underside, Math.pow(Math.abs(up), 1.2) * 0.88);
    const mottle = Math.sin(x * 3.3 + up * 13.0) * Math.cos(x * 4.3 + across * 12.3);
    const crown = Math.max(0, up) * (0.13 + 0.08 * Math.sin(x * 0.43 + 0.8));
    return tint.multiplyScalar(0.93 + crown + 0.12 * mottle);
  });
  fin(shape, [[-2.85, 1.43, 0], [-3.23, 1.72, 0], [-4.2, 1.99, 0],
    [-4.34, 1.99, 0], [-4.26, 1.65, 0], [-4.4, 1.3, 0], [-4.95, 0.52, 0]],
  [-3.9, 1.43, 0], [0, 0, 0.13], dorsal);
  for (const side of [-1, 1]) {
    fin(shape, [[2.27, -0.91, side * 1.22], [1.32, -1.39, side * 2.23],
      [-0.12, -2.26, side * 3.44], [-1.77, -2.89, side * 4.02], [-2.1, -2.89, side * 3.56],
      [-1.38, -2.4, side * 2.73], [-0.91, -1.58, side * 1.41]],
    [0.12, -1.93, side * 2.45], [0, 0.17, 0], flank);
    fin(shape, [[-8.5, -0.2, side * 0.18], [-9.08, -0.07, side * 1.21],
      [-9.87, 0.14, side * 2.52], [-10.7, 0.39, side * 3.83],
      [-11.57, 0.46, side * 4.8], [-11.58, 0.19, side * 3.51],
      [-11.18, -0.23, side * 2.33], [-10.62, -0.43, side * 1.12], [-9.96, -0.28, 0]],
    [-10.24, -0.02, side * 2.0], [0, 0.21, 0], flank);
    const mouth = [
      [2.37, -0.64, side * 1.45], [3.36, -0.69, side * 1.28], [4.42, -0.66, side * 1.02],
      [5.38, -0.57, side * 0.74], [6.12, -0.43, side * 0.44],
    ];
    for (let i = 1; i < mouth.length; i++) {
      taperedStem(shape, v(...mouth[i - 1]), v(...mouth[i]), 0.035, 0.026, dark);
    }
    fin(shape, [[3.46, -0.16, side * 1.365], [3.63, -0.12, side * 1.347], [3.77, -0.19, side * 1.32],
      [3.6, -0.27, side * 1.344]], [3.62, -0.19, side * 1.38], [0, 0, 0.021], dark);
  }
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.82, side: THREE.DoubleSide,
    emissive: 0x0c2631, emissiveIntensity: 0.26,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.reefClock = clock;
    shader.vertexShader = 'uniform float reefClock;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float wave = max(0., (-position.x - 1.1) / 10.6);
      transformed.y += .91 * wave * wave * sin(reefClock * 2.4 + position.x * .27);
      transformed.z += .29 * wave * sin(reefClock * 1.3 + position.x * .31);
    `);
  };
  const whale = new THREE.Mesh(shape.mesh(), material);
  whale.name = 'Passing whale';
  whale.scale.set(1.17, 0.84, 0.97);
  whale.visible = false;
  whale.frustumCulled = false;
  root.add(whale);
  return whale;
}

function createPredator(root, clock) {
  const shape = new Surface();
  const back = new THREE.Color(0x263e49);
  const flank = new THREE.Color(0x355359);
  const belly = new THREE.Color(0x162b31);
  const ridge = new THREE.Color(0x345059);
  const jawBone = new THREE.Color(0x212e36);
  const teeth = new THREE.Color(0x8c9b8e);
  const eye = new THREE.Color(0x9bd3cb);
  const skin = (x, up, across) => {
    const tint = flank.clone().lerp(up > 0 ? back : belly, Math.abs(up) * 0.87);
    const grooves = Math.sin(x * 3.9 + up * 8.2 + across * across * 4.5);
    const mottling = Math.sin(x * 5.7 - across * 9.0) * Math.sin(x * 2.4 + up * 14.0);
    return tint.multiplyScalar(0.83 + 0.38 * Math.pow(Math.max(0, up), 5) + 0.12 * grooves + 0.09 * mottling);
  };
  // The head stays above the hinge to leave a sliver of open water between the jaws.
  loft(shape, [
    [-17.2, -0.07, 0.11, 0.01, 0.02], [-15.6, -0.05, 0.08, 0.11, 0.14],
    [-14.14, 0.02, 0.04, 0.20, 0.20], [-12.6, 0.14, 0, 0.31, 0.29],
    [-10.7, 0.13, -0.12, 0.58, 0.50], [-8.7, 0.08, -0.24, 0.91, 0.71],
    [-6.6, -0.13, -0.2, 1.28, 1.06], [-4.6, -0.21, -0.11, 1.61, 1.30],
    [-2.7, -0.18, 0, 1.83, 1.59], [-1.12, -0.08, 0.02, 1.97, 1.79],
    [0.18, 0.03, 0.03, 1.93, 1.83], [1.32, 0.16, 0.03, 1.66, 1.72],
    [2.4, 0.49, 0, 1.32, 1.61], [3.36, 0.65, 0, 1.04, 1.56],
    [4.52, 0.59, 0, 0.81, 1.41], [5.53, 0.35, 0, 0.61, 1.27],
    [6.82, 0.27, 0, 0.49, 1.19], [7.71, 0.23, 0, 0.43, 1.12],
    [8.28, 0.18, 0, 0.27, 0.87], [8.59, 0.17, 0, 0.08, 0.52], [8.68, 0.17, 0, 0.01, 0.03],
  ], 32, skin);
  loft(shape, [
    [1.37, -0.65, 0, 0.12, 0.31], [2.42, -1.02, 0, 0.53, 1.23],
    [3.4, -1.23, 0, 0.45, 1.26], [4.76, -1.28, 0, 0.32, 1.16],
    [5.9, -1.22, 0, 0.25, 1.04], [7.07, -1.06, 0, 0.20, 0.90],
    [7.78, -0.9, 0, 0.15, 0.77], [8.22, -0.77, 0, 0.08, 0.44], [8.34, -0.75, 0, 0.01, 0.03],
  ], 22, (x, up) => jawBone.clone().lerp(flank, Math.max(0, -up) * 0.61));
  fin(shape, [[-7.7, 0.63, 0], [-9.0, 1.05, 0], [-11.2, 1.26, 0],
    [-13.4, 1.46, 0], [-15.93, 1.79, 0], [-17.16, 1.41, 0], [-16.53, 0.48, 0],
    [-17.4, -1.04, 0], [-16.43, -1.39, 0], [-14.75, -0.62, 0], [-11.14, -0.45, 0]],
  [-14.0, 0.31, 0], [0, 0, 0.17], back);
  fin(shape, [[-0.18, 1.19, 0], [-0.76, 1.8, 0], [-1.91, 2.88, 0], [-2.35, 2.98, 0],
    [-2.22, 2.21, 0], [-3.02, 1.91, 0], [-3.45, 1.32, 0], [-5.01, 0.72, 0]],
  [-2.17, 1.59, 0], [0, 0, 0.17], ridge);
  for (let i = 0; i < 7; i++) {
    const x = -3.61 - i * 0.9;
    const y = 0.85 - i * 0.07;
    const spike = 0.64 - i * 0.06;
    fin(shape, [[x + 0.32, y - 0.05, 0], [x, y + spike * 0.63, 0],
      [x - 0.53, y + spike, 0], [x - 0.46, y + spike * 0.25, 0], [x - 0.91, y - 0.11, 0]],
    [x - 0.39, y + spike * 0.14, 0], [0, 0, spike * 0.15], ridge);
  }
  for (const side of [-1, 1]) {
    fin(shape, [[0.41, -0.28, side * 1.38], [-0.56, -0.46, side * 2.22],
      [-1.9, -0.92, side * 3.47], [-3.74, -1.85, side * 4.24], [-3.98, -1.93, side * 3.95],
      [-3.12, -1.44, side * 3.11], [-2.89, -1.47, side * 2.5], [-2.69, -1.17, side * 1.25]],
    [-1.95, -0.9, side * 2.41], [0, 0.16, 0], back);
    fin(shape, [[4.51, 0.82, side * 1.28], [3.77, 1.09, side * 1.47], [2.72, 1.31, side * 1.55],
      [2.16, 0.93, side * 1.57], [2.93, 0.71, side * 1.63], [3.75, 0.65, side * 1.54]],
    [3.23, 0.92, side * 1.57], [0, 0, 0.10], ridge);
    for (let i = 0; i < 5; i++) {
      const x = 1.58 - i * 0.27;
      const z = side * (1.535 - i * 0.039);
      taperedStem(shape, v(x, 0.21, z), v(x - 0.48, -0.56 + i * 0.052, z - side * 0.12),
        0.030, 0.018, belly);
    }
    for (let i = 0; i < 12; i++) {
      const x = 4.08 + i * 0.33;
      const z = side * (0.97 - i * 0.017);
      const length = i % 4 === 1 ? 0.43 - i * 0.014 : 0.21 - i * 0.008;
      const upper = -0.12 + Math.max(0, i - 6) * 0.016;
      taperedStem(shape, v(x, upper, z), v(x - length * 0.44, upper - length, z - side * 0.115),
        length * 0.22, 0.006, teeth);
      const lower = -1.14 + i * 0.024;
      taperedStem(shape, v(x + 0.14, lower, z - side * 0.095), v(x + 0.02, lower + 0.12 + length * 0.23, z - side * 0.16),
        0.042, 0.007, teeth);
    }
  }
  const eyeStart = shape.indices.length;
  for (const side of [-1, 1]) {
    fin(shape, [[3.06, 0.55, side * 1.59], [3.25, 0.57, side * 1.595],
      [3.43, 0.51, side * 1.56], [3.19, 0.44, side * 1.59]],
    [3.23, 0.51, side * 1.625], [0, 0, 0.010], eye);
  }
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.82, side: THREE.DoubleSide,
    emissive: 0x11232a, emissiveIntensity: 0.24,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.reefClock = clock;
    shader.vertexShader = 'uniform float reefClock; varying vec3 predatorSkin;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      predatorSkin = position;
      float taper = max(0., (.7 - position.x) / 18.);
      transformed.z += (taper * .43 + taper * taper * 2.35) * sin(reefClock * 1.28 + position.x * .34);
      transformed.y += taper * .42 * cos(reefClock * 1.08 + position.x * .21);
    `);
    shader.fragmentShader = 'varying vec3 predatorSkin;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 p = predatorSkin;
      float surfaceLit = dot(normal, normalize(mat3(viewMatrix)*vec3(-.25,.94,.18)));
      float rim = smoothstep(.14,.92,surfaceLit);
      float undertow = smoothstep(-.76,.39,surfaceLit);
      float seams = sin(p.x*8.6 + sin(p.y*8.7)*1.45 + abs(p.z)*12.);
      float scales = cos(p.y*31. - sin(p.x*12.)*1.35) * sin(p.x*21. + abs(p.z)*21.5);
      float freckles = pow(max(0.,cos(p.x*3.7 + sin(p.z*7.))*sin(p.y*6.3+p.z*8.6)),4.);
      outgoingLight *= mix(vec3(.41,.57,.70), vec3(1.), undertow)
        * (.96 + .084*seams + .047*scales - .28*freckles);
      outgoingLight += vec3(.024,.068,.084) * rim;
      #include <opaque_fragment>
    `);
  };
  const eyes = new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide,
    emissive: 0x426e72, emissiveIntensity: 0.79,
  });
  const geometry = shape.mesh();
  geometry.addGroup(0, eyeStart, 0);
  geometry.addGroup(eyeStart, geometry.index.count - eyeStart, 1);
  const predator = new THREE.Mesh(geometry, [material, eyes]);
  predator.name = 'Drop-off leviathan';
  predator.scale.set(2.50, 2.68, 1.94);
  predator.visible = false;
  predator.frustumCulled = false;
  root.add(predator);
  return predator;
}

function waterLight(material, clock, under, causticMap, lightThroughWater, night, pelagic, seabed=false) {
  const compile = material.onBeforeCompile;
  const baseKey = material.customProgramCacheKey();
  const causticGain = (material.userData.reefCaustics ?? 1).toFixed(2);
  material.onBeforeCompile = shader => {
    compile.call(material, shader);
    shader.uniforms.causticTime = clock;
    shader.uniforms.reefUnder = under;
    shader.uniforms.causticMap = { value: causticMap };
    shader.uniforms.lightThroughWater = { value: lightThroughWater };
    shader.uniforms.shaftTime = clock;
    shader.uniforms.night = night;
    shader.vertexShader = 'varying vec3 causticPoint;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      vec4 causticVertex = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        causticVertex = instanceMatrix * causticVertex;
      #endif
      causticPoint = (modelMatrix * causticVertex).xyz;
      #include <project_vertex>
    `);
    shader.fragmentShader = 'varying vec3 causticPoint; uniform float causticTime; uniform float reefUnder; uniform sampler2D causticMap;\n'
      + 'uniform float night;\n' + waterScattering + shader.fragmentShader
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= 1.-.74*night;')
      .replace('#include <opaque_fragment>', `
      vec2 causticUV = (causticPoint.xz - causticPoint.y * vec2(.26, -.78)) * ${pelagic ? '.154' : '.31'};
      vec2 sourceDrift = vec2(causticTime * .035, -causticTime * .047);
      float focus = texture2D(causticMap,causticUV + sourceDrift).r;
      float crossFocus = texture2D(causticMap,vec2(-causticUV.y,causticUV.x)*1.26 - sourceDrift*.74).r;
      float weave = max(pow(focus,2.4),pow(crossFocus,4.)*.52);
      float depth = max(0., -causticPoint.y);
      float upward = max(0., dot(normal, normalize(mat3(viewMatrix)*vec3(.16,.95,-.22))));
      float topLight = ${pelagic ? 'smoothstep(.24,.89,upward)' : '.19 + .81*upward'};
      outgoingLight *= mix(vec3(1.), vec3(.28,.65,.90), smoothstep(7.,23.,depth));
      if (reefUnder > .5) {
        float loss = 1.-exp(-length(causticPoint-cameraPosition)*.02);
        outgoingLight *= mix(vec3(1.),vec3(.39,.76,.9),loss);
      }
      outgoingLight += vec3(.23,.36,.41) * ${causticGain} * weave * topLight * exp(-depth * ${pelagic ? '.12' : '.141'}) * mix(.26,1.,reefUnder) * (1.-.91*night);
      #include <opaque_fragment>
    `);
    // The bottom uses elevation-dependent haze. Match it on submerged rock
    // so distant outcrops disappear into the same water as the surrounding sand.
    if (seabed) {
      shader.fragmentShader=underwaterHaze+shader.fragmentShader
        .replace('#include <opaque_fragment>',`
          if (reefUnder>.5) {
            vec3 sight=causticPoint-cameraPosition;
            float bounce=smoothstep(21.,31.,depth)*(.55+.45*upward)*(1.-.85*night);
            outgoingLight+=vec3(.029,.059,.074)*bounce;
            outgoingLight=mix(oceanHaze(normalize(sight).y)*(1.-.64*night),outgoingLight,bottomVisibility(sight));
          }
          #include <opaque_fragment>
        `)
        .replace('#include <fog_fragment>','if (reefUnder<.5) {\n#include <fog_fragment>\n}');
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      if (reefUnder > .5) outgoingLight += scatterTo(causticPoint) * (1.-.94*night);
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey = () => 'underwater-light-' + Number(pelagic) + Number(seabed) + causticGain + baseKey;
}

function bendLeviathan(material, clock) {
  material.onBeforeCompile = shader => {
    shader.uniforms.swimTime = clock;
    shader.vertexShader = 'uniform float swimTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float tail = 1. - smoothstep(-.48,.05,position.x);
      float wave = swimTime * 1.24 + position.x * 12.4;
      transformed.z += (.011*tail + .047*tail*tail) * sin(wave);
      transformed.y += .008*tail*tail*cos(wave*.83);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float top = smoothstep(.08,.95,dot(normal,normalize(mat3(viewMatrix)*vec3(-.25,.94,.18))));
      float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.7);
      outgoingLight += vec3(.026,.085,.12) * top + vec3(.084,.22,.29)*rim*top;
      #include <opaque_fragment>
    `);
  };
}

export function createReef(scene, { causticMap, lightThroughWater, night = { value: 0 }, kelpAtlas = null } = {}) {
  const root = new THREE.Group();
  root.name = 'Reef ecology';
  scene.add(root);
  const random = randomSource();
  const clock = { value: 0 };
  const under = { value: 0 };
  const { anchors, hideLedgeRocks } = createRocks(root, random);
  const cliffCoral = createDropOff(root);
  createCoral(root, [...anchors, ...cliffCoral].filter(anchor => !belowCoralLedge(anchor)), random);
  createKelp(root, anchors.filter(anchor => !belowCoralLedge(anchor)), random, clock, kelpAtlas?.toString());
  const updateCrop = createHarvestKelp(root, clock, kelpAtlas?.toString());
  const swim = createFish(root, random, clock);
  const whale = createWhale(root, clock);
  const abyssal=createAbyssal(root);
  const predator = createPredator(root, clock);
  whale.material.alphaHash=true;
  const sightings=createSightTracking(swimFloor);
  const jellies=createJellies(root,{cay,offshore,bankSite:places.surveyJellies,ground,clock,night,consider:sightings.consider});
  const swordfish=createSwordfish(root,{offshore,ground,clock,consider:sightings.consider,
    finish:material=>waterLight(material,clock,under,causticMap,lightThroughWater,night,true)});
  let predatorHero;
  const hunterMaterials=new Set([predator.material].flat());
  for (const material of hunterMaterials) material.alphaHash=true;
  const materials = new Set();
  root.traverse(object => {
    if (object.isMesh) for (const material of [object.material].flat()) materials.add(material);
  });
  for (const material of materials) waterLight(material, clock, under, causticMap, lightThroughWater, night,
    material === whale.material || material === predator.material[0], material.userData.seabed);
  const load = name => import('./vendor/three/loaders/GLTFLoader.js')
    .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(new URL('./assets/'+name+'.glb', import.meta.url).href));
  let loadCoral = () => load('reef-coral')
    .then(({ scene: colony }) => {
      const bounds = new THREE.Box3().setFromObject(colony);
      const width = bounds.max.x - bounds.min.x;
      if (!Number.isFinite(width) || width <= 0) return;
      const scale = coralLedge.width / width;
      const center = bounds.getCenter(new THREE.Vector3());
      colony.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
      colony.scale.setScalar(scale);
      const ledge = new THREE.Group();
      ledge.name = 'Coral-covered granite ledge';
      ledge.position.set(coralLedge.x, ground(coralLedge.x, coralLedge.z) - .32, coralLedge.z);
      ledge.rotation.y = 1.94;
      ledge.add(colony);
      const finishes = new Set();
      colony.traverse(object => {
        if (object.isMesh) for (const material of [object.material].flat()) finishes.add(material);
      });
      for (const material of finishes) waterLight(material, clock, under, causticMap, lightThroughWater, night, false);
      root.add(ledge);
      for (const [x,z,angle,size] of [[-8,offshore-4,2.2,1.05],[8,offshore-11,.47,1.17],
        [-14,offshore-17,1.02,1.33],[17,offshore+1,3.8,1.29]]) {
        const outcrop = ledge.clone();
        outcrop.position.set(x,ground(x,z)-.39,z);
        outcrop.rotation.y=angle;
        outcrop.scale.setScalar(size);
        root.add(outcrop);
      }
      hideLedgeRocks();
    })
    .catch(() => { /* Keep the procedural reef when the hero mesh is unavailable. */ });
  let loadPredator = () => load('leviathan')
    .then(({ scene: skin }) => {
      const bounds = new THREE.Box3().setFromObject(skin);
      const width = bounds.max.x - bounds.min.x;
      if (!Number.isFinite(width) || width <= 0) return;
      const scale = 35 / width;
      skin.scale.set(scale, scale * .86, scale * .74);
      skin.position.x = 12.5 - bounds.max.x * scale;
      const finishes = new Set();
      skin.traverse(object => {
        if (object.isMesh) for (const material of [object.material].flat()) finishes.add(material);
      });
      for (const material of finishes) {
        bendLeviathan(material, clock);
        waterLight(material, clock, under, causticMap, lightThroughWater, night, true);
        material.alphaHash=true;
        hunterMaterials.add(material);
      }
      predatorHero = new THREE.Group();
      predatorHero.name = 'Leviathan';
      predatorHero.visible = false;
      predatorHero.add(skin);
      root.add(predatorHero);
      predator.visible = false;
    })
    .catch(() => { /* Keep the procedural animal if its textured model is unavailable. */ });
  const habitat = createHabitat(scene,clock,material=>waterLight(material,clock,under,causticMap,lightThroughWater,night,false,true));
  const skiffs = createSkiffs(scene);
  const wildlife=createWildlife(scene,material=>waterLight(material,clock,under,causticMap,lightThroughWater,night,true));
  return {
    surveyFocus:sightings.target,
    update(s) {
      // Keep the procedural reef until the player heads into the water.
      if (loadCoral && (s.wet || s.boat.aboard)) {
        loadCoral();
        loadCoral = null;
      }
      if (loadPredator && (s.boat.aboard || Math.abs(s.z-offshore) < 400)) {
        loadPredator();
        loadPredator = null;
      }
      clock.value = s.elapsed;
      under.value = s.wet && s.y < -.035 ? 1 : 0;
      updateCrop(s);
      const age = s.elapsed - (s.revealTime ?? Infinity);
      habitat(s);
      skiffs(s);
      sightings.begin(s);
      const pass=s.wet && s.y<-.12 && Math.abs(s.z-offshore)<95 ? encounter(age) : null;
      const crab=trenchGiant(s);
      const waking=s.elapsed-s.ambushAt;
      swim(s,sightings.consider,crab?.rise>0 ? crab : pass);
      jellies(s);
      swordfish(s);
      wildlife(s);
      const hunter = predatorHero ?? predator;
      const distance=pass ? Math.hypot(s.x-pass.x,s.z-pass.z) : Infinity;
      const fade=THREE.MathUtils.smoothstep;
      const t=(age+10)%72-10;
      const gap=t<16 ? Math.min(t+10,16-t) : t<40 ? Math.min(t-16,40-t) : Math.min(t-40,62-t);
      const openWater=s.ambushAt===undefined ? 1 : 1-fade(waking,0,.8)+fade(waking,12,14);
      const visibility=pass ? (1-fade(distance,39,62))*fade(gap,0,2.6)*openWater : 0;
      const contrast=fade(-s.y,1.8,4)*visibility;
      whale.visible=pass?.kind==='whale' && visibility>.01;
      whale.material.opacity=visibility;
      hunter.visible=pass?.kind==='hunter' && contrast>.01;
      abyssal(crab,s);
      if (whale.visible) {
        whale.position.copy(pass);
        whale.rotation.set(.025,Math.atan(.06*Math.sin((pass.x/3.95+4)*.17)),.042*Math.sin(age*.44),'YXZ');
        sightings.consider('whale',pass.x,pass.y,pass.z);
      }
      if (!hunter.visible) return;
      const next = leviathanAt(age+.07);
      hunter.position.copy(pass);
      hunter.rotation.set(.035+.04*Math.sin(age*.19),-Math.atan2(next.z-pass.z,next.x-pass.x),
        .029*Math.sin(age*1.16),'YXZ');
      for (const material of hunterMaterials) material.opacity=contrast;
    },
  };
}
