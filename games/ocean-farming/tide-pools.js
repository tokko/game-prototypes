import * as THREE from 'three';
import { Skin } from './wildlife-models.js';
import { ground, places } from './rules.js';
import { poolWork } from './crew.js';

const { smoothstep:smooth,lerp }=THREE.MathUtils;
const tau=Math.PI*2;
const { tidePools:pool }=places;
const V=THREE.Vector3;
const sides=[-1,1];
const nativeJoints={hip:'pelvis',rMid1:'middle_01_r',abdomenUpper:'spine_02',chestUpper:'spine_03',
  lHand:'hand_l',rHand:'hand_r',lFoot:'foot_l',rFoot:'foot_r',lShin:'calf_l',rShin:'calf_r',
  lThighTwist:'thigh_l',rThighTwist:'thigh_r',lForearmBend:'lowerarm_l',rForearmBend:'lowerarm_r'};
const getJoint=(character,name)=>character.getObjectByName(name)||character.getObjectByName(nativeJoints[name]||name);

// The beach slopes away from the pool. Seat individual shells and stones on the sand.
function bank() {
  const b=new Skin();
  const rock=[0x554942,0x93917c,0x5d6860,0x796350];
  for (let i=0;i<34;i++) {
    const a=i*2.39, r=1.39+.22*Math.sin(3*a)+.17*Math.cos(i*11);
    const x=pool.x+Math.cos(a)*r*1.24, z=pool.z+Math.sin(a)*r*.77;
    if (z>pool.z+.60 && x<pool.x+.9) continue;
    const h=ground(x,z), w=.12+.31*(.5+.5*Math.sin(i*72.4)), size=w*(.6+.28*Math.sin(i*2));
    b.oval(x,h,z,w,size,w*.77,(f,c,s,j,k)=>c>.62 ? 0xaba993 : c<.22 && h<.02 ? 0x424e37 : rock[(i+(k+j)%2)%4],null,10);
    for(let n=0;n<6;n++) {
      const px=x+.56*w*Math.cos(1.7*n), pz=z+.39*w*Math.sin(n*2.2);
      const y=h+size*.81;
      b.tube([[px,y-.032,pz,.019],[px+.008,y+.015,pz,.016],[px+.008,y+.026,pz,.010],[px+.006,y+.019,pz,.002]],
        (f,c,s,j)=>j===3 ? 0x583f30 : j===2 ? 0xf3dbb1 : 0xb9a484,6);
    }
    if(h<.08) for(let j=0;j<5;j++) {
      const X=x+w*.68, d=.29+.13*Math.cos(i+j*3), k=.08*Math.sin(i+j*1.7);
      b.tube([[X,h,z,.01],[X+k,h+d*.56,z+j*.025,.026,.008],[X+k*2,h+d*.82,z+.06+j*.031,.016,.005],
        [X+k*2.65,h+d*.91,z+.12+j*.027,.001]],(f)=>f>.6 ? 0x919347 : 0x495937,6);
    }
  }
  for(let i=0;i<125;i++) {
    const x=pool.x+1.6*Math.cos(21.3*i),z=pool.z+.88*Math.sin(8.753*i);
    const w=.013+.026*(1+Math.cos(i*78));
    b.oval(x,ground(x,z)+.006,z,w,w*.59,w*.74,i%4===0 ? 0xe7d2a4 : rock[i%4],null,6);
  }
  const geometry=b.finish(), p=geometry.attributes.position;
  const uv=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const relief=.009*Math.cos(21*x+13*y)*Math.sin(25*z+8*x);
    p.setY(i,y+relief);
    uv.push(x*.75+y*.23,z*.84-y*.67);
  }
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.computeVertexNormals();
  return geometry;
}

function razors() {
  const b=new Skin();
  for(const k of sides) {
    const rod=[];
    for (let j=0;j<=20;j++) {
      const t=j/20;
      rod.push([k*(.043+.031*t),t*.243,k*.022+.013*t*t,j===0 || j===20 ? .019 : .033,.021]);
    }
    b.tube(rod,(f,c,s,i)=>i>18 || Math.abs(s)>.86 ? 0xf5dfb9 : i%4===0 ? 0x875542 : c>0 ? 0xc4814c : 0xdcac7e,12);
    for (const n of sides) b.tube([[k*.073,.226,k*.022+.012+n*.009,.011],[k*.076,.271,k*.022+.012+n*.012,.009],
      [k*.076,.273,k*.022+.012+n*.012,.003]],(f,c,s,i)=>i===2 ? 0x5c3122 : 0xffcdaa);
  }
  return b.finish();
}

