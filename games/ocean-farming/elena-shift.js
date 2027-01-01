import * as THREE from 'three';
import { shiftGear } from './diver.js';
import { dock } from './dock.js';
import { Skin, species } from './wildlife-models.js';

const V=THREE.Vector3;
const { smoothstep:smooth, lerp }=THREE.MathUtils;
const seat=new V(dock.width/2-.10,dock.deckY+.196,-7.28);
const faceOut=Math.PI/2;
const channel=points=>new THREE.CatmullRomCurve3(points.map(p=>new V(...p)));
// The central slot is clear of the two coral banks. Approach the east wall
// from below its overhang, then swing west before the ascent.
const descent=channel([
  [2.28,-.85,-8.22],[1.87,-1.23,-9.6],[1.15,-1.78,-12.3],[1.24,-3,-14.5],
  [.40,-4.25,-15.6],[.26,-5.75,-16.9],[.36,-9.7,-18.48],[.67,-11.8,-18.93],[1.15,-12,-18.93],
]);
const ascent=channel([
  [1.15,-12,-18.93],[.65,-12,-19.05],[-.65,-11.49,-19],[-1.28,-8.51,-18.23],
  [-.73,-5.99,-17.2],[.52,-3.42,-14.42],[1.31,-1.54,-11.45],[1.60,-.60,-8.45],[1.48,-.48,-7.28],
]);

function part(parent,shape,material,x,y,z) {
  const mesh=new THREE.Mesh(shape,material);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}

// Reveal the fitted insert from the bottom up as the right hand rises.
// Use rest height so the opening follows the seams even when she leans.
function zipper(character) {
  const slider={value:0}, panels=[];
  character.traverse(node=>{
    if (!node.isMesh) return;
    const name=node.parent.name.startsWith('Zip') ? node.parent.name : node.name;
    if (!name.startsWith('ZipClosed') && !name.startsWith('ZipOpen')) return;
    const closed=name.startsWith('ZipClosed');
    panels.push({node,closed});
    const source=node.material,mat=node.material=source.clone();
    mat.onBeforeRender=()=>{
      mat.envMapIntensity=source.envMapIntensity;
      mat.emissiveIntensity=source.emissiveIntensity;
    };
    mat.customProgramCacheKey=()=>closed ? 'insert' : 'opening';
    mat.onBeforeCompile=shader=>{
      shader.uniforms.slider=slider;
      shader.vertexShader='varying float zipY;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nzipY=position.y;');
      shader.fragmentShader='varying float zipY; uniform float slider;\n'+shader.fragmentShader
        .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(zipY'+
          (closed ? '>' : '<=')+'slider) discard;');
    };
  });
  return t=>{
    const pull=smooth(Math.min(t,48-t),.67,1.5);
    slider.value=lerp(1.175,1.493,pull);
    for (const {node,closed} of panels) node.visible=closed ? pull>0 : pull<1;
  };
}

