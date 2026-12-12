import * as T from 'three';
import {applyMotion} from '../motion.js';
import {joint, paint, sculpt, TAU, V} from './sculpt.js';

const wardrobe = {
  // coat, accent, lining, hair, skin, stature
  silas:     [0x232b44,0x35405c,0x263552,0x2a1c24,0xe5ac8b,1.08],
  nilia:     [0xb62d3d,0xf5dfbc,0x7d1d32,0xc45c28,0xffcfac,1.07],
  sylvara:   [0x292039,0x7a3a8b,0x54376b,0x21182f,0xf3beaa,1.01],
  lirien:    [0x32283f,0x753c68,0x673859,0x211a29,0xffe6ec,1.08],
  vask:      [0x41232c,0xf7debf,0x801c35,0x352630,0xd69774,1.12],
  mercurial: [0x607d70,0xf4ead8,0x89aa84,0xede0d9,0xf4bcab,1.02],
  mook1:     [0x474256,0x64283a,0x702231,0x251d25,0xe2a684,.93],
  mook2:     [0x412c36,0x952d43,0x7d2c3c,0x452a29,0xdeb89a,.95],
};
const brass=0xe0b16a, boots=0x291e2b, belt=0x52342a, steel=0x9eaaba, silver=0xdce9f8;

function braid(b, hair, length, thickness, x) {
  for (let i=0;i<11;i++) {
    const t=i/10, r=(1-t*.54)*thickness;
    const px=x + Math.cos(i*Math.PI)*r*.23 + .12*t, y=.12 - length*t, z=-.121 - t*.19;
    b.oval(px,y,z,r,.07,r*.9,i===9?brass:hair,7);
    if(i===10) b.rod([px,y,z],[px+.03,y-.11,z-.04],r,hair,.004);
  }
}

function hairAndFace(b, id, skin, hair) {
  const high = id==='lirien', loose = id==='sylvara'||id==='mercurial';
  b.bands([[.005,.047,.049,0,.03],[.045,.082,.084,0,.036],[.12,.106,.1,0,.015],[.192,.101,.1],[.22,.075,.078]],skin,10);
  b.rod([0,.086,.117],[0,.098,.144],.016,skin,.009);
  for (const s of [-1,1]) {
    const ear = id==='sylvara';
    b.rod([s*.09,.093,.003],[s*(ear?.163:.118),ear?.148:.12,-.018],.028,skin,.009);
    b.oval(s*.045,.107,.112,.017,.007,.006,high?0xb7e951:0x352631,6);
    b.rod([s*.028,.128,.116],[s*.07,.134,.098],.005,0x54322f,.007);
    if(id==='nilia') {
      for(let i=0;i<9;i++){
        const a=i*TAU/9, c=(i+1)*TAU/9;
        b.rod([s*.048+.036*Math.cos(a),.106+.035*Math.sin(a),.122],[s*.048+.036*Math.cos(c),.106+.035*Math.sin(c),.122],.005,0x674433,.005,4);
      }
    }
  }
  b.oval(0,.177,-.019,.129,.109,.13,hair,11);
  const shaggy = id==='silas'||id==='vask'||id==='mook1';
  for(let i=0;i<10;i++) {
    const a=TAU*i/10, x=.101*Math.sin(a), z=.104*Math.cos(a);
    if (high && x<-.05) continue;
    const fore=z>.06;
    const endY=fore?.135:(shaggy?.06:-.004);
    b.rod([x,.212,z],[x+.033,endY+.027*Math.sin(i*9),z-.025],shaggy?.049:.041,hair,.012);
    if(loose&&!fore) {
      let p=[x,.138,z-.067];
      for (let k=1;k<=5;k++) {
        const q=[x+.024*Math.cos(i+k*2)+.052*k,.14-k*.105,z-.097-k*.034];
        b.rod(p,q,.045,k>3&&id==='sylvara'?0x974496:hair,k===5?.008:.044);
        p=q;
      }
    }
  }
  if(high||id==='nilia') braid(b,hair,high?.65:.57,high?.066:.072,high?.05:0);
  if(id==='vask') b.oval(0,.036,-.151,.092,.084,.085,hair);
  if(id==='nilia') b.rod([-.018,.107,.13],[.018,.107,.13],.005,brass);
}

