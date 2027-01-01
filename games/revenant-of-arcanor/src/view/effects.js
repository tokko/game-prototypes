import * as T from 'three';
import {joint, release, sculpt, TAU, V} from './sculpt.js';
import {world} from './city.js?v=6';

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
  const rim=glass(ghost?.83:.96);
  const edges=sculpt(parent,rim), panes=sculpt(parent,glass(ghost?.15:.24));
  const lean=V(direction.x,0,direction.z);
  for (const [i,panel] of panels.entries()) {
    const a=world(panel.from.x,panel.from.z,base+.04),b=world(panel.to.x,panel.to.z,base+.04);
    // Both panes rise from the same boundary used to intercept attacks.
    // Only the upper seam projects forward, so the two faces stay legible in plan.
    const c=b.clone().add(V(0,i?1.02:1.18,0)).addScaledVector(lean,i?-.08:.61);
    const d=a.clone().add(V(0,i?1.18:1.02,0)).addScaledVector(lean,i?.61:-.08);
    panes.face([a,b,c,d],i?0x389bcc:0x9befff);
    for(const [p,q] of [[a,b],[b,c],[c,d],[d,a]])segment(edges,p,q,0x99faff,.012);
    if(!i) {
      segment(edges,b,c,ice,.018);
      glow(parent,...c,.29,cyan,.84);
    }
    segment(edges,a.clone().lerp(d,.12),b.clone().lerp(c,.12),ice,.004);
    for(const p of [a,b]) {
      ring(edges,p,.076,cyan,.007,6);
      segment(edges,p,p.clone().add(V(0,.105,0)),ice,.024,.002);
      glow(parent,...p,.31,cyan,.68);
    }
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
  for(const tile of snapshot.depleted) {
    const p=pos(tile,.065);
    for(const side of [-1,1])segment(edges,p.clone().add(V(-.15,0,-.15*side)),p.clone().add(V(.15,0,.15*side)),0xf4cb96,.019);
  }
  for(const tile of snapshot.shadows) {
    const p=pos(tile,.054);
    ring(edges,p,.256,0x9567df,.013,6);
    fill.face([0,1,2,3,4,5].map(i=>p.clone().add(arcPoint(i*TAU/6,.39,0))),0x190b38);
  }
  for(const l of snapshot.lights) {
    if(l.broken)continue;
    const p=pos(l,.09);
    ring(edges,p,.23,0xffb043,.023,8);
    for(let i=0;i<4;i++) {
      const q=p.clone().add(arcPoint(i*TAU/4,.125,.11));
      segment(edges,p,q,0xffab35,.032);
      segment(edges,q,p.clone().add(V(0,.35,0)),0xffee96,.034);
    }
    glow(parent,...p.clone().add(V(0,.2,0)),.82,0xff9827,.9);
  }
  for(const u of units) {
    if(u.channeling)ring(edges,pos(u,.135),.47,0x85eaff,.033,6);
    if(u.exposed) {
      const p=pos(u,.123);
      const back=Math.atan2(-u.facing.x,-u.facing.z);
      for(let i=-12;i<12;i++){
        const at=j=>p.clone().add(arcPoint(back+j*Math.PI/24,.64,.04));
        segment(edges,at(i),at(i+1),0x39ffd4,.039);
        if(i%6===0)segment(edges,at(i),p.clone().add(arcPoint(back+i*Math.PI/24,.39,.04)),0xafffe8,.035,.01);
      }
    }
    if(u.ambush) {
      const p=pos(u,.139);
      ring(edges,p,.41,0xe1b4ff,.025,4);
      ring(edges,p,.31,0xb65cff,.014,4);
      glow(parent,...p,.86,0xb65cff,.55);
    }
    for(const id of u.protection) {
      const keeper=units.find(k=>k.id===id);
      const a=pos(keeper,.86), b=pos(u,.49);
      const mid=a.clone().lerp(b,.5).add(V(0,.27,0));
      segment(edges,a,mid,0x9fe5ff,.018,.009);
      segment(edges,mid,b,0x73caff,.009,.018);
      glow(parent,...mid,.34,cyan,.72);
      ring(edges,b,.46,0x9adfff,.016,8);
    }
    const active=selected===u.id;
    mark(u,active?0x9ffbff:u.side==='party'?0x71dfee:0xff9b54,active?.025:.014,active);
    if(active)glow(parent,...pos(u,.076),1.31,0x28edff,.47);
  }
  const actor=units.find(u=>u.id===plan?.actorId);
  for(const w of snapshot.wards) ward(parent,w.panels,pos(w).y,w.direction,shine,glow,false);
  if(plan?.panels&&plan.actionId==='angled-ward') {
    ward(parent,plan.panels,pos(plan.target).y,plan.direction,shine,glow,true);
    mark(plan.target,cyan,.035,true);
  }
  const marks=new Map();
  for(const tile of plan?.tiles||[])marks.set(`${tile.x},${tile.z}`,tile);
  for(const tile of marks.values()) {
    if(tile.kind==='ward')continue;
    const enemy=units.some(u=>u.side==='enemy'&&same(u,tile));
    const danger=tile.kind==='danger'||enemy;
    const color=plan.actionId==='gravity-tilt'||plan.actionId==='shadowstep'?violet:danger?amber:cyan;
    const reachable=tile.kind==='reachable';
    mark(tile,color,reachable?.011:.022,true);
    const p=pos(tile,.095);
    if(tile.flank) {
      ring(edges,p,.14,0x33ffb7,.046,8);
      glow(parent,...p,.43,0x49ffce,.77);
    }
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
  for(const volley of snapshot.volleys) {
    for(const [i,tile] of volley.tiles.entries()) mark(tile,i?0xf97354:0xff2649,i?.022:.05,true);
    const center=pos(volley.tiles[0],.14);
    ring(edges,center,.42,0xff2545,.04);
    for(const sign of [-1,1])segment(edges,center.clone().add(V(-.35,0,sign*.35)),center.clone().add(V(.35,0,-sign*.35)),0xff2545,.045);
    const source=pos(units.find(u=>u.id===volley.id),1.04);
    for(let i=0;i<18;i+=2)segment(edges,source.clone().lerp(center,i/18),source.clone().lerp(center,(i+1)/18),0xff744b,.015);
  }
  for(const sweep of snapshot.sweeps||[]) {
    for(const tile of sweep.tiles) {
      mark(tile,0xff7843,.027,true);
      const p=pos(tile,.095);
      for(const offset of [-.25,0,.25]) {
        segment(edges,p.clone().add(V(-.2+offset,0,.26)),p.clone().add(V(.2+offset,0,-.26)),0xffb05b,.016,.009);
      }
    }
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
  function flight(event) {
    const actor=actors.get(event.actorId);
    const path=event.path.map(t=>pos(t));
    return {actor,path,curve:new T.CatmullRomCurve3(path),duration:580+(path.length-1)*105};
  }
  async function swoop({actor,path,curve,duration},first,last) {
    if(!actor)return;
    const steps=path.length-1, body=actor.model, final=last===steps;
    const clockAt=index=>Math.acos(1-2*index/steps)/Math.PI;
    const from=clockAt(first),to=clockAt(last);
    const lift=first===0?haloAt(path[0].clone().add(V(0,.06,0)),cyan):null;
    const wake=joint(layer),blur=sculpt(wake,shine);
    for(let i=-2;i<=2;i++) {
      const head=V(i*.115,.33+.095*(i+2),-.09);
      const tail=V(i*.205,.21+.06*(i+2),-1.11+.12*Math.abs(i));
      segment(blur,head,tail,i%2?cyan:ice,.027,.002);
    }
    blur.build(false);
    await play(duration*(to-from),t=>{
      const p=(1-Math.cos(Math.PI*T.MathUtils.lerp(from,to,t)))/2;
      const air=Math.sin(Math.PI*p);
      curve.getPoint(p,actor.root.position);
      actor.root.position.y+=.88*Math.pow(air,1.3);
      const heading=curve.getTangent(p),yaw=Math.atan2(heading.x,heading.z);
      body.rotation.set(.56*air+.21*p*p*p,yaw,-.14*air,'YXZ');
      actor.setPose('attack',.045+.28*p);
      wake.position.copy(actor.root.position);
      wake.rotation.y=yaw;
      wake.scale.setScalar(Math.max(.01,Math.sqrt(air)));
      lift?.(clamp(p*3.1));
    });
    if(final) {
      actor.root.position.copy(path.at(-1));
      const settle=burst(path.at(-1).clone().add(V(0,.092,0)),cyan,.74);
      wake.visible=false;
      await play(205,t=>{
        settle(t);
        body.rotation.x=.21*(1-t)+.37*Math.sin(Math.PI*t)*Math.exp(-2*t);
        actor.setPose('attack',.325+.675*t);
      });
      body.rotation.x=body.rotation.z=0;
      actor.setPose('idle');
    }
  }
  async function move(event) {
    const actor=actors.get(event.targetId||event.actorId);
    if(!actor)return;
    const dash=event.actionId==='warden-step',warp=event.actionId==='shadowstep',tug=event.actionId==='reciprocal-pull';
    const path=(event.path?.length>1?event.path:[event.from,event.to]).map(t=>pos(t));
    const start=path[0],end=path.at(-1),body=actor.model;
    const color=warp||event.actionId==='gravity-tilt'?violet:cyan;
    const lift=warp||dash||tug?haloAt(start.clone().add(V(0,.05,0)),color):null;
    const land=warp||dash||tug?burst(end.clone().add(V(0,.29,0)),color):null;
    const trail=joint(layer),blur=sculpt(trail,shine);
    if(tug||warp||dash||event.forced) {
      for(let i=0;i<7;i++) {
        const d=V(.07*(i-3),.12+.05*(i%3),0);
        const mid=start.clone().lerp(end,.5).add(d).add(V(0,tug?.39:0,0));
        segment(blur,start.clone().add(d),mid,i%2?ice:color,.004,.014);
        segment(blur,mid,end.clone().add(d),color,.014,.003);
      }
      blur.build(false);
    }
    const duration=dash?350:warp?610:tug?660:event.forced?265:Math.max(260,(path.length-1)*206);
    await play(duration,t=>{
      const f=clamp(t*t*(3-2*t)),u=f*(path.length-1),index=Math.min(path.length-2,Math.floor(u));
      const a=path[index],b=path[index+1];
      if(!event.forced)body.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);
      if(warp) {
        actor.root.position.copy(t<.5?start:end);
        body.scale.setScalar(actor.size*Math.abs(Math.cos(t*Math.PI)));
      } else {
        actor.root.position.copy(a).lerp(b,u-index);
        if(tug)actor.root.position.y+=Math.sin(t*Math.PI)*.52;
      }
      actor.setPose(event.forced?'hit':warp?'cast':dash?'attack':'walk',dash?.1+t*.55:t);
      trail.visible=t>.12&&t<.84;
      lift?.(clamp(t*1.48));
      land?.(clamp(t*2.2-1.2));
    });
    actor.root.position.copy(end);
    body.scale.setScalar(actor.size);
    actor.setPose('idle');
  }
  async function gravityWave(event,actor) {
    const {x:dx,z:dz}=event.direction;
    const oldYaw=actor?.model.rotation.y;
    if(actor)actor.model.rotation.y=Math.atan2(dx,dz);
    const stonesPerTile=14;
    const depths=event.tiles.map(tile=>tile.x*dx+tile.z*dz);
    const first=Math.min(...depths),rows=Math.max(...depths)-first+1;
    const delay=.29,waveSpan=1+delay*(rows-1);
    const chips=new T.InstancedMesh(
      new T.DodecahedronGeometry(1,0),
      new T.MeshBasicMaterial({color:0xffffff}),
      event.tiles.length*stonesPerTile,
    );
    chips.frustumCulled=false;
    chips.instanceMatrix.setUsage(T.DynamicDrawUsage);
    layer.add(chips);
    const stone=new T.Object3D();
    const waves=event.tiles.map((tile,index)=>{
      const base=pos(tile,.065),forward=world(tile.x+dx,tile.z+dz,base.y).sub(base).normalize();
      const side=V(forward.z,0,-forward.x);
      const crest=joint(layer,...base),light=glass(.78),vapour=glass(.44);
      crest.rotation.y=Math.atan2(forward.x,forward.z);
      const streak=sculpt(crest,light),sheet=sculpt(crest,vapour);
      for(let i=0;i<3;i++) {
        const offset=-i*.19,height=.22-i*.065;
        const tip=V(0,height,.4+offset),edge=.48-i*.025;
        for(const sign of [-1,1]) {
          const end=V(sign*edge,.012,offset-.045);
          const bend=V(sign*edge*.6,height*.76,offset+.17);
          segment(streak,tip,bend,i===0?ice:violet,.036,.027);
          segment(streak,bend,end,violet,.027,.013);
          sheet.face([tip,bend,end,end.clone().add(V(0,0,-.17)),tip.clone().add(V(0,-.11,-.22))],0xb774ff);
        }
      }
      streak.build(false).renderOrder=4;
      sheet.build(false).renderOrder=3;
      const floor=glow(layer,...base,1.31,0xc578ff,0);
      for(let s=0;s<stonesPerTile;s++)chips.setColorAt(index*stonesPerTile+s,new T.Color(s%3===0?0xc1a4db:s%3===1?0xaaa3b8:0xe9dcef));
      return t=>{
        const p=clamp((t*waveSpan-(depths[index]-first)*delay-.12)/.88),strength=Math.sin(Math.PI*p);
        crest.visible=p>0&&p<1;
        crest.position.copy(base).addScaledVector(forward,1.04*(p-.52));
        crest.scale.y=.35+1.24*strength;
        light.opacity=Math.min(1,strength*2.35);
        vapour.opacity=strength*.58;
        floor.material.opacity=strength*.88;
        floor.position.copy(crest.position).add(V(0,.09,0));
        for(let s=0;s<stonesPerTile;s++) {
          const f=clamp((p-.035*(s%5))/.86),lift=Math.sin(Math.PI*f);
          stone.position.copy(base)
            .addScaledVector(forward,-.35+f*(.65+.045*(s%9)))
            .addScaledVector(side,(((s*7)%17)/16-.5)*.81)
            .add(V(0,lift*(.24+.095*(s%7)),0));
          stone.rotation.set(s*.8+f*6,s*1.7,f*3+s);
          stone.scale.setScalar(Math.max(.0001,lift*(.026+.009*(s%5))));
          stone.updateMatrix();
          chips.setMatrixAt(index*stonesPerTile+s,stone.matrix);
        }
      };
    });
    await play(655+(rows-1)*105,t=>{
      actor?.setPose('attack',t);
      for(const wave of waves)wave(t);
      chips.instanceMatrix.needsUpdate=true;
    });
    chips.dispose();
    if(actor) {
      actor.model.rotation.y=oldYaw;
      actor.setPose('idle');
    }
  }
  async function strike(event,snapshot,airborne) {
    const caster=actors.get(event.actorId),target=actors.get(event.targetId);
    if(!caster||!target)return;
    const action=event.actionId,block=event.kind==='ward-intercept';
    const magic=block||['intercept','repulse','reaction','counterspell','snare','hammer-cast','prepared-dart','rope-dart','gravity-tilt','blindness','reciprocal-pull'].includes(action)||event.actorId.startsWith('mook')||event.actorId==='vask';
    const color=block||action==='reaction'||event.actorId.startsWith('mook')?amber:event.actorId==='vask'?rose:
      ['gravity-tilt','blindness','hammer-sweep'].includes(action)?violet:event.actorId==='mercurial'?0x75ff99:cyan;
    const from=caster.root.position.clone().add(V(0,.81,0)),to=target.root.position.clone().add(V(0,.69,0));
    if(block) {
      const w=snapshot.wards.find(w=>w.id===event.wardId);
      if(w) {
        const mid=w.panels[0].to, axis=w.direction.x?'x':'z', side=axis==='x'?'z':'x';
        const along=event.at[axis]-caster.unit[axis];
        const f=along?(mid[axis]-caster.unit[axis])/along:0;
        const cross=T.MathUtils.clamp(caster.unit[side]+f*(event.at[side]-caster.unit[side])-mid[side],-1.5,1.5);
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
      if(after>0&&!block&&target!==airborne)target.setPose('hit',after);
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
    if(!block&&target!==airborne)target.setPose('idle');
  }
  async function animate(events,snapshot) {
    // Reactions are emitted before the rules commit a complete route.
    // Present each one on the triggering step, then finish the same route.
    const route=events.find(e=>e.kind==='move'&&e.path?.length>1&&['move','reciprocal-pull','warden-step'].includes(e.actionId));
    const air=route?.actionId==='reciprocal-pull'?flight(route):null;
    const travel=(first,last)=>air?swoop(air,first,last):move({...route,path:route.path.slice(first,last+1)});
    let reached=0;
    for(const e of events) {
      if(stopped)break;
      if(route&&route.actorId===e.targetId&&e.at&&(e.actionId==='reaction'||e.kind==='ward-intercept')) {
        const stop=route.path.findIndex(p=>same(p,e.at));
        if(stop>reached) {
          await travel(reached,stop);
          clear();
          reached=stop;
        }
      }
      const a=actors.get(e.actorId), target=actors.get(e.targetId);
      if(e.kind==='exchange'){
        const from=pos(e.from),to=pos(e.to);
        const gates=[from,to].map(p=>haloAt(p.clone().add(V(0,.1,0)),cyan));
        await play(690,t=>{
          const size=Math.abs(Math.cos(t*Math.PI));
          a.root.position.copy(t<.5?from:to);
          target.root.position.copy(t<.5?to:from);
          a.model.scale.setScalar(size*a.size);
          target.model.scale.setScalar(size*target.size);
          for(const gate of gates)gate(t);
        });
      }else if(e.actionId==='opening-reaction'&&a&&target&&e.actorId==='silas'){
        const from=a.root.position.clone().add(V(0,.82,0)),to=target.root.position.clone().add(V(0,.74,0));
        const wake=burst(to,ice,1.14),pulse=haloAt(to.clone().add(V(0,-.6,0)),cyan);
        const core=glow(layer,...from,1.38,cyan,1);
        const yaw=a.model.rotation.y;
        a.model.rotation.y=Math.atan2(to.x-from.x,to.z-from.z);
        await play(520,t=>{
          a.setPose('cast',t);
          core.position.lerpVectors(from,to,clamp(t*2.7));
          core.material.opacity=1-t;
          wake(clamp((t-.3)*1.44));pulse(t);
        });
        a.model.rotation.y=yaw;a.setPose('idle');
      }else if(e.kind==='trip'){
        const grid=sculpt(layer,shine);
        for(const cell of e.tiles)ring(grid,pos(cell,.08),.44,cyan,.025,4);
        grid.build(false);
        const seals=e.tiles.map(t=>haloAt(pos(t,.1),cyan));
        await play(570,t=>{a.setPose('cast',t);for(const seal of seals)seal(t);});
        a.setPose('idle');
      }else if(['break','shield','impact','blast'].includes(e.kind)) {
        const color=e.kind==='shield'?cyan:e.kind==='break'?violet:e.kind==='impact'?amber:rose;
        const flashes=(e.tiles||[e.at]).map((tile,i)=>{
          const p=pos(tile,.35);
          const flash=burst(p,color,i?.65:1.04),wave=haloAt(pos(tile,.08),color);
          return t=>{flash(t);wave(t);};
        });
        await play(e.tiles?620:360,t=>flashes.forEach(f=>f(t)));
      }else if(e.kind==='tilt'&&e.tiles?.length) {
        await gravityWave(e,a);
      }else if(e===route) {
        if(reached<route.path.length-1)await travel(reached,route.path.length-1);
      }else if(e.kind==='move')await move(e);
      else if(e.kind==='damage'&&['collision','blast','gravity-tilt'].includes(e.actionId)){await play(235,t=>target.setPose('hit',t));target.setPose('idle');}
      else if(e.kind==='damage'||e.kind==='ward-intercept'||e.kind==='status'&&['blindness','counterspell','snare','dagger','rope-dart'].includes(e.actionId)) {
        const airborne=air&&reached>0&&reached<route.path.length-1?air.actor:null;
        await strike(e,snapshot,airborne);
      }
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
