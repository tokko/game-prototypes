import * as T from 'three';
import {joint, release, sculpt, TAU, V} from './sculpt.js';
import {world} from './city.js';

const cyan=0x5ef7ff, ice=0xe3ffff, amber=0xff952f, violet=0xc997ff, rose=0xff5981;
const clamp=t=>T.MathUtils.clamp(t,0,1);
const same=(a,b)=>a&&b&&a.x===b.x&&a.z===b.z;
const arcPoint=(a,r,y)=>V(Math.sin(a)*r,y,Math.cos(a)*r);
function segment(b,p,q,tint=cyan,r=.012,end=r) {
  b.rod([...p],[...q],r,tint,end,5);
}
function ring(b,p,r,tint,width=.012,n=32) {
  for(let i=0;i<n;i++)segment(b,p.clone().add(arcPoint(i*TAU/n,r,0)),p.clone().add(arcPoint((i+1)*TAU/n,r,0)),tint,width);
}
function glass(opacity) {
  return new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity,side:T.DoubleSide,depthWrite:false,forceSinglePass:true});
}
function ward(parent,panels,base,direction,shine,glow,ghost) {
  const rim=glass(.97);
  rim.depthTest=false;
  const edges=sculpt(parent,rim), panes=sculpt(parent,glass(ghost?.18:.26));
  const lean=V(direction.x,0,direction.z);
  for (const [i,panel] of panels.entries()) {
    const a=world(panel.from.x,panel.from.z,base+.04),b=world(panel.to.x,panel.to.z,base+.04);
    const c=b.clone().add(V(0,i?1.33:1.94,0)).addScaledVector(lean,i?.09:.52);
    const d=a.clone().add(V(0,i?1.94:1.33,0)).addScaledVector(lean,i?.52:.09);
    panes.face([a,b,c,d],0x41e7ff);
    for(const [p,q] of [[a,b],[b,c],[c,d],[d,a]])segment(edges,p,q,0x99faff,.016);
    if(!i) {
      segment(edges,b,c,ice,.021);
      glow(parent,...c,.62,cyan,1);
      segment(edges,c.clone().add(V(0,-.074,0)),c,ice,.032,.011);
    }
    segment(edges,a,c,0xb6ffff,.004);
    segment(edges,a.clone().lerp(d,.75),b.clone().lerp(c,.75),ice,.004);
    for(const p of [a,b]) {
      ring(edges,p,.092,cyan,.009,6);
      segment(edges,p,p.clone().add(V(0,.17,0)),ice,.044,.002);
      glow(parent,...p,.57,cyan,.84);
    }
    const mid=a.clone().lerp(c,.5);
    glow(parent,...mid,1.05,0x0ddfff,.16);
  }
  edges.build(false).renderOrder=6;
  panes.build(false);
}

