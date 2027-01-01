import * as S from './sim.js'
import {draw,faceURL,spiritURL} from './art.js'
import {icon} from './icons.js'
import * as P from './plan.js'
import * as M from './site.js'
import * as N from './night.js'
import {openStudio} from './editor.js'

const $=q=>document.querySelector(q)
const canvas=$('canvas'), ctx=canvas.getContext('2d',{alpha:false})
const money=S.money
const sheet=$('#sheet'),content=$('#content')
const legacyKey='sunset-palms-v1',indexKey='sunset-palms-motels-v2',slotKey=id=>'sunset-palms-slot-'+id
let s=S.fresh(),paused=true,speed=1,panel='',focusId=null,toastTimer,canSave=true,storageWarning=''
let motelIndex={active:'legacy',slots:[{id:'legacy',name:'Sunset Palms Motel',mode:'legacy'}]}
const validSave=a=>Array.isArray(a?.rooms) && (a.rooms.length || a.site) && a.staff?.[0]?.id===0
function readSave(id){
  const raw=localStorage.getItem(slotKey(id))??(id==='legacy'?localStorage.getItem(legacyKey):null)
  if(raw===null)return null
  const parsed=JSON.parse(raw)
  if(!validSave(parsed))throw Error('Invalid motel')
  return S.resume(parsed)
}
try{
  const raw=localStorage.getItem(indexKey)
  if(raw!==null){
    const idx=JSON.parse(raw)
    if(!Array.isArray(idx?.slots)||!idx.slots.some(m=>m.id===idx.active))throw Error('Invalid motel selector')
    motelIndex=idx
  }
  try{
    const saved=readSave(motelIndex.active)
    if(saved)s=saved
    else if(motelIndex.active!=='legacy')throw Error('Motel missing')
  }catch{
    storageWarning='Selected motel could not be loaded. Original save has been kept.'
    motelIndex.active='legacy'
    s=readSave('legacy')||S.fresh()
  }
}catch{canSave=false;storageWarning='Motel storage unavailable or damaged. Original files are not changed.'}
function verifiedWrite(key,value){
  const json=JSON.stringify(value)
  localStorage.setItem(key,json)
  if(localStorage.getItem(key)!==json)throw Error('Save verification failed')
}
function save(){
  if(!canSave)return false
  try{
    verifiedWrite(slotKey(motelIndex.active),s)
    verifiedWrite(indexKey,motelIndex)
    return true
  }catch{
    canSave=false;storageWarning='Saving unavailable in this browser. Existing motel saves are kept.'
    toast(storageWarning);return false
  }
}
function selectMotel(id,newLot=false){
  if(!save()){toast('Cannot safely switch motels while saving is unavailable.');return}
  try{
    let next,idx
    if(newLot){
      // A new slot is staged before the active pointer changes; the earlier motel is untouched.
      const number=motelIndex.slots.filter(m=>m.mode==='lot').length+1
      id='lot-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8)
      next=S.fresh({mode:'lot'})
      verifiedWrite(slotKey(id),next)
      idx={active:id,slots:[...motelIndex.slots,{id,name:'My Motel '+number,mode:'lot'}]}
    }else{
      if(!motelIndex.slots.some(m=>m.id===id))return
      next=readSave(id)
      if(!next)throw Error('Missing motel')
      idx={...motelIndex,active:id}
    }
    verifiedWrite(indexKey,idx)
    motelIndex=idx;s=next;paused=true;speed=1;panel='';focusId=null
    sheet.hidden=$('#scrim').hidden=true
    view.floor=1;previousView=null;home(true);hud()
    if(s.closed||s.brief)show('report')
    else if(newLot)show('opening')
  }catch{
    toast('Could not load or create the selected motel. Your current motel is still here.')
  }
}
function toast(text){
  const el=$('#toast')
  el.textContent=text;el.hidden=false
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>el.hidden=true,2250)
}
const html=(el,str)=>{if(el._html!==str){el.innerHTML=str;el._html=str}}
const btn=(a,t,cl='',disabled=false)=>`<button class="${cl}" data-action="${a}" ${disabled?'disabled':''}>${t}</button>`
const row=(a,pic,t,d,right='›')=>`<button class="row" data-action="${a}">${pic}<span>${t}<small>${d}</small></span><b>${right}</b></button>`
const info=(t,d,cl='')=>`<div class="note ${cl}"><strong>${t}</strong><small>${d}</small></div>`
const sub=t=>`<div class="sub">${t}</div>`
const line=(t,v)=>`<div class="line"><span>${t}</span><b>${v}</b></div>`
const panelRow=(t,d,control,pic='')=>`<div class="row">${pic}<div><b>${t}</b><small>${d}</small></div>${control}</div>`
const portrait=id=>`<img alt="" class="portrait" style="background:${['#167f79','#c45136','#416b9d','#a76b30','#98629b','#467d88','#776aa6','#38546b'][id]}" src="${faceURL(id)}">`
const tags=['jobs','team','rooms','build','books']
const cap=t=>t[0].toUpperCase()+t.slice(1)
const staffed=j=>s.staff.some(w=>S.covers(w,S.jobRole(j),S.jobFloor(j)))
const uncovered=j=>j.assigned===null && !staffed(j)
function nextCoverage(j){
  if(j.assigned!==null)return ''
  const crew=s.staff.filter(w=>S.covers(w,S.jobRole(j),S.jobFloor(j)))
  if(!crew.length)return 'Assign a role'
  if(crew.some(w=>S.onShift(s,w)))return ''
  const t=s.now%S.DAY
  const wait=Math.min(...crew.map(w=>(([1380,120,780][w.id?S.shift(w):0]-t+S.DAY)%S.DAY)))
  return 'Next shift '+S.clock(s.now+wait)
}
const eveningCovered=role=>s.staff.some(w=>S.covers(w,role,1) && S.onShift({...s,now:s.now-s.now%S.DAY+840},w))
const coverage=j=>{
  const reason=S.blocked(s,j)
  return reason.startsWith('Scheduled') && !eveningCovered(S.jobRole(j))?reason+' · no 22:00 cover':reason||nextCoverage(j)
}
const roleName=(role,floor)=>S.roles[role]+(floor?' · '+floor+'F':'')
function duties(w){
  const all=Object.entries(w.duties)
  return all.length===Object.keys(S.roles).length && all.every(([,f])=>!f)?'All roles':all.map(([k,f])=>roleName(k,f)).join(' / ')
}
function levelControl(){
  const elsewhere=s.jobs.filter(j=>uncovered(j) && S.jobFloor(j)!==view.floor).length
  html($('#level'),icon('floors')+view.floor+'F <em>▼</em>'+(elsewhere?'<i>'+elsewhere+'</i>':''))
  $('#level').ariaLabel='Floor '+view.floor+'. Choose floor'+(elsewhere?', '+elsewhere+' jobs on other floors':'')
}
function hud(){
  levelControl()
  const t=s.now%S.DAY
  html($('#date'),icon(t>675 && t<1310?'moon':'sun')+`Day ${S.day(s)}<span>${S.clock(s.now)}</span>`)
  html($('#money'),icon('coin')+money(s.cash))
  html($('#pause'),icon(paused?'play':'pause'))
  $('#pause').ariaLabel=paused?'Play':'Pause'
  html($('#speed'),speed+'×')
  $('#speed').ariaLabel='Speed '+speed+'×'
  html($('#quick'),`<span>${icon('bed')}${S.booked(s)}/${s.rooms.length}</span>${btn('reviews',icon('star')+(S.reviewSummary(s).sample||s.mode!=='lot'?S.rating(s).toFixed(1):'—'),'quickReviews')}${s.night?.ghosts.length?btn('night',icon('ghost')+s.night.ghosts.length,'quickReviews ghosts'):''}`)
  $('#quick [data-action=night]')?.setAttribute('aria-label','Night book')
  $('#quick button').setAttribute('aria-label','Reviews and reputation')
  const open=s.jobs.filter(j=>uncovered(j) && !S.blocked(s,j).startsWith('Scheduled'))
  html($('nav'),tags.map(a=>btn(a,icon(a)+cap(a)+(a==='jobs' && open.length?' <i>'+open.length+'</i>':''))).join(''))
  let act,label,detail,title,pic
  const owner=s.staff[0],active=s.staff.find(w=>w.task)
  const queue=s.jobs.filter(j=>j.type==='desk')
  const ghosts=s.night?.ghosts||[]
  const loose=ghosts.find(g=>g.state==='loose' && (g.breakout || g.show==='never')),unruly=ghosts.find(g=>g.method===null)
  if(s.mode==='lot'&&!s.started){
    const issues=S.openingIssues(s)
    act='opening';label=issues.length?'Build':'Open';title=issues.length?'Build your motel':'Ready to open';detail=issues[0]||'Guest room and separate reception ready';pic='build'
  }else if(!s.staff.some(w=>w.mode!=='off')){
    act='team';label='Team';title='Nobody on duty';detail='Bring someone on duty or hire help';pic='team'
  } else if(s.now%S.DAY>=900 && s.now%S.DAY<1380 && s.staff.every(w=>w.home)){
    act='morning';label='Skip';title='Skip to 07:00';detail='Everyone is home';pic='moon'
  } else if(s.hold){
    act='hold';label='Resume';title='New bookings paused';detail=S.booked(s)+' rooms occupied';pic='rooms'
  } else if(open.length){
    const j=open[0]
    act='team';label='Roles';title=roleName(S.jobRole(j),S.jobFloor(j));detail='No one covers this work';pic=j.type
  } else if(s.night?.news){
    act='ghost:'+s.night.news;label='Look';title=N.residents[s.night.news].name;detail='Moved in tonight';pic='ghost'
  } else if(loose){
    act='ghost:'+loose.id;label='Look';title=N.residents[loose.id].name+(loose.breakout?' broke loose':' is loose')
    detail='Floor '+loose.floor+(loose.home?.room?' · Room '+loose.home.room:'');pic='ghost'
  } else if(unruly){
    act='ghost:'+unruly.id;label='Rule';title='No house rule yet';detail=N.residents[unruly.id].name;pic='ghost'
  } else if(!s.started){
    act='pause';label='Start';title='Open for business';detail=s.staff.length===1?'You cover '+Object.keys(owner.duties).length+' of '+Object.keys(S.roles).length+' roles':'Your team will pick up work';pic='bell'
  } else if(queue.length){
    const first=queue.find(j=>j.assigned!==null) || queue[0]
    const clerk=S.worker(s,first.assigned)
    act='jobs';label='Jobs';pic='desk'
    title=queue.length===1?S.jobTitle(s,first):queue.length+' check-ins waiting'
    detail=clerk?S.staffList[clerk.id].name+' · '+(clerk.route.length?'Heading to desk':clerk.remaining+' min left'):
      coverage(first) || 'Waiting '+S.guest(s,first.target).wait+' min'
  } else if(active){
    const j=S.job(s,active.task)
    act='jobs';label='Jobs';title=S.jobTitle(s,j);detail=S.staffList[active.id].name+' · '+(active.route.length?'On the way':active.remaining+' min left');pic=j.type
  } else if(owner.mode!=='off' && owner.home && !S.onShift(s,owner)){
    act='rooms';label='Rates';title='Owner asleep until 07:00';detail='Tomorrow ~'+S.demand(s,S.day(s)+1)+' parties';pic='moon'
  } else if(s.today.lossCapacity && s.cash>=180 && (!s.last||s.last.lossCapacity>0)){
    act='reviews';label='Reviews';title='No vacancy';detail=s.today.lossCapacity+' enquiries turned away today';pic='star'
  } else if(s.log.length && !s.won && owner.mode==='off'){
    act='books';label='Books';title='Owner off duty';detail='Profit so far   '+money(S.profit(s.today));pic='books'
  } else if(s.won && s.last){
    if(s.last.lossCapacity>0 && s.last.lossCapacity>=s.last.lossRate && s.last.lossCapacity>=s.last.lossWait){
      act='build';label='Build';title='Room to grow';detail=s.last.lossCapacity+' parties turned away last shift';pic='build'
    }else if(s.last.lossRate>0 && s.last.lossRate>=s.last.lossWait){
      act='rooms';label='Rates';title='Price pressure';detail=s.last.lossRate+' parties priced out last shift';pic='coin'
    }else if(s.last.lossWait>0){
      act='team';label='Team';title='Turnaround pressure';detail=s.last.lossWait+' parties left waiting last shift';pic='team'
    }else{
      act='build';label='Design';title='Make the motel yours';detail='Try a family room or a deluxe suite';pic='build'
    }
  } else if(s.log.length && s.staff.length>1){
    const latest=s.log[0];act='log';label='Log';title=latest.text;detail='';pic=latest.icon
  } else {
    act='team';label='Team';title=S.doing(s,owner);detail=duties(owner);pic='team'
  }
  html($('#prompt'),btn(act,icon(pic)+`<span>${title}${detail?'<small>'+detail+'</small>':''}</span><span class="act">${label}</span>`))
}
function jobDetail(j){
  const g=j.type==='desk' && S.guest(s,j.target)
  const blocked=coverage(j)
  const who=S.jobFloor(j)+'F · '+(j.assigned===null?(uncovered(j)?'No cover · ':''):S.staffList[j.assigned].name+' · ')
  if(blocked)return who+blocked
  if(S.publicFix(j))return who+'Lobby lights / $12 before 07:00'
  if(j.type==='ward')return who+N.residents[j.target].methods[N.ghost(s,j.target).method]
  if(S.publicClean(j))return who+'Public areas / $5 before 07:00'
  if(g)return who+S.kinds[g.kind].name+' · '+money(S.offer(g,S.available(s,g)))+' · '+(g.patience-g.wait)+' min left'
  if(j.type==='clean')return who+(s.built.linen?'Linen cart':'Collect linen')+' · $7'
  if(j.type==='laundry')return who+s.linen+' clean sets left'
  return who+(j.type==='fix'?'Broken fixture · $19':'Spilled juice · $3')
}
function team(){
  const gaps=[]
  for(const key of Object.keys(S.roles)){
    if(key==='ward' && !s.night?.ghosts.length)continue
    const zoned=key==='clean'||key==='fix'
    const missing=(zoned?floors():[1]).filter(f=>!s.staff.some(w=>S.covers(w,key,f)))
    if(missing.length)gaps.push(S.roles[key]+(zoned && floors().length>1?' '+missing.map(f=>f+'F').join(', '):''))
  }
  const hires=S.staffList.map((p,id)=>S.worker(s,id)||s.rooms.length<(p.minRooms||0)||p.haunted && !s.night?.ghosts.length?'':panelRow(p.name+' · '+money(p.wage)+'/day',p.roles.map(k=>S.roles[k]).join(' + '),btn('hire:'+id,'Hire','gold',!S.canHire(s,id)),portrait(id))).join('')
  const later=S.staffList.filter(p=>p.minRooms>s.rooms.length)
  const lateHint=later.length?'<small>More candidates unlock as you reach '+Math.min(...later.map(p=>p.minRooms))+' rooms.</small>':''
  const shiftGaps=s.jobs.filter(j=>j.assigned===null && staffed(j) && !S.blocked(s,j) && nextCoverage(j)).length
  return (gaps.length?info('Unstaffed',gaps.join(' · ')):info('All roles covered','Tap a person to set roles and priorities.','accent'))+
    s.staff.map(w=>row('staff:'+w.id,portrait(w.id),S.staffList[w.id].name+' · '+S.doing(s,w),duties(w))).join('')+
    (shiftGaps?info('Waiting for next shift',shiftGaps+' jobs lack current shift coverage.'):'')+
    info('22:00 public maintenance', ['clean','fix'].filter(k=>!eveningCovered(k)).map(k=>S.roles[k]+' missing').join(' · ') || 'Cleaning and repairs staffed.')+
    (hires?sub('Hire for every shift')+hires+'<small>Wages are paid on hiring and at 08:00 each day.</small>':'')+lateHint+
    sub('Milestone')+goal()
}
function goal(){
  if(s.won)return info('First day off · Day '+s.won,'The team turned a profit without you. Keep expanding!','accent')
  return info('Your first day off','Set yourself off duty before 08:00. Stay off for a full day and turn a profit.'+(s.ownerFree?' This shift qualifies so far.':''),s.ownerFree?'accent':'')
}
function workerPage(w){
  const def=S.staffList[w.id],limit=S.roleLimit(w),n=Object.keys(w.duties).length,off=w.mode==='off'
  const desc={desk:'Check in arriving guests',clean:'Reset rooms and mop spills',laundry:'Wash and restock linen',fix:'Repair broken fixtures',ward:'Carry out the house rules after 21:00'}
  const hint=limit===1?'Pick one role. Tap another to switch.':n===limit && w.id?'Turn off a role to swap it for another.':'Choose one or more roles.'
  return panelRow(def.title+' · '+(def.wage?money(def.wage)+'/day':'No wage'),S.doing(s,w),
    btn('mode:'+w.id+':'+(off?'auto':'off'),off?'Go on duty':'Go off duty',off?'gold':'soft'),portrait(w.id))+
    (w.id?sub('Shift')+'<div class="priority">'+S.shifts.map((label,i)=>'<button data-action="shift:'+w.id+':'+i+'" aria-pressed="'+(S.shift(w)===i)+'">'+label+'</button>').join('')+'</div>':'<small>Sleep at home from 23:00 to 07:00 after finishing work.</small>')+
    sub('Roles & priorities · '+n+' of '+limit)+'<small>'+hint+' High goes first.'+
      (limit>1?' Check-ins can interrupt lower priority work.':'')+'</small>'+
    '<div class="duties">'+Object.entries(S.roles).map(([k,name])=>{
      const on=Object.hasOwn(w.duties,k)
      const locked=on?n===1:limit>1 && n===limit
      const zones=on && (k==='clean'||k==='fix') && S.floorCount(s)>1
      const priority=on?'<div class="priority" role="group" aria-label="'+name+' priority">'+
        S.priorities.map((label,i)=>'<button data-action="priority:'+w.id+':'+k+':'+i+'" aria-pressed="'+(S.priority(w,k)===i)+'">'+label+'</button>').join('')+'</div>':''
      return `<div class="duty"><button class="role" data-action="role:${w.id}:${k}" aria-pressed="${on}" ${locked?'disabled':''}>${icon(k)}<span>${name}<small>${desc[k]}${def.skill===k?' · Faster':''}</small></span><i>${on?'✓':''}</i></button>`+
        priority+(zones?'<div class="zones">'+[0,...floors()].map(f=>btn('scope:'+w.id+':'+k+':'+f,f?f+'F':'All floors','chip '+(w.duties[k]===f?'on':''))).join('')+'</div>':'')+'</div>'
    }).join('')+'</div>'+
    btn('team','Back to team','gold wide')+btn('findWorker:'+w.id,'Find on floor '+w.floor,'soft wide')+
    (w.id?btn('releaseStaff:'+w.id,'End employment','soft wide',!!w.task):goal())
}
function jobPage(j){
  const active=s.staff.find(w=>w.task===j.id)
  const eligible=s.staff.filter(w=>S.covers(w,S.jobRole(j),S.jobFloor(j)))
  return info(S.jobTitle(s,j),jobDetail(j))+
    sub(S.roles[S.jobRole(j)]+(active?' · In progress':' · Eligible crew'))+
    (active?row('staff:'+active.id,portrait(active.id),S.staffList[active.id].name,active.route.length?'On the way':active.remaining+' min left'):
      eligible.map(w=>row('staff:'+w.id,portrait(w.id),S.staffList[w.id].name,S.doing(s,w))).join('') || '<small>No one covers this role here.</small>')+
    btn('team','Manage roles','gold wide')+btn('findJob:'+j.id,'Show on floor '+S.jobFloor(j),'soft wide')
}
const status=r=>r.guest?S.guest(s,r.guest).name:r.dirty?'Dirty':r.broken?'Broken':'Ready'
function rooms(){
  const booked=s.adDay===S.day(s)+1
  const mix=S.demandMix(s)
  const types=Object.entries(mix).map(([k,p])=>Math.round(p*100)+'% '+S.kinds[k].name.toLowerCase()).join(' · ')
  const ready=s.rooms.filter(r=>!r.guest&&!r.broken&&!r.dirty).length
  const inventory=Object.entries(S.fits).map(([k,f])=>s.rooms.filter(r=>r.fit===k).length+' '+f.name.toLowerCase()).join(' · ')
  return info('Demand forecast','Today '+S.forecast(s)+' parties / Tomorrow about '+S.demand(s,S.day(s)+1)+'. Reputation, room mix and amenities affect tomorrow’s demand.')+
    btn('reviews','Reviews & word of mouth','soft wide')+btn('marketing','Guests & marketing','soft wide')+
    info('Tomorrow’s audience odds',types)+
    info('Room inventory',inventory+' · '+ready+' ready now')+
    btn('advertise',booked?'Broad advert booked':'Broad advert: up to 3 extra enquiries / $80','gold wide',booked || s.cash<80)+`<div class="row"><div><b>Nightly rate</b><small>New arrivals only</small></div>${btn('rate:-5','−','soft',s.rate<=50)}<b class="big">${money(s.rate)}</b>${btn('rate:5','+','soft',s.rate>=150)}</div>`+
    '<small>Guests choose rooms within their actual stay budget. Business guests prefer deluxe; families pay up to $20 more for an extra bed. Short stays pay 65%.</small>'+
    info('Missed bookings today', (s.today.lossCapacity||0)+' full · '+(s.today.lossRate||0)+' too expensive · '+(s.today.lossWait||0)+' gave up waiting')+
    floors().map(f=>sub(floorName(f))+'<div class="rooms">'+onFloor(f).map(r=>btn('room:'+r.id,`<b style="background:${S.colors[r.color]}">${r.id}</b>${status(r)}<small>${S.fits[r.fit].name}</small>`,'note')).join('')+'</div>').join('')
}
function roomPage(r){
  const j=s.jobs.find(j=>S.targetRoom(j)&&j.target===r.id)
  return (r.guest?row('guest:'+r.guest,icon('team'),status(r),'View guest'):j?row('job:'+j.id,icon(j.type),S.jobTitle(s,j),jobDetail(j)):'')+
    btn('design:'+r.id,'Edit on map','gold wide')+
    (r.plan?(s.night?.ghosts||[]).filter(g=>N.reach(s,g,false).includes(r)).map(g=>row('ghost:'+g.id,icon('ghost'),N.residents[g.id].name,(g.home.room===r.id?'Lives here':'Within reach')+(r.haunt?.includes(g.id)?' · Ghost tourists pay '+money(N.PREMIUM)+' extra':''))).join(''):'')+
    sub('Bedding')+'<div class="swatches">'+S.colors.map((color,i)=>`<button style="background:${color}" aria-label="${['Teal','Coral','Gold','Blue','Lilac'][i]}" class="${i===r.color?'on':''}" data-action="color:${r.id}:${i}"></button>`).join('')+'</div>'+
    (r.plan?info(S.fits[r.fit].name+' · '+P.cells(r.plan).length+' tiles',S.cleanMinutes(r)+' min to clean · '+money(S.fits[r.fit].extra+r.plan.bonus)+' extra '+(r.fit==='family'?'for families':'per night'))+
      (s.site?info('Laundry route',M.travelMinutes(s,M.stop(s,'wash'),M.roomNode(s,r.id))+' min from clean linen to room'+(s.built.linen?' · cart skips pickup.':'. Shorter routes help.')):'')+
      (S.adjoining(s,r).length?info('Shared walls',S.adjoining(s,r).map(q=>'Room '+q.id).join(', ')+'. Late parties can disturb sleeping neighbours.'):info('No shared guest-room walls','A quieter position.')):
    sub(r.guest?'Change layout after checkout':'Room layout')+
    Object.entries(S.fits).map(([id,f])=>panelRow(f.name,f.desc,btn('fit:'+r.id+':'+id,r.fit===id?'Fitted':r.owned.includes(id)?'Use':money(f.cost),r.fit===id?'soft on':'gold',!!r.guest || r.fit===id || (!r.owned.includes(id) && f.cost>s.cash)))).join(''))
}
function expectationCard(g){
  const e=g.expectation
  if(!e)return ''
  const detail=k=>{const v=S.expectationStatus(g,k);return S.wantLabels[k]+(v===true?' · Met':v===false?' · Not met':' · Pending')}
  return sub('Guest expectations')+info('Priority',detail(e.priority))+(e.preference?info('Optional preference',detail(e.preference)):'')+
    (e.promise?info('Campaign promise',detail(e.promise)+' · Missing the promise costs up to two stars.'):'<small>No advertised facility promise. Unadvertised luxury wishes are optional.</small>')
}
function guestPage(g){
  const k=S.kinds[g.kind]
  const activity={arriving:'To reception',waiting:'Waiting at reception',sleep:'Sleeping',room:g.kind==='short'?'Private stay':'Relaxing',pool:'By the pool',washroom:'Using bathroom',snack:s.built.cafe?'At the café':'At the soda machine',leaving:'Leaving'}
  const j=s.jobs.find(t=>t.type==='desk' && t.target===g.id)
  return info(k.name+' · '+k.size+(k.size===1?' person':' people'),g.route.length?'Walking · '+activity[g.state]:activity[g.state])+
    (g.room?line('Checkout',S.clock(g.leave))+line('Room bill',money(g.paid))+line('Satisfaction',g.stars+' / 5')+g.why.map(t=>'<small>'+t+'</small>').join('')+btn('room:'+g.room,'View room '+g.room,'gold wide'):g.budget?line('Budget',money(g.budget)+(g.kind==='family'?' + $20 for extra bed':'')):'')+
    expectationCard(g)+(j?row('job:'+j.id,icon('bell'),S.jobTitle(s,j),jobDetail(j)):'')
}
const floorName=f=>f===1?'Ground floor':'Floor '+f
const floors=()=>Array.from({length:S.floorCount(s)},(_,i)=>i+1)
const onFloor=f=>s.rooms.filter(r=>S.layout(r.id).floor===f)
function buyRow(id){
  const b=S.builds[id]
  if(s.mode==='lot' && b.rooms?.[0]<100)return ''
  if(s.site && !s.built[id] && b.rooms?.[0]<100 && !S.wingPlan(s,id))
    return panelRow(b.name,'Land or access already in use',btn('design:0','Edit','soft'),icon(b.icon))
  return panelRow(b.name,b.desc,btn('buildItem:'+id,s.built[id]?'Built':money(b.cost),'gold',s.built[id] || s.cash<b.cost),icon(b.icon))
}
function nextFloor(){
  const next=s.built.second?'third':'second'
  return s.built.third?'':sub('Expand upstairs')+buyRow(next)
}
function floorPage(){
  return floors().map(f=>{
    const rooms=onFloor(f),jobs=s.jobs.filter(j=>S.jobFloor(j)===f).length
    return row('floor:'+f,icon('floors'),floorName(f),rooms.filter(r=>r.guest).length+'/'+rooms.length+' occupied · '+jobs+' jobs',f===view.floor?'✓':'›')
  }).join('')+nextFloor()+sub('Map controls')+'<small>Drag to pan. Pinch or use − and + to zoom. The crosshair shows the full lot. Use Build to edit the map.</small>'
}
function build(){
  if(s.mode==='lot'&&!s.started)return openingPage()
  return btn('design:0',icon('build')+' Edit floor '+view.floor+' on map','gold wide')+btn('motels','Build my own motel / Switch motel','soft wide')+
    btn('hold',s.hold?'Resume new bookings':'Pause new bookings','soft wide')+
    '<small>Pause bookings to let guests check out before a major rebuild.</small>'+
    sub('Available funds · '+money(s.cash))+info('Next shift utilities',money(S.dailyOverhead(s))+' for the current rooms and facilities.')+
    nextFloor()+sub('Ground floor wings')+['west','east','annex'].map(buyRow).join('')+
    sub('Amenities')+['linen','shelves','cafe','play','spa'].map(buyRow).join('')+btn('rooms','Design guest rooms','soft wide')
}
function reviewPage(){
  const q=S.reviewSummary(s),f=S.forecastBreakdown(s),latest=q.recent[0]
  const signed=n=>n>0?'+'+n:String(n)
  const hint=q.capacityRecent>q.waitRecent && q.capacityRecent>0?
    info('Capacity pressure','Guests found every room taken. Add an accessible guest room when you can afford it.')+btn('design:0','Plan an extra room','gold wide'):
    q.waitRecent>0?info('Service pressure','Guests gave up waiting. Check desk coverage and ready-room turnaround.')+btn('team','Review staffing','gold wide'):
      latest?.source==='stay' && latest.stars<5?info('Improve the next stay',latest.hint||latest.cause):info('Earn word of mouth','Well-reviewed served stays encourage future enquiries.')
  const stars=r=>'<span class="reviewStars" aria-label="'+r.stars+' out of five stars">'+ '★'.repeat(r.stars)+'<span>'+'☆'.repeat(5-r.stars)+'</span></span>'
  return info(q.sample?S.rating(s).toFixed(1)+' / 5 · Reputation':s.mode==='lot'?'No public reviews yet':S.rating(s).toFixed(1)+' / 5 · Starting reputation',
    q.sample?q.sample+' weighted recent experiences; '+q.total+' recorded since this update.':s.mode==='lot'?'First review appears at checkout or a missed booking.':'Starting aggregate; actual guest reviews appear here as you play.')+
    sub('Tomorrow’s booking enquiries')+
    line('Local street traffic',f.street)+line('Room mix & amenities',f.niche.length)+line('Advertising',f.ads.length)+
    line('Without reviews',f.baseline)+line('Word of mouth',signed(f.wordOfMouth))+
    info(f.total+' expected tomorrow',S.forecast(s)+' today · Today’s plan is fixed at the start of the shift. Buying space alone does not increase demand.','accent')+
    (q.sample && Number.isFinite(s.last?.rating)?line('Previous shift rating',s.last.rating.toFixed(1)+' / 5'):'')+
    line('Completed stay reviews',q.stays)+line('No vacancy enquiries',q.capacity)+line('Waited too long',q.wait)+
    btn('marketing','Guests & marketing','soft wide')+hint+sub('Recent reviews')+
    (q.recent.length?q.recent.map(r=>'<article class="reviewRow"><div class="reviewHead"><b>'+r.guestName+'</b>'+stars(r)+'</div><small>'+
      (r.source==='stay'?'Guest stay · Room '+r.roomId:'Booking enquiry')+' · '+S.kinds[r.kind].name+' · Day '+r.day+' · '+S.clock(r.minute)+
      '</small><p>'+r.cause+'</p>'+(r.hint?'<small>'+r.hint+'</small>':'')+(!r.counted?'<small>Extra full enquiry; not counted again in public score.</small>':'')+'</article>').join(''):
      info('Quiet so far','There are no new published experiences yet.'))+
    '<small>Full enquiries have a lighter score weight, at most two per shift. A long wait weighs more. Ordinary price refusals and paused bookings do not post reviews.</small>'+
    btn('rooms','Rooms and rates','soft wide')+btn('books','Books','soft wide')
}
function openingPage(){
  const issues=S.openingIssues(s),front=M.hasStop(s,'front')
  return info('Build my own motel','One bookable guest room and a separate reception are all you need. The clock stays stopped until you explicitly open.')+
    line('Bookable guest rooms',s.rooms.length)+line('Reception',front?'Placed':'Missing')+
    (issues.length?info('Before opening',issues.join(' · ')):info('Ready to open','You can check in guests with the owner only.','accent'))+
    info('Projected daily rent & utilities',money(S.dailyOverhead(s))+' once open. No operating charges while building.')+
    info('Optional services','No laundry room? Linen is exchanged offsite at extra time and $4 per set. Food and pool services are optional. A manager’s room is not required.')+
    btn('design:0','Build on the map','gold wide')+
    btn('openMotel',issues.length?'Check opening requirements':'Open motel','soft wide')+
    btn('motels','Switch motel','soft wide')
}
function motelsPage(){
  return info('Your motels','Each motel has its own saved progress. Starting a new lot never replaces the earlier motel.')+
    (storageWarning?info('Storage warning',storageWarning):'')+
    motelIndex.slots.map(m=>row('switchMotel:'+m.id,icon('rooms'),m.name,m.id===motelIndex.active?'Current motel':m.mode==='lot'?'Custom lot':'Original motel',m.id===motelIndex.active?'✓':'>')).join('')+
    btn('newlot','Build my own motel','gold wide',!canSave)
}
function books(a){
  return line('Room sales · '+a.stays+' stays',money(a.sales))+line('Food & drinks',money(a.snacks))+line('Wages',money(-a.wages))+line('Supplies',money(-a.supplies))+line('Rent & utilities',money(-a.rent))+
    info('Operating profit   '+money(S.profit(a)),'After replacing '+a.minutes+' min of owner labour at $24/hour   '+money(S.adjusted(a)),S.profit(a)>0?'accent':'')+
    line('Capital spending',money(a.capital))+
    btn('reviews','Reviews and demand forecast','soft wide')+btn('marketing','Guests & marketing','soft wide')+
    sub('Where revenue slipped away')+line('No vacancy',a.lossCapacity||0)+line('Too expensive',a.lossRate||0)+line('Waited too long',a.lossWait||0)+line('Total missed bookings',a.lost)+
    (a.lost>(a.lossRate||0)+(a.lossCapacity||0)+(a.lossWait||0)?'<small>Earlier losses before this update are unclassified.</small>':'')+
    sub('Operational snapshot')+line('Peak occupied rooms',a.peak||0)+line('Rooms cleaned',a.turnovers||0)+
    (a.sightings||a.frights?line('Ghost sightings / frights',(a.sightings||0)+' / '+(a.frights||0))+line('Ghost photo sales',money(a.haunt||0)):'')+
    line('Average check-in wait',a.waitSamples?Math.round(a.waitMinutes/a.waitSamples)+' min':'—')+
    line('Job travel / work',(a.travel||0)+' / '+(a.service||0)+' min')+
    (a.travel>60?'<small>Long paths cost staff time. Shorter routes and the linen cart help.</small>':'')+
    (a.metricsPartial?'<small>Some operational figures cover only the time since this update.</small>':'')+goal()
}
const ghostPic=id=>'<img alt="" class="spirit" src="'+spiritURL(id)+'">'
function needle(g){
  if(N.content(g))return info('At ease','She does not need watching. While her top spins the others stay calmer.','accent')
  const mood=g.pent>=90?'About to break loose':g.pent>=70?'Restless':g.pent>=N.CALM?'Settled':g.pent>N.BOLD?'Calm':'Too bold'
  return '<div class="needle" role="img" aria-label="'+mood+', '+Math.round(g.pent)+' of 100"><b style="left:'+Math.round(g.pent)+'%"></b></div><div class="ends"><span>Too bold</span><b>'+mood+'</b><span>Breaks loose</span></div>'
}
function ghostState(g){
  const where=g.home?.room?'Room '+g.home.room:g.home?'Floor '+g.home.floor:'Nowhere to live here'
  if(g.method===null)return where+' · Needs a house rule'
  if(!g.known)return where+' · Rule not tested yet'
  return where+' · '+(g.state==='loose'?'Loose now':g.state==='held'?'Contained':N.content(g)?'At ease':g.show==='never'?'Kept contained':'Performs: '+N.shows[g.show].toLowerCase())
}
function nightPage(){
  const n=s.night
  if(!n?.ghosts.length)return info('Quiet nights','Nobody has moved in yet.')
  const r=n.report,more=N.capacity(s)-n.ghosts.length-n.rested.length
  const cover=s.staff.some(w=>S.covers(w,'ward',1))
  return (cover?'':info('Nobody does night rounds','House rules only work when somebody carries them out.')+btn('team','Assign night rounds','gold wide'))+
    n.ghosts.map(g=>'<button class="row" data-action="ghost:'+g.id+'">'+ghostPic(g.id)+'<span>'+N.residents[g.id].name+'<small>'+ghostState(g)+'</small>'+(g.known&&!N.content(g)?needle(g):'')+'</span><b>›</b></button>').join('')+
    (r?info('Last night',r.held+' contained · '+r.loose+' loose · '+r.frights+' frights · '+r.sightings+' sightings'):'')+
    sub('Haunted reputation')+line('Ghost fame',Math.round(N.fame(s))+' / 30')+line('Ghost tourists tomorrow',Math.round((S.marketShares(s).hunter||0)*100)+'%')+
    '<small>Sightings build fame. Tourists pay '+money(N.PREMIUM)+' extra for a room near a performing resident and $16 for the photo. Families stay away as fame grows.</small>'+
    btn('marketing:hunter','Advertise to ghost tourists','soft wide')+
    sub('Front desk')+btn('haunt:desk','Keep haunted rooms for ghost tourists · '+(n.desk==='hunters'?'On':'Off'),'soft wide'+(n.desk==='hunters'?' on':''))+
    '<small>Rooms are released when no more tourists are due that day.</small>'+
    sub('New residents')+btn('haunt:salt',n.open?'Salt the doorsteps':'Sweep up the salt','soft wide')+
    '<small>'+(n.open?(more>0?'Room for '+more+' more at this size.':'Nobody else will fit. More rooms attract more residents.'):'Salted. Nobody new can move in.')+'</small>'
}
function ghostPage(g){
  const d=N.residents[g.id],near=N.reach(s,g,false)
  const method=(m,i)=>{
    const tried=g.tried.includes(i)
    return btn('haunt:method:'+g.id+':'+i,m+(tried?'<small>'+d.wrong[i]+'</small>':g.method===i?'<small>Will be tried on the next round after 21:00.</small>':''),'soft method'+(g.method===i?' on':''),tried)
  }
  return '<div class="row">'+ghostPic(g.id)+'<div><b>'+(g.home?.room?'Room '+g.home.room:g.home?'Floor '+g.home.floor:'Nowhere to live')+'</b><small>'+d.lair+'</small></div></div>'+
    (g.known?'':info('First sign',d.intro))+
    '<div class="note quote">“'+d.note+'”<small>Work order '+d.code+', from the previous caretaker’s notebook</small></div>'+
    (g.home?info('Who will notice',near.length?near.map(r=>'Room '+r.id).join(', '):'No guest rooms within reach'):'')+
    (g.known?
      info('House rule',d.methods[d.right]+'<br>'+d.held,'accent')+sub('Temper')+needle(g)+
      (N.content(g)?'':'<small>Containment builds pressure. Shows let it out. Shows for tourists pause while the resident is calm, but a show every night makes it bold enough to roam the whole floor.</small>'+
        sub('Let it out')+'<div class="priority">'+Object.entries(N.shows).map(([k,t])=>'<button data-action="haunt:show:'+g.id+':'+k+'" aria-pressed="'+(g.show===k)+'">'+t+'</button>').join('')+'</div>'+
        btn('haunt:rest:'+g.id,g.pent<50?'Lay to rest for good / '+money(N.REST_COST):'Too restless to lay to rest','soft wide',g.pent>=50||s.cash<N.REST_COST)):
      sub('House rule')+'<small>Choose once. Whoever covers night rounds does the rest. A wrong guess upsets everyone nearby.</small>'+d.methods.map(method).join(''))+
    (d.item?btn('design:0','Move it with a lure: '+P.goods[d.item][0].toLowerCase(),'soft wide'):'')+
    (g.home?btn('findGhost:'+g.id,'Show on map','soft wide'):'')+btn('night','Night book','gold wide')
}
function marketingPage(){
  const tomorrow=S.day(s)+1,listing=s.listing||'general',targets=Object.entries(S.targetLabels)
  const selected=Object.hasOwn(S.claimLabels,focusId)?focusId:(listing==='general'?'foodie':listing)
  const campaign=s.campaign?.day===tomorrow?s.campaign:null
  const estimate=S.marketShares(s),base=S.marketShares(s,tomorrow,{campaign:null})
  const trial=S.marketShares(s,tomorrow,{campaign:{target:selected,day:tomorrow}})
  const percent=p=>Math.round(p*100)+'%'
  const claimFix={hunter:'In the night book, let a resident perform for tourists.',foodie:'Build the cafe and connect a food counter.',family:'Fit an extra bed in a guest room.',work:'Fit a desk and chair in a guest room.',spa:'Buy the off-site partner spa partnership.',sun:'Connect the outdoor pool to reception.'}
  const installed=S.claimAvailable(s,selected)
  const blocked=!!campaign || s.cash<30 || s.mode==='lot'&&!s.started
  return info('Guest audience','Influence who enquires, not how many arrive. Changes start next shift (day '+tomorrow+'). Today is locked.')+
    sub('Free listing · '+S.targetLabels[listing])+targets.map(([k,label])=>btn('listing:'+k,label,'soft wide'+(k===listing?' on':''))).join('')+
    sub('Tomorrow: '+S.forecastBreakdown(s).total+' expected enquiries')+
    Object.entries(estimate).map(([k,p])=>line(S.kinds[k].name,percent(p))).join('')+
    sub('Targeted campaign · $30 once')+
    (s.todayCampaign?.day===S.day(s)?info('Running today: '+S.targetLabels[s.todayCampaign.target],s.todayCampaign.claim?'Featured '+S.claimLabels[s.todayCampaign.target]:'Audience only'):'')+
    (campaign?info('Booked: '+S.targetLabels[campaign.target], 'Day '+campaign.day+' · Paid $30 · '+(campaign.claim?'Featured '+S.claimLabels[campaign.target]:'Audience only')+'. No auto-renewal.'):
      targets.filter(([k])=>k!=='general').map(([k,label])=>btn('marketing:'+k,label,'soft wide'+(k===selected?' on':''))).join('')+
      info(S.targetLabels[selected]+' forecast share',percent(base[selected])+' → '+percent(trial[selected])+' · Same enquiry total. Not guaranteed.')+
      btn('targetCampaign:'+selected+':no','Reach '+S.targetLabels[selected].toLowerCase()+' / $30','gold wide',blocked)+
      info('Optional featured claim',S.claimLabels[selected]+(installed?'. Missed promises can cost two stars.':'. '+claimFix[selected]))+
      btn('targetCampaign:'+selected+':yes','Feature '+S.claimLabels[selected]+' / $30','soft wide',blocked||!installed))+
    (s.built.spa?info('Partner spa partnership','Off-site passes: $5 each when issued to a checked-in spa visitor.'):buyRow('spa'))+
    sub('Broad advertising · separate')+
    btn('broadMarketing',s.adDay===tomorrow?'Broad advert already booked':'Up to 3 extra enquiries / $80','soft wide',s.adDay===tomorrow||s.cash<80||s.mode==='lot'&&!s.started)+
    btn('reviews','Reviews','soft wide')+btn('books','Books','soft wide')
}
function show(type,id){
  if(type==='ghost'){
    if(!N.ghost(s,id))type='night'
    else if(s.night.news===id)s.night.news=null
  }
  panel=type;focusId=id
  const titles={jobs:['jobs','Job board'],team:['team','Team'],staff:['team',S.staffList[id]?.name],job:['bell','Job details'],rooms:['rooms','Rooms'],room:['rooms','Room '+id],guest:['team',S.guest(s,id)?.name],build:['build','Improvements'],books:['books','Day '+S.day(s)+' so far'],log:['clock','Motel log'],report:['books',s.closed?'Motel closed':'Day '+s.last?.day+' report'],reset:['books','Start over?'],releaseStaff:['team','End employment?']}
  titles.floors=['floors','Floors']
  titles.marketing=['star','Guests & marketing'];titles.reviews=['star','Reviews'];titles.opening=['build','Opening checklist'];titles.motels=['rooms','Your motels']
  titles.night=['ghost','Night book'];titles.ghost=['ghost',N.residents[id]?.name]
  titles.plot=['build',S.builds[id]?.name]
  if(type==='room')titles.room[1]+=' · '+S.layout(id).floor+'F'
  const pages={
    night:nightPage,ghost:()=>ghostPage(N.ghost(s,id)),floors:floorPage,marketing:marketingPage,reviews:reviewPage,opening:openingPage,motels:motelsPage,
    laundry:()=>info('Clean linen · '+s.linen+' / '+S.linenCapacity(s),'Each room turnover uses one clean set. Laundry staff wash used sets in batches.')+
      s.jobs.filter(j=>j.type==='laundry').map(j=>row('job:'+j.id,icon('laundry'),S.jobTitle(s,j),jobDetail(j))).join('')+
      btn('team','Manage roles','gold wide')+btn('build','Improvements','soft wide'),
    plot:()=>info('Available funds · '+money(s.cash),'Connected to reception on the ground floor.')+buyRow(id),
    jobs:()=> btn('team','Manage roles','gold wide')+
      (s.jobs.map(j=>row('job:'+j.id,icon(j.type),S.jobTitle(s,j),jobDetail(j))).join('') || info('All caught up','New work appears here automatically.'))+
      btn('laundry','Clean linen · '+s.linen+' / '+S.linenCapacity(s),'soft wide')+btn('log','Motel log','soft wide'),
    job:()=>jobPage(S.job(s,id)),team,staff:()=>workerPage(S.worker(s,id)),
    rooms,room:()=>roomPage(S.room(s,id)),guest:()=>guestPage(S.guest(s,id)),build,
    books:()=>btn('motels','Your motels · Build my own motel','gold wide')+books(s.today)+btn('log','Motel log','soft wide')+
      (s.last?btn('report','Previous shift','soft wide'):'')+sub('Sunset Palms Motel')+
      '<small>Tap a person, room or task. Drag to move the map and pinch to zoom. The day ends at 08:00. Debt below −$250 at that point closes the motel. '+(canSave?'Progress saves separately for this motel.':'Storage unavailable.')+'</small>'+'',
    report:()=> (s.closed?info('The motel ran out of money','Cash fell below −$250. Try a leaner crew or wait before expanding.'):s.last?.success?info('A profitable day off!','The team ran the whole shift without you.','accent'):'')+
      books(s.last)+btn('motels','Your motels · Build my own motel','soft wide')+(s.closed?'':btn('close','Continue','gold wide')),
    log:()=>s.log.map(l=>panelRow(l.text,'Day '+l.day+' · '+l.time,'',icon(l.icon))).join('') || info('Quiet so far','Guest reviews, repairs and payments appear here.'),
    releaseStaff:()=>info(S.staffList[id].name,'Today’s wage is already paid. Check their roles for gaps after they leave.')+btn('dismiss:'+id,'End employment','danger wide')+btn('team','Keep on staff','soft wide'),
    reset:motelsPage
  }
  titles.laundry=['laundry','Laundry']
  const [symbol,title]=titles[type]
  $('#title').innerHTML=icon(symbol)+title+(s.closed?'':'<button aria-label="Close" data-action="close">'+icon('close')+'</button>')
  content.innerHTML=pages[type]()
  content.scrollTop=0
  sheet.hidden=$('#scrim').hidden=false
  sheet.ariaLabel=title
  sheet.classList.toggle('compact',type==='room')
  $('#scrim').style.background=type==='room'?'transparent':''
  $('#toast').hidden=true
  if(type==='room') inspectRoom(id)
  else if(previousView)restore()
}
function close(){
  if(s.closed)return
  panel='';focusId=null
  sheet.hidden=$('#scrim').hidden=true
  s.brief=false
  restore()
  hud();save()
}
let exitStudio
function command(action){
  const [cmd,key,val,scope]=action.split(':')
  const id=key!==undefined && !Number.isNaN(+key)?+key:key
  const arg=val!==undefined && !Number.isNaN(+val)?+val:val
  if(panel==='studio')return
  if(cmd==='newlot'){selectMotel(null,true);return}
  if(cmd==='switchMotel'){if(id===motelIndex.active){if(s.closed)show('report');else close();return}selectMotel(id);return}
  if(cmd==='openMotel'){
    if(S.order(s,'open')){close();paused=false;save();hud()}
    else {show('opening');toast(S.openingIssues(s)[0]||'Motel cannot open yet')}
    return
  }
  if(cmd==='hold'){
    S.order(s,'hold');save();hud();show('build');return
  }
  if(cmd==='design' || cmd==='build'){
    const floor=view.floor
    close()
    view.floor=floor
    panel='studio'
    exitStudio=openStudio(s,id,view,(result,camera)=>{
      panel='';exitStudio=null
      if(result==='shop'){show('build');return}
      if(result==='cancel'){if(id)show('room',id);return}
      Object.assign(view,camera)
      framing='custom';hits=[]
      save();hud()
      toast('Floor '+floor+' updated · '+onFloor(floor).length+' rooms')
    })
    return
  }
  if(cmd==='close'){close();return}
  if(cmd==='restart'){show('motels');return}
  if(cmd==='home'){home(true);return}
  if(cmd==='zoom'){
    const {cx,cy}=viewport()
    shift(cx,cy,0,0,1.35**id)
    return
  }
  if(cmd==='floor'){
    close()
    if(view.floor!==id){view.floor=id;home()}
    return
  }
  if(cmd==='findWorker'){
    const w=S.worker(s,id)
    close();focusMap(w.floor,w.x,w.y)
    return
  }
  if(cmd==='findGhost'){
    const g=N.ghost(s,id),{home}=g
    close()
    if(g.state==='loose')focusMap(g.floor,g.x,g.y)
    else focusMap(home.floor,...M.location(s,[home.floor,home.n]))
    return
  }
  if(cmd==='haunt'){
    const pos=content.scrollTop,order=id,who=val
    const value=order==='method'?Number(scope):scope
    if(!S.order(s,'night',order,{id:who,value})){toast('Not possible right now');return}
    save();hud();show(who && N.ghost(s,who)?'ghost':'night',who);content.scrollTop=pos
    return
  }
  if(cmd==='findJob'){
    const j=S.job(s,id)
    const [x,y]=S.targetRoom(j)?S.layout(j.target,s).bed:s.site?M.location(s,j.type==='ward'?N.spot(s,N.ghost(s,j.target)):M.stop(s,j.type==='laundry'?'wash':j.type==='desk'?'front':'food')):S.publicFix(j)?[288,391]:j.type==='laundry'?S.points.clean:j.type==='spill'?S.points.spill:S.points.desk
    close();focusMap(S.jobFloor(j),x,y)
    return
  }
  if(cmd==='morning'){
    if(!s.started || s.closed || s.brief)return
    while(s.now%S.DAY>=900 && s.now%S.DAY<1380)S.step(s)
    hud();save();return
  }
  if(cmd==='pause'||cmd==='speed'){
    if(panel)return
    if(s.mode==='lot'&&!s.started){show('opening');return}
    if(cmd==='pause')paused=!paused
    else {speed=speed===1?3:speed===3?8:1;paused=false}
    s.started=true;hud();save();return
  }
  if(['role','scope','priority','mode','shift'].includes(cmd)){
    const pos=content.scrollTop
    const value=cmd==='scope'?{role:arg,floor:Number(scope)}:cmd==='priority'?{role:arg,level:Number(scope)}:arg
    if(S.order(s,cmd,id,value)){
      save();hud();show('staff',id);content.scrollTop=pos
    }
    return
  }
  if(cmd==='marketing' && panel==='marketing'){const pos=content.scrollTop;show('marketing',id);content.scrollTop=pos;return}
  if(['listing','targetCampaign','broadMarketing'].includes(cmd)){
    const pos=content.scrollTop
    const action=cmd==='broadMarketing'?'advertise':cmd
    if(!S.order(s,action,id,cmd==='targetCampaign'?arg==='yes':undefined)){toast('No longer available');return}
    save();hud();show('marketing',cmd==='targetCampaign'?id:focusId);content.scrollTop=pos;return
  }
  if(['hire','rate','advertise','buildItem','color','fit','dismiss'].includes(cmd)) {
    if(!S.order(s,cmd==='buildItem'?'build':cmd,id,arg)){toast('No longer available');return}
    save();hud()
    if(cmd==='rate'||cmd==='advertise')show('rooms')
    else if(cmd==='fit' || cmd==='color')show('room',id)
    else if(cmd==='dismiss'||cmd==='hire')show('team')
    else {
      close()
      if(cmd==='buildItem'){
        const b=S.builds[id]
        if(b.rooms){
          const l=S.layout(b.rooms[0])
          view.floor=l.floor
          if(l.wing)focusMap(1,l.x+100*l.side,252)
          else home()
        }
        toast(b.rooms?b.rooms.length+' rooms opened on '+view.floor+'F':b.name+' added')
      }
    }
    return
  }
  show(cmd,id)
}
document.addEventListener('click',e=>{
  if(e.target===$('#scrim'))close()
  else {
    const b=e.target.closest('button[data-action]')
    if(b)command(b.dataset.action)
  }
})
document.addEventListener('keydown',e=>{
  if(panel==='studio'){if(e.code==='Escape')exitStudio();return}
  if(e.code==='Escape')close()
  if(!panel && !e.ctrlKey && !e.metaKey){
    if(['+','=','-'].includes(e.key))command('zoom:'+(e.key==='-'?-1:1))
    if(e.key==='Home')home(true)
    if(e.key==='PageUp'||e.key==='PageDown'){
      const f=clamp(view.floor+(e.key==='PageUp'?1:-1),1,S.floorCount(s))
      if(f!==view.floor)command('floor:'+f)
    }
  }
  if(e.code==='Space' && !panel && e.target.tagName!=='BUTTON'){e.preventDefault();command('pause')}
})

