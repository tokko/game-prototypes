// Work orders share the shift clock, inventory, hold controls and retry rules.
export const orders = [
  {id:406, code:'406', title:'Radiator leak',
    history:'Wardrobe handles secured with two long ties. Hung a brass bell. Filled holes in parquet. Sharpened silver point.',
    note:'“Pin the shadow, not the door.”'},
  {id:312, code:'312', title:'Bathroom light',
    history:'Replaced mirror twice. Installed blackout blind. Threaded the chain under the lamp cover. Bolt sticks when wet.',
    note:'“Keep it in sight. Once the lamp cover is secure, pull the blind. Break its line of sight.”'},
  {id:101, code:'B1', title:'Ceiling leak', room:'cellar', kit:['torch','wrench','bucket'],
    entry:'Crying behind the service door. “She’s early tonight.”',
    history:'Three buckets. Only the one directly under her fills. The stopcock takes two full turns. Let go if the dripping moves closer.',
    note:'“I tap the far pail with the mop. She follows the sound. Take the stairs with open water.”'},
  {id:102, code:'L1', title:'Lift call button', room:'cab', kit:['top','driver'],
    entry:'Test the fifth-floor call. You’re the only passenger.',
    history:'Fifth-floor call repeatedly diverted to four. Found a wooden top under the sill. The little girl still likes to see it spin.',
    note:'“Let her pick the floor. If she won’t get back in, neither should you.”'},
  {id:103, code:'C4', title:'Security patrol', room:'patrol', kit:['radio','beads'],
    entry:'Two checkpoints to seal. Something keeps pace with you.',
    history:'Playback from C4 shows a second walker, always one side behind me. Twenty minutes of this. It vanishes when I turn to look.',
    note:'“Check C4 at each stop. Face ahead. Hang the beads on its side before walking on.”'},
  {id:409, code:'409', title:'Lockout', room:'tenant', kit:['keys','garlic','radio'],
    entry:'“It’s Mrs Lindholm. I can’t get out. Please use your key.”',
    history:'Never use the master on an unlisted door. Get the tenant’s flat number from the office and ring them on the house line.',
    note:'“If you hear the same voice twice, put a clove through the letterbox and log the call.”'},
  {id:512, code:'512', title:'Knocking pipes', room:'pipes', kit:['wrench','rag'],
    entry:'“It copies the plumber. Lately it’s been going first.”',
    history:'Test both supply lines with the wrench. Wait for each echo. Stop after the second. Listen for a knock you didn’t make.',
    note:'“Isolate the line that knocks by itself. Then tighten the trap. Don’t knock back.”'},
  {id:617, code:'617', title:'Extractor fan', room:'vent',
    entry:'“Same as 304. Has the thyme gone black again?”',
    history:'304 retrofit. Hold the fan still. Loop a spare tie through the grille before cutting away the blackened herbs. It buys a few seconds.',
    note:'“Fresh thyme. Both ends tied down before it gets a hand through. Then restart the fan.”'},
  {id:104, code:'LB', title:'Laundry lights', room:'laundry', kit:['tubes','gloves','driver'],
    entry:'The cabinet was locked. How did a pigeon get in there?',
    history:'Laundry B. Change tubes in pairs. Isolate one bank, change its pair, then switch it back on before touching the other bank.',
    note:'“Never let all four go dark. Even in daylight. And let whoever’s knocking do their own laundry.”'}
];
export const jobs=Object.fromEntries(orders.map(order=>[order.id,order]));
export const supplies={tube:'Replacement tube',torch:'Torch',bucket:'Galvanised pail',top:'Wooden top',
  radio:'Security radio',keys:'Master keys',rag:'Rag',tubes:'Four fluorescent tubes',gloves:'Work gloves'};
export const feeds=['cab','laundry','feed'];
export const channels=['L1  /  LIFT','LB  /  LAUNDRY','C4  /  EAST CORRIDOR'];

