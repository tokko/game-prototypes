import * as T from 'three';
import {paint, sculpt, TAU, V} from './sculpt.js';

// Bend the far span away from the viewer. Keep the four corners shared
// between every pair of cells, including the two stair landings.
export function world(x, z, y = 0) {
  const turn = T.MathUtils.clamp((3.5 - z) / 2, 0, 1);
  return V(x - turn * .65, y, z + turn * (4.1 - x) * .49);
}

function paving(random,tiles) {
  const texture = paint(1024, 1536, (ctx, w, h) => {
    // Cut alabaster blocks, half a tile across. The grout and marble veins
    // are intentionally separate from the thin cyan tactical boundaries.
    ctx.fillStyle='#504c65';
    ctx.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=64) for(let x=0;x<w;x+=64) {
      const col=151+Math.floor(random()*22);
      ctx.fillStyle='rgb('+col+','+(col-3)+','+(col+15)+')';
      ctx.fillRect(x+.6,y+.6,62.9,62.9);
      ctx.beginPath();
      ctx.moveTo(x+1.5,y+62.5);ctx.lineTo(x+1.5,y+1.5);ctx.lineTo(x+62.5,y+1.5);
      ctx.lineWidth=1.5;ctx.strokeStyle='#fff9ee78';ctx.stroke();
      ctx.save();
      ctx.beginPath();ctx.rect(x+1,y+1,62,62);ctx.clip();
      ctx.strokeStyle=random()>.5?'#ecf9ff55':'#5a597142';
      ctx.lineWidth=.85;
      for(let j=0;j<3;j++) {
        const a=x+random()*84,b=y+random()*70;
        ctx.beginPath();ctx.moveTo(a,b);
        for(let i=1;i<=7;i++)ctx.lineTo(a-i*4+random()*7,b+i*4+random()*7);
        ctx.stroke();
      }
      ctx.restore();
    }
    const grain=document.createElement('canvas'), noise=grain.getContext('2d');
    for(const scale of [9,20,48,116,256,512]) {
      grain.width=scale;grain.height=scale*1.5;
      const bits=noise.createImageData(grain.width,grain.height);
      for(let i=0;i<bits.data.length;i+=4) {
        const value=Math.floor(random()*255);
        bits.data[i]=bits.data[i+1]=bits.data[i+2]=value;
        bits.data[i+3]=255;
      }
      noise.putImageData(bits,0,0);
      ctx.globalAlpha=scale<40?.14:.093;
      ctx.globalCompositeOperation='overlay';
      ctx.drawImage(grain,0,0,w,h);
    }
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='source-over';
    function line(coords) {
      ctx.beginPath();
      for (const [x, y] of coords) ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.lineWidth = 1.65;
    ctx.strokeStyle = '#bce6ff8c';
    for (let x = 0; x <= w; x += 128) line([[x, 0], [x, h]]);
    for (let y = 0; y <= h; y += 128) line([[0, y], [w, y]]);
    function compass(x, y, radius) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(radius, radius);
      const polar = (a, r) => [Math.cos(a)*r, Math.sin(a)*r];
      for (const [color, width] of [['#63432682', 4], ['#f9d79c94', 1.8]]) {
        ctx.lineWidth = width / radius;
        ctx.strokeStyle = color;
        for (const r of [.07,.17,.32,.35,.96,1]) {
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, TAU);
          ctx.stroke();
        }
        for (let i = 0; i < 8; i++) {
          const a = i * TAU / 8;
          line([polar(a-.53,.17),polar(a,i%2?.36:.52),polar(a+.53,.17),polar(a,.07),polar(a-.53,.17)]);
          line([polar(a-.14,.99),polar(a,.92),polar(a+.14,.99),polar(a,1.05),polar(a-.14,.99)]);
          if(i%2===0)line([polar(a,.12),polar(a,.94)]);
        }
      }
      ctx.restore();
    }
    compass(471,1007,287);
    compass(855,130,81);
    for (const inset of [15, 20]) {
      ctx.strokeStyle = '#ffd896bf';
      ctx.lineWidth = 2;
      ctx.strokeRect(inset, 512+inset, w-inset*2, 1024-inset*2);
      ctx.strokeRect(128+inset, inset, 896-inset*2, 256-inset*2);
    }
    for (const {x,z,shadow} of tiles) if(shadow) {
      ctx.fillStyle = '#46398052';
      ctx.fillRect(x*128,z*128,128,128);
      ctx.save();
      ctx.translate(x*128+21,z*128+21);
      ctx.rotate(Math.PI/4);
      ctx.strokeStyle='#e3b1ff';
      ctx.lineWidth=2;
      ctx.strokeRect(-8,-8,16,16);
      ctx.restore();
    }
    // Occlusion in the rail channels, on the stair treads and at the
    // terrace perimeter. The bridge and staircase share this UV space.
    function shade(x,y,dx,dy,width,height,opacity) {
      const g=ctx.createLinearGradient(x,y,x+dx,y+dy);
      g.addColorStop(0,'rgba(30,25,61,'+opacity+')');
      g.addColorStop(.26,'rgba(54,48,90,'+opacity*.49+')');
      g.addColorStop(1,'rgba(63,57,92,0)');
      ctx.fillStyle=g;
      ctx.fillRect(x+Math.min(dx,0),y+Math.min(dy,0),width,height);
    }
    shade(0,0,131,0,131,h,.75);
    shade(w,0,-98,0,98,h,.69);
    shade(0,512,0,130,768,130,.65);
    shade(128,0,0,63,896,63,.54);
    shade(128,256,0,-44,640,44,.53);
    shade(768,256,52,0,52,256,.79);
    for(let i=0;i<10;i++)shade(768,256+25.6*i,0,20,256,20,.62);
    for(const [x,y] of [[0,790],[0,1218],[1024,1410]]) {
      const g=ctx.createRadialGradient(x,y,2,x,y,163);
      g.addColorStop(0,'#2c234fb8'); g.addColorStop(1,'#30265400');
      ctx.fillStyle=g;ctx.fillRect(x-163,y-163,326,326);
    }
  });
  texture.anisotropy = 4;
  return texture;
}

