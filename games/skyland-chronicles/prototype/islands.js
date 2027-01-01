import * as THREE from 'three';

const C = {
  stone: 0x59417d, light: 0x8361a1, dark: 0x33244f, violet: 0x75439e,
  facet: 0xa664cb, gold: 0xdca650, amber: 0xffc362, wood: 0x655064,
  teal: 0x426577, blue: 0x444c84, crystal: 0xc98ae9,
};

function mesh(b, vertices, triangles, color) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices.flat(), 3));
  g.setIndex(triangles.flat()); g.computeVertexNormals();
  const m = new THREE.Mesh(g, color.isMaterial ? color : b.mat(color)); b.group.add(m); return m;
}

function gem(b, x, y, z, radius, height, color = C.crystal) {
  b.cyl(x, y + height * .2, z, 0, radius, height * .6, 5, color);
  b.cyl(x, y - height * .3, z, radius, 0, height * .4, 5, color);
}

function post(b, x, z, y = 0, scale = 1) {
  b.cyl(x, y + .14 * scale, z, .24 * scale, .32 * scale, .28 * scale, 4, C.dark);
  b.cyl(x, y + .64 * scale, z, .24 * scale, .14 * scale, .8 * scale, 4, C.stone);
  b.cyl(x, y + 1.08 * scale, z, .32 * scale, .24 * scale, .12 * scale, 4, C.gold);
  b.cyl(x, y + 1.24 * scale, z, 0, .32 * scale, .22 * scale, 4, C.light);
}

function railing(b, x1, z1, x2, z2, y = 0, ornate = false, height = 1.12, omitStartPost = false) {
  const length = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(length / 3.4);
  const dx = (x2 - x1) / n, dz = (z2 - z1) / n;
  const yaw=Math.atan2(-dz,dx),bayLength=length/n;
  const dressed=[];
  // Keep the half-height wing's clear sightline below the low sun.
  if(ornate&&height>=1&&length>.2&&!omitStartPost){
    for(let i=0;i<n;i++){
      const bay=b.prop('OverlookBalustrade',x1+dx*(i+.5),y,z1+dz*(i+.5),yaw);
      if(!bay)break;
      bay.scale.x*=bayLength/3.4;
      dressed.push(bay);
    }
    if(dressed.length===n)b.prop('OverlookRailPost',x2,y,z2,yaw);
  }
  if(dressed.length!==n){
    b.beam([x1, y + height, z1], [x2, y + height, z2], height<1?.04:.095, C.gold, 4);
    b.beam([x1, y + .22, z1], [x2, y + .22, z2], .085, C.light, 4);
    for (let i = omitStartPost ? 1 : 0; i <= n; i++) post(b, x1 + dx * i, z1 + dz * i, y, height/1.12);
    for (let i = 0; i < n; i++) {
      const x = x1 + dx * i, z = z1 + dz * i;
      if (ornate) {
        mesh(b, [[x, y + .26, z], [x + dx / 2, y + height-.07, z + dz / 2],
          [x + dx, y + .26, z + dz], [x + dx / 2, y + height*.49, z + dz / 2 + (height<1?-.035:.12)]],
        [[0, 1, 3], [1, 2, 3], [2, 0, 3]], i % 2 ? C.violet : C.facet);
      } else b.beam([x + dx / 2, y + .2, z + dz / 2], [x + dx / 2, y + height-.02, z + dz / 2], .05, C.light, 4);
    }
  }
  // Short axis-aligned segments follow diagonal rails without blocking the path.
  const count = Math.ceil(length / .75);
  for (let i = 0; i < count; i++) b.wall(x1 + (x2 - x1) * (i + .5) / count,
    z1 + (z2 - z1) * (i + .5) / count,
    Math.abs(x2 - x1) / count + .22, Math.abs(z2 - z1) / count + .22, y, 1.2);
}

