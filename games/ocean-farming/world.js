import { campSand } from './workshop.js';
import * as THREE from 'three';
import { cay, coast, den, ground, headlands, offshore, places, reefBanks, sunYaw, trenchSand } from './rules.js';

const vertex = /* glsl */ `
  varying vec3 worldPos;
  void main() {
    worldPos = (modelMatrix * vec4(position, 1.)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.);
  }`;
const noise = /* glsl */ `
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1.,0.)), f.x),
      mix(hash(i + vec2(0.,1.)), hash(i + 1.), f.x), f.y);
  }
  float clouds(vec2 p) {
    return .57 * noise(p) + .28 * noise(p * 2.17 + 3.3) + .15 * noise(p * 4.12 + 6.);
  }`;
export const underwaterHaze = /* glsl */ `
  vec3 oceanHaze(float elevation) {
    float falloff = smoothstep(-.48,.06,elevation);
    float depth = smoothstep(4.,15.,-cameraPosition.y);
    vec3 tide = mix(vec3(.002,.014,.042),vec3(.008,.165,.265),falloff);
    vec3 blue = mix(vec3(.0015,.0048,.022),vec3(.004,.052,.164),falloff);
    return mix(tide,blue,depth);
  }
  // At grazing angles a long path through the bright surface layer scatters
  // the silhouettes of distant rocks into the same colour as the water above.
  float bottomVisibility(vec3 sight) {
    float range=length(sight);
    float fog=range*mix(.018,.038,smoothstep(4.,17.,-cameraPosition.y));
    float surface=1.-smoothstep(0.,6.,-cameraPosition.y-sight.y);
    return exp(-fog*fog)*(1.-surface*smoothstep(9.,26.,range));
  }
`;
export const waterScattering = /* glsl */ `
  uniform vec3 lightThroughWater;
  uniform float shaftTime;
  vec3 scatterTo(vec3 surface) {
    float reefZ = cameraPosition.z < -480. ? ${offshore.toFixed(1)} : 0.;
    if (abs(cameraPosition.z-reefZ) > 85. || abs(cameraPosition.x) > 68.) return vec3(0.);
    vec3 travel = surface - cameraPosition;
    float range = length(travel);
    vec3 ray = travel / max(.001,range);
    vec3 across = ray - lightThroughWater*dot(ray,lightThroughWater);
    float spread = max(.018,dot(across,across));
    const vec4 openings[6] = vec4[6](
      vec4(-5.3,-7.2,1.05,1.13), vec4(-2.2,-11.6,1.62,1.32),
      vec4(-.3,-14.2,.65,1.07), vec4(3.3,-22.3,1.68,1.14),
      vec4(6.8,-36.,2.52,.88), vec4(-4.7,-33.,1.72,.68)
    );
    float light = 0.;
    for (int i=0; i<6; i++) {
      vec4 opening = openings[i];
      vec3 origin = vec3(opening.x + .14*sin(shaftTime*.43+float(i)),0.,
                       reefZ + opening.y + .12*cos(shaftTime*.49+float(i)*1.8));
      vec3 offset = cameraPosition - origin;
      offset -= lightThroughWater*dot(offset,lightThroughWater);
      float nearest = -dot(offset,across) / spread;
      float along = clamp(nearest,0.,range);
      float depth = -(cameraPosition.y + ray.y*along);
      vec3 crossSection = offset + across*along;
      float radius = opening.z * (.44 + .047*max(0.,depth));
      float width = radius * inversesqrt(spread);
      float reach = smoothstep(-width,width,nearest) * (1.-smoothstep(range-width,range+width,nearest));
      float withinWater = smoothstep(.01,.67,depth) * (1.-smoothstep(8.,19.,depth));
      light += exp(-dot(crossSection,crossSection)/(radius*radius)) * min(6.3,width)
        * reach * withinWater * opening.w * exp(-along*.027-max(0.,depth)*.054);
    }
    float forward = .67 + .33*max(0.,dot(ray,lightThroughWater));
    return vec3(.035,.107,.144) * forward * light;
  }
`;
const atmos = /* glsl */ `
  uniform vec3 sun;
  uniform float dusk;
  uniform float night;
  uniform float time;
  uniform float submerged;
  uniform sampler2D skyDayMap;
  uniform sampler2D skyDuskMap;
  uniform float skySourceReady;
  ${underwaterHaze}
  ${waterScattering}
  vec3 nightGrade(vec3 color) {
    return mix(color, color*vec3(.11,.18,.32)+vec3(.002,.005,.012), night);
  }
  vec3 horizon(vec3 ray) {
    float glow = pow(max(0., dot(ray, sun)), 11.);
    return mix(vec3(.28,.50,.65), vec3(.33,.22,.21), dusk)
      + dusk * glow * vec3(.93,.38,.085);
  }
  vec3 sky(vec3 ray) {
    if (skySourceReady > .5) {
      float azimuth = atan(ray.x,-ray.z) - atan(sun.x,-sun.z);
      float altitude = asin(clamp(ray.y,0.,1.));
      vec2 uv = vec2(fract(.5 + azimuth / 6.2831853), .5 + altitude / 3.1415927);
      vec3 dayPhoto = texture2D(skyDayMap, uv).rgb;
      vec3 duskPhoto = texture2D(skyDuskMap, uv).rgb;
      vec3 duskGrade = mix(vec3(1.12,.62,.44),vec3(.62,.54,.73),smoothstep(.06,.41,ray.y));
      vec3 photograph = mix(dayPhoto * vec3(.90,1.05,1.29), duskPhoto * duskGrade, dusk);
      return mix(horizon(ray), photograph, smoothstep(-.018,.12,ray.y));
    }
    vec3 zenith = mix(vec3(.052,.22,.49), vec3(.05,.088,.23), dusk);
    vec3 base = mix(horizon(ray), zenith, smoothstep(-.04,.51,ray.y));
    vec2 p = ray.xz / (max(0., ray.y) + .22) * vec2(5.1, 7.8) + vec2(time * .008, 7.);
    float c = clouds(p + vec2(noise(p*.54),noise(p*.47+19.))*.61);
    float lit = smoothstep(.39,.73,clouds(p + sun.xz * .35));
    float nearSun = .24 + .76*pow(max(0.,dot(ray,sun)),6.);
    vec3 cloud = mix(vec3(.29,.40,.52), vec3(.24,.18,.27), dusk);
    cloud += lit * mix(vec3(.55,.53,.48), vec3(1.03,.54,.26)*nearSun, dusk);
    return mix(base, cloud, smoothstep(.49,.72,c) * smoothstep(.017,.19,ray.y));
  }`;
