import * as T from 'three';
import {buildCrown} from './crown.js';
import {buildMansion} from './mansion.js';
import {buildSquare,buildDeparture,buildInvasion} from './square.js';
import {buildHome} from './home.js';
import {buildFarms} from './farms.js';
import {buildWorks,buildCollectors} from './works.js';
import {buildInterchange} from './interchange.js';
import {buildIsland} from './islands.js';
import {buildSky} from './sky.js';
import {buildHull} from './hull.js';
import {buildSkyway} from './skyway.js';
import {painterlyBatches} from './painterly-world.js';

export const decks=['crown','home','farms','works','collectors'];
export const districts={crown:'The Crown',home:'Upper Undercity',farms:'Fungus caverns',works:'The Works',collectors:'The Undercroft',
  island0:'Lantern Isle',island1:'West Shipyard',island2:'East Observatory'};
const islands=[[0,-116,700],[-482,-8,165],[590,-10,175]];
const unit=new T.BoxGeometry(), stone=new T.DodecahedronGeometry(.5), orb=new T.IcosahedronGeometry(1), up=new T.Vector3(0,1,0);
const surfaces=new Map(), cylinders=new Map();
function material(c,lit=false) {
  if(c?.isMaterial)return c;
  const key=(lit?'light':'stone')+c;
  if(!surfaces.has(key))surfaces.set(key,lit?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c,roughness:.83,flatShading:true}));
  return surfaces.get(key);
}
const masonry=new T.MeshStandardMaterial({flatShading:true,vertexColors:true,side:T.DoubleSide,roughness:.83});
// The crystal grows in broad angular planes. Vary reflected light in the same
// world-space pattern across mesh boundaries and let it fade in the distance.
masonry.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 cutStone;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    cutStone=(modelMatrix*vec4(transformed,1.)).xyz;`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>');
  shader.fragmentShader=`
    varying vec3 cutStone;
    float cutColor(vec2 p) {
      vec2 ij=floor(p);
      vec2 f=fract(p);
      vec3 seed=fract(vec3(ij.xyx)*vec3(.1031,.1030,.0973));
      seed+=dot(seed,seed.yzx+33.33);
      float a=fract((seed.x+seed.y)*seed.z);
      float b=fract((seed.y+seed.z)*seed.x);
      float s=a>.5?f.x:1.-f.x;
      return (s>f.y?a:b)-.5;
    }
  `+shader.fragmentShader.replace('#include <opaque_fragment>',`
    float nearDetail=1.-smoothstep(15.,58.,length(vViewPosition));
    vec3 n=abs(normalize(cross(dFdx(cutStone),dFdy(cutStone))));
    float horizontal=smoothstep(.86,.99,n.y);
    vec2 plane=n.y>.86?cutStone.xz:(n.x>n.z?cutStone.zy:cutStone.xy);
    plane=mat2(.86,.5,-.5,.86)*plane;
    float patches=cutColor(.38*plane)+.25*cutColor(.87*plane);
    outgoingLight*=1.+patches*(.045+.37*horizontal)*nearDetail;
    // Violet crystal carries sky colour through the shade. On walking surfaces
    // preserve a blue-violet core to silhouettes even amid the warm lamp pools.
    if(horizontal>.7&&nearDetail>0.){
      float occluded=(1.-getShadowMask())*nearDetail;
      outgoingLight*=mix(vec3(.92,.86,1.065),vec3(.61,.55,.88),occluded);
    }
    float sheen=pow(clamp(1.-abs(dot(normal,normalize(vViewPosition))),0.,1.),4.);
    outgoingLight+=vec3(.027,.017,.065)*sheen*horizontal*nearDetail;
    #include <opaque_fragment>`);
};
const enamel=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,color:new T.Color(1.53,1.27,1.15)});