function promenadeBalustrade(b, x1, x2, z) {
  // One connected diagonal cap sits below the Geyser's downward sightline.
  const path=[[x1,z,1.12],[-5.3,z,.4],[-1.3,z,.4],[8,z+2.1,.4],[17,z,1.12],[x2,z,1.12]];
  for(let j=0;j<path.length-1;j++) {
    if(j===1) continue; // Walk-through mouth of the covered northwest wing.
    const [xa,za,ha]=path[j], [xb,zb,hb]=path[j+1];
    const n=j===2?4:Math.max(1,Math.ceil(Math.hypot(xb-xa,zb-za)/3.2));
    b.beam([xa,ha,za],[xb,hb,zb],j===2?.028:.055,C.gold,4);
    b.beam([xa,.1,za],[xb,.1,zb],j===2?.035:.065,C.gold,4);
    for(let i=0;i<n;i++) {
      const a=xa+(xb-xa)*i/n, c=xa+(xb-xa)*(i+1)/n;
      const az=za+(zb-za)*i/n, cz=za+(zb-za)*(i+1)/n;
      const h1=ha+(hb-ha)*i/n, h2=ha+(hb-ha)*(i+1)/n;
      const mid=(a+c)/2, mz=(az+cz)/2;
      if(j===2) {
        // Clear central viewing bays; only the outer piers interrupt the thin rail.
        if(i===0||i===n-1) {
          b.cyl(a,.08,az,.2,.26,.16,4,C.dark);
          b.cyl(a,.25,az,.16,.12,.3,4,C.stone);
          b.cyl(a,.43,az,.23,.18,.07,4,C.gold);
          b.cyl(a,.51,az,0,.23,.1,4,C.light);
        }
        continue;
      }
      mesh(b,[[a,.1,az],[c,.1,cz],[c,h2-.055,cz],[a,h1-.055,az],
        [mid,(h1+h2)*.24,mz-.06]],[[0,1,4],[1,2,4],[2,3,4],[3,0,4]],
        i%2?0x8651b2:0x9b65c1);
      const postModel=b.prop('OverlookRailPost',a,0,az);
      if(postModel)postModel.scale.y*=h1/1.03;
      else{
        b.cyl(a,.1,az,.25,.34,.2,4,0x57346f);
        b.cyl(a,h1*.38,az,.13,.25,h1*.48,4,0x6d408d);
        b.cyl(a,h1*.73,az,.29,.13,h1*.42,4,0x8556a7);
        b.cyl(a,h1,az,.34,.29,.09,4,C.gold);
        b.cyl(a,h1+.09,az,.26,.34,.18,4,0xa379c2);
        b.cyl(a,h1+.19,az,0,.26,.16,4,0xd19ee4);
      }
      const ux=(c-a)/Math.hypot(c-a,cz-az), uz=(cz-az)/Math.hypot(c-a,cz-az);
      const cy=(h1+h2)*.25, half=Math.min(.65,(c-a)*.22), lift=-.035;
      const jewel=[[mid-ux*half,cy,mz-uz*half+lift],[mid,cy+.23,mz+lift],
        [mid+ux*half,cy,mz+uz*half+lift],[mid,Math.max(.13,cy-.23),mz+lift],
        [mid,cy,mz+lift+.02]];
      mesh(b,jewel,[[0,4,1],[1,4,2]],0xaf64d3);
      mesh(b,jewel,[[2,4,3],[3,4,0]],0x7937b4);
    }
    const count=Math.ceil(Math.hypot(xb-xa,zb-za)/.65);
    for(let i=0;i<count;i++) b.wall(xa+(xb-xa)*(i+.5)/count,
      za+(zb-za)*(i+.5)/count,Math.abs(xb-xa)/count+.18,
      Math.abs(zb-za)/count+.18,0,1.2);
  }
}

function foundation(b, radius, index) {
  const w = radius * .92, d = radius * .82, cut = radius * .24;
  const rim = [[-w + cut, -d], [w - cut, -d], [w, -d + cut], [w, d - cut],
    [w - cut, d], [-w + cut, d], [-w, d - cut], [-w, -d + cut]];
  // The observatory's rails lie .53m below the deck and arrive from the west.
  const trench=index===2, northLip=22.5, southLip=29.5;
  function clipZ(poly, bound, north) {
    const result=[];
    for(let i=0;i<poly.length;i++) {
      const a=poly[i],c=poly[(i+1)%poly.length];
      const inside=north?a[1]<=bound:a[1]>=bound, next=north?c[1]<=bound:c[1]>=bound;
      if(inside) result.push(a);
      if(inside!==next) {
        const t=(bound-a[1])/(c[1]-a[1]);
        result.push([a[0]+(c[0]-a[0])*t,bound]);
      }
    }
    return result;
  }
  if(trench) {
    for(const poly of [clipZ(rim,northLip,true),clipZ(rim,southLip,false)])
      for(let i=1;i<poly.length-1;i++)
        mesh(b,[poly[0],poly[i],poly[i+1]].map(([x,z])=>[x,0,z]),[[0,2,1]],i%2?0x705386:0x76598b);
  } else {
    const vertices=[[0,0,0],...rim.map(([x,z])=>[x,0,z])];
    for(let i=0;i<8;i++) mesh(b,[vertices[0],vertices[i+1],vertices[(i+1)%8+1]],[[0,2,1]],i%2?0x705386:0x76598b);
  }
  function floorStrip(z1,z2,extent) {
    for(const [a,c] of trench?[[z1,Math.min(z2,northLip)],[Math.max(z1,southLip),z2]]:[[z1,z2]])
      if(c>a) b.floor(0,(a+c)/2,extent*2,c-a,0);
  }
  for (let i = 0; i < 8; i++) {
    const a = rim[i], c = rim[(i + 1) % 8];
    const m = [(a[0] + c[0]) * .35, -radius * .46 - (i % 3) * 2, (a[1] + c[1]) * .35];
    const tip = [radius * .08, -radius * 1.04, -radius * .06];
    mesh(b, [[a[0], -.6, a[1]], [c[0], -.6, c[1]], m, tip],
      [[0, 1, 2], [0, 2, 3], [2, 1, 3]], [0x56377e, 0x6a4197, 0x432969, 0x8053ac][(i + index) % 4]);
    if(trench) {
      // Remove both the rim cap and balustrade wherever the open track crosses.
      const cuts=[0,1];
      if(c[1]!==a[1]) for(const z of [northLip,southLip]) {
        const t=(z-a[1])/(c[1]-a[1]); if(t>0&&t<1) cuts.push(t);
      }
      cuts.sort((u,v)=>u-v);
      for(let j=0;j<cuts.length-1;j++) {
        const u=cuts[j],v=cuts[j+1],mid=a[1]+(c[1]-a[1])*(u+v)/2;
        if(mid>northLip&&mid<southLip) continue;
        const x1=a[0]+(c[0]-a[0])*u,z1=a[1]+(c[1]-a[1])*u;
        const x2=a[0]+(c[0]-a[0])*v,z2=a[1]+(c[1]-a[1])*v;
        b.beam([x1,-.27,z1],[x2,-.27,z2],.42,C.light,4);
        railing(b,x1,z1,x2,z2);
      }
      continue;
    }
    b.beam([a[0], -.27, a[1]], [c[0], -.27, c[1]], .42, C.light, 4);
    if (index === 0 && i === 0) {
      promenadeBalustrade(b, a[0], c[0], a[1]);
    } else if (i === 2) {
      // The Skyway approaches from the east; its whole reserved band stays open.
      railing(b, a[0], a[1], c[0], 21.8, 0, index === 0);
      if (c[1] > 30.2) railing(b, c[0], 30.2, c[0], c[1], 0, index === 0);
    } else if (i === 3 && a[1] < 30.2) {
      const t = (30.2 - a[1]) / (c[1] - a[1]);
      railing(b, a[0] + (c[0] - a[0]) * t, 30.2, c[0], c[1], 0, index === 0);
    } else railing(b, a[0], a[1], c[0], c[1], 0, index === 0);
  }
  floorStrip(-d+cut,d-cut,w);
  // Thin conservative floor strips stay inside the chamfered visible deck.
  for (let sign of [-1, 1]) for (let z = d - cut; z < d; z += .5) {
    const end = Math.min(d, z + .5), extent = w - (end - (d - cut));
    floorStrip(sign<0?-end:z,sign<0?-z:end,extent);
  }
  if(trench) {
    b.box(0,-1.02,26,w*2,.24,7,0x342941);
    b.floor(0,26,w*2,7,-.9);
    for(const z of [northLip,southLip]) {
      b.box(0,-.45,z,w*2,.9,.16,C.dark);
      b.box(0,-.035,z,w*2,.07,.17,C.gold);
      b.wall(0,z,w*2,.16,-.9,.9);
    }
  }
  b.box(0, -.2, 19.5, 23, .4, 4.7, C.light);
  b.floor(0, 19.5, 23, 4.7, 0);
  b.box(0, .018, 21.35, 23, .035, .18, C.gold);
  // Ground inlays lead from the public station forecourt to the district.
  for (let z = 16; z >= -30; z -= 4) {
    b.box(-3.7, .015, z, .12, .03, 3.4, C.gold);
    b.box(3.7, .015, z, .12, .03, 3.4, C.gold);
  }
  return { w, d };
}

