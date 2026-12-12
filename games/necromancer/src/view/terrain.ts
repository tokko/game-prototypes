import {
  BufferGeometry, CanvasTexture, Color, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, IcosahedronGeometry,
  InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Path, PlaneGeometry, Shape, Vector3,
} from 'three';
import type { Scenario, Terrain } from '../contracts';
import { fitAsset, type Assets } from './assets';

export function seeded(seed: number) {
  return () => {
    seed = Math.imul(1664525, seed) + 1013904223 | 0;
    return (seed >>> 0) / 4294967296;
  };
}

function outerHeight(terrain: Terrain, x: number, z: number) {
  const { minX,maxX,minZ,maxZ } = terrain.bounds;
  const edge = Math.max(minX-x,x-maxX,minZ-z,z-maxZ);
  const height = Math.sin(x*.057+.3)*3.1 + Math.sin(z*.081+.8)*2.3
    + Math.cos((x-z)*.107)*1.4 + Math.sin((x+z)*.034)*3.9;
  const near = terrain.heightAt(Math.max(minX,Math.min(maxX,x)),Math.max(minZ,Math.min(maxZ,z)));
  return near-.39 + Math.min(1,Math.max(0,edge/28))*height;
}

function ridgeHeight(terrain: Terrain, layer: number, x: number, z: number) {
  const across = z-(terrain.bounds.maxZ+12+layer*29);
  const crest = 3.8+layer*2.6+Math.cos(x*.043+layer*1.5)*2.9
    + Math.sin(x*.0115+.4+layer*1.2)*4.1 + Math.cos(x*.092-layer*2.2)*1.2;
  return Math.max(0,1-Math.abs(across)/(13+layer*6.5))**.73*crest-.8;
}

