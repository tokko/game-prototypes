import * as THREE from 'three';
import { createBreamAppearance } from './props.js';
import { previewSite, settle } from './workshop-view.js';
import { ground, places, workshop } from './rules.js';
import { dock, dockHeight } from './dock.js';
import { oysterGeometry } from './seafood-shapes.js';

const vertical = new THREE.Vector3(0, 1, 0);
const tau = Math.PI * 2;
const point = xyz => new THREE.Vector3(...xyz);

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function atSite(parent, location, yaw = 0) {
  const object = new THREE.Group();
  object.position.set(location.x, ground(location.x, location.z), location.z);
  object.rotation.y = yaw;
  parent.add(object);
  return object;
}

function renderBatch(group, build, shadows = true) {
  const loose = new THREE.Group();
  build(loose);
  loose.updateMatrixWorld(true);
  const materials = new Map();
  for (const piece of loose.children) {
    const source = piece.geometry;
    const geometry = source.index ? source.toNonIndexed() : source;
    geometry.applyMatrix4(piece.matrixWorld);
    if (source !== geometry) source.dispose();
    if (!materials.has(piece.material)) materials.set(piece.material, []);
    materials.get(piece.material).push(geometry);
  }
  for (const [material, meshes] of materials) {
    const combined = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'uv']) {
      const length = meshes.reduce((sum, geometry) => sum + geometry.attributes[name].array.length, 0);
      const values = new Float32Array(length);
      let offset = 0;
      for (const part of meshes) {
        const attribute = part.attributes[name].array;
        values.set(attribute, offset);
        offset += attribute.length;
      }
      combined.setAttribute(name, new THREE.BufferAttribute(values, name === 'uv' ? 2 : 3));
    }
    for (const part of meshes) part.dispose();
    const object = mesh(group, combined, material);
    object.castShadow = shadows;
    object.receiveShadow = true;
  }
}

function beam(parent, start, end, width, material, depth = width) {
  const a = point(start), b = point(end);
  const direction = b.clone().sub(a);
  const length = direction.length();
  const bevel = Math.min(width, depth) * .12;
  const halfWidth = width * .5 - bevel, halfDepth = depth * .5 - bevel;
  const section = new THREE.Shape();
  section.moveTo(-halfWidth,-halfDepth);
  section.lineTo(halfWidth,-halfDepth);
  section.lineTo(halfWidth,halfDepth);
  section.lineTo(-halfWidth,halfDepth);
  section.closePath();
  const geometry = new THREE.ExtrudeGeometry(section, {
    depth: length - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1,
  });
  geometry.translate(0,0,-length*.5+bevel);
  geometry.rotateX(-Math.PI*.5);
  const positions = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  for (let i=0; i<positions.count; i++) {
    const cross = Math.abs(normal.getX(i)) > Math.abs(normal.getZ(i)) ? positions.getZ(i) : positions.getX(i);
    const endGrain = Math.abs(normal.getY(i)) > .96;
    geometry.attributes.uv.setXY(i, (endGrain ? positions.getX(i)*3.2 : positions.getY(i)*.78)+.43,
      (endGrain ? positions.getZ(i)*3.2 : cross*2.7)+.39);
  }
  const middle = a.add(b).multiplyScalar(.5);
  const timber = mesh(parent, geometry, material, ...middle);
  timber.quaternion.setFromUnitVectors(vertical, direction.normalize());
  return timber;
}

function driftPole(parent, start, end, radius, seed, material) {
  const a=point(start), b=point(end);
  const axis=b.clone().sub(a);
  const length=axis.length();
  axis.normalize();
  const across=new THREE.Vector3().crossVectors(axis,Math.abs(axis.y)>.80 ? new THREE.Vector3(1,0,0) : vertical).normalize();
  const depth=new THREE.Vector3().crossVectors(axis,across);
  const sides=10, sections=12, coordinates=[], uv=[], indices=[];
  for (let section=0; section<=sections; section++) {
    const t=section/sections;
    const bow=Math.sin(Math.PI*t)*radius*.32;
    const center=a.clone().lerp(b,t).addScaledVector(across,bow*Math.cos(seed+t*4.4))
      .addScaledVector(depth,bow*.7*Math.sin(seed+t*5.2));
    for (let side=0; side<=sides; side++) {
      const u=side/sides, angle=tau*u;
      const grain=.075*Math.sin(angle*5. + t*8.6+seed)+.057*Math.sin(angle*3. - t*18.1);
      const taper=1.07-.20*t+grain+.056*Math.sin(13.2*t+seed);
      const vertex=center.clone().addScaledVector(across,Math.cos(angle)*radius*taper)
        .addScaledVector(depth,Math.sin(angle)*radius*taper*.89);
      coordinates.push(...vertex);
      uv.push(t*length*.76,u*.46);
      if (section && side) {
        const i=section*(sides+1)+side;
        const j=i-sides-1;
        indices.push(j-1,j,i-1,j,i,i-1);
      }
    }
  }
  for (const [section,endPoint] of [[0,a],[sections,b]]) {
    const center=coordinates.length/3, base=section*(sides+1);
    coordinates.push(...endPoint);
    uv.push(.42,.43);
    for (let side=0;side<sides;side++) {
      if (section) indices.push(center,base+side,base+side+1);
      else indices.push(center,base+side+1,base+side);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(coordinates,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return mesh(parent,geometry,material);
}

function line(parent, coordinates, radius, material, segments = 10, sides = 6) {
  const route = new THREE.CatmullRomCurve3(coordinates.map(point));
  const geometry = new THREE.TubeGeometry(route, segments, radius, sides);
  return mesh(parent, geometry, material);
}

function braid(parent, points, radius, material, turns) {
  const route=new THREE.CatmullRomCurve3(points.map(point));
  line(parent,points,radius*.79,material,22,6);
  for (let strand=0;strand<2;strand++) {
    const offsets=[], count=6*turns;
    for (let i=0;i<=count;i++) {
      const t=i/count, angle=t*tau*turns+Math.PI*strand;
      const tangent=route.getTangentAt(t);
      const round=new THREE.Vector3().crossVectors(tangent,vertical).normalize();
      const up=new THREE.Vector3().crossVectors(round,tangent);
      const p=route.getPointAt(t).addScaledVector(round,radius*.52*Math.cos(angle))
        .addScaledVector(up,radius*.52*Math.sin(angle));
      offsets.push(p.toArray());
    }
    line(parent,offsets,radius*.52,material,count,4);
  }
}

function bolt(parent, x, y, z, radius, material, front = false) {
  const head = mesh(parent, new THREE.CylinderGeometry(radius, radius*.86, .013, 6), material, x,y,z);
  if (front) head.rotation.x = Math.PI / 2;
}

function stone(parent, x, y, z, sx, sy, sz, seed, material) {
  const geometry = new THREE.IcosahedronGeometry(1,2);
  const positions = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  for (let i=0; i<positions.count; i++) {
    const px=positions.getX(i), py=positions.getY(i), pz=positions.getZ(i);
    const along=px*6.4+pz*3.1+seed, across=py*4.2-pz*5.7, seam=pz*9.1-px*6.2;
    const shape = 1+.17*Math.sin(along)*Math.cos(across)+.095*Math.sin(seam);
    positions.setXYZ(i,px*shape,Math.max(-.74,py*shape),pz*shape);
    const vein = .34*Math.cos(along)*Math.cos(across), strata = .24*Math.cos(seam);
    const nx = normal.getX(i)-vein+strata, nz = normal.getZ(i)-vein*.45-strata*.8;
    const smooth = new THREE.Vector3(nx,normal.getY(i),nz).normalize();
    normal.setXYZ(i,smooth.x,smooth.y,smooth.z);
  }
  const object = mesh(parent,geometry,material,x,y,z);
  object.scale.set(sx,sy,sz);
  object.rotation.set(.16*Math.sin(seed),seed,-.12*Math.cos(seed));
}

function lashing(parent, x, y, z, width, height, depth, material) {
  for (let loop=0; loop<3; loop++) {
    const coordinates = [];
    for (let i=0; i<=12; i++) {
      const t=i/12, angle=t*tau;
      coordinates.push([x+(loop-1)*width*.36+.014*(t-.5),y+height*Math.cos(angle),z+depth*Math.sin(angle)]);
    }
    line(parent,coordinates,.008,material,12,5);
  }
  line(parent,[[x+.04,y+height-.005,z+.018],[x+.013,y+height+.026,z+.006],
    [x-.016,y+height+.023,z-.012],[x-.050,y+height+.010,z+.036]],.01,material,8,6);
}

function loadFinishes() {
  const loader = new THREE.TextureLoader();
  const texture = (file, rgb = false, repeat = true) => {
    const map = loader.load(new URL('./assets/'+file,import.meta.url).href);
    if (rgb) map.colorSpace = THREE.SRGBColorSpace;
    if (repeat) map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 4;
    return map;
  };
  const wood = new THREE.MeshStandardMaterial({
    color: 0xcbb698, map: texture('prep-board-albedo.webp',true),
    normalMap: texture('prep-board-normal.webp'), normalScale: new THREE.Vector2(.54,.54),
    roughnessMap: texture('prep-board-roughness.webp'), roughness: .92,
  });
  wood.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      diffuseColor.rgb = diffuseColor.rgb*1.52+vec3(.084,.073,.060);
    `).replace('#include <opaque_fragment>',`
      outgoingLight += diffuseColor.rgb*vec3(.19,.21,.23);
      #include <opaque_fragment>
    `);
  };
  const driftwood=wood.clone();
  driftwood.normalScale.set(.66,.66);
  driftwood.onBeforeCompile = shader => {
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float stoneGrey = dot(diffuseColor.rgb,vec3(.32,.54,.14));
      diffuseColor.rgb = diffuseColor.rgb*.61+vec3(.080,.073,.060)+stoneGrey*.83;
    `).replace('#include <opaque_fragment>',`
      outgoingLight += diffuseColor.rgb*vec3(.15,.16,.17);
      #include <opaque_fragment>
    `);
  };
  const submergedWood = wood.clone();
  submergedWood.color.set(0xa6a086);
  submergedWood.roughness = .78;
  submergedWood.onBeforeCompile = shader => {
    wood.onBeforeCompile(shader);
    shader.vertexShader = 'varying vec3 timberPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n timberPoint = position;');
    shader.fragmentShader = 'varying vec3 timberPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p = timberPoint;
      float lichen = sin(p.x*19.1+p.y*31.7) * cos(p.z*27.4-p.y*18.3) + .38*sin(p.x*45.1+p.z*31.8);
      float colonies = smoothstep(.58,.90,lichen) * (1.-smoothstep(.2,.48,p.y));
      float mineral = smoothstep(.16,.27,sin(p.x*92.1)*cos(p.y*137.1+p.z*79.8));
      diffuseColor.rgb *= mix(vec3(1.),vec3(.67,.89,.54),colonies*.48);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.41,.44,.28),colonies*.42*mineral);
    `);
  };
  const rock = new THREE.MeshStandardMaterial({ color:0xa9a79c, map:texture('rock-albedo.webp',true), roughness:.94 });
  const rope = new THREE.MeshStandardMaterial({color:0xb0986a,roughness:.92});
  const underwaterRope = new THREE.MeshStandardMaterial({color:0xc2a875,roughness:.86});
  const ballastTies = new THREE.MeshStandardMaterial({color:0x347993,roughness:.76});
  const hardware = new THREE.MeshStandardMaterial({color:0x494e4a,metalness:.55,roughness:.66});
  const tarnish = new THREE.MeshStandardMaterial({color:0x925c45,metalness:.35,roughness:.8});
  const slatePaint = new THREE.MeshStandardMaterial({color:0x344f4d,roughness:.81});
  const paper = new THREE.MeshStandardMaterial({color:0xe9d5a5,roughness:.97});
  const ink = new THREE.MeshStandardMaterial({color:0x778783,roughness:.95});
  const buoy = new THREE.MeshStandardMaterial({color:0xb16d43,roughness:.71});
  const fresh = new THREE.MeshPhysicalMaterial({
    color:0x64591e, side:THREE.DoubleSide, roughness:.25, clearcoat:.88, clearcoatRoughness:.17,
  });
  const dried = new THREE.MeshStandardMaterial({
    color:0x8c4a26, side:THREE.DoubleSide, roughness:.96,
  });
  for (const [material,dry] of [[fresh,false],[dried,true]]) {
    material.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec2 bladeUV;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n bladeUV = uv;');
      shader.fragmentShader = 'varying vec2 bladeUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float u = bladeUV.x-.5;
        float t = bladeUV.y;
        float crease = cos((u+.105*sin(t*16.))*48. + t*133.);
        float micro = sin(u*252.-t*437.)*cos(u*507.+t*299.);
        float veins = exp(-24.*abs(u+.014*sin(t*15.)));
        float mottled = sin(t*37.+u*17.)*cos(t*82.-u*23.);
        float margin = pow(abs(u)*2.,2.8);
        diffuseColor.rgb *= (.95+.10*mottled+.065*micro+${dry ? '.19' : '.094'}*crease)*(1.-.24*veins);
        diffuseColor.rgb += ${dry ? 'vec3(.16,.073,.025)*(.13+.54*margin)' : 'vec3(.087,.074,.017)*(.19+.31*margin)'};
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 grad = dFdx(vViewPosition)*dFdy(crease+.20*micro)-dFdy(vViewPosition)*dFdx(crease+.20*micro);
        normal = normalize(normal + grad*${dry ? '.44' : '.13'});
      `).replace('#include <opaque_fragment>',`
        float grazing = 1.-abs(dot(normal,normalize(vViewPosition)));
        outgoingLight += diffuseColor.rgb * (${dry ? '.29' : '.39'} + .16 * grazing * grazing);
        #include <opaque_fragment>
      `);
    };
    material.customProgramCacheKey = () => 'kelp-on-rack-'+Number(dry);
  }
  for (const material of [rope,underwaterRope,ballastTies]) {
    material.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec2 cordUV;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n cordUV = uv;');
      shader.fragmentShader = 'varying vec2 cordUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float twist = cos((cordUV.y*5. + cordUV.x*39.)*6.283);
        float fibre = cos(cordUV.x*3900.-cordUV.y*12.566);
        diffuseColor.rgb *= .84+.115*twist+.045*fibre;
      `);
    };
  }
  return { wood, driftwood, submergedWood, rock, rope, underwaterRope, ballastTies, hardware, tarnish, slatePaint, paper, ink, buoy, fresh, dried };
}

function applyCaustics(material, map, recess, clock, night) {
  const compile = material.onBeforeCompile;
  material.onBeforeCompile = shader => {
    compile.call(material,shader);
    shader.uniforms.farmCaustics = {value:map};
    shader.uniforms.farmSun = {value:recess};
    shader.uniforms.farmTime = clock;
    shader.uniforms.night = night;
    shader.vertexShader = 'varying vec3 farmPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vec4 farmVertex=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        farmVertex=instanceMatrix*farmVertex;
      #endif
      farmPoint = (modelMatrix*farmVertex).xyz;
      #include <project_vertex>
    `);
    shader.fragmentShader = `varying vec3 farmPoint; uniform sampler2D farmCaustics;
      uniform vec3 farmSun; uniform float farmTime; uniform float night;\n`+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 uvCaustic = (farmPoint.xz-farmPoint.y*farmSun.xz/farmSun.y)*.37;
      vec2 drift = vec2(.035,-.047)*farmTime;
      float focus = texture2D(farmCaustics,uvCaustic+drift).r;
      float crossFocus = texture2D(farmCaustics,vec2(-uvCaustic.y,uvCaustic.x)*1.26-drift*.74).r;
      float upward = .19+.81*max(0.,dot(normal,normalize(mat3(viewMatrix)*farmSun)));
      float wet = cameraPosition.y < -.035 ? 1. : .31;
      outgoingLight *= mix(vec3(1.),vec3(.69,.90,.93),wet);
      outgoingLight += vec3(.096,.186,.158)*max(pow(focus,2.4),pow(crossFocus,4.)*.52)*upward*wet*(1.-.91*night);
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey = () => 'farm-caustic-'+compile.toString();
}