function window(b, x, y, z, w = 1.2, h = 2.3, yaw = 0) {
  const cs=Math.cos(yaw),sn=Math.sin(yaw);
  const point=(dx,dy,dz=0)=>[x+dx*cs+dz*sn,y+dy,z-dx*sn+dz*cs];
  const outline=[point(-w/2,-h/2),point(w/2,-h/2),point(w/2,h*.22),point(0,h/2),point(-w/2,h*.22)];
  mesh(b,outline,[[0,1,2],[0,2,3],[0,3,4]],b.lit(C.amber));
  b.box(...point(0,-.15,.04),.075,h-.35,.08,C.dark,yaw);
  b.box(...point(0,-.25,.04),w,.075,.08,C.dark,yaw);
  for(let i=0;i<5;i++) b.beam(outline[i],outline[(i+1)%5],.065,C.gold,4);
}

function house(b, x, z, width, depth, floors = 2, color = C.stone, roof = C.violet, arrivalFacing = false) {
  const height = floors * 3.4;
  b.box(x, height / 2, z, width, height, depth, color);
  b.wall(x, z, width, depth, 0, height);
  b.ramp(x-width*.57, z, x, z, depth*1.14, height+.27, height+3.37);
  b.ramp(x, z, x+width*.57, z, depth*1.14, height+3.37, height+.27);
  b.box(x, .18, z, width+.5, .36, depth+.5, C.dark);
  for (let j = 0; j < floors; j++) {
    b.box(x, j*3.4+3.3, z, width+.65, .25, depth+.6, C.light);
    for (let col = -1; col <= 1; col++) window(b, x+col*width*.29, j*3.4+1.85, z+depth/2+.03, 1.15, 2.1);
  }
  const y = height+.27;
  mesh(b, [[x-width*.57,y,z-depth*.57], [x+width*.57,y,z-depth*.57],
    [x+width*.57,y,z+depth*.57], [x-width*.57,y,z+depth*.57],
    [x,y+3.1,z-depth*.57], [x,y+3.1,z+depth*.57]],
    [[0,5,4],[0,3,5],[1,5,2],[1,4,5],[3,2,5],[0,4,1]], roof);
  b.beam([x,y+3.1,z-depth*.57], [x,y+3.1,z+depth*.57], .08, C.gold, 4);
  b.box(x, 1.2, z+depth/2+.09, 1.2, 2.4, .18, 0x8e573d);
  b.box(x, .06, z+depth/2+.5, 2, .12, 1, C.gold);
  b.lamp(x+1.8, 2.5, z+depth/2+.45, .8);
  if(arrivalFacing) {
    // North and west elevations are visible from the incoming Skyway.
    for(let j=0;j<floors;j++) {
      for(const side of [-1,1]) {
        window(b,x+side*width*.29,j*3.4+1.85,z-depth/2-.04,1.2,2.1,Math.PI);
        window(b,x-width/2-.04,j*3.4+1.85,z+side*depth*.27,1.2,2.1,-Math.PI/2);
      }
    }
    const face=z-depth/2-.15;
    window(b,x,1.6,face,1.65,2.9,Math.PI);
    b.box(x,.8,face-.05,1.36,1.6,.12,0x543b60);
    b.box(x,.075,face-.6,2.5,.15,1.2,C.light);
    for(const side of [-1,1]) {
      b.cyl(x+side*1.08,1.45,face-.35,.12,.19,2.9,6,C.light);
      b.beam([x+side*1.08,2.9,face-.35],[x,3.55,face-.35],.15,C.violet,5);
      b.beam([x+side*.96,2.9,face-.44],[x,3.44,face-.44],.035,C.gold,4);
    }
    b.beam([x+1.08,2.7,face-.35],[x+1.6,2.7,face-.35],.04,C.gold,4);
    b.lamp(x+1.6,2.43,face-.35,.6);
  }
}

