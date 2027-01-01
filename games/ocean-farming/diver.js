import * as THREE from 'three';
import { coast, ground, places } from './rules.js';
import { shiftLengths, poolWork, sunBreak } from './crew.js';
import { shoreProps, diveSplashPoint } from './tide-pools.js';
import { dock } from './dock.js';
import { crewFace } from './crew-face.js';

const hipHeight=.889;
const { oysterRack, crewHarvest }=places;
// Wait beside the recruitment board and clear its posts on either route.
const recruit={ x:places.recruit.x-.70, z:places.recruit.z-.12 };
const entryX=-6.46, exitX=-7.08;
function waypoint([time,x,z,y,dive]) {
  return {time,x,z,y:y ?? ground(x,z)+hipHeight,dive,onSand:y===null};
}
const route=[
  [0,recruit.x,recruit.z,null,0],
  [.237,entryX,coast(entryX)+.58,null,0],
  [.294,entryX,coast(entryX)-.55,.61,0],
  [.346,entryX-.06,coast(entryX)-1.77,.15,.57],
  [.406,entryX-.13,-5.66,-.56,1],
  [.472,oysterRack.x+.51,oysterRack.z+.82,-.72,1],
  [.505,oysterRack.x+.47,oysterRack.z+.66,-.78,.92],
  [.562,oysterRack.x+.45,oysterRack.z+.62,-.80,.88],
  [.589,oysterRack.x+.28,oysterRack.z+.69,-.74,1],
  [.633,-6.84,-5.53,-.57,1],
  [.698,exitX,coast(exitX)-1.78,.11,.73],
  [.740,exitX,coast(exitX)-.48,.61,0],
  [.793,exitX,coast(exitX)+.49,null,0],
  [.957,crewHarvest.x+.56,crewHarvest.z-.25,null,0],
  [1,recruit.x,recruit.z,null,0],
].map(waypoint);

const musselX=places.musselLine.x, musselZ=places.musselLine.z;
// Keep the left side of the ramp clear of the cooler on the way out.
const spring=.315, glide=.399;
const boardX=diveSplashPoint.x, lip=dock.seaEnd+.19, deck=dock.deckY+hipHeight;
const musselRoute=[
  [0,recruit.x,recruit.z,null,0],
  [.069,-5.24,3.54,null,0],
  [.139,-1.23,1.63,null,0],
  [.156,boardX,dock.shoreEnd,dock.shoreY+hipHeight,0],
  [.198,boardX,dock.rampEnd,deck,0],
  [spring,boardX,lip,deck,0],
  [glide,boardX,-11.27,-1.26,1],
  [.445,2.52,-12.39,-.61,1],
  [.54,musselX-1.6,musselZ+.76,-.28,1],
  [.56,musselX-.74,musselZ+.76,.07,.45],
  [.595,musselX-.61,musselZ+.38,.09,.43],
  [.63,musselX-.55,musselZ+.73,.14,.51],
  [.67,musselX-3.68,musselZ+1.3,-.17,1],
  [.803,-1.43,-10.04,-.11,1],
  [.883,-4.18,-3.41,.03,.77],
  [.923,-5.7,.45,null,0],
  [.987,crewHarvest.x+.61,crewHarvest.z-.32,null,0],
  [1,recruit.x,recruit.z,null,0],
].map(waypoint);

function flight(t) {
  // Flight starts at toe-off. Follow gravity until the hands pierce the
  // surface, then flatten the descent into the offshore swimming stroke.
  const air=Math.max(0,(t-.35)*(glide-spring)*shiftLengths.mussels);
  const arc=Math.min(.72,air);
  const sink=1-(1-THREE.MathUtils.clamp((air-.72)/.754,0,1))**1.85;
  return {x:boardX,z:lip-2.91*Math.max(0,t-.35)/.65,
    y:THREE.MathUtils.lerp(deck+2.42*arc-4.905*arc*arc,-1.26,sink),
    yaw:Math.PI,dive:THREE.MathUtils.smoothstep(t,.72,1)};
}