export function startRound(s,{visit,say,sound}) {
  const job=jobs[s.job];
  if(s.room!=='bench')s.bag=[...job.kit];
  Object.assign(s,{phase:0,delay:0,side:-1,pulse:0,channel:-1,misses:0,deadline:0,cover:false,heard:0});
  visit(job.room); say(job.entry,4.2);
  if(s.room==='cellar') {s.delay=3.5; sound('cry',.8)}
  if(s.room==='tenant') sound('knock');
  if(s.room==='patrol') sound('breath',-.94);
}
export function roundTask(s) {
  switch(s.room) {
    case 'cellar': return s.work===2?'Carry out the water':'Shut the main  ·  '+s.work+'/2';
    case 'cab': return ['Test the call button','Going up','Fourth floor requested','Check the passengers'][s.phase];
    case 'patrol': return s.channel>=0?'CCTV  ·  '+channels[s.channel]:'Patrol  ·  '+s.work+'/2 sealed';
    case 'tenant': return ['Verify the caller','Check the register','Call the listed flat','Seal the false door','Report the lockout'][s.phase];
    case 'pipes': return s.phase===2?'Tighten the trap':s.phase===1?'Isolate the noisy pipe':s.work===3?'Listen for a knock':'Check both supplies';
    case 'vent': return ['Isolate the fan','Remove old thyme','Renew the ward','Fasten both ends','Test the fan'][s.phase];
    case 'laundry': return !s.phase?'Inspect the cabinet':s.work===3&&!s.off?'Check the door':'Replace tube pairs  ·  '+((s.work&1)+(s.work>>1))+'/2';
  }
}

export function roundTargets(s,add) {
  switch(s.room) {
    case 'cellar':
      if(s.work===2) {
        add('stairs','Take stairs',1220,445);
        add('wetLift','Call lift',925,510);
      } else {
        add('valve','Turn valve',298,450,1.42);
        add('pail','Tap far pail',940,640);
        add('cry','Open service door',1221,390,.65);
      }
      break;
    case 'cab':
      if(s.phase===0) add('five','Floor 5',1440,208);
      if(s.phase===2) {
        if(!s.cover)add('spin','Spin top',637,610,.65);
        add('four','Stop at 4',1420,246);
        add('override','Override',1394,448,.68);
      }
      if(s.phase===3) {
        add('exit','Step out',903,564);
        add('ride','Continue to 5',1420,209,.58);
        add('invite','Call her back',432,403);
      }
      break;
    case 'patrol':
      if(s.delay)break;
      if(s.channel>=0) {
        add('nextCam','Next camera',1225,522);
        add('back','Back to patrol',400,522);
      } else if(s.phase===1) add('walk',s.work===1?'Walk on':'Return to desk',795,402,.85);
      else {
        add('monitor','CCTV',1210,576);
        add('west','Hang left',444,402,.62);
        add('east','Hang right',1103,402,.62);
      }
      break;
    case 'tenant':
      if(s.phase<4)add('key','Master key',1064,399,.76);
      if(s.phase===0)add('ask','Who’s there?',814,260);
      if(s.phase<3)add('phone',['House phone','Check register','Ring 406'][s.phase],1320,267);
      if(s.phase===3)add('clove','Post garlic',822,531,.85);
      if(s.phase===4)add('log','Report 409',1320,267,.74);
      break;
    case 'pipes':
      if(s.phase===2)add('trap','Tighten trap',806,543,1.32);
      else for(const [id,bit,x] of [['red',1,439],['blue',2,1280]]) {
        const name=bit===1?'red':'blue';
        if(s.phase===1)add(id,'Close '+name,x,357,.84);
        else if(s.work===3)add(id,'Knock back',x,357);
        else if(!s.delay&&!(s.work&bit))add(id,'Tap '+name,x,357);
      }
      break;
    case 'vent':
      if(s.phase===0)add('isolate','Stop fan',838,369,.77);
      if(s.phase===1) {
        if(!s.cover)add('loop','Loop spare tie',517,332,.72);
        add('cutHerbs','Cut old ties',895,558,.57);
      }
      if(s.phase===2)add('bundle','Fit thyme',823,543,1);
      if(s.phase===3) {
        if(!(s.work&1))add('bindL','Bind left',630,516,.72);
        if(!(s.work&2))add('bindR','Bind right',1118,516,.72);
      }
      if(s.phase===4)add('fan','Run fan',835,347,.7);
      break;
    case 'laundry':
      if(!s.phase) {add('remove','Remove pigeon',756,578,.92);break}
      if(s.work===3&&!s.off) {add('leaveB','Lock up',837,497,1);break}
      for(const [bit,x,label] of [[1,458,'Left'],[2,1211,'Right']]) {
        add('switch'+bit,label+(s.off&bit?' on':' off'),x,452);
        if((s.off&bit)&&!(s.work&bit))add('pair'+bit,'Fit pair',x,229,1.24);
      }
      add('openB','Answer knock',835,459,.65);
      break;
  }
}