function planter(b, x, z, y = 0, size = 1) {
  b.wall(x, z, size, size, y, .75*size);
  if(b.prop('OverlookBowl',x,y,z,0,size*.76))return;
  b.cyl(x, y+.34*size, z, .62*size, .45*size, .68*size, 6, C.stone);
  b.cyl(x, y+.7*size, z, .65*size, .65*size, .09*size, 6, C.gold);
  for (let i=0;i<5;i++) {
    const a=i*2.4, r=i ? .33*size : 0;
    const xx=x+Math.sin(a)*r, zz=z+Math.cos(a)*r, top=y+(i%2?.99:1.28)*size;
    b.beam([x,y+.6*size,z], [xx,top,zz], .025*size, 0x64654c, 4);
    gem(b, xx, top+.18*size, zz, .16*size, .5*size);
  }
}

function bench(b, x, z, y = 0) {
  b.box(x,y+.48,z,2.1,.16,.65,C.violet);
  b.box(x,y+.92,z+.29,2.1,.77,.13,C.stone);
  b.box(x,y+1.32,z+.29,2.2,.09,.19,C.gold);
  for (const dx of [-1,1]) {
    b.box(x+dx,y+.32,z,.2,.64,.65,C.dark);
    gem(b,x+dx,y+1.35,z+.29,.13,.35);
  }
  b.wall(x,z,2.3,.8,y,1.3);
}

function streetLamp(b, x, z) {
  if(b.prop('SatelliteLamp',x,0,z)){
    b.glow(x+.92,3.04,z,.2,0xffcb76);
    return;
  }
  b.cyl(x,.3,z,.18,.38,.6,6,C.dark);
  b.cyl(x,1.85,z,.09,.13,3.1,6,C.stone);
  b.beam([x,3.4,z], [x+.7,3.7,z], .08,C.gold,4);
  b.beam([x+.7,3.7,z], [x+1,3.4,z], .08,C.gold,4);
  b.lamp(x+.92,3.08,z,1);
}

function steps(b, x, z, width, rise, count, direction = -1, base = 0) {
  for (let i=0;i<count;i++) {
    const h=rise*(i+1)/count;
    b.box(x,base+h/2,z+direction*i*.6,width,h,.62,C.light);
    b.floor(x,z+direction*i*.6,width,.62,base+h);
  }
}

