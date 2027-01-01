import * as THREE from 'three';
import { riverX, terrainHeight } from './world-model.js';

const clamp = THREE.MathUtils.clamp;
const smooth = THREE.MathUtils.smoothstep;
function random(seed) {
  const n = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function terrainMaterial() {
  const material = new THREE.MeshStandardMaterial({ color: '#d2b38b', roughness: 1 });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 landPosition;
      varying vec3 landNormal;`);
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      landPosition = position;
      landNormal = normal;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 landPosition;
      varying vec3 landNormal;
      float landHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float landNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(landHash(i), landHash(i + vec2(1.0,0.0)), f.x),
          mix(landHash(i + vec2(0.0,1.0)),landHash(i + vec2(1.0,1.0)),f.x),f.y);
      }`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 p = landPosition;
      float broad = landNoise(p.xz * 0.014);
      float fine = landNoise(p.xz * 0.17 + p.y * 0.027);
      float brush = landNoise(vec2(p.x * .085 + p.z * .043, p.y * .29));
      float fracture = landNoise(vec2(p.x * .031 + p.z * .024 + p.y * .008, p.y * .013 + broad * 2.4));
      float strata = sin(p.y * .29 + p.x * .052 + p.z * .036 + broad * 8.0);
      float slope = 1.0 - clamp(normalize(landNormal).y, 0.0, 1.0);
      vec3 ochre = vec3(.40,.255,.13);
      vec3 granite = vec3(.175,.205,.235);
      vec3 stone = mix(granite, ochre, smoothstep(.15,.85,fracture));
      stone *= .78 + fine * .32 + brush * .22 + strata * .07;
      vec3 meadow = mix(vec3(.045,.125,.045), vec3(.21,.28,.075), broad);
      meadow *= .8 + fine * .35;
      float rock = smoothstep(.13,.43,slope + (broad - .5) * .16);
      rock = max(rock, smoothstep(430.0,640.0,p.y) * .8);
      vec3 painted = mix(meadow, stone, rock);
      float snow = smoothstep(700.0,820.0,p.y + (broad-.5)*100.0) * (1.0-smoothstep(.36,.78,slope));
      painted = mix(painted, vec3(.82,.88,.91),snow);
      diffuseColor.rgb = painted;`);
  };
  return material;
}

function makeTerrain() {
  const geometry = new THREE.PlaneGeometry(5600, 6400, 300, 344);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, -1100);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    positions.setY(i, terrainHeight(positions.getX(i), positions.getZ(i)));
  }
  geometry.computeVertexNormals();
  const terrain = new THREE.Mesh(geometry, terrainMaterial());
  terrain.name = 'painted granite and meadow';
  return terrain;
}

function makeDistantRidges() {
  const geometry = new THREE.PlaneGeometry(13000, 3800, 260, 76);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, -5700);
  const p = geometry.attributes.position;
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const depth = (z + 5700) / 1900;
    const crest = 650 + Math.abs(Math.sin(x * .0021)) * 570
      + Math.abs(Math.sin(x * .0061 + .7)) * 220
      + Math.sin(x * .016) * 55;
    const profile = Math.max(0, 1 - Math.abs(depth + Math.sin(x * .001) * .15) * .85);
    const edge = smooth(Math.abs(depth), .80, 1);
    const h = (100 + crest * profile + Math.sin(x * .022 + z * .015) * 30 * profile) * (1 - edge) - 180 * edge;
    p.setY(i, h);
    const snow = smooth(h + Math.sin(x * .009) * 75, 760, 1070);
    const color = new THREE.Color('#7896ad').lerp(new THREE.Color('#e1edf3'), snow);
    color.multiplyScalar(.86 + .17 * random(i * 7));
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({vertexColors:true, roughness:1}));
  mesh.name = 'continuous snowy alpine range';
  return mesh;
}

function makeRiver() {
  const vertices = [], colors = [], indices = [];
  const segments = 650, columns = 9;
  for (let i = 0; i <= segments; i++) {
    const z = -4200 + i / segments * 6100;
    const width = 21 + 8 * (1 + Math.sin(z * .0031));
    for (let j = 0; j <= columns; j++) {
      const across = j / columns * 2 - 1;
      vertices.push(riverX(z) + across * width, 36 + 5 * Math.sin(z / 690), z);
      const edge = smooth(Math.abs(across), .76, 1);
      const color = new THREE.Color('#258e9d').lerp(new THREE.Color('#7ccabd'), edge * .32);
      color.multiplyScalar(.88 + .15 * Math.sin(z * .031 + j * .85) ** 2);
      colors.push(color.r,color.g,color.b);
      if (i < segments && j < columns) {
        const a = i * (columns + 1) + j;
        indices.push(a,a+columns+1,a+1,a+1,a+columns+1,a+columns+2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.76,side:THREE.DoubleSide}));
  mesh.name = 'glacial river';
  return mesh;
}

function makeForest() {
  const capacity = 4400;
  const forest = new THREE.Group();
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.16,.32,5,4),
    new THREE.MeshStandardMaterial({color:'#57432d',roughness:1}),capacity);
  const leaves = new THREE.InstancedMesh(new THREE.ConeGeometry(2.7,10,7,1),
    new THREE.MeshStandardMaterial({color:'#ffffff',roughness:1}),capacity * 2);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let index = 0;
  for (let i = 0; i < 26000 && index < capacity; i++) {
    const x = -1650 + random(i * 3 + 1) * 3150;
    const z = -2800 + random(i * 3 + 2) * 4100;
    const y = terrainHeight(x,z);
    const slope = Math.hypot(terrainHeight(x+4,z)-terrainHeight(x-4,z),
      terrainHeight(x,z+4)-terrainHeight(x,z-4)) / 8;
    const patch = Math.sin(x * .018 + Math.sin(z * .009) * 2) * Math.cos(z * .021);
    if (y < 44 || y > 460 || slope > .78 || patch < -.22 || Math.abs(x-riverX(z)) < 45) continue;
    const s = .5 + random(i+908) * .95;
    dummy.position.set(x,y+2.5*s,z);
    dummy.scale.setScalar(s);
    dummy.rotation.y = random(i+716)*Math.PI*2;
    dummy.updateMatrix();
    trunk.setMatrixAt(index,dummy.matrix);
    color.setHSL(.32 + random(i+90)*.035,.28 + random(i)*.13,.105 + random(i+17)*.11);
    for (let layer = 0; layer < 2; layer++) {
      dummy.position.y = y + (5.5 + layer*3.1)*s;
      dummy.scale.set(s*(1-layer*.27),s*(1-layer*.12),s*(1-layer*.27));
      dummy.updateMatrix();
      leaves.setMatrixAt(index*2+layer,dummy.matrix);
      leaves.setColorAt(index*2+layer,color);
    }
    index++;
  }
  trunk.count=index;
  leaves.count=index*2;
  forest.add(trunk,leaves);
  forest.name='clustered alpine conifers';
  return forest;
}

function makeCloudTexture(seed) {
  const size=256;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  const image=ctx.createImageData(size,size);
  const lobes=Array.from({length:19},(_,i)=>({
    x:.23+random(i*5+seed)*.54,
    y:.23+random(i*5+1+seed)*.46,
    r:.10+random(i*5+2+seed)*.13,
    weight:.7+random(i*5+3+seed)*.4,
  }));
  for(let y=0;y<size;y++){
    for(let x=0;x<size;x++){
      const u=x/size,v=y/size;
      let field=0;
      for(const l of lobes){
        const d=((u-l.x)**2+(v-l.y)**2)/(l.r*l.r);
        field+=Math.exp(-d*2.2)*l.weight;
      }
      const edge=smooth(Math.min(u,v,1-u,1-v),.015,.17);
      const feather=smooth(field,.015,.65)*edge;
      const light=clamp(.93 - (v-.23)*.80 + Math.min(field,1)*.08 + Math.sin(u*18+v*11)*.035,0,1);
      const i=(y*size+x)*4;
      image.data[i]=142+113*light;
      image.data[i+1]=162+90*light;
      image.data[i+2]=195+51*light;
      image.data[i+3]=Math.round(feather*238);
    }
  }
  ctx.putImageData(image,0,0);
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}

function makeClouds() {
  const group=new THREE.Group();
  const textures=[makeCloudTexture(17),makeCloudTexture(239),makeCloudTexture(603)];
  const paintedCloud = new THREE.TextureLoader().load(new URL('./assets/landscape/cumulus.png', import.meta.url).href);
  paintedCloud.colorSpace = THREE.SRGBColorSpace;
  const banks=[
    {x:535,y:395,z:-405,rx:280,rz:180,count:18},
    {x:165,y:515,z:-1010,rx:185,rz:185,count:14},
    {x:-1420,y:540,z:-1600,rx:450,rz:350,count:20},
    {x:1580,y:660,z:-1650,rx:530,rz:300,count:22},
    {x:-900,y:830,z:-3900,rx:750,rz:300,count:24},
    {x:1500,y:1150,z:-4800,rx:1000,rz:350,count:28},
  ];
  const local=[];
  banks.forEach((bank,b)=>{
    const cloud=new THREE.Group();
    cloud.position.set(bank.x,bank.y,bank.z);
    for(let i=0;i<bank.count;i++){
      const a=i*2.39996;
      const r=Math.sqrt((i+.5)/bank.count);
      const painted = b < 2 ? i % 2 === 0 : i % 3 !== 0;
      const sprite=new THREE.Sprite(new THREE.SpriteMaterial({
        map:painted ? paintedCloud : textures[i%textures.length],
        color:painted ? '#ffffff' : '#e6eef8',transparent:true,
        opacity:painted ? .96 : .45,depthWrite:false,toneMapped:false,fog:true,
      }));
      sprite.position.set(Math.cos(a)*r*bank.rx,(random(i+b*23)-.5)*(b<2?110:175),Math.sin(a)*r*bank.rz);
      const size=(b<2?180:310)+random(i*11+b)*(b<2?170:200);
      sprite.scale.set(size * (painted ? 1.32 : 1),size * (painted ? .62 + random(i + 217) * .12 : .88),1);
      sprite.material.rotation = painted ? (random(i + b * 17) - .5) * .13 : 0;
      cloud.add(sprite);
    }
    group.add(cloud);
    if(b<2)local.push(cloud);
  });
  group.name='luminous cumulus banks';
  return {group,textures:[...textures,paintedCloud],local};
}

function makeSky(){
  const geometry=new THREE.SphereGeometry(10500,40,24);
  const p=geometry.attributes.position;
  const colors=[];
  for(let i=0;i<p.count;i++){
    const amount=smooth(p.getY(i)/10500,-.035,.36);
    const color=new THREE.Color('#76b6e3').lerp(new THREE.Color('#2379c4'),amount);
    colors.push(color.r,color.g,color.b);
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  return new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({
    vertexColors:true,side:THREE.BackSide,fog:false,toneMapped:false,depthWrite:false,
  }));
}

export function createLandscape(scene) {
  const ambient=new THREE.HemisphereLight('#daeaff','#768874',1.25);
  const sun=new THREE.DirectionalLight('#fff0d5',2.7);
  sun.position.set(-1000,1400,1000);
  const fill=new THREE.DirectionalLight('#a4c8f0',.35);
  fill.position.set(800,400,-600);
  const sky=makeSky();
  const terrain=makeTerrain();
  const ridges=makeDistantRidges();
  const river=makeRiver();
  const forest=makeForest();
  const clouds=makeClouds();
  scene.background=new THREE.Color('#69afe0');
  scene.fog=new THREE.FogExp2('#91b8d6',.00014);
  scene.add(sky,ambient,sun,fill,terrain,ridges,river,forest,clouds.group);
  return {
    update(state,dt,camera){
      const time=state.time||0;
      clouds.local[0].position.x=535+Math.sin(time*.017)*85;
      sky.position.copy(camera.position);
    },
  };
}

