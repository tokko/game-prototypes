import * as THREE from 'three';
import { ground, places } from './rules.js';
import { dock } from './dock.js';
import { createBreamAppearance } from './props.js';

const { smoothstep:smooth, lerp }=THREE.MathUtils;
const V=THREE.Vector3, Q=THREE.Quaternion;
const tau=Math.PI*2;
const pulse=(t,a,b,c,d)=>smooth(t,a,b)*(1-smooth(t,c,d));
const at=bone=>bone.getWorldPosition(new V());

// Turn a bone about its pivot in scene space. Keep the rig's own roll and
// twist channels instead of assuming that its long axes align with XYZ.
function aim(bone,from,to,amount=1) {
  const parent=bone.parent.getWorldQuaternion(new Q());
  const delta=new Q().setFromUnitVectors(from.normalize(),to.normalize());
  const local=parent.clone().invert().multiply(delta).multiply(parent);
  bone.quaternion.slerp(local.multiply(bone.quaternion),amount);
}

function arm(character,side) {
  const joint=name=>character.getObjectByName(side+name);
  const shoulder=joint('ShldrBend'), elbow=joint('ForearmBend'), wrist=joint('Hand');
  const sign=side==='r' ? -1 : 1;
  const upper=at(shoulder).distanceTo(at(elbow)), lower=at(elbow).distanceTo(at(wrist));
  const fingers=joint('Mid1').position.clone();
  // Analytic two-link reach. Targets are in metres above the deck, in the
  // same local frame as the station. Drop the elbow away from the torso.
  return (weight,target,direction,grip=fingers)=>{
    const start=at(shoulder);
    const reach=at(wrist).lerp(character.localToWorld(target),weight).sub(start);
    const d=THREE.MathUtils.clamp(reach.length(),Math.abs(upper-lower)+.002,upper+lower-.001);
    const axis=reach.normalize();
    const along=(upper*upper-lower*lower+d*d)/(2*d);
    const pole=new V(sign*.68,-.93,-.62).transformDirection(character.matrixWorld);
    if (weight<1) pole.lerp(at(elbow).sub(start).normalize(),1-weight);
    pole.addScaledVector(axis,-pole.dot(axis)).setLength(Math.sqrt(Math.max(0,upper*upper-along*along)));
    const bend=pole.addScaledVector(axis,along);
    aim(shoulder,at(elbow).sub(start),bend);
    aim(elbow,at(wrist).sub(at(elbow)),axis.multiplyScalar(d).add(start).sub(at(elbow)));
    const facing=grip.clone().applyQuaternion(wrist.getWorldQuaternion(new Q()));
    aim(wrist,facing,direction.transformDirection(character.matrixWorld),weight);
  };
}

function group(parent,name) {
  const object=new THREE.Group();
  object.name=name;
  parent.add(object);
  return object;
}

function piece(parent,shape,finish,x,y,z) {
  const mesh=new THREE.Mesh(shape,finish);
  mesh.position.set(x,y,z);
  mesh.castShadow=mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}

// All stationary boards, trim and surface details share one draw per station.
function fittings(parent,parts) {
  const batch=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial(),parts.length);
  const part=new THREE.Object3D();
  parts.forEach(([color,x,y,z,w,h,d,angle=0],i)=>{
    part.position.set(x,y,z);
    part.scale.set(w,h,d);
    part.rotation.y=angle;
    part.updateMatrix();
    batch.setMatrixAt(i,part.matrix);
    batch.setColorAt(i,new THREE.Color(color));
  });
  batch.castShadow=batch.receiveShadow=true;
  parent.add(batch);
}

