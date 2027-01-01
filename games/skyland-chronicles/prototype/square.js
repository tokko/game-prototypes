import * as THREE from 'three';

const C = { stone: 0x594385, dark: 0x30214f, trim: 0x8760b3, pale: 0xb48ad0, gold: 0xe9ae58, light: 0xffcb70, floor: 0x6a5892 };

function mesh(b, geometry, material, x = 0, y = 0, z = 0, yaw = 0) {
  const m = new THREE.Mesh(geometry, typeof material === 'number' ? b.mat(material) : material);
  m.position.set(x, y, z); m.rotation.y = yaw;
  m.castShadow = true; m.receiveShadow = true; b.group.add(m); return m;
}

function polygon(b, points, color) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  g.computeVertexNormals();
  const material = (typeof color==='number'?b.mat(color):color).clone(); material.side = THREE.DoubleSide;
  return mesh(b, g, material);
}

function panel(b, points, depth, color, x, y, z, yaw = 0) {
  const s = new THREE.Shape(); points.forEach(([px, py], i) => i ? s.lineTo(px, py) : s.moveTo(px, py)); s.closePath();
  return mesh(b, new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 }), color, x, y, z, yaw);
}

function window(b, x, y, z, width, height, yaw = 0) {
  const w = width / 2;
  const outline = [[-w, 0], [w, 0], [w, height * .7], [w * .63, height * .88], [0, height], [-w * .63, height * .88], [-w, height * .7]];
  panel(b, outline, .035, b.lit(C.light), x, y, z, yaw);
  const dx = Math.cos(yaw), dz = -Math.sin(yaw), nx = Math.sin(yaw) * .075, nz = Math.cos(yaw) * .075;
  const p = ([u,v]) => [x + u * dx + nx, y + v, z + u * dz + nz];
  for (let i=0;i<outline.length;i++) b.beam(p(outline[i]),p(outline[(i+1)%outline.length]),.085,C.trim,4);
  b.beam(p([0,0]),p([0,height*.91]),.045,C.gold,4);
  b.beam(p([-w,height*.36]),p([w,height*.36]),.04,C.gold,4);
  b.beam(p([-w,height*.70]),p([w,height*.70]),.04,C.gold,4);
  for(const s of [-1,1]) b.beam(p([0,height*.70]),p([s*w*.63,height*.88]),.038,C.gold,4);
}

function ring(b, x, y, z, radius, thickness, color, horizontal = false, sides = 48) {
  const geometry = horizontal ? new THREE.RingGeometry(radius - thickness, radius + thickness, sides) : new THREE.TorusGeometry(radius, thickness, 4, sides);
  const m = mesh(b, geometry, color, x, y, z);
  if (horizontal) m.rotation.x = -Math.PI / 2;
  return m;
}

function compass(b, x, z, radius, y = .025, vertical = false, muted = false) {
  const pt = (a, r) => vertical ? [x + Math.sin(a) * r, y + Math.cos(a) * r, z] : [x + Math.sin(a) * r, y, z + Math.cos(a) * r];
  const inner = radius * (vertical?.21:.24), spread=vertical?.30:.34;
  const gold=muted?[0xb68a65,0xd4ac84,0xc89b71,0xd8b18a,0xc99c73,0xe6c6a2]:[0xe4ac61,0xf6ce88,0xeaba76,0xffd184,0xeeb667,0xffdda1];
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4, r = radius * (k % 2 ? .72 : .94);
    polygon(b, [pt(a, r), pt(a - spread, inner), pt(a, .04)], vertical?C.gold:b.lit(gold[0]));
    polygon(b, [pt(a, r), pt(a, .04), pt(a + spread, inner)], vertical?0xffd789:b.lit(gold[1]));
  }
  ring(b, x, y, z, radius, radius * (vertical?.023:.055), vertical?C.gold:b.lit(gold[2]), !vertical, 8);
  if(vertical) ring(b,x,y,z,inner,radius*.013,C.gold,false,32);
  else {
    const disc=mesh(b,new THREE.CircleGeometry(inner,32),0x554575,x,y+.025,z);disc.rotation.x=-Math.PI/2;
    ring(b,x,y+.035,z,inner,radius*.033,b.lit(gold[3]),true,32);
    const d=inner*.63,cy=y+.045;
    polygon(b,[[x,cy,z-d],[x-d,cy,z],[x,cy,z+d]],b.lit(gold[4]));
    polygon(b,[[x,cy,z-d],[x,cy,z+d],[x+d,cy,z]],b.lit(gold[5]));
  }
}

function plazaCompass(b,x,z,muted=false) {
  if(b.prop('EdgeCompass',x,0,z))return;
  const medallion=mesh(b,new THREE.CircleGeometry(3.32,8),0x554575,x,.045,z);
  medallion.rotation.x=-Math.PI/2;
  compass(b,x,z,3.15,.075,false,muted);
}

