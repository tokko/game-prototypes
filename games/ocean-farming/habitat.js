import { plantingSand } from './workshop.js';
import * as THREE from 'three';
import { ground, offshore, places, reefBanks, reefCap, swimFloor } from './rules.js';

const span = 42;
const tau = Math.PI * 2;
function seeded(x, z) {
  let seed = Math.imul(x, 3764617) ^ Math.imul(z, 7354079) ^ 24317;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
}

function fanGeometry(distant=false) {
  const pos=[], normals=[], indices=[];
  const sides=distant ? 3 : 4;
  const random=seeded(71,142);
  const a=new THREE.Vector3(), b=new THREE.Vector3(), middle=new THREE.Vector3();
  const tangent=new THREE.Vector3(), across=new THREE.Vector3(), normal=new THREE.Vector3();
  const center=new THREE.Vector3(), second=new THREE.Vector3(), point=new THREE.Vector3();
  const up=new THREE.Vector3(0,0,1);
  function shoot(x,y,z,length,angle,width,tilt,steps) {
    a.set(x,y,z);
    b.set(x+Math.sin(angle)*length,y+Math.cos(angle)*length,z+tilt*length);
    middle.copy(a).lerp(b,.5);
    middle.x+=Math.cos(angle)*length*.095;
    middle.y-=Math.sin(angle)*length*.095;
    middle.z+=(random()-.5)*length*.28;
    const curve=new THREE.QuadraticBezierCurve3(a,middle,b);
    const base=pos.length/3, rings=distant ? 1 : 2;
    for (let i=0; i<=rings; i++) {
      const t=i/rings;
      curve.getPoint(t,center);
      curve.getTangent(t,tangent);
      across.crossVectors(tangent,up).normalize();
      second.crossVectors(tangent,across);
      const taper=width*(1-(steps ? .47 : .74)*t);
      for (let j=0; j<sides; j++) {
        const angle=j/sides*tau;
        normal.copy(across).multiplyScalar(Math.cos(angle)).addScaledVector(second,Math.sin(angle));
        point.copy(center).addScaledVector(normal,taper);
        pos.push(point.x,point.y,point.z);
        normals.push(normal.x,normal.y,normal.z);
        if (!i) continue;
        const row=base+i*sides, next=(j+1)%sides;
        indices.push(row-sides+j,row-sides+next,row+j,row-sides+next,row+next,row+j);
      }
    }
    const tip=[b.x,b.y,b.z];
    if (steps === 0) return;
    shoot(...tip,length*(.63+random()*.12),angle-.33-random()*.26,width*.59,tilt+random()*.1,steps-1);
    shoot(...tip,length*(.52+random()*.18),angle+.32+random()*.27,width*.55,tilt-random()*.13,steps-1);
  }
  for (let i=0; i<5; i++) shoot((i-2)*.043,-.021,Math.sin(i)*.08,
    .40+random()*.34,-.88+i*.41,.05+random()*.022,(random()-.5)*.51,i===2 ? 2 : 1);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geometry.setIndex(indices);
  return geometry;
}

function tableGeometry(distant=false) {
  const profile = [[0,0],[.15,0],[.22,.19],[.24,.33],[.45,.38],[.65,.43],[.83,.47],
    [1,.52],[.985,.54],[.84,.52],[.68,.49],[.43,.46],[.21,.48],[.01,.49]];
  const rings=distant ? profile.filter((_,i)=>i%2===0 || i===profile.length-1) : profile;
  const geo=new THREE.LatheGeometry(rings.map(([x,y])=>new THREE.Vector2(x,y)),distant ? 7 : 14);
  const p=geo.attributes.position;
  for (let i=0; i<p.count; i++) {
    const x=p.getX(i), z=p.getZ(i), r=Math.hypot(x,z);
    const a=Math.atan2(z,x);
    const ripple=(Math.sin(a*7)*.14+Math.cos(a*11)*.09)*r;
    p.setXYZ(i,x*(1+ripple),p.getY(i)+ripple*.34,z*(1+ripple));
  }
  geo.computeVertexNormals();
  return geo;
}

