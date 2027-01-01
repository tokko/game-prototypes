import * as T from '../vendor/three.module.min.js';
import {group,ball,bake,material} from './craft.js';
import {anatomy} from './anatomy.js';
import {bearing,clamp,HEIGHT,delta,dist} from './world.js';

const {sin,cos,PI}=Math, TAU=2*PI;
const vec=(...a)=>new T.Vector3(...a), along=vec(0,0,1);
function surface(parent,positions,paint,triangles){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(positions,3));
 g.setAttribute('paint',new T.BufferAttribute(paint,4));
 g.setIndex(new T.BufferAttribute(new Uint16Array(triangles),1));
 g.computeVertexNormals();
 const mesh=new T.Mesh(g,material);parent.add(mesh);
 return mesh
}
function skin(parent,key){
 const [p,c,i]=anatomy[key].map(s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0)).buffer);
 const rgb=new Uint8Array(c),paint=new Float32Array(rgb.length*4/3);
 for(let j=0;j<rgb.length;j+=3)paint.set([rgb[j]/255,rgb[j+1]/255,rgb[j+2]/255,8],j*4/3);
 return surface(parent,Float32Array.from(new Int16Array(p),v=>v*.0001),paint,new Uint16Array(i))
}
function stitch(indices,k,count){
 const b=k+1-(k%count===count-1?count:0);
 indices.push(k,b,k+count,b,b+count,k+count)
}
// Sections run from the collar down the spine, or from the shoulder to the cuff.
function drape(parent,rows,width,hem=false){
 const positions=[],paint=[],tris=[];
 rows.forEach(([z,r,h=r,y=0,dye=1],j)=>{
  for(let i=0;i<width;i++){
   const a=TAU*i/width,below=Math.max(0,-sin(a)),skirt=hem?clamp((z-.08)*2.1,0,1)*Math.min(1,r*5):0;
   const crease=sin(11*a+sin(4*z)+.4*sin(5*a))+.46*sin(21*a-2*z);
   const ripple=sin(z*89+2.7*sin(a*3+4*z));
   const fold=1+(.048+.04*skirt)*crease+.046*ripple;
   const tail=skirt*(.22*below*below+.019*sin(5*a)+.014*sin(12*a));
   positions.push(r*fold*cos(a),y+h*fold*sin(a)-tail,z+.009*sin(3*a+17*z)+skirt*.027*sin(7*a+.28*cos(i)));
   const shade=dye*(.82+.142*crease+.127*ripple+.066*sin(17*a))*(1-.19*skirt);
   paint.push(.211*shade,.245*shade,.243*shade,10);
   if(j+1<rows.length)stitch(tris,j*width+i,width)
  }
 });
 return surface(parent,new Float32Array(positions),new Float32Array(paint),tris)
}
function gown(root){
 const body=group(root);
 const cloth=drape(body,[
  [-.447,.066,.070,-.033,.57],[-.43,.101,.1,-.027,1.15],[-.414,.102,.107,-.02,.52],
  [-.383,.171,.129,-.01],[-.341,.224,.153],[-.259,.214,.166,.007],
  [-.178,.188,.161,.027],[-.115,.172,.143,.043],[-.082,.175,.146,.066],
  [-.04,.154,.139,.081],[.008,.164,.135,.099],[.05,.157,.129,.114,.64],
  [.074,.171,.14,.123,1.13],[.096,.168,.135,.132,.7],[.143,.187,.153,.14],
  [.202,.21,.172,.155],[.27,.233,.173,.161],[.34,.247,.179,.146],
  [.4,.264,.17,.134],[.49,.284,.178,.113],[.58,.289,.176,.086],[.645,.28,.175,.068],
  [.664,.277,.17,.062,1.23],[.683,.28,.174,.059,.62],
  [.653,.271,.162,.062,.38],[.525,.193,.129,.072,.17],[.31,.004,.004,.075,.08]
 ],72,true);
 // Each side of the hem rides on its own knee. The central pleats still hang
 // under gravity when the knees are at different heights.
 const g=cloth.geometry,points=g.attributes.position,rest=points.array.slice();
 const weights=new Float32Array(points.count),inv=new T.Quaternion(),knee=vec();
 g.boundingSphere=new T.Sphere(vec(),1.24);
 points.setUsage(T.DynamicDrawUsage);
 for(let i=0;i<points.count;i++){
  const u=clamp((points.getZ(i)-.13)/.37,0,1);
  weights[i]=u*u*(3-2*u)*clamp(Math.abs(points.getX(i))/.25,0,1)
 }
 function fit(legs){
  inv.copy(body.quaternion).invert();
  for(const limb of legs){
   if(!limb.leg)continue;
   knee.copy(limb.lower.position).sub(body.position).applyQuaternion(inv);
   const d=limb.d;
   for(let i=0;i<points.count;i++){
    const w=weights[i],j=i*3;
    if(!w||rest[j]*d<0)continue;
    const hem=clamp((rest[j+2]-.38)*3.3,0,1);
    points.setXYZ(i,rest[j]+w*(knee.x-d*(.17+.083*hem)),
     rest[j+1]+w*(knee.y-.106)-hem*.036,rest[j+2]+w*(knee.z-.56)-hem*.093)
   }
  }
  points.needsUpdate=true;g.computeVertexNormals()
 }
 return {body,fit}
}
function visage(root,key){
 const head=group(root);
 skin(head,key);
 for(const d of [-1,1]){
  const x=d*.0403;
  ball(head,0x8c8168,x,.0086,-.0832,.0387,.0387,.0387);
  ball(head,0x161310,x-.001,.01,-.101,.021,.021,.005);
  ball(head,0xeadaad,x-.003,.012,-.104,.004,.004,.002,6)
 }
 ball(head,0x0d090a,0,-.078,-.113,.069,.018,.02);
 ball(head,0x100f10,0,.052,.009,.221,.218,.255,8);
 bake(head);
 return head
}
// Wet locks follow the skull to the temples, then fall vertically even when she turns.
function hair(root,head){
 const count=94,steps=12,sides=4,locks=[],tris=[];
 const n=count*steps*sides,xyz=new Float32Array(n*3),paint=new Float32Array(n*4);
 let seed=21737;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let i=0;i<count;i++){
  const d=i%2?1:-1,fringe=i<7,a=fringe?.33+.48*rand():.72+2.45*rand();
  const x=d*sin(a),z=-cos(a),width=fringe?.0013+.0015*rand():.005+.012*rand()**2;
  const length=(fringe?.056:.342)+.344*rand(),wave=rand()*TAU;
  const crown=vec(.051*x,.141,.069*z),temple=vec(.114*x,.052,.142*z+.008);
  const fall=vec(.124*x,-.006,.146*z+.006);
  const part=vec(.096*x,.115,.111*z);
  if(a<1.46){
   crown.set(.017+.026*x,.126+.017*rand(),-.078);
   part.set(.081*x+.022,.048+.03*rand(),-.127+.016*Math.abs(x));
   temple.y-=d<0?.045:.012;
   temple.z-=.015;
   if(fringe){part.x+=.018;temple.x+=.018;fall.x+=.022}
  }
  locks.push({crown,part,temple,fall,length,wave,d,fringe,width});
  const tone=.038+.055*rand();
  for(let j=0;j<steps;j++)for(let s=0;s<sides;s++){
   const k=(i*steps+j)*sides+s;
   const shade=tone*(s===0?1.48:.75);
   paint.set([shade,shade*.95,shade*.93,9],4*k);
   if(j+1<steps)stitch(tris,k,sides)
  }
 }
 const mesh=surface(root,xyz,paint,tris),g=mesh.geometry;
 g.attributes.position.setUsage(T.DynamicDrawUsage);
 g.attributes.normal.setUsage(T.DynamicDrawUsage);
 g.boundingSphere=new T.Sphere(vec(0,-.32,0),.96);
 const p=vec(),q=vec(),r=vec(),brow=vec();
 let last=-1;
 return (t,sway,distant)=>{
  mesh.position.copy(head.position);
  if(distant&&t>=last&&t-last<1/24)return;
  last=t;
  let k=0;
  for(const {crown,part,temple,fall,length,wave,width,d,fringe} of locks){
   p.copy(crown).applyQuaternion(head.quaternion);
   brow.copy(part).applyQuaternion(head.quaternion);
   q.copy(temple).applyQuaternion(head.quaternion);
   r.copy(fall).applyQuaternion(head.quaternion);
   const drift=.026*sin(t*2.7+wave*.15)+sway-(fringe?.043*d:0),trail=.063+.043*sin(t*3+wave*.2);
   for(let j=0;j<steps;j++){
    const u=Math.max(j-3,0)/(steps-4),start=j===0?p:j===1?brow:j===2?q:r;
    const x=start.x*(1-.52*u)+u*(.019*sin(u*9+wave)+drift);
    const y=start.y-u*length;
    const z=start.z*(1-.36*u)+u*(.024*sin(wave+u*7)+trail);
    const w=width*(1-u*.94)*(1+.24*sin(u*12+wave));
    xyz[k++]=x+w;xyz[k++]=y;xyz[k++]=z;
    xyz[k++]=x;xyz[k++]=y;xyz[k++]=z+w*.69;
    xyz[k++]=x-w;xyz[k++]=y;xyz[k++]=z;
    xyz[k++]=x;xyz[k++]=y;xyz[k++]=z-w*.69
   }
  }
  g.attributes.position.needsUpdate=true;g.computeVertexNormals()
 }
}
function makeLimb(root,leg,d){
 const upper=drape(root,leg?
  [[-.1,.036],[-.04,.119],[.11,.139],[.34,.126],[.64,.114],[.84,.102],[.96,.098],[1.06,.091],[1.14,.067],[1.18,.012]]:
  [[-.15,.032],[-.08,.085],[.06,.104],[.23,.09],[.39,.082],[.52,.087],[.65,.079],[.73,.085],[.8,.075],[.85,.082],[.94,.072],[1.04,.07],[1.16,.038],[1.19,.005]],32);
 const lower=group(root);
 if(leg){
  const calf=skin(lower,'calf');
  calf.scale.set(-d,1/.458,1);calf.rotation.x=PI/2
 }else{
  drape(lower,[[-.16,.012],[-.1,.058],[.02,.08],[.14,.074],[.23,.081],[.32,.071],[.39,.076],[.47,.062],[.54,.071],[.58,.064],[.62,.067],[.654,.059,.059,0,.42],[.67,.055,.055,0,1.3],[.75,.054],[.768,.052,.052,0,.4],[.773,.003]],32);
  ball(lower,0x897964,0,0,.79,.087,.085,.511,8);
  ball(lower,0x796654,0,0,.953,.064,.059,.14,8);
  bake(lower)
 }
 const end=group(root);
 skin(end,leg?'foot':'hand');
 if(leg)ball(end,0x5f4e40,0,.009,.006,.07,.094,.084,8);
 bake(end);
 end.scale.x=leg?-d:d;
 return {leg,d,upper,lower,end,pin:vec(),planted:false}
}
function connect(part,a,b){
 const axis=b.clone().sub(a);
 part.position.copy(a);part.scale.z=axis.length();
 part.quaternion.setFromUnitVectors(along,axis.normalize())
}
// The forward diagonal reaches as the other bears weight. Keep each contact
// in world space through stance, releasing it early on tight patrol turns.
function poseLimb(limb,c,body,cycle,dive){
 const {leg,d,upper,lower,end,pin}=limb;
 const phase=(cycle+(d>0?.5:0)+(leg?.46:0)+.07)%1;
 const u=Math.max(0,(phase-.58)/.42),lift=sin(u*PI),reach=leg?0:dive*(d>0?.91:.39);
 const step=1.07*(phase-.29-u*u*(3-2*u));
 const ca=cos(c.yaw),sa=sin(c.yaw);
 let x=d*((leg?.31:.386)+.05*lift),z=(leg?.694:-.523)+step-.22*reach;
 const dx=pin.x-c.x,dz=pin.z-c.z,px=ca*dx+sa*dz,pz=-sa*dx+ca*dz;
 const planted=phase<.58&&reach<.01;
 if(planted&&limb.planted&&Math.hypot(px-x,pz-z)<.19){
  x=px;z=pz
 }else pin.set(c.x+ca*x-sa*z,0,c.z+sa*x+ca*z);
 limb.planted=planted;
 const y=HEIGHT-(leg?.082:0)-lift*(leg?.12:.16)-reach;
 end.position.set(x,y,z);
 end.rotation.set(-reach*.96+lift*(leg?-.27:.27),d*(leg?.46:-.48-.19*lift),d*lift*.15,'YXZ');
 const target=vec(0,leg?0:-.026,0).applyQuaternion(end.quaternion).add(end.position);
 const a=vec(d*(leg?.149:.184),leg?.137:.01,leg?.31:-.302).applyQuaternion(body.quaternion).add(body.position);
 const axis=target.clone().sub(a),length=axis.length();axis.normalize();
 const pole=leg?vec(d*.68,-1.08,-.57):vec(d*.73,-.95,.5);
 pole.addScaledVector(axis,-pole.dot(axis)).normalize();
 const bone=leg?.451:.371;
 const bend=Math.sqrt(Math.max(.003,bone*bone-length*length*.25));
 const joint=a.clone().lerp(target,.5).addScaledVector(pole,bend);
 connect(upper,a,joint);connect(lower,joint,target)
}

