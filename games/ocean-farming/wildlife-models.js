import * as THREE from 'three';

const tau=Math.PI*2;
const sides=[-1,1];
const black=0x101b23, ivory=0xffefc5;

// Sweep elliptical sections along a spine. Transport the side axis around bends
// so claws, flippers and long curved necks keep their cross section.
export class Skin {
  positions=[]; colors=[]; triangles=[]; motion=[];
  tube(path,paint,n=8,flex=null) {
    const p=new THREE.Vector3(),axis=new THREE.Vector3(),up=new THREE.Vector3();
    const side=new THREE.Vector3(),color=new THREE.Color();
    const start=this.positions.length/3;
    for (let i=0;i<path.length;i++) {
      const row=path[i], a=path[Math.max(0,i-1)], b=path[Math.min(i+1,path.length-1)];
      axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
      if (!i) side.crossVectors(axis,Math.abs(axis.y)>.94 ? new THREE.Vector3(1,0,0) : new THREE.Vector3(0,1,0));
      up.crossVectors(side,axis).normalize();
      side.crossVectors(axis,up).normalize();
      const f=i/(path.length-1);
      const bend=flex?.(f,i,row) ?? [0,0,0,0];
      for (let j=0;j<n;j++) {
        const c=Math.cos(j*tau/n),s=Math.sin(j*tau/n);
        p.fromArray(row).addScaledVector(up,c*row[3]).addScaledVector(side,s*(row[4] ?? row[3]));
        this.positions.push(p.x,p.y,p.z);
        color.set(typeof paint==='function' ? paint(f,c,s,i,j) : paint);
        color.multiplyScalar(.94+.06*c);
        this.colors.push(color.r,color.g,color.b);
        this.motion.push(...bend);
        if (!i) continue;
        const v=start+(i-1)*n+j,w=start+(i-1)*n+(j+1)%n;
        this.triangles.push(v,w,v+n,w,w+n,v+n);
      }
    }
  }
  oval(x,y,z,w,h,d,color,flex,n=8) {
    this.tube(Array.from({length:7},(_,i)=>{
      const a=i*Math.PI/6, r=Math.max(.012,Math.sin(a));
      return [x-w*Math.cos(a),y,z,h*r,d*r];
    }),color,n,flex);
  }
  finish() {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    g.setAttribute('stroke',new THREE.Float32BufferAttribute(this.motion,4));
    g.setIndex(this.triangles);
    g.computeVertexNormals();
    return g;
  }
}

function dolphin() {
  const b=new Skin();
  const back=0x384f67, flank=0x739bb0, light=0xe0e8d8;
  const fluke=()=>[0,.34,0,-1.7];
  b.tube([[-1.42,.01,0,.03,.044],[-1.22,0,0,.09,.055],[-1,0,0,.114,.075],[-.7,.025,0,.163,.136],
    [-.4,.02,0,.218,.204],[-.12,.01,0,.256,.238],[.16,0,0,.267,.248],[.39,.012,0,.247,.233],
    [.59,.018,0,.222,.21],[.77,.028,0,.206,.187],[.89,.02,0,.165,.152],[.96,-.021,0,.096,.112],
    [1.01,-.065,0,.062,.083],[1.24,-.064,0,.041,.045],[1.28,-.056,0,.008,.01]],
    (f,c,s,i)=>c<-.44 || i>10 && c<-.14 ? light : c>.31+.22*Math.sin(f*11) ? back :
      Math.abs(c+.18)<.13 && i>7 ? 0x375261 : flank,20,(f,i,[x])=>[0,.34*Math.max(0,-x/1.42)**1.65,0,1.2*x]);
  b.tube([[-.17,.175,0,.176,.065],[-.22,.29,0,.113,.048],[-.26,.381,0,.079,.031],
    [-.345,.467,0,.045,.02],[-.445,.516,0,.003]],back,10);
  for(const k of sides) {
    b.tube([[-1.31,0,0,.05,.15],[-1.38,.006,k*.17,.038,.16],[-1.46,.01,k*.34,.02,.09],
      [-1.59,.015,k*.5,.002]],back,10,fluke);
    b.tube([[.41,-.09,.16*k,.065,.087],[.31,-.147,.3*k,.047,.132],[.16,-.215,.43*k,.03,.076],
      [.005,-.25,.515*k,.002]],back,10,f=>[0,.045*f,0,.5]);
    b.oval(.772,.004,k*.184,.029,.023,.012,black);
    b.oval(.78,.011,k*.196,.007,.006,.003,ivory);
    b.tube([[.75,-.074,.167*k,.004],[.89,-.099,k*.137,.01],[1.02,-.087,k*.078,.008],[1.24,-.074,k*.043,.004]],black,5);
  }
  b.oval(.48,.244,0,.038,.009,.048,black);
  return b.finish();
}