function pedestalLamp(b, x, y, z, scale = 1) {
  b.box(x, y + .14 * scale, z, .8 * scale, .28 * scale, .8 * scale, C.dark);
  b.cyl(x, y + .65 * scale, z, .22 * scale, .34 * scale, 1.05 * scale, 6, C.stone);
  b.cyl(x, y + 1.18 * scale, z, .43 * scale, .31 * scale, .18 * scale, 6, C.gold);
  b.lamp(x, y + 1.65 * scale, z, 1.2 * scale);
  for(const side of [-1,1]) b.beam([x+side*.22*scale,y+.23*scale,z+.23*scale],[x+side*.16*scale,y+1.1*scale,z+.16*scale],.028*scale,C.gold,4);
  b.cyl(x,y+2.03*scale,z,0,.18*scale,.24*scale,6,C.gold);
}

function arcade(b) {
  // The colonnade is a real sheltered walkway, with open pointed bays.
  b.floor(-26, -4, 12, 65);
  b.wall(-31.5, -4, 1, 65, 0, 16);
  b.wall(-26.1, -4, 10.7, 65, 8.4, 5);
  b.wall(-26.3, 22, 10, 12, 14, 5.3);
  b.note(-24, 5, 'The Edge arcade', 'Beyond these arches the city ends, and the open sky begins.');
  for(let k=0;k<=8;k++) {
    const z=-36+k*8;
    b.wall(-20.9,z,1.3,1.3,0,9);
    if(k<8)b.lamp(-23,5.25,z+4,1.5);
  }
  if(b.prop('EdgeArcade',0,0,0))return;
  b.box(-26, -.28, -4, 12, .5, 65, C.dark);
  b.box(-31.5, 7.7, -4, 1, 15.4, 65, C.stone);
  b.box(-26.1, 10.9, -4, 10.7, 5, 65, C.stone);
  for (let k = 0; k <= 8; k++) {
    const z = -36 + k * 8;
    b.box(-20.9, .22, z, 1.45, .44, 1.45, C.trim);
    b.cyl(-20.9, 2.85, z, .58, .64, 5.25, 6, C.stone);
    b.cyl(-20.9, .6, z, .67, .76, .28, 6, C.trim);
    b.cyl(-20.9, 5.12, z, .68, .58, .2, 6, C.pale);
    b.cyl(-20.9, 5.45, z, .84, .64, .42, 4, C.trim);
    if (k === 8) continue;
    const cz = z + 4;
    panel(b, [[-4, 5.5], [-4, 9], [4, 9], [4, 5.5], [3.4, 5.5], [3.05, 6.7], [2, 7.8], [0, 8.65], [-2, 7.8], [-3.05, 6.7], [-3.4, 5.5]], .6, C.trim, -21.15, 0, cz, Math.PI / 2);
    const arch = [[-3.4, 5.55], [-3.05, 6.7], [-2, 7.8], [0, 8.65], [2, 7.8], [3.05, 6.7], [3.4, 5.55]];
    for (let i = 1; i < arch.length; i++) b.beam([-20.5, arch[i - 1][1], cz - arch[i - 1][0]], [-20.5, arch[i][1], cz - arch[i][0]], .18, 0x9b70c3, 4);
    for (let i = 1; i < arch.length; i++) b.beam([-20.45, arch[i - 1][1]+.28, cz - arch[i - 1][0]*1.05], [-20.45, arch[i][1]+.28, cz - arch[i][0]*1.05], .065, 0xb18bd1, 4);
    b.box(-20.34,8.64,cz,.3,.5,.5,C.pale,Math.PI/4);
    b.beam([-23, 8.1, cz], [-23, 5.5, cz], .045, C.gold, 4);
    window(b, -20.68, 9.4, cz - 1.5, 2.1, 3, Math.PI / 2);
    window(b, -20.68, 9.4, cz + 1.5, 2.1, 3, Math.PI / 2);
    window(b, -30.95, .5, cz, 2.7, 5, Math.PI / 2);
    for(let i=1;i<arch.length;i++) b.beam([-20.28,arch[i-1][1]-.08,cz-arch[i-1][0]],[-20.28,arch[i][1]-.08,cz-arch[i][0]],.035,b.lit(0xc58a4c),4);
    b.box(-29.6, .48, cz + 2.8, 1.1, .95, 2.2, C.dark);
    b.box(-29.6, 1, cz + 2.8, 1.25, .16, 2.4, C.trim);
  }
  for (const y of [8.9, 13.45]) b.box(-26, y, -4, 11.7, .45, 66, C.trim);
  for (const y of [9.18,13.69]) b.box(-20.1,y,-4,.18,.08,66,C.gold);
  for(let z=-35;z<28;z+=2) b.box(-20.6,13.15,z,.55,.35,.4,C.trim);
  b.box(-26, 13.85, -4, 12.2, .28, 66.5, 0xa57ac9);
  // The taller south wing anchors the near-left edge of both reference views.
  b.box(-26.3, 16.4, 22, 10, 5, 12, C.stone);
  b.box(-26.3, 19.05, 22, 11.4, .45, 13, C.trim);
  for (const z of [18, 22, 26]) window(b, -21.26, 14.8, z, 2.2, 3.6, Math.PI / 2);
}

