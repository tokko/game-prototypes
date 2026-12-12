import * as T from 'three';
import {applyMotion} from '../motion.js';
import {arms, dress, fingers, legs} from './tailoring.js';
import {joint, paint, sculpt, TAU, V} from './sculpt.js';

const wardrobe = {
  // coat, accent, lining, hair, skin, stature
  silas:     [0x29354e,0x35405c,0x263552,0x2a1c24,0xe5ac8b,1.30],
  nilia:     [0x952b3b,0xf5dfbc,0x6a2330,0xb75526,0xffcfac,1.33],
  sylvara:   [0x292039,0x7a3a8b,0x54376b,0x21182f,0xf3beaa,1.17],
  lirien:    [0x32283f,0x693459,0x673859,0x211a29,0xffe6ec,1.22],
  vask:      [0x382d36,0xf7debf,0x801c35,0x352630,0xd69774,1.29],
  mercurial: [0x607d70,0xf4ead8,0x89aa84,0xede0d9,0xf4bcab,1.19],
  mook1:     [0x474256,0x64283a,0x702231,0x251d25,0xe2a684,1.02],
  mook2:     [0x412c36,0x952d43,0x7d2c3c,0x452a29,0xdeb89a,1.02],
};
const brass=0xe0b16a, belt=0x52342a, steel=0x9eaaba, silver=0xdce9f8;

function gear(hand, id, b, gems, glow) {
  if(id==='vask') {
    glow(hand,0,0,.074,.53,0xc340e5,.87);
    for(let i=0;i<8;i++) {
      const t=i*TAU/8,s=(i+1)*TAU/8;
      gems.rod([Math.sin(t)*.12,.04,Math.cos(t)*.12],[Math.sin(s)*.12,.04,Math.cos(s)*.12],.009,0xff85d1);
    }
    gems.oval(0,.039,0,.045,.067,.041,0xffb0e2);
  } else if(id==='nilia') {
    b.rod([0,0,-.94],[0,0,.86],.022,belt,.022);
    for(const z of [-.92,-.61,-.36,.06,.54,.67,.73]) b.rod([0,0,z],[0,0,z+.033],.035,brass);
      for(const s of [-1,1]) {
        const p=[[0,0,.63],[s*.164,0,.535],[s*.188,0,.63],[s*.181,0,.726],[s*.14,0,.824],[s*.067,0,.78],[0,0,.81]];
        const mid=[s*.104,.027,.69];
        for(let i=0;i<p.length;i++) {
          const a=p[i],q=p[(i+1)%p.length];
          b.face([a,q,mid],i%2?steel:silver);
          b.rod(a,q,.009,silver,.008,4);
        }
      }
      b.rod([0,0,.78],[0,0,.979],.041,silver,.002);
      gems.rod([0,0,-.92],[0,0,-.979],.019,0x93f8ff,.046);
      gems.rod([0,0,-.979],[0,0,-1.10],.046,0x48cbff,.001);
  } else if(id==='lirien') {
    const rope=t=>[-.087*t,-.113*t-.048*Math.sin(Math.PI*t),.478*t];
    for(let i=0;i<10;i++)b.rod(rope(i/10),rope((i+1)/10),.014,0x935975);
    const [x,y,z]=rope(1);
    const top=[x,y+.128,z], bottom=[x,y-.131,z];
    const corner=(i,s)=>[x+.109*Math.sin((i+s*.22)*TAU/6),y+s*.044,z+.109*Math.cos((i+s*.22)*TAU/6)];
    for(let i=0;i<6;i++) {
      const a=corner(i,1),c=corner(i+1,1),d=corner(i+1,-1),e=corner(i,-1);
      b.face([top,a,c],i%2?0x867c87:0x544957);
      b.face([a,e,c],0x53445b);b.face([e,d,c],0x352941);
      b.face([e,bottom,d],0x403041);
      for(const [p,q] of [[top,a],[a,c],[a,e],[e,d],[e,bottom]])b.rod(p,q,.0055,0xc0a88b,.0055,4);
    }
  } else if(id.startsWith('mook')) {
    gems.oval(0,0,.104,.05,.058,.052,0xffd185);
    glow(hand,0,0,.08,.51,0xff4529,1);
    for(let i=0;i<6;i++) gems.rod([0,0,.11],[Math.sin(i)*.111,Math.cos(i)*.117,.18],.012,0xff7c35,.001);
  } else {
    const green=id==='mercurial', dagger=id==='sylvara', length=dagger?.355:green?.968:.87;
    b.rod([0,0,-.124],[0,0,.09],.023,belt);
    b.rod([-.112,0,.086],[.112,0,.086],.021,brass);
    b.oval(0,0,-.128,.033,.033,.034,brass);
    const blade=green?gems:b;
    const root=[0,.026,.113], tip=[0,0,length];
    for(const s of [-1,1]) {
      const edge=[s*.044,0,.101];
      blade.face([root,edge,tip],green?0x5ff687:s>0?0xc1dbef:0xf5feff);
      blade.face([[0,-.022,.113],edge,tip],green?0x94ffc1:s>0?0xeaf0ff:0x8c9ec4);
    }
    if(green) {
      gems.rod(root,tip,.013,0xe0ffcb,.002);
      glow(hand,0,0,.54,.47,0x2eff71,.48);
    }
  }
}