// Four recessed bays share one atlas: warm, half-lit, shuttered, and the
// close sanctuary window. The glow falls off on the stone around each arch.
function palaceTexture() {
  return paint(1024,512,ctx=>{
    for(let i=0;i<4;i++) {
      ctx.save();
      ctx.translate(i*256,0);
      ctx.beginPath(); ctx.rect(0,0,256,512); ctx.clip();
      const near=i===3;
      const wall=ctx.createLinearGradient(0,0,256,0);
      for(const [t,col] of [[0,'#383655'],[.09,'#9384a0'],[.19,'#696180'],[.61,'#87809c'],[.88,'#696080'],[1,'#363151']])wall.addColorStop(t,col);
      ctx.fillStyle=wall;
      ctx.fillRect(0,0,256,512);
      for(let y=0;y<512;y+=52) {
        ctx.fillStyle='#372f5140';ctx.fillRect(0,y,256,2);
        ctx.fillStyle='#ffe2d926';ctx.fillRect(0,y+2,256,1);
        ctx.fillStyle='#342d481f';ctx.fillRect(y%104?77:180,y,2,52);
      }
      const arch=new Path2D('M47 438 V206 Q47 119 128 55 Q209 119 209 206 V438 Z');
      for(const [width,col] of [[53,'#54475f'],[49,'#b3a5ab'],[39,'#776680'],[31,'#4e455f'],[23,'#d7b086'],[19,'#352c48'],[8,'#5d414c']]) {
        ctx.lineWidth=width;ctx.strokeStyle=col;ctx.stroke(arch);
      }
      const lamp=ctx.createRadialGradient(117,390,5,121,312,300);
      const shades=[['#fffadc','#ffca87','#b25b55','#503156'],['#ffdaa1','#c37763','#663b56','#37354f'],
        ['#554968','#3a3654','#312e4e','#252640'],['#ffffea','#ffde98','#e58b50','#623851']][i];
      shades.forEach((v,j)=>lamp.addColorStop([0,.42,.76,1][j],v));
      ctx.fillStyle=lamp;
      ctx.shadowColor=i===2?'#161222':'#ffb25d';
      ctx.shadowBlur=near?52:32;
      ctx.fill(arch);ctx.fill(arch);
      ctx.shadowBlur=0;
      ctx.save();ctx.clip(arch);
      const bars=new Path2D('M45 191 L128 94 L211 191 M45 204 Q92 171 128 55 Q164 171 211 204 M45 239 L128 132 L211 239 M102 161 L128 219 L154 161 M47 323 H209');
      for(const x of [47,101,155]) {
        bars.moveTo(x,451);bars.lineTo(x,227);
        bars.quadraticCurveTo(x,201,x+27,179);
        bars.quadraticCurveTo(x+54,201,x+54,227);
        bars.lineTo(x+54,451);
      }
      ctx.strokeStyle='#ffcb858f';ctx.lineWidth=9;ctx.stroke(bars);
      ctx.strokeStyle=near?'#4b3032':'#583948';ctx.lineWidth=near?6:8;ctx.stroke(bars);
      ctx.restore();
      const wash=ctx.createLinearGradient(0,0,0,512);
      wash.addColorStop(0,'#1c17368a');wash.addColorStop(.28,'#33254d00');
      wash.addColorStop(.86,i===2?'#251f3640':'#ffb4652c');wash.addColorStop(1,'#2c21470a');
      ctx.fillStyle=wash;ctx.fillRect(0,0,256,512);
      ctx.fillStyle='#332d51a8';ctx.fillRect(21,451,214,21);
      ctx.fillStyle=near?'#efc59b':'#b299a1';ctx.fillRect(21,446,214,7);
      ctx.restore();
    }
  });
}

