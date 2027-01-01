import * as P from './plan.js'
import * as M from './site.js'
// The night residents come from Night Maintenance. Each keeps its own hour, its own
// way of choosing a place to live and one containment that works. The player sets a
// house rule once. Whoever covers night rounds repeats it every evening.
// Times are minutes after 08:00. Rounds start at 21:00 and the dead retire at 06:00.
export const ROUNDS=780
export const DAWN=1320
export const DUSK=720
export const REST_COST=200
export const PREMIUM=35
export const CALM=20
export const BOLD=5
export const residents={
  pipes:{code:'512',name:'The knocking pipes',hour:1050,item:'valve',cost:4,review:'Something knocked back in the pipes',
    intro:'A knock in the bathroom wall. Then the same knock again, a little faster.',
    note:'Tap both supply lines and wait for each echo. After the second, put the wrench down and listen. It copies the plumber. Lately it has been going first.',
    lair:'Lives at the end of the longest pipe run, in the guest room farthest from the laundry.',
    methods:['Knock back so it knows we heard','Wait, then shut the line that knocks by itself','Tighten every joint and keep tapping'],right:1,
    wrong:{0:'It was waiting for a reply. The knocking moved into the headboard.',2:'The knocking came through the other line. Somebody has to listen first.'},
    held:'One line shut. The wall is quiet.'},
  wardrobe:{code:'406',name:'The wardrobe',hour:930,item:'wardrobe',cost:4,review:'The wardrobe opened by itself',
    intro:'There is a wardrobe in the room. Nobody remembers ordering one.',
    note:'Two long ties on the handles. Filled more holes in the parquet and sharpened the silver point again. People always watch the doors. I watch the floor.',
    lair:'Takes the roomiest guest room.',
    methods:['Nail the doors shut','Empty it and check the back panel','Tie the handles and pin its shadow'],right:2,
    wrong:{0:'The nails were on the carpet by midnight, in a neat row. Something crossed the floor.',1:'The back panel was further away than the wall.'},
    held:'The shadow is pinned and both ties hold.'},
  ceiling:{code:'B1',name:'The woman on the ceiling',hour:960,item:'pail',cost:3,radius:6,review:'Water dripped from a dry ceiling',
    intro:'Wet handprints above the walkway. They start at the water.',
    note:'Three pails, and only the one directly under her fills. I tap the far one with the mop and she follows the sound. That is when you have time for the stopcock.',
    lair:'Crawls out from the pool or the laundry and visits the nearest doors.',
    methods:['Find out who is crying','Tap the far pail, then shut off the water','Mop under her as she moves'],right:1,
    wrong:{0:'The crying was on both sides of the door.',2:'The mop came back with hair on it. She followed it.'},
    held:'The far pail is full. She is above it.'},
  girl:{code:'L1',name:'The girl in the yellow coat',hour:870,item:'top',cost:0,radius:7,review:'A child was crying on the stairs',
    intro:'A small girl in a yellow duffel coat and red boots. She asks which floor you want.',
    note:'I chose the floor once. Never again. She still likes to see the wooden top spin, and when she refuses to go somewhere, neither should you.',
    lair:'Waits by the stairs, or at the street entrance if there are none.',
    methods:['Spin her top and let her choose the floor','Take her straight to the top floor','Coax her back to where she came from'],right:0,
    wrong:{1:'She stepped out early. Her eyes followed something behind your caretaker.',2:'She shook her head and backed away. Then the lights went.'},
    held:'The top is spinning. She warns the crew about the others.'},
  laundry:{code:'LB',name:'The laundry visitor',hour:1140,cost:5,radius:5,review:'Someone kept knocking on the laundry door',
    intro:'A knock on the laundry door. From the inside.',
    note:'Change the tubes in pairs. Never let all of them go dark, not even in daylight. And let whoever is knocking do their own laundry.',
    lair:'Comes to the laundry. Two lamps within four tiles of the machines keep it out for good.',
    methods:['Cut the power and replace every tube','See who is knocking','Keep one bank lit and ignore the knocking'],right:2,
    wrong:{0:'All the lamps went out. The door opened.',1:'The man outside had been knocking from inside the glass.'},
    held:'One bank stays lit. The knocking gave up.'},
  mirror:{code:'312',name:'The smiling reflection',hour:1200,item:'mirror',cost:6,review:'My reflection smiled first',
    intro:'A guest says the bathroom mirror is running late.',
    note:'Replaced the glass twice and it made no difference. It comes closer whenever you look away. It cannot cross what it cannot see through.',
    lair:'Drawn to a room where the shower has a clear view of the bed. Without one it takes the finest room.',
    methods:['Keep watching it and lower the blackout blind','Turn around and work quickly','Hang a new mirror'],right:0,
    wrong:{1:'Two knocks, right behind the caretaker. It had moved.',2:'The new one was already smiling when it came out of the box.'},
    held:'The blind is down. There is nothing to look through.'},
  follower:{code:'C4',name:'The second walker',hour:990,item:'camera',cost:3,radius:8,review:'Too many footsteps in the corridor',
    intro:'The night walk takes one person. The floor creaks for two.',
    note:'The tape shows somebody one step behind me, always on the same side. Gone when I turn to look. Prayer beads stop it, if you know which side to hang them.',
    lair:'Needs a long corridor and follows whoever works nights. A camera halves the time it takes to find.',
    methods:['Turn around fast and catch it','Check the camera, then hang beads on its side','Walk faster and do not stop'],right:1,
    wrong:{0:'It was waiting for the third time somebody turned around.',2:'It can walk faster too.'},
    held:'The beads have gone still. One set of footsteps.'},
  vent:{code:'617',name:'The thing in the fan',hour:1110,item:'fan',cost:18,lasts:3,review:'Fingers in the bathroom vent',
    intro:'The extractor fan is off. It still hums.',
    note:'The thyme goes black after three nights. Loop a spare tie through the grille before you touch the old ones. It only needs a few seconds.',
    lair:'Squeezes into the smallest guest room. Fresh thyme lasts three nights.',
    methods:['Cut out the black thyme, then fit fresh','Run the fan at full speed all night','Loop a spare tie, then swap the thyme'],right:2,
    wrong:{0:'The grille gave way in between. It got a hand through.',1:'The motor burned out. The blades kept turning.'},
    held:'Fresh thyme, both ends tied.'},
  tenant:{code:'409',name:'The tenant who never checked in',hour:1020,cost:2,review:'A voice next door kept asking to be let out',
    intro:'“I am locked out, dear. Room 409.” The motel has no room 409.',
    note:'Rang the real tenant. She was in bed, and the voice at the door said so too. I stopped arguing and posted a clove of garlic.',
    lair:'Moves into any empty, ready room. If there is no vacancy it reads the sign and leaves.',
    methods:['Let it in with the master key','Check the register, then post garlic through the door','Find it a bed for the night'],right:1,
    wrong:{0:'The key turned in a lock the building never had.',2:'It said thank you in two voices and asked for the room next door as well.'},
    held:'No such guest in the register. The lock stopped turning.'}
}
export const shows={never:'Never',booked:'For ghost tourists',always:'Every night'}
const order=Object.keys(residents)
export const ghost=(s,id)=>s.night?.ghosts.find(g=>g.id===id)
export const content=g=>g.id==='girl' && g.known && g.method===residents.girl.right
export const fame=s=>s.night?.fame||0
// Small motels only attract a few residents. Eighteen rooms can house all nine.
export const capacity=s=>Math.min(9,1+Math.floor(s.rooms.length/2))
const roomOf=(s,id)=>s.rooms.find(r=>r.id===id)
const occupant=(s,r)=>s.guests.find(g=>g.id===r.guest)
const size=r=>P.cells(r.plan).length
const steps=(a,b)=>Math.abs(P.col(a)-P.col(b))+Math.abs(P.row(a)-P.row(b))
const doorstep=r=>r.plan.entry[0]+r.plan.entry[1]
const inRoom=(s,r)=>r && {floor:M.floorOf(r.id),n:M.roomNode(s,r.id)[1],room:r.id}