// Guard poses use local directions (+Z forward). The rear and leading feet,
// wrist centres and pelvis height define the silhouette of each fighter.
const guards = {
  //          hip    right foot   left foot     right hand           left hand         lean
  silas:     [.685, [-.25,-.19],[.24,.238],  [-.321,-.068,-.044],[.264,-.027,.272], .06],
  nilia:     [.665, [-.22,.263],[.245,-.24], [.036,.025,.317],   [.224,-.076,-.023],.07],
  sylvara:   [.66,  [-.23,-.27],[.204,.267], [-.377,.108,-.343], [.224,.116,.408],  .16],
  lirien:    [.73,  [-.255,.16],[.208,-.139],[-.365,.298,.306],  [.321,-.054,-.031],.07],
  vask:      [.705, [-.241,.11],[.235,-.086],[-.457,.256,.229],  [.381,.186,.325], -.055],
  mercurial: [.641, [-.204,.298],[.187,-.281],[-.187,.086,.416], [.339,.035,-.299], .15],
  mook1:     [.681, [-.286,.166],[.231,-.124],[-.417,.181,.268], [.244,.045,.147],  .015],
  mook2:     [.692, [-.229,-.128],[.243,.173],[-.238,.01,.17],   [.427,.227,.221],  .01],
};
const down=V(0,-1,0);
function bend(upper,lower,end,endpoint,pole) {
  const axis=endpoint.clone().sub(upper.position), distance=axis.length();
  const a=-lower.position.y, b=-end.position.y;
  axis.normalize();
  const along=(distance*distance+a*a-b*b)/(2*distance);
  const height=Math.sqrt(Math.max(0,a*a-along*along));
  const hinge=pole.addScaledVector(axis,-pole.dot(axis)).normalize().multiplyScalar(height).addScaledVector(axis,along);
  upper.quaternion.setFromUnitVectors(down,hinge.clone().normalize());
  lower.quaternion.setFromUnitVectors(down,axis.multiplyScalar(distance).sub(hinge).normalize())
    .premultiply(upper.quaternion.clone().invert());
}

