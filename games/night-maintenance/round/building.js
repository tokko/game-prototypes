import * as T from '../vendor/three.module.min.js';
import {group,box,ball,cyl,ring,rod,label,glow,bake} from './craft.js';
import {levels,HEIGHT,clamp} from './world.js';
const Pi=Math.PI,iron=0x323331,brass=0xc39a52,red=0xb53f24,cream=0xd6c6a9,wood=0x78462e;
function sconce(p,x,y,z,rot){
 const g=group(p,x,y,z);g.rotation.y=rot;
 box(g,brass,0,0,.026,.26,.4,.06,4);
 ball(g,0xffdb91,0,.015,.145,.31,.38,.32,6);
 for(const a of [-.11,.1])ring(g,iron,0,a,.146,.14,.069).rotation.x=Pi/2;
 glow(g,0,0,.25,0xffb33e,2.4,.53)
}
function lamp(p,x,y,z){
 const g=group(p,x,y,z);
 box(g,iron,0,.065,0,.39,.11,1.63,4);
 for(const a of [-.095,.095])rod(g,0xeaffed,[a,0,-.74],[a,0,.74],.046,6);
 for(const a of [-.75,.75])box(g,0x9a9583,0,.018,a,.35,.146,.072,4);
 glow(g,0,-.083,0,0xb6fff4,2.45,.24);return g
}
function pipe(g,x,y,z,len,r=.096,axis='y',color=0x8f4129){
 const o=group(g,x,y,z);
 if(axis==='z')o.rotation.x=Pi/2;
 if(axis==='x')o.rotation.z=Pi/2;
 cyl(o,color,0,0,0,r,len,4);
 for(let i=-len/2+.24;i<len/2;i+=1.36)cyl(o,iron,0,i,0,r*1.22,.066,4);
}
function wheel(g,x,y,z,c){
 const o=group(g,x,y,z);
 ring(o,c,0,0,0,.224,.128);ball(o,brass,0,0,0,.11,.11,.14,4);
 for(let i=0;i<3;i++)box(o,c,0,0,0,.434,.036,.048,4).rotation.z=i*Pi/3;
 rod(o,iron,[0,0,-.26],[0,0,0],.06);return o
}
function leaves(g,x,y,z){
 for(let i=-7;i<=7;i++){
  rod(g,0x84834c,[0+x,y,z],[x+i*.084,y+.08*Math.sin(i),z+.04],.012);
  for(let j=0;j<4;j++)ball(g,0x71833a,x+i*.084,y-.052+j*.036,z+.05,.125,.043,.043).rotation.z=Math.sin(i*3+j)*.87;
 }
}
function blade(g,x,y,z,w=1.8,h=2.53){
 box(g,wood,x,y,z,w,h,.102,3);
 for(const a of [-1,1])box(g,0x44291d,x+a*w*.43,y,z+.065,.062,h-.02,.04,3);
 for(const a of [-.43,.43])box(g,0x44291d,x,y+a*h,z+.063,w-.1,.08,.04,3);
 for(const a of [-.24,.24])box(g,0x693b29,x,y+a*h,z+.061,w*.73,h*.34,.02,3);
 box(g,brass,x+w*.35,y-.16,z+.105,.088,.29,.04,4);
 box(g,brass,x+w*.31,y-.1,z+.165,.235,.047,.067,4)
}
function claws(parent,x,y,z,rotation){
 const o=group(parent,x,y,z);o.rotation.y=rotation;
 const fingers=[];
 for(const a of [-1,1]){
  const palm=group(o,a*.55,0,0);
  ball(palm,0x92755f,0,0,0,.33,.15,.32,7);
  rod(palm,0x897163,[0,.09,-.75],[0,0,0],.083,7,1.22);
  bake(palm);
  for(let i=0;i<5;i++){
   const joint=group(palm,(i-2)*.059,0,.074),length=i===0?.12:.17+.068*Math.sin(i*.82);
   rod(joint,0x9d8169,[0,.035,0],[(i-2)*.034,.022,length],.039,7,.82);
   rod(joint,0x846656,[(i-2)*.034,.022,length],[(i-2)*.045,-.121,length+.088],.031,7,.67);
   rod(joint,0x34211c,[(i-2)*.045,-.121,length+.088],[(i-2)*.04,-.2,length+.069],.023,4,.03);
   bake(joint);fingers.push(joint)
  }
 }
 return (t,reach)=>{
  o.visible=reach>0;o.position.x=x+Math.sin(rotation)*reach;
  for(const [i,f] of fingers.entries())f.rotation.x=.16+.39*Math.sin(i*1.8+t*4);
 }
}
function furniture(g,b,f,d){
 const o=group(g,b.x,0,b.z);o.rotation.y=b.rot;
 const model=(x,y,z)=>{const a=group(d.root,b.x,0,b.z);a.rotation.y=b.rot;return group(a,x,y,z)};
 switch(b.kind){
 case 'radiator':
  for(let x=-b.w*.44;x<b.w*.46;x+=.115)box(o,cream,x,.58,0,.087,.83,.31,4);
  for(const a of [.23,.93])pipe(o,0,a,0,b.w+.23,.059,'x',cream);
  if(f)d.rad=wheel(model(0,0,0),.7,.93,.29,red);
  break;
 case 'pump':
  for(const x of [-1.46,0,1.46]){
   pipe(o,x,1.61,0,3.22,.19);cyl(o,iron,x,1.28,0,.24,.46);
   ball(o,iron,x,2.01,.22,.46,.46,.12);ball(o,cream,x,2.01,.25,.41,.41,.12);
   box(o,iron,x,2.06,.32,.018,.17,.025).rotation.z=.44;
  }
  d.main=wheel(model(0,0,0),0,1.27,.48,red);
  d.main.scale.setScalar(1.66);label(o,'B1   •   MAIN',0,2.56,.235,1.25,.28);
  break;
 case 'washer':
  for(const x of [-.76,.76]){
   box(o,0xbac2b8,x,.71,0,1.46,1.38,1.32,4);
   box(o,iron,x,1.23,.669,1.36,.27,.055,4);
   for(const a of [-.45,-.26,.06])ball(o,cream,x+a,1.25,.727,.105,.105,.08,4);
   box(o,0xffc365,x+.46,1.24,.708,.15,.087,.04,6);
   ball(o,0x162e32,x,.608,.666,.84,.84,.116,4);
   ring(o,iron,x,.608,.695,.439,.21);ring(o,0x939fa1,x,.608,.74,.39,.065);
  }
  label(o,b.z>3?'B  /  II':'A  /  I',0,1.59,.48,.68,.22);
  break;
 case 'basin':
 case 'sink':
  box(o,0x665245,0,.87,-.065,3.1,.135,.72,3);
  for(const a of [-1.42,1.42])box(o,wood,a,.45,0,.09,.92,.6,3);
  ball(o,0xe2dbbe,0,.94,.13,1.43,.25,.78,2);
  rod(o,brass,[0,1,0],[0,1.31,0],.036);
  rod(o,brass,[0,1.31,0],[0,1.31,.27],.034);
  for(const x of [-1.26,-1.02,1.18]){cyl(o,x<0?0xa38545:0x9eb18a,x,1.06,0,.075,.22);cyl(o,iron,x,1.195,0,.04,.055)}
  if(f)for(const i of [0,1]){
   const x=i?.78:-.78;
   pipe(o,x,1.36,-.21,2.72,.079,'y',brass);
   d['pipe'+i]=wheel(model(0,0,0),x,1.24,.22,i?0x246cc0:red)
  }
  break;
 case 'vent':
  box(o,iron,0,1.7,-.15,2.27,1.65,.3,4);
  for(let i=-5;i<=5;i++)box(o,0x87806a,0,1.68+.13*i,.01,2.23,.036,.07,4);
  d.fan=model(0,1.7,.056);
  for(let i=0;i<3;i++)ball(d.fan,0x867659,0,0,0,1.31,.22,.056,4).rotation.z=i*Pi/3;
  ring(o,iron,0,1.71,.096,.686,.054);
  rod(o,brass,[-1,1.33,.16],[1,1.33,.16],.043);
  d.herbs=model(0,1.33,.2);leaves(d.herbs,0,0,.012);bake(d.herbs);
  for(const i of [0,1])d['bind'+i]=box(model(0,0,0),iron,i?.45:-.45,1.33,.35,.053,.31,.08);
  break;
 case 'cart':
  box(o,0xbc811b,0,.54,0,1.3,.74,.76,4);box(o,iron,0,.93,0,1.42,.09,.84);
  for(const side of [-.53,.53])ball(o,iron,side,.155,.27,.265,.265,.13);
  rod(o,wood,[.45,.82,0],[.77,2.13,.14],.032);
  for(let i=0;i<3;i++){cyl(o,[cream,0x447f72,0xb28145][i],-.44+i*.26,1.14,0,.11,.37);cyl(o,iron,-.44+i*.26,1.35,0,.064,.08)}
  break;
 case 'desk':case 'table':
  box(o,wood,0,.87,0,3.3,.136,1.12,3);
  for(const side of [-1.38,1.38])box(o,0x4c4035,side,.43,0,.44,.86,.92,3);
  for(let i=0;i<4;i++)box(o,cream,.86,.952+i*.01,-.14,.36,.009,.49).rotation.y=i*.26;
  if(b.kind==='desk'){
   box(o,0x25231f,0,1.39,0,1.33,.91,.72,4);
   const monitor=model(0,1.4,f?.37:-.37);
   if(!f)monitor.rotation.y=Pi;
   d.screen=monitor;
   if(!f){
    box(o,0x8a3327,-1.13,1.1,0,.53,.31,.44,4);
    for(const a of [0,Pi/2])box(o,cream,-1.13,1.1,-.231,.21,.05,.024).rotation.z=a;
    label(o,'HANDOVER',.98,.888,-.58,1.07,.23,Pi)
   }
  }
  break;
 case 'shelf':
  for(const a of [-1.19,1.19])box(o,iron,a,1.32,0,.078,2.64,.59,4);
  for(let i=0;i<4;i++){
   box(o,wood,0,.23+.69*i,0,2.42,.076,.6,3);
   for(let j=0;j<5;j++)box(o,[0x574737,0x977546,0x927c5d][(j+i)%3],-.93+j*.46,.48+.69*i,0,.41,.39,.46,3)
  }break;
 case 'wardrobe':
  box(o,0x321f18,0,1.39,-.07,2.54,2.78,1.24,3);
  box(o,0x1d1011,0,1.4,.57,2.37,2.6,.06);
  for(const a of [-1,1]){
   const leaf=model(1.19*a,0,.64);d[a<0?'left':'right']=leaf;
   blade(leaf,-.6*a,1.37,0,1.175,2.57);box(leaf,brass,-1.048*a,1.34,.16,.054,.52,.082,4);bake(leaf)
  }
  for(const i of [0,1])d['tie'+i]=box(model(0,0,0),0x111314,0,1.23+i*.23,.87,.41,.051,.041,4);
  d.bell=model(0,1.1,.886);cyl(d.bell,brass,0,0,0,.123,.19,4,.32);ball(d.bell,brass,0,-.089,0,.071,.091,.071);
  d.eye=model(0,1.63,.628);ball(d.eye,0xfddd92,0,0,0,.25,.17,.142,6);ball(d.eye,0x190b00,0,0,.071,.063,.151,.02);
  d.pin=model(0,.35,1.72);box(d.pin,0xc0c6c8,0,0,0,.052,.7,.035,4);box(d.pin,cream,0,.14,0,.35,.048,.045,4);
  break;
 case 'false':
  blade(o,0,1.3,.045);label(o,'409',0,2.05,.17,.71,.24);
  box(o,brass,0,.83,.16,.72,.16,.04,4);box(o,iron,0,.83,.185,.64,.06,.02);
  box(o,cream,-1.6,1.53,.03,.35,.63,.24,4);box(o,iron,-1.64,1.53,.18,.124,.54,.12,4);
  break;
 case 'panel':
  box(o,iron,0,1.45,0,.2,1.22,.44,4);
  for(let i=0;i<5;i++)ball(o,i===(f?1:3)?0xffc561:brass,-.1,1+i*.21,0,.08,.132,.132,i===(f?1:3)?6:4)
 }
}
export function landing(scene,f){
 const root=group(scene),g=group(root),d={root:group(root)};
 box(g,0x535f5b,0,-.055,-1.5,20.2,.11,25,5);
 box(g,0xa39d88,0,HEIGHT+.058,-1.5,20.2,.115,25,1);
 for(const {x,z,w,d:depth} of levels[f].walls){
  box(g,f?0x4c4940:0x28514b,x,.729,z,w,1.46,depth,1);
  box(g,f?0xbfa487:0xbeb9a4,x,2.336,z,w,1.77,depth,1);
  for(const [y,h] of [[.09,.18],[1.44,.048],[3.14,.135]])box(g,0x423a2b,x,y,z,w+.036,h,depth+.036,3)
 }
 for(const x of [-1.57,1.57])pipe(g,x,2.91,-1.4,18.55,.087,'z',x<0?0x80362a:iron);
 for(const z of [-6,0,6])lamp(g,0,3.04,z);
 for(const a of [-1,1]){
  for(const z of [-4.94,5]){
   const o=group(g,2*a,0,z);o.rotation.y=-a*Pi/2;
   for(const side of [-1,1])box(o,wood,1.09*side,1.37,0,.09,2.74,.26,3);
   box(o,wood,0,2.95,0,2.24,.55,.24,3);
   const name=a<0?z<0?f?'512':'B1  •  PUMPS':f?'406':'LAUNDRY B':z<0?f?'617':'STORES':f?'C4  •  CCTV':'312';
   label(o,name,0,2.89,.14,1.64,.32);
   sconce(o,-1.52,2.15,.12,0);
   if(!(a>0&&z>0&&!f)){
    const leaf=group(o,-1.04,0,0);leaf.rotation.y=1.48;
    blade(leaf,1.02,1.34,0,2.06,2.63)
   }
  }
  for(const z of [-10.2,-2.62,2.49,7.46]){
   const o=group(g,a*1.874,0,z);o.rotation.y=-a*Pi/2;
   box(o,iron,0,1.06,0,.19,.3,.04,4);box(o,cream,0,1.06,.033,.077,.122,.043,4)
  }
  for(const x of [3.7,6.76,8.65]){
   box(g,0x658fab,x*a,2.06,-10.88,1.48,1.29,.041,6);
   for(let j=0;j<=5;j++)box(g,0x253539,x*a-.74+j*.295,2.06,-10.84,.041,1.36,.06,4);
   for(let j=0;j<=4;j++)box(g,0x2e4548,x*a,1.422+j*.32,-10.838,1.55,.04,.06);
  }
  if(a<0&&!f){
   d.bank0=group(d.root);d.bank1=group(d.root);
   lamp(d.bank0,-7.12,3,1.96);lamp(d.bank1,-7.12,3,5.81);bake(d.bank0);bake(d.bank1)
  }else lamp(g,6.5*a,3,4.35);
  lamp(g,6.55*a,3,-5.27);
  sconce(g,9.82*a,2.35,3.36,-a*Pi/2);
  sconce(g,9.82*a,2.32,-7.65,-a*Pi/2);
  sconce(g,3.89*a,2.48,10.81,Pi);
  const car=group(g);
  box(car,wood,a*1.473,1.54,-12.5,.071,3.03,2.99,3);
  pipe(car,a*1.29,.98,-12.52,2.7,.044,'z',brass);
  box(car,iron,1.48*a,1.43,-10.93,.19,2.86,.24,4);
  d['gate'+a]=box(d.root,0x7d8179,a*2.15,1.4,-11.05,1.47,2.83,.08,4);
 }
 box(g,wood,0,1.42,-13.85,3.06,2.83,.12,3);
 box(g,iron,0,2.99,-10.98,3.25,.44,.28,4);
 label(g,'LIFT   •   '+(f?'NORTH':'SERVICE'),0,2.97,-10.817,1.81,.32);
 label(g,f?'SERVICE   ↑':'NORTH   ↑',0,1.96,-13.74,1.74,.38);
 label(g,'PRESS PANEL   →',0,1.48,-13.74,1.55,.25);
 lamp(g,0,2.92,-12.43);
 label(g,f?'NORTH WING':'SECURITY',0,2.28,10.842,2.15,.42,Pi);
 for(let i=0;i<3;i++){
  const z=3.12-3.18*i,x=i%2?.86:-.72;
  cyl(g,0x957e57,x,.207,z,.194,.403,4,1.22);
  cyl(g,0x283e42,x,.418,z,.224,.018,5);
  ring(g,0xc0ad86,x,.43,z,.24,.046).rotation.x=Pi/2;
 }
 for(const b of levels[f].props)furniture(g,b,f,d);
 if(f){
  d.crawlOut=claws(d.root,-9.41,.63,-5.43,Pi/2);
  d.grip=claws(d.root,9.64,1.64,-5.21,-Pi/2);
  d.drops=Array.from({length:6},()=>ball(d.root,0xc0e1dc,-3.56,0,.84,.026,.097,.026,4));
  d.pool=ball(d.root,0x284247,-3.56,.009,1.05,1.83,.012,1.26,5);
  for(const a of [-1,1]){
   const o=group(g,a*1.86,1.46,-1);o.rotation.y=-a*Pi/2;
   box(o,wood,0,0,0,.38,.54,.093,3);ball(o,brass,0,.04,.099,.085,.097,.14);
   label(o,a>0?'EAST':'WEST',0,.46,.075,.65,.21);
  }
  d.beads=group(d.root,0,1.46,-1);
  for(let i=0;i<25;i++)ball(d.beads,brass,0,.232*Math.cos(i*.251)-.2,.08*Math.sin(i*.251),.039,.049,.05);
  bake(d.beads)
 }else{
  box(g,0x38695e,9.867,1.61,4,.038,3.19,7.83,2);
  box(g,brass,9.815,1.84,5,.084,1.51,2.71,4);
  pipe(g,9.598,2.693,5,2.91,.083,'z',brass);
  rod(g,0xeaffee,[9.47,2.4,3.93],[9.47,2.4,6.07],.043,6);
  for(let i=0;i<27;i++)ball(g,brass,9.43,2.68-i*.043,6.42,.037,.04,.04);
  d.door=group(d.root,2,0,3.93);blade(d.door,1.067,1.34,0,2.14,2.65);bake(d.door);
  d.bolt=box(d.root,brass,2.19,1.25,4.11,.12,.068,.47,4);
  d.shutter=box(d.root,0x927c55,9.59,2.6,5,.046,1,2.74,7);
  d.rail=box(d.root,iron,9.555,2.6,5,.047,.048,2.74,4);
  for(const i of [0,1])d['clip'+i]=box(d.root,red,9.42,2.34,i?5.83:4.15,.13,.24,.106,4);
 }
 bake(g);
 function animate(s){
  const closed=s.travel?clamp(Math.min(4.8-s.travel,s.travel)*1.8,0,1):0;
  for(const a of [-1,1])d['gate'+a].position.x=a*(2.18-1.45*closed);
  if(!f){
   d.door.rotation.y=-Pi/2*s.door;d.bolt.position.z=s.locked?4.01:4.18;d.bolt.visible=s.door>.76;
   d.shutter.scale.y=.035+s.blind*1.58;d.shutter.position.y=2.61-d.shutter.scale.y/2;d.rail.position.y=2.59-d.shutter.scale.y;
   for(const i of [0,1]){d['clip'+i].rotation.x=1.55*(s.prog['clip'+i]||0);d['bank'+i].visible=!(s.banks&(1<<i))}
   d.main.rotation.z=-8*(s.prog.main||0)
  }else{
   d.grip(s.t,s.done.includes('vent')?0:s.herb?.5+Math.min(.5,s.watch/(s.hook?25:8)):.17);
   d.crawlOut(s.t,s.done.includes('pipes')?0:s.pipes===3?.79+s.glare*.13:s.pipes?.64:.3);
   d.drops.forEach((v,i)=>{v.visible=!s.done.includes('rad');v.position.y=.87*(1-((s.t*.93+i*.16)%1)**2)});
   d.pool.visible=!s.done.includes('rad');
   d.fan.rotation.z=s.herb&&!s.done.includes('vent')?0:s.t*3;
   d.herbs.visible=s.herb;
   for(const i of [0,1]){
    d['bind'+i].visible=!!(s.fastened&(1<<i));
    d['tie'+i].visible=s.ties>i;
    d['pipe'+i].rotation.z=s.hot===i&&s.glare?Math.sin(s.t*66)*.125:0;
   }
   d.bell.visible=s.bell;d.bell.rotation.z=Math.sin(s.t*9)*(s.breach&&!s.pinned?.48:.03);
   d.eye.visible=s.breach&&!s.pinned;d.pin.visible=s.pinned;
   d.left.rotation.y=d.eye.visible?-.38-.09*Math.sin(s.t*3):0;d.right.rotation.y=-d.left.rotation.y;
   d.beads.position.x=s.side*1.72;d.beads.visible=s.done.includes('patrol');
   d.rad.rotation.z=-6*(s.prog.fix||0);
  }
 }
 return {root,animate,monitor:d.screen}
}
