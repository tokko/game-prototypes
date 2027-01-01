import * as T from 'three';
import {V, joint, haloTexture, paint, release} from './view/sculpt.js';
import {world, buildCity} from './view/city.js?v=13';
import {makeActor, labelFor} from './view/actors.js?v=13';
import {paintMarks, makeEffects} from './view/effects.js?v=13';

function sealTexture({progress,contested},tint) {
  return paint(256,256,ctx=>{
    ctx.translate(128,128);
    ctx.lineJoin='round';
    ctx.lineCap='round';
    function trace(path,weight,color) {
      ctx.lineWidth=weight+8;
      ctx.strokeStyle='#141431dc';
      ctx.stroke(path);
      ctx.lineWidth=weight;
      ctx.strokeStyle=color;
      ctx.shadowColor=tint;
      ctx.shadowBlur=12;
      ctx.stroke(path);
      ctx.shadowBlur=0;
    }
    const ring=new Path2D();
    ring.arc(0,0,87,Math.PI*.63,Math.PI*2.37);
    trace(ring,9,tint);
    const lattice=new Path2D();
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4;
      lattice.moveTo(68*Math.cos(a+.07),68*Math.sin(a+.07));
      lattice.arc(0,0,68,a+.07,a+Math.PI/4-.07);
      if(i===2)continue;
      lattice.moveTo(82*Math.cos(a-.095),82*Math.sin(a-.095));
      lattice.lineTo(106*Math.cos(a),106*Math.sin(a));
      lattice.lineTo(82*Math.cos(a+.095),82*Math.sin(a+.095));
    }
    trace(lattice,4,tint);
    const rune=contested?'M-29 -32 L29 32 M29 -32 L-29 32':
      progress===2?'M-34 -1 L-8 26 L36 -32':'M0 -47 L30 0 L0 47 L-30 0 Z M-43 0 H43 M0 -14 V14';
    trace(new Path2D(rune),contested||progress===2?13:7,contested?'#ffcfb8':'#fff9de');
    for(let i=0;i<2;i++) {
      const pip=new Path2D('M0 -23 L17 0 L0 23 L-17 0 Z');
      ctx.save();
      ctx.translate(i===0?-23:23,87);
      ctx.fillStyle='#11132b';
      ctx.fill(pip);
      trace(pip,5,i<progress?'#f6fff4':tint);
      if(i<progress) {
        ctx.fillStyle=progress===2?'#79ffd0':'#fff5b4';
        ctx.fill(pip);
      }
      ctx.restore();
    }
  });
}

