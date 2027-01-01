import * as THREE from 'three';

// Outside-only architectural portrait. The occupied interior districts supply
// their own geometry when the player is inside the city.
export function buildHull(b) {
  const mantle=b.prop('CapitalMantle',0,0,0);
  const stone = { p: [], c: [] }, light = { p: [], c: [] };
  const colors = new Map();
  const palette = [0x48308b, 0x6440a2, 0x7543b5, 0x9158c5, 0x342568, 0x54388f];
  const roofs = [0x9567c5, 0xb47cda, 0x6554a7, 0x8252bd, 0xc98ce0];
  const amber = [0xffc777, 0xffdc94, 0xffb263, 0xffe6af];
  let state = 1599534;
  const random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
  function tri(batch, a, c, d, color) {
    let rgb = colors.get(color);
    if (!rgb) { const v = new THREE.Color(color); rgb = [v.r, v.g, v.b]; colors.set(color, rgb); }
    batch.p.push(...a, ...c, ...d);
    // Broad underside faces retain painted violet fill when viewed against the
    // sky. Bake restrained facet shading so the runtime's batching preserves it.
    if(batch===stone) {
      const u=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      const length=Math.hypot(...n)||1, shade=.76+.24*Math.max(0,(-n[0]*.45+n[1]*.7+n[2]*.55)/length);
      const lit=[rgb[0]*shade*1.04,rgb[1]*shade,rgb[2]*shade];
      batch.c.push(...lit,...lit,...lit);
    } else batch.c.push(...rgb, ...rgb, ...rgb);
  }
  function quad(batch, a, c, d, e, color) {
    tri(batch, a, c, d, color); tri(batch, a, d, e, color);
  }
  function gradientTriangle(a,c,d,ca,cc,cd) {
    light.p.push(...a,...c,...d);
    for(const color of [ca,cc,cd]) { const v=new THREE.Color(color); light.c.push(v.r,v.g,v.b); }
  }
  function box(x, y, z, w, h, d, color, yaw = 0, batch = stone) {
    const co = Math.cos(yaw), si = Math.sin(yaw);
    const v = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]
      .map(([a,c,e]) => [x + a*w*.5*co + e*d*.5*si, y + c*h*.5, z - a*w*.5*si + e*d*.5*co]);
    for (const f of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2]])
      quad(batch, ...f.map(i => v[i]), color);
  }
  function roof(x, y, z, w, d, h, color, yaw = 0) {
    const co = Math.cos(yaw), si = Math.sin(yaw);
    const corners = [[-w/2,-d/2],[-w/2,d/2],[w/2,d/2],[w/2,-d/2]]
      .map(([a,c]) => [x+a*co+c*si,y,z-a*si+c*co]);
    for (let i=0;i<4;i++) tri(stone,corners[i],corners[(i+1)%4],[x,y+h,z],color);
  }
  const polar = (r,y,a) => [Math.cos(a)*r,y,Math.sin(a)*r];
  function ribbon(radius, y, width, thickness, color, count = 96) {
    for (let i=0;i<count;i++) {
      const a=i/count*Math.PI*2, c=(i+1)/count*Math.PI*2;
      quad(stone,polar(radius,y,a),polar(radius-width,y,a),polar(radius-width,y,c),polar(radius,y,c),color);
      quad(stone,polar(radius,y,a),polar(radius,y,c),polar(radius,y-thickness,c),polar(radius,y-thickness,a),color);
    }
  }
  function windows(x,y,z,w,d,yaw, count=2, height=1.15) {
    const co=Math.cos(yaw), si=Math.sin(yaw);
    const at=(a,c,e)=>[x+a*co+e*si,y+c,z-a*si+e*co];
    for (let side=0;side<4;side++) for(let k=0;k<count;k++) {
      const span=side<2?w:d, u=(k+.5)/count*span-span/2, half=Math.min(.46,span/count*.23);
      const v=side<2 ? [[u-half,0,(side===0?1:-1)*(d/2+.025)],[u+half,0,(side===0?1:-1)*(d/2+.025)],
        [u+half,height,(side===0?1:-1)*(d/2+.025)],[u-half,height,(side===0?1:-1)*(d/2+.025)]] :
        [[(side===2?1:-1)*(w/2+.025),0,u-half],[(side===2?1:-1)*(w/2+.025),0,u+half],
          [(side===2?1:-1)*(w/2+.025),height,u+half],[(side===2?1:-1)*(w/2+.025),height,u-half]];
      quad(light,...v.map(p=>at(...p)),amber[(k+side+Math.floor(x+z+10000))%amber.length]);
    }
  }

  // The deep shell has broad, interlocking facets, with occupied ledges breaking
  // every upper tier. The narrow end remains open for the separately built Geyser.
  const rings = [[0,210],[-8,203],[-10,201],[-29,184],[-32,177],[-44,157],[-65,117],[-88,66],[-113,25],[-130,8],[-137,2.4]];
  const segments=48, portalAngle=Math.atan2(78,174);
  const portalSector=a=>Math.min(Math.abs(a-portalAngle),Math.abs(a-(Math.PI-portalAngle)))<.075;
  const shellRadius=(r,a,j)=>r+(j>3?Math.sin(a*3+.4)*r*.045+Math.cos(a*9)*r*.027:0);
  const surface=(j,a)=>polar(shellRadius(rings[j][1],a,j),rings[j][0],a);
  function cliffRadius(y,a) {
    for(let j=0;j<rings.length-1;j++) if(y<=rings[j][0] && y>=rings[j+1][0]) {
      const t=(rings[j][0]-y)/(rings[j][0]-rings[j+1][0]);
      return shellRadius(rings[j][1],a,j)*(1-t)+shellRadius(rings[j+1][1],a,j+1)*t;
    }
    return 2.4;
  }
  for(let j=0;j<rings.length-1;j++) for(let i=0;i<segments;i++) {
    const a=i/segments*Math.PI*2,c=(i+1)/segments*Math.PI*2;
    if(j>=2 && j<=3 && portalSector((a+c)/2)) continue;
    const upper=surface(j,a), next=surface(j,c), lower=surface(j+1,a), lowNext=surface(j+1,c);
    const shade=(i*7+j*3)%palette.length;
    const col=[0x332454,0x422965,0x513275,0x392659,0x5c387e,0x3c285f][shade];
    tri(stone,upper,next,(i+j)%2?lower:lowNext,col);
    tri(stone,(i+j)%2?next:upper,lowNext,lower,[0x402c65,0x4d3070,0x67408d,0x503472,0x77509a,0x392957][shade]);
  }
  // Large interlocking crystal wedges carry the silhouette. Their dark side
  // faces leave irregular negative spaces, with cave galleries nested between.
  if(!mantle)for(let layer=0;layer<3;layer++) {
    const count=[10,8,5][layer];
    for(let i=0;i<count;i++) {
      const a=i*Math.PI*2/count+layer*.29+Math.sin(i*2.9)*.055;
      if(layer===0 && Math.min(Math.abs(a-portalAngle),Math.abs(a-(Math.PI-portalAngle)))<.24) continue;
      const y=[-14,-46,-79][layer]+Math.sin(i*1.7+layer)*3;
      const r=cliffRadius(y,a)+[14,12,8][layer];
      const spread=[.11,.14,.18][layer]*(.84+(i%3)*.14);
      const tipY=Math.max(-135,y-[62,58,50][layer]-(i%4)*2);
      const tipAngle=a,tipR=cliffRadius(tipY,tipAngle)+3;
      const l=polar(r,y,a-spread),rgt=polar(r-8,y+5,a+spread);
      const shoulder=polar(r+3,y-9,a-.015),tip=polar(tipR,tipY,tipAngle);
      const root=polar(r-24,y-6,a);
      tri(stone,l,shoulder,tip,[0x8652bb,0xa06ad2,0x7650ae,0xb77add][i%4]);
      tri(stone,shoulder,rgt,tip,[0x4a2a75,0x3a225e,0x593680][i%3]);
      tri(stone,l,rgt,shoulder,[0xa777d1,0x8a5cbc,0xc58ce6][i%3]);
      tri(stone,rgt,root,tip,0x271b43);
      tri(stone,root,l,tip,0x382054);
    }
  }
  // Three structural keel edges converge at the collector. Slim pink faces
  // suggest reflected light, rather than adding scene lights or animation.
  for(let i=0;i<3;i++) {
    const a=Math.PI/2+i*Math.PI*2/3;
    for(let j=4;j<rings.length-1;j++) {
      const [y,r]=rings[j], [ny,nr]=rings[j+1];
      const left=polar(r+4,y,a-.065), right=polar(r+4,y,a+.065);
      const nose=polar(r+10,y-2,a), end=polar(nr+2,ny,a);
      tri(stone,left,nose,end,0x9555cf); tri(stone,nose,right,end,0x463080);
    }
  }

  // Deep, vaulted cave galleries: warm rear walls, darker upper vaults,
  // projected jambs and lit shop openings beneath a continuous stone canopy.
  function arcade(a,y,r,width,h,index,station=false,facing=a) {
    const cx=Math.cos(a)*r,cz=Math.sin(a)*r,nx=Math.cos(facing),nz=Math.sin(facing),tx=-nz,tz=nx;
    const pt=(u,v,depth=0)=>[cx+nx*depth+tx*u,y+v,cz+nz*depth+tz*u];
    const shape=[[-width*.43,0],[width*.43,0],[width*.43,h*.56],[width*.29,h*.87],[0,h],[-width*.29,h*.87],[-width*.43,h*.56]];
    const rear=p=>pt(p[0],p[1],-.6);
    const warm=p=>p[1]<h*.2?(station?0xf9bd6c:0xe4a45a):p[1]<h*.6?(station?0xb8724d:0x9d5a48):0x35203e;
    for(let k=1;k<shape.length-1;k++) gradientTriangle(rear(shape[0]),rear(shape[k]),rear(shape[k+1]),warm(shape[0]),warm(shape[k]),warm(shape[k+1]));
    for(let k=0;k<shape.length;k++) {
      const n=(k+1)%shape.length, p=shape[k],q=shape[n];
      quad(stone,pt(...p,-.5),pt(...q,-.5),pt(...q,2.5),pt(...p,2.5),k<2?0x7a4e91:0x392448);
      const outer=v=>[v[0]*1.18,v[1]+(v[1]>.1?.95:-.4)];
      quad(stone,pt(...p,2.55),pt(...q,2.55),pt(...outer(q),2.55),pt(...outer(p),2.55),k%3===0?0x9664bd:0x613888);
    }
    for(let w=0;w<3;w++) {
      const x=(w-1)*width*.23, half=width*(station?.095:.083), top=station?5+(w%2)*1.3:2.2+(w%2)*1.1+(index%3)*.3;
      const p=[pt(x-half,.2,-.48),pt(x+half,.2,-.48),pt(x+half,top,-.48),pt(x-half,top,-.48)];
      gradientTriangle(p[0],p[1],p[2],0xffe6aa,0xffdb8a,0xe89c4c);
      gradientTriangle(p[0],p[2],p[3],0xffe6aa,0xe89c4c,0xffbe66);
    }
    box(cx+nx,y-.55,cz+nz,width+.5,1.1,7.2,0x68428e,Math.PI/2-facing);
    box(cx+nx*3.3,y+.06,cz+nz*3.3,width+.5,.12,.17,0xc29470,Math.PI/2-facing);
    box(cx+nx*1.8,y+h+1.1,cz+nz*1.8,width+.6,1.25,8,0x59347c,Math.PI/2-facing);
    if(index%9===0) {
      tri(stone,pt(-width*.6,-1,3),pt(width*.6,-1,3),pt(0,-13,-8),0xa475d7);
      tri(stone,pt(width*.6,-1,3),pt(width*.6,-1,-6),pt(0,-13,-8),0x72549d);
    }
  }
  if(!mantle)for(let level=0;level<5;level++) for(let cluster=0;cluster<8;cluster++) {
    const center=cluster*Math.PI/4+level*.19+.05*Math.sin(cluster*2.1);
    const baseY=[-24,-44,-64,-84,-104][level]+Math.sin(cluster*2.4+level)*3;
    const count=(level<2?5:level<4?4:2)+cluster%3,width=8.5-level*.52+(cluster%3)*1.3,h=9-level*.8+(cluster%3)*.6;
    const r=cliffRadius(baseY+h+1,center)+12;
    for(let i=0;i<count;i++) {
      const a=center+(i-(count-1)*.5)*width/r*1.06;
      if(level===0 && portalSector(a)) continue;
      arcade(a,baseY+i*.22,r,width,h,i+cluster);
    }
  }
  // The actual rail camera is below the outer lip. Bring the station galleries
  // onto that lip so their tall illuminated bays remain visible above the bore.
  let stationHouses=0;
  function riserWindow(pt,w,h,pointed,color) {
    if(pointed) {
      const shape=[[-w/2,0],[w/2,0],[w/2,h*.72],[0,h],[-w/2,h*.72]];
      for(let k=1;k<shape.length-1;k++) tri(light,pt(...shape[0]),pt(...shape[k]),pt(...shape[k+1]),color);
    } else quad(light,pt(-w/2,0),pt(w/2,0),pt(w/2,h),pt(-w/2,h),color);
  }
  const stationRadius=(a,tier)=>250+47*Math.pow(Math.sin(Math.max(0,Math.min(1,(a+.48)/1.872))*Math.PI),2)-tier*8;
  for(let tier=0;tier<2;tier++) for(let i=0;i<25;i++) {
    const a=-.48+i*.078,sweep=Math.sin(i/24*Math.PI);
    const r=250+47*sweep*sweep-tier*8,y=-12+tier*11,h=8.5;
    const slope=47*Math.PI/1.872*Math.sin(i/12*Math.PI),facing=a-Math.atan2(slope,r);
    arcade(a,y,r,Math.hypot(r,slope)*.078-.6,h,i+1,true,facing);
    const p=(radius,y,angle)=>polar(radius,y,angle);
    const q=(offset,y,angle)=>polar(stationRadius(angle,tier)+offset,y,angle);
    const lo=a-.039,hi=a+.039,roofY=y+h+1.7,foot=tier===0?-18:-1.8;
    // Roofs, continuous rear masonry and closed end walls turn the arcade
    // frames into one attached station building rather than floating rings.
    quad(stone,q(4,roofY,lo),q(4,roofY,hi),p(226,roofY+1.4,hi),p(226,roofY+1.4,lo),0x654183);
    quad(stone,p(226,-15,lo),p(226,-15,hi),p(226,roofY+1.4,hi),p(226,roofY+1.4,lo),0x3b254f);
    quad(stone,q(4,y-1.1,lo),q(4,y-1.1,hi),q(4,foot,hi),q(4,foot,lo),0x6a438e);
    if(tier===1) quad(stone,q(4,foot,lo),q(4,foot,hi),p(226,foot,hi),p(226,foot,lo),0x4b2c68);
    if(tier===0) {
      const step=(angle,v)=>p(226+(stationRadius(angle,0)-226)*.52,v,angle);
      quad(stone,q(4,-18,lo),q(4,-18,hi),step(hi,-18),step(lo,-18),i%4===0?0x9166b8:0x745099);
      quad(stone,step(lo,-18),step(hi,-18),step(hi,-12),step(lo,-12),0x41294f);
      quad(stone,step(lo,-12),step(hi,-12),p(226,-10,hi),p(226,-10,lo),0x654183);
      quad(stone,q(4,-1.8,lo),q(4,-1.8,hi),q(-10,-1.1,hi),q(-10,-1.1,lo),0x8055a5);
      const sr=226+(r-226)*.52+.08;
      for(const da of [-.018,0,.018]) {
        const ca=a+da;
        quad(light,p(sr,-16.8,ca-.003),p(sr,-16.8,ca+.003),p(sr,-13.7,ca+.003),p(sr,-13.7,ca-.003),0xf0b66e);
      }
      // Short broad supports replace the thin needles, still away from rails.
      if(i%3===0 && a>.35 && a<1.2) {
        const l=p(r+4,-17.8,a-.055),rr=p(r+4,-17.8,a+.055);
        const ridge=p(r+7,-21,a),tip=p(r-18,-31-(i%4)*2,a+.012);
        tri(stone,l,ridge,tip,0x9362c8);tri(stone,ridge,rr,tip,0x4c2b73);
        tri(stone,l,rr,ridge,0xac77d7);
      }
    }
    if(i===0 || i===24) {
      const end=i===0?lo:hi;
      quad(stone,q(4,foot,end),p(226,foot,end),p(226,roofY+1.4,end),q(4,roofY,end),0x5d3882);
    }
    if(tier===1) for(let terrace=0;terrace<3;terrace++) {
      const edge=(angle,k)=>156+(stationRadius(angle,1)-8-156)*(1-k/3);
      const base=30+terrace*18,bottom=terrace===0?9:30+(terrace-1)*18;
      quad(stone,p(edge(lo,terrace),base,lo),p(edge(hi,terrace),base,hi),
        p(edge(hi,terrace+1),base,hi),p(edge(lo,terrace+1),base,lo),0x745394);
      quad(stone,p(edge(lo,terrace),base,lo),p(edge(hi,terrace),base,hi),
        p(edge(hi,terrace),bottom-.1,hi),p(edge(lo,terrace),bottom-.1,lo),0x52346f);
      if(terrace===2)
        quad(stone,p(156,66,lo),p(156,66,hi),p(156,28,hi),p(156,28,lo),0x52346f);
      // Exterior risers are occupied facades, with a different scale and
      // rhythm from the houses above. Place them outside the curved masonry.
      if(a>0) {
        const face=(angle,v)=>p(edge(angle,terrace)+1,v,angle);
        for(const offset of [-.018,.018]) {
          const ca=a+offset,rr=edge(ca,terrace)+1;
          riserWindow((u,v)=>face(ca+u/rr,bottom+3+v),1.6+(i%3)*.35,3.2+(terrace%2)*.8,false,amber[(i+terrace)%4]);
        }
        const rr=edge(a,terrace)+1;
        riserWindow((u,v)=>face(a+u/rr,base-7+v),2.6+(i%2)*.7,4.7,true,0xefb46c);
        quad(stone,face(a-.033,bottom+.2),face(a-.030,bottom+.2),face(a-.030,base-.5),face(a-.033,base-.5),0x825c9b);
        if(i%2===0) quad(stone,face(lo,base-.8),face(hi,base-.8),face(hi,base-.45),face(lo,base-.45),0xb18a80);
        if(terrace===2) {
          const front=(u,v)=>p(157,v,a+u/157);
          for(const row of [36,53]) riserWindow((u,v)=>front(u,row+v),2.2+(i%2)*.5,4.6,false,amber[i%4]);
          quad(stone,p(157,29,a-.032),p(157,29,a-.028),p(157,65,a-.028),p(157,65,a-.032),0x79578f);
        }
      }
      if(i===0 || i===24) {
        const end=i===0?lo:hi,sign=i===0?-1:1,outer=edge(end,terrace),inner=edge(end,terrace+1),mid=(outer+inner)*.5;
        const cap=(u,v,offset=.25)=>{const point=p(mid+u,v,end);point[0]-=Math.sin(end)*sign*offset;point[2]+=Math.cos(end)*sign*offset;return point;};
        const half=(outer-inner)*.5;
        quad(stone,cap(-half,bottom,0),cap(half,bottom,0),cap(half,base,0),cap(-half,base,0),0x604176);
        for(const offset of [-half*.5,half*.5]) riserWindow((u,v)=>cap(offset+u,bottom+3+v),2.5,4,false,0xffcb82);
        riserWindow((u,v)=>cap(u,base-7+v),3.6,4.8,true,0xf1b367);
        quad(stone,cap(-.3,bottom+.1),cap(.3,bottom+.1),cap(.3,base-.4),cap(-.3,base-.4),0x8c639f);
        quad(stone,cap(-half,base-.8),cap(half,base-.8),cap(half,base-.45),cap(-half,base-.45),0xb18a80);
      }
      if(i>1 && i<23) for(let lane=0;lane<(i%3===0?1:2);lane++) {
        const f=lane===0?.3:.72,rr=edge(a,terrace)*(1-f)+edge(a,terrace+1)*f;
        const ca=a+(lane===0?-.009:.009),x=Math.cos(ca)*rr,z=Math.sin(ca)*rr;
        const tower=(i+terrace*3+lane)%6===0;
        const houseH=tower?8.5+terrace*1.1+(i%2)*1.5:3.1+(i%3)*.65+terrace*.8;
        const w=tower?6.2:7.2,d=tower?6.7:8.2;
        box(x,base+houseH/2,z,w,houseH,d,palette[(i+terrace+lane)%6],Math.PI/2-ca);
        windows(x,base+(tower?houseH*.27:.9),z,w,d,Math.PI/2-ca,2,tower?3.4:1.3);
        roof(x,base+houseH,z,w+.6,d+.6,tower?4.4:1.8,roofs[(i+terrace+lane)%5],Math.PI/2-ca);
        stationHouses++;
      }
    }
  }
  // Suspended bays face the actual incoming sightline, beneath the broad lip.
  // Their z coordinates stay beyond110, outside the approaching train sweep.
  for(let i=0;i<9;i++) {
    const a=.42+i*.073,r=stationRadius(a,0)+1,cx=Math.cos(a)*r,cz=Math.sin(a)*r;
    const facing=Math.atan2(-45-cz,380-cx),width=14.6,y=-27.5,h=8.7;
    arcade(a,y,r,width,h,i+1,true,facing);
    const nx=Math.cos(facing),nz=Math.sin(facing),tx=-nz,tz=nx;
    const f=(u,v,d)=>[cx+tx*u+nx*d,v,cz+tz*u+nz*d];
    quad(stone,f(-width*.55,-17.2,3),f(width*.55,-17.2,3),
      polar(r-13,-17.8,a+.035),polar(r-13,-17.8,a-.035),0x654382);
    if(i%2===0) {
      const l=f(-width*.62,y-.7,2.3),rr=f(width*.62,y-.7,2.3),ridge=f(0,y-3,4);
      const tip=polar(r-9,-40-(i%3)*2,a+.015);
      tri(stone,l,ridge,tip,0x9664c7);tri(stone,ridge,rr,tip,0x58317e);tri(stone,l,rr,ridge,0xb17bd8);
    }
  }
  // Cyan fissures converge on the Geyser junction, following the surface
  // outward in short angular segments rather than floating over the skyline.
  function vein(a,c,width,color) {
    const axis=new THREE.Vector3().subVectors(new THREE.Vector3(...c),new THREE.Vector3(...a)).normalize();
    const side=new THREE.Vector3(axis.z,0,-axis.x).normalize().multiplyScalar(width);
    quad(light,a.map((v,k)=>v+side.getComponent(k)),a.map((v,k)=>v-side.getComponent(k)),
      c.map((v,k)=>v-side.getComponent(k)),c.map((v,k)=>v+side.getComponent(k)),color);
  }
  for(let i=0;i<6;i++) {
    const a=i*Math.PI/3+.9;
    let prev=polar(3.2,-137,a);
    for(let j=0;j<6;j++) {
      const y=-127+j*18, angle=a+Math.sin(j*3+i)*.09;
      const next=polar(cliffRadius(y,angle)+[7,10,16,24,30,32][j],y,angle);
      vein(prev,next,j<2?2.5:1.55,j<2?0xe0fdff:0x8eeeff);
      if(j>=3) {
        const branchAngle=angle+(j%2?.24:-.2), by=y+14;
        const branch=polar(cliffRadius(by,branchAngle)+24,by,branchAngle);
        vein(next,branch,.98,0xb5f7ff);
        const forkAngle=branchAngle+.13,fy=by+8;
        vein(branch,polar(cliffRadius(fy,forkAngle)+18,fy,forkAngle),.49,0x8eeeff);
      }
      prev=next;
    }
  }
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6,c=(i+1)*Math.PI/6;
    tri(light,polar(13,-133,a),polar(13,-133,c),[0,-137,0],i%2?0x8ceeff:0xd9fcff);
  }

  // Open barrel mouths along X. No black cap crosses the rail or tunnel.
  const inner=[[-9,-27],[9,-27],[9,-18]],outer=[[-12,-30],[12,-30],[12,-18]];
  for(let i=1;i<=12;i++) {
    const t=i*Math.PI/12;
    inner.push([Math.cos(t)*9,-18+Math.sin(t)*9]);
    outer.push([Math.cos(t)*12,-18+Math.sin(t)*12]);
  }
  for(const sign of [-1,1]) for(let i=0;i<inner.length;i++) {
    const n=(i+1)%inner.length;
    const at=(x,p)=>[sign*x,p[1],78+p[0]];
    quad(stone,at(174,outer[i]),at(174,outer[n]),at(174,inner[n]),at(174,inner[i]),0xbf8959);
    quad(light,at(174.05,inner[i]),at(174.05,inner[n]),at(174.05,[inner[n][0]*1.085,inner[n][1]+.45]),at(174.05,[inner[i][0]*1.085,inner[i][1]+.45]),0xffd69a);
    quad(stone,at(158,inner[i]),at(174,inner[i]),at(174,inner[n]),at(158,inner[n]),0x59344b);
    quad(stone,at(174,outer[i]),at(201,outer[i]),at(201,outer[n]),at(174,outer[n]),0x8256b1);
    quad(stone,at(174,inner[i]),at(201,inner[i]),at(201,inner[n]),at(174,inner[n]),i>2?0xa06c59:0x604259);
    quad(stone,at(201.05,outer[i]),at(201.05,outer[n]),at(201.05,inner[n]),at(201.05,inner[i]),0xb28ac7);
    const inset=p=>[p[0]*1.045,p[1]+(p[1]>-26?.36:-.18)];
    quad(light,at(201.08,inset(inner[i])),at(201.08,inset(inner[n])),at(201.08,inner[n]),at(201.08,inner[i]),0xffcc79);
    for(const depth of [180,191])
      quad(light,at(depth,inset(inner[i])),at(depth,inset(inner[n])),at(depth,inner[n]),at(depth,inner[i]),0xdca15c);
  }

  // The inhabited shoulder flares outward and steps down. This puts a wide,
  // fine roofline in front of the heavy cliff without raising the crown spires.
  for(let i=0;i<96;i++) {
    const a=i/96*Math.PI*2,c=(i+1)/96*Math.PI*2;
    const edge=t=>polar(258+Math.sin(t*12)*2,-13,t);
    quad(stone,polar(210,0,a),polar(210,0,c),edge(c),edge(a),0x9162b8);
    const nearMouth=Math.min(Math.abs((a+c)*.5-portalAngle),Math.abs((a+c)*.5-(Math.PI-portalAngle)))<.17;
    if(!nearMouth)
      quad(stone,edge(a),edge(c),polar(203,-25,c),polar(203,-25,a),i%7===0?0x8b56b4:0x4b2c69);
  }
  let shoulderHouses=0;
  for(let ring=0;ring<3;ring++) {
    const radius=220+ring*15, y=-2.7-ring*4;
    const count=Math.floor(radius*Math.PI*2/7.3);
    for(let i=0;i<count;i++) {
      const a=(i+.5+ring*.4)/count*Math.PI*2, x=Math.cos(a)*radius,z=Math.sin(a)*radius;
      const h=3.0+(i%4)*.65,yaw=Math.PI/2-a;
      box(x,y+h/2,z,4.7,h,4.2,palette[(i+ring)%6],yaw);
      windows(x,y+.9,z,4.7,4.2,yaw,2,1.05);
      roof(x,y+h,z,5.3,4.8,1.3,roofs[i%5],yaw);
      shoulderHouses++;
    }
  }

  // Broad terraced districts carry thousands of small houses. Architecture is
  // baked into two buffers; no per-house scene objects survive construction.
  const crownHeight=r=>71.5*(1-Math.pow(Math.max(0,r)/210,1.8));
  const terraceY=r=>crownHeight(210-Math.max(0,Math.floor((210-r)/18))*18);
  for(let tier=0;tier<12;tier++) {
    const radius=210-tier*18, y=crownHeight(radius);
    ribbon(radius,y,Math.min(18,radius),11.1,0x61488b);
    ribbon(radius,y+.1,.4,.14,0xa875a4);
  }
  let houses=0;
  for(let row=-27;row<=27;row++) for(let col=-27;col<=27;col++) {
    const x=col*7.45+(row%2)*3.725+(random()-.5)*1.2;
    const z=row*7.15+(random()-.5)*1.2, r=Math.hypot(x,z);
    if(r>204 || r<15) continue;
    const y=terraceY(r), w=4.2+random()*1.7, d=4.1+random()*1.5;
    const h=2.8+random()*3.5+(1-r/210)*1.5;
    const yaw=Math.floor(Math.atan2(x,z)/(Math.PI/6))*Math.PI/6;
    const c=palette[Math.floor(random()*palette.length)];
    box(x,y+h/2,z,w,h,d,c,yaw);
    windows(x,y+h*.38,z,w,d,yaw,2,Math.min(1.3,h*.3));
    roof(x,y+h,z,w+.6,d+.6,1.0+random()*1.6,roofs[Math.floor(random()*roofs.length)],yaw);
    if(random()<.24 && r<180) {
      const uh=2.4+random()*3.2;
      box(x,y+h+uh/2,z,w*.63,uh,d*.64,c,yaw);
      windows(x,y+h+.6,z,w*.63,d*.64,yaw,1,1.1);
      roof(x,y+h+uh,z,w*.76,d*.76,2+random()*2.5,roofs[(houses+2)%roofs.length],yaw);
    }
    houses++;
  }

  function spire(x,z,y,h,width,seed) {
    const sides=6, shoulder=h*.72;
    for(let i=0;i<sides;i++) {
      const a=i/sides*Math.PI*2, c=(i+1)/sides*Math.PI*2;
      const p=(r,v,t)=>[x+Math.cos(t)*r,y+v,z+Math.sin(t)*r];
      quad(stone,p(width,0,a),p(width,shoulder,a),p(width,shoulder,c),p(width,0,c),palette[(i+seed)%palette.length]);
      if(h>40 && i<3)
        gradientTriangle(p(width*1.12,shoulder,a),[x,y+h,z],p(width*1.12,shoulder,c),0x9c6eb2,0xffd498,0x9270b1);
      else tri(stone,p(width*1.12,shoulder,a),[x,y+h,z],p(width*1.12,shoulder,c),roofs[(i+seed)%roofs.length]);
      tri(light,p(width*.19,h-3,a),[x,y+h+.4,z],p(width*.19,h-3,c),0xffd397);
      const mid=(a+c)*.5, rr=width*Math.cos(Math.PI/sides)+.035;
      for(let floor=0;floor<Math.floor(shoulder/5);floor++) {
        const cy=y+3+floor*5, nx=Math.cos(mid), nz=Math.sin(mid), tx=-nz,tz=nx;
        const ww=width*.19;
        quad(light,[x+nx*rr-tx*ww,cy,z+nz*rr-tz*ww],[x+nx*rr+tx*ww,cy,z+nz*rr+tz*ww],
          [x+nx*rr+tx*ww,cy+2.3,z+nz*rr+tz*ww],[x+nx*rr-tx*ww,cy+2.3,z+nz*rr-tz*ww],amber[(seed+i)%4]);
      }
    }
    box(x,y+shoulder*.42,z,width*2.2,.45,width*2.2,0xb18aaf);
  }
  spire(0,0,71.5,86.1,6.4,2);
  spire(-13,-5,71.5,80,4.2,1);
  spire(14,-8,71.5,74,4.3,3);
  for(let i=0;i<35;i++) {
    const a=i*2.399963, r=19+Math.sqrt(i/34)*91, x=Math.cos(a)*r,z=Math.sin(a)*r;
    spire(x,z,terraceY(r),25+random()*19+(1-r/100)*12,2.1+random()*1.7,i);
  }

  // Small remote inhabited fragments sit behind the main city. The large
  // playable satellites and the foreground architecture belong to other areas.
  for(const [x,y,z,r] of [[-278,-60,-180,20],[290,-35,-240,17],[-190,-97,-355,10],[345,-92,-390,11]]) {
    const count=9;
    for(let i=0;i<count;i++) {
      const a=i/count*Math.PI*2,c=(i+1)/count*Math.PI*2;
      const p=t=>[x+Math.cos(t)*r,y,z+Math.sin(t)*r];
      tri(stone,p(a),p(c),[x+2,y-r*1.7,z],palette[i%6]);
      tri(stone,[x,y,z],p(c),p(a),0x74558f);
    }
    for(let i=0;i<13;i++) {
      const a=i*2.4, rr=Math.sqrt(i/13)*r*.76, hx=x+Math.cos(a)*rr,hz=z+Math.sin(a)*rr;
      const h=2.4+random()*3;
      box(hx,y+h/2,hz,3.5,h,3.5,palette[i%6]);
      windows(hx,y+1,hz,3.5,3.5,0,1,.9);
      roof(hx,y+h,hz,4,4,2,roofs[i%5]);
    }
    spire(x,z,y,13,r*.11,1);
  }

  let triangles=0;
  for(const [batch,material,name] of [
    [stone,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}),'City exterior stone'],
    [light,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}),'City occupied windows']
  ]) {
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(batch.p,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(batch.c,3));
    geometry.computeVertexNormals(); geometry.computeBoundingSphere();
    const mesh=new THREE.Mesh(geometry,material); mesh.name=name;
    b.group.add(mesh); triangles+=batch.p.length/9;
  }
  b.group.userData.hull={houses:houses+shoulderHouses+stationHouses,triangles,portalCenters:[[-174,-20,78],[174,-20,78]],outsideOnly:true};
}