function changeFeed(s,index,{sound,say}) {
  s.channel=index; s.flash=.095; s.hintLeft=0; sound('radio');
  s.x=s.z=s.yaw=s.tilt=0;
  if(index===2) {
    s.cover=true;
    say(s.work?'It crossed behind you.':'Playback  ·  20 minutes ago. It was already there.',3.5);
  }
}
function knock(s,side,{sound,say},who) {
  s.side=side; s.pulse=.63;
  sound('pipe',side*.83);
  say(who+'  ·  '+(side===-1?'Red, left':'Blue, right'),1.8);
}
export function actRound(s,id,ctx) {
  const {say,sound,finish,visit}=ctx;
  switch(id) {
    case 'pail':
      sound('pail',.5); s.phase=1; s.delay=.57; s.flash=.09;
      say('She turns towards the sound.',1); break;
    case 'cry': finish(false,'She was crying on both sides of that door. Let the pails tell you where she is.');break;
    case 'valve':
      if(s.phase!==2)return finish(false,'Two hands on the valve. A third on your wrist. Draw her to the far pail before each turn.');
      sound('metal'); s.work++;
      if(s.work===1) {s.phase=3; s.delay=1.5; say('One turn left. She heard the valve.')}
      else say('Water off. The nearest pail is full.',4);
      break;
    case 'stairs':finish(true,'Water off. Three pails emptied. A wet handprint on the ceiling above every stair.');break;
    case 'wetLift':finish(false,'The doors shut. The water started climbing. Use the stairs with open water.');break;
    case 'five':s.phase=1;s.delay=2.2;s.hintLeft=0;sound('motor');break;
    case 'spin':s.cover=true;s.pulse=4;sound('toy',-.59);say('“I pushed four. Don’t go up with him.”',4);break;
    case 'four':
      s.phase=3;s.flash=.17;sound('chime');sound('breath',.88);
      say('She steps out. Her eyes follow something behind you.',5);break;
    case 'override':case 'ride':
      finish(false,'You continued to five. The overload bell rang. The lift was rated for twelve people.');break;
    case 'invite':sound('breath',.85);say('She shakes her head and backs away. “Get out.”',4);break;
    case 'exit':finish(true,'Call relay working. Closed the lift for inspection. The counter recorded three passengers.');break;
    case 'monitor':changeFeed(s,s.work?2:0,ctx);break;
    case 'nextCam':changeFeed(s,(s.channel+1)%feeds.length,ctx);break;
    case 'back': changeFeed(s,-1,ctx);break;
    case 'west':case 'east':
      if(!s.cover)return say('Verify the follower on camera C4 first.');
      if((id==='west'?-1:1)!==s.side)return finish(false,'You left your other side open. Check the figure behind your shoulder on C4.');
      sound('keys',s.side);s.work++;s.phase=1;
      say('The beads go still. Only one set of footsteps.',3);break;
    case 'walk':
      if(s.work===2)return finish(true,'Both checkpoints sealed. C4 shows a single person walking back. Keep the last twenty minutes of tape.');
      visit('patrol');s.phase=0;s.cover=false;s.side*=-1;s.delay=0;sound('step',s.side);
      say('Another set of steps. Check the second landing.',3);break;
    case 'ask':sound('knock');say('“It’s Mrs Lindholm, dear. I’ve taken the cat out.”',4);break;
    case 'phone':
      s.phase++;sound(s.phase===2?'radio':'phone',.72);
      say(['','“Night desk. Got a name for me?”','“Lindholm, 406. The fourth floor ends at 408.”','406 answers. “I’m in bed, dear.” The door says it too.'][s.phase],5.4);
      if(s.phase===3){s.flash=.14;sound('slap');s.deadline=12}
      break;
    case 'key':finish(false,'The key turned in a lock the building never had. Check the register before answering a lockout.');break;
    case 'clove':s.phase=4;s.deadline=0;sound('cut');s.flash=.12;say('Something spits the clove back out. The lock goes quiet.');break;
    case 'log': finish(true,'No such flat. Logged a strip of damp wallpaper between 408 and the stairs. Mrs Lindholm sends her regards.');break;
    case 'red':case 'blue': {
      const side=id==='red'?-1:1;
      if(s.phase===1) {
        if(s.side!==side)return finish(false,'The knocking came through the other line. Close the one that knocked first.');
        s.phase=2;s.pulse=s.deadline=0;sound('metal');say('The knocking stops. The trap is still loose.');break;
      }
      if(s.work===3)return finish(false,'It was waiting for your reply. After both echoes, put the wrench down and listen.');
      s.work|=side===-1?1:2;
      s.delay=s.work===3?.48:1.02;
      knock(s,side,ctx,'Your wrench');break;
    }
    case 'trap':sound('ratchet');finish(true,'Trap tightened. Dry under the sink. Someone in the next flat just tapped a pipe.');break;
    case 'isolate':s.phase=1;sound('cut');say('Two rotten ties. A third groove in the frame.');break;
    case 'loop':
      if(!s.bag.includes('ties'))return say('No ties in the bag. Repack at the workshop.');
      s.cover=true;sound('zip');say('Spare tie looped. The grille holds.');break;
    case 'cutHerbs':
      if(!s.bag.includes('thyme')||!s.bag.includes('ties'))return say('I need thyme and long ties. Open the bag to repack.',4);
      s.phase=2;sound('snap');s.flash=.11;s.deadline=s.cover?13:4.7;
      say(s.cover?'The spare tie takes the strain.':'The grille gives way. Hurry.');break;
    case 'bundle':s.phase=3;sound('breath');say('The smell makes it recoil. Tie both ends.',2);break;
    case 'bindL':case 'bindR':
      s.work|=id==='bindL'?1:2;sound('zip');
      if(s.work===3){s.phase=4;s.deadline=0;s.flash=.11;say('The claws slip away. Test the motor.')}
      break;
    case 'fan':sound('motor');finish(true,'Airflow restored. Fresh thyme secured. Put 304 and 617 on the same replacement schedule.');break;
    case 'remove':visit('laundry');s.off=0;s.phase=1;sound('knock');say('A knock at the glass. All four lamps are still on.',3.6);break;
    case 'switch1':case 'switch2':
      s.off^=id==='switch1'?1:2;sound(s.off?'cut':'buzz');s.flash=.1;
      if(s.off===3)return finish(false,'All four lamps went out. The door opened. Restore each pair before cutting power to the next.');
      if(s.off) {sound('knock');say('“Aren’t you going to let me in?”')}
      else say(s.work===3?'Both banks lit. Lock the door.':'Both banks lit.');
      break;
    case 'pair1':case 'pair2':s.work|=id==='pair1'?1:2;sound('metal');say('Two new tubes. Power is still off on this side.');break;
    case 'openB':finish(false,'You opened the laundry door. The man outside had been knocking from inside the glass.');break;
    case 'leaveB':sound('keys');finish(true,'Four new tubes. Laundry B locked. The pigeon is back in the cabinet.');break;
  }
}