function tower(b) {
  const x = 27, z = -23;
  b.wall(x, z, 7.8, 7.8, 0, 24.8);
  b.note(21.5, -20, 'The compass tower', 'Its golden face watches the departures from the Edge.');
  for(const side of [-1,1])b.lamp(x+side*4.7,10.25,z+2.55,1.05);
  if(b.prop('EdgeTower',x,0,z))return;
  for (const [y, rt, rb, h, color] of [[.45,4,4.4,.9,C.dark],[1,3.8,4,.3,C.trim],[4.2,3.35,3.35,6.1,C.stone],[7.4,4,3.5,.4,C.trim],[7.8,3.65,4,.4,C.pale],[12.2,3.35,3.35,8.4,C.stone],[16.9,3.4,3.35,1,C.stone],[19.3,3.5,3.4,3.8,C.stone],[21.4,4,3.5,.5,C.trim],[22,3.4,4,.7,C.dark],[23.3,.3,3.4,2,C.stone],[24.7,0,.5,1.1,C.gold]]) b.cyl(x,y,z,rt,rb,h,8,color);
  b.cyl(x,21.5,z,4.55,3.9,.3,8,C.trim);
  b.cyl(x,22.15,z,3.6,4.55,.55,8,0x75479d);
  for(const a of [-Math.PI/4,Math.PI/4]) b.beam([x+Math.sin(a)*3.2,22.5,z+Math.cos(a)*3.2],[x,24.35,z],.085,C.gold,4);
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4, nx = Math.sin(a), nz = Math.cos(a);
    for (const [y, h, r] of [[1.3,4.5,3.4],[9,5,3.4]]) window(b, x + nx * r, y, z + nz * r, 1.25, h, a);
    const edge=a+Math.PI/8;
    b.beam([x+Math.sin(edge)*3.45,8,z+Math.cos(edge)*3.45],[x+Math.sin(edge)*3.45,20.9,z+Math.cos(edge)*3.45],.11,C.trim,4);
  }
  for(const y of [6.8,8.3,14.45,20.9]) b.cyl(x,y,z,3.65,3.65,.15,8,C.trim);
  const clockCase=Array.from({length:8},(_,i)=>[Math.sin((i+.5)*Math.PI/4)*3.25,Math.cos((i+.5)*Math.PI/4)*3.25]);
  panel(b,clockCase,1.7,C.dark,x,17.25,z+1.7);
  const disc = mesh(b, new THREE.CircleGeometry(2.62, 24), b.lit(0xefb95d), x, 17.25, z + 3.5);
  disc.castShadow = false;
  ring(b, x, 17.25, z + 3.5, 2.82, .18, C.dark, false, 24);
  ring(b, x, 17.25, z + 3.61, 2.65, .12, C.gold, false, 24);
  compass(b, x, z + 3.68, 2.28, 17.25, true);
  for(let i=0;i<12;i++){const a=i*Math.PI/6;b.beam([x+Math.sin(a)*2.34,17.25+Math.cos(a)*2.34,z+3.68],[x+Math.sin(a)*2.51,17.25+Math.cos(a)*2.51,z+3.68],.035,0x95602e,4);}
  b.beam([x,17.25,z+3.72],[x-.85,18.5,z+3.72],.065,0x87512c,4);
  b.beam([x,17.25,z+3.73],[x+1.4,17.6,z+3.73],.045,0x87512c,4);
  for (const side of [-1, 1]) {
    panel(b, [[0,0],[side*.55,1.5],[side*2.1,3.2],[side*1.6,1],[side*.55,-.15]], .28, C.trim, x+side*2.5,10.5,z+2.2);
    b.beam([x+side*2.5,10.5,z+2.55],[x+side*3.05,12,z+2.55],.075,C.gold,4);
    b.beam([x+side*3.05,12,z+2.55],[x+side*4.6,13.7,z+2.55],.075,C.gold,4);
    b.beam([x+side*4.1,12.9,z+2.55],[x+side*4.7,12.45,z+2.55],.065,C.gold,4);
    b.beam([x+side*4.7,12.45,z+2.55],[x+side*4.7,10.55,z+2.55],.035,C.gold,4);
  }
}