export function makeTerrain(scenario: Scenario) {
  const { terrain, player } = scenario;
  const { minX, maxX, minZ, maxZ } = terrain.bounds;
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const material = new MeshStandardMaterial({ color: 0x6e7360, roughness: 0.92 });
  const geometry = new PlaneGeometry(width, depth, Math.ceil(width * 1.6), Math.ceil(depth * 1.6));
  geometry.rotateX(-Math.PI / 2);
  geometry.translate((maxX + minX) / 2, 0, (maxZ + minZ) / 2);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    positions.setY(i, terrain.heightAt(positions.getX(i), positions.getZ(i)));
  }
  geometry.computeVertexNormals();
  const ground = new Mesh(geometry, material);
  const environment = new Group();
  environment.add(ground);

  const horizon = new PlaneGeometry(width + 330, depth + 310, 86, 79);
  horizon.rotateX(-Math.PI / 2);
  const vertices = horizon.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i);
    const z = vertices.getZ(i);
    vertices.setY(i,outerHeight(terrain,x,z));
  }
  horizon.computeVertexNormals();
  environment.add(new Mesh(horizon, material));
  for (let layer = 0; layer < 3; layer++) {
    const back = new PlaneGeometry(width + 370, 26 + layer * 13, 65, 12);
    back.rotateX(-Math.PI / 2);
    back.translate(0, 0, maxZ + 12 + layer * 29);
    const ridge = back.attributes.position;
    for (let i = 0; i < ridge.count; i++) {
      const x = ridge.getX(i);
      ridge.setY(i,ridgeHeight(terrain,layer,x,ridge.getZ(i)));
    }
    back.computeVertexNormals();
    environment.add(new Mesh(back, material));
  }

  function addDetail(assets: Assets) {
    material.color.setHex(0xe2dec7);
    material.onBeforeCompile = (shader) => {
      shader.uniforms.pasture = { value: assets.pasture };
      shader.uniforms.mud = { value: assets.mud };
      shader.uniforms.trackOrigin = { value: player.pose.x + 1.4 };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 fieldPosition;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nfieldPosition = (modelMatrix * vec4(position, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 fieldPosition;
        uniform sampler2D pasture;
        uniform sampler2D mud;
        uniform float trackOrigin;
        float fieldNoise(vec2 p) {
          vec2 cell = floor(p), f = fract(p);
          f = f*f*(3.0-2.0*f);
          float a = fract(sin(dot(cell, vec2(127.1,311.7)))*43758.5453);
          float b = fract(sin(dot(cell+vec2(1.,0.), vec2(127.1,311.7)))*43758.5453);
          float c = fract(sin(dot(cell+vec2(0.,1.), vec2(127.1,311.7)))*43758.5453);
          float d = fract(sin(dot(cell+vec2(1.,1.), vec2(127.1,311.7)))*43758.5453);
          return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
        }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec2 ground = fieldPosition.xz;
          vec2 fieldUV = vec2(ground.x * .107 + ground.y * .047, ground.y * .063 - ground.x * .036);
          float large = fieldNoise(fieldUV);
          float detail = fieldNoise(ground * .58);
          float track = ground.x - trackOrigin - 1.9*sin(ground.y*.105) - ground.y * .069;
          float ripple = fieldNoise(vec2(ground.y*.37,sign(track)*4.7));
          float shoulder = abs(abs(track)-.62 +(ripple-.5)*.21);
          float ruts = (1.0-smoothstep(.035,.29,shoulder)) * smoothstep(.20,.68,detail);
          float bare = clamp(smoothstep(.47,.72,large*.82+detail*.19) + ruts*.67, 0.0, 1.0);
          float trough = (1.0-smoothstep(.03,.24,shoulder))*smoothstep(.19,.62,detail);
          float wetPool = smoothstep(.38,.72,trough) * smoothstep(.26,.65,fieldNoise(vec2(ground.x*3.1,ground.y*.53))*.62+ripple*.38);
          float detailFade = .25 + .75 * (1.0 - smoothstep(13.0,49.0,length(cameraPosition-fieldPosition)));
          vec2 rotated = vec2(ground.x*.39-ground.y*.28,ground.y*.39+ground.x*.28);
          vec3 turfMap = mix(texture2D(pasture,ground*.42).rgb,texture2D(pasture,rotated*.57).rgb,.42);
          vec3 mudMap = mix(texture2D(mud,ground*.55+vec2(.31,.13)).rgb,texture2D(mud,rotated*.49).rgb,.40);
          vec3 turf = mix(vec3(.23,.228,.145), turfMap, .69*detailFade);
          vec3 wet = mix(vec3(.178,.151,.12), mudMap, .69*detailFade);
          vec3 silt = mix(turf * vec3(.92,1.03,.83), wet * vec3(.88,.95,.96), bare);
          float horizonSheen = 1.0 - clamp(abs(cameraPosition.y - fieldPosition.y) / max(length(cameraPosition-fieldPosition),.001), 0.0, 1.0);
          float wetEdges = wetPool * mix(.09,.82,horizonSheen*horizonSheen) * detailFade;
          vec3 silver = mix(vec3(.29,.34,.36),vec3(.49,.53,.52),fieldNoise(vec2(ground.x*9.3,ground.y*3.3)));
          silt = mix(silt, silver, wetEdges);
          silt *= 1.0 - smoothstep(.30,.74,trough)*(1.0-wetPool)*.16;
          float textureRelief = mix(.87,1.07,fieldNoise(ground*2.8));
          diffuseColor.rgb *= silt * mix(.77, 1.10, large) * textureRelief;`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor,.23,wetPool*detailFade);');
    };
    material.needsUpdate = true;
    addWalls(environment, terrain, assets);
    addTrees(environment, terrain, assets);
    addGroundDetail(environment, terrain, player.pose, assets);
    const footprint = terrain.chapel;
    const chapel = fitAsset(assets.chapel, footprint.width, footprint.height, footprint.depth);
    chapel.position.set(footprint.center.x, terrain.heightAt(footprint.center.x, footprint.center.z) - 0.12, footprint.center.z);
    chapel.rotation.y = footprint.yaw;
    environment.add(chapel, ruinedGable(assets, terrain, chapel.position), chapelFoundation(assets,terrain,chapel.position));
    chapel.traverse((child) => {
      if (!(child instanceof Mesh) || !(child.material instanceof MeshStandardMaterial)) return;
      const stone = child.material.clone();
      child.material = stone;
      stone.onBeforeCompile = (shader) => {
        shader.uniforms.chapelBase = { value: chapel.position.clone() };
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 ruinPosition;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nruinPosition = (modelMatrix * vec4(position, 1.0)).xyz;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 ruinPosition;\nuniform vec3 chapelBase;')
          .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
            vec3 ruin = ruinPosition - chapelBase;
            float tornWall = 2.43 + step(.17,cos(ruin.x*3.9+ruin.z*1.4))*.36 + step(.44,sin(ruin.z*4.3-.41*ruin.x))*.54;
            if (ruin.y > tornWall) discard;`);
      };
    });
  }

  return { environment, addDetail };
}