function shade(group, w, d, darkness, x=0, z=0) {
  const material = new THREE.ShaderMaterial({
    uniforms: { darkness: {value:darkness} }, transparent:true, depthWrite:false,
    vertexShader:`varying vec2 p; void main(){p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float darkness; varying vec2 p;
      void main(){gl_FragColor=vec4(.08,.08,.063,darkness*(1.-smoothstep(.15,.51,length(p-.5))));}`,
  });
  const geometry = new THREE.PlaneGeometry(w,d,6,6);
  geometry.rotateX(-Math.PI*.5);
  geometry.translate(x,0,z);
  const coords = geometry.attributes.position;
  const element = new THREE.Vector3();
  for (let i=0; i<coords.count; i++) {
    group.localToWorld(element.fromBufferAttribute(coords,i));
    coords.setY(i,ground(element.x,element.z)-group.position.y+.018);
  }
  return mesh(group,geometry,material);
}

function shoreMaterials(root,{driftwood,wood,rock}) {
  const flax=[0x697832,0xa9a84e,0xbca45d].map(color=>new THREE.MeshStandardMaterial({color,side:THREE.DoubleSide}));
  const patches=Object.values(workshop.nodes).map((node,index)=>{
    const site=atSite(root,node);
    site.name=node.name;
    settle(site,{...node,yaw:index*2.39});
    renderBatch(site,parts=>{
      if (node.kind==='wood') {
        driftPole(parts,[-.76,.102,-.03],[.72,.091,.11],.114,index,driftwood);
        driftPole(parts,[-.31,.10,.01],[-.60,.19,-.30],.048,index+1,driftwood);
        driftPole(parts,[-.53,.055,.23],[.34,.066,.30],.068,index+2,wood);
        driftPole(parts,[-.38,.067,-.22],[.48,.21,.21],.058,index+3,driftwood);
      } else if (node.kind==='stone') {
        for(let i=0;i<8;i++) {
          const a=i*2.4,r=Math.sqrt(i)*.19,w=.22-.012*i;
          stone(parts,Math.cos(a)*r,w*.43,Math.sin(a)*r*.74,w*1.14,w*.76,w,i+index,rock);
        }
      } else {
        for(let i=0;i<32;i++) {
          const a=i*2.4,t=i/32,w=.033+.018*Math.sin(i),height=.89-t*.55;
          const leaf=new THREE.PlaneGeometry(1,1,1,6);
          const pos=leaf.attributes.position;
          for(let j=0;j<pos.count;j++) {
            const u=pos.getY(j)+.5;
            pos.setXYZ(j,pos.getX(j)*w*2*(1-u*u),u*height,.11*t+u*u*(.055+.56*t));
          }
          leaf.computeVertexNormals();
          mesh(parts,leaf,flax[i%3],.08*Math.sin(a),-.02,.08*Math.cos(a)).rotation.y=a;
        }
        for(let j=0;j<6;j++) {
          const x=.14*Math.sin(j*2.4),z=.14*Math.cos(j*2.4),y=.73+.26*Math.cos(j*7);
          beam(parts,[0,0,0],[x,y,z],.011,flax[0]);
          const tip=mesh(parts,new THREE.SphereGeometry(1,6,5),flax[2],x,y,z);
          tip.scale.set(.026,.109,.024);
          tip.rotation.z=-x;
        }
      }
    });
    return {site,node};
  });
  return s=>{
    for (const {site,node} of patches) {
      site.visible=Math.hypot(s.x-node.x,s.z-node.z)<44 && workshop.available(s,node);
    }
  };
}

function createBed(root, finishes) {
  const site=atSite(root,places.bed);
  const bed=new THREE.Group();
  site.add(bed);
  const { submergedWood,underwaterRope,ballastTies,rock,hardware }=finishes;
  renderBatch(bed, parts => {
    for (const sign of [-1,1]) {
      const side=sign*.96;
      for (const back of [-1,1]) {
        const end=back*.59,y=0;
        stone(parts,side+sign*.128,y+.060,end+.109*back,.219,.164,.223,sign*1.6+back,rock);
        stone(parts,side+sign*.193,y+.029,end-.152*back,.15,.082,.14,back*2.3+sign*.54,rock);
        stone(parts,side-sign*.132,y+.032,end+.14*back,.128,.10,.138,back+sign*.54,rock);
        const crown=.66+.019*back+.013*sign;
        beam(parts,[side,y-.025,end],[side+sign*.024,crown,end-back*.031],.153,submergedWood,.137);
        braid(parts,[[side-sign*.13,y+.074,end+back*.11],[side-sign*.055,.23,end+back*.10],
          [side+sign*.04,.32,end+back*.079],[side+sign*.155,y+.11,end+back*.192],
          [side+sign*.247,y+.072,end+.130*back]],.018,ballastTies,10);
        for (let wrap=0; wrap<3; wrap++) {
          const height=.293+wrap*.027+.12*Math.max(0,y);
          const coords=[];
          for(let i=0;i<=16;i++) {
            const angle=tau*i/16, cosine=Math.cos(angle), sine=Math.sin(angle);
            coords.push([side+sign*.011+.087*Math.sign(cosine)*Math.abs(cosine)**.50,height+.009*i/16,
              end-back*.020+.076*Math.sign(sine)*Math.abs(sine)**.50]);
          }
          line(parts,coords,.0125,ballastTies,18,6);
        }
        bolt(parts,side+sign*.028,crown-.033,end+back*.056,.015,hardware,true);
      }
      beam(parts,[side,.366,-.686],[side,.373,.67],.138,submergedWood,.140);
      beam(parts,[-1.092,.285,sign*.57],[1.102,.296,sign*.57],.137,submergedWood,.146);
      for (const bx of [-.96,.96]) lashing(parts,bx,.389,sign*.570,.184,.073,.106,underwaterRope);
    }
    for (const row of [-.35,.35]) {
      braid(parts,[[-1.040,.340,row],[-1.022,.395,row],[-.952,.409,row],[-.85,.38,row],[-.40,.38,row],
        [0,.38,row],[.40,.38,row],[.85,.38,row],[.951,.409,row],[1.021,.39,row],[1.041,.342,row]],.017,underwaterRope,24);
      for (const px of [-.8,-.4,0,.4,.8]) {
        const seedTie = mesh(parts,new THREE.TorusGeometry(.025,.008,6,11),underwaterRope,px,.381,row);
        seedTie.rotation.y = Math.PI*.5;
      }
    }
  },false);
  return previewSite(site,'bed',bed);
}