export function paintMarks(parent, snapshot, plan, selected, {pos,shine,glow}) {
  const edges=sculpt(parent,shine), fill=sculpt(parent,glass(.23));
  const units=snapshot.units.filter(u=>u.hp>0&&!u.escaped);
  function mark(tile,color,thickness,filled) {
    const r=.481, {x,z}=tile;
    const corners=[[-r,-r],[r,-r],[r,r],[-r,r]].map(([dx,dz])=>{
      const slope=z===2||z===3?-dz*.52:0;
      return world(x+dx,z+dz,pos(tile).y+.038+slope);
    });
    for(let i=0;i<4;i++) segment(edges,corners[i],corners[(i+1)%4],color,thickness);
    if(filled)fill.face(corners,color);
  }
  function chevron(p,q,tint) {
    const dir=q.clone().sub(p).normalize(),side=V(dir.z,0,-dir.x);
    const tip=q.clone().addScaledVector(dir,.068);
    for(const s of [-1,1]) {
      const wing=tip.clone().addScaledVector(dir,-.155).addScaledVector(side,s*.181);
      segment(edges,tip,wing,tint,.042,.022);
      segment(edges,tip.clone().addScaledVector(dir,-.135),wing.addScaledVector(dir,-.135),tint,.029,.017);
    }
  }
  for(const u of units) {
    const active=selected===u.id;
    mark(u,active?0x9ffbff:u.side==='party'?0x71dfee:0xff9b54,active?.025:.014,active);
    if(active)glow(parent,...pos(u,.076),1.31,0x28edff,.47);
  }
  const actor=units.find(u=>u.id===plan?.actorId);
  for(const w of snapshot.wards) ward(parent,w.panels,pos(w).y,w.direction,shine,glow,false);
  if(plan?.direction&&actor&&plan.actionId==='angled-ward') {
    const {x,z}=plan.direction;
    const point=t=>({x:actor.x+.5*x+t*z,z:actor.z+.5*z-t*x});
    ward(parent,[{from:point(-.5),to:point(0)},{from:point(0),to:point(.5)}],pos(actor).y,plan.direction,shine,glow,true);
  }
  const marks=new Map();
  for(const tile of plan?.tiles||[])marks.set(tile.z*8+tile.x,tile);
  for(const tile of marks.values()) {
    if(tile.kind==='ward')continue;
    const enemy=units.some(u=>u.side==='enemy'&&same(u,tile));
    const danger=tile.kind==='danger'||enemy;
    const color=plan.actionId==='gravity-tilt'||plan.actionId==='shadowstep'?violet:danger?amber:cyan;
    const reachable=tile.kind==='reachable';
    mark(tile,color,reachable?.011:.022,true);
    const p=pos(tile,.095);
    if(reachable)continue;
    glow(parent,...p,1.33,color,.45);
    if(enemy)ring(edges,p,.467,amber,.026);
    const i=plan.path?.findIndex(t=>same(tile,t));
    if(i>0&&plan.actionId!=='shadowstep')chevron(pos(plan.path[i-1],.095),p,danger?0xffdda1:ice);
    else if(plan.actionId==='gravity-tilt')chevron(pos(actor,.08),p,ice);
  }
  if(plan?.actionId==='reciprocal-pull'&&plan.landing&&!plan.path?.length) {
    const from=pos(plan.target,.12),to=pos(plan.landing,.12),count=Math.ceil(from.distanceTo(to)*1.6);
    for(let i=1;i<=count;i++)chevron(from,from.clone().lerp(to,i/count),ice);
  }
  for(const reaction of plan?.reactions||[]) {
    const source=units.find(u=>u.id===reaction.actorId);
    if(!source)continue;
    const a=pos(source,.88), b=pos(reaction.at,.12), color=reaction.warded?cyan:amber;
    segment(edges,a,b,color,.014);
    glow(parent,...a,.63,color,.88);
    glow(parent,...b,.81,color,.97);
  }
  edges.build(false);
  fill.build(false);
}