function kit(character,sky) {
  const zip=zipper(character);
  const gear=shiftGear(character,sky);
  gear.pickup.visible=false;
  gear.bag.visible=false;
  for (const items of Object.values(gear.crops)) for (const item of items) item.visible=false;
  const rubber=new THREE.MeshStandardMaterial({color:0x172327,roughness:.72});
  const metal=new THREE.MeshStandardMaterial({color:0xaebabb,metalness:.63,roughness:.37,envMap:sky});
  const trim=new THREE.MeshStandardMaterial({color:0xed6627,roughness:.51});
  const glow=new THREE.MeshBasicMaterial({color:0xc2ffff});
  const mount=(group,bone)=>{
    character.add(group);
    character.getObjectByName(bone).attach(group);
  };
  const tube=(group,points,radius,mat)=>part(group,new THREE.TubeGeometry(channel(points),18,radius,7),mat,0,0,0);
  const tank=new THREE.Group(),face=new THREE.Group();
  // All fittings are authored in the existing Amber bind space.
  part(tank,new THREE.CapsuleGeometry(.088,.388,6,16),metal,0,1.219,-.224);
  for (const y of [1.071,1.362]) {
    part(tank,new THREE.CylinderGeometry(.092,.092,.049,16),rubber,0,y,-.224);
    part(tank,new THREE.CylinderGeometry(.093,.093,.009,16),trim,0,y,-.224);
  }
  part(tank,new THREE.CylinderGeometry(.023,.026,.057,12),metal,0,1.507,-.224);
  part(tank,new THREE.CylinderGeometry(.022,.022,.088,12),rubber,0,1.526,-.224).rotation.z=faceOut;
  part(tank,new THREE.BoxGeometry(.24,.38,.064),rubber,0,1.237,-.124);
  const fins=[];
  for (const side of [-1,1]) {
    tube(tank,[[.079*side,1.39,-.15],[.104*side,1.473,-.088],[.101*side,1.47,.018],
      [.125*side,1.391,.106],[.155*side,1.27,.1],[.134*side,1.17,.003],[.094*side,1.139,-.132]],.023,rubber);
    const fin=new THREE.Group();
    const blade=new THREE.Shape();
    blade.moveTo(-.055,0);
    blade.lineTo(-.098,.39);
    blade.quadraticCurveTo(0,.35,.098,.39);
    blade.lineTo(.055,0);
    blade.closePath();
    const sole=part(fin,new THREE.ExtrudeGeometry(blade,{depth:.006,bevelEnabled:false}),rubber,side*.237,.012,.075);
    sole.rotation.set(faceOut,0,-.17*side);
    for (const rail of [-1,1]) tube(fin,[[.224*side+rail*.052,.02,.025],
      [.252*side+rail*.061,.025,.165],[.304*side+rail*.094,.017,.452]],.008,trim);
    part(fin,new THREE.SphereGeometry(1,16,8),rubber,side*.241,.038,.1).scale.set(.063,.036,.089);
    mount(fin,side<0?'rFoot':'lFoot');
    fins.push(fin);
  }
  const lamp=part(face,new THREE.CylinderGeometry(.021,.017,.059,12),rubber,0,1.682,.085);
  lamp.rotation.x=faceOut;
  part(lamp,new THREE.CylinderGeometry(.017,.017,.003,12),glow,0,.03,0);
  part(face,new THREE.CylinderGeometry(.033,.033,.036,16),rubber,0,1.573,.104).rotation.x=faceOut;
  part(face,new THREE.CylinderGeometry(.023,.023,.04,16),metal,0,1.573,.105).rotation.x=faceOut;
  const hose=tube(face,[[0,1.575,.107],[-.097,1.558,.114],[-.21,1.506,.042],
    [-.18,1.489,-.113],[-.032,1.525,-.221]],.009,rubber).geometry.attributes.position;
  const rest=hose.clone(),valve=new V(-.032,1.525,-.221);
  mount(face,'head');
  mount(tank,'chestLower');
  return t=>{
    zip(t);
    gear.mask.visible=face.visible=t>2.05 && t<45.99;
    tank.visible=t>1.94 && t<46.09;
    for (const fin of fins) fin.visible=t>1.74 && t<46.3;
    gear.bag.visible=t>3.1 && t<44.8;
    if (face.visible) {
      // Flex the rear of the hose so it stays connected on a head turn.
      const offset=face.worldToLocal(tank.localToWorld(valve.clone())).sub(valve);
      for (let i=0;i<hose.count;i++) {
        const w=smooth(Math.floor(i/8),6,18);
        hose.setXYZ(i,rest.getX(i)+offset.x*w,rest.getY(i)+offset.y*w,rest.getZ(i)+offset.z*w);
      }
      hose.needsUpdate=true;
    }
  };
}

// A two-link reach keeps the elbow outside the torso as the hand follows
// the zipper. Resolve against the live shoulder position after breathing.
function reach(shoulder,elbow,hand,target,pole,weight) {
  const origin=shoulder.getWorldPosition(new V());
  const a=origin.distanceTo(elbow.getWorldPosition(new V()));
  const b=elbow.getWorldPosition(new V()).distanceTo(hand.getWorldPosition(new V()));
  const ray=target.clone().sub(origin);
  const d=THREE.MathUtils.clamp(ray.length(),.04,a+b-.001);
  ray.normalize();
  const along=(a*a-b*b+d*d)/(2*d);
  const out=pole.sub(origin);
  out.addScaledVector(ray,-ray.dot(out)).setLength(Math.sqrt(Math.max(0,a*a-along*along)));
  const aim=(joint,end,destination)=>{
    const from=joint.position;
    const direction=p=>joint.parent.worldToLocal(p).sub(from).normalize();
    const swing=new THREE.Quaternion().setFromUnitVectors(direction(end.getWorldPosition(new V())),direction(destination));
    joint.quaternion.slerp(swing.multiply(joint.quaternion),weight);
  };
  aim(shoulder,elbow,origin.addScaledVector(ray,along).add(out));
  aim(elbow,hand,target);
}

