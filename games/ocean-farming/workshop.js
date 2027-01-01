import { cabinetPrice, dryerAvailable, useDryer } from './solar-dryer.js';

export const recipes={
  still:{name:'Solar still', needs:{wood:2,cord:1,stone:1}, price:4, radius:1.13, lift:.39},
  rack:{name:'Drying rack', needs:{wood:4,cord:2}, price:5, radius:1.16, lift:1.1},
  bed:{name:'Kelp bed', needs:{wood:2,cord:2,stone:2}, price:5, radius:1.38, lift:.74},
  solarDryer:{name:'Solar cabinet', needs:{wood:4,cord:2,stone:2}, fee:8, price:cabinetPrice, radius:.87, lift:1},
};
export const supplies={wood:'Driftwood',cord:'Beach flax',stone:'Loose stone'};
export const materialText=stock=>Object.entries(stock).map(([key,n])=>n+' '+key).join(' · ');
const aliases={crewWater:'still',dulseDry:'rack',secondRope:'bed',
  solarDulse:'solarDryer',solarKelp:'solarDryer',solarPause:'solarDryer'};
// The same two sand flats exclude procedural rocks, coral and shore clutter.
export function plantingSand(x,z,padding=0) {
  return Math.abs(x-10.1)<4.95+padding && Math.abs(z+6.05)<1.65+padding ||
    Math.abs(x+11.7)<3.35+padding && Math.abs(z+5.9)<1.18+padding;
}
export const campSand=(x,z,padding=0)=>Math.abs(x)<=15+padding && z<=11.6+padding;

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const onSite={still:s=>s.still!=='packed',bed:s=>s.farm.bed!=='unbuilt',
  rack:s=>s.farm.rack!=='unbuilt',solarDryer:s=>s.dryer.built};

export function newWorkshop() {
  return {stock:{wood:0,cord:0,stone:0}, gathered:{}, sites:{}, project:null};
}