export function buildSquare(b) {
  b.box(0, -1.23, -6.5, 64, 2.3, 77, C.dark);
  b.floor(0, -6.5, 64, 77);
  const tiles = [0x6a5793, 0x705c9a, 0x63518b, 0x76629d, 0x68568f];
  if(!b.prop('EdgePaving',0,0,0))for (let ix = 0; ix < 16; ix++) for (let iz = 0; iz < 19; iz++) {
    const x = -30 + ix * 4, z = -42.5 + iz * 4;
    const color=tiles[(ix*7+iz*3)%tiles.length],tone=new THREE.Color(color).multiplyScalar((ix+iz)%2?.94:1.07).getHex();
    polygon(b,[[x-2,0,z-2],[x+2,0,z-2],[x+2,0,z+2]],color);
    polygon(b,[[x-2,0,z-2],[x+2,0,z+2],[x-2,0,z+2]],tone);
  }
  b.box(0,-.035,31,64,.06,2,C.floor);
  for (const x of [-18.8, 18.8]) b.box(x,.005,-6, .12,.025,74,0x9d79b5);
  arcade(b); tower(b);
  // A low open parapet keeps the ocean horizon visible; its centre is the pier mouth.
  for (const side of [-1, 1]) {
    const x = side<0?-16.25:22.25, width=side<0?31.5:19.5;
    b.box(x,.5,-44,width,1,1.1,C.stone);
    b.box(x,1.04,-44,width+.4,.14,1.3,C.trim);
    b.wall(x,-44,width,1.1,0,1.15);
    for (let i=0;i<5;i++) {
      const px=side<0?-3-i*6.5:14+i*4;
      b.box(px,.6,-44,1,1.2,1.5,C.dark);
      if(i%2===0&&!(px>16&&px<25)) pedestalLamp(b,px,1.2,-44,.7);
    }
  }
  for (const z of [23, 9, -6, -36]) {
    pedestalLamp(b,z===-36?26:18,0,z,1.1);
    if(z>0) pedestalLamp(b,-17,0,z,1.1);
  }
  // Exposed masonry under the edge: the plaza is suspended above the sea.
  for(let i=0;i<8;i++) {
    const x=-28+i*8;
    b.box(x,-2.7,-43.1,1.3,4.1,2.8,C.trim);
    b.beam([x,-5,-42],[x,-1,-36],.5,C.dark,4);
  }
}

function envelope(b) {
  if(b.prop('PioneerEnvelope',0,0,0))return;
  const profiles = [[-28,0],[-22,.43],[-14,.78],[-4,.97],[6,1],[15,.86],[20.7,.47],[23,0]];
  const positions=[], colors=[], crownPositions=[], crownColors=[];
  const point=(i,j)=>{const a=j*Math.PI/6;return [16.5+profiles[i][0],33+10.5*profiles[i][1]*Math.cos(a),-62+9.2*profiles[i][1]*Math.sin(a)];};
  for(let i=0;i<profiles.length-1;i++) for(let j=0;j<12;j++) {
    for(const tri of [[point(i,j),point(i+1,j),point(i+1,j+1)],[point(i,j),point(i+1,j+1),point(i,j+1)]]) {
      const crown=tri.reduce((sum,p)=>sum+p[1],0)/3>37;
      const targetPositions=crown?crownPositions:positions,targetColors=crown?crownColors:colors;
      targetPositions.push(...tri.flat());
      const shade=(1-Math.cos((j+.5)*Math.PI/6+(i%2)*Math.PI/12))/2;
      const c=new THREE.Color(0xffdeef).lerp(new THREE.Color(0xac71c1),shade).multiplyScalar(.99+.13*Math.sin(i*3.1+j*1.7+targetPositions.length));
      for(let k=0;k<3;k++) targetColors.push(c.r,c.g,c.b);
    }
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  mesh(b,geo,new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,flatShading:true,roughness:.72,side:THREE.DoubleSide}));
  const crownGeo=new THREE.BufferGeometry();crownGeo.setAttribute('position',new THREE.Float32BufferAttribute(crownPositions,3));crownGeo.setAttribute('color',new THREE.Float32BufferAttribute(crownColors,3));crownGeo.computeVertexNormals();
  mesh(b,crownGeo,new THREE.MeshBasicMaterial({color:0xffffff,vertexColors:true,side:THREE.DoubleSide}));
  const radiusAt=x=>{let i=1;while(i<profiles.length-1&&profiles[i][0]<x)i++;const [a,r]=profiles[i-1],[c,s]=profiles[i];return r+(s-r)*(x-a)/(c-a);};
  // The bands share the envelope's ring planes, so their edges sit on the skin.
  for(const x of [-10,9,20]) {
    const p=(u,a,raised=.12)=>[16.5+u,33+(10.5*radiusAt(u)+raised)*Math.cos(a),-62+(9.2*radiusAt(u)+raised)*Math.sin(a)];
    for(let j=0;j<12;j++) {const a=j*Math.PI/6,aa=(j+1)*Math.PI/6;
      polygon(b,[p(x-.48,a),p(x+.48,a),p(x+.48,aa),p(x-.48,a),p(x+.48,aa),p(x-.48,aa)],C.gold);
      for(const side of [-1,1]) polygon(b,[p(x+side*.48,a),p(x+side*.48,aa),p(x+side*.48,aa,.015),p(x+side*.48,a),p(x+side*.48,aa,.015),p(x+side*.48,a,.015)],0xc88e4c);
      b.beam(p(x+.48,a),p(x+.48,aa),.075,0xffd480,4);
    }
  }
  for(const j of [1,5]) for(let i=1;i<profiles.length;i++) b.beam(point(i-1,j),point(i,j),.105,C.gold,4);
  for(const j of [2,3,4]) for(let i=1;i<3;i++) b.beam(point(i-1,j),point(i,j),.085,0xffcf82,5);
  // Three deep crescent fins grow from the tail instead of sitting on separate rods.
  const shape=new THREE.Shape();shape.moveTo(-24,-1.1);
  shape.bezierCurveTo(-19,1,-9,5.5,-4,9.3);
  shape.bezierCurveTo(-14,15.7,-28,16.2,-40,10.4);
  shape.bezierCurveTo(-28,13.4,-21,10.9,-22,7.3);
  shape.bezierCurveTo(-22.8,4.6,-27.5,2.1,-29,.5);
  shape.bezierCurveTo(-27.5,.9,-25,.7,-24,-1.1);shape.closePath();
  const fin=shape.getPoints(8),facets=THREE.ShapeUtils.triangulateShape(fin,[]);
  for(const [a,radial,dx] of [[.06,1,0],[2.75,.78,-1.7],[5.65,.80,-4]]) {
    const f=mesh(b,new THREE.ExtrudeGeometry(shape,{depth:.6,bevelEnabled:true,bevelThickness:.15,bevelSize:.12,bevelSegments:1,curveSegments:8}),0x674081,16.5+dx,33,-62);f.rotation.x=a;f.scale.y=radial;
    const p=(v,offset=Math.cos(a)<0?-.18:.78)=>[16.5+dx+v.x,33+v.y*radial*Math.cos(a)-offset*Math.sin(a),-62+v.y*radial*Math.sin(a)+offset*Math.cos(a)];
    facets.forEach((face,i)=>polygon(b,face.map(k=>p(fin[k])),i%3?0x754891:0x8b55a1));
    for(let i=1;i<fin.length;i++) b.beam(p(fin[i-1]),p(fin[i]),i<18?.13:.075,i<18?0xffc971:0xb984bc,5);
    const spine=new THREE.CubicBezierCurve3(new THREE.Vector3(...p(new THREE.Vector2(-24,-1.1))),new THREE.Vector3(...p(new THREE.Vector2(-20,5))),new THREE.Vector3(...p(new THREE.Vector2(-12,8))),new THREE.Vector3(...p(new THREE.Vector2(-4,9.3))));
    mesh(b,new THREE.TubeGeometry(spine,10,.095,5,false),0xe8a761);
  }
}

