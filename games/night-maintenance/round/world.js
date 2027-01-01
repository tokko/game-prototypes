export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const bearing=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
export const HEIGHT=3.22;
export const jobs=[
 ['water','B1','Shut the main',0,-8,-7,'She follows metal on stone. Throw a washer down a different corridor. A steady beam in her eyes buys space.'],
 ['laundry','LB','Relamp both banks',0,-7,4,'The switches are on the machines. One dark bank is safe. Both dark and she comes running.'],
 ['mirror','312','Replace the tube',0,8.5,5,'Release both contacts. The door bolt buys time. The chain is on the right. Keep the glass in view until the blind drops.'],
 ['lift','L1','Test the lift',0,0,-12,'Ride upstairs. Look where the girl looks. If she stays on the landing, get out with her.'],
 ['rad','406','Stop the leak',1,-7,5,'Bind the wardrobe and hang the bell before wrenching. When the tie snaps, put the silver point through the shadow on the floor.'],
 ['pipes','512','Trace the knocking',1,-7,-6,'Sound both pipes. Stop. Shut the line that knocks by itself.'],
 ['vent','617','Renew the thyme',1,7,-6,'Loop a safety tie over the hook first. Work from the middle out.'],
 ['tenant','409','Verify the lockout',1,-5,10,'Ring 406 from the house phone. The fourth wing ends at 408. Feed a clove through the slot if two voices answer.'],
 ['patrol','C4','Seal the landing',1,6,5,'Use the live camera in C4 to spot the follower. Hang the beads on the pillar on its side of the hall. It changes sides when you turn to stare.']
];
export const levels=[0,1].map(f=>{
 const walls=[],solid=[],items=[],props=[];
 function box(x,z,w,d){return {x,z,w,d}}
 function wall(x,z,w,d){const b=box(x,z,w,d);walls.push(b);solid.push(b)}
 function prop(kind,x,z,w,d,rot=0){const b={...box(x,z,w,d),rot,kind};props.push(b);solid.push(b)}
 function point(id,x,y,z,label,time=.05){items.push({id,x,y,z,label,time})}
 for(const side of [-1,1]){
  wall(side*10,-.5,.18,23);wall(side*5.8,-11,8.4,.18);
  wall(side*1.6,-12.5,.15,3.15);
  for(const [a,b] of [[-11,-6.12],[-3.88,3.88],[6.12,8]])wall(side*2,(a+b)/2,.18,b-a);
  wall(side*3.85,8,3.7,.18);wall(side*9,8,2,.18);
  wall(side*3.85,0,3.7,.18);wall(side*9,0,2,.18);
 }
 wall(0,-14,3.36,.16);wall(0,11,20,.18);
 // The service bathroom has one entrance. Its door reflects in the east wall.
 if(!f){wall(6.85,0,2.4,.18);wall(6.85,8,2.4,.18)}
 for(const side of [-1,1])for(const z of [-4.94,5]){
  if(side===1&&z===5&&!f)continue;
  solid.push(box(3.04*side,z-side*.95,2.04,.11));
 }
 for(let i=0;i<3;i++)solid.push(box(i%2?.86:-.72,3.12-3.18*i,.39,.39));
 prop('panel',1.38,-12.48,.24,.68);
 point('lift',1.19,1.33,-12.42,'Call lift',.36);
 if(!f){
  prop('desk',-3.86,10.22,3.35,1.16);
  point('clock',-3.05,1,9.78,'File handover',1.3);
  point('aid',-5,1.15,9.77,'First aid',1.5);
  prop('shelf',4.5,10.45,3.4,.8);
  prop('table',-4.1,-9.96,2.8,1.13);
  prop('pump',-9.17,-7,1.31,4.7,Math.PI/2);
  point('main',-8.28,1.27,-7,'Turn stopcock',5.3);
  for(const i of [0,1]){
   const z=1.96+i*3.85;
   prop('washer',-9.06,z,1.46,3.23,Math.PI/2);
   point('bank'+i,-8.22,1.16,z,'Bank '+(i?'B':'A'),.34);
   point('tube'+i,-7.12,2.88,z,'Fit both tubes',2.45);
  }
  prop('basin',9.42,5,.97,3.64,-Math.PI/2);
  point('clip0',9.43,2.26,4.11,'Release left clip',2.4);
  point('clip1',9.43,2.26,5.78,'Replace tube',3.3);
  point('blind',9.32,1.58,6.42,'Pull blind',1.68);
  point('bolt',2.27,1.25,4.15,'Slide bolt',.38);
  prop('shelf',8.5,-10.39,2.55,.76);
  prop('cart',4.06,-2.2,1.46,.86);
  prop('radiator',5.22,.33,1.62,.4);
 }else{
  prop('wardrobe',-9.16,4.93,1.37,2.56,Math.PI/2);
  point('tie',-8.42,1.38,4.91,'Bind handles',1.33);
  point('bell',-8.39,1.05,5.26,'Hang brass bell',.75);
  point('pin',-7.53,.1,4.88,'Pin shadow with silver',1.02);
  prop('radiator',-4.3,.46,2.44,.55);
  point('fix',-4.27,.83,.88,'Turn wrench',5.8);
  prop('sink',-9.32,-5.43,1,3.5,Math.PI/2);
  for(const i of [0,1])point('pipe'+i,-8.62,1.02,-4.65-i*1.55,i?'Blue line':'Red line',.38);
  prop('table',-4.13,-9.91,2.4,1.2);
  prop('vent',9.58,-5.21,.56,2.52,-Math.PI/2);
  point('hook',9.12,2.23,-5.98,'Secure grille',.8);
  point('thyme',9.13,1.57,-5.21,'Change thyme',1.73);
  for(const i of [0,1])point('bind'+i,9.13,1.33,-5.86+1.3*i,'Fasten tie',.81);
  prop('false',-4.47,10.78,2.02,.37,Math.PI);
  point('key',-4.92,1.26,10.38,'Use master key',1.14);
  point('phone',-2.85,1.54,10.64,'Ring 406',1.08);
  point('garlic',-4.42,.85,10.27,'Post garlic',.84);
  prop('desk',9.12,4.85,1.22,3.35,-Math.PI/2);
  point('cctv',8.37,1.3,4.86,'Watch camera C4',.24);
  for(const i of [0,1])point('seal'+i,i?1.77:-1.77,1.45,-1,'Hang prayer beads',1);
  prop('cart',7.75,-9.82,1.46,.86);
  prop('shelf',4.5,10.43,3.4,.77,Math.PI);
 }
 return {walls,solid,props,items};
});
export const door={x:2,z:5,w:.18,d:2.24};
export function clear(a,b,boxes,pad=0){
 const dx=b.x-a.x,dz=b.z-a.z;
 for(const o of boxes){
  const wx=o.w*.5+pad,wz=o.d*.5+pad;
  if((a.x<o.x-wx&&b.x<o.x-wx)||(a.x>o.x+wx&&b.x>o.x+wx)||(a.z<o.z-wz&&b.z<o.z-wz)||(a.z>o.z+wz&&b.z>o.z+wz))continue;
  const x1=(o.x-wx-a.x)/(dx||1e-8),x2=(o.x+wx-a.x)/(dx||1e-8),z1=(o.z-wz-a.z)/(dz||1e-8),z2=(o.z+wz-a.z)/(dz||1e-8);
  if(Math.max(0,Math.min(x1,x2),Math.min(z1,z2))<=Math.min(1,Math.max(x1,x2),Math.max(z1,z2)))return false;
 }
 return true;
}
export function move(p,dx,dz,boxes){
 for(const axis of ['x','z']){
  p[axis]+=axis==='x'?dx:dz;
  for(const o of boxes){
   const x=p.x-o.x,z=p.z-o.z,w=o.w*.5+.27,d=o.d*.5+.27;
   if(Math.abs(x)<w&&Math.abs(z)<d)p[axis]=axis==='x'?o.x+Math.sign(x)*w:o.z+Math.sign(z)*d;
  }
 }
}
// A visibility graph around each doorway, shared by both roaming threats.
const nodes=[];
for(const x of [-6.83,0,6.83])for(const z of [-8,-5,-2,2,5,7,9.4])nodes.push({x,z});
const graphs=levels.map(l=>nodes.map(a=>nodes.map(b=>clear(a,b,l.walls,.42)?dist(a,b):Infinity)));
export function waypoint(a,b,f){
 const walls=levels[f].walls;
 if(clear(a,b,walls,.22))return b;
 const d=nodes.map(n=>clear(n,b,walls,.22)?dist(n,b):Infinity),seen=new Set();
 let best=Infinity,next=a;
 for(;;){
  let k=-1;
  for(let i=0;i<d.length;i++)if(!seen.has(i)&&d[i]<best&&(k<0||d[i]<d[k]))k=i;
  if(k<0)return next;
  seen.add(k);
  if(d[k]+dist(a,nodes[k])<best&&clear(a,nodes[k],walls,.22)){best=d[k]+dist(a,nodes[k]);next=nodes[k]}
  for(let i=0;i<d.length;i++)d[i]=Math.min(d[i],d[k]+graphs[f][i][k]);
 }
}
export function place(p,f){
 if(p.z<-10.95)return 'Service lift';
 if(p.z>8)return f?'North landing':'Security';
 if(Math.abs(p.x)<2.06)return f?'North wing':'Service hall';
 if(p.x<0)return p.z<0?f?'512 · Kitchen':'B1 · Pumps':f?'406 · Bedroom':'Laundry B';
 return p.z<0?f?'617 · Extractor':'Stores':f?'C4 · Security':'312 · Bathroom';
}
