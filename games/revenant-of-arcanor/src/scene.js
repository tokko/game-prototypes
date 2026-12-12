import * as T from 'three';
import {V, joint, haloTexture, release} from './view/sculpt.js';
import {world, buildCity} from './view/city.js';
import {makeActor, labelFor} from './view/actors.js';
import {paintMarks, makeEffects} from './view/effects.js';

export function createScene(canvas, layout) {
  const renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(32,1,.5,80);
  const distance=23;
  scene.fog=new T.Fog(0x736794,distance+4.55,distance+27);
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
  scene.add(new T.HemisphereLight(0xd8ddff,0xa698c7,1.28));
  const key=new T.DirectionalLight(0xffe1c7,2.1);
  key.position.set(-3.5,10,7.5);
  key.target.position.set(3.5,0,5.5);
  key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-7.9,right:7.9,bottom:-8.1,top:8.1,near:.5,far:23});
  key.shadow.mapSize.set(1024,1024);
  key.shadow.bias=-.0005;
  key.shadow.normalBias=.018;
  scene.add(key,key.target);
  const rim=new T.DirectionalLight(0xc5deff,1.32);
  rim.position.set(6,5,-10);
  scene.add(rim);

  const tiles=new Map(layout.tiles.map(tile=>[tile.z*8+tile.x,tile]));
  const tileAt=(x,z)=>tiles.get(Math.round(z)*8+Math.round(x));
  const pos=({x,z},offset=0)=>world(x,z,(tileAt(x,z)?.y||0)+offset);
  const {pavingMesh}=buildCity(scene,layout,mat,shine,glow);
  const actors=new Map(), selection=joint(scene), transient=joint(scene);
  const resources={actors,pos,shine,glow,shared};
  const effects=makeEffects(transient,resources);
  let snapshot, preview, selectedId, width=0, height=0, loop, disposed=false;
  const raycaster=new T.Raycaster();

  function resize() {
    const {clientWidth:w,clientHeight:h}=canvas;
    if(!w||!h||w===width&&h===height)return;
    width=w; height=h;
    renderer.setSize(w,h,false);
    const aspect=w/h, yaw=.105;
    const pitch=T.MathUtils.clamp((8.8/aspect-3.65)/12,.49,.785);
    const vertical=Math.max(8.86/aspect,Math.sin(pitch)*12.35+Math.cos(pitch)*3.5+1.15)
      +T.MathUtils.smoothstep(aspect,.79,1.04)*.84;
    const center=V(3.25,1.68,5.86);
    const dir=V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    camera.position.copy(center).addScaledVector(dir,distance);
    camera.lookAt(center);
    camera.aspect=aspect;
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(vertical/(2*distance)));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    for(const actor of actors.values()) fitLabel(actor);
  }
  function fitLabel(actor) {
    const depth=-actor.root.position.clone().applyMatrix4(camera.matrixWorldInverse).z;
    const w=T.MathUtils.clamp(2*depth*Math.tan(T.MathUtils.degToRad(camera.fov*.5))*81/height,1.42,2.24);
    actor.label.scale.set(w,w*108/320,1);
    actor.label.position.y=1.4*actor.size+.3/Math.cos(camera.rotation.x);
  }
  function project(x,z,offset=0) {
    const bounds=canvas.getBoundingClientRect();
    const p=pos({x,z},offset).project(camera);
    return {x:bounds.left+(1+p.x)*bounds.width/2,y:bounds.top+(1-p.y)*bounds.height/2};
  }
  function pick(clientX,clientY,preferFloor=false) {
    const b=canvas.getBoundingClientRect();
    const uv=new T.Vector2((clientX-b.left)/b.width*2-1,1-(clientY-b.top)/b.height*2);
    raycaster.setFromCamera(uv,camera);
    // Pick the actual character silhouettes first. Transparent glows never
    // obscure a tile. The paving UVs use the authoritative map coordinates.
    const live=[...actors.values()].filter(a=>a.unit.hp>0&&!a.unit.escaped);
    const hit=!preferFloor&&raycaster.intersectObjects(live.map(a=>a.model),true).find(h=>h.object.isMesh);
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
    const x=Math.floor(floor.uv.x*8), z=Math.floor((1-floor.uv.y)*12);
    return x>=0&&x<8&&z>=0&&z<12&&tileAt(x,z)?{x,z}:null;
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
    a.model.rotation.y=({silas:1.08,nilia:unit.x>3.5?-1.42:1.55,sylvara:1.26,lirien:unit.side==='party'?1.91:-1.03,vask:-.16,mercurial:-1.14,mook1:.35,mook2:-.35})[unit.id];
    a.setPose(unit.hp>0?'idle':'fall',1);
    const stamp=[unit.hp,unit.side,unit.mindSeized,unit.stunned,unit.offBalance,unit.blinded,unit.id===selectedId].join('|');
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
      preview?.actionId==='angled-ward'&&preview.direction?.z<0 ||
      snapshot.wards.some(w=>w.direction.z<0&&w.x===unit.x&&w.z===unit.z)
    );
    a.label.center.x=behindWard?(unit.x>3.5?1.12:-.12):.5;
  }
  function draw(state,plan,selected) {
    if(disposed)return;
    snapshot=state;preview=plan;selectedId=selected;
    resize();
    for(const unit of snapshot.units) place(unit);
    release(selection,shared);
    paintMarks(selection,snapshot,preview,selectedId,resources);
    scene.updateMatrixWorld();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  function frame(now) {
    const seconds=now/1000;
    effects.tick(now);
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
  return {draw,animate,pick,project,dispose};
}
