import {levels,dist,delta,bearing,clamp,clear,waypoint,move,door,jobs} from './world.js';
const dt=1/60;
const route=[{x:0,z:5},{x:0,z:-5},{x:-6.6,z:-5},{x:-6.8,z:5},{x:0,z:5},{x:6.8,z:-5},{x:0,z:-8}];
const bathDoorOpen={x:3.05,z:3.93,w:2.08,d:.13};
const bathroom=[levels[0].solid.concat(bathDoorOpen),levels[0].solid.concat(door)];
const bath=p=>p.x>2&&p.z>0&&p.z<8;
const mirror={x:9.78,z:5};
const timers=['hurt','hintTime','flash','grace','ward','ring','flee','bait','lunge','quiet','rattle','glare','swing','stepDelay','blackout'];
export const tick=dt;
export function createShift(seed,save) {
 const s=save||{seed,p:{x:0,z:9.3,yaw:0,pitch:0},f:0,t:0,elapsed:0,hp:3,aid:1,energy:100,torch:true,
   crawler:{x:0,z:1.9,yaw:Math.PI,stride:0},shade:{x:0,z:-5,yaw:Math.PI,stride:0},route:seed%3,
   done:[],prog:{},use:'',charge:0,stride:0,noise:0,travel:0,girl:0,mirror:0,missing:false,blind:0,locked:false,
   projection:0,pressure:0,door:0,banks:0,installed:0,ties:0,bell:false,breach:false,pinned:false,
   pipes:0,knock:0,hot:seed%2,hook:false,herb:false,fastened:0,phone:false,exposed:0,camera:false,
   side:seed%2?1:-1,tracked:false,finish:'',hint:'',turned:0,threat:0,lit:0,alert:0,eye:0,watch:0,
   ...Object.fromEntries(timers.map(k=>[k,0]))};
 const p=s.p,events=[];
 const has=id=>s.done.includes(id);
 const protectedAt=(a,f)=>s.silver?.f===f&&dist(s.silver,a)<2.8&&clear(s.silver,a,levels[f].walls);
 function plant(){
  if(s.pinned){say('The silver is holding the wardrobe shut.');return}
  if(s.silver){
   if(s.f===s.silver.f&&dist(p,s.silver)<2.1&&clear(p,s.silver,levels[s.f].walls)){
    s.silver=null;sound('metal');say('Silver recovered.');
   }else say('The silver is in '+place(s.silver,s.silver.f)+'. Retrieve it on foot.');
   return
  }
  if(p.z<-10.6||s.travel){say('No purchase on the lift floor.');return}
  const a={x:p.x+.97*Math.sin(p.yaw),z:p.z-.97*Math.cos(p.yaw),f:s.f};
  if(!clear(p,a,solids(),.08)){say('Find a clear patch of floor.');return}
  s.silver=a;sound('pin');say('Silver set. Safe from roamers within three paces.',3.4);
 }
 const say=(hint,n=3)=>{s.hint=hint;s.hintTime=n};
 const sound=(id,at)=>events.push({id,side:at?Math.sin(bearing(p,at)-p.yaw)*.92:0});
 function done(id,txt){
  if(has(id))return;
  s.done.push(id);sound('done');say(txt,3.8);
 }
 function damage(why){
  if(s.grace||s.finish)return;
  s.hp--;s.hurt=1.1;s.grace=7;s.elapsed+=45;s.swing=0;s.use='';s.camera=false;
  sound('sting');say(why+'   ·   −30 min',4);
  if(!s.hp)s.finish='Taken off duty';
 }
 function heardAt(a){
  if(bath(a))return {x:1.28,z:5};
  return {x:a.x,z:clamp(a.z,-10.16,7.53)}
 }
 function lure(a,n){s.lure={x:a.x,z:a.z};s.bait=n;s.alert=0}
 function boltOpen(){return !s.locked&&s.door<.85}
 const solids=()=>s.f?levels[1].solid:bathroom[boltOpen()?0:1];
 function noise(loud){
  s.noise=loud;
  if(!s.f&&p.z<8&&!s.bait&&dist(s.crawler,p)<loud) {s.alert=5;s.last=heardAt(p)}
 }
 function patrol(a,b,f,v){
  if(!a.next||a.until<=s.t){a.next=waypoint(a,b,f);a.until=s.t+.18}
  const target=a.next,d=dist(a,target),l=Math.min(v*dt,d);
  if(l<.0001)return;
  const heading=bearing(a,target);
  a.yaw+=clamp(delta(heading,a.yaw),-dt*5,dt*5);a.stride+=l;
  a.x+=Math.sin(heading)*l;a.z-=Math.cos(heading)*l;
 }
 function ceiling(){
  const c=s.crawler,d=dist(p,c),near=!s.f&&p.z<8.12&&p.z>-10.95&&!bath(p)&&!protectedAt(p,0);
  if(protectedAt(c,0)&&!s.flee){
   s.flee=4.8;s.alert=0;s.route=c.z>0?1:0;
   if(!s.f&&d<6)sound('cry',c);
  }
  const sight=near&&clear(c,p,levels[0].walls);
  const beam=sight&&s.torch&&s.energy>0&&d<7&&Math.abs(delta(bearing(p,c),p.yaw))<.32&&Math.abs(p.pitch-Math.atan2(.93,d))<.35;
  s.lit=clamp(s.lit+(beam?1:-1.3)*dt,0,.61);
  if(s.lit>.6&&!s.flee){s.flee=4.2;s.alert=0;s.lunge=0;s.lit=0;sound('cry',c);s.bait=0;
   s.route=route.reduce((k,r,i)=>dist(p,r)>dist(p,route[k])?i:k,0)}
  if(sight&&d<(has('water')?2.65:4.7)&&!s.bait&&!s.flee&&!s.grace){s.alert=3.5;s.last={x:p.x,z:p.z}}
  s.alert=Math.max(0,s.alert-dt);
  const goal=s.flee?route[s.route]:s.bait?heardAt(s.lure):s.alert?s.last:route[s.route];
  if(!s.alert&&!s.bait&&dist(goal,c)<.42)s.route=(s.route+1)%route.length;
  patrol(c,goal,0,s.flee?3.9:s.alert?2.1:s.bait?2.9:1.08);
  if(sight&&d<1.38&&!s.grace&&!s.flee&&s.alert){
   s.threat+=dt;
   if(s.threat>1.02){s.lunge=1;damage('Something dropped on your shoulders');s.flee=5;s.route=p.z>0?1:0;s.alert=0}
  }else s.threat=Math.max(0,s.threat-dt*1.6);
  if(sight&&d<7&&!s.quiet){s.quiet=1.3;sound(d<2.8?'breath':'drip',c)}
 }
 function wraith(){
  if(has('patrol'))return;
  const a=s.shade,d=dist(a,p);
  const near=s.f&&p.z>-10.95&&!protectedAt(p,1)&&clear(a,p,levels[1].walls);
  const facing=near&&Math.abs(delta(bearing(p,a),p.yaw))<.45&&!s.camera;
  if(facing&&!s.ward){s.ward=2.7;s.side=-s.side;sound('breath',a);if(s.tracked)say('The footsteps crossed behind you.')}
  const follow={x:clamp(p.x-Math.sin(p.yaw)*1.6+Math.cos(p.yaw)*s.side,-1.3,1.3),z:clamp(p.z+Math.cos(p.yaw)*1.6+Math.sin(p.yaw)*s.side,-9,7)};
  const goal=s.camera?{x:s.side*1.19,z:-1.5}:!s.f||s.ward?{x:s.side*1.24,z:-6}:Math.abs(p.x)<2?follow:{x:s.side*1.1,z:p.z>0?5:-5};
  patrol(a,goal,1,s.camera?3.4:1.62);
  if(s.camera&&dist(a,goal)<.42&&!s.tracked){s.tracked=true;say('C4  ·  Beads on the side it stands on.')}
  if(near&&!s.ward&&!s.camera&&!facing&&d<1.07){damage('Cold hands over your eyes');s.ward=7}
  if(near&&d<4&&!s.quiet){s.quiet=2.8;sound('step',a)}
 }
 function escalate(n){
  if(s.mirror>=n)return;
  s.mirror=n;s.flash=.13;
  sound(n===1?'knock':n===2?'creak':n===3?'slap':n===4?'sting':'breath',{x:2,z:5});
  if(n>=4&&!s.projection)s.projection=5.55;
 }
 function glass(){
  if(has('mirror'))return;
  const inside=!s.f&&bath(p),facing=inside&&Math.abs(delta(bearing(p,mirror),p.yaw))<1.04&&Math.abs(p.pitch)<.98;
  if(!s.mirror)return;
  if(!facing&&!s.missing){s.missing=true;escalate(Math.min(6,s.mirror+1));if(s.projection)s.projection=Math.max(.94,s.projection-.91)}
  if(facing)s.missing=false;
  if(!s.locked)s.door=0;
  if(inside){
   s.pressure+=dt;
   if(s.pressure>3.9)escalate(2);
   if(s.pressure>6.8)escalate(3);
   if(s.pressure>10.9)escalate(4);
   if(s.pressure>4.5&&!s.rattle){
    s.rattle=s.projection?1.91:3.1;
    sound(s.projection?'breath':s.locked?'step':'knock',{x:2,z:5.7});
    if(!s.locked&&!s.projection)say('The latch lifts behind you.',1.4)
   }
  }
  if(s.projection>0){
   const rate=(facing?.54:1.37)+(s.locked?0:.15);
   s.projection=Math.max(.2,s.projection-dt*rate);
   if(inside&&s.projection<.69&&!s.grace){
    damage('Your reflection reached you');s.projection=4.6;
   }
  }
 }
 function advanceWorld(){
  if(s.breach&&!s.pinned){
   s.eye+=dt;
   if(s.eye>12&&s.eye-dt<=12){s.ties=0;sound('snap');say('The wardrobe burst open.')}
   if(s.eye>12&&s.f&&p.x<-2&&p.z>0&&p.z<8&&!s.grace){damage('The wardrobe is open');s.eye=6}
  }
  if(s.knock>0){s.knock=Math.max(0,s.knock-dt);if(!s.knock){sound('pipe',{x:-8.7,z:s.hot?-6.2:-4.6});say(s.pipes===3?'It knocked first. '+(s.hot?'Blue.':'Red.'):'A single echo.');s.glare=1.5}}
  if(s.herb&&!has('vent')){
   s.watch+=dt;
   if(s.watch>(s.hook?15:4.5)){s.herb=false;s.fastened=0;s.watch=0;sound('snap');if(s.f&&dist(p,{x:9,z:-5})<4)damage('The grille tore loose')}
  }
  if(s.exposed>0){s.exposed=Math.max(0,s.exposed-dt);if(!s.exposed&&!has('tenant')){s.phone=false;damage('The false tenant found you')}}
  if(s.travel>0){
   const old=s.travel;s.travel=Math.max(0,s.travel-dt);
   if(old>2.65&&s.travel<=2.65){s.f=1-s.f;s.flash=.32;sound('buzz');s.girl=s.f&&!has('lift')?1:0}
   if(old>1.15&&s.travel<=1.15){s.flash=.25;sound('drip');if(s.girl)s.girl=2}
   if(!s.travel){sound('chime');if(s.girl)say('“Please don’t go back down with him.”',4)}
  }else if(s.girl===2&&p.z>-10.63){s.girl=3;s.flash=.14;done('lift','The lift weighed three passengers.')}
 }

 function option(o){
  const k=o.id,i=Number(k.at(-1)),bit=1<<i;
  let label=o.label;
  if(k==='aid'&&(!s.aid||s.hp===3))return;
  if(k==='clock'&&!s.done.length)return;
  if(k==='lift')label=s.f?'Descend to service':'Ride to apartments';
  if(k==='main'&&has('water'))return;
  if(k.startsWith('bank')){
   if(has('laundry'))return;
   label+=(s.banks&bit)?' · restore':' · isolate';
  }
  if(k.startsWith('tube')&&(!(s.banks&bit)||s.installed&bit))return;
  if(['clip0','clip1','blind','bolt'].includes(k)){
   if(k==='bolt')label=s.locked?'Unlock door':'Bolt door';
   else if(has('mirror')||k==='clip0'&&s.prog.clip0>=1||k==='clip1'&&!(s.prog.clip0>=1)||k==='clip1'&&s.prog.clip1>=1||k==='blind'&&!(s.prog.clip1>=1))return;
  }
  if(k==='tie'){if(s.ties===2||s.breach&&!s.pinned)return;label=s.ties?'Add second tie':'Bind handles'}
  if(k==='bell'&&(s.bell||s.ties<2||s.breach))return;
  if(k==='pin'&&(!s.breach||s.pinned))return;
  if(k==='fix'&&has('rad'))return;
  if(k.startsWith('pipe')){
   if(has('pipes')||s.knock>0||s.pipes!==3&&s.pipes&bit)return;
   label=(s.pipes===3?'Close ':'Tap ')+label.toLowerCase();
  }
  if(k==='hook'&&(s.hook||s.herb))return;
  if(k==='thyme'&&(s.herb||has('vent')))return;
  if(k.startsWith('bind')&&(!s.herb||s.fastened&bit))return;
  if(['phone','key','garlic'].includes(k)&&(has('tenant')||k==='phone'&&s.phone||k==='garlic'&&!s.phone))return;
  if(k.startsWith('seal')&&has('patrol'))return;
  return {...o,label};
 }
 function target(){
  if(s.travel||s.finish)return null;
  if(s.camera)return {id:'back',label:'Leave monitor',time:dt};
  let best=null,score=99;
  for(const item of levels[s.f].items){
   const d=dist(item,p);
   if(d>2.42||!clear(p,item,levels[s.f].walls))continue;
   if(!s.f&&bath(item)!==bath(p))continue;
   const o=option(item);
   if(!o)continue;
   const yaw=Math.abs(delta(bearing(p,o),p.yaw)),pitch=Math.abs(Math.atan2(o.y-1.6,d)-p.pitch);
   const v=Math.hypot(yaw,pitch*.78)+.07*d-(o.id===s.use?.17:0);
   const fine=o.id.startsWith('clip')||o.id==='blind';
   if(yaw<(fine?.31:.78)&&pitch<(fine?.55:1.01)&&v<score){score=v;best=o}
  }
  return best;
 }
 function act(k){
  const i=+k.at(-1),bit=1<<i;
  sound('metal');
  if(k!=='clip0'&&k!=='clip1')s.prog[k]=0;
  switch(k){
   case 'clock':s.finish='Clocked out';break;
   case 'aid':s.hp++;s.aid=0;say('Last dressing used.');break;
   case 'lift':
    if(p.z>-11.37){say('Step inside the lift first.');return}
    if(s.girl===2){damage('You rode back down with it');s.girl=0}
    s.travel=4.8;sound('motor');break;
   case 'main':done('water','Pressure down. She can no longer hear you as well.');break;
   case 'bank0':case 'bank1':
    s.banks^=bit;sound('buzz');s.flash=.1;
    if(s.banks===3){damage('The lights went out');lure(p,2);s.blackout=4}
    else if(!s.banks&&s.installed===3)done('laundry','Four tubes lit. The knocking stops.');
    else if(s.banks&bit)say('Look up under this bank to fit the pair.');
    break;
   case 'tube0':case 'tube1':s.installed|=bit;say('Restore this bank at the switch.');break;
   case 'bolt':
    if(!bath(p)){say('The bolt is on the inside.');return}
    if(s.locked){s.locked=false;s.door=0}
    else if(p.x>2.39){s.locked=true;s.door=1;sound('keys');say('The bolt slides home.')}
    else say('Step clear of the door.');
    break;
   case 'clip0':escalate(2);say('The right contact is live.');break;
   case 'clip1':escalate(4);say('The chain is free. Pull it down.',2.4);break;
   case 'blind':s.blind=1;s.projection=0;s.mirror=0;sound('cut');done('mirror','The glass goes dark. One set of footsteps.');break;
   case 'tie':s.ties++;sound('zip');break;
   case 'bell':s.bell=true;sound('bell');break;
   case 'pin':s.pinned=true;sound('pin');say('It holds. Bind the handles again.');break;
   case 'fix':done('rad','The radiator is dry.');break;
   case 'pipe0':case 'pipe1':
    if(s.pipes===3){if(i===s.hot)done('pipes','The knocking has moved next door.');else{damage('The other pipe answered');s.pipes=0}}
    else {sound('pipe',levels[1].items.find(o=>o.id===k));s.pipes|=bit;s.knock=s.pipes===3?1.8:1}
    break;
   case 'hook':s.hook=true;sound('zip');break;
   case 'thyme':s.herb=true;s.watch=0;sound('breath');say('Tie both ends before it gets through.');break;
   case 'bind0':case 'bind1':s.fastened|=bit;sound('zip');if(s.fastened===3)done('vent','Airflow restored.');break;
   case 'phone':s.phone=true;sound('phone');s.exposed=16;say('406 and the stranger speak in unison. “I’m in bed, dear.”',4);break;
   case 'key':damage('The fourth wing ends at 408');s.phone=true;s.exposed=12;break;
   case 'garlic':s.exposed=0;done('tenant','The lock stops turning. No such tenant.');break;
   case 'cctv':s.camera=true;sound('radio');say('C4  ·  Facing north. Watch the two pillars.',3);break;
   case 'back':s.camera=false;break;
   case 'seal0':case 'seal1':
    if(!s.tracked)say('Check the live monitor in C4 to locate it.');
    else if(s.side===(i?1:-1))done('patrol','One set of footsteps on the landing.');
    else {damage('It was on the other side');s.ward=4;s.tracked=false}
    break;
  }
 }
 function work(cmd){
  const o=target();
  if(!cmd.use||!o||s.gate){
   if(s.use&&!['clip0','clip1','fix','main','tube0','tube1'].includes(s.use))s.prog[s.use]=0;
   if(!cmd.use)s.gate=false;
   s.use='';s.charge=0;if(!has('mirror'))s.blind=0;
   return;
  }
  const k=o.id;
  if(k==='pin'&&s.silver){
   say('Retrieve the silver from '+place(s.silver,s.silver.f)+' first.');s.gate=true;return;
  }
  if(s.use!==k){
   if(s.use){s.gate=true;return}
   s.use=k;sound(k==='blind'?'roller':o.time>1?'ratchet':'pick');
   if(k==='fix'&&s.silver)say('The silver is still out on the floor.');
  }
  if(k==='clip0'&&!s.mirror){escalate(1);say('The handle turns behind you.',1.8)}
  if(k==='clip1'&&s.prog[k]>.28)escalate(3);
  if(k==='clip1'&&s.prog[k]>.72)escalate(4);
  if(k==='fix'&&s.breach&&(!s.pinned||s.ties<2)){
   say(s.pinned?'Replace the snapped tie.':'Pin the shadow below the wardrobe.');s.gate=true;return;
  }
  const n=s.prog[k]=Math.min(1,(s.prog[k]||0)+dt/o.time);
  if(k==='fix'&&!s.breach&&n>.44){
   s.breach=true;s.ties=Math.max(0,s.ties-1);s.eye=s.bell?0:5;s.gate=true;
   if(!s.ties)damage('The wardrobe flew open');
   sound(s.bell?'alarm':'snap',{x:-8,z:5});say('Something moves across the bedroom floor.');return;
  }
  if(k==='blind')s.blind=n;
  if(o.time>1)noise(8);
  s.charge=n;
  if(n>=1){act(k);s.gate=true;s.use='';s.charge=0}
 }
 function step(cmd={}){
  if(s.finish)return;
  s.t+=dt;s.elapsed+=dt;
  for(const k of timers)s[k]=Math.max(0,s[k]-dt);
  if(cmd.turn&&!s.camera)s.turned=Math.PI;
  const spin=Math.min(dt*9,s.turned);s.turned-=spin;
  if(!s.camera){
   p.yaw+=spin+(cmd.dx||0);p.pitch=clamp(spin?p.pitch*.84:p.pitch+(cmd.dy||0),-1.37,1.34);
   const x=cmd.x||0,z=cmd.z||0,len=Math.hypot(x,z);
   if(len>.04&&!s.travel){
    const speed=(cmd.run?4.1:2.24)*dt/Math.max(1,len),a=p.yaw;
    const before={...p};
    move(p,(x*Math.cos(a)+z*Math.sin(a))*speed,(x*Math.sin(a)-z*Math.cos(a))*speed,solids());
    const walk=dist(before,p);s.stride+=walk;
    if(walk>.002&&!s.stepDelay){s.stepDelay=cmd.run?.28:.49;sound('step');noise(cmd.run?10:2.3)}
   }
   if(cmd.lamp){s.torch=!s.torch;sound('pick')}
   if(cmd.silver)plant();
   if(cmd.throw&&!s.ring){
    const a={x:p.x,z:p.z};
    for(let i=0;i<64;i++){
     const b={x:a.x+.15*Math.sin(p.yaw),z:a.z-.15*Math.cos(p.yaw)};
     if(!clear(a,b,levels[s.f].walls,.32))break;
     Object.assign(a,b);
    }
    s.ring=6;s.swing=.58;s.from={...p};lure(a,5.6);if(s.f)s.ward=3;
    say('The washer clatters away.',1.2);
   }
  }
  if(s.swing>0&&s.swing<=dt)sound('pail',s.lure);
  s.energy=clamp(s.energy+(s.torch?-1.07:3.85)*dt,0,100);
  if(!s.energy){s.torch=false;say('Torch flat. Leave it off to recharge.')}
  work(cmd);ceiling();wraith();glass();advanceWorld();
  if(s.elapsed>=720&&!s.finish)s.finish='Day shift arrived';
 }
 return {step,read:()=>Object.freeze({...s,p:Object.freeze({...p}),safe:!!protectedAt(p,s.f),done:Object.freeze([...s.done]),prog:Object.freeze({...s.prog}),
   crawler:Object.freeze({...s.crawler}),shade:Object.freeze({...s.shade}),target:target()}),
   drain(){return events.splice(0)}};
}
