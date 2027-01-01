// Grid keys leave a border between rows so neighbours never wrap around.
export const cell=(x,y)=>x+32*y
export const col=n=>n&31
export const row=n=>n>>5
export const dirs=[1,32,-1,-32]
export const edge=(a,b)=>Math.min(a,b)+','+Math.max(a,b)
export const inside=(p,n)=>col(n)<p.w && row(n)>=0 && row(n)<p.h
export const point=(p,n)=>[p.x+p.size*(col(n)+.5),p.y+p.size*(row(n)+.5)]
export function keyAt(p,x,y){
  const u=Math.floor((x-p.x)/p.size),v=Math.floor((y-p.y)/p.size)
  return u<0 || u>=p.w || v<0 || v>=p.h?-1:cell(u,v)
}
export const cells=p=>Object.keys(p.tiles).map(Number)
export const goods={
  front:['Reception',2,1,80],wash:['Laundry',2,1,65],food:['Snacks',1,1,45],
  bed:['Double',2,2,52],cot:['Single',1,2,45],wc:['Toilet',1,1,24],shower:['Shower',1,1,30],
  desk:['Desk',2,1,40],chair:['Chair',1,1,24],lamp:['Lamp',1,1,17],plant:['Plant',1,1,12],
  wardrobe:['Wardrobe',1,1,60],mirror:['Mirror',1,1,45],valve:['Stopcock',1,1,30],fan:['Old fan',1,1,40],
  pail:['Tin pail',1,1,15],top:['Toy top',1,1,12],camera:['Camera',1,1,70]
}
// Lures decide where a night resident lives. They never need access of their own.
export const lures=['wardrobe','mirror','valve','fan','pail','top','camera']
export const finishes={wood:['Oak',0],tile:['Tile',1],carpet:['Carpet',2]}
export function bounds(p){
  const ns=cells(p),xs=ns.map(col),ys=ns.map(row)
  const x=Math.min(...xs),y=Math.min(...ys)
  return [p.x+x*p.size,p.y+y*p.size,(Math.max(...xs)-x+1)*p.size,(Math.max(...ys)-y+1)*p.size]
}
export function footprint(i){
  const [,a,b]=goods[i.kind],w=i.rot%2?b:a,h=i.rot%2?a:b
  return Array.from({length:w*h},(_,k)=>i.n+cell(k%w,Math.floor(k/w)))
}
export function objectAt(p,n){
  return p.items.find(i=>footprint(i).includes(n))
}
export function blank(){
  return {x:2,y:-367,size:22,w:18,h:11,tiles:{},items:[],edges:{},entry:null}
}
export function furnish(p,x,y,fit='standard',flip=false){
  const w=p.fixed?6:5
  const at=(u,v)=>cell(x+(flip?w-1-u:u),y+v)
  for(let i=0;i<w;i++)for(let j=0;j<5;j++)p.tiles[at(i,j)]=i<2 && j>=3?'tile':'wood'
  p.entry=p.fixed?[at(w-1,3),flip?-1:1]:[at(3,4),32]
  for(const [kind,u,v] of [['bed',0,0],['wc',0,4],['shower',1,4],['lamp',2,0],
    ...(fit==='family'?[['cot',4,0]]:fit==='suite'?[['desk',4,0],['chair',4,1]]:[])]){
    const n=at(u,v)-(flip?goods[kind][1]-1:0)
    p.items.push({kind,n,rot:0})
  }
  for(const u of [0,1])p.edges[edge(at(u,2),at(u,3))]='wall'
  p.edges[edge(at(1,3),at(2,3))]='door'
  p.edges[edge(at(1,4),at(2,4))]='wall'
  return p
}
export function stock(l,fit){
  const p={...blank(),x:l.x+(l.side===1?2:-122),y:l.y+5,w:6,h:5,size:20,fixed:true}
  return furnish(p,0,0,fit,l.side===-1)
}
export function reserved(s,floor,id){
  const set=new Set()
  for(const r of s.rooms){
    if(r.id===id || !r.plan || r.plan.fixed || (Math.floor(r.id/100)||1)!==floor)continue
    for(const n of [...cells(r.plan),...r.plan.approach])set.add(n)
  }
  return set
}
function search(start,allow){
  const prev=new Map([[start,null]]),q=[start]
  for(const n of q)for(const d of dirs){
    const b=n+d
    if(!prev.has(b) && allow(b,n)){prev.set(b,n);q.push(b)}
  }
  return prev
}
function trace(prev,n){
  const path=[]
  while(n!==null){path.push(n);n=prev.get(n)}
  return path
}
export function value(p){
  return Object.values(p.tiles).reduce((a,k)=>a+5+finishes[k][1],0)+
    p.items.reduce((a,i)=>a+goods[i.kind][3],0)+Object.values(p.edges).reduce((a,k)=>a+(k==='door'?8:3),0)+(p.entry?12:0)
}
export function grade(p){
  const has=k=>p.items.some(i=>i.kind===k)
  const fit=has('cot')?'family':has('desk') && has('chair') && has('lamp') && cells(p).length>=24?'suite':'standard'
  return {fit,bonus:(has('plant')?3:0)+(Object.values(p.tiles).filter(k=>k==='carpet').length>=6?5:0)}
}
export function inspect(p,reserved){
  const ns=cells(p)
  if(ns.some(n=>!inside(p,n) || reserved.has(n)))return {error:'Keep the shared path and other rooms clear.'}
  if(ns.length<12)return {error:'Draw at least 12 floor tiles.'}
  if(!p.entry)return {error:'Add a door on the outside wall.'}
  const [start,d]=p.entry,exit=start+d
  if(!p.tiles[start] || p.tiles[exit])return {error:'Move the entrance to an outside wall.'}
  let approach=[]
  if(!p.fixed){
    const free=n=>inside(p,n) && !p.tiles[n] && !reserved.has(n)
    if(row(exit)!==p.h){
      if(!free(exit))return {error:'Face the door toward open land or the front walk.'}
      const outside=search(exit,free)
      const bottom=[...outside.keys()].find(n=>row(n)===p.h-1)
      if(bottom===undefined)return {error:'Leave a path from the door to the front walk.'}
      approach=trace(outside,bottom)
    }
  }
  const occupied=new Set()
  for(const i of p.items){
    const area=footprint(i)
    for(const n of area){
      if(!p.tiles[n] || occupied.has(n))return {error:'Keep furniture inside without overlaps.'}
      if(dirs.some(d=>area.includes(n+d) && p.edges[edge(n,n+d)]))return {error:'Move the wall out of the furniture.'}
      occupied.add(n)
    }
  }
  if(occupied.has(start))return {error:'Clear the inside of the front door.',blocked:[start]}
  for(const [k,type] of Object.entries(p.edges)){
    const [a,b]=k.split(',').map(Number)
    if(type==='door' && (occupied.has(a)||occupied.has(b)))return {error:'Leave both sides of each door clear.',blocked:[a,b].filter(n=>occupied.has(n))}
  }
  const open=(a,b)=>p.edges[edge(a,b)]!=='wall'
  const reach=search(start,(n,a)=>p.tiles[n] && !occupied.has(n) && open(a,n))
  const access=i=>footprint(i).flatMap(n=>dirs.filter(d=>reach.has(n+d) && open(n,n+d)).map(d=>n+d))
  if(reach.size+occupied.size!==ns.length)return {error:'Open a path to the red tiles.',blocked:ns.filter(n=>!occupied.has(n) && !reach.has(n))}
  const missing=['bed','wc','shower'].filter(k=>!p.items.some(i=>i.kind===k))
  if(missing.length)return {error:'Add '+missing.map(k=>goods[k][0].toLowerCase()).join(', ')+'.'}
  for(const i of p.items){
    if(!access(i).length && !['lamp','plant',...lures].includes(i.kind))return {error:'Leave space to reach the '+goods[i.kind][0].toLowerCase()+'.',blocked:footprint(i)}
  }
  const target=access(p.items.find(i=>i.kind==='bed')).find(n=>n!==start)??start
  return {approach,walk:trace(reach,target).reverse(),...grade(p)}
}
export function geometry(l,p){
  const [x,y,w,h]=bounds(p)
  const [start]=p.entry
  const path=[...p.approach,...p.walk].map(n=>point(p,n))
  const bed=path.pop(),inside=path.pop()||point(p,start)
  const hall=p.site?point(p,start+p.entry[1]):p.fixed?l.hall:[point(p,p.approach[0]??start)[0],-114]
  return {...l,x,y,w,h,plan:p,side:p.fixed?l.side:1,wing:p.fixed?l.wing:false,
    hall,bed,inside,path,door:point(p,start),at:(u,v)=>[x+w*u/123,y+h*v/110]}
}
export function pillow(p,i,count){
  const cot=i===2 && p.items.find(t=>t.kind==='cot')
  const item=cot || p.items.find(t=>t.kind==='bed')
  const area=footprint(item),[a,b]=point(p,item.n),[u,v]=point(p,area.at(-1))
  const off=cot || count===1?0:count===3 && !p.items.some(t=>t.kind==='cot')?(i-1)*.6:i-.5
  const angle=item.rot*Math.PI/2
  return [(a+u)/2+p.size*(off*Math.cos(angle)+.59*Math.sin(angle)),(b+v)/2+p.size*(off*Math.sin(angle)-.59*Math.cos(angle)),angle]
}
