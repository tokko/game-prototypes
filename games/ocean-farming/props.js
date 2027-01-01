import { previewSite } from './workshop-view.js';
import { handTrack } from './fillet-motion.js';
import * as THREE from 'three';
import { places, ground, coast, baits, filletDuration, stillSeconds } from './rules.js';
import { oysterGeometry } from './seafood-shapes.js';

const up = new THREE.Vector3(0, 1, 0);
const box = new THREE.BoxGeometry(1, 1, 1);
const pebble = new THREE.IcosahedronGeometry(1, 1);
const round = new THREE.SphereGeometry(1, 12, 8);
const pipe = new THREE.CylinderGeometry(1, 1, 1, 9);
const limb = new THREE.CylinderGeometry(0.78, 1, 1, 10);
const rim = new THREE.TorusGeometry(1, 0.085, 6, 18);

const matte = (color, options) => new THREE.MeshStandardMaterial({ color, roughness: 0.87, ...options });
const wood = matte(0x986842);
const grain = matte(0x694930);
const cutWood = matte(0xb99464);
const driftwood = matte(0xa2957b);
const steel = matte(0x637279, { metalness: 0.38, roughness: 0.42 });
const iron = matte(0x2a3432);
const enamel = matte(0xf2e5c4);
const blue = matte(0x276068);
const cord = matte(0xcaaa68);
const boardCenter = { x: .89, y: .69, z: .242 };
const boardAngle = -.19;
const stone = [0x625e55, 0x797267, 0x524f49].map(color => grainFinish(matte(color), `
  vec3 p = finishPoint * 38.;
  float stratum = sin(p.y*8.4 + p.z*4.6 + sin(p.x*7.9)*.54);
  float grit = sin(p.x*31.1 + p.y*20.8)*sin(p.y*22.2 + p.z*33.8);
  float soot = smoothstep(.08,.57, finishPoint.y + .08*stratum);
  diffuseColor.rgb *= mix(.44,.94,soot) + .11*grit + .08*stratum;
`));

function grainFinish(material, pattern) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 finishPoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n finishPoint = position;',
    );
    shader.fragmentShader = 'varying vec3 finishPoint;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', '#include <color_fragment>\n' + pattern,
    );
  };
  material.customProgramCacheKey = () => pattern;
  return material;
}

function boardFinish() {
  const loader = new THREE.TextureLoader();
  const load = channel => loader.load(new URL(`./assets/prep-board-${channel}.webp`, import.meta.url).href);
  const map = load('albedo');
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return matte(0xf1dfc2, {
    map, normalMap: load('normal'), normalScale: new THREE.Vector2(.47,.47), roughnessMap: load('roughness'),
  });
}

for (const material of [wood, cutWood, grain]) {
  grainFinish(material, `
    float grainLine = finishPoint.z + .005*sin(finishPoint.x*17.+finishPoint.z*39.)
      + .0021*cos(finishPoint.x*42.+finishPoint.z*105.);
    float grainLayer = .43*sin(grainLine*247.) + .31*sin(grainLine*532.+finishPoint.x*8.)
      + .26*sin(grainLine*776. - finishPoint.x*3.);
    float pores = pow(max(0.,sin(grainLine*612.)),10.)*pow(max(0.,cos(finishPoint.x*58.+grainLine*111.)),6.);
    diffuseColor.rgb *= .94 + .067*grainLayer + .047*sin(finishPoint.x*7. + finishPoint.z*24.) - .12*pores;
  `);
}

const gloveRubber = grainFinish(matte(0x264856, { roughness: .56 }), `
  vec3 p = finishPoint * 890.;
  float stipple = sin(p.x+sin(p.z*.84))*sin(p.y+p.z*.8);
  float wear = .5+.5*sin(p.z*.023+p.y*.037)*sin(p.x*.031-p.z*.039);
  diffuseColor.rgb *= .77 + .16*wear + .037*stipple;
`);
const gloveBack = grainFinish(matte(0x527079, { roughness: .76 }), `
  vec3 p = finishPoint * 725.;
  float weave = cos(p.x+p.z*.27)*cos(p.y+p.z*.83);
  diffuseColor.rgb *= .86 + .15*weave + .10*sin(p.z*.137+p.y*.043);
`);
const waxedCanvas = grainFinish(matte(0x6b6852, { roughness: .73 }), `
  vec3 p = finishPoint * 910.;
  float yarn = sin(p.x+p.z*.19) * sin(p.z+p.y*.81);
  float wear = sin(p.x*.066+p.z*.049)*sin(p.y*.027-p.z*.031);
  diffuseColor.rgb *= .79 + .1*wear + .12*yarn;
`);
const knit = grainFinish(matte(0x4c5a53), `
  vec3 p = finishPoint * 345.;
  diffuseColor.rgb *= .82 + .14*cos(p.x+p.y*.45)*sin(p.z+p.y*.41);
`);
const dishEnamel = grainFinish(matte(0xf1e8cf, { roughness: .36 }), `
  float radius = length(vec2(finishPoint.x,finishPoint.z/.77));
  float trim = smoothstep(.260,.270,radius);
  float smallChip = pow(max(0.,sin(finishPoint.x*150.+finishPoint.z*113.)),18.) * .16;
  diffuseColor.rgb *= mix(vec3(1.),vec3(.055,.16,.19),trim*(1.-smallChip));
`);

function mesh(parent, geometry, material, x, y, z, width, height, depth) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.scale.set(width, height, depth);
  parent.add(object);
  return object;
}

function bar(parent, from, to, radius, material, shape = pipe) {
  const start = new THREE.Vector3(...from);
  const axis = new THREE.Vector3(...to).sub(start);
  const length = axis.length();
  start.addScaledVector(axis, 0.5);
  const object = mesh(parent, shape, material, start.x, start.y, start.z, radius, length, radius);
  object.quaternion.setFromUnitVectors(up, axis.normalize());
  return object;
}

