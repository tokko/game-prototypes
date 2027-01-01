import * as T from '../vendor/three.module.min.js';
import {group,ball,cyl,box,rod,ring,bake,glow,lights} from './craft.js';
import {landing} from './building.js';
import {crawler,figure} from './actors.js';
import {bearing,clamp} from './world.js';
export function createView(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(69,1,.04,48);
 scene.background=new T.Color(0x0b1214);
 scene.add(camera);
 const floors=[landing(scene,0),landing(scene,1)];
 const crawl=crawler(scene),shade=figure(scene,'shade'),girl=figure(scene,'child'),impostor=figure(scene,'glass');
 const caretaker=figure(scene,'warden'),ghost=figure(scene,'glass'),copy=figure(scene,'glass');
 function feed(w,h,mirror=false){
  const rt=new T.WebGLRenderTarget(w,h);
  rt.texture.colorSpace=T.SRGBColorSpace;
  if(mirror){rt.texture.repeat.x=-1;rt.texture.offset.x=1}
  const mat=new T.MeshBasicMaterial({map:rt.texture});
  return {rt,mat,cam:new T.PerspectiveCamera(65,w/h,.05,60)}
 }
 const glass=feed(640,350,true),security=feed(448,268);
 const mirror=new T.Mesh(new T.PlaneGeometry(2.55,1.39),glass.mat);
 mirror.position.set(9.751,1.84,5);mirror.rotation.y=-Math.PI/2;floors[0].root.add(mirror);
 const mirrorBounds=new T.Box3().setFromObject(mirror),frustum=new T.Frustum(),clip=new T.Matrix4();
 const screens=floors.map(f=>{const screen=new T.Mesh(new T.PlaneGeometry(1.16,.71),security.mat);f.monitor.add(screen);return screen});
 const film=group(camera,.204,-.196,-.36);
 cyl(film,0x15191a,0,0,0,.052,.291,4).rotation.x=Math.PI/2;
 for(let i=0;i<4;i++)ring(film,0x736b55,0,0,-.153+i*.014,.055,.064);
 for(let i=0;i<4;i++)ball(film,0x3e382e,-.034,-.012,.03+i*.032,.074,.11,.056,7);
 ball(film,0x443b2e,.062,-.017,.053,.138,.152,.162,7);
 rod(film,0x273945,[.075,-.025,.092],[.196,-.147,.291],.082,7,1.4);
 bake(film);
 const silver=group(camera,.227,-.25,-.36);
 rod(silver,0xcbc4a4,[0,0,0],[0,.24,0],.014);rod(silver,0xcbc4a4,[-.06,.18,0],[.06,.18,0],.013);
 const washer=ring(scene,0xe3cf9f,0,0,0,.056,.18);
 const post=group(scene);
 box(post,0xb7e5df,0,.31,0,.047,.61,.038,4);
 box(post,0xacc7ce,0,.436,0,.316,.044,.041,4);
 ring(post,0xcacfeb,0,.436,0,.097,.107);
 ball(post,0xbafbf4,0,.436,0,.073,.073,.072,6);
 glow(post,0,.44,0,0xa5fff1,1.29,.57);bake(post);
 const shadow=ball(floors[1].root,0x0c0d0e,-7.95,.016,4.92,2.1,.033,.69);
 const light=lights;
 let quality=1;
 function resize(){
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  const maxRatio=Math.min(1.75,1420/innerWidth,Math.sqrt(1120000/(innerWidth*innerHeight)),devicePixelRatio);
  renderer.setPixelRatio(maxRatio*quality);
  renderer.setSize(innerWidth,innerHeight,false)
 }
 // Keep the HUD at native resolution. Allow short hitches before reducing
 // scene resolution and require several fast samples before restoring it.
 let start=0,frames=0,fast=0,last=0;
 function pace(now){
  if(!last||now-last>500){start=now;frames=0;fast=0}
  last=now;
  frames++;
  if(now-start<1800)return;
  const fps=1000*(frames-1)/(now-start);
  frames=1;start=now;
  fast=fps>56?fast+1:0;
  const next=clamp(quality+(fps<43?-.125:fast>=3?.125:0),.625,1);
  if(next!==quality){quality=next;fast=0;resize()}
  return Math.round(fps)
 }
 resize();
 function cast(target,cam){
  renderer.setRenderTarget(target);renderer.render(scene,cam);renderer.setRenderTarget(null)
 }
 function reflect(s,y){
  const {p,t}=s,d=9.751-p.x,cam=glass.cam;
  cam.position.set(19.502-p.x,y,p.z);cam.rotation.set(0,Math.PI/2,0);
  cam.projectionMatrix.makePerspective(p.z-6.275,p.z-3.725,2.535-y,1.145-y,d+.017,48);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  caretaker.root.visible=s.mirror<2;
  caretaker.root.position.set(s.mirror?7.62:p.x,0,s.mirror?5:p.z);
  caretaker.root.rotation.y=s.mirror?-Math.PI/2:-s.p.yaw;
  caretaker.pose(s.mirror?0:t,0,s.mirror?.57:0);caretaker.head.rotation.x=s.mirror?-.19:s.p.pitch;
  ghost.root.visible=s.mirror>=3;
  const close=s.mirror>=4,advance=clamp((s.pressure-3.6)*.52,0,1);
  ghost.root.position.set(close?8.966:3.98+2.6*advance,.04,close?5:5.7);
  ghost.root.rotation.y=-Math.PI/2;ghost.pose(t,close?1:0,.14*Math.cos(t*2.7));
  ghost.head.scale.setScalar(close?2.36:1.55);
  ghost.head.position.z=close?-.35:-.135;
  mirror.visible=false;
  cast(glass.rt,cam);
  mirror.visible=true;ghost.root.visible=caretaker.root.visible=false
 }
 const sc=security.cam;
 sc.position.set(0,2.78,4.73);sc.lookAt(0,.96,-1.84);
 let lastFeed=-1;
 function render(s){
  const {t,p,f}=s;
  const bob=Math.sin(s.stride*4.85)*.033;
  const y=1.61+bob+Math.sin(t*1.72)*.007-s.hurt*.18;
  camera.position.set(p.x,y,p.z);
  camera.rotation.set(p.pitch,-p.yaw,.007*Math.cos(s.stride*2.43)+s.hurt*.07*Math.sin(t*23),'YXZ');
  camera.getWorldDirection(light.beam.value);light.eye.value.copy(camera.position);
  light.power.value=s.torch?1:0;
  light.flick.value=s.flash>0?.17:1;
  light.laundry.value.set(s.banks&1?.1:1,s.banks&2?.1:1);
  light.time.value=t;
  post.visible=s.silver?.f===s.f&&!s.camera;
  if(post.visible){post.position.set(s.silver.x,0,s.silver.z);post.rotation.y=-bearing(s.silver,p)}
  light.creep.value.set(f?s.shade.x:s.crawler.x,f?s.shade.z:s.crawler.z);
  for(const a of floors)a.animate(s);
  crawl(s);
  shade.root.visible=!s.done.includes('patrol')&&(!s.ward||s.camera);
  shade.root.position.set(s.shade.x,0,s.shade.z);shade.root.rotation.y=-bearing(s.shade,s.camera?sc.position:p);
  shade.root.scale.setScalar(1.38);shade.pose(t,0,.42);
  girl.root.visible=s.girl>0&&s.girl<3;
  girl.root.position.set(s.girl===1?-.82:-1.12,0,s.girl===1?-12.62:-9.29);
  girl.root.rotation.y=s.girl===1?-1.99:-.22;girl.root.scale.setScalar(.7);girl.pose(t,0,.12);
  impostor.root.visible=f===1&&s.exposed>0;
  impostor.root.position.set(-4.42,.09,10.38);impostor.pose(t,1,.54);
  shadow.visible=s.breach;shadow.scale.x=s.pinned?1.31:2.56+Math.sin(t*4);
  copy.root.visible=!f&&s.projection>0;
  copy.root.position.set(clamp(p.x-s.projection,2.55,9.3),0,clamp(p.z,1.32,7.36));
  copy.root.rotation.y=-Math.PI/2;copy.pose(t,1,-.38);
  caretaker.root.visible=ghost.root.visible=false;
  film.visible=silver.visible=false;
  washer.visible=!!s.lure&&s.ring>0;
  if(washer.visible){const a=Math.min(1,1-s.swing/.58);washer.position.set(s.from.x+(s.lure.x-s.from.x)*a,1.33*(1-a)+.55*Math.sin(a*Math.PI)+.025,s.from.z+(s.lure.z-s.from.z)*a);washer.rotation.x=a*Math.PI*4.5}
  if(s.camera||((f?p.x>4&&p.z>0:p.z>6)&&Math.abs(t-lastFeed)>.27)){
   lastFeed=t;floors[0].root.visible=false;floors[1].root.visible=true;
   screens[1].visible=false;const c=copy.root.visible;copy.root.visible=false;const cw=girl.root.visible;girl.root.visible=false;
   sc.aspect=s.camera?camera.aspect:448/268;sc.updateProjectionMatrix();
   if(s.camera)renderer.render(scene,sc);else cast(security.rt,sc);
   screens[1].visible=true;copy.root.visible=c;girl.root.visible=cw;
   if(s.camera)return
  }
  floors[0].root.visible=!f;floors[1].root.visible=!!f;
  shade.root.visible=!!f&&shade.root.visible;
  if(!f&&p.x>-.95&&p.x<9.66&&p.z>0&&p.z<8&&s.blind<1){
   frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
   if(frustum.intersectsBox(mirrorBounds))reflect(s,y)
  }
  film.visible=s.use!=='pin';silver.visible=!film.visible;
  film.position.set(.255+.007*Math.cos(s.stride*2.9),-.216+bob*.17-.08*Math.sin(s.charge*Math.PI),-.377);
  film.rotation.set(.16,.18,-.21);
  silver.rotation.z=-s.charge*.36;
  renderer.render(scene,camera)
 }
 return {resize,render,pace}
}