export function makeActor(parent, id, mat, shine, glow) {
  const outfit=wardrobe[id], skin=outfit[4], size=outfit[5];
  const high=id==='lirien', syl=id==='sylvara', nilia=id==='nilia', mage=id==='vask', mook=id.startsWith('mook');
  const root=joint(parent), model=joint(root), rig={};
  model.scale.setScalar(size);
  const hips=rig.hips=joint(model,0,.751), spine=rig.spine=joint(hips,0,.064);
  const head=rig.head=joint(spine,0,.386,.011);
  dress(rig,mat,id,outfit);

  const [hipHeight,rightFoot,leftFoot,rightHand,leftHand,lean]=guards[id];
  const across=V(...rightHand).sub(V(...leftHand)).normalize();
  const stance=[];
  for(const side of ['left','right']){
    const s=side==='right'?-1:1, armed=id==='mook2'?s===1:s===-1;
    const thigh=rig[side+'UpperLeg']=joint(hips,s*.078,0,0);
    const calf=rig[side+'LowerLeg']=joint(thigh,0,-.344);
    const foot=joint(calf,0,-.318);
    const arm=rig[side+'UpperArm']=joint(spine,s*.155,.293);
    const fore=rig[side+'LowerArm']=joint(arm,0,-.237);
    const hand=rig[side+'Hand']=joint(fore,0,-.226);
    legs(thigh,calf,foot,mat,id,outfit,s);
    arms(arm,fore,mat,id,outfit);
    const g=sculpt(hand,mat);
    fingers(g,id,s,nilia||syl||armed&&!mage&&!mook,skin);
    if(armed) {
      const magic=sculpt(hand,shine);
      gear(hand,id,g,magic,glow);
      magic.build(false);
    }else if(syl) {
      for(let j=0;j<2;j++) {
        const path=t=>[.012*j,.131*(Math.cos(t)-1),.072*Math.sin(t)+j*.014];
        for(let i=0;i<16;i++)g.rod(path(TAU*i/16),path(TAU*(i+1)/16),.008,belt,.008,5);
      }
    }
    g.build();
    const [x,z]=s===1?leftFoot:rightFoot;
    bend(thigh,calf,foot,V(x,(high||syl?.132:.096)-hipHeight,z),V(.43*s,0,1));
    foot.rotation.y=s*(z<0?.94:.14);
    foot.quaternion.premultiply(thigh.quaternion.clone().multiply(calf.quaternion).invert());
    bend(arm,fore,hand,V(...(s===1?leftHand:rightHand)),V(s*.69,-.47,-1));
    if(nilia) {
      hand.quaternion.setFromUnitVectors(V(0,0,1),across);
      hand.rotateZ(Math.PI/2);
    } else if(armed) {
      const pitch=mage||mook?-.7:syl?-.12:id==='silas'?.72:high?-.51:.24;
      const yaw=syl?-2.65:high?-.95:id==='silas'?-.04:.04;
      hand.rotation.set(pitch-lean,yaw,syl||id==='silas'?1.46:.35,'YXZ');
    } else hand.rotation.set(syl?-.16:-.31,.1*s,s*.11);
    hand.quaternion.premultiply(arm.quaternion.clone().multiply(fore.quaternion).invert());
    stance.push({foot,planted:foot.quaternion.clone()});
  }
  const turn=high?.23:syl?-.21:nilia?.11:id==='silas'?-.145:0;
  spine.rotation.set(lean,turn,high?.045:0,'YXZ');
  head.rotation.set(-lean-.34,high?-.15:syl?.17:nilia?.17:0,0,'YXZ');
  // Retarget the clip's idle deltas about the authored guard. Preserve the
  // source motion at full weight on attacks, casts, locomotion and falls.
  const rest=Object.entries(rig).map(([name,part])=>({name,part,pose:part.quaternion.clone()}));
  applyMotion(rig,'idle',0);
  for(const joint of rest) {
    joint.inverse=joint.part.quaternion.clone().invert();
    joint.weight=joint.name.includes('Leg')?.045:joint.name==='hips'?.14:joint.name==='head'?.65:.42;
  }
  const delta=new T.Quaternion(),identity=new T.Quaternion();
  let pose='idle', progress=0;
  function tick(time) {
    applyMotion(rig,pose,time+(id.length+id.charCodeAt(0))*.2,{progress});
    if(pose==='idle') {
      for(const {part,pose:guard,inverse,weight} of rest){
        delta.multiplyQuaternions(inverse,part.quaternion).slerp(identity,1-weight);
        part.quaternion.multiplyQuaternions(guard,delta);
      }
    }
    for(const {foot,planted} of stance)foot.quaternion.copy(pose==='idle'?planted:identity);
    model.position.y=pose==='fall'?-size*T.MathUtils.smoothstep(progress,.1,.49)*.63:pose==='idle'?(hipHeight-.751)*size:0;
  }
  return {root,model,rig,size,tick,setPose(name,t=0){pose=name;progress=t;}};
}

export function labelFor(unit, selected) {
  const map=paint(320,108,(ctx,w) => {
    ctx.textAlign='center';
    ctx.fillStyle=selected?'#d3fbff':'#fff7eb';
    ctx.font='bold 39px Georgia, serif';
    ctx.shadowColor='#080c22'; ctx.shadowBlur=9;
    ctx.strokeStyle='#10142c'; ctx.lineWidth=7;
    const text=unit.id.startsWith('mook')?'':unit.name;
    ctx.strokeText(text,w/2,50); ctx.fillText(text,w/2,50);
    ctx.fillStyle='#141328'; ctx.fillRect(70,65,180,25);
    ctx.shadowBlur=0;
    ctx.fillStyle='#4b3546'; ctx.fillRect(75,70,170,15);
    ctx.fillStyle=unit.side==='party'?'#6df895':'#ff5169';ctx.fillRect(75,70,170*unit.hp/unit.maxHp,15);
    if(unit.mindSeized||unit.stunned||unit.offBalance||unit.blinded) {
      ctx.translate(43,76); ctx.rotate(Math.PI/4);
      ctx.fillStyle='#2e153f'; ctx.fillRect(-18,-18,36,36);
      ctx.strokeStyle=unit.mindSeized?'#e393ff':'#ffcb71'; ctx.lineWidth=4; ctx.strokeRect(-15,-15,30,30);
      ctx.fillStyle=ctx.strokeStyle; ctx.fillRect(-7,-7,14,14);
    }
  });
  const label=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false,transparent:true}));
  label.renderOrder=12;
  return label;
}