function valves(k) {
  const b=new Skin();
  for(let i=-1;i<=1;i++) {
    const x=i*.082,z=Math.sin(i*4.1)*.056;
    const blade=[];
    for (let j=0;j<=18;j++) {
      const t=j/18, r=.007+.062*Math.sin(Math.PI*t**1.5)**.59;
      blade.push([x*(.79+.63*t),.21*t,z+k*(.013+.011*t),r,.42*r]);
    }
    b.tube(blade,(f,c,s,i,j)=>i>16 ? 0x86b9ae : k*s<-.38 ? 0xffbf66 :
      (i===6 || i===12) ? 0x406571 : j%3===0 ? 0x334768 : 0x17263b,14);
  }
  return b.finish();
}

// One curved band per body segment. Each band carries a pair of articulated-looking
// bristles. The repeated segments follow a single arc, keeping the tail in the burrow.
function worm(root,material,large) {
  const shell=new Skin();
  shell.tube([[-.025,0,0,.048],[-.016,0,0,.061],[.008,0,0,.059],[.018,0,0,.054],[.023,0,0,.043]],
    (f,c,s,i,j)=>i===1 ? 0xf29351 : i===3 ? 0x57b8b2 : c>.38 ? (j%3 ? 0x2d756e : 0x9b7052) : 0x4c2633,14);
  for(const k of sides) {
    shell.tube([[0,.004,k*.041,.019],[-.004,.012,k*.071,.017],[-.026,.018,k*.092,.009],[-.035,-.003,k*.132,.001]],
      (f,c)=>f>.58 ? 0xf6c694 : c>.25 ? 0xc16142 : 0x682f2a,7);
    for(const j of sides) shell.tube([[0,.005,k*.065,.006],[-.024,j*.021,k*.108,.004],[-.039,j*.046,k*.145,.0003]],0xf8ce83,4);
  }
  const rings=new THREE.InstancedMesh(shell.finish(),material,30);
  rings.frustumCulled=false;
  root.add(rings);
  const head=new THREE.Group();
  root.add(head);
  const face=new Skin();
  face.oval(.015,0,0,.096,.073,.079,(f,c)=>f>.74 ? 0x5c1723 : c>.2 ? 0x933b32 : 0x3c292e,null,14);
  face.oval(.093,0,0,.019,.058,.063,0x290f1b);
  for(let n=0;n<5;n++) {
    const a=n*tau/5, y=Math.cos(a), z=Math.sin(a);
    face.tube([[.05,y*.049,z*.046,.009],[.117,y*.097,z*.093,.0065],[.21,y*.12,z*.13,.0045],
      [.23,y*.115,z*.145,.002]],(f,c,s,j)=>j>1 ? 0xfbd284 : 0xbb6849,6);
  }
  head.add(new THREE.Mesh(face.finish(),material));
  const jaws=[];
  for(const k of sides) {
    const j=new Skin();
    j.tube([[0,0,0,.026,.039],[.04,.024*k,0,.031,.034],[.093,k*.034,0,.022,.024],
      [.14,.017*k,0,.013,.012],[.173,-.023*k,0,.0007]],(f,c,s,i)=>i===0 ? 0x913931 : i<2 ? 0x542327 : i===4 ? 0xffebbc : 0xd58d58,10);
    for(let t=0;t<4;t++) j.tube([[.044+t*.021,k*.018,0,.009],[.062+t*.021,-.012*k,0,.001]],0xfce6b6,5);
    const jaw=new THREE.Mesh(j.finish(),material);
    jaw.position.set(.055,k*.033,0);
    head.add(jaw);jaws.push(jaw);
  }
  const matrix=new THREE.Matrix4(),point=new V(),scale=new V(),q=new THREE.Quaternion();
  const axis=new V(0,0,1);
  const size=large ? 1 : .47;
  head.scale.setScalar(size);
  return (origin,length,tilt,open,time)=>{
    head.visible=rings.visible=length>0;
    if (!head.visible) return;
    point.copy(origin);
    const n=Math.min(rings.instanceMatrix.count,Math.ceil(length/(.03*size)));
    rings.count=n;
    for(let i=0;i<n;i++) {
      const t=(i+.5)/n;
      const a=Math.PI*.5+tilt*t*t+.36*Math.sin(5.3*t+time*3)*Math.sin(t*Math.PI);
      q.setFromAxisAngle(axis,a);
      scale.setScalar(size*(.88+.11*t+.05*Math.sin(i*1.1-time*8)));
      rings.setMatrixAt(i,matrix.compose(point,q,scale));
      point.x+=Math.cos(a)*length/n;
      point.y+=Math.sin(a)*length/n;
      point.z+=.003*Math.cos(t*7+time*2);
    }
    rings.instanceMatrix.needsUpdate=true;
    head.position.copy(point);
    head.quaternion.copy(q);
    jaws[0].rotation.z=-open;
    jaws[1].rotation.z=open;
  };
}

