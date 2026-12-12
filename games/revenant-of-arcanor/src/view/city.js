import * as T from 'three';
import {paint, sculpt, TAU, V} from './sculpt.js';

// Bend the far span away from the viewer. Keep the four corners shared
// between every pair of cells, including the two stair landings.
export function world(x, z, y = 0) {
  const turn = T.MathUtils.clamp((3.5 - z) / 2, 0, 1);
  return V(x, y, z + turn * (4.1 - x) * .465);
}

function paving(random,tiles) {
  const texture = paint(1024, 1536, (ctx, w, h) => {
    ctx.fillStyle = '#888194';
    ctx.fillRect(0, 0, w, h);
    // Mottled polished stone, with fine seams inside the tactical grid.
    for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) {
      const col = 158 + Math.floor(random() * 14);
      ctx.fillStyle = 'rgb(' + col + ',' + (col - 7) + ',' + (col + 7) + ')';
      ctx.fillRect(x+.6, y+.6, 63, 63);
      ctx.strokeStyle = '#f9e9ee57';
      ctx.lineWidth = .9;
      ctx.strokeRect(x+1.5, y+1.5, 62, 62);
      for (let n = 0; n < 20; n++) {
        const a = x + random()*64, b = y + random()*64;
        ctx.fillStyle = random() < .5 ? '#684d780d' : '#f6f7ff10';
        ctx.beginPath();
        ctx.moveTo(a, b);
        ctx.lineTo(a + random()*23, b + random()*21);
        ctx.lineTo(a - random()*16, b + random()*8);
        ctx.fill();
      }
    }
    function line(coords) {
      ctx.beginPath();
      for (const [x, y] of coords) ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#c9e8ff80';
    for (let x = 0; x <= w; x += 128) line([[x, 0], [x, h]]);
    for (let y = 0; y <= h; y += 128) line([[0, y], [w, y]]);
    function compass(x, y, radius) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(radius, radius);
      const polar = (a, r) => [Math.cos(a)*r, Math.sin(a)*r];
      for (const [color, width] of [['#76583891', 4.5], ['#ffe2a5c9', 2]]) {
        ctx.lineWidth = width / radius;
        ctx.strokeStyle = color;
        for (const r of [.13, .32, .59, .62, 1]) {
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, TAU);
          ctx.stroke();
        }
        for (let i = 0; i < 8; i++) {
          const a = i * TAU / 8;
          line([polar(a-.53, .32), polar(a, i % 2 ? .77 : 1.09), polar(a+.53, .32), polar(a, .12), polar(a-.53, .32)]);
          line([polar(a-.33, 1), polar(a, .9), polar(a+.33, 1)]);
          line([polar(a, .35), polar(a, i%2 ? .76 : 1.04)]);
        }
      }
      ctx.restore();
    }
    compass(505, 1000, 245);
    compass(855, 130, 80);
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
    for (const x of [0, w]) {
      const g = ctx.createLinearGradient(x, 0, x === 0 ? 105 : w-105, 0);
      g.addColorStop(0, '#30215383');
      g.addColorStop(1, '#4d284a00');
      ctx.fillStyle = g;
      ctx.fillRect(Math.min(x, w-105), 0, 105, h);
    }
  });
  texture.anisotropy = 4;
  return texture;
}