function seatedPose(character) {
  const bone=name=>character.getObjectByName(name);
  const legs=[],arms=[];
  for (const sign of [-1,1]) {
    const prefix=sign<0?'r':'l';
    for (const [name,x,z] of [['ThighBend',-1.49,-.103],['ThighTwist',0,0],['Shin',1.64,-.145],['Foot',.34,0]]) {
      legs.push([bone(prefix+name),new THREE.Quaternion().setFromEuler(new THREE.Euler(x,0,z*sign))]);
    }
    arms.push([bone(prefix+'ShldrBend'),bone(prefix+'ForearmBend'),bone(prefix+'Hand'),sign]);
  }
  const head=bone('head');
  const fingers=['Index','Mid','Ring','Pinky'].flatMap(name=>[1,2,3].map(i=>bone('r'+name+i)));
  const saved=[...legs.map(([joint])=>joint),...arms.flatMap(([shoulder,elbow])=>[shoulder,elbow]),head,...fingers]
    .map(joint=>[joint,joint.quaternion.clone()]);
  return {
    // Restore the source pose even if a paused action reuses the same sample.
    restore() { for (const [joint,q] of saved) joint.quaternion.copy(q); },
    pose(t,weight,task) {
      for (const [joint,q] of saved) q.copy(joint.quaternion);
      const grip=task==='rescue' ? 0 : smooth(t,23.78,24.17)-smooth(t,25.39,25.68);
      if (grip) for (const finger of fingers) finger.rotateZ(.44*grip);
      if (!weight) return;
      for (const [joint,q] of legs) joint.quaternion.slerp(q,weight);
      const time=Math.min(t,48-t);
      const zip=smooth(time,.07,.63)*(1-smooth(time,1.57,2.24));
      const pull=smooth(time,.67,1.5);
      head.rotateX((.07+.31*zip)*weight);
      for (const finger of fingers) finger.rotateZ(.78*zip*weight);
      for (const [shoulder,elbow,hand,sign] of arms) {
        const wrist=new V(sign*.14,1.016,.217);
        if (sign<0) wrist.lerp(new V(-.062,1.166+.221*pull,.17+.068*Math.sin(pull*Math.PI)-.064*pull),zip);
        const push=smooth(time,1.96,2.65);
        wrist.lerp(new V(sign*.263,.952,-.026),push);
        reach(shoulder,elbow,hand,character.localToWorld(wrist),character.localToWorld(new V(sign*.39,1.11,-.04)),weight);
      }
    },
  };
}

function move(body,t) {
  const edge=t<4.2 ? descent : ascent;
  const boarding=t<4.2 || t>43.6;
  if (boarding) {
    const leaving=t<4.2;
    const phase=leaving ? smooth(t,2.52,4.2) : 1-smooth(t,43.6,45.55);
    const target=edge.getPoint(leaving?0:1);
    const lean=leaving ? smooth(t,2.32,3.54) : 1-smooth(t,43.6,45.49);
    body.position.copy(seat).lerp(target,phase);
    body.position.x+=.22*Math.sin(phase*Math.PI);
    body.position.y+=.16*Math.sin(phase*Math.PI);
    body.rotation.set((leaving?1.84:.21)*lean,faceOut+(leaving?1.85:0)*phase,
      leaving ? -1.12*Math.sin(phase*Math.PI) : 0,'YXZ');
    return;
  }
  const returning=t>=25.9;
  const path=returning?ascent:descent;
  const u=THREE.MathUtils.clamp(returning?(t-25.9)/17.7:(t-4.2)/18.7,0,1);
  path.getPointAt(u,body.position);
  const direction=path.getTangentAt(u);
  const bank=smooth(t,10.5,11.8)-smooth(t,11.8,13.07);
  const squeeze=smooth(t,13,16)-smooth(t,17.1,19.5);
  const yaw=Math.atan2(direction.x,direction.z);
  const pitch=faceOut-Math.asin(direction.y);
  const turn=smooth(t,25.32,27.28);
  const recover=smooth(t,41.59,43.6);
  const collect=smooth(t,21.88,22.94)*(1-smooth(t,26.1,27.34));
  body.rotation.set(lerp(lerp(pitch,1.42,collect),.21,recover),
    t>=25.32 && t<27.28 ? faceOut+Math.PI*turn : lerp(yaw,faceOut,recover),
    .84*bank-.47*squeeze,'YXZ');
}

