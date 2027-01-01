import * as THREE from 'three';
import { ground } from './rules.js';
import { createBreamAppearance } from './props.js';
import { handTrack } from './fillet-motion.js';
import { species } from './wildlife-models.js';

const V=THREE.Vector3, Q=THREE.Quaternion;
const {smoothstep:ease,lerp}=THREE.MathUtils;
const tau=Math.PI*2;

// All recipe coordinates are relative to the cook's feet. Keep the captured
// idle below the waist and solve both elbows around the worktop contacts.
function cookPose(character,station) {
  const bone=name=>character.getObjectByName(name);
  const position=node=>station.worldToLocal(node.getWorldPosition(new V()));
  const pose=[];
  character.traverse(node=>{ if (node.isBone) pose.push([node,node.quaternion.clone()]); });
  function turn(node,delta) {
    const parent=station.getWorldQuaternion(new Q()).invert().multiply(node.parent.getWorldQuaternion(new Q()));
    node.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent));
  }
  function point(joint,end,goal) {
    const p=position(joint);
    turn(joint,new Q().setFromUnitVectors(position(end).sub(p).normalize(),goal.clone().sub(p).normalize()));
  }
  function hand(side,target,grip,weight) {
    const sign=side==='r' ? -1 : 1;
    const arm=bone(side+'ShldrBend'), elbow=bone(side+'ForearmBend'), wrist=bone(side+'Hand');
    const start=position(arm), joint=position(elbow), end=position(wrist);
    const a=joint.distanceTo(start), b=joint.distanceTo(end);
    const goal=end.lerp(target,weight), axis=goal.clone().sub(start);
    const d=Math.min(a+b-.001,axis.length());
    axis.normalize();
    const along=(a*a-b*b+d*d)/(2*d);
    const pole=new V(sign*.72,-.82,-1).projectOnPlane(axis).normalize();
    const bend=start.clone().addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
    point(arm,elbow,bend);
    point(elbow,wrist,goal);
    const fingers=position(bone(side+'Mid1')).sub(position(wrist)).normalize();
    const across=position(bone(side+'Index1')).sub(position(bone(side+'Pinky1'))).projectOnPlane(fingers).normalize();
    const basis=(x,y)=>new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,new V().crossVectors(x,y)));
    const direction=new V(-sign*.12,-.33,1).normalize();
    const thumb=new V(-sign,0,0).projectOnPlane(direction).normalize();
    const delta=basis(direction,thumb).multiply(basis(fingers,across).invert());
    turn(wrist,new Q().slerp(delta,weight));
    for (const finger of ['Index','Mid','Ring','Pinky']) {
      for (let i=1;i<=3;i++) {
        const angle=(i===1 ? .75 : i===2 ? 1.15 : .55)*grip*weight;
        turn(bone(side+finger+i),new Q().setFromAxisAngle(new V(1,0,0),angle));
      }
    }
  }
  return {
    restore() { for (const [node,rotation] of pose) node.quaternion.copy(rotation); },
    apply(lean,twist,look,right,left,weight,grip) {
      for (const [node,rotation] of pose) rotation.copy(node.quaternion);
      if (!weight) return;
      for (const [name,factor] of [['abdomenLower',.48],['abdomenUpper',.31],['chestLower',.21]]) {
        turn(bone(name),new Q().setFromEuler(new THREE.Euler(lean*factor,twist*factor,0,'YXZ')));
      }
      turn(bone('neckLower'),new Q().setFromEuler(new THREE.Euler(look,twist*.45,0)));
      hand('r',right,grip[0],weight);
      hand('l',left,grip[1],weight);
    },
  };
}