function tuna() {
  const b=new Skin(), navy=0x21425d, lemon=0xffc938;
  b.tube([[-.87,.01,0,.034,.033],[-.74,0,0,.051,.041],[-.53,.009,0,.095,.075],[-.29,.016,0,.176,.124],
    [-.05,.021,0,.219,.153],[.24,.017,0,.228,.159],[.42,.015,0,.196,.137],[.6,0,0,.118,.10],[.73,-.032,0,.017,.024]],
    (f,c)=>c>.29 ? navy : c>.05 ? 0x38718e : c>-.1 ? 0xd7c576 : c>-.55 ? 0x94c4d2 : 0xe2efee,16,
    f=>[0,0,.18*(1-f)**2,-3*f]);
  for (const k of sides) {
    b.tube([[-.82,0,0,.036,.035],[-.85,k*.085,0,.044,.09],[-.94,k*.206,0,.025,.06],[-1.07,k*.34,0,.003]],
      lemon,8,f=>[0,0,.18+f*.08,.32*f]);
    b.tube([[-.19,.166*k,0,.05,.041],[-.31,.25*k,0,.067,.028],[-.56,.31*k,0,.002]],lemon,7);
    b.tube([[.31,0,k*.133,.055,.035],[.15,-.039,k*.25,.052,.082],[-.14,-.095,k*.34,.002]],navy,8);
    for(let i=0;i<5;i++){
      const x=-.38-i*.073,y=(.14-i*.022)*k;
      b.tube([[x,y,0,.029],[x-.05,y+.041*k,0,.001]],lemon,5,f=>[0,0,.05+i*.013,-.6]);
    }
    b.oval(.526,.041,k*.115,.045,.04,.012,ivory);
    b.oval(.53,.04,k*.123,.033,.031,.011,black);
    b.tube([[.46,-.108,k*.104,.003],[.398,.01,k*.144,.008],[.45,.107,k*.11,.003]],0x285777,6);
  }
  b.tube([[.098,.177,0,.142,.046],[.06,.256,0,.073,.03],[-.045,.356,0,.002]],navy);
  return b.finish();
}

function manta() {
  const b=new Skin(), ink=0x152838, spot=0x6a9da4;
  b.tube([[-2.65,.025,0,.004],[-1.69,.035,0,.017],[-.75,0,0,.038],[-.48,0,0,.11,.23],[0,.02,0,.22,.46],
    [.53,.04,0,.227,.52],[.81,.03,0,.115,.39],[.83,.012,0,.055,.33]],(f,c)=>c<-.33 ? 0xc3e6e2 : ink,14,
    f=>[0,0,.23*(1-f)**3,f*3]);
  for (const k of sides) {
    b.tube([[.1,.016,.23*k,.17,.80],[.103,.013,.59*k,.149,.64],[.02,.04,.86*k,.107,.52],
      [-.14,.1,1.24*k,.063,.382],[-.31,.15,1.61*k,.04,.22],[-.58,.22,2.1*k,.002]],
      (f,c,s,i)=>c<-.4 ? 0xd7eddf : i<3 && Math.abs(s)>.62 && c>.36 ? spot : ink,14,
      f=>[0,.78*f**1.5,0,-1.45*f]);
    b.tube([[.63,.02,k*.35,.105,.148],[.85,.013,k*.424,.096,.119],[1.03,-.065,k*.392,.08,.074],
      [1.22,-.047,k*.33,.019]],(f,c)=>c<0 ? 0xabc8bf : ink);
    b.oval(.657,.116,.45*k,.066,.056,.049,black);
  }
  b.tube([[-.54,.09,0,.076],[-.59,.21,0,.046],[-.64,.29,0,.003]],ink);
  return b.finish();
}