// The foraging route drops almost vertically between two basalt shoulders.
// The den stays fixed in world space while the diver rolls past the jaws.
function swimThrough(local) {
  const rock=new THREE.DodecahedronGeometry(1,1);
  const slate=new THREE.MeshStandardMaterial({color:0x38575a,flatShading:true,roughness:.92});
  const overhang=(x,y,z,w,h,d,tilt)=>{
    const stone=part(local,rock,slate,x,y,z);
    stone.scale.set(w,h,d);
    stone.rotation.set(.16,tilt,.11);
  };
  overhang(2.84,-4.42,-14.94,1.05,.72,.91,.27);
  overhang(-3.48,-7.42,-17.85,1.5,2.38,1.92,-.13);
  overhang(2.45,-7.36,-17.8,1.48,2.51,1.95,.19);
  overhang(.33,-7.24,-20.47,2.75,1.83,1.23,.03);
  overhang(.37,-6.84,-15.55,2.47,1.15,.82,-.04);
  // Carry the shoulders down to the trench floor behind the ascent path.
  overhang(-3.78,-13.6,-18.68,1.46,7.36,2.19,-.04);
  overhang(3.84,-13.3,-18.88,1.72,7.73,2.35,.04);
  overhang(.11,-13.8,-22.19,3.98,7.85,1.88,.01);
  overhang(2.98,-15.6,-18.89,1.52,3.53,1.56,.04);
  const den=new THREE.Group();
  local.add(den);
  den.position.set(2.56,-3.96,-14.94);
  den.rotation.y=Math.PI;
  const scales=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.52});
  const guard=part(den,species.moray(),scales,0,0,0);
  const plates=new Skin();
  for(let i=0;i<6;i++) {
    plates.oval(.10+i*.064,.458+i*.027,.015,.075,.042,.127,i%2 ? 0x7d4735 : 0xb5673a);
  }
  for(const sign of [-1,1]) {
    plates.tube([[.46,.47,.104*sign,.034],[.33,.342,.17*sign,.026],
      [.36,.24,.25*sign,.017],[.53,.237,.23*sign,.012],[.64,.302,.13*sign,.003]],0x9a4935,8);
  }
  const mantle=part(den,plates.finish(),scales,0,0,0);
  const position=guard.geometry.attributes.position,rest=position.clone();
  return t=>{
    const lunge=smooth(t,10.94,11.76)-smooth(t,11.85,12.79);
    const dx=.256*lunge;
    if (mantle.position.x===dx) return;
    mantle.position.x=dx;
    for(let i=0;i<position.count;i++) {
      const x=rest.getX(i), y=rest.getY(i);
      const flex=smooth(y,.17,.42);
      const jaw=smooth(x,.51,.76)*(y<.49 ? 1 : 0);
      position.setXY(i,x+dx*flex,y+.049*jaw*lunge);
    }
    position.needsUpdate=true;
  };
}