function palaceTexture() {
  const map = paint(256, 512, (ctx, w, h) => {
    const wall = ctx.createLinearGradient(0, 0, w, 0);
    for (const [v, color] of [[0, '#575475'], [.12, '#a998ac'], [.18, '#736b8c'], [.55, '#9a91a8'], [.88, '#807394'], [1, '#beb0b7']]) wall.addColorStop(v, color);
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, w, h);
    for (let y=0; y<512; y+=52) {
      ctx.strokeStyle = '#4d44663d';
      ctx.strokeRect(0, y, w, 52);
    }
    ctx.beginPath();
    ctx.moveTo(56, 430);
    ctx.lineTo(56, 214);
    ctx.quadraticCurveTo(55, 134, 128, 69);
    ctx.quadraticCurveTo(201, 134, 200, 214);
    ctx.lineTo(200, 430);
    ctx.closePath();
    ctx.lineWidth = 32;
    ctx.strokeStyle = '#bfa7a3';
    ctx.stroke();
    ctx.lineWidth = 23;
    ctx.strokeStyle = '#494260';
    ctx.stroke();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#ecd3a2';
    ctx.stroke();
    const light = ctx.createRadialGradient(126, 313, 24, 126, 300, 234);
    light.addColorStop(0, '#fffac8');
    light.addColorStop(.64, '#ffb46f');
    light.addColorStop(1, '#d66c76');
    ctx.fillStyle = light;
    ctx.shadowColor = '#ffcb82';
    ctx.shadowBlur = 46;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.save();
    ctx.clip();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#714b53';
    for (const x of [56, 104, 152]) {
      ctx.beginPath();
      ctx.moveTo(x, 440);
      ctx.lineTo(x, 230);
      ctx.quadraticCurveTo(x, 192, x+24, 163);
      ctx.quadraticCurveTo(x+48, 192, x+48, 230);
      ctx.lineTo(x+48, 440);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(128, 64);
    ctx.lineTo(169, 134);
    ctx.lineTo(128, 172);
    ctx.lineTo(87, 134);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#c9bcc2';
    ctx.fillRect(0, 451, w, 15);
    ctx.fillStyle = '#605973';
    ctx.fillRect(0, 467, w, 22);
    ctx.fillStyle = '#d9af72';
    ctx.fillRect(0, 469, w, 4);
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

export function buildCity(scene, layout, mat, shine, glow) {
  let seed = 894;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  const b = sculpt(scene, mat), gems = sculpt(scene, shine);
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
    const r = h*.157;
    const ring = Array.from({length:6}, (_, i) => [x+Math.cos(i*TAU/6)*r, y+h*(i%2?.39:.49), z+Math.sin(i*TAU/6)*r]);
    const tip = [x, y+h, z], base = [x, y, z];
    for (let i=0; i<6; i++) {
      const p=ring[i], q=ring[(i+1)%6];
      gems.face([p,q,tip], [0x6bb2ff,0xa0e6ff,0x3371e3,0x68d4ff,0x4280dd,0xd3faff][i]);
      gems.face([p,q,base], [0xd6fcff,0x74f4ff,0x6aacf9][i%3]);
      gems.rod(p,tip,.008*h,0xdcfaff,.005*h,4);
      gems.rod(p,q,.006*h,0xb7faff,.006*h,4);
    }
    glow(scene, x, y+h*.25,z, h*1.35, 0x37bcff,.76);
  }
  function post(x,z,y,lit = true,scale = 1) {
    const w=scale*.315, h=scale*.8;
    b.box(x, y+h*.43, z, w, h*.86, w, stone);
    for (const [dy,f,tint,thick] of [[.06,1.22,ivory,.13],[.15,1.15,gold,.04],[.79,1.13,gold,.035],[.86,1.27,bone,.1],[.94,1.25,gold,.045]]) {
      b.box(x,y+dy*h,z,w*f,thick*scale,w*f,tint);
    }
    for (const dx of [-1,1]) for (const dz of [-1,1]) b.box(x+dx*w*.47,y+.45*h,z+dz*w*.47,.03,h*.57,.03,gold);
    if (lit) crystal(x,y+h*.96,z,.68*scale);
    else b.bands([[y+.95*h,w*.58,w*.58,x,z],[y+h*1.19,.01,.01,x,z]],bone,4,null,Math.PI/4);
  }
  function rail(a,c,h = .55) {
    const dist = a.distanceTo(c), n = Math.round(dist/.31);
    for (const [dy,r,tint] of [[.07,.08,stone],[.12,.025,gold],[h,.065,ivory],[h+.055,.02,gold]]) {
      const up=V(0,dy,0);
      b.rod([...a.clone().add(up)], [...c.clone().add(up)],r,tint,r,8);
    }
    for (let i=1;i<=n;i++) {
      const p=a.clone().lerp(c,i/(n+1));
      b.bands([[p.y+.09,.061,.061,p.x,p.z],[p.y+.17,.041,.041,p.x,p.z],[p.y+h-.12,.028,.028,p.x,p.z],[p.y+h-.045,.06,.06,p.x,p.z]],stone,6);
    }
  }
  function planter(x,z,y,tall) {
    b.box(x,y+.27,z,.89,.54,.88,stone);
    b.box(x,y+.57,z,.99,.1,.97,ivory);
    b.box(x,y+.635,z,.96,.04,.94,gold);
    b.box(x,y+.659,z,.86,.025,.84,0x37314a);
    b.box(x,y+.05,z,.98,.12,.97,bone);
    const height = tall ? 1.3 : .5;
    for (let k=0;k<8;k++) {
      const a = k*TAU/8, r=.23 + random()*.27;
      const end=[x+Math.cos(a)*r,y+.69+height*(.45+random()*.5),z+Math.sin(a)*r];
      b.rod([x,y+.64,z],end,.042,0x674147,.017);
      for(let j=0;j<12;j++) {
        const col=[0x70357b,0xb17bbc,0xd189d2,0x8c4eb5,0xe3acd1][Math.floor(random()*5)];
        const p=[end[0]+(random()-.5)*.49,end[1]+(random()-.5)*.46,end[2]+(random()-.5)*.5];
        b.rod(p,[p[0]+.043,p[1]+.125,p[2]+.025],.075,col,.024,5);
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
  const pavingMesh = new T.Mesh(floorGeometry,new T.MeshLambertMaterial({map:paving(random,layout.tiles)}));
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
      post(p.x,p.z,p.y,z<0 || i===2,z<0?.85:.58);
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
    post(x,3.5,0,i===0||i===2,i===0?1.26:.87);
  }
  for(const x of [-.55,7.55]) {
    for(const z of [3.5,6.17,8.84]) rail(V(x,0,z),V(x,0,z+2.67),.39);
    for(const z of [6.17,8.84,11.5]) post(x,z,0,z!==8.84,.77);
  }
  for (const [x,z,h] of [[-.85,5.65,true],[-.8,9,false],[7.98,10.96,false]]) planter(x,z,0,h);

  // Tiered inhabited façades at different depths surround the arena.
  const palaces = new T.MeshBasicMaterial({map:palaceTexture(),side:T.DoubleSide,color:0xdfdbef});
  const positions=[], uvs=[];
  function wall(x,z,width,top,bottom,count,turn=0) {
    const dx=Math.cos(turn)*width/2,dz=Math.sin(turn)*width/2;
    const p=[x-dx,bottom,z-dz],q=[x+dx,bottom,z+dz],r=[x+dx,top,z+dz],s=[x-dx,top,z-dz];
    positions.push(...p,...q,...r,...p,...r,...s);
    const rows=(top-bottom)/(z<0?2.16:3.35);
    uvs.push(0,0,count,0,count,rows,0,0,count,rows,0,rows);
    for (const side of [-1,1]) {
      const px=x+dx*side,pz=z+dz*side;
      tower(px,pz,bottom,top-bottom,.18,0x9e91a9);
      for(let y=top; y>bottom; y-=3.35) {
        tower(px,pz,y-.15,.12,.24,0xdcc9bd);
        tower(px,pz,y-.03,.035,.23,gold);
      }
    }
  }
  for(let i=-3;i<5;i++) {
    const x=i*3.48, z=-3.6-random()*2.5;
    wall(x,z,3.54,8+random()*4,-13,4);
    wall(x+1.77,z-1.6,3.2,9,-14,2,-Math.PI/2);
    wall(x,-9,4,8,-20,3);
  }
  for(let z=2; z<16; z+=3.8) {
    wall(-2.3,z,3.8,4,-18,2,Math.PI/2);
    wall(9.4,z,3.8,2,-18,3,-Math.PI/2);
  }
  wall(-.84,2.62,2.38,6,-13,1);
  wall(.345,1.56,2.14,6,-13,1,-Math.PI/2);
  post(.33,2.74,.35,true,1.65);
  const surface=new T.BufferGeometry();
  surface.setAttribute('position', new T.Float32BufferAttribute(positions,3));
  surface.setAttribute('uv', new T.Float32BufferAttribute(uvs,2));
  scene.add(new T.Mesh(surface,palaces));
  b.build();
  gems.build(false);
  return {pavingMesh,steps};
}