const output = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function batch(scene, geometry, material, transforms) {
  const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
  const object = new THREE.Object3D();
  transforms.forEach(({ x, y, z, sx, sy, sz, angle, color }, index) => {
    object.position.set(x, y, z);
    object.scale.set(sx, sy, sz);
    object.rotation.set(0, angle, 0);
    object.updateMatrix();
    mesh.setMatrixAt(index, object.matrix);
    mesh.setColorAt(index, color);
  });
  scene.add(mesh);
  return mesh;
}

function surfaceMaps(name, repeat, normalStrength) {
  const loader = new THREE.TextureLoader();
  function load(channel, srgb = false) {
    const url = new URL('./assets/' + name + '-' + channel + '.webp', import.meta.url);
    const texture = loader.load(url.href);
    // Keep lit sand and rock underfoot while the full maps travel over the network.
    const pixel = document.createElement('canvas');
    pixel.width = pixel.height = 1;
    const ctx = pixel.getContext('2d');
    ctx.fillStyle = channel === 'normal' ? '#8080ff' : channel === 'roughness' ? '#e5e5e5'
      : name === 'sand' ? '#dbbc94' : '#81786b';
    ctx.fillRect(0, 0, 1, 1);
    texture.image = pixel;
    texture.needsUpdate = true;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat, repeat);
    texture.anisotropy = 4;
    if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }
  return {
    map: load('albedo', true),
    normalMap: load('normal'),
    roughnessMap: load('roughness'),
    normalScale: new THREE.Vector2(normalStrength, normalStrength),
    metalness: 0,
    roughness: 1,
  };
}