// Walk a straight line of sight across the grid. Walls and doors both block it.
function sees(p,a,b){
  const dx=P.col(b)-P.col(a),dy=P.row(b)-P.row(a),n=Math.max(Math.abs(dx),Math.abs(dy))*4
  const clear=(u,v)=>!p.edges[P.edge(u,v)]
  let at=a
  for(let i=1;i<=n;i++){
    const next=P.cell(Math.round(P.col(a)+dx*i/n),Math.round(P.row(a)+dy*i/n))
    if(next===at)continue
    if(!p.tiles[next])return false
    const h=P.cell(P.col(next),P.row(at)),v=P.cell(P.col(at),P.row(next))
    if(h===at||v===at){if(!clear(at,next))return false}
    else if(!(clear(at,h)&&clear(h,next)) && !(clear(at,v)&&clear(v,next)))return false
    at=next
  }
  return true
}
export function exposed(r){
  const at=k=>r.plan.items.filter(i=>i.kind===k).flatMap(P.footprint)
  return at('shower').some(a=>at('bed').some(b=>sees(r.plan,a,b)))
}
function anchor(s,kind){
  for(const p of Object.values(s.site)){
    const item=kind && p.items.find(i=>i.kind===kind)
    if(!item)continue
    if(p.ids[item.n]){
      const r=roomOf(s,p.ids[item.n])
      if(r)return inRoom(s,r)
    }
    const n=P.footprint(item).flatMap(n=>P.dirs.filter(d=>p.edges[P.edge(n,n+d)]!=='wall').map(d=>n+d)).find(n=>p.public?.includes(n))
    if(n!==undefined)return {floor:p.floor,n,anchored:true}
  }
}
const stop=(s,k)=>M.hasStop(s,k)?{floor:1,n:M.stop(s,k)[1]}:null
// Where a resident lives tonight. Null means the motel gives it nowhere to be.
export function lair(s,id){
  if(!s.site)return null
  const own=anchor(s,residents[id].item)
  if(own)return own
  const rooms=s.rooms.filter(r=>r.plan)
  const best=score=>inRoom(s,rooms.slice().sort((a,b)=>score(b)-score(a)||a.id-b.id)[0])
  const p=s.site[1]
  switch(id){
    case 'wardrobe':return best(size)||null
    case 'vent':return best(r=>-size(r)+r.id/1000)||null
    case 'pipes':{
      const [,n]=M.stop(s,'wash')
      return best(r=>steps(doorstep(r),n)+30*(M.floorOf(r.id)-1))||null
    }
    case 'mirror':return inRoom(s,rooms.find(exposed))||best(r=>(r.plan.bonus||0)+(r.fit==='suite'?20:r.fit==='family'?5:0))||null
    case 'ceiling':return stop(s,'pool')||stop(s,'wash')
    case 'laundry':return stop(s,'wash')
    case 'girl':return {floor:1,n:s.built.second && M.stairsOf(p)[0]||M.entrances(p)[0].n}
    case 'follower':{
      const long=Object.values(s.site).filter(f=>f.public?.length>=40).sort((a,b)=>b.public.length-a.public.length)[0]
      if(!long)return null
      const from=long.floor===1?M.stop(s,'front')[1]:M.stairsOf(long)[0]
      return {floor:long.floor,n:long.public.reduce((a,b)=>steps(b,from)>steps(a,from)?b:a)}
    }
    case 'tenant':return inRoom(s,rooms.filter(r=>!r.guest&&!r.dirty&&!r.broken).at(-1))||null
  }
}
export function warded(s,g){
  if(g.id!=='laundry' || !g.home)return false
  const p=s.site[1]
  return p.items.filter(i=>i.kind==='lamp' && steps(i.n,g.home.n)<=4).length>=2
}
// Rooms that will notice. Shared walls carry it between rooms, doors along corridors.
export function reach(s,g,wide=g.breakout||g.bold){
  const h=g.home
  if(!h)return []
  const level=s.rooms.filter(r=>r.plan && M.floorOf(r.id)===h.floor)
  if(wide)return level
  if(!h.room){
    const radius=residents[g.id].radius||5
    return level.filter(r=>steps(doorstep(r),h.n)<=radius)
  }
  const own=new Set(P.cells(roomOf(s,h.room)?.plan||{tiles:{}}))
  return level.filter(r=>r.id===h.room || P.cells(r.plan).some(n=>P.dirs.some(d=>own.has(n+d))))
}
export const tourists=(s,g)=>reach(s,g).some(r=>occupant(s,r)?.kind==='hunter')
const willShow=g=>g.show!=='never' || content(g)
export function claimable(s){return !!s.night?.ghosts.some(g=>g.home && willShow(g))}
// Work happens at the lair, except the register check, which happens at reception.
export const spot=(s,g)=>g.id==='tenant'||!g.home?M.stop(s,'front'):[g.home.floor,g.home.n]
function stand(s,g){
  if(!g.home)return
  g.floor=g.home.floor;g.route=[]
  ;[g.x,g.y]=M.location(s,[g.home.floor,g.home.n])
}
// Recompute homes after any change to rooms, rules or the floor plan.
export function settle(s,ctx){
  if(!s.night || !s.site)return
  for(const r of s.rooms)delete r.haunt
  for(const g of s.night.ghosts){
    const active=g.state==='loose'||g.state==='held'
    if(g.id!=='tenant' || !active || !roomOf(s,g.home?.room))g.home=lair(s,g.id)
    if(!g.home && active)g.state='absent'
    if(active || g.floor===undefined || !s.site[g.floor])stand(s,g)
    if(g.id!=='tenant' && willShow(g))for(const r of reach(s,g))(r.haunt??=[]).push(g.id)
    const j=s.jobs.find(j=>j.type==='ward' && j.target===g.id)
    if(!j)continue
    if(g.home || g.id==='tenant')j.floor=spot(s,g)[0]
    else ctx.cancel(j)
  }
}
export function open(s){
  s.night={fame:0,open:true,desk:'any',next:0,ghosts:[],rested:[],news:null}
}
function welcome(s,ctx){
  const n=s.night,today=ctx.day
  if(!n.open || today<n.next || today<2 || !s.rooms.length || s.mode==='lot' && s.rooms.length<2)return
  if(n.ghosts.length+n.rested.length>=capacity(s))return
  const id=order.find(k=>!ghost(s,k) && !n.rested.includes(k) && (k!=='tenant'||n.ghosts.length>3) && lair(s,k))
  if(!id)return
  n.ghosts.push({id,since:today,method:null,tried:[],known:false,show:'never',pent:20,state:'hidden',home:null,floor:1,x:0,y:0,route:[],thyme:0,nights:0})
  n.next=today+3;n.news=id
  n.fame=Math.min(30,n.fame+2)
  settle(s,ctx)
  ctx.note(residents[id].name+' moved in. Set a house rule in the night book.','ghost')
}
function assign(s,g,ctx){
  const j=ctx.task('ward',g.id)
  j.floor=spot(s,g)[0]
}
function prepare(s,ctx){
  settle(s,ctx)
  s.night.tonight={frights:0,sightings:0,held:0,loose:0}
  // Whoever comes out first is dealt with first.
  for(const g of s.night.ghosts.slice().sort((a,b)=>residents[a.id].hour-residents[b.id].hour)){
    delete g.breakout;delete g.bold;delete g.prey;delete g.lesson
    g.pulse=0
    if(g.pent>=100 && g.home){
      g.breakout=true;g.state='due'
      ctx.note(residents[g.id].name+' has been shut in too long. Nothing will hold it tonight.','ghost')
      continue
    }
    if(!g.home && g.id!=='tenant'){g.state='absent';continue}
    if(warded(s,g)){g.state='held';stand(s,g);continue}
    if(g.thyme>0){g.thyme--;g.state='held';stand(s,g);continue}
    g.state='due'
    // Shows for tourists pause while it is calm. Performing every night has no such
    // brake, and a resident with too much freedom starts to use the whole floor.
    const perform=!content(g) && (g.show==='always' || g.show==='booked' && g.pent>=CALM && tourists(s,g))
    if(perform && g.pent<=BOLD){
      g.bold=true
      ctx.note(residents[g.id].name+' has the run of floor '+g.home.floor+' tonight.','ghost')
    }
    if(g.method!==null && !perform)assign(s,g,ctx)
  }
}
function fright(s,g,ctx){
  const def=residents[g.id],n=s.night,t=n.tonight,near=reach(s,g,false)
  for(const r of reach(s,g)){
    const p=occupant(s,r)
    if(!p || p.route.length || !['sleep','room'].includes(p.state))continue
    // Tourists pay for a show. Without a working rule there is nobody in charge of it.
    if(p.kind==='hunter'){
      witness(s,g,p,ctx)
      if(g.known && !g.breakout && !g.bold)continue
    }
    // A party that is still up thinks it is part of the entertainment.
    if(p.kind==='party' || g.id==='follower' && !g.breakout)continue
    p.fright=(p.fright||0)+1
    t.frights++;s.today.frights++
    n.fame=Math.min(30,n.fame+.08)
    s.reach=Math.max(0,(s.reach||0)-.25)
    ctx.complain(p,def.review)
    // A breakout wakes the whole floor, but only the nearest rooms leave at once.
    if(p.fright<2 && !(g.breakout && near.includes(r)))continue
    const refund=Math.round(p.paid/2)
    ctx.charge('sales',-refund)
    p.state='room';p.leave=p.until=s.now
    ctx.note(p.name+' fled room '+r.id+' in the night. Refunded $'+refund+'.','ghost')
  }
}
function witness(s,g,p,ctx){
  const seen=p.seen??=[]
  if(seen.includes(g.id))return
  seen.push(g.id)
  if(p.expectation)p.expectation.evidence.ghost=true
  g.fed=true
  s.night.tonight.sightings++;s.today.sightings++
  s.night.fame=Math.min(30,s.night.fame+(seen.length>1?.2:.6))
  if(!g.known || g.breakout || g.bold)return
  ctx.charge('sales',16);s.today.haunt+=16
  ctx.note(p.name+' saw '+residents[g.id].name.toLowerCase()+' and bought the photo. +$16','ghost')
}
function emerge(s,g,ctx){
  if(g.id==='tenant'){
    g.home=lair(s,'tenant')
    if(!g.home){
      g.state='absent'
      const j=s.jobs.find(j=>j.type==='ward' && j.target===g.id)
      if(j)ctx.cancel(j)
      ctx.note('Something at the door read the No Vacancy sign and left.','ghost')
      return
    }
  }
  g.state='loose';stand(s,g)
  s.night.tonight.loose++
  if(g.breakout){
    const r=reach(s,g).find(r=>r.id===g.home.room) || reach(s,g)[0]
    if(r && !r.broken){r.broken=true;ctx.task('fix',r.id)}
    ctx.note(residents[g.id].name+' broke loose on floor '+g.home.floor+'.','ghost')
  }
  if(g.id==='tenant'){
    const r=roomOf(s,g.home.room)
    r.dirty=true;ctx.task('clean',r.id)
    ctx.note('Somebody is in room '+r.id+'. Nobody checked in.','ghost')
  }
  if(g.id==='laundry' && s.linen){
    const lost=Math.min(2,s.linen)
    s.linen-=lost;ctx.soil(lost)
    ctx.note(lost+' clean linen sets are wet through and back on the floor.','ghost')
  }
}
function haunt(s,g,ctx){
  if(g.id==='follower'){
    const crew=ctx.crew()
    g.prey=crew.length?crew[g.pulse%crew.length].id:null
    const w=crew.find(w=>w.id===g.prey)
    if(w && !w.rest){
      w.breakLeft=Math.max(w.breakLeft||0,40)
      ctx.note(ctx.nameOf(w)+' will not walk that corridor alone. Taking a break.','ghost')
    }
  }
  fright(s,g,ctx)
  g.pulse++
}
function prowl(s,g,ctx){
  if(g.id==='follower' && g.prey!=null){
    const w=s.staff.find(w=>w.id===g.prey)
    if(w && !w.home){g.floor=w.floor;g.x+=(w.x-15-g.x)*.3;g.y+=(w.y-7-g.y)*.3}
    return
  }
  if(g.id!=='ceiling' || g.state!=='loose')return
  if(ctx.walk(g,2.1) || s.now%25)return
  const doors=reach(s,g)
  if(!doors.length)return
  const r=doors[Math.floor(s.now/25)%doors.length]
  try{M.go(s,g,[g.home.floor,doorstep(r)])}catch{g.route=[]}
}
function dawn(s,ctx){
  const n=s.night,t=n.tonight||{}
  const friend=n.ghosts.some(g=>content(g) && g.state==='held')
  for(const g of n.ghosts){
    const state=g.state
    if(state==='held')t.held++
    if(content(g))g.pent=0
    else if(g.breakout)g.pent=25
    // Only a show under a working rule lets off steam. Unchecked, it grows bolder.
    else if(state==='loose')g.pent=g.known?Math.max(0,g.pent-(g.fed?25:15)):Math.min(100,g.pent+16)
    else if(state==='held')g.pent=Math.min(100,g.pent+(friend?6:9))
    else g.pent=Math.min(100,g.pent+5)
    g.last=g.breakout?'breakout':state
    g.nights++
    delete g.breakout;delete g.bold;delete g.prey;delete g.fed
    g.state='hidden';g.route=[]
    const j=s.jobs.find(j=>j.type==='ward' && j.target===g.id)
    if(j)ctx.cancel(j)
  }
  if(n.ghosts.length)ctx.note('Night report: '+t.held+' contained, '+t.loose+' loose, '+t.frights+' frights, '+t.sightings+' sightings.','ghost')
  n.report={...t}
  settle(s,ctx)
}
export function step(s,t,ctx){
  if(t===DUSK){
    if(!s.night){if(ctx.day<2)return;open(s)}
    if(!s.site)ctx.survey()
    if(s.site)welcome(s,ctx)
  }
  if(!s.night || !s.site)return
  if(t===0){s.night.fame*=.93;settle(s,ctx)}
  if(t===ROUNDS)prepare(s,ctx)
  if(t===DAWN){dawn(s,ctx);return}
  if(t<ROUNDS || t>DAWN)return
  for(const g of s.night.ghosts){
    const hour=residents[g.id].hour
    if(t===hour && g.state==='due')emerge(s,g,ctx)
    if(g.state==='loose' && t>=hour && (t-hour)%110===0)haunt(s,g,ctx)
    // The girl is good company. Tourists may meet her without upsetting anyone.
    if(t===hour+30 && content(g) && g.state==='held')
      for(const r of reach(s,g)){const p=occupant(s,r);if(p?.kind==='hunter')witness(s,g,p,ctx)}
    prowl(s,g,ctx)
  }
}
// The first attempt is slow. Once the rule is known it becomes part of the round.
export const minutes=(s,g)=>(g.known?14:28)/(g.id==='follower' && Object.values(s.site).some(p=>p.items.some(i=>i.kind==='camera'))?2:1)
// A worker finished the house rule. Only the right one holds.
export function perform(s,w,id,ctx){
  const g=ghost(s,id)
  if(!g || g.method===null)return
  const def=residents[id]
  ctx.charge('supplies',def.cost)
  if(g.method===def.right){
    const first=!g.known
    g.known=true;g.state='held'
    if(def.lasts)g.thyme=def.lasts-1
    if(id==='tenant')g.home=null
    else stand(s,g)
    ctx.note(first?'The rule works. '+def.held:def.held,'ghost')
    settle(s,ctx)
    return
  }
  g.lesson=def.wrong[g.method]
  g.tried.push(g.method);g.method=null
  g.pent=Math.min(100,g.pent+15)
  w.breakLeft=75
  ctx.note(ctx.nameOf(w)+' is badly shaken. '+g.lesson,'ghost')
  if(id==='tenant')g.home=lair(s,id)
  if(g.home){emerge(s,g,ctx);if(g.state==='loose')haunt(s,g,ctx)}
}
export function command(s,cmd,id,arg,ctx){
  const n=s.night,g=ghost(s,id)
  if(!n)return false
  switch(cmd){
    case 'method':{
      if(!g || g.known || !Number.isInteger(arg) || !residents[id].methods[arg] || g.tried.includes(arg))return false
      g.method=arg
      const t=ctx.minute
      if(!g.breakout && t>=ROUNDS && t<DAWN && ['due','loose'].includes(g.state) && !s.jobs.some(j=>j.type==='ward' && j.target===id))assign(s,g,ctx)
      break
    }
    case 'show':
      if(!g || !g.known || id==='girl' || !Object.hasOwn(shows,arg))return false
      g.show=arg
      break
    case 'rest':
      if(!g || !g.known || g.pent>=50 || s.cash<REST_COST)return false
      ctx.charge('capital',REST_COST)
      n.ghosts=n.ghosts.filter(q=>q!==g);n.rested.push(id)
      for(const j of s.jobs.filter(j=>j.type==='ward' && j.target===id))ctx.cancel(j)
      ctx.note(residents[id].name+' has been laid to rest.','ghost')
      break
    case 'salt':n.open=!n.open;if(n.open)n.next=Math.max(n.next,ctx.day+1);break
    case 'desk':n.desk=n.desk==='any'?'hunters':'any';break
    default:return false
  }
  settle(s,ctx)
  return true
}