export function createWorkshop(places,ground,coast) {
  // Always reachable before the first crossing, with separate sources on both beaches.
  const nodes={};
  for (const [kind,points] of Object.entries({
    wood:[[-4.7,2.4],[6.85,1.27],[-9.75,.26],[13,1.5],[-13.8,4.6],[2.25,10.4]],
    cord:[[-3.4,7.56],[8.95,3.06],[-10.8,5.7],[12.2,6.65],[-1.85,10.8]],
    stone:[[-2.65,3.06],[6.9,3.21],[-8.23,.33],[10.61,1.24],[-12.36,2.7]],
  })) points.forEach(([x,z],i)=>{
    const id=kind+i;
    nodes[id]={id,kind,x,z,y:ground(x,z)+.25,name:supplies[kind]};
  });

  function site(s,id) {
    const key=aliases[id] ?? id;
    const mark=s.sites[key];
    if (mark) return {...mark,name:places[key].name};
    if (id==='seawater' && s.sites.still) {
      const px=s.sites.still.x;
      const x=Math.abs(px)<1.9 ? (px<0 ? -2.2 : 2.2) : px;
      return {...places.seawater,x,z:coast(x)-.55};
    }
    return nodes[id] ?? places[id];
  }

  function missing(s,id) {
    const need={};
    for (const [key,n] of Object.entries(recipes[id].needs)) {
      if (s.stock[key]<n) need[key]=n-s.stock[key];
    }
    return need;
  }

  function lock(s,id) {
    if (id==='bed' && s.farm.order==='trial') return 'Deliver the trial order';
    if (id==='solarDryer' && !dryerAvailable(s)) return 'Sell dulse or a pontoon box';
    return '';
  }

  function price(s,id,mode) {
    if (mode==='kit' && s.farm.kits) return 0;
    return mode==='move' ? 0 : mode==='kit' ? recipes[id].price : recipes[id].fee ?? 0;
  }
  function allowed(s,id,mode) {
    if (!Object.hasOwn(recipes,id) || !['move','kit','craft'].includes(mode)) return false;
    if (mode==='move') return onSite[id](s);
    if (onSite[id](s) || lock(s,id)) return false;
    if (mode==='kit' && !s.farm.deliveries) return false;
    return s.farm.coins>=price(s,id,mode);
  }
  function buy(s,kind) {
    if (!Object.hasOwn(supplies,kind) || !s.farm.deliveries || s.farm.coins<1) return false;
    s.farm.coins--;
    s.stock[kind]++;
    return true;
  }
  function begin(s,id,mode) {
    if (!allowed(s,id,mode) || s.boat.aboard || s.dining || s.sleep || s.passage) return false;
    s.project={id,mode,angle:0};
    s.buildPlan='';
    s.chart.waypoint='';
    s.noticeTime=0;
    s.pitch=id==='bed' ? -.56 : -.37;
    return true;
  }
  function nextPickup(s) {
    const project=s.project;
    if (!project || project.mode!=='craft') return null;
    const need=missing(s,project.id);
    if (!Object.keys(need).length) return null;
    let closest=null;
    for (const node of Object.values(nodes)) {
      if (!need[node.kind] || !available(s,node)) continue;
      if (!closest || gap(node,s)<gap(closest,s)) closest=node;
    }
    return {need,node:closest};
  }
  function available(s,node) {
    return (s.gathered[node.id] ?? 0)<=s.elapsed && !Object.keys(recipes).some(key=>
      onSite[key](s) && gap(node,site(s,key))<recipes[key].radius+.4);
  }
  function gather(s,node) {
    if (s.wet || gap(s,node)>=2.8 || !available(s,node)) return '';
    s.stock[node.kind]+=2;
    s.gathered[node.id]=s.elapsed+180;
    return (node.kind==='cord' ? 'Twisted flax into 2 cord' : 'Gathered 2 '+node.kind)+' · '+s.stock[node.kind]+' held';
  }
  function goal(s) {
    const project=s.project;
    if (!project) return null;
    const pickup=nextPickup(s);
    if (pickup) return [pickup.node ? 'Gather '+pickup.node.name.toLowerCase() : 'Wait for fresh supplies',pickup.node?.id ?? null];
    const label=project.mode==='move' ? 'Move ' : 'Place ';
    return [label+recipes[project.id].name.toLowerCase(),null];
  }

  const fixed={fire:1.36,order:.73,crate:.84,sleep:1.18,bait:.65,fish:.64,fishTrade:.75,
    oysterTrade:.9,surveyBoard:.69,saltTray:.7,curingFrame:.81,saltOrder:.9,
    bunk:2.02,crewHarvest:.82,crewStores:.91,recruit:.72,sunMat:1.04,fins:1.13,headlamp:.56,
    kitchen:1.16,office:1.06,mechanic:.49,
    fishPen:2.06,oysterRack:1.63,dulseBed:1.62,launch:1.61};
  // Reserve the landing and future fixed stations before they are built.
  function obstruction(s,id,p) {
    const r=recipes[id].radius;
    const sea=id==='bed';
    if (!campSand(p.x,p.z) || p.z<-8.1) return 'Stay inside camp bay';
    if (sea) {
      if (!s.wet || s.y>-.14) return 'Dive over the sandy shallows';
      if (!plantingSand(p.x,p.z) || p.floor> -1.45 || p.floor< -3.1) return 'Aim for pale sand on either side of the bay, 1.5 to 3 m deep';
      if (gap(p,s.boat)<r+1.6) return 'Leave space for the skiff';
    } else if (p.z-coast(p.x)<r+.58 || p.floor<.26 || s.wet) return 'Move onto dry sand';
    if (Math.abs(p.x)<1.04+r && p.z<1.38+r) return 'Keep the landing clear';
    for (const [key,width] of Object.entries(fixed)) {
      if (places[key] && gap(p,places[key])<r+width) return 'Too close to '+places[key].name.toLowerCase();
    }
    for (const [key,item] of Object.entries(recipes)) {
      if (key!==id && onSite[key](s) && gap(p,site(s,key))<r+item.radius) return 'Too close to '+item.name.toLowerCase();
    }
    for (const node of Object.values(nodes)) {
      if (gap(p,node)<r+.4 && available(s,node)) return 'Gather the '+node.name.toLowerCase()+' here first';
    }
    return '';
  }
  function preview(s) {
    const project=s.project;
    if (!project || nextPickup(s)) return null;
    const {id,mode,angle}=project;
    const reach=Math.min(4.65,Math.max(2.15,4.55+3.15*s.pitch));
    const x=s.x-Math.sin(s.yaw)*reach,z=s.z-Math.cos(s.yaw)*reach;
    const floor=ground(x,z);
    const p={x,z,floor,y:floor+recipes[id].lift,yaw:s.yaw+angle};
    const issue=allowed(s,id,mode) ? obstruction(s,id,p) : 'Check your supplies and coins';
    return {id,p,issue,cost:price(s,id,mode)};
  }
  function place(s) {
    const ghost=preview(s);
    if (!ghost || ghost.issue) return '';
    const {id,p,cost}=ghost;
    const {mode}=s.project;
    if (mode==='kit' && s.farm.kits) s.farm.kits--;
    s.project=null;
    s.sites[id]=p;
    if (mode==='move') return recipes[id].name+' moved';
    if (mode==='craft') for (const [key,n] of Object.entries(recipes[id].needs)) s.stock[key]-=n;
    if (id==='solarDryer') return useDryer(s,id,cost);
    s.farm.coins-=cost;
    if (id==='still') {
      s.still='empty';
      s.buildPlan='still';
      return 'Still built · Fill the bucket at the shore';
    }
    s.farm[id]='empty';
    return recipes[id].name+' built';
  }
  return {nodes,site,missing,built:(s,id)=>onSite[id](s),lock,buy,begin,goal,nextPickup,
    available,gather,preview,place};
}