// Combine static triangles in neighbourhood-sized batches. Preserve the authored colour
// at each vertex, including any shaded faces. Moving parts keep their local pivots.
function batch(group,moving,stone,lit) {
  const cells=new Map(), v=new T.Vector3();
  group.updateMatrixWorld(true);
  for(const node of group.children)if(node!==moving)node.traverse(m=>{
    const a=m.material;
    if(!m.isMesh || !a?.color || a.transparent || a.map || a.isShaderMaterial || a.userData.keepPaint)return;
    const g=m.geometry, p=g.attributes.position, c=a.vertexColors&&g.attributes.color;
    const key=[Math.floor(m.matrixWorld.elements[12]/36),Math.floor(m.matrixWorld.elements[14]/36),!!a.isMeshBasicMaterial].join();
    if(!cells.has(key))cells.set(key,{pos:[],color:[],indices:[],mat:a.isMeshBasicMaterial?lit:stone,old:[]});
    const cell=cells.get(key), start=cell.pos.length/3, base=a.color;
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);
      cell.pos.push(v.x,v.y,v.z);
      if(c)cell.color.push(base.r*c.getX(i),base.g*c.getY(i),base.b*c.getZ(i));
      else cell.color.push(base.r,base.g,base.b);
    }
    if(a.isMeshBasicMaterial&&base.r>.72&&base.g>.22&&base.b<.38&&p.count>3){
      let low=Infinity,high=-Infinity;
      for(let j=start*3+1;j<cell.pos.length;j+=3){low=Math.min(low,cell.pos[j]);high=Math.max(high,cell.pos[j])}
      if(high-low>.42)for(let j=start*3;j<cell.pos.length;j+=3){
        const height=(cell.pos[j+1]-low)/(high-low);
        cell.color[j]*=1.04-.62*height;
        cell.color[j+1]*=.83-.64*height;
        cell.color[j+2]*=.84-.53*height;
      }
    }
    const idx=g.index;
    for(let j=0;j<(idx?idx.count:p.count);j++)cell.indices.push(start+(idx?idx.getX(j):j));
    cell.old.push(m);
  });
  for(const s of cells.values()){
    for(const m of s.old)if(m.parent)m.removeFromParent();
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(s.pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(s.color,3));
    g.setIndex(s.indices);
    const m=new T.Mesh(g,s.mat);
    m.receiveShadow=s.mat===stone;
    // The directional key projects the moving cast even beneath arcades and cave roofs.
    // Stationary stone is shaded by orientation, local light and contact occlusion.
    m.castShadow=false;
    group.add(m);
  }
}