// Walk around the shore end of the pontoon and enter on the bed side.
const kelpRoute=[
  [0,recruit.x,recruit.z,null,0],
  [.12,-1.7,4.5,null,0],
  [.22,1.56,2.38,null,0],
  [.31,2.34,coast(2.34)+.18,null,0],
  [.36,2.55,-2.61,.39,.33],
  [.42,2.68,-4.18,-.34,.9],
  [.47,2.82,-5.04,-.78,.96],
  [.56,2.93,-5.15,-.86,.89],
  [.61,2.55,-4.41,-.49,1],
  [.66,2.19,-2.55,.37,.45],
  [.71,1.86,coast(1.86)+.42,null,0],
  [.79,1.54,2.41,null,0],
  [.95,crewHarvest.x+.60,crewHarvest.z-.35,null,0],
  [1,recruit.x,recruit.z,null,0],
].map(waypoint);

const {tidePools:pool, sunMat}=places;
const depart=poolWork.start/shiftLengths.pools;
const leave=(poolWork.start+poolWork.cycle*poolWork.count)/shiftLengths.pools;
const stance=[pool.x-.54,pool.z-.21];
const poolRoute=[
  [0,recruit.x,recruit.z,null,0],
  [.11,-8.7,1.9,null,0],
  [depart-.034,stance[0],stance[1],null,0],
  [leave,...stance,null,0],
  [.905,-8.9,2.1,null,0],
  [.96,crewHarvest.x+.56,crewHarvest.z-.25,null,0],
  [1,recruit.x,recruit.z,null,0],
].map(waypoint);

const routes={ oysters:route, mussels:musselRoute, kelp:kelpRoute, pools:poolRoute };

function breakPoint(time) {
  const b=sunBreak;
  const t=THREE.MathUtils.clamp(Math.min(time-b.leave,b.back-time)/(b.lie-b.leave),0,1);
  const x=THREE.MathUtils.lerp(recruit.x,sunMat.x,t),z=THREE.MathUtils.lerp(recruit.z,sunMat.z+.42,t);
  return {x,z,y:ground(x,z)+hipHeight+.02*t,yaw:time<b.lie-.6 ? -2.91 : .02,dive:0};
}

function shoreAction(rest,work) {
  if (work>=0 && work<poolWork.count) {
    const f=work%1;
    // The striker steals the fish. Break off the last reach early and pull clear.
    const recoil=work>=3 ? .39*THREE.MathUtils.smoothstep(f,.312,.503)*(1-THREE.MathUtils.smoothstep(f,.55,1)) : 0;
    return ['Forage',f+recoil];
  }
  const b=sunBreak;
  if (rest<=b.leave) return null;
  if (rest<b.lie || rest>=b.walk) return ['Walk'];
  if (rest<b.rest) return ['Recline',(rest-b.lie)/(b.rest-b.lie)];
  if (rest===b.rest) return ['Bask'];
  return ['Rise',(rest-b.rest)/(b.walk-b.rest)];
}

function swimPoint(path,progress,bed) {
  const index=Math.max(1,path.findIndex(k=>k.time>=progress));
  function follow(k) {
    if (path!==kelpRoute || k.time<.4 || k.time>.63) return k;
    const reach=k.time<.46 || k.time>.57 ? .66 : 1;
    return {...k,x:THREE.MathUtils.lerp(k.x,bed.x-.45,reach),z:THREE.MathUtils.lerp(k.z,bed.z+.72,reach),
      y:THREE.MathUtils.lerp(k.y,bed.y+.54,reach)};
  }
  const a=follow(path[index-1]), b=follow(path[index]);
  const t=(progress-a.time)/(b.time-a.time);
  let facing=b;
  if (path===route && progress>.465 && progress<.597) facing=oysterRack;
  if (path===kelpRoute && progress>.45 && progress<.56) facing=bed;
  const x=THREE.MathUtils.lerp(a.x,b.x,t), z=THREE.MathUtils.lerp(a.z,b.z,t);
  return {
    x,z,
    y:a.onSand && b.onSand ? ground(x,z)+hipHeight : THREE.MathUtils.lerp(a.y,b.y,t),
    distancePerShift:Math.hypot(b.x-a.x,b.z-a.z)/(b.time-a.time),
    dive:THREE.MathUtils.lerp(a.dive,b.dive,THREE.MathUtils.smoothstep(t,0,1)),
    yaw:Math.atan2(facing.x-a.x,facing.z-a.z),
  };
}