function chapelFoundation(assets: Assets, terrain: Terrain, position: Vector3) {
  const { width,depth,yaw } = terrain.chapel;
  const stone = new MeshStandardMaterial({ color:0x878479, map:assets.moss,roughness:.98,side:DoubleSide });
  const positions: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  const random = seeded(916);
  const rubble = new InstancedMesh(new IcosahedronGeometry(1,0),stone,72);
  const dummy = new Object3D();
  for (let index=0;index<=48;index++) {
    const side = Math.floor(index/12)%4;
    const t = index%12/12;
    const x = (side===0 ? -1+2*t : side===1 ? 1 : side===2 ? 1-2*t : -1)*width*.453;
    const z = (side===1 ? -1+2*t : side===2 ? 1 : side===3 ? 1-2*t : -1)*depth*.445;
    const left = position.x+x*Math.cos(yaw)+z*Math.sin(yaw);
    const forward = position.z+z*Math.cos(yaw)-x*Math.sin(yaw);
    const toe = terrain.heightAt(left,forward)-.12;
    positions.push(left,toe,forward,left,Math.max(toe,position.y+.22),forward);
    uv.push(index*.24,toe*.7,index*.24,(position.y+.22)*.7);
    if(index) indices.push(index*2-2,index*2-1,index*2,index*2-1,index*2+1,index*2);
    if(index===48) continue;
    for(let i=0;i<2;i++) {
      const count=index*2+i;
      if(count>=rubble.count) continue;
      const angle=Math.atan2(forward-position.z,left-position.x)+(random()-.5)*.23;
      const offset=.17+random()*1.14;
      const a=left+Math.cos(angle)*offset;
      const b=forward+Math.sin(angle)*offset;
      const size=.13+random()*.23;
      dummy.position.set(a,terrain.heightAt(a,b)+size*.15,b);
      dummy.rotation.set(random()*.26,random()*7,random()*.31);
      dummy.scale.set(size*1.36,size*.54,size);
      dummy.updateMatrix();
      rubble.setMatrixAt(count,dummy.matrix);
    }
  }
  const geometry = new BufferGeometry().setAttribute('position',new Float32BufferAttribute(positions,3))
    .setAttribute('uv',new Float32BufferAttribute(uv,2)).setIndex(indices);
  geometry.computeVertexNormals();
  const base = new Group();
  base.add(new Mesh(geometry,stone),rubble);
  return base;
}

function ruinedGable(assets: Assets, terrain: Terrain, position: Vector3) {
  const building = new Group();
  building.position.copy(position);
  building.rotation.y = terrain.chapel.yaw;
  const face = new Shape();
  const outline = [[-2.2,2.1],[-2.18,3.31],[-1.83,3.26],[-1.83,3.77],[-1.48,3.84],[-1.44,4.46],[-1.10,4.54],[-0.93,5.10],[-0.7,5.11],[-0.44,5.70],[-0.18,5.73],[0.08,6.02],[0.49,5.86],[0.54,5.49],[0.90,5.53],[1.02,4.86],[1.25,4.77],[1.34,4.29],[1.64,4.16],[1.68,3.71],[2.10,3.58],[2.22,2.11]];
  face.moveTo(...outline[0] as [number, number]);
  outline.slice(1).forEach(([x,y]) => face.lineTo(x,y));
  face.closePath();
  const pointed = new Path();
  pointed.moveTo(-0.64,3.10).lineTo(0.56,3.10).lineTo(0.56,4.44)
    .quadraticCurveTo(0.40,4.86,-0.03,5.22).quadraticCurveTo(-0.53,4.82,-0.64,4.44).closePath();
  face.holes.push(pointed);
  const stone = new MeshStandardMaterial({ color: 0x878479, map: assets.moss, roughness: 0.96 });
  const cap = new Mesh(new ExtrudeGeometry(face,{ depth: 0.49, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.045, bevelSegments: 1, curveSegments: 5 }), stone);
  cap.position.z = terrain.chapel.depth * -0.39;
  building.add(cap);
  const pier = new Shape().moveTo(-0.52,1.55).lineTo(-0.49,4.35).lineTo(-0.16,4.29).lineTo(0.01,4.55)
    .lineTo(0.41,4.31).lineTo(0.47,3.44).lineTo(0.58,3.27).lineTo(0.65,1.55).closePath();
  const stack = new Mesh(new ExtrudeGeometry(pier, { depth: 0.65, bevelEnabled: false }), stone);
  stack.position.set(-2.36, 0, terrain.chapel.depth * 0.34);
  building.add(stack);
  return building;
}