function promenade(b) {
  foundation(b, 58, 0);
  b.prop('OverlookPaving',0,0,0);
  // The covered wing recedes northwest, so several arches read from the overlook.
  // Its narrow stone deck joins the main rim instead of leaving columns over void.
  const arcade=[];
  for(let i=0;i<4;i++) arcade.push([-3.4-i*5.5,-47.1-i*6.3]);
  for(let i=0;i<arcade.length;i++) {
    const [x,z]=arcade[i];
    if(!b.prop('OverlookPier',x,0,z)){
      b.cyl(x,.18,z,.29,.43,.36,6,C.dark);
      b.cyl(x,1.62,z,.19,.28,2.9,6,C.stone);
      b.cyl(x,2.8,z,.36,.36,.16,6,C.gold);
      b.cyl(x,3.8,z,.17,.19,1.6,6,C.stone);
      b.beam([x,4.6,z],[x-1.35,4.6,z],.13,C.violet,5);
      b.cyl(x,4.7,z,.58,.45,.48,6,0x9656bd);
      b.cyl(x,4.99,z,.64,.58,.14,6,0xc08bd8);
    }
    b.wall(x,z,.6,.6,0,4.7);
    if(i===arcade.length-1) continue;
    const [nx,nz]=arcade[i+1], dx=nx-x,dz=nz-z;
    const mx=(x+nx)/2,mz=(z+nz)/2;
    const arch=b.prop('OverlookArch',mx,0,mz,Math.atan2(-dz,dx));
    if(arch){
      arch.scale.x*=Math.hypot(dx,dz)/8.36;
      b.glow(mx,3.48,mz,.2,0xffbd6c);
    }else{
    const points=[[0,2.8],[.18,3.55],[.5,4.25],[.82,3.55],[1,2.8]];
    for(let j=0;j<points.length-1;j++) {
      const [u,h]=points[j], [v,hh]=points[j+1];
      const p=[x+dx*u,h,z+dz*u],q=[x+dx*v,hh,z+dz*v];
      b.beam(p,q,.24,j%2?C.violet:C.stone,5);
      b.beam([p[0]+.12,p[1],p[2]+.12],[q[0]+.12,q[1],q[2]+.12],.045,C.gold,4);
      mesh(b,[p,q,[q[0],hh+.36,q[2]],[p[0],h+.36,p[2]]],
        [[0,2,1],[0,3,2]],j%2?C.violet:C.stone);
    }
    b.beam([mx,4.15,mz],[mx,3.5,mz],.025,C.gold,4);
    b.lamp(mx,3.33,mz,.58);
    }
    // Overlapping physical deck sections support the angled arcade wing.
    for(let k=0;k<8;k++) {
      const t=(k+.5)/8,xx=x+dx*t,zz=z+dz*t;
      b.box(xx,-.18,zz,3.8,.36,2.2,C.stone);
      b.floor(xx,zz,3.8,2.2,0);
    }
    // A narrow outer canopy leaves the inner arcade open to the sky.
    if(!arch){
      const outline=[[x-1.85,4.5,z+.4],[x-.85,4.5,z+.4],
        [nx-.85,4.5,nz-.4],[nx-1.85,4.5,nz-.4]];
      const centre=[mx-1.35,4.35,mz], top=[mx-1.35,4.8,mz];
      for(let k=0;k<4;k++) {
        const q=outline[k],r=outline[(k+1)%4];
        mesh(b,[q,r,centre],[[0,2,1]],[0x9a42d4,0x6e2b9f,0xb95be9,0x7638b2][k]);
        mesh(b,[q,r,[r[0],4.8,r[2]],[q[0],4.8,q[2]]],
          [[0,1,2],[0,2,3]],k%2?0x8c44c5:0x632990);
        mesh(b,[[q[0],4.8,q[2]],[r[0],4.8,r[2]],top],[[0,1,2]],C.violet);
      }
    }
    // Open bays preserve a low-sun sightline beneath the receding arcade.
    b.beam([x+.32,3.48,z+.15],[x+1.03,3.48,z+.15],.04,C.gold,4);
    mesh(b,[[x+.43,3.42,z+.18],[x+.95,3.42,z+.18],
      [x+.95,2.51,z+.18],[x+.43,2.26,z+.18]],[[0,2,1],[0,3,2]],0x713b9b);
    b.beam([x+.43,3.42,z+.21],[x+.43,2.26,z+.21],.03,C.gold,4);
    b.beam([x+.43,2.26,z+.21],[x+.95,2.51,z+.21],.03,C.gold,4);
    if(i>0) planter(b,mx+.85,mz+.15,0,.68);
    b.beam([x-1.7,-.5,z],[nx-1.7,-.5,nz],.42,C.violet,5);
    railing(b,x-1.7,z,nx-1.7,nz,0,true,.4);
    const cut=i===0?.12:0;
    railing(b,x+1.6+dx*cut,z+dz*cut,nx+1.6,nz,0,true,.4,i===0);
  }
  // The return turns behind the main pier rather than projecting into the walk.
  const corner=[[-2.46,-47.856],[-2.05,-47.82],[-1.62,-47.68],[-1.3,-47.56]];
  const joins=[[-5.3,-47.56,-5.1,-47.1],...corner.slice(0,-1).map((a,i)=>[...a,...corner[i+1]])];
  for(const [x1,z1,x2,z2] of joins) {
    b.beam([x1,.4,z1],[x2,.4,z2],.04,C.gold,4);
    b.beam([x1,.22,z1],[x2,.22,z2],.055,C.light,4);
    b.wall((x1+x2)/2,(z1+z2)/2,Math.abs(x2-x1)+.18,Math.abs(z2-z1)+.18,0,1.2);
  }
  const [endX,endZ]=arcade[arcade.length-1];
  railing(b,endX-1.7,endZ,endX+1.6,endZ,0,true,.4);
  // The near arch grows into a closed faceted rock crown instead of a loose beam.
  const pavilion=b.prop('OverlookPavilion',-3.4,0,-47.1);
  if(pavilion)b.glow(-1.62,3.59,-47.86,.24,0xffbf6a);
  if(!pavilion){
    const rib=[[-3.4,2.8,-47.1],[-2.7,3.55,-47.1],[-1.35,4.13,-47.1],[-.6,4.42,-47.1]];
    for(let i=0;i<rib.length-1;i++) {
      const a=rib[i],c=rib[i+1];
      const topA=[a[0],a[1]+.45,-47.1],topC=[c[0],c[1]+.45,-47.1];
      const apex=[(a[0]+c[0])*.5,(a[1]+c[1])*.5+.35,-46.76];
      mesh(b,[a,c,topC,topA,apex],[[0,1,4],[1,2,4],[2,3,4],[3,0,4]],
        [0x6d2c9c,0xa14fd5,0x8237ba][i]);
      b.beam(a,c,.2,0x67318e,5);
      b.beam(a.map((v,k)=>v+(k===2?.12:0)),c.map((v,k)=>v+(k===2?.12:0)),.045,C.gold,4);
    }
    const crown=[[-4.7,4.55,-45.5],[-2.45,4.55,-45.5],[-2.45,4.55,-48.2],[-4.7,4.55,-48.2],[-3.55,4.35,-46.8]];
    for(let i=0;i<4;i++) mesh(b,crown,[[i,4,(i+1)%4]],
      [0x7f35ba,0xb35be3,0x68319c,0x9f4cd3][i]);
    b.box(-3.575,4.8,-46.85,2.25,.25,2.7,0x9652bf);
    gem(b,-2.65,4.45,-46.75,.54,1.15,0xbd6ee5);
    b.beam([-1.6,4.35,-47.1],[-1.6,4.35,-47.8],.045,C.gold,4);
    b.cyl(-1.6,4.32,-47.8,.1,.13,.09,6,0xa8753c);
    b.beam([-1.6,4.35,-47.8],[-1.6,3.56,-47.8],.025,C.gold,4);
    b.lamp(-1.6,3.38,-47.8,.62);
    // The pennant hangs clear of the relocated column and stays above the people.
    mesh(b,[[-2.85,3.52,-46.98],[-2.3,3.52,-46.98],[-2.3,2.64,-46.98],[-2.85,2.34,-46.98]],
      [[0,2,1],[0,3,2]],0x69349b);
    b.beam([-3.12,3.58,-46.94],[-2.22,3.58,-46.94],.04,C.gold,4);
    b.beam([-2.85,3.52,-46.94],[-2.85,2.34,-46.94],.03,C.gold,4);
    b.beam([-2.85,2.34,-46.94],[-2.3,2.64,-46.94],.03,C.gold,4);
    b.beam([-2.3,2.64,-46.94],[-2.3,3.52,-46.94],.03,C.gold,4);
  }
  b.floor(-3.575,-46.85,2.25,2.7,4.925);
  // Broad, low jewel-flower bowl anchors the close lower-left foreground.
  for(let i=0;i<2;i++) {
    const width=2.1-i*.35, top=(i+1)*.12;
    b.box(-1.75,top-.06,-44.8,width,.12,1.45-i*.25,0x78549c+i*0x080508);
    b.floor(-1.75,-44.8,width,1.45-i*.25,top);
  }
  b.wall(-1.75,-44.8,1.5,1.35,.24,.64);
  if(!b.prop('OverlookBowl',-1.75,.24,-44.8)){
    b.cyl(-1.75,.52,-44.8,.78,.57,.56,6,0x674089);
    b.cyl(-1.75,.83,-44.8,.84,.78,.09,6,C.gold);
    b.cyl(-1.75,.86,-44.8,.73,.73,.035,6,0x332c42);
    for(let i=0;i<7;i++) {
      const angle=i*2.39, r=i?.51:0,xx=-1.75+Math.sin(angle)*r,zz=-44.8+Math.cos(angle)*r;
      const tip=1.02+(i%3)*.14;
      b.beam([-1.75,.84,-44.8],[xx,tip,zz],.035,0x68714e,4);
      gem(b,xx,tip+.12,zz,.2,.48,i%2?0xc38aea:0xa958d4);
      mesh(b,[[-1.75,.87,-44.8],[xx-.13,tip-.1,zz],[xx+.15,tip-.08,zz]],
        [[0,2,1]],0x747c53);
    }
  }
  b.person('gentleman',-13.1,-59,.2,{variant:2,action:'watch'});
  b.person('clerk',-18.5,-65,.7,{variant:1,action:'watch'});
  // The higher gallery remains connected to its original public side stair.
  b.box(-21,7.4,-42,33,.6,10,C.dark);
  b.floor(-21,-42,33,10,7.7);
  // Side stairs offer a shortcut to the gallery roof, clear of the main vista.
  for(let level=0;level<4;level++) {
    steps(b,-39,-18-level*5,3,1.92,8,-1,level*1.92);
    b.box(-36.4,level*1.92+1.82,-22.6-level*5,5.4,.2,1.6,C.stone);
    b.floor(-36.4,-22.6-level*5,5.4,1.6,(level+1)*1.92);
  }
  b.box(-36.4,7.58,-38.5,6.5,.24,7,C.stone); b.floor(-36.4,-38.5,6.5,7,7.7);
  for(const x of [-28,-17,-7]) planter(b,x,-45.6,0,1.1);
  planter(b,-6.2,-51.2,0,.8);
  for(const x of [-25,-15]) bench(b,x,-37);
  b.person('gentleman',-4.3,-48.5,-.02,{action:'watch',variant:1,line:'You can see the collectors drinking the Geyser from here.'});
  b.person('lady',-3.5,-48.3,-.025,{action:'watch',variant:2,line:'At sunset every window looks like a little sun.'});
  b.person('gentleman',-25,-42,0,{variant:4,action:'watch'});
  b.person('lady',-26.4,-41.8,.3,{variant:0,action:'watch'});
  for(const [x,z,f] of [[-25,-8,2],[-39,8,2],[25,-7,3],[39,8,2],[-18,38,2],[16,38,2]]) house(b,x,z,10,9,f);
  // A small salon courtyard recalls the dressed stone and amber windows of 07.
  for(const x of [-13,13]) {
    b.cyl(x,.7,-13,.8,.2,1.4,6,C.stone);
    b.cyl(x,1.45,-13,1.15,1.15,.12,8,C.gold);
    b.cyl(x,1.52,-13,1.03,1.03,.04,8,C.violet);
    b.lamp(x,1.82,-13,.7); b.wall(x,-13,2.2,2.2,0,1.6);
    bench(b,x,-15);
  }
  for(const z of [-26,-7,13]) { streetLamp(b,-7,z); streetLamp(b,7,z); }
  b.person('lady',12,-16,Math.PI,{action:'sit',variant:5});
  b.person('clerk',-12,-11,.7,{variant:2});
  b.person('gentleman',4,4,0,{variant:3,path:[[4,4],[4,-27],[-4,-27],[-4,4]]});
  b.person('guard',-10,17,0,{variant:0});
  b.mark('overlook','Satellite Promenade',0,-46.5,.18,{frame:2,pitch:.012,distance:4.65});
  b.note(-7,-41,'The satellite promenade','Gold-edged stone, crystal gardens, and a view of the Great Geyser.');
}