export function shiftGear(character, sky) {
  const rubber=new THREE.MeshStandardMaterial({ color:0x233d39, roughness:.64 });
  const glass=new THREE.MeshStandardMaterial({ color:0x77c4ca, roughness:.12, metalness:.24,
    transparent:true, opacity:.24, depthWrite:false, envMap:sky, envMapIntensity:.35 });
  const meshBag=new THREE.MeshStandardMaterial({ color:0x646849, roughness:.90 });
  const weave=new THREE.MeshStandardMaterial({ color:0x3c4534, roughness:.96, wireframe:true });
  const shell=new THREE.MeshStandardMaterial({ color:0xa7a391, roughness:.93 });
  const mask=new THREE.Group(), bag=new THREE.Group();
  const part=(group,shape,finish,x,y,z)=>{
    const mesh=new THREE.Mesh(shape,finish);
    mesh.position.set(x,y,z);
    group.add(mesh);
    return mesh;
  };
  const path=(group,points,radius,finish)=>{
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    part(group,new THREE.TubeGeometry(curve,19,radius,7,false),finish,0,0,0);
  };
  // Flat lenses sit above the lashes. Shape the lower seals around the nose.
  const pane=new THREE.Shape();
  pane.moveTo(.009,.010);
  pane.quadraticCurveTo(.010,.022,.043,.020);
  pane.quadraticCurveTo(.065,.019,.063,-.004);
  pane.quadraticCurveTo(.061,-.026,.028,-.022);
  pane.quadraticCurveTo(.013,-.021,.009,.010);
  const centre=new THREE.Vector2(.036,0);
  const outline=pane.getPoints().map(p=>p.sub(centre).multiplyScalar(1.22).add(centre));
  const gasket=new THREE.Shape(outline);
  gasket.holes.push(pane);
  const seal=new THREE.ExtrudeGeometry(gasket,{ depth:.024,bevelSize:.0013,bevelThickness:.001,bevelSegments:2 });
  // Extend only the rear skirt to seal the hollow beside each temple.
  const edge=seal.attributes.position;
  for (let i=0;i<edge.count;i++) {
    const z=edge.getZ(i);
    edge.setZ(i,z-.026*THREE.MathUtils.smoothstep(edge.getX(i),.04,.071)*(1-z/.024));
  }
  seal.computeVertexNormals();
  const lens=new THREE.ShapeGeometry(pane);
  for (const side of [-1,1]) {
    part(mask,seal,rubber,0,1.632,.074).scale.x=side;
    part(mask,lens,glass,0,1.632,.098).scale.x=side;
  }
  const nose=part(mask,new THREE.SphereGeometry(1,16,10),rubber,0,1.607,.095);
  nose.scale.set(.019,.023,.019);
  part(mask,new THREE.BoxGeometry(.022,.009,.018),rubber,0,1.642,.086);
  path(mask,[[-.067,1.637,.084],[-.079,1.64,.028],[-.081,1.647,-.027],[-.053,1.65,-.101],
    [0,1.652,-.116],[.053,1.65,-.101],[.081,1.647,-.027],[.079,1.64,.028],[.067,1.637,.084]],.008,rubber);
  const sack=part(bag,new THREE.SphereGeometry(1,12,8),meshBag,-.208,.902,.012);
  sack.scale.set(.101,.133,.071);
  const layer=part(bag,new THREE.SphereGeometry(1,11,8),weave,-.211,.903,.012);
  layer.scale.set(.103,.134,.074);
  const oysters=[], mussels=[], kelp=[];
  const frond=new THREE.MeshStandardMaterial({ color:0x899434,roughness:.43,side:THREE.DoubleSide });
  const blueShell=new THREE.MeshStandardMaterial({ color:0x34445b, roughness:.49 });
  for (const [i,x,y,z] of [[0,-.249,.91,.066],[1,-.221,.855,.080],[2,-.174,.892,.068]]) {
    const oyster=part(bag,new THREE.IcosahedronGeometry(.043,1),shell,x,y,z);
    oyster.scale.set(1.1,.78,.42);
    oyster.rotation.set(.44*Math.cos(i),.22*i,.72*i);
    oysters.push(oyster);
    const mussel=part(bag,new THREE.SphereGeometry(1,11,7),blueShell,x,y,z);
    mussel.scale.set(.026,.040,.021);
    mussel.rotation.z=i*1.14;
    mussels.push(mussel);
    const blade=new THREE.PlaneGeometry(.048,.22,3,14);
    const vertices=blade.attributes.position;
    for (let j=0;j<vertices.count;j++) {
      const t=blade.attributes.uv.getY(j);
      vertices.setX(j,vertices.getX(j)*Math.sin(t*Math.PI)+.012*Math.sin(10*t+i));
      vertices.setZ(j,.009*Math.cos(14*t+j%4)+.04*t*t);
    }
    blade.computeVertexNormals();
    const leaf=part(bag,blade,frond,x,1.01,z);
    leaf.rotation.z=(1-i)*.37;
    kelp.push(leaf);
  }
  path(bag,[[-.249,1.012,.045],[-.211,1.047,.082],[-.188,1.040,.112],[-.177,.980,.076]],
    .011,rubber);
  // Mount the bag on the pelvis so a shoulder roll does not lift it off the waist.
  const belt=new THREE.Group();
  belt.add(bag);
  const pelvis=character.getObjectByName('pelvis')||character.getObjectByName('hip');
  const finger=character.getObjectByName('middle_01_r')||character.getObjectByName('rMid1');
  // Fit gear relative to the active rig rest frame (native 55-bone MPFB vs legacy 62-bone).
  const isNative=!!character.getObjectByName('pelvis');
  if (isNative) {
    mask.position.set(0,-.0726,.032);
    belt.position.y=0;
  } else {
    belt.position.y=.052;
  }
  character.add(mask,belt);
  character.updateMatrixWorld(true);
  character.getObjectByName('head')?.attach(mask);
  pelvis?.attach(belt);
  const pickup=oysters[0].clone();
  pickup.position.set(0,.018,0);
  finger?.add(pickup);
  return { mask,bag,pickup,isNative,crops:{ oysters,mussels,kelp } };
}