function cabin(b) {
  const z=-62, x=22, h=11.7;
  b.box(x,h+3.82,z,17,.36,7.6,C.dark);b.floor(x,z,17,7.6,h+4);
  // Angular underbody and high roof shelter the full-height, enterable cabin.
  panel(b,[[-10,0],[-8,-1.7],[-5,-2.2],[6,-2.2],[9,-1.3],[10,0]],7.2,0x493268,x,h+3.8,z-3.6);
  b.box(x,h+8.1,z,18,.5,8.2,C.stone);
  b.cyl(x,h+9.1,z,4.7,5.4,1.5,8,C.dark).scale.set(1.7,1,.65);
  b.box(x,22,z,9.4,4.3,4.3,C.dark);
  for(const dx of [-3.6,-1.8,0,1.8,3.6]) b.box(x+dx,21.25,z+2.17,1.3,1.1,.04,b.lit(0xeeb15c));
  for(const dx of [-8.35,8.35]) {b.box(x+dx,h+6,z,.3,4,7.6,C.stone);b.wall(x+dx,z,.3,7.6,h+4,4);}
  b.box(x,h+6,z-3.7,17,4,.3,C.stone);b.wall(x,z-3.7,17,.3,h+4,4);
  for(const y of [4.1,7.8]) b.box(x,h+y,z+3.9,17.1,.13,.12,C.gold);
  for(const side of [-1,1]) {
    b.box(x+side*4.85,h+6,z+3.7,7.3,4,.3,C.stone);b.wall(x+side*4.85,z+3.7,7.3,.3,h+4,4);
    panel(b,[[side*8.35,4],[side*10,4.7],[side*10,7.2],[side*8.35,8.35]],6.8,side>0?0x805298:0x68417f,x,h,z-3.4);
    for(const dx of [2.4,4.5,6.6]) {
      b.box(x+side*dx,h+6.35,z+3.87,1.6,1.65,.035,b.lit(0xeeb15c));
      b.box(x+side*dx,h+6.35,z+3.93,.07,1.75,.045,C.gold);
      for(const y of [5.47,7.23])b.box(x+side*dx,h+y,z+3.93,1.75,.08,.08,C.gold);
    }
    b.box(x+side*1.2,h+5.8,z+3.9,.20,3.6,.28,C.gold);
    b.beam([x+side*1.2,h+7.6,z+3.9],[x,h+8.05,z+3.9],.15,C.gold,4);
    for(const dx of [3,6]) b.box(x+side*dx,h+9.2,z+2.85,1.45,.65,.045,b.lit(0xeeb15c));
    b.beam([x+side*7.5,h+8.2,z],[x+side*12.5,32,z],.24,C.dark,6);
    b.beam([x+side*6,h+8.2,z-2.5],[x+side*9.5,32,z-3.5],.18,C.gold,6);
    b.beam([x+side*7.5,h+8.2,z+2.8],[x+side*10.5,30,z+4.5],.15,0xbd8b60,6);
    b.box(x+side*5.9,h+4.45,z-1.6,1.7,.9,2.8,0x683467);
    b.box(x+side*6.6,h+5.1,z-1.6,.3,1.4,2.8,C.dark);
    b.beam([x+side*8,h+3.6,z+3.64],[x+side*5,h+1.65,z+3.64],.07,C.gold,4);
  }
  for(let i=0;i<16;i++) b.box(x-7.5+i,h+4.015,z,.025,.02,6.9,0x99717f);
  b.box(x+3.1,h+4.55,z-2.3,2.4,1.1,1.15,C.dark);
  b.box(x+3.1,h+5.14,z-2.3,2.7,.12,1.35,C.gold);
  b.wall(x+3.1,z-2.3,2.7,1.35,h+4,1.3);
  // Warm rear glazing is visible through the open doorway, without sealing it.
  window(b,x,h+4.3,z-3.51,2.8,3.2);
  b.box(x,h+7.82,z+1.5,2.25,.04,4.2,b.lit(0xffc56a));
  b.box(x,h+4.025,z+2.7,2.3,.035,2.2,0xd39853);
  for(const side of [-1,1]) {
    b.box(x+side*1.1,h+5.8,z+3.68,.09,3.55,.14,b.lit(0xffcc79));
    b.beam([x+side*1.1,h+7.57,z+3.71],[x,h+7.97,z+3.71],.095,b.lit(0xffdf8f),5);
    b.box(x+side*1.14,h+5.75,z+2.75,.035,3.4,1.8,b.lit(0xd89643));
  }
  b.lamp(x,h+7.3,z,1.2);
  b.person('ford',x+2,z-1,Math.PI,{y:h+4,name:'Captain Ford',line:'Welcome aboard the Pioneer. Take a last look at home.'});
  b.note(x-1.5,z-1,'Aboard the Pioneer','The cabin smells of polished wood and warm brass. Through the windows, the city is already falling away.',h+4);
  b.mark('pioneer-cabin','Aboard the Pioneer',x,z+.65,Math.PI,{y:h+4,pitch:-.04,distance:2.2,shoulder:.32});
}