// Both surfaces cross the waterline. Give them the same haze and light
// shafts as the water above so their submerged edges don't form a seam.
function coastLight(shader, uniforms) {
  shader.uniforms.coastSubmerged = uniforms.submerged;
  shader.uniforms.night = uniforms.night;
  shader.uniforms.lightThroughWater = uniforms.lightThroughWater;
  shader.uniforms.shaftTime = uniforms.shaftTime;
  shader.fragmentShader = /* glsl */ `
    uniform float coastSubmerged;
    uniform float night;
    ${underwaterHaze}
    ${waterScattering}
  ` + shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
    if (coastSubmerged > .5) {
      vec3 sight = -vViewPosition * mat3(viewMatrix);
      vec3 haze = oceanHaze(normalize(sight).y);
      outgoingLight = mix(haze * (1.-.64*night), outgoingLight, bottomVisibility(sight))
        + scatterTo(cameraPosition + sight) * (1.-.94*night);
    }
    #include <opaque_fragment>
  `).replace('#include <fog_fragment>', /* glsl */ `
    if (coastSubmerged < .5) {
      #include <fog_fragment>
    }
  `);
}

function land(scene, uniforms) {
  const wetSand = new THREE.Color(0x9a8066);
  const drySand = new THREE.Color(0xfff9ed);
  const brush = new THREE.Color(0x4b6539);
  const seaSand = new THREE.Color(0xfbf4e7);
  const deepSand = new THREE.Color(0x577793);
  const color = new THREE.Color();
  function terrain(cx,cz,span,divisions) {
    const geo = new THREE.PlaneGeometry(span, span, divisions, divisions);
    geo.rotateX(-Math.PI / 2);
    geo.translate(cx, 0, cz);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const h = ground(x, z);
      pos.setY(i, h);
      uv.setXY(i, x / 128, -z / 128);
      color.copy(wetSand).lerp(drySand, THREE.MathUtils.smoothstep(h, 0, 1.2));
      if (h < 0) color.lerp(seaSand, THREE.MathUtils.smoothstep(-h, 0, 4))
        .lerp(deepSand, THREE.MathUtils.smoothstep(-h, 8, 41));
      if (h > 1.4) color.lerp(brush, THREE.MathUtils.smoothstep(h, 1.4, 5));
      const bands = Math.sin(z * 1.33 + Math.sin(x * .38) * 1.5) * .065;
      const contact = 1 - .27 * Math.exp(-Math.pow(Math.hypot(x - places.fire.x, z - places.fire.z) / 1.3, 2));
      let light=contact;
      if (h<0 && Math.abs(x)<25 && Math.min(Math.abs(z+17),Math.abs(z-offshore))<36) {
        for (const bank of reefBanks) {
          if (Math.abs(bank.z-z)>bank.radius+3) continue;
          const gap=Math.hypot(bank.x-x,bank.z-z)-bank.radius;
          light=Math.min(light,.29+.71*THREE.MathUtils.smoothstep(gap,-.8,1.75));
        }
      }
      color.multiplyScalar((1 + bands + Math.sin(x * .11 + z * .093) * .13) * light).toArray(colors,i*3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, ...surfaceMaps('sand', 55, .4) });
  mat.onBeforeCompile = shader => {
    coastLight(shader, uniforms);
    shader.uniforms.coastTime = uniforms.time;
    shader.uniforms.coastCaustic = uniforms.causticMap;
    shader.vertexShader = 'varying vec3 coastPoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n coastPoint = position;',
    );
    shader.fragmentShader = /* glsl */ `
      varying vec3 coastPoint;
      uniform float coastTime;
      uniform sampler2D coastCaustic;
      ${noise}
    ` + shader.fragmentShader.replace('#include <color_fragment>', /* glsl */ `
      #include <color_fragment>
      vec2 p = coastPoint.xz;
      float shore = p.y - (-1.6 + .0045 * p.x * p.x + .55 * sin(p.x * .18));
      float grains = noise(p * 4.7) * .16 + noise(p * .51) * .16;
      float wash = sin(p.y * 2.8 + noise(p * .53) * 3.) * .06 * (1.-smoothstep(1.,6.,abs(shore)));
      float swash = shore + .21*sin(p.x*.83+coastTime*.52) + .17*sin(coastTime*1.35);
      float wetness = (1.-smoothstep(.12,1.38,swash + noise(p*.83)*.37))*smoothstep(-1.75,-.10,shore);
      diffuseColor.rgb *= (.84 + grains + wash) * mix(1.,.57,wetness);
    `).replace('#include <roughnessmap_fragment>', /* glsl */ `
      #include <roughnessmap_fragment>
      roughnessFactor *= mix(1.,.41,wetness);
      vec2 causticUV = (p - coastPoint.y * vec2(.26,-.78)) * .31;
      vec2 drift = vec2(coastTime*.035,-coastTime*.047);
      float primary = texture2D(coastCaustic,causticUV+drift).r;
      float secondary = texture2D(coastCaustic,vec2(-causticUV.y,causticUV.x)*1.26-drift*.74).r;
      float lightWeb = max(pow(primary,2.4),pow(secondary,4.)*.52);
      float clearWater = exp(min(0., coastPoint.y) * .11) * step(coastPoint.y, 0.);
      float rays = .68 + .32 * sin((p.x + p.y*.31) * 1.14 + coastTime * .68);
      diffuseColor.rgb *= 1. + lightWeb * clearWater * rays * mix(.41, 1.94, coastSubmerged) * (1.-.91*night);
      vec3 absorbed = mix(vec3(.32,.85,1.25), vec3(.96,1.,1.), clearWater);
      // Broad, uneven ridges in the sand, running along the coast.
      float crest = p.y*11. + 2.7*sin(p.x*1.6+p.y*.85) + 3.*noise(p*1.12);
      float ripples = .97 + .12*sin(crest) + .048*sin(crest*2.+1.2);
      diffuseColor.rgb *= mix(vec3(1.),absorbed*ripples,coastSubmerged);
    `);
  };
  const beach = new THREE.Mesh(terrain(0,-32,128,128), mat);
  beach.receiveShadow = true;
  scene.add(beach);
  const cayTerrain=new THREE.Mesh(terrain(128,-352,128,96),mat);
  cayTerrain.receiveShadow=true;
  cayTerrain.layers.enable(2);
  scene.add(cayTerrain);
  // The berm around the buried animal uses the same rippled sand as the
  // channel. Its rim stays behind when the animal leaves.
  const berm=terrain(den.x,den.z,28,48);
  const sand=berm.attributes.position;
  for (let i=0;i<sand.count;i++) sand.setY(i,trenchSand(sand.getX(i),sand.getZ(i)));
  berm.computeVertexNormals();
  scene.add(new THREE.Mesh(berm,mat));
  const tiles = new Map();
  let column, row;
  return s => {
    cayTerrain.visible=Math.hypot(s.x-cay.x,s.z-cay.z)<485;
    const nextColumn = Math.floor(s.x/64), nextRow = Math.floor((s.z-32)/64);
    if (column === nextColumn && row === nextRow) return;
    column = nextColumn;
    row = nextRow;
    for (const [id, tile] of tiles) {
      if (Math.abs(tile.column-column) <= 2 && Math.abs(tile.row-row) <= 2) continue;
      scene.remove(tile.mesh);
      tile.mesh.geometry.dispose();
      tiles.delete(id);
    }
    for (let z = row-2; z <= row+2; z++) {
      for (let x = column-2; x <= column+2; x++) {
        if (x >= -1 && x <= 0 && z >= -2 && z <= -1) continue;
        if (x>=1 && x<=2 && z>=-7 && z<=-6) continue;
        const id = x + ',' + z;
        if (tiles.has(id)) continue;
        const mesh = new THREE.Mesh(terrain(x*64+32,z*64+64,64,32),mat);
        scene.add(mesh);
        tiles.set(id,{ column:x, row:z, mesh });
      }
    }
  };
}

function coastalTrees(scene, trees, uniforms) {
  const map = new THREE.TextureLoader().load(new URL('./assets/coastal-trees.webp',import.meta.url).href);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const geometry = new THREE.PlaneGeometry(1,1);
  geometry.translate(0,.5,0);
  geometry.setAttribute('treeVariation', new THREE.InstancedBufferAttribute(
    new Float32Array(trees.flatMap(tree => [tree.variant,tree.shade,tree.mirror])), 3,
  ));
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...uniforms, map: { value: map } },
    vertexShader: `
      attribute vec3 treeVariation;
      uniform float time;
      varying vec2 treeUV;
      varying float range;
      varying float shade;
      varying float tip;
      void main() {
        vec3 base = instanceMatrix[3].xyz;
        vec2 size = vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
        vec3 toward = cameraPosition - base;
        vec3 right = normalize(vec3(toward.z,0.,-toward.x));
        float sway = .025*position.y*position.y*sin(time*.8 + base.x*.73 + base.z*.29);
        vec3 point = base + right*(position.x*size.x+sway) + vec3(0.,position.y*size.y,0.);
        vec4 eye = viewMatrix * vec4(point,1.);
        gl_Position = projectionMatrix * eye;
        range = -eye.z;
        shade = treeVariation.y;
        tip = uv.y;
        float x = mix(uv.x,1.-uv.x,treeVariation.z);
        vec2 quadrant = vec2(mod(treeVariation.x,2.),1.-floor(treeVariation.x*.5));
        treeUV = (quadrant + vec2(mix(.012,.988,x),mix(.032,.969,uv.y)))*.5;
      }`,
    fragmentShader: `
      uniform sampler2D map;
      uniform float dusk;
      uniform vec3 coastFog;
      uniform float coastFogDensity;
      varying vec2 treeUV;
      varying float range;
      varying float shade;
      varying float tip;
      void main() {
        vec4 sampled = texture2D(map,treeUV);
        if (sampled.a < .43) discard;
        vec3 daylight = mix(vec3(1.33,1.42,1.31),vec3(.62,.67,.67),dusk);
        vec3 crown = mix(vec3(.12,.14,.08),vec3(.23,.115,.045),dusk);
        vec3 color = sampled.rgb * (daylight+crown*tip) * shade;
        float haze = exp(-coastFogDensity*coastFogDensity*range*range);
        gl_FragColor = vec4(mix(coastFog,color,haze),1.);
        ${output}
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry,material,trees.length);
  const matrix = new THREE.Matrix4();
  trees.forEach(({x,y,z,height,width}, i) => {
    matrix.makeScale(width,height,1);
    matrix.setPosition(x,y,z);
    mesh.setMatrixAt(i,matrix);
  });
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}