function addWalls(environment: Group, terrain: Terrain, assets: Assets) {
  const mask = document.createElement('canvas');
  mask.width=128;
  mask.height=32;
  const painter=mask.getContext('2d')!;
  const falloff=painter.createLinearGradient(0,0,0,32);
  falloff.addColorStop(0,'#0000');
  falloff.addColorStop(.30,'#0008');
  falloff.addColorStop(.55,'#000d');
  falloff.addColorStop(1,'#0000');
  painter.fillStyle=falloff;
  painter.fillRect(0,0,128,32);
  const settled=new MeshBasicMaterial({ color:0x342c21,map:new CanvasTexture(mask),transparent:true,opacity:.63,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2 });
  for (const wall of terrain.walls) {
    const dx = wall.to.x - wall.from.x;
    const dz = wall.to.z - wall.from.z;
    const length = Math.hypot(dx, dz);
    const count = Math.max(1, Math.ceil(length / 2.8));
    const sideX = -dz/length,sideZ = dx/length;
    const shoulder = new PlaneGeometry(length+1.15,wall.width*3.1,Math.ceil(length*3),4).rotateX(-Math.PI/2);
    const points=shoulder.attributes.position;
    for(let i=0;i<points.count;i++) {
      const t=points.getX(i)/length+.5;
      const across=points.getZ(i)+.23;
      const x=wall.from.x+dx*t+sideX*across;
      const z=wall.from.z+dz*t+sideZ*across;
      points.setXYZ(i,x,terrain.heightAt(x,z)+.023,z);
    }
    environment.add(new Mesh(shoulder,settled));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const x = wall.from.x + dx * t;
      const z = wall.from.z + dz * t;
      const loweredEnd = i === 0 || i === count - 1;
      const height = wall.height * (loweredEnd ? 0.75 + 0.07 * (i % 2) : 0.91 + 0.08 * Math.sin(i * 7.3));
      const model = Math.abs(x) < 15 ? assets.wall : assets.distantWall;
      const section = fitAsset(model, length / count + 0.035, height, wall.width);
      section.position.set(x, terrain.heightAt(x, z) - 0.05, z);
      section.rotation.y = -Math.atan2(dz, dx) + (i % 3 === 0 ? Math.PI : 0);
      environment.add(section);
    }
  }
}