export function tickRound(s,dt,ctx) {
  const {say,sound,finish,release}=ctx;
  s.pulse=Math.max(0,s.pulse-dt);
  if(s.deadline>0) {
    const before=s.deadline;
    s.deadline=Math.max(0,before-dt);
    if(s.room==='tenant'&&before>9&&s.deadline<=9){s.flash=.1;sound('creak');say('The chain stretches. A mouthful of eyes.',3)}
    if(before>3&&s.deadline<=3){s.flash=.1;sound('slap')}
    if(!s.deadline) {
      finish(false,({vent:'The grille buckled. Loop a spare tie first. Once the old thyme is gone, secure the fresh bundle at both ends.',
        tenant:'The bolt slid back by itself. When you hear the two voices, get the garlic through the letterbox.',
        pipes:'The knock worked its way out of the wall. Shut the line that knocked on its own.'})[s.room]);
      return;
    }
  }
  const elapsed=s.delay>0&&s.delay<=dt;
  s.delay=Math.max(0,s.delay-dt);
  if(s.room==='cellar'&&s.work<2) {
    if(elapsed) {
      s.phase=(s.phase+1)%4; s.delay=[3.5,2,4.6,1.9][s.phase];s.flash=.074;
      sound(s.phase===0?'breath':'creak',s.phase===0?-.8:.3);
      say(['A splash at your feet.','Drips in the middle pail.','Only the far pail is filling.','The dripping is getting closer.'][s.phase],1.9);
    }
    if(s.tick%52===0)sound('drip',[-.7,-.18,.34,-.18][s.phase]);
  }
  if(s.room==='cab'&&s.phase===1) {
    if(s.delay<1.38&&s.delay>1.17||s.delay<.53&&s.delay>.27)s.flash=.09;
    if(elapsed){s.phase=2;s.flash=.17;sound('chime');sound('drip',-.68);say('A wet mitten presses four.',4)}
  }
  if(s.room==='patrol'&&!s.phase&&s.channel<0) {
    if(s.yaw*s.side>.09&&!s.delay) {
      release();s.cover=false;s.delay=1.6;s.misses++;s.flash=.1;sound('breath',s.side);
      say('It slips out of sight. Footsteps cross behind you.',2.6);
      if(s.misses===3)finish(false,'The third time you turned, it was waiting. Use C4 without looking directly at it.');
    }
    if(elapsed){s.side*=-1;sound('step',s.side)}
  }
  if(s.room==='pipes'&&elapsed) {
    if(s.heard===2) {
      s.phase=1;s.deadline=10;knock(s,-s.side,ctx,'An unprompted knock');s.hintLeft=5;
    } else {
      s.heard++;knock(s,s.side,ctx,s.heard===1?'An echo':'An echo, much faster');
      if(s.heard===2)s.delay=2.3;
    }
  }
  if(s.room==='pipes'&&s.phase===1&&s.tick%146===0&&s.pulse===0) knock(s,s.side,ctx,'Another knock');
  if(s.room==='laundry'&&s.phase&&s.work!==3&&s.tick%270===0)sound('knock');
}
export function roundArt(s) {
  const lost=s.result==='lost';
  switch(s.room) {
    case 'cellar':return lost?'ceiling':s.work===2?'cellar':['ceiling','middle','far','middle'][s.phase];
    case 'cab':return s.phase===2?'lift':s.phase===3?'landing':'cab';
    case 'patrol':return feeds[s.channel]||'patrol';
    case 'tenant':return lost||s.phase===3&&s.deadline<=9?'demon':'tenant';
    case 'pipes':return lost?'reach':'pipes';
    case 'vent':return lost?'unsealed':['vent','vent','unsealed','bundle','thyme'][s.phase];
    case 'laundry':return lost?'dark':s.phase?'laundry':'breaker';
  }
}