export function beachProbe(renderer) {
  // A cumulus bank over the dunes, a strip of bright surf and warm sand below.
  const w=256, h=128, pixels=new Uint16Array(w*h*4);
  const half=THREE.DataUtils.toHalfFloat;
  const dir=new THREE.Vector3(), bank=new THREE.Vector3(-.5,.57,.72).normalize();
  for (let v=0,i=0;v<h;v++) {
    const elevation=Math.PI*((v+.5)/h-.5);
    const y=Math.sin(elevation), r=Math.cos(elevation);
    for (let u=0;u<w;u++) {
      const azimuth=2*Math.PI*((u+.5)/w-.5);
      dir.set(r*Math.cos(azimuth),y,r*Math.sin(azimuth));
      const bankDot=Math.max(0,dir.dot(bank));
      const bright=6.1*bankDot**40 + 60*bankDot**490;
      const surf=2.1*Math.exp(-52*(y-.06)**2)*Math.max(0,dir.x)**6;
      const sand=.17*Math.max(0,-y);
      pixels[i++]=half(.024+bright+surf*.59+sand);
      pixels[i++]=half(.032+bright*.827+surf*.86+sand*.61);
      pixels[i++]=half(.043+bright*.667+surf+sand*.37);
      pixels[i++]=half(1);
    }
  }
  const sky=new THREE.DataTexture(pixels,w,h,THREE.RGBAFormat,THREE.HalfFloatType);
  sky.needsUpdate=true;
  const probe=new THREE.PMREMGenerator(renderer);
  const result=probe.fromEquirectangular(sky);
  probe.dispose();
  sky.dispose();
  return result.texture;
}