export function createScene(canvas, layout) {
  const renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(32,1,.5,80);
  const {width:cols,height:rows}=layout;
  const midX=(cols-1)/2, midZ=(rows-1)/2, distance=34;
  scene.fog=new T.Fog(0x736794,distance+7.5,distance+34);
  const mat=new T.MeshPhongMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide,shininess:12,specular:0x161427});
  const costumes=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:23,specular:0x30293c});
  const shine=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const halo=haloTexture();
  const shared=new Set([mat,costumes,shine,halo]);
  function glow(parent,x,y,z,size,color,opacity) {
    const sprite=new T.Sprite(new T.SpriteMaterial({map:halo,color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    sprite.position.set(x,y,z);
    sprite.scale.setScalar(size);
    parent.add(sprite);
    return sprite;
  }
  const sky=new T.HemisphereLight(0xd8ddff,0xa698c7,1.28);
  scene.add(sky);
  const key=new T.DirectionalLight(0xffe1c7,2.1);
  key.position.set(midX-10,15,midZ+3);
  key.target.position.set(midX,0,midZ);
  key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-11.5,right:11.5,bottom:-11,top:11,near:.5,far:34});
  key.shadow.mapSize.set(1024,1024);
  key.shadow.bias=-.0005;
  key.shadow.normalBias=.018;
  scene.add(key,key.target);
  const rim=new T.DirectionalLight(0xc5deff,1.32);
  rim.position.set(6,5,-10);
  scene.add(rim);

  const tiles=new Map(layout.tiles.map(tile=>[tile.z*cols+tile.x,tile]));
  const tileAt=(x,z)=>tiles.get(Math.round(z)*cols+Math.round(x));
  const pos=({x,z},offset=0)=>world(x,z,(tileAt(x,z)?.y||0)+offset);
  const {pavingMesh,sanctuary}=buildCity(scene,layout,mat,shine,glow);
  const actors=new Map(), selection=joint(scene), transient=joint(scene);
  const seals=joint(scene);
  let sealStamp='';
  function showSeals(objectives) {
    const stamp=objectives.map(s=>[s.x,s.z,s.progress,s.contested].join(',')).join('|');
    if(stamp===sealStamp)return;
    sealStamp=stamp;
    release(seals,shared);
    const investigating=objectives.length>0;
    // Low morning sun and blue-green mist distinguish the earlier visit.
    sky.color.setHex(investigating?0x9fe0ff:0xd8ddff);
    scene.fog.color.setHex(investigating?0x6094aa:0x736794);
    key.color.setHex(investigating?0xffbe86:0xffe1c7);
    key.position.set(midX-10,investigating?10:15,midZ+3);
    rim.color.setHex(investigating?0x86fff2:0xc5deff);
    for(const objective of objectives) {
      const {progress,contested}=objective;
      const tint=contested?'#ff6656':['#ffcf65','#8dedff','#58ffc6'][progress];
      const mark=joint(seals,...pos(objective,.065));
      mark.rotation.y=yaw;
      const rune=new T.Mesh(new T.PlaneGeometry(1.63,1.63),new T.MeshBasicMaterial({
        map:sealTexture(objective,tint),transparent:true,depthTest:false,depthWrite:false
      }));
      rune.rotation.x=-Math.PI/2;
      rune.renderOrder=4;
      mark.add(rune);
      mark.userData.aura=glow(mark,0,.03,0,1.65,tint,.5);
    }
  }
  const resources={actors,pos,shine,glow,shared};
  const effects=makeEffects(transient,resources);
  let snapshot, preview, selectedId, width=0, height=0, loop, disposed=false;
  const raycaster=new T.Raycaster();

  const homeCenter=V(midX-.32,1.95,midZ+.35), center=homeCenter.clone();
  let yaw=.085, zoom=1;
  function adjust(turn, scale, dx, dy) {
    yaw+=turn;
    zoom=T.MathUtils.clamp(zoom*scale,.65,3);
    const step=2*distance*Math.tan(T.MathUtils.degToRad(camera.fov*.5))/height;
    center.x=T.MathUtils.clamp(center.x-step*(dx*Math.cos(yaw)+dy*Math.sin(yaw)*1.5),0,cols-1);
    center.z=T.MathUtils.clamp(center.z+step*(dx*Math.sin(yaw)-dy*Math.cos(yaw)*1.5),0,rows-1);
    frameCamera();
  }
  function home() {
    center.copy(homeCenter);
    zoom=1; yaw=.085;
    frameCamera();
  }
  function resize() {
    const {clientWidth:w,clientHeight:h}=canvas;
    if(!w||!h||w===width&&h===height)return;
    width=w; height=h;
    renderer.setSize(w,h,false);
    frameCamera();
  }
  function frameCamera() {
    const aspect=width/Math.max(1,height-44);
    const pitch=T.MathUtils.clamp((cols*1.14/aspect-4.1)/rows,.49,.785);
    const vertical=Math.max(cols*1.17/aspect,Math.sin(pitch)*(rows+1.7)+Math.cos(pitch)*3.9+1.8);

    const dir=V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    camera.position.copy(center).addScaledVector(dir,distance);
    camera.lookAt(center);
    // Cut away the tall west window when orbiting behind the landing.
    sanctuary.visible=camera.position.x>0&&camera.position.z>3.5;
    for(const mark of seals.children)mark.rotation.y=yaw;
    camera.aspect=width/height;
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(vertical*height/Math.max(1,height-44)/(2*distance*zoom)));
    camera.setViewOffset(width,height,0,22,width,height);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    separateLabels();
  }
  function fitLabel(actor) {
    const depth=-actor.root.position.clone().applyMatrix4(camera.matrixWorldInverse).z;
    const w=T.MathUtils.clamp(2*depth*Math.tan(T.MathUtils.degToRad(camera.fov*.5))*81/height,1.42,2.24);
    actor.label.scale.set(w,w*108/320,1);
    actor.label.position.y=1.4*actor.size+.3/Math.hypot(camera.matrixWorld.elements[8],camera.matrixWorld.elements[10]);
  }
  function separateLabels() {
    const occupied=[];
    for(const a of actors.values()) {
      if(!a.label?.visible || !a.root.visible) continue;
      fitLabel(a);
      const at=a.root.position.clone().add(a.label.position);
      const depth=-at.clone().applyMatrix4(camera.matrixWorldInverse).z;
      const scale=height/(2*depth*Math.tan(T.MathUtils.degToRad(camera.fov*.5)));
      const ndc=at.project(camera), w=a.label.scale.x*scale;
      const x=ndc.x*width/2+(.5-a.label.center.x)*w;
      let y=ndc.y*height/2;
      for(let i=0;i<3 && occupied.some(b=>Math.abs(x-b.x)<.38*(b.w+w)&&Math.abs(y-b.y)<.26*Math.max(b.w,w));i++){
        const rise=w*.3;
        a.label.position.y+=rise/(scale*Math.hypot(camera.matrixWorld.elements[8],camera.matrixWorld.elements[10]));
        y+=rise;
      }
      occupied.push({x,y,w});
    }
  }
  function project(x,z,offset=0) {
    const bounds=canvas.getBoundingClientRect();
    const p=pos({x,z},offset).project(camera);
    return {x:bounds.left+(1+p.x)*bounds.width/2,y:bounds.top+(1-p.y)*bounds.height/2};
  }
  function pick(clientX,clientY,preferFloor=false,targets=null) {
    const b=canvas.getBoundingClientRect();
    const uv=new T.Vector2((clientX-b.left)/b.width*2-1,1-(clientY-b.top)/b.height*2);
    raycaster.setFromCamera(uv,camera);
    // Labels draw over the models. Pick their central text and health bar so
    // a fighter hidden behind another can still be targeted by touch.
    const live=[...actors.values()].filter(a=>a.unit.hp>0&&!a.unit.escaped);
    const valid=targets && live.filter(a=>targets.some(t=>t.x===a.unit.x&&t.z===a.unit.z));
    if(!preferFloor){
      const label=raycaster.intersectObjects((valid||live).map(a=>a.label),false)
        .find(h=>h.uv.x>.16 && h.uv.x<.84 && h.uv.y>.12 && h.uv.y<.88);
      if(label){
        const {x,z}=(valid||live).find(a=>a.label===label.object).unit;
        return {x,z};
      }
    }
    const hit=!preferFloor&&raycaster.intersectObjects((valid||live).map(a=>a.model),true).find(h=>h.object.isMesh);
    if(hit) {
      let obj=hit.object;
      while(obj&&!obj.userData.actorId)obj=obj.parent;
      if(obj) {
        const {x,z}=actors.get(obj.userData.actorId).unit;
        return {x,z};
      }
    }
    const floor=raycaster.intersectObject(pavingMesh)[0];
    if(!floor)return null;
    const x=Math.floor(floor.uv.x*cols), z=Math.floor((1-floor.uv.y)*rows);
    return x>=0&&x<cols&&z>=0&&z<rows&&tileAt(x,z)?{x,z}:null;
  }
  function place(unit) {
    if(!actors.has(unit.id)) {
      const actor=makeActor(scene,unit.id,costumes,shine,glow);
      actor.model.userData.actorId=unit.id;
      const shadow=new T.Mesh(new T.PlaneGeometry(1.32,.82),new T.MeshBasicMaterial({map:halo,color:0x20172e,opacity:.93,transparent:true,depthWrite:false}));
      shadow.rotation.x=-Math.PI/2;
      shadow.position.y=.019;
      actor.root.add(shadow);
      actors.set(unit.id,actor);
    }
    const a=actors.get(unit.id);
    a.unit=unit;
    a.root.visible=!unit.escaped;
    a.root.position.copy(pos(unit));
    a.model.rotation.y=({silas:1.08,nilia:unit.x>midX?-1.42:1.55,sylvara:1.26,lirien:unit.side==='party'?1.91:-1.03,vask:-.16,mercurial:-1.14,mook1:.35,mook2:-.35,mook3:.72,mook4:-.72})[unit.id];
    if (unit.facing) a.model.rotation.y=Math.atan2(unit.facing.x,unit.facing.z);
    a.setPose(unit.hp>0?'idle':'fall',1);
    const stamp=[unit.hp,unit.side,unit.mindSeized,unit.stunned,unit.offBalance,unit.blinded,unit.suppressed,unit.aiming,unit.channeling,
      unit.reserve,unit.reactionReady,unit.counter,unit.ambush,unit.exposed,unit.charging,unit.riposte,unit.id===selectedId].join('|');
    if(a.stamp!==stamp) {
      if(a.label) {
        a.root.remove(a.label);
        a.label.material.map.dispose();
        a.label.material.dispose();
      }
      a.label=labelFor(unit,unit.id===selectedId);
      a.root.add(a.label);
      a.stamp=stamp;
      fitLabel(a);
    }
    a.label.visible=unit.hp>0;
    const behindWard=unit.id==='nilia'&&(
      preview?.actionId==='angled-ward'&&preview.direction?.z<0&&preview.target.x===unit.x&&preview.target.z===unit.z ||
      snapshot.wards.some(w=>w.direction.z<0&&w.x===unit.x&&w.z===unit.z)
    );
    a.label.center.x=behindWard?(unit.x>midX?1.12:-.12):.5;
  }
  function draw(state,plan,selected) {
    if(disposed)return;
    snapshot=state;preview=plan;selectedId=selected;
    resize();
    showSeals(snapshot.seals||[]);
    for(const [id,actor] of actors)if(!snapshot.units.some(unit=>unit.id===id)) {
      scene.remove(actor.root);
      release(actor.root,shared);
      actors.delete(id);
    }
    for(const unit of snapshot.units) place(unit);
    separateLabels();
    release(selection,shared);
    paintMarks(selection,snapshot,preview,selectedId,resources);
    scene.updateMatrixWorld();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  function frame(now) {
    const seconds=now/1000;
    effects.tick(now);
    for(const mark of seals.children)mark.userData.aura.material.opacity=.48+.15*Math.sin(seconds*2.6+mark.position.x);
    for(const a of actors.values())a.tick(seconds);
    renderer.render(scene,camera);
    loop=requestAnimationFrame(frame);
  }
  resize();
  loop=requestAnimationFrame(frame);
  async function animate(events) {
    release(selection,shared);
    paintMarks(selection,snapshot,null,selectedId,resources);
    await effects.animate(events,snapshot);
  }
  function dispose() {
    disposed=true;
    effects.stop();
    cancelAnimationFrame(loop);
    observer.disconnect();
    key.shadow.dispose();
    scene.background.dispose();
    release(scene,shared);
    for(const asset of shared)asset.dispose();
    renderer.dispose();
  }
  return {adjust,home,draw,animate,pick,project,dispose};
}
