import {createShift, targets, task, locations, kit, stepTime, clamp} from './shift.js';
import {createRoom} from './room.js';
import {createSound} from './sound.js';
import {orders, jobs, supplies} from './rounds.js';

const $=id=>document.getElementById(id);
const clock=$('clock'), goal=$('goal'), hand=$('hand'), action=$('action'), panel=$('panel');
const shift=createShift(), sound=createSound();
let view, s=shift.read(), running=false, paused=false, dialog='', previous=0, accumulated=0;
let move=null, look=null, held=null, mx=0,my=0, pending={}, primary='',markerKey='';
let markers=[],preparing=false;
const keys=new Set();
function clear() {
  pending={release:true}; held=null; keys.clear(); move=null; look=null;mx=my=0;
  $('joystick').firstElementChild.style.transform='';
}
function cancelHeld() {
  if(held!==null) {
    // A quick tap can arrive between ticks. Always deliver its edge before releasing.
    if(pending.press) pending.tap=true;
    else pending.release=true;
    held=null;
  }
}
function press(id,pointer) {
  if(!id||held!==null||paused||!running)return;
  held=pointer;pending.press=id;
}
function show(mode) {
  clear(); dialog=mode; paused=Boolean(mode); $('shade').hidden=!paused;
  $('hud').hidden=paused||!running;
  if(!paused)return;
  const bag=s.bag.map(id=>kit.find(t=>t[0]===id)?.[1]||supplies[id]).join(' · ');
  const isEnd=mode==='end';
  const allDone=s.done.length===orders.length;
  const heading=isEnd ? (s.result==='lost'?'Shift interrupted':allDone?'06:00  ·  Shift complete':'Work order closed') : mode==='bag'?'Work bag':'Night Maintenance';
  const status=s.job ? jobs[s.job].code+'  /  '+s.title : 'Security office';
  panel.replaceChildren();
  function line(tag,txt){const el=document.createElement(tag);el.textContent=txt;panel.append(el)}
  line('small',status+'   ·   '+s.done.length+' of '+orders.length+' closed');
  line('h2',heading);
  if(isEnd) {
    line('p',s.reason);
    if(allDone&&s.result==='done')line('p','Day shift signed in. Nine orders closed. The phone rings again as you set the keys down.');
  }
  else if(mode==='bag'&&s.job) {
    line('p',bag||'Your bag is empty.');
    line('small','Service history');
    line('p',jobs[s.job].history);
    line('p',jobs[s.job].note);
  } else {
    line('p','Drag to look. Move with the left stick or WASD. Tap a marker to travel. Hold an object marker, the hand or E to work.');
    line('p','Use the curved arrow or R to turn around. The work bag opens with Tab. Listen for movement behind you.');
  }
  const nav=document.createElement('nav');panel.append(nav);
  function opt(id,label){const b=document.createElement('button');b.textContent=label;b.dataset.cmd=id;nav.append(b)}
  if(!isEnd)opt('resume','Resume');
  if(s.job && (!isEnd||s.result==='lost')) opt('retry',(s.job===406||s.job===617?'Repack for ':'Retry ')+jobs[s.job].code);
  if(s.job) opt('desk','Security desk');
  if(allDone)opt('reset','New shift');
  if(!isEnd) {opt('sound',sound.enabled?'Mute sound':'Enable sound');if(document.fullscreenEnabled)opt('screen',document.fullscreenElement?'Exit fullscreen':'Fullscreen')}
}
panel.addEventListener('click',e=>{
  const cmd=e.target.dataset.cmd;
  if(!cmd)return;
  if(cmd==='sound') {sound.toggle();show(dialog);return}
  if(cmd==='screen') {
    (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{});
    show('');return;
  }
  show('');
  if(cmd!=='resume') {pending[cmd]=true;accumulated=stepTime}
});
function pause(){if(running&&!s.result&&!paused) show('pause')}
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
const portrait=matchMedia('(orientation: portrait)');
portrait.addEventListener('change',()=>{clear();if(portrait.matches&&s.job)pause()});
function keyboard(e) {
  if(!running||portrait.matches)return;
  const k=e.code;
  if(e.type==='keyup') {keys.delete(k);if(k==='KeyE'&&held==='key')cancelHeld();return}
  if(e.repeat)return;
  sound.start();
  if(k==='Tab'||k==='Escape'){
    e.preventDefault();
    if(!s.result) show(paused?'':k==='Tab'?'bag':'pause');
    return;
  }
  if(paused)return;
  keys.add(k);
  if(k==='KeyR')pending.turn=true;
  if(k==='KeyE') press(primary,'key');
}
window.addEventListener('keydown',keyboard);
window.addEventListener('keyup',keyboard);
window.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('pointerdown',e=>{
  if(!running||e.button!==0||portrait.matches)return;
  sound.start();if(paused||s.result)return;
  const node=e.target.closest('button,#joystick');
  const id=e.pointerId;
  if(node?.id==='bag') {show('bag');return}
  if(node?.id==='turn'){pending.turn=true;return}
  if(node?.id==='joystick') {
    const rect=node.getBoundingClientRect();
    move={id,x:rect.left+rect.width/2,y:rect.top+rect.height/2,r:rect.width*.31};
    point(e);return;
  }
  if(node){press(node.dataset.id||primary,id);return}
  if(!look)look={id,x:e.clientX,y:e.clientY};
});
function point(e) {
  if(paused)return;
  if(move?.id===e.pointerId) {
    const x=(e.clientX-move.x)/move.r, y=(move.y-e.clientY)/move.r;
    const m=Math.max(1,Math.hypot(x,y));mx=x/m;my=y/m;
    $('joystick').firstElementChild.style.transform='translate('+mx*move.r+'px,'+-my*move.r+'px)';
  }
  if(look?.id===e.pointerId) {
    const scale=s.room==='bath'?5.0:1.04;
    pending.dx=(pending.dx||0)+(look.x-e.clientX)/innerWidth*scale;
    pending.dy=(pending.dy||0)+(e.clientY-look.y)/innerHeight*(s.room==='bath'?1.1:.6);
    look.x=e.clientX;look.y=e.clientY;
  }
}
window.addEventListener('pointermove',point);
function up(e) {
  if(e.pointerId===held)cancelHeld();
  if(e.pointerId===move?.id) {move=null;mx=my=0;$('joystick').firstElementChild.style.transform=''}
  if(e.pointerId===look?.id)look=null;
}
window.addEventListener('pointerup',up);
window.addEventListener('pointercancel',up);
function timeOfNight(n) {
  const minutes=(22*60+Math.round(480*n/orders.length))%1440;
  return [Math.floor(minutes/60),minutes%60].map(v=>String(v).padStart(2,'0')).join(':');
}
function text(el,val) {if(el.textContent!==val)el.textContent=val}
function hud() {
  const available=targets(s), isDesk=s.room==='desk', bench=s.room==='bench', bath=s.room==='bath';
  const idList=s.room+available.map(t=>t.id+t.label).join('-')+s.done.join('');
  if(markerKey!==idList){
    $('spots').replaceChildren();markerKey=idList;
    $('spots').classList.toggle('orders',isDesk);
    $('reticle').hidden=isDesk||s.channel>=0;
    markers=available.map(t=>{
      if(isDesk) {
        const row=document.createElement('button'),code=document.createElement('b');
        row.dataset.id=t.id;code.textContent=jobs[t.id].code;
        const done=s.done.includes(+t.id);
        row.className=done?'closed':'';
        row.append(code,document.createTextNode(t.label+(done?'  ✓':'')));
        $('spots').append(row);
        return null;
      }
      const el=document.createElement('button');el.className='spot';
      el.dataset.id=t.id;el.setAttribute('aria-label',t.label);
      const label=document.createElement('span');label.textContent=(t.duration?'Hold · ':'')+t.label;
      if(s.done.includes(+t.id))label.textContent='✓ '+t.label;
      el.append(label);
      if(bench && t.id!=='leave')el.classList.add('mini');
      $('spots').append(el);
      return {...t,el};
    }).filter(Boolean);
  }
  const visible=[];
  for(const t of markers) {
    const p=view.project(t), el=t.el;
    el.hidden=!p.visible || !!s.turning || (bath && (t.rear ? -1:1)*Math.cos(s.yaw)<.54);
    if(el.hidden)continue;
    const margin=bench ? 56:82;
    el.style.left=Math.round(clamp(p.x*innerWidth,margin,innerWidth-margin))+'px';
    el.style.top=Math.round(clamp(p.y*innerHeight,26,innerHeight-30))+'px';
    el.classList.toggle('selected',s.bag.includes(t.id)||s.done.includes(+t.id));
    el.classList.toggle('busy',Boolean(s.action));
    visible.push({...t,distance:Math.hypot(p.x-.5,p.y-.5)});
  }
  const focus=visible.find(t=>t.id===s.action) ||
    (bath ? visible.find(t=>t.id===(s.work===3&&!s.blind?'chain':'light')) :
    bench? visible.find(t=>t.id==='leave'&&s.bag.length===4) :
    s.room==='laundry'&&s.phase&&s.work!==3?visible.find(t=>t.id===(s.off?((s.off&s.work?'switch':'pair')+s.off):s.work===1?'switch2':'switch1')) :
    s.room==='tenant' ? visible.find(t=>t.id!=='key'&&t.id!=='ask') :
    s.room==='patrol'&&!s.cover?visible.find(t=>t.id==='monitor') :
    s.room==='rad' && s.broken && (!s.pinned || s.ties<2)?visible.find(t=>t.id==='bedroom'):
    s.room==='ward' && (s.bell||s.pinned)&&s.ties===2 && s.work<4?visible.find(t=>t.id==='plumbing'):null)
    || visible.sort((a,b)=>a.distance-b.distance)[0];
  primary=focus?.id||'';
  hand.hidden=!primary||isDesk||s.channel>=0;
  for(const t of visible)t.el.classList.toggle('focus',t.id===primary&&!hand.hidden);
  hand.setAttribute('aria-label',focus?.label||'Use');
  $('turn').hidden=!bath;
  $('joystick').hidden=isDesk||bench||s.channel>=0;
  const act=s.action&&focus?focus.label:'';
  text(action,act);hand.classList.toggle('active',!!s.action);
  $('progress').hidden=!s.action;$('progress').firstElementChild.style.width=(100*s.progress)+'%';
  text(clock,timeOfNight(s.done.length)+'   |   '+locations[s.room]);
  text(goal,task(s)+(bench?'   '+s.bag.length+'/4':isDesk?'   '+s.done.length+'/'+orders.length:''));
  text($('subtitle'),!s.result&&s.hintLeft>0?s.hint:'');
  $('subtitle').classList.toggle('low',!!jobs[s.job]?.room&&!s.action&&s.room!=='bench'&&!(s.room==='laundry'&&!s.phase));
  $('lighting').classList.toggle('monitor',s.channel>=0);
  const danger=!s.result&&s.deadline>0;
  $('risk').hidden=!danger;
  if(danger)text($('risk'),(s.room==='vent'?'Grille':s.room==='pipes'?'Pipe':'Bolt')+'  ·  '+Math.ceil(s.deadline)+' s');
}
async function frame(now) {
  const dt=Math.max(0,Math.min((now-previous)/1000,.125));previous=now;
  const stopped=paused||portrait.matches;
  if(!stopped) {
    accumulated+=dt;
    while(accumulated>=stepTime){
      const on=k=>Number(keys.has(k));
      shift.step({...pending,mx:mx+on('KeyD')-on('KeyA'),my:my+on('KeyW')-on('KeyS'),
        dx:(pending.dx||0)+.042*(on('ArrowRight')-on('ArrowLeft')),dy:(pending.dy||0)+.024*(on('ArrowUp')-on('ArrowDown'))});
      pending=pending.tap?{release:true}:{};
      for(const cue of shift.drain())sound.play(cue);
      accumulated-=stepTime;
    }
    s=shift.read();
    const ready=view.prepare(s.job);
    if(ready) {
      preparing=true;clear();$('loading').hidden=false;$('hud').hidden=true;
      try {await ready}
      catch(error) {
        console.error(error);shift.step({desk:true});s=shift.read();view.prepare(0);
        show('pause');panel.querySelector('p').textContent='Could not load this work order. Check that the local art files are present.';
      }
      preparing=false;$('loading').hidden=true;$('hud').hidden=paused;
      accumulated=0;previous=performance.now();
    }
    view.render(s);hud();
    const dim=s.flash>0?.29:s.walk>.27?.25:s.stage>=4&&s.absent&&s.tick-s.lastLook<76?.55+.26*Math.sin(s.tick*.47):1;
    const flick=s.room==='bath'&&s.work<2&&Math.sin(s.tick*.61)>.91?.83:1;
    $('view').style.filter=(s.channel>=0?'grayscale(1) contrast(1.13) ':'')+(dim*flick===1?(s.channel>=0?'':'none'):'brightness('+(dim*flick)+')');
    if(s.result && s.startle>.92)show('end');
  }
  sound.mix(s,stopped);requestAnimationFrame(frame);
}
try {
  view=await createRoom($('view'),(n,total)=>text($('loading').querySelector('p'),(s.title||'Opening the office')+'  ·  '+n+' / '+total));
  window.addEventListener('resize',()=>{view.resize();if(!preparing)view.render(s)});
  $('loading').hidden=true;$('hud').hidden=false;running=true;
  requestAnimationFrame(frame);
} catch(error) {
  console.error(error);
  text($('loading').querySelector('p'),'Could not open the office. Check WebGL 2 and the local game files.');
}