// One time domain for transient geometry and retargeted poses. The simulation
// has already resolved the action and never reads the animation clock.
export function makeEffects(layer, resources) {
  const {actors,shine,glow,pos,shared}=resources;
  let clock=null,stopped=false;
  function play(duration,update) {
    if(stopped)return Promise.resolve();
    return new Promise(resolve=>{clock={duration,update,resolve,start:performance.now()};});
  }
  function tick(now) {
    if(!clock)return;
    const t=clamp((now-clock.start)/clock.duration);
    clock.update(t);
    if(t===1) {
      const done=clock.resolve;
      clock=null;
      done();
    }
  }
  function stop() {
    stopped=true;
    clock?.resolve();
    clock=null;
  }
  function clear(){release(layer,shared);}
  function burst(p,color,force=1) {
    const group=joint(layer,...p), sparks=sculpt(group,shine);
    for(let i=0;i<29;i++) {
      const a=i*2.39996, r=.29+.58*((i*13)%17)/17;
      const end=arcPoint(a,r,Math.sin(i*61)*.59+.14);
      segment(sparks,end.clone().multiplyScalar(.47),end,i%3===0?ice:color,.012+(i%4)*.005,.001);
    }
    sparks.build(false);
    const blast=glow(group,0,0,0,2.13,color,.9);
    const core=glow(group,0,0,0,.81,ice,1);
    return t=>{
      group.visible=t>0&&t<1;
      group.scale.setScalar(Math.max(.001,force*Math.pow(t,.48)));
      group.position.y=p.y-.19*t*t;
      blast.material.opacity=core.material.opacity=1-t;
      if(t>.72)group.scale.multiplyScalar(1-(t-.72)*3.54);
    };
  }
  function haloAt(p,color) {
    const root=joint(layer,...p), b=sculpt(root,shine);
    ring(b,V(0,0,0),.67,color,.013,32);
    ring(b,V(0,0,0),.59,ice,.008,32);
    for(let i=0;i<8;i++) {
      const a=i*TAU/8,tip=arcPoint(a,.79,0);
      segment(b,arcPoint(a-.3,.5,0),tip,color,.015,.005);
      segment(b,arcPoint(a+.3,.5,0),tip,color,.015,.005);
    }
    b.build(false);
    return t=>{
      root.visible=t>0&&t<1;
      root.scale.setScalar(.05+Math.sin(t*Math.PI)*1.16);
      root.rotation.y=t*1.35;
    };
  }
  async function move(event) {
    const actor=actors.get(event.targetId||event.actorId);
    if(!actor)return;
    const warp=event.actionId==='shadowstep',fly=event.actionId==='reciprocal-pull';
    const path=(event.path?.length>1?event.path:[event.from,event.to]).map(t=>pos(t));
    const start=path[0],end=path.at(-1),body=actor.model;
    const color=warp||event.actionId==='gravity-tilt'?violet:cyan;
    const lift=warp||fly?haloAt(start.clone().add(V(0,.05,0)),color):null;
    const land=warp||fly?burst(end.clone().add(V(0,.29,0)),color):null;
    const trail=joint(layer),blur=sculpt(trail,shine);
    if(fly||warp||event.forced) {
      for(let i=0;i<7;i++) {
        const d=V(.07*(i-3),.12+.05*(i%3),0);
        const mid=start.clone().lerp(end,.5).add(d).add(V(0,fly?.39:0,0));
        segment(blur,start.clone().add(d),mid,i%2?ice:color,.004,.014);
        segment(blur,mid,end.clone().add(d),color,.014,.003);
      }
      blur.build(false);
    }
    const duration=warp?610:fly?660:event.forced?265:Math.max(260,(path.length-1)*206);
    await play(duration,t=>{
      const f=clamp(t*t*(3-2*t)),u=f*(path.length-1),index=Math.min(path.length-2,Math.floor(u));
      const a=path[index],b=path[index+1];
      if(!event.forced)body.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);
      if(warp) {
        actor.root.position.copy(t<.5?start:end);
        body.scale.setScalar(actor.size*Math.abs(Math.cos(t*Math.PI)));
      } else {
        actor.root.position.copy(a).lerp(b,u-index);
        if(fly)actor.root.position.y+=Math.sin(t*Math.PI)*.52;
      }
      actor.setPose(event.forced?'hit':warp?'cast':'walk',t);
      trail.visible=t>.12&&t<.84;
      lift?.(clamp(t*1.48));
      land?.(clamp(t*2.2-1.2));
    });
    actor.root.position.copy(end);
    body.scale.setScalar(actor.size);
    actor.setPose('idle');
  }
  async function strike(event,snapshot) {
    const caster=actors.get(event.actorId),target=actors.get(event.targetId);
    if(!caster||!target)return;
    const action=event.actionId,block=event.kind==='ward-intercept';
    const magic=block||['reaction','prepared-dart','rope-dart','gravity-tilt','blindness','reciprocal-pull'].includes(action)||event.actorId.startsWith('mook')||event.actorId==='vask';
    const color=block||action==='reaction'||event.actorId.startsWith('mook')?amber:event.actorId==='vask'?rose:
      ['gravity-tilt','blindness','hammer-sweep'].includes(action)?violet:event.actorId==='mercurial'?0x75ff99:cyan;
    const from=caster.root.position.clone().add(V(0,.81,0)),to=target.root.position.clone().add(V(0,.69,0));
    if(block) {
      const w=snapshot.wards.find(w=>w.id===event.wardId);
      if(w) {
        const mid=w.panels[0].to, axis=w.direction.x?'x':'z', side=axis==='x'?'z':'x';
        const along=event.at[axis]-caster.unit[axis];
        const f=along?(mid[axis]-caster.unit[axis])/along:0;
        const cross=T.MathUtils.clamp(caster.unit[side]+f*(event.at[side]-caster.unit[side])-mid[side],-.5,.5);
        const offset={x:0,z:0};
        offset[side]=cross;
        offset[axis]=w.direction[axis]*(.26-.43*Math.abs(cross));
        to.copy(world(mid.x+offset.x,mid.z+offset.z,pos(w).y+.86));
      }
    }
    const direction=to.clone().sub(from), yaw=Math.atan2(direction.x,direction.z);
    const oldYaw=caster.model.rotation.y;
    caster.model.rotation.y=yaw;
    const impact=burst(to,color,block?1.52:1.05), seal=magic?haloAt(caster.root.position.clone().add(V(0,.075,0)),color):null;
    const spark=glow(layer,...from,1.06,color,.96),core=glow(layer,...from,.48,ice,1);
    const streak=joint(layer,...from),b=sculpt(streak,shine);
    if(magic) {
      const along=direction.clone().normalize();
      for(let i=-2;i<=2;i++) {
        const lead=V(i*.022,0,0);
        segment(b,lead,lead.clone().addScaledVector(along,-.64+Math.abs(i)*.12),i===0?ice:color,.022,.002);
      }
      for(let i=0;i<11;i++) {
        const p=arcPoint(i*2.4,.136,.128*Math.sin(i));
        segment(b,p,p.clone().addScaledVector(along,-.232),color,.008,.001);
      }
    } else {
      const sweeping=action==='hammer-sweep',r=sweeping?1.47:.92;
      for(let i=0;i<24;i++) {
        const a=i/24,c=(i+1)/24;
        const arc=t=>arcPoint(yaw+(t-.5)*2.65,r,sweeping?.1*Math.cos(t*6):.4-t*.66);
        segment(b,arc(a),arc(c),i%4===0?ice:color,.008+.043*Math.sin(Math.PI*a));
        segment(b,arc(a).multiplyScalar(.87),arc(c).multiplyScalar(.87),ice,.008);
      }
    }
    b.build(false);
    const contact=magic?.55:.31;
    await play(magic?545:485,t=>{
      const charge=clamp((t-.113)/(contact-.113)),after=clamp((t-contact)/(1-contact));
      caster.setPose(magic?'cast':'attack',t);
      if(after>0&&!block)target.setPose('hit',after);
      spark.position.copy(from).lerp(to,charge);
      core.position.copy(spark.position);
      spark.material.opacity=core.material.opacity=1-after;
      streak.visible=t>.09&&after<.46;
      if(magic)streak.position.copy(spark.position);
      else streak.rotation.y=(charge-.76)*.68;
      seal?.(t);
      impact(after);
    });
    caster.model.rotation.y=oldYaw;
    caster.setPose('idle');
    if(!block)target.setPose('idle');
  }
  async function animate(events,snapshot) {
    // Reactions are emitted before the rules commit a complete route.
    // Present each one on the triggering step, then finish the same route.
    const route=events.find(e=>e.kind==='move'&&e.path?.length>1&&['move','reciprocal-pull'].includes(e.actionId));
    let reached=0;
    for(const e of events) {
      if(stopped)break;
      if(route&&route.actorId===e.targetId&&e.at&&(e.actionId==='reaction'||e.kind==='ward-intercept')) {
        const stop=route.path.findIndex(p=>same(p,e.at));
        if(stop>reached) {
          await move({...route,path:route.path.slice(reached,stop+1)});
          clear();
          reached=stop;
        }
      }
      const a=actors.get(e.actorId), target=actors.get(e.targetId);
      if(e===route) {
        if(reached<route.path.length-1)await move({...route,path:route.path.slice(reached)});
      }else if(e.kind==='move')await move(e);
      else if(e.kind==='damage'||e.kind==='ward-intercept'||e.kind==='status'&&['blindness','dagger','rope-dart'].includes(e.actionId))await strike(e,snapshot);
      else if(e.kind==='ward'&&a) {
        const wall=joint(layer);
        ward(wall,e.panels,pos(e.at).y,e.direction,shine,glow,false);
        const releaseRing=haloAt(pos(e.at,.075),cyan);
        await play(580,t=>{
          a.setPose('cast',t);
          wall.scale.y=clamp(t*1.78);
          wall.position.y=(1-wall.scale.y)*pos(e.at).y;
          releaseRing(t);
        });
        a.setPose('idle');
      }else if(e.kind==='defeat'&&target) {
        target.label.visible=false;
        await play(610,t=>target.setPose('fall',t));
      }else if(e.kind==='condition'&&e.condition==='mindSeized'&&e.active===false&&target) {
        const crack=burst(target.root.position.clone().add(V(0,1.39,0)),violet,1.22);
        const ring=haloAt(target.root.position.clone().add(V(0,.07,0)),cyan);
        await play(716,t=>{crack(t);ring(t);});
      }
      clear();
    }
  }
  return {animate,tick,stop};
}