// One moving mesh for all the drips, including those from the trailing hem.
function rain(root){
 const drops=20,xyz=new Float32Array(drops*18),paint=new Float32Array(drops*24),tris=[];
 for(let i=0;i<drops;i++){
  const k=i*6;
  for(let j=0;j<6;j++)paint.set(j===0?[.72,.87,.94,6]:[.16,.22,.24,6],(k+j)*4);
  for(let j=0;j<4;j++)tris.push(k,k+1+j,k+1+(j+1)%4,k+5,k+1+(j+1)%4,k+1+j)
 }
 const mesh=surface(root,xyz,paint,tris),g=mesh.geometry;
 g.boundingSphere=new T.Sphere(vec(0,1.53,0),1.85);
 g.attributes.position.setUsage(T.DynamicDrawUsage);
 return (t,head,body)=>{
  for(let i=0;i<drops;i++){
   const a=(t*1.12+i*.237)%1,b=i%3?body:head;
   const x=b.x+(i%3?.18:.064)*sin(i*17),y=b.y-(i%3?.27:.49)-a*a*2.48;
   const z=b.z+(i%3?.44*cos(i*4)+.125:.045),w=.0032,h=.003+.03*a;
   xyz.set([x,y+h,z,x+w,y,z,x,y,z+w,x-w,y,z,x,y,z-w,x,y-h,z],18*i)
  }
  g.attributes.position.needsUpdate=true
 }
}
export function crawler(scene){
 const root=group(scene),{body,fit}=gown(root),head=group(root),swing=hair(root,head);
 const close=visage(head,'head'),far=visage(head,'distant');
 const collar=ball(root,0x413b32,0,0,0,.152,.147,1,8);
 const limbs=[false,true].flatMap(leg=>[-1,1].map(d=>makeLimb(root,leg,d)));
 const drip=rain(root);
 let lastTime,turn=0;
 return s=>{
  root.visible=!s.f;
  if(s.f)return;
  const c=s.crawler,t=s.t,cycle=c.stride/1.07,beat=TAU*cycle;
  const dive=sin(PI*s.lunge),sway=sin(beat),breath=sin(t*2.7);
  root.position.set(c.x,0,c.z);root.rotation.y=-c.yaw;
  body.position.set(.039*sway,2.822-.034*cos(2*beat)-.42*dive+.013*breath,0);
  body.rotation.set(-.04-.4*dive,.13*cos(beat+.4),.15*sway);
  head.position.set(.048*sway-.027,body.position.y-.196-.119*s.threat-.205*dive,-.547-.044*cos(beat));
  const target=clamp(delta(c.yaw,bearing(c,s.p)),-1.15,1.15);
  const limit=lastTime===undefined?PI:Math.max(0,t-lastTime)*4.5;
  turn+=clamp(target-turn,-limit,limit);lastTime=t;
  const distance=dist(c,s.p),tilt=-Math.atan2(head.position.y-1.6,Math.max(.26,distance-.55));
  close.visible=distance<4.6;far.visible=!close.visible;
  head.rotation.set(tilt-.085+.038*breath,turn,.64+.121*sin(t*1.65)+.07*sway,'YXZ');
  head.scale.setScalar(1.05);
  const neck=vec(0,-.045,-.347).applyQuaternion(body.quaternion).add(body.position);
  connect(collar,neck,head.position);collar.scale.z*=1.44;
  swing(t,-.042*sway,far.visible);
  for(const limb of limbs)poseLimb(limb,c,body,cycle,dive);
  fit(limbs);
  drip(t,head.position,body.position)
 }
}