function strip(parent, material, x,y,z,length,width,yaw,dry,phase) {
  const positions=[],indices=[],uv=[];
  const ca=Math.cos(yaw),sa=Math.sin(yaw);
  const rows=22, columns=8, breadth=dry ? .67 : 1;
  for (let row=0; row<=rows; row++) {
    const t=row/rows;
    const curve=Math.sin(t*4.8+phase)-Math.sin(phase);
    const spread=(.054+.946*Math.pow(Math.sin(Math.PI*t),.78))*(1.+.17*Math.sin(t*20.+phase));
    const centerY=-length*t*(dry?.85:.95)+.024*Math.sin(12*t+phase)*t;
    const centerZ=length*(.20*t+.18*curve*t)+(dry?.055:.023)*Math.sin(t*19+phase)*t;
    const sway=length*(dry?.18:.12)*curve*t;
    const bend=(dry?1.31:.56)*Math.sin(t*7.9+phase)*t;
    for (let column=0; column<=columns; column++) {
      const u=column/columns, fan=u-.5, margin=4*fan*fan;
      const fringe=margin*(dry?.20:.13)*Math.sin(t*(dry?59.:42.)+fan*2.6+phase);
      const widthAtRow=width*breadth*spread*(1+fringe);
      const cross=fan*widthAtRow;
      const rolled=cross*Math.cos(bend);
      const ruffle=(.009+.014*margin)*spread*Math.sin(t*(dry?60.:35.)-5.*fan+phase);
      const across=rolled+sway, forward=centerZ+cross*Math.sin(bend)+ruffle;
      positions.push(x+across*ca-forward*sa,y+centerY+ruffle*.35,z+across*sa+forward*ca);
      uv.push(u,t);
      if (row && column) {
        const cell=row*(columns+1)+column, back=cell-columns-1;
        indices.push(back-1,cell-1,cell,back-1,cell,back);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  mesh(parent,geometry,material);
}

function dulseSprig(parent,material,{x,y,z,seed,length,width,angle,direction=1,count=4, tilt=0}) {
  for (let i=0;i<count;i++) {
    const shape=new THREE.PlaneGeometry(1,1,5,8);
    const p=shape.attributes.position, uv=shape.attributes.uv;
    const variant=(i+seed)%4;
    const h=length*(.70+.30*Math.sin(i*1.71+seed)**2), w=width*(.69+.30*Math.cos(i*.9+seed)**2);
    const lean=(i-(count-1)*.5)*.11+.085*Math.sin(seed);
    for (let j=0;j<p.count;j++) {
      const t=uv.getY(j);
      const across=uv.getX(j)-.5;
      p.setXYZ(j,across*w+lean*h*t*t,direction*h*(t-.055),h*t*t*.20+.085*across*Math.sin(t*5.7+i));
      uv.setXY(j,(variant%2+across+.5)/2,((1-Math.floor(variant/2))+t)/2);
    }
    shape.computeVertexNormals();
    const blade=mesh(parent,shape,material,x+.041*Math.sin(i*5.8),y,z+.037*Math.cos(i*4.2));
    blade.rotation.set(tilt+.21*Math.sin(i+seed),angle+.41*(i-(count-1)*.5),.088*Math.sin(i*2.7),'YXZ');
  }
}

function createRack(root,finishes,dulse) {
  const site = atSite(root,places.rack,-.21);
  const frame = new THREE.Group(), wetBatch = new THREE.Group(), dryBatch = new THREE.Group();
  const freshDulse=new THREE.Group(), dryDulse=new THREE.Group();
  site.add(frame,wetBatch,dryBatch,freshDulse,dryDulse);
  const { wood,driftwood,rope,fresh,dried } = finishes;
  const hangerSlots=[-.69,-.411,-.137,.144,.422,.702];
  // Spread the two portions over three hooks each so air gets between the fronds.
  renderBatch(frame,parts => {
    for (const end of [-1,1]) {
      const x=end*.82;
      for (const corner of [-1,1]) {
        driftPole(parts,[x+end*.083,-.16,corner*.466],
          [x-end*.036,1.57+.046*corner-.024*end,-corner*.058],.088,end*1.8+corner*2.7,driftwood);
      }
      driftPole(parts,[x,.614,-.440],[x+.003,.623,.435],.043,end*2.2,driftwood);
    }
    for (const side of [-1,1]) {
      driftPole(parts,[-.972,.771,side*.348],[.952,.779,side*.352],.061,side*3.1,driftwood);
      driftPole(parts,[-.824,.411,side*.378],[-.51,.746,side*.33],.035,side*3.8,driftwood);
      driftPole(parts,[.856,.42,side*.385],[.516,.743,side*.345],.034,side*2.7,driftwood);
      for (const end of [-1,1]) {
        lashing(parts,.841*end,.785,side*.348,.123,.090,.079,rope);
      }
    }
    driftPole(parts,[-1.063,1.433,.034],[1.078,1.453,.025],.071,2.4,driftwood);
    for (const end of [-1,1]) {
      const x=end*.805;
      lashing(parts,x,1.431,.026,.29,.091,.119,rope);
      for (let i=0;i<3;i++) {
        const shift=(i-1)*.025;
        line(parts,[[x-.123+shift,1.374,.086],[x-.079+shift,1.416,.149],
          [x+.029+shift,1.495,.146],[x+.104+shift,1.527,.036]],.014,rope,13,6);
      }
      driftPole(parts,[end*.865,.767,-.410],[end*.861,.774,.409],.049,end*2.8,driftwood);
    }
    for (const x of [-.57,0,.57]) driftPole(parts,[x,.778,-.33],[x+.014,.773,.335],.019,x*2.5,driftwood);
    for (let i=0; i<25; i++) {
      const x=-.83+i*.069;
      const undulation=.015*Math.sin(i*2.38);
      line(parts,[[x,.814,-.356],[x+undulation,.796,-.16],[x-.29*undulation,.796,.17],[x,.814,.356]],.0075,rope,9,5);
    }
    for (let i=0;i<10;i++) {
      const z=-.318+i*.0704;
      const wave=.018*Math.sin(i*3.45);
      line(parts,[[-.88,.817,z],[-.46,.799,z+wave],[.13,.795,z-.76*wave],[.88,.816,z]],.0076,rope,15,5);
    }
    for (const [i,x] of hangerSlots.entries()) {
      const hook=1.443+.015*Math.sin(i*2.8);
      const bottom=1.295+.030*Math.sin(i*2.1);
      line(parts,[[x-.012,hook-.047,-.019],[x,hook+.039,-.026],[x+.014,hook+.075,.036],
        [x+.012,hook+.039,.094],[x,bottom+.036,.096],[x-.021,bottom-.027,.117],
        [x-.007,bottom-.052,.135],[x+.022,bottom-.031,.139],[x+.020,bottom+.051,.109]],.0125,rope,19,6);
      driftPole(parts,[x-.050,bottom+.011,.106],[x+.034,bottom+.060,.124],.014,i*.92,driftwood);
    }
  });
  for (const [batch,material,dry] of [[wetBatch,fresh,false],[dryBatch,dried,true]]) {
    renderBatch(batch,parts => {
      for (const [index,x] of hangerSlots.entries()) {
        const tie=1.303+.030*Math.sin(index*2.1);
        const offset=Math.sin(index*2.49);
        for (const [piece,length,width,angle] of [[0,.505,.158,.08],[1,.466,.142,-.26],[2,.372,.099,.46],[3,.42,.125,-.45]]) {
          strip(parts,material,x+(piece-1.6)*.019,tie+.010*piece,.120+.019*Math.sin(piece*7.0),
            length*(dry?.96:1)+.025*offset,width,angle+offset*.14,dry,.94+index*.99+piece*1.52);
        }
      }
    },false);
  }
  for (const [batch,material,dry] of [[freshDulse,dulse.fresh,false],[dryDulse,dulse.dry,true]]) {
    renderBatch(batch,parts=>{
      for (let seed=0;seed<3;seed++) {
        dulseSprig(parts,material,{ x: hangerSlots[seed*2+1], y:1.324, z:.133,
          seed, length:dry?.343:.447, width:dry?.196:.250, angle:.141*seed, direction:-1, count:5 });
      }
    },false);
  }
  const locate=previewSite(site,'rack',frame);
  return s=>{
    locate(s);
    const {rack:state,rackCrop:crop}=s.farm;
    wetBatch.visible = state === 'drying' && crop!=='dulse';
    dryBatch.visible = state === 'ready' && crop!=='dulse';
    freshDulse.visible=state==='drying' && crop==='dulse';
    dryDulse.visible=state==='ready' && crop==='dulse';
  };
}

function createOrderPost(root,finishes) {
  const site = atSite(root,places.order,.36);
  const { wood,rope,hardware,tarnish,slatePaint,paper,ink } = finishes;
  renderBatch(site,parts => {
    for (const side of [-1,1]) {
      const x=side*.29;
      beam(parts,[x,-.12,0],[x-.022*side,1.18,.009],.092,wood,.106);
    }
    for (let i=0; i<5; i++) beam(parts,[-.431,.589+i*.108,0],[.419,.597+i*.108,.004],.104,slatePaint,.064);
    beam(parts,[-.47,1.105,.073],[.461,1.114,.062],.075,wood,.162);
    beam(parts,[-.409,.502,.041],[.414,.505,.042],.060,wood,.084);
    beam(parts,[-.423,.49,.038],[-.421,1.114,.048],.06,wood,.075);
    beam(parts,[.422,.492,.038],[.422,1.114,.043],.06,wood,.075);
    line(parts,[[-.31,1.174,.025],[-.16,1.208,.060],[.02,1.219,.054],[.18,1.194,.047],[.31,1.174,.005]],.013,rope,14,6);
    const receipt=mesh(parts,new THREE.PlaneGeometry(.402,.370),paper,-.086,.81,.062);
    receipt.rotation.z=.074;
    const note=mesh(parts,new THREE.PlaneGeometry(.190,.201),paper,.244,.705,.062);
    note.rotation.z=-.064;
    for (let row=0; row<5; row++) {
      const y=.908-.043*row;
      const rule=mesh(parts,new THREE.PlaneGeometry(row===0?.261:.201+.032*Math.sin(row*1.1),row===0?.012:.006),ink,-.094,y,.064);
      rule.rotation.z=.074;
    }
    bolt(parts,-.074,.985,.068,.025,tarnish,true);
    bolt(parts,.244,.798,.068,.020,hardware,true);
  });
  shade(site,1.02,.52,.33);
}

function createOysters(root, finishes, clock, caustics) {
  const buyer=atSite(root,places.oysterTrade,.17);
  const rack=atSite(root,places.oysterRack,-.36);
  const bags=new THREE.Group(), juveniles=new THREE.Group(), adults=new THREE.Group();
  rack.add(bags,juveniles,adults);
  const { wood, driftwood, submergedWood, underwaterRope, rope, buoy, rock, paper, ink }=finishes;
  const meshTwine=new THREE.MeshStandardMaterial({ color:0x293f3c, roughness:.92 });
  const edge=new THREE.MeshStandardMaterial({ color:0x537066, roughness:.76 });
  const rim=new THREE.MeshStandardMaterial({ color:0x7d8174, roughness:.62, metalness:.26 });
  const shell=new THREE.MeshStandardMaterial({ color:0xd1c9b9, roughness:.69, side:THREE.DoubleSide });
  shell.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 shellUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n shellUV = uv;');
    shader.fragmentShader='varying vec2 shellUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float r=shellUV.y, a=shellUV.x*6.283185;
      float wash=sin(r*49.+1.2*sin(a*7.))*.14+sin(a*20.+r*5.)*.06;
      float bands=sin(r*40.+1.9*sin(a*3.+r*.85))*.5+.5;
      float tarnish=smoothstep(.22,.82,.52+.24*sin(a*5.+r*5.)+.18*cos(a*7.+r*2.));
      vec3 growth=mix(vec3(.38,.47,.44),vec3(.96,.91,.77),smoothstep(.15,.80,r));
      growth=mix(growth,vec3(.45,.32,.50),tarnish*.33);
      diffuseColor.rgb *= growth*(.72+wash+.30*pow(bands,4.0));
    `);
  };
  caustics?.(meshTwine,edge,rim,shell);
  renderBatch(buyer, parts=>{
    for (const x of [-.47,.47]) for (const z of [-.27,.27]) {
      beam(parts,[x,-.10,z],[x*.87,.77,z*.87],.075,wood);
    }
    for (let i=0;i<5;i++) {
      const z=-.30+i*.15;
      beam(parts,[-.53,.81,z],[.53,.805,z+.007],.145,driftwood,.038);
    }
    for (const x of [-.37,.37]) {
      beam(parts,[x,.36,-.25],[x,.365,.25],.045,wood);
      beam(parts,[x,.79,-.30],[x,1.30,-.31],.064,wood);
    }
    beam(parts,[-.45,1.24,-.28],[.45,1.255,-.28],.124,wood,.052);
    const tag=mesh(parts,new THREE.PlaneGeometry(.31,.17),paper,.15,1.236,-.246);
    tag.rotation.z=.072;
    for (let i=0;i<3;i++) mesh(parts,new THREE.PlaneGeometry(.20-i*.037,.009),ink,.15,1.267-i*.035,-.244);
    for (const x of [-.18,.19]) line(parts,[[x,.837,.21],[x+.13,.936,.18],[x+.08,.99,.09],
      [x-.01,.98,.088],[x-.048,.869,.118]],.018,rope,13,6);
  });
  shade(buyer,1.35,.90,.38);
  renderBatch(bags,parts=>{
    for (const x of [-1.15,1.15]) {
      driftPole(parts,[x,-.19,-.48],[x+.034,.91,-.445],.078,x*2,submergedWood);
      driftPole(parts,[x,-.18,.45],[x-.025,.90,.427],.075,x*3.1,submergedWood);
      driftPole(parts,[x,.35,-.56],[x,.347,.56],.09,x*1.6,submergedWood);
      for (const z of [-.45,.43]) {
        const stone=mesh(parts,new THREE.IcosahedronGeometry(.17,1),rock,x+.13,.05,z);
        stone.scale.set(1.48,.61,1.17);
        lashing(parts,x,.39,z,.20,.08,.105,underwaterRope);
        const wedge=mesh(parts,new THREE.IcosahedronGeometry(.14,1),rock,x-.103,.027,z+.093);
        wedge.scale.set(1.13,.59,1.31);
        line(parts,[[x+.21,.068,z+.084],[x+.037,.133,z+.041],[x-.03,.347,z],
          [x+.03,.422,z-.023],[x+.078,.390,z-.088]],.017,underwaterRope,14,6);
      }
    }
    for (const z of [-.399,.389]) beam(parts,[-1.28,.395,z],[1.28,.405,z],.085,submergedWood);
    for (const x of [-.72,0,.72]) {
      const y=.462, w=.306, d=.35, h=.118;
      const corners=[[x-w,y,-d],[x+w,y,-d],[x+w,y,d],[x-w,y,d]];
      for (let i=0;i<4;i++) {
        const a=corners[i], b=corners[(i+1)%4];
        line(parts,[a,[a[0],y+h,a[2]],[b[0],y+h,b[2]],b],.015,edge,10,5);
        line(parts,[[a[0],y+h+.012,a[2]],[b[0],y+h+.012,b[2]]],.009,rim,4,5);
        line(parts,[a,b],.009,edge,4,5);
      }
      for (let i=0;i<=12;i++) {
        const gx=x-w+i*w/6;
        line(parts,[[gx,y+h,-d],[gx+.013,y+.028,-d],[gx+.019,y+.025,d],[gx,y+h,d]],.005,meshTwine,9,4);
      }
      for (let i=0;i<=13;i++) {
        const z=-d+i*d/6.5;
        line(parts,[[x-w,y+h,z],[x-w+.015,y+.029,z],[x+w-.015,y+.026,z],[x+w,y+h,z]],.005,meshTwine,9,4);
      }
    }
  },false);
  const shellShape=oysterGeometry();
  renderBatch(buyer,parts=>{
    for (const z of [-.24,.043]) beam(parts,[-.456,.894,z],[.034,.893,z],.085,wood,.048);
    for (const x of [-.427,.006]) beam(parts,[x,.891,-.242],[x,.895,.047],.086,wood,.051);
    beam(parts,[-.432,.845,-.11],[.012,.846,-.11],.254,driftwood,.036);
    for (let i=0;i<8;i++) {
      const cc=mesh(parts,shellShape.clone(),shell,-.391+i%4*.112,.877+.008*Math.cos(i),-.168+.117*Math.floor(i/4));
      cc.rotation.set(.16*Math.sin(i),i*1.83,-.17*Math.cos(i*.9));
      cc.scale.setScalar(.115+.015*Math.cos(i*3.1));
    }
  });
  for (const [group,scale,rows] of [[juveniles,.068,2],[adults,.138,3]]) {
    renderBatch(group,parts=>{
      for (const x of [-.72,0,.72]) {
        for (let i=0;i<rows*4;i++) {
          const cx=x+(i%4-1.5)*.117+.028*Math.cos(i*3+x);
          const z=(Math.floor(i/4)-(rows-1)/2)*.184+.036*Math.sin(i*2+x);
          const item=mesh(parts,shellShape.clone(),shell,cx,.487+.025*Math.cos(i*3),z);
          item.rotation.set(.21*Math.sin(i*1.82),i*2.38+x,.26*Math.cos(i*3.73));
          const size=scale*(.86+.25*Math.sin(i*1.9+x)**2);
          item.scale.set(size,size*.96,size);
          const underside=mesh(parts,shellShape.clone(),shell,cx,.487+.025*Math.cos(i*3)-.009,z);
          underside.rotation.copy(item.rotation);
          underside.scale.set(size*.94,-size*.73,size*.94);
          if (rows===3 && i%4!==2) {
            const cluster=mesh(parts,shellShape.clone(),shell,cx+.033,.531+.022*Math.sin(i),z+.035);
            cluster.rotation.set(.44*Math.cos(i),i*2.82+x+.6,.32*Math.sin(i*1.72));
            cluster.scale.setScalar(size*.72);
          }
        }
      }
    },false);
  }
  shellShape.dispose();
  const float=new THREE.Group();
  const floatY=-ground(places.oysterRack.x,places.oysterRack.z);
  rack.add(float);
  renderBatch(float,parts=>{
    for (const x of [-1.23,1.23]) {
      line(parts,[[x,.39,-.43],[x-.12,floatY*.54,-.58],[x,floatY-.044,-.54]],.015,underwaterRope,17,6);
      const marker=mesh(parts,new THREE.SphereGeometry(.21,16,10),buoy,x,floatY+.017,-.54);
      marker.scale.set(1.25,.84,.83);
      const collar=mesh(parts,new THREE.TorusGeometry(.181,.021,7,18),rope,x,floatY+.023,-.54);
      collar.rotation.y=Math.PI*.5;
    }
  },false);
  return s=>{
    buyer.visible=!!(s.farm.crownClams || s.gathered.crownClam) || (s.campTime !== null && s.farm.order !== 'trial');
    const crop=s.oysters.rack;
    rack.visible=crop!=='unbuilt';
    juveniles.visible=crop==='growing';
    adults.visible=crop==='ready';
    float.position.y=.018*Math.sin(clock.value*1.8);
  };
}

function createFishPen(root, finishes, clock, caustics) {
  const buyer=atSite(root,places.fishTrade,-.20);
  const site=atSite(root,places.fishPen,.11);
  const frame=new THREE.Group(), tackle=new THREE.Group(), school=new THREE.Group();
  site.add(frame,tackle,school);
  const { wood, driftwood, underwaterRope, rope, rock, paper, ink, hardware }=finishes;
  const ring=new THREE.MeshStandardMaterial({ color:0x364f53, roughness:.74 });
  const net=new THREE.MeshStandardMaterial({ color:0x53675a, roughness:.94, side:THREE.DoubleSide });
  const footline=new THREE.MeshStandardMaterial({ color:0x4c6056, roughness:.94 });
  const handrail=new THREE.MeshStandardMaterial({ color:0x637b7c, roughness:.62, metalness:.25 });
  const receiver=new THREE.MeshStandardMaterial({ color:0x435651, roughness:.69, metalness:.20 });
  const pontoonFloat=new THREE.MeshStandardMaterial({ color:0xcb6633, roughness:.82 });
  pontoonFloat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 floatScuff;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n floatScuff=position;');
    shader.fragmentShader='varying vec3 floatScuff;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=floatScuff;
      float scuff=abs(sin(p.x*62.1+p.y*23.4+p.z*81.3)*sin(p.x*24.6-p.z*47.3));
      float crust=smoothstep(.57,.98,scuff)*(1.-smoothstep(.06,.32,fract(p.y)));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.092,.063),.72*crust);
      diffuseColor.rgb+=vec3(.095,.071,.036)*pow(scuff,9.);
    `);
  };
  net.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 weaveUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n weaveUV=uv;');
    shader.fragmentShader='varying vec2 weaveUV;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
      vec2 grid=weaveUV*vec2(102.,21.);
      vec2 diamonds=abs(fract(vec2(grid.x+grid.y,grid.x-grid.y))-.5);
      float twine=min(diamonds.x,diamonds.y);
      if (twine>.066) discard;
      diffuseColor.rgb *= .79+.29*sin(grid.y*.9+grid.x*.16)*sin(grid.x*.36);
    `);
  };
  const {shape:bream,finish:skin}=createBreamAppearance();
  const fins=new THREE.MeshStandardMaterial({ color:0x839c91, roughness:.58, side:THREE.DoubleSide });
  caustics?.(ring,net,footline,handrail,skin,fins,pontoonFloat,receiver);
  const waterline=-site.position.y;
  const radius=1.58;
  const depth=Math.min(1.45,waterline-.34);
  const at=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
  renderBatch(frame,parts=>{
    const wall=new THREE.CylinderGeometry(radius-.008,radius-.24,depth,64,5,true);
    mesh(parts,wall,net,0,waterline-depth*.5,0);
    const floor=mesh(parts,new THREE.CircleGeometry(radius-.232,48),net,0,waterline-depth,0);
    floor.rotation.x=-Math.PI*.5;
    for (let i=0;i<8;i++) {
      const a=i/8*tau, b=(i+1)/8*tau;
      for (const [r,y] of [[radius,waterline+.09],[radius+.115,waterline+.05]]) {
        line(parts,[at(a+.018,r,y),at((a+b)*.5,r,y),at(b-.018,r,y)],.056,ring,12,8);
      }
      line(parts,[at(a,radius-.233,waterline-depth),at((a+b)*.5,radius-.234,waterline-depth),at(b,radius-.235,waterline-depth)],.018,footline,10,5);
      const marker=mesh(parts,new THREE.CapsuleGeometry(.145,.26,6,16),pontoonFloat,
        ...at(a,radius+.105,waterline+.045));
      marker.scale.set(.91,1,.95);
      marker.rotation.set(Math.PI*.5,-a,0,'YXZ');
      for (const shift of [-.146,.146]) {
        const origin=at(a,radius+.108,waterline+.052);
        const collar=mesh(parts,new THREE.TorusGeometry(.145,.025,7,18),receiver,
          origin[0]+Math.sin(a)*shift,origin[1],origin[2]-Math.cos(a)*shift);
        collar.rotation.y=-a;
      }
      const post=at(a,radius+.112,waterline+.10);
      const joint=mesh(parts,new THREE.CylinderGeometry(.062,.075,.106,12),receiver,
        ...at(a,radius+.116,waterline+.121));
      joint.rotation.z=.04;
      for (const sign of [-1,1]) {
        const [x,y,z]=at(a+sign*.026,radius+.19,waterline+.132);
        bolt(parts,x,y,z,.019,hardware);
      }
      if (i!==7) {
        const top=at(a,radius+.115,waterline+.37);
        beam(parts,post,top,.033,handrail);
        if (i!==6) line(parts,[top,at((a+b)*.5,radius+.113,waterline+.35),at(b,radius+.115,waterline+.37)],.014,handrail,10,6);
      }
      if (i%2===0) line(parts,[at(a,radius-.05,waterline-.04),at(a,radius-.12,waterline-depth*.48),
        at(a,radius-.232,waterline-depth)],.014,footline,12,5);
      if (i%2===0) {
        const post=mesh(parts,new THREE.IcosahedronGeometry(.23,1),rock,...at(a,radius+.27,.04));
        post.scale.set(1.32,.62,1.08);
        line(parts,[at(a,radius+.27,.12),at(a+.13,radius+.17,waterline*.58),at(a,radius+.04,waterline+.03)],
          .021,underwaterRope,15,7);
      }
    }
  },false);
  const scoop=mesh(tackle,new THREE.TorusGeometry(.23,.021,7,18),ring,-1.69,waterline+.27,-.23);
  scoop.rotation.set(1.25,0,.60);
  beam(tackle,[-1.90,waterline+.42,-.19],[-2.65,waterline+.66,-.16],.042,wood);
  lashing(tackle,-1.47,waterline+.10,-.44,.15,.095,.13,rope);
  renderBatch(buyer,parts=>{
    for (const x of [-.49,.49]) {
      beam(parts,[x,-.15,-.20],[x*.91,.89,-.24],.065,wood);
      beam(parts,[x,-.14,.26],[x*.91,.90,-.21],.065,driftwood);
    }
    for(let i=0;i<5;i++) {
      beam(parts,[-.54,.712+i*.082,-.195],[.52,.72+i*.082,-.19],.071,wood,.054);
    }
    const tag=mesh(parts,new THREE.PlaneGeometry(.31,.22),paper,-.09,.92,-.155);
    tag.rotation.z=-.106;
    for (let i=0;i<4;i++) mesh(parts,new THREE.PlaneGeometry(.22-i*.027,.010),ink,-.094,.982-i*.033,-.151);
    for (const x of [-.44,.43]) beam(parts,[x,.077,.14],[x,.080,.64],.064,driftwood);
    for (let i=0;i<6;i++) beam(parts,[-.49,.119,.172+i*.078],[.49,.117,.171+i*.078],.064,wood,.041);
    for (const side of [-.49,.49]) {
      beam(parts,[side,.135,.154],[side,.35,.152],.064,wood);
      beam(parts,[side,.132,.643],[side,.34,.644],.064,wood);
      beam(parts,[side,.313,.141],[side,.32,.659],.065,driftwood);
    }
  });
  shade(buyer,1.53,1.25,.36);
  const count=10;
  const pace=Array.from({length:count},()=>({slip:0,comfort:0,x:0,z:0,turn:0,ready:false}));
  let lastTime=null;
  const player=new THREE.Vector3();
  const animal=new THREE.Object3D(), joint=new THREE.Object3D();
  const matrix=new THREE.Matrix4();
  const shape=new THREE.Shape();
  shape.moveTo(0,0);
  shape.lineTo(-.169,.093);
  shape.lineTo(-.141,0);
  shape.lineTo(-.174,-.086);
  shape.closePath();
  bream.scale(1.09,1.05,1);
  const swimming=new Float32Array(count*2);
  const swimAttribute=new THREE.InstancedBufferAttribute(swimming,2);
  swimAttribute.setUsage(THREE.DynamicDrawUsage);
  bream.setAttribute('swimming',swimAttribute);
  const priorSkin=skin.onBeforeCompile;
  const skinKey=skin.customProgramCacheKey?.();
  skin.customProgramCacheKey=()=>String(skinKey)+'pen flex';
  skin.onBeforeCompile=shader=>{
    priorSkin?.call(skin,shader);
    shader.vertexShader='attribute vec2 swimming;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
        #include <begin_vertex>
        float rear=smoothstep(.03,.25,-position.x);
        transformed.z+=swimming.x*rear*rear + swimming.y*rear*(1.-rear);
      `);
  };
  const body=new THREE.InstancedMesh(bream,skin,count);
  const finShape=new THREE.Shape();
  finShape.moveTo(-.12,.073);
  finShape.quadraticCurveTo(-.033,.151,.076,.133);
  finShape.quadraticCurveTo(.091,.118,.10,.079);
  finShape.closePath();
  const spine=new THREE.InstancedMesh(new THREE.ShapeGeometry(finShape,12),fins,count);
  const tail=new THREE.InstancedMesh(new THREE.ShapeGeometry(shape),fins,count);
  const eyes=new THREE.InstancedMesh(new THREE.SphereGeometry(.012,8,6),ink,count*2);
  const batch=[body,spine,tail,eyes];
  for (const part of batch) {
    part.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    part.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,waterline-.68,0),2);
    school.add(part);
  }
  return s=>{
    buyer.visible=s.campTime !== null && s.oysters.sales>0;
    const state=s.fishery.pen;
    site.visible=state!=='unbuilt';
    school.visible=state!=='unbuilt' && state!=='empty';
    if (!school.visible) {
      lastTime=null;
      for (const fish of pace) fish.ready=false;
      return;
    }
    const age=clock.value;
    const dt=lastTime===null ? 0 : THREE.MathUtils.clamp(age-lastTime,0,.1);
    lastTime=age;
    const growth=state==='ready' ? 1 : Math.min(1,s.fishery.elapsed/63);
    site.worldToLocal(player.set(s.x,s.y,s.z));
    for (let i=0;i<count;i++) {
      const phase=(i%5)*tau/5+Math.floor(i/5)*.54;
      const fish=pace[i];
      const orbit=i<5 ? .96 : .63;
      const lead=age*.82+.20*Math.sin(age*1.08);
      const center=phase+lead+.066*Math.sin(age*1.12+i*.87);
      const level=waterline-(i<5 ? .37 : .81)+.13*Math.sin(lead*1.34+.20*i);
      const dx=orbit*Math.cos(center)-player.x,dz=orbit*Math.sin(center)-player.z;
      const gap=Math.hypot(dx,level-player.y,dz);
      const clear=s.wet ? 1-THREE.MathUtils.smoothstep(gap,.35,1.18) : 0;
      const away=Math.sign(dx*-Math.sin(center)+dz*Math.cos(center)) || 1;
      fish.slip+=(clear*.32*away-fish.slip)*(1-Math.exp(-dt*(clear ? 5.2 : 1.65)));
      fish.comfort+=(clear*(level>player.y ? .24 : -.25)-fish.comfort)*(1-Math.exp(-dt*5.2));
      const py=THREE.MathUtils.clamp(level+fish.comfort,waterline-depth+.20,waterline-.27);
      const a=center+fish.slip;
      const x=orbit*Math.cos(a), z=orbit*Math.sin(a);
      const speedX=x-fish.x, speedZ=z-fish.z;
      const next=-Math.atan2(speedZ,speedX);
      if (!fish.ready) fish.turn=-a-Math.PI/2;
      if (fish.ready && dt && Math.hypot(speedX,speedZ)>1e-4) {
        const d=Math.atan2(Math.sin(next-fish.turn),Math.cos(next-fish.turn));
        fish.turn+=d*(1-Math.exp(-dt*12));
      }
      Object.assign(fish,{x,z,ready:true});
      animal.position.set(x,py,z);
      const roll=-.19+.078*Math.sin(a*1.63);
      animal.rotation.set(.047*Math.sin(age*8.6+i*.91),fish.turn,roll,'YXZ');
      animal.scale.setScalar(.39+(i%3)*.065+growth*(.54+(i%3)*.064));
      animal.updateMatrix();
      body.setMatrixAt(i,animal.matrix);
      spine.setMatrixAt(i,animal.matrix);
      const stroke=age*(8.9+i*.14)+i*.98;
      const flex=(.057+.026*clear)*Math.sin(stroke-.41);
      swimming[i*2]=flex;
      swimming[i*2+1]=.052*Math.sin(stroke+.63);
      joint.position.set(-.232,0,flex);
      joint.rotation.y=(.52+.22*clear)*Math.sin(stroke);
      joint.updateMatrix();
      tail.setMatrixAt(i,matrix.multiplyMatrices(animal.matrix,joint.matrix));
      for (let side=0;side<2;side++) {
        matrix.makeTranslation(.205,.030,side ? .032 : -.032);
        eyes.setMatrixAt(i*2+side,matrix.premultiply(animal.matrix));
      }
    }
    swimAttribute.needsUpdate=true;
    for (const part of batch) part.instanceMatrix.needsUpdate=true;
  };
}

