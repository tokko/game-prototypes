import * as P from './plan.js'
const {cell,col,row,point,keyAt,dirs,edge,footprint,cells}=P
const defaultEntry=cell(15,38)
export const defaultStair=cell(15,32)
export const entrances=p=>p.entrances??(p.floor===1?[{n:defaultEntry,d:32,was:'wall'}]:[])
export const stairsOf=p=>p.stairs??(p.floor>1?[defaultStair]:[])
export function restoreAccess(s){
  if(!s.site)return
  for(const p of Object.values(s.site)){
    if(!p.entrances && p.floor===1)p.edges[edge(defaultEntry,defaultEntry+32)]='door'
    p.entrances??=entrances(p)
    p.stairs??=s.built.second?[defaultStair]:[]
    p.paths??=p.entrances.map(({n,d})=>approach(p,n,d))
  }
}
export const stairPrice=90
export const entryPrice=25
export const stations={front:'Reception',wash:'Laundry',food:'Snacks'}
export const floorOf=id=>Math.floor(id/100)||1
const zone=(p,n)=>p.zones[n]
const passage=(p,n)=>['hall','lobby'].includes(zone(p,n))
const open=(p,a,b)=>p.edges[edge(a,b)]!=='wall'
const around=(p,n)=>dirs.filter(d=>open(p,n,n+d)).map(d=>n+d)
// Walk outside the footprint, with one tile of clearance around the plot.
// The last point is on the street. Empty spaces behind walls aren't exits.
function approach(p,n,d){
  const stride=p.w+2,index=(x,y)=>(y+1)*stride+x+1
  const x=col(n)+(Math.abs(d)===1?d:0),y=row(n)+(Math.abs(d)===32?d/32:0)
  const start=index(x,y),q=[start],prev=new Map([[start,null]])
  if(P.inside(p,n+d) && p.tiles[n+d])return null
  for(const k of q){
    const u=k%stride-1,v=Math.floor(k/stride)-1
    if(v===p.h){
      const path=[[p.x+(u+.5)*p.size,548]]
      for(let t=k;t!==null;t=prev.get(t)){
        path.push([p.x+(t%stride-.5)*p.size,p.y+(Math.floor(t/stride)-.5)*p.size])
      }
      return path.reverse()
    }
    for(const [a,b] of [[u,v+1],[u-1,v],[u+1,v],[u,v-1]]){
      if(a< -1 || a>p.w || b< -1 || b>p.h || prev.has(index(a,b)))continue
      if(a>=0 && a<p.w && b>=0 && b<p.h && p.tiles[cell(a,b)])continue
      if(u>=0 && u<p.w && !open(p,cell(u,v),cell(a,b)))continue
      prev.set(index(a,b),k);q.push(index(a,b))
    }
  }
  return null
}
export function removeAccess(p,n){
  const e=entrances(p).find(t=>t.n===n)
  if(e){
    const k=edge(n,n+e.d)
    if(e.was)p.edges[k]=e.was
    else delete p.edges[k]
    p.entrances=entrances(p).filter(t=>t!==e)
  }
  p.stairs=stairsOf(p).filter(t=>t!==n)
}
export function placeAccess(p,kind,from,to,dir=32){
  if(kind==='entry' && p.floor!==1)return 'Street entrances belong on the ground floor.'
  if(!passage(p,to) || P.objectAt(p,to))return 'Choose a clear lobby or corridor tile.'
  const moving=kind==='entry'?entrances(p).some(e=>e.n===from):stairsOf(p).includes(from)
  if(moving && from===to)return ''
  if(moving)removeAccess(p,from)
  if(entrances(p).some(e=>e.n===to)||stairsOf(p).includes(to))return 'This tile already has an entrance or stairs.'
  if(kind==='flight'){
    p.stairs=[...stairsOf(p),to]
    return ''
  }
  const d=[dir,...dirs].find(t=>approach(p,to,t))
  if(!d)return 'Choose an outside edge with a clear path to the street.'
  const k=edge(to,to+d)
  p.entrances=[...entrances(p),{n:to,d,was:p.edges[k]||null}]
  p.edges[k]='door'
  return ''
}
export function paint(p,n,k){
  p.zones[n]=k
  p.tiles[n]??=k==='room'?'wood':'tile'
}
export function blankLot(){
  const p={x:-141,y:-372,w:31,h:39,size:22,tiles:{},zones:{},edges:{},items:[],ids:{},floor:1}
  // The only supplied construction is a public approach from the street.
  for(let y=36;y<=38;y++)paint(p,cell(15,y),'hall')
  p.entrances=[{n:defaultEntry,d:32,was:null}]
  return p
}
// Place a small editable shell on a vacant area. Connect its door to the
// street via free space or existing public paths, never via another guest room.
export function stamp(p,kind,anchor){
  if(p.floor!==1 || !['reception','room'].includes(kind))return null
  const a=structuredClone(p),w=4,h=kind==='reception'?4:5
  const at=(x,y)=>cell(col(anchor)+x,row(anchor)+y)
  if(col(anchor)+w>p.w || row(anchor)+h>=p.h)return null
  const ns=new Set()
  for(let x=0;x<w;x++)for(let y=0;y<h;y++){
    const n=at(x,y)
    if(a.tiles[n])return null
    ns.add(n);paint(a,n,kind==='reception'?'lobby':'room')
  }
  for(const n of ns)for(const d of dirs)if(!ns.has(n+d))a.edges[edge(n,n+d)]='wall'
  const door=at(2,h-1),entry=door+32
  a.edges[edge(door,entry)]='door'
  if(kind==='reception'){
    if(a.items.some(i=>i.kind==='front'))return null
    a.items.push({kind:'front',n:at(1,1),rot:0})
  }else{
    for(const [k,x,y] of [['bed',0,0],['wc',0,4],['shower',1,4]])a.items.push({kind:k,n:at(x,y),rot:0})
    a.tiles[at(0,4)]=a.tiles[at(1,4)]='tile'
  }
  const obstruction=new Set(a.items.flatMap(footprint))
  const allowed=n=>insideLot(a,n)&&!ns.has(n)&&!obstruction.has(n)&&(!a.tiles[n]||passage(a,n))
  if(!allowed(entry))return null
  const reach=flood(a,entry,allowed)
  const gate=[...reach.keys()].find(n=>entrances(a).some(e=>e.n===n))
  if(gate===undefined)return null
  for(let n=gate;n!==null;n=reach.get(n))if(!a.tiles[n])paint(a,n,'hall')
  return a
}
const insideLot=(p,n)=>P.inside(p,n)
export function seed(f,rooms,layout,dy=0){
  const p={x:-141,y:-372,w:31,h:39,size:22,tiles:{},zones:{},edges:{},items:[],ids:{},floor:f}
  function fill(x,y,w,h,type){
    for(let i=x;i<x+w;i++)for(let j=y;j<y+h;j++)paint(p,cell(i,j),type)
  }
  fill(7,18+dy,17,16,'hall')
  if(f===1){
    fill(14,21,3,10,'pool')
    fill(7,34,17,5,'lobby')
    for(const [kind,x,y] of [['front',14,36],['wash',8,35],['food',22,35],['chair',12,36],['plant',13,37],['chair',19,37],['plant',21,37]]){
      p.items.push({kind,n:cell(x,y),rot:0})
    }
    for(let i=7;i<=23;i++){
      p.edges[edge(cell(i,33),cell(i,34))]=[13,17].includes(i)?'door':'wall'
      p.edges[edge(cell(i,38),cell(i,39))]=i===15?'door':'wall'
    }
    for(let j=34;j<=38;j++)for(const [x,d] of [[7,-1],[23,1]])p.edges[edge(cell(x,j),cell(x,j)+d)]='wall'
    for(const x of [10,20])for(let j=34;j<=38;j++)p.edges[edge(cell(x,j),cell(x+1,j))]=j===36?'door':'wall'
  }
  for(const r of rooms){
    if(floorOf(r.id)!==f)continue
    const l=layout(r.id),a=r.plan||P.stock(l,r.fit)
    const custom=!a.fixed
    const x=custom?6:l.wing?(l.side===1?0:25):l.side===1?7:18
    const y=custom?0:18+(l.y-24)/22+dy
    const offset=cell(x,y)
    if(custom){
      fill(6,11,18,1,'hall');fill(13,12,1,7,'hall')
      for(const n of a.approach)paint(p,n+offset,'hall')
    }else if(l.wing){
      fill(l.side===1?6:24,23,1,11,'hall')
    }else if(f===1 && y===13)fill(13,13,5,5,'hall')
    for(const n of cells(a)){
      const k=n+offset
      paint(p,k,'room');p.tiles[k]=a.tiles[n];p.ids[k]=r.id
      for(const d of dirs)if(!a.tiles[n+d])p.edges[edge(k,k+d)]='wall'
    }
    for(const [key,v] of Object.entries(a.edges)){
      const [a,b]=key.split(',').map(Number)
      p.edges[edge(a+offset,b+offset)]=v
    }
    const [n,d]=a.entry
    p.edges[edge(n+offset,n+offset+d)]='door'
    for(const item of a.items)p.items.push({...item,n:item.n+offset})
    if(!r.plan && r.fit==='standard')p.items.push({kind:'chair',n:offset+cell(l.side===1?4:1,1),rot:l.side===1?1:3})
  }
  return p
}
// Fit the starter rooms around existing shafts. Extend the new corridor to
// any remote landings, leaving all completed floors untouched.
export function upstairs(s,f,rooms,layout){
  const ground=s.site[1],shafts=[...stairsOf(ground)]
  if(!shafts.length){
    const distance=n=>Math.abs(col(n)-col(defaultStair))+Math.abs(row(n)-row(defaultStair))
    const options=ground.public.filter(n=>!entrances(ground).some(e=>e.n===n))
    if(!options.length)return null
    shafts.push(options.sort((a,b)=>distance(a)-distance(b))[0])
  }
  for(let i=0;i<=18;i++)for(const dy of i>0 && i<=5?[-i,i]:[-i]){
    const p=seed(f,rooms,layout,dy)
    if(shafts.some(n=>p.tiles[n]&&!passage(p,n)))continue
    p.stairs=shafts
    for(const n of shafts){
      if(passage(p,n))continue
      const path=flood(p,n,k=>P.inside(p,k)&&(!p.tiles[k]||passage(p,k)))
      const end=[...path.keys()].find(k=>passage(p,k))
      if(end===undefined)break
      for(let t=end;t!==null;t=path.get(t))paint(p,t,'hall')
    }
    if(shafts.every(n=>passage(p,n)))return p
  }
  return null
}
export function value(p){
  const edges={...p.edges}
  for(const e of entrances(p)){
    const k=edge(e.n,e.n+e.d)
    if(e.was)edges[k]=e.was
    else delete edges[k]
  }
  return Math.max(0,entrances(p).length-1)*entryPrice+Math.max(0,stairsOf(p).length-1)*stairPrice+
    cells(p).reduce((sum,n)=>sum+({hall:2,lobby:3,room:4,pool:10}[zone(p,n)]||2)+P.finishes[p.tiles[n]][1],0)+
    Object.values(edges).reduce((sum,v)=>sum+(v==='door'?9:2),0)+
    p.items.reduce((sum,i)=>sum+P.goods[i.kind][3],0)
}
export function flood(p,start,allowed){
  const visited=new Map([[start,null]]),q=[start]
  for(const n of q)for(const d of dirs){
    const t=n+d
    if(!visited.has(t) && open(p,n,t) && allowed(t,n)){visited.set(t,n);q.push(t)}
  }
  return visited
}
export function enclosure(p,start){
  const bare=!p.tiles[start]
  const ns=[...flood(p,start,(n,a)=>P.inside(p,n) && !p.edges[edge(n,a)] && (bare || !!p.tiles[n])).keys()]
  if(bare && ns.some(n=>dirs.some(d=>!P.inside(p,n+d) && !p.edges[edge(n,n+d)])))return [start]
  return ns
}
function roomPlan(p,ns,entrance){
  const set=new Set(ns)
  const edges={}
  for(const n of ns)for(const d of [1,32])if(set.has(n+d)){
    const k=edge(n,n+d)
    if(p.edges[k])edges[k]=p.edges[k]
  }
  const {x,y,w,h,size}=p
  return {x,y,w,h,size,fixed:true,site:true,tiles:Object.fromEntries(ns.map(n=>[n,p.tiles[n]])),
    edges,items:p.items.filter(i=>set.has(i.n)),entry:entrance}
}
// Find the public network first. A room can only open onto reachable public floor.
export function analyse(p,multiple,{optional=false,planning=false}={}){
  const openingIssues=[]
  const occupied=new Set(),stops={},rooms=[],issues=[]
  const fail=(error,blocked=[])=>({error,blocked,rooms,issues,openingIssues})
  for(const i of p.items){
    const area=footprint(i)
    for(const n of area){
      if(!p.tiles[n] || occupied.has(n) || zone(p,n)==='pool' || zone(p,n)!==zone(p,i.n))return fail('Keep furniture inside one zone.',area)
      if(dirs.some(d=>area.includes(n+d) && p.edges[edge(n,n+d)]))return fail('A wall cuts through furniture.',area)
      occupied.add(n)
    }
  }
  const entries=entrances(p),stairs=stairsOf(p)
  const start=p.floor===1?entries[0]?.n:stairs[0]
  const publicTile=n=>passage(p,n) && !occupied.has(n)
  if(p.floor===1 && !entries.length)return fail('Keep at least one street entrance.')
  if(multiple && !stairs.length)return fail('Keep at least one staircase between floors.')
  if(!publicTile(start))return fail(p.floor===1?'Keep the street entrance clear.':'Keep the stair landing clear.',[start])
  const network=flood(p,start,publicTile)
  const paths=[]
  for(const {n,d} of entries){
    if(!network.has(n))return fail('Connect all entrances to the lobby.',[n])
    const path=approach(p,n,d)
    if(!path || !open(p,n,n+d))return fail('Keep the path from this entrance to the street clear.',[n])
    paths.push(path)
  }
  for(const n of stairs)if(!network.has(n))return fail('Connect the stairs to the public walkway.',[n])
  if(p.floor===1){
    for(const [k,name] of Object.entries(stations)){
      const item=p.items.find(i=>i.kind===k)
      if(!item){
        if(!optional)return fail('Place '+name+' under Services.')
        if(k==='front')openingIssues.push('Place Reception under Services in a separate lobby.')
        continue
      }
      if(!passage(p,item.n))return fail(name+' needs public floor.',[item.n])
      const options=footprint(item).flatMap(n=>around(p,n).filter(t=>network.has(t)))
      if(!options.length){
        if(optional && planning){
          if(k==='front')openingIssues.push('Open a public path to Reception.')
          continue
        }
        return fail('Open a path to '+name+'.',[item.n])
      }
      if(optional && k==='front'){
        const component=enclosure(p,item.n)
        const enclosed=zone(p,item.n)==='lobby' && component.length>=4 && component.every(n=>zone(p,n)==='lobby' &&
          dirs.every(d=>component.includes(n+d)||!!p.edges[edge(n,n+d)]))
        if(!enclosed)openingIssues.push('Enclose Reception in a separate lobby with a door.')
        if(enclosed && !component.some(n=>dirs.some(d=>p.edges[edge(n,n+d)]==='door'&&
          (!component.includes(n+d)&&network.has(n+d) || entries.some(e=>e.n===n && e.d===d)))))
          openingIssues.push('Add a reachable reception door.')
      }
      stops[k]=options[0]
      if(k==='front')stops.queue=options.find(t=>t!==stops.front)??stops.front
    }
    const water=cells(p).filter(n=>zone(p,n)==='pool')
    stops.pool=water.flatMap(n=>around(p,n)).find(n=>network.has(n))??null
    if(water.length && stops.pool===null && !planning)return fail('Connect the pool to a corridor.',water)
  }
  const seen=new Set()
  for(const first of cells(p)){
    if(seen.has(first) || zone(p,first)!=='room')continue
    const ns=[...flood(p,first,n=>zone(p,n)==='room').keys()]
    const entries=[]
    let gap
    for(const n of ns){
      seen.add(n)
      for(const d of dirs){
        const b=n+d
        if(zone(p,b)==='room')continue
        const v=p.edges[edge(n,b)]
        if(!v)gap=n
        if(v==='door' && network.has(b) && !occupied.has(n))entries.push([n,d])
      }
    }
    const plan=roomPlan(p,ns,entries[0])
    const check=gap!==undefined?{error:'Enclose the guest room with walls.',blocked:[gap]}:
      !entries.length?{error:'Add a door to a connected corridor.'}:P.inspect(plan,new Set())
    if(check.error){issues.push({...check,ns});continue}
    const counts=new Map()
    for(const n of ns)if(p.ids[n])counts.set(p.ids[n],(counts.get(p.ids[n])||0)+1)
    const matching=[...counts.keys()].sort((a,b)=>counts.get(b)-counts.get(a))
    rooms.push({ns,matching,plan:{...plan,approach:[],walk:check.walk,bonus:check.bonus},fit:check.fit})
  }
  if(optional && !planning && openingIssues.length)return fail(openingIssues[0])
  return {rooms,issues,stops,network,occupied,openingIssues,paths}
}
export function blockedLanding(s,p,n){
  return Object.values(s.site||{}).find(other=>other.floor!==p.floor &&
    (!other.public.includes(n)||entrances(other).some(e=>e.n===n)))
}
export function compile(s,p,multiple){
  const result=analyse(p,multiple,{optional:s.mode==='lot',planning:s.mode==='lot'&&!s.started})
  if(result.error)return result
  for(const n of stairsOf(p)){
    const other=blockedLanding(s,p,n)
    if(other)return {...result,error:'Stairs need clear public floor on '+other.floor+'F.',blocked:[n]}
  }
  const old=s.rooms.filter(r=>floorOf(r.id)===p.floor)
  const ids=new Set(old.map(r=>r.id))
  const used=new Set()
  const byGuest=id=>old.find(q=>q.id===id)?.guest?1:0
  let next=p.floor===1?13:p.floor*100+5
  for(const a of result.rooms){
    const keep=a.matching.filter(k=>ids.has(k) && !used.has(k)).sort((a,b)=>byGuest(b)-byGuest(a))[0]
    while(ids.has(next) || used.has(next))next++
    a.id=keep||next++
    used.add(a.id)
  }
  const moves=old.filter(r=>r.guest && !used.has(r.id))
  const free=result.rooms.filter(a=>!old.some(r=>r.id===a.id && (r.guest||r.dirty||r.broken)))
  if(moves.length>free.length)return {...result,error:'Keep enough ready rooms for current guests.'}
  result.moves=moves.map((r,i)=>[r.guest,free[i].id])
  result.removed=old.filter(r=>!used.has(r.id)).length
  return result
}
export function commit(p,result){
  p.entrances=entrances(p)
  p.stairs=stairsOf(p)
  p.paths=result.paths
  p.ids={}
  for(const r of result.rooms)for(const n of r.ns)p.ids[n]=r.id
  p.stops=result.stops
  p.blocked=[...result.occupied]
  p.public=[...result.network.keys()]
}
export function canStand(s,a){
  const p=s.site[a.floor],n=keyAt(p,a.x,a.y)
  return p.public?.includes(n) || (p.ids[n] && !p.blocked.includes(n))
}
export function roomNode(s,id){
  const r=s.rooms.find(r=>r.id===id)
  return [floorOf(id),r.plan.walk.at(-1)]
}
export function fixtureNode(s,id,kind){
  const r=s.rooms.find(q=>q.id===id),f=floorOf(id)
  const item=r.plan.items.find(i=>i.kind===kind)
  if(!item)return roomNode(s,id)
  const p=s.site[f]
  const n=footprint(item).flatMap(n=>around(p,n)).find(n=>p.ids[n]===id && !p.blocked.includes(n))
  return n===undefined?roomNode(s,id):[f,n]
}
// Estimate exactly the walking ticks along the current legal route, including stairs.
export function travelMinutes(s,from,...targets){
  const [x,y]=location(s,from),a={x,y,floor:from[0],route:[]}
  go(s,a,...targets)
  let px=x,py=y,time=0
  for(const [u,v,f] of a.route){
    time+=Math.max(1,Math.ceil(Math.hypot(u-px,v-py)/(10.8*(f?.6:1))))
    px=u;py=v
  }
  return time
}
export const hasStop=(s,k)=>s.site?.[1]?.stops?.[k]!=null
export function stop(s,k){
  const stops=s.site[1].stops
  // Offsite linen exchange and public upkeep happen at Reception, not a
  // phantom wash or food fixture. This is also a valid anchor before opening.
  return [1,stops[k]??stops.front??entrances(s.site[1])[0].n]
}
export function location(s,[f,n]){return point(s.site[f],n)}
// A floor occupies less than 2048 cell keys. A flight is one extra edge
// between matching landings. Only the two endpoint rooms are traversable.
function segment(s,f,a,floor,b){
  const origin=f*2048+a,goal=floor*2048+b
  if(origin===goal)return []
  const prev=new Map([[origin,null]]),q=[origin]
  const source=s.site[f].ids[a],target=s.site[floor].ids[b]
  const visit=(v,k)=>{if(!prev.has(v)){prev.set(v,k);q.push(v)}}
  for(const k of q){
    const level=k>>11,n=k%2048,p=s.site[level]
    for(const d of dirs){
      const t=n+d,id=p.ids[t]
      if(!passage(p,t) && !(id && (id===source || id===target)))continue
      if(!p.blocked.includes(t) && open(p,n,t))visit(k+d,k)
    }
    if(stairsOf(p).includes(n)){
      for(const df of [1,-1]){
        const next=s.site[level+df]
        if(next && stairsOf(next).includes(n))visit(k+df*2048,k)
      }
    }
    if(prev.has(goal))break
  }
  if(!prev.has(goal))throw Error('Missing floor route '+f+'/'+a+' to '+floor+'/'+b)
  const path=[]
  for(let k=goal;k!==origin;k=prev.get(k)){
    const level=k>>11,step=point(s.site[level],k%2048)
    if((prev.get(k)>>11)!==level)step.push(level)
    path.push(step)
  }
  return path.reverse()
}
function outdoor(p,i){
  const {n,d}=entrances(p)[i]
  return p.paths?.[i]??approach(p,n,d)
}
export const outside=(s,a)=>a.floor===1 && !s.site[1].tiles[keyAt(s.site[1],a.x,a.y)]
function nearestWalk(p,actor){
  let nearest=Infinity,index=0,start=0
  entrances(p).forEach((_,i)=>outdoor(p,i).forEach(([x,y],j)=>{
    const dist=Math.hypot(x-actor.x,y-actor.y)
    if(dist<nearest){nearest=dist;index=i;start=j}
  }))
  return {index,start}
}
export function arrive(s,g){
  const p=s.site[1],i=(s.count-1)%entrances(p).length
  const path=outdoor(p,i),n=entrances(p)[i].n
  ;[g.x,g.y]=path.at(-1)
  g.route=[...path.slice(0,-1).reverse(),point(p,n),...segment(s,1,n,...stop(s,'queue'))]
}
export function go(s,actor,...targets){
  let f=actor.floor,p=s.site[f],a=keyAt(p,actor.x,actor.y)
  const route=[]
  if(outside(s,actor)){
    // Arrivals from different parts of the street use their closest approach.
    const {index,start}=nearestWalk(p,actor)
    a=entrances(p)[index].n
    route.push(...outdoor(p,index).slice(0,start+1).reverse(),point(p,a))
  }else if(actor.x!==point(p,a)[0] || actor.y!==point(p,a)[1])route.push(point(p,a))
  for(const [floor,b] of targets){
    route.push(...segment(s,f,a,floor,b))
    a=b;f=floor
  }
  actor.route=route
}
export function exit(s,a){
  const p=s.site[1]
  if(outside(s,a)){
    const {index,start}=nearestWalk(p,a)
    a.route=outdoor(p,index).slice(start)
    return
  }
  let best
  entrances(p).forEach(({n},i)=>{
    const temp={x:a.x,y:a.y,floor:a.floor}
    go(s,temp,[1,n])
    const path=temp.route.concat(outdoor(p,i))
    if(!best || path.length<best.length)best=path
  })
  a.route=best
}
