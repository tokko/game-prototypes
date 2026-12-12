import {Color} from 'three';
import {sculpt, TAU} from './sculpt.js';

const gold=0xc6985f, leather=0x49312c, boot=0x29232d, steel=0x90929e, silver=0xdce3ec;
const tint=(color, amount)=>new Color(color).multiplyScalar(amount);

function piping(b, path, color, radius=.004, steps=8) {
  let prev=path(0);
  for(let i=1;i<=steps;i++) {
    const next=path(i/steps);
    b.rod(prev,next,radius,color,radius,5);
    prev=next;
  }
}

// Keep the braid continuous through the plaits, with a different arc for
// Nilia's windblown copper hair and Lirien's heavier, black side braid.
function braid(b, hair, high) {
  const pos=t=>[
    (high?-.07:.035)+(high?-.19:.22)*Math.sin(t*1.93),
    .111-(high?.62:.55)*t+.12*Math.sin(Math.PI*t),
    -.073-(high?.4:.51)*Math.sin(1.38*t)
  ];
  for (let k=0;k<3;k++) {
    const rows=[];
    for (let i=32;i>=0;i--) {
      const t=i/32, a=TAU*(k/3+t*2.83), r=(1-.55*t)*.025;
      const [x,y,z]=pos(t);
      rows.push([y+r*.83*Math.cos(a),r*1.25,r*1.16,x+r*Math.sin(a),z-r*Math.cos(a),tint(hair,.8+.26*Math.cos(a))]);
    }
    b.bands(rows,hair,7);
  }
  const [x,y,z]=pos(1);
  b.rod([x,y+.025,z],[x,y-.005,z-.005],.027,gold,.024);
  b.bands([[y-.12,.002,.003,x+.032,z-.045],[y-.07,.023,.021,x+.014,z-.026],[y,.017,.018,x,z]],hair,8);
}