function paving(b,i) {
  const [radius,north,south]=[[130,-130,128],[110,-110,86],[104,-105,86],[74,-88,86],[60,-72,86]][i];
  const holes=[[7,19,40,66]];
  if(i>=1&&i<=3)holes.push([-radius,radius,76.2,79.8]);
  if(i<4)holes.push([-4.5,4.5,54.9,59.1]);
  if(i===4)holes.push([-28,-12,-24,14],[12,28,-24,14],[-7,7,-7,7]);
  let tiles=[[-radius,radius,north,south]];
  for(const [l,r,n,s] of holes)tiles=tiles.flatMap(([a,c,d,e])=>{
    if(a>=r||c<=l||d>=s||e<=n)return [[a,c,d,e]];
    const left=Math.max(a,l),right=Math.min(c,r);
    return [[a,left,d,e],[right,c,d,e],[left,right,d,n],[left,right,s,e]].filter(([x,u,z,w])=>u>x&&w>z);
  });
  const col=new T.Color([0x79578a,0x654382,0x524174,0x59416c,0x47385f][i]);
  const stone=[],tints=[];
  for(const [a,c,d,e] of tiles){
    b.floor((a+c)/2,(d+e)/2,c-a,e-d);
    b.box((a+c)/2,-.18,(d+e)/2,c-a,.34,e-d,col.getHex());
    function point(x,z){
      const u=x===a||x===c?x:x+.7*Math.sin(3*x+z);
      const v=z===d||z===e?z:z+.49*Math.cos(3*z+x);
      return [u,0,v];
    }
    const nx=Math.ceil((c-a)/3.7),nz=Math.ceil((e-d)/2.8);
    for(let j=0;j<nx;j++)for(let k=0;k<nz;k++){
      const x=a+(c-a)*j/nx,z=d+(e-d)*k/nz;
      const right=j+1===nx?c:a+(c-a)*(j+1)/nx,south=k+1===nz?e:d+(e-d)*(k+1)/nz;
      const p=[point(x,z),point(x,south),point(right,south),point(right,z)];
      if((j+k)%2)p.push(p.shift());
      for(const tri of [[0,1,2],[0,2,3]]){
        const tint=col.clone().multiplyScalar(.98+.235*Math.sin(13*x+7*z+tri[1]*39));
        for(const n of tri){stone.push(...p[n]);tints.push(tint.r,tint.g,tint.b)}
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(stone,3));
  g.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  b.group.add(new T.Mesh(g,masonry));
  // Faceted stone well beneath each opening. It stays dark when deeper districts are culled.
  for(const [x,w,z,d] of [[13,12.5,53,26.5],[0,9.3,57,4.6]]){
    if(i===4)continue;
    for(const side of [-1,1]){
      b.box(x+side*w/2,-11,z,.13,16,d,0x26193e);
      b.box(x,-11,z+side*d/2,w,16,.15,0x201836);
      if(x===13){
        b.wall(x+side*w/2,z,.13,d,-19,16);
        // The peaked window surrounds project half a metre from the well wall.
        b.wall(x,z+side*(d/2-.23),w,.64,-19,16);
        for(const y of [-5.5,-11,-16.5]){
          const edge=z+side*(d/2-.16);
          b.box(x,y+.35,edge,w,.3,.2,0x634785);
          for(const j of [-3,0,3]){
            b.box(x+j,y+1.98,edge,2.1,2.6,.18,0x462e71);
            b.box(x+j,y+1.94,edge-side*.15,1.18,1.75,.12,b.lit(0xfea653));
            b.box(x+j,y+1.94,edge-side*.23,.08,1.78,.07,0x54365e);
            for(const sign of [-1,1])b.beam([x+j+sign*.94,y+2.6,edge-side*.25],[x+j,y+3.32,edge-side*.25],.09,0xca8a59);
          }
        }
      }
    }
    b.box(x,-22.42,z,w,.16,d,0x201736);
  }
  if(i>=1&&i<=3)b.wall(0,75,2*radius,1,0,1);
  if(i>0)for(const x of [-2.4,2.4]){
    const shaft=new T.Mesh(new T.CylinderGeometry(1.78,1.84,22,28,1,true),new T.ShaderMaterial({
      uniforms:{tone:{value:new T.Color(x<0?0x2698fc:0xff8024)}},
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
      vertexShader:`
        varying float rise;
        varying vec3 eyeRay;
        varying vec3 wallNormal;
        void main(){
          rise=uv.y*22.;
          eyeRay=-(modelViewMatrix*vec4(position,1.)).xyz;
          wallNormal=normalMatrix*normal;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying float rise;
        varying vec3 eyeRay;
        varying vec3 wallNormal;
        uniform vec3 tone;
        void main(){
          float chord=abs(dot(normalize(eyeRay),normalize(wallNormal)));
          float core=.154*chord+.036*pow(chord,5.);
          float rim=.029*smoothstep(.65,.94,1.-chord);
          float base=.128*(1.-smoothstep(.5,2.4,rise))*sqrt(chord);
          float mouth=1.-smoothstep(4.5,6.1,rise);
          float strength=mix(.013+.025*chord,core+rim+base,mouth);
          gl_FragColor=vec4(tone,strength);
        }`}));

    shaft.position.set(x,11,57);b.moving.add(shaft);
    const spark=new T.Group();b.moving.add(spark);
    for(let j=0;j<28;j++){
      const flare=new T.Mesh(unit,b.lit(x<0?0x84f9ff:0xffec93));
      flare.scale.set(.026,.11+.11*Math.cos(j),.026);
      flare.position.set(x+1.23*Math.sin(j*3),0,57+1.23*Math.cos(j*3));spark.add(flare);
    }
    b.animate(t=>spark.children.forEach((s,j)=>{
      s.position.y=(4004+(x<0?-1:1)*t*5+j*7.37)%22;
      s.visible=s.position.y>9||s.position.y<3.6;
    }));
  }
}
function haloMap() {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);
  for(const [f,a] of [[0,1],[.14,.6],[.4,.15],[1,0]])g.addColorStop(f,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);return new T.CanvasTexture(canvas);
}
export function buildWorld(scene,{painterly=false,maps,props=new Map()}={}) {
  const batches=painterly?painterlyBatches(maps):{stone:masonry,enamel};
  const marks=new Map(),areas={},people=[],enemies=[],notes=[],walls=[],cameraWalls=[],floors=[],lamps=[],halos=new Map(), glowMap=haloMap();
  function area(id,[ox,oy,oz],build,deck=id,combine=true){
    const group=new T.Group(),moving=new T.Group(),motion=[];
    group.name=id;group.add(moving);scene.add(group);
    const zone=areas[id]={id,deck,group,motion,visible:false};
    function mesh(g,x,y,z,c){const m=new T.Mesh(g,material(c));m.position.set(x,y,z);group.add(m);return m}
    function pos(x,z,y=0){return {zone,x:x+ox,y:y+oy,z:z+oz}}
    function box(x,y,z,w,h,d,c,yaw=0){const m=mesh(unit,x,y,z,c);m.scale.set(w,h,d);m.rotation.y=yaw;return m}
    function cyl(x,y,z,a,r,h,n,c){
      const key=[a,r,h,n].join();if(!cylinders.has(key))cylinders.set(key,new T.CylinderGeometry(a,r,h,n));
      return mesh(cylinders.get(key),x,y,z,c)
    }
    function glow(x,y,z,r,c){
      if(r>.135)lamps.push({...pos(x,z,y),r,c});
      const m=mesh(orb,x,y,z,material(c,true));m.scale.setScalar(r);
      if(!halos.has(c))halos.set(c,new T.SpriteMaterial({map:glowMap,color:c,opacity:.48,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
      const flare=new T.Sprite(halos.get(c));flare.scale.setScalar(8.9);m.add(flare);
      // A sprite stays separate from the opaque cell that holds its glass orb.
      const parent=new T.Group();parent.position.copy(m.position);m.position.setScalar(0);parent.add(m);group.add(parent);parent.attach(flare);
      return parent;
    }
    function cloneProp(name){
      const source=props.get(name);
      if(!source)return null;
      const model=source.clone(true);
      model.traverse(o=>{
        if(!o.isMesh)return;
        o.receiveShadow=true;
        for(const material of [o.material].flat())material.userData.keepPaint=true;
      });
      return model;
    }
    const b={group,moving,box,cyl,glow,cloneProp,painterly,mat:c=>material(c),lit:c=>material(c,true),animate:fn=>motion.push(fn),
      prop(name,x,y,z,yaw=0,scale=1){
        const model=cloneProp(name);
        if(!model)return null;
        model.position.set(x,y,z);model.rotation.y=yaw;model.scale.multiplyScalar(scale);
        group.add(model);
        return model;
      },
      beam(a,c,r,color,n=6){
        const p=new T.Vector3(...a),q=new T.Vector3(...c),m=cyl((a[0]+c[0])/2,(a[1]+c[1])/2,(a[2]+c[2])/2,r,r,p.distanceTo(q),n,color);
        m.quaternion.setFromUnitVectors(up,q.sub(p).normalize());return m;
      },
      rock(x,y,z,w,h,d,c,seed=1){const m=mesh(stone,x,y,z,c);m.scale.set(w,h,d);m.rotation.set(.16*Math.sin(seed),seed%6,.12*Math.cos(seed));return m},
      lamp(x,y,z,s=1){
        const m=glow(x,y,z,s*.28,0xffc35d);
        cyl(x,y+.28*s,z,.085*s,.204*s,.11*s,6,0xc17b41);
        cyl(x,y-.265*s,z,.182*s,.096*s,.09*s,6,0xbe7136);
        for(let j=0;j<3;j++){
          const a=j*2*Math.PI/3,dx=Math.sin(a)*s,dz=Math.cos(a)*s;
          for(const q of [1,-1])b.beam([x+.283*dx,y,z+.283*dz],
            [x+.161*dx,y+q*s*.236,z+.161*dz],.014*s,0x985132,4);
        }
        return m;
      },
      floor(x,z,w,d,y=0){floors.push({...pos(x,z,y),u:w/2,v:d/2})},
      ramp(x,z,x2,z2,w,y,end){
        const dx=x2-x,dz=z2-z,len=Math.hypot(dx,dz);
        floors.push({...pos(x,z,y),dx:dx/len,dz:dz/len,len,w:w/2,rise:end-y});
      },
      wall(x,z,w,d,y=0,h=5){walls.push({...pos(x,z,y),u:w/2,v:d/2,h})},
      cameraWall(x,z,w,d,y,h){cameraWalls.push({...pos(x,z,y),u:w/2,v:d/2,h})},
      note(x,z,title,body,y){notes.push({...pos(x,z,y),title,body})},
      mark(key,label,x,z,yaw=0,o={}){marks.set(key,{id:key,label,yaw,pitch:-.08,distance:3.25,shoulder:.49,...o,...pos(x,z,o.y)})},
      person(role,x,z,yaw=0,o={}){
        people.push({role,yaw,action:'idle',...o,...pos(x,z,o.y),way:0,path:o.path?.map(([a,c])=>[a+ox,c+oz])})
      },
      enemy(role,x,z,o={}){
        const hp=role==='dragon'?210:45;
        enemies.push({role,hp,maxHp:hp,action:'idle',phase:0,speed:0,yaw:Math.PI,...o,...pos(x,z,o.y),start:pos(x,z,o.y)})
      }
    };
    const out=build(b);
    if(combine)batch(group,moving,batches.stone,batches.enamel);
    group.position.set(ox,oy,oz);group.visible=false;
    return out;
  }
  const sky=area('sky',[0,0,0],buildSky,'sky',false);
  area('hull',[0,0,0],buildHull,'hull',false);
  const train=area('train',[0,0,0],buildSkyway);
  islands.forEach((o,j)=>area('island'+j,o,b=>buildIsland(b,j)));
  const builders=[buildCrown,buildHome,buildFarms,buildWorks,buildCollectors];
  decks.forEach((id,i)=>{
    const origin=[0,-22*i,0];
    for(const x of [-2.4,2.4])lamps.push({x,y:origin[1]+.94,z:59.78,r:.235,c:x<0?0x24eeff:0xffae33,deck:id});
    area(id,origin,b=>{paving(b,i);builders[i](b);if(i===1)b.mark('station','Skyway central station',0,72,Math.PI)});
    area('hub'+i,origin,b=>buildInterchange(b,i),id);
  });
  area('mansion',[-78,0,-53],buildMansion,'crown');
  area('square',[0,0,-162],buildSquare,'crown');
  area('departure',[0,0,-162],buildDeparture,'crown');
  area('invasion',[0,0,-162],b=>{buildInvasion(b);b.enemy('dragon',.8,-14,{yaw:-1.32})},'crown');
  const stops={home:[0,-22,73],farms:[0,-44,73],works:[0,-66,73]};
  islands.forEach(([x,y,z],i)=>{stops['island'+i]=[x,y,z+20]});
  marks.set('skyway',{id:'skyway',label:'Skyway breakout',frame:1,zone:areas.train});
  for(const id of ['kyra','greg'])delete marks.get(id).frame;
  const visible=Object.values(areas);
  function show(deck,p,story,ride,chute){
    const depth=-p.y/22, outside=ride?!ride.metro&&(Math.abs(p.x)>111||p.z>110):deck.startsWith('island');
    if(ride&&!outside)deck=decks[Math.max(1,Math.min(3,Math.round(depth)))];
    const active=new Set(['sky']);
    if(outside||deck==='crown')for(let j=0;j<3;j++)active.add('island'+j);
    if(outside)active.add('hull');
    if(outside||['home','farms','works','crown'].includes(deck)||ride)active.add('train');
    if(!outside||(!ride&&deck.startsWith('island')))active.add(deck);
    if(!outside&&deck==='crown'){active.add('square');active.add('mansion');active.add(story==='invasion'?'invasion':'departure')}
    if(!outside){
      for(let j=0;j<decks.length;j++)if(Math.abs(depth-j)<1.07||j===decks.indexOf(deck)) {
        active.add('hub'+j);
        if(chute||(p.z>37&&p.z<70&&p.x>6&&p.x<20&&Math.abs(depth-j)<.93))active.add(decks[j]);
      }
    }
    for(const a of visible)a.group.visible=a.visible=active.has(a.id);
  }
  function surface(x,z,y){
    let best=-Infinity;
    for(const f of floors){
      if(!f.zone.visible)continue;
      let h=f.y;
      const dx=x-f.x,dz=z-f.z;
      if(f.len){
        const t=dx*f.dx+dz*f.dz;
        if(t<-.08||t>f.len+.08||Math.abs(dx*f.dz-dz*f.dx)>f.w)continue;
        h+=f.rise*Math.min(1,Math.max(0,t/f.len));
      }else if(Math.abs(dx)>f.u+.002||Math.abs(dz)>f.v+.002)continue;
      if(h<=y+.375&&h>best)best=h;
    }
    return best
  }
  function move(a,dx,dz){
    for(const axis of ['x','z']){
      const delta=axis==='x'?dx:dz;if(!delta)continue;
      const x=a.x+(axis==='x'?delta:0),z=a.z+(axis==='z'?delta:0);
      const h=surface(x,z,a.y);
      if(!Number.isFinite(h)||h<a.y-10||h<a.y-3.5&&a.grounded!==false)continue;
      if(walls.some(w=>w.zone.visible&&a.y<w.y+w.h-.05&&a.y+1.57>w.y+.05&&
        Math.abs(x-w.x)<w.u+.29&&Math.abs(z-w.z)<w.v+.29&&
        Math.abs(a[axis]-w[axis])>=Math.abs(a[axis]+delta-w[axis])))continue;
      a[axis]+=delta;
      if(a.grounded===true&&h<a.y-.55){a.grounded=false;a.vy=0}
      else if(a.grounded!==false)a.y=h;
    }
  }
  function obstruction(a,b,pad=.03,forCamera=false){
    let nearest=1;
    const dx=b.x-a.x||1e-8,dz=b.z-a.z||1e-8,dy=b.y-a.y||1e-8;
    for(let i=0,n=walls.length+(forCamera?cameraWalls.length:0);i<n;i++){
      const w=i<walls.length?walls[i]:cameraWalls[i-walls.length];
      if(!w.zone.visible)continue;
      const x1=(w.x-w.u-pad-a.x)/dx,x2=(w.x+w.u+pad-a.x)/dx;
      const z1=(w.z-w.v-pad-a.z)/dz,z2=(w.z+w.v+pad-a.z)/dz;
      const y1=(w.y-pad-a.y)/dy,y2=(w.y+w.h+pad-a.y)/dy;
      const enter=Math.max(Math.min(x1,x2),Math.min(y1,y2),Math.min(z1,z2));
      if(enter>0&&enter<nearest&&enter<Math.min(Math.max(x1,x2),Math.max(y1,y2),Math.max(z1,z2)))nearest=enter;
    }
    return nearest
  }
  function animate(t,camera,weather,ride){
    for(const a of visible)if(a.visible)for(const fn of a.motion)fn(t);
    if(areas.train.visible)train.update(t,ride);
    sky(t,camera,weather);
  }
  return {marks,people,notes,enemies,areas,train,stops,lamps,show,animate,surface,move,obstruction,
    cameraObstruction:(a,b,pad)=>obstruction(a,b,pad,true),clear:(a,b)=>obstruction(a,b)===1};
}