function createPontoon(root, finishes, caustics) {
  const platform=new THREE.Group(), staging=new THREE.Group();
  const carryBox=new THREE.Group();
  platform.add(carryBox);
  root.add(platform,staging);
  const { wood, driftwood, underwaterRope, rope, hardware, tarnish, rock }=finishes;
  const blue=new THREE.MeshStandardMaterial({ color:0x366981, roughness:.74 });
  const tread=new THREE.MeshStandardMaterial({ color:0xc2aa76, roughness:.81 });
  const float=new THREE.MeshStandardMaterial({ color:0x263839, roughness:.88 });
  const enamel=new THREE.MeshStandardMaterial({ color:0xe1e0cf, roughness:.39, metalness:.16 });
  const rubber=new THREE.MeshStandardMaterial({ color:0x415c58, roughness:.89 });
  caustics?.(float);
  const boxes = (parts,x,y,z,width,height,depth,material) =>
    mesh(parts,new THREE.BoxGeometry(width,height,depth),material,x,y,z);
  renderBatch(staging,parts=>{
    for (let i=0;i<5;i++) {
      const z=1.18+i*.105, y=ground(0,z)+.086;
      const timber=beam(parts,[-.67,y,z],[.68,y+.022,z+.023],.09,driftwood,.069);
      timber.rotation.y+=.018*Math.cos(i*1.6);
    }
    for (const x of [-.40,.43]) line(parts,[[x,.64,1.17],[x-.027,.72,1.27],[x+.038,.72,1.61],[x,.64,1.65]],
      .017,rope,14,6);
  });
  renderBatch(platform,parts=>{
    const half=dock.width/2;
    const length=dock.shoreEnd-dock.seaEnd;
    for(let i=0;i<47;i++) {
      const z=dock.seaEnd+(i+.5)*length/47;
      const top=dockHeight(0,z);
      const deckBoard=boxes(parts,0,top-.035,z,dock.width-.016,.077,length/47-.006,i%3 ? wood : driftwood);
      deckBoard.rotation.x=z>dock.rampEnd ? -.084 : 0;
      for (const x of [-half+.13,half-.13]) {
        if (i%2===0) bolt(parts,x,top+.004,z,.012,tarnish);
      }
    }
    for (const side of [-1,1]) {
      const x=side*(half-.082);
      beam(parts,[x,dock.deckY-.145,dock.seaEnd],[x,dock.deckY-.145,dock.rampEnd],.13,driftwood);
      beam(parts,[x,dock.deckY-.145,dock.rampEnd],[x,dock.shoreY-.142,dock.shoreEnd],.13,driftwood);
      for (const z of [-7.35,-4.76,-2.14]) {
        const pontoon=mesh(parts,new THREE.CapsuleGeometry(.245,1.42,5,14),float,side*.553,-.034,z);
        pontoon.rotation.x=Math.PI/2;
        for (const offset of [-.39,.38]) lashing(parts,side*.553,.02,z+offset,.557,.065,.08,underwaterRope);
      }
      for (const z of [-8.05,-5.24,-2.62]) {
        const y=dock.deckY;
        const stone=mesh(parts,new THREE.IcosahedronGeometry(.27,1),rock,side*1.26,
          ground(side*1.26,z)+.10,z);
        stone.scale.set(1.34,.73,1.20);
        beam(parts,[x,y-.19,z],[x+.018,y+.30,z+.014],.095,wood);
        line(parts,[[x,y+.18,z],[side*1.19,.02,z+.17],[side*1.26,stone.position.y+.09,z]],.022,rope,11,7);
        bolt(parts,x+.01,y+.31,z,.031,hardware);
      }
      for (const z of [-6.80,-6.49,-5.88]) boxes(parts,x,dock.deckY+.018,z,.098,.030,.125,tread);
    }
    for (const z of [-8.48,-7.12,-4.59,-2.20,-.77]) {
      const y=dockHeight(0,z)-.153;
      beam(parts,[-.928,y,z],[.928,y,z],.086,driftwood);
    }
    const x=places.cooler.x, z=places.cooler.z, y=dock.deckY;
    boxes(parts,x,y+.186,z,.58,.365,.60,blue);
    boxes(parts,x,y+.368,z,.607,.071,.628,enamel);
    boxes(parts,x,y+.330,z,.596,.017,.612,rubber);
    for (const x0 of [x-.171,x+.171]) {
      boxes(parts,x0,y+.322,z+.317,.049,.106,.028,hardware);
      boxes(parts,x0,y+.392,z-.30,.062,.032,.082,tarnish);
    }
    line(parts,[[x-.145,y+.274,z+.319],[x-.125,y+.211,z+.352],[x+.124,y+.211,z+.352],
      [x+.146,y+.274,z+.320]],.013,rubber,16,6);
  });
  renderBatch(carryBox,parts=>{
    const p=places.cooler, y=dock.deckY+.396;
    boxes(parts,p.x,y+.088,p.z,.425,.176,.481,enamel);
    boxes(parts,p.x,y+.185,p.z,.432,.026,.486,tread);
    for (const x of [p.x-.102,p.x+.107]) {
      boxes(parts,x,y+.204,p.z,.035,.02,.49,rubber);
      boxes(parts,x,y+.102,p.z+.246,.035,.203,.013,rubber);
    }
  });
  return s=>{
    staging.visible=s.fishery.sales>0 && !s.dock.built;
    platform.visible=s.dock.built;
    carryBox.visible=s.dock.cooler==='ready';
  };
}