function turtle(land) {
  const b=new Skin(), h=land ? .32 : .19;
  const ochre=land ? 0xc69653 : 0xe7bd69, brown=land ? 0x5d4029 : 0x4c422a;
  const skin=land ? 0x987040 : 0x669875;
  const y=land ? .183 : 0;
  b.oval(0,y-.006,0,.47,.091,.337,(f,c)=>c<-.23 ? 0xdeba72 : ochre,null,16);
  // Raised scutes follow the dome. Narrow seams separate the vertebral and lateral plates.
  const at=(u,v)=>{
    const a=u*Math.PI*2;
    return [.477*v*Math.cos(a),y+h*Math.sqrt(Math.max(0,1-v*v)),.354*v*Math.sin(a)];
  };
  for (let row=0; row<3;row++) {
    const count=[5,10,19][row],r0=[0,.44,.84][row],r1=[.44,.84,1][row];
    for (let i=0;i<count;i++) {
      const u=(i+row*.36)/count, first=b.positions.length/3;
      for(let j=0;j<=4;j++) for(let k=0;k<=4;k++) {
        const r=r0+(r1-r0)*j/4;
        const point=at(u+k/(count*4),r);
        const edge=!j||!k||j===4||k===4;
        if(!edge) point[1]+=.011;
        b.positions.push(...point);
        const c=new THREE.Color(edge ? brown : j===2 && k===2 ? ochre : (i+row)%3 ? 0x957038 : 0x7d602f);
        b.colors.push(c.r,c.g,c.b); b.motion.push(0,0,0,0);
        const t=first+j*5+k;
        if(j*k) b.triangles.push(t-6,t-5,t,t-6,t,t-1);
      }
    }
  }
  const neck=land ? .24 : .095;
  const lift=f=>[0,.018*f,0,.4];
  b.tube([[.28,y,0,.092],[.45,y,0,.079],[.51,neck,0,.083],[.57,neck+.012,0,.104,.099],[.66,neck,0,.082],
    [.707,neck-.025,0,.038],[.71,neck-.044,0,.006]],(f,c,s,i,j)=>c<-.39 || i>4 ? ivory :
      (i*3+j)%5===0 ? 0x374b38 : skin,12,lift);
  for (const k of sides) {
    b.oval(.618,neck+.031,k*.084,.024,.024,.013,black,()=>lift(.7));
    b.oval(.626,neck+.04,k*.095,.007,.006,.004,ivory,()=>lift(.7));
    for (const front of sides) {
      const angle=k*front<0 ? Math.PI : 0;
      if (land) {
        b.tube([[front*.245,y,k*.15,.093],[front*.288,.13,k*.271,.078],[front*.312,.044,k*.298,.057],
          [front*.309,.014,k*.3,.052,.067]],(f,c,s,i,j)=>j%2 ? skin : 0x755338,8,
          f=>[.068*f,.016*f,0,angle]);
        b.oval(front*.309+.022,.025,k*.3,.074,.032,.066,skin,()=>[.068,.016,0,angle],6);
      } else {
        const path=front>0 ? [[.27,0,.18,.062,.09],[.35,-.033,.32,.058,.143],[.33,-.073,.53,.039,.127],
          [.213,-.113,.71,.023,.084],[.087,-.134,.838,.002]] :
          [[-.243,0,.15,.06,.105],[-.38,-.035,.316,.044,.11],[-.52,-.088,.398,.028,.08],[-.58,-.09,.398,.004]];
        b.tube(path.map(([x,y,z,h,w])=>[x,y,z*k,h,w]),(f,c,s,i,j)=>c<-.3 ? ivory :
          (i+j*2)%4 ? skin : 0x254638,10,f=>[.091*f,(front>0 ? .31 : .084)*f,0,-f*.85+front]);
      }
    }
  }
  return b.finish();
}


// Separate carapaces and gait cycles for lateral shore crabs and long-tailed lobsters.
function shellfish(lobster,land) {
  const b=new Skin(), red=land ? 0xdf5225 : lobster ? 0xb54b24 : 0x27738b;
  const dark=land ? 0x862b21 : lobster ? 0x652627 : 0x284652;
  const tip=land ? 0xffb346 : lobster ? 0xff9f58 : 0x91cfbd;
  b.oval(0,.098,0,lobster ? .224 : .119,.084,lobster ? .097 : .168,
    (f,c,s,i,j)=>c<-.39 ? 0xe7b87a : i===2 && j%3===0 ? tip : c<0 ? dark : red,null,12);
  for(const k of sides) {
    const x=lobster ? .174 : .08;
    b.tube([[x,.132,k*.048,.013],[x+.023,.177,k*.062,.012]],red,6);
    b.oval(x+.023,.178,k*.062,.019,.018,.017,black,null,6);
    for(let i=0;i<4;i++) {
      const t=(i-1.6)/1.8,z=lobster ? .07 : .12;
      const foot=(.28+.058*(1-t*t))*k;
      b.tube([[t*.094,.082,z*k,.02],[t*.146,.109,foot*.72,.024],[t*.17,.081,foot*.9,.014],
        [t*.206,.004,foot,.003]],(f,c,s,i)=>i===1 ? red : i===2 ? tip : dark,6,
        f=>[lobster ? .042*f : 0,.024*f,land || !lobster ? .048*f*k : 0,(i%2)*Math.PI+k*1.6]);
    }
    const claw=(f)=>[.018*f,.017*f,0,k];
    b.tube([[x*.65,.084,k*.086,.032],[x+.048,.105,k*.19,.027],[x+.122,.12,k*.184,.045],
      [x+.173,.138,k*.127,.046],[x+.189,.142,k*.064,.006]],(f,c,s,i)=>i>2 ? tip : red,8,claw);
    b.tube([[x+.139,.136,k*.161,.023],[x+.199,.151,k*.153,.025],[x+.222,.15,k*.09,.003]],tip,7,
      f=>[.018,.017,0,k]);
    if (lobster) {
      b.tube([[.179,.136,k*.031,.009],[.304,.19,k*.057,.007],[.47,.224,k*.126,.004],[.695,.16,k*.216,.001]],
        0xffb65d,5,f=>[0,.05*f*f,.068*k*f*f,k*1.4]);
      b.oval(-.48,.06,k*.049,.103,.024,.067,red);
    }
  }
  if(lobster) for(let j=0;j<6;j++)
    b.oval(-.18-.048*j,.092-j*.005,0,.061,.063-j*.004,.089-j*.006,(f,c,s,i)=>i===1 ? tip : i===2 ? dark : red,null,8);
  return b.finish();
}