function towel(scene,character) {
  const geo=new THREE.PlaneGeometry(.94,2.25,28,66);
  const pos=geo.attributes.position,colors=[],t=places.sunMat;
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i),z=pos.getY(i);
    pos.setXYZ(i,t.x+x,ground(t.x+x,t.z+z)+.022+.004*Math.cos(21*x+z*13),t.z+z);
    const hem=Math.abs(z)>.865 && Math.abs(z)<1.07;
    const c=new THREE.Color(hem ? 0xe9a960 : Math.abs(x)>.44 || Math.abs(z)>.83 || Math.abs(z)>.70 && Math.abs(z)<.74 ? 0xffedc4 : 0x167877);
    c.multiplyScalar(.94+.05*Math.sin(52*x+21*z)+.045*Math.sin(i*367)).toArray(colors,i*3);
  }
  const shade=new THREE.Float32BufferAttribute(colors,3);
  geo.setAttribute('color',shade);
  geo.computeVertexNormals();
  const mat=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.98}));
  mat.receiveShadow=true;
  scene.add(mat);
  const joints=[['hip',.205],['chestUpper',.2],['abdomenUpper',.175],['head',.141]];
  for(const k of sides) for(const [bone,r] of [['Hand',.078],['Foot',.083],['Shin',.088],['ThighTwist',.116],['ForearmBend',.072]]) {
    joints.push([(k===1?'l':'r')+bone,r]);
  }
  const points=joints.map(([name,r])=>({bone:getJoint(character,name),r,p:new V()}));
  let last=-Infinity;
  // A soft contact shadow from the low joints anchors her to the fabric
  // inside the sun's coarser shadow map. Update only during a visible break.
  return s=>{
    mat.visible=s.crew.hired;
    if (!mat.visible || Math.hypot(s.x-t.x,s.z-t.z)>14 || Math.abs(s.elapsed-last)<.08) return;
    if (!s.crew.rest && last===Infinity) return;
    last=s.crew.rest ? s.elapsed : Infinity;
    shade.array.set(colors);
    if (s.crew.rest) for (const {bone,r,p} of points) {
      bone.getWorldPosition(p);
      const strength=1-smooth(p.y-ground(p.x,p.z)-.02,r*.58,r*2.7);
      if (strength<=0) continue;
      for(let i=0;i<pos.count;i++) {
        const d=((pos.getX(i)-p.x)**2+(pos.getZ(i)-p.z)**2)/(r*r);
        if(d>3.5) continue;
        const light=1-.71*strength*Math.exp(-d);
        for(let j=0;j<3;j++) shade.array[3*i+j]*=light;
      }
    }
    shade.needsUpdate=true;
  };
}

