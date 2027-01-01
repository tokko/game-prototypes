import * as THREE from 'three';
import {paintedSurface} from './painterly-world.js';

// Crown surface. The shared north/south avenue, public hub and mansion are reserved.
export function buildCrown(b) {
  const C = { wall: 0x40316c, wall2: 0x4c397d, edge: 0x72549b, light: 0x9971bb,
    roof: 0x38295e, dark: 0x272343, paving: 0x655183, paving2: 0x75608f,
    gold: 0xd7a35e, amber: 0xffc15c, pale: 0xd5b6d6, pink: 0xda80d5 };
  const amber = b.lit(C.amber), honey = b.lit(0xffda83);
  function mesh(vertices, indices, color) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertices.flat(), 3));
    g.setIndex(indices); g.computeVertexNormals();
    const m = new THREE.Mesh(g.toNonIndexed(), typeof color === 'number' ? b.mat(color) : color);
    b.group.add(m); return m;
  }
  function triangle(a, c, d, color) { return mesh([a, c, d], [0, 1, 2, 2, 1, 0], color); }
  function crystal(x, y, z, width, height, color = C.pink) {
    const g = new THREE.OctahedronGeometry(1, 0);
    const m = new THREE.Mesh(g, b.mat(color)); m.position.set(x, y, z);
    m.scale.set(width, height, width); b.group.add(m); return m;
  }
  function prism(x, y, z, w, h, d, color, bevel = .25) {
    const v = [], ids = [], bevelSize = Math.min(bevel, w / 4, d / 4);
    for (const [yy, inset] of [[0, bevelSize], [.22, 0], [h - .22, 0], [h, bevelSize]]) {
      for (const [xx, zz] of [[-1,-1],[1,-1],[1,1],[-1,1]]) v.push([x + xx * (w / 2 - inset), y + yy, z + zz * (d / 2 - inset)]);
    }
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
      const a = j * 4 + i, c = j * 4 + (i + 1) % 4;
      ids.push(a,a+4,c,c,a+4,c+4);
    }
    ids.push(12,14,13,12,15,14,0,1,2,0,2,3);
    return mesh(v, ids, color);
  }
  function local(x, z, angle = 0) {
    const co = Math.cos(angle), si = Math.sin(angle);
    const p = (a, y, c) => [x + a * co + c * si, y, z - a * si + c * co];
    return {
      p,
      box(a,y,c,w,h,d,color) { const q = p(a,y,c); return b.box(...q,w,h,d,color,angle); },
      beam(a,c,r,color) { return b.beam(p(...a),p(...c),r,color); },
      poly(vertices, ids, color) { return mesh(vertices.map(q => p(...q)),ids,color); }
    };
  }
  function pointed(t, x, y, z, w, h, color) {
    return t.poly([[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h*.72,z],
      [x+w*.31,y+h*.88,z],[x,y+h,z],[x-w*.31,y+h*.88,z],[x-w/2,y+h*.72,z]],
      [0,1,2,0,2,3,0,3,4,0,4,5,0,5,6],color);
  }
  function vault(t,x,y,z,w,h,color,band=0) {
    const spring=h*.58, end=h-spring;
    const path=[[x-w/2,y,z]];
    for(let i=0;i<=12;i++){
      const a=Math.PI-i*Math.PI/12;
      path.push([x+w*.5*Math.cos(a),y+spring+end*Math.sin(a),z]);
    }
    path.push([x+w/2,y,z]);
    if(!band)return t.poly(path,path.slice(1,-1).flatMap((_,i)=>[0,i+1,i+2]),color);
    const outer=path.map(([px,py,pz])=>[x+(px-x)*(1+2*band/w),py+band*Math.max(0,(py-y-spring)/end),pz]);
    for(let i=0;i<path.length-1;i++){
      const shade=i%3===0?C.edge:color;
      t.poly([path[i],path[i+1],outer[i+1],outer[i]], [0,1,2,0,2,3],shade);
    }
  }
  function window(t, x, y, z, w = 1.65, h = 2.35, ornate = false, occupant = false) {
    const vaulted=b.painterly&&ornate;
    if(vaulted){
      vault(t,x,y-.03,z,w+.24,h+.14,C.roof);
      vault(t,x,y,z+.035,w,h,amber);
      vault(t,x,y,z+.07,w,h,C.wall2,.12);
    }else{
      pointed(t,x,y-.13,z,w+.35,h+.32,C.roof);
      pointed(t,x,y,z+.035,w,h,amber);
    }
    t.box(x,y+.05,z+.12,w+.35,.16,.28,C.edge);
    t.box(x,y+h*.45,z+.085,.075,h*.9,.09,C.dark);
    t.box(x,y+h*.48,z+.085,w,.075,.09,C.dark);
    if (ornate&&!vaulted) {
      t.beam([x-w*.62,y-.1,z+.13],[x-w*.62,y+h*.78,z+.13],.09,C.edge);
      t.beam([x+w*.62,y-.1,z+.13],[x+w*.62,y+h*.78,z+.13],.09,C.edge);
      t.beam([x-w*.62,y+h*.78,z+.13],[x,y+h+.2,z+.13],.09,C.edge);
      t.beam([x,y+h+.2,z+.13],[x+w*.62,y+h*.78,z+.13],.09,C.edge);
    }
    if (occupant) {
      const q = t.p(x+.25,y+.46,z+.1);
      b.cyl(q[0],q[1],q[2],.16,.22,.69,6,b.lit(0x865047));
      const head = t.p(x+.25,y+.99,z+.11);
      b.cyl(...head,.15,.15,.27,7,b.lit(0x865047));
      t.beam([x+.12,y+.69,z+.12],[x-.05,y+.48,z+.12],.065,b.lit(0x865047));
      t.beam([x+.39,y+.68,z+.12],[x+.61,y+.91,z+.12],.06,b.lit(0x865047));
      const guest=t.p(x-.37,y+.45,z+.105);
      b.cyl(...guest,.13,.2,.7,6,b.lit(0x6b4750));
      b.cyl(guest[0],y+.97,guest[2],.135,.135,.26,7,b.lit(0x6b4750));
      for(const side of [-1,1]) t.beam([x+side*w*.47,y+.08,z+.13],
        [x+side*w*.47,y+h*.68,z+.13],.023,0xd7ae74);
    }
  }
  function sunburst(t, y, z, size = 1) {
    t.poly([[-1.95*size,y,z],[1.95*size,y,z],[0,y+1.65*size,z]], [0,1,2], C.edge);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (.08 + i * .12), r = 1.5 * size;
      t.poly([[0,y+.12,z+.025],[Math.cos(a-.045)*r,y+Math.sin(a-.045)*r,z+.025],
        [Math.cos(a+.045)*r,y+Math.sin(a+.045)*r,z+.025]], [0,1,2], honey);
    }
    t.beam([-2.03*size,y-.05,z+.05],[0,y+1.74*size,z+.05],.14*size,C.light);
    t.beam([0,y+1.74*size,z+.05],[2.03*size,y-.05,z+.05],.14*size,C.light);
  }
  function stair(x, z1, z2, w, y1, y2) {
    const count = Math.ceil(Math.abs(y2-y1)/.25), dz = (z2-z1)/count;
    for (let i = 0; i < count; i++) {
      const top = y1+(y2-y1)*(i+1)/count;
      b.box(x,top-.12,z1+dz*(i+.5),w,.24,Math.abs(dz)+.025,i%2 ? C.paving : C.edge);
    }
    b.ramp(x,z1,x,z2,w,y1,y2);
  }
  function lantern(x, z, y = 0, facing = 1, size = 1) {
    prism(x,y,z,.42,.55,.42,C.wall2,.08);
    b.beam([x,y+.4,z],[x,y+3.45*size,z],.085,C.wall2);
    b.beam([x,y+3.45*size,z],[x+facing*.7*size,y+3.62*size,z],.075,C.gold);
    b.beam([x+facing*.7*size,y+3.62*size,z],[x+facing*.86*size,y+3.38*size,z],.06,C.gold);
    b.lamp(x+facing*.83*size,y+3.02*size,z,size);
  }
  function flowers(x,y,z,scale = 1) {
    b.cyl(x,y+.23*scale,z,.26*scale,.19*scale,.46*scale,5,C.wall2);
    for (const [dx,dz,dy] of [[-.27,0,.8],[.08,.12,1.05],[.3,-.08,.73]]) {
      b.beam([x,y+.36*scale,z],[x+dx*scale,y+dy*scale,z+dz*scale],.025*scale,C.gold,5);
      crystal(x+dx*scale,y+(dy+.12)*scale,z+dz*scale,.14*scale,.25*scale);
    }
  }
  function bench(x,z,y=0,angle=0) {
    const t = local(x,z,angle);
    t.box(0,y+.48,0,2.25,.18,.65,0x854367);
    t.box(0,y+.4,0,2.35,.1,.72,C.gold);
    for (const q of [-1,1]) { t.box(q,y+.24,0,.15,.48,.5,C.wall2); t.box(q,y+.9,.3,.16,1,.16,C.edge); }
    pointed(t,0,y+.55,.3,1.9,.95,C.wall2);
    t.beam([-1,y+1.23,.32],[0,y+1.55,.32],.045,C.gold);
    t.beam([0,y+1.55,.32],[1,y+1.23,.32],.045,C.gold);
    b.wall(x,z,Math.abs(Math.cos(angle))*2.3+.65*Math.abs(Math.sin(angle)),
      Math.abs(Math.sin(angle))*2.3+.65*Math.abs(Math.cos(angle)),y,.65);
  }
  function fence(x1,x2,z,y=0) {
    const n = Math.ceil((x2-x1)/2.2);
    b.box((x1+x2)/2,y+.25,z,x2-x1,.5,.4,C.wall2);
    b.wall((x1+x2)/2,z,x2-x1,.4,y,1.1);
    for (let i = 0; i <= n; i++) {
      const x = x1+(x2-x1)*i/n;
      b.box(x,y+.65,z,.24,1.3,.28,C.edge);
      crystal(x,y+1.42,z,.2,.29,C.pink);
      if (i<n) {
        const mid = x+(x2-x1)/n/2;
        const half=(x2-x1)/n/2;
        crystal(mid,y+.77,z,half*.91,.55,0xb069cc);
        b.beam([x,y+.77,z],[x+half,y+1.31,z],.035,C.light);
        b.beam([x+half,y+1.31,z],[x+2*half,y+.77,z],.035,C.light);
      }
    }
  }
  function house(x,z,{w=9,d=9,h=7.6,base=0,angle=0,flat=false,seed=0,door=true,rich=false,occupants=false,openHall=false}={}) {
    const t = local(x,z,angle), palette=[C.wall,C.wall2,0x514171,0x3e376a,0x59427d];
    const rotated = Math.abs(Math.sin(angle))>.5;
    function bodyBlock(lx,lz,bw,bd,by,bh) {
      const body=prism(lx,by,lz,bw,bh,bd,palette[seed%palette.length],.22);
      body.position.set(x,0,z); body.rotation.y=angle;
      const q=t.p(lx,by,lz), co=Math.abs(Math.cos(angle)), si=Math.abs(Math.sin(angle));
      b.wall(q[0],q[2],bw*co+bd*si,bw*si+bd*co,by,bh);
    }
    if(openHall) {
      bodyBlock(-(w+3.8)/4,0,(w-3.8)/2,d,base,h);
      bodyBlock((w+3.8)/4,0,(w-3.8)/2,d,base,h);
      bodyBlock(0,-1.05,3.8,d-2.1,base,h);
      bodyBlock(0,d/2-1.05,3.8,2.1,base+3.55,h-3.55);
    } else bodyBlock(0,0,w,d,base,h);
    t.box(0,base+.25,0,w+.3,.5,d+.3,C.wall2);
    // Broad crystal planes, kept beneath the windows, give each grown wall a silhouette of light.
    t.poly([[-w/2+.18,base+.5,d/2+.014],[openHall?-1.95:w*.16,base+h*.48,d/2+.014],
      [-w/2+.18,base+h-.2,d/2+.014]], [0,1,2], seed%2?0x62498e:0x51417d);
    t.poly([[openHall?1.95:w*.16,base+h*.48,d/2+.016],[w/2-.18,base+.5,d/2+.016],
      [w/2-.18,base+h-.2,d/2+.016]], [0,1,2], seed%2?0x574180:0x48366e);
    for (const a of [-1,1]) for (const c of [-1,1]) t.box(a*(w/2-.16),base+h/2,c*(d/2-.16),.32,h,.32,C.edge);
    const floors=h>6 ? Math.max(2,Math.floor(h/3.65)) : 1;
    for (let level=0;level<floors;level++) {
      const fy=base+.8+level*3.65;
      for (const wx of [-w*.3,w*.3]) window(t,wx,fy,d/2+.03,Math.min(1.7,w*.17),floors===1?2:2.4,rich,occupants&&level===1);
      if (!door || level>0) window(t,0,fy,d/2+.03,1.7,2.4,rich,occupants&&level===1);
      // Side windows make the whole block read as inhabited, including roof-route alleys.
      for (const side of [-1,1]) {
        const st=local(x,z,angle+side*Math.PI/2);
        for (const sx of [-d*.26,d*.26]) window(st,sx,fy,w/2+.04,1.25,2.05,false);
      }
    }
    if (door) {
      if(openHall) {
        t.box(0,base+1.95,d/2-2.08,3.75,2.7,.06,0x86543d);
        t.box(0,base+.53,d/2-1,3.8,.14,2.15,0xc08d60);
        const q=t.p(0,base+.6,d/2-1); b.floor(q[0],q[2],3.8,2.1,base+.6);
        for(const side of [-1,1]) {
          t.box(side*1.82,base+1.8,d/2-.44,.12,2.4,.85,0x9c704c);
          t.box(side*1.9,base+1.8,d/2+.09,.15,2.5,.18,C.gold);
          if(!b.painterly)t.beam([side*1.9,base+2.95,d/2+.12],[0,base+3.7,d/2+.12],.11,C.edge);
        }
        if(b.painterly){
          vault(t,0,base+.6,d/2+.17,3.72,2.95,C.wall2,.18);
          vault(t,0,base+.6,d/2+.209,3.74,2.95,C.edge,.035);
          t.box(0,base+2.64,d/2-.12,3.7,.085,.085,C.gold);
          for(const sx of [-.94,0,.94])t.beam([sx,base+2.64,d/2-.12],
            [sx,base+3.34-Math.abs(sx)*.12,d/2-.12],.028,C.gold);
        }else pointed(t,0,base+2.75,d/2+.035,3.6,.84,b.lit(0xe9a45b));
        for(const [role,sx,variant] of [['lady',-.85,1],['gentleman',.85,4]]) {
          const guest=t.p(sx,base+.6,d/2-1.05);
          b.person(role,guest[0],guest[2],angle+Math.PI,{y:guest[1],variant,action:'watch',name:'A guest at the townhouse'});
        }
        const glow=t.p(0,base+2.9,d/2-1.35); b.lamp(...glow,.46);
      } else {
        pointed(t,0,base+.55,d/2+.04,2.05,3.05,C.roof);
        pointed(t,0,base+.6,d/2+.08,1.63,2.75,rich?amber:0x80504d);
        t.box(0,base+.69,d/2+.12,1.66,.14,.12,C.gold);
        t.box(0,base+1.77,d/2+.13,.045,2.2,.08,C.gold);
        const handle=t.p(.55,base+1.65,d/2+.2); b.glow(...handle,.045,C.gold);
      }
      for (let i=0;i<3;i++) {
        const q=t.p(0,base+.1+i*.2,d/2+.85-i*.24), stepWidth=openHall?4.3:2.6;
        b.box(...q,stepWidth,.2,.54,C.edge,angle);
        b.floor(q[0],q[2],rotated?.54:stepWidth,rotated?stepWidth:.54,base+.2+i*.2);
      }
      if (rich) sunburst(t,base+3.75,d/2+.65,openHall?1.18:.94);
      for (const sx of openHall?[-2.15,2.15]:[-1.4,1.4]) {
        const q=t.p(sx,base+2.55,d/2+.54); b.lamp(...q,.72);
      }
    }
    for(let floor=1;floor<floors;floor++) t.box(0,base+.2+floor*3.65,0,w+.55,.28,d+.55,C.edge);
    t.box(0,base+h+.08,0,w+.7,.24,d+.7,C.edge);
    if (flat) {
      b.floor(x,z,rotated?d+.7:w+.7,rotated?w+.7:d+.7,base+h+.2);
      if (seed%3===0) {
        for (const side of [-1,1]) {
          t.box(side*(w*.4),base+h+1, -d*.25,.22,1.65,.22,C.edge);
          t.box(side*(w*.4),base+h+1.55,d*.25,.22,2.75,.22,C.edge);
          t.beam([side*w*.4,base+h+1.65,-d*.25],[side*w*.4,base+h+2.2,d*.25],.09,C.edge);
        }
      }
    } else {
      t.poly([[-w/2-.7,base+h+.2,-d/2-.7],[w/2+.7,base+h+.2,-d/2-.7],
        [w/2+.7,base+h+.2,d/2+.7],[-w/2-.7,base+h+.2,d/2+.7],
        [-w*.32,base+h+2.3,0],[w*.32,base+h+2.3,0]],
        [0,4,1,1,4,5,1,5,2,2,5,3,3,5,4,3,4,0],C.roof);
      t.beam([-w*.32,base+h+2.3,0],[w*.32,base+h+2.3,0],.07,C.gold);
      if (rich) {
        t.poly([[-1.5,base+h+.17,d/2+.74],[1.5,base+h+.17,d/2+.74],[0,base+h+1.9,d/2+.74]], [0,1,2],C.wall2);
        t.beam([-1.65,base+h+.12,d/2+.75],[0,base+h+2,d/2+.75],.14,C.light);
        t.beam([0,base+h+2,d/2+.75],[1.65,base+h+.12,d/2+.75],.14,C.light);
      }
      t.box(w*.33,base+h+1.7,-d*.27,.65,2.8,.65,C.wall2);
    }
  }
  function paving(x,z,w,d,y=0,step=4.5) {
    b.box(x,y-.07,z,w,.12,d,C.paving);
    const nx=Math.floor(w/step), nz=Math.floor(d/step);
    for(let i=0;i<nx;i++) for(let j=0;j<nz;j++) {
      const px=x-w/2+(i+.5)*w/nx, pz=z-d/2+(j+.5)*d/nz;
      triangle([px-w/nx/2,y+.001,pz-d/nz/2],[px+w/nx/2,y+.001,pz+d/nz/2],
        [px-w/nx/2,y+.001,pz+d/nz/2],(i+j)%3===0?0x80648f:0x5c4a7b);
    }
  }

  // Continuous, unobstructed approaches connect all authored neighbourhoods.
  paving(0,-47,15,166);
  paving(0,17,243,13);
  paving(0,-22,240,12);
  paving(0,-115,247,13);
  paving(0,112,246,14);
  paving(-110,-2,13,225);
  const firstDryPavers=b.prop('BarrierStreetTiles',82,0,-35+75/13);
  if(firstDryPavers){
    firstDryPavers.scale.z*=150/(13*12);
    for(let i=1;i<13;i++){
      const tiles=b.prop('BarrierStreetTiles',82,0,-35+(i+.5)*150/13,i%2?Math.PI:0);
      tiles.scale.z*=150/(13*12);
    }
  }else paving(82,40,12,150);
  paving(35,-25,13,82);
  for(const z of [-117,-91,-51,-20,17]) for(const x of [-9,9]) lantern(x,z);
  for(const x of [-116,-94,-54,-30,29,53,78,105]) { lantern(x,9); lantern(x,119,0,-1); }

  // The stakeout: an intimate outdoor table, an open street, and a single readable doorway.
  house(45,-34,{w:11,d:10,h:8.6,angle:.1,rich:true,occupants:true,openHall:true,seed:1});
  fence(39,42.3,-26.8); fence(48.7,52.8,-26.8);
  stair(45.5,-26.75,-28.85,6.2,0,.6);
  house(59,-40,{w:11,d:11,h:8.4,rich:true,seed:2});
  house(20,-47,{w:8,d:10,h:7.7,rich:true,seed:0});
  house(20,-15,{w:11,d:15,h:8.2,rich:true,angle:Math.PI/2,seed:3});
  if(b.painterly){
    const colors=[0x666682,0x6d5f7c,0x655776,0x74667e,0x5c5774,0x78667c];
    const points=[],indices=[],tints=[];
    const tone=new THREE.Color();
    for(let row=0;row<14;row++){
      const z=-28+row*.86;
      for(let col=-1;col<19;col++){
        const x=24+(col+.5*(row%2))*1.56;
        const l=Math.max(24,x+.021),r=Math.min(52,x+1.54);
        if(r-l<.08)continue;
        const back=z+.016,front=Math.min(-16,z+.84),i=points.length;
        const bevel=Math.min(.09,(r-l)*.19);
        points.push([l+bevel,.012,back],[l,.012,back+bevel],[l,.012,front-bevel],[l+bevel,.012,front],
          [r-bevel,.012,front],[r,.012,front-bevel],[r,.012,back+bevel],[r-bevel,.012,back]);
        for(let k=1;k<7;k++)indices.push(i,i+k,i+k+1);
        tone.setHex(colors[((col+3)*49+row*13)%colors.length]);
        for(let k=0;k<8;k++)tints.push(tone.r*(.94+.015*k),tone.g*(.94+.015*k),tone.b*(.94+.015*k));
      }
    }
    b.box(38,-.035,-22,28,.065,12,0x3c3453);
    const pavingMesh=mesh(points,indices,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide}));
    const indexTints=indices.flatMap(i=>tints.slice(i*3,i*3+3));
    pavingMesh.geometry.setAttribute('color',new THREE.Float32BufferAttribute(indexTints,3));
  }else paving(38,-22,28,12);
  // A covered terrace ends at Kyra's seat, with its pendant rhythm across the upper left.
  const awning=local(31,-15);
  b.cameraWall(30.2,-17,8.35,13.95,2.68,.37);
  const canopy=b.painterly?[paintedSurface(0x573652,'cloth'),paintedSurface(0x6d4669,'cloth')]:[0x582e60,0x79416e];
  const tableTop=b.painterly?paintedSurface(0x553f68,'stone',{roughness:.67}):0x51376f;
  const tableLip=b.painterly?paintedSurface(0xd2a063,'brass',{metalness:.22,roughness:.61}):C.gold;
  for(let i=0;i<4;i++) {
    const x=-5+i*2.1, near=-9+i*.8, far=near+.8;
    awning.poly([[x,2.7,near],[x+2.1,2.7,far],[x+1.05,3.03,1],
      [x,2.7,5],[x+2.1,2.7,5]], [0,2,1,0,3,2,2,3,4,2,4,1],canopy[i%2]);
    awning.poly([[x,2.7,near],[x+2.1,2.7,far],[x+1.05,2.52,(near+far)/2]], [0,1,2],b.painterly?canopy[0]:0x602d5c);
    awning.beam([x,2.7,near],[x+1.05,2.52,(near+far)/2],.035,C.gold);
    awning.beam([x+1.05,2.52,(near+far)/2],[x+2.1,2.7,far],.035,C.gold);
  }
  for(const [x,z] of [[26,-19.8],[26,-10.2],[34.4,-10.2]]) {
    b.beam([x,.05,z],[x,2.7,z],.075,C.gold);
    prism(x,0,z,.3,.45,.3,C.wall2,.05);
  }
  const amberGlass=new THREE.MeshStandardMaterial({color:0xffcb70,emissive:0xc57922,emissiveIntensity:.8,roughness:.17,metalness:.08,transparent:true,opacity:.48,depthWrite:false,side:THREE.DoubleSide});
  const clearGlass=new THREE.MeshStandardMaterial({color:0xffe6bd,roughness:.1,metalness:.12,transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide});
  const amberDrink=new THREE.MeshStandardMaterial({color:0xffa51e,emissive:0xc66a0e,emissiveIntensity:.7,roughness:.1,transparent:true,opacity:.64,depthWrite:false,side:THREE.DoubleSide});
  function cafeLantern(x,y,z,s) {
    if(b.prop('CafeLantern',x,y-.28*s,z,0,3.8*s))return;
    b.cyl(x,y-.05*s,z,.29*s,.18*s,.36*s,6,amberGlass);
    b.cyl(x,y+.27*s,z,.17*s,.29*s,.28*s,6,amberGlass);
    b.cyl(x,y-.25*s,z,.2*s,.23*s,.07*s,6,C.gold);
    b.cyl(x,y+.44*s,z,.17*s,.19*s,.07*s,6,C.gold);
    b.cyl(x,y+.02*s,z,.095*s,.105*s,.34*s,6,honey);
    for(let i=0;i<6;i++) {
      const a=i*Math.PI/3, dx=Math.sin(a), dz=Math.cos(a);
      b.beam([x+dx*.18*s,y-.22*s,z+dz*.18*s],[x+dx*.29*s,y+.13*s,z+dz*.29*s],.018*s,C.gold);
      b.beam([x+dx*.29*s,y+.13*s,z+dz*.29*s],[x+dx*.17*s,y+.41*s,z+dz*.17*s],.018*s,C.gold);
    }
  }
  for(const [x,z] of [[27.2,-22.3],[29.5,-21.5],[32.3,-20.4]]) {
    b.beam([x,2.8,z],[x,2.52,z],.035,C.gold);
    cafeLantern(x,2.28,z,.56);
  }
  const vaseGlass=new THREE.MeshStandardMaterial({color:0xc878b3,roughness:.3,transparent:true,opacity:.82,depthWrite:false,side:THREE.DoubleSide});
  function table(x,z,hero=false,angle=0) {
    const t=local(x,z,angle);
    if(!b.prop('CafeTable',x,0,z,angle)){
      b.cyl(x,.045,z,.21,.27,.09,8,C.gold);
      b.cyl(x,.36,z,.075,.16,.62,6,C.wall2);
      b.cyl(x,.67,z,.39,.09,.13,8,C.edge);
      b.cyl(x,.746,z,.58,.58,.022,b.painterly?28:12,tableLip);
      b.cyl(x,.757,z,.552,.552,.006,b.painterly?28:12,tableTop);
    }
    // A compact jewel setting leaves the street visible above the thin table rim.
    const flower=t.p(-.21,.76,-.3);
    b.cyl(flower[0],.81,flower[2],.075,.045,.1,6,0x99539e);
    b.cyl(flower[0],.9,flower[2],.047,.075,.08,6,vaseGlass);
    b.cyl(flower[0],.943,flower[2],.05,.05,.009,6,C.gold);
    for(const [dx,dz,dy] of [[-.065,.005,.285],[.012,.025,.365],[.07,-.018,.255]]) {
      b.beam([flower[0],.89,flower[2]],[flower[0]+dx,.76+dy,flower[2]+dz],.006,C.gold,5);
      const petal=crystal(flower[0]+dx,.79+dy,flower[2]+dz,.044,.08,dx<0?0xf2a4ce:0xd878b8);
      petal.scale.z=.025; petal.rotation.z=-dx*4;
      b.beam([flower[0]+dx,.765+dy,flower[2]+dz+.026],[flower[0]+dx,.86+dy,flower[2]+dz+.026],.004,0xffd09d,5);
    }
    const drink=t.p(-.28,0,-.04);
    b.cyl(drink[0],.768,drink[2],.042,.045,.016,8,0xeccba3);
    b.cyl(drink[0],.832,drink[2],.008,.008,.112,6,0xf3d7ab);
    b.cyl(drink[0],.928,drink[2],.073,.011,.08,8,clearGlass);
    b.cyl(drink[0],.922,drink[2],.059,.011,.061,8,amberDrink);
    const glassRim=new THREE.Mesh(new THREE.TorusGeometry(.072,.0022,4,8),b.mat(0xffe5b3));
    glassRim.rotation.x=Math.PI/2; glassRim.position.set(drink[0],.97,drink[2]); b.group.add(glassRim);
    b.beam([drink[0]-.052,.955,drink[2]+.024],[drink[0]-.012,.89,drink[2]+.01],.004,0xffe4ad,5);
    const garnish=new THREE.Mesh(new THREE.TorusGeometry(.026,.008,4,8,Math.PI*1.65),b.mat(0xf6bd45));
    garnish.position.set(drink[0]+.043,.992,drink[2]); garnish.rotation.set(.3,.4,.5); b.group.add(garnish);
    const candle=t.p(.12,0,-.16);
    cafeLantern(candle[0],.83,candle[2],.26);
    for(const [rx,rz,rw,length,color] of [[-.28,-.04,.032,.15,0xffd073],[-.21,-.3,.048,.17,0xe68ecb],[.12,-.16,.045,.14,0xffd57a]]) {
      const reflection=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.18,depthWrite:false,side:THREE.DoubleSide});
      t.poly([[rx-rw,.764,rz+.03],[rx+rw,.764,rz+.03],[rx+rw*.45,.764,rz+length],[rx-rw*.45,.764,rz+length]],
        [0,1,2,0,2,3],reflection);
    }
    // The asymmetric crystal fan stays visible beside the supported leaning torso.
    const seat=t.p(0,0,.8);
    if(!b.prop('CafeChair',...seat,angle)){
    t.box(0,.46,.8,.58,.12,.56,0x97456f);
    for(const dx of [-.24,.24]) for(const dz of [.56,1.03]) t.box(dx,.23,dz,.055,.46,.055,C.gold);
    pointed(t,-.28,.45,.98,1,.84,0x743c7e);
    t.poly([[-.75,.49,.995],[-.28,1.24,.995],[-.28,.49,.995]], [0,1,2],0x9a5eaa);
    t.poly([[-.75,.49,.997],[-.75,1.01,.997],[-.28,.78,.997]], [0,1,2],0xb071bf);
    for(const side of [-1,1]) {
      t.beam([-.28+side*.52,.5,1.01],[-.28+side*.52,1.07,1.01],.04,C.gold);
      t.beam([-.28+side*.52,1.07,1.01],[-.28,1.31,1.01],.04,C.gold);
    }
    }
    if(!hero) b.person('lady',seat[0],seat[2],angle,{action:'sit',variant:3});
    b.wall(x,z,.7,.7,0,.76);
  }
  table(34+Math.sin(.81)*.8,-17-Math.cos(.81)*.8,true,-.81);
  table(27,-13); table(30,-21.8,false,Math.PI);
  const patronChair=local(29.5,-21.15,-.65);
  patronChair.box(0,.46,0,.58,.12,.56,0x97456f);
  for(const x of [-.24,.24]) for(const z of [-.23,.23]) patronChair.box(x,.23,z,.055,.46,.055,C.gold);
  pointed(patronChair,0,.46,.29,.58,.66,C.wall2);
  for(const side of [-1,1]) patronChair.beam([side*.3,.48,.31],[side*.3,1,.31],.035,C.gold);
  b.person('gentleman',29.5,-21.15,-.65,{action:'sit',variant:4,name:'A café patron'});
  b.mark('cafe','The stakeout · Café',34,-17,-.13,{frame:7,pitch:.03,distance:.97,shoulder:.61});
  b.person('markus',37.1,-22.6,-1.02,{name:'Markus',action:'walktalk',speed:1.1,line:'A private appointment. You understand.',path:[[37.1,-22.6],[37.9,-23.3],[37.1,-22.6]]});
  b.person('gentleman',38.55,-23.15,-.48,{name:'The gentleman with the gold cane',action:'walk',speed:1.1,variant:2,path:[[38.55,-23.15],[39.35,-23.85],[38.55,-23.15]]});
  b.person('june',46.1,-28.3,Math.PI,{name:'Mama June',y:.4,line:'Discretion is part of the service.'});
  b.person('clerk',29.7,-23.3,-1.2,{name:'Café attendant',action:'carry',variant:3,line:'Your drink, madam. The table is yours.'});
  b.cyl(30.03,1.04,-23.42,.23,.23,.035,12,0xb48c58);
  for(const x of [29.92,30.13]) { b.cyl(x,1.11,-23.42,.045,.035,.11,8,0xe8cda2); b.cyl(x,1.169,-23.42,.035,.035,.008,8,0x774338); }
  b.person('lady',31.1,-31.7,0,{variant:2,action:'walk',path:[[31.1,-31.7],[29.8,-38],[31.1,-31.7]]});
  b.person('gentleman',32.2,-31.4,0,{variant:1,action:'walk',path:[[32.2,-31.4],[31,-38],[32.2,-31.4]]});
  b.person('lady',34.8,-51,0,{y:1.75,variant:4});
  b.person('clerk',30.3,-33.5,0,{variant:3,action:'walk',path:[[30.3,-33.5],[30.7,-36.8],[30.3,-33.5]]});
  b.note(35,-16.2,'A borrowed bonnet','A quiet drink, a clear view of the townhouse. Keep the two fine suits and their walking canes in sight.');

  // Rising commercial terraces flank the axis rather than closing its through route.
  for(const [x,z,y,w,d] of [[39,-66,2.4,47,18],[39,-91,5,47,22]]) {
    prism(x,0,z,w,y,d,C.wall2,.4); b.floor(x,z,w,d,y);
    b.wall(x,z,w,d,0,y);
    for(const sx of [x-w/2+.4,x+w/2-.4]) { b.box(sx,y+.35,z,.45,.7,d-1,C.edge); }
    const front=z+d/2+.045;
    for(let xx=x-w/2+2;xx<x+w/2-1;xx+=3.8) {
      if(Math.abs(xx-(y<3?38:44))<5) continue;
      window(local(xx,front),0,.38,0,1.2,Math.min(2.2,y-.65),false);
    }
  }
  // Warm little shop bays carry the street scale up the long incline.
  for(const [x,z] of [[25.8,-42.5],[29.5,-53]]) {
    prism(x,0,z,3.6,3.7,3.6,C.wall2,.22); b.wall(x,z,3.6,3.6,0,3.7);
    b.box(x,3.76,z,4.1,.22,4.1,C.edge);
    window(local(x,z),0,.65,1.845,2.15,2.6,true,true);
    for(const side of [-1,1]) window(local(x,z,side*Math.PI/2),0,.8,1.845,1.4,2.3,false);
    b.box(x,.95,z+2,2.5,.18,.65,C.gold);
    b.beam([x-1.6,3.3,z+1.9],[x+1.6,3.3,z+1.9],.055,C.gold);
    b.lamp(x-1.45,2.82,z+2.03,.52); b.lamp(x+1.45,2.82,z+2.03,.52);
  }
  function risingStreet(x1,z1,x2,z2,width,y1,y2) {
    const dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz),nx=-dz/len*width/2,nz=dx/len*width/2;
    const a=[x1-nx,y1,z1-nz],c=[x1+nx,y1,z1+nz],d=[x2-nx,y2,z2-nz],e=[x2+nx,y2,z2+nz];
    mesh([a,c,d,e],[0,1,2,1,3,2],C.paving2);
    b.ramp(x1,z1,x2,z2,width,y1,y2);
    for(const [start,end] of [[a,d],[c,e]]) {
      mesh([start,end,[start[0],0,start[2]],[end[0],0,end[2]]],
        [0,1,2,1,3,2,2,1,0,2,3,1],C.wall2);
      b.beam([start[0],start[1]+.09,start[2]],[end[0],end[1]+.09,end[2]],.075,C.light);
    }
    for(let i=1;i<6;i++) {
      const t=i/6,x=x1+dx*t,z=z1+dz*t,y=y1+(y2-y1)*t;
      b.beam([x-nx,y+.008,z-nz],[x+nx,y+.008,z+nz],.013,0x897099,4);
    }
  }
  risingStreet(28,-34,38,-57.3,7.5,0,2.4);
  risingStreet(38,-70,44,-80.3,7.2,2.4,5);
  for(const [x,z,y,h,w,d] of [[21,-67,2.4,8.4,9,14],[52,-67,2.4,9.5,9,14],
    [20,-90,5,9,9,14],[58,-95,5,12,8,12],[29,-86,5,7.4,5,8],[52,-85,5,8.2,6,6]]) {
    house(x,z,{w,d,h,base:y,rich:true,seed:Math.round(x)%5});
  }
  // The upper road bends uphill to a third inhabited terrace instead of ending at a wall of towers.
  prism(43,0,-99,14,9,12,C.wall2,.4); b.floor(43,-99,14,12,9); b.wall(43,-99,14,12,0,9);
  for(const x of [38.5,47.5]) for(const y of [1,4.2]) window(local(x,-92.96),0,y,0,1.35,2.3,false);
  risingStreet(44,-83,43,-93.3,5.4,5,9);
  lantern(39,-96,9); b.person('clerk',43.8,-96.8,Math.PI,{y:9,variant:1});
  b.mark('spires','The high commercial terraces',35,-70,0,{y:2.4,pitch:.24,distance:4.2});
  for(const z of [-57,-72]) { lantern(29,z,2.4); lantern(41,z,2.4,-1); }
  b.person('shopkeeper',30,-57,0,{y:2.4,name:'Crystal cloth merchant',line:'Grown crystal, spun thin enough for a sleeve.'});
  b.person('clerk',38,-68,Math.PI,{y:2.4,variant:1,path:[[38,-68],[38,-57],[38,-68]]});
  b.person('mage',35,-88,Math.PI,{y:5,line:'Every window, every lamp, every thread draws from the same supply.'});
  // Shop stalls occupy the terrace sides, leaving the central flight visible.
  for(const [x,z] of [[29,-66],[42,-62]]) {
    b.box(x,3.1,z,2.5,1.4,1.4,C.wall2); b.box(x,3.85,z,2.7,.12,1.6,C.gold);
    b.box(x,5.2,z,3,.14,2.2,0x964a79);
    for(const dx of [-1.3,1.3]) b.beam([x+dx,2.4,z],[x+dx,5.2,z],.055,C.gold);
    for(let i=0;i<4;i++) crystal(x-.85+i*.55,4.12,z,.15,.28,0xb893d5);
  }

  // Occupied spires, each with a masonry base, warm windows and a slender roof crown.
  function tower(x,z,w,h,base=0,seed=0) {
    const bodyH=h*.68;
    prism(x,base,z,w,bodyH*.42,w,C.wall2,.35);
    prism(x,base+bodyH*.42,z,w*.82,bodyH*.3,w*.82,C.wall2,.3);
    prism(x,base+bodyH*.72,z,w*.62,bodyH*.28,w*.62,C.wall2,.24);
    b.wall(x,z,w,w,base,bodyH);
    for(let level=4;level<bodyH-2;level+=5) {
      const band=level<bodyH*.42?w:level<bodyH*.72?w*.82:w*.62;
      const ledge=level<bodyH*.42?bodyH*.42:level<bodyH*.72?bodyH*.72:bodyH;
      const paneHeight=Math.min(2.6,ledge-level-.22);
      b.box(x,base+level-.3,z,band+.35,.22,band+.35,C.edge);
      if(paneHeight<1) continue;
      for(const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5]) {
        const t=local(x,z,angle);
        for(const wx of [-band*.23,band*.23]) window(t,wx,base+level,band/2+.04,.55,paneHeight,false);
        if(band>3.5) window(t,0,base+level+.1,band/2+.045,.48,Math.max(1,paneHeight-.2),false);
        for(const side of [-1,1]) t.beam([side*band*.45,base+level-.1,band/2+.05],
          [side*band*.45,base+level+paneHeight,band/2+.05],.035,0xaf8399);
      }
    }
    b.cyl(x,base+bodyH+.7,z,w*.38,w*.49,1.4,4,C.roof).rotation.y=Math.PI/4;
    b.cyl(x,base+bodyH+(h-bodyH)/2+.7,z,0,w*.34,h-bodyH,4,seed%2?C.edge:C.roof).rotation.y=Math.PI/4;
    crystal(x,base+h+1.1,z,.23,.7,C.gold);
  }
  for(const t of [[45,-101,6,51,9,0],[22,-99,4,27,5,1],[56,-96,5,38,5,2],
    [31,-100,4,32,5,0],[41,-112,3.8,44,0,1],[36.8,-92,2.4,28,5,1],
    [33,-99,2.2,26,5,0],[49.8,-109,3,37,0,1],
    [65,-71,7,31,0,1],[65,-93,7,43,0,0],[53,-83,4,24,5,1],
    [-31,-76,8,45,0,0],[-43,-88,6,36,0,1],[-21,-92,6,51,0,0],[-36,-106,5,29,0,1]]) tower(...t);

  // Low residential canyon for the dry-street storm view, with a clear sky overhead.
  function barrierHouse(x,z,h,angle,seed){
    const w=10.8,d=8.5;
    const tall=h>6;
    const home=b.prop(tall?'BarrierHouseTall':'BarrierHouseLow',x,0,z,angle);
    if(!home){house(x,z,{w,d,h,angle,flat:true,seed});return false;}
    home.scale.y*=h/(tall?7.5:4.4);
    b.wall(x,z,d,w,0,h);
    b.floor(x,z,d+.7,w+.7,h+.2);
    const front=Math.sign(angle);
    for(let i=0;i<3;i++){
      const xx=x+front*(d/2+.85-i*.24),top=(i+1)*.2;
      b.box(xx,top-.10,z,.54,.2,2.6,i%2?C.paving:C.edge);
      b.floor(xx,z,.54,2.6,top);
    }
    const lanternX=x+front*d/2;
    for(const offset of [-3.6,3.6]){
      b.prop('BarrierLantern',lanternX,3.19,z+offset,angle);
      b.glow(lanternX+front*.89,2.9,z+offset,.18,0xffbb5e);
    }
    return true;
  }
  for(let i=0;i<8;i++) {
    const z=91-i*12.2;
    const left=barrierHouse(71.3,z,i%3===1?7.4:4.3,Math.PI/2,i);
    const right=barrierHouse(92.7,z-1,i%3===2?7.6:4.5,-Math.PI/2,i+1);
    if(i<4&&!left&&!right) {
      const ly=(i%3===1?7.4:4.3)+.23, ry=(i%3===2?7.6:4.5)+.23;
      b.beam([75.6,ly,z-5.3],[75.6,ly,z+5.3],.055,b.lit(0x8bc4e5));
      b.beam([88.4,ry,z-6.3],[88.4,ry,z+4.3],.055,b.lit(0x8bc4e5));
      for(const [x,y,zz,side] of [[75.6,ly,z+5.3,-1],[88.4,ry,z+4.3,1]]) {
        b.beam([x,y,zz],[x+side*7.9,y,zz],.045,b.lit(0x718ebe));
        for(const offset of [1.5,5.6]) {
          b.box(x+side*offset,y+.77,zz-.3,.2,1.55,.23,C.edge);
          b.box(x+side*offset,y+.86,zz-3.1,.2,1.72,.23,C.edge);
          b.beam([x+side*offset,y+1.5,zz-.3],[x+side*offset,y+1.72,zz-3.1],.075,C.edge);
        }
        b.beam([x+side*1.5,y+1.72,zz-3.1],[x+side*5.6,y+1.72,zz-3.1],.075,C.edge);
      }
    }
  }
  // Occupied narrow galleries articulate the side walls without closing the central aisle.
  for(const [x,z,side] of [[76.05,78.8,1],[87.85,65.6,-1],[76.05,42.2,1]]) {
    b.box(x,3.98,z,1.9,.24,7.6,C.edge); b.floor(x,z,1.9,7.6,4.1);
    const rim=x+side*.88;
    b.beam([rim,4.98,z-3.7],[rim,4.98,z+3.7],.055,C.gold);
    for(let i=0;i<5;i++) {
      const zz=z-3.6+i*1.8;
      b.beam([rim,4.12,zz],[rim,5.02,zz],.045,C.edge);
      b.beam([x-side*.8,2.85,zz],[rim,3.84,zz],.09,C.wall2);
    }
    b.lamp(rim,3.25,z,.55);
    b.person('worker',x,z-1.6,side>0?-Math.PI/2:Math.PI/2,{y:4.1,variant:2,action:'carry'});
    b.person('artisan',x,z+1.6,0,{y:4.1,variant:3,path:[[x,z+1.6],[x,z+2.7],[x,z+1.6]]});
  }
  if(!firstDryPavers){
    for(const z of [93,75,53,29,5]) { lantern(77,z,0,1); lantern(87,z-1,0,-1); }
    lantern(77.8,88.3,0,1,.8); lantern(86,88.5,0,-1,.8);
  }
  b.mark('barrier','Rain on the Barrier',82,91,0,{frame:8,pitch:.285,distance:4.1,shoulder:-.67});
  const witnesses=[['lady',78.9,90.9,3,-.88],['worker',79.6,89.3,0,-.62],['clerk',79.8,85.3,2,-.75],
    ['lady',84,87.6,1,.7],['gentleman',85,87.5,0,.85],['guard',86,81,1,.68],['worker',84.3,90.6,4,.9]];
  for(const [role,x,z,variant,angle] of witnesses) b.person(role,x,z,angle,{action:'skywatch',variant,line:'Listen. Not a drop reaches the street.'});
  b.note(80.6,94,'Beneath the Great Barrier','Rain breaks against the blue canopy. The working streets below remain dry.');
  // A thin elevated walk frames the sky through a tall pointed opening.
  const lowBridge=b.prop('BarrierBridge',82,0,35);
  for(const x of [74,90]) {
    b.wall(x,35,3.2,3.3,0,12.2);
    if(!lowBridge){
      prism(x,0,35,3.2,12.2,3.3,C.wall2);
      for(const y of [2.4,6.3,9]) window(local(x,36.69),0,y,0,1.05,2,false);
    }
  }
  b.floor(82,35,16,3.3,12.2);
  b.wall(82,35,16,3.3,11.9,.3);
  if(!lowBridge){
    b.box(82,12.05,35,16,.3,3.3,C.edge);
    const nearArch=[[75.6,5.5],[77.4,8.5],[82,11.5],[86.6,8.5],[88.4,5.5]];
    for(const z of [33.32,36.68]) {
      for(let i=0;i<nearArch.length-1;i++) {
        const a=nearArch[i],c=nearArch[i+1];
        b.beam([a[0],a[1],z],[c[0],c[1],z],.3,C.edge,8);
        b.beam([a[0],a[1]+.15,z+.035],[c[0],c[1]+.15,z+.035],.035,b.lit(0x9ca5c9));
      }
      for(const [x,y] of nearArch) b.beam([x,y+.2,z],[x,11.88,z],.07,C.wall2);
      b.beam([74,13,z],[90,13,z],.045,C.gold);
      for(const x of [74,78,82,86,90]) b.beam([x,12.2,z],[x,13,z],.045,C.edge);
    }
  }
  // A higher crossing farther uphill establishes a second inhabited layer beyond the first arch.
  const highBridge=b.prop('BarrierBridge',82,0,7);
  if(highBridge){highBridge.scale.y*=22.2/12.2;highBridge.scale.z*=4/3.3;}
  for(const x of [74,90]) {
    b.wall(x,7,3.2,4,0,22);
    if(!highBridge){
      prism(x,0,7,3.2,22,4,C.wall2,.3);
      for(const y of [8.4,12.2,15.7,19]) window(local(x,9.04),0,y,0,1.15,1.9,false);
    }
  }
  b.floor(82,7,16,4,22.2); b.wall(82,7,16,4,21.8,.4);
  if(!highBridge){
    b.box(82,22,7,16,.4,4,C.edge);
    const archProfile=[[75.6,14.4],[77.6,18.2],[82,21.3],[86.4,18.2],[88.4,14.4]];
    for(const z of [4.99,9.01]) {
      for(let i=0;i<archProfile.length-1;i++) {
        const a=archProfile[i],c=archProfile[i+1];
        b.beam([a[0],a[1],z],[c[0],c[1],z],.34,C.edge,8);
        b.beam([a[0],a[1]+.17,z+.03],[c[0],c[1]+.17,z+.03],.045,C.gold);
      }
      for(const [x,y] of archProfile) b.beam([x,y+.2,z],[x,21.8,z],.09,C.wall2);
      b.beam([74,23,z],[90,23,z],.055,C.gold);
    }
    for(const x of [74,78,82,86,90]) for(const z of [5,9]) b.beam([x,22.2,z],[x,23.04,z],.045,C.edge);
  }
  for(const x of [75,79.7,84.3,89]) b.lamp(x,23.2,9,.48);
  // Broad terraced civic mass and an uneven cluster rise above the aqueduct in the long view.
  house(72,-25,{w:8,d:12,h:12,seed:2,rich:true});
  house(69,-41,{w:8,d:12,h:20,seed:1,rich:true});
  house(93,-28,{w:8,d:12,h:15,seed:3,rich:true});
  house(97,-45,{w:8,d:12,h:23,seed:3,rich:true});
  // The skyline sits outside the projected opening, so no tall body hangs beneath either arch.
  tower(64,-39,5,48,0,1);
  tower(102,-47,4,60,0,1);
  tower(102,-67,5,51,0,0);
  tower(56,-74,3.2,71,0,1);
  for(const x of [76.8,87.2]) {
    prism(x,0,-27,1.6,6.6,2.4,C.wall2,.18); b.wall(x,-27,1.6,2.4,0,6.6);
    window(local(x,-25.76),0,1.2,0,.65,1.75,false);
  }
  b.box(82,6.45,-27,10.4,.3,2.4,C.edge); b.floor(82,-27,10.4,2.4,6.6);
  b.wall(82,-27,10.4,2.4,6.3,.3);
  for(const z of [-28.23,-25.77]) {
    for(const [x,side] of [[77.6,1],[86.4,-1]]) {
      b.beam([x,2.7,z],[x+side*1.1,4.6,z],.22,C.edge);
      b.beam([x+side*1.1,4.6,z],[82,6.1,z],.22,C.edge);
    }
    b.beam([76.8,7.2,z],[87.2,7.2,z],.045,C.gold);
    for(const x of [76.8,79.4,82,84.6,87.2]) b.beam([x,6.6,z],[x,7.2,z],.04,C.edge);
  }
  // The distant crown palace fills both arch openings, including the sky above the lower roofs.
  prism(82,0,-89,44,42,8,0x6c5e93,.4); b.wall(82,-89,44,8,0,42);
  b.box(82,42.1,-89,44.5,.25,8.5,C.edge); b.floor(82,-89,44,8,42.23);
  for(const y of [10.2,22.2,34.2]) b.box(82,y,-84.83,44,.22,.38,0xa18eb5);
  for(const x of [62,66,70,74,78,82,86,90,94,98,102]) {
    for(const y of [2.4,6.4,10.8,14.8,18.8,22.8,26.8,30.8,35,39]) window(local(x,-84.96),0,y,0,.9,1.9,false);
    b.beam([x-1.25,1,-84.86],[x-1.25,41.6,-84.86],.06,0x9982ae);
  }
  for(const [x,w,h] of [[64,7,6],[72,8,10],[82,10,15],[92,8,9],[100,7,5]]) {
    house(x,-89,{w,d:7,h,base:42.23,rich:true,door:false,seed:2});
  }
  sunburst(local(82,-84.3),39.1,0,1.35);

  // Eastern rim roofs: six metre-wide landings joined by shallow stairs and bridges.
  let roofY=4.5;
  for(let i=0;i<14;i++) {
    const z=101-i*15.3, y=4.5+(i%3)*.5;
    house(112,z,{w:12,d:14.5,h:y-.2,flat:true,seed:i+2});
    if(i>0) {
      const mid=z+7.65;
      b.box(112,Math.min(y,roofY)-.15,mid,6,.24,2.4,C.edge);
      b.ramp(112,z+8.9,112,z+6.6,6,roofY,y);
      // Sloped visible cap follows the same collision ramp.
      mesh([[109,roofY,z+8.9],[115,roofY,z+8.9],[109,y,z+6.6],[115,y,z+6.6]], [0,1,2,1,3,2],C.paving2);
    }
    roofY=y;
    for(const side of [-1,1]) {
      b.box(112+side*6,y+.37,z,.22,.74,14.4,C.edge);
      b.wall(112+side*6,z,.22,14.4,y,.74);
    }
    if(i%3===0) { flowers(116,y,z,.9); lantern(107,z,y,1,.7); }
  }
  stair(112,123,108,5,0,4.5);
  stair(112,-122,-104.5,5,0,5);
  b.mark('rooftops','The roof road',112,103,0,{y:4.5,pitch:.06,distance:4.2});
  b.person('worker',111.2,89.5,0,{y:5,name:'Roof grower',line:'Another room, when we can afford the power.'});
  b.person('apprentice',113.5,55,0,{y:4.5,variant:2});
  b.note(112,105,'The roof road','The tightly packed homes have become another street. Stair flights at both ends return to the rim.',4.5);

  // Quieter hospital street west of the hub and a generous public court.
  paving(-63,44,55,13); paving(-39,69,13,41);
  house(-65,58,{w:23,d:16,h:9.6,seed:2,angle:Math.PI,rich:false});
  // Pale civic frontage faces north onto the calm cross-street.
  const hp=local(-65,58,Math.PI);
  for(const x of [-9,9]) hp.box(x,3.4,8.25,.65,6.8,.65,C.pale);
  hp.box(0,6.7,8.3,22,.55,1.3,C.pale);
  for(const x of [-7,0,7]) {
    hp.beam([x-2.6,4.3,8.5],[x,6.3,8.5],.18,C.pale);
    hp.beam([x,6.3,8.5],[x+2.6,4.3,8.5],.18,C.pale);
  }
  const emblem=hp.p(0,7.4,8.7); crystal(...emblem,.7,1,0x83e0d9);
  b.mark('hospital','The hospital street',-65,39,Math.PI,{pitch:.08,distance:4});
  b.person('clerk',-67,46.6,0,{name:'Hospital attendant',line:'Rest is free. The crystal fittings still need power.'});
  b.person('lady',-59,41,Math.PI/2,{variant:4,path:[[-59,41],[-47,41],[-59,41]]});
  bench(-75,42,0,Math.PI); bench(-55,42,0,Math.PI);
  lantern(-78,46); lantern(-51,46,0,-1);
  b.note(-69,40,'Hospital street','A quieter road off the public interchange. The pale crystal doorway and blue stone mark the hospital.');
  paving(-38,-6,37,19);
  for(const [x,z,w,d] of [[-31,-25,13,17],[-53,-7,11,15],[-25,3,10,9],[-42,-45,10,15]]) {
    house(x,z,{w,d,h:8.3,rich:true,seed:Math.abs(x)%5});
  }
  for(const [x,z,a] of [[-38,-1,0],[-40,-12,Math.PI],[-26,-8,Math.PI/2]]) bench(x,z,0,a);
  flowers(-39,0,-6,2.6);
  b.person('ford',-37,-10,2,{name:'Detective Ford',line:'Every fine street has a less respectable way in.'});
  b.person('porter',-43,2,0,{variant:1,path:[[-43,2],[-43,15],[-29,15],[-29,2]]});
  b.person('artisan',-29,-11,0,{variant:2});
  // Approach to the mansion's south entrance stays completely open.
  paving(-78,-24,36,11);
  lantern(-98,-24); lantern(-58,-24,0,-1);

  // Surface blocks fill the rest of the city while retaining legible cross-streets.
  const blocks=[[-116,-106,10,9,6.7],[-98,-106,11,10,7.7],[-82,-106,10,9,8.5],[-65,-106,11,10,9],
    [-115,-86,10,12,7],[-110,-61,11,12,6.8],[-115,-36,10,10,7.5],
    [-115,-6,10,10,6.4],[-97,-6,11,10,7.8],[-78,-6,12,10,8.5],
    [-117,35,11,14,6.8],[-99,35,11,13,7.5],[-117,59,11,14,7],[-99,59,12,14,7.6],
    [-117,85,11,14,5.8],[-98,86,12,15,6.7],[-76,90,13,16,7.9],[-54,90,12,16,7.4],[-31,99,10,10,6.8],
    [29,95,11,13,7.5],[48,95,11,13,8.7],[29,72,10,15,9.5],[47,73,11,14,10.4],
    [30,47,10,13,10],[49,47,11,13,8.8],[29,0,11,9,9],[51,0,10,9,10],
    [100,-32,10,12,8.8],[100,-59,10,13,8.1],[100,-83,10,12,7.6],[94,-103,12,10,7.8],[77,-103,10,10,9]];
  blocks.forEach(([x,z,w,d,h],i)=>house(x,z,{w,d,h,flat:Math.abs(x)>95||z>70,rich:Math.abs(x)<85&&z<70,seed:i}));
  // Street-life is deliberately distributed, with routes constrained to open paving.
  const walkers=[['worker',-109,80,[[-109,80],[-109,22]],0],['porter',-87,17,[[-87,17],[-32,17]],1],
    ['lady',-16,-80,[[-16,-80],[-16,-112]],2],['gentleman',14,-28,[[14,-28],[14,12]],2],
    ['seller',57,17,[[57,17],[83,17]],3],['guard',2,-98,[[2,-98],[2,-122]],1],
    ['apprentice',-38,35,[[-38,35],[-38,77]],4],['worker',69,111,[[69,111],[101,111]],0],
    ['artisan',-84,110,[[-84,110],[-41,110]],2],['clerk',15,-3,[[15,-3],[15,26]],0]];
  for(const [role,x,z,path,variant] of walkers) b.person(role,x,z,0,{variant,path});
  b.person('kendall',-32,-3,1,{name:'Kendall',line:'Look up. The city grows as if there will always be enough magic.'});
  for(const [x,z] of [[-109,0],[-92,17],[-33,31],[56,25],[69,112],[-86,112]]) { lantern(x,z); flowers(x+1.2,0,z,.95); }

  // Southern arrival court: all additions start beyond the interchange's z=73 threshold.
  paving(-1,100,42,44);
  for(const [x,z,angle,seed] of [[-16,85,Math.PI/2,1],[16,85,-Math.PI/2,2],
    [-16,101,Math.PI/2,3],[16,101,-Math.PI/2,0]]) {
    house(x,z,{w:8,d:6,h:7.3,flat:true,rich:true,angle,seed});
    const back=local(x,z,angle+Math.PI);
    for(const xx of [-2.2,2.2]) for(const y of [.85,4.5]) window(back,xx,y,3.045,1.2,1.9,false);
    // Narrow bronze sign frames and diamond pennants distinguish the shop bays.
    const t=local(x,z,angle);
    t.beam([-3,3.3,3.15],[-3,3.3,4.25],.055,0xad7951);
    t.poly([[-3.4,3.24,4.2],[-2.6,3.24,4.2],[-2.6,2.25,4.2],[-3,2.02,4.2],[-3.4,2.25,4.2]],
      [0,1,2,0,2,3,0,3,4],seed%2?0x8c4a73:0x315e72);
    t.poly([[-3,3.05,4.22],[-2.77,2.75,4.22],[-3,2.46,4.22],[-3.23,2.75,4.22]],
      [0,1,2,0,2,3],C.gold);
  }
  // A low civic exchange closes the vista while the east/west promenade remains open.
  house(0,119,{w:13,d:6,h:8.2,rich:true,angle:Math.PI,seed:2,occupants:true});
  const exchange=local(0,119,Math.PI);
  for(const x of [-5,5]) {
    exchange.box(x,3.8,3.23,.33,7.3,.36,0xa283a9);
    exchange.box(x,7.65,3.23,.63,.18,.6,C.gold);
  }
  for(const z of [80,96,112]) for(const side of [-1,1]) {
    const x=side*11.3;
    b.cyl(x,.18,z,.28,.4,.36,6,0x885f47);
    b.beam([x,.3,z],[x,3.15,z],.085,0x9c704b);
    b.beam([x,3.15,z],[x-side*.65,3.42,z],.07,0xc79962);
    b.beam([x-side*.65,3.42,z],[x-side*.87,3.08,z],.055,0xc79962);
    b.lamp(x-side*.87,2.85,z,.75);
  }
  for(const [x,z] of [[-7.5,92.5],[7.5,92.5],[-8,108],[8,108]]) {
    b.box(x,.59,z,3.5,1.18,1.65,0x4e3b70); b.wall(x,z,3.5,1.65,0,1.18);
    b.box(x,1.23,z,3.7,.12,1.85,0xb38a5a);
    for(const dx of [-1.65,1.65]) b.beam([x+dx,.1,z+.7],[x+dx,2.75,z+.7],.055,0x9c704b);
    const stall=local(x,z);
    stall.poly([[-1.95,2.76,.9],[1.95,2.76,.9],[-1.95,2.4,-1.2],[1.95,2.4,-1.2]],
      [0,1,2,1,3,2],x<0?0x916076:0x366978);
    b.beam([x-1.95,2.4,z-1.2],[x+1.95,2.4,z-1.2],.04,C.gold);
    for(let i=0;i<5;i++) {
      const xx=x-1.3+i*.65;
      b.cyl(xx,1.36,z,.24,.18,.14,8,0x926950);
      if(x<0) {
        b.cyl(xx,1.53,z,.04,.055,.25,6,0xd3b98e);
        b.cyl(xx,1.68,z,.06,.22,.13,7,i%2?0xbd7c57:0xd9b484);
      } else {
        b.rock(xx,1.49,z,.33,.2,.3,i%2?0xd4a365:0xaa744b,i+1);
        b.rock(xx+.07,1.5,z+.19,.23,.18,.26,0xc28b51,i+7);
      }
    }
    b.person('vendor',x,z+1.45,0,{variant:x<0?1:3,line:x<0?'Fresh caps from the lower farms.':'Warm fungus loaves, before the next shift.'});
  }
  // The merchants' lantern is a carved crystal flower, not a water-consuming fountain.
  b.cyl(0,.17,103,.95,1.35,.34,8,C.wall2); b.wall(0,103,2.4,2.4,0,.4);
  b.cyl(0,.42,103,.62,.86,.16,8,0xb78a58);
  b.cyl(0,1.37,103,.2,.43,1.75,8,0x92674e);
  b.wall(0,103,.8,.8,0,3.8);
  for(let i=0;i<6;i++) {
    const a=i*Math.PI/3, x=Math.cos(a)*.52, z=103+Math.sin(a)*.52;
    b.beam([0,1.45,103],[x,2.66,z],.045,0xc69b61);
    const petal=crystal(x,2.76,z,.27,.68,i%2?0xc478c3:0x9d69b6);
    petal.rotation.z=-Math.cos(a)*.27; petal.rotation.x=Math.sin(a)*.27;
  }
  b.lamp(0,3.12,103,1.05);
  for(const [x,z] of [[-6,82],[6,82],[-15,113],[15,113]]) {
    prism(x,0,z,2.8,.46,1.2,C.wall2,.12); b.wall(x,z,2.8,1.2,0,.46);
    b.box(x,.48,z,2.6,.06,1.05,0x312c49);
    for(const dx of [-.8,0,.8]) flowers(x+dx,.51,z,.8);
  }
  bench(-5,103,0,Math.PI/2); bench(5,103,0,-Math.PI/2);
  b.person('seller',-6,87,.8,{variant:2,path:[[-6,87],[-3.8,95],[-6,98],[-6,87]]});
  b.person('lady',3.3,88,Math.PI,{variant:2,path:[[3.3,88],[3.3,97],[5,97],[3.3,88]]});
  b.person('porter',-3.3,110,0,{variant:1,action:'carry',path:[[-3.3,110],[-3.3,114],[3.3,114],[3.3,110]]});
  b.person('shopkeeper',11.5,101,-Math.PI/2,{variant:4,line:'A new clasp, a new sleeve, something bright for the journey?'});
  b.person('worker',-11.45,85,Math.PI/2,{variant:3});
  b.person('gentleman',6,114.5,Math.PI,{variant:2});
  b.mark('market','The lantern market',0,81,Math.PI,{pitch:.055,distance:4.1,shoulder:.5});
  b.note(2,104,'The merchants’ lantern','Food rises from the farms; shoppers arrive from the public stairs. The flower is carved crystal, its heart a single warm glow globe.');

  // Distant city mass grows out of a supporting crystal skirt, never as floating façades.
  // The north opening remains empty so the square and its sky have clean silhouettes.
  for(let ring=0;ring<4;ring++) {
    const r=145+ring*17, count=44+ring*8;
    for(let i=0;i<count;i++) {
      const a=i/count*Math.PI*2, x=Math.sin(a)*r, z=Math.cos(a)*r;
      if(z<-112 || (Math.abs(x)<134&&z<132)) continue;
      const w=7+(i%4)*1.3, d=7+(i%3)*1.5, h=4+(i*7+ring*3)%11;
      prism(x,-4,z,w+1,4,d+1,0x44326e,.4);
      // Reduced skyline vocabulary keeps the thousands-of-windows impression economical.
      prism(x,0,z,w,h,d,[0x483875,0x52407e,0x3a3165][i%3],.28);
      b.box(x,h+.1,z,w+.5,.25,d+.5,C.edge);
      for(let level=1.4;level<h-1;level+=3) for(let j=-1;j<=1;j++) {
        b.box(x+j*w*.25,level,z+d/2+.025,.65,1.3,.045,amber);
        b.box(x+w/2+.025,level,z+j*d*.25,.045,1.3,.65,amber);
      }
      if(i%4===0) b.cyl(x,h+1.8,z,0,w*.62,3.5,4,C.roof).rotation.y=Math.PI/4;
    }
  }
}