function clam() {
  const b=new Skin();
  for(const k of sides) {
    const path=[],lip=[];
    for (let i=0;i<=36;i++){
      const a=i/36, x=(a-.5)*.6, r=Math.sin(a*Math.PI)**.56, fold=.5+.5*Math.sin(5.5*tau*a);
      path.push([x,.069+.058*r,k*(.014+(.081+.042*fold)*r),(.037+.113*r)*(.78+.18*fold),.012+.052*r]);
      lip.push([x,.089+(.106+.055*fold)*r,k*(.01+(.054+.059*fold)*r),.006+.038*r,.008+.058*r]);
    }
    b.tube(path,(f,c,s,i)=>c>.16 ? 0xf1dfbc : i%7<2 ? 0x7f5946 : 0xc49961,8);
    b.tube(lip,(f,c,s,i,j)=>c<-.18 ? 0x10253c : (i*3+j)%7===0 ? 0x4fe0dd : i%6===1 ? 0x241d72 : 0x1273a6,
      10,f=>[0,.012,k*.019,1.3*f]);
  }
  b.oval(0,.175,0,.264,.04,.113,0x1e3558);
  return b.finish();
}

function snail() {
  const b=new Skin();
  b.oval(0,.032,0,.156,.036,.058,0x9b7750);
  b.oval(-.038,.106,0,.098,.091,.086,0x8e532b);
  for (const k of sides) {
    const helix=[];
    for (let i=0;i<=36;i++) {
      const f=i/36,a=2.21*tau*f,r=.079*(1-f);
      helix.push([-.039+Math.cos(a)*r,.106+Math.sin(a)*r,k*(.038+.06*f),.029*(1-f)+.004]);
    }
    b.tube(helix,(f,c,s,i)=>i%6===0 ? 0xf6d492 : i%6===1 ? 0x834023 : 0xd38c41,6);
    b.tube([[.087,.041,.01*k,.012],[.139,.091,.033*k,.006],[.163,.111,k*.04,.005]],0x684733,6,
      f=>[0,.015*f,k*.013*f,k]);
  }
  return b.finish();
}

function cucumber() {
  const b=new Skin(),path=[];
  for(let i=0;i<15;i++) {
    const h=.077*Math.sin(Math.PI*i/14)**.31+.004;
    path.push([-.29+.041*i,.061,.074*Math.sin(i*.29),h,h*1.2]);
    for(let j=-2;j<=2;j++) {
      if(!i || i===14 || (i+j)%3===1) continue;
      const [x,y,z]=path[i],a=j*.61+.18*Math.sin(i*17+j);
      b.tube([[x,y+.86*h*Math.cos(a),z+h*Math.sin(a),.019],
        [x+.008,y+(h+.032)*Math.cos(a),z+(h+.046)*Math.sin(a),.003]],(f)=>f ? 0xffc252 : 0x8a3919,5);
    }
  }
  b.tube(path,(f,c,s,i,j)=>(i+j*7)%5===0 ? 0xf0a336 : (i+j)%3===0 ? 0x8b3c23 : 0x582526,12);
  return b.finish();
}