// The pick animation closes on frame 22 of 60. Keep the find on a shelf
// extending from the reef wall until that frame, then follow the glove.
function reefFind(body,character) {
  const local=new THREE.Group();
  local.matrixAutoUpdate=false;
  body.add(local);
  const guard=swimThrough(local);
  const ledge=part(local,new THREE.DodecahedronGeometry(1,1),
    new THREE.MeshStandardMaterial({color:0x405e60,roughness:.92}),2.36,-12.81,-18.80);
  ledge.scale.set(.74,.37,.49);
  const shell=new Skin(),eggs=new Skin(),caps=new Skin(),mole=new Skin();
  for (const [x,z,r] of [[-.037,0,.026],[.014,.028,.034],[.018,-.029,.025]]) {
    shell.tube([[x,-.035,z,r*1.35],[x,.015,z,r],[x,.027,z,.55*r],[x,.013,z,.28*r]],
      (f,c,s,i,j)=>i===3 ? 0x4e3439 : j%2 ? 0xd4a680 : 0xf6e3bc,10);
    caps.tube([[x,-.04,z,.011],[x,.012,z,.007],[x,.014,z,r],[x,.021,z,r*.95],[x,.035,z,.003]],
      f=>f>.4 ? 0x58ffdc : 0xd5dfe6,12);
  }
  for (let i=0;i<24;i++) {
    const radius=.011*Math.sqrt(i);
    eggs.oval(radius*Math.cos(i*2.4),.027-radius*.79,radius*Math.sin(i*2.4),
      .014,.014,.014,i%3 ? 0xef6c35 : 0xfcb655);
  }
  const hide=0xad7568;
  mole.oval(0,0,0,.109,.063,.056,hide);
  mole.oval(-.093,.008,0,.046,.046,.047,0xce9482);
  mole.oval(-.137,.005,0,.013,.011,.021,0x743c41);
  for (const side of [-1,1]) {
    const z=side*.044;
    mole.oval(-.080,.034,z,.012,.019,.008,hide);
    for (const x of [-.064,.053]) mole.oval(x,-.036,z,.032,.016,.017,0xdea899);
    mole.oval(-.132,-.007,z*.23,.007,.012,.006,0xffebc3);
  }
  mole.tube([[.089,0,0,.014],[.156,-.02,.022,.009],[.199,-.011,.036,.002]],0xd59584);
  const finds={};
  for (const [task,mesh] of Object.entries({barnacles:shell,caviar:eggs,fungus:caps,rescue:mole})) {
    const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.61});
    if (task==='fungus') material.emissive.set(0x25aead);
    finds[task]=part(local,mesh.finish(),material,0,0,0);
  }
  const hand=character.getObjectByName('rMid1');
  return (t,task)=>{
    const sample=finds[task];
    body.updateMatrix();
    local.matrix.copy(body.matrix).invert();
    local.matrixWorldNeedsUpdate=true;
    guard(t);
    for (const find of Object.values(finds)) find.visible=find===sample && t>11 && t<37;
    if (!sample?.visible) return;
    const escape=smooth(t,23.91,26.67);
    sample.position.set(1.862,-12.531,-18.8);
    if (task==='rescue') {
      sample.position.add(new V(-.62*escape,.61*escape+.043,1.37*escape+.022*Math.sin(t*9)));
      sample.rotation.y=1.06;
      sample.rotation.z=-.42*escape;
    } else {
      sample.visible=t<25.5;
      if (t>23.92) sample.position.lerp(hand.getWorldPosition(new V()),smooth(t,23.92,24.09));
    }
  };
}

export function createDiveShift(character,body,sky,mixer,moves) {
  const suit=kit(character,sky);
  const find=reefFind(body,character);
  const sit=seatedPose(character);
  const idle=moves.get('Idle'),swim=moves.get('Swim'),pick=moves.get('Collect');
  for (const action of [idle,swim,pick]) action.play();
  return (progress,dt,s,task)=>{
    const t=progress===null ? 0 : progress*48;
    const sitting=1-smooth(t,2.78,4.06)+smooth(t,43.01,44.82);
    const collecting=smooth(t,22.43,23.08)*(1-smooth(t,25.62,26.26));
    sit.restore();
    idle.setEffectiveWeight(sitting);
    swim.setEffectiveWeight(1-sitting-collecting);
    pick.setEffectiveWeight(collecting);
    idle.time=s.elapsed%idle.getClip().duration;
    swim.time=t*.73%swim.getClip().duration;
    pick.time=THREE.MathUtils.clamp((t-22.81)/3.03,0,.99999)*pick.getClip().duration;
    mixer.update(0);
    move(body,t);
    sit.pose(t,sitting,task);
    suit(t);
    find(t,task);
  };
}