function cliffs(scene, uniforms) {
  const random = seeded(1539);
  const stones = [];
  const trees = [];
  const grass = [];
  const rockColors = [0xd9cdb6, 0xe9ebe2, 0xd7d5c1, 0xc3cbc1, 0xbfc6b4];
  const greens = [0x294338, 0x43532b, 0x616d38, 0x2d523e, 0x58613b];
  const color = palette => new THREE.Color(palette[Math.floor(random() * palette.length)]);
  const rock = (x, y, z, sx, sy, sz, angle = random() * 7) =>
    stones.push({ x, y, z, sx, sy, sz, angle, color: color(rockColors) });
  function pine(x, y, z, h, next = random) {
    const variant = Math.floor(next()*4);
    trees.push({ x,y,z,height:h*(variant===1 ? 1.02 : 1.13),width:h*(.82+next()*.25),
      variant,shade:.71+next()*.47,mirror:next()<.5 ? 0 : 1 });
  }

  // Headlands leave a gap on the sun bearing. Their landward edges join the beach.
  for (const [cx, cz, width, length, height] of headlands) {
    rock(cx, -3.2, cz, width, height, length, 0);
    for (let j = 0; j < 70; j++) {
      const a = random() * Math.PI * 2;
      const r = Math.sqrt(random()) * .89;
      const x = cx + Math.cos(a) * width * r;
      const z = cz + Math.sin(a) * length * r;
      const y = Math.sqrt(1 - r * r) * height - 2;
      if (j % 3 === 0) rock(x, y - 1.78, z, 2.2 + random()*3.3, .65 + random()*1.75, 1.9 + random()*3);
      const woodline = Math.sin(x*.31)*Math.cos(z*.27);
      if (woodline > -.31 || r < .48) pine(x, y - .25, z, height * (.26 + random()*.44));
    }
    for (let i=0; i<10; i++) {
      const theta = i*.63 + cx*.11;
      const x = cx + Math.cos(theta)*width*.9;
      const z = cz + Math.sin(theta)*length*.92;
      rock(x,.22,z,2.2+random()*3.2,1.2+random()*1.6,2.3+random()*2);
    }
  }
  // Shallow tilted benches break up the bare ocean-facing hillsides.
  const talus = seeded(2681);
  for (const [cx,cz,width,length,height] of headlands) {
    for (let i=0; i<14; i++) {
      const angle = (cx < 0 ? -.83 : 1.49) + (i/13)*2.12;
      const span = .77 + talus()*.17;
      const x = cx + Math.cos(angle)*width*span;
      const z = cz + Math.sin(angle)*length*span;
      const y = Math.max(.19,Math.sqrt(1-span*span)*height - 2.45);
      const size = 1.6 + talus()*1.7;
      stones.push({ x,y,z,sx:size*1.72,sy:.67+talus()*.91,sz:size*.73,
        angle:angle*.53+talus()*.61,color:new THREE.Color(i%3===0 ? 0xdfd7bd : 0xbec5b9) });
      if (i%2===0) pine(x*.995, y+.74, z, height*(.19+talus()*.16),talus);
    }
  }
  for (let i=0; i<270; i++) {
    const x = (random()-.5)*122, z = 12+random()*111;
    const h = ground(x,z);
    if (h <= 1.8) continue;
    pine(x,h-.16,z,2.1+random()*5.4);
    for (let j=0; j<5; j++) {
      const gx=x+(random()-.5)*5, gz=z+(random()-.5)*5;
      const height=.18+random()*.44;
      grass.push({x:gx,y:ground(gx,gz)+height*.32,z:gz,sx:.14+random()*.29,sy:height,
        sz:.14+random()*.29,angle:random()*7,color:color(greens)});
    }
  }
  for (let i = 0; i < 104; i++) {
    const x = (random() - .5) * 113;
    const z = coast(x) + 2.1 + random() * 29;
    const h = ground(x, z);
    if (Math.abs(x)>8 || z>8) {
      const size = .2 + random() ** 2 * 1.45;
      rock(x, h + size * .14, z, size * 1.5, size * .61, size);
      if (i % 3 === 0 && z > 10) pine(x, h, z, 1.8 + random() * 3.5);
    }
    for (let j = 0; j < 4; j++) {
      const gx = x + (random() - .5) * .9;
      const gz = z + (random() - .5) * .9;
      if (Math.abs(gx) < 7 && gz < 7) continue;
      const height = .09 + random() * .3;
      grass.push({ x: gx, y: ground(gx, gz) + height * .37, z: gz, sx: .12 + random() * .15,
        sy: height, sz: .08 + random() * .16, angle: random() * 7, color: color(greens) });
    }
  }
  const rockGeometry = new THREE.IcosahedronGeometry(1, 3);
  const positions = rockGeometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const f = 1 + .105 * Math.sin(x * 9 + z * 6 + y * 5) + .065 * Math.cos(y * 9 + z * 7);
    const strata = Math.sin(z * 6 + y * 12 + x * 2) * .13 + .045 * Math.cos(y * 25 + x * 4);
    positions.setXYZ(i, x * (f + strata), y * f, z * (f + strata));
  }
  rockGeometry.computeVertexNormals();
  const rockyNormals = rockGeometry.attributes.normal;
  const sums = new Map(), keys = [];
  for (let i=0; i<positions.count; i++) {
    const key = [positions.getX(i),positions.getY(i),positions.getZ(i)].map(n => Math.round(n*1e5)).join(',');
    keys.push(key);
    if (!sums.has(key)) sums.set(key,new THREE.Vector3());
    sums.get(key).add(new THREE.Vector3().fromBufferAttribute(rockyNormals,i));
  }
  for (const normal of sums.values()) normal.normalize();
  for (let i=0; i<keys.length; i++) {
    const n = sums.get(keys[i]);
    rockyNormals.setXYZ(i,n.x,n.y,n.z);
  }
  const rockMaterial = new THREE.MeshStandardMaterial({ ...surfaceMaps('rock', 3, .56) });
  rockMaterial.onBeforeCompile = shader => coastLight(shader, uniforms);
  const leaves = new THREE.MeshStandardMaterial({ roughness: .94 });
  const coastline = [];
  // Filter the camp after generation so the rest of the seeded coastline stays unchanged.
  const outsideCamp=p=>p.z<0 || !campSand(p.x,p.z,1.35+(p.sx ?? 0));
  coastline.push(batch(scene, rockGeometry, rockMaterial, stones.filter(outsideCamp)));
  coastline.push(coastalTrees(scene,trees.filter(outsideCamp),uniforms));
  coastline.push(batch(scene, new THREE.ConeGeometry(1, 1, 5), leaves, grass.filter(outsideCamp)));
  const cayStones=[], cayTrees=[], cayGrass=[];
  const local=seeded(181235);
  for (let i=0;i<91;i++) {
    const theta=i*2.39996, radius=.27+local()*.72;
    const x=cay.x+cay.width*Math.cos(theta)*radius;
    const z=cay.z+cay.length*Math.sin(theta)*radius;
    const y=ground(x,z);
    if (y<-.87 || Math.hypot(x-places.fieldCamp.x,z-places.fieldCamp.z)<3) continue;
    const size=.32+Math.pow(local(),1.66)*2.1;
    if (i%2===0 || y<.57) cayStones.push({x,y:y+size*.14,z,sx:size*1.48,sy:size*.51,sz:size*.80,
      angle:theta*.7,color:new THREE.Color(i%3===0 ? 0xb5c6b8 : 0xddd2bb)});
    if (i%4===0 && y>2.56) {
      const height=1.6+local()*3.05;
      cayTrees.push({x,y:y-.093,z,height,width:height*(.73+.26*local()),variant:i%3,
        shade:.74+local()*.27,mirror:i%2});
    }
    if (y<.85) continue;
    for (let j=0;j<7;j++) {
      const gx=x+(local()-.5)*2.8,gz=z+(local()-.5)*2.8;
      const h=.14+local()*.31;
      cayGrass.push({ x:gx,y:ground(gx,gz)+h*.38,z:gz,sx:.114+.194*local(),sy:h,sz:.12+.113*local(),
        angle:local()*7,color:new THREE.Color(j%2 ? 0x607341 : 0x77865a) });
    }
  }
  coastline.push(batch(scene,rockGeometry,rockMaterial,cayStones));
  coastline.push(coastalTrees(scene,cayTrees,uniforms));
  coastline.push(batch(scene,new THREE.ConeGeometry(1,1,5),leaves,cayGrass));
  return coastline;
}