function portrait(b,id,hair,skin) {
  const high=id==='lirien', syl=id==='sylvara', nilia=id==='nilia', white=id==='mercurial';
  const strong=id==='silas'||id==='vask'||id==='mook1';
  const jaw=strong?.055:.045, shadow=tint(skin,.68), roots=tint(hair,.56);
  // Jaw, cheek, recessed temples, brow and forehead are individual contours.
  b.bands([[-.006,.021,.027,0,.048,shadow],[.006,jaw*.73,.041,0,.037],[.027,jaw,.057,0,.023],
    [.058,.067,.067,0,.014],[.076,.071,.072,0,.01],[.091,.069,.073,0,.005],
    [.109,.071,.078,0,.004],[.133,.072,.077],[.16,.061,.064],[.173,.042,.05]],skin,16);
  b.bands([[.052,.011,.009,0,.081,shadow],[.06,.013,.013,0,.086],[.068,.009,.012,0,.084],[.104,.006,.007,0,.076]],skin,7);
  b.oval(0,.032,.081,.017,.0035,.003,strong?0x88564c:0x9d4655,6);
  for(const s of [-1,1]) {
    const tip=[s*(syl?.144:.081),syl?.115:.089,-.024];
    b.rod([s*.059,.066,-.002],tip,syl?.023:.017,skin,syl?.001:.009,7);
    if(syl) b.face([[s*.075,.065,.016],[s*.128,.106,-.011],[s*.072,.093,.017]],0xb37877);
    b.oval(s*.03,.086,.073,.014,.006,.004,0xffeee0,6);
    b.oval(s*.03,.087,.078,.006,.006,.003,high?0xb6df48:syl?0x864182:0x362b2c,6);
    b.rod([s*.013,.099,.083],[s*.051,.106,.064],.0045,white?0x78554d:0x43252a,.0025,5);
    if(nilia) piping(b,t=>[s*.034+.027*Math.cos(TAU*t),.086+.026*Math.sin(TAU*t),.087],0x57352c,.003,12);
  }
  if(nilia)b.rod([-.012,.088,.088],[.012,.088,.088],.003,gold);
  // Swept hairline follows the forehead at the front and covers the nape.
  b.surface(24,7,(u,v)=>{
    const a=TAU*u, theta=(1-v)*(2.37-.98*Math.cos(a));
    const r=Math.sin(theta)*(1+.035*Math.sin(10*a+v*5));
    return [.083*r*Math.sin(a),.106+.094*Math.cos(theta),-.011+.096*r*Math.cos(a)];
  },(u,v)=>tint(high&&Math.sin(TAU*u)>.48?0x554550:hair,.62+.45*v+.12*Math.cos(8*TAU*u)),true);
  // Sweep from the part over the temples to the nape, leaving the shaved side bare.
  for(const s of [-1,1]) for(let i=0;i<4;i++){
    if(high&&s>0)continue;
    b.surface(6,11,(u,t)=>{
      const a=TAU*u, bend=Math.sin(Math.PI*t*.76), r=.003+.019*Math.sin(Math.PI*t)**.68;
      const x=.081*bend+.008*Math.sin(2.4*Math.PI*t)-.003*i;
      const y=.18+.024*Math.sin(t*5)-.082*t+.009*Math.sin(i*.88);
      const z=.077-.026*i-(.117-.01*i)*t**1.48;
      return [s*(x+r*Math.sin(a)*t),y+r*Math.sin(a)*(1-t),z+r*Math.cos(a)];
    },(u,t)=>t<.81?tint(hair,.89+.34*Math.cos(u*TAU)):roots,true);
  }
  if(syl||white){
    for(let i=-4;i<=4;i++) {
      const rows=[], len=(white?.5:.58)-.054*Math.sin(3.35*i);
      for(let j=12;j>=0;j--){
        const t=j/12, falloff=1-t**3*.985, wave=TAU*t*1.66+i*1.4;
        const x=i*(.019+.013*t)+.023*Math.cos(wave)*t+.095*t;
        const z=-.05-.028*Math.cos(i)-(.35+.036*i)*t-.064*Math.sin(t*Math.PI)-.035*Math.sin(wave)*t;
        const color=syl&&t>.6?tint(0x783c92,.42+t*.57):tint(hair,.78+.17*Math.sin(wave));
        rows.push([.145-len*t,.037*falloff,.039*falloff,x,z,color]);
      }
      b.bands(rows,hair,7);
    }
    if(syl){
      piping(b,t=>[.077*Math.sin((t-.5)*Math.PI),.133-.012*Math.cos(TAU*(t-.5)),.085*Math.sin(Math.PI*t)],silver,.0028);
      b.oval(0,.12,.086,.006,.01,.004,0xc498da);
    }else{
      for(let i=-4;i<=4;i++)b.oval(.021*i,.105+.008*Math.cos(i*3),-.081-.022*Math.cos(i*.38),.022,.018,.02,hair);
    }
  }
  if(high||nilia)braid(b,hair,high);
  if(id==='vask')b.oval(0,.041,-.097,.064,.058,.068,hair,10);
}

