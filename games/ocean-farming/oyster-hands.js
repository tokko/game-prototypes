import * as THREE from 'three';
import { oysterGeometry } from './seafood-shapes.js';

function createTray() {
  const tray=new THREE.Group();
  tray.position.set(0,-.013,-.064);
  tray.rotation.x=-.26;
  tray.scale.set(.93,.65,.82);
  const rim=new THREE.MeshStandardMaterial({ color:0x4c5751, roughness:.82, metalness:.16 });
  const meshFinish=new THREE.MeshStandardMaterial({ color:0x44544d, roughness:.94 });
  const shell=new THREE.MeshStandardMaterial({ color:0x9f9277, roughness:.82, side:THREE.DoubleSide,
    emissive:0x473d2d, emissiveIntensity:.13 });
  const finishShell=material=>{
    material.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec2 closeShell;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n closeShell=uv;');
      shader.fragmentShader='varying vec2 closeShell;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float r=closeShell.y,a=closeShell.x*6.283185;
        float strata=pow(.5+.5*sin(r*57.+1.8*cos(a*3.)),5.);
        float roughness=sin(r*115.+a*5.)*sin(a*43.-r*17.);
        float stain=smoothstep(.33,.86,.54+.23*sin(a*8.+r*7.)+.12*cos(r*29.-a*5.));
        vec3 minerals=mix(vec3(.48,.43,.37),vec3(1.37,1.30,1.13),smoothstep(.10,.95,r));
        diffuseColor.rgb*=mix(minerals,vec3(.39,.50,.53),stain*.37)*(.83+.42*strata+.104*roughness);
      `);
    };
  };
  finishShell(shell);
  const shellDark=shell.clone();
  shellDark.color.set(0x757b6d);
  finishShell(shellDark);
  const direction=new THREE.Vector3(0,1,0);
  const a=new THREE.Vector3(), b=new THREE.Vector3(), span=new THREE.Vector3();
  const wireGroups=new Map([[rim,[]],[meshFinish,[]]]);
  const piece=(geometry,material,x,y,z)=>{
    const object=new THREE.Mesh(geometry,material);
    object.position.set(x,y,z);
    tray.add(object);
    return object;
  };
  const wire=(from,to,radius,material)=>{
    wireGroups.get(material).push({from,to,radius});
  };
  for (const x of [-.190,.190]) {
    wire([x,.055,-.205],[x,.055,.092],.0084,rim);
    wire([x,.054,.040],[x,.119,.110],.0096,rim);
    wire([x,.119,.110],[x,.119,.174],.0104,rim);
    wire([x,.119,.174],[x,.054,.092],.0096,rim);
    wire([x*.80,-.045,-.164],[x*.80,-.045,.060],.008,rim);
    for (let i=0;i<19;i++) {
      const z=-.192+i*.0146;
      wire([x,.05,z],[x*.80,-.045,z*.80],.0029,meshFinish);
    }
    for (let i=1;i<=4;i++) {
      const t=i*.20;
      wire([x*(.80+.20*t),-.046+.10*t,-.165-.039*t],
        [x*(.80+.20*t),-.046+.10*t,.062+.031*t],.0029,meshFinish);
    }
  }
  for (const z of [-.204,.091]) {
    wire([-.190,.055,z],[.190,.055,z],.0078,rim);
    wire([-.151,-.044,z*.80],[.151,-.044,z*.80],.0068,rim);
    for (let i=0;i<18;i++) {
      const x=-.182+i*.0214;
      wire([x,.05,z],[x*.80,-.046,z*.80],.0032,meshFinish);
    }
    for (let i=1;i<=4;i++) {
      const t=i*.20, x=.151+.039*t,y=-.044+.10*t;
      wire([-x,y,z*(.8+.2*t)],[x,y,z*(.8+.2*t)],.0030,meshFinish);
    }
  }
  for (let i=0;i<13;i++) {
    const x=-.149+.0248*i;
    wire([x,-.045,-.163],[x,-.045,.074],.0032,meshFinish);
  }
  for (let i=0;i<10;i++) {
    const z=-.153+.0244*i;
    wire([-.15,-.045,z],[.15,-.045,z],.0032,meshFinish);
  }
  const tube=new THREE.CylinderGeometry(1,1,1,6,1);
  const segment=new THREE.Object3D();
  for (const [material,records] of wireGroups) {
    const batch=new THREE.InstancedMesh(tube,material,records.length);
    records.forEach(({from,to,radius},i)=>{
      a.set(...from);
      b.set(...to);
      span.subVectors(b,a);
      segment.position.copy(a).lerp(b,.5);
      segment.scale.set(radius,span.length(),radius);
      segment.quaternion.setFromUnitVectors(direction,span.normalize());
      segment.updateMatrix();
      batch.setMatrixAt(i,segment.matrix);
    });
    tray.add(batch);
  }
  const oyster=oysterGeometry(14,28);
  for (const [i,x,y,z,turn,scale] of [[0,-.071,-.032,-.114,.43,.084],[1,.063,-.032,-.109,1.19,.100],
    [2,-.070,-.030,.012,-.76,.096],[3,.076,-.032,.006,2.41,.094]]) {
    const shellPiece=piece(oyster,i%3 ? shell : shellDark,x,y,z);
    shellPiece.scale.setScalar(scale);
    shellPiece.rotation.set(.09*Math.sin(i+1),turn,.12*Math.cos(i));
    const lower=piece(oyster,shellDark,x,y-.009,z);
    lower.scale.set(scale*.95,scale*.54,scale*.95);
    lower.rotation.set(Math.PI-.14*Math.sin(i),turn,.11*Math.cos(i),'YXZ');
  }
  return tray;
}

export function createOysterHands(camera) {
  const view=new THREE.Group();
  view.name='First-person oyster lift';
  view.visible=false;
  camera.add(view);
  let mixer, action, poseDuration, pending=false, loadTime=-Infinity;
  const playback=1.30;
  async function load() {
    pending=true;
    try {
      const { GLTFLoader }=await import('./vendor/three/loaders/GLTFLoader.js');
      const { scene, animations }=await new GLTFLoader().loadAsync(new URL('./assets/oyster-lift.glb',import.meta.url).href);
      const clip=THREE.AnimationClip.findByName(animations,'LiftOysterTray');
      const anchor=scene.getObjectByName('Oyster_tray_anchor') ?? scene.getObjectByName('Oyster tray anchor');
      if (!clip || !anchor) throw Error('Missing oyster lift clip or tray anchor');
      anchor.add(createTray());
      scene.traverse(object=>{ if (object.isSkinnedMesh) object.frustumCulled=false; });
      view.add(scene);
      mixer=new THREE.AnimationMixer(scene);
      poseDuration=clip.duration;
      action=mixer.clipAction(clip).setLoop(THREE.LoopOnce,1).play();
    } finally { pending=false; }
  }
  return (s,kelpHarvesting)=>{
    if (s.oysters.kit && !action && !pending && (s.elapsed<loadTime || s.elapsed-loadTime>25)) {
      loadTime=s.elapsed;
      load().catch(error=>console.warn('Oyster lift could not load',error.message));
    }
    const age=(s.elapsed-(s.oysters.liftAt ?? -Infinity))*playback;
    view.visible=Boolean(action) && s.wet && !s.sleep && !s.passage && !kelpHarvesting && age>=0 && age<poseDuration;
    if (!view.visible) return false;
    action.time=age;
    mixer.update(0);
    return true;
  };
}