function createCrewCamp(root,finishes) {
  const shelter=atSite(root,places.bunk,Math.PI+.17);
  const crates=atSite(root,places.crewHarvest,-.26);
  const kelpBunch=new THREE.Group();
  crates.add(kelpBunch);
  renderBatch(kelpBunch,parts=>{
    for (let i=0;i<14;i++) {
      strip(parts,finishes.fresh,0,0,0,.39,.135,.15*Math.sin(i),false,i);
      const blade=parts.children.at(-1);
      blade.rotation.x=1.56+.21*Math.cos(i);
      blade.position.set(-.24+.08*(i%7),.33+.046*Math.sin(i)+.004*i,.18);
    }
  });
  const pantry=atSite(root,places.crewStores,.29);
  const station=atSite(root,places.recruit,.31);
  const { wood, driftwood, rope, hardware }=finishes;
  const oiled=new THREE.MeshStandardMaterial({ color:0x544e42, roughness:.74 });
  const canvas=new THREE.MeshStandardMaterial({ color:0x9b9e83, roughness:.95, side:THREE.DoubleSide });
  const quilt=new THREE.MeshStandardMaterial({ color:0x5c716e, roughness:.93 });
  const cotton=new THREE.MeshStandardMaterial({ color:0xd9cdae, roughness:.96 });
  const jug=new THREE.MeshStandardMaterial({ color:0x4c7992, roughness:.62 });
  const crate=new THREE.MeshStandardMaterial({ color:0x9e774f, roughness:.76 });
  const block=(parent,w,h,d,x,y,z,material)=>{
    return mesh(parent,new THREE.BoxGeometry(w,h,d),material,x,y,z);
  };
  renderBatch(shelter,parts=>{
    for (const x of [-1.47,1.47]) {
      for (const z of [-1.08,.97]) {
        driftPole(parts,[x,-.15,z],[x+.035,z>0 ? 2.37 : 1.99,z+.03],.112,x+z,driftwood);
      }
      beam(parts,[x,.89,-.95],[x+.04,1.82,.72],.068,wood);
      beam(parts,[x,1.96,-1.16],[x+.04,2.38,1.07],.082,driftwood);
    }
    for (const z of [-1.10,-.39,.33,1.02]) {
      const y=2.175+z*.183;
      driftPole(parts,[-1.60,y,z],[1.60,y+.025,z+.018],.078,z*3,driftwood);
      for (const x of [-1.41,1.41]) lashing(parts,x,y,z,.114,.095,.135,rope);
    }
    for (let i=0;i<15;i++) {
      const x=-1.52+i*.218;
      const roof=block(parts,.226,.030,2.47,x,2.225,-.018,i%7===0?oiled:canvas);
      roof.rotation.x=-.181;
      roof.rotation.z=.010*Math.sin(i*1.7);
    }
    for (let i=0;i<7;i++) {
      const row=.43+i*.222;
      beam(parts,[1.39,row,-1.08],[1.41,row+.019,.95],.216,i%3 ? wood : driftwood,.060);
      if (i<4) beam(parts,[-1.42,row,-1.09],[-1.43,row+.009,-.15],.208,i%2 ? wood : driftwood,.046);
    }
    for (const x of [-1.02,1.04]) {
      beam(parts,[x,.14,1.00],[x,2.29,1.02],.10,wood);
      for (let i=0;i<5;i++) {
        const y=.42+i*.224;
        const edge=Math.sign(x)*1.45;
        beam(parts,[edge,y,.989],[x,y+.011,1.003],.205,i%2 ? wood : driftwood,.05);
      }
    }
    beam(parts,[-1.45,1.98,1.01],[1.45,2.010,1.01],.166,driftwood,.055);
    for (const x of [-1.2,1.2]) {
      const flap=block(parts,.39,.266,.026,x,2.093,1.037,canvas);
      flap.rotation.x=.14;
    }
    for (let i=0;i<7;i++) {
      const y=.44+i*.218;
      beam(parts,[-1.43,y,-1.045],[1.43,y+.017,-1.038],.196,i%3 ? wood : driftwood,.046);
    }
    for (let i=0;i<12;i++) {
      const z=-.96+i*.165;
      beam(parts,[-1.4,.118,z],[1.4,.12,z+.007],.158,i%2 ? wood : driftwood,.035);
    }
    for (const x of [-.99,.91]) for (const z of [-.69,-.04]) {
      beam(parts,[x,.07,z],[x,.54,z],.085,oiled);
    }
    block(parts,2.08,.094,.80,-.055,.518,-.36,wood);
    const pad=mesh(parts,new THREE.SphereGeometry(1,18,12),quilt,-.073,.627,-.34);
    pad.scale.set(1.05,.112,.391);
    const pillow=mesh(parts,new THREE.SphereGeometry(1,16,10),cotton,-.77,.709,-.35);
    pillow.scale.set(.29,.103,.341);
    const blanket=mesh(parts,new THREE.CapsuleGeometry(.134,.46,7,13),cotton,.69,.723,-.37);
    blanket.rotation.z=Math.PI*.5;
    blanket.scale.set(.87,1.10,.83);
    for (const z of [-.62,-.51,-.39,-.27,-.15]) {
      line(parts,[[-.04,.729,z],[.34,.726,z+.019],[.69,.706,z+.027]],.008,rope,10,5);
    }
  });
  shade(shelter,3.55,2.45,.51);
  for (const group of [crates,pantry]) {
    renderBatch(group,parts=>{
      block(parts,.76,.11,.52,0,.074,0,oiled);
      for (const x of [-.34,.34]) {
        for (const z of [-.236,.235]) beam(parts,[x,.02,z],[x,.451,z],.072,wood);
      }
      for (const z of [-.248,.248]) {
        for (const y of [.178,.268,.359]) beam(parts,[-.37,y,z],[.37,y,z],.077,crate,.052);
        for (const x of [-.29,.29]) bolt(parts,x,.36,z+Math.sign(z)*.027,.023,hardware,true);
      }
      for (const x of [-.348,.348]) beam(parts,[x,.338,-.238],[x,.34,.24],.068,driftwood);
    });
    shade(group,1.12,.76,.43);
  }
  renderBatch(pantry,parts=>{
    for (const x of [-.193,.165]) {
      block(parts,.235,.259,.26,x,.448,-.007,jug);
      block(parts,.069,.052,.064,x,.604,.019,cotton);
      line(parts,[[x-.067,.588,-.057],[x-.048,.650,-.055],[x+.062,.650,-.055],
        [x+.077,.577,-.052]],.015,oiled,10,6);
    }
  });
  renderBatch(station,parts=>{
    for (const x of [-.30,.30]) beam(parts,[x,-.09,0],[x,1.025,0],.059,wood);
    for (const y of [.66,.77,.878,.986]) beam(parts,[-.36,y,.004],[.36,y,.004],.097,driftwood,.048);
    line(parts,[[-.303,1.018,.034],[-.126,1.075,.055],[.101,1.065,.054],[.30,1.015,.043]],.013,rope,12,6);
  });
  return s=>{
    const ready=s.dock.sales>0;
    shelter.visible=s.crew.housed;
    station.visible=ready;
    pantry.visible=s.crew.hired;
    crates.visible=s.crew.hired;
    kelpBunch.visible=s.crew.kelpStock>0;
  };
}

