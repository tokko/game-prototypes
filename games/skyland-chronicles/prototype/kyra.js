import * as THREE from 'three';
import {locomotion} from './art/painterly/animation/locomotion.js';

const strideLength={Walk:1.28,HeelWalk:locomotion.HeelWalk.stride,Run:2.70,Sprint:3.45};

function sampledTracks(data){
  const times=Array.from({length:data.count+1},(_,i)=>data.duration*i/data.count);
  return Object.entries(data.tracks).map(([channel,values])=>{
    const Track=channel.endsWith('.position')?THREE.VectorKeyframeTrack:THREE.QuaternionKeyframeTrack;
    return new Track(channel,times,values);
  });
}

// The exported armature carries the body, sleeves, coat panels and plait.
// Only contacts that depend on the scene or the current target are solved live.
export function createKyra({scene:gltfScene,animations,appearance}) {
  const root=new THREE.Group();root.name='Kyra';root.add(gltfScene);
  function required(name){
    const node=gltfScene.getObjectByName(name);
    if(!node)throw new Error('Missing Kyra asset '+name);
    return node;
  }
  function socket(parent,name,x=0,y=0,z=0){
    const s=new THREE.Group();s.name=name;s.position.set(x,y,z);parent.add(s);return s;
  }
  const hips=required('hip'),head=required('head');
  const arms=['R','L'].map(label=>{
    const wrist=required('hand_'+label);
    return {mantle:required('mantle_'+label),shoulder:required('upper_'+label),elbow:required('fore_'+label),wrist,
      anchor:socket(wrist,label==='R'?'hand':'offhand',0,-.06,-.017)};
  });
  const sword=socket(arms[0].anchor,'sword'),sidearm=socket(arms[0].anchor,'aether-sidearm');
  sword.add(required('Sword'));sidearm.add(required('Sidearm'));sidearm.scale.setScalar(1.3);
  const clothes=['Normal','Hair','Braid','Coat_L','Coat_R'].map(required);
  const costume=['Dress','Bonnet'].map(required);
  const sheath=required('Sheath'),skirt=required('GownStanding'),seatedSkirt=required('GownSeated');
  hips.attach(skirt);hips.attach(seatedSkirt);
  const fitted=appearance&&attachAppearance(root,gltfScene,appearance.scene,arms,[sword,sidearm]);
  root.traverse(n=>{
    if(!n.isMesh)return;
    n.castShadow=true;n.receiveShadow=true;n.frustumCulled=false;
    // Keep the hand-painted iris readable under strong bloom and rim light.
    if(n.material.name==='Amethyst iris'){
      n.material=new THREE.MeshBasicMaterial({map:n.material.map,color:0xdfd7df,side:THREE.DoubleSide});
    }else if(n.material.name==='Sunlit skin'){
      n.material.color.multiplyScalar(.77);
    }
  });

  const clips=new Map(animations.map(c=>[c.name,c]));
  for(const [name,data] of Object.entries(locomotion)){
    const original=clips.get(({Sprint:'Run',HeelWalk:'Walk'})[name]||name);
    if(!original)continue;
    // The authored walk owns locomotion joints; retain the rig's secondary
    // hem, braid and finger animation and the old clip for direct comparison.
    const tracks=original.tracks
      .filter(track=>!(track.name in data.tracks))
      .map(track=>track.clone().scale(data.duration/original.duration));
    tracks.push(...sampledTracks(data));
    clips.set(name,new THREE.AnimationClip(name,data.duration,tracks));
  }
  const mixer=new THREE.AnimationMixer(gltfScene);
  const rightDigits=[];
  gltfScene.traverse(node=>{
    if(node.isBone&&/^(finger_R_[0-3]|thumb_R)(_[23])?$/.test(node.name))rightDigits.push(node);
  });
  const grips=new Map(['Strike','Ward','Aim','Shot'].map(name=>{
    const clip=clips.get(name);
    const rotations=new Map(clip.tracks.map(track=>[track.name,track]));
    const digits=rightDigits.map(node=>{
      const track=rotations.get(node.name+'.quaternion');
      const rotation=track?new THREE.Quaternion().fromArray(track.createInterpolant().evaluate(clip.duration*.25)):
        node.quaternion.clone();
      return {node,rotation};
    });
    return [name,digits];
  }));
  const actions={idle:'Idle',ride:'Ride',sit:'Sit',sword:'Strike',shoot:'Shot',guard:'Ward',
    aim:'Aim',cast:'Cast',hurt:'Hurt',chute:'Chute',jump:'Jump'};
  // Manual phase synchronization keeps the contact frame of each timed action
  // on the simulation tick even with an interpolated camera or a paused game.
  let current=null, previous=null, elapsed=0, cycle=0, fade=1;
  const previousPosition=new THREE.Vector3();
  function play(name,dt,phase,travel,reset,stride,jumpPhase) {
    const clip=clips.get(name);
    if(!clip)throw new Error('Missing Kyra action '+name);
    const strideMeters=name==='HeelWalk'&&fitted?locomotion.HeelWalkFitted.stride:strideLength[name];
    if(reset){mixer.stopAllAction();previous=current=null;cycle=stride??0;}
    if(!current||current.getClip()!==clip){
      previous?.stop();previous=current;
      current=mixer.clipAction(clip).reset().play();current.paused=true;
      fade=previous?0:1;elapsed=0;
    }
    elapsed+=dt;
    // Advance the gait by actual planar displacement, including on slow renders.
    if(strideMeters)cycle=(cycle+travel/strideMeters)%1;
    const sync=['Strike','Shot','Cast','Hurt'].includes(name);
    const t=name==='Jump'?Math.min(.99999,jumpPhase):sync?Math.min(.99999,phase):strideMeters?cycle:elapsed/clip.duration%1;
    current.time=clip.duration*t;
    const blendRate=sync?17:name==='HeelWalk'&&previous?.getClip().name==='Idle'?6:8;
    fade=Math.min(1,fade+dt*blendRate);
    const weight=fade*fade*(3-2*fade);
    current.setEffectiveWeight(weight);
    if(previous){
      const outgoing=previous.getClip();
      if(strideLength[outgoing.name])previous.time=outgoing.duration*cycle;
      else if(outgoing.name==='Idle')previous.time=(previous.time+dt)%outgoing.duration;
      previous.setEffectiveWeight(1-weight);
      if(fade===1){previous.stop();previous=null;}
    }
    mixer.update(0);
  }
  // Restore the clip data before evaluating a new frame. Three.js caches
  // constant keys, so a procedural correction must never become the next key.
  const corrected=[head,...rightDigits,...arms.flatMap(a=>[a.shoulder,a.elbow,a.wrist,a.mantle])].map(node=>({
    node,position:node.position.clone(),quaternion:node.quaternion.clone()
  }));
  function restore(){
    for(const a of corrected){a.node.position.copy(a.position);a.node.quaternion.copy(a.quaternion);}
  }
  function remember(){
    for(const a of corrected){a.position.copy(a.node.position);a.quaternion.copy(a.node.quaternion);}
  }
  const inverseRoot=new THREE.Matrix4(),downAxis=new THREE.Vector3(0,-1,0);
  const qParent=new THREE.Quaternion(),qWorld=new THREE.Quaternion(),qRoot=new THREE.Quaternion();
  const restRotation=new THREE.Quaternion();
  const pistolGripCenter=new THREE.Vector3(0,-.02,.009);
  const rootPoint=node=>node.getWorldPosition(new THREE.Vector3()).applyMatrix4(inverseRoot);
  function aimJoint(node,direction){
    root.getWorldQuaternion(qRoot);
    node.parent.getWorldQuaternion(qParent);
    qWorld.setFromUnitVectors(downAxis,direction.clone().normalize()).premultiply(qRoot);
    node.quaternion.copy(qParent.invert().multiply(qWorld));
    root.updateMatrixWorld(true);
  }
  function fitArm(a,target,pole,handle){
    const s=rootPoint(a.shoulder),d=target.clone().sub(s),length=THREE.MathUtils.clamp(d.length(),.02,.488);
    d.normalize();
    const along=(.252*.252-.237*.237+length*length)/(2*length);
    const bend=pole.clone().sub(s).addScaledVector(d,-pole.clone().sub(s).dot(d)).normalize();
    const radius=Math.sqrt(Math.max(0,.252*.252-along*along));
    if(handle){
      // Turn the elbow in its reach circle until the handle can lie across
      // the palm with minimal wrist flexion.
      const across=handle.clone().addScaledVector(d,-handle.dot(d));
      const lever=radius*across.length();
      if(lever>.0001){
        across.normalize();
        const around=new THREE.Vector3().crossVectors(d,across);
        const projection=THREE.MathUtils.clamp((length-along)*d.dot(handle)/lever,-.96,.96);
        const sign=Math.sign(bend.dot(around))||1;
        const aligned=across.multiplyScalar(projection)
          .addScaledVector(around,sign*Math.sqrt(1-projection*projection));
        // Retain the authored elbow direction through the strike.
        bend.lerp(aligned,.40).normalize();
      }
    }
    const e=s.clone().addScaledVector(d,along).addScaledVector(bend,radius);
    aimJoint(a.shoulder,e.clone().sub(s));
    // The plate hinges along the deltoid arc and its inner edge stays seated.
    const axis=downAxis.clone().applyQuaternion(a.shoulder.quaternion);
    a.mantle.position.copy(a.shoulder.position);
    a.mantle.position.y+=.012*Math.max(0,1+axis.y);
    a.mantle.quaternion.copy(restRotation).slerp(a.shoulder.quaternion,.44);
    aimJoint(a.elbow,target.clone().sub(e));
  }
  // Bind the handle across the knuckles instead of passing lengthwise through the wrist.
  function grip(a,bladeAxis) {
    const x=bladeAxis.clone().negate().normalize();
    const y=rootPoint(a.elbow).sub(rootPoint(a.wrist));
    y.addScaledVector(x,-x.dot(y)).normalize();
    const z=new THREE.Vector3().crossVectors(x,y);
    qWorld.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
    root.getWorldQuaternion(qRoot);a.wrist.parent.getWorldQuaternion(qParent);
    a.wrist.quaternion.copy(qParent.invert().multiply(qWorld.premultiply(qRoot)));
    a.anchor.position.set(.004,-.074,.022);
    root.updateMatrixWorld(true);
  }
  function update(pose={}) {
    const dt=Math.min(.09,Math.max(0,pose.dt??1/60)),speed=Math.max(0,pose.speed||0);
    const action=pose.action||'idle',phase=THREE.MathUtils.clamp(pose.phase||0,0,1);
    const seated=action==='sit',disguise=!!pose.disguise;
    const travel=pose.reset||dt===0?0:Math.hypot(root.position.x-previousPosition.x,root.position.z-previousPosition.z);
    previousPosition.copy(root.position);
    const moving=(action==='idle'||action==='walk')&&speed>.12&&(dt===0||travel>.0001);
    const gait=speed>6.1?'Sprint':speed>2.9?'Run':'HeelWalk';
    const name=pose.grounded===false&&action==='idle'?'Jump':moving?gait:actions[action]||'Idle';
    restore();
    play(name,dt,phase,travel,pose.reset,pose.stride,pose.jumpPhase??0);
    remember();
    const watch=THREE.MathUtils.clamp(pose.lookUp||0,0,1);
    head.rotateY(watch*.34);
    head.rotateX(watch*.56);
    for(const n of clothes)n.visible=!fitted&&!disguise;
    for(const n of costume)n.visible=!fitted&&disguise;
    skirt.visible=disguise&&!seated;seatedSkirt.visible=disguise&&seated;
    if(fitted&&skirt.visible){
      skirt.scale.x=1.10;
      skirt.scale.z=1.16+.30*THREE.MathUtils.smoothstep(speed,1.3,6.1);
    }
    sword.visible=(!disguise||fitted)&&(action==='sword'||action==='guard');
    sidearm.visible=(!disguise||fitted)&&(action==='shoot'||action==='aim');
    sheath.visible=!disguise&&!sword.visible;
    // Keep the handle in a closed hand even while the body blends into the action.
    if(sword.visible||sidearm.visible){
      for(const {node,rotation} of grips.get(name))node.quaternion.copy(rotation);
    }
    root.updateMatrixWorld(true);
    inverseRoot.copy(root.matrixWorld).invert();
    arms[0].anchor.position.x=0;arms[0].anchor.position.y=sword.visible||sidearm.visible?-.073:-.06;
    arms[0].anchor.position.z=action==='ride'?.018:-.017;arms[1].anchor.position.z=seated?0:-.017;
    if(action==='ride'){
      // Rest the palm across the inner edge of the observation sill.
      const a=arms[0],palm=new THREE.Vector3(.435,.864,-.298);
      const palmRotation=new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI/2+.03,0,.43,'XYZ'));
      const wristTarget=palm.sub(a.anchor.position.clone().applyQuaternion(palmRotation));
      fitArm(a,wristTarget,new THREE.Vector3(.24,1.02,-.35));
      a.wrist.parent.getWorldQuaternion(qParent);root.getWorldQuaternion(qRoot);
      a.wrist.quaternion.copy(qParent.invert().multiply(qRoot.multiply(palmRotation)));
    }
    if(action==='sword'){
      const a=arms[0],hold=phase>=.40&&phase<=.48;
      let wristTarget,bladeDirection;
      if(phase<.40){
        const t=THREE.MathUtils.smoothstep(phase,0,.40);
        wristTarget=new THREE.Vector3(.44,1.39,.03).lerp(new THREE.Vector3(.334,1.269,-.45),t);
        bladeDirection=new THREE.Vector3(-.28,.94,.18).lerp(new THREE.Vector3(.29,.39,-.87),t).normalize();
      }else if(hold){wristTarget=new THREE.Vector3(.334,1.269,-.45);}
      else{
        const t=THREE.MathUtils.smoothstep(phase,.48,1);
        wristTarget=new THREE.Vector3(.334,1.269,-.45).lerp(new THREE.Vector3(-.23,.84,-.32),t);
        bladeDirection=new THREE.Vector3(.29,.39,-.87).lerp(new THREE.Vector3(-.85,-.37,-.35),t).normalize();
      }
      const point=new THREE.Vector3(.57,1.63,-1.15);
      const handle=hold?point.clone().sub(wristTarget).normalize():bladeDirection;
      fitArm(a,wristTarget,new THREE.Vector3(.525,.852,-.212),handle);
      grip(a,handle);
      const direction=hold?point.sub(rootPoint(a.anchor)).normalize():handle;
      if(hold)grip(a,direction);
      sword.parent.getWorldQuaternion(qParent);root.getWorldQuaternion(qRoot);
      qWorld.setFromUnitVectors(new THREE.Vector3(0,1,0),direction).premultiply(qRoot);
      sword.quaternion.copy(qParent.invert().multiply(qWorld));
    }else if(action==='guard'){
      fitArm(arms[1],new THREE.Vector3(-.571,1.19,-.497),new THREE.Vector3(-.546,1.018,-.22));
      root.getWorldQuaternion(qRoot);arms[1].wrist.parent.getWorldQuaternion(qParent);
      qWorld.setFromEuler(new THREE.Euler(0,-.25,Math.PI,'XYZ')).premultiply(qRoot);arms[1].wrist.quaternion.copy(qParent.invert().multiply(qWorld));
      fitArm(arms[0],new THREE.Vector3(.38,.84,.13),new THREE.Vector3(.49,1.02,.06));
      arms[0].wrist.rotation.set(-.2,0,0);root.updateMatrixWorld(true);
      grip(arms[0],new THREE.Vector3(.45,-.75,.48));
      sword.rotation.set(0,0,Math.PI/2);
    }else sword.rotation.set(-1.8,0,0);
    if(action==='aim'||action==='shoot'){
      fitArm(arms[0],new THREE.Vector3(.32,1.52+(action==='shoot'?.052*Math.sin(Math.min(1,phase*3)*Math.PI):0),-.415),new THREE.Vector3(.43,1.23,-.19));
      const arm=arms[0];
      // The wrist follows the forearm. Roll it to seat the grip in the palm.
      const y=rootPoint(arm.elbow).sub(rootPoint(arm.wrist)).normalize();
      const x=new THREE.Vector3().crossVectors(y,downAxis).normalize();
      const z=new THREE.Vector3().crossVectors(x,y);
      root.getWorldQuaternion(qRoot);
      qWorld.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z)).premultiply(qRoot);
      arm.wrist.parent.getWorldQuaternion(qParent);
      arm.wrist.quaternion.copy(qParent.invert().multiply(qWorld));
      arm.anchor.position.set(.004,-.074,.020);
      root.updateMatrixWorld(true);
      sidearm.parent.getWorldQuaternion(qParent);
      qWorld.setFromUnitVectors(new THREE.Vector3(0,0,-1),new THREE.Vector3(.22,.19,-1).normalize()).premultiply(qRoot);
      sidearm.quaternion.copy(qParent.invert().multiply(qWorld));
      sidearm.position.copy(pistolGripCenter).applyQuaternion(sidearm.quaternion)
        .multiplyScalar(-sidearm.scale.x);
      head.rotation.y=-.12;
    }
    if(fitted){
      const heelBlend=current.getClip().name==='HeelWalk'?current.getEffectiveWeight():
        previous?.getClip().name==='HeelWalk'?previous.getEffectiveWeight():0;
      fitted.update(disguise,seated,cycle,heelBlend);
    }
    root.updateMatrixWorld(true);
  }
  update({dt:0,time:0,grounded:true,reset:true});
  return {root,update,hand:arms[0].anchor,offhand:arms[1].anchor};
}