function sortingTable(set,sky) {
  const steel=0x9aafb3, edge=0x1e505d;
  const parts=[[steel,0,.881,.451,.695,.032,.36],[edge,0,.845,.451,.664,.046,.33],
    [0xd2eced,-.152,.908,.454,.333,.024,.31],[0xe2dac1,.154,.905,.455,.259,.02,.306],
    [edge,.15,.96,.611,.298,.128,.057],[0xe98139,.15,1.03,.611,.294,.012,.054],
    [steel,-.159,.933,.3,.332,.034,.013],[steel,-.159,.933,.602,.332,.034,.013],
    [steel,-.321,.933,.451,.014,.034,.302],[steel,-.001,.933,.451,.014,.034,.302]];
  for (const x of [-.297,.297]) for (const z of [.313,.591]) parts.push([steel,x,.421,z,.034,.842,.034]);
  for (let i=0;i<48;i++) {
    parts.push([i%2 ? 0xbadadf : 0xe7fbff,-.287+.039*(i%8),.916+.004*Math.cos(i),.33+.048*Math.floor(i/8),.031,.022,.035,i]);
  }
  fittings(set,parts);
  const catchTray=group(set,'Sort catch');
  const fish=group(catchTray,'Bream');
  const {shape,finish}=createBreamAppearance();
  finish.envMap=sky;
  piece(fish,shape,finish,0,0,0);
  const tail=new THREE.Shape();
  tail.moveTo(-.205,0);
  tail.lineTo(-.316,.074);
  tail.lineTo(-.28,0);
  tail.lineTo(-.316,-.064);
  tail.closePath();
  piece(fish,new THREE.ShapeGeometry(tail),new THREE.MeshStandardMaterial({color:0x577e81,side:THREE.DoubleSide}),0,0,0);
  piece(fish,new THREE.SphereGeometry(.012,10,6),new THREE.MeshStandardMaterial({color:0x131e22}),.217,.019,.035);
  fish.rotation.set(-Math.PI/2,1.32,0,'YXZ');
  fish.scale.setScalar(.52);
  const feed=group(catchTray,'Kelp ration');
  const blades=[];
  for(let i=0;i<8;i++) for(let j=0;j<8;j++) {
    blades.push([i%2 ? 0x7d8f39 : 0x586637,(i-3.5)*.013+.009*Math.sin(j),.011*Math.cos(i+j),.027*(j-3.5),.016,.016,.034,.09*Math.sin(i)]);
  }
  blades.push([0xbb9969,0,.03,0,.106,.007,.018]);
  fittings(feed,blades);
  const press=group(set,'Vacuum sealer');
  press.position.set(.15,.952,.603);
  fittings(press,[[steel,0,0,-.045,.275,.025,.112],[edge,0,-.015,-.09,.264,.018,.016]]);
  return (t,task,weight,{left,right,lean},cargo)=>{
    const pen=task==='pen';
    feed.visible=pen && cargo==='hungry';
    fish.visible=!feed.visible;
    fish.scale.setScalar(pen && cargo==='empty' ? .26 : .52);
    const pass=(t*3)%1;
    const carry=smooth(pass,.23,.57), lift=pulse(pass,.21,.34,.45,.6);
    const seal=pulse(pass,.65,.76,.83,.94);
    const reset=smooth(pass,.57,.79);
    const x=lerp(-.157,.13,carry), y=.958+.161*lift;
    catchTray.position.set(x,y,.44-.061*lift);
    catchTray.visible=!!weight && pass<.88;
    press.rotation.x=1.23*(pen ? 1 : 1-seal);
    if (!weight) return;
    lean(weight*(.39-.16*lift),weight*(.27*carry-.13),.35*weight);
    const retreat=pulse(pass,.57,.72,.84,1);
    right(weight,new V(lerp(x-.072,-.229,reset)-.043*retreat,y+.083+.065*retreat,.329-.063*retreat),new V(.45-.34*retreat,-.76,.78));
    left(weight,new V(lerp(x+.077,-.08,reset)+.046*retreat,y+.084+.066*retreat,.341-.062*retreat),new V(-.28+.17*retreat,-.77,.89));
  };
}

