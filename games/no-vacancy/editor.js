import * as S from './sim.js'
import * as P from './plan.js'
import * as M from './site.js'
import {drawMap,itemURL,accessSigns} from './art.js'
import * as N from './night.js'

const glyphs={
  entry:['Entrance','<path d="M10 4h9v16h-9M3 12h11m-4-4 4 4-4 4"/>'],
  flight:['Stairs · all floors','<path d="M3 19h5v-5h5V9h5V4h3"/>'],
  floor:['Floor','▦'],wall:['Wall','▥'],door:['Door','◧'],erase:['Remove','◇'],level:['Bulldoze','▧'],
  room:['Room','▣'],hall:['Corridor','⇔'],lobby:['Lobby','✦'],pool:['Pool','≋'],unset:['Unzone','⊟'],
  turn:['Turn','↻'],wood:['Oak','▤'],tile:['Tile','▦'],carpet:['Carpet','❖']
}
glyphs.reception=['Reception','▣']
glyphs.guestroom=['Guest room','▤']
const help={
  entry:'Drag an entrance to move it. Tap an outside edge of a lobby or corridor to add one ($'+M.entryPrice+').',
  flight:'Tap a dot to add stairs. Drag stairs to move all landings. First free, then $'+M.stairPrice+'.',
  reception:'Tap an empty cell for the top-left of a 4×4 reception. The entrance path is included.',
  guestroom:'Tap an empty cell for the top-left of a 4×5 guest room. The entrance path is included.',
  floor:'Drag to lay a floor. Draw walls and assign zones next.',
  wall:'Drag along the grid to draw walls. Pinch to zoom in.',
  door:'Tap a wall to add a door. Tap a door to close it up.',
  erase:'Tap furniture, stairs or entrances to remove them. Drag along a wall to tear it down.',
  level:'Drag to clear everything under the brush, including floors.',
  pan:'Drag to pan. Use two fingers to move or zoom with any tool.',
  room:'Tap an enclosure or paint a rectangle. Include the bathroom.',
  hall:'Paint a corridor connecting doors to the lobby or stairs.',
  lobby:'Paint public lobby space. Keep the street entrance clear.',
  pool:'Paint pool water beside a public walkway.',
  unset:'Remove a zone while keeping its floor and walls.',
  wood:'Drag across floors to lay oak boards.',
  tile:'Drag to lay tile at $1 per square.',
  carpet:'Six carpet squares add $5 per night. Drag to paint.'
}
for(const r of Object.values(N.residents))if(r.item)help[r.item]=P.goods[r.item][0]+' $'+P.goods[r.item][3]+' · '+r.name+' will live here. Drag to move.'
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
const ink={room:'#0788796b',hall:'#ffbc2e85',lobby:'#9b62cf70',pool:'#008fb965'}
const {cell,col,row,point,keyAt,edge,footprint}=P