let view={floor:1},previousView=null,hits=[],framing='home'
const touches=new Map()
function viewport(){
  const w=view.width,h=view.height
  const wide=w>h && h<=625
  const top=wide?6:$('#mapBar').getBoundingClientRect().bottom+3
  const bottom=wide?h-7:$('#prompt').getBoundingClientRect().top-6
  return {cx:w/2+(wide?37:0),cy:(top+bottom)/2,w:w-(wide?238:0),h:bottom-top}
}
function centerMap(x,y,scale){
  const {cx,cy}=viewport()
  view.scale=scale
  view.x=x+(view.width/2-cx)/scale
  view.y=y+(view.height/2-cy)/scale
  hits=[]
  levelControl()
}
function home(whole=false){
  previousView=null
  framing=whole?'lot':'home'
  const {w,h}=viewport()
  if(s.site){
    const p=s.site[view.floor]
    whole=whole||(s.mode==='lot'&&!s.started)
    const [x,y,dx,dy]=whole || !P.cells(p).length?[p.x,p.y,p.w*p.size,p.h*p.size]:P.bounds(p)
      let scale=Math.min(w/(dx+28),h/(dy+35)),center=y+dy/2
      // On short portrait screens, leave the north expansion badge below the HUD.
      if(!whole && view.floor===1 && view.height>view.width){
        const north=S.availablePlots(s).find(([id])=>id==='annex')?.[1]
        if(north && north[1]+north[3]/2<y){
          const labelY=north[1]+north[3]/2
          scale=Math.min(scale,(h-30)/(y+dy-labelY))
          center=Math.min(center,labelY+(h/2-15)/scale)
        }
      }
      centerMap(x+dx/2,center,scale)
    return
  }
  const north=onFloor(view.floor).filter(r=>r.plan && !r.plan.fixed)
  const high=Math.min(whole || s.built.annex && view.floor===1?-106:4,...north.map(r=>P.bounds(r.plan)[1]-12))
  const low=whole?571:view.floor===1?554:375
  centerMap(200,(high+low)/2,Math.min(w/(whole?790:400),h/(low-high)))
}
function focusMap(floor,x,y){
  framing='custom'
  view.floor=floor
  centerMap(x,y,Math.max(1.3,Math.min(2.4,viewport().w/248)))
}
function inspectRoom(id){
  if(!previousView)previousView={...view}
  const l=S.layout(id,s)
  view.floor=l.floor
  levelControl()
  const bounds=sheet.getBoundingClientRect()
  const side=matchMedia('(orientation:landscape) and (max-height:625px)').matches
  const width=side?bounds.left:view.width,top=side?0:65,bottom=side?view.height:bounds.top
  view.scale=Math.max(.4,Math.min(width/((l.w||124)+32),(bottom-top)/((l.h||110)+15),3.8))
  view.x=l.x+(l.w?l.w/2:61*l.side)+(view.width-width)/(2*view.scale)
  view.y=l.y+(l.h||110)/2+(view.height-bottom-top)/(2*view.scale)
}
function restore(){
  if(!previousView)return
  view=previousView
  previousView=null
  levelControl()
}
function resize(){
  restore()
  const dpr=Math.min(2.5,devicePixelRatio||1)
  view.width=canvas.clientWidth;view.height=canvas.clientHeight
  canvas.width=Math.round(view.width*dpr);canvas.height=Math.round(view.height*dpr)
  ctx.setTransform(dpr,0,0,dpr,0,0)
  touches.clear()
  if(framing!=='custom')home(framing==='lot')
  if(panel==='room')inspectRoom(focusId)
}
function screen(x,y){
  return [view.x+(x-view.width/2)/view.scale,view.y+(y-view.height/2)/view.scale]
}
function select(x,y){
  const [u,v]=screen(x,y)
  const hit=hits.slice().reverse().find(h=>Math.hypot(u-h.x,v-h.y)<Math.max(h.r,18/view.scale))
  if(hit){show(hit.type,hit.id);return}
  if(s.site){
    const p=s.site[view.floor],n=P.keyAt(p,u,v)
    if(M.stairsOf(p).includes(n) && s.built.second)show('floors')
    else if(p.ids[n])show('room',p.ids[n])
    else if(p.tiles[n]){
      const item=P.objectAt(p,n)
      show(item?.kind==='wash'?'laundry':item?.kind==='front'?'jobs':'build')
    }else if(view.floor===1){
      for(const [id,[px,py,w,h]] of S.availablePlots(s)){
        if(u>=px && u<=px+w && v>=py && v<=py+h){show('plot',id);return}
      }
    }
    return
  }
  if(s.built.second && Math.abs(u-200)<22 && v>=304 && v<=356){show('floors');return}
  for(const r of onFloor(view.floor)){
    if(r.plan && r.plan.tiles[P.keyAt(r.plan,u,v)]){show('room',r.id);return}
    if(r.plan && !r.plan.fixed)continue
    const l=S.layout(r.id)
    if((u-l.x)*l.side>=0 && (u-l.x)*l.side<=124 && v>=l.y && v<=l.y+110){show('room',r.id);return}
  }
  if(view.floor!==1)return
  for(const [id,[px,py,w,h]] of Object.entries(S.plots)){
    if(!s.built[id] && u>=px && u<=px+w && v>=py && v<=py+h){show('plot',id);return}
  }
  if(v>=371 && v<486 && u>14 && u<386)show(u<106?'laundry':u>294?'build':'jobs')
  else if (u>140 && u<260 && v>50 && v<320)show('build')
}
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
function shift(x,y,dx,dy,multiplier){
  const [u,v]=screen(x,y)
  framing='custom'
  const {w,h}=viewport()
  view.scale=clamp(view.scale*multiplier,Math.min(w/900,h/780),Math.max(4,Math.min(w/112,h/110)))
  view.x=clamp(u-(x+dx-view.width/2)/view.scale,-184,584)
  view.y=clamp(v-(y+dy-view.height/2)/view.scale,-380,578)
}
function gesture(){
  const [a,b]=touches.values()
  return b?[(a.x+b.x)/2,(a.y+b.y)/2,Math.max(8,Math.hypot(a.x-b.x,a.y-b.y))]:[a.x,a.y,1]
}
let pendingTap=null
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0 || panel)return
  pendingTap=null
  canvas.setPointerCapture(e.pointerId)
  touches.set(e.pointerId,{x:e.clientX,y:e.clientY,u:e.clientX,v:e.clientY,tap:true})
  if(touches.size>1)for(const p of touches.values())p.tap=false
})
canvas.addEventListener('pointermove',e=>{
  const p=touches.get(e.pointerId)
  if(!p)return
  if(p.tap && Math.hypot(e.clientX-p.u,e.clientY-p.v)<7)return
  const [x,y,d]=gesture()
  p.tap=false;p.x=e.clientX;p.y=e.clientY
  const [a,b,r]=gesture()
  shift(x,y,a-x,b-y,r/d)
})
// A fast drag can otherwise consume the next tap as a browser scroll stop.
canvas.addEventListener('touchmove',e=>{
  if(e.cancelable && [...touches.values()].some(p=>!p.tap))e.preventDefault()
},{passive:false})
canvas.addEventListener('pointerup',e=>{
  const p=touches.get(e.pointerId)
  touches.delete(e.pointerId)
  pendingTap=p?.tap?p:null
})
// Mobile browsers retarget a synthetic click if a sheet opens on pointerup.
canvas.addEventListener('click',()=>{
  if(pendingTap && !panel)select(pendingTap.x,pendingTap.y)
  pendingTap=null
})
for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>touches.delete(e.pointerId))
canvas.addEventListener('wheel',e=>{
  if(panel==='studio')return
  e.preventDefault()
  shift(e.clientX,e.clientY,0,0,Math.exp(-e.deltaY*.0015))
},{passive:false})
let previous=performance.now(),acc=0,lastPaint=0
function frame(now){
  const dt=Math.min(.25,(now-previous)/1000)
  previous=now
  if(!paused && !panel && !document.hidden){
    acc+=dt*8*speed
    let changed=false
    while(acc>=1){
      S.step(s)
      acc--
      changed=true
      if(s.now%30===0)save()
      if(s.brief){save();show('report');acc=0;break}
    }
    if(changed)hud()
  }
  if(panel!=='studio' && (now-lastPaint>=30 || touches.size)){
    hits=draw(ctx,s,view,now/1000)
    lastPaint=now
  }
  requestAnimationFrame(frame)
}
window.addEventListener('resize',resize)
window.addEventListener('pagehide',save)
window.addEventListener('blur',()=>{touches.clear();pendingTap=null})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){save();touches.clear();paused=true;hud()}
})
$('#home').innerHTML=icon('home')
hud()
resize()
if(s.brief||s.closed)show('report')
else if(storageWarning)toast(storageWarning)
requestAnimationFrame(frame)