function addTrees(environment: Group, terrain: Terrain, assets: Assets) {
  const random = seeded(468);
  const treeSeeds = [1519,4434,4788,8392];
  const woods = treeSeeds.map((seed) => crownGeometry(seed,3));
  const bark = new MeshStandardMaterial({ color: 0x554b3b, roughness: .97 });
  for (const point of terrain.trees) {
    const frameTree = point.z < -8;
    const height = frameTree ? 6.7 : 5.2 + random() * 3.1;
    const tree = new Mesh(woods[Math.floor(random()*woods.length)],bark);
    tree.scale.set(height*(frameTree ? 1.21 : 1),height,height);
    tree.position.set(point.x,terrain.heightAt(point.x,point.z)-.09,point.z);
    tree.rotation.y = random() * Math.PI * 2;
    environment.add(tree);
  }
  const { maxZ } = terrain.bounds;
  const groups = [[-53,45,19],[-31,64,28],[20,73,23],[52,42,19],[58,21,17],[-14,94,34],[42,103,23]];
  const dummy = new Object3D();
  const dyedBark = new Color();
  for (const [variant,seed] of treeSeeds.entries()) {
    const geometry=crownGeometry(seed,2);
    const grove = new InstancedMesh(geometry,new MeshStandardMaterial({ color: 0x8c8272,roughness:1 }),groups.length*9);
    for (const [group,[xCenter,zCenter,width]] of groups.entries()) for (let j=0;j<9;j++) {
      let x=xCenter+(random()-.5)*width;
      let z=zCenter+(random()-.5)*width*.65;
      const outside = z>maxZ+1 || Math.abs(x)>terrain.bounds.maxX+1;
      if (!outside) z=maxZ+2+random()*11;
      const y=Math.max(outerHeight(terrain,x,z),...woods.slice(0,3).map((_,layer)=>ridgeHeight(terrain,layer,x,z)))-.21;
      const height=(3.1+random()*5.4)*(.86+group*.04);
      dummy.position.set(x,y,z);
      dummy.scale.set(height*(.88+random()*.23),height,height);
      dummy.rotation.y=random()*6.28;
      dummy.updateMatrix();
      const index=group*9+j;
      grove.setMatrixAt(index,dummy.matrix);
      dyedBark.setHex([0x777e71,0x64726c,0x83908a,0x828580][(variant+j)%4]);
      grove.setColorAt(index,dyedBark);
    }
    environment.add(grove);
  }
  for(let i=0;i<9;i++) {
    const x=-51+random()*110;
    const z=maxZ+5+random()*27;
    const height=2.8+random()*2.9;
    const tree=fitAsset(assets.tree,height*.89,height,height*.72);
    tree.position.set(x,Math.max(outerHeight(terrain,x,z),ridgeHeight(terrain,0,x,z))-.32,z);
    tree.rotation.y=random()*6.28;
    environment.add(tree);
  }
}