function moray() {
  const b=new Skin();
  const spot=(f,c,s,i,j)=>c<-.6 ? 0xd3c674 : ((i*11+j*5+i*j)%13<4 ? 0x262b18 : (i+j)%4 ? 0x8c9541 : 0xe4c854);
  const nose=()=>[0,.035,.068,.95];
  const neck=[];
  for(let i=0;i<30;i++) {
    const t=i/29;
    neck.push([-.55+t*1.02,.04+.47*t-.052*Math.sin(t*tau),.096*Math.sin(7*t),.072+.035*t,.079+.019*t]);
  }
  b.tube(neck,spot,14,f=>[0,.035*f,.068*f,f*.95]);
  b.tube([[.41,.486,.048,.095,.098],[.51,.537,.056,.106,.106],[.62,.565,.048,.089,.092],[.703,.572,.043,.063,.078],
    [.815,.536,.037,.021,.044],[.862,.516,.031,.003]],spot,14,nose);
  b.tube([[.487,.477,.049,.067,.081],[.57,.448,.04,.041,.066],[.695,.432,.032,.029,.067],
    [.785,.428,.03,.008,.038]],0xdacc91,10,f=>[0,.035+f*.036,.068,.95]);
  for(const k of sides) {
    b.oval(.666,.586,.045+.085*k,.026,.023,.013,0xffe98a,nose);
    b.oval(.672,.585,.045+.096*k,.013,.016,.009,black,nose);
    for(let j=0;j<6;j++) b.tube([[.63+j*.032,.508,.038+.052*k,.009],[.624+j*.032,.479+j*.002,.038+.052*k,.001]],ivory,5,nose);
  }
  // An exposed lip of basalt surrounds the den.
  for(const [x,z,r] of [[-.27,0,.39],[.017,-.188,.24],[.14,.236,.245],[-.18,.16,.28]]) {
    const start=b.positions.length;
    b.oval(x,r*.17,z,r,.79*r,r*.93,(f,c,s,i,j)=>c>.3 ? (i+j)%4 ? 0x626755 : 0xa5795a : 0x393d37,null,8);
    for(let i=start;i<b.positions.length;i+=3) {
      const [u,v,w]=b.positions.slice(i,i+3);
      b.positions[i]+=.036*Math.cos(u*46+v*26);
      b.positions[i+1]+=.049*Math.sin(w*39+u*26);
    }
  }
  return b.finish();
}

function gull(flying) {
  const b=new Skin(),snow=0xfffaeb,grey=0x9fb7cd,wing=0x2d3747,beak=0xf5a234;
  const y=flying ? 0 : .21;
  b.tube([[-.345,y+.04,0,.017,.112],[-.217,y+.018,0,.057,.091],[-.082,y,0,.105,.112],[.058,y,0,.122,.114],
    [.16,y+.045,0,.087,.078],[.198,y+.1,0,.052,.054]],(f,c)=>c>.4 && f<.77 ? grey : snow,12);
  b.oval(.218,y+.121,0,.087,.081,.077,snow);
  b.tube([[.264,y+.11,0,.027,.039],[.346,y+.111,0,.021,.022],[.386,y+.094,0,.003]],beak,6);
  for(const k of sides) {
    b.oval(.247,y+.139,k*.067,.013,.014,.008,black,null,6);
    if(flying) {
      b.tube([[0,.037,.056*k,.056,.128],[.023,.096,.251*k,.041,.147],[.026,.129,.406*k,.028,.118],
        [-.023,.103,.55*k,.021,.093],[-.14,.036,.69*k,.011,.057],[-.212,-.018,.77*k,.002]],
        (f,c,s,i)=>i>3 ? wing : c<-.14 ? snow : grey,10,
        f=>[0,.435*f,0,-.8*f]);
    } else {
      b.tube([[-.299,y+.06,.056*k,.004],[-.132,y+.017,k*.092,.062,.047],[.035,y+.023,k*.083,.078,.051],
        [.106,y+.026,k*.064,.018]],(f,c)=>f<.3 ? wing : grey,8);
      b.tube([[0,y-.057,.051*k,.013],[-.017,.084,.051*k,.009],[.007,.013,.051*k,.011],[.073,.003,.051*k,.02,.004]],
        beak,6,f=>[f*.039,.013*f,0,k*1.57]);
    }
  }
  return b.finish();
}

export const species={
  dolphin, tuna, manta, turtle:()=>turtle(false), tortoise:()=>turtle(true),
  crab:()=>shellfish(false,false), landCrab:()=>shellfish(false,true), lobster:()=>shellfish(true,false),
  clam, snail, cucumber, moray, tern:()=>gull(true), gull:()=>gull(false)
};