export function createDiver(scene, renderer) {
  const body=new THREE.Group();
  body.name='Oyster diver';
  body.visible=false;
  scene.add(body);
  let mixer, current, gear, hair, updateShore, face, loading=false, requestedAt=-Infinity;
  const moves=new Map();
  const surfaces=new Set();
  async function load() {
    loading=true;
    try {
      const {GLTFLoader}=await import('./vendor/three/loaders/GLTFLoader.js');
      const loader=new GLTFLoader();
      const {scene:character,animations}=await loader.loadAsync(new URL('./assets/crew/freja.glb',import.meta.url).href);
      const hasShore=animations.some(clip=>clip.name==='Forage');
      const shore=hasShore ? {animations:[]} : await loader.loadAsync(new URL('./assets/amber-shore.glb',import.meta.url).href);
      updateShore=shoreProps(scene,character);
      face=crewFace(character,'freja');
      const sky=beachProbe(renderer);
      gear=shiftGear(character,sky);
      character.position.y=-hipHeight;
      character.traverse(node=>{
        if (!node.isSkinnedMesh) return;
        // Prevent stale SkinnedMesh frustum-cull popouts when clips shift pelvis or transition fast.
        node.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,hipHeight,0),1.65);
        node.frustumCulled=false;
        node.castShadow=true;
        if (node.morphTargetDictionary?.Buoyancy!==undefined) hair=node;
        // Approximate sun bounced off the beach without adding a scene light.
        const m=node.material;
        m.envMap=sky;
        if (m.alphaTest) m.alphaToCoverage=true;
        for (const map of [m.map,m.normalMap,m.roughnessMap]) {
          if (map) map.anisotropy=4;
        }
        // Emissive lighting ignores vertex tints on the brows, eyes and hair.
        if (!m.vertexColors) {
          m.emissiveMap=m.map;
          m.emissive.copy(m.color).multiply(new THREE.Color(.063,.045,.032));
        }
        surfaces.add(m);
        // The 35 mm camp shadow texels leave moving bands across her skin.
        node.receiveShadow=false;
      });
      body.add(character);
      mixer=new THREE.AnimationMixer(character);
      for (const clip of [...animations,...shore.animations]) moves.set(clip.name,mixer.clipAction(clip));
      // The pickup ends at her bag. Blend directly into the stroke that follows.
      const collect=moves.get('Collect');
      collect.setLoop(THREE.LoopOnce,1);
      collect.clampWhenFinished=true;
    } finally {
      loading=false;
    }
  }
  return (s,dt)=>{
    const nearby=s.dock.sales>0 && Math.hypot(s.x-recruit.x,s.z-recruit.z)<72;
    if (nearby && !mixer && !loading && (s.elapsed<requestedAt || s.elapsed-requestedAt>30)) {
      requestedAt=s.elapsed;
      load().catch(error=>console.warn('Oyster diver could not load',error.message));
    }
    body.visible=nearby && !!mixer;
    if (!body.visible) {
      updateShore?.(s,-1,0);
      return;
    }
    const working=s.crew.shift>0;
    const task=s.crew.shiftTask;
    const progress=1-s.crew.shift/shiftLengths[task];
    const work=working && task==='pools' ? (shiftLengths.pools-s.crew.shift-poolWork.start)/poolWork.cycle : -1;
    const rest=s.crew.rest;
    const launch=working && task==='mussels' ? (progress-spring)/(glide-spring) : -1;
    const flying=launch>=0 && launch<1;
    const action=flying ? ['Swan',launch] : shoreAction(rest,work);
    const p=flying ? flight(launch) : rest>sunBreak.leave ? breakPoint(rest) : working ? swimPoint(routes[task],progress,s.sites.bed ?? places.bed)
      : {x:recruit.x,y:ground(recruit.x,recruit.z)+hipHeight,z:recruit.z,dive:0,yaw:.25};
    if (working && task==='pools' && progress>depart-.034 && progress<=leave) p.yaw=Math.PI/2;
    body.position.set(p.x,p.y,p.z);
    const yaw=body.rotation.y;
    const turn=Math.atan2(Math.sin(p.yaw-yaw),Math.cos(p.yaw-yaw));
    const steering=THREE.MathUtils.clamp(turn*(1-Math.exp(-dt*12)),-5.5*dt,5.5*dt);
    body.rotation.set(p.dive*Math.PI*.48,yaw+steering,0,'YXZ');
    const reachStart=task==='oysters' ? .475 : task==='mussels' ? .56 : .46;
    const reachEnd=task==='oysters' ? .589 : task==='mussels' ? .63 : .565;
    const collecting=working && task!=='pools' && progress>reachStart && progress<reachEnd;
    gear.mask.visible=working && (p.dive>.18 || task==='mussels' && progress>.23 && progress<.89);
    gear.bag.visible=working;
    // Keep the arm swing clear on land and the pouch within reach while diving.
    const wet=THREE.MathUtils.smoothstep(p.dive,.12,.68);
    const bounce=(1-s.night)*(1-wet)*(1-.68*s.sunset);
    for (const m of surfaces) {
      m.emissiveIntensity=bounce;
      m.envMapIntensity=(.64*bounce+.12*(1-s.night))*(m.name==='Sea glass'||m.name.includes('Cornea') ? 1.65 : 1);
    }
    if (hair) {
      hair.material.emissiveIntensity+=1.75*wet*(1-s.night);
      hair.morphTargetInfluences[hair.morphTargetDictionary.Buoyancy]=wet;
    }
    const tuck=flying ? THREE.MathUtils.smoothstep(launch,.04,.32) : wet;
    if (gear.isNative) gear.bag.position.set(.050-.012*tuck,.010+.005*tuck,-.080+.090*tuck);
    else gear.bag.position.set(.100-.115*tuck,-.116*tuck,-.174+.174*tuck);
    const reach=(progress-reachStart)/(reachEnd-reachStart);
    // Close around the oyster at frame 22 and release it at the pouch on frame 53.
    const stowed=reach>=53/60;
    gear.pickup.visible=collecting && task==='oysters' && reach>=22/60 && !stowed;
    for (const [crop,items] of Object.entries(gear.crops)) {
      const carrying=crop==='kelp' ? s.crew.carriedKelp>0 : crop==='oysters' ? stowed : progress>.55;
      for (const item of items) item.visible=working && (task===crop && carrying || task==='pools' && crop==='mussels' && work>1.91);
    }
    const clip=moves.get(action?.[0] ?? (collecting ? 'Collect' : working ? p.dive>.26 ? 'Swim' : 'Walk' : 'Idle'));
    if (clip && clip!==current) {
      // When returning mid-reach, the pickup may already be in her hand.
      if (collecting && reach>=22/60) {
        current?.stop();
        clip.reset().play();
      } else {
        const fade=current===moves.get('Collect') ? .38 : .18;
        current?.fadeOut(fade);
        clip.reset().fadeIn(fade).play();
      }
      current=clip;
    }
    if (clip && action) {
      if (action[1]!==undefined) {
        clip.timeScale=0;
        clip.time=THREE.MathUtils.clamp(action[1],0,.99999)*clip.getClip().duration;
      } else clip.timeScale=action[0]==='Bask' ? .74 : .85;
    } else if (working && clip) {
      // The shift clock advances even while the auction hides the scene.
      if (collecting) {
        clip.timeScale=0;
        clip.time=reach*clip.getClip().duration;
      }
      else if (p.dive>.26) clip.timeScale=.64;
      else {
        const speed=p.distancePerShift/shiftLengths[task];
        // The captured walk covers about 1.05 m per cycle. Limit cadence on fast route segments.
        clip.timeScale=THREE.MathUtils.clamp(speed/1.05,.76,p.y<.92 ? 1.05 : 1.65);
      }
    }
    mixer.update(dt);
    face(s,working,rest===sunBreak.rest);
    updateShore(s,work,(launch-.663)*2.12);
  };
}