// Each textile is sampled on its own curved surface. Embroidery follows the
// same folds, so the trim stays flush on both the windward and reverse sides.
function skirts(b,id,coat,accent,lining) {
  const witch=id==='sylvara'||id==='lirien', nilia=id==='nilia', mage=id==='vask', white=id==='mercurial';
  const short=id==='mook2';
  if(!witch) {
    const length=short?.292:mage?.583:nilia?.563:.516;
    const tail=(u,v)=>{
      const slit=.26+.36*v, a=slit+u*(TAU-2*slit);
      const r=.127+.165*v+.041*v*v+(.005+.022*v)*Math.sin(9*a+v*.78);
      const split=.047*Math.cos(a)+.027*Math.sin(3*a+1)+(mage?.045*Math.sin(a):0);
      return [Math.sin(a)*r+.029*v*v,.029-v*(length+split),r*.81*Math.cos(a)-.205*v*v];
    };
    const field=short?lining:white?accent:coat;
    b.surface(54,8,tail,(u,v)=>tint(field,.68+.27*v+.19*Math.cos(8*TAU*u+v)));
    for(const side of [0,1]) {
      const edge=side===0?.135:.865;
      b.surface(9,8,(u,v)=>tail(side+(edge-side)*u,v).map((value,k)=>k===2?value+.005:value),
        nilia||mage?accent:white?coat:short?lining:coat);
      piping(b,t=>tail(side,t),gold,.004);
      piping(b,t=>tail(side+(edge-side)*t,1),gold,.004);
    }
  }
  if(!witch&&!nilia&&!mage&&!white)return;
  for(const s of witch?[1,-1]:[1]) {
    const length=witch?.592:mage?.53:nilia?.538:.41;
    const cloth=(u,v)=>{
      const a=2*u-1, fold=.009*Math.cos(2.4*a*Math.PI+v);
      const width=witch?.076+.014*v:.095+.014*v;
      return [a*width+.033*v*v,
        .03-v*(length-(witch&&id==='sylvara'?.022:.065)*Math.abs(a)**1.5),
        s*(.102+.046*Math.sin(v*Math.PI)+fold+.06*v)-(witch?.238:.106)*v*v
          +(witch?(id==='sylvara'?.062:-.06)*a*v:0)];
    };
    const color=witch?lining:mage?accent:white?coat:coat;
    b.surface(12,9,cloth,(u,v)=>tint(color,.74+.21*Math.cos(u*TAU*2.4+v)+.15*v));
    for(const side of [0,1])piping(b,t=>cloth(side,t),witch?0xa47677:gold,.0025);
    piping(b,t=>cloth(t,.991),gold,.0028);
    if(s===1) {
      for(const side of [-1,1])piping(b,t=>cloth(.5+side*.19*Math.sin(Math.PI*t),.66+.22*t),gold,.003,4);
      piping(b,t=>cloth(.5,.53+.4*t),gold,.0025,4);
    }
  }
}

function mantle(b,coat,accent,lining) {
  const cape=(u,v)=>{
    const a=2*u-1, fold=Math.cos(3.5*Math.PI*a+v*.77);
    return [a*(.147+.202*v)+.043*v*v,.329-v*(.892-.106*a*a+.027*fold),
      -.113+.082*a*a-.564*v**1.46+(.007+.032*v)*fold];
  };
  b.surface(38,13,cape,(u,v)=>tint(coat,.76+.24*Math.cos((2*u-1)*Math.PI*3.5+v*.77)+.12*v));
  for(const side of [0,1]) {
    const stripe=(u,v)=>{
      const p=cape(side+(1-2*side)*(.036+.129*u),v*.978);
      p[2]-=.007;
      return p;
    };
    b.surface(8,12,stripe,accent);
    for(const edge of [0,1])piping(b,t=>stripe(edge,t),gold,.0035);
    for(const sign of [-1,1])piping(b,t=>stripe(.5+sign*.29*Math.sin(Math.PI*t),.57+.32*t),lining,.005);
  }
  piping(b,t=>cape(t,.984),gold,.004,30);
  b.surface(15,8,(u,v)=>{
    const p=cape(.5+(u-.5)*.8*(1-v),v*.54);
    p[2]-=.011;
    return p;
  },accent);
}