function loft(rings, sides = 17, segments = 20, folds = 0) {
  const centers = new THREE.CatmullRomCurve3(rings.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const radii = new THREE.CatmullRomCurve3(rings.map(([, , , width, height]) => new THREE.Vector3(width, height, 0)));
  const positions = [], indices = [];
  const guide = Math.abs(centers.getTangent(.5).y) > .95 ? new THREE.Vector3(1, 0, 0) : up;
  for (let row = 0; row <= segments; row++) {
    const t = row / segments;
    const p = centers.getPoint(t);
    const tangent = centers.getTangent(t);
    const across = new THREE.Vector3().crossVectors(tangent, guide).normalize();
    const normal = new THREE.Vector3().crossVectors(across, tangent);
    const radius = radii.getPoint(t);
    for (let i = 0; i < sides; i++) {
      const a = i * Math.PI * 2 / sides;
      const pleat = 1 + folds * (Math.sin(t*46 + .8*Math.sin(a*2 + t*8)) * Math.pow(Math.sin(Math.PI*t), 1.4)
        + .43*Math.sin(a*4 - t*6));
      const point = p.clone().addScaledVector(across, Math.cos(a)*Math.max(.0005, radius.x)*pleat)
        .addScaledVector(normal, Math.sin(a)*Math.max(.0005, radius.y)*pleat);
      positions.push(point.x, point.y, point.z);
      if (row) {
        const previous = (row - 1) * sides + i;
        const next = (row - 1) * sides + (i + 1) % sides;
        indices.push(previous, previous+sides, next, next, previous+sides, next+sides);
      }
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  return shape;
}

function sleeve(parent, from, to, width = .061, cuffSurface = knit) {
  const start = new THREE.Vector3(...from);
  const wrist = new THREE.Vector3(...to);
  const axis = wrist.clone().sub(start).normalize();
  const at = (t, x, y, wide, high) => [...start.clone().lerp(wrist, t).add(new THREE.Vector3(x, y, 0)), wide, high];
  const cloth = [at(0,0,0,width*1.14,width*.92), at(.24,.004,-.011,width*1.16,width*.93),
    at(.58,.006,-.007,width*.93,width*.8),at(.83,.002,-.006,width*.78,width*.7),
    [...wrist.clone().addScaledVector(axis,-.033),width*.66,width*.57]];
  mesh(parent, loft(cloth, 24, 28, .115), waxedCanvas, 0,0,0,1,1,1);
  if (!cuffSurface) return;
  const cuff = [[...wrist.clone().addScaledVector(axis,-.043),width*.90,width*.78],
    [...wrist.clone().addScaledVector(axis,-.029),width*.83,width*.72],
    [...wrist.clone().addScaledVector(axis,.009),width*.68,width*.60],
    [...wrist.clone().addScaledVector(axis,.017),width*.57,width*.50]];
  mesh(parent, loft(cuff, 22, 12, .035), cuffSurface, 0,0,0,1,1,1);
}

function glove(parent, x, y, z, sign, rotation, curl = .65) {
  const hand = new THREE.Group();
  hand.position.set(x, y, z);
  hand.rotation.set(...rotation, 'YXZ');
  parent.add(hand);
  mesh(hand, loft([[0,0,.057,.027,.019],[0,.002,.034,.034,.023],[sign*.003,.004,.01,.042,.024],
    [sign*.002,.002,-.018,.046,.023],[0,-.001,-.034,.039,.017],[0,0,-.044,.023,.009]], 24, 22),
    gloveRubber, 0,0,0,1,1,1);
  const patchShape = loft([[0,.016,.046,.019,.004],[0,.022,.021,.031,.006],[sign*.002,.023,-.01,.036,.006],
    [0,.017,-.035,.029,.004],[0,.013,-.042,.016,.001]], 19, 16);
  mesh(hand, patchShape, gloveBack, 0,0,0,1,1,1);
  for (let i = 0; i < 4; i++) {
    const across = sign * (-.032 + i * .0215);
    const reach = [.057, .065, .061, .048][i];
    const bend = curl * (.77 + i*.09);
    const radius = [.0116,.0114,.0103,.0095][i];
    const knuckle = -.028 + (i === 3 ? .008 : 0);
    const shape = loft(curl>1.3 ? [
      [across,.002,knuckle,radius*1.12,radius*1.03],
      [across,.001,-.054,radius*1.08,radius],
      [across,-.016,-.065,radius,radius],
      [across,-.038,-.06,radius,radius*.98],
      [across,-.045,-.04,radius*.96,radius*.94],
      [across,-.036,-.025,radius*.81,radius*.78],
      [across,-.03,-.022,.003,.003],
    ] : [
      [across,.002,knuckle,radius*1.12,radius*1.03],
      [across*1.055,.005,knuckle-reach*.29,radius,radius*.96],
      [across*1.08,-bend*.014,knuckle-reach*.61,radius*.92,radius*.82],
      [across*1.09,-bend*.036,knuckle-reach*(.93-bend*.13),radius*.78,radius*.74],
      [across*1.07,-bend*.043,knuckle-reach*(1-bend*.19),radius*.47,radius*.45],
      [across*1.06,-bend*.044,knuckle-reach*(1.021-bend*.2),.001,.001],
    ], 15, 20);
    mesh(hand, shape, gloveRubber, 0,0,0,1,1,1);
  }
  const thumb = loft([[sign*-.029,-.006,.023,.017,.017],[sign*-.049,-.003,.009,.015,.013],
    [sign*-.059,-.012,-.009,.013,.012],[sign*(-.057+curl*.015),-.023,-.025,.011,.009],
    [sign*(-.052+curl*.019),-.026,-.036,.008,.007],[sign*(-.049+curl*.02),-.025,-.04,.001,.001]], 16, 20);
  mesh(hand, thumb, gloveRubber, 0,0,0,1,1,1);
  const wrist = new THREE.Vector3(0,0,.054).applyEuler(hand.rotation).add(hand.position);
  return wrist.toArray();
}

function profile(parent, points, material) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  geometry.computeVertexNormals();
  return mesh(parent, geometry, material, 0, 0, 0, 1, 1, 1);
}

function anchor(scene, x, z, yaw = 0) {
  const group = new THREE.Group();
  group.position.set(x, ground(x, z), z);
  group.rotation.y = yaw;
  scene.add(group);
  return group;
}

// Flatten static assemblies into one draw per shared material. Moving and transparent parts stay separate.
function bake(parent, build, shadows = []) {
  const parts = new THREE.Group();
  build(parts);
  parts.updateMatrixWorld(true);
  const materials = new Map();

  parts.traverse(object => {
    if (!object.isMesh) return;
    const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
    geometry.applyMatrix4(object.matrixWorld);
    if (!materials.has(object.material)) materials.set(object.material, []);
    materials.get(object.material).push(geometry);
  });

  for (const [material, geometries] of materials) {
    const geometry = new THREE.BufferGeometry();
    for (const name of ['position', 'normal']) {
      const length = geometries.reduce((sum, part) => sum + part.attributes[name].array.length, 0);
      const array = new Float32Array(length);
      let offset = 0;
      for (const part of geometries) {
        const values = part.attributes[name].array;
        array.set(values, offset);
        offset += values.length;
      }
      geometry.setAttribute(name, new THREE.BufferAttribute(array, 3));
    }
    for (const part of geometries) part.dispose();
    const object = new THREE.Mesh(geometry, material);
    object.castShadow = shadows.includes(material);
    object.receiveShadow = object.castShadow;
    parent.add(object);
  }
}

function contactShadow(parent, x, z, width, depth, opacity) {
  const material = new THREE.ShaderMaterial({
    uniforms: { opacity: { value: opacity } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float opacity; varying vec2 vUv;
      void main(){float a=1.-smoothstep(.12,.5,length(vUv-.5)); gl_FragColor=vec4(.16,.095,.045,a*opacity);}`,
  });
  const geometry = new THREE.PlaneGeometry(width, depth, 6, 6);
  geometry.rotateX(-Math.PI/2);
  geometry.translate(x, 0, z);
  const positions = geometry.attributes.position;
  const point = new THREE.Vector3();
  for (let i=0; i<positions.count; i++) {
    parent.localToWorld(point.fromBufferAttribute(positions,i));
    positions.setY(i, ground(point.x,point.z) - parent.position.y + .023);
  }
  mesh(parent, geometry, material, 0,0,0,1,1,1);
}

function closeShadow(parent, x, y, z, width, depth, opacity) {
  const shadow = new THREE.ShaderMaterial({
    uniforms: { opacity: { value: opacity } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 p; void main(){p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float opacity; varying vec2 p;
      void main(){gl_FragColor=vec4(.15,.105,.068,pow(max(0.,1.-length(p-.5)*2.),1.56)*opacity);}`,
  });
  mesh(parent, new THREE.PlaneGeometry(width,depth), shadow, x,y,z,1,1,1).rotation.x = -Math.PI/2;
}

function placeBait(scene) {
  const { x, z } = places.bait;
  const group = anchor(scene, x + .59, z - .39, 0.12);
  const kelp = [matte(0x54522a, { side: THREE.DoubleSide }), matte(0x6a6536, { side: THREE.DoubleSide }),
    matte(0x78523e, { side: THREE.DoubleSide })];
  bake(group, parts => {
    bar(parts, [-0.74, 0.01, -0.07], [0.76, 0.14, 0.33], 0.12, driftwood, limb);
    bar(parts, [0.29, 0.09, 0.19], [0.6, 0.13, -0.24], 0.055, driftwood, limb);
    bar(parts, [-0.45, 0.06, 0.02], [0.37, 0.2, 0.25], 0.013, cutWood);
    for (let i = 0; i < 30; i++) {
      const x0 = Math.sin(i * 2.67) * 0.71;
      const z0 = Math.cos(i * 2.09) * 0.38;
      const curl = Math.sin(i * 0.84) * 0.24;
      const leaf = 0.12 + (i % 5) * 0.045;
      const root = [x0, 0.09 + z0 * 0.23, z0];
      const left = [x0 + curl - 0.04, root[1] + 0.075, z0 - leaf * 0.43];
      const right = [x0 + curl + 0.04, root[1] + 0.051, z0 - leaf * 0.38];
      const tip = [x0 + curl * 1.7, root[1] + 0.03, z0 - leaf];
      profile(parts, [root, left, right, left, tip, right], kelp[i % kelp.length]);
    }
    for (let i = 0; i < 8; i++) {
      const shell = mesh(parts, round, i % 2 ? enamel : cutWood, Math.sin(i * 2.4) * 0.92,
        0.07 + Math.cos(i * 2.4) * 0.05, 0.41 + Math.cos(i * 2.4) * 0.18, 0.041, 0.027, 0.065);
      shell.rotation.y = i;
    }
  }, [driftwood]);
  contactShadow(group, 0, 0.15, 2.05, 1.17, 0.29);
}

function placeFishingMarker(scene) {
  const { x, z } = places.fish;
  const group = anchor(scene, x, z, -0.28);
  const red = matte(0xad5335);
  bake(group, parts => {
    bar(parts, [-0.83, 0.06, 0.23], [0.67, 0.25, 0.38], 0.22, driftwood, limb);
    bar(parts, [0.65, 0.247, 0.377], [0.674, 0.25, 0.381], 0.159, cutWood);
    bar(parts, [-0.62, 0.25, 0.3], [0.57, 0.38, 0.42], 0.025, cutWood);
    for (let i = 0; i < 5; i++) {
      const tie = mesh(parts, rim, cord, -0.38 + i * 0.028, 0.131 + i * 0.004, 0.27, 0.211, 0.211, 0.18);
      tie.rotation.y = Math.PI / 2 - 0.1;
    }
    bar(parts, [-0.58, 0.04, -0.28], [-0.65, 0.83, -0.32], 0.052, wood, limb);
    const marker = mesh(parts, round, red, -0.682, 0.66, -0.265, 0.095, 0.132, 0.087);
    marker.rotation.z = -0.18;
    mesh(parts, pipe, enamel, -0.681, 0.668, -0.262, 0.092, 0.068, 0.084).rotation.z = -0.13;
  }, [driftwood, wood]);
  contactShadow(group, 0, 0.31, 2.35, 1.05, 0.32);
}

function fishBody(perch, prepared, rows=56, sides=42) {
  // Nose, gill plate, shoulder, midsection and caudal peduncle.
  const sections = [
    [-.265,-.015,.007,.013],[-.245,-.006,.032,.024],[-.213,.004,.054,.034],
    [-.165,.004,.077,.044],[-.102,.003,.094,.051],[-.035,.001,.097,.054],
    [.037,-.004,.081,.048],[.105,-.008,.057,.036],[.159,-.008,.034,.023],
    [.207,-.005,.014,.013],[.223,-.004,.012,.008],
  ];
  const body = new THREE.CatmullRomCurve3(sections.map(([x, y, height]) => new THREE.Vector3(x, y, height)));
  const thickness = new THREE.CatmullRomCurve3(sections.map(([x,,, width]) => new THREE.Vector3(x, width, 0)));
  const position = [], uv = [], index = [];
  for (let row = 0; row <= rows; row++) {
    const { x, y, z: height } = body.getPoint(row/rows);
    const { y: width } = thickness.getPoint(row/rows);
    for (let side = 0; side <= sides; side++) {
      const u = (x + .265) / .488, v = side / sides;
      const angle = v * Math.PI * 2;
      const cut = ((u-.52)/.29)**2 + ((v-.285)/.13)**2;
      const floor = prepared ? .012 * (1-THREE.MathUtils.smoothstep(cut,.53,1.04)) : 0;
      const belly = Math.sin(angle) * width * (1 + .11*Math.cos(angle));
      position.push(x, (y + Math.cos(angle) * height) * (perch ? .74 : 1), belly - floor);
      uv.push(u,v);
      if (row && side) {
        const i = row * (sides + 1) + side;
        const j = i - sides - 1;
        index.push(j - 1, j, i - 1, j, i, i - 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const bodies = [fishBody(false,false), fishBody(true,false), fishBody(false,true), fishBody(true,true)];
const fishArtReady = { value: 0 };
const fishArt = new THREE.TextureLoader().load(new URL('./assets/fish-flanks.webp',import.meta.url).href,
  () => { fishArtReady.value = 1; });
fishArt.colorSpace = THREE.SRGBColorSpace;
fishArt.anisotropy = 4;

function fishSkin(cooked, perch, prepared) {
  const material = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: cooked ? 0 : .16,
    roughness: cooked ? .46 : .34, clearcoat: cooked ? .15 : .40, clearcoatRoughness: cooked ? .37 : .29 });
  material.onBeforeCompile = shader => {
    const tile = cooked ? 2 : perch ? 3 : prepared ? 1 : 0;
    shader.uniforms.fishArt = { value: fishArt };
    shader.uniforms.fishArtReady = fishArtReady;
    shader.vertexShader = 'varying vec2 skinUV; varying float skinHeight;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n skinUV = uv; skinHeight = position.y;',
    );
    shader.fragmentShader = 'varying vec2 skinUV; varying float skinHeight; uniform sampler2D fishArt; uniform float fishArtReady;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 uv = skinUV;
      float back = cos(uv.y * 6.283185);
      float side = abs(sin(uv.y * 6.283185));
      vec2 pattern = uv * vec2(63.,43.);
      float stripe = floor(pattern.y);
      vec2 cell = fract(vec2(pattern.x + mod(stripe,2.)*.5, pattern.y)) - .5;
      float arc = abs(length(vec2((cell.x+.23)*.83,cell.y*.96))-.44);
      float scaleEdge = (1.-smoothstep(.02,.068,arc))*smoothstep(.15,.23,uv.x);
      float fleck = fract(sin(dot(floor(pattern),vec2(23.37,49.12)))*2893.24);
      float marbling = sin(uv.x*76.+sin(uv.y*118.))*cos(uv.y*152.-uv.x*35.);
      float lateral = exp(-65.*abs(back-.12+.27*uv.x));
      vec3 silver = mix(vec3(.65,.67,.58),vec3(.045,.15,.17),smoothstep(-.7,.86,back));
      silver += side * vec3(.08,.14,.18) * (.54+.46*sin(uv.x*12.));
      silver += lateral * vec3(.10,.10,.043);
      float browning = clamp(.4 + .25*marbling + .24*fleck + .12*sin(uv.y*38.+uv.x*10.),0.,1.);
      vec3 bronzed = mix(vec3(.11,.037,.015),vec3(.70,.40,.19),browning);
      bronzed += (1.-smoothstep(-.84,.18,back))*vec3(.18,.12,.065);
      float sear = pow(max(0.,sin(uv.x*45.+back*.99 + .34*marbling + .31*sin(uv.y*14.))),18.)
        * smoothstep(.19,.35,uv.x) * (1.-smoothstep(.70,.83,uv.x)) * side;
      bronzed *= 1. - .56*sear;
      vec3 skin = ${cooked ? 'bronzed' : perch ? 'silver * vec3(1.,.86,.52) * (.84 + .16*sin(uv.x*45.)*side)' : 'silver'};
      skin *= .80 + .16*fleck + scaleEdge*.29;
      vec2 cutUV = (uv - vec2(.52,.285)) / vec2(.29,.13);
      float cutBoundary = dot(cutUV, cutUV);
      float cut = ${prepared ? '1.-smoothstep(.89,1.018,cutBoundary+.045*marbling)' : '0.'};
      vec3 flesh = mix(vec3(.26,.093,.056),vec3(.73,.38,.24),smoothstep(.01,.50,1.-cutBoundary));
      float fiber = pow(abs(sin(uv.x*174.+back*6.+1.7*back*back+.22*sin(uv.y*88.))),8.);
      flesh += mix(vec3(.012,.008,0.),vec3(.13,.10,.079),fiber) * (.57+.43*marbling);
      vec2 tile = vec2(${tile%2}.,${1-Math.floor(tile/2)}.);
      vec2 face = vec2(uv.x,mix(.51,.49,uv.x)+skinHeight/${perch ? '.171' : '.217'});
      vec4 flank = texture2D(fishArt,(tile+vec2(.01)+clamp(face,0.,1.)*.98)*.5);
      float faceCoverage = fishArtReady*smoothstep(.23,.65,side)*smoothstep(.24,.79,flank.a)
        * ${perch && prepared ? '(.84-.79*cut)' : perch && cooked ? '.68' : '.93'};
      float flankDetail = dot(flank.rgb,vec3(.2126,.7152,.0722));
      vec3 photographic = flank.rgb * ${cooked ? 'vec3(.89,.82,.69)' : 'vec3(.91,.97,.99)'};
      diffuseColor.rgb *= mix(mix(skin,flesh,cut),photographic,faceCoverage);
    `).replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      roughnessFactor *= mix(mix(.97 - scaleEdge*.24 + fleck*.17,.79+.1*fiber,cut),
        .56 + .57*(1.-sqrt(flankDetail)),faceCoverage);
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      float relief = mix(scaleEdge,flankDetail,faceCoverage*.69);
      vec3 grainNormal = dFdx(vViewPosition) * dFdy(relief) - dFdy(vViewPosition) * dFdx(relief);
      normal = normalize(normal + grainNormal * (.62 * (1.-cut)));
    `);
  };
  material.customProgramCacheKey = () => 'fish-' + Number(cooked) + Number(perch) + Number(prepared);
  return material;
}

export function createBreamAppearance() {
  const shape=fishBody(false,false,25,20);
  shape.rotateY(Math.PI);
  return { shape, finish: fishSkin(false,false,false) };
}

const finishByStage = new Map();
function createFish(parent, cooked = false, perch = false, prepared = false) {
  const fish = new THREE.Group();
  const key = Number(cooked) * 4 + Number(prepared) * 2 + Number(perch);
  if (!finishByStage.has(key)) finishByStage.set(key, fishSkin(cooked, perch, prepared));
  mesh(fish, bodies[Number(perch) + Number(prepared)*2], finishByStage.get(key), 0, 0, 0, 1, 1, 1);
  const dorsal = grainFinish(matte(cooked ? 0x936643 : perch ? 0x8b794a : 0x577e81,
    { side: THREE.DoubleSide, roughness: .53 }), `
    float fiber = sin(finishPoint.x*290. + finishPoint.y*570. + 2.8*sin(finishPoint.y*58.));
    diffuseColor.rgb *= .83 + .11*fiber + .11*sin(finishPoint.y*71.);
  `);
  const ray = matte(cooked ? 0x533728 : 0x33474a);
  const eye = matte(cooked ? 0x211c13 : 0x121914, { roughness: 0.11 });
  const iris = matte(cooked ? 0x8c6c4a : 0xa39a67, { roughness: 0.28, metalness: .19 });
  bake(fish, parts => {
    const tail = [[.304,.063,.002],[.285,.045,.009],[.270,.021,.012],[.259,-.004,.012],
      [.27,-.026,.006],[.283,-.044,-.001],[.300,-.059,-.006]];
    const root = [.198,-.006,0];
    profile(parts, tail.slice(1).flatMap((point,i)=>[root,tail[i],point]), dorsal);
    const top = [[-.149,.068,0],[-.119,.094,.006],[-.102,.111,.008],[-.073,.121,.011],[-.044,.121,.012],
      [-.016,.116,.012],[.017,.107,.012],[.054,.091,.010],[.084,.078,.007],[.133,.050,0]];
    for (let i=1;i<top.length;i++) {
      const previous = top[i-1], point = top[i];
      const base = [point[0]-.009,point[1]*.73,point[2]-.01];
      profile(parts,[previous,point,base,previous,base,[previous[0]-.009,previous[1]*.73,previous[2]-.01]],dorsal);
      if (i%2) bar(parts,base,point,.0008,ray,limb);
    }
    for (const side of [-1, 1]) {
      mesh(parts, round, iris, -.217, .019, side*.031, .012, .012, .0057);
      mesh(parts, round, eye, -.219, .020, side*.035, .0088, .009, .0042);
      const mouth = [[-.259,-.011,side*.014],[-.249,-.016,side*.023],[-.237,-.016,side*.027]];
      const gill = [[-.192,.047,side*.030],[-.178,.031,side*.038],[-.175,.009,side*.042],
        [-.183,-.016,side*.038],[-.195,-.036,side*.029]];
      for (const seam of [mouth,gill]) {
        const curve = new THREE.CatmullRomCurve3(seam.map(point=>new THREE.Vector3(...point)));
        mesh(parts,new THREE.TubeGeometry(curve,12,seam===mouth?.0014:.0016,6),ray,0,0,0,1,1,1);
      }
      if (!prepared) {
        const hinge = [-.15,-.013,side*.043];
        const fin = [[-.129,-.009,side*.045],[-.072,-.033,side*.053],[-.049,-.067,side*.048],
          [-.086,-.054,side*.047],[-.111,-.037,side*.044]];
        profile(parts,fin.slice(1).flatMap((point,i)=>[hinge,fin[i],point]),dorsal);
      }
    }
    for (let i = 0; i < tail.length; i++) bar(parts,[.205,-.005,.004],tail[i],.0011,ray,limb);
  });
  parent.add(fish);
  return fish;
}

function plate(parent) {
  bake(parent, parts => {
    const dish = new THREE.LatheGeometry([
      [.01,.009],[.16,.009],[.187,.017],[.23,.032],[.264,.047],[.28,.044],[.276,.053],
      [.259,.055],[.218,.041],[.173,.024],[.01,.021],
    ].map(points => new THREE.Vector2(...points)), 36);
    mesh(parts, dish, dishEnamel, 0, 0, 0, 1, 1, .77);
  });
}

function placeCrate(scene) {
  const group = anchor(scene, places.crate.x, places.crate.z, .24);
  const fallback = new THREE.Group();
  group.add(fallback);
  const canvas = matte(0x42635c);
  const crate = matte(0xa78a59);
  bake(fallback, parts => {
    mesh(parts, box, crate, 0, 0.214, 0, 0.97, 0.43, 0.55);
    for (const x of [-0.453, 0.453]) {
      for (const z of [-0.258, 0.258]) mesh(parts, box, wood, x, 0.231, z, 0.105, 0.46, 0.1);
    }
    for (const z of [-0.284, 0.284]) {
      for (let i = 0; i < 3; i++) mesh(parts, box, i % 2 ? wood : cutWood, 0, 0.088 + i * 0.141, z, 0.87, 0.132, 0.024);
    }
    for (let i = 0; i < 4; i++) mesh(parts, box, i % 2 ? wood : cutWood, -0.366 + i * 0.244, 0.448, 0, 0.232, 0.043, 0.57);
    for (const x of [-0.34, 0.34]) {
      mesh(parts, box, canvas, x, 0.475, 0, 0.066, 0.03, 0.59);
      mesh(parts, box, canvas, x, 0.349, 0.296, 0.066, 0.227, 0.017);
      mesh(parts, box, steel, x, 0.327, 0.313, 0.076, 0.056, 0.022);
    }
    const bag = mesh(parts, round, canvas, 0.139, 0.52, -0.05, 0.285, 0.086, 0.16);
    bag.rotation.y = -0.15;
    for (let i = 0; i < 4; i++) {
      const coil = mesh(parts, rim, cord, -0.255, 0.481 + i * 0.023, 0.02, 0.136, 0.115, 0.106);
      coil.rotation.set(-Math.PI / 2 + i * 0.035, 0, i * 0.58);
    }
  }, [crate, wood, cutWood]);
  contactShadow(group, 0, 0, 1.65, 1.29, .68);

  import('./vendor/three/loaders/GLTFLoader.js')
    .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(new URL('./assets/supply-crate.glb', import.meta.url).href))
    .then(({ scene: crateModel }) => {
      const bounds = new THREE.Box3().setFromObject(crateModel);
      const size = bounds.getSize(new THREE.Vector3());
      if (!Number.isFinite(size.x) || size.x <= 0) return;
      const center = bounds.getCenter(new THREE.Vector3());
      const holder = new THREE.Group();
      holder.scale.setScalar(1.3 / size.x);
      crateModel.position.sub(new THREE.Vector3(center.x, bounds.min.y, center.z));
      crateModel.traverse(part => {
        if (!part.isMesh) return;
        part.castShadow = true;
        part.receiveShadow = true;
      });
      holder.add(crateModel);
      group.add(holder);
      fallback.visible = false;
    })
    .catch(() => { /* The starter kit remains visible if its optional model cannot load. */ });
}

function placeSleepingBag(scene) {
  const { x, z } = places.sleep;
  const bedroll = anchor(scene, x, z, .37);
  const shell = grainFinish(matte(0xa6522c,{roughness:.71}),`
    float weave = sin(finishPoint.x*930.)*sin(finishPoint.z*1143.);
    float shade = sin(finishPoint.z*39. + .53*sin(finishPoint.x*17.));
    diffuseColor.rgb *= .90 + .059*weave + .085*shade;
  `);
  const lining = matte(0x5b594b);
  const mat = matte(0x4c6052);
  bake(bedroll, parts => {
    mesh(parts,loft([[0,.035,-1.05,.12,.02],[0,.043,-.88,.41,.039],[0,.043,.94,.40,.039],
      [0,.038,1.04,.10,.018]],24,20),mat,0,0,0,1,1,1);
    mesh(parts,loft([[0,.075,-.98,.11,.016],[0,.10,-.79,.27,.078],[0,.11,-.36,.31,.080],
      [0,.11,.15,.34,.076],[0,.11,.51,.36,.078],[0,.10,.70,.12,.024]],28,42,.06),
    shell,0,0,0,1,1,1);
    mesh(parts,round,lining,0,.115,.80,.31,.078,.23);
    mesh(parts,round,shell,0,.105,.95,.325,.048,.095);
    for (const z of [-.61,-.37,-.13,.11,.35]) {
      const width = .245 + (z+.61)*.10;
      for (let i=0; i<10; i++) {
        const x = (i-4.5)*width/5.3;
        const y = .112 + .072*Math.sqrt(1-(x/width)**2);
        bar(parts,[x,y,z],[x+.013,y,z+.003],.0018,lining);
      }
    }
    bar(parts,[.277,.129,-.65],[.343,.138,.53],.007,lining);
    mesh(parts,box,steel,.338,.15,.53,.022,.011,.035);
  },[shell,lining,mat]);
  contactShadow(bedroll,0,0,1.05,2.4,.48);
}

function placeStill(scene) {
  const { x, z } = places.still;
  const group = anchor(scene, x, z, 0.12);
  const fresh = new THREE.MeshBasicMaterial({ color: 0x8ddfdd, transparent: true, opacity: 0.78 });
  const cupWall = new THREE.MeshStandardMaterial({ color: 0xa2d3cc, transparent: true, opacity: .53,
    roughness: 0.27, metalness: 0.06, side: THREE.DoubleSide, depthWrite: false });
  const plastic = new THREE.MeshPhysicalMaterial({ color: 0xe2efdf, roughness: .19, metalness: .02,
    transparent: true, opacity: .20, side: THREE.DoubleSide, depthWrite: false, clearcoat: .94 });
  const lip = matte(0xd8e6dc,{ roughness: .35, metalness: .08 });
  const saltwater = matte(0x294746, { roughness: 0.31, metalness: 0.10 });
  const enamelTray = grainFinish(matte(0x647774, { roughness: .49, metalness: .28 }), `
    vec3 p = finishPoint;
    float mottle = sin(p.x*48.+sin(p.y*66.))*cos(p.y*57.-p.z*62.);
    float worn = smoothstep(.18,.94,mottle + .22*sin(p.x*119.+p.z*135.));
    float scratch = pow(max(0.,sin(p.x*183. + p.y*7. + p.z*17.)),21.)
      * smoothstep(.61,.96,sin(p.x*5.-p.z*21.));
    diffuseColor.rgb *= .74 + .15*mottle;
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.31,.28,.22),worn*.46 + scratch*.13);
  `);
  const assembled = new THREE.Group();
  group.add(assembled);

  const roundedTray = (hw, hd, radius) => {
    const shape = new THREE.Shape();
    shape.moveTo(-hw + radius,-hd);
    shape.lineTo(hw-radius,-hd); shape.quadraticCurveTo(hw,-hd,hw,-hd+radius);
    shape.lineTo(hw,hd-radius); shape.quadraticCurveTo(hw,hd,hw-radius,hd);
    shape.lineTo(-hw+radius,hd); shape.quadraticCurveTo(-hw,hd,-hw,hd-radius);
    shape.lineTo(-hw,-hd+radius); shape.quadraticCurveTo(-hw,-hd,-hw+radius,-hd);
    shape.closePath();
    return shape;
  };
  const pan = roundedTray(.736,.53,.105);
  pan.holes.push(roundedTray(.683,.475,.081));
  const trayWall = new THREE.ExtrudeGeometry(pan,{depth:.115,bevelEnabled:true,bevelSize:.011,
    bevelThickness:.006,bevelSegments:2,curveSegments:5});
  const trayBottom = new THREE.ExtrudeGeometry(roundedTray(.723,.519,.097),{
    depth:.052,bevelEnabled:true,bevelSize:.006,bevelThickness:.004,bevelSegments:2,curveSegments:5,
  });
  bake(group, parts => {
    for (const x of [-0.61, 0.61]) mesh(parts, box, driftwood, x, 0.066, 0, 0.16, 0.145, 1.14);
    mesh(parts,trayBottom,enamelTray,0,.123,0,1,1,1).rotation.x = -Math.PI/2;
    mesh(parts,trayWall,enamelTray,0,.174,0,1,1,1).rotation.x = -Math.PI/2;
    for (const x of [-.738,.738]) {
      bar(parts,[x,.236,-.138],[x+Math.sign(x)*.079,.238,-.111],.012,steel);
      bar(parts,[x+Math.sign(x)*.079,.238,-.111],[x+Math.sign(x)*.079,.238,.111],.012,steel);
      bar(parts,[x+Math.sign(x)*.079,.238,.111],[x,.236,.138],.012,steel);
    }
  }, [enamelTray, driftwood]);

  const corners = [[-0.736, 0.606, -0.524], [0.736, 0.606, -0.524], [0.736, 0.53, 0.524], [-0.736, 0.53, 0.524]];
  const lowPoint = [0.035, .431, .083];
  const brine=mesh(assembled,box,saltwater,0,.207,0,1.35,.04,.939);
  const crust=new THREE.Group();
  assembled.add(crust);
  const crystal=matte(0xdcd6c1,{roughness:.88});
  bake(crust,parts=>{
    for (let i=0;i<78;i++) {
      const px=.618*Math.sin(i*12.49), pz=(i%2 ? -.38 : .38)+.053*Math.cos(i*7.3);
      mesh(parts,box,crystal,px,.19,pz,.022+.037*(i%4),.017+.007*(i%3),.026+.02*(i%3)).rotation.y=i;
    }
  });
  const bucket=new THREE.Group();
  group.add(bucket);
  bucket.position.set(.995,-.018,.14);
  mesh(bucket,new THREE.CylinderGeometry(.166,.132,.307,20,1,true),enamelTray,0,.16,0,1,1,1);
  mesh(bucket,pipe,enamelTray,0,.014,0,.134,.028,.134);
  mesh(bucket,rim,lip,0,.313,0,.164,.164,.164).rotation.x=-Math.PI/2;
  mesh(bucket,new THREE.TorusGeometry(.17,.007,6,20,Math.PI),steel,0,.274,0,1,1,1);
  bake(assembled, parts => {
    corners.forEach((corner, index) => {
      const next = corners[(index + 1) % corners.length];
      bar(parts, [corner[0], 0.206, corner[2]], corner, 0.022, driftwood);
      bar(parts, corner, next, 0.018, cutWood);
      for (let i = 0; i < 3; i++) {
        mesh(parts, pipe, cord, corner[0], corner[1] - i * 0.024, corner[2], 0.039, 0.014, 0.039);
      }
    });
    const weight = mesh(parts, pebble, stone[1], lowPoint[0], lowPoint[1] + .018, lowPoint[2], .064, .034, .052);
    weight.rotation.y = 1.8;
    mesh(parts, pipe, enamel, lowPoint[0], 0.231, lowPoint[2], 0.146, 0.025, 0.146);
    mesh(parts, rim, lip, lowPoint[0], 0.352, lowPoint[2], 0.145, 0.145, 0.13).rotation.x = -Math.PI / 2;
  });
  mesh(assembled, new THREE.CylinderGeometry(1, 0.83, 1, 18, 1, true), cupWall,
    lowPoint[0], 0.293, lowPoint[2], 0.141, 0.12, 0.141);
  const creases = [];
  const sheet = profile(assembled, corners.flatMap((corner, index) => {
    const next = corners[(index+1)%4];
    const crease = corner.map((value,axis) => (value + next[axis]) * .5 - (axis===1 ? .018 : 0));
    creases.push(crease);
    return [corner,lowPoint,crease,crease,lowPoint,next];
  }),plastic);
  sheet.renderOrder = 2;
  const water = mesh(assembled, pipe, fresh, lowPoint[0], 0.238, lowPoint[2], 0.124, 0.004, 0.124);
  const drop = mesh(assembled, round, fresh, lowPoint[0], 0.389, lowPoint[2], 0.018, 0.028, 0.018);
  const condensate = new THREE.InstancedMesh(round, fresh, 22);
  const bead = new THREE.Object3D();
  for (let i = 0; i < condensate.count; i++) {
    const side = i % corners.length;
    const inward = .12 + (i*7%22)*.036;
    const edge = corners[side].map((value, axis) =>
      THREE.MathUtils.lerp(value, corners[(side + 1) % corners.length][axis], 0.26 + (i % 3) * 0.17));
    if (i%3===0) edge.splice(0,3,...creases[side]);
    bead.position.set(...lowPoint.map((value, axis) => THREE.MathUtils.lerp(value, edge[axis], inward)));
    bead.position.y -= 0.013;
    bead.scale.setScalar(0.008 + i % 3 * 0.002);
    bead.updateMatrix();
    condensate.setMatrixAt(i, bead.matrix);
  }
  assembled.add(condensate);
  const locate=previewSite(group,'still');
  return s => {
    locate(s);
    const filled=s.still==='ready' ? 1 : s.still==='working' ? s.distill/stillSeconds : 0;
    bucket.visible=!s.bucket;
    brine.visible=s.still==='working';
    brine.scale.y=.047*(1-filled);
    brine.position.y=.18+brine.scale.y*.5;
    crust.visible=filled>.8;
    water.visible = filled > 0.01;
    water.position.y = 0.237 + 0.055 * filled;
    water.scale.y = 0.11 * filled;
    const drip = (s.distill * 2.3) % 1;
    drop.visible = s.still === 'working' && drip > 0.24;
    drop.position.y = lowPoint[1] - .019 - .146 * drip * drip;
    condensate.visible = s.still === 'ready' || (s.still === 'working' && s.distill > 1);
  };
}

function fireFlames(parent) {
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, strength: { value: 0.5 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float time; uniform float strength; varying vec2 vUv;
      void main(){
        vec2 uv = vUv;
        float rise = uv.y / strength;
        float wave = sin(uv.y * 8.5 - time * 8.) * (rise * .15) + sin(time * 11.) * rise * .04;
        float taper = pow(max(1. - rise, 0.), .64);
        float center = abs(uv.x - (.5 + wave));
        float flame = (1. - smoothstep(.10 * taper, .48 * taper + .001, center)) * taper;
        flame *= smoothstep(0., .09, rise);
        vec3 color = mix(vec3(1.,.61,.12), vec3(.79,.13,.015), rise);
        color += vec3(.35,.25,.07) * (1.-smoothstep(0., .20, center)) * max(0., 1.-rise);
        gl_FragColor = vec4(color, flame * .83);
      }`,
  });
  const geometry = new THREE.PlaneGeometry(1, 1);
  for (let i = 0; i < 4; i++) {
    const flame = mesh(parent, geometry, material, Math.sin(i * 3.8) * 0.16, 0.425, Math.cos(i * 1.49) * 0.14,
      0.34 + i * 0.025, 0.65, 1);
    flame.rotation.y = i * 1.57 + 0.32;
  }
  return material.uniforms;
}

function catchVariants(parent, cooked = false, prepared = false) {
  const group = new THREE.Group();
  parent.add(group);
  const bream = createFish(group, cooked, false, prepared);
  const perch = createFish(group, cooked, true, prepared);
  return { group, show(fish) {
    bream.visible = fish === 'Sea bream';
    perch.visible = fish === 'Sand perch';
  } };
}

function placeFire(scene, boardSurface) {
  const { x, z } = places.fire;
  const group = anchor(scene, x, z, 0.21);
  const embers = matte(0x654127, { emissive: 0xaa3e0e, emissiveIntensity: 0.56 });
  const char = matte(0x473025);
  const ash = matte(0x685044);
  const hearthStone = new THREE.IcosahedronGeometry(1, 2);
  const vertices = hearthStone.attributes.position;
  for (let i=0; i<vertices.count; i++) {
    const x = vertices.getX(i);
    const y = vertices.getY(i);
    const z = vertices.getZ(i);
    const weathering = .97 + .16*Math.sin(x*5+z*2.7)*Math.sin(z*4.6-y*3.1);
    vertices.setXYZ(i, x*weathering+.12*y, Math.max(-.71,Math.min(.62,y*weathering))+.16*x, z*weathering);
  }
  hearthStone.computeVertexNormals();
  const ashGround = grainFinish(matte(0x4e3e32), `
    vec3 p = finishPoint*37.;
    float cinder = .5+.5*sin(p.x*19. + sin(p.z*18.)) * sin(p.z*27.+p.x*13.);
    diffuseColor.rgb *= .58 + .68*cinder;
  `);
  const grate = grainFinish(matte(0x514b42, { roughness: .53, metalness: .31 }), `
    float heat = exp(-8.*dot(finishPoint.xz,finishPoint.xz));
    float flake = sin(finishPoint.x*136. + finishPoint.y*90.) * cos(finishPoint.z*151.);
    diffuseColor.rgb *= .71 + .14*flake;
    diffuseColor.rgb += heat * vec3(.12,.046,.017) * (.8 + .2*flake);
  `);
  bake(group, parts => {
    mesh(parts, hearthStone, ashGround, 0, 0.018, 0, 0.64, 0.047, 0.60);
    for (let i = 0; i < 11; i++) {
      const angle = i * Math.PI * 2 / 11 + .13*Math.sin(i*2.1);
      const radius = .50 + .041*Math.sin(i*2.7);
      const rock = mesh(parts, hearthStone, stone[i % stone.length], Math.cos(angle) * radius, 0.083 + Math.sin(i) * 0.027,
        Math.sin(angle) * radius, 0.17 + i % 3 * 0.029, 0.134 + i % 4 * 0.043, 0.18 + (i % 3) * 0.026);
      rock.rotation.set(.38*Math.sin(i*1.7), i * 1.83, .23*Math.cos(i*1.4));
    }
    for (let i = 0; i < 18; i++) {
      const radius = .13 + (i % 7) * .057;
      mesh(parts, pebble, i%4 ? ash : embers, Math.sin(i*2.4)*radius, .044, Math.cos(i*2.4)*radius,
        .041+i%3*.01, .023+(i%4)*.009, .036+i%3*.012);
    }
    for (let i = 0; i < 6; i++) {
      const angle = i * 2.4;
      const x = Math.cos(angle) * 0.38;
      const z = Math.sin(angle) * 0.37;
      bar(parts, [x, 0.095, z], [-x * 0.48, 0.23, -z * 0.49], 0.079, i % 2 ? wood : char, limb);
      mesh(parts, pebble, embers, -x * 0.22, 0.154 + (i % 3) * 0.018, -z * 0.29, 0.092, 0.071, 0.094);
    }
    for (const x of [-0.37, 0.37]) {
      for (const z of [-0.27, 0.27]) bar(parts, [x * 1.3, 0.073, z * 1.37], [x, 0.393, z], 0.025, grate);
      bar(parts, [x, 0.396, -0.29], [x, 0.396, 0.29], 0.015, grate);
    }
    for (let i = 0; i < 7; i++) bar(parts, [-0.41, 0.397, -0.274 + i * 0.087], [0.41, 0.397, -0.274 + i * 0.087], 0.012, grate);
  }, [...stone, grate, wood]);
  const benchFallback = new THREE.Group();
  group.add(benchFallback);
  bake(benchFallback, parts => {
    // Two braced trestles keep the wet board clear of sand and embers.
    for (const x of [.64,1.14]) {
      for (const z of [.06,.43]) {
        const inner = THREE.MathUtils.lerp(z, boardCenter.z, .19);
        bar(parts, [x, -.035, z], [x, .64, inner], .035, wood, box);
      }
      bar(parts, [x,.32,.084], [x,.32,.405], .027, cutWood, box);
      bar(parts, [x,.63,.091], [x,.63,.393], .041, wood, box);
    }
    bar(parts, [.64,.33,.239], [1.14,.33,.239], .034, wood, box);
  }, [wood, cutWood]);
  import('./vendor/three/loaders/GLTFLoader.js')
    .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(new URL('./assets/camp-prep-bench.glb', import.meta.url).href))
    .then(({ scene: bench }) => {
      const bounds = new THREE.Box3().setFromObject(bench);
      const size = bounds.getSize(new THREE.Vector3());
      if (Math.min(size.x,size.y,size.z) <= 0 || !Number.isFinite(size.x + size.y + size.z)) return;
      const center = bounds.getCenter(new THREE.Vector3());
      const surfaceY = boardCenter.y - .020;
      const modelSurface = bounds.max.y - size.y*.010;
      bench.scale.set(1.09/size.x,(surfaceY+.20)/(modelSurface-bounds.min.y),.65/size.z);
      bench.position.set(-center.x*bench.scale.x, surfaceY-modelSurface*bench.scale.y, -center.z*bench.scale.z);
      const holder = new THREE.Group();
      holder.name = 'Weathered camp prep bench';
      holder.position.set(boardCenter.x+.045,0,boardCenter.z+.035);
      holder.rotation.y = boardAngle;
      holder.add(bench);
      bench.traverse(part => {
        if (part.isMesh) {
          part.castShadow = true;
          part.receiveShadow = true;
        }
      });
      const saltJar = new THREE.LatheGeometry([
        [.005,0],[.052,0],[.062,.018],[.062,.058],[.057,.082],
        [.051,.087],[.049,.080],[.049,.058],[.034,.021],[.005,.014],
      ].map(p => new THREE.Vector2(...p)), 28);
      const glaze = grainFinish(matte(0xb9a892,{roughness:.43}), `
        vec3 p = finishPoint * 76.;
        float streaks = pow(max(0.,cos(p.x*3.4 + p.z*4.2 + sin(p.y*2.7))),8.);
        float foot = smoothstep(.003,.024,finishPoint.y);
        diffuseColor.rgb *= mix(.64,.99,foot) - .18*streaks;
      `);
      mesh(holder,saltJar,glaze,.431,surfaceY,-.195,1,1,1);
      mesh(holder,pipe,matte(0xa6a198),.431,surfaceY+.056,-.195,.044,.008,.044);
      const scoop = mesh(holder,round,cutWood,.424,surfaceY+.067,-.207,.035,.008,.023);
      scoop.rotation.z = .19;
      bar(holder,[.410,surfaceY+.075,-.191],[.393,surfaceY+.096,-.115],.008,cutWood);
      closeShadow(holder,.43,surfaceY+.003,-.195,.17,.14,.72);
      group.add(holder);
      benchFallback.visible = false;
    })
    .catch(() => { /* Keep the braced support if the bench mesh is unavailable. */ });
  const campBoard = mesh(group, box, [cutWood,cutWood,boardSurface,cutWood,cutWood,cutWood],
    boardCenter.x, boardCenter.y, boardCenter.z, .72, .04, .414);
  campBoard.rotation.y = boardAngle;
  campBoard.receiveShadow = true;
  campBoard.castShadow = true;
  const campKnife = new THREE.Group();
  campKnife.position.y = boardCenter.y - .17;
  group.add(campKnife);
  bake(campKnife, parts => {
    mesh(parts, box, steel, 1.006, 0.218, 0.387, 0.161, 0.018, 0.051).rotation.y = 0.34;
    bar(parts, [0.887, 0.224, 0.43], [0.952, 0.224, 0.41], 0.023, grain, limb);
  });
  const plateAtFire = new THREE.Group();
  plateAtFire.position.set(-0.88, 0.052, 0.25);
  plate(plateAtFire);
  group.add(plateAtFire);

  const raw = catchVariants(group);
  const prepared = catchVariants(group, false, true);
  const cooked = catchVariants(plateAtFire, true);
  cooked.group.position.y = 0.065;
  cooked.group.rotation.x = -1.19;
  const shellfishPlate=new THREE.Group(), shellfishGrill=new THREE.Group();
  plateAtFire.add(shellfishPlate);
  group.add(shellfishGrill);
  shellfishGrill.position.y=.457;
  const shell=oysterGeometry(), oysterShell=matte(0xb7af8c), oysterFood=matte(0xd2a36f,{roughness:.48});
  for (const dish of [shellfishPlate,shellfishGrill]) {
    for (const side of [-1,1]) {
      mesh(dish,shell,oysterShell,side*.075,.069,-.021*side,.138,.135,.137).rotation.y=side*.82;
      mesh(dish,round,oysterFood,side*.073,.102,-.019*side,.045,.013,.046).rotation.y=side*.82;
    }
  }
  const flame = fireFlames(group);
  const glow = new THREE.PointLight(0xff9951, 2.2, 4.1, 2);
  glow.position.set(0, .39, 0);
  group.add(glow);
  const boardBounce = new THREE.PointLight(0xffa065, 0, 2.05, 2);
  boardBounce.position.set(.13,.62,.20);
  group.add(boardBounce);
  contactShadow(group, .26, .105, 2.6, 1.65, .66);

  return (s, showingPreparation) => {
    raw.show(s.fish);
    const rations=s.crew.rationLeft>0;
    const repeat=s.phase==='farm' && (!!s.campMeal || rations);
    const shells=repeat && (rations ? s.crew.rationKind : s.mealKind)==='oysters';
    const fish=repeat ? 'Sea bream' : s.fish;
    prepared.show(fish);
    cooked.show(fish);
    const grill = s.phase === 'grilling' || s.campMeal==='cooking' || rations;
    raw.group.visible = s.phase === 'caught';
    raw.group.position.set(boardCenter.x, boardCenter.y + .071, boardCenter.z);
    raw.group.rotation.set(-1.4, -0.19, 0.04);
    prepared.group.visible = (s.phase === 'prepared' && !showingPreparation) || (grill && !shells);
    campKnife.visible = !showingPreparation;
    campBoard.visible = !showingPreparation;
    prepared.group.position.set(grill ? 0 : boardCenter.x, grill ? .454 : boardCenter.y + .071, grill ? 0 : boardCenter.z);
    prepared.group.rotation.set(grill ? -0.95 : -1.4, grill ? 0.05 : -0.19, 0.04);
    plateAtFire.visible = s.phase === 'meal' && !s.dining || s.campMeal==='ready';
    cooked.group.visible = plateAtFire.visible && !shells;
    shellfishGrill.visible=grill && shells;
    shellfishPlate.visible=shells && s.campMeal==='ready';
    flame.time.value = s.elapsed;
    flame.strength.value = (grill ? 0.91 : 0.63) + 0.075 * Math.sin(s.elapsed * 7.3);
    glow.intensity = (s.sunset * 3.1 + 1.32) * (.93 + .07 * Math.cos(s.elapsed * 17));
    boardBounce.intensity = (showingPreparation ? .65 : .26) * (.91 + .09*Math.sin(s.elapsed*13.4));
  };
}

function makeFishing(scene, camera) {
  const rig = new THREE.Group();
  camera.add(rig);
  const cork = matte(0xba8d56);
  const corkGrain = matte(0x665437);
  const reel = matte(0x28444c, { metalness: 0.35, roughness: 0.41 });
  const rodTip = new THREE.Vector3(0.035, 0.135, -2.25);

  bake(rig, parts => {
    const rod = new THREE.CatmullRomCurve3([new THREE.Vector3(0.31, -0.44, -0.68),
      new THREE.Vector3(0.273, -0.235, -0.91), new THREE.Vector3(0.21, -0.061, -1.31),
      new THREE.Vector3(0.121, 0.07, -1.71), rodTip]);
    for (let i = 0; i < 14; i++) {
      const radius = 0.013 * (1 - 0.79 * i / 14);
      bar(parts, rod.getPointAt(i / 14).toArray(), rod.getPointAt((i + 1) / 14).toArray(), radius, iron, limb);
    }
    bar(parts, [0.311, -0.43, -0.683], [0.284, -0.28, -0.848], 0.033, cork, limb);
    const handleBase = new THREE.Vector3(0.311, -0.43, -0.683);
    const handleTop = new THREE.Vector3(0.284, -0.28, -0.848);
    const handleAxis = new THREE.Vector3().subVectors(handleTop, handleBase).normalize();
    const side = new THREE.Vector3(1, 0, 0).cross(handleAxis).normalize();
    const forward = new THREE.Vector3().crossVectors(handleAxis, side).normalize();
    for (let i = 0; i < 30; i++) {
      const step = ((i * 13) % 31) / 31;
      const turn = 2.4 * i;
      const radius = 0.033 * (1 - 0.22 * step);
      const p = handleBase.clone().lerp(handleTop, step).addScaledVector(side, Math.sin(turn) * radius)
        .addScaledVector(forward, Math.cos(turn) * radius);
      mesh(parts, pebble, corkGrain, p.x, p.y, p.z, 0.0015, 0.0017, 0.0018);
    }
    for (const percent of [0.32, 0.52, 0.74, 0.9]) {
      const p = rod.getPointAt(percent);
      const ring = mesh(parts, rim, steel, p.x, p.y - 0.015, p.z, 0.015, 0.015, 0.021);
      ring.rotation.x = 0.43;
    }
    bar(parts, [0.285, -0.306, -0.83], [0.232, -0.367, -0.831], 0.018, steel);
    bar(parts, [0.232, -0.405, -0.826], [0.235, -0.321, -0.883], 0.039, reel, limb);
    bar(parts, [0.235, -0.323, -0.887], [0.236, -0.302, -0.902], 0.034, steel);
    for (let i = 0; i < 5; i++) {
      const ring = mesh(parts, rim, i === 4 ? steel : blue, 0.235, -0.348 + i * 0.008, -0.865 - i * 0.006,
        0.034 + (i === 4 ? 0.004 : 0), 0.035, 0.023);
      ring.rotation.x = 0.98;
    }

    const wrist = glove(parts,.341,-.377,-.712,1,[.46,.75,-.72],1.2);
    // Wrap the near knuckles around the cork, perpendicular to its axis.
    for(let i=0;i<4;i++) {
      const t=.28+i*.097;
      const at=handleBase.clone().lerp(handleTop,t);
      const finger=[[.043,.012,.014],[.027,.029,.035],[.001,.031,.039],[-.021,.021,.028],[-.026,.004,.013]];
      const points=finger.map(([x,y,z],j)=>[at.x+x,at.y+y,at.z+z,j===4 ? .006 : .011,j===4 ? .007 : .010]);
      mesh(parts,loft(points,10,9),gloveRubber,0,0,0,1,1,1);
    }
    sleeve(parts,[.513,-.714,-.43],wrist,.064);
  });

  // Bend the shaft and its line guides together under the fish's pull.
  const shaft=[];
  rig.traverse(part=>{
    if (!part.isMesh) return;
    const pos=part.geometry.attributes.position;
    for (let i=0;i<pos.count;i++) {
      const t=(-pos.getZ(i)-.93)/1.32;
      if (t>0) shaft.push([pos,i,pos.getY(i),t*t]);
    }
  });
  const crank=new THREE.Group();
  crank.position.set(.204,-.375,-.849);
  rig.add(crank);
  bar(crank,[.018,0,0],[-.018,-.054,0],.009,steel);
  bar(crank,[-.018,-.054,0],[-.058,-.054,0],.015,iron);
  const left=new THREE.Group();
  const forearm=new THREE.Group();
  camera.add(left,forearm);
  // Origin inside the curled fingers. The same grip can move from crank to leader.
  const gripRotation=new THREE.Euler(.44,-.71,.56,'YXZ');
  const palm=new THREE.Vector3(0,.024,.044).applyEuler(gripRotation);
  const wrist=new THREE.Vector3(),elbow=new THREE.Vector3(),armAxis=new THREE.Vector3(0,0,-1);
  bake(left,parts=>wrist.fromArray(glove(parts,...palm.toArray(),-1,[.44,-.71,.56],1.48)));
  bake(forearm,parts=>sleeve(parts,[0,0,0],[0,0,-.52],.076));
  const leader=new THREE.Vector3(),knob=new THREE.Vector3(-.043,-.054,0);
  const through=new THREE.Vector3();
  const hauling=catchVariants(scene);
  const catchLight=new THREE.PointLight(0xffecc9,.85,2.4);
  catchLight.position.set(-.36,.18,-.34);
  camera.add(catchLight);
  hauling.group.name='Shore catch';
  const spray=new THREE.InstancedMesh(pebble,new THREE.MeshBasicMaterial({color:0xc2f4ff,transparent:true,opacity:.84,depthWrite:false}),70);
  spray.renderOrder=5;
  const droplet=new THREE.Object3D();
  spray.frustumCulled=false;
  scene.add(spray);
  const float = new THREE.Group();
  float.scale.setScalar(1.7);
  scene.add(float);
  const red = matte(0xf04a27, { emissive: 0xb32c0a, emissiveIntensity: 0.36, roughness: 0.39 });
  bake(float, parts => {
    mesh(parts, round, enamel, 0, 0.009, 0, 0.074, 0.07, 0.074);
    mesh(parts, round, red, 0, 0.059, 0, 0.063, 0.06, 0.063);
    bar(parts, [0, 0.079, 0], [0, 0.2, 0], 0.015, red);
  });
  const rippleMaterial = new THREE.MeshBasicMaterial({ color: 0xe4f6df, transparent: true,
    opacity: 0.7, side: THREE.DoubleSide, depthWrite: false });
  const ripple = mesh(scene, new THREE.RingGeometry(0.93, 1, 36), rippleMaterial, 0, 0.042, 0, 1, 1, 1);
  ripple.rotation.x = -Math.PI / 2;
  const lineGeometry = new THREE.BufferGeometry();
  lineGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24), 3).setUsage(THREE.DynamicDrawUsage));
  const line = new THREE.Line(lineGeometry, new THREE.LineBasicMaterial({ color: 0xd8d7ba,
    transparent: true, opacity: 0.64 }));
  line.frustumCulled = false;
  scene.add(line);
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const point = new THREE.Vector3();

  return s => {
    const active = s.phase === 'line' && !s.wet;
    rig.visible = active;
    catchLight.visible=active;
    float.visible = active;
    ripple.visible = active;
    line.visible = active;
    if (!active) {
      hauling.group.visible=spray.visible=left.visible=forearm.visible=false;
      return;
    }

    const f=s.line, age=f.time, stage=f.stage;
    const aim=stage==='aim', flight=stage==='flight', bite=stage==='bite';
    const fight=stage==='fight', lift=stage==='lift';
    const castDistance=aim ? 0 : flight ? THREE.MathUtils.smoothstep(age,.09,.84) : 1;
    const tug=fight ? f.tension : bite ? .31+.16*Math.cos(age*12) : 0;
    const rise=lift ? THREE.MathUtils.smoothstep(age,0,1.22) : 0;
    const load=aim ? .04+f.power*.32 : flight ? .4*(1-THREE.MathUtils.smoothstep(age,0,.33)) : 0;
    const flex=load*.75+tug*.77+rise*.16;
    const swing=Math.sin(s.cast*1.9);
    for (const [pos,index,y,weight] of shaft) {
      pos.setY(index,y-weight*flex);
      pos.needsUpdate=true;
    }
    crank.rotation.x=f.turns*Math.PI*2;
    left.visible=forearm.visible=fight || lift;
    const takeLine=lift ? THREE.MathUtils.smoothstep(age,.25,1.10) : 0;
    const recoil=fight ? .045*Math.sin(age*10.4)*tug : 0;
    rig.position.x = Math.min(0,camera.aspect-.82)*.55+.08*rise;
    rig.position.y=.10-.083*rise+recoil*.53;
    rig.rotation.set(load+.15*tug+recoil+.33*rise+.015*Math.sin(s.cast*2.8),
      swing*.018-.085*rise,-.04*tug+.02*swing);
    rig.localToWorld(from.copy(rodTip).setY(rodTip.y-flex));
    const distance=THREE.MathUtils.lerp(1.7,7.3+f.power*6.4,castDistance);
    const lineOut=THREE.MathUtils.lerp(distance,Math.max(3.2,s.z-coast(s.x)+.88),f.progress);
    const x=s.x+.14+swing*(fight ? .58 : .086);
    const z=s.z-lineOut;
    const bounce=Math.max(0,Math.sin(s.cast*10))*(bite ? .235 : .024);
    float.position.set(x,.04+2.88*Math.sin(castDistance*Math.PI)-bounce,z);
    if (aim || flight) {
      point.copy(from); point.y-=.53;
      float.position.lerp(point,1-castDistance);
    }
    float.rotation.z=bite ? swing*.53 : swing*.09;
    float.visible=!lift;
    float.scale.setScalar(1.05+.65*castDistance);
    ripple.position.set(x,.085,z);
    ripple.visible=!aim && !flight && (!lift || age<.87);
    const outgoing=lift ? Math.min(1,age/.87) : (age*(bite || fight ? 1.9 : .95))%1;
    ripple.scale.setScalar(.15+outgoing*(lift ? 1.4 : bite || fight ? .84 : .52));
    rippleMaterial.opacity=(1-outgoing)*(bite || fight || lift ? .83 : .32);
    to.copy(float.position).y+=.29;
    hauling.group.visible=lift;
    spray.visible=lift || fight || bite || (stage==='wait' && age<.56);
    if (lift) {
      hauling.show(baits[s.bait]);
      const fish=hauling.group;
      const wobble=Math.sin(age*13.4)*(.30-.135*rise)+.068*Math.sin(age*26);
      fish.position.set(x,-.24,z);
      point.set(-Math.min(.224,camera.aspect*.25),-.054+.032*Math.sin(age*5.2),-1.04);
      fish.position.lerp(camera.localToWorld(point),rise);
      fish.rotation.set(wobble*.46,.51*Math.sin(age*6.9)+.11,-Math.PI/2+wobble,'YXZ');
      fish.localToWorld(to.set(-.259,-.01,0));
    }
    if (left.visible) {
      // Attach to the actual rotating handle. As the catch rises, pinch the line
      // above the mouth and route both line segments through that same point.
      camera.worldToLocal(crank.localToWorld(left.position.copy(knob)));
      leader.copy(to);
      if (lift) {
        camera.worldToLocal(leader);
        leader.y+=.148;
        leader.z+=.12;
        left.position.lerp(leader,takeLine);
        left.position.x-=.19*Math.sin(Math.PI*takeLine);
      }
      left.rotation.set(-.38*takeLine,-.22*takeLine,.18+.28*takeLine);
      left.scale.setScalar(1.06+.21*takeLine);
      elbow.set(-.42-.36*takeLine,-.48+.47*takeLine,-.32);
      forearm.position.copy(elbow);
      left.localToWorld(through.copy(wrist));
      camera.worldToLocal(through).sub(elbow);
      forearm.scale.z=through.length()/.52;
      forearm.quaternion.setFromUnitVectors(armAxis,through.normalize());
      camera.localToWorld(leader.copy(left.position));
    }
    if (spray.visible) {
      for (let j=0;j<spray.count;j++) {
        const a=j*2.4,drip=lift && age>.73 && j<14;
        const t=drip ? (age+j*.067)%.48 : lift ? age-j%6*.044 : (age+j*.057)%.64;
        if (drip) {
          droplet.position.copy(hauling.group.position);
          droplet.position.x+=.057*Math.cos(a+t);
          droplet.position.y-=.14+.09*Math.sin(a)+t*t*3.4;
          droplet.scale.set(.003,.011,.003);
        } else {
          const r=t*(.48+j%7*.16);
          const height=.025+t*((lift ? 2.45 : 1.26)+j%5*.52-6.1*t);
          droplet.position.set(x+Math.cos(a)*r,height,z+Math.sin(a)*r);
          const size=height>0 && t>=0 ? (lift ? .015 : .022)*(1+.43*Math.cos(a)) : 0;
          droplet.scale.set(size,size*(2.1+.65*Math.sin(a)),size);
        }
        droplet.updateMatrix();
        spray.setMatrixAt(j,droplet.matrix);
      }
      spray.instanceMatrix.needsUpdate=true;
    }
    const positions = lineGeometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const amount = i / (positions.count - 1);
      point.lerpVectors(from, to, amount);
      if (takeLine>.66) {
        const pinch=THREE.MathUtils.smoothstep(takeLine,.66,.985);
        if (i<=5) through.lerpVectors(from,leader,i/5);
        else through.lerpVectors(leader,to,(i-5)/2);
        point.lerp(through,pinch);
      }
      point.y -= Math.sin(amount * Math.PI) * (lift ? 0 : bite || fight ? .015 : .18);
      positions.setXYZ(i, point.x, point.y, point.z);
    }
    positions.needsUpdate = true;
  };
}

function makeMeal(camera) {
  const rig = new THREE.Group();
  camera.add(rig);
  plate(rig);
  closeShadow(rig,-.048,.026,.004,.38,.16,.78);
  const served = catchVariants(rig, true);
  served.group.position.set(-.042,.061,.018);
  served.group.scale.setScalar(.85);
  served.group.rotation.x = -1.21;
  const cupBody = new THREE.LatheGeometry([
    [.001,0],[.041,0],[.05,.014],[.056,.087],[.054,.093],[.05,.092],[.047,.082],[.042,.02],[.001,.02],
  ].map(p => new THREE.Vector2(...p)), 30);
  const cupSurface = grainFinish(matte(0x44686a,{roughness:.34,metalness:.23,side:THREE.DoubleSide}), `
    float chips = pow(max(0.,sin(finishPoint.x*521. + finishPoint.z*914.)),18.);
    chips *= pow(max(0.,sin(finishPoint.y*557. - finishPoint.x*94.)),9.);
    diffuseColor.rgb *= mix(.73,1.05,smoothstep(.002,.026,finishPoint.y));
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.29,.30,.27),chips*.61);
  `);
  const mug = new THREE.Group();
  mug.position.set(.178,.033,-.084);
  rig.add(mug);
  closeShadow(rig,.178,.026,-.084,.14,.12,.68);
  mesh(mug,cupBody,cupSurface,0,0,0,1,1,1);
  mesh(mug,pipe,matte(0x68a1ad,{roughness:.18,metalness:.10}),0,.074,0,.049,.004,.049);
  mesh(mug,rim,enamel,0,.093,0,.054,.054,.041).rotation.x=-Math.PI/2;
  const cupHandle = new THREE.TorusGeometry(.026,.005,7,18,4.2);
  const handleMesh = mesh(mug,cupHandle,cupSurface,.046,.05,0,1.05,1,1);
  handleMesh.rotation.z = -2.1;
  const steam = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 wisp; void main() {
      wisp=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader: `uniform float time; varying vec2 wisp; void main() {
      float x = wisp.x-.5-.22*wisp.y*sin(7.*wisp.y-time*3.1);
      float body = exp(-x*x*54.)*smoothstep(0.,.26,wisp.y)*(1.-smoothstep(.48,1.,wisp.y));
      body *= .57+.43*sin(wisp.y*11.-time*2.7);
      gl_FragColor=vec4(.9,.91,.86,body*.15);
    }`,
  });
  const wisp = new THREE.PlaneGeometry(1,1);
  for (const x of [-.091,.056]) mesh(rig,wisp,steam,x,.19,-.038,.073,.19,1);
  const gripFallback = new THREE.Group();
  rig.add(gripFallback);
  bake(gripFallback, parts => {
    for (const side of [-1, 1]) {
      const wrist = glove(parts,side*.303,.003,side < 0 ? .091 : .116,side,[.46,side*.34,-side*.43],.91);
      sleeve(parts,[side*.442,-.24,side < 0 ? .38 : .46],wrist);
    }
  });
  import('./vendor/three/loaders/GLTFLoader.js')
    .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(new URL('./assets/meal-grip-pair.glb', import.meta.url).href))
    .then(({ scene }) => {
      scene.traverse(part => {
        if (part.isMesh) part.material.color.setScalar(1.35);
      });
      bake(scene, parts => {
        sleeve(parts,[-.428,-.247,.41],[-.328,-.031,.143]);
        sleeve(parts,[.418,-.247,.44],[.318,-.031,.158]);
      });
      rig.add(scene);
      gripFallback.visible = false;
    })
    .catch(() => { gripFallback.visible = true; });
  return s => {
    const time = s.dining;
    rig.visible = time > 0 && !s.served;
    if (!rig.visible) return;
    steam.uniforms.time.value = s.elapsed;
    served.show(s.fish);
    const lift = THREE.MathUtils.smoothstep(time, 0, 0.42);
    const lower = THREE.MathUtils.smoothstep(time, 1.24, 2.54);
    rig.scale.setScalar(.94 * THREE.MathUtils.clamp(camera.aspect + .26,.62,1));
    rig.position.set(0,-.75 + lift*.34 - lower*.58,-1.03 + lift*.10);
    rig.rotation.x = .07 + lift*.13;
    mug.rotation.x = -rig.rotation.x - camera.rotation.x;
  };
}

const prepCanvas = grainFinish(matte(0x736958, { roughness: .87 }), `
  float linen = sin(finishPoint.x*1240.+finishPoint.z*135.) * sin(finishPoint.y*1250.+finishPoint.z*147.);
  float wear = sin(finishPoint.x*43. + finishPoint.z*29.) * cos(finishPoint.y*68.-finishPoint.z*17.);
  diffuseColor.rgb *= .93 + .059*linen + .075*wear;
`);

function makePrepForearm(parent) {
  const arm = new THREE.Group();
  arm.visible = false;
  parent.add(arm);
  const cloth = [
    [0,0,0,.082,.071],[.008,-.009,-.21,.077,.065],[.013,-.012,-.44,.064,.055],
    [.008,-.008,-.68,.051,.043],[.003,-.002,-.86,.043,.036],[0,0,-.965,.033,.028],
  ];
  const band = [[0,0,-.90,.041,.035],[0,0,-.945,.041,.035],
    [0,0,-1.01,.032,.027],[0,0,-1.035,.030,.025]];
  mesh(arm,loft(cloth,24,32,.135),prepCanvas,0,0,0,1,1,1);
  mesh(arm,loft(band,24,12,.037),knit,0,0,0,1,1,1);
  return arm;
}

function makePreparation(scene, boardSurface) {
  const rig = new THREE.Group();
  const fire = places.fire;
  rig.position.set(fire.x + boardCenter.x, ground(fire.x, fire.z) + .21 + boardCenter.y - .02,
    fire.z + boardCenter.z);
  rig.rotation.y = boardAngle;
  scene.add(rig);
  const blade = grainFinish(matte(0xbcc9c8, { metalness: .62, roughness: .28 }), `
    float line = finishPoint.z + .002*finishPoint.x;
    float brushed = sin(line*993.)*.5 + .5*sin(line*1987.+1.8*finishPoint.x);
    diffuseColor.rgb *= .90 + .083*brushed + .075*sin(line*180.);
  `);
  const edge = matte(0xc9d2cd, { metalness: .56, roughness: .3 });
  const steelFinishes = new Set([blade, edge]);
  let skyReflection;
  const reflectSky = map => {
    skyReflection = map;
    for (const finish of steelFinishes) {
      finish.envMap = map;
      finish.envMapIntensity = 1.15;
      finish.needsUpdate = true;
    }
  };
  const knife = new THREE.Group();
  const knifeFallback = new THREE.Group();
  const braceFallback = new THREE.Group();
  let brace, grip;
  knife.add(knifeFallback);
  rig.add(knife, braceFallback);
  const leftArm = makePrepForearm(rig);
  const rightArm = makePrepForearm(rig);
  const shoulder = new THREE.Vector3();
  const wrist = new THREE.Vector3();
  const reach = new THREE.Vector3();
  const forward = new THREE.Vector3(0,0,-1);
  const bladeContact = new THREE.Vector3();
  closeShadow(rig,-.025,.043,.004,.48,.21,.79);
  closeShadow(rig,-.174,.043,.081,.19,.14,.56);
  const outline = new THREE.Shape();
  outline.moveTo(-.31,-.207);
  outline.lineTo(.31,-.207); outline.quadraticCurveTo(.36,-.207,.36,-.157);
  outline.lineTo(.36,.157); outline.quadraticCurveTo(.36,.207,.31,.207);
  outline.lineTo(-.31,.207); outline.quadraticCurveTo(-.36,.207,-.36,.157);
  outline.lineTo(-.36,-.157); outline.quadraticCurveTo(-.36,-.207,-.31,-.207);
  const board = new THREE.ExtrudeGeometry(outline, { depth: .026, bevelThickness: .007, bevelSize: .008, bevelSegments: 2, curveSegments: 4 });
  const positions = board.attributes.position;
  const uv = board.attributes.uv;
  for (let i=0; i<positions.count; i++) uv.setXY(i, positions.getX(i)/.74+.5, positions.getY(i)/.43+.5);
  mesh(rig, board, [boardSurface,cutWood], 0, .014, 0, 1, 1, 1).rotation.x = -Math.PI / 2;
  bake(braceFallback, parts => {
    const wrist = glove(parts,-.177,.145,.081,-1,[.08,-.42,-.19],.24);
    sleeve(parts,[-.438,-.29,.43],wrist);
  });
  bake(knifeFallback, parts => {
    const contour = new THREE.Shape();
    contour.moveTo(-.292,.036);
    contour.quadraticCurveTo(-.251,.044,-.177,.043);
    contour.lineTo(-.038,.045); contour.lineTo(-.038,-.023);
    contour.quadraticCurveTo(-.215,-.029,-.27,.011);
    contour.quadraticCurveTo(-.287,.023,-.292,.036);
    const metal = new THREE.ExtrudeGeometry(contour,{depth:.0026,bevelEnabled:true,bevelSize:.0015,bevelThickness:.001,bevelSegments:2,curveSegments:12});
    mesh(parts,metal,blade,0,-.001,0,1,1,1).rotation.x = -Math.PI/2;
    profile(parts,[[-.287,.003,-.029],[-.043,.003,.022],[-.082,.003,.016],[-.287,.003,-.029],[-.082,.003,.016],[-.237,.003,.001]],edge);
    const handle = loft([[-.046,0,-.012,.021,.015],[-.024,.001,-.012,.018,.02],
      [.021,.004,-.01,.020,.023],[.082,.009,-.008,.022,.025],[.132,.008,-.008,.016,.018],
      [.141,.008,-.008,.002,.003]],20,18);
    mesh(parts,handle,grain,0,0,0,1,1,1);
    bar(parts,[-.051,0,-.011],[-.03,.001,-.011],.020,steel,limb);
    for (const x of [.009,.105]) mesh(parts,pipe,steel,x,.028,-.008,.005,.003,.005);
    const wrist = glove(parts,.061,.041,.039,1,[.15,.59,.22],1.1);
    sleeve(parts,[.309,-.27,.42],wrist);
  });
  const loader = import('./vendor/three/loaders/GLTFLoader.js')
    .then(({ GLTFLoader }) => new GLTFLoader());
  const usePose = model => {
    model.traverse(part => {
      if (!part.isMesh) return;
      const material = part.material;
      if (/^(Olive waxed canvas|Dark knit cuff)$/.test(material.name)) part.visible = false;
      if (material.name.startsWith('Wet navy')) {
        material.roughness = .58;
        material.color.multiplyScalar(1.35);
      }
      if (/^(Satin 420 stainless|Polished edge)$/.test(material.name)) {
        material.metalness = .66;
        material.roughness = material.name === 'Polished edge' ? .23 : .34;
        steelFinishes.add(material);
      }
    });
    if (skyReflection) reflectSky(skyReflection);
  };
  loader.then(gltf => gltf.loadAsync(new URL('./assets/prep-grip.glb', import.meta.url).href))
    .then(({ scene }) => {
      grip = scene;
      usePose(grip);
      scene.position.set(-.16,-.104,-.027);
      scene.scale.setScalar(1.14);
      knife.add(scene);
      knifeFallback.visible = false;
    })
    .catch(() => { knifeFallback.visible = true; });
  loader.then(gltf => gltf.loadAsync(new URL('./assets/prep-brace-left.glb', import.meta.url).href))
    .then(({ scene }) => {
      brace = scene;
      usePose(brace);
      brace.position.set(-.016,.009,-.058);
      brace.rotation.set(-.075,-.12,-.06);
      rig.add(brace);
      braceFallback.visible = false;
    })
    .catch(() => { braceFallback.visible = true; });
  const wet = catchVariants(rig);
  const cleaned = catchVariants(rig, false, true);
  for (const catchDisplay of [wet, cleaned]) {
    catchDisplay.group.position.set(-0.02, 0.099, -0.011);
    catchDisplay.group.rotation.set(-1.37, 0.04, -0.04);
  }
  // Reveal the prepared flank just behind the cutting edge. Keep the two
  // surfaces complementary so the catch never pops between whole meshes.
  const exposed={value:0};
  for (const display of [wet,cleaned]) {
    for (const variant of display.group.children) {
      const body=variant.children[0],source=body.material,finish=source.clone();
      const cut=display===cleaned;
      // Keep just one set of eyes and fins. The cleaned set omits the fin
      // over the cutting area so it cannot poke through the lifted portion.
      if (!cut) for (const piece of variant.children.slice(1)) piece.visible=false;
      finish.customProgramCacheKey=()=>source.customProgramCacheKey()+'-edge-'+cut;
      finish.onBeforeCompile=shader=>{
        source.onBeforeCompile.call(source,shader);
        shader.uniforms.exposed=exposed;
        shader.fragmentShader='uniform float exposed;\n'+shader.fragmentShader.replace('#include <color_fragment>',
          '#include <color_fragment>\n if (skinUV.x '+(cut ? '>' : '<=')+' exposed) discard;');
      };
      body.material=finish;
    }
  }
  const filletSkin=grainFinish(matte(0xffcbad,{roughness:.37}),`
    float along=(finishPoint.x+.152)/.288;
    float edge=front-along-9.*finishPoint.z*finishPoint.z-.004*sin(finishPoint.z*277.);
    if (edge<-.002) discard;
    float band=sin(230.*finishPoint.x+114.*abs(finishPoint.z)+sin(187.*finishPoint.z)*.37);
    float seam=1.-smoothstep(.0,.009,abs(finishPoint.z-sin(finishPoint.x*11.)*.005));
    float mottling=sin(finishPoint.x*123.+finishPoint.z*251.)*cos(finishPoint.x*401.);
    diffuseColor.rgb*=vec3(1.,1.-.33*seam,1.-.26*seam)*(.85+.16*pow(max(0.,band),3.)+.067*mottling);
    diffuseColor.rgb*=(.73+.27*smoothstep(-.011,.005,finishPoint.y))*(.74+.26*smoothstep(.0,.034,edge));
  `);
  const front={value:0}, curl={value:0};
  const shadeFillet=filletSkin.onBeforeCompile;
  filletSkin.onBeforeCompile=shader=>{
    shadeFillet(shader);
    Object.assign(shader.uniforms,{front,curl});
    shader.fragmentShader='uniform float front;\n'+shader.fragmentShader;
    shader.vertexShader='uniform float curl;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float along=clamp((position.x+.152)/.288,0.,1.);
      float drape=sin(along*3.141593)*curl;
      transformed.y-=.066*drape;
      transformed.z+=.028*drape;
    `);
  };
  // The portion stays on the board between preparing and grilling.
  const portion=new THREE.Group();
  scene.add(portion);
  portion.position.copy(rig.position);
  portion.rotation.copy(rig.rotation);
  const flesh=mesh(portion,loft([[-.152,0,0,.002,.003],[-.113,0,0,.053,.011],
    [-.04,.002,0,.066,.013],[.057,0,0,.045,.009],[.136,0,0,.004,.003]],20,28),filletSkin,0,0,0,1,1,1);
  function update(s) {
    rig.visible=s.phase==='filleting';
    portion.visible=rig.visible || s.phase==='prepared';
    if (!portion.visible) return null;
    const time=rig.visible ? s.prepTime : filletDuration;
    const ease=THREE.MathUtils.smoothstep;
    const enter=ease(time,0,.67), exit=ease(time,filletDuration-.74,filletDuration);
    // Preserve the short strokes and give the last lift more screen time.
    const frame=time<4.39 ? 85*THREE.MathUtils.clamp((time-.61)/3.78,0,1) :
      85+(handTrack.length-86)*THREE.MathUtils.clamp((time-4.39)/1.25,0,1);
    const i=Math.min(handTrack.length-2,Math.floor(frame));
    const axis=k=>THREE.MathUtils.lerp(handTrack[i][k],handTrack[i+1][k],frame-i);
    const slice=axis(0),stroke=axis(1),height=axis(2);
    const peeled=axis(6);
    // The reference ends on the lift. Bring it to the near edge of the board,
    // support the loose end while it drops, then slide the knife free.
    const transfer=ease(time,5.57,6.43), settled=ease(time,6.06,6.62), release=ease(time,6.46,6.92);
    const carry=.071*Math.sin(transfer*Math.PI);
    const lift=ease(peeled,.88,1)*Math.atan2(height*.88,Math.max(.09,slice))*.68*(1-transfer);
    const roll=(.14-.83*ease(lift,.025,.79))*(1-transfer);
    const back=Math.sin(roll)*Math.sin(lift);
    const up=Math.cos(roll)*Math.sin(lift);
    knife.rotation.set(.12+.46*height-.53*transfer,-.43-.13*axis(3)-.086*stroke+.35*transfer,
      .09+.067*slice-.23*height+.28*transfer,'YXZ');
    if (grip) bladeContact.set(-.285+.05*slice,-.035,-.016);
    else bladeContact.set(-.224,.003,-.029);
    bladeContact.applyEuler(knife.rotation);
    const reach=THREE.MathUtils.lerp(slice,Math.cos(lift),ease(peeled,.95,1));
    knife.position.set(-.127+.249*reach+.016*stroke-.088*transfer+.115*release,
      .14+.032*(1-enter)+.259*up-.015*slice+carry-.087*settled+.073*release,
      .038+.02*stroke+.258*back+.124*transfer+.032*release).sub(bladeContact);
    if (brace) {
      brace.position.set(-.059+.014*axis(4),(s.fish==='Sand perch' ? .005 : .012)+.015*(1-enter),-.034+.028*axis(5));
      brace.rotation.x=-.075+.13*axis(5);
    }
    // A return stroke can move the blade back without healing the flank.
    exposed.value=.27+.56*peeled;
    front.value=peeled;
    curl.value=ease(lift,.045,.93);
    flesh.visible=peeled>.035;
    flesh.scale.set(1,.8,s.fish==='Sand perch' ? .66 : .93);
    flesh.position.set(-.141+.152*Math.cos(lift),.14+.152*up+carry-.085*settled,.004+.152*back+.138*transfer);
    flesh.rotation.set(roll,-.04,lift-.038*(1-transfer));
    flesh.rotateX(-1.06*curl.value);
    wet.show(s.fish);
    cleaned.show(s.fish);
    return rig.visible ? enter*(1-exit) : null;
  }

  function alignArm(camera, arm, pose, side, wx, wy, wz) {
    arm.visible = Boolean(pose);
    if (!pose) return;
    shoulder.set(side*.25,-.36,-.24);
    camera.localToWorld(shoulder);
    rig.worldToLocal(shoulder);
    wrist.set(wx,wy,wz);
    pose.localToWorld(wrist);
    rig.worldToLocal(wrist);
    reach.copy(wrist).sub(shoulder);
    arm.position.copy(shoulder);
    arm.scale.z = reach.length();
    arm.quaternion.setFromUnitVectors(forward,reach.normalize());
  }
  return { update, reflectSky, alignArms(camera) {
    alignArm(camera,leftArm,brace,-1,-.209,.114,.075);
    alignArm(camera,rightArm,grip,1,.200,.111,.098);
  } };
}