function office(set,sky) {
  const wood=new THREE.MeshStandardMaterial({color:0x8c5a37});
  new THREE.TextureLoader().load(new URL('./assets/prep-board-albedo.webp',import.meta.url).href,grain=>{
    grain.colorSpace=THREE.SRGBColorSpace;
    wood.map=grain;
    wood.color.set(0xdfb286);
    wood.needsUpdate=true;
  });
  piece(set,new THREE.BoxGeometry(1.26,.051,.568),wood,0,.883,.546);
  const edge=0x583d30, ink=0x31434c, paper=0xffefcd;
  const parts=[[edge,0,.767,.769,1.188,.192,.054],
    [0x225251,.04,.916,.51,.813,.017,.452],[ink,.028,.931,.486,.404,.013,.284],
    [paper,.028,.942,.486,.388,.013,.269],[0xa28b68,.028,.949,.486,.006,.003,.269]];
  for(const x of [-.546,.546]) for(const z of [.33,.74]) parts.push([edge,x,.408,z,.073,.92,.073]);
  for(let i=0;i<10;i++) for(const x of [-.066,.12]) {
    parts.push([0x9e947a,x-.025,.949,.388+.021*i,.081+.018*Math.sin(i),.001,.0035]);
    parts.push([ink,x+.049,.949,.388+.021*i,.031,.001,.0035]);
  }
  for(const x of [-.066,.12]) parts.push([ink,x,.949,.593,.137,.001,.007]);
  for(let i=0;i<4;i++) parts.push([i%2 ? paper : 0xa97749,-.434,.915+i*.012,.604,.22,.012,.33,-.12+i*.063]);
  fittings(set,parts);
  const jar=group(set,'Abyssal lot');
  const brass=new THREE.MeshStandardMaterial({color:0xac874a,metalness:.76,roughness:.34,envMap:sky});
  const glass=new THREE.MeshStandardMaterial({color:0x99e3dc,metalness:.11,roughness:.15,transparent:true,opacity:.32,envMap:sky});
  const glow=new THREE.MeshStandardMaterial({color:0x195781,emissive:0x0096b8});
  piece(jar,new THREE.CylinderGeometry(.053,.053,.155,24),glass,0,.084,0);
  for(const y of [.01,.165]) piece(jar,new THREE.CylinderGeometry(.055,.055,.018,24),brass,0,y,0);
  const specimen=group(jar,'Lantern jelly');
  piece(specimen,new THREE.SphereGeometry(.037,16,8,0,tau,0,1.77),glow,0,0,0);
  const filaments=new THREE.MeshStandardMaterial({color:0xc2ecf6,emissive:0x50c6dd});
  for(let i=0;i<4;i++) {
    const x=(i-1.5)*.014;
    const path=new THREE.CatmullRomCurve3([new V(x,0,0),new V(x-.01,-.026,.007),new V(x+.01,-.047,-.004),new V(x,-.069+.01*Math.sin(i),.003)]);
    piece(specimen,new THREE.TubeGeometry(path,10,.0021,5),filaments,0,0,0);
  }
  return (t,task,weight,{left,lean,head})=>{
    const show=task==='auction' ? weight*pulse(t,.27,.46,.74,.91) : 0;
    const glasses=weight*pulse(t,.055,.12,.17,.24);
    const read=weight*(1-glasses)*(1-show);
    const scan=Math.sin(t*tau*4);
    jar.position.set(.298-.105*show,.925+.346*show,.402+.015*show);
    specimen.position.y=.107+.007*Math.sin(t*tau*4);
    specimen.rotation.y=t*tau;
    if (!weight) return;
    lean(.365*read,.066*scan*read,.427*read);
    const temple=set.worldToLocal(head.localToWorld(new V(.067,.067,.067)));
    const wrist=new V(.14+.057*scan,1.046,.319+.035*scan);
    const fingers=new V(-.21,-.74,.81);
    if(task==='auction') {
      wrist.copy(jar.position).add(new V(.046,.117,-.096));
      fingers.set(-.04,-.32,1);
    }
    wrist.lerp(temple.add(new V(.066,-.123,.067)),glasses);
    wrist.x+=.315*glasses*(1-glasses);
    fingers.lerp(new V(-.066,.123,-.067).normalize(),glasses);
    left(weight,wrist,fingers);
  };
}