function createGearBench(root,finishes) {
  const stand=atSite(root,places.fins,-.30);
  const lamp=atSite(root,places.headlamp,.23);
  const fins=new THREE.Group(), tank=new THREE.Group();
  stand.add(fins,tank);
  fins.position.y=.065;
  tank.position.y=.066;
  const { wood, driftwood, rope, hardware }=finishes;
  const rubber=new THREE.MeshStandardMaterial({ color:0x283f43, roughness:.80 });
  const panels=new THREE.MeshStandardMaterial({ color:0x98a349, roughness:.70 });
  const metal=new THREE.MeshStandardMaterial({ color:0xb8c4ba, metalness:.54, roughness:.44 });
  const aluminum=new THREE.MeshStandardMaterial({ color:0x747c62, metalness:.36, roughness:.56 });
  const glass=new THREE.MeshStandardMaterial({ color:0xb5c4bc, metalness:.10, roughness:.23 });
  const panel=new THREE.Shape();
  panel.moveTo(-.084,-.23);
  panel.quadraticCurveTo(-.092,-.18,-.045,.14);
  panel.lineTo(-.033,.22);
  panel.lineTo(.048,.22);
  panel.quadraticCurveTo(.089,.02,.096,-.22);
  panel.quadraticCurveTo(.01,-.266,-.084,-.23);
  renderBatch(stand,parts=>{
    for (const x of [-.54,.54]) for (const z of [-.31,.31]) {
      driftPole(parts,[x,-.12,z],[x*.89,.84,z*.88],.083,x+z,driftwood);
    }
    for (let i=0;i<5;i++) {
      const z=-.324+i*.158;
      beam(parts,[-.62,.819,z],[.62,.828,z+.011],.151,i%2 ? wood : driftwood,.045);
    }
    for (const x of [-.54,.52]) {
      beam(parts,[x,.28,-.32],[x,.29,.315],.070,wood);
      lashing(parts,x,.813,.235,.127,.066,.123,rope);
    }
    beam(parts,[-.59,.879,-.324],[.58,.886,-.32],.086,driftwood,.049);
    for (const x of [.071,.384]) {
      beam(parts,[x,.913,-.154],[x,.913,.165],.083,wood,.054);
      for (const z of [-.125,.132]) {
        beam(parts,[x,.93,z],[x,.98,z*.88],.055,driftwood,.041);
        bolt(parts,x,.952,z,.011,hardware);
      }
    }
  });
  renderBatch(fins,parts=>{
    for (const [x,angle] of [[-.40,.31],[-.227,.23]]) {
      const blade=mesh(parts,new THREE.ExtrudeGeometry(panel,{depth:.021,bevelSize:.011,bevelThickness:.006,bevelSegments:2}),
        panels,x,.866,.068);
      blade.rotation.set(-Math.PI/2,0,angle,'YXZ');
      const boot=mesh(parts,new THREE.SphereGeometry(1,14,9),rubber,x+.039,.911,-.10);
      boot.scale.set(.066,.043,.115);
      boot.rotation.y=.27;
      for (let i=0;i<3;i++) {
        const rib=x+(i-1)*.025;
        line(parts,[[rib+.043,.886,-.031],[rib,.889,.078],[rib-.019,.891,.19]],.006,rubber,9,5);
      }
    }
  });
  renderBatch(tank,parts=>{
    const body=mesh(parts,new THREE.CapsuleGeometry(.103,.371,8,18),metal,.302,.966,-.036);
    body.rotation.z=Math.PI/2;
    for (const x of [.103,.476]) {
      const collar=mesh(parts,new THREE.TorusGeometry(.098,.014,7,18),rubber,x,.966,-.036);
      collar.rotation.y=Math.PI/2;
    }
    const valve=mesh(parts,new THREE.CylinderGeometry(.036,.035,.075,10),hardware,.594,.981,-.035);
    valve.rotation.z=Math.PI/2;
    line(parts,[[.608,.986,-.031],[.623,.945,.018],[.565,.878,.122],[.360,.871,.175],
      [.247,.880,.112],[.262,.909,.063]],.015,rubber,16,6);
  });
  renderBatch(lamp,parts=>{
    for (const x of [-.25,.25]) {
      driftPole(parts,[x,-.12,-.04],[x,1.08,-.04],.074,x*4,driftwood);
      beam(parts,[x,.28,-.38],[x,.77,-.04],.049,wood);
    }
    for (let i=0;i<4;i++) {
      const y=.62+i*.148;
      beam(parts,[-.28,y,-.021],[.28,y+.012,-.015],.139,wood,.037);
    }
    beam(parts,[-.29,.633,.097],[.286,.642,.097],.158,driftwood,.042);
    const body=mesh(parts,new THREE.CapsuleGeometry(.085,.15,6,16),aluminum,.013,.869,.152);
    body.rotation.z=Math.PI*.5;
    body.scale.set(1,1,.76);
    const bezel=mesh(parts,new THREE.CylinderGeometry(.074,.086,.051,18),rubber,.015,.870,.235);
    bezel.rotation.x=Math.PI*.5;
    const lens=mesh(parts,new THREE.SphereGeometry(.070,20,12),glass,.015,.870,.260);
    lens.scale.z=.28;
    for (const x of [-.10,.131]) bolt(parts,x,.887,.215,.024,hardware,true);
    line(parts,[[-.128,.858,.155],[-.195,.91,.071],[-.158,1.099,.010],
      [-.024,1.123,.013],[.126,1.089,.018],[.176,.92,.065],[.146,.860,.156]],.029,rubber,22,6);
  });
  shade(lamp,.72,.72,.42);
  shade(stand,1.56,1.03,.39);
  const generated=new THREE.Group();
  generated.name='Generated dive gear';
  stand.add(generated);
  let genFins, genTank, pending=false, requested=-Infinity;
  async function loadGear() {
    pending=true;
    try {
      const { GLTFLoader }=await import('./vendor/three/loaders/GLTFLoader.js');
      const loader=new GLTFLoader();
      const fetch=async name=>(await loader.loadAsync(new URL('./assets/'+name+'.glb',import.meta.url).href)).scene;
      const [fin,bottle]=await Promise.all([fetch('long-fin'),fetch('reserve-bottle')]);
      for (const [model,tint,glow] of [[fin,[1.22,1.46,1.09],.075],[bottle,[1.13,1.50,1.47],.10]]) {
        model.traverse(part=>{
          if (!part.isMesh) return;
          const material=part.material;
          material.color.setRGB(...tint);
          material.metalness*=.38;
          material.roughness*=1.24;
          material.emissiveMap=material.map;
          material.emissive.set(0xa6c5b9);
          material.emissiveIntensity=glow;
        });
      }
      const aligned=(model,rotation,scale)=>{
        model.quaternion.copy(rotation);
        model.scale.setScalar(scale);
        model.traverse(o=>{ if (o.isMesh) { o.castShadow=true; o.receiveShadow=true; } });
        const bounds=new THREE.Box3().setFromObject(model);
        const center=bounds.getCenter(new THREE.Vector3());
        model.position.set(-center.x,-bounds.min.y,-center.z);
        const holder=new THREE.Group();
        holder.add(model);
        return holder;
      };
      const finAxis=new THREE.Vector3(.00184,-.08277,.99657).normalize();
      const finTurn=new THREE.Quaternion().setFromUnitVectors(finAxis,new THREE.Vector3(0,0,1));
      genFins=new THREE.Group();
      for (const [x,z,angle] of [[-.421,.038,.21],[-.254,.064,.11]]) {
        const finBase=aligned(fin.clone(true),finTurn,.526);
        finBase.position.set(x,.898,z);
        finBase.rotation.y=angle;
        genFins.add(finBase);
      }
      const bottleAxis=new THREE.Vector3(.80043,.22223,-.55671).normalize();
      const bottleTurn=new THREE.Quaternion().setFromUnitVectors(bottleAxis,new THREE.Vector3(1,0,0));
      genTank=aligned(bottle,bottleTurn,.53);
      genTank.position.set(.238,.928,.009);
      genTank.rotation.y=.20;
      generated.add(genFins,genTank);
    } finally {
      pending=false;
    }
  }
  return s=>{
    stand.visible=s.dock.sales>0;
    lamp.visible=s.dock.sales>0 && !s.gear.lamp;
    if (stand.visible && (!s.gear.fins || !s.gear.tank) && !genFins && !pending &&
        (s.elapsed<requested || s.elapsed-requested>25)) {
      requested=s.elapsed;
      loadGear().catch(error=>console.warn('Gear models could not load',error.message));
    }
    fins.visible=!s.gear.fins && !genFins;
    tank.visible=!s.gear.tank && !genTank;
    if (genFins) genFins.visible=!s.gear.fins;
    if (genTank) genTank.visible=!s.gear.tank;
  };
}

function createCrabPot(root,finishes,caustics) {
  const stand=atSite(root,places.crabPot,.69);
  const catchGroup=new THREE.Group(), marker=new THREE.Group();
  stand.add(catchGroup,marker);
  const { underwaterRope, buoy, rope, hardware, tarnish, rock }=finishes;
  const hoops=new THREE.MeshStandardMaterial({ color:0x5c655c, metalness:.26, roughness:.74 });
  const twine=new THREE.MeshStandardMaterial({ color:0x3e5548, roughness:.93 });
  const shell=new THREE.MeshStandardMaterial({ color:0xa4563c, roughness:.69 });
  const claw=new THREE.MeshStandardMaterial({ color:0xc38b64, roughness:.77 });
  caustics?.(hoops,twine,shell,claw);
  const waterline=-stand.position.y;
  const edge=(angle,r,y)=>[Math.cos(angle)*r,y,Math.sin(angle)*r];
  const ring=(parts,r,y,mat,thickness=.017)=>{
    const piece=mesh(parts,new THREE.TorusGeometry(r,thickness,7,32),mat,0,y,0);
    piece.rotation.x=-Math.PI*.5;
  };
  renderBatch(stand,parts=>{
    for (const [r,y] of [[.62,.079],[.60,.267],[.49,.493]]) ring(parts,r,y,hoops);
    ring(parts,.203,.429,tarnish,.019);
    for (let i=0;i<30;i++) {
      const a=i/30*tau, b=a+tau/30;
      line(parts,[edge(a,.62,.079),edge(b,.60,.267),edge(a,.49,.493),edge(b,.20,.429)],.0059,twine,10,5);
      line(parts,[edge(b,.62,.079),edge(a,.60,.267),edge(b,.49,.493),edge(a,.20,.429)],.0059,twine,10,5);
      if (i%2===0) line(parts,[edge(a,.607,.082),edge(a+Math.PI,.613,.082)],.006,twine,5,4);
    }
    for (const a of [-.8,1.3,3.8]) {
      const stone=mesh(parts,new THREE.IcosahedronGeometry(.15,1),rock,...edge(a,.666,.071));
      stone.scale.set(1.33,.68,1.12);
      const p=edge(a,.50,.44), q=edge(a,.69,.085);
      line(parts,[p,[p[0],.238,p[2]],[q[0],.19,q[2]],q],.018,underwaterRope,11,7);
    }
    line(parts,[[-.48,.467,.19],[-.47,1.23,.25],[-.30,waterline*.58,.40],[-.52,waterline-.13,.46]],.020,
      underwaterRope,32,8);
  },false);
  renderBatch(marker,parts=>{
    const float=mesh(parts,new THREE.SphereGeometry(.214,18,12),buoy,-.52,waterline+.006,.46);
    float.scale.set(.91,1.24,.91);
    const band=mesh(parts,new THREE.TorusGeometry(.191,.024,8,21),rope,-.52,waterline+.085,.46);
    band.rotation.x=-Math.PI*.5;
    bolt(parts,-.522,waterline+.263,.46,.033,hardware);
  },false);
  renderBatch(catchGroup,parts=>{
    for (const [x,z,turn] of [[-.20,.15,.61],[.206,-.184,2.38]]) {
      const orient=(u,y,v)=>[x+Math.cos(turn)*u-Math.sin(turn)*v,y,z+Math.sin(turn)*u+Math.cos(turn)*v];
      const body=mesh(parts,new THREE.SphereGeometry(1,14,9),shell,...orient(0,.177,0));
      body.scale.set(.112,.051,.081);
      body.rotation.y=turn;
      for (const side of [-1,1]) {
        for (let i=0;i<4;i++) {
          const v=-.053+i*.034;
          line(parts,[orient(side*.085,.17,v),orient(side*(.127+i*.004),.147,v+.019),
            orient(side*(.154+i*.006),.109,v+.038)],.009,shell,6,5);
        }
        line(parts,[orient(side*.087,.181,-.044),orient(side*.131,.188,-.10),orient(side*.128,.17,-.135)],
          .018,shell,7,6);
        for (const tip of [-.019,.02]) {
          const pincer=mesh(parts,new THREE.SphereGeometry(1,12,8),claw,...orient(side*.131+tip,.178,-.148));
          pincer.scale.set(.017,.017,.041);
          pincer.rotation.y=turn+tip*7;
        }
      }
    }
  },false);
  return s=>{
    stand.visible=s.crabPot.pot!=='unbuilt';
    catchGroup.visible=s.crabPot.pot==='ready';
    marker.position.y=.045*Math.sin(s.elapsed*1.63);
  };
}