function propellers(b) {
  const rotating=[];
  for(const side of [-1,1]) {
    const x=22+side*15.3;
    b.beam([22+side*8,18.2,-62],[x,18.2,-62],.32,C.dark,8);
    b.cyl(x,18.2,-62,.48,.48,1.2,8,C.trim).rotation.x=Math.PI/2;
    const hub=new THREE.Group();hub.position.set(x,18.2,-61.25);b.moving.add(hub);
    const core=new THREE.Mesh(new THREE.IcosahedronGeometry(.55,0),b.mat(C.gold));hub.add(core);
    for(let j=0;j<4;j++) {
      const s=new THREE.Shape();s.moveTo(-.15,.35);s.lineTo(-.57,1.7);s.lineTo(-.24,2.65);s.lineTo(0,3.35);s.lineTo(.48,2.25);s.lineTo(.5,1.6);s.lineTo(.18,.35);
      const blade=new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth:.16,bevelEnabled:true,bevelThickness:.06,bevelSize:.06,bevelSegments:1}),b.mat(C.gold));blade.rotation.z=j*Math.PI/2;hub.add(blade);
    }
    rotating.push(hub);
  }
  b.animate(t=>rotating.forEach((g,i)=>{g.rotation.z=t*(i?1.5:-1.5);}));
}