export function createWorld(scene, camera, causticMap) {
  const dusk = { value: 0 };
  const night = { value: 0 };
  const time = { value: 0 };
  const submerged = { value: 0 };
  const sun = { value: new THREE.Vector3() };
  const refractedSun = new THREE.Vector3();
  const skySourceReady = { value: 0 };
  let skyImagesLoaded = 0;
  const skyLoader = new THREE.TextureLoader();
  const loadSky = (filename) => {
    const map = skyLoader.load(new URL(`./assets/${filename}`, import.meta.url).href, () => {
      if (++skyImagesLoaded === 2) skySourceReady.value = 1;
    });
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    return { value: map };
  };
  const skyDayMap = loadSky('sky-day.webp');
  const skyDuskMap = loadSky('sky-dusk.webp');
  const horizonFog = new THREE.FogExp2(0xa6c9ca, .008);
  scene.fog = horizonFog;
  const coastFog = { value: horizonFog.color };
  const coastFogDensity = { value: horizonFog.density };
  // Only the sky and distant headlands are needed in the low-resolution mirror.
  const reflectionLayer = 2;
  const mirror = new THREE.PerspectiveCamera();
  mirror.layers.set(reflectionLayer);
  const reflection = new THREE.WebGLRenderTarget(1,1,{depthBuffer:true});
  const reflectionTexture = { value: reflection.texture };
  const reflectionView = { value: new THREE.Matrix4() };
  const reflectionReady = { value: 0 };
  const reflectionSize = new THREE.Vector2();
  const reflectionLook = new THREE.Vector3();
  const seaClip = [new THREE.Plane(new THREE.Vector3(0,1,0),.018)];
  const ridges = { value: headlands.slice(0, 3).map(([x, z, width, , height]) =>
    new THREE.Vector4(x, z, width * .92, height * 1.21)) };
  const uniforms = { dusk, night, time, submerged, sun, skySourceReady, skyDayMap, skyDuskMap,
    lightThroughWater: { value: refractedSun }, shaftTime: time,
    causticMap: { value: causticMap }, ridges, coastFog, coastFogDensity,
    reflectionTexture, reflectionView, reflectionReady };
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(425, 28, 16), new THREE.ShaderMaterial({
    uniforms, vertexShader: vertex, side: THREE.BackSide, depthWrite: false,
    fragmentShader: /* glsl */ `
      varying vec3 worldPos;
      ${noise}
      ${atmos}
      void main() {
        vec3 ray = normalize(worldPos - cameraPosition);
        float alignment = max(0., dot(ray, sun));
        float disk = smoothstep(.99972,.99987,alignment);
        float halo = pow(alignment, 152.);
        vec3 col = sky(ray) + (disk * 7. + halo * .59) * mix(vec3(1.,.91,.67),vec3(1.,.60,.22),dusk) * (1.-night);
        vec3 moon = normalize(vec3(-.44,.27,-.86));
        float moonAlignment = max(0.,dot(ray,moon));
        vec3 moonlight = night * vec3(.32,.43,.70) * (smoothstep(.99982,.99990,moonAlignment)*2.1 + pow(moonAlignment,140.)*.045);
        vec3 below = oceanHaze(ray.y);
        if (submerged > .5) below += scatterTo(cameraPosition + ray*72.);
        gl_FragColor = vec4(nightGrade(mix(col, below, submerged)) + moonlight*(1.-submerged), 1.);
        ${output}
      }`,
  }));
  skyMesh.renderOrder = -10;
  skyMesh.frustumCulled = false;
  skyMesh.layers.enable(reflectionLayer);
  scene.add(skyMesh);
  const waterGeo = new THREE.PlaneGeometry(2100, 2100);
  waterGeo.rotateX(-Math.PI / 2);
  const surf = new THREE.Mesh(waterGeo, new THREE.ShaderMaterial({
    uniforms, vertexShader: vertex, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    fragmentShader: /* glsl */ `
      varying vec3 worldPos;
      uniform vec4 ridges[3];
      uniform sampler2D causticMap;
      uniform sampler2D reflectionTexture;
      uniform mat4 reflectionView;
      uniform float reflectionReady;
      ${noise}
      ${atmos}
      float landReflection(vec2 point, vec3 ray) {
        float land = 0.;
        for (int i = 0; i < 3; i++) {
          vec4 ridge = ridges[i];
          vec2 offset = ridge.xy - point;
          float along = dot(offset, ray.xz);
          float across = abs(dot(offset, vec2(ray.z, -ray.x)));
          float shape = 1. - across / ridge.z - max(0., along * ray.y) / ridge.w;
          land = max(land, smoothstep(.02,.43,shape) * smoothstep(0.,12.,along));
        }
        return land;
      }
      void main() {
        vec3 V = normalize(cameraPosition - worldPos);
        vec2 p = worldPos.xz;
        float range = distance(cameraPosition, worldPos);
        float ripples = clouds(p*.37 + vec2(time*.19, -time*.16));
        float gust = noise(p*.103 + vec2(time*.024,-time*.038));
        float a = sin(dot(p,vec2(.45,1.30)) - time*1.35 + ripples*4.8 + gust*2.4);
        float b = cos(dot(p,vec2(1.95,-.56)) + time*1.71 + gust*6.);
        float c = sin(dot(p,vec2(-2.78,4.1)) + time*2.15 + ripples*5.7);
        float fine = 1.-smoothstep(13.,68.,range);
        float chop = mix(1.,.72,dusk);
        vec3 N = normalize(vec3((a*.027 + b*.022*fine + c*.010*fine)*chop, 1.,
          (a*.037 - b*.015*fine + c*.020*fine)*chop));
        vec3 ray = reflect(-V,N);
        float facing = abs(dot(N,V));
        float fresnel = .035 + .965 * pow(max(0.,1.-facing),4.6);
        float shore = p.y - (-1.6 + .0045*p.x*p.x + .55*sin(p.x*.18));
        float bank = exp(-pow(p.x/74.,2.)-pow((p.y+1006.)/67.,2.))*.44;
        float deep = (1. - smoothstep(-27.,-2.,shore))*(1.-bank);
        vec3 sea = mix(vec3(.018,.21,.185), vec3(.012,.062,.105), deep);
        sea *= mix(vec3(1.),vec3(.44,.62,.85),dusk);
        // A broad low-sun lobe over long waves and a sharper lobe over finer ripples.
        float light = max(0., dot(ray, sun));
        vec2 lateral = normalize(vec2(-sun.z,sun.x));
        float across = abs(dot(p-cameraPosition.xz,lateral));
        float band = 1.-smoothstep(.18+range*.052,.58+range*.16,across);
        float shimmer = smoothstep(.27,.71,noise(p*1.36 + vec2(time*.31,-time*.23)));
        float glints = pow(light,103.)*.21 + pow(light,455.)*3.4;
        glints *= mix(.88, band*(.23+.82*shimmer),dusk);
        vec3 reflected = mix(sky(ray), horizon(ray), smoothstep(44.,155.,range)*.46);
        reflected *= mix(vec3(.71,.81,.94),vec3(.54,.65,.90),dusk);
        float shoreReflection = landReflection(p, ray) * (1.-smoothstep(.08,.38,ray.y));
        reflected = mix(reflected, mix(vec3(.072,.127,.106),vec3(.043,.061,.064),dusk), shoreReflection*.86);
        if (submerged < .5 && reflectionReady > .5) {
          vec4 mirrorPoint = reflectionView * vec4(worldPos,1.);
          vec2 rippleUV = mirrorPoint.xy/mirrorPoint.w*.5+.5 + vec2(N.x,N.z)*mix(.77,1.13,gust);
          vec2 margin = min(rippleUV,1.-rippleUV);
          float valid = smoothstep(.005,.046,min(margin.x,margin.y));
          vec3 mirrorColor = texture2D(reflectionTexture,clamp(rippleUV,0.,1.)).rgb;
          reflected = mix(reflected,mirrorColor*mix(vec3(.76,.83,.88),vec3(.55,.65,.81),dusk),valid*.82);
        }
        vec3 col = mix(sea, reflected, fresnel*.86);
        col += glints * mix(vec3(1.,.88,.55),vec3(1.36,.63,.24),dusk) * (.65 + .35*b);
        float washLine = shore + .21 * sin(p.x * .83 + time * .52) + .17*sin(time * 1.35);
        float lace = smoothstep(.33,.79,noise(p*6.8 + time*.09));
        float breaks = smoothstep(.30,.66,noise(p*2.25 + vec2(time*.23,2.)));
        // The rocks shelter a small, clear pool even when the swash runs back.
        vec2 inlet=(p-vec2(${places.tidePools.x},${places.tidePools.z}))*vec2(.65,1.08);
        float sheltered=1.-smoothstep(.73,1.07,length(inlet)+.11*(lace-.5));
        float foam = (1.-smoothstep(.02,.25,abs(washLine + .25))) * (.31 + lace*.60) * breaks;
        foam += (1.-smoothstep(.0,.14,abs(washLine + .92))) * lace*.25*breaks;
        foam *= 1.-.91*sheltered;
        col = mix(col,mix(vec3(.74,.87,.82),vec3(.60,.54,.43),dusk),foam*.75);
        float estimatedDepth = max(0., -shore * .39);
        float pathThroughWater = estimatedDepth / max(.23,facing);
        float absorbed = 1. - exp(-pathThroughWater * .18);
        float waterOpacity = mix(.34,.60,dusk);
        float swashFade = smoothstep(-.03,.82,-washLine + (lace-.5)*.11);
        float alpha = max(foam, (waterOpacity + (.995-waterOpacity) * max(fresnel, absorbed)) * swashFade);
        float shallows=sheltered*smoothstep(.04,.44,-shore+.095*(lace-.5));
        alpha=max(alpha,.29*shallows);
        col+=shallows*(vec3(.014,.081,.068)+smoothstep(.74,.87,ripples)*vec3(.24,.45,.43));
        vec3 airRay = refract(-V,-N,1.333);
        float window = smoothstep(.64,.77,facing);
        float overhead = smoothstep(.075,.57,facing);
        vec2 waterNoise = vec2(p.x*.62,p.y*1.14) + vec2(-time*.14,time*.22);
        float veil = clouds(waterNoise*.31 + vec2(ripples*2.7, gust*1.6));
        float highlights = 0.;
        if (submerged > .5) {
          vec2 bend = vec2(ripples-.5,veil-.5)*.15;
          float nearRipples = texture2D(causticMap,p*.24 + bend + vec2(time*.027,-time*.033)).r;
          float crossRipples = texture2D(causticMap,vec2(p.y,-p.x)*.39 - bend + vec2(-time*.021,time*.018)).r;
          highlights = max(pow(nearRipples,3.8)*.70, pow(crossRipples,5.)*.46);
          highlights *= fine * (.29+.71*smoothstep(.23,.72,veil));
        }
        float lightSide = .58+.42*max(0.,dot(normalize(vec2(.28,-1.)),normalize(-V.xz+vec2(.0001))));
        vec3 ceiling = oceanHaze(-V.y);
        ceiling += overhead * lightSide * mix(vec3(.018,.09,.13),vec3(.059,.25,.25),veil);
        ceiling += overhead * highlights * vec3(.073,.22,.21);
        ceiling = mix(ceiling, sky(airRay) * vec3(.41,.82,.83), window*.91);
        ceiling += window * pow(max(0.,dot(airRay,sun)),24.) * vec3(.46,.79,.60);
        if (submerged > .5) ceiling += scatterTo(worldPos);
        gl_FragColor = vec4(nightGrade(mix(col,ceiling,submerged)),mix(alpha,1.,submerged));
        ${output}
      }`,
  }));
  surf.renderOrder = 1;
  scene.add(surf);
  const updateLand = land(scene, uniforms);
  const coastline = cliffs(scene,uniforms);
  for (const mesh of coastline) mesh.layers.enable(reflectionLayer);

  const fill = new THREE.HemisphereLight(0xc8e8f5, 0x887045, 1.45);
  const key = new THREE.DirectionalLight(0xffecc9, 2.05);
  fill.layers.enable(reflectionLayer);
  key.layers.enable(reflectionLayer);
  key.castShadow = true;
  key.target.position.set(1.7, 0, 3.2);
  key.shadow.mapSize.set(512, 512);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 8, far: 53 });
  key.shadow.bias = -.00025;
  key.shadow.normalBias = .035;
  key.shadow.radius = 2;
  scene.add(fill, key, key.target);
  const daySky = new THREE.Color(0xa6c8ed);
  const sunsetSky = new THREE.Color(0xa6b6d2);
  const reefSky = new THREE.Color(0xc0eaff);
  const daySun = new THREE.Color(0xffddaa);
  const eveningSun = new THREE.Color(0xff9a53);
  const dayFog = new THREE.Color(0xa6c9ca);
  const eveningFog = new THREE.Color(0xc1aa91);
  const reefFog = new THREE.Color(0x086195);
  const deepFog = new THREE.Color(0x0b3577);
  const nightFog = new THREE.Color(0x0d1832);
  const nightSky = new THREE.Color(0x7197c7);
  const moonlight = new THREE.Color(0xadc9ef);
  let lastReflection = -Infinity;

  return {
    daylightTexture: skyDayMap.value,
    lightThroughWater: refractedSun,
    night,
    renderReflection(renderer) {
      if (submerged.value || (time.value >= lastReflection && time.value - lastReflection < .067)) return;
      lastReflection = time.value;
      renderer.getDrawingBufferSize(reflectionSize);
      const factor = Math.min(.39,420 / reflectionSize.x);
      const width = Math.max(1,Math.round(reflectionSize.x*factor));
      const height = Math.max(1,Math.round(reflectionSize.y*factor));
      if (reflection.width !== width || reflection.height !== height) reflection.setSize(width,height);
      mirror.position.copy(camera.position);
      mirror.position.y *= -1;
      camera.getWorldDirection(reflectionLook);
      reflectionLook.y *= -1;
      mirror.up.set(0,-1,0);
      mirror.lookAt(reflectionLook.add(mirror.position));
      mirror.projectionMatrix.copy(camera.projectionMatrix);
      mirror.updateMatrixWorld(true);
      reflectionView.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
      const target = renderer.getRenderTarget();
      const planes = renderer.clippingPlanes;
      const shadowUpdate = renderer.shadowMap.autoUpdate;
      try {
        renderer.shadowMap.autoUpdate = false;
        renderer.clippingPlanes = seaClip;
        renderer.setRenderTarget(reflection);
        renderer.render(scene,mirror);
        reflectionReady.value = 1;
      } finally {
        renderer.setRenderTarget(target);
        renderer.clippingPlanes = planes;
        renderer.shadowMap.autoUpdate = shadowUpdate;
      }
    },
    update(s) {
      time.value = s.elapsed;
      dusk.value = s.sunset;
      night.value = s.night;
      const under = s.wet && s.y < -.035;
      submerged.value = under ? 1 : 0;
      updateLand(s);
      surf.position.set(s.x,0,s.z);
      const elevation = THREE.MathUtils.lerp(.47, .061, s.sunset);
      sun.value.set(-Math.sin(sunYaw) * Math.cos(elevation), Math.sin(elevation), -Math.cos(sunYaw) * Math.cos(elevation));
      // The direction toward the sun bends toward the normal at the air-water boundary.
      refractedSun.copy(sun.value).divideScalar(1.333);
      refractedSun.y = Math.sqrt(1 - refractedSun.x ** 2 - refractedSun.z ** 2);
      if (Math.hypot(s.x-cay.x,s.z-cay.z)<36) {
        key.target.position.set(places.fieldCamp.x,ground(places.fieldCamp.x,places.fieldCamp.z),places.fieldCamp.z);
      } else {
        key.target.position.set(1.7,0,3.2);
      }
      key.position.copy(under ? refractedSun : sun.value).multiplyScalar(35).add(key.target.position);
      key.color.copy(daySun).lerp(eveningSun, s.sunset);
      key.color.lerp(moonlight, s.night);
      const lightFalloff=under ? THREE.MathUtils.smoothstep(-s.y,4,17) : 0;
      const keyDay=under ? THREE.MathUtils.lerp(3.04,1.36,lightFalloff) : 2.43-s.sunset*.69;
      key.intensity = THREE.MathUtils.lerp(keyDay, under ? .25 : .42, s.night);
      fill.color.copy(daySky).lerp(sunsetSky, s.sunset);
      if (under) fill.color.copy(reefSky);
      fill.color.lerp(nightSky,s.night);
      fill.intensity = THREE.MathUtils.lerp(under ? 1.26 : 1.43 - s.sunset * .16, under ? .42 : .60, s.night);
      horizonFog.color.copy(dayFog).lerp(eveningFog, s.sunset);
      if (under) horizonFog.color.copy(reefFog).lerp(deepFog,lightFalloff);
      horizonFog.color.lerp(nightFog,s.night);
      horizonFog.density = under ? THREE.MathUtils.lerp(.018,.038,lightFalloff) : .005;
      coastFogDensity.value = horizonFog.density;
      skyMesh.position.copy(camera.position);
    },
  };
}

