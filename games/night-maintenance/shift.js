import {orders, jobs, startRound, roundTask, roundTargets, actRound, tickRound} from './rounds.js';

export const kit = [
  ['wrench', 'Adjustable wrench', 385, 586], ['ties', 'Long ties × 3', 509, 434],
  ['silver', 'Silver crucifix', 718, 387], ['bell', 'Brass bell', 981, 466],
  ['thyme', 'Dried thyme', 718, 217], ['garlic', 'Pickled garlic', 441, 200],
  ['beads', 'Prayer beads', 1062, 158], ['driver', 'Screwdriver', 1366, 412]
];
export const stepTime = 1 / 60;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const angle = x => Math.atan2(Math.sin(x), Math.cos(x));
export const locations = {desk:'Security',bench:'Workshop',hall:'Floor 4',rad:'Apt 406',ward:'Apt 406',floor:'Apt 406',tv:'Apt 406',bath:'Apt 312',
  cellar:'Basement',cab:'Service lift',patrol:'East wing',tenant:'Floor 4',pipes:'Apt 512',vent:'Apt 617',laundry:'Laundry B'};
export function task(s) {
  switch(s.room) {
    case 'desk': return s.done.length===orders.length?'Shift complete':'Select a work order';
    case 'bench': return 'Pack up to four tools';
    case 'hall': return 'Mrs Lindholm is waiting';
    case 'bath':
      if (s.blind === 1) return 'Test the new light';
      if (s.work === 3) return 'Lower the blackout blind';
      return ['Undo the lamp clips', 'Replace the tube', 'Secure the fitting'][s.work];
    case 'rad': case 'ward': case 'floor':
      if (s.broken && !s.pinned) return 'Contain the wardrobe';
      if (s.pinned && s.ties < 2) return 'Replace the snapped tie';
      if (s.work === 4) return 'Collect the tools';
      return 'Stop the leak';
    case 'tv': return 'Look at the television';
    default:return roundTask(s);
  }
}
export function targets(s) {
  const arr = [];
  function add(id, label, x, y, duration = 0, rear = false) {
    arr.push({id, label, x, y, duration, rear});
  }
  if (s.result || s.walk > 0) return arr;
  switch (s.room) {
    case 'desk':
      for(const order of orders)add(String(order.id),order.title,0,0);
      break;
    case 'bench':
      for (const [id,label,x,y] of kit) add(id,label,x,y);
      add('leave','Go to '+jobs[s.job].code,1110,751);
      break;
    case 'hall':
      add('enter','Unlock 406',832,380);
      add('talk','Mrs Lindholm',1322,353);
      break;
    case 'rad':
      if (s.work < 4) add('tighten','Turn wrench',485,586,1.35);
      add('bedroom','Wardrobe',1309,415);
      break;
    case 'ward':
      if (s.broken && !s.pinned) add('down','Look at the floor',1150,651);
      else if (s.ties < 2) add('tie',s.ties ? 'Tighten second tie' : 'Bind handles',832,399,0.78);
      else if (s.work === 4) add('collect','Collect tools',809,565,1.1);
      else if (!s.bell && !s.broken) add('hang','Hang bell',835,560,0.7);
      if (!s.broken || s.ties === 2) add('plumbing','Radiator',352,481);
      break;
    case 'floor':
      if (!s.pinned) add('pin','Pin the shadow',802,586,0.64);
      else add('up','Look up',1112,251);
      break;
    case 'tv':
      if (s.ties > 0) add('escape','Reach wardrobe',295,347);
      break;
    case 'bath':
      if (s.blind === 1) add('test','Test light',863,153,0.8);
      else if (s.work < 3) add('light',['Release clips','Fit new tube','Lock clips'][s.work],872,69,[1.55,2.4,1.8][s.work]);
      if (s.blind < 1) add('chain','Pull blind',1468,555,1.4);
      if (s.door > 0 && !s.latched && s.blind < 1) add('latch','Throw bolt',705,488,0.65,true);
      break;
    default:roundTargets(s,add);
  }
  return arr;
}
function fresh(done) {
  return {room:'desk', job:0, done, bag:[], tick:0, here:0, hint:'', hintLeft:0,
    x:0, z:0, yaw:0, tilt:0, turning:0, walk:0, action:'', progress:0, work:0,
    ties:0, bell:false, broken:false, pinned:false, alarm:0, danger:0,
    stage:0, absent:false, door:0, latched:false, blind:0, strike:0, startle:0, lastLook:0,
    result:'', reason:'', flash:0, noise:0, pull:0};
}