function bodice(b,id,coat,accent,lining,skin) {
  const high=id==='lirien',syl=id==='sylvara',witch=high||syl,nilia=id==='nilia',mage=id==='vask',white=id==='mercurial';
  const width=high?1.03:syl||white||nilia?.96:1.04;
  b.bands([[-.105,.13,.087],[-.045,.111,.078],[.02,.094,.069],[.08,.098,.073],
    [.139,.115,.086],[.198,.138,.101,0,.009],[.23,.147,.103,0,.01],[.267,.154,.094],
    [.299,.154,.081],[.322,.128,.071],[.347,.07,.057],[.35,.055,.048]],
    witch?skin:nilia?steel:coat,16,p=>{p.x*=width;});
  b.bands([[.311,.067,.061],[.357,.047,.046],[.397,.045,.045,0,.008],[.421,.051,.041,0,.011]],skin,12);
  if(witch){
    b.bands([[.138,.118,.089],[.17,.131,.101,0,.007],[.202,.147,.112,0,.013],
      [.229,.153,.107,0,.011],[.24,.15,.104,0,.009]],high?lining:coat,16);
    for(const s of [-1,1]) {
      if(syl) {
        b.surface(5,9,(u,t)=>{
          const x=s*(.088-.145*t+(.077-.039*t)*(u-.5));
          return [x,.201+.16*t+.01*u,.134-.086*t*t-.024*Math.abs(x)*8+.004*s];
        },tint(coat,s<0?1.4:.88));
        b.rod([s*.069,.338,-.014],[s*.158,.291,-.044],.022,coat,.037);
      }else {
        piping(b,t=>[s*(.093+.01*Math.sin(Math.PI*t)),.232+.103*Math.sin(t*Math.PI),.099-.177*t],lining,.008,10);
        b.box(s*.095,.267,.082,.021,.015,.008,gold);
      }
    }
    if(high) {
      piping(b,t=>[.113*Math.sin(t*TAU*2.1),-.012+.112*t,.084*Math.cos(t*TAU*2.1)],0x8c5c71,.009,32);
      piping(b,t=>[-.102+.206*t,.07+.267*t,.072+.066*Math.sin(t*Math.PI)],0x9e6d80,.012,12);
    }
    return;
  }
  b.bands([[.28,.107,.099],[.318,.114,.095],[.356,.081,.073],[.377,.08,.07]],nilia?accent:mage?accent:coat,14);
  if(nilia||id==='mook2') {
    b.bands([[.271,.112,.105],[.302,.152,.113],[.331,.141,.107],[.351,.09,.085]],lining,14,p=>{p.y+=p.x*.15;});
    if(nilia)mantle(b,coat,accent,lining);
    b.oval(.086,.311,.091,.028,.027,.013,gold,10);
  } else {
    b.face([[-.082,.315,.08],[.082,.315,.08],[.05,.195,.125],[0,.089,.092],[-.05,.195,.125]],mage?accent:id==='silas'?steel:accent);
    for(const s of [-1,1]) {
      const edge=[s*.127,.311,.069],tip=[s*.033,.057,.086];
      b.face([[s*.074,.347,.065],edge,[s*.114,.267,.094],[s*.136,.256,.078],tip,[s*.053,.193,.128]],mage&&s>0?lining:tint(coat,1.46));
      piping(b,t=>[s*(.124-.091*t),.311-.254*t,.077+.036*Math.sin(Math.PI*t)+.013*t],gold,.004,6);
      if(mage) {
        const collar=(u,v)=>{
          const a=.31+u*1.96;
          return [s*Math.sin(a)*(.098+v*.056),.302+v*(.068+.066*u),Math.cos(a)*(.091+v*.049)-v*.023];
        };
        b.surface(9,4,collar,lining);
        piping(b,t=>collar(t,1),gold,.005);
        piping(b,t=>collar(0,t),gold,.005,3);
      }
      for(let i=0;i<3;i++)b.oval(s*.064,.117+.056*i,.106+.007*i,.007,.007,.005,gold,5);
    }
    if(mage){
      const stole=(u,v)=>[.066+.131*u-.17*v,.332-.274*v+.013*Math.sin(u*Math.PI),.101+.048*Math.sin(v*Math.PI)-.069*u*(1-v)];
      b.surface(6,9,stole,lining);
      for(const edge of [0,1])piping(b,t=>stole(edge,t),gold,.006);
      const train=(u,v)=>[.068+.115*u+v*(.061+.223*u),.321-v*(.921-.144*u),-.046-.368*v+.026*Math.sin(u*11+v)];
      b.surface(18,9,train,(u,v)=>tint(lining,.58+.28*Math.sin(u*11+v)));
      piping(b,t=>train(1,t),gold,.005);
      piping(b,t=>train(t,1),gold,.005);
    }
    if(id==='silas') for(let i=0;i<3;i++)for(const s of [-1,1]) b.rod([0,.127+i*.05,.112+i*.012],[s*.056,.156+i*.05,.108+i*.008],.004,silver);
  }
}