export function createChefShift(character,body,sky,mixer,moves,scene) {
  const station=new THREE.Group();
  station.position.y=-.998;
  body.add(station);
  body.position.set(2.3,ground(2.3,7.85)+.998,7.85);
  body.rotation.y=Math.PI+.23;
  const pose=cookPose(character,station);
  moves.get('Idle').play();
  const face=[];
  character.traverse(node=>{ if (node.morphTargetDictionary?.Smile!==undefined) face.push(node); });
  const mat=(color,opts)=>new THREE.MeshStandardMaterial({color,...opts});
  const metal=mat(0xc0c8cc,{metalness:.71,roughness:.28,envMap:sky});
  const ink=mat(0x173336), wood=mat(0x8b5132), flesh=mat(0xff9f74), shell=mat(0xb9431b);
  const white=mat(0xeeeece,{roughness:.27}), roe=mat(0x18202d,{roughness:.15});
  const cap=mat(0x84f2cc,{emissive:0x168f70});
  const flame=mat(0xff8a15,{emissive:0xff5403}), roast=mat(0xa04d1b,{roughness:.29});
  function group(parent,x=0,y=0,z=0) {
    const g=new THREE.Group();
    parent.add(g);
    g.position.set(x,y,z);
    return g;
  }
  function mesh(parent,geometry,finish,x,y,z) {
    const m=new THREE.Mesh(geometry,finish);
    parent.add(m);
    m.position.set(x,y,z);
    m.castShadow=true;
    m.receiveShadow=true;
    return m;
  }
  const sphere=new THREE.SphereGeometry(1,14,9), cube=new THREE.BoxGeometry();
  const box=(parent,finish,x,y,z,w,h,d)=>mesh(parent,cube,finish,x,y,z).scale.set(w,h,d);
  function oval(parent,finish,x,y,z,w,h,d) {
    const m=mesh(parent,sphere,finish,x,y,z);
    m.scale.set(w,h,d);
    return m;
  }
  const cylinder=(parent,finish,x,y,z,r,h)=>mesh(parent,new THREE.CylinderGeometry(r,r,h,32),finish,x,y,z);
  function ring(parent,finish,x,y,z,r,width) {
    const m=mesh(parent,new THREE.TorusGeometry(r,width,6,36),finish,x,y,z);
    m.rotation.x=Math.PI/2;
    return m;
  }
  const board=mat(0x935432);
  new THREE.TextureLoader().load(new URL('./assets/prep-board-albedo.webp',import.meta.url).href,map=>{
    map.colorSpace=THREE.SRGBColorSpace;
    board.color.set(0xffe6c6);
    board.map=map;
    board.needsUpdate=true;
  });
  for (const x of [-.61,.61]) for (const z of [.29,.74]) box(station,ink,x,.39,z,.057,.86,.057);
  box(station,wood,0,.26,.51,1.3,.037,.5);
  for (let i=0;i<5;i++) cylinder(station,white,-.32,.293+.022*i,.514,.166,.019);
  box(station,ink,.287,.355,.51,.432,.152,.314);
  box(station,metal,.287,.43,.51,.443,.022,.325);
  box(station,ink,0,.81,.51,1.4,.092,.58);
  box(station,metal,0,.858,.51,1.43,.017,.61);
  box(station,board,-.29,.89,.49,.73,.05,.48);
  for (const x of [-.56,-.44,-.32]) {
    cylinder(station,white,x,.976,.67,.041,.12);
    cylinder(station,wood,x,1.042,.67,.044,.014);
  }
  const fillet=group(station,-.25,.95,.433);
  const {shape,finish}=createBreamAppearance();
  const fish=mesh(fillet,shape,finish,0,0,0);
  fish.rotation.x=Math.PI/2;
  for (const s of [-1,1]) oval(fillet,ink,-.248,0,s*.029,.065,.006,.02).rotation.y=-s*.48;
  oval(fillet,roe,.215,.031,.019,.011,.005,.011);
  const portion=oval(fillet,flesh,0,.04,0,.15,.014,.049);
  const knife=group(station);
  box(knife,ink,0,0,0,.126,.026,.027);
  box(knife,metal,.149,-.009,0,.177,.037,.006);
  oval(knife,metal,.227,-.006,0,.04,.016,.003);
  const burner=group(station,.32,.875,.504);
  cylinder(burner,ink,0,.019,0,.194,.046);
  const tongue=new THREE.ConeGeometry(.029,1,7);
  const fires=Array.from({length:12},(_,i)=>mesh(burner,tongue,flame,.122*Math.cos(i*tau/12),.063,.122*Math.sin(i*tau/12)));
  ring(burner,ink,0,.079,0,.148,.012);
  for (const x of [-.16,.16]) box(burner,ink,x,.055,0,.026,.057,.118);
  const pot=group(burner,0,.083,0);
  const kettle=mesh(pot,new THREE.CylinderGeometry(.177,.155,.235,36,1,true),metal,0,.118,0);
  const inner=kettle.clone();
  inner.material=mat(0x657077,{side:THREE.BackSide});
  pot.add(inner);
  ring(pot,metal,0,.234,0,.177,.008);
  for (const side of [-1,1]) ring(pot,ink,side*.183,.183,0,.05,.011);
  cylinder(pot,mat(0x987552,{roughness:.17}),0,.19,0,.169,.012);
  const vapor=mat(0xe4f6fd,{transparent:true,opacity:.11,depthWrite:false});
  const steam=Array.from({length:7},()=>oval(pot,vapor,0,0,0,.04,.05,.04));
  const bubbles=Array.from({length:11},(_,i)=>oval(pot,white,.13*Math.sin(i*12),.194,.086*Math.cos(i*9),.012,.004,.012));
  const spoon=group(station);
  cylinder(spoon,metal,0,0,0,.007,.326);
  oval(spoon,metal,0,-.157,0,.041,.016,.034);
  const catchTray=group(station);
  const lobster=mesh(catchTray,species.lobster(),mat(0xffffff,{vertexColors:true}),0,-.021,0);
  lobster.scale.setScalar(.212);
  const crab=group(catchTray);
  oval(crab,shell,0,0,0,.078,.035,.057);
  const claws=[];
  for (const side of [-1,1]) {
    for (let i=0;i<4;i++) oval(crab,shell,.073*side,-.013,-.044+i*.023,.048,.006,.006).rotation.z=-side*.49;
    const claw=group(crab,side*.071,0,.036);
    oval(claw,shell,side*.016,.001,.022,.021,.022,.036);
    for (const dx of [-1,1]) oval(claw,shell,side*.016+dx*.012,.006,.054,.009,.012,.022).rotation.y=-dx*.23;
    claws.push(claw);
    oval(crab,roe,side*.026,.021,.045,.009,.009,.009);
  }
  const rotisserie=group(burner,0,.168,0);
  rotisserie.rotation.y=.94;
  const spit=group(rotisserie);
  cylinder(spit,metal,0,0,0,.007,.478).rotation.z=Math.PI/2;
  for (const side of [-1,1]) {
    box(rotisserie,ink,side*.202,-.064,0,.019,.136,.021);
    oval(spit,roast,side*.071,.011,.046,.039,.025,.024);
    oval(spit,roast,side*.071,.011,-.046,.039,.025,.024);
  }
  oval(spit,roast,0,0,0,.123,.062,.055);
  oval(spit,roast,-.124,.001,0,.05,.042,.041);
  oval(spit,wood,-.167,0,0,.012,.014,.017);
  box(spit,metal,.235,.024,0,.012,.056,.011);
  box(spit,wood,.266,.048,0,.081,.027,.027);
  const brush=group(station);
  box(brush,wood,0,0,0,.224,.015,.022);
  box(brush,metal,.106,0,0,.037,.02,.034);
  box(brush,roast,.143,0,0,.047,.021,.032);
  const platter=group(station,-.207,.929,.428);
  cylinder(platter,white,0,0,0,.182,.018);
  ring(platter,white,0,.013,0,.176,.009);
  const garnish=[];
  for (let i=0;i<4;i++) {
    const a=i*tau/4+.48;
    const bite=group(platter,.087*Math.cos(a),.024,.087*Math.sin(a));
    oval(bite,flesh,0,0,0,.047,.018,.032).rotation.y=-a;
    for (let j=0;j<5;j++) oval(bite,roe,.015*Math.cos(j),.02,.011*Math.sin(j),.007,.007,.007);
    const mushroom=group(station);
    cylinder(mushroom,white,0,-.013,0,.006,.026);
    oval(mushroom,cap,0,0,0,.023,.013,.023);
    garnish.push({mushroom,at:bite.position.clone().add(platter.position).add(new V(0,.038,0))});
  }
  const tweezers=group(station);
  for (const side of [-1,1]) box(tweezers,metal,side*.008,0,0,.004,.133,.008);

  return (progress,dt,s,task)=>{
    pose.restore();
    mixer.update(dt);
    const p=progress ?? 0, t=p*24;
    const working=progress!==null, cutting=working && task==='bream', boiling=working && (task==='crab' || task==='lobster');
    const turning=working && task==='roast', serving=working && task==='platter';
    const weight=ease(t,0,1.4)*(1-ease(t,22.4,24));
    let lean=.37, twist=-.17, look=.36, smile=.55;
    const right=new V(-.26,.981,.303),left=new V(.1,1.048,.285);
    const grip=[0,0];
    fillet.visible=cutting;
    knife.visible=cutting && weight>.92;
    catchTray.visible=boiling;
    lobster.visible=task==='lobster';
    crab.visible=!lobster.visible;
    spoon.visible=boiling && t>14 && weight>.92;
    rotisserie.visible=turning;
    pot.visible=!turning;
    brush.visible=turning && weight>.92;
    platter.visible=serving;
    tweezers.visible=serving && weight>.92;
    for (const {mushroom} of garnish) mushroom.visible=serving;
    for (const [i,m] of fires.entries()) {
      m.visible=turning || boiling;
      m.scale.y=(turning ? .071 : .043)+.016*Math.sin(i+t*12);
      m.position.y=.041+m.scale.y*.5;
      m.rotation.z=.19*Math.cos(t*9+i);
    }
    for (const [i,m] of bubbles.entries()) {
      m.visible=boiling;
      const splash=Math.max(0,1-Math.abs(t-11.21)*5);
      m.position.y=.193+.004*Math.sin(i+t*15)+.116*splash*Math.abs(Math.sin(i*7));
    }
    for (const [i,m] of steam.entries()) {
      const u=(t*.78+i*.143)%1;
      m.visible=boiling;
      m.position.set(.103*Math.cos(i*9)+.052*u,.21+.37*u,.09*Math.sin(i*9)+u*.106);
      m.scale.setScalar(.078*Math.sin(u*Math.PI));
    }
    if (cutting) {
      // Four passes of the same captured stroke used by the player's knife.
      const cycle=(Math.max(0,t-1.4)/5.25)%1;
      const frame=Math.min(1,cycle/.83)*(handTrack.length-1);
      const n=Math.min(handTrack.length-2,Math.floor(frame));
      const sample=k=>lerp(handTrack[n][k],handTrack[n+1][k],frame-n);
      const back=ease(cycle,.83,1);
      const reach=lerp(sample(0),handTrack[0][0],back), stroke=lerp(sample(1),handTrack[0][1],back);
      const rise=sample(2)*(1-back)+.58*Math.sin(Math.PI*back);
      lean=.71+.057*stroke-.16*rise;
      twist=-.31+.21*reach;
      look=.47;
      grip[0]=1;
      knife.position.set(-.462+.19*reach+.013*stroke,1.012+.085*rise,.447+.019*stroke);
      knife.rotation.set(.16,-.16,.005-.18*rise);
      right.copy(knife.position).add(new V(-.016,.045,-.069));
      left.set(-.054,1.042,.337);
      portion.scale.x=.15*ease(t,1.5,20);
      portion.position.set(.121-portion.scale.x,.041-.056*ease(t,20,22),.129*ease(t,20,22));
    } else if (boiling) {
      // Lift over the near lip, release well above the pot and withdraw.
      const lift=ease(t,4,8), carry=ease(t,6,10), withdraw=ease(t,11,13.4);
      const fall=Math.max(0,t-10.8);
      const h=1.003+.603*lift;
      const x=-.044+.364*carry, z=.405+.099*carry;
      catchTray.position.set(x,h-.046-4.905*fall*fall,z);
      catchTray.visible=catchTray.position.y>1.101 || !fall;
      lobster.rotation.set(.16*Math.sin(t*7),-.48,-.22*lift-.43*ease(fall,0,.26));
      for (const [i,claw] of claws.entries()) claw.rotation.x=.45*Math.sin(t*7+i);
      lean=.397-.168*lift+.134*withdraw;
      twist=-.04+.42*carry;
      look=.43-.62*carry+.62*withdraw;
      smile=.56+.44*ease(t,6,10)*(1-ease(t,13,16));
      left.set(x+.013,h+.043,z-.069).lerp(new V(.48,1.34,.213),withdraw);
      spoon.position.set(.298+.07*Math.cos(t*2.7),1.291+.018*Math.sin(t*4),.46+.064*Math.sin(t*2.7));
      spoon.rotation.x=-.44;
      left.lerp(spoon.position.clone().add(new V(.014,.146,-.113)),ease(t,12.7,14));
      left.y+=.093*Math.sin(Math.PI*ease(t,12.7,14));
      grip[1]=Math.max(.92*ease(t,13.4,14),.67*ease(t,2.4,4)*(1-ease(t,10.55,10.83)));
    } else if (turning) {
      lean=.56;
      twist=.48;
      const a=t*.98, dip=Math.sin(t*3);
      spit.rotation.x=a;
      left.set(.266,.048,0).applyQuaternion(spit.quaternion).applyQuaternion(rotisserie.quaternion)
        .add(new V(.337,1.089,.433));
      brush.position.set(.14+.046*Math.sin(t),1.184+.021*dip,.50);
      brush.rotation.z=-.49-.12*dip;
      right.copy(brush.position).add(new V(-.035,.059,-.07));
      grip[0]=grip[1]=1;
    } else if (serving) {
      lean=.58;
      twist=-.28;
      const step=Math.min(3,Math.floor(Math.max(0,t-1.4)/5.25));
      const f=THREE.MathUtils.clamp((t-1.4)/5.25-step,0,1);
      for (const [i,{at,mushroom}] of garnish.entries()) {
        const u=i<step ? 1 : i>step ? 0 : ease(f,.15,.71);
        mushroom.position.set(-.474,.941,.35+i*.047).lerp(at,u);
        mushroom.position.y+=.12*Math.sin(Math.PI*u);
        if (i===step) {
          const back=ease(f,.72,1);
          tweezers.position.copy(mushroom.position);
          if (step<3) tweezers.position.lerp(new V(-.474,.941,.35+(i+1)*.047),back);
          tweezers.position.y+=.074+(step<3 ? .094*Math.sin(back*Math.PI) : .084*back);
        }
      }
      tweezers.rotation.x=.32;
      right.copy(tweezers.position).add(new V(-.027,.058,-.079));
      left.set(.004,1.029,.319);
      grip[0]=.78;
    }
    for (const node of face) node.morphTargetInfluences[node.morphTargetDictionary.Smile]=.54+(smile-.54)*weight;
    pose.apply(lean*weight,twist*weight,look*weight,right,left,weight,grip);
  };
}
