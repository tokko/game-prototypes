import {createShift,tick} from './shift.js';
import {jobs,levels,place} from './world.js';
import {createView} from './view.js';
import {createSound} from '../sound.js';
const $=id=>document.getElementById(id);
const key='maintenance.walk.1';
const preview=new URLSearchParams(location.search).has('check');
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
let saved;
if(!preview)try{saved=JSON.parse(localStorage.getItem(key))}catch{}
const sound=createSound();
let sim=createShift(seed(),saved),s=sim.read(),view;
try{view=createView($('view'))}catch(e){$('loading').textContent='Could not start 3D view. Check WebGL 2.';throw e}
const portrait=matchMedia('(orientation:portrait)');
let paused=false,started=false,keys=new Set(),edge={},pad,look,held,mx=0,mz=0,running=false,lastSave=0;
function store(){
 if(preview)return;
 try{localStorage.setItem(key,JSON.stringify(s))}catch{}
}
function clear(){
 keys.clear();edge={};held=pad=look=null;mx=mz=0;running=false;$('pad').firstElementChild.style.transform=''
}
function clock(){
 const t=(1320+Math.min(480,Math.floor(s.elapsed/1.5)))%1440;
 return [Math.floor(t/60),t%60].map(k=>String(k).padStart(2,'0')).join(':')
}
function map(){
 const el=document.createElement('canvas');el.className='map';el.width=480;el.height=556;
 const c=el.getContext('2d');c.translate(240,302);c.scale(20,20);
 c.fillStyle='#25302c';c.fillRect(-10,-11,20,22);c.fillRect(-1.6,-14,3.2,3);
 c.fillStyle='#cbbfaa';for(const b of levels[s.f].walls)c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
 c.font='bold 1px monospace';c.textAlign='center';
 for(const [id,code,,f,x,z] of jobs)if(f===s.f){
  c.fillStyle=s.done.includes(id)?'#79aa87':'#ffce7e';c.fillText(code,x,z+.3)
 }
 c.fillStyle='#fff3cb';if(s.f)c.fillText('LIFT',0,-12.1);else c.fillText('DESK',-3.5,9.96);
 if(s.silver?.f===s.f){c.fillStyle='#a8f4eb';c.font='bold 1.65px Arial';c.fillText('+',s.silver.x,s.silver.z+.5)}
 c.translate(s.p.x,s.p.z);c.rotate(s.p.yaw);c.fillStyle='#8de4f4';c.beginPath();c.moveTo(0,-.8);c.lineTo(.43,.48);c.lineTo(0,.27);c.lineTo(-.43,.48);c.fill();return el
}
function menu(open=true){
 clear();paused=open;$('overlay').hidden=!open;$('hud').hidden=open;
 if(!open)return;
 store();const box=$('panel');box.replaceChildren();box.scrollTop=0;
 function add(tag,txt,parent=box){const node=document.createElement(tag);node.textContent=txt;parent.append(node);return node}
 function btn(txt,fn){add('button',txt).onclick=fn}
 add('small',clock()+'   /   '+place(s.p,s.f)+'   /   '+s.done.length+' of 9 closed');
 if(s.finish){
  add('h1',s.finish);
  add('p',s.done.length===9?'Every job is signed off. The phone starts ringing as you leave.':jobs.filter(([k])=>!s.done.includes(k)).map(([,id])=>id).join(', ')+' left for day shift.');
  btn('Start another night',()=>{sim=createShift(seed());s=sim.read();lastSave=0;store();menu(false)});return
 }
 const resume=add('button','Resume');resume.className='resume';resume.onclick=()=>menu(false);
 const row=add('div','');row.className='cols';row.append(map());
 const list=add('div','',row);add('small','Service history · tap to read',list);
 for(const [id,code,title,f,,,clue] of jobs){
  const item=add('details','',list),done=s.done.includes(id);
  if(done)item.className='closed';
  add('summary',(done?'✓ ':'')+code+'   '+title+(s.f!==f?'   ↕':''),item);add('p',clue,item)
 }
 add('p','Drag to look. Left stick to walk. Hold the hand to work. Throw a washer to draw attention. Shine the torch into her eyes. Take the lift for ↕. Return to the desk to clock out.',box);
 add('p','Silver wards off roamers nearby. Pick it up before leaving. Pinning the shadow in 406 uses it for the rest of the night. Glass ignores silver.');
 add('p','WASD · Shift to run · E to work · R to turn · F for torch · Q to throw · X for silver · Tab for orders');
 btn(sound.enabled?'Mute':'Sound on',()=>{sound.toggle();menu()});
 if(document.fullscreenEnabled)btn('Fullscreen',()=>{document.documentElement.requestFullscreen().catch(()=>{});menu(false)})
}
function begin(){if(!started){started=true;sound.start()}}
function down(e){
 if(preview||portrait.matches||e.button!==0)return;
 begin();if(paused)return;
 const id=e.target.closest('button,#pad')?.id,n=e.pointerId;
 if(id==='bag')return;
 if(id==='pad'){pad=n;pointer(e)}
 else if(id==='hand'||id==='action'){held=n;edge.use=true}
 else if(id==='light')edge.lamp=true;
 else if(id==='turn')edge.turn=true;
 else if(id==='toss')edge.throw=true;
 else if(id==='silver')edge.silver=true;
 else if(id==='run')running=!running;
 else if(!look)look={n,x:e.clientX,y:e.clientY}
}
function pointer(e){
 if(paused)return;
 if(e.pointerId===pad){
  const b=$('pad').getBoundingClientRect(),r=b.width*.32;
  const x=(e.clientX-b.x-b.width*.5)/r,z=(b.y+b.height*.5-e.clientY)/r,l=Math.max(1,Math.hypot(x,z));
  mx=x/l;mz=z/l;$('pad').firstElementChild.style.transform='translate('+mx*r+'px,'+-mz*r+'px)'
 }
 if(e.pointerId===look?.n){
  edge.dx=(edge.dx||0)+(e.clientX-look.x)*4.12/innerWidth;
  edge.dy=(edge.dy||0)+(look.y-e.clientY)*1.99/innerHeight;
  look.x=e.clientX;look.y=e.clientY
 }
}
function up(e){
 if(held===e.pointerId)held=null;
 if(pad===e.pointerId){pad=null;mx=mz=0;$('pad').firstElementChild.style.transform=''}
 if(look?.n===e.pointerId)look=null
}
$('bag').onclick=()=>menu();
window.addEventListener('pointerdown',down);window.addEventListener('pointermove',pointer);
for(const ev of ['pointerup','pointercancel'])window.addEventListener(ev,up);
window.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('keydown',e=>{
 if(preview||e.repeat||portrait.matches)return;
 begin();
 if((e.code==='Tab'||e.code==='Escape')&&!s.finish){e.preventDefault();menu(!paused);return}
 if(paused)return;
 keys.add(e.code);const k={KeyF:'lamp',KeyR:'turn',KeyQ:'throw',KeyE:'use',KeyX:'silver'}[e.code];if(k)edge[k]=true
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function suspend(){if(started&&!paused){store();menu()}}
window.addEventListener('blur',suspend);document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
window.addEventListener('pagehide',store);window.addEventListener('resize',()=>{view.resize();view.render(s)});
portrait.addEventListener('change',()=>{if(portrait.matches)suspend()});
const txt=(id,str)=>{if($(id).textContent!==str)$(id).textContent=str};
function hud(){
 txt('clock',clock());txt('count',s.done.length+'/9');txt('district',s.camera?'C4 · LIVE':place(s.p,s.f));
 txt('health','◆ '.repeat(s.hp)+'◇ '.repeat(3-s.hp));txt('light',s.torch?Math.ceil(s.energy)+'%':'Off');
 txt('toss',s.ring?Math.ceil(s.ring)+'s':'Throw');
 $('silver').hidden=s.pinned;$('silver').classList.toggle('safe',s.safe);
 txt('silver',s.silver?s.safe?'Take':'Find':'Silver');
 $('run').classList.toggle('on',running);
 const inBath=place(s.p,s.f)==='312 · Bathroom';
 const hint=!started?'Drag to look   ·   Stick or WASD to walk   ·   Orders for map':
 s.threat>.01?'Above you!':s.hintTime>0?s.hint:
 inBath&&!s.done.includes('mirror')&&!s.target?(s.prog.clip1>=1?'The chain on the right.':s.prog.clip0>=1?'Aim at the right clip.':'Aim at the left red clip over the glass.'):
 s.projection>0&&inBath?'Breathing behind you.':s.t<6?'Service hall ahead. Check Orders for the map.':'';
 txt('caption',hint);txt('action',s.target?(s.target.time>.25?'Hold  ·  ':'')+s.target.label:'');
 $('progress').hidden=!s.charge;$('progress').firstElementChild.style.width=s.charge*100+'%';
 $('hand').classList.toggle('busy',!!s.use);$('shade').classList.toggle('feed',s.camera);
 $('shade').style.boxShadow=s.hurt?'inset 0 0 30vh #a32619':'';
 const fade=s.blackout?.18:s.flash?.37:1;
 $('view').style.filter=(s.camera?'grayscale(1) contrast(1.17) ':'')+(fade===1?'':'brightness('+fade+')')
}
let prev=0,acc=0;
function frame(now){
 const elapsed=Math.min(.15,(now-prev)/1000);prev=now;
 if(!paused&&!portrait.matches){
  if(started)acc+=elapsed;
  while(acc>=tick){
   const on=k=>Number(keys.has(k));
   sim.step({...edge,x:mx+on('KeyD')-on('KeyA'),z:mz+on('KeyW')-on('KeyS'),
    dx:(edge.dx||0)+.042*(on('ArrowRight')-on('ArrowLeft')),dy:(edge.dy||0)+.031*(on('ArrowUp')-on('ArrowDown')),
    use:!!(held||on('KeyE')||edge.use),run:running||on('ShiftLeft')||on('ShiftRight')});
   edge={};acc-=tick
  }
  for(const cue of sim.drain())sound.play(cue);
  s=sim.read();view.pace(now);view.render(s);hud();
  if(s.t-lastSave>1||s.hurt>1.075){store();lastSave=s.t}
  if(s.finish)menu()
 }
 sound.mix(s,paused||!started);requestAnimationFrame(frame)
}
// A repeatable in-engine shot on the same renderer as the live shift.
// No orders, damage, checkpoint writes or network measurements.
function checkCrawl(){
 $('hud').innerHTML='<div id="status"><strong id="rate">Measuring…</strong><div id="pixels">SERVICE HALL</div></div><button id="bag">PLAY SHIFT</button>';
 $('bag').onclick=()=>location.replace(location.pathname);
 let last=0,t=.85;
 function sample(now){
  if(document.hidden||portrait.matches){last=0;requestAnimationFrame(sample);return}
  if(last)t+=Math.min(.15,(now-last)/1000);
  last=now;
  const fps=view.pace(now);
  if(fps!==undefined){
   txt('rate',fps+' FPS');
   txt('pixels',$('view').width+' × '+$('view').height)
  }
  const a=t*.66,x=-1.03*Math.cos(a),z=2.55+1.03*Math.sin(a);
  const crawler={x,z,yaw:Math.PI-a,stride:a*1.03};
  const p={x:0,z:5.12,yaw:Math.atan2(x,5.12-z),pitch:Math.atan2(.82,Math.hypot(x,5.12-z))};
  view.render({...s,t,p,crawler});
  requestAnimationFrame(sample)
 }
 requestAnimationFrame(sample)
}
$('loading').hidden=true;
if(preview)checkCrawl();else requestAnimationFrame(frame)