function docks(b) {
  foundation(b,50,1);
  b.prop('DockApproach',0,0,0);
  // The working quarter keeps its east-facing view beyond a broad cargo court.
  house(b,-28,-14,12,12,2,C.teal,C.dark);
  house(b,-27,8,11,9,1,0x64617b,C.dark);
  house(b,8,35,12,8,1,C.teal,C.blue);
  house(b,-17,35,10,8,2,C.stone,C.dark);
  b.box(-8,.1,-11,11,.2,35,C.wood);
  b.floor(-8,-11,11,35,.2);
  for(let z=-27;z<7;z+=1.2) b.box(-8,.215,z,11,.025,.06,0x362b48);
  for(const z of [-23,-15,-7,1]) {
    b.cyl(-13,.4,z,.25,.35,.8,6,C.dark);
    b.cyl(-13,.84,z,.48,.48,.12,6,C.gold);
  }
  // Crane: tall braced frame and suspended cargo, all outside pedestrian routes.
  for(const x of [-13,-5]) {
    b.box(x,6,-29,.75,12,.75,C.wood); b.wall(x,-29,.85,.85,0,12);
  }
  b.beam([-13,1,-29],[-5,11,-29],.2,C.gold,4);
  b.box(-6,12,-29,20,.8,1.1,C.wood);
  b.beam([-13,12,-29],[4,12,-29],.075,C.gold,4);
  b.beam([3,12,-29],[3,4,-29],.055,C.dark,4);
  b.box(3,3.2,-29,2,1.6,2,C.wood);
  b.wall(3,-29,2,2,2.4,1.6);
  b.beam([2,4,-30],[4,4,-28],.06,C.gold,4);
  // Moored utility airship, its faceted hull and furled sail visible at distance.
  const x=23,z=-21;
  const vessel=b.prop('DockVessel',x,0,z);
  if(!vessel){
    mesh(b,[[x-4,2,z-9],[x+4,2,z-9],[x+5,2,z+7],[x,2,z+12],[x-5,2,z+7],
      [x, -2,z-7],[x,-2,z+7]],[[0,1,5],[1,6,5],[1,2,6],[2,3,6],[3,4,6],[4,5,6],[4,0,5]],C.wood);
    b.box(x,1.85,z,8,.3,19,0x8d7080);
  }
  b.floor(x,z,8,19,2);
  b.wall(x,z,8,17,-2,3.9);
  b.wall(x,z-5,3.8,4.8,2,5);
  for(const side of [-1,1]) {
    railing(b,x+side*3.8,z-8,x+side*3.8,z+7,2);
    b.beam([x+side*3.8,2.6,z-8],[x+side*4.4,3,z+7],.1,C.gold,6);
  }
  if(!vessel){
    b.box(x,4.5,z-5,3.8,5,4.8,C.teal);
    window(b,x,5,z-2.55,2,2);
    b.box(x,7.2,z-5,4.8,.4,5.8,C.dark);
    b.cyl(x,9,z+1,.12,.25,14,8,C.wood);
    b.beam([x-6,13,z+1],[x+6,13,z+1],.17,C.gold,6);
    b.box(x,12.6,z+1,11,.7,.8,0xc0adbc);
    for(const side of [-1,1]) b.beam([x,15,z+1],[x+side*3.7,2,z+7],.035,C.gold,4);
  }
  steps(b,14,-8,3,2,8,-1);
  b.box(17.5,1.9,-12.2,7,.2,2.2,C.wood); b.floor(17.5,-12.2,7,2.2,2);
  // The near rail gap is the boarding gangplank into this stationary vessel.
  for(let i=0;i<9;i++) {
    const cx=-19+(i%3)*3,cz=-1+Math.floor(i/3)*3.1,h=1.1+(i%3)*.35;
    b.box(cx,h/2,cz,2,h,2,C.wood); b.wall(cx,cz,2,2,0,h); b.floor(cx,cz,2,2,h);
    b.box(cx,h+.02,cz,2.05,.08,.14,C.gold);
  }
  streetLamp(b,6,13); streetLamp(b,32,5);
  b.person('dockhand',-7,-3,1,{variant:1,action:'carry',path:[[-7,-3],[-7,12],[5,12],[5,2]]});
  b.person('artisan',-18,-18,-1,{variant:3,line:'A lift bladder is easy. Getting the trim right takes a lifetime.'});
  b.person('worker',-9,-25,0,{variant:2});
  b.person('porter',-21,8,1,{variant:0,action:'carry'});
  b.person('dockhand',23,-18,0,{y:2,variant:4,action:'watch'});
  b.person('clerk',9,17,0,{variant:0});
  b.person('dockhand',35,-2,-Math.PI/2,{variant:5,action:'watch'});
  b.mark('docks','Satellite Shipyard',37,-4,.69,{pitch:-.06});
  b.note(12,-10,'The satellite shipyard','Rigging, repair berths, and cargo for the city. This vessel is being refitted.');
}