function crownGeometry(seed: number, detail: number) {
  const random=seeded(seed);
  const positions: number[]=[];
  const indices: number[]=[];
  function branch(start: Vector3,end: Vector3,base: number,tip: number) {
    const direction=end.clone().sub(start).normalize();
    const lateral=new Vector3(direction.z,0,-direction.x);
    if(lateral.lengthSq()<.01) lateral.set(1,0,0);
    lateral.normalize();
    const tangent=new Vector3().crossVectors(direction,lateral).normalize();
    const index=positions.length/3;
    for(let i=0;i<5;i++) {
      const angle=i*2*Math.PI/5;
      const radial=lateral.clone().multiplyScalar(Math.cos(angle)).addScaledVector(tangent,Math.sin(angle));
      positions.push(...start.clone().addScaledVector(radial,base).toArray(),...end.clone().addScaledVector(radial,tip).toArray());
      const a=index+i*2,b=index+((i+1)%5)*2;
      indices.push(a,b,a+1,b,b+1,a+1);
    }
  }
  function fork(start: Vector3,direction: Vector3,length: number,radius: number,depth: number) {
    const end=start.clone().addScaledVector(direction,length);
    branch(start,end,radius,radius*(depth ? .55 : .13));
    if(!depth) return;
    for(let i=0;i<2;i++) {
      const angle=Math.atan2(direction.x,direction.z)+(i ? 1 : -1)*(.32+random()*.77);
      const up=0.11+random()*.65;
      const aim=new Vector3(Math.sin(angle)*(1-up*.49),up,Math.cos(angle)*(1-up*.49)).normalize();
      fork(end.clone().lerp(start,i===0 ? .05 : .25),aim,length*(.53+random()*.30),radius*.59,depth-1);
    }
  }
  const base=new Vector3();
  const shoulder=new Vector3(-.018,.47,.02);
  const head=new Vector3(.055,.90,.04);
  branch(base,shoulder,.041,.025);
  branch(shoulder,head,.026,.008);
  for(let i=0;i<9;i++) {
    const y=.32+i*.063;
    const angle=i*2.39+random()*.39;
    const length=.22+random()*.19-(i>5 ? (i-5)*.045 : 0);
    const start=y<.47 ? base.clone().lerp(shoulder,y/.47) : shoulder.clone().lerp(head,(y-.47)/.43);
    const direction=new Vector3(Math.sin(angle),.32+random()*.83,Math.cos(angle)).normalize();
    fork(start,direction,length,.0124-i*.00066,detail);
  }
  const geometry=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(positions,3)).setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function addGroundDetail(environment: Group, terrain: Terrain, origin: { x: number; z: number }, assets: Assets) {
  const { minX, maxX, minZ, maxZ } = terrain.bounds;
  const random = seeded(97);
  const tuftGeometry = new BufferGeometry();
  const vertices: number[] = [];
  for (let blade = 0; blade < 6; blade++) {
    const x = (random() - 0.5) * 0.27;
    const z = (random() - 0.5) * 0.23;
    const h = 0.095 + random() * 0.16;
    vertices.push(x-.014,0,z,x+.018,0,z,x*1.23,h*.57,z*1.36+.02,
      x+.018,0,z,x*1.23+.01,h*.57,z*1.36+.02,x*1.23,h*.57,z*1.36+.02,
      x*1.23,h*.57,z*1.36+.02,x*1.23+.01,h*.57,z*1.36+.02,x*1.52,h,z*1.64+.047);
  }
  tuftGeometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  tuftGeometry.computeVertexNormals();
  const grass = new InstancedMesh(tuftGeometry, new MeshStandardMaterial({ color: 0xcac395, side: DoubleSide, roughness: 1 }), 11100);
  const pebble = new InstancedMesh(new IcosahedronGeometry(1, 0), new MeshStandardMaterial({
    color: 0x878372, roughness: 0.86, map: assets.moss,
  }), 320);
  const dummy = new Object3D();
  const grassColor = grass.material.color.clone();
  for (let i = 0; i < grass.count; i++) {
    const edgeWall = i<1800 ? terrain.walls[i%terrain.walls.length] : undefined;
    const near = i < 6500;
    let x = near ? Math.max(minX, Math.min(maxX, origin.x + (random() - 0.5) * 42)) : minX + (maxX - minX) * random();
    let z = near ? Math.max(minZ, Math.min(maxZ, origin.z - 8 + random() * 46)) : minZ + (maxZ - minZ) * random();
    if(edgeWall) {
      const progress=random();
      const bank=(i%2===0 ? -1 : 1)*(.35+random()*.83);
      x=edgeWall.from.x+(edgeWall.to.x-edgeWall.from.x)*progress+random()*.47;
      z=edgeWall.from.z+(edgeWall.to.z-edgeWall.from.z)*progress+bank;
    } else if (i<3600) {
      const bank=(i%2===0 ? -1 : 1)*(.82+random()*.63);
      x=origin.x+1.4+1.9*Math.sin(z*.105)+z*.069+bank;
    }
    const patch = 0.53 + 0.25 * Math.sin(x * 0.9 + z * 0.45) + 0.2 * Math.cos(z * 1.24 - x * 0.25);
    const s = (.64 + random()*.83)*patch*(edgeWall ? 1.55 : i<3600 ? 1.28 : 1);
    dummy.position.set(x, terrain.heightAt(x, z) - 0.015, z);
    dummy.rotation.y = random() * Math.PI * 2;
    dummy.scale.setScalar(terrain.walkable(x, z, 0.02) ? s : 0);
    dummy.updateMatrix();
    grass.setMatrixAt(i, dummy.matrix);
    grassColor.setHSL(.105+random()*.096,.22+random()*.19,.22+random()*.24);
    grass.setColorAt(i, grassColor);
  }
  for (let i = 0; i < pebble.count; i++) {
    const x = origin.x + (random() - 0.5) * 36;
    const z = origin.z - 5 + random() * 38;
    const size = 0.025 + random() ** 3 * 0.11;
    dummy.position.set(x, terrain.heightAt(x, z), z);
    dummy.rotation.y = random() * Math.PI * 2;
    dummy.scale.set(size * 1.3, size * 0.42, size);
    dummy.updateMatrix();
    pebble.setMatrixAt(i, dummy.matrix);
  }
  environment.add(grass, pebble);

}