export function shoreProps(scene,character) {
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.46,side:THREE.DoubleSide});
  const stone=new THREE.TextureLoader().load(new URL('./assets/reef-stone.webp',import.meta.url).href);
  stone.wrapS=stone.wrapT=THREE.RepeatWrapping;
  const rockMat=new THREE.MeshStandardMaterial({map:stone,vertexColors:true,roughness:.88});
  const rim=new THREE.Mesh(bank(),rockMat);
  rim.castShadow=rim.receiveShadow=true;
  const root=new THREE.Group(),pad=towel(scene,character);
  scene.add(root,rim);
  root.name='Tide pools';
  const razor=new THREE.Mesh(razors(),mat);
  const fan=new THREE.Group();
  for (const side of sides) fan.add(new THREE.Mesh(valves(side),mat));
  root.add(razor,fan);
  const sand=new Skin();
  for (let i=0;i<13;i++) {
    const a=tau*i/13;
    sand.oval(.106*Math.cos(a),.018,.081*Math.sin(a),.034,.024+.009*Math.sin(i),.031,
      i%2 ? 0xb29169 : 0xd7b678,null,6);
  }
  sand.oval(0,.01,0,.088,.015,.075,0x44332e);
  const burrow=new THREE.Mesh(sand.finish(),mat);
  const mouth=new V(pool.x+.748,0,pool.z-.04);
  mouth.y=ground(mouth.x,mouth.z)+.022;
  burrow.position.copy(mouth);
  root.add(burrow);
  const little=worm(root,mat,false), striker=worm(root,mat,true);
  const hand=getJoint(character,'rMid1');
  const bag=getJoint(character,'hip');
  const grip=new V(),pouch=new V(),hook=new V(),baitPoint=new V();
  const bait=new Skin();
  bait.tube([[-.074,0,0,.006],[-.046,0,0,.018],[.012,0,0,.028],[.055,.006,0,.024],[.068,.011,0,.003]],
    (f,c)=>c>.3 ? 0x798c8e : f>.61 ? 0xe96b46 : 0xf7cd97,9);
  const strip=new THREE.Mesh(bait.finish(),mat);
  const cord=new THREE.Mesh(new THREE.CylinderGeometry(.0025,.0025,1,6),
    new THREE.MeshStandardMaterial({color:0xffe6aa}));
  root.add(strip,cord);
  const dust=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),
    new THREE.MeshBasicMaterial({color:0xffdf9a,transparent:true,opacity:.67,depthWrite:false}),72);
  dust.frustumCulled=false;
  root.add(dust);
  const axis=new V(0,1,0),temp=new V(),m=new THREE.Matrix4();
  const splash=new THREE.Mesh(new THREE.RingGeometry(.955,1,64),
    new THREE.MeshBasicMaterial({color:0xc9f8ff,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
  const ring=splash.geometry.attributes.position;
  for(let i=0;i<ring.count;i++){
    const a=Math.atan2(ring.getY(i),ring.getX(i));
    const r=1+.07*Math.sin(a*6)+.026*Math.cos(a*11);
    ring.setXY(i,ring.getX(i)*r,ring.getY(i)*r);
  }
  splash.rotation.x=-Math.PI*.5;
  dust.renderOrder=splash.renderOrder=2;
  root.add(splash);
  const clamSpot=new V(pool.x-.025,0,pool.z+.075),musselSpot=new V(pool.x+.055,0,pool.z-.071);
  for (const p of [clamSpot,musselSpot]) p.y=ground(p.x,p.z);
  const beachHole=new V(pool.x+.16,0,pool.z+.11);
  beachHole.y=ground(beachHole.x,beachHole.z);
  return function update(s,work,diveSplash) {
    pad(s);
    rim.visible=s.dock.sales>0 && Math.hypot(s.x-pool.x,s.z-pool.z)<48;
    root.visible=work>=0 && work<poolWork.count || diveSplash>0 && diveSplash<1;
    if (!root.visible) return;
    const index=Math.floor(work),f=work-index;
    const at=i=>index===i;
    const dive=diveSplash>0 && diveSplash<1;
    const lift=smooth(f,.56,.675), stow=smooth(f,.82,.934);
    hand.getWorldPosition(grip);
    bag.localToWorld(pouch.set(-.104,-.055,-.132));
    hook.copy(grip).lerp(pouch,stow);
    burrow.visible=!dive;
    // Brine at the siphon holes, then a short lift. The mussel hinges stay
    // rooted while the valves open. Only her grip lifts them clear of the bed.
    razor.visible=at(0) && f<.93;
    if (razor.visible) {
      razor.position.copy(clamSpot);
      razor.position.y+=-.266+.207*smooth(f,.32,.52);
      hook.y-=.15;
      razor.position.lerp(hook,lift);
      razor.rotation.z=-.1+.63*lift;
      razor.scale.setScalar(1-.84*stow);
    }
    fan.visible=!dive && (index===0 || at(1) && f<.93);
    if(fan.visible) {
      fan.position.copy(musselSpot);
      fan.position.y-=.11;
      if (at(1)) {
        hook.y-=.11;
        fan.position.lerp(hook,lift);
      }
      fan.rotation.z=at(1) ? .56*lift : 0;
      fan.scale.setScalar(at(1) ? 1-.84*stow : 1);
      const gape=at(1) ? smooth(f,.24,.46)*(1-smooth(f,.54,.64)) : 0;
      fan.children.forEach((v,i)=>{v.rotation.x=(2*i-1)*gape*.29;});
    }
    const bite=at(3) ? smooth(f,.42,.49)*(1-smooth(f,.59,.78)) : 0;
    const rising=at(3) ? smooth(f,.31,.423) : 0;
    const lure=at(2) || at(3);
    const twitch=Math.sin(s.elapsed*6.4);
    strip.visible=lure && f>.14 && f<(at(2) ? .67 : .64);
    cord.visible=strip.visible && !(at(3) && f>.515);
    // Fish scrap on a short leader. The large worm takes it and retreats.
    const tip=at(2) ? beachHole : mouth;
    baitPoint.copy(tip);
    baitPoint.x+=at(2) ? -.06 : -.27-.25*bite;
    baitPoint.y+=.13+(at(2) ? .16*lift : .66*bite);
    baitPoint.z+=.028*twitch;
    baitPoint.lerp(grip,1-smooth(f,.15,.37));
    strip.position.copy(baitPoint);
    strip.rotation.z=.31*twitch;
    if (cord.visible) {
      cord.position.lerpVectors(baitPoint,grip,.5);
      temp.subVectors(baitPoint,grip);
      cord.scale.y=temp.length();
      cord.quaternion.setFromUnitVectors(axis,temp.normalize());
    }
    const pull=at(2) ? smooth(f,.33,.51)*(1-smooth(f,.77,.9)) : 0;
    little(beachHole,pull*(.15+.27*lift),.76,.18,s.elapsed);
    const warning=at(3) ? smooth(f,.04,.22)*(1-smooth(f,.7,.8)) : 0;
    striker(mouth,.013*warning+.112*rising*(1-smooth(f,.68,.81))+.74*bite,1.48*bite,
      .10+.74*rising*(1-smooth(f,.527,.563)),s.elapsed);
    const age=dive ? diveSplash : (f-(at(3) ? .402 : at(2) ? .36 : .27))*(at(3) ? 3.2 : 2.8);
    const origin=dive ? diveSplashPoint : at(0) ? clamSpot : at(1) ? musselSpot : tip;
    const sprinkle=(at(0) || at(1)) && f>.16 && f<.32;
    splash.visible=age>0 && age<1;
    dust.visible=splash.visible || sprinkle;
    if (!dust.visible) return;
    const reach=dive ? .78 : at(3) ? .36 : .16;
    splash.position.set(origin.x,.012,origin.z);
    if(dive) splash.position.z+=.48*smooth(age,0,.4);
    splash.scale.set(.05+age*reach*1.35,.05+age*reach*1.35+(dive ? .38*smooth(age,0,.5) : 0),1);
    splash.material.opacity=(dive ? .72 : .34)*(1-age);
    dust.material.opacity=dive ? .86 : .67;
    dust.material.color.set(dive ? 0xd5fbff : at(1) ? 0xb7d26c : at(0) ? 0xfff6dd : 0xffdf9a);
    dust.count=dive ? 72 : 30;
    for(let i=0;i<dust.count;i++) {
      const a=2.4*i,r=(.62+.37*Math.cos(i*13.3))*reach;
      // Trail the entry from fingertips to heels. Stagger the spray and
      // vary launch speed so the droplets fall back independently.
      const offset=dive ? .31*((i*17)%71)/70 : 0;
      const t=sprinkle ? ((f-.16)*9+i*.618)%1 : Math.max(0,age-offset);
      const d=(dive ? .023 : .011)*(1-t)*(.66+.38*Math.cos(i*21));
      m.makeScale(d,d*(dive ? 1.65 : 1),d);
      if (sprinkle) {
        temp.lerpVectors(grip,origin,t*t);
        m.setPosition(temp.x+t*.055*Math.cos(a),temp.y,temp.z+t*.05*Math.sin(a));
      } else {
        const height=dive ? (.97+.71*Math.sin(13*i))*t-2.27*t*t : r*3.2*t*(1-t);
        m.setPosition(origin.x+r*t*Math.cos(a),origin.y+.014+height,origin.z+offset*3.3+r*t*Math.sin(a));
      }
      dust.setMatrixAt(i,m);
    }
    dust.instanceMatrix.needsUpdate=true;
  };
}

export const diveSplashPoint=new V(-.25,0,-11.05);