function observatory(b) {
  foundation(b,50,2);
  b.prop('ObservatoryApproach',0,0,0);
  house(b,26,6,11,10,2,C.blue,C.violet,true);
  house(b,-14,36,11,8,2,C.blue,C.dark,true);
  house(b,13,36,9,8,1,C.stone,C.violet,true);
  // Octagonal dome with a brass telescope; western sightline remains open.
  b.wall(18,-21,18,18,0,9.2);
  if(!b.prop('ObservatoryDrum',18,0,-21)){
    b.cyl(18,4.6,-21,10,11,9.2,8,C.blue);
    b.cyl(18,9.2,-21,11,11,.5,8,C.gold);
    b.cyl(18,10.6,-21,8.5,11,2.3,8,C.violet);
    b.cyl(18,12.8,-21,4.3,8.5,2.2,8,C.light);
    b.cyl(18,14.4,-21,.6,4.3,1.1,8,C.violet);
    b.cyl(18,15.6,-21,0,.7,1.8,8,C.gold);
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4;
      b.beam([18+10.7*Math.cos(a),9.5,-21+10.7*Math.sin(a)],
        [18+4.2*Math.cos(a),14,-21+4.2*Math.sin(a)],.08,C.gold,5);
    }
    for(const x of [12,18,24]) window(b,x,5.7,-11.94,1.6,3);
    b.box(18,1.5,-11.86,2.7,3,.14,C.dark);
    b.beam([13,12,-21],[6,16,-24],.85,C.dark,8);
    b.beam([6,16,-24],[5.3,16.4,-24.3],1,C.gold,8);
  }
  b.glow(5.2,16.4,-24.35,.72,0x75d5ef);
  // The accessible instrument terrace rises by shallow, aligned steps.
  b.box(-15,.9,-18,19,1.8,18,C.stone); b.floor(-15,-18,19,18,1.8);
  b.wall(-15,-18,19,18,0,1.55);
  steps(b,-15,-5.7,4,1.8,7,-1);
  railing(b,-24.4,-26.7,-5.6,-26.7,1.8);
  railing(b,-24.4,-26.7,-24.4,-9.4,1.8);
  railing(b,-5.6,-26.7,-5.6,-9.4,1.8);
  b.cyl(-15,2.1,-18,1.4,1.7,.6,8,C.dark);
  b.cyl(-15,3.4,-18,.32,.5,2,8,C.gold);
  gem(b,-15,4.8,-18,.65,2.1,0x98c9e5);
  // Three concentric, differently oriented brass astrolabe rings.
  for(let i=0;i<3;i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4+i*.25,.055,4,32),b.mat(C.gold));
    ring.position.set(-15,4.7,-18); ring.rotation.set(i*.65,.35+i*.8,.3); b.group.add(ring);
  }
  b.note(-15,-11,'The arcane observatory','Scholars track the Barrier and measure the current of the Great Geyser.',1.8);
  for(const [x,z] of [[-31,-33],[-6,-33],[33,-31],[32,-3]]) {
    b.cyl(x,3.3,z,.35,.8,6.6,5,C.blue);
    b.cyl(x,6.65,z,.7,.7,.2,5,C.gold);
    gem(b,x,7.3,z,.65,1.4,0x9bcef0);
    b.wall(x,z,1.1,1.1,0,7);
  }
  for(const z of [-5,12]) {streetLamp(b,-8,z);planter(b,8,z);}
  bench(b,-31,-3); bench(b,-31,5);
  b.person('mage',-17,-20,-Math.PI/2,{y:1.8,variant:0,action:'watch',line:'The Barrier is not still. Watch its light against the stars.'});
  b.person('apprentice',-12,-16,.6,{y:1.8,variant:1});
  b.person('clerk',15,-8,0,{variant:3});
  b.person('mage',4,3,0,{variant:4,path:[[4,3],[-3,3],[-3,-7],[4,-7]]});
  b.person('apprentice',-30,4,Math.PI,{variant:2,action:'sit'});
  b.person('guard',9,18,0,{variant:3});
  b.mark('observatory','Satellite Observatory',-37,-5,-1.29,{pitch:-.06});
}

export function buildIsland(b, index) {
  if (index === 0) promenade(b);
  else if (index === 1) docks(b);
  else if (index === 2) observatory(b);
  else throw new RangeError(`Unknown satellite island ${index}`);
}