function moundGeometry(distant=false) {
  const pos=[], indices=[];
  // Branchlets diverge from a common stem, with a second tier of buds.
  function finger(x,y,z,dx,dy,dz,radius) {
    const sides=distant ? 3 : 4;
    for (const t of (distant ? [0,.83] : [0,.63,.94])) {
      const w=radius*(t===0 ? 1 : t<.8 ? .89 : .58);
      for (let j=0;j<sides;j++) {
        const a=j/sides*tau+t*.37;
        const bend=t*(1.34-.34*t);
        pos.push(x+dx*bend+w*Math.cos(a),y+dy*t,z+dz*bend+w*Math.sin(a));
        if (t===0) continue;
        const l=pos.length/3-1,h=j===sides-1 ? l-j : l+1;
        indices.push(l-sides,l,h,h,h-sides,l-sides);
      }
    }
    const tip=pos.length/3;
    pos.push(x+dx,y+dy,z+dz);
    for (let j=0;j<sides;j++) indices.push(tip-sides+j,tip,tip-sides+(j+1)%sides);
  }
  const stems=distant ? 8 : 10;
  for (let i=0;i<stems;i++) {
    const a=i*2.39996,r=Math.sqrt(i/stems);
    const x=Math.cos(a)*r*.44,z=Math.sin(a)*r*.44;
    const rise=.95-.32*r*r+.089*Math.sin(i*3.57);
    const width=(distant ? .112 : .085)+.014*Math.cos(i*2.3);
    finger(x*.17,0,z*.17,x*.83,rise,z*.83,width);
    if (!distant) {
      const dx=.18*Math.cos(a+1.23),dz=.18*Math.sin(a+1.23);
      finger(x*.57,rise*.46,z*.57,dx,.29,dz,width*.78);
      if (i%2===0) finger(x*.72,rise*.61,z*.72,-dx*.8,.31,-dz*.8,width*.67);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function ribbonGeometry(distant=false) {
  const positions=[], indices=[];
  for (let blade=0; blade<9; blade++) {
    const angle=blade*2.39;
    const length=.53+(blade%4)*.15;
    const spread=.24+(blade%3)*.10;
    const base=positions.length/3;
    const rings=distant ? 4 : 9;
    for (let i=0; i<=rings; i++) {
      const t=i/rings;
      const center=t*t*spread;
      const width=(.1*Math.sin(t*Math.PI)**.62+.006)*(1-.32*t);
      for (const side of [-1,1]) positions.push(
        Math.sin(angle)*center + Math.cos(angle)*width*side,
        length*t,
        Math.cos(angle)*center - Math.sin(angle)*width*side);
      if (i) {
        const row=base+i*2;
        indices.push(row-2,row-1,row,row-1,row+1,row);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function bankGeometry(distant) {
  const pos=[], indices=[];
  const sides=distant ? 12 : 27, rings=distant ? 6 : 12;
  for (let i=0;i<=rings;i++) {
    const r=i/rings;
    for (let j=0;j<sides;j++) {
      const a=j*tau/sides;
      const crags=.04*r*(Math.sin(a*7+r*10)+.47*Math.cos(a*11-r*19));
      pos.push(r*Math.cos(a),reefCap(r*r)+crags,r*Math.sin(a));
      if (!i) continue;
      const l=i*sides+j, h=i*sides+(j+1)%sides;
      indices.push(l-sides,h,l,l-sides,h-sides,h);
    }
  }
  for (let j=0;j<sides;j++) {
    const l=rings*sides+j,h=rings*sides+(j+1)%sides;
    pos.push(pos[l*3]*.91,-1.3,pos[l*3+2]*.91);
    indices.push(l,h,h+sides,l,h+sides,l+sides);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Curved, splayed fronds fixed in the world. The atlas cell and tint vary
// per colony, keeping all four species in one draw per visible patch.
function colonyGeometry(distant) {
  const pos=[],uv=[],indices=[];
  const cols=distant ? 2 : 4, rows=distant ? 1 : 3;
  for (let lobe=0;lobe<(distant ? 1 : 3);lobe++) {
    const base=pos.length/3;
    const angle=[0,.73,-.84][lobe];
    for (let j=0;j<=rows;j++) for (let i=0;i<=cols;i++) {
      const v=j/rows,u=i/cols;
      const x=(u-.5)*(lobe ? .66 : 1);
      const y=v*(1-lobe*.16);
      const z=x*x*.51-v*v*.13+.038*Math.sin(u*9+v*3);
      // The smaller fans grow either side of the main stem and face out.
      const offset=lobe===0 ? 0 : (lobe===1 ? .33 : -.34)*v;
      pos.push(x*Math.cos(angle)+z*Math.sin(angle),y,z*Math.cos(angle)-x*Math.sin(angle)+offset);
      uv.push(.012+u*.976,.017+.974*v);
      if (i && j) {
        const k=base+j*(cols+1)+i;
        indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createHabitat(scene, time, finish) {
  const rockGeometry=detail=>{
  const rock = new THREE.IcosahedronGeometry(1,detail);
  const pos = rock.attributes.position;
  for (let i=0; i<pos.count; i++) {
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const radius=1+.19*Math.cos(x*6+y*8-z*6)+.065*Math.sin(x*13+z*13);
    pos.setXYZ(i,x*radius,y*radius,z*radius);
  }
  const normals=rock.attributes.normal;
  const normal=new THREE.Vector3();
  for (let i=0; i<pos.count; i++) {
    normal.fromBufferAttribute(pos,i).normalize();
    normals.setXYZ(i,normal.x,normal.y,normal.z);
  }
  return rock;
  };
  const geos=[rockGeometry(2),fanGeometry(),tableGeometry(),ribbonGeometry(),moundGeometry(),bankGeometry(false),colonyGeometry(false)];
  const cheaper=[rockGeometry(0),fanGeometry(true),tableGeometry(true),ribbonGeometry(true),moundGeometry(true),bankGeometry(true),colonyGeometry(true)];
  const rockMap=new THREE.TextureLoader().load(new URL('./assets/rock-albedo.webp',import.meta.url).href);
  rockMap.colorSpace=THREE.SRGBColorSpace;
  rockMap.wrapS=rockMap.wrapT=THREE.RepeatWrapping;
  const stoneMap=new THREE.TextureLoader().load(new URL('./assets/reef-stone.webp',import.meta.url).href);
  stoneMap.colorSpace=THREE.SRGBColorSpace;
  stoneMap.wrapS=stoneMap.wrapT=THREE.MirroredRepeatWrapping;
  const gardenMap=new THREE.TextureLoader().load(new URL('./assets/reef-garden.webp',import.meta.url).href);
  gardenMap.colorSpace=THREE.SRGBColorSpace;
  const colors = [
    [0x566d6b,0x646e76,0x536b61,0x637681],
    [0xf35685,0xf2776f,0xdb6d9a,0xb591da,0xe68c76],
    [0xe3aa6b,0xd78d58,0xd684ad,0xb291c4,0xe37c57],
    [0x579577,0x9aab54,0x668d45,0x65b3a0,0xad984d],
    [0xa393dc,0xeaab64,0xf56b44,0x58b8af,0xe68c9e,0x94aabd],
  ].map(palette => palette.map(tint => new THREE.Color(tint)));
  const mats = geos.map((_,i) => new THREE.MeshStandardMaterial({
    roughness: i === 0 ? .98 : .78, side: THREE.DoubleSide,
    emissive: i===1 ? 0x5a2937 : i===2 ? 0x534031 : 0x101819,
    emissiveIntensity: i===1 || i===2 ? .29 : .12,
  }));
  mats[5].side=THREE.FrontSide;
  mats[6].map=gardenMap;
  mats[6].alphaTest=.77;
  gardenMap.anisotropy=4;
  mats[6].userData.reefCaustics=.5;
  mats.forEach((material,kind)=>{
    material.customProgramCacheKey = () => 'habitat-' + kind;
    material.onBeforeCompile = shader => {
    shader.uniforms.habitatTime = time;
    shader.uniforms.reefRockMap = {value:kind===5 ? stoneMap : rockMap};
    shader.vertexShader = 'uniform float habitatTime; varying vec3 colonyPoint; varying vec3 colonyNormal;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      colonyPoint = position;
      colonyNormal = normal;
      ${kind===3 ? `
      float bend = position.y * position.y;
      float phase = habitatTime*1.35 + instanceMatrix[3].z*.18 + instanceMatrix[3].x*.24;
      transformed.x += bend*.24*sin(phase);
      transformed.z += bend*.13*cos(phase*.93);` : ''}
    `);
    if (kind===6) {
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vMapUv = (vMapUv + instanceColor.xy) * .5;
      `).replace('#include <color_vertex>',`
        #include <color_vertex>
        vColor.rgb = mix(vec3(1.13,.77,.55),vec3(.69,1.08,1.27),instanceColor.z)
                   * (.17+.85*smoothstep(.06,.89,position.y));
      `).replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float sway = sin(habitatTime*1.14 + instanceMatrix[3].x*.74 + instanceMatrix[3].z*.56);
        transformed.x += .048 * sway * position.y * position.y;
      `);
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        // Keep softly matted edges from turning into bright outlines underwater.
        diffuseColor.rgb *= smoothstep(.56,.99,diffuseColor.a);
      `).replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        normal=normalize(normal*.66+mat3(viewMatrix)*vec3(0.,.67,0.));
      `);
      return;
    }
    shader.fragmentShader='varying vec3 colonyPoint; varying vec3 colonyNormal; uniform sampler2D reefRockMap;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p = colonyPoint;
      float strata = sin(p.y*18.+2.*sin(p.x*7.+p.z*6.));
      float pores = sin(p.x*137.+p.y*81.)*sin(p.z*170.-p.x*37.);
      float mottled = sin(p.x*31.+p.y*19.+sin(p.z*31.))*cos(p.z*24.-p.y*9.);
      diffuseColor.rgb *= .90 + .093*strata + .055*pores + .108*mottled;
      ${kind===0 ? `
        vec3 n=pow(abs(normalize(colonyNormal)),vec3(3.));
        n/=max(.001,n.x+n.y+n.z);
        vec3 mineral = texture2D(reefRockMap,p.zy*.83).rgb*n.x
          + texture2D(reefRockMap,p.xz*.83).rgb*n.y + texture2D(reefRockMap,p.xy*.83).rgb*n.z;
        float contrast=dot(mineral,vec3(.21,.72,.07));
        float scatter=smoothstep(.04,.31,contrast);
        float encrusting=smoothstep(.52,.94,mottled*.61+.48+pores*.13) * smoothstep(-.4,.51,p.y);
        diffuseColor.rgb=mix(diffuseColor.rgb*(.34+scatter*1.72),vec3(.23,.18,.12),encrusting*.75);
      ` : ''}
      ${kind===5 ? `
        vec3 n=pow(abs(normalize(colonyNormal)),vec3(3.));
        n/=max(.001,n.x+n.y+n.z);
        vec3 q=colonyPoint*vec3(1.46,2.1,1.46);
        vec3 crust=texture2D(reefRockMap,q.zy).rgb*n.x
          + texture2D(reefRockMap,q.xz).rgb*n.y + texture2D(reefRockMap,q.xy).rgb*n.z;
        diffuseColor.rgb *= (crust+.018) * (.92+.47*smoothstep(-.1,.98,p.y));
      ` : ''}
      ${kind===2 ? `
        float fans = sin(57.*atan(p.z,p.x)+4.*length(p.xz)+2.*strata);
        diffuseColor.rgb *= .90+.13*fans+.16*smoothstep(.32,.68,length(p.xz));
      ` : ''}
      ${kind===4 ? 'diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.98,.88,.57),.67*smoothstep(.56,.96,p.y))*(.45+.70*p.y+.10*pores+.13*mottled);' : ''}
      ${kind===1 ? 'diffuseColor.rgb *= mix(vec3(.64,.62,.65),vec3(1.37,1.15,1.05),smoothstep(.06,1.22,p.y));' : ''}
    `);
    };
  });
  mats.forEach(finish);
  const prop = new THREE.Object3D();
  const tiles = new Map();
  let column, row;
  function populate(cx,cz) {
    const random=seeded(cx,cz);
    const records=geos.map(()=>[]);
    function plant(kind,x,z,width,height,depth,peg=0) {
      const y=ground(x,z);
      if (y > -1.15 || Math.abs(x) < 10 && z > -26 && z < -3) return;
      if (plantingSand(x,z,1.25+width) || Math.hypot(x-places.wild.x,z-places.wild.z)<3) return;
      if (y < -30 && kind !== 0 && kind !== 2 && random() < .76) return;
      records[kind].push({x,y:y+peg,z,width,height,depth,angle:random()*tau,color:colors[kind][Math.floor(random()*colors[kind].length)]});
    }
    function colony(x,y,z,w,h,species,slope=0,azimuth=0) {
      if (plantingSand(x,z,1.25+w*.6)) return;
      const spin=random()*tau;
      const color=new THREE.Color(species%2,species<2 ? 1 : 0,random());
      // Keep the broad face roughly tangent to a steep bank.
      const angle=slope ? (random()-.5)*1.62 : spin;
      records[6].push({x,y:y-h*.21,z,width:w,height:h,depth:w,angle,slope,azimuth,color});
    }
    const localBank=Math.abs(cx)<=1 && (cz===-1 || Math.abs(cz-Math.floor(offshore/span))<=1);
    for (let patch=0; patch<26; patch++) {
      const x=(cx+random())*span, z=(cz+random())*span;
      const base=ground(x,z);
      if (base>-.9) continue;
      if (localBank && ((Math.abs(x)<13 && Math.abs(z-offshore)<20) ||
                        (Math.abs(x)<10 && z>-26 && z<-3))) continue;
      const band=Math.sin(x*.15+Math.sin(z*.09)*2.1)*Math.cos(z*.105);
      const scale=.9+random()*.85;
      plant(0,x,z,scale*1.96,scale*.63,scale*1.32,scale*.13);
      const type=band<-.18 ? 3 : band>.10 ? 1 : 2;
      if (base>-30) {
        const color=Math.floor(random()*4);
        for (let i=0;i<13;i++) {
          const a=i*2.4,r=Math.sqrt(i/13);
          const size=scale*(.44+random()*.83);
          colony(x+Math.sin(a)*r*1.35*scale,base+scale*(.66-.35*r*r),z+Math.cos(a)*r*1.12*scale,
            size*1.23,size,i%3 ? color : (color+1)%4);
        }
      }
      for (let i=0;i<4;i++) {
        const dx=(random()-.5)*5, dz=(random()-.5)*5;
        const height=(.22+random()**1.45*.93)*scale;
        const width=height*(type===2 ? .72 : .85);
        plant(i===0 ? 4 : type,x+dx,z+dz,width,height,width,-.03);
      }
    }
    for (const b of reefBanks) {
      if (Math.floor(b.x/span)!==cx || Math.floor(b.z/span)!==cz) continue;
      const {x,y,z,radius,height}=b;
      records[5].push({x,y,z,width:radius,height,depth:radius,angle:random()*tau,
        color:new THREE.Color().setRGB(.73+random()*.36,.8+random()*.27,.73+random()*.35)});
      const species=Math.floor(random()*4);
      // Scatter a low apron into the sand where the reef meets the channel.
      for (let i=0;i<radius*7;i++) {
        const a=i*2.39996, r=radius+.08+random()*.78;
        const px=x+r*Math.sin(a),pz=z+r*Math.cos(a),py=ground(px,pz);
        if (swimFloor(px,pz)>py+.16 || Math.hypot(px-places.wild.x,pz-places.wild.z)<1.55) continue;
        const size=.12+random()**2*.46;
        records[0].push({x:px,y:py+.025,z:pz,width:size,height:size*.48,depth:size*.74,
          angle:a,color:colors[0][i%colors[0].length]});
        if (i%2===0) colony(px,py+size*.22,pz,size*1.67,size*1.35,(species+i)%4);
      }
      const n=Math.ceil(5.25*radius*(radius+height*.48));
      for (let i=0;i<n;i++) {
        const a=i*2.39996+random()*.42;
        const r2=.97*(i+random())/n, r=radius*Math.sqrt(r2);
        const px=x+r*Math.sin(a),pz=z+r*Math.cos(a);
        const py=y+height*reefCap(r2);
        if (swimFloor(px,pz)>py+.27) continue; // buried in a taller neighbour
        const size=Math.min(.32+random()**1.5*1.04,radius*.73,-py-.23);
        if (size<.22) continue;
        const family=(species+Math.floor(1.7+1.6*Math.sin(a*2.0+r*1.4)))%4;
        const h=size*(family===2 ? .74 : 1);
        const width=size*(1.06+random()*.62);
        const slope=Math.atan((.64+2.72*r2)*r*height/(radius*radius))*.43;
        const px0=px-.18*Math.sin(a)*Math.sin(slope)*h;
        const pz0=pz-.18*Math.cos(a)*Math.sin(slope)*h;
        const roll=random();
        if (roll<.71) {
          colony(px0,py,pz0,width,h,family,slope,a);
        } else {
          const kind=roll<.74 ? 1 : roll<.83 ? 2 : 4;
          const radius3d=width*(kind===1 ? .57 : kind===2 ? .63 : .93);
          records[kind].push({x:px0,y:py-.16,z:pz0,width:radius3d,height:h,depth:radius3d,
            angle:random()*tau,slope:kind===2 ? slope*.22 : slope,azimuth:a,
            color:colors[kind][Math.floor(random()*colors[kind].length)]});
        }
      }
    }
    const group=new THREE.Group();
    const cells=[];
    for (const [kind,list] of records.entries()) {
      // Bound the near-detail work to the part of the wall the player can see.
      const divisions=kind===4 || kind===6 ? 4 : 2;
      const partition=Array.from({length:divisions**2},()=>[]);
      for (const r of list) {
        const col=THREE.MathUtils.clamp(Math.floor((r.x/span-cx)*divisions),0,divisions-1);
        const row=THREE.MathUtils.clamp(Math.floor((r.z/span-cz)*divisions),0,divisions-1);
        partition[row*divisions+col].push(r);
      }
      for (const cell of partition) {
        if (!cell.length) continue;
        const batch=new THREE.InstancedMesh(geos[kind],mats[kind],cell.length);
        const box=new THREE.Box3();
        cell.forEach((r,i)=>{
          prop.position.set(r.x,r.y,r.z);
          if (r.slope) {
            prop.rotation.set(r.slope,r.azimuth,0,'YXZ');
            prop.rotateY(r.angle);
          } else prop.rotation.set(0,r.angle,0);
          prop.scale.set(r.width,r.height,r.depth);
          prop.updateMatrix();
          batch.setMatrixAt(i,prop.matrix);
          batch.setColorAt(i,r.color);
          box.expandByPoint(prop.position);
        });
        batch.computeBoundingSphere();
        group.add(batch);
        cells.push({ batch, kind, box });
      }
    }
    scene.add(group);
    return { group,cells };
  }
  const viewer=new THREE.Vector3();
  return s => {
    const x=Math.floor(s.x/span), z=Math.floor(s.z/span);
    if (x!==column || z!==row) {
      column=x;
      row=z;
      for (const [id,tile] of tiles) {
        if (Math.abs(tile.x-x)<=1 && Math.abs(tile.z-z)<=1) continue;
        tile.group.removeFromParent();
        tile.group.children.forEach(mesh=>mesh.dispose());
        tiles.delete(id);
      }
      for (let cz=z-1; cz<=z+1; cz++) {
        for (let cx=x-1; cx<=x+1; cx++) {
          const id=cx+','+cz;
          if (!tiles.has(id)) tiles.set(id,{x:cx,z:cz,...populate(cx,cz)});
        }
      }
    }
    viewer.set(s.x,s.y,s.z);
    for (const tile of tiles.values()) for (const { batch,kind,box } of tile.cells) {
      const distance=box.distanceToPoint(viewer);
      const full=batch.geometry===geos[kind];
      batch.visible=distance<(kind===5 || kind===0 ? 53 : kind===6 ? 29 : 23);
      if (!batch.visible) continue;
      const near=kind===6 ? 6 : kind===5 ? 12 : 4;
      batch.geometry=distance<(full ? near+2 : near) ? geos[kind] : cheaper[kind];
    }
  };
}

export function createSkiffs(scene) {
  const hull = new THREE.MeshStandardMaterial({color:0xd8d9cb,roughness:.48});
  const rubber = new THREE.MeshStandardMaterial({color:0x26373a,roughness:.83});
  const seat = new THREE.MeshStandardMaterial({color:0x88765d,roughness:.77});
  const outline = [[0,-2.16],[-.64,-1.62],[-.87,-.69],[-.87,1.51],[-.65,1.76],
    [.65,1.76],[.87,1.51],[.87,-.69],[.64,-1.62]].map(([x,z])=>new THREE.Vector3(x,.3,z));
  const hullShape = new THREE.Shape();
  outline.forEach(({x,z},i)=>i ? hullShape.lineTo(x,-z) : hullShape.moveTo(x,-z));
  hullShape.closePath();
  const bottom = new THREE.ExtrudeGeometry(hullShape,{depth:.12,bevelEnabled:true,bevelSize:.065,bevelThickness:.052,bevelSegments:1});
  bottom.rotateX(-Math.PI/2);
  const workingOutline=[outline[4],outline[3],outline[2],outline[1],outline[0],
    outline[8],outline[7],outline[6],outline[5]];
  const workingCurve=new THREE.CatmullRomCurve3(workingOutline,false,'centripetal');
  const workTube=new THREE.TubeGeometry(workingCurve,48,.21,9,false);
  const buildBoat=fender=>{
    const boat=new THREE.Group();
    boat.name='Survey skiff';
    const belt = new THREE.Mesh(workTube,fender);
    boat.add(belt,new THREE.Mesh(bottom,hull));
    const rim = new THREE.Mesh(workTube,rubber);
    rim.position.y = -.12;
    rim.scale.set(1.012,.73,1.012);
    boat.add(rim);
    for (const z of [-.46,.68]) {
      const bench=new THREE.Mesh(new THREE.BoxGeometry(1.41,.10,.27),seat);
      bench.position.set(0,.27,z);
      boat.add(bench);
    }
    const motor=new THREE.Mesh(new THREE.BoxGeometry(.37,.52,.33),rubber);
    motor.position.set(0,.26,1.91);
    boat.add(motor);
    scene.add(boat);
    return boat;
  };
  const fenders=new THREE.MeshStandardMaterial({ color:0xb19763,roughness:.72 });
  fenders.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 fenderPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n fenderPoint=position;');
    shader.fragmentShader='varying vec3 fenderPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=fenderPoint;
      float fade=sin(p.z*61.3+p.x*25.6)*cos(p.y*55.9+p.z*38.1);
      float grain=sin(p.x*279.+p.y*293.)*sin(p.z*277.-p.y*184.);
      float abrasion=smoothstep(.57,.98,fade+.17*grain);
      float chine=smoothstep(.16,.01,abs(p.y-.205));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.28,.13),.30*abrasion);
      diffuseColor.rgb*=.91-.17*chine+.057*grain;
    `.replace('smoothstep(.16,.01,abs(p.y-.205))','(1.-smoothstep(.01,.16,abs(p.y-.205)))'));
  };
  const work=buildBoat(fenders);
  work.name='Work skiff';
  const baseMotor=work.children.at(-1);
  // A seated helm silhouette remains readable when the camera orbits the skiff.
  const helm=new THREE.Group();
  work.add(helm);
  const cloth=new THREE.MeshStandardMaterial({color:0x203534,roughness:.89});
  const vest=new THREE.MeshStandardMaterial({color:0xed5717,roughness:.71});
  const canvas=new THREE.MeshStandardMaterial({color:0x716343,roughness:.93});
  const skin=new THREE.MeshStandardMaterial({color:0xa0603f,roughness:.64});
  const patch=new THREE.MeshStandardMaterial({color:0xe9d5a5,roughness:.62});
  const orb=new THREE.SphereGeometry(1,14,10);
  const cube=new THREE.BoxGeometry(1,1,1);
  function piece(geo,material,x,y,z,w,h,d,parent=helm) {
    const part=new THREE.Mesh(geo,material);
    part.position.set(x,y,z);
    part.scale.set(w,h,d);
    parent.add(part);
    return part;
  }
  function section(a,b,r,material) {
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b);
    const mid=start.clone().lerp(end,.5);
    const part=piece(orb,material,mid.x,mid.y,mid.z,r,start.distanceTo(end)*.57,r);
    part.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.sub(start).normalize());
  }
  for (const sign of [-1,1]) {
    const x=-.22+sign*.108;
    section([x,.42,.72],[x,.44,.28],.112,canvas);
    section([x,.44,.28],[x,.11,.21],.081,canvas);
    piece(orb,rubber,x,.073,.15,.087,.082,.163);
  }
  // Seat pivot keeps the hips planted when the helm leans into a turn.
  const torso=new THREE.Group();
  torso.position.set(-.22,.42,.67);
  helm.add(torso);
  const upperStart=helm.children.length;
  piece(orb,cloth,-.22,.71,.67,.242,.36,.176).rotation.x=.15;
  piece(orb,vest,-.22,.802,.675,.268,.256,.194);
  piece(cube,vest,-.22,.793,.772,.424,.346,.12).rotation.x=-.11;
  for (const sign of [-1,1]) {
    const x=-.22+.153*sign;
    piece(cube,rubber,x,.798,.834,.036,.36,.018).rotation.x=-.11;
    piece(cube,patch,x,.89,.845,.055,.077,.022);
    const elbow=[-.22+sign*.343,.71,sign<0 ? .50 : .91];
    const hand=sign<0 ? [-.41,.505,.313] : [.297,.56,1.26];
    section([-.22+sign*.207,.931,.66],elbow,.089,cloth);
    section(elbow,hand,.067,cloth);
    piece(orb,rubber,...hand,.058,.061,.084);
  }
  piece(cube,rubber,-.22,.7,.852,.46,.046,.026);
  piece(orb,skin,-.22,1.075,.637,.09,.133,.085);
  piece(orb,skin,-.22,1.192,.601,.114,.145,.12);
  piece(orb,rubber,-.22,1.232,.627,.125,.146,.119);
  piece(orb,canvas,-.22,1.309,.596,.141,.096,.151);
  piece(orb,canvas,-.22,1.289,.476,.152,.014,.134);
  for (const part of helm.children.slice(upperStart)) {
    part.position.sub(torso.position);
    torso.add(part);
  }
  piece(orb,canvas,.08,.473,-.58,.48,.21,.286,work);
  for (const sign of [-1,1]) {
    piece(cube,cloth,.08+sign*.234,.597,-.58,.052,.095,.46,work);
    const rope=new THREE.CatmullRomCurve3([1.51,.92,.3,-.24,-.86,-1.47].map((z,i)=>
      new THREE.Vector3(sign*(i===5 ? .68 : .86),.505-.055*(i%2),z)));
    work.add(new THREE.Mesh(new THREE.TubeGeometry(rope,30,.022,6),patch));
  }
  baseMotor.name='Workers motor pending';
  let motorLoading=false, motorRequest=-Infinity, loadedMotor;
  async function loadMotor() {
    motorLoading=true;
    try {
      const { GLTFLoader }=await import('./vendor/three/loaders/GLTFLoader.js');
      const asset=await new GLTFLoader().loadAsync(new URL('./assets/work-skiff-outboard.glb',import.meta.url).href);
      loadedMotor=asset.scene;
      loadedMotor.name='Work skiff outboard';
      loadedMotor.traverse(object=>{
        if (!object.isMesh) return;
        object.material.color.multiply(new THREE.Color(.60,.71,.67));
        object.material.roughness=Math.min(1,object.material.roughness+.087);
      });
      loadedMotor.position.set(0,.088,1.95);
      baseMotor.removeFromParent();
      work.add(loadedMotor);
    } finally { motorLoading=false; }
  }
  const cordage=new THREE.MeshStandardMaterial({color:0xbba47d,roughness:.91});
  const deck=new THREE.MeshStandardMaterial({color:0x637366,roughness:.86});
  deck.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 nonskid;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n nonskid=position;');
    shader.fragmentShader='varying vec3 nonskid;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=nonskid;
      vec2 grooves=abs(fract(vec2(p.x+p.z,p.x-p.z)*43.)-.5);
      float worn=.4+.36*sin(p.x*52.+p.z*22.)*sin(p.x*19.-p.z*37.);
      float stipple=sin(p.x*230.+p.z*92.)*cos(p.z*170.-p.x*218.);
      diffuseColor.rgb*=.91-.17*step(min(grooves.x,grooves.y),.08)*(1.-worn)+.11*stipple;
      diffuseColor.rgb+=vec3(.081,.068,.034)*pow(max(0.,stipple),9.)*worn;
    `);
  };
  const traction=new THREE.MeshStandardMaterial({color:0x485a52,roughness:.79});
  const support=new THREE.MeshStandardMaterial({color:0xaeb4a3,roughness:.75,metalness:.18});
  const grip=new THREE.MeshStandardMaterial({color:0x303f3c,roughness:.82});
  const safety=new THREE.MeshStandardMaterial({color:0xb36436,roughness:.86});
  const block=(w,h,d,x,y,z,material)=>{
    const thing=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
    thing.position.set(x,y,z);
    work.add(thing);
    return thing;
  };
  block(1.48,.033,2.13,0,.189,.04,deck);
  for (const x of [-.51,0,.51]) block(.17,.010,1.97,x,.213,.04,traction);
  block(1.40,.49,.167,0,.293,1.742,support);
  block(1.33,.278,.043,0,.397,1.835,deck);
  block(1.42,.054,.179,0,.535,1.741,grip);
  block(.378,.302,.077,0,.311,1.905,grip);
  const pipe=(points,r,material)=>{
    const shape=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),
      17,r,8,false);
    const object=new THREE.Mesh(shape,material);
    work.add(object);
  };
  for (const x of [-.135,.135]) {
    pipe([[x,.25,1.90],[x,.48,1.91],[x,.551,1.83],[x,.546,1.655],[x,.409,1.64]],.023,support);
    const pin=new THREE.Mesh(new THREE.CylinderGeometry(.026,.026,.067,10),grip);
    pin.position.set(x,.423,1.603);
    pin.rotation.x=Math.PI*.5;
    work.add(pin);
  }
  const tiller=new THREE.Group();
  tiller.position.set(.221,.524,1.95);
  work.add(tiller);
  const tillerStart=work.children.length;
  pipe([[.221,.524,1.95],[.288,.506,1.803],[.309,.526,1.57],[.297,.539,1.26]],.030,grip);
  pipe([[.299,.539,1.38],[.298,.545,1.26],[.293,.548,1.19]],.042,traction);
  for (let i=0;i<5;i++) {
    const ridge=new THREE.Mesh(new THREE.TorusGeometry(.042,.0042,6,13),grip);
    ridge.position.set(.298,.545,1.199+i*.038);
    work.add(ridge);
  }
  for (const part of work.children.slice(tillerStart)) {
    part.position.sub(tiller.position);
    tiller.add(part);
  }
  for (const x of [-.64,.64]) for (const z of [-1.12,-.57,.14,.86,1.43]) {
    const eye=new THREE.Mesh(new THREE.TorusGeometry(.051,.014,7,10),grip);
    eye.rotation.x=-Math.PI*.5;
    eye.position.set(x,.373,z);
    work.add(eye);
  }
  for (const x of [-.59,.59]) {
    block(.066,.14,.311,x,.246,.68,support);
    block(.066,.14,.311,x,.246,-.46,support);
  }
  const cleat=new THREE.Mesh(new THREE.CylinderGeometry(.072,.086,.055,10),grip);
  cleat.position.set(0,.42,-1.77);
  work.add(cleat);
  const mark=new THREE.Mesh(new THREE.SphereGeometry(.138,18,12),safety);
  mark.scale.set(1.02,.92,1.32);
  mark.position.set(.35,.362,-.98);
  work.add(mark);
  const hoop=new THREE.Mesh(new THREE.TorusGeometry(.126,.010,6,18),support);
  hoop.position.copy(mark.position);
  work.add(hoop);
  const route=[
    new THREE.Vector3(-.25,.236,-1.25),new THREE.Vector3(.13,.236,-1.30),
    new THREE.Vector3(.22,.269,-1.52),new THREE.Vector3(.063,.454,-1.78),
    new THREE.Vector3(-.055,.454,-1.76),new THREE.Vector3(-.15,.307,-1.62)
  ];
  for (let i=0;i<30;i++) {
    const t=i*.346;
    route.unshift(new THREE.Vector3(-.13+.14*Math.sin(t),.27+i*.0017,-1.33+.13*Math.cos(t)));
  }
  const line=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(route),60,.019,7,false),cordage);
  work.add(line);
  const wakeMaterial=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false, uniforms:{ power:{value:0}, time:{value:0}, night:{value:0} },
    vertexShader:`
      varying vec2 foamUV;
      void main() {
        foamUV=uv;
        gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.0);
      }
    `,
    fragmentShader:`
      uniform float power;
      uniform float time;
      uniform float night;
      varying vec2 foamUV;
      float hash(vec2 p) { return fract(sin(dot(p,vec2(57.13,71.19)))*4287.57); }
      float froth(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
      }
      void main() {
        float s=1.-foamUV.y, x=abs(foamUV.x-.5)*2.;
        vec2 uv=vec2(foamUV.x*39.,s*48.-time*9.);
        float foam=froth(uv)*.6+froth(uv*2.85)*.4;
        float split=.20+.58*s+.105*(froth(uv*.35)-.5);
        float edges=1.-smoothstep(.043,.185+.095*s,abs(x-split));
        float jet=(1.-smoothstep(.048,.18+.12*s,x))*(1.-smoothstep(.19,.62,s));
        float alpha=clamp(.7*edges+.86*jet,0.,1.)*(.25+smoothstep(.22,.81,foam))*
          power*smoothstep(0.,.066,s)*(1.-smoothstep(.43,1.,s));
        gl_FragColor=vec4(mix(vec3(.87,.97,.99),vec3(.18,.32,.38),night*.79),alpha);
      }
    `
  });
  const wake=new THREE.Mesh(new THREE.PlaneGeometry(7.7,13).rotateX(-Math.PI/2),wakeMaterial);
  wake.renderOrder=4;
  scene.add(wake);
  // Lift flecks of churn over the bow wave and break up the two flat wake edges.
  const spray=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),
    new THREE.MeshBasicMaterial({color:0xd9f8ff,transparent:true,opacity:.73,depthWrite:false}),365);
  spray.frustumCulled=false;
  spray.renderOrder=5;
  const bubble=new THREE.Object3D();
  scene.add(spray);
  return s=>{
    const time=s.elapsed;
    const { x,z,heading,speed,heel }=s.boat;
    helm.visible=s.boat.aboard;
    if (!loadedMotor && !motorLoading && (time<motorRequest || time-motorRequest>25)) {
      motorRequest=time;
      loadMotor().catch(error=>console.warn('Work skiff outboard could not load',error.message));
    }
    work.position.set(x,-.127+.031*Math.sin(time*1.45)+.045*Math.min(1,Math.abs(speed)/17),z);
    work.rotation.set(Math.min(.053,Math.max(-.030,speed*.003)),heading,heel+.024*Math.sin(time*1.28),'YXZ');
    torso.rotation.z=-heel*2.25;
    torso.rotation.x=-.11*Math.min(1,Math.abs(speed)/15);
    tiller.rotation.y=-heel*.58;
    (loadedMotor ?? baseMotor).rotation.y=-heel*1.5;
    const wakeLength=.30+.70*Math.min(1,Math.abs(speed)/20);
    const offset=.08+6.5*wakeLength;
    const reverse=speed<0 ? -1 : 1;
    wake.visible=!s.wet && Math.abs(speed)>1.05;
    wake.position.set(x+Math.sin(heading)*offset*reverse,.033,z+Math.cos(heading)*offset*reverse);
    wake.rotation.y=heading+(reverse<0 ? Math.PI : 0);
    wake.scale.set(wakeLength,1,wakeLength);
    wakeMaterial.uniforms.power.value=Math.min(1,Math.abs(speed)/10);
    wakeMaterial.uniforms.time.value=time;
    wakeMaterial.uniforms.night.value=s.night;
    spray.visible=wake.visible;
    if (spray.visible) {
      spray.position.set(x,0,z);
      spray.rotation.y=heading;
      const power=Math.min(1,Math.abs(speed)/13);
      spray.material.opacity=power*(.59-.41*s.night);
      for (let i=0;i<spray.count;i++) {
        const a=(i*.618+time*(1.38+.35*Math.cos(i)))%1;
        const r=.034+.027*Math.sin(i*12.01);
        const bow=i%4<2;
        const offset=bow ? .91+a*(.8+.52*Math.cos(i)) : .18+.96*Math.sin(i*7.7);
        bubble.position.set((i%2 ? 1 : -1)*offset,
          .037+Math.sin(a*Math.PI)*power*(.208+.15*Math.cos(i*1.7)),
          reverse*((bow ? -1.17 : 1.81)+a*(bow ? 3.9 : 2.62)));
        bubble.scale.set(r,.021+r*.51,r*2.15);
        bubble.scale.multiplyScalar(1-.63*a);
        bubble.updateMatrix();
        spray.setMatrixAt(i,bubble.matrix);
      }
      spray.instanceMatrix.needsUpdate=true;
    }
  };
}