function createMussels(root,finishes,caustics) {
  const bank=atSite(root,places.musselSource,-.18);
  const farm=atSite(root,places.musselLine,.34);
  const surface=-farm.position.y;
  const floats=new THREE.Group(), sleeves=new THREE.Group(), seed=new THREE.Group(), mature=new THREE.Group();
  farm.add(floats,sleeves,seed,mature);
  const { rock, underwaterRope, rope, tarnish }=finishes;
  const buoy=new THREE.MeshStandardMaterial({ color:0xee753c, roughness:.74 });
  const rigging=new THREE.MeshStandardMaterial({ color:0x5c5140, roughness:.89 });
  const net=new THREE.MeshStandardMaterial({ color:0x3f4b39, roughness:.95 });
  const socks=new THREE.MeshStandardMaterial({ color:0x5d614c, roughness:.92 });
  const enamel=new Uint8Array(64*4);
  for (let i=0;i<64;i++) {
    const t=i/63;
    const rings=Math.pow(.5+.5*Math.sin(53*t+7*t*t),8);
    const dust=.16*Math.sin(i*12.32);
    const fade=Math.pow(t,.62);
    enamel.set([100+116*fade+31*rings+8*dust,107+106*fade+34*rings+8*dust,
      139+76*fade+34*rings+8*dust,255],i*4);
  }
  const growthMap=new THREE.DataTexture(enamel,64,1);
  growthMap.magFilter=THREE.LinearFilter;
  growthMap.minFilter=THREE.LinearFilter;
  growthMap.needsUpdate=true;
  const shells=[0x304266,0x444566,0x334d65,0x574b57].map(color=>
    new THREE.MeshStandardMaterial({ color, map:growthMap, roughness:.47, metalness:.02 }));
  buoy.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 floatPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n floatPoint=position;');
    shader.fragmentShader='varying vec3 floatPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=floatPoint;
      float deposits=sin(p.x*39.+1.8*cos(p.y*48.))*cos(p.z*47.-p.x*33.)+.41*sin(p.z*103.+p.y*79.);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.18,.10),smoothstep(.40,.92,deposits)*(1.-smoothstep(-.05,.85,p.y))*.71);
    `);
  };
  caustics?.(socks,buoy,net,rigging,...shells);
  const shell=new THREE.SphereGeometry(1,16,12);
  const points=shell.attributes.position, uv=shell.attributes.uv;
  for (let i=0;i<points.count;i++) {
    const axis=points.getY(i), t=(axis+1)/2;
    const width=.31+.89*Math.pow(t,.78);
    const across=points.getX(i)*width;
    const valve=Math.sign(points.getZ(i))*Math.pow(Math.abs(points.getZ(i)),.72);
    const seam=1-.19*Math.exp(-Math.abs(points.getZ(i))*31);
    points.setXYZ(i,across+.19*t*t,valve*.54*width*seam,axis+.17*across);
    uv.setXY(i,t,.5);
  }
  shell.computeVertexNormals();
  const rockBed=(parts,x,y,z,size,count,offset)=>{
    for (let i=0;i<count;i++) {
      const angle=i*2.39+offset, spread=Math.sqrt(i/count)*size*.75;
      const shellLength=size*(.35+.17*Math.sin(i*2.17+offset));
      const object=mesh(parts,shell.clone(),shells[(i+offset)%4],
        x+Math.sin(angle)*spread,y+.016+Math.sin(i*1.6)*size*.10,z+Math.cos(angle)*spread);
      object.scale.set(shellLength*.78,shellLength*.81,shellLength);
      object.rotation.set(.44+.30*Math.cos(i),angle,.44*Math.sin(angle));
    }
  };
  const attached=(parts,x,y,z,offset,maturity)=>{
    const phase=offset*2.15;
    for (let i=0;i<7;i++) {
      const angle=phase+i*tau/7, radius=.063+maturity*.023;
      const length=(.053+maturity*.056)*(.86+.26*Math.sin(i*4.7+offset));
      const object=mesh(parts,shell.clone(),shells[(i+offset)%4],
        x+Math.cos(angle)*radius,y+.019*Math.sin(i*4.1),z+Math.sin(angle)*radius);
      object.scale.set(length*.79,length*.88,length);
      object.rotation.set(.29+.29*Math.sin(i+offset),Math.PI*.5-angle,.47*Math.cos(i),'YXZ');
    }
  };
  renderBatch(bank,parts=>{
    for (const [i,x,y,z,r] of [[0,0,.03,0,.47],[1,-.38,0,.23,.38],[2,.38,-.04,.33,.31],
      [3,.21,.03,-.39,.33],[4,-.54,-.07,-.19,.25],[5,.32,-.05,-.75,.22]]) {
      const stone=mesh(parts,new THREE.IcosahedronGeometry(r,2),rock,x,y,z);
      stone.scale.set(1.38,.67,.91);
      stone.rotation.y=i*1.78;
      rockBed(parts,x,y+r*.52,z,r*.77,28,i);
    }
  },false);
  const drops=[-1.6,-.84,-.09,.70,1.52];
  renderBatch(farm,parts=>{
    for (const side of [-1,1]) {
      const x=side*2.24, anchorX=side*2.97;
      const anchor=mesh(parts,new THREE.DodecahedronGeometry(.28,0),rock,anchorX,.11,.44);
      anchor.scale.set(1.74,.65,1.04);
      const eye=mesh(parts,new THREE.TorusGeometry(.056,.013,7,13),tarnish,anchorX,.31,.43);
      eye.rotation.y=.36;
      line(parts,[[anchorX,.31,.43],[anchorX*.67+x*.33,surface*.35,.30],[anchorX*.33+x*.67,surface*.68,.16],
        [x,surface-.13,0]],.024,rigging,18,7);
    }
    line(parts,[[-2.24,surface-.12,0],[-1.40,surface-.28,.06],[0,surface-.45,.26],
      [1.32,surface-.32,.11],[2.24,surface-.12,0]],.029,underwaterRope,24,7);
  },false);
  renderBatch(floats,parts=>{
    for (const x of [-2.24,-1.02,1.02,2.24]) {
      const middle=Math.abs(x)<2;
      const shift=middle ? .15 : 0;
      const float=mesh(parts,new THREE.SphereGeometry(.21,22,12),buoy,x,surface+.057,shift);
      float.scale.set(middle?.78:1.07,middle?.82:1.21,middle?.78:1.06);
      line(parts,[[x,surface-.20,shift*.9],[x+.043,surface-.12,shift],[x-.026,surface+.12,shift]],
        .023,rope,9,6);
      for (const shift of middle ? [] : [-.11,.11]) {
        const collar=mesh(parts,new THREE.TorusGeometry(.164,.019,7,18),rope,x+shift,surface+.007,0);
        collar.rotation.y=Math.PI/2;
      }
      bolt(parts,x,surface+(middle?.22:.30),shift,.031,tarnish);
    }
  },false);
  renderBatch(sleeves,parts=>{
    for (const [i,x] of drops.entries()) {
      const z=.20-.09*Math.abs(x), bottom=surface-1.63-.15*Math.sin(i*2.1);
      line(parts,[[x,surface-.24,z],[x+.03,surface-.78,z+.17],[x+.18,bottom,z+.29]],.025,underwaterRope,16,6);
      const sock=mesh(parts,new THREE.CapsuleGeometry(.064,.75,5,9),socks,x+.11,bottom+.44,z+.23);
      sock.rotation.set(-.12,0,.13);
      const top=bottom+1.18;
      const knot=mesh(parts,new THREE.TorusGeometry(.038,.013,7,14),rigging,x+.036,top+.018,z+.168);
      knot.rotation.x=Math.PI*.5;
      for (let side=0;side<11;side++) {
        const points=[];
        for (let step=0;step<=6;step++) {
          const t=step/6, angle=side*tau/11+t*2.15, width=.023+.067*t;
          points.push([x+.031+t*.057+Math.cos(angle)*width,top-t*.41,z+.168+t*.058+Math.sin(angle)*width]);
        }
        line(parts,points,.0044,net,9,5);
      }
      for (let row=0;row<5;row++) {
        const t=row/5;
        const weave=mesh(parts,new THREE.TorusGeometry(.023+.067*t,.0038,6,16),net,
          x+.031+t*.057,top-t*.41,z+.168+t*.058);
        weave.rotation.x=Math.PI*.5;
      }
    }
  },false);
  renderBatch(seed,parts=>{
    for (const [i,x] of drops.entries()) {
      const z=.20-.09*Math.abs(x), bottom=surface-1.63-.15*Math.sin(i*2.1);
      for (let j=0;j<8;j++) {
        const height=j*.094;
        attached(parts,x+.15-height*.13,bottom+.12+height,z+.27-height*.12,i+j,0);
      }
    }
  },false);
  renderBatch(mature,parts=>{
    for (const [i,x] of drops.entries()) {
      const z=.43-.09*Math.abs(x), bottom=surface-1.63-.15*Math.sin(i*2.1);
      for (let j=0;j<10;j++) {
        const height=j*.084;
        attached(parts,x+.16-height*.13,bottom+.077+height,z+.072-height*.12,i+j,1);
      }
    }
  },false);
  shell.dispose();
  return s=>{
    farm.visible=s.mussels.line!=='unbuilt';
    sleeves.visible=s.mussels.line!=='empty';
    seed.visible=s.mussels.line==='growing';
    mature.visible=s.mussels.line==='ready';
    floats.position.y=.044*Math.sin(s.elapsed*1.33);
  };
}

function createSaltHouse(root,finishes) {
  const pan=atSite(root,places.saltTray,-.38);
  const rack=atSite(root,places.curingFrame,-.18);
  const buyer=atSite(root,places.saltOrder,.28);
  const wet=new THREE.Group(), crystals=new THREE.Group(), curing=new THREE.Group(), cured=new THREE.Group();
  pan.add(wet,crystals);
  rack.add(curing,cured);
  const { wood, driftwood, rope, hardware, tarnish, paper, ink }=finishes;
  const enamel=new THREE.MeshStandardMaterial({ color:0x626e64, metalness:.18, roughness:.74 });
  const brine=new THREE.MeshStandardMaterial({ color:0x748e87, metalness:.18, roughness:.21 });
  const salt=new THREE.MeshStandardMaterial({ color:0xe9e1c4, roughness:.65 });
  const cloth=new THREE.MeshStandardMaterial({ color:0x75796a, roughness:.91 });
  const raw=new THREE.MeshStandardMaterial({ color:0xcfb99b, roughness:.58, side:THREE.DoubleSide });
  const smoked=new THREE.MeshStandardMaterial({ color:0x94613a, roughness:.79, side:THREE.DoubleSide });
  const { shape:fishSkin, finish:skin }=createBreamAppearance();
  const box=(parts,w,h,d,x,y,z,material)=>mesh(parts,new THREE.BoxGeometry(w,h,d),material,x,y,z);
  renderBatch(pan,parts=>{
    for (const x of [-.54,.55]) for (const z of [-.30,.30]) {
      driftPole(parts,[x,-.1,z],[x*.91,.72,z*.89],.067,x+z,driftwood);
    }
    for (const z of [-.32,-.16,0,.16,.32]) beam(parts,[-.62,.65,z],[.63,.65,z],.15,wood,.048);
    box(parts,1.10,.052,.63,-.023,.751,0,enamel);
    for (const x of [-.57,.52]) box(parts,.028,.084,.646,x,.786,0,enamel);
    for (const z of [-.324,.323]) {
      box(parts,1.119,.083,.024,-.024,.786,z,enamel);
      for (const x of [-.49,.43]) bolt(parts,x,.796,z+Math.sign(z)*.013,.018,tarnish,true);
    }
    line(parts,[[.569,.746,-.21],[.663,.751,-.169],[.656,.778,.138],[.554,.758,.179]],.019,hardware,14,7);
    beam(parts,[-.64,.747,-.312],[-.60,.965,.245],.035,wood);
    box(parts,.14,.05,.083,-.59,.967,.251,driftwood);
  });
  renderBatch(wet,parts=>{
    box(parts,1.067,.014,.61,-.025,.793,0,brine);
    for (const z of [-.281,.284]) box(parts,1.045,.009,.014,-.025,.804,z,salt);
  });
  renderBatch(crystals,parts=>{
    for (let i=0;i<66;i++) {
      const x=-.495+(i%11)*.097+.017*Math.sin(i*1.7);
      const z=-.257+Math.floor(i/11)*.103+.020*Math.cos(i*2.35);
      const hill=.54+.42*Math.cos(x*6.6+z*2.4)*Math.cos(z*8.9-x*.5);
      const heap=mesh(parts,new THREE.IcosahedronGeometry(.05,1),salt,x,.788,z);
      heap.scale.set(1+.48*Math.sin(i*.67),.39+hill,1+.31*Math.cos(i*2.1));
      heap.rotation.set(.33*Math.sin(i),i*2.4,.36*Math.cos(i*.89));
    }
  });
  renderBatch(rack,parts=>{
    for (const x of [-.58,.58]) for (const z of [-.31,.31]) {
      driftPole(parts,[x,-.12,z],[x*.97,z<0?1.38:1.55,z],.057,x-z,driftwood);
    }
    for (const z of [-.33,.33]) {
      beam(parts,[-.64,.733,z],[.63,.738,z],.061,wood);
      beam(parts,[-.64,z<0?1.40:1.56,z],[.65,z<0?1.40:1.56,z],.07,driftwood);
    }
    for (const x of [-.55,.55]) {
      beam(parts,[x,.73,-.34],[x,.74,.34],.069,wood);
      beam(parts,[x,.25,-.30],[x,.69,.32],.051,driftwood);
    }
    for (let i=0;i<12;i++) {
      const x=-.57+i*.103;
      beam(parts,[x,.746,-.36],[x,.751,.38],.093,wood,.032);
    }
    const awning=box(parts,1.40,.037,.89,0,1.50,0,cloth);
    awning.rotation.x=-.215;
    for (const x of [-.65,.64]) line(parts,[[x,1.592,.405],[x,1.507,0],[x,1.408,-.405]],.026,rope,11,6);
  });
  for (const [group,meat] of [[curing,raw],[cured,smoked]]) {
    renderBatch(group,parts=>{
      for (const [z,angle] of [[-.172,-.10],[.162,.11]]) {
        const fish=mesh(parts,fishSkin.clone(),skin,0,.774,z);
        fish.rotation.set(Math.PI*.5,angle,0,'YXZ');
        fish.scale.set(.85,.51,.34);
        const slice=mesh(parts,new THREE.SphereGeometry(1,17,9),meat,.066,.788,z+.01);
        slice.scale.set(.273,.028,.088);
        slice.rotation.y=angle;
        for(let i=0;i<6;i++) {
          const x=-.171+i*.078;
          line(parts,[[x,.803,z-.048],[x+.032,.809,z],[x+.047,.800,z+.051]],.004,
            group===curing ? salt : rope,6,5);
        }
      }
    });
  }
  fishSkin.dispose();
  renderBatch(buyer,parts=>{
    for (const x of [-.37,.37]) {
      beam(parts,[x,-.08,0],[x,1.18,0],.065,driftwood);
      beam(parts,[x,-.05,-.36],[x,.92,.035],.045,wood);
    }
    for (const y of [.83,.93,1.03,1.13]) beam(parts,[-.43,y,.015],[.43,y,.015],.092,wood,.038);
    const card=mesh(parts,new THREE.PlaneGeometry(.31,.22),paper,-.109,.995,.04);
    card.rotation.z=.08;
    for (let i=0;i<3;i++) mesh(parts,new THREE.PlaneGeometry(.21-i*.043,.010),ink,-.113,1.048-i*.036,.043);
    for (const z of [-.04,.26]) beam(parts,[-.37,.22,z],[.39,.22,z],.083,wood);
  });
  pan.traverse(piece=>{ if (piece.isMesh) piece.receiveShadow=true; });
  shade(pan,1.42,.97,.43);
  shade(rack,1.65,1.11,.45);
  return s=>{
    const h=s.saltHouse;
    pan.visible=h.built;
    rack.visible=h.built;
    buyer.visible=s.dock.sales>0;
    wet.visible=h.tray==='drying';
    crystals.visible=h.tray==='ready';
    curing.visible=h.rack==='curing';
    cured.visible=h.rack==='ready';
  };
}

function dulseFinishes(caustics,clock) {
  const atlas=new THREE.TextureLoader().load(new URL('./assets/dulse-fronds.webp',import.meta.url).href);
  atlas.colorSpace=THREE.SRGBColorSpace;
  atlas.anisotropy=4;
  const planted=new THREE.MeshStandardMaterial({ color:0xffc7ba, map:atlas,
    alphaTest:.41, side:THREE.DoubleSide, roughness:.74, emissive:0x612520, emissiveMap:atlas, emissiveIntensity:.46 });
  const fresh=new THREE.MeshStandardMaterial({ color:0xffbdad, map:atlas, alphaTest:.40,
    side:THREE.DoubleSide, roughness:.61 });
  const dry=fresh.clone();
  dry.color.set(0xb07562);
  dry.roughness=.91;
  planted.onBeforeCompile=shader=>{
    shader.uniforms.dulseAge=clock;
    shader.vertexShader='uniform float dulseAge;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float reach=clamp(position.y*.88,.009,.63);
      transformed.x+=reach*reach*.46*sin(position.x*3.1+position.z*2.7+dulseAge*1.41);
      transformed.z+=reach*reach*.18*cos(position.z*3.7+dulseAge*1.30);
    `);
  };
  caustics?.(planted);
  return { planted,fresh,dry };
}