function workshop(set,sky,dy) {
  // A clamp straddles the unoccupied rear rail of the existing gear bench.
  const metal=new THREE.MeshStandardMaterial({color:0x98a39e,metalness:.73,roughness:.32,envMap:sky});
  const bronze=new THREE.MeshStandardMaterial({color:0xc98644,metalness:.72,roughness:.4,envMap:sky});
  const iron=0x233d44;
  fittings(set,[[iron,0,.929+dy,.515,.409,.059,.13],[iron,-.159,.866+dy,.44,.059,.17,.026],
    [0xc35327,-.043,.983+dy,.517,.223,.063,.109],[0xc35327,.131,.973+dy,.517,.066,.094,.124]]);
  piece(set,new THREE.CylinderGeometry(.064,.064,.272,16),metal,0,1.043+dy,.522).rotation.z=Math.PI/2;
  for(const x of [-.114,.088]) piece(set,new THREE.CylinderGeometry(.071,.071,.02,16),bronze,x,1.043+dy,.522).rotation.z=Math.PI/2;
  for(const x of [-.038,-.012,.014,.04]) piece(set,new THREE.TorusGeometry(.065,.004,6,16),metal,x,1.043+dy,.522).rotation.y=Math.PI/2;
  const nut=piece(set,new THREE.CylinderGeometry(.017,.017,.039,6),bronze,-.049,1.114+dy,.522);
  // Wrench jaw centre in rHand space. Orbit the wrist around the hex head.
  const grip=new V(-.17088,-.22362,.06004);
  return (t,task,weight,{left,right,lean})=>{
    if (!weight) return;
    const stroke=(t*(task==='kit' ? 7 : 10))%1;
    const turn=smooth(stroke,.06,.58), reset=smooth(stroke,.65,.98);
    // One face per stroke. Keep the nut fixed while the wrench lifts clear.
    const sign=task==='kit' ? 1 : -1;
    const angle=.081+tau/6*(sign>0 ? turn-reset : 1-turn+reset);
    const lift=.081*pulse(stroke,.56,.67,.91,1);
    nut.rotation.y=.081+sign*turn*tau/6;
    const direction=new V(Math.sin(angle),-.35,Math.cos(angle)).normalize();
    const wrist=nut.position.clone().addScaledVector(direction,-grip.length());
    wrist.y+=lift;
    lean(weight*(.192+.065*turn-.065*reset),-.079*weight,.32*weight);
    right(weight,wrist,direction,grip);
    left(weight,new V(.155,1.183+dy,.405),new V(-.34,-.67,1));
  };
}

export function createStationShift(id,character,body,sky,mixer,moves) {
  const set=group(body,id+' station');
  set.position.y=-.998;
  const rig=name=>character.getObjectByName(name);
  const lower=rig('abdomenLower'), chest=rig('chestLower'), head=rig('head');
  const hands={
    head, left:arm(character,'l'), right:arm(character,'r'),
    lean(angle,yaw,look) {
      lower.rotateX(.68*angle);
      chest.rotateX(.32*angle);
      chest.rotateY(yaw);
      head.rotateX(look);
    },
  };
  let update;
  if (id==='maren') {
    body.position.set(.47,dock.deckY+.998,-5.10);
    body.rotation.y=Math.PI;
    update=sortingTable(set,sky);
  } else if (id==='claire') {
    body.position.set(-1.5,ground(-1.5,8.67)+.998,8.67);
    body.rotation.y=Math.PI;
    update=office(set,sky);
  } else {
    const {x,z}=places.fins;
    body.rotation.y=-.30;
    body.position.set(x-.84*Math.sin(-.30),0,z-.84*Math.cos(-.30));
    const sand=ground(body.position.x,body.position.z);
    body.position.y=sand+.998;
    update=workshop(set,sky,ground(x,z)-sand);
  }
  moves.get('Idle').play();
  // Restore the unmodified idle before the next mixer sample, including
  // frames on which a constant track writes no new value.
  const overlay=[lower,chest,head,...['l','r'].flatMap(side=>['ShldrBend','ForearmBend','Hand'].map(part=>rig(side+part)))];
  const base=overlay.map(bone=>bone.quaternion.clone());
  return (progress,dt,s,task)=>{
    overlay.forEach((bone,i)=>bone.quaternion.copy(base[i]));
    mixer.update(dt);
    overlay.forEach((bone,i)=>base[i].copy(bone.quaternion));
    const t=progress ?? 0;
    update(t,task,pulse(t,0,.05,.95,1),hands,s.crew?.team?.[id]?.cargo);
  };
}