export function createShift() {
  let s = fresh([]), cues = [];
  const sound = (id, side=0) => cues.push({id,side});
  const say = (text,seconds=3) => {s.hint=text; s.hintLeft=seconds};
  function release() {
    s.action=''; s.progress=0;
    if (s.blind < 1) s.pull=0;
  }
  function visit(room) {
    release();
    s.room=room; s.here=0; s.x=0; s.z=0; s.yaw=0; s.tilt=0; s.turning=0; s.walk=0.36;
    s.hintLeft=0; sound(room==='tv' ? 'sting':'step');
  }
  function choose(job,bag) {
    s=fresh(s.done); s.job=job;
    if(job===312) {
      s.bag=['driver','tube'];
      visit('bath');
      say('“Third tube this month.”',2.8);
    } else if(job===406||job===617) {
      s.bag=bag || [];
      visit('bench');
      say('Tap tools to pack them. The bag has the service history.',4);
    } else startRound(s,ctx);
  }
  function finish(ok,text) {
    release(); s.result=ok?'done':'lost'; s.reason=text; s.startle=0;
    if(ok && !s.done.includes(s.job)) s.done=[...s.done,s.job];
    sound(ok?'done':'sting');
  }
  const ctx={visit,say,sound,finish,release};
  function complete(id) {
    release();
    if(s.room==='desk')return choose(Number(id));
    if(s.room!=='bench'&&jobs[s.job]?.room)return actRound(s,id,ctx);
    if (s.room==='bench' && id!=='leave') {
      if (s.bag.includes(id)) s.bag=s.bag.filter(item=>item!==id);
      else if (s.bag.length===4) {say('Bag full. Tap a packed tool to put it back.'); return}
      else s.bag=[...s.bag,id];
      sound(id==='bell'?'bell':'pick'); s.hintLeft=0;
      return;
    }
    switch(id) {
      case 'leave':
        if(s.job===617) {
          if(!s.bag.includes('driver'))return say('Need the screwdriver for the fan.');
          return startRound(s,ctx);
        }
        if (!s.bag.includes('wrench')) return say('“Not fixing that without a wrench.”');
        visit('hall'); sound('keys');
        say('“It’s started again. I’ve taken the cat out.”',4); break;
      case 'talk': say('“The wardrobe, dear. Two ties. And do leave the light on.”',5); break;
      case 'enter': visit('rad'); say('Water under the fitting. Scratching in the bedroom.',4); break;
      case 'plumbing': visit('rad'); break;
      case 'bedroom': case 'up': case 'escape':
        visit('ward');
        if(s.broken && !s.pinned) {sound('creak');say('Something is moving across the parquet.')}
        else if(!s.ties) say('Two black grooves around the handles.');
        break;
      case 'tie':
        if(!s.bag.includes('ties')) return say('No long ties. Get them from the workshop.');
        s.ties++; sound('zip');
        if(s.pinned) say('“Right. Back to the leak.”');
        break;
      case 'hang':
        if(!s.bag.includes('bell')) return say('No bell. I’ll have to listen for the wood.');
        s.bell=true; sound('bell'); break;
      case 'tighten':
        s.work++; sound('metal');
        if(!s.ties) {
          visit('tv'); s.danger=3.6;
        } else if(s.work===1) {
          sound(s.bell?'bell':'creak',0.79); say(s.bell?'A single chime from the bedroom.':'The wardrobe creaks.',2);
        } else if (s.work===2 && !s.pinned) {
          s.ties--; s.broken=true; s.danger=s.ties ? (s.bell?23:16):3.6;
          sound('snap',0.72);
          if(!s.ties) visit('tv');
          else { if(s.bell) sound('alarm',0.85); say('A tie snaps in the bedroom.',3) }
        } else if(s.work===4) say('The leak has stopped. Collect the tools from the bedroom.',5);
        break;
      case 'down': visit('floor'); break;
      case 'pin':
        if(!s.bag.includes('silver')) return say('“I left the silver on the bench.”');
        sound('pin'); s.pinned=true; s.danger=0;
        say('The shadow holds. Replace the broken tie.',3); break;
      case 'collect':
        sound('keys'); finish(true,'Leak stopped. Three long cable ties used. Mrs Lindholm has left a slice of cake.'); break;
      case 'light':
        s.work++; sound('metal'); s.flash=0.16;
        if(s.work===1) {
          s.stage=1; s.door=0.01; s.noise=1.5;
          sound('knock',-0.65); say('Two knocks. Behind you.',2.2);
        } else if(s.work===2) sound('buzz');
        else say('The light holds. The blind is free.',3);
        break;
      case 'chain':
        if(s.work!==3) return say('The bead chain is caught under the loose light cover.');
        s.blind=1; s.pull=1; s.door=0; s.latched=true; s.noise=0; s.strike=0;
        s.stage=0; s.flash=0.18; sound('cut'); say('Silence. Test the light.',3); break;
      case 'test': finish(true,'New tube fitted. Blackout blind down. Leave it down.'); break;
      case 'latch': s.latched=true; s.door=0; sound('metal'); say('The bolt holds.'); break;
    }
  }
  function begin(id) {
    const target=targets(s).find(t=>t.id===id);
    if(!target || s.action) return;
    if(s.room==='bath' && ((target.rear ? -1:1)*Math.cos(s.yaw) < 0.54 || s.turning)) return;
    if(id==='tighten' && s.broken && (!s.pinned || s.ties!==2)) {
      say('The bedroom. Now.'); return;
    }
    if(!target.duration || (id==='chain' && s.work<3)) {complete(id);return}
    s.action=id; s.progress=0;
    sound(({chain:'roller',light:'screw',tighten:'ratchet',pin:'breath',valve:'ratchet',key:'keys',isolate:'screw',trap:'ratchet',
      loop:'zip',pair1:'screw',pair2:'screw',walk:'step'})[id]||'pick');
  }
  function bathroom(dt) {
    if(!s.stage) return;
    // The full mirror must leave view. Re-arm only on a deliberate look back.
    const facing=Math.cos(s.yaw);
    if(!s.absent && facing < 0.02) {
      s.absent=true; s.stage++; s.lastLook=s.tick; s.flash=0.095;
      sound(s.stage>=5?'sting':s.stage===4?'slap':'step',0.72);
      if(s.stage===3) sound('drip',0.66);
      if(s.stage===4) sound('knock',-0.8);
      if(s.stage===5) {s.strike=8; sound('breath',0.84)}
      if(s.stage===6) {s.strike=Math.min(3.2,s.strike); sound('breath')}
      if(s.stage>=7) {finish(false,'The projection reached you. Cover the glass before turning again.'); return}
    }
    if(facing>0.63 && s.absent) {
      s.absent=false;
      sound(s.stage===4?'slap':s.stage>=5?'breath':'creak',-0.6);
    }
    if(!s.latched) {
      const was=s.door; s.door+=dt*(1+0.07*(s.stage-1));
      if(was<4 && s.door>=4) {sound('keys',-0.6);say('The handle rattles.',2.2)}
      if(was<9 && s.door>=9) {sound('creak',-0.7);say('The door is opening. Bolt it or lower the blind.',3)}
      if(s.door>=18) {finish(false,'The bathroom door opened. Bolt it from inside to buy time, or close the blind first.');return}
    }
    s.noise-=dt;
    if(s.noise<=0) {
      sound(['','knock','step','creak','slap','breath','breath'][s.stage],s.tick%2 ? 0.84:-0.74);
      s.noise=4.4-0.47*s.stage;
    }
    if(s.strike>0) {
      s.strike-=dt;
      if(s.strike<=0) finish(false,'It reached you from behind. Each look away brings it closer.');
    }
  }
  function step(input={}) {
    s.tick++; s.here+=stepTime;
    s.hintLeft-=stepTime; s.flash=Math.max(0,s.flash-stepTime); s.walk=Math.max(0,s.walk-stepTime);
    if(input.desk) s=fresh(s.done);
    else if(input.retry && s.job) choose(s.job,s.bag);
    else if(input.reset) s=fresh([]);
    if(s.result) {s.startle+=stepTime; return}
    if(input.release) release();
    const bath=s.room==='bath';
    if(bath && input.turn && !s.turning && !s.walk) {
      release();
      s.turning=angle((Math.cos(s.yaw)>0 ? Math.PI:0)-s.yaw);
    }
    if(s.turning) {
      const part=clamp(s.turning,-0.133,0.133);
      s.yaw=angle(s.yaw+part); s.turning-=part; s.tilt*=0.85;
      if(Math.abs(s.turning)<0.001) s.turning=0;
    } else {
      s.yaw=angle(s.yaw+(input.dx||0)); s.tilt=clamp(s.tilt+(input.dy||0),bath?-0.4:-0.12,bath?0.31:0.12);
      if(!bath) s.yaw=clamp(s.yaw,-0.22,0.22);
    }
    const mx=input.mx||0, my=input.my||0;
    s.x=clamp(s.x+(mx*Math.cos(s.yaw)+my*Math.sin(s.yaw))*3.6,-135,135);
    s.z=clamp(s.z+(my*Math.cos(s.yaw)-mx*Math.sin(s.yaw))*3.6,-32,145);
    if(input.press) begin(input.press);
    if(s.action) {
      const a=targets(s).find(t=>t.id===s.action);
      if(!a || (bath && (a.rear?-1:1)*Math.cos(s.yaw)<0.48)) release();
      else {
        s.progress=Math.min(1,s.progress+stepTime/a.duration);
        if(s.action==='chain') s.pull=s.progress;
        if(s.progress>=1) complete(s.action);
      }
    }
    if(s.result) return;
    if(s.room!=='bench'&&jobs[s.job]?.room) return tickRound(s,stepTime,ctx);
    if(bath) bathroom(stepTime);
    if(s.room==='rad' && s.work<4 && s.tick%83===0) sound('drip',-0.55);
    if(s.danger>0) {
      s.danger-=stepTime; s.alarm+=stepTime;
      if(s.alarm>2.65) {sound(s.bell?'alarm':'creak',0.76);s.alarm=0}
      if(s.danger<=0) {
        if(s.room!=='tv') {visit('tv');s.danger=2.7;s.ties=0}
        else finish(false,'It found you at the radiator. Bind both handles before working. A bell buys time. Pin the shadow when a tie snaps.');
      }
    }
  }
  return {step, read:()=>Object.freeze({...s,bag:Object.freeze([...s.bag]),done:Object.freeze([...s.done]),title:jobs[s.job]?.title}),
    drain:()=>{const out=cues; cues=[]; return out}};
}