function coatTails(b,id,coat,accent,lining) {
  const high=id==='lirien'||id==='sylvara', nilia=id==='nilia', short=id==='mook2';
  const low=short?-.27:id==='sylvara'?-.35:-.5;
  if(!high) {
    for(let i=0;i<12;i++){
      const angle=(i+1)*TAU/14, next=angle+TAU/14;
      const at=(a,h,r,s)=>[Math.sin(a)*r,h,Math.cos(a)*r*.77-s];
      const tail=(a)=>at(a,low+.105*Math.cos(a)+.045*Math.sin(3*a),.313,.075);
      const color=nilia&&(i<2||i>9)?accent:(i===0||i===11||id==='mercurial')?accent:i%3===0?lining:coat;
      const p=at(angle,.056,.129,0), q=at(next,.056,.129,0);
      b.face([p,q,tail(next),tail(angle)],color);
      b.rod(tail(angle),tail(next),.006,brass,.006,4);
      if(i===0||i===11||i===6) b.rod(p,tail(angle),.007,brass,.005,4);
    }
  }
  for(const s of [-1,1]) {
    const d = high?.59:.43, tint = high||nilia||id==='vask'?lining:coat;
    const flare=id==='sylvara'&&s<0?.225:.066;
    const p=[-.089,.014,s*.128], q=[.089,.014,s*.128], r=[flare,-d*.84,s*.162], t=[-flare,-d*.84,s*.162], tip=[0,-d,s*.184];
    b.face([p,q,r,tip,t],tint);
    b.rod(r,tip,.005,brass); b.rod(tip,t,.005,brass);
    b.rod([0,-.045,s*.146],[0,-d*.78,s*.181],.007,brass,.003);
  }
}

