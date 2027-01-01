// Both eyes share a distant fixation. Fade it out at the edge of vision.
export function crewGaze(character) {
  const eyes=['lookLeft','lookRight'].map(n=>character.getObjectByName(n)).filter(Boolean);
  if (eyes.length!==2) return ()=>{};
  const head=eyes[0].parent;
  const rest=new Map(eyes.map(e=>[e,e.quaternion.clone()]));
  const invRest=rest.get(eyes[0]).clone().invert();
  const qDelta=eyes[0].quaternion.clone();
  const euler=eyes[0].rotation.clone();
  const centre=eyes[0].position.clone().lerp(eyes[1].position,.5);
  const direction=centre.clone();
  return (viewer,yaw=0,pitch=0)=>{
    if (viewer) {
      head.worldToLocal(direction.copy(viewer)).sub(centre).applyQuaternion(invRest);
      const distance=direction.length();
      const attention=Math.min(1,Math.max(0,5-distance))*
        Math.min(1,Math.max(0,(direction.z/Math.max(.01,distance)-.36)*3));
      yaw+=attention*Math.max(-.36,Math.min(.36,Math.atan2(direction.x,direction.z)));
      pitch-=attention*Math.max(-.17,Math.min(.17,Math.atan2(direction.y,Math.hypot(direction.x,direction.z))));
    }
    euler.set(pitch,yaw,0,'XYZ');
    qDelta.setFromEuler(euler);
    for (const eye of eyes) eye.quaternion.copy(rest.get(eye)).multiply(qDelta);
  };
}

// The two eye joints are children of the head. All other joints continue
// to use the captured body animation. The chef's shift owns her smile.
export function crewFace(character, id) {
  const lids=[], smiles=[];
  const gaze=crewGaze(character);
  character.traverse(node=>{
    const keys=node.morphTargetDictionary;
    if (keys?.Blink!==undefined) lids.push([node.morphTargetInfluences,keys.Blink]);
    if (keys?.Smile!==undefined && id!=='astrid') {
      const weights=node.morphTargetInfluences;
      smiles.push([weights,keys.Smile,weights[keys.Smile]]);
    }
  });
  const phase={freja:0,elena:1.9,maren:3.4,claire:4.7,tove:6.1,astrid:7.6}[id];
  const period=3.65+phase*.14;
  return (viewer,working,resting=false)=>{
    const time=viewer.elapsed;
    const t=time+phase;
    const beat=(t+.25*Math.sin(t*.7))%period;
    const closure=resting ? 1 : Math.max(0,1-Math.abs(beat-.09)/(beat<.09 ? .085 : .138));
    const blink=closure*closure*(3-2*closure);
    for (const [weights,index] of lids) weights[index]=blink;
    for (const [weights,index,base] of smiles) {
      const strength=working ? .70 : .96;
      weights[index]=base*(strength+.04*Math.sin(t*1.6));
    }
    // Alternate small fixations and let the gaze settle toward the work.
    const yaw=.047*Math.tanh(6*Math.sin(t*1.37))+.011*Math.sin(t*.67);
    const pitch=(working ? .062 : 0)+.017*Math.tanh(5*Math.cos(t*1.14));
    gaze(working || resting ? null : viewer,yaw,pitch);
  };
}