export function dress(rig,mat,id,[coat,accent,lining,hair,skin]){
  const h=sculpt(rig.head,mat), torso=sculpt(rig.spine,mat), waist=sculpt(rig.hips,mat);
  const witch=id==='lirien'||id==='sylvara';
  portrait(h,id,hair,skin);
  bodice(torso,id,coat,accent,lining,skin);
  waist.bands([[-.074,.095,.074],[-.044,.138,.091],[.001,.135,.093],[.045,.114,.082]],witch?skin:coat,14);
  skirts(waist,id,coat,accent,lining);
  waist.bands([[.014,.134,.105],[.022,.136,.105],[witch?.047:.064,.125,.095]],id==='vask'?lining:witch?boot:leather,14);
  waist.box(0,.04,.109,.056,.042,.011,gold);
  waist.box(0,.04,.116,.038,.027,.008,leather);
  if(id==='vask')waist.oval(0,.045,.124,.038,.038,.013,gold,10);
  if(id==='sylvara')for(let i=0;i<3;i++)piping(waist,t=>[.062*Math.sin(TAU*t),.053*Math.cos(TAU*t)-.023,-.106-i*.013],leather,.007,14);
  h.build();torso.build();waist.build();
}


export function legs(thigh,calf,foot,mat,id,[coat,accent,lining,hair,skin],s) {
  const syl=id==='sylvara', witch=id==='lirien'||syl, nilia=id==='nilia';
  const t=sculpt(thigh,mat), c=sculpt(calf,mat), f=sculpt(foot,mat);
  const pants=witch?skin:0x36303c;
  t.bands([[-.378,.021,.022],[-.356,.047,.049],[-.321,.052,.054],[-.264,.056,.059,s*.003,.006],
    [-.203,.063,.071,s*.003,.008],[-.13,.073,.081,0,.005],[-.078,.078,.082,0,-.003],
    [-.024,.075,.079,0,-.007],[.019,.063,.062],[.046,.032,.039]],pants,12);
  if(witch) {
    t.bands([[-.38,.028,.031],[-.361,.052,.056],[-.334,.056,.059],[-.298,.054,.06],
      [-.234,.065,.069],[-.157,.079,.084,0,.005],[-.151,.077,.081,0,.005]],boot,12);
    if(syl)for(const y of [-.178,-.208]){
      const r=y===-.178?.078:.073;
      t.bands([[y-.008,r,r+.005],[y+.008,r+.002,r+.007]],0x46343d,12);
      t.box(r*s,y,0,.008,.021,.031,gold);
    }
  }
  c.bands([[-.339,.031,.034],[-.305,.035,.038],[-.275,.033,.036],[-.211,.04,.045,0,-.005],
    [-.151,.053,.056,0,-.012],[-.106,.058,.06,0,-.012],[-.07,.055,.057,0,-.007],
    [-.037,.048,.052],[-.012,.051,.056],[.012,.048,.051],[.032,.034,.038]],nilia?steel:boot,12);
  if(!witch) {
    c.bands([[-.081,.059,.062,0,-.008],[-.059,.06,.062,0,-.005]],nilia?silver:leather);
    c.bands([[-.282,.039,.042],[-.265,.04,.044]],leather);
    c.box(s*.039,-.272,.002,.006,.02,.026,gold);
    c.oval(0,-.006,.039,.051,.062,.025,nilia?steel:0x433846,9);
    if(nilia) {
      c.rod([0,-.053,.052],[0,-.264,.04],.012,silver,.003,6);
      c.rod([-.039,-.024,.05],[0,-.063,.06],.005,silver);
      c.rod([.039,-.024,.05],[0,-.063,.06],.005,silver);
    }
  }
  if(witch) {
    const sole=syl?-.09:-.114;
    f.bands([[sole,.043,.061,0,.083],[sole+.013,.044,.063,0,.083],[-.068,.042,.053,0,.07],
      [-.045,.039,.043,0,.043],[-.014,.038,.045,0,.011],[.009,.036,.038],[.036,.031,.036]],boot,12);
    f.bands([[-.132,.045,.064,0,.084],[sole,.047,.064,0,.084]],0x1d1922,12);
    f.rod([0,.001,-.017],[0,-.131,-.036],.024,boot,.007);
  }else {
    f.bands([[-.089,.049,.097,0,.045],[-.076,.05,.099,0,.046],[-.054,.05,.093,0,.046],
      [-.04,.046,.086,0,.036],[-.024,.042,.061,0,.013],[.003,.039,.046],[.039,.034,.034]],boot,12);
    f.bands([[-.096,.051,.101,0,.045],[-.08,.052,.101,0,.045]],0x1b1821,12);
  }
  t.build();c.build();f.build();
}