function gear(hand, id, b, gems, glow) {
  if(id==='vask') {
    glow(hand,0,0,.074,.53,0xc340e5,.87);
    for(let i=0;i<8;i++) {
      const t=i*TAU/8,s=(i+1)*TAU/8;
      gems.rod([Math.sin(t)*.12,.04,Math.cos(t)*.12],[Math.sin(s)*.12,.04,Math.cos(s)*.12],.009,0xff85d1);
    }
    gems.oval(0,.039,0,.045,.067,.041,0xffb0e2);
  } else if(id==='nilia') {
    b.rod([0,0,-.70],[0,0,.86],.022,belt,.022);
    for(const z of [-.68,-.46,.08,.54,.67,.73]) b.rod([0,0,z],[0,0,z+.033],.035,brass);
      for(const s of [-1,1]) {
        const p=[[0,0,.63],[s*.17,0,.535],[s*.198,0,.617],[s*.201,0,.748],[s*.14,0,.824],[s*.067,0,.78],[0,0,.81]];
        const mid=[s*.104,.027,.69];
        for(let i=0;i<p.length;i++) {
          const a=p[i],q=p[(i+1)%p.length];
          b.face([a,q,mid],i%2?steel:silver);
          b.rod(a,q,.009,silver,.008,4);
        }
      }
      b.rod([0,0,.78],[0,0,.979],.041,silver,.002);
      gems.rod([0,0,-.68],[0,0,-.755],.019,0x93f8ff,.046);
      gems.rod([0,0,-.755],[0,0,-.882],.046,0x48cbff,.001);
  } else if(id==='lirien') {
    const pts=[[0,0,0],[-.086,-.072,.125],[-.114,-.16,.258],[-.15,-.21,.41],[-.17,-.22,.482]];
    for(let i=1;i<pts.length;i++) b.rod(pts[i-1],pts[i],.016,0x9b6b8a);
    const [x,y,z]=pts.at(-1);
    b.bands([[y-.122,.026,.026,x,z],[y-.039,.118,.118,x,z],[y+.044,.118,.118,x,z],[y+.114,.037,.037,x,z]],0x625771,6);
    for(let i=0;i<6;i++) {
      const a=i*TAU/6;
      b.rod([x,y-.122,z],[x+.119*Math.sin(a),y-.04,z+.119*Math.cos(a)],.008,brass);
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

export function makeActor(parent, id, mat, shine, glow) {
  const [coat, accent, lining, hair, skin, size] = wardrobe[id];
  const high=id==='lirien', syl=id==='sylvara', witch=high||syl, nilia=id==='nilia', mage=id==='vask', mook=id.startsWith('mook');
  const root=joint(parent), model=joint(root), rig={};
  model.scale.setScalar(size);
  const hips=rig.hips=joint(model, 0,.665), spine=rig.spine=joint(hips,0,.068);
  const head=rig.head=joint(spine,0,.385);
  const h=sculpt(head,mat), torso=sculpt(spine,mat), waist=sculpt(hips,mat);
  hairAndFace(h,id,skin,hair);
  h.build();
  torso.bands([[-.097,.147,.106],[.015,.122,.091],[.094,.109,.088],[.222,.173,.129],[.298,.176,.089],[.34,.097,.075]],witch?skin:nilia?steel:coat,10);
  torso.bands([[.305,.084,.079],[.424,.065,.061]],skin);
  if(witch) {
    torso.bands([[.142,.142,.118],[.221,.179,.139],[.255,.179,.127]],high?lining:coat);
    for(const s of [-1,1]) {
      if(syl) torso.face([[s*.152,.214,.073],[s*.078,.206,.143],[-s*.089,.376,.071],[-s*.043,.363,.072]],coat);
      else torso.rod([s*.127,.232,.093],[s*.12,.316,-.031],.011,coat);
    }
    if(high) {
      for(let i=0;i<32;i++) {
        const rope=t=>[.139*Math.sin(t),.012+.012*t,.109*Math.cos(t)];
        torso.rod(rope(i*.39),rope((i+1)*.39),.014,0x966176);
      }
      torso.rod([-.128,.089,.092],[.107,.351,.099],.019,0x966176);
    }
  } else {
    torso.bands([[.291,.145,.098],[.345,.139,.11],[.376,.116,.107]],nilia||id==='mook2'?lining:coat);
    for (const s of [-1,1]) {
    const x=s*.133;
    torso.face([[x,.32,.067],[s*.06,.33,.109],[0,.115,.126],[x,.247,.104]],mage?lining:id==='silas'?steel:accent);
    torso.rod([x,.321,.079],[0,.121,.133],.008,brass,.006);
    if(nilia) {
      torso.face([[0,.35,-.11],[x,.28,-.063],[x*2.55,-.482,-.348],[0,-.585,-.419]],coat);
      torso.face([[0,.34,-.123],[x*.87,.26,-.091],[0,-.254,-.33]],accent);
      torso.face([[x*1.04,.26,-.071],[x*.81,.264,-.107],[x*1.75,-.421,-.388],[x*2.36,-.476,-.368]],accent);
    }
    }
    if(mage||id==='mercurial')torso.face([[-.056,.34,.084],[.062,.332,.092],[0,.083,.151]],accent);
    torso.oval(0,.22,.134,.025,.031,.013,brass);
  }
  torso.build();
  waist.bands([[-.073,.143,.089],[.04,.132,.102]],coat);
  waist.bands([[.012,.145,.111],[witch?.048:.078,.14,.109]],witch?boots:belt);
  waist.box(0,.048,.113,.077,.057,.024,brass);
  coatTails(waist,id,coat,accent,lining);
  if(high||id==='sylvara') {
    for(let i=0;i<18;i++) {
      const a=i*TAU/18,c=(i+1)*TAU/18;
      waist.rod([.151,.007+.107*Math.cos(a),.099*Math.sin(a)],[.151,.007+.107*Math.cos(c),.099*Math.sin(c)],.014,0x996953);
    }
  }
  waist.build();
  for(const side of ['left','right']){
    const s=side==='right'?-1:1;
    const thigh=rig[side+'UpperLeg']=joint(hips,s*.091,0,0);
    const calf=rig[side+'LowerLeg']=joint(thigh,0,-.31);
    const arm=rig[side+'UpperArm']=joint(spine,s*.178,.276);
    const fore=rig[side+'LowerArm']=joint(arm,0,-.247);
    const hand=rig[side+'Hand']=joint(fore,0,-.265);
    const t=sculpt(thigh,mat), c=sculpt(calf,mat), a=sculpt(arm,mat), f=sculpt(fore,mat), g=sculpt(hand,mat);
    t.bands([[-.329,.061,.061],[-.201,.077,.078],[-.09,.091,.088],[.013,.079,.081]],witch?skin:0x30293b);
    if(witch) {
      t.bands([[-.33,.066,.066],[-.184,.084,.082]],boots);
      t.bands([[-.188,.086,.084],[-.174,.086,.084]],0x694866);
    }
    t.build();
    c.bands([[-.306,.048,.052],[-.258,.049,.054],[-.107,.073,.075],[.029,.064,.071]],nilia?steel:boots);
    c.bands([[-.048,.074,.08],[-.026,.072,.077]],nilia?silver:belt);
    c.oval(0,-.309,.047,.063,.052,.11,boots);
    if(witch) c.rod([0,-.294,-.03],[0,-.372,-.048],.022,boots,.009);
    if(syl)c.box(0,-.343,.084,.102,.049,.12,boots);
    c.build();
    a.bands([[-.256,.048,.052],[-.118,.069,.069],[-.03,.076,.073],[.022,.065,.064]],witch?skin:coat);
    if(syl) {
      for(let i=0;i<10;i++) for(const d of [-1,1]) {
        const lace=t=>[.078*Math.sin(t),-.204+t*.019,.078*Math.cos(t)];
        const p=lace(i*.65),q=lace((i+1)*.65);
        a.rod([p[0],p[1]+.072,p[2]],[q[0],q[1]+.072+.042*d,q[2]],.012,coat);
      }
      a.oval(0,0,0,.084,.061,.077,coat);
    }else if(!high){
      a.bands([[-.066,.088,.084],[-.045,.096,.094],[.009,.095,.089],[.052,.051,.056]],nilia?steel:coat);
      a.bands([[-.063,.093,.093],[-.049,.101,.099]],nilia?silver:brass);
    }else a.oval(0,0,0,.074,.077,.077,skin);
    a.build();
    f.bands([[-.256,.045,.046],[-.145,.056,.057],[-.042,.059,.059],[.019,.051,.05]],mook||witch?skin:coat);
    if(!syl) {
      f.bands([[-.245,.049,.051],[mook?-.119:-.046,.072,.066]],nilia||id==='silas'?steel:boots);
      f.bands([[-.212,.055,.056],[-.196,.057,.058]],brass);
    }
    f.build();
    g.oval(0,-.019,.009,.047,.061,.05,id==='silas'||mook||syl?skin:boots);
    if(high) for(let j=0;j<4;j++) g.rod([(j-1.5)*.021,-.054,0],[(j-1.5)*.025,-.111,.015],.012,steel,.002);
    if(s===-1) {
      const magic=sculpt(hand,shine);
      gear(hand,id,g,magic,glow);
      magic.build(false);
    }
    g.build();
  }
  const stance=[];
  function aim(part,x,y,z,weight) {
    stance.push({part,target:new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ')),weight});
  }
  // The source guard is a very low crouch. Bias it toward each costume's
  // ready stance while retaining the original breathing and weight shifts.
  aim(hips,0,0,0,.91);
  aim(spine,mage?-.13:-.015,0,0,.87);
  aim(head,-.16,.045,0,.87);
  aim(rig.leftUpperLeg,-.42,.09,.3,.92);
  aim(rig.rightUpperLeg,.19,.04,-.29,.91);
  aim(rig.leftLowerLeg,.26,0,0,.95);
  aim(rig.rightLowerLeg,.09,0,0,.94);
  aim(rig.rightUpperArm,mage?-.72:-.09,.075,mage?-.66:-.31,.71);
  aim(rig.rightLowerArm,-.67,-.05,0,.73);
  aim(rig.leftUpperArm,mage?-.87:-.39,-.13,mage?.68:.41,.7);
  aim(rig.leftLowerArm,-.38,.26,0,.65);
  const grip=new T.Quaternion().setFromEuler(new T.Euler(mage?-1.49:nilia?-.34:.22,mage?.18:.02,nilia?Math.PI/2:.23,'YXZ'));
  const wrist=new T.Quaternion();
  let pose='idle', progress=0;
  function tick(time) {
    applyMotion(rig,pose,time+(id.length+id.charCodeAt(0))*.2,{progress});
    if(pose==='idle') {
      for(const {part,target,weight} of stance)part.quaternion.slerp(target,weight);
      wrist.copy(hips.quaternion).multiply(spine.quaternion).multiply(rig.rightUpperArm.quaternion).multiply(rig.rightLowerArm.quaternion);
      rig.rightHand.quaternion.copy(wrist.invert().multiply(grip));
    }
    model.position.y=pose==='fall'?-size*T.MathUtils.smoothstep(progress,.1,.49)*.56:pose==='idle'?-.065:0;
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