function createDulseBed(root,finishes,dulse) {
  const source=atSite(root,places.dulseSource,.36);
  const farm=atSite(root,places.dulseBed,-.27);
  const mature=new THREE.Group(), newGrowth=new THREE.Group(), wildCrop=new THREE.Group();
  farm.add(mature,newGrowth);
  source.add(wildCrop);
  const { rock, underwaterRope, buoy }=finishes;
  const depth=-farm.position.y;
  renderBatch(source,parts=>{
    for (const [x,y,z,r] of [[0,.09,0,.49],[.51,.028,-.23,.31],[-.41,.148,-.38,.36],
      [-.67,.02,.17,.27],[.21,.07,.29,.26]]) {
      const stone=mesh(parts,new THREE.IcosahedronGeometry(r,2),rock,x,y,z);
      stone.scale.set(1.37,.60,.92);
      stone.rotation.y=x*3.1;
    }
  },false);
  renderBatch(wildCrop,parts=>{
    for (let i=0;i<13;i++) {
      const a=i*2.399, r=Math.sqrt(i/13)*.64;
      dulseSprig(parts,dulse.planted,{ x:Math.cos(a)*r, y:.33-.16*r+.13*Math.cos(a),
        z:Math.sin(a)*r, seed:i, length:.22+.26*Math.cos(a*2.7)**2, width:.33, angle:a, count:5, tilt:.49 });
    }
  },false);
  renderBatch(farm,parts=>{
    for (const z of [-.61,.62]) {
      line(parts,[[-1.28,.22,z],[-1.06,.68,z],[-.63,.762,z+.05],[0,.82,z-.05],[.72,.76,z+.04],
        [1.08,.67,z],[1.30,.18,z]],.024,underwaterRope,33,8);
      for (let knot=0;knot<11;knot++) {
        const x=-1.05+knot*.215;
        const y=.819-.14*Math.pow(Math.abs(x)/1.07,1.87);
        lashing(parts,x,y,z,.041,.045,.045,underwaterRope);
      }
      for (const x of [-1.25,1.24]) {
        const stone=mesh(parts,new THREE.IcosahedronGeometry(.22,2),rock,x,.09,z);
        stone.scale.set(1.46,.63,.94);
        lashing(parts,x,.145,z,.218,.088,.177,underwaterRope);
      }
    }
    line(parts,[[-1.28,.21,-.61],[-1.49,depth*.53,-.43],[-1.67,depth-.14,-.50]],.020,
      underwaterRope,18,6);
    const float=mesh(parts,new THREE.SphereGeometry(.167,18,11),buoy,-1.67,depth+.045,-.50);
    float.scale.set(1.14,.91,.94);
  },false);
  for (const [group,scale] of [[newGrowth,.46],[mature,1]]) {
    renderBatch(group,parts=>{
      for (let i=0;i<18;i++) {
        const x=-1.05+i%9*.265,z=i<9?-.58:.61;
        const y=.805-.14*Math.pow(Math.abs(x)/1.07,1.87);
        const outer=i<9 ? -.05 : .05;
        dulseSprig(parts,dulse.planted,{x,y,z:z+outer,seed:i,length:scale*(.39+.17*Math.cos(i*2.15)),
          width:scale*.305,angle:i*2.25,count:5, direction:-1,tilt:.43});
      }
    },false);
  }
  return s=>{
    const state=s.dulse.bed;
    wildCrop.scale.y=s.dulse.cuttings ? .59 : 1;
    farm.visible=state!=='unbuilt';
    newGrowth.visible=state==='growing';
    mature.visible=state==='ready';
  };
}

function createSurveyBoard(root,finishes) {
  const site=atSite(root,places.surveyBoard,-.18);
  const { wood, driftwood, rope, hardware }=finishes;
  const card=document.createElement('canvas');
  card.width=512;
  card.height=384;
  const ctx=card.getContext('2d');
  ctx.fillStyle='#ded0a7';
  ctx.fillRect(0,0,512,384);
  ctx.strokeStyle='#5e7061';
  ctx.strokeRect(21,19,470,344);
  ctx.fillStyle='#30413c';
  ctx.textAlign='center';
  ctx.font='600 40px Georgia';
  ctx.fillText('Coastal survey',256,86);
  ctx.font='600 20px system-ui';
  ctx.fillText('Ray',101,303);
  ctx.fillText('Silver shoal',250,303);
  ctx.fillText('Whale',414,303);
  ctx.lineWidth=7;
  ctx.strokeStyle='#536a63';
  ctx.beginPath();
  ctx.moveTo(48,212);
  ctx.quadraticCurveTo(98,120,143,212);
  ctx.quadraticCurveTo(94,187,86,236);
  ctx.lineTo(72,260);
  ctx.moveTo(200,184);
  ctx.quadraticCurveTo(242,141,283,178);
  ctx.lineTo(312,159);
  ctx.lineTo(307,202);
  ctx.lineTo(281,192);
  ctx.quadraticCurveTo(247,220,200,184);
  ctx.moveTo(361,207);
  ctx.quadraticCurveTo(419,142,454,185);
  ctx.lineTo(480,165);
  ctx.lineTo(471,192);
  ctx.quadraticCurveTo(436,249,361,207);
  ctx.stroke();
  const map=new THREE.CanvasTexture(card);
  map.colorSpace=THREE.SRGBColorSpace;
  const matte=new THREE.MeshStandardMaterial({ map, roughness:.92 });
  renderBatch(site,parts=>{
    for (const x of [-.30,.30]) {
      driftPole(parts,[x,-.12,-.043],[x,1.22,-.043],.058,x*2,driftwood);
      beam(parts,[x,.04,-.36],[x,.79,-.08],.051,wood);
      lashing(parts,x,1.09,-.02,.101,.070,.088,rope);
    }
    for (const y of [.72,.82,.92,1.02,1.12]) beam(parts,[-.39,y,0],[.39,y+.011,0],.10,wood,.048);
    const sheet=mesh(parts,new THREE.PlaneGeometry(.61,.458),matte,-.011,.922,.027);
    sheet.rotation.z=.019;
    for(const x of [-.268,.252]) bolt(parts,x,1.12,.04,.019,hardware,true);
  });
  shade(site,.96,.58,.35);
  return s=>{ site.visible=s.dock.sales>0; };
}

function createSolarCabinet(root,finishes) {
  const site=atSite(root,places.solarDryer,.12);
  const { wood, driftwood, rope, hardware }=finishes;
  const coating=new THREE.MeshStandardMaterial({ color:0x708482, roughness:.74, metalness:.16 });
  const seal=new THREE.MeshStandardMaterial({ color:0x374947, roughness:.88 });
  const foil=new THREE.MeshStandardMaterial({ color:0x486076, roughness:.34, metalness:.23 });
  foil.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 solarUV;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n solarUV=uv;');
    shader.fragmentShader='varying vec2 solarUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 cell=fract(solarUV*vec2(6.,4.));
      float border=smoothstep(.018,.035,min(min(cell.x,1.-cell.x),min(cell.y,1.-cell.y)));
      float tracing=max(1.-smoothstep(.007,.017,abs(cell.x-.31)),1.-smoothstep(.007,.017,abs(cell.x-.70)));
      float stripes=.94+.055*sin(cell.y*179.+cell.x*1.6);
      diffuseColor.rgb=mix(vec3(.123,.14,.12),diffuseColor.rgb*stripes,border)+tracing*.047;
    `);
  };
  const charged=new THREE.MeshBasicMaterial({ color:0x93c6b1 });
  const running=new THREE.MeshBasicMaterial({ color:0xffcb82 });
  const indicator=new THREE.Mesh(new THREE.SphereGeometry(.036,12,8),charged);
  indicator.scale.set(1.0,1.0,.32);
  indicator.position.set(.248,1.01,.324);
  site.add(indicator);
  const box=(parts,w,h,d,x,y,z,material)=>mesh(parts,new THREE.BoxGeometry(w,h,d),material,x,y,z);
  renderBatch(site,parts=>{
    for (const x of [-.47,.47]) for (const z of [-.30,.30]) {
      driftPole(parts,[x,-.12,z],[x*.87,.46,z*.87],.065,x+z,driftwood);
    }
    for (const z of [-.29,-.10,.10,.29]) beam(parts,[-.54,.45,z],[.54,.46,z],.18,wood,.048);
    box(parts,1.01,.72,.624,0,.849,0,coating);
    box(parts,.961,.64,.041,0,.837,.319,seal);
    box(parts,.912,.601,.038,0,.838,.346,coating);
    box(parts,.727,.296,.028,-.02,.870,.374,seal);
    for (let i=0;i<8;i++) {
      const y=.747+i*.033;
      beam(parts,[-.357,y,.392],[.318,y,.392],.019,hardware);
    }
    line(parts,[[.411,.943,.382],[.429,.906,.413],[.432,.823,.413],[.408,.785,.384]],.015,hardware,14,7);
    for (const x of [-.393,.388]) for (const y of [.570,1.127]) bolt(parts,x,y,.370,.014,hardware,true);
    for(const x of [-.332,.332]) {
      beam(parts,[x,1.193,-.17],[x,1.937,-.19],.073,driftwood);
      beam(parts,[x,1.195,.23],[x,1.729,.32],.055,wood);
      lashing(parts,x,1.48,-.17,.108,.073,.098,rope);
    }
    const body=box(parts,1.215,.890,.048,0,1.810,-.020,hardware);
    body.rotation.x=-2.22;
    const cells=mesh(parts,new THREE.PlaneGeometry(1.168,.836),foil,0,1.833,-.038);
    cells.rotation.x=-2.22;
    line(parts,[[.561,1.710,.039],[.571,1.570,-.068],[.515,1.352,-.22],[.457,1.177,-.243]],
      .017,seal,17,7);
  });
  const locate=previewSite(site,'solarDryer');
  return s=>{
    locate(s);
    indicator.visible=!!s.dryer.crop || s.dryer.charge>=1;
    indicator.material=s.dryer.crop ? running : charged;
  };
}

function createFieldShelter(root,finishes) {
  const site=atSite(root,places.fieldCamp,-.48);
  const built=new THREE.Group(), packed=new THREE.Group();
  site.add(built,packed);
  const { wood, driftwood, rope, rock }=finishes;
  const waxed=new THREE.MeshStandardMaterial({ color:0x736947, roughness:.86, side:THREE.DoubleSide });
  const fabric=waxed.clone();
  fabric.color.set(0xa6a27d);
  const bedroll=new THREE.MeshStandardMaterial({ color:0x6a7449, roughness:.92 });
  renderBatch(packed,parts=>{
    for (const x of [-.52,.46]) driftPole(parts,[x,-.12,0],[x,.44,0],.053,x*3.1,driftwood);
    beam(parts,[-.56,.36,.04],[.51,.366,.04],.085,wood);
    for(const x of [-.33,.17,.42]) {
      const bag=mesh(parts,new THREE.CapsuleGeometry(.071,.23,6,12),waxed,x,.431,.113);
      bag.rotation.z=Math.PI*.5;
    }
  });
  renderBatch(built,parts=>{
    for(const z of [-1.03,1.04]) {
      driftPole(parts,[-.86,-.18,z],[0,1.83,z],.081,z,driftwood);
      driftPole(parts,[.86,-.18,z],[.015,1.82,z+.025],.075,z*2,driftwood);
      lashing(parts,.011,1.763,z,.130,.114,.101,rope);
    }
    driftPole(parts,[-.008,1.77,-1.23],[.045,1.80,1.24],.068,3.8,wood);
    for (const side of [-1,1]) {
      for (let i=0;i<7;i++) {
        const x=side*(.061+i*.133);
        const y=1.79-Math.abs(x)*1.76;
        const tarp=mesh(parts,new THREE.BoxGeometry(.251,.029,2.46),i===6 ? waxed : fabric,
          x,y,-.021+.025*Math.cos(i));
        tarp.rotation.z=-side*1.04;
        tarp.rotation.y=.011*Math.sin(i*2.7+side);
      }
      for (const z of [-1.053,1.021]) {
        const x=side*1.16;
        const ballast=mesh(parts,new THREE.IcosahedronGeometry(.15,2),rock,x,.123,z);
        ballast.scale.set(.98,.77,1.27);
        line(parts,[[x,.16,z],[x*.87,.347,z],[side*.75,.522,z+.04]],.016,rope,10,6);
      }
    }
    for (let i=0;i<12;i++) {
      const z=-.87+i*.158;
      beam(parts,[-.70,.12,z],[.70,.12,z+.007],.138,i%3 ? wood : driftwood,.045);
    }
    const pad=mesh(parts,new THREE.CapsuleGeometry(.248,1.10,8,14),bedroll,-.20,.20,-.091);
    pad.rotation.x=Math.PI*.5;
    pad.scale.set(1,1,.34);
    const pillow=mesh(parts,new THREE.SphereGeometry(1,15,12),fabric,-.20,.303,-.752);
    pillow.scale.set(.244,.099,.206);
    for(let i=0;i<8;i++){
      const z=-.51+i*.139;
      line(parts,[[-.38,.255,z],[-.20,.280,z+.018],[.006,.251,z+.017]],.007,rope,7,5);
    }
  });
  const shadow=shade(site,2.88,2.89,.44);
  return s=>{
    site.visible=s.survey.paid;
    built.visible=s.fieldCamp.built;
    packed.visible=!s.fieldCamp.built;
    shadow.visible=built.visible;
  };
}

export function createFarm(scene,{causticMap,lightThroughWater,night = { value: 0 }}={}) {
  const root = new THREE.Group();
  root.name = 'Aquaculture structures';
  scene.add(root);
  const clock={value:0};
  const finishes=loadFinishes();
  if (causticMap && lightThroughWater) {
    for (const material of [finishes.submergedWood,finishes.underwaterRope,finishes.ballastTies,finishes.rock,finishes.buoy]) {
      applyCaustics(material,causticMap,lightThroughWater,clock,night);
    }
  }
  const showMaterials=shoreMaterials(root,finishes);
  const updateBed=createBed(root,finishes);
  const finishShellfish=causticMap && lightThroughWater
    ? (...materials)=>materials.forEach(material=>applyCaustics(material,causticMap,lightThroughWater,clock,night))
    : null;
  const dulse=dulseFinishes(finishShellfish,clock);
  const updateRack=createRack(root,finishes,dulse);
  const updateDulseBed=createDulseBed(root,finishes,dulse);
  const updateOysters=createOysters(root,finishes,clock,finishShellfish);
  const updateFishPen=createFishPen(root,finishes,clock,finishShellfish);
  const updatePontoon=createPontoon(root,finishes,finishShellfish);
  const updateCrewCamp=createCrewCamp(root,finishes);
  const updateGear=createGearBench(root,finishes);
  const updateCrabPot=createCrabPot(root,finishes,finishShellfish);
  const updateMussels=createMussels(root,finishes,finishShellfish);
  const updateSaltHouse=createSaltHouse(root,finishes);
  const updateSurveyBoard=createSurveyBoard(root,finishes);
  const updateSolarCabinet=createSolarCabinet(root,finishes);
  const updateFieldShelter=createFieldShelter(root,finishes);
  createOrderPost(root,finishes);
  return { update(s) {
    clock.value=s.elapsed;
    showMaterials(s);
    updateBed(s);
    updateRack(s);
    updateDulseBed(s);
    updateOysters(s);
    updateFishPen(s);
    updatePontoon(s);
    updateCrewCamp(s);
    updateGear(s);
    updateCrabPot(s);
    updateMussels(s);
    updateSaltHouse(s);
    updateSurveyBoard(s);
    updateSolarCabinet(s);
    updateFieldShelter(s);
  } };
}