export function buildDeparture(b) {
  plazaCompass(b,-1.65,10.65);
  // A blue rim only: the gate aperture remains genuinely open to the distant sky.
  ring(b,20,31,-78,30.8,.26,b.lit(0x9ef4ff),false,128);
  for(const [width,opacity] of [[.5,.25],[.95,.11],[1.7,.045],[2.8,.015]]) {
    const glow=new THREE.MeshBasicMaterial({color:0x50cfff,transparent:true,opacity,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
    const rim=ring(b,20,31,-78,30.8,width,glow,false,128);rim.castShadow=false;
  }
  envelope(b);cabin(b);propellers(b);
  // The ceremonial deck stays low; only the narrow final boarding flight climbs.
  const sheen=new THREE.MeshStandardMaterial({color:0xbba7db,roughness:.22,metalness:.25,transparent:true,opacity:.19,depthWrite:false,side:THREE.DoubleSide});
  function pier(start,end,y0,y1,width,steps=0,endWidth=width) {
    const dx=end[0]-start[0],dz=end[1]-start[1],run=Math.hypot(dx,dz),rise=y1-y0;
    const yaw=-Math.atan2(dx,-dz),angle=Math.atan2(rise,run),right=[-dz/run,dx/run],at=t=>[start[0]+dx*t,y0+rise*t,start[1]+dz*t];
    const corner=(t,side,lower=0)=>{const p=at(t),w=(width+(endWidth-width)*t)/2;return [p[0]+side*w*right[0],p[1]-lower,p[2]+side*w*right[1]];};
    polygon(b,[corner(0,-1),corner(1,-1),corner(1,1),corner(0,-1),corner(1,1),corner(0,1)],0x806998);
    for(const side of [-1,1]) polygon(b,[corner(0,side),corner(1,side),corner(1,side,.28),corner(0,side),corner(1,side,.28),corner(0,side,.28)],0x6f588b);
    b.ramp(...start,...end,Math.min(width,endWidth), y0,y1);
    const count=steps||20;
    for(let i=0;i<count;i++) {
      const t=(i+.5)/count,p=at(t),wt=width+(endWidth-width)*t,top=steps?y0+rise*(i+1)/count:p[1],h=steps?rise/count:.04;
      const tread=b.box(p[0],top-h/2+.015,p[2],wt-.07,h,run/count+.015,i%2?0x8973a3:0x7d6597);
      tread.rotation.set(steps?0:angle,yaw,0,'YXZ');
      const lip=at(steps?i/count:(i+.5)/count);
      b.box(lip[0],steps?top+.018:lip[1]+.045,lip[2],wt-.08,.035,.055,steps?0xd4b2d8:0xac8fbc,yaw);
      if(steps) b.floor(p[0],p[2],wt-.12,Math.abs(dz/count)+.03,top);
      else {const a=at(i/count),c=at((i+1)/count);b.ramp(a[0],a[2],c[0],c[2],wt-.12,a[1],c[1]);
        if(i%3===0) {const gloss=mesh(b,new THREE.PlaneGeometry(wt*.56,run/count*.6),sheen,p[0],p[1]+.05,p[2],yaw);gloss.rotation.set(-Math.PI/2+angle,yaw,0,'YXZ');gloss.castShadow=false;}}
    }
    const posts=steps?3:6,edge=t=>(width+(endWidth-width)*t)/2+.12;
    for(let i=0;i<=posts;i++) {const p=at(i/posts);
      if(!steps&&i===posts)continue;
      for(const side of [-1,1]) {const x=p[0]+side*edge(i/posts)*right[0],z=p[2]+side*edge(i/posts)*right[1];
        b.box(x,p[1]+.53,z,.37,1.06,.37,C.dark);b.box(x,p[1]+.09,z,.6,.18,.6,C.trim);
        b.cyl(x,p[1]+1.08,z,.29,.26,.12,4,C.gold);
        b.beam([x-.12,p[1]+.2,z+.2],[x-.12,p[1]+1,z+.2],.025,C.gold,4);
        b.beam([x+.12,p[1]+.2,z+.2],[x+.12,p[1]+1,z+.2],.025,C.gold,4);
        b.lamp(x,p[1]+1.5,z,.95);b.cyl(x,p[1]+1.82,z,0,.15,.22,6,C.gold);
        b.wall(x,z,.4,.4,p[1],1.2);
      }
    }
    for(const side of [-1,1]) {const a=at(0),c=at(1),off0=side*edge(0),off1=side*edge(1);
      for(const [h,r,color] of [[1,.1,C.gold],[.45,.055,C.trim],[-.35,.13,C.dark]])b.beam([a[0]+off0*right[0],a[1]+h,a[2]+off0*right[1]],[c[0]+off1*right[0],c[1]+h,c[2]+off1*right[1]],r,color,4);
      b.beam([a[0]+off0*right[0],a[1]+1.07,a[2]+off0*right[1]],[c[0]+off1*right[0],c[1]+1.07,c[2]+off1*right[1]],.025,b.lit(0xf2bd6d),4);
      for(let i=0;i<count;i++){const t=(i+.5)/count,p=at(t),off=side*edge(t);b.wall(p[0]+off*right[0],p[2]+off*right[1],.16+Math.abs(dx/count),Math.abs(dz/count),p[1],1.05);}
    }
  }
  pier([3.5,2],[15,-35],0,8.4,8.4,0,6.4);
  b.box(15,8.32,-35,6.4,.16,.55,0x8973a3);b.floor(15,-35,6.4,.55,8.4);
  pier([15,-35],[22,-57.8],8.4,15.7,6.4,25);
  b.box(22,15.57,-57.7,6.4,.26,2,0x8973a3);b.floor(22,-57.7,6.4,2,15.7);
  const banners=[];
  for(const [i,z] of [-28,-12,4,20].entries()) {
    b.beam([-21,8.85,z],[-20.05,8.85,z],.085,C.gold,6);
    b.beam([-20.05,8.8,z-.95],[-20.05,8.8,z+.95],.065,C.gold,6);
    const flag=new THREE.Group();flag.position.set(-20.05,8.7,z);b.moving.add(flag);
    const edge=panel(b,[[-.8,0],[.8,0],[.8,-3.2],[0,-2.7],[-.8,-3.2]],.06,C.gold,0,0,0,Math.PI/2);flag.add(edge);
    const cloth=panel(b,[[-.7,-.12],[.7,-.12],[.7,-2.98],[0,-2.5],[-.7,-2.98]],.055,i%2?0x9a356e:0x3e417f,.07,0,0,Math.PI/2);flag.add(cloth);
    const star=mesh(b,new THREE.OctahedronGeometry(.2),C.gold,.16,-1.15,0);flag.add(star);banners.push(flag);
  }
  b.animate(t=>banners.forEach((f,i)=>{f.rotation.z=Math.sin(t*.8+i)*.04;f.rotation.y=Math.sin(t*.6+i*.7)*.035;}));
  b.person('mother',-3,15.65,-.75,{name:'Mother',action:'family-clasp',line:'Come home to us, Kyra.'});
  b.person('kendall',-3.665,15.7,-.75,{name:'Kendall',action:'family',line:'We will be waiting for every story.'});
  b.person('marissa',-3.37,15.87,-.75,{name:'Marissa',action:'family-clasp',line:'Bring me something from beyond the barrier!'});
  b.person('colonel',-7.3,-4.5,Math.PI,{action:'watch',line:'The Pioneer is ready for departure.'});
  b.person('guard',13,-3,Math.PI,{action:'watch'});
  const crowd=[[-5.95,7,'gentleman'],[-5,8.2,'lady'],[-3.97,9.5,'clerk'],[4.45,6.8,'lady'],[4.6,7.9,'gentleman'],[4.55,9,'lady'],[3.3,11.1,'guard'],[3.15,12.1,'lady'],[-7.5,-2,'worker'],[-8,-5,'dockhand'],[13,-7,'gentleman']];
  crowd.forEach(([x,z,role],i)=>b.person(role,x,z,x>0?.7:-.7,{action:['clasp','cheer','clasp','cheer'][i%4],variant:i}));
  b.mark('pioneer','The Pioneer',-2,15,0,{frame:10,pitch:.12,distance:3.03,shoulder:.12});
  b.note(3.5,3,'The first expedition','The Pioneer waits beyond the edge. Walk up the new pier to board.');
}

export function buildInvasion(b) {
  plazaCompass(b,-1.65,10.65,true);
  b.mark('dragon','The Edge Square',-4,17,0,{frame:9,pitch:.17,distance:1.3,shoulder:.61});
  b.person('guard',1.4,8.5,.55,{action:'fight'});
  b.person('musketeer',1.75,10.8,.65,{action:'kneel'});
  b.enemy('dragonkin',-5.75,5.8,{y:0,yaw:-1.55});
  for(const [x,z,r] of [[-9,-14,2.3],[10,-20,2],[-2,-30,1.6]]) {
    const scorch=mesh(b,new THREE.CircleGeometry(r,9),0x423451,x,.018,z);scorch.rotation.x=-Math.PI/2;scorch.castShadow=false;
    for(let i=0;i<3;i++)b.rock(x+Math.cos(i*2.4)*r,.15,z+Math.sin(i*2.4)*r,.6,.3,.5,0x564371,i+1);
  }
  const wet=new THREE.MeshStandardMaterial({color:0x626193,roughness:.16,metalness:.3,transparent:true,opacity:.32,depthWrite:false,side:THREE.DoubleSide});
  const impacts=[];
  for(let i=0;i<24;i++) {
    const x=Math.sin(i*2.39)*13,z=6+Math.cos(i*1.73)*17;
    if(Math.hypot(x+1.65,z-10.65)<3.7)continue;
    if(i%3===0) {const patch=mesh(b,new THREE.CircleGeometry(.65+(i%4)*.26,7),wet,x,.045,z);patch.rotation.x=-Math.PI/2;patch.scale.set(1,.38,1);patch.castShadow=false;}
    const material=new THREE.MeshBasicMaterial({color:0xa7bbe9,transparent:true,opacity:.18,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
    const ripple=new THREE.Mesh(new THREE.RingGeometry(.08,.095,12),material);ripple.position.set(x,.055,z);ripple.rotation.x=-Math.PI/2;b.moving.add(ripple);impacts.push(ripple);
  }
  b.animate(t=>impacts.forEach((m,i)=>{const phase=(t*.9+i*.371)%1;m.scale.setScalar(.3+phase*2.2);m.material.opacity=(1-phase)*.18;}));
  b.note(-15,8,'The square under siege','Dragonkin spill across the paving. The great dragon blocks the edge, with mages riding on its back.');
}