export function buildCity(scene, layout, mat, shine, glow) {
  let seed = 894;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  const b = sculpt(scene, mat), gems = sculpt(scene, shine);
  // Veils of light below the lattice, behind the actual tower silhouettes.
  scene.background=paint(512,768,(ctx,w,h)=>{
    const mist=ctx.createLinearGradient(0,0,0,h);
    for (const [stop,color] of [[0,'#a897b7'],[.13,'#83749f'],[.33,'#564c75'],[.54,'#413960'],[1,'#595478']])mist.addColorStop(stop,color);
    ctx.fillStyle=mist;ctx.fillRect(0,0,w,h);
    for(let i=0;i<180;i++) {
      const x=random()*w,y=random()*h;
      ctx.fillStyle='#ffe1c1';ctx.globalAlpha=.08+random()*.42;
      ctx.shadowColor='#ffc579';ctx.shadowBlur=6;
      ctx.fillRect(x,y,1+random()*1.5,2+random()*3);
    }
  });
  const gold = 0xd5a45f, ivory = 0xd1c2bd, stone = 0xa39ab0, bone = 0xe7d8c8;
  const floor = [], uv = [], steps = [];
  function slab(a,b,c,d, x,z, dx,dz) {
    for (const p of [a,d,c,a,c,b]) floor.push(...p);
    const u = (x+.5)/8, v = 1-(z+.5)/12;
    uv.push(u,v, u,v-dz/12, u+dx/8,v-dz/12, u,v, u+dx/8,v-dz/12, u+dx/8,v);
  }
  function edge(a, c, width, tint) {
    const center = a.clone().lerp(c, .5);
    b.box(...center, a.distanceTo(c), width, width, tint, Math.atan2(a.z-c.z, c.x-a.x));
  }
  function tower(x, z, y, h, radius, color) {
    b.bands([[y, radius, radius, x, z], [y+h, radius, radius, x,z]], color, 8, null, Math.PI/8);
  }
  function crystal(x,y,z,h) {
    h*=1.24;
    const r = h*.143;
    const ring = Array.from({length:6}, (_, i) => [x+Math.cos(i*TAU/6)*r, y+h*(i%2?.39:.49), z+Math.sin(i*TAU/6)*r]);
    const tip = [x, y+h, z], base = [x, y, z];
    for (let i=0; i<6; i++) {
      const p=ring[i], q=ring[(i+1)%6];
      const shoulder=[x+(p[0]-x)*.58,y+h*.76,z+(p[2]-z)*.58];
      gems.face([p,q,shoulder],[0x3175cd,0x70caff,0x3157ad,0x59bdeb,0x356ac3,0x93d2fa][i]);
      gems.face([p,shoulder,tip],0x83cfff);
      gems.face([q,shoulder,tip],[0x72b4ff,0x497ed6,0xbce8ff][i%3]);
      gems.face([p,q,base],[0xbcdcff,0x42c8ee,0x4b8fea][i%3]);
      gems.rod(p,tip,.008*h,0xdcfaff,.005*h,4);
      gems.rod(p,q,.006*h,0xb7faff,.006*h,4);
    }
    glow(scene,x,y+h*.32,z,h*1.16,0x30aaff,.46);
  }
  function post(x,z,y,lit = true,scale = 1) {
    const w=scale*.315, h=scale*.8;
    b.box(x, y+h*.43, z, w, h*.86, w, stone);
    for (const [dy,f,tint,thick] of [[.06,1.22,ivory,.13],[.15,1.15,gold,.04],[.79,1.13,gold,.035],[.86,1.27,bone,.1],[.94,1.25,gold,.045]]) {
      b.box(x,y+dy*h,z,w*f,thick*scale,w*f,tint);
    }
    for (const dx of [-1,1]) for (const dz of [-1,1]) b.box(x+dx*w*.47,y+.45*h,z+dz*w*.47,.03,h*.57,.03,gold);
    if (lit) {
      b.box(x,y+.975*h,z,w*1.08,h*.045,w*1.08,0x625776);
      b.bands([[y+h,w*.47,w*.47,x,z],[y+h*1.08,w*.34,w*.34,x,z]],0xbc8b59,8);
      b.bands([[y+h*1.08,w*.33,w*.33,x,z],[y+h*1.1,w*.32,w*.32,x,z]],0x5577a2,8);
      crystal(x,y+h*1.04,z,scale*(scale>1.5?1.12:.72));
    }
    else b.bands([[y+.95*h,w*.58,w*.58,x,z],[y+h*1.19,.01,.01,x,z]],bone,4,null,Math.PI/4);
  }
  function rail(a,c,h = .55) {
    const dist = a.distanceTo(c), n = Math.round(dist/.31);
    for (const [dy,r,tint] of [[.07,.092,stone],[.12,.025,gold],[h-.058,.07,0x776b84],[h,.085,ivory],[h+.065,.02,gold]]) {
      const up=V(0,dy,0);
      b.rod([...a.clone().add(up)], [...c.clone().add(up)],r,tint,r,8);
    }
    for (let i=1;i<=n;i++) {
      const p=a.clone().lerp(c,i/(n+1));
      b.bands([[p.y+.09,.079,.079,p.x,p.z],[p.y+h*.48,.044,.044,p.x,p.z],[p.y+h*.71,.039,.039,p.x,p.z],[p.y+h-.045,.086,.086,p.x,p.z]],ivory,6);
    }
  }
  function planter(x,z,y,tall) {
    b.box(x,y+.27,z,.89,.54,.88,stone);
    b.box(x,y+.57,z,.99,.1,.97,ivory);
    b.box(x,y+.635,z,.96,.04,.94,gold);
    b.box(x,y+.659,z,.86,.025,.84,0x37314a);
    b.box(x,y+.05,z,.98,.12,.97,bone);
    const height=tall?1.25:.58;
    for(let k=0;k<18;k++) {
      const a=k*2.4,r=Math.sqrt(random())*.58;
      const end=[x+Math.cos(a)*r,y+.71+height*(1.12-r)*(.7+.4*random()),z+Math.sin(a)*r];
      b.rod([x,y+.64,z],end,.029,0x473348,.013,5);
      for(let j=0;j<15;j++) {
        const t=j*2.4,s=Math.sin(t),c=Math.cos(t);
        const [px,py,pz]=[end[0]+s*.08,end[1]-j*.019,end[2]+c*.08];
        const col=[0x412855,0x603368,0x702d75,0x354854][j%4];
        b.face([[px,py,pz],[px+s*.1+c*.06,py+.057,pz+c*.1-s*.06],[px+s*.21,py+.14,pz+c*.21],[px+s*.1-c*.06,py+.087,pz+c*.1+s*.06]],col);
        if(j>6)continue;
        const cx=px+s*.11,cy=py+.12,cz=pz+c*.11;
        for(let l=0;l<4;l++) {
          const d=t+l*TAU/4,u=Math.sin(d)*.069,v=Math.cos(d)*.069;
          b.face([[cx,cy,cz],[cx+u+v*.45,cy+.025,cz+v-u*.45],[cx+u*1.21,cy+.062,cz+v*1.21],[cx+u-v*.45,cy+.051,cz+v+u*.45]],
            [0x9656a6,0xbb6ebc,0x754078,0xe4a1d2][(k+j+l)%4]);
        }
      }
    }
  }

  for (const tile of layout.tiles) {
    const {x,z,y}=tile;
    const stair = tile.kind === 'stair' || z === 2 || z === 3;
    const n=stair?5:1;
    for (let j=0;j<n;j++) {
      const t=z-.5+j/n;
      const h=stair ? y+(2-j)*(z===2?[.14,.14,.08,.08,.08][j]:[.08,.08,.13,.13,.13][j]) : y;
      const a=world(x-.5,t,h), c=world(x+.5,t+1/n,h), d=world(x-.5,t+1/n,h), e=world(x+.5,t,h);
      slab(a,e,c,d,x-.5,t,1,1/n);
      if (stair) {
        b.face([d,c,[c.x,h-.18,c.z],[d.x,h-.18,d.z]],stone);
        edge(d,c,.025,bone);
        steps.push({x,z,top:h,a,e,c,d});
      }
    }
    if(tile.blocked) {
      const p=world(x,z,y);
      if(z<=1) post(p.x,p.z,y,true,1.2);
      else planter(p.x,p.z,y,z<7);
    }
  }
  const floorGeometry = new T.BufferGeometry();
  floorGeometry.setAttribute('position',new T.Float32BufferAttribute(floor,3));
  floorGeometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  floorGeometry.computeVertexNormals();
  const pavingMesh = new T.Mesh(floorGeometry,new T.MeshPhongMaterial({map:paving(random,layout.tiles),specular:0x1d1927,shininess:18}));
  pavingMesh.receiveShadow = true;
  scene.add(pavingMesh);
  b.box(3.5,-4.05,7.5,8,8,8,0x716985);
  b.box(3.5,-.14,7.5,8.15,.22,8.15,ivory);
  b.box(3.5,-.3,7.5,8.12,.09,8.12,gold);

  // The arched span is open below. Its front parapet stops at the stair.
  for (const z of [-.5,1.5]) {
    const a=world(.5,z,1.2), c=world(7.5,z,1.2);
    b.face([a,c,[c.x,.91,c.z],[a.x,.91,a.z]],stone);
    edge(world(.5,z,.97),world(7.5,z,.97),.056,gold);
    for (let k=0;k<2;k++) {
      let last;
      for(let i=0;i<=16;i++) {
        const angle=i*Math.PI/16;
        const x=.5+3.5*k+1.75*(1-Math.cos(angle));
        const p=world(x,z,-.75+1.57*Math.sin(angle));
        if (last) {
          b.face([last,p,[p.x,.94,p.z],[last.x,.94,last.z]],0x78728f);
          b.rod([...last],[...p],.052,gold);
        }
        last=p;
      }
    }
    for (const x of [.5,4,7.5]) {
      const p=world(x,z,0);
      tower(p.x,p.z,-13,13.3,.24,0x7d7797);
      tower(p.x,p.z,.12,.15,.3,ivory);
    }
    const ends = z<0 ? [.5,2.7,5.1,7.5] : [.5,3.2,5.5];
    ends.forEach((x,i) => {
      const p=world(x,z,1.2);
      if(i) rail(world(ends[i-1],z,1.2),p,z<0?.48:.29);
      post(p.x,p.z,p.y,z<0 ? i===1||i===3 : i===2,z<0?.85:.58);
    });
  }
  for(const x of [5.5,7.5]) {
    const a=world(x,1.5,1.2),c=world(x,3.5,0);
    rail(a,c,.48);
    b.face([a,c,[c.x,-6,c.z],[a.x,-6,a.z]],0x7d7491);
    post(c.x,c.z,0,true,.8);
    if(x===7.5)post(a.x,a.z,1.2,true,.78);
  }
  for(let i=0;i<3;i++) {
    const x=-.5+i*2;
    rail(world(x,3.5),world(x+2,3.5));
    if(i)post(x,3.5,0,i===2,i===2?1.12:.87);
  }
  for(const x of [-.55,7.55]) {
    for(const z of [3.5,6.17,8.84]) rail(V(x,0,z),V(x,0,z+2.67),.39);
    for(const z of [6.17,8.84,11.5]) post(x,z,0,z!==8.84,.77);
  }
  for (const [x,z,h] of [[-.85,5.65,true],[-.8,9,false],[7.82,10.96,false]]) planter(x,z,0,h);

  // Beyond the span, separate faceted towers step down into the ravine.
  // Their walls and windows are batched and never enter the shadow pass.
  const skyline=sculpt(scene,mat), positions=[], uvs=[], colors=[];
  function bay(a,c,base,top,index,brightness) {
    const p=[a.x,base,a.z],q=[c.x,base,c.z],r=[c.x,top,c.z],s=[a.x,top,a.z];
    positions.push(...p,...q,...r,...p,...r,...s);
    const l=(index+.008)/4, h=(index+.992)/4;
    uvs.push(l,0,h,0,h,1,l,0,h,1,l,1);
    for(let i=0;i<6;i++)colors.push(brightness,brightness*.95,brightness*1.08);
  }
  function spire(x,z,r,roof,storey,turn) {
    const ring=(y,scale=1)=>[y,r*scale,r*scale,x,z];
    const corner=k=>V(x+Math.sin(k*TAU/8+turn)*r,0,z+Math.cos(k*TAU/8+turn)*r);
    const wall=0x5d577e,trim=0x9086a3;
    skyline.bands([ring(-24,.99),ring(roof,.99)],wall,8,null,turn);
    for(let i=0;i<8;i++) {
      const a=corner(i),c=corner(i+1);
      const n=(i+.5)*TAU/8+turn;
      if(Math.cos(n)*19+Math.sin(n)*(5-x)<-5)continue;
      skyline.bands([[-24,r*.054,r*.054,a.x,a.z],[roof,r*.054,r*.054,a.x,a.z],[roof+.26,.018,.018,a.x,a.z]],trim,5);
      for(let y=roof;y>Math.max(-20,roof-storey*8);y-=storey) {
        const hue=random();
        // Catching light on the oblique wall keeps the corners legible.
        bay(a,c,y-storey,y,hue<.38?0:hue<.57?1:2,.65-.26*Math.sin(n));
      }
    }
    for(let y=roof;y>Math.max(-20,roof-storey*8);y-=storey) {
      skyline.bands([ring(y-.07),ring(y-.035,1.065),ring(y,1.065)],trim,8,null,turn);
    }
    skyline.bands([ring(roof),ring(roof+r*.35,.62),ring(roof+r*.89,.48),ring(roof+r*1.56,.04)],0x575485,8,null,turn);
    skyline.rod([x,roof+r*1.41,z],[x,roof+r*2.35,z],.058,0xcda373,.012);
    gems.rod([x,roof+r*1.61,z],[x,roof+r*2.1,z],r*.072,0xa2e9ff,.002,5);
  }
  for(const args of [
    [-3.6,-14,.79,-4.5,1.32,.53],[-1.3,-12,.67,-5.5,1.04,.21],[1.77,-13.1,.94,-5.24,1.48,.14],
    [4.1,-15,.69,-7.32,1.32,.35],[6.6,-13.6,.72,-5.5,1.18,.16],[8.8,-13.9,.94,-5.3,1.36,.41],
    [-1.86,-6.3,1.18,2.6,1.81,.2],[.76,-8.7,.67,-4.84,1.18,.68],[5.16,-7.85,.85,-2.61,1.51,.31],
    [7.54,-6.26,1.17,1.7,1.94,.39],[1.44,-4.7,.89,-5.8,1.63,.08],[3.44,-4.23,.66,-5.13,1.28,.27],
    [8.98,-1,1.17,-2.1,2.23,.35],[-3.4,5.1,1.21,.2,2.35,.2],[10.2,5.7,1.24,2.1,2.34,.38],
    [-3.35,11,.82,-1.55,1.62,.03],[10.1,11.3,1.17,-1.2,2.1,.31]
  ])spire(...args);

  // The near sanctuary abuts the left landing. Its lit recess, deep sill
  // and outside buttress frame the playable bridge without covering a tile.
  const sx=-1.05,sz=3.12;
  b.box(sx,-2,sz-1.42,1.7,17,2.8,stone);
  bay(V(sx-.81,0,sz),V(sx+.81,0,sz),.48,4.91,3,1);
  for(const y of [.07,.35,4.94,5.1]) {
    b.box(sx,y,sz-1.17,1.96,.14,2.8,ivory);
    b.box(sx,y+.088,sz-1.17,1.93,.035,2.77,gold);
  }
  for(const x of [sx-.82,sx+.82]) {
    b.box(x,3.42,sz,.21,6.1,.28,stone);
    b.box(x-.04,3.42,sz+.14,.033,6.1,.017,ivory);
    for(const y of [.45,4.86])b.box(x,y,sz,.3,.2,.39,ivory);
  }
  post(-.16,3.41,.4,true,1.95);
  glow(scene,sx,1.18,sz+.18,2.1,0xffa354,.37);
  const surface=new T.BufferGeometry();
  surface.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  surface.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  surface.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  scene.add(new T.Mesh(surface,new T.MeshBasicMaterial({map:palaceTexture(),vertexColors:true,side:T.DoubleSide})));
  skyline.build(false);
  b.build();
  gems.build(false);
  return {pavingMesh,steps};
}