function attachAppearance(root,original,appearance,arms,props){
  root.add(appearance);
  original.getObjectByName('Kyra').visible=false;
  original.getObjectByName('Common').visible=false;
  const binding=[];
  appearance.traverse(node=>{
    if(!node.isBone)return;
    const source=original.getObjectByName(node.name);
    if(source?.isBone)binding.push({
      source,node,sourceRest:source.quaternion.clone().invert(),sourcePosition:source.position.clone(),
      rest:node.quaternion.clone(),position:node.position.clone()
    });
  });
  const wardrobe=[];
  appearance.getObjectByName('Clothes_Travel').traverse(node=>{
    if(!node.isMesh)return;
    const material=node.material, name=material.name.split(' | ').at(-1);
    const subdued=material.clone();
    subdued.color.lerp(new THREE.Color(name.includes('brass')?0x735266:0x43203d),.62);
    subdued.roughness=Math.max(subdued.roughness,.67);
    subdued.metalness*=.48;
    let restricted=null;
    if(['Wine silk','Raspberry twill','Claret lining'].includes(name)){
      const source=node.geometry,index=source.index,position=source.getAttribute('position'),triangles=[];
      for(let i=0;i<index.count;i+=3){
        const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
        if(Math.min(position.getY(a),position.getY(b),position.getY(c))>.99)triangles.push(a,b,c);
      }
      restricted=source.clone();
      restricted.setIndex(triangles);
    }
    wardrobe.push({node,geometry:node.geometry,material,subdued,restricted});
  });
  const mirrors=props.map(prop=>{
    const visible=prop.clone(true);
    visible.name=prop.name+'-fitted';
    const wrist=appearance.getObjectByName(arms[0].wrist.name);
    const anchor=new THREE.Group();
    wrist.add(anchor);
    anchor.add(visible);
    // Keep the original socket as the source for weapon and effect transforms.
    for(const child of prop.children)child.visible=false;
    return {prop,visible,anchor,source:arms[0].anchor};
  });
  const delta=new THREE.Quaternion();
  const heeled=locomotion.HeelWalkFitted,baseWalk=locomotion.HeelWalk;
  const baseChannels=new Map(sampledTracks(baseWalk).map(track=>[track.name,track.createInterpolant()]));
  const matched=new Map(binding.map(b=>[b.node.name,b]));
  const heelChannels=sampledTracks(heeled).map(track=>{
    const [name,property]=track.name.split('.');
    return {bind:matched.get(name),property,sample:track.createInterpolant(),base:baseChannels.get(track.name)};
  });
  const point=new THREE.Vector3(),oldPoint=new THREE.Vector3();
  const correction=new THREE.Quaternion(),oldRotation=new THREE.Quaternion(),heelRotation=new THREE.Quaternion();
  function update(disguise,seated,cycle,heelBlend){
    for(const b of binding){
      b.node.quaternion.copy(b.rest).multiply(delta.copy(b.sourceRest).multiply(b.source.quaternion));
      b.node.position.copy(b.position).add(b.source.position).sub(b.sourcePosition);
      if(seated&&b.node.name==='hip')b.node.position.y=b.source.position.y;
    }
    // Apply just the difference between the two baked walks to the already
    // blended pose. The donor clip retains its normal transition weight.
    if(heelBlend>0)for(const {bind,property,sample,base} of heelChannels){
      const values=sample.evaluate(cycle*heeled.duration);
      const donor=base.evaluate(cycle*baseWalk.duration);
      if(property==='position'){
        oldPoint.fromArray(donor).add(bind.position).sub(bind.sourcePosition);
        bind.node.position.addScaledVector(point.fromArray(values).sub(oldPoint),heelBlend);
      }else{
        oldRotation.copy(bind.rest).multiply(bind.sourceRest).multiply(heelRotation.fromArray(donor)).invert();
        oldRotation.multiply(heelRotation.fromArray(values).normalize());
        bind.node.quaternion.multiply(correction.identity().slerp(oldRotation,heelBlend));
      }
    }
    for(const w of wardrobe){
      w.node.material=disguise?w.subdued:w.material;
      w.node.geometry=disguise&&w.restricted?w.restricted:w.geometry;
    }
    for(const {prop,visible,anchor,source} of mirrors){
      anchor.position.copy(source.position);
      visible.visible=prop.visible;
      visible.position.copy(prop.position);
      visible.quaternion.copy(prop.quaternion);
    }
  }
  return {update};
}