export function createProps(scene, camera, renderer, daylightTexture) {
  placeBait(scene);
  placeFishingMarker(scene);
  placeCrate(scene);
  placeSleepingBag(scene);
  const boardSurface = boardFinish();
  const updateFire = placeFire(scene, boardSurface);
  const updateStill = placeStill(scene);
  const updateFishing = makeFishing(scene, camera);
  // The rod and fire come after the first trip. Warm up the hands on the
  // way home, including when a save resumes partway through dinner.
  let preparationRig, updateMeal;
  let campIrradiance;
  const bounce = new THREE.PointLight(0xffc28e, 0, 1.6, 2);
  bounce.position.set(-.31, .12, -.77);
  camera.add(bounce);
  const sunsetRim = new THREE.PointLight(0xffbb69, 0, 1.7, 2);
  sunsetRim.position.set(.23,.04,-1.34);
  camera.add(sunsetRim);
  return { update(s) {
    if (!preparationRig && s.phase !== 'reef' && s.phase !== 'watch' && s.phase !== 'farm') {
      preparationRig = makePreparation(scene, boardSurface);
      updateMeal = makeMeal(camera);
    }
    if (!campIrradiance && daylightTexture.image?.width && s.phase === 'caught') {
      const sample = document.createElement('canvas');
      sample.width = 256;
      sample.height = 128;
      sample.getContext('2d').drawImage(daylightTexture.image,0,0,sample.width,sample.height);
      const skySample = new THREE.CanvasTexture(sample);
      skySample.colorSpace = daylightTexture.colorSpace;
      const generator = new THREE.PMREMGenerator(renderer);
      campIrradiance = generator.fromEquirectangular(skySample);
      generator.dispose();
      skySample.dispose();
      preparationRig.reflectSky(campIrradiance.texture);
    }
    const preparation = preparationRig?.update(s) ?? null;
    const prepping = preparation !== null;
    updateFire(s, prepping);
    updateStill(s);
    updateFishing(s);
    updateMeal?.(s);
    bounce.intensity = prepping ? .45 + .035*Math.cos(s.elapsed*16) : 0;
    sunsetRim.intensity = s.dining && !s.served ? .69 : 0;
    return preparation;
  }, alignPreparationArms(camera) { preparationRig?.alignArms(camera); } };
}
