import * as P from './plan.js'
import * as M from './site.js'
import * as N from './night.js'
// One fixed step is one simulated minute. All money is in whole dollars.
export const DAY = 1440, OVERHEAD = 105, OWNER_RATE = 24
export const staffList = [
  {name:'You', title:'Owner', wage:0, speed:1, roles:['desk','clean','laundry','fix','ward']},
  {name:'Maya', title:'Housekeeper', wage:140, speed:1.12, skill:'clean', roles:['clean','laundry']},
  {name:'Leo', title:'Desk clerk', wage:120, speed:1.05, skill:'desk', roles:['desk']},
  {name:'Jo', title:'Technician', wage:150, speed:1.15, skill:'fix', roles:['fix']},
  {name:'Nina', title:'Housekeeper', wage:140, speed:1.12, skill:'clean', roles:['clean'], minRooms:8},
  {name:'Sam', title:'Laundry attendant', wage:105, speed:1.1, skill:'laundry', roles:['laundry'], minRooms:8},
  {name:'Tess', title:'Night clerk', wage:115, speed:1.05, skill:'desk', roles:['desk'], minRooms:10, shift:2},
  {name:'Arne', title:'Night caretaker', wage:95, speed:1.05, skill:'ward', roles:['ward','fix'], haunted:true, shift:2}
]
export const builds = {
  linen:{name:'Linen cart', cost:240, icon:'clean', desc:'Skip the linen pickup trip. Used sets still need washing.'},
  shelves:{name:'Linen shelves', cost:180, icon:'laundry', desc:'Add three clean linen sets to your stock. Useful for busy shifts.'},
  cafe:{name:'Courtyard café', cost:390, icon:'cup', desc:'Guests buy $16 breakfasts and snacks instead of $3 sodas.'},
  spa:{name:'Partner spa pass',cost:80,icon:'star',desc:'Offer an optional off-site spa pass to each spa guest at reception. $5 per pass issued.'},
  play:{name:'Play corner', cost:180, icon:'bear', desc:'Keep families happy and prevent extra cleanups in the lobby.'},
  annex:{name:'North wing', cost:820, icon:'build', desc:'Build two more guest rooms north of the pool.',rooms:[7,8]},
  west:{name:'West wing', cost:475, icon:'build', desc:'Two rooms and a covered walk to reception.',rooms:[9,10]},
  east:{name:'East wing', cost:475, icon:'build', desc:'Two rooms and a covered walk to reception.',rooms:[11,12]},
  second:{name:'Reopen floor 2', cost:300, icon:'floors', desc:'Restore the stairs and four upstairs rooms.',rooms:[201,202,203,204]},
  third:{name:'Build floor 3', cost:1250, icon:'floors', desc:'Add four rooms above the second floor.',rooms:[301,302,303,304],requires:'second'}
}
export const fits = {
  standard:{name:'Standard', cost:0, extra:0, desc:'One double bed and a private bath.'},
  family:{name:'Family', cost:115, extra:20, desc:'An extra bed. Families pay $20 more and sleep better.'},
  suite:{name:'Deluxe', cost:175, extra:35, desc:'Lounge, fine linens and a $35 premium for overnight guests.'}
}
export const kinds = {
  solo:{name:'Road tripper',max:100,size:1},
  work:{name:'Business guest',max:120,size:1},
  family:{name:'Family',max:104,size:3},
  party:{name:'Party crowd',max:98,size:3},
  short:{name:'Short stay',max:112,size:2},
  foodie:{name:'Foodie',max:110,size:1},
  spa:{name:'Spa visitor',max:115,size:1},
  sun:{name:'Sunbather',max:105,size:1},
  hunter:{name:'Ghost tourist',max:138,size:2}
}
const names = ['Harper','Ellis','Rivera','Cruz','Martin','King','Patel','Bell','Adams','Rossi','Singh','Davis','Chen','Costa','Lopez','Jones','Moore','Wells','Ali','Park','Kim','Reed','Gray']
export const jobNames = {desk:'Check in', clean:'Clean', fix:'Repair', spill:'Mop lobby', laundry:'Wash linen', ward:'Night rounds'}
export const roles = {desk:'Front desk',clean:'Housekeeping',laundry:'Laundry',fix:'Maintenance',ward:'Night rounds'}
export const priorities = ['Low','Normal','High']
export const priority = (w,role)=>w.priorities?.[role]??(role==='desk'?2:1)
export const jobRole = j=>j.type==='spill'?'clean':j.type
export const roleLimit = w=>staffList[w.id].roles.length
export const linenStock = 3
export const linenCapacity=s=>linenStock+(s.built.shelves?3:0)
export const colors = ['#1fa99f','#f47557','#e2a330','#6988c9','#ad75ae']
export const shifts=['Day 07-21','Late 10-00','Night 21-07']
export const shift=w=>w.shift??staffList[w.id].shift??(w.id===3?1:0)
export const canHire=(s,id)=>(s.mode!=='lot'||s.started) && !!staffList[id] && s.rooms.length>=(staffList[id].minRooms||0) && (!staffList[id].haunted || !!s.night?.ghosts.length) && !worker(s,id) && s.cash>=staffList[id].wage
export function onShift(s,w){
  const t=s.now%DAY
  if(!w.id)return t<900 || t>=1380
  return [t<780 || t>=1380,t>=120 && t<960,t>=780 && t<1380][shift(w)]
}
const sequence = ['work','short','family','solo','party','short','work','family','short','solo','party','work']
// The reputation loop is driven by actual served experiences, not room purchases.
const marketCap=24
export function forecastBreakdown(s,d=day(s)+1){
  const street=(s.mode==='lot'?[1,1,2,1,2,2,1]:[6,5,7,6,8,9,5])[(d-1)%7]
  const family=s.rooms.filter(r=>r.fit==='family').length
  const deluxe=s.rooms.filter(r=>r.fit==='suite').length
  const niche=[]
  if(s.built.play || family>=2)niche.push('family')
  if((s.built.cafe && (!s.site||M.hasStop(s,'food'))) || deluxe>=2)niche.push('work')
  if(s.built.play && family>=3)niche.push('family')
  if(s.built.cafe && (!s.site||M.hasStop(s,'food')) && deluxe>=3)niche.push('work')
  for(let i=7;i<=Math.min(28,N.fame(s));i+=7)niche.push('hunter')
  const ads=s.adDay===d?['short','solo','party']:[]
  const quality=rating(s)
  const awareness=Math.min(10,(s.reach||0)/2.6)
  const qualityFactor=Math.max(.15,Math.min(1,(quality-2)/2.6))
  const qualityLift=s.reviewWindow?.length?Math.max(-2,Math.min(2,(quality-4.2)*2.5)):0
  const word=Math.round(awareness*qualityFactor+qualityLift)
  const general=Math.max(1,Math.min(marketCap-niche.length-ads.length,street+word))
  const baseline=street+niche.length+ads.length
  return {street,niche,ads,general,baseline,total:general+niche.length+ads.length,wordOfMouth:general-street}
}
export const targetLabels={general:'General',foodie:'Foodies',family:'Families',work:'Business',spa:'Spa visitors',sun:'Sunbathers',hunter:'Ghost tourists'}
export const claimLabels={foodie:'On-site cafe meal',family:'Extra bed',work:'In-room workspace',spa:'Off-site partner spa pass',sun:'Poolside time',hunter:'A real haunting'}
const claims={foodie:'meal',family:'beds',work:'desk',spa:'spa',sun:'pool',hunter:'ghost'}
const weights={solo:22,work:13,family:16,party:8,short:11,foodie:12,spa:8,sun:10,hunter:0}
const targeted=k=>Object.hasOwn(claims,k)
const roomBeds=r=>r.plan?r.plan.items.some(i=>i.kind==='cot'):r.fit==='family'
const roomDesk=r=>r.plan?['desk','chair'].every(k=>r.plan.items.some(i=>i.kind===k)):r.fit==='suite'
export function claimAvailable(s,target){
  switch(target){
    case 'family':return s.rooms.some(roomBeds)
    case 'work':return s.rooms.some(roomDesk)
    case 'foodie':return !!s.built.cafe && (!s.site||M.hasStop(s,'food'))
    case 'pool':case 'sun':return !s.site||M.hasStop(s,'pool')
    case 'spa':return !!s.built.spa
    case 'hunter':return N.claimable(s)
    default:return false
  }
}
function uniform(seed,d,i){
  let x=(seed^Math.imul(d,0x9e3779b9)^Math.imul(i+1,0x85ebca6b))>>>0
  x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b)
  return ((x^(x>>>16))>>>0)/4294967296
}
export function marketShares(s,d=day(s)+1,opts={}){
  const w={...weights},f=forecastBreakdown(s,d),fame=N.fame(s)
  // A haunted reputation draws one crowd and puts families off.
  w.hunter=fame*1.4;w.family*=1-fame/60
  const listing=opts.listing??s.listing??'general'
  const campaign=Object.hasOwn(opts,'campaign')?opts.campaign:s.campaign
  if(targeted(listing))w[listing]+=12
  if(campaign?.day===d && targeted(campaign.target))w[campaign.target]+=35
  for(const k of f.niche)w[k]+=4
  for(const k of f.ads)w[k]+=3
  const total=Object.values(w).reduce((a,b)=>a+b,0)
  for(const k in w)w[k]/=total
  const high=Object.keys(w).find(k=>w[k]>.55)
  if(high){const scale=.45/(1-w[high]);for(const k in w)w[k]=k===high?.55:w[k]*scale}
  return w
}
export function arrivalPlan(s,d=day(s)){
  const entries=Object.entries(marketShares(s,d)),seed=s.marketSeed??s.seed??7781
  return Array.from({length:forecastBreakdown(s,d).total},(_,i)=>{
    let u=uniform(seed,d,i)
    return entries.find(([k,p])=>(u-=p)<0)?.[0]??'sun'
  })
}
function lockMarket(s){
  s.arrivalKinds=arrivalPlan(s);s.forecast=s.arrivalKinds.length
  s.todayCampaign=s.campaign?.day===day(s)?{...s.campaign}:null
  s.arrivalClaim=s.todayCampaign?.claim?{target:s.todayCampaign.target,claim:claims[s.todayCampaign.target]}:null
}
export const demand=(s,d=day(s))=>arrivalPlan(s,d).length
export const forecast=s=>s.forecast??demand(s)
export function demandMix(s,d=day(s)+1){
  return marketShares(s,d)
}
export function layout(id,s) {
  const floor = Math.floor(id/100) || 1
  const wing = floor===1 && id>=9
  const row = floor>1 ? Math.ceil(id%100/2) : wing ? 1+(id-9)%2 : id<=6 ? Math.floor((id-1)/2) : -1
  const side = wing ? (id<11 ? 1 : -1) : id%2 ? 1 : -1
  const x = 200 - side*(wing ? 370 : 186), y = 24 + row * 110
  const at = (u,v)=>[x + u * side,y + v]
  const l={floor,wing,x,y,side,at,door:at(123,80),hall:at(136,80),bed:at(64,57),inside:at(70,80)}
  const plan=s && room(s,id)?.plan
  return plan?P.geometry(l,plan):l
}
export const floorCount = s=>s.built.third?3:s.built.second?2:1
export const jobFloor = j=>targetRoom(j)?layout(j.target).floor:j.floor||1
export const stairs = {base:[200,351],top:[200,309]}
export const plots = {west:[-179,125,159,247],east:[420,125,159,247],annex:[11,-90,378,98]}
export const points = {desk:[186,407], clean:[64,404], spill:[244,454], door:[201,490], pool:[150,201], snack:[318,407]}
export const money = n=>(n<0? '−':'')+'$'+Math.abs(Math.round(n)).toLocaleString('en-US')
export function clock(t) {
  const m = (Math.floor(t)+480)%DAY
  return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
}
export const day = s=>1+Math.floor(s.now/DAY)
export const room = (s,id)=>s.rooms.find(r=>r.id===id)
export const guest = (s,id)=>s.guests.find(g=>g.id===id)
export const worker = (s,id)=>s.staff.find(w=>w.id===id)
export const job = (s,id)=>s.jobs.find(j=>j.id===id)
// Prior ratings are aggregate context only, never displayed as invented guest reviews.
const reviewLimit=30, scoreLimit=24
export function rating(s){
  const window=s.reviewWindow||[]
  const prior=(s.reviewPrior?.weight??4)*Math.max(0,1-window.length/scoreLimit)
  const weight=window.reduce((n,r)=>n+r.weight,prior)
  return weight?(window.reduce((n,r)=>n+r.stars*r.weight,prior*(s.reviewPrior?.stars??(s.votes?s.score/s.votes:4))))/weight:4
}
export function reviewSummary(s){
  const stats=s.reviewStats||{stays:0,capacity:0,wait:0}
  const recent=s.reviews||[]
  const count=recent.length
  return {...stats,total:stats.stays+stats.capacity+stats.wait,score:rating(s),sample:s.reviewWindow?.length||0,reach:s.reach||0,
    recent,capacityRecent:recent.filter(r=>r.source==='enquiry' && r.outcome==='capacity').length,
    waitRecent:recent.filter(r=>r.source==='enquiry' && r.outcome==='wait').length,
    stayRecent:recent.filter(r=>r.source==='stay').length}
}
function recordReview(s,g,source,stars,cause,outcome,roomId){
  // Guest IDs are allocated once, including immediate rejected enquiries.
  const counted=source==='stay'||outcome==='wait'||s.today.capacityRated<2
  const entry={id:++s.uid,day:day(s),minute:s.now%DAY,guestId:g.id,guestName:g.name,kind:g.kind,
    source,stars,cause,outcome,roomId,counted}
  if(source==='stay' && g.expectation){entry.expectation=structuredClone(g.expectation);entry.hint=g.expectation.hint}
  s.reviews.unshift(entry);s.reviews.length=Math.min(reviewLimit,s.reviews.length)
  s.reviewStats[source==='stay'?'stays':outcome]++
  if(counted){
    if(outcome==='capacity')s.today.capacityRated++
    s.reviewWindow.unshift({stars,weight:source==='stay'?1:outcome==='wait'?.65:.35})
    s.reviewWindow.length=Math.min(scoreLimit,s.reviewWindow.length)
  }
  if(source==='stay'){
    s.score+=stars;s.votes++
    if(stars>=4)s.reach=Math.min(26,s.reach+(stars===5?1:.7))
  }
  note(s,g.name+' · '+stars+'★ · '+cause,'star')
}
export const booked = s=>s.rooms.filter(r=>r.guest).length
export const profit = a=>a.sales+a.snacks-a.wages-a.supplies-a.rent
export const adjusted = a=>profit(a)-Math.round(a.minutes*OWNER_RATE/60)
export const dailyOverhead=s=>s.mode==='lot'?Math.min(OVERHEAD,12+s.rooms.length*15)+Math.max(0,s.rooms.length-6)*4+(s.built.cafe?10:0):OVERHEAD+Math.max(0,s.rooms.length-6)*4+(s.built.cafe?10:0)
function random(s) {
  s.seed = (Math.imul(s.seed,1664525)+1013904223)>>>0
  return s.seed/4294967296
}
function note(s,text,icon='bell') {
  s.log.unshift({text,icon,time:clock(s.now),day:day(s),id:++s.uid})
  if (s.log.length>28) s.log.pop()
}
function account() {
  return {sales:0,snacks:0,wages:0,supplies:0,rent:OVERHEAD,minutes:0,capital:0,stays:0,lost:0,
    lossRate:0,lossCapacity:0,lossWait:0,capacityRated:0,peak:0,waitMinutes:0,waitSamples:0,travel:0,service:0,turnovers:0,frights:0,sightings:0,haunt:0}
}
function charge(s,key,amount) {
  s.today[key]+=amount
  s.cash+=['sales','snacks'].includes(key)?amount:-amount
}
function makeRoom(id) {
  return {id,fit:'standard',color:[0,1,2,3,1,0,4,2][(id-1)%8],guest:0,dirty:false,broken:false,owned:['standard']}
}
function makeWorker(id) {
  const [x,y]=id ? points.door : [145,397]
  const duties=Object.fromEntries(staffList[id].roles.map(k=>[k,0]))
  return {id,x,y,floor:1,mode:'auto',duties,task:0,route:[],remaining:0,rest:0,worked:0}
}
// A zero scope covers the whole motel, including floors opened later.
export function covers(w,role,floor){
  return w.mode!=='off' && (w.duties[role]===0 || w.duties[role]===floor)
}
export function resume(s){
  M.restoreAccess(s)
  s.reviewPrior??={stars:s.votes?s.score/s.votes:4,weight:4}
  s.reviewWindow??=[];s.reviews??=[];s.reviewStats??={stays:0,capacity:0,wait:0};s.reach??=0
  s.score??=0;s.votes??=0
  s.marketSeed??=s.seed??7781;s.listing??='general';s.arrivalClaim??=null
  for(const p of [...s.guests,...s.staff])p.floor??=1
  for(const w of s.staff){
    if(w.duties)continue
    w.duties=Object.hasOwn(roles,w.mode)?{[w.mode]:0}:makeWorker(w.id).duties
    w.mode=w.mode==='off'?'off':'auto'
  }
  // Motels saved before the night residents: the owner learns the new round.
  if(!s.rounds){const owner=worker(s,0);if(owner)owner.duties.ward??=0;s.rounds=true}
  // An old in-flight job keeps its worker. Release queued one-offs for dispatch.
  for(const j of s.jobs)if(j.assigned!==null && worker(s,j.assigned)?.task!==j.id)j.assigned=null
  s.linen??=Math.max(0,linenStock-s.staff.filter(w=>job(s,w.task)?.type==='clean').length)
  // New report fields are additive; older saves retain their totals.
  const migrate=a=>({...account(),...a,waitSamples:a.waitSamples??(Object.hasOwn(a,'waitMinutes')?a.stays:0),metricsPartial:a.metricsPartial||!Object.hasOwn(a,'lossRate')})
  s.today=migrate(s.today);s.today.peak=Math.max(s.today.peak,booked(s)); if(s.last)s.last=migrate(s.last)
  if(s.forecast && !s.arrivalKinds)s.arrivalKinds=Array.from({length:s.forecast},(_,i)=>sequence[(i+3*(day(s)-1))%sequence.length])
  return s
}
function task(s,type,target) {
  const j = {id:++s.uid,type,target,created:s.now,assigned:null}
  s.jobs.push(j)
  return j
}
export const wantLabels={beds:'Enough beds',desk:'Usable desk and chair',checkin:'Prompt check-in',quiet:'Quiet night',meal:'Cafe meal',spa:'Partner spa pass',pool:'Pool visit',ghost:'To see a ghost'}
const pairings={family:['beds','quiet','checkin'],work:['desk','checkin','quiet'],foodie:['meal','checkin'],spa:['spa','quiet'],sun:['pool','quiet','checkin'],solo:['checkin','quiet'],short:['checkin'],party:['checkin','pool'],hunter:['ghost']}
const core=new Set(['beds','checkin','quiet','ghost'])
const missed={beds:'Needed another bed',desk:'No desk and chair in assigned room',checkin:'Slow check-in',quiet:'Noisy neighbours',meal:'Cafe meal not served',spa:'Partner spa pass not issued',pool:'Pool visit not completed',ghost:'Not a single ghost'}
const praise={beds:'Enough beds in our room',desk:'Good workspace in our room',checkin:'Prompt check-in',quiet:'Quiet room',meal:'Enjoyed a cafe meal',spa:'Received a partner spa pass',pool:'Enjoyed the pool',ghost:'Saw a real ghost'}
const remedies={beds:'Add a cot to the assigned family room.',desk:'Fit a desk and chair in the assigned room.',checkin:'Improve front desk coverage and ready-room turnaround.',quiet:'Separate party rooms and sleeping guests.',meal:'Install the cafe and keep the food stop reachable.',spa:'Arrange the partner spa pass and keep $5 available per guest.',pool:'Keep the pool connected and allow time for guests to visit.',ghost:'In the night book, let a resident perform for ghost tourists near their room.'}
function expectation(s,g){
  const options=pairings[g.kind]
  const priority=options[Math.floor(uniform(s.marketSeed??7781,g.id,g.kind.length)*options.length)]
  const preference=options.find(k=>k!==priority)||null
  const promise=s.arrivalClaim?.target===g.kind?s.arrivalClaim.claim:null
  return {priority,preference,promise,evidence:{},resolved:false}
}
function bookingEvidence(s,g,r){
  const e=g.expectation?.evidence
  if(!e)return
  e.beds=roomBeds(r);e.desk=roomDesk(r);e.checkin=g.wait<115
  if(g.kind==='spa' && s.built.spa && s.cash>=5 && !e.spa){
    charge(s,'supplies',5);e.spa=true
    note(s,g.name+' received a partner spa pass.','star')
  }
}
export function expectationStatus(g,k){
  if(k==='quiet' && g.why.includes('Noisy neighbours'))return false
  const v=g.expectation?.evidence?.[k]
  return v===undefined?'pending':v
}
function resolveExpectation(g){
  const e=g.expectation
  if(!e || e.resolved)return g.why.join(' · ')||'Loved the stay'
  e.resolved=true;e.evidence.quiet=!g.why.includes('Noisy neighbours')
  e.evidence.checkin=!g.why.includes('Slow check-in') && g.wait<115
  const deductions=new Map()
  if(core.has(e.priority))deductions.set(e.priority,1)
  if(e.promise)deductions.set(e.promise,2)
  const reasons=[]
  for(const [k,n] of deductions){
    if(e.evidence[k])continue
    const reason=missed[k],prior=g.why.includes(reason)?1:0
    g.stars=Math.max(1,g.stars-Math.max(0,n-prior))
    const label=e.promise===k?'Promised '+wantLabels[k].toLowerCase()+' not delivered':reason
    if(prior && e.promise===k)g.why=g.why.filter(v=>v!==reason)
    if(!g.why.includes(label))g.why.push(label)
    reasons.push(label)
    if(!e.hint)e.hint=remedies[k]
  }
  const met=[...new Set([e.priority,e.preference,e.promise])].filter(k=>k && e.evidence[k])
  for(const k of [e.priority,e.preference,e.promise])if(k && e.evidence[k]===undefined)e.evidence[k]=false
  e.praise=met.map(k=>praise[k]);e.failures=reasons
  e.wishes=[...new Set([e.priority,e.preference])].filter(k=>k && !e.evidence[k] && !deductions.has(k) && !g.why.includes(missed[k])).map(k=>'Would have liked '+wantLabels[k].toLowerCase()+' (optional)')
  return [...g.why,...e.praise,...e.wishes].join(' · ')||'Loved the stay'
}
function makeGuest(s,kind) {
  return {id:++s.uid,kind,name:names[s.count++ % names.length],look:Math.floor(random(s)*10),
    x:201,y:548,floor:1,route:[],state:'waiting',room:0,patience:205,paid:0,stars:5,why:[],
    until:0,leave:0,visited:[],wait:0}
}
function place(s,g,r,native=false) {
  r.guest=g.id
  g.room=r.id
  g.state='room'
  const l=layout(r.id,s)
  g.route=[...fromLobby(l),l.inside,l.bed]
  g.leave=g.kind==='short'?s.now+165:DAY*(day(s)-1)+1470+Math.floor(random(s)*123)
  g.until=s.now+165
  if(native) {
    g.route=[]
    ;[g.x,g.y]=l.bed
    g.leave=r.id===1?101:235
    g.until=45
    g.paid=s.rate
    g.visited.push('pool')
    if (r.id===4) {
      g.state='pool'
      ;[g.x,g.y]=M.location(s,M.stop(s,'pool'))
      g.until=100
    }
  }
}
function arrive(s,kind,opening=false) {
  const g=makeGuest(s,kind)
  g.expectation=expectation(s,g)
  if (!s.rooms.some(r=>!r.guest)) {
    s.today.lost++;s.today.lossCapacity++
    recordReview(s,g,'enquiry',3,'No vacancy — every room was taken','capacity')
    return
  }
  const max=kinds[kind].max+Math.max(-8,Math.min(12,Math.round((rating(s)-4)*12)))+Math.floor(random(s)*19)-8
  g.rate=s.rate
  g.budget=kind==='short'?Math.round(max*.65):max
  if (!opening && !s.rooms.some(r=>!r.guest && affordable(g,r))) {
    s.today.lost++;s.today.lossRate++
    const low=Math.min(...s.rooms.filter(r=>!r.guest).map(r=>offer(g,r)))
    note(s,g.name+' passed at '+money(low)+'. Budget '+money(g.budget)+(g.kind==='family'?' (+$20 family room)':'')+'.','coin')
    return
  }
  s.guests.push(g)
  const n=s.guests.filter(p=>p.state==='waiting').length-1
  if(opening){[g.x,g.y]=M.location(s,M.stop(s,'queue'))}
  else if(s.site){
    g.state='arriving'
    M.arrive(s,g)
    return
  }
  else g.route=[[201,496],[200,460+Math.min(n,4)*17],[191,454+Math.min(n,4)*17]]
  task(s,'desk',g.id)
}
export function fresh({mode='legacy'}={}) {
  const s={now:0,uid:0,count:0,seed:7781,cash:320,rate:85,staff:[makeWorker(0)],rooms:Array.from({length:6},(_,i)=>makeRoom(i+1)),
    jobs:[],guests:[],log:[],built:{},score:21,votes:5,today:account(),last:null,won:0,closed:false,
    started:false,ownerFree:false,brief:false,rounds:true,linen:linenStock,marketSeed:7781,listing:'general',arrivalClaim:null,
    reviews:[],reviewWindow:[],reviewStats:{stays:0,capacity:0,wait:0},reviewPrior:{stars:4.2,weight:4},reach:0}
  if(mode==='lot'){
    s.mode='lot';s.cash=760;s.rooms=[];s.score=s.votes=0;s.reviewPrior={stars:4,weight:4}
    s.site={};s.today.rent=0
    const ground=M.blankLot()
    installFloor(s,ground,M.compile(s,ground,false))
    ;[s.staff[0].x,s.staff[0].y]=M.location(s,M.stop(s,'queue'))
    return s
  }
  const ground=M.seed(1,s.rooms,layout)
  s.site={}
  installFloor(s,ground,M.compile(s,ground,false))
  ;[s.staff[0].x,s.staff[0].y]=M.location(s,M.stop(s,'front'))
  for(const [id,kind] of [[1,'solo'],[4,'family']]){
    const g=makeGuest(s,kind)
    s.guests.push(g)
    place(s,g,room(s,id),true)
  }
  arrive(s,'work',true)
  room(s,5).dirty=true
  task(s,'clean',5)
  s.today.peak=booked(s)
  return s
}
// A third coordinate changes the actor's floor upon reaching a stair landing.
function fromLobby(l) {
  const path=toHall(l)
  if(!l.plan)return path
  if(!l.plan.fixed)path.splice(-1,1,[150,-114],l.hall)
  return [...path,...l.path]
}
function toHall(l) {
  const x=200-50*l.side
  if(l.wing)return [[x,391],[x,362],[l.hall[0],362],l.hall]
  if(l.floor===1)return [[x,391],[x,340],l.hall]
  const path=[[x,391],[x,351]]
  for(let f=2;f<=l.floor;f++){
    if(f>2)path.push([224,309],[224,351])
    path.push(stairs.base,[...stairs.top,f])
  }
  return [...path,[x,309],l.hall]
}
function outRoom(l) {
  const path=fromLobby(l)
  // On descent the lower end of each flight is the destination.
  return [l.inside,...path.map(([x,y],i)=>path[i+1]?.[2] ? [x,y,path[i+1][2]-1] : [x,y]).reverse()]
}
function line(w,pts) {
  w.route=pts.map(p=>[...p])
}
function walk(p,speed) {
  const to=p.route[0]
  if (!to) return false
  if(to[2])speed*=.6
  const dx=to[0]-p.x, dy=to[1]-p.y
  const d=Math.hypot(dx,dy)
  if (d<=speed) {
    ;[p.x,p.y]=p.route.shift()
    if(to[2])p.floor=to[2]
  } else {
    p.x+=speed*dx/d
    p.y+=speed*dy/d
  }
  return true
}
function complain(g,why) {
  if (g.why.includes(why)) return
  g.why.push(why)
  g.stars=Math.max(1,g.stars-1)
}
export function offer(g,r) {
  if(g.kind==='short') return Math.round(g.rate*0.65)
  return g.rate+(r.fit==='family' && g.kind!=='family'?0:fits[r.fit].extra)+(r.plan?.bonus||0)+(g.kind==='hunter' && r.haunt?N.PREMIUM:0)
}
// Family parties are willing to pay extra for the extra bed, but other
// room premiums must fit the actual party budget. Legacy waiting guests retain
// their original quote and may book even without a saved budget.
export const budget=(g,r)=>(g.budget??Infinity)+(g.kind==='family' && r?.fit==='family'?20:0)
export const affordable=(g,r)=>offer(g,r)<=budget(g,r)
// The desk keeps haunted rooms back only while enough tourists are still due today.
function holdHaunted(s){
  if(s.night?.desk!=='hunters')return false
  const [offset,span]=arrivalHours(s)
  const due=(s.arrivalKinds||[]).filter((k,i)=>k==='hunter' && s.now%DAY<offset+Math.round(i*span/s.forecast)).length+
    s.guests.filter(g=>g.kind==='hunter' && !g.room && g.state!=='leaving').length
  return s.rooms.filter(r=>r.haunt && !r.guest && !r.broken && !r.dirty).length<=due
}
export function available(s,g) {
  const preferred={family:'family',work:'suite'}[g.kind]||'standard'
  const rank=r=>(g.kind==='family' && roomBeds(r) || g.kind==='work' && roomDesk(r)?4:0)+(r.fit===preferred?3:r.fit==='standard'?2:0)+(r.haunt?g.kind==='hunter'?9:-9:0)
  const held=g.kind!=='hunter' && holdHaunted(s)
  const occupied=[0,0,0,0]
  for(const r of s.rooms)if(r.guest)occupied[layout(r.id).floor]++
  return s.rooms.filter(r=>!r.guest && !r.broken && !r.dirty && affordable(g,r) &&
    !(held && r.haunt))
    .sort((a,b)=>rank(b)-rank(a) || (b.plan?.bonus||0)-(a.plan?.bonus||0) || occupied[layout(a.id).floor]-occupied[layout(b.id).floor])[0]
}
function dismiss(s,g) {
  const j=s.jobs.find(t=>t.type==='desk' && t.target===g.id)
  if (j) {
    const w=worker(s,j.assigned)
    if (w?.task===j.id) {w.task=0;w.remaining=0}
    s.jobs=s.jobs.filter(t=>t!==j)
  }
  g.state='leaving'
  if(s.site)M.exit(s,g)
  else line(g,[[201,480],[201,552]])
  s.today.lost++;s.today.lossWait++
  const reason=available(s,g)?'Waited too long — no check-in service':
    s.rooms.every(r=>r.guest)?'Waited too long — no vacancy':
    'Waited too long — no ready room within budget'
  recordReview(s,g,'enquiry',2,reason,'wait')
}
function checkout(s,g) {
  const r=room(s,g.room)
  const l=layout(r.id,s)
  const cause=resolveExpectation(g)
  r.guest=0
  r.dirty=true
  task(s,'clean',r.id)
  if(g.kind==='party' || random(s)<0.12) {
    r.broken=true
    task(s,'fix',r.id)
  }
  g.state='leaving'
  g.room=0
  if(s.site)M.exit(s,g)
  else line(g,[...outRoom(l),[242,391],[242,458],points.door,[201,550]])
  recordReview(s,g,'stay',g.stars,cause,'checkout',r.id)
}
function guestStep(s,g) {
  const moving=walk(g,3.8)
  // The trip from the street can be long. Join the desk queue on arrival.
  if(g.state==='arriving'){
    if(g.route.length)return
    g.state='waiting'
    task(s,'desk',g.id)
  }
  if (g.state==='waiting') {
    g.wait++
    if (g.wait===115) complain(g,'Slow check-in')
    if (g.wait>=g.patience) dismiss(s,g)
    return
  }
  if(moving || g.state==='leaving') return
  if(g.expectation && g.pendingVisit){
    const type=g.pendingVisit;delete g.pendingVisit
    if(type==='snack' && g.state==='snack' && (!s.site||M.hasStop(s,'food'))){
      const cafe=!!s.built.cafe
      charge(s,'snacks',kinds[g.kind].size*(cafe?16:3))
      charge(s,'supplies',kinds[g.kind].size*(cafe?3:1))
      if(cafe)g.expectation.evidence.meal=true
    }
    if(type==='pool' && g.state==='pool' && (!s.site||M.hasStop(s,'pool')))g.expectation.evidence.pool=true
  }
  const night=s.now%DAY>=840 && s.now%DAY<1350
  if(g.state==='sleep'){
    if(night && s.now<g.leave)return
    g.state='room'
    g.until=s.now+120
  }
  if(g.state==='room' && night && g.kind!=='short' && (g.kind!=='party'||s.now%DAY>=960) && s.now<g.leave){
    g.state='sleep'
    return
  }
  const l=layout(g.room,s)
  if(g.state!=='room') {
    if(!night && s.now<g.until) return
    const route=g.state==='pool' && !l.wing && !l.plan && l.floor===1?[l.hall]:fromLobby(l)
    if(s.site)M.go(s,g,M.roomNode(s,g.room))
    else line(g,[...route,l.inside,l.bed])
    g.state='room'
    g.until=s.now+145
    return
  }
  if(s.now>=g.leave) {checkout(s,g);return}
  if(s.now<g.until || g.kind==='short') return
  const t=s.now%DAY
  if(t>840) return
  const family=g.kind==='family'
  if(s.site && !g.visited.includes('washroom') && (g.visited.includes('snack')||!M.hasStop(s,'food'))){
    g.state='washroom'
    M.go(s,g,M.fixtureNode(s,g.room,'wc'))
    g.until=s.now+20
  }else if (!g.visited.includes('snack') && (!s.site || M.hasStop(s,'food'))) {
    g.state='snack'
    if(s.site)M.go(s,g,M.stop(s,'food'))
    else line(g,[...outRoom(l),[273,391],points.snack])
    g.until=s.now+125
    if(g.expectation)g.pendingVisit='snack'
    else{
      charge(s,'snacks',kinds[g.kind].size*(s.built.cafe?16:3))
      charge(s,'supplies',kinds[g.kind].size*(s.built.cafe?3:1))
    }
    if (family && !s.built.play && !s.jobs.some(j=>j.type==='spill' && !publicClean(j))) {
      task(s,'spill',0)
      note(s,'Juice all over the lobby. A play corner would help.','clean')
    }
  } else if(!g.visited.includes('pool') && g.kind!=='work' && (!s.site || s.site[1].stops.pool!==null)) {
    g.state='pool'
    const path=l.wing || l.floor>1 || l.plan?outRoom(l):[l.inside,l.hall]
    if(s.site)M.go(s,g,M.stop(s,'pool'))
    else line(g,[...path,[200-50*l.side,151+(g.room%9)*12]])
    g.until=s.now+130
    if(g.expectation)g.pendingVisit='pool'
  } else return
  g.visited.push(g.state)
}
export function targetRoom(j) {return j.type==='clean' || (j.type==='fix' && j.target!==0)}
export const publicFix=j=>j.type==='fix' && j.target===0
export const publicClean=j=>j.type==='spill' && j.target===1
export const publicWork=j=>publicFix(j)||publicClean(j)
export function jobTitle(s,j) {
  if(publicFix(j))return 'Service lobby lighting'
  if(publicClean(j))return 'Clean public areas'
  if(j.type==='desk') return 'Check in '+guest(s,j.target).name
  if(j.type==='ward')return 'Night rounds · '+N.residents[j.target].name
  if(j.type==='laundry')return (s.site && !M.hasStop(s,'wash')?'Exchange ':'Wash ')+j.target+' linen set'+(j.target===1?'':'s')
  return jobNames[j.type]+(targetRoom(j)?' room '+j.target:'')
}
export function blocked(s,j) {
  if(j.type==='desk' && s.staff.some(w=>w.task!==j.id && job(s,w.task)?.type==='desk')) return 'Desk in use'
  if(j.type==='desk' && !available(s,guest(s,j.target))) {
    const g=guest(s,j.target)
    return s.rooms.some(r=>!r.guest && !r.broken && !r.dirty)?'Needs a room within budget':'Needs a ready room'
  }
  if(j.type==='clean' && !s.linen && j.assigned===null)return 'Waiting for clean linen'
  if(publicWork(j) && s.now%DAY<840 && s.now-j.created<720)return 'Scheduled for 22:00'
  if(j.type==='fix' && j.target && room(s,j.target).dirty) return 'Clean first'
  return ''
}
export function doing(s,w) {
  if(w.home && w.mode==='off')return 'Off duty'
  if(w.home)return w.id?'At home':'Sleeping at home'
  if(!onShift(s,w) && !w.task)return 'Going home'
  if(w.rest) return 'On break · '+w.rest+' min'
  if(w.task) return jobTitle(s,job(s,w.task))
  if(w.route.length) return w.mode==='off'?'Heading off duty':'Returning'
  if(w.mode==='off') return 'Off duty'
  return 'On standby'
}
function take(s,w,j) {
  j.assigned=w.id
  w.task=j.id
  const kind=staffList[w.id]
  const duration=j.type==='clean'?cleanMinutes(room(s,j.target)):publicClean(j)?36:j.type==='ward'?N.minutes(s,N.ghost(s,j.target)):{desk:20,fix:36,spill:24,laundry:22}[j.type]
  w.duration=Math.round(duration*(kind.skill===jobRole(j)?0.55:1))+(j.type==='laundry' && s.site && !M.hasStop(s,'wash')?28:0)
  w.remaining=Math.max(1,Math.round(w.duration*(j.left??1)))
  delete j.left
  if(s.site){
    const targets=[]
    if(j.type==='clean'){
      s.linen--
      if(!s.built.linen)targets.push(M.stop(s,'wash'))
    }
    targets.push(targetRoom(j)?M.roomNode(s,j.target):j.type==='ward'?N.spot(s,N.ghost(s,j.target)):M.stop(s,j.type==='desk'?'front':j.type==='laundry'?'wash':'food'))
    M.go(s,w,...targets)
    return
  }
  const atLaundry=w.x===points.clean[0] && w.y===points.clean[1]
  if(j.type==='desk' && w.x===points.desk[0] && w.y===points.desk[1])return
  if(j.type==='laundry' && atLaundry)return
  const path=[]
  if(atLaundry)path.push([85,391])
  else if (w.y>422 && w.x<230) path.push(points.door,[201,470],[243,456],[243,391])
  else path.push([w.x,391])
  if (targetRoom(j)) {
    if(j.type==='clean')s.linen--
    if(j.type==='clean' && !s.built.linen && !atLaundry) path.push([85,391],points.clean,[85,391])
    const l=layout(j.target,s)
    path.push(...fromLobby(l),l.inside,l.bed)
  } else if(publicFix(j))path.push([288,391])
  else if (j.type==='laundry') path.push([85,391],points.clean)
  else if (j.type==='spill') path.push([243,391],points.spill)
  else path.push([186,391],points.desk)
  line(w,path)
}
function finish(s,w,j) {
  if(j.type==='desk') {
    const g=guest(s,j.target),r=available(s,g)
    if(!r || g.route.length) {w.remaining=1;return}
    place(s,g,r)
    if(s.site)M.go(s,g,M.roomNode(s,r.id))
    else g.route.unshift([242,453],[242,391])
    g.paid=offer(g,r)
    if(g.kind==='family' && !roomBeds(r)) complain(g,'Needed another bed')
    bookingEvidence(s,g,r)

    if(s.jobs.some(t=>t.type==='spill' && !publicClean(t))) complain(g,'Messy lobby')
    charge(s,'sales',g.paid)
    s.today.stays++;s.today.waitMinutes+=g.wait;s.today.waitSamples++;s.today.peak=Math.max(s.today.peak,booked(s))
    note(s,g.name+' · Room '+r.id+'   +'+money(g.paid),'coin')
  } else if(j.type==='ward'){
    s.today.rounds=(s.today.rounds||0)+1
    N.perform(s,w,j.target,nightContext(s))
  } else if(publicFix(j)){
    charge(s,'supplies',12)
    note(s,'Lobby lights serviced.','fix')
  } else if(targetRoom(j)) {
    const r=room(s,j.target),clean=j.type==='clean'
    r[clean?'dirty':'broken']=false
    if(clean){
      s.today.turnovers++
      const batch=s.jobs.find(t=>t.type==='laundry' && t.assigned===null)
      if(batch)batch.target++
      else task(s,'laundry',1)
    }
    charge(s,'supplies',clean?7:19)
    note(s,'Room '+r.id+(r.broken?' needs repairs.':' ready for guests.'),clean?'clean':'fix')
    if(s.site)M.go(s,w,[M.floorOf(r.id),r.plan.entry[0]+r.plan.entry[1]])
    else line(w,outRoom(layout(r.id,s)))
  } else if(j.type==='laundry'){
    s.linen=Math.min(linenCapacity(s),s.linen+j.target)
    if(s.site && !M.hasStop(s,'wash'))charge(s,'supplies',j.target*4)
    note(s,'Linen restocked · '+s.linen+' clean'+(s.site && !M.hasStop(s,'wash')?' (offsite exchange)':''),'laundry')
  } else {
    charge(s,'supplies',publicClean(j)?5:3)
    if(publicClean(j))note(s,'Public areas ready for tomorrow.','clean')
    if(!s.site)line(w,[[243,391]])
  }
  w.remaining=0
  w.task=0
  s.jobs=s.jobs.filter(t=>t!==j)
}
function post(s,w){
  const duties=Object.keys(w.duties)
  if('desk' in w.duties && duties.every(k=>k==='desk' || priority(w,k)<priority(w,'desk')) &&
    (duties.length===1 || !s.staff.some(p=>p!==w && covers(p,'desk',1))))return points.desk
  if(duties.length===1 && 'laundry' in w.duties)return points.clean
  return [143+w.id*31,394]
}
function staffStep(s,w) {
  if((!onShift(s,w) || w.mode==='off') && !w.task){
    if(w.home)return
    w.rest=w.worked=w.breakLeft=0
    if(w.route.length){walk(w,10.8*staffList[w.id].speed);return}
    if(s.site && (w.floor!==1 || w.y<548))M.exit(s,w)
    else if(w.y<480)line(w,[[241,394],[243,456],[201,470],points.door,[201,548]])
    else w.home=true
    return
  }
  if(w.home){
    if(w.mode==='off')return
    w.home=false
  }
  if(w.rest) {
    if(w.mode==='off')w.rest--
    return w.mode!=='off'
  }
  const j=job(s,w.task)
  const moving=walk(w,10.8*staffList[w.id].speed)
  if (j || (moving && w.mode!=='off')) {
    if(w.id===0) s.today.minutes++
    if(j){if(moving)s.today.travel++;else s.today.service++}
    w.worked++
  }
  if(moving) return
  if(j) {
    if(--w.remaining<=0) finish(s,w,j)
    if(w.task || w.route.length || !onShift(s,w))return
  }
  if(w.mode==='off')return
  return true
}
function standby(s,w) {
  if(w.rest){w.rest--;return}
  if(w.breakLeft || w.worked>=360){
    w.rest=(w.breakLeft || 55)-1
    w.breakLeft=0
    w.worked=0
    return
  }
  const dest=post(s,w)
  if(s.site){
    M.go(s,w,M.stop(s,dest===points.desk?'front':dest===points.clean?'wash':'queue'))
    return
  }
  if(w.x!==dest[0] || w.y!==dest[1]){
    const entry=w.y>422?[points.door,[201,470],[243,456],[243,391]]:[[w.x,391]]
    line(w,[...entry,[dest[0],391],dest])
  }
}
function returnToDesk(s,w,desk) {
  const j=job(s,w.task)
  // Retrace only the part of the trip already walked, including any stairs.
  const back=targetRoom(j)?outRoom(layout(j.target,s)).slice(Math.max(0,w.route.length-1)):[]
  j.left=w.remaining/w.duration
  j.assigned=null
  if(j.type==='clean')s.linen++
  take(s,w,desk)
  if(!s.site && back.length)line(w,[...back,[186,391],points.desk])
}
function dispatch(s,staff) {
  const idle=staff.filter(w=>staffStep(s,w))
  const due=w=>w.rest || w.breakLeft || w.worked>=360
  const queue=s.jobs.filter(j=>j.type==='desk')
  // If reception is waiting for a room, a break can also delay the turnaround.
  const needsRoom=queue.length && !available(s,guest(s,queue[0].target))
  const urgent=j=>j.type==='desk' || (needsRoom && (targetRoom(j) || (!s.linen && j.type==='laundry')))
  // Let available staff cover the rush before interrupting anyone's break.
  for(const relief of [false,true]){
    for(let level=priorities.length-1;level>=0;level--)for(const w of idle){
      if(w.task || !!due(w)!==relief)continue
      const closing=!w.id && s.now%DAY>=780 && s.now%DAY<900
      const open=s.jobs.filter(j=>j.assigned===null && (!relief || urgent(j)) &&
        (!closing || j.type==='desk' || j.type==='ward' || publicWork(j)) &&
        covers(w,jobRole(j),jobFloor(j)) && priority(w,jobRole(j))===level && !blocked(s,j))
      const next=open.find(j=>j.type==='desk') || open.find(j=>j.type==='ward') || open.find(publicWork) || (!s.linen && open.find(j=>j.type==='laundry')) || open[0]
      if(!next)continue
      if(w.rest){w.breakLeft=w.rest;w.rest=0}
      take(s,w,next)
    }
  }
  const desk=queue.find(j=>j.assigned===null && !blocked(s,j))
  if(desk){
    const cover=staff.filter(w=>w.task && onShift(s,w) && covers(w,'desk',1) &&
      priority(w,'desk')>priority(w,jobRole(job(s,w.task))))
      .sort((a,b)=>priority(b,'desk')-priority(a,'desk'))[0]
    if(cover)returnToDesk(s,cover,desk)
  }
  for(const w of idle)if(!w.task)standby(s,w)
}
function nightAudit(s) {
  const a=s.today, d=day(s)-1
  s.cash-=a.rent
  const success=s.ownerFree && a.minutes===0 && profit(a)>0
  const first=success && !s.won
  if(first) s.won=d
  s.last={...a,day:d,success,off:s.ownerFree,rating:rating(s),forecast:s.forecast}
  s.reach*=.965
  s.ownerFree=worker(s,0).mode==='off'
  s.today=account();s.today.peak=booked(s);s.today.rent=dailyOverhead(s)
  for (const w of s.staff) charge(s,'wages',staffList[w.id].wage)
  note(s,'Day '+d+' · Profit '+money(profit(a)),'books')
  s.closed=s.cash < -250
  s.brief=!!first || s.closed || d===1
}
export function adjoining(s,r){
  const l=layout(r.id,s)
  if(!s.site)return s.rooms.filter(q=>q!==r && layout(q.id).floor===l.floor && layout(q.id).x===l.x && Math.abs(layout(q.id).y-l.y)===110)
  const ns=new Set(P.cells(r.plan))
  return s.rooms.filter(q=>q!==r && layout(q.id).floor===l.floor && P.cells(q.plan).some(n=>P.dirs.some(d=>ns.has(n+d))))
}
function nightNoise(s){
  const t=s.now%DAY
  if(t<840 || t>1350 || t%15)return
  const parties=s.guests.filter(g=>g.kind==='party' && g.state==='room' && !g.route.length && g.room)
  for(const g of parties){
    for(const n of adjoining(s,room(s,g.room))){
      const p=guest(s,n.guest)
      if(p && p.kind!=='party' && p.kind!=='short' && ['sleep','room'].includes(p.state) && !p.why.includes('Noisy neighbours')){
        complain(p,'Noisy neighbours')
        note(s,'Noise from room '+g.room+' disturbed room '+n.id+'.','star')
      }
    }
  }
}
// A tiny lot's midday start leaves time to turn over the previous night's room.
const arrivalHours=s=>s.mode==='lot'?[240,525]:[0,765]
// The residents only touch the motel through these hooks.
function nightContext(s){
  return {day:day(s),minute:s.now%DAY,walk,
    note:(text,icon)=>note(s,text,icon),charge:(key,n)=>charge(s,key,n),complain,
    task:(type,target)=>task(s,type,target),nameOf:w=>staffList[w.id].name,
    crew:()=>s.staff.filter(w=>!w.home && w.mode!=='off' && onShift(s,w)),
    survey:()=>applyFloor(s,floorPlan(s,1)),
    soil(n){
      const batch=s.jobs.find(t=>t.type==='laundry' && t.assigned===null)
      if(batch)batch.target+=n
      else task(s,'laundry',n)
    },
    cancel(j){
      const w=worker(s,j.assigned)
      if(w?.task===j.id){w.task=w.remaining=0;w.route=[]}
      s.jobs=s.jobs.filter(t=>t!==j)
    }}
}
export function step(s) {
  if (s.brief || s.closed || !s.started) return
  s.now++
  const t=s.now%DAY
  if(t===0) nightAudit(s)
  if(t===0 || !s.forecast)lockMarket(s)
  const [offset,span]=arrivalHours(s)
  const index=Math.round((t-offset)*s.forecast/span)
  if(!s.hold && index>=0 && index<s.forecast && t===offset+Math.round(index*span/s.forecast))
    arrive(s,s.arrivalKinds?.[index]??sequence[(index+3*(day(s)-1))%sequence.length])
  if(t===600 && day(s)%3===1 && !s.jobs.some(publicFix))task(s,'fix',0)
  if(t===780 && (s.today.stays>=4||s.built.cafe) && !s.jobs.some(publicClean))task(s,'spill',1)
  if(t===1380 && s.jobs.some(publicFix)){
    for(const g of s.guests)if(g.room && g.state!=='leaving')complain(g,'Dim lobby lights')
    note(s,'Guests noticed the dim lobby lights.','fix')
  }
  if(t===1380 && s.jobs.some(publicClean)){
    for(const g of s.guests)if(g.room && g.state!=='leaving')complain(g,'Unclean public areas')
    note(s,'Public cleaning was not finished before 07:00.','clean')
  }
  for(const g of s.guests) guestStep(s,g)
  nightNoise(s)
  N.step(s,t,nightContext(s))
  s.guests=s.guests.filter(g=>g.state!=='leaving' || g.route.length)
  // At equal priority, give specialists first pick and let the owner cover gaps.
  const staff=s.staff.slice().sort((a,b)=>(a.id===0)-(b.id===0) ||
    Object.keys(a.duties).length-Object.keys(b.duties).length || a.id-b.id)
  dispatch(s,staff)
}
function spend(s,price) {
  if(s.cash<price) return false
  charge(s,'capital',price)
  return true
}
export const cleanMinutes=r=>r.plan?20+P.cells(r.plan).length:47
export function openingIssues(s){
  if(s.mode!=='lot')return []
  const result=M.analyse(s.site[1],!!s.built.second,{optional:true,planning:true})
  const issues=[...(result.error?[result.error]:[]),...(result.openingIssues||[])]
  if(!s.rooms.length)issues.push(result.issues?.[0]?.error||'Build at least one bookable guest room.')
  return [...new Set(issues)]
}
export function floorPlan(s,f){
  if(s.site)return structuredClone(s.site[f])
  const p=M.seed(f,s.rooms,layout)
  if(s.built.second)p.stairs=[M.defaultStair]
  return p
}
export function reviewFloor(s,p,base){
  const result=M.compile(s,p,!!s.built.second)
  result.cost=Math.max(0,M.value(p)-M.value(base))
  if(!result.error && s.mode==='lot' && s.started && !result.rooms.length && !s.rooms.some(r=>M.floorOf(r.id)!==p.floor))result.error='Keep at least one bookable guest room.'
  if(!result.error && result.cost>s.cash)result.error='Need '+money(result.cost-s.cash)+' more.'
  return result
}
function installFloor(s,p,result){
  const keep=s.rooms.filter(r=>M.floorOf(r.id)!==p.floor)
  for(const a of result.rooms){
    const r=room(s,a.id)||makeRoom(a.id)
    if(!a.matching.includes(a.id))r.color=0
    r.plan=a.plan;r.fit=a.fit
    keep.push(r)
  }
  s.rooms=keep.sort((a,b)=>a.id-b.id)
  for(const [id,target] of result.moves){
    guest(s,id).room=target
    room(s,target).guest=id
  }
  M.commit(p,result)
  s.site[p.floor]=p
}
export function applyFloor(s,draft){
  if(s.closed || draft.floor<1 || draft.floor>floorCount(s))return false
  const plans=[]
  for(let f=1;f<=floorCount(s);f++){
    if(s.site && f!==draft.floor)continue
    const base=floorPlan(s,f),p=f===draft.floor?structuredClone(draft):base
    const result=reviewFloor(s,p,base)
    if(result.error)return false
    plans.push([p,result])
  }
  const cost=plans.reduce((n,[p,r])=>n+r.cost,0)
  if(!spend(s,cost))return false
  s.site??={}
  s.revision=(s.revision||0)+1
  for(const [p,result] of plans)installFloor(s,p,result)
  for(const plan of Object.values(s.site))plan.stairs=[...M.stairsOf(draft)]
  N.settle(s,nightContext(s))
  if(!s.started&&s.mode!=='lot')s.today.rent=dailyOverhead(s)
  // Keep the current task and progress, but old waypoints may now be walls.
  for(const w of s.staff){
    const j=job(s,w.task)
    const walking=w.route.length>0
    w.route=[]
    if(w.home)continue
    if(!M.canStand(s,w) && !M.outside(s,w)){
      w.floor=1;[w.x,w.y]=M.location(s,M.stop(s,'front'))
    }
    if(!j && (!onShift(s,w) || w.mode==='off')){M.exit(s,w);continue}
    if(j && targetRoom(j) && !room(s,j.target)){
      if(j.type==='clean')s.linen++
      w.task=w.remaining=0
    }else if(j){
      const via=j.type==='clean' && walking && !s.built.linen?[M.stop(s,'wash')]:[]
      M.go(s,w,...via,targetRoom(j)?M.roomNode(s,j.target):j.type==='ward'?N.spot(s,N.ghost(s,j.target)):M.stop(s,j.type==='desk'?'front':j.type==='laundry'?'wash':'food'))
    }else if(!w.rest)M.go(s,w,M.stop(s,'queue'))
  }
  s.jobs=s.jobs.filter(j=>!targetRoom(j)||room(s,j.target))
  for(const g of s.guests){
    if(g.state==='leaving'){
      if(!M.canStand(s,g) && !M.outside(s,g)){
        g.floor=1;[g.x,g.y]=M.location(s,M.stop(s,'queue'))
      }
      M.exit(s,g)
      continue
    }
    const target=g.state==='waiting'||g.state==='arriving'?M.stop(s,'queue'):
      g.state==='snack' && M.hasStop(s,'food')?M.stop(s,'food'):g.state==='washroom'?M.fixtureNode(s,g.room,'wc'):g.state==='pool' && s.site[1].stops.pool!==null?M.stop(s,'pool'):M.roomNode(s,g.room)
    if(g.state==='pool' && s.site[1].stops.pool===null || g.state==='snack' && !M.hasStop(s,'food')){g.state='room';delete g.pendingVisit}
    if(g.state!=='sleep' && (M.canStand(s,g) || g.state==='arriving' && M.outside(s,g)))M.go(s,g,target)
    else{
      g.floor=target[0]
      ;[g.x,g.y]=M.location(s,target)
      g.route=[]
    }
  }
  note(s,'Floor '+draft.floor+' remodelled · '+money(cost),'build')
  return true
}
// A preset wing is optional. Only stamp its new cells into untouched land.
export function wingPlan(s,id){
  const additions=builds[id].rooms.map(makeRoom)
  const stamp=M.seed(1,additions,layout),p=floorPlan(s,1)
  const includes=n=>id==='annex'?P.row(n)<18:id==='west'?P.col(n)<7:P.col(n)>23
  for(const n of P.cells(stamp).filter(includes)){
    if(p.zones[n]==='hall' && stamp.zones[n]==='hall')continue
    if(p.tiles[n])return null
    p.tiles[n]=stamp.tiles[n];p.zones[n]=stamp.zones[n]
    if(stamp.ids[n])p.ids[n]=stamp.ids[n]
    for(const d of P.dirs){
      const k=P.edge(n,n+d)
      if(p.edges[k] && !p.tiles[n+d] && p.edges[k]!==stamp.edges[k])return null
      if(p.edges[k] && stamp.edges[k] && p.edges[k]!==stamp.edges[k])return null
      if(stamp.edges[k])p.edges[k]=stamp.edges[k]
    }
  }
  p.items.push(...stamp.items.filter(i=>includes(i.n)))
  const result=M.compile({...s,rooms:[...s.rooms,...additions]},p,!!s.built.second)
  return result.error || result.removed?null:{p,result}
}
// The preset outline follows the same grid footprint used by the actual stamp.
const plotCache=new WeakMap()
export function availablePlots(s){
  if(s.mode==='lot')return []
  if(!s.site)return Object.entries(plots).filter(([id])=>!s.built[id])
  const p=s.site[1]
  if(plotCache.has(p))return plotCache.get(p)
  const bounds={
    west:[p.x,p.y+23*p.size,7*p.size,11*p.size],
    east:[p.x+24*p.size,p.y+23*p.size,7*p.size,11*p.size],
    annex:[p.x+7*p.size,p.y+13*p.size,17*p.size,5*p.size]
  }
  const visible=Object.entries(bounds).filter(([id])=>!s.built[id] && !!wingPlan(s,id))
  plotCache.set(p,visible)
  return visible
}
export function order(s,cmd,id,arg) {
  if(s.closed) return false
  const w=worker(s,id)
  if(cmd==='night')return N.command(s,id,arg?.id,arg?.value,nightContext(s))
  switch(cmd) {
    case 'open':
      if(s.started || openingIssues(s).length)return false
      s.started=true;s.today.rent=dailyOverhead(s);lockMarket(s)
      note(s,'Open for business!','bell')
      break
    case 'hold':
      if(s.mode==='lot'&&!s.started)return false
      s.hold=!s.hold
      break
    case 'role': {
      if(!w || !Object.hasOwn(roles,arg))return false
      const n=Object.keys(w.duties).length
      if(Object.hasOwn(w.duties,arg)){
        if(n===1)return false
        delete w.duties[arg]
      }else if(roleLimit(w)===1)w.duties={[arg]:0}
      else if(n<roleLimit(w))w.duties[arg]=0
      else return false
      break
    }
    case 'shift':
      if(!w || !id || !Number.isInteger(arg) || !shifts[arg])return false
      w.shift=arg
      break
    case 'listing':
      if(!Object.hasOwn(targetLabels,id))return false
      s.listing=id
      break
    case 'targetCampaign':
      if(!targeted(id) || (arg!==true && arg!==false && arg!==undefined) || s.mode==='lot'&&!s.started || s.campaign?.day===day(s)+1 || arg===true&&!claimAvailable(s,id) || !spend(s,30))return false
      s.campaign={target:id,day:day(s)+1,claim:arg===true}
      break
    case 'advertise':
      if(s.mode==='lot'&&!s.started)return false
      if(s.adDay===day(s)+1 || !spend(s,80))return false
      s.adDay=day(s)+1
      break
    case 'priority': {
      const {role,level}=arg
      if(!w || !Object.hasOwn(w.duties,role) || !Number.isInteger(level) || !priorities[level])return false
      w.priorities??={}
      w.priorities[role]=level
      break
    }
    case 'scope': {
      const {role,floor}=arg
      if(!w || !['clean','fix'].includes(role) || !Object.hasOwn(w.duties,role) ||
        !Number.isInteger(floor) || floor<0 || floor>floorCount(s))return false
      w.duties[role]=floor
      break
    }
    case 'hire': {
      const hire=staffList[id]
      if(!canHire(s,id)) return false
      const recruit=makeWorker(id)
      if(s.site)[recruit.x,recruit.y]=s.site[1].paths[0].at(-1)
      s.staff.push(recruit)
      charge(s,'wages',hire.wage)
      break
    }
    case 'dismiss':
      if(!w || !id || w.task) return false
      s.staff=s.staff.filter(p=>p!==w)
      s.jobs.forEach(j=>{if(j.assigned===id) j.assigned=null})
      break
    case 'mode':
      if(!w || !['off','auto'].includes(arg)) return false
      w.mode=arg
      if(id===0){if(arg!=='off')s.ownerFree=false;else if(!s.started && s.now===0)s.ownerFree=true}
      break
    case 'rate':
      s.rate=Math.max(50,Math.min(150,s.rate+id))
      break
    case 'build': {
      const b=builds[id]
      if (!b || s.built[id] || (b.requires && !s.built[b.requires]))return false
      const wing=s.site && b.rooms && b.rooms[0]<100
      const addition=wing && wingPlan(s,id)
      if(wing && !addition)return false
      if(s.mode==='lot' && (wing||!s.started&&b.rooms))return false
      let upper
      if(s.site && b.rooms && !wing){
        const rooms=b.rooms.map(makeRoom)
        const p=M.upstairs(s,M.floorOf(b.rooms[0]),rooms,layout)
        if(!p)return false
        const result=M.compile({...s,rooms:[...s.rooms,...rooms]},p,true)
        if(result.error || result.rooms.length!==rooms.length)return false
        upper={p,result}
      }
      if(id==='cafe' && s.site && !M.hasStop(s,'food'))return false
      if(!spend(s,b.cost))return false
      s.built[id]=true
      if(id==='shelves')s.linen+=3
      if(wing){installFloor(s,addition.p,addition.result);N.settle(s,nightContext(s));break}
      if(upper){
        for(const plan of Object.values(s.site))plan.stairs=[...upper.p.stairs]
        installFloor(s,upper.p,upper.result)
        N.settle(s,nightContext(s))
      }else if(b.rooms)s.rooms.push(...b.rooms.map(makeRoom))
      break
    }
    case 'fit': {
      const r=room(s,id),f=fits[arg]
      if(!r || !f || r.guest || r.plan) return false
      if(!r.owned.includes(arg)) {
        if(!spend(s,f.cost)) return false
        r.owned.push(arg)
      }
      r.fit=arg
      break
    }
    case 'color': {
      const r=room(s,id)
      if(!r || !colors[arg]) return false
      r.color=arg
      break
    }
    default: return false
  }
  return true
}