export function openStudio(s,id,view,done){
  const floor=view.floor,base=S.floorPlan(s,floor)
  let p=structuredClone(base),tab='Build',tool='wall',rotation=0
  let zoom=view.scale,cx=view.x,cy=view.y,drag=null,ghost=null,note='',confirm='',check
  const undo=[],redo=[],fingers=new Map()
  if(s.mode==='lot'&&!s.started&&floor===1){tab='Starters';tool=p.items.some(i=>i.kind==='front')?'guestroom':'reception'}
  const tabs={Build:['wall','door','floor','erase','level',...(floor===1?['entry']:[]),'flight'],
    Zones:['room','hall','lobby',...(floor===1?['pool']:[]),'unset'],
    Items:['bed','cot','wc','shower','desk','chair','lamp','plant','turn','erase'],
    ...(floor===1?{Services:['front','wash','food','turn','erase'],...(s.mode==='lot'?{Starters:['reception','guestroom']}: {})}:{}),Finish:['wood','tile','carpet']}
  const lures=(s.night?.ghosts||[]).map(g=>N.residents[g.id].item).filter(Boolean)
  if(lures.length)tabs.Lures=[...lures,'erase']
  const root=document.createElement('section')
  root.id='studio'
  root.setAttribute('aria-label','Motel construction')
  root.innerHTML='<div class="studioHead"><button data-do="cancel" aria-label="Close construction">×</button><div>'+
    'Build · '+floor+'F<small>'+S.money(s.cash)+' available</small></div>'+
    '<button data-do="shop">Upgrades</button><button data-do="undo" aria-label="Undo">↶</button><button data-do="redo" aria-label="Redo">↷</button></div>'+
    '<div class="drawing"><div class="lens">'+
    '<button data-do="minus" aria-label="Zoom out">−</button><button data-do="fit">Fit</button><button data-do="plus" aria-label="Zoom in">+</button><button data-do="pan">Pan</button></div></div>'+
    '<div class="studioTray"><div class="tip"></div><div class="toolTabs"></div><div class="tools"></div>'+
    '<div class="estimate"><div></div><button class="gold" data-do="buy"></button></div></div>'
  document.querySelector('main').append(root)
  const get=q=>root.querySelector(q),button=k=>get('[data-do="'+k+'"]')
  const board=document.querySelector('#field canvas'),c=board.getContext('2d')
  const width=()=>board.clientWidth,height=()=>board.clientHeight
  const coords=({x,y})=>[(x-width()/2)/zoom+cx,(y-height()/2)/zoom+cy]
  function frame(all=false){
    const box=get('.drawing').getBoundingClientRect()
    const ns=id && !all?Object.keys(p.ids).filter(k=>p.ids[k]===id):null
    const [x,y,w,h]=all?[p.x,p.y,p.w*p.size,p.h*p.size]:P.bounds(ns?.length?{...p,tiles:Object.fromEntries(ns.map(n=>[n,1]))}:p)
    zoom=Math.min(3.2,(box.width-10)/(w+30),(box.height-60)/(h+25))
    cx=x+w/2+(width()/2-box.left-box.width/2)/zoom
    cy=y+h/2+(height()/2-box.top-box.height/2-24)/zoom
  }
  function paint(){
    const a=ghost||p
    c.save()
    c.fillStyle='#edb681';c.fillRect(0,0,width(),height())
    c.translate(width()/2,height()/2);c.scale(zoom,zoom);c.translate(-cx,-cy)
    c.lineJoin=c.lineCap='round'
    const ids={}
    for(const r of check.rooms)for(const n of r.ns)ids[n]=r.id
    drawMap(c,{...a,ids:check.error?a.ids:ids,paths:check.paths||[]},s)
    const {size,x,y,w,h}=a
    c.fillStyle='#264b5314';c.fillRect(x,y,w*size,h*size)
    const indoor=new Path2D(),outdoor=new Path2D()
    // Stroke each shared edge once. Real walls and doorways replace grid lines.
    function gridLine(n,t,u,v,dx,dy){
      if(a.edges[edge(n,t)])return
      const path=a.tiles[n]||a.tiles[t]?indoor:outdoor
      path.moveTo(u,v);path.lineTo(u+dx,v+dy)
    }
    const marked=new Set(check.blocked||[])
    for(const issue of check.issues)for(const n of issue.blocked||issue.ns)marked.add(n)
    for(let i=0;i<w;i++)for(let j=0;j<h;j++){
      const n=cell(i,j),u=x+i*size,v=y+j*size
      if(tab==='Zones' && ink[a.zones[n]]){
        const [right,bottom,left,top]=P.dirs.map(d=>a.edges[edge(n,n+d)]?3:0)
        c.fillStyle=ink[a.zones[n]];c.fillRect(u+left,v+top,size-left-right,size-top-bottom)
      }
      if(marked.has(n) || a.tiles[n] && !a.zones[n]){
        c.fillStyle=marked.has(n)?'#f23c3c82':'#46596660';c.fillRect(u,v,size,size)
      }
      gridLine(n,n-1,u,v,0,size)
      gridLine(n,n-32,u,v,size,0)
      if(i===w-1)gridLine(n,n+1,u+size,v,0,size)
      if(j===h-1)gridLine(n,n+32,u,v+size,size,0)
    }
    c.lineWidth=.85/zoom
    c.strokeStyle='#fff7dda0';c.stroke(outdoor)
    c.strokeStyle='#35292050';c.stroke(indoor)
    function marker(n,text,bg,door=0){
      const [u,v]=point(a,n)
      const factor=Math.min(1.55,Math.max(1,1/zoom))
      c.font='900 '+11*factor+'px Trebuchet MS, sans-serif';c.textAlign='center';c.textBaseline='middle'
      const width=c.measureText(text).width+8*factor
      const x=u-(Math.abs(door)===1?door*(width/2-5):0),y=v-(Math.abs(door)===32?(7.5*factor-5)*Math.sign(door):0)
      c.fillStyle=bg;c.beginPath();c.roundRect(x-width/2,y-7*factor,width,15*factor,4*factor);c.fill()
      c.fillStyle='#fff0d4';c.fillText(text,x,y+1)
    }
    for(const r of check.rooms)marker(r.plan.entry[0],String(r.id),'#103f46',r.plan.entry[1])
    for(const issue of check.issues)marker(issue.ns[0],'!','#ad4226')
    if(tab==='Zones'){
      const taken=new Set([...a.items.flatMap(footprint),...M.stairsOf(a),...M.entrances(a).map(e=>e.n)])
      const clear=(n,d)=>a.zones[n+d]===a.zones[n]&&!a.edges[edge(n,n+d)]&&!taken.has(n+d)
      // Double-ended arrows mark straight runs only. They imply no traffic direction.
      if(zoom*size>=10)for(const n of P.cells(a)){
        if(a.zones[n]!=='hall'||taken.has(n)||marked.has(n))continue
        const h=clear(n,1)&&clear(n,-1),v=clear(n,32)&&clear(n,-32)
        if(h===v || (h?col(n):row(n))%5!==3)continue
        c.save();c.translate(...point(a,n));if(v)c.rotate(Math.PI/2)
        c.beginPath();c.moveTo(-6,0);c.lineTo(6,0)
        for(const d of [-1,1]){c.moveTo(3*d,-3);c.lineTo(6*d,0);c.lineTo(3*d,3)}
        c.strokeStyle='#fff0d4';c.lineWidth=3.5;c.stroke()
        c.strokeStyle='#133f49';c.lineWidth=1.8;c.stroke()
        c.restore()
      }
      for(const z of ['hall','lobby','pool']){
        const zone=P.cells(a).filter(n=>a.zones[n]===z)
        const free=zone.filter(n=>!taken.has(n)&&!marked.has(n))
        if(!free.length)continue
        const wide=free.filter(n=>clear(n,-1)&&clear(n,1))
        const ns=wide.length?wide:free
        const x=zone.reduce((s,n)=>s+col(n),0)/zone.length,y=zone.reduce((s,n)=>s+row(n),0)/zone.length
        const distance=n=>(col(n)-x)**2+(row(n)-y)**2
        marker(ns.reduce((a,b)=>distance(a)<=distance(b)?a:b),glyphs[z][0],'#133f49')
      }
    }
    if(tool==='flight' && check.network){
      for(const n of check.network.keys()){
        if(M.blockedLanding(s,a,n) || M.entrances(a).some(e=>e.n===n))continue
        c.beginPath();c.arc(...point(a,n),2.6,0,Math.PI*2)
        c.fillStyle='#155254';c.fill()
        c.strokeStyle='#fff0d4';c.lineWidth=1;c.stroke()
      }
    }
    accessSigns(c,a)
    if(drag){
      const [u,v]=point(a,drag.to)
      c.lineWidth=2/zoom;c.strokeStyle=note?'#d33526':'#ffce46'
      c.strokeRect(u-size/2,v-size/2,size,size)
    }
    c.restore()
  }
  function tools(){
    get('.toolTabs').innerHTML=Object.keys(tabs).map(t=>'<button data-do="'+t+'" aria-pressed="'+(t===tab)+'">'+t+'</button>').join('')
    const keys=tabs[tab]
    get('.tools').style.gridTemplateColumns='repeat('+(tab==='Build'?10:Math.min(keys.length,5))+',1fr)'
    get('.tools').classList.toggle('structure',tab==='Build')
    get('.tools').innerHTML=keys.map(k=>{
      const g=P.goods[k],b=glyphs[k]
      if(k==='entry'||k==='flight')return '<button class="access" style="grid-column:span '+(floor===1?5:10)+'" data-do="'+k+'" aria-pressed="'+(tool===k)+'">'+
        '<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+b[1]+'</svg>'+b[0]+'</button>'
      return '<button data-do="'+k+'" aria-pressed="'+(tool===k)+'">'+
        (g?'<img alt="" style="transform:rotate('+rotation*90+'deg)" src="'+itemURL(k)+'">':'<b class="'+k+'">'+b[1]+'</b>')+
        (g?g[0]:b[0])+'</button>'
    }).join('')
    button('pan').setAttribute('aria-pressed',tool==='pan')
  }
  function update(){
    const a=ghost||p
    check=S.reviewFloor(s,a,base)
    const g=P.goods[tool]
    const warning=check.issues[0]?.error || check.openingIssues?.[0]
    const hint=help[tool]|| (g?g[0]+' '+S.money(g[3])+' · Tap to place or turn. Drag an item to move it.':'')
    const summary=tool==='flight'||tool==='entry'?
      (floor===1?M.entrances(a).length+' '+(M.entrances(a).length===1?'entrance':'entrances')+' · ':'')+M.stairsOf(a).length+' '+(M.stairsOf(a).length===1?'staircase':'staircases'):
      check.rooms.length+(check.rooms.length===1?' room':' rooms')+' · '+check.issues.length+' unfinished'
    const review=confirm==='buy'
    const changingStairs=JSON.stringify(M.stairsOf(a))!==JSON.stringify(M.stairsOf(base))
    const impact=changingStairs?(s.built.second?'Stairs change on every floor.':'Stairs connect when 2F opens.'):'Apply changes to floor '+floor+'?'
    const counts=Object.entries(S.fits).map(([k,f])=>check.rooms.filter(r=>r.fit===k).length+' '+f.name.toLowerCase()).join(' · ')
    const work=check.rooms.reduce((n,r)=>n+20+P.cells(r.plan).length,0)
    const rack=check.rooms.reduce((n,r)=>n+s.rate+S.fits[r.fit].extra+r.plan.bonus,0)
    get('.tip').textContent=review?counts+' · Up to '+S.money(rack)+'/night at full occupancy. Base cleaning '+work+' min for all rooms. Removed '+(check.removed||0)+' · moved '+(check.moves?.length||0)+' parties.':
      confirm?'Discard this draft? Tap again to confirm.':note||hint
    get('.estimate div').innerHTML='<b>'+summary+'</b><small class="'+(check.error||warning?'issue':'')+'">'+
      (check.error||warning||(review?impact:tool==='flight'?'Dots mark clear landings on every floor.':'Clock paused · '+counts))+'</small>'
    button('buy').textContent=(review?'Apply ':'Review ')+S.money(check.cost)
    button('buy').disabled=!!check.error || !!drag || !undo.length
    button('undo').disabled=!undo.length
    button('redo').disabled=!redo.length
    paint()
  }
  function replace(next){
    if(JSON.stringify(next)===JSON.stringify(p))return
    undo.push(p);redo.length=0;p=next
  }
  function leave(result){
    resize.disconnect()
    board.onpointerdown=board.onpointerup=board.onpointermove=board.onpointercancel=board.onwheel=null
    board.removeEventListener('touchmove',stopFling)
    root.remove()
    done(result,{x:cx,y:cy,scale:zoom})
  }
  function action(k){
    if(fingers.size)return
    note=''
    if(k==='cancel' || k==='shop'){
      if(confirm===k || !undo.length)return leave(k)
      confirm=k;update();return
    }
    if(k==='buy'){
      if(confirm!=='buy'){confirm=k;update();return}
      if(S.applyFloor(s,p))return leave('applied')
      note='Check the plan and available funds.'
    }
    confirm=''
    if(k==='undo' && undo.length){redo.push(p);p=undo.pop()}
    else if(k==='redo' && redo.length){undo.push(p);p=redo.pop()}
    else if(k==='fit')frame(true)
    else if(k==='minus' || k==='plus')zoom=clamp(zoom*(k==='plus'?1.3:1/1.3),.28,5)
    else if(tabs[k]){tab=k;tool=tabs[k][0]}
    else if(k==='turn'){rotation=(rotation+1)%4;note='Next placement rotated '+(rotation*90)+'°.'}
    else if(k!=='buy')tool=k
    tools();update()
  }
  root.addEventListener('click',e=>{
    e.stopPropagation()
    const b=e.target.closest('button[data-do]')
    if(b)action(b.dataset.do)
  })
  function change(){
    const {from,to,dir}=drag
    const a=structuredClone(p)
    const fail=msg=>{note=msg;return null}
    note=''
    if(tool==='reception'||tool==='guestroom'){
      return M.stamp(a,tool==='reception'?'reception':'room',to)||
        fail('Needs vacant space and a clear route to the street.')
    }
    if(tool==='entry'||tool==='flight'){
      const error=M.placeAccess(a,tool,from,to,dir)
      return error?fail(error):a
    }
    if(tool==='erase' && from===to && (M.entrances(a).some(e=>e.n===from)||M.stairsOf(a).includes(from))){
      M.removeAccess(a,from)
      return a
    }
    const selected=P.objectAt(a,from)
    const near=edge(from,from+dir)
    if(tool==='erase' && selected && (!a.edges[near] || !drag.edgeHit) && from===to){
      a.items.splice(a.items.indexOf(selected),1);return a
    }
    if(tool==='wall' || tool==='door' || tool==='erase'){
      const step=Math.abs(dir)===1?32:1
      const length=tool==='door'?0:step===32?row(to)-row(from):col(to)-col(from)
      for(let i=0;i<=Math.abs(length);i++){
        const n=from+i*step*Math.sign(length),key=edge(n,n+dir)
        const entry=M.entrances(a).find(e=>edge(e.n,e.n+e.d)===key)
        if(entry)M.removeAccess(a,entry.n)
        if(tool==='erase')delete a.edges[key]
        else if(tool==='door')a.edges[key]=a.edges[key]==='door'?'wall':'door'
        else a.edges[key]='wall'
      }
      return a
    }
    if(P.goods[tool]){
      const service=a.items.find(i=>i.kind===tool && M.stations[tool])
      const i=selected || service || {kind:tool,n:to,rot:rotation}
      if(selected){
        if(from===to)i.rot=(i.rot+1)%4
        else i.n+=to-from
      }else if(service)i.n=to
      else a.items.push(i)
      if(footprint(i).some(n=>!a.tiles[n] || a.items.some(t=>t!==i && footprint(t).includes(n))))
        return fail('Needs clear floor space. Turn the item or move it.')
      return a
    }
    const area=[]
    if(tab==='Zones' && from===to)area.push(...M.enclosure(p,from))
    else for(let x=Math.min(col(from),col(to));x<=Math.max(col(from),col(to));x++)
      for(let y=Math.min(row(from),row(to));y<=Math.max(row(from),row(to));y++)area.push(cell(x,y))
    for(const n of area){
      if(tool==='floor')a.tiles[n]??='wood'
      else if(tool==='level'){
        M.removeAccess(a,n)
        a.items=a.items.filter(t=>!footprint(t).includes(n))
        delete a.tiles[n];delete a.zones[n]
        for(const d of P.dirs)delete a.edges[edge(n,n+d)]
      }else if(tool==='unset')delete a.zones[n]
      else if(tab==='Zones')M.paint(a,n,tool)
      else if(P.finishes[tool] && p.tiles[n])a.tiles[n]=tool
    }
    return a
  }
  function pos(e){return {x:e.clientX,y:e.clientY}}
  function gesture(){
    const [a,b]=fingers.values()
    return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(8,Math.hypot(a.x-b.x,a.y-b.y))}:{...a,d:1}
  }
  board.onpointerdown=e=>{
    if(e.button!==0 || fingers.size>=2)return
    confirm='';note=''
    board.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId,pos(e))
    if(fingers.size===2 || tool==='pan'){drag=ghost=null;update();return}
    const [x,y]=coords(pos(e)),n=keyAt(p,x,y)
    if(!P.inside(p,n)){note='Drag outside the plot to pan.';update();return}
    const [u,v]=point(p,n)
    const dir=Math.abs(x-u)>Math.abs(y-v)?(x>u?1:-1):(y>v?32:-32)
    drag={from:n,to:n,dir,dx:x-u,dy:y-v,edgeHit:Math.max(Math.abs(x-u),Math.abs(y-v))>p.size*.32}
    ghost=change()
    update()
  }
  const stopFling=e=>{if(e.cancelable)e.preventDefault()}
  board.addEventListener('touchmove',stopFling,{passive:false})
  board.onpointermove=e=>{
    if(!fingers.has(e.pointerId))return
    const old=gesture(),[u,v]=coords(old)
    fingers.set(e.pointerId,pos(e))
    if(!drag){
      const next=gesture()
      zoom=clamp(zoom*next.d/old.d,.28,5)
      cx=clamp(u-(next.x-width()/2)/zoom,p.x,p.x+p.w*p.size)
      cy=clamp(v-(next.y-height()/2)/zoom,p.y,p.y+p.h*p.size)
      paint()
    }else{
      const n=keyAt(p,...coords(pos(e)))
      if(!P.inside(p,n) || drag.to===n)return
      if(tool==='wall' || tool==='erase'){
        const horizontal=Math.abs(col(n)-col(drag.from))>Math.abs(row(n)-row(drag.from))
        drag.dir=horizontal?(drag.dy>0?32:-32):(drag.dx>0?1:-1)
      }
      drag.to=n;ghost=change();update()
    }
  }
  board.onpointerup=board.onpointercancel=e=>{
    if(!fingers.delete(e.pointerId))return
    if(ghost && e.type==='pointerup')replace(ghost)
    drag=ghost=null
    update()
  }
  board.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0015),.28,5);paint()}
  tools()
  const resize=new ResizeObserver(()=>paint())
  resize.observe(board)
  if(s.mode==='lot'&&!s.started)frame(true)
  else if(id || zoom<1.1)frame()
  update()
  return ()=>action('cancel')
}