export function arms(arm,fore,mat,id,[coat,accent,lining,hair,skin]) {
  const syl=id==='sylvara', high=id==='lirien', witch=high||syl, nilia=id==='nilia', mook=id.startsWith('mook');
  const a=sculpt(arm,mat),f=sculpt(fore,mat);
  const cloth=id==='mercurial'?accent:coat;
  a.bands([[-.257,.024,.026],[-.24,.037,.039],[-.209,.039,.04],[-.167,.044,.046,0,.004],
    [-.12,.049,.053,0,.005],[-.087,.052,.052],[-.053,.056,.054],[-.025,.06,.057],
    [.006,.056,.054],[.031,.043,.043],[.046,.021,.024]],witch?skin:cloth,11);
  if(syl) {
    // Interlaced ribbons leave genuine openings between the shoulder and cuff.
    for(const dir of [-1,1]) for(let i=0;i<6;i++) {
      a.surface(1,10,(u,v)=>{
        const angle=i*TAU/6+dir*v*2.39+u*.253, r=.064-.018*v;
        return [r*Math.sin(angle),-.01-.161*v+.007*Math.sin(6*angle),r*Math.cos(angle)+v*.005];
      },coat);
    }
    a.bands([[-.022,.066,.061],[.012,.059,.056],[.041,.039,.041],[.049,.011,.014]],coat);
  }else if(!high){
    a.bands([[-.069,.066,.065],[-.045,.074,.072],[-.025,.075,.072],[.023,.066,.065],[.05,.043,.044],[.056,.017,.024]],
      nilia?steel:tint(cloth,1.45),11);
    a.bands([[-.064,.071,.07],[-.055,.073,.073]],nilia?silver:gold,11);
    if(nilia)a.bands([[-.099,.061,.061],[-.083,.065,.065],[-.056,.062,.064]],steel,11);
  }
  f.bands([[-.234,.023,.025],[-.214,.028,.029],[-.173,.029,.031],[-.118,.036,.038],[-.071,.043,.046],
    [-.041,.044,.045],[-.012,.039,.04],[.013,.035,.035],[.027,.023,.025]],witch||mook?skin:cloth,11);
  if(!syl) {
    const end=mook?-.102:-.052;
    f.bands([[-.226,.034,.035],[-.207,.032,.033],[-.158,.035,.038],[end-.014,.049,.051],[end,.052,.054]],nilia||id==='silas'?steel:boot,11);
    for(const y of [end,-.212]){
      const r=y===end?.053:.035;
      f.bands([[y-.008,r,r+.002],[y,r+.001,r+.003]],nilia?silver:gold,11);
    }
    if(high)for(let k=0;k<3;k++){
      const y=-.074-k*.046;
      for(const s of [-1,1])f.rod([0,y-.029,.053-k*.005],[s*.036,y,.034-k*.004],.0035,steel);
    }
  }
  a.build();f.build();
}

export function fingers(b,id,s,closed,skin) {
  const high=id==='lirien', color=id==='silas'||id.startsWith('mook')||id==='sylvara'?skin:boot;
  b.bands([[-.036,.02,.027,0,.009],[-.025,.025,.038,0,.005],[.002,.027,.039],[.024,.023,.03],[.031,.018,.022]],color,9);
  for(let i=0;i<4;i++){
    const z=(1.5-i)*.017, end=closed?-.039:-.073+.004*Math.abs(i-1);
    const knuckle=[-s*.019,-.017,z],mid=[-s*.021,end+.014,z*1.14],tip=[s*(closed?.013:-.012),end,z*(closed?1.09:1.39)];
    b.rod(knuckle,mid,.0098,color,.009,6);
    b.rod(mid,tip,.009,color,.007,6);
    if(high)b.rod(tip,[tip[0]+s*.011,tip[1]-.023,tip[2]],.007,steel,.001);
  }
  b.rod([s*.017,.011,.025],[s*.031,-.017,.041],.013,color,.009,7);
}
