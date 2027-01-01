import * as T from 'three';
import {buildWorld,decks,districts} from './world.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createKyra} from './kyra.js';
import {createPerson,preparePeople} from './people.js';
import {createDragon,createDragonkin,prepareDragons} from './dragon.js';
import {createCombat} from './combat.js';
import {createLight,lightCostume} from './light.js';
import {createAtlas} from './atlas.js';

const $=id=>document.getElementById(id);
const clamp=T.MathUtils.clamp;
const d2=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
const facing=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*Math.min(1,k);
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const step=1/60,jumpSpeed=7.65;
async function boot(){
  const view=$('view'),scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.115,4500);
  const renderer=new T.WebGLRenderer({canvas:view,antialias:true,powerPreference:'high-performance'});
  const query=new URLSearchParams(location.search);
  const touch=query.has('touch')||matchMedia('(pointer: coarse)').matches;
  document.body.classList.toggle('touch',touch);
  renderer.setClearColor(0x282044);
  let dirty=true;
  function resize(){
    dirty=true;
    renderer.setPixelRatio(touch?1:Math.min(window.devicePixelRatio,1.65));
    renderer.setSize(innerWidth,innerHeight,false);
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  }
  window.addEventListener('resize',resize);resize();
  scene.fog=new T.Fog(0xaab4dc,850,3400);
  const loader=new GLTFLoader();
  const painterly=query.has('painterly');
  const bodyReview=query.has('photo')&&query.has('kyra-fit');
  const faceProfile=query.has('kyra-face');
  const componentReview=query.has('photo')&&(faceProfile||['kyra-components','kyra-style','kyra-soft'].some(key=>query.has(key)));
  const componentFolder=faceProfile||query.has('kyra-soft')?'soft-fit':query.has('kyra-style')?'style-pass':'component-pass';
  const finishedReview=query.has('kyra-finished');
  const portraitReview=query.has('kyra-portrait');
  const portraitClose=(portraitReview||componentReview)&&query.has('close');
  $('status').textContent='Gathering the expedition…';
  async function loadModel(path,label){
    const url=new URL(path,import.meta.url).href;
    try{
      return await loader.loadAsync(url);
    }catch(error){
      const status=error.response?.status;
      if(!(error instanceof TypeError||status===408||status===429||status>=500)){
        throw new Error(`Couldn’t load ${label}.`,{cause:error});
      }
    }
    $('status').textContent=`Connection interrupted. Retrying ${label}…`;
    await new Promise(resolve=>setTimeout(resolve,750));
    try{
      return await loader.loadAsync(url);
    }catch(error){
      throw new Error(`Couldn’t download ${label}. Check your connection and try again.`,{cause:error});
    }
  }
  async function loadEnvironment(){
    const root='./art/painterly/environment/';
    const textures=new T.TextureLoader();
    async function stoneMap(file,colorSpace){
      const map=await textures.loadAsync(root+'materials/'+file);
      map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=colorSpace;
      return map;
    }
    const maps=Promise.all([stoneMap('stone-color.webp',T.SRGBColorSpace),stoneMap('stone-roughness.webp',T.NoColorSpace)])
      .then(([color,roughness])=>({color,roughness})).catch(error=>console.warn('Painted stone maps unavailable',error));
    const props=new Map();
    const districts=['skyway','islands','cavern','mansion','barrier','square','lower'];
    await Promise.all([
      ['cafe-kit/cafe-kit.glb'],['chute-kit/chute-kit.glb'],['generated-prop/fungus.glb','Fungus'],
      ...districts.map(id=>[`districts/${id}/${id}.glb`])
    ].map(async ([path,rootName])=>{
      try{
        const label=path.split('/').at(-2).replaceAll('-',' ');
        const {scene}=await loadModel(root+path,`${label} geometry`);
        if(rootName)props.set(rootName,scene);
        else for(const node of scene.children)props.set(node.name,node);
      }catch(error){console.warn(`${path} unavailable`,error);}
    }));
    return {maps:await maps,props};
  }
  const [kyra,people,faces,dragons,fit,gameplayAppearance,environment]=await Promise.all([...['kyra','people','faces','dragon'].map(async name=>{
    let path='./art/characters/'+name+'.glb';
    if(name==='kyra'&&(finishedReview||portraitReview)){
      path='./art/painterly/kyra/'+(portraitReview?'refitted':'finished')+'/kyra.glb';
    }
    const asset=await loadModel(path,{kyra:'Kyra',people:'the city characters',faces:'the character faces',dragon:'the dragon'}[name]);
    return name==='kyra'?asset:asset.scene;
  }),componentReview?loader.loadAsync('./art/painterly/kyra/'+componentFolder+(faceProfile?'/kyra-profile.glb':'/kyra-full.glb')):
    bodyReview?loader.loadAsync('./art/painterly/body/volume-50/kyra-base.glb'):null,
    painterly&&!finishedReview&&!portraitReview&&!componentReview&&!bodyReview?
      loadModel('./art/painterly/kyra/soft-fit/kyra-profile.glb','Kyra’s new appearance'):null,
    painterly?loadEnvironment():{}]);
  preparePeople(people,faces);
  prepareDragons(dragons);
  $('status').textContent='Growing the city in crystal…';
  const world=buildWorld(scene,{painterly,...environment}),hero=createKyra({...kyra,appearance:gameplayAppearance}),combat=createCombat(scene);
  scene.add(hero.root);
  const {light,paint}=createLight(renderer,scene,camera,world,{painterly,mobile:touch});
  hero.root.traverse(lightCostume);
  if(fit){
    fit.scene.traverse(node=>{
      if(node.isMesh){node.castShadow=true;node.receiveShadow=true;node.frustumCulled=false}
    });
    const mixer=new T.AnimationMixer(fit.scene);
    mixer.clipAction(T.AnimationClip.findByName(fit.animations,'Idle')).play();
    mixer.setTime(.65);
    scene.add(fit.scene);
  }
  const player={x:0,y:0,z:0,yaw:0,pitch:0,hp:100,mana:100,speed:0,vy:0,action:'idle',phase:0,grounded:true};
  const p=player,prev=vec(),held=new Set();
  const touchHeld=new Set(),touchTapped=new Set();
  const movementStick=touch?createStick($('touch-move')):null;
  const cameraStick=touch?createStick($('touch-look')):null;
  let touchRun=false;
  let time=0,deck='home',current,story='departure',weather='day',ride=null,chute=null,disguise=false,seated=false;
  let yaw=0,pitch=0,distance=3.2,shoulder=.55,drag=null,photo=query.has('photo');
  let hidden=false,hit=0,focus=null,noticeUntil=0,interact=null,death=0,opening=0,aim=false,posing=false;
  let lastZone='',lastHint='',landmark='';
  const atlas=createAtlas(world,travel,board,resetInput);
  const shadeCanvas=document.createElement('canvas');
  shadeCanvas.width=shadeCanvas.height=96;
  const shade=shadeCanvas.getContext('2d'),penumbra=shade.createRadialGradient(48,48,1,48,48,47);
  for(const [x,a] of [[0,1],[.28,.92],[.7,.34],[1,0]])penumbra.addColorStop(x,'rgba(255,255,255,'+a+')');
  shade.fillStyle=penumbra;shade.fillRect(0,0,96,96);
  const shadowMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadeCanvas),color:0x0b0124,transparent:true,opacity:.74,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const ellipse=new T.CircleGeometry(1,16);ellipse.rotateX(-Math.PI/2);
  function shadow(owner,size){
    const base=new T.Mesh(ellipse,shadowMat);base.scale.set(size*1.54,1,size*1.15);scene.add(base);owner.shadow=base;
  }
  shadow(hero,.46);
  const extras=[...world.people,...world.enemies];
  const passengers=['gentleman','lady'].map((role,i)=>{const a=createPerson(role,i+1);a.root.traverse(lightCostume);a.root.scale.setScalar(1.24);scene.add(a.root);return a});
  function createStick(pad){
    const axis=new T.Vector2();
    let pointer=null;
    function move(e){
      const rect=pad.getBoundingClientRect(),radius=(rect.width-42)*.5;
      const x=e.clientX-rect.left-rect.width*.5,y=e.clientY-rect.top-rect.height*.5;
      const distance=Math.hypot(x,y),amount=clamp((distance/radius-.16)/.84,0,1);
      const scale=distance?amount/distance:0;
      axis.set(x*scale,y*scale);
      pad.style.setProperty('--stick-x',`${axis.x*radius}px`);
      pad.style.setProperty('--stick-y',`${axis.y*radius}px`);
    }
    function reset(){
      const previous=pointer;
      pointer=null;axis.set(0,0);
      if(previous!==null&&pad.hasPointerCapture(previous))pad.releasePointerCapture(previous);
      pad.style.removeProperty('--stick-x');pad.style.removeProperty('--stick-y');
    }
    pad.onpointerdown=e=>{
      if(pointer!==null||e.button!==0)return;
      e.preventDefault();pointer=e.pointerId;
      pad.setPointerCapture(pointer);move(e);
    };
    pad.onpointermove=e=>{if(e.pointerId===pointer)move(e)};
    pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(e.pointerId===pointer)reset()};
    return {axis,reset};
  }
  function resetInput(){held.clear();touchHeld.clear();touchTapped.clear();movementStick?.reset();cameraStick?.reset();drag=null}
  function say(name,words,duration=5){
    noticeUntil=time+duration;$('speaker').textContent=name;$('line').textContent=words;
  }
  function showAreas(){world.show(deck,p,story,ride,chute)}
  function resetCombat(){
    combat.reset();focus=null;death=0;hit=0;aim=false;opening=0;
    Object.assign(p,{action:'idle',hp:100,mana:100,phase:0,vy:0,speed:0,grounded:true});
  }
  function placeAt(x,y,z){
    Object.assign(p,{x,y,z});prev.set(x,y,z);
  }
  function arrival(){
    deck=ride.to;ride=null;resetCombat();yaw=p.yaw=0;pitch=-.06;distance=3.6;shoulder=.55;
    placeAt(...world.stops[deck]);showAreas();weather=deck.startsWith('island')?'sunset':'day';
    say(districts[deck],'You’ve arrived. The platform is behind you.',3);
    current=world.marks.get(({island0:'overlook',island1:'docks',island2:'observatory',home:'station',farms:'tavern',works:'factory'})[deck]);
    lastZone='';
  }
  function board(route,t=0){
    resetInput();resetCombat();seated=disguise=false;chute=null;
    ride={...route,t,metro:route.id.startsWith('subway')};deck=route.from;
    weather=ride.metro?'day':'sunset';yaw=pitch=0;
    Object.assign(p,world.train.pose(route.id,t));prev.set(p.x,p.y,p.z);showAreas();lastZone='';
  }
  function travel(mark){
    if(!mark)return;
    current=mark;posing=false;dirty=true;
    history.replaceState(null,'',location.pathname+location.search+'#'+mark.id);
    ride=chute=null;noticeUntil=0;opening=0;lastZone='';resetInput();resetCombat();
    seated=disguise=mark.id==='cafe';
    story=['dragon','barrier','rooftops'].includes(mark.id)?'invasion':'departure';
    weather=mark.id==='dragon'?'storm':story==='invasion'?'barrier':mark.id==='overlook'||mark.id==='cafe'?'sunset':'day';
    for(const a of world.enemies)Object.assign(a,a.start,{action:'idle',phase:0,hp:a.maxHp,speed:0});
    if(mark.id==='skyway'){board(world.train.routes[1],world.train.highlight);return}
    deck=mark.zone.deck;placeAt(mark.x,mark.y,mark.z);showAreas();
    yaw=p.yaw=mark.yaw;pitch=p.pitch=mark.pitch;distance=mark.distance;shoulder=mark.shoulder;
    if(seated)p.yaw=-.81;
    if(mark.id==='overlook'){placeAt(mark.x+.12,mark.y,mark.z+.81);yaw=.172;pitch=.022;distance=4.57;shoulder=1.28}
    if(mark.id==='cafe'){pitch=.035;distance=.855;shoulder=.54;yaw=-.106}
    if(mark.id==='chutes'){distance=3.31;shoulder=1.69;p.yaw=.082;pitch=.031;yaw=.025}
    if(mark.id==='tavern'){pitch=.008;yaw=-.042;distance=3.46}
    if(mark.id==='crossing'){distance=1.38;shoulder=.69;pitch=.006;yaw=-.094}
    if(mark.id==='barrier'){pitch=.28;shoulder=-.84;distance=3.86}
    if(mark.id==='mansion'){distance=2.83;shoulder=-.96;pitch=.12}
    if(mark.id==='dragon'){distance=.96;shoulder=.538;yaw=p.yaw=-.018}
    if([2,3,4,8,10].includes(mark.frame))p.speed=2.2;
    if(['mansion','crossing','dragon'].includes(mark.id))opening=1.35;
    if(opening)combat.enter?.(({mansion:'guard',crossing:'sword',dragon:'shoot'})[mark.id],p,
      world.enemies.filter(a=>a.zone.visible&&d2(a,p)<65));
  }
  function transport(x,z,toY,to,exitZ){
    resetCombat();resetInput();seated=disguise=false;
    chute={x,z,to,from:p.y,toY,exitZ,sx:p.x,sz:p.z,t:0,duration:Math.abs(toY-p.y)>7?2.45:1.75};
    yaw=p.yaw=0;pitch=-.13;distance=3.4;shoulder=.45;
  }
  function chuteStep(dt){
    const c=chute,t=c.t=Math.min(1,c.t+dt/c.duration),enter=smooth(t/.16),exit=smooth((t-.8)/.2);
    const fall=clamp((t-.17)/.63,0,1);
    const eased=c.from>c.toY?smooth(fall**1.25):smooth(fall**.8);
    p.x=T.MathUtils.lerp(c.sx,c.x,enter);p.z=T.MathUtils.lerp(c.sz,c.z,enter)+(c.exitZ-c.z)*exit;
    // The mouth catches her before the shaft accelerates her. Arc back over
    // the receiving lip on ejection so neither boot passes through the stone.
    p.y=T.MathUtils.lerp(c.from,c.toY,eased)+1.11*(Math.sin(Math.PI*enter)+Math.sin(Math.PI*exit));
    if(t>=1){
      deck=c.to;chute=null;lastZone='';
      current=[...world.marks.values()].find(m=>m.zone.deck===deck&&m.id!=='skyway')||current;
      say('Chute landing',districts[deck],2);showAreas();
      const floor=world.surface(p.x,p.z,c.toY);
      if(Number.isFinite(floor))p.y=floor;
    }
  }
  function nearest(){
    if(chute||death)return null;
    if(ride)return {text:'Arrive at '+districts[ride.to],use:arrival};
    const stop=world.stops[deck];
    if(stop&&Math.abs(p.y-stop[1])<1.2&&Math.abs(p.x-stop[0])<21&&Math.abs(p.z-stop[2])<3.6)
      return {text:'Board the Skyway',use:()=>atlas.routes(deck)};
    const i=decks.indexOf(deck);
    if(i>=0&&Math.abs(p.y+22*i)<1)for(const dir of [-1,1]){
      const x=-2.4*dir;if(i+dir<0||i+dir>=5)continue;
      if(Math.abs(p.x-x)<2.05&&Math.abs(p.z-57)<4.5)return {text:(dir===1?'Descend to ':'Rise to ')+districts[decks[i+dir]],use:()=>transport(x,57,-22*(i+dir),decks[i+dir],60.75)};
    }
    if(deck==='home')for(const [x,y,to,exitZ] of [[69,-16,-22,-32.25],[75,-22,-16,-39]]){
      if(Math.abs(p.x-x)<2.1&&Math.abs(p.z+36)<4.5&&Math.abs(p.y-y)<.7)
        return {text:y===-16?'Descend to the street':'Rise to Greg’s landing',use:()=>transport(x,-36,to,deck,exitZ)};
    }
    if(deck==='crown'&&p.z< -140&&Math.abs(p.x)<28&&story==='invasion'&&world.enemies.find(a=>a.role==='dragon').hp<=0)
      return {text:'Return for the departure',use:()=>travel(world.marks.get('pioneer'))};
    if(deck==='crown'&&Math.hypot(p.x-34,p.z+17)<1.3&&!seated)
      return {text:'Take the seat across from the house',use:()=>travel(world.marks.get('cafe'))};
    let best=null,rank=Infinity;
    for(const a of [...world.notes,...world.people]){
      if(!a.zone.visible||Math.abs(a.y-p.y)>1.9||(!a.line&&typeof a.body!=='string'))continue;
      const d=d2(a,p),score=d-(a.line?1.15:0);
      if(d>(a.role==='june'?3.45:2.85)||score>=rank)continue;
      rank=score;const name=a.name||a.title||a.role[0].toUpperCase()+a.role.slice(1);
      best={text:(a.line?'Talk · ':'Examine · ')+name,use:()=>say(name,a.line||a.body,6)};
    }
    return best;
  }
  function look(dx,dy){dirty=true;yaw-=dx;pitch=clamp(pitch-dy,ride?-.64:-1.14,ride?.64:1.04)}
  function inputDown(e){
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    dirty=true;
    if(e.code==='KeyM'||e.key==='?'||e.code==='Escape'){
      e.preventDefault();if(e.repeat)return;
      if(atlas.panel.open)atlas.panel.close();
      else if(e.code==='KeyM')atlas.atlas();
      else if(photo)photo=false;
      else atlas.guide();
      return;
    }
    if(atlas.panel.open)return;
    if(e.code==='KeyH'&&!e.repeat)hidden=!hidden;
    if(e.code==='KeyP'&&!e.repeat){photo=!photo;resetInput()}
    if(e.code==='KeyK'&&!e.repeat){
      paint();
      atlas.print(view.toDataURL('image/png'),ride?'skyway':current.id);
    }
    if(e.code==='KeyE'&&!e.repeat&&!photo){nearest()?.use();return}
    if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();
    held.add(e.code);
  }
  window.addEventListener('keydown',inputDown);
  window.addEventListener('keyup',e=>held.delete(e.code));
  window.addEventListener('blur',resetInput);
  window.addEventListener('hashchange',()=>travel(world.marks.get(location.hash.slice(1))));
  if(touch){
    $('touch-run').onclick=e=>{
      touchRun=!touchRun;
      e.currentTarget.setAttribute('aria-pressed',String(touchRun));
    };
    for(const button of $('touch').querySelectorAll('[data-key]')){
      const code=button.dataset.key;
      if(code==='KeyE'){
        button.onclick=()=>nearest()?.use();
        continue;
      }
      let pointer=null;
      button.onpointerdown=e=>{
        if(e.button!==0||pointer!==null)return;
        e.preventDefault();
        pointer=e.pointerId;
        button.setPointerCapture(pointer);
        if(code!=='Space')touchHeld.add(code);
        touchTapped.add(code);
      };
      button.onlostpointercapture=e=>{
        if(pointer!==e.pointerId)return;
        pointer=null;
        touchHeld.delete(code);
      };
    }
  }
  view.oncontextmenu=e=>e.preventDefault();
  view.onpointerdown=e=>{
    if(drag&&e.button!==2)return;
    view.setPointerCapture(e.pointerId);view.focus();
    if(e.button===2)held.add('Mouse2');
    else drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
  };
  view.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)>1)drag.moved=true;
    look(dx*.004,dy*.004);drag.x=e.clientX;drag.y=e.clientY;
  };
  view.onpointerup=e=>{
    if(e.button===2)held.delete('Mouse2');
    else if(drag?.id===e.pointerId){
      if(e.pointerType!=='touch'&&!drag.moved&&!photo)held.add('Slash');
      drag=null;
    }
  };
  view.onpointercancel=e=>{if(drag?.id===e.pointerId)drag=null};
  view.onwheel=e=>{dirty=true;distance=clamp(distance+e.deltaY*.004,1.45,7)};
  const down=code=>held.has(code)||touchHeld.has(code)||touchTapped.has(code)?1:0;
  function walkPeople(dt){
    for(const a of world.people){
      if(!a.zone.visible||!a.path?.length||d2(a,p)>55)continue;
      const [x,z]=a.path[a.way],dx=x-a.x,dz=z-a.z,d=Math.hypot(dx,dz);
      if(d<.08){a.way=(a.way+1)%a.path.length;continue}
      const h=world.surface(a.x,a.z,a.y);if(Math.abs(h-a.y)<.45)a.y=h;
      a.yaw=facing(a.yaw,Math.atan2(-dx,-dz),dt*6);
      a.speed=1.1;a.x+=dx*dt*a.speed/d;a.z+=dz*dt*a.speed/d;
    }
  }
  function tick(dt){
    time+=dt;prev.set(p.x,p.y,p.z);
    hit=Math.max(hit-dt*1.35,0);
    if(death){if((death-=dt)<=0)travel(current);return}
    const cameraAxis=cameraStick?.axis,lookAmount=cameraAxis?.length()??0;
    const lookX=1.95*(down('ArrowRight')-down('ArrowLeft'))+2.35*lookAmount*(cameraAxis?.x??0);
    const lookY=1.3*(down('ArrowDown')-down('ArrowUp'))+1.6*lookAmount*(cameraAxis?.y??0);
    if(lookX||lookY)look(lookX*dt,lookY*dt);
    if(chute){chuteStep(dt);showAreas();return}
    if(ride){
      ride.t=Math.min(1,ride.t+dt/ride.duration);
      Object.assign(p,world.train.pose(ride.id,ride.t));
      if(ride.t>=1)arrival();
      showAreas();return;
    }
    const moveAxis=movementStick?.axis;
    const f=down('KeyW')-down('KeyS')-(moveAxis?.y??0),s=down('KeyD')-down('KeyA')+(moveAxis?.x??0),mag=Math.hypot(s,f);
    const input={guard:down('KeyG'),cast:down('KeyQ'),sword:down('KeyF')||down('Slash'),shoot:down('KeyR')||down('Mouse2'),aim:down('KeyX')};
    held.delete('Slash');
    const fighting=input.guard||input.cast||input.sword||input.shoot||input.aim;
    if(fighting||mag||down('Space')){
      if(seated){distance=3.1;shoulder=.53}
      if(mag&&Math.abs(shoulder-.55)>.01){
        shoulder=T.MathUtils.lerp(shoulder,.55,dt*3);
      }
      if(distance<2&&['dragon','crossing'].includes(current.id)&&mag&&!fighting){distance=3.15;shoulder=.55}
      opening=0;seated=false;
    }
    if(opening>0){
      opening-=dt;
      if(current.id==='mansion')input.guard=true;
      if(current.id==='dragon')input.aim=true;
      if(current.id==='crossing'&&opening>1.3)input.sword=true;
    }
    if(fighting||opening>0)p.yaw=yaw;
    aim=!!(input.aim||input.shoot||input.cast);
    p.pitch=pitch;
    const sprint=held.has('ShiftLeft')||held.has('ShiftRight');
    const velocity=Math.min(mag,1)*(input.guard?2.1:sprint?8.6:touchRun?4.15:1.78);
    p.speed=T.MathUtils.lerp(p.speed,velocity,Math.min(1,dt*15));
    if(mag){
      const dx=(s*Math.cos(yaw)-f*Math.sin(yaw))/mag,dz=(-s*Math.sin(yaw)-f*Math.cos(yaw))/mag;
      if(!fighting)p.yaw=facing(p.yaw,Math.atan2(-dx,-dz),dt*16);
      world.move(p,dx*p.speed*dt,dz*p.speed*dt);
    }
    const jump=held.delete('Space')||touchTapped.has('Space');
    if(jump&&p.grounded){p.vy=jumpSpeed;p.grounded=false}
    if(!p.grounded){
      p.vy-=21*dt;p.y+=p.vy*dt;
      const ground=world.surface(p.x,p.z,p.y);
      if(p.vy<0&&p.y<=ground){p.y=ground;p.grounded=true;p.vy=0}
    }
    if(!deck.startsWith('island')&&p.x>6&&p.x<20&&p.z>39&&p.z<67){
      const i=clamp(Math.round(-p.y/22),0,4);if(deck!==decks[i]){deck=decks[i];lastZone=''}
    }
    if(deck==='crown'&&story==='invasion')weather=p.z< -120?'storm':'barrier';
    showAreas();walkPeople(dt);
    const before=p.hp;
    const nearby=world.enemies.filter(a=>a.zone.visible&&d2(a,p)<65);
    focus=combat.tick(p,nearby,input,world,dt,time);
    if(p.hp<before)hit=.8;
    if(!focus&&p.hp>0)p.hp=Math.min(100,p.hp+dt*1.8);
    if(!p.hp){death=2;say('Kyra Zorantis','Returning to '+current.label+'…',2)}
  }
  function lights(){
    const cave=ride?ride.metro||Math.abs(p.x)<167&&p.z<100:decks.indexOf(deck)>0;
    const inside=deck==='crown'&&Math.abs(p.x+78)<22&&Math.abs(p.z+53)<23;
    light(p,cave,weather,inside,ride);
    // Outside light remains visible through the tunnel mouth on the way out.
    world.areas.sky.group.visible=!cave||!!(ride&&!ride.metro&&Math.abs(p.x)>110);
    renderer.setClearColor(cave?scene.fog.color:0x493877);
  }
  function actors(t,dt){
    for(const a of extras){
      const active=a.zone.visible&&d2(a,p)<(a.role==='dragon'?94:49)&&Math.abs(a.y-p.y)<17;
      if(!active){if(a.body){a.body.root.visible=false;a.body.shadow.visible=false}continue}
      if(!a.body){
        a.body=a.role==='dragon'?createDragon():a.role==='dragonkin'?createDragonkin():createPerson(a.role,a.variant||0);
        a.body.root.traverse(lightCostume);scene.add(a.body.root);shadow(a.body,a.role==='dragon'?6:.37);
      }
      const m=a.body;m.root.visible=true;m.root.position.set(a.x,a.y,a.z);
      const downed=a.role==='bandit'&&a.action==='fall'?smooth(a.phase):0;
      m.root.rotation.set(-1.55*downed,a.yaw,0,'YXZ');
      if(a.scale)m.root.scale.setScalar(a.scale);
      m.root.position.y+=downed*.17;
      m.shadow.visible=true;m.shadow.position.set(a.x,a.y+.048,a.z);
      m.update({time:t,dt,speed:a.speed||0,action:a.speed&&a.action==='idle'?'walk':a.action,phase:a.phase||0});
    }
    for(const [i,m] of passengers.entries()){
      m.root.visible=!ride&&!chute&&decks.includes(deck)&&Math.abs(p.z-57)<38&&Math.abs(p.x)<35;
      if(!m.root.visible)continue;
      const f=((t*.19+(i?3.68/19:1-2.02/19))%1);
      m.root.position.set(i?2.4:-2.4,-22*decks.indexOf(deck)+(i?f:1-f)*19-1,57);
      m.root.rotation.y=i?-.57:3.96;m.update({time:t,dt,action:i?'chute':'descend'});
    }
  }
  function cameraPose(at){
    const terrace=deck==='island0'&&!ride&&p.z<668;
    const fov=terrace?53:current.id==='dragon'&&distance<1.6&&!ride?57:55;
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
    if(ride){
      const rot=new T.Quaternion().setFromEuler(new T.Euler(p.pitch,p.yaw,p.roll,'YXZ'));
      const eye=vec(.8676448163,1.4321020763,1.9340401000),lookAt=vec(2.1744420019,1.3076199086,-5.6743564471).sub(eye);
      camera.position.copy(eye).applyQuaternion(rot).add(at);
      lookAt.applyEuler(new T.Euler(pitch,yaw,0,'YXZ')).applyQuaternion(rot).add(camera.position);
      camera.up.set(0,1,0);camera.lookAt(lookAt);return
    }
    camera.up.set(0,1,0);
    const shaft=chute?smooth(chute.t/.13)*smooth((1-chute.t)/.16):0;
    const tilt=chute?T.MathUtils.lerp(pitch,chute.from>chute.toY?-.55:.28,shaft*smooth((chute.t-.13)/.13)):pitch;
    const forward=vec(-Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),-Math.cos(yaw)*Math.cos(tilt));
    let aimHeight=1.38;
    if(seated)aimHeight=1.16;
    else if(terrace)aimHeight=2.02;
    else if(current.id==='barrier')aimHeight=1.22;
    else if(current.id==='tavern')aimHeight=1.51;
    else if(current.id==='mansion'&&opening>0)aimHeight=1.15;
    else if(current.id==='crossing'&&opening>0)aimHeight=1.14;
    else if(current.id==='dragon'&&opening>0)aimHeight=1.4;
    const aimAt=at.clone().add(vec(0,aimHeight,0));
    const desired=aimAt.clone().addScaledVector(forward,-T.MathUtils.lerp(distance,1.47,shaft)).addScaledVector(vec(Math.cos(yaw),0,-Math.sin(yaw)),shoulder);
    desired.y=Math.max(at.y+.64,desired.y);
    const limit=chute||seated?1:world.cameraObstruction(aimAt,desired,.12);
    camera.position.copy(aimAt).lerp(desired,Math.max(.09,limit-.013));
    // When masonry forces the camera against her back, see over the shoulder
    // instead of letting the braid fill the frame at a stair landing.
    const tight=smooth((.94-camera.position.distanceTo(aimAt))/.58);
    if(tight&&!seated){
      const high=camera.position.clone().add(vec(0,.82*tight,0));
      camera.position.lerp(high,world.cameraObstruction(camera.position,high,.12));
      forward.y-=.34*tight;
    }
    camera.lookAt(camera.position.clone().add(forward));
  }
  function hud(){
    $('hud').hidden=hidden||photo;if(hidden||photo)return;
    $('touch').hidden=!touch;
    const district=ride?'Skyway  •  '+Math.round(ride.t*100)+'%':districts[deck];
    if(!ride){
      const inHub=!deck.startsWith('island')&&Math.abs(p.z-54)<17&&Math.abs(p.x)<20;
      let best=inHub?9:38;landmark=deck.startsWith('island')?'Skyway platform':inHub?'Skyway interchange':'Crystal quarter';
      for(const m of world.marks.values()){
        if(!m.zone.visible||m.id==='skyway'||m.id==='pioneer-cabin'&&story==='invasion')continue;
        const d=d2(m,p);if(d<best){best=d;landmark=m.label}
      }
    }else landmark='To '+districts[ride.to];
    if(lastZone!==district+landmark){
      $('district').textContent=district;$('landmark').textContent=landmark;lastZone=district+landmark;
    }
    $('hp').style.transform='scaleX('+p.hp/100+')';$('mana').style.transform='scaleX('+p.mana/100+')';
    $('damage').style.opacity=hit;$('aim').hidden=!aim||!!ride;
    $('message').hidden=time>noticeUntil||!noticeUntil;
    $('focus').hidden=!focus||!focus.hp;
    if(focus){$('foe').textContent=focus.role;$('enemy').style.transform='scaleX('+focus.hp/focus.maxHp+')'}
    interact=nearest();const label=interact?.text||'';
    if(lastHint!==label){
      lastHint=label;$('hint').hidden=!label;
      if(touch){
        $('hint').textContent=label;
        $('touch').querySelector('[data-key="KeyE"]').hidden=!label;
      }else{
        const key=document.createElement('kbd');key.textContent='E';$('hint').replaceChildren(key,label);
      }
    }
  }
  function draw(dt,alpha){
    const at=prev.clone().lerp(p,ride?1:alpha);
    const showFit=!!fit&&photo&&current.id==='overlook';
    const showFinished=(finishedReview||portraitReview)&&photo&&current.id==='overlook';
    hero.root.position.copy(at);
    hero.root.rotation.set(ride?p.pitch:0,showFinished?2.84:p.yaw,ride?p.roll:0,'YXZ');
    const action=ride?'ride':chute?'chute':seated?'sit':p.action;
    const lookUp=weather==='barrier'&&!ride?smooth((pitch+.03)/.32):0;
    const jumpPhase=clamp((1-p.vy/jumpSpeed)*.5,0,1);
    const pose={time,dt,speed:showFinished?0:p.speed,action,phase:p.phase,disguise,grounded:p.grounded,lookUp,jumpPhase};
    // Enter the walking cycle on the foot that carries each arrival.
    if(!posing)pose.stride=({overlook:.62,chutes:.115,tavern:.565,barrier:.21,pioneer:.074})[current.id];
    hero.update({...pose,reset:!posing});posing=true;
    hero.shadow.visible=!ride&&!chute&&p.grounded;hero.shadow.position.copy(at);hero.shadow.position.y+=.045;
    hero.root.visible=!showFit;
    if(fit)fit.scene.visible=showFit;
    cameraPose(at);
    if(showFit||showFinished){
      if(showFit){fit.scene.position.copy(at);fit.scene.rotation.y=2.84}
      camera.position.copy(at).add(portraitClose?vec(.38,1.58,.81):vec(1.05,1.52,2.52));
      camera.lookAt(at.clone().add(portraitClose?vec(0,1.48,.05):vec(-.66,.97,.05)));
    }
    lights();actors(time,dt);world.animate(time,camera,weather,ride);
    combat.render(p,hero,time);hud();
    paint();
  }
  const first=world.marks.get(location.hash.slice(1))||world.marks.get('skyway');
  travel(first);
  let last=performance.now(),accumulator=0;
  function loop(now){
    const elapsed=clamp((now-last)/1000,0,.14);last=now;
    const paused=photo||atlas.panel.open;
    if(!paused){
      accumulator+=elapsed;
      while(accumulator>=step){tick(step);touchTapped.clear();accumulator-=step}
    }
    if(!paused||dirty){draw(paused?0:elapsed,paused?1:accumulator/step);dirty=false}
    requestAnimationFrame(loop);
  }
  draw(0,1);$('loading').hidden=true;view.focus();requestAnimationFrame(loop);
}
boot().catch(error=>{
  $('status').textContent=error.message;
  $('retry').hidden=false;
  $('retry').onclick=()=>location.reload();
  console.error(error);
});
