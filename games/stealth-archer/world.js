import * as THREE from 'three';
import { wheelPose } from './geometry.js';

// All scenery is generated locally. The solid surfaces follow the shared layout.
export function createWorldView({ scene, layout }) {
  const root = new THREE.Group();
  scene.add(root);
  const owned = new Set();
  const own = o => (owned.add(o), o);
  let seed = 3741863;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const pick = a => a[Math.floor(rand() * a.length)];
  const clamp = x => Math.max(0, Math.min(1, x));
  const hash = (x, y) => {
    let h = Math.imul(x + 97, 374761393) ^ Math.imul(y + 19, 668265263);
    h = Math.imul(h ^ h >>> 13, 1274126177);
    return ((h ^ h >>> 16) >>> 0) / 4294967296;
  };
  const noise = (x, y, period) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    let u = x - ix, v = y - iy;
    u = u*u*(3-2*u); v = v*v*(3-2*v);
    const wrap = n => ((n % period) + period) % period;
    const a = hash(wrap(ix), wrap(iy)), b = hash(wrap(ix+1), wrap(iy));
    const c = hash(wrap(ix), wrap(iy+1)), d = hash(wrap(ix+1), wrap(iy+1));
    return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;
  };
  function texture(kind) {
    const n = 256, data = new Uint8Array(n*n*4);
    for (let y=0;y<n;y++) for (let x=0;x<n;x++) {
      const u=x/n, v=y/n;
      const broad=noise(u*8,v*8,8), fine=noise(u*64,v*64,64);
      let value;
      if (kind === 'wood') {
        const bend = 0.032*noise(u*4,v*4,4)+0.008*noise(u*16,v*16,16);
        const grain = Math.sin((v+bend)*Math.PI*2*78);
        const split = Math.pow(Math.max(0,Math.sin((v+bend*.7)*Math.PI*2*31)),18);
        value = .71 + .14*broad + .07*fine + .035*grain - .14*split;
      } else if (kind === 'water') {
        const wave = Math.sin((v+.028*broad)*Math.PI*2*15);
        value = .60 + .13*broad + .12*wave + .05*fine;
      } else {
        const grit=hash(x,y);
        value=.53+.22*broad+.14*fine+.10*grit;
        if (grit < .025) value-=.2;
      }
      const i=(y*n+x)*4, q=Math.round(clamp(value)*255);
      data[i]=data[i+1]=data[i+2]=q; data[i+3]=255;
    }
    const t=own(new THREE.DataTexture(data,n,n,THREE.RGBAFormat));
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.colorSpace=THREE.SRGBColorSpace;
    t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter;
    t.generateMipmaps=true; t.needsUpdate=true;
    return t;
  }
  const stoneTex=texture('stone'), woodTex=texture('wood'), waterTex=texture('water');
  // Project instanced box surfaces in metres, so grain remains consistent on long beams.
  function surface(color, map, scale, vertical=false, roughness=.88, metalness=0) {
    const m=own(new THREE.MeshStandardMaterial({color,map,roughness,metalness}));
    if (map) {
      m.onBeforeCompile = shader => {
        shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>',
          `#include <uv_vertex>
          #ifdef USE_MAP
            vec3 wp = position;
            #ifdef USE_INSTANCING
              wp = (instanceMatrix * vec4(position, 1.0)).xyz;
            #else
              wp = (modelMatrix * vec4(position, 1.0)).xyz;
            #endif
            vec3 an = abs(normal);
            vec2 puv;
            if (an.y > 0.7) puv = wp.xz;
            else if (an.x > 0.7) puv = wp.zy;
            else puv = wp.xy;
            ${vertical ? 'puv = puv.yx;' : ''}
            vMapUv = puv * ${scale.toFixed(3)};
          #endif`);
      };
      m.customProgramCacheKey=()=>`projection-${scale}-${vertical}`;
    }
    return m;
  }
  const mats = {
    stone:surface(0x89949a,stoneTex,1.1),
    darkStone:surface(0x555f65,stoneTex,1.1),
    wet:surface(0x3e555a,stoneTex,1.3),
    wood:surface(0x775241,woodTex,.7),
    tar:surface(0x49382f,woodTex,.8),
    upright:surface(0x49382f,woodTex,.8,true),
    pale:surface(0x9e7755,woodTex,.8),
    nose:surface(0x897961,woodTex,.8),
    iron:surface(0x363b3e,stoneTex,2,false,.53,.72),
    brass:surface(0xa77b41,stoneTex,2,false,.43,.7),
    moss:surface(0x54644a,stoneTex,2),
    dark:surface(0x302a25,woodTex,.8)
  };
  // Cool reflected light under the canopy makes the landing lip visible from below.
  const roofBack=surface(0x555e61,woodTex,.8);
  roofBack.emissive.set(0x485d66); roofBack.emissiveIntensity=.42;
  const roofFascia=surface(0x8b8170,woodTex,.8);
  roofFascia.emissive.set(0x354b54); roofFascia.emissiveIntensity=.38;
  // Flat chamfers catch the cold key on hewn stone and timber.
  function hewnBox() {
    const r=.021, a=.5-r, positions=[], normals=[], uv=[];
    function face(points) {
      const v=points.map(p=>new THREE.Vector3(...p));
      const n=v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0]));
      const center=v.reduce((sum,p)=>sum.add(p),new THREE.Vector3());
      if(n.dot(center)<0) { v.reverse(); n.negate(); }
      n.normalize();
      for(let i=1;i<v.length-1;i++) for(const p of [v[0],v[i],v[i+1]]) {
        positions.push(p.x,p.y,p.z); normals.push(n.x,n.y,n.z); uv.push(0,0);
      }
    }
    for(let axis=0;axis<3;axis++) for(const s of [-1,1]) {
      const j=(axis+1)%3,k=(axis+2)%3;
      face([[-a,-a],[a,-a],[a,a],[-a,a]].map(([u,v])=>{
        const p=[0,0,0]; p[axis]=s*.5; p[j]=u; p[k]=v; return p;
      }));
    }
    for(let axis=0;axis<3;axis++) for(const s of [-1,1]) for(const t of [-1,1]) {
      const j=(axis+1)%3,k=(axis+2)%3;
      face([[-a,.5,a],[a,.5,a],[a,a,.5],[-a,a,.5]].map(([u,v,w])=>{
        const p=[0,0,0]; p[axis]=u; p[j]=s*v; p[k]=t*w; return p;
      }));
    }
    for(const x of [-1,1]) for(const y of [-1,1]) for(const z of [-1,1]) {
      face([[x*.5,y*a,z*a],[x*a,y*.5,z*a],[x*a,y*a,z*.5]]);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    return g;
  }
  const cube=own(hewnBox());
  const batches = new Map();
  const dummy = new THREE.Object3D();
  function box(x,y,z,w,h,d,mat,rx=0,ry=0,rz=0,tint=1) {
    if (!(w>0 && h>0 && d>0)) return;
    if (!batches.has(mat)) batches.set(mat,[]);
    dummy.position.set(x,y,z); dummy.rotation.set(rx,ry,rz);
    dummy.scale.set(w,h,d); dummy.updateMatrix();
    batches.get(mat).push([dummy.matrix.clone(),new THREE.Color(tint,tint,tint)]);
  }
  function mesh(geo,mat,parent=root) {
    const m=new THREE.Mesh(geo,mat); parent.add(m); return m;
  }
  function beam(a,b,w,d,mat) {
    const p=new THREE.Vector3(...a), q=new THREE.Vector3(...b);
    const v=q.clone().sub(p), len=v.length();
    const rot=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());
    const e=new THREE.Euler().setFromQuaternion(rot);
    const c=p.add(q).multiplyScalar(.5);
    box(c.x,c.y,c.z,w,len,d,mat,e.x,e.y,e.z);
  }
  const cylinder = (r1,r2,h,segments,mat,x,y,z,parent=root) => {
    const m=mesh(own(new THREE.CylinderGeometry(r1,r2,h,segments)),mat,parent);
    m.position.set(x,y,z); return m;
  };

  // Decking and foundations. Each board follows the exact top plane of its floor.
  for (const f of layout.floors) {
    if(f.kind==='roof' && Number.isFinite(f.xn) && Number.isFinite(f.xp)) {
      const slope=(f.xp-f.xn)/f.w, angle=Math.atan(slope);
      const topAtX=x=>f.xn+(x-(f.x-f.w/2))*slope;
      const thick=f.thickness??.20, stretch=Math.sqrt(1+slope*slope);
      box(f.x,(f.xn+f.xp)/2-thick/2-.02,f.z,f.w*stretch,thick-.04,f.d,
        roofBack,0,0,angle);
      const rows=Math.ceil(f.w/.56), dx=f.w/rows;
      for(let row=0;row<rows;row++) {
        const x=f.x-f.w/2+(row+.5)*dx;
        let z=f.z-f.d/2, end=f.z+f.d/2, first=true;
        while(z<end-.005) {
          const dz=Math.min(end-z,first && row%2 ? .18 : .35+rand()*.11);
          box(x,topAtX(x)-.035,z+dz/2,(dx-.009)*stretch,.07,dz-.009,
            mats.tar,0,0,angle,.72+rand()*.31);
          z+=dz; first=false;
        }
      }
      // The eave nose is flush with the sloped landing plane.
      const lowX=f.x+(slope>0?-1:1)*(f.w/2-.055);
      box(lowX,topAtX(lowX)-.11,f.z,.11*stretch,.19,f.d,roofFascia,0,0,angle);
      for(let z=f.z-f.d/2+.38;z<f.z+f.d/2;z+=1.18)
        box(f.x,(f.xn+f.xp)/2-.17,z,f.w*stretch-.10,.075,.12,
          roofFascia,0,0,angle);
      for(let z=f.z-f.d/2+.24;z<f.z+f.d/2-.24;z+=.91) {
        if(rand()<.24) continue;
        box(lowX,topAtX(lowX)-.045,z,.10*stretch,.065,.30+rand()*.32,
          mats.nose,0,0,angle,.82+rand()*.17);
      }
      for(const z of [f.z-f.d/2+.055,f.z+f.d/2-.055]) {
        box(f.x,(f.xn+f.xp)/2-.11,z,f.w*stretch,.19,.11,roofFascia,0,0,angle);
        box(lowX,topAtX(lowX)-.007,z,.13,.025,.13,mats.iron,0,0,angle);
      }
      continue;
    }
    const yn=f.yn ?? f.y, ys=f.ys ?? f.y;
    const slope=(ys-yn)/f.d, angle=-Math.atan(slope);
    const topAt=z=>yn+(z-(f.z-f.d/2))*slope;
    const mid=(yn+ys)/2;
    const isStone=f.kind==='stone';
    const base=isStone ? mats.darkStone : mats.tar;
    const thick=isStone ? 2.8 : (f.thickness ?? .25);
    box(f.x,mid-thick/2-(f.kind==='roof' ? .02 : .055),f.z,f.w,
      f.kind==='roof'?thick-.04:thick,f.d*Math.sqrt(1+slope*slope),
      f.kind==='roof'?roofBack:base,angle);
    if (f.kind==='roof') {
      // These shingled canopies are the shared landing planes. Tiles and trim
      // follow their exact height, including the sloping western flight.
      const rows=Math.max(1,Math.ceil(f.d/.34)), dz=f.d/rows;
      for(let j=0;j<rows;j++) {
        const z=f.z-f.d/2+(j+.5)*dz;
        let left=f.x-f.w/2, end=f.x+f.w/2, first=true;
        while(left<end-.005) {
          const dx=Math.min(end-left,first && j%2 ? .34 : .60+rand()*.23);
          box(left+dx/2,topAt(z)-.035,z,dx-.009,.07,
            (dz-.009)*Math.sqrt(1+slope*slope),mats.tar,angle,0,0,.72+rand()*.31);
          left+=dx; first=false;
        }
      }
      // Dark undersides, worn noses and iron dogs mark the edges.
      for(const side of [-1,1]) {
        const x=f.x+side*(f.w/2-.055);
        box(x,mid-.12,f.z,.11,.21,f.d*Math.sqrt(1+slope*slope),roofFascia,angle);
        for(let z=f.z-f.d/2+.22;z<f.z+f.d/2-.2;z+=.88) {
          if(rand()<.22) continue;
          box(x,topAt(z)-.045,z,.105,.065,.30+rand()*.3,mats.nose,
            angle,0,0,.82+rand()*.17);
        }
      }
      for(let z=f.z-f.d/2+.38;z<f.z+f.d/2;z+=1.18)
        box(f.x,topAt(z)-.17,z,f.w-.10,.075,.12,roofFascia,angle);
      for(const z of [f.z-f.d/2+.055,f.z+f.d/2-.055]) {
        box(f.x,topAt(z)-.11,z,f.w,.19,.11,roofFascia,angle);
        for(const x of [f.x-f.w/2+.14,f.x+f.w/2-.14])
          box(x,topAt(z)-.007,z,.13,.025,.13,mats.iron,angle);
      }
    } else if (isStone) {
      const rows=Math.max(1,Math.ceil(f.d/.88)), dz=f.d/rows;
      for (let j=0;j<rows;j++) {
        const z=f.z-f.d/2+(j+.5)*dz;
        let left=f.x-f.w/2, end=f.x+f.w/2;
        while(left<end-.005) {
          const dx=Math.min(end-left,(left===f.x-f.w/2 && j%2?.48:.76)+rand()*.68);
          box(left+dx/2,topAt(z)-.037,z,dx-.016,.07,dz-.018,mats.stone,
            angle,0,0,.68+rand()*.37);
          left+=dx;
        }
      }
    } else {
      const n=Math.max(1,Math.ceil(f.d/.24)), dz=f.d/n;
      for(let j=0;j<n;j++) {
        const z=f.z-f.d/2+(j+.5)*dz;
        box(f.x,topAt(z)-.035,z,f.w-.015,.07,(dz-.012)*Math.sqrt(1+slope*slope),
          f.kind==='loft' ? (rand()<.25?mats.tar:mats.wood)
            : (rand()<.18?mats.pale:mats.wood),angle,0,0,.74+rand()*.24);
        for (const side of [-1,1]) {
          const x=f.x+side*(f.w/2-.11);
          box(x,topAt(z)+.003,z,.027,.012,.027,mats.iron,angle);
        }
      }
      if (f.kind==='loft' || f.kind==='landing' || f.kind==='bridge') {
        for(const x of [f.x-f.w/2+.18,f.x+f.w/2-.18]) {
          box(x,mid-.32,f.z,.22,.35,f.d*Math.sqrt(1+slope*slope),mats.tar,angle);
          for(let z=f.z-f.d/2+.3;z<f.z+f.d/2;z+=2.6) {
            const y=topAt(z)-.45;
            box(x,(y-2.7)/2,z,.24,y+2.7,.24,mats.upright);
            box(x,y-.22,z,.32,.13,.32,mats.iron);
          }
        }
      }
    }
  }

  // Individual coursing, boarding and fasteners make the collision volumes legible.
  for (const b of layout.blocks) {
    if(/^(west|east)-mill-(shell|chimney|chimney-cap|vent)$/.test(b.id)) continue;
    const bottom=b.y-b.h/2, top=b.y+b.h/2;
    if (b.id==='loft-back' || b.id==='loft-east-wall') {
      const alongX=b.w>=b.d, len=alongX?b.w:b.d;
      box(b.x,b.y,b.z,b.w,b.h,b.d,mats.dark);
      const n=Math.ceil(b.h/.25), dy=b.h/n;
      for(let j=0;j<n;j++)
        box(b.x,bottom+(j+.5)*dy,b.z,b.w+.035,dy-.012,b.d+.035,
          mats.tar,0,0,0,.8+rand()*.21);
      for(let t=-len/2+.18;t<len/2;t+=2.2)
        box(b.x+(alongX?t:0),b.y,b.z+(alongX?0:t),
          alongX?.16:b.w+.10,b.h,alongX?b.d+.10:.16,mats.upright);
    } else if (b.kind==='wall' || b.kind==='parapet') {
      box(b.x,b.y,b.z,b.w,b.h,b.d,mats.darkStone);
      const rows=Math.max(1,Math.ceil(b.h/.43)), dy=b.h/rows;
      const alongX=b.w>=b.d, length=alongX?b.w:b.d;
      for (let j=0;j<rows;j++) {
        const count=Math.max(1,Math.ceil(length/(.8+rand()*.35)));
        const step=length/count;
        for(let k=0;k<count;k++) {
          const t=-length/2+(k+.5)*step;
          box(b.x+(alongX?t:0),bottom+(j+.5)*dy,b.z+(alongX?0:t),
            alongX?step-.025:b.w+.035,dy-.025,alongX?b.d+.035:step-.025,
            j===0?mats.wet:mats.stone,0,0,0,.74+rand()*.28);
        }
      }
      box(b.x,top-.035,b.z,b.w+.06,.09,b.d+.06,mats.darkStone);
    } else if (b.kind==='crate') {
      box(b.x,b.y,b.z,b.w,b.h,b.d,mats.tar);
      const n=Math.max(2,Math.ceil(b.h/.21));
      for(let i=0;i<n;i++) {
        const y=bottom+(i+.5)*b.h/n;
        box(b.x,y,b.z,b.w+.025,b.h/n-.012,b.d+.025,mats.wood,0,0,0,.78+rand()*.22);
      }
      for(const s of [-1,1]) {
        box(b.x+s*(b.w/2-.12),b.y,b.z,.13,b.h+.03,b.d+.05,mats.upright);
        box(b.x+s*(b.w/2-.13),b.y,b.z,.035,b.h+.04,b.d+.06,mats.iron);
        const z=b.z+s*(b.d/2+.032);
        beam([b.x-b.w/2+.18,bottom+.12,z],[b.x+b.w/2-.18,top-.12,z],
          .105,.065,mats.pale);
      }
    } else if (b.kind==='screen') {
      const alongX=b.w>=b.d, len=alongX?b.w:b.d;
      const n=Math.max(2,Math.ceil(len/.19)), step=len/n;
      for(let i=0;i<n;i++) {
        const t=-len/2+(i+.5)*step;
        box(b.x+(alongX?t:0),b.y,b.z+(alongX?0:t),
          alongX?step-.012:b.w,b.h,alongX?b.d:step-.012,mats.upright,0,0,0,.78+rand()*.25);
      }
      for(const y of [bottom+.18,top-.18])
        box(b.x,y,b.z,b.w+.035,.12,b.d+.035,mats.tar);
    } else if (b.kind==='iron-foot') {
      box(b.x,b.y,b.z,b.w,b.h,b.d,mats.iron);
    } else {
      box(b.x,b.y,b.z,b.w,b.h,b.d,mats.upright);
      for(const y of [bottom+.12,top-.12])
        box(b.x,y,b.z,b.w+.035,.12,b.d+.035,mats.iron);
    }
  }

  // Cantilever brackets stay below the shared roof landing planes.
  box(0,8.36,10.36,11.25,.28,.32,mats.tar);
  box(0,8.12,10.36,10.9,.12,.17,mats.wood);
  for (const x of [-5.25,5.25]) {
    beam([x,7.3,10.36],[x-Math.sign(x)*.9,8.3,10.36],.19,.19,mats.tar);
  }
  // The western canopy is carried by the mill-side trestles.
  for(const f of layout.floors.filter(f=>f.id.startsWith('west-roof-'))) {
    const yn=f.yn??f.y, ys=f.ys??f.y, slope=(ys-yn)/f.d;
    for(let z=f.z-f.d/2+.25;z<f.z+f.d/2;z+=2.2) {
      const top=yn+(z-(f.z-f.d/2))*slope-.29;
      box(-11.3,(top-2.7)/2,z,.2,top+2.7,.2,mats.upright);
      box(-8.9,top,z,4.95,.19,.19,mats.wood);
      beam([-11.3,top-1.55,z],[-9.55,top,z],.16,.16,mats.tar);
    }
  }
  // Stair stringers and their trestles carry the flights down to the tide.
  for(const f of layout.floors.filter(f=>f.kind==='stair')) {
    const yn=f.yn??f.y, ys=f.ys??f.y, slope=(ys-yn)/f.d;
    const angle=-Math.atan(slope), mid=(yn+ys)/2;
    for(const s of [-1,1]) {
      const x=f.x+s*(f.w/2-.16);
      box(x,mid-.29,f.z,.22,.33,f.d*Math.sqrt(1+slope*slope),mats.tar,angle);
      for(const z of [f.z-f.d/2+.24,f.z+f.d/2-.24]) {
        const top=yn+(z-(f.z-f.d/2))*slope-.35;
        box(x,(top-2.7)/2,z,.24,top+2.7,.24,mats.upright);
        box(x,top-.13,z,.3,.12,.3,mats.iron);
      }
    }
  }
  // Worn brass nosings catch the west lantern along the inner stair edge.
  const stairBrass=own(new THREE.MeshStandardMaterial({
    color:0xb38a51,emissive:0x9a571d,emissiveIntensity:.20,roughness:.72,metalness:.28
  }));
  for(const f of layout.floors.filter(f=>f.kind==='stair' || f.kind==='landing')) {
    const yn=f.yn??f.y, ys=f.ys??f.y, slope=(ys-yn)/f.d;
    const angle=-Math.atan(slope), x=f.x+f.w/2-.12;
    for(let z=f.z-f.d/2+.18;z<f.z+f.d/2-.06;z+=.43) {
      const y=yn+(z-(f.z-f.d/2))*slope;
      box(x,y+.009,z,.075,.016,.26*Math.sqrt(1+slope*slope),stairBrass,angle);
    }
  }
  // The sheltered east bank carries a broken, pale high-water line.
  const saltEdge=surface(0xa6a593,stoneTex,2,false,.98);
  for(let z=-9.65;z<3.7;z+=.23+rand()*.21) {
    if(rand()<.20) continue;
    const x=7.43+(rand()-.5)*.11;
    box(x,.008,z,.055+rand()*.09,.012,.09+rand()*.19,saltEdge,0,0,0,.68+rand()*.2);
  }
  for(let z=3.85;z<8.9;z+=.27+rand()*.19) {
    if(rand()<.22) continue;
    box(6.45+(rand()-.5)*.11,.008,z,.07+rand()*.08,.012,.1+rand()*.17,
      saltEdge,0,0,0,.68+rand()*.2);
  }
  // Flour collects in soft, irregular drifts at the lip of the loft.
  const dustW=512,dustH=64,dustData=new Uint8Array(dustW*dustH*4);
  for(let y=0;y<dustH;y++) for(let x=0;x<dustW;x++) {
    const u=x/dustW,v=y/dustH, edge=Math.sin(v*Math.PI)*Math.sin(u*Math.PI);
    const patch=noise(u*23+3,v*3+2,128)*.72+noise(u*61,v*13,128)*.28;
    const alpha=clamp((patch-.27)*2.1)*edge*edge*(.5+hash(x,y)*.5);
    const i=(y*dustW+x)*4;
    dustData[i]=190; dustData[i+1]=170; dustData[i+2]=133; dustData[i+3]=alpha*185;
  }
  const dustTex=own(new THREE.DataTexture(dustData,dustW,dustH,THREE.RGBAFormat));
  dustTex.colorSpace=THREE.SRGBColorSpace; dustTex.needsUpdate=true;
  dustTex.magFilter=THREE.LinearFilter;
  const dustMat=own(new THREE.MeshStandardMaterial({
    map:dustTex,transparent:true,depthWrite:false,roughness:1,polygonOffset:true,
    polygonOffsetFactor:-2
  }));
  const dust=mesh(own(new THREE.PlaneGeometry(10.7,.85)),dustMat);
  dust.rotation.x=-Math.PI/2; dust.position.set(-.05,5.015,10.64);

  // The working mill sits outside the playable banks. Its pitched roofs, shutters
  // and flour loft give the yard a silhouette without closing the shot lane.
  function millHouse(id,x,z,w,d,eaveY,rise) {
    const base=-1.85, sill=.52;
    box(x,(base+sill)/2,z,w+.22,sill-base,d+.22,mats.wet);
    box(x,(sill+eaveY)/2,z,w,eaveY-sill,d,mats.dark);
    const rows=Math.ceil((eaveY-sill)/.24), dy=(eaveY-sill)/rows;
    for(let i=0;i<rows;i++)
      box(x,sill+(i+.5)*dy,z,w+.055,dy-.012,d+.055,mats.tar,0,0,0,.78+rand()*.23);
    for(const xx of [x-w/2,x+w/2]) {
      for(let zz=z-d/2;zz<=z+d/2+.01;zz+=d/4) {
        box(xx,(sill+eaveY)/2,zz,.21,eaveY-sill+.12,.21,mats.upright);
        box(xx,sill+.16,zz,.25,.19,.25,mats.iron);
      }
      box(xx,eaveY-.06,z,.26,.23,d+.25,mats.wood);
    }
    for(const zz of [z-d/2,z+d/2]) {
      box(x,eaveY-.06,zz,w+.22,.23,.22,mats.wood);
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute([
        x-w/2,eaveY,zz, x+w/2,eaveY,zz, x,eaveY+rise,zz
      ],3));
      g.setAttribute('normal',new THREE.Float32BufferAttribute([0,0,1,0,0,1,0,0,1],3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,.5,1],2));
      const gableMat=own(mats.tar.clone()); gableMat.side=THREE.DoubleSide;
      gableMat.onBeforeCompile=mats.tar.onBeforeCompile;
      gableMat.customProgramCacheKey=mats.tar.customProgramCacheKey;
      mesh(own(g),gableMat);
      box(x,eaveY+rise*.46,zz,.17,rise*.92,.17,mats.upright);
      beam([x-w/2+.1,eaveY,zz],[x,eaveY+rise-.08,zz],.16,.16,mats.wood);
      beam([x+w/2-.1,eaveY,zz],[x,eaveY+rise-.08,zz],.16,.16,mats.wood);
    }
    box(x,eaveY+rise+.09,z,.23,.19,d+.50,mats.iron);
    // Ventilated flour loft on the ridge.
    const ventZ=z+d*.15, ridge=eaveY+rise;
    box(x,ridge+.36,ventZ,1.08,.72,1.28,mats.tar);
    for(const sx of [-1,1]) for(let i=0;i<4;i++)
      box(x+sx*.55,ridge+.13+i*.16,ventZ,.09,.07,1.19,mats.wood);
    for(const sx of [-1,1])
      box(x+sx*.26,ridge+.81,ventZ,.57,.1,1.28,mats.tar,0,0,-sx*.36);
    // Narrow, sheltered openings on the side facing the yard.
    const side=x<0?1:-1, wallX=x+side*(w/2+.055);
    for(const zz of [z-d*.31,z,z+d*.31]) {
      const y=eaveY-.95;
      box(wallX,y,zz,.07,.74,1.04,mats.iron);
      box(wallX+side*.045,y,zz,.035,.43,.75,windowGlow);
      for(const off of [-.29,0,.29])
        box(wallX+side*.07,y,zz+off,.06,.55,.045,mats.tar);
      box(wallX+side*.1,y-.39,zz,.28,.11,1.18,mats.wood);
    }
    for(const suffix of ['chimney','chimney-cap']) {
      const b=layout.blocks.find(b=>b.id===id+'-'+suffix);
      if(b) box(b.x,b.y,b.z,b.w,b.h,b.d,suffix==='chimney'?mats.darkStone:mats.wet);
    }
  }
  const windowGlow=own(new THREE.MeshStandardMaterial({
    color:0xb48b5e,emissive:0x9b622f,emissiveIntensity:.42,roughness:.8
  }));
  for(const m of layout.mills) millHouse(m.id,m.x,m.z,m.w,m.d,m.eaveY,m.rise);
  for(let z=-7.25;z<-2.1;z+=1.75) {
    beam([7.03,2.58,z],[8.95,3.62,z],.15,.16,mats.tar);
    box(7.07,2.65,z,.16,.34,.25,mats.iron);
  }
  for(const z of [3.7,5.2,6.65]) {
    beam([5.84,2.3,z],[8.15,3.79,z],.16,.16,mats.tar);
    box(5.91,2.37,z,.12,.32,.24,mats.iron);
  }
  // A sealed loading hatch in the old east wall.
  const hatchX=6.646, hatchZ=-5.15;
  box(hatchX,1.13,hatchZ,.065,2.22,1.56,mats.darkStone);
  for(let row=0;row<8;row++) {
    const n=row%2?4:3, width=1.38/n;
    for(let j=0;j<n;j++)
      box(hatchX-.045,.16+(row+.5)*.25,hatchZ-.69+(j+.5)*width,
        .085,.226,width-.023,mats.stone,0,0,0,.78+rand()*.16);
  }
  for(const s of [-1,1]) {
    for(let row=0;row<8;row++)
      box(hatchX-.045,.15+(row+.5)*.27,hatchZ+s*.84,.15,.25,.23,mats.wet);
    box(hatchX-.14,.8,hatchZ+s*.55,.08,.28,.11,mats.iron);
  }
  for(let j=0;j<7;j++) {
    const a=(j+.5)*Math.PI/7;
    box(hatchX-.045,2.12+Math.sin(a)*.52,hatchZ+Math.cos(a)*.81,
      .16,.24,.31,mats.wet,Math.PI/2-a,0,0);
  }
  // Salt deposits on the tide-facing stonework, broken into short streaks.
  for (const b of layout.blocks.filter(b=>b.kind==='wall' && b.y-b.h/2<.15)) {
    const alongX=b.w>=b.d, len=alongX?b.w:b.d;
    for(let j=0;j<Math.ceil(len/.31);j++) {
      if(rand()<.24) continue;
      const t=-len/2+(j+.5)*.31, l=.08+rand()*.19;
      for (const s of [-1,1]) {
        box(b.x+(alongX?t:s*(b.w/2+.02)),.17+rand()*.05,
          b.z+(alongX?s*(b.d/2+.02):t),
          alongX?l:.012,.025+rand()*.036,alongX?.012:l,mats.stone,0,0,0,.82);
      }
    }
  }

  // A grain scale frame and bronze bell at the keeper's station.
  const bell=layout.bell, bx=bell.x, bz=bell.z, by=bell.y;
  for(const s of [-1,1]) {
    beam([bx+s*1.1,by+2.35,bz],[bx+s*.51,by+3.12,bz],.15,.17,mats.tar);
  }
  box(bx,by+3.17,bz,2.76,.25,.27,mats.wood);
  box(bx,by+3.32,bz,2.94,.08,.36,mats.iron);
  cylinder(.08,.08,.47,10,mats.iron,bx,by+2.91,bz);
  const bellProfile=[
    [0,0],[.12,.025],[.18,.12],[.2,.3],[.23,.43],[.34,.57],
    [.46,.64],[.47,.69],[.43,.73],[.39,.7]
  ].map(([r,y])=>new THREE.Vector2(r,-y));
  const bellMesh=mesh(own(new THREE.LatheGeometry(bellProfile,24)),mats.brass);
  bellMesh.position.set(bx,by+2.78,bz); bellMesh.castShadow=true;
  cylinder(.045,.07,.45,10,mats.iron,bx,by+2.18,bz);
  const rim=mesh(own(new THREE.TorusGeometry(.446,.027,6,24)),mats.brass);
  rim.rotation.x=Math.PI/2; rim.position.set(bx,by+2.085,bz);
  cylinder(.025,.025,2.05,7,mats.pale,bx+.49,by+1.72,bz+.13);
  cylinder(.07,.07,.17,9,mats.tar,bx+.49,by+.71,bz+.13);

  // Static storm lanterns mark the stair and the shaded bank.
  const glowMat=own(new THREE.MeshStandardMaterial({
    color:0xffb560,emissive:0xff882f,emissiveIntensity:1.55,roughness:.36
  }));
  const dimGlow=own(glowMat.clone());
  dimGlow.emissiveIntensity=.38;
  function lantern(x,y,z,quiet=false) {
    cylinder(.085,.105,.1,10,mats.iron,x,y-.26,z);
    cylinder(.17,.13,.07,10,mats.brass,x,y-.18,z);
    cylinder(.13,.11,.31,8,quiet?dimGlow:glowMat,x,y,z);
    cylinder(.04,.18,.11,10,mats.iron,x,y+.21,z);
    cylinder(.04,.045,.09,8,mats.iron,x,y+.29,z);
    for(let i=0;i<4;i++) {
      const a=i*Math.PI/2+Math.PI/4;
      box(x+Math.cos(a)*.124,y,z+Math.sin(a)*.124,.024,.37,.024,mats.iron);
    }
    const light=new THREE.PointLight(0xffad59,quiet?2.2:5.5,quiet?3.5:4.7,2);
    light.position.set(x,y+.05,z); root.add(light);
  }
  lantern(-7.72,4.12,5.72,true);
  lantern(7.27,2.58,-5.7);
  box(7.19,2.30,-5.7,.32,.07,.07,mats.iron);

  // The wheel's collision boards are the visible boards, including their rotation.
  const wheelGroup=new THREE.Group(); root.add(wheelGroup);
  const wheelEdge=surface(0x687078,woodTex,.7,false,.66,.12);
  const wheelMats={hub:mats.wood,spoke:mats.tar,paddle:mats.wood,rim:wheelEdge};
  const firstPose=wheelPose(0);
  const wheelBatches={};
  for(const kind of Object.keys(wheelMats)) {
    const count=firstPose.filter(p=>p.kind===kind).length*(kind==='paddle'?3:1);
    const inst=new THREE.InstancedMesh(cube,wheelMats[kind],count);
    inst.castShadow=true; inst.receiveShadow=true; inst.frustumCulled=false;
    wheelGroup.add(inst); wheelBatches[kind]=inst;
  }
  const dogs=new THREE.InstancedMesh(cube,mats.iron,firstPose.filter(p=>p.kind==='paddle').length*2);
  dogs.castShadow=true; dogs.frustumCulled=false; wheelGroup.add(dogs);
  function syncWheel(tick) {
    const counts={hub:0,spoke:0,paddle:0,rim:0};
    let dogIndex=0;
    for(const p of wheelPose(tick)) {
      const inst=wheelBatches[p.kind], c=Math.cos(p.rz), s=Math.sin(p.rz);
      dummy.rotation.set(0,0,p.rz);
      dummy.position.set(p.x,p.y,p.z);
      if(p.kind==='paddle') {
        // Three boards across the wheel's depth form each water scoop.
        for(let j=0;j<3;j++) {
          dummy.position.z=p.z+(j-1)*p.d/3;
          dummy.scale.set(p.w,p.h,p.d/3-.009); dummy.updateMatrix();
          inst.setMatrixAt(counts.paddle++,dummy.matrix);
        }
        for(const t of [-.32,.32]) {
          dummy.position.set(p.x+c*p.w*t,p.y+s*p.w*t,p.z+p.d/2+.012);
          dummy.scale.set(.13,p.h*.78,.035); dummy.updateMatrix();
          dogs.setMatrixAt(dogIndex++,dummy.matrix);
        }
      } else {
        dummy.scale.set(p.w,p.h,p.d); dummy.updateMatrix();
        inst.setMatrixAt(counts[p.kind]++,dummy.matrix);
      }
    }
    for(const inst of Object.values(wheelBatches)) inst.instanceMatrix.needsUpdate=true;
    dogs.instanceMatrix.needsUpdate=true;
  }
  syncWheel(0);
  const wc=layout.wheel;
  // Narrow continuous rims and iron hub rings are decorative fittings.
  for(const z of [wc.z-.85,wc.z+.85]) {
    const hub=mesh(own(new THREE.TorusGeometry(.37,.06,6,16)),mats.brass,wheelGroup);
    hub.position.set(wc.x,wc.y,z);
  }
  const axle=cylinder(.22,.22,2.2,12,mats.iron,wc.x,wc.y,wc.z);
  axle.rotation.x=Math.PI/2; axle.castShadow=true;

  // Tidal water, gently moving in world space.
  const waterTime={value:0};
  const waterMat=surface(0x224650,waterTex,.29,false,.25,.32);
  const projectWater=waterMat.onBeforeCompile;
  waterMat.onBeforeCompile=shader=>{
    projectWater(shader);
    shader.uniforms.waterTime=waterTime;
    shader.vertexShader='uniform float waterTime;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        float wa = position.x*1.9 + position.z*2.7 + waterTime*1.35;
        float wb = position.x*.7 - position.z*3.1 + waterTime*.85;
        objectNormal = normalize(vec3(-.055*cos(wa)-.014*cos(wb),1.0,
          -.08*cos(wa)+.063*cos(wb))); `)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        transformed.y += .029*sin(wa)+.020*sin(wb);`);
  };
  waterMat.customProgramCacheKey=()=> 'blackwater-tide';
  const waterGeo=own(new THREE.PlaneGeometry(150,150,140,140));
  waterGeo.rotateX(-Math.PI/2);
  const water=mesh(waterGeo,waterMat);
  water.position.y=-1.52; water.receiveShadow=true;
  // Broken glints of the sky on the tide, laid in long irregular ribbons.
  const glintGeo=own(new THREE.CircleGeometry(1,6));
  glintGeo.rotateX(-Math.PI/2);
  const glintMat=own(new THREE.MeshStandardMaterial({
    color:0x688589,roughness:.48,metalness:.25,transparent:true,opacity:.38,depthWrite:false
  }));
  const glints=new THREE.InstancedMesh(glintGeo,glintMat,850);
  root.add(glints);
  for(let i=0;i<850;i++) {
    dummy.position.set((rand()-.5)*68,-1.47+rand()*.009,23-rand()*74);
    dummy.rotation.set(0,(rand()-.5)*.12,0);
    dummy.scale.set(.05+rand()**3*1.05,1,.008+rand()*.025);
    dummy.updateMatrix(); glints.setMatrixAt(i,dummy.matrix);
    const c=new THREE.Color().setRGB(.45+rand()*.4,.58+rand()*.3,.64+rand()*.3);
    glints.setColorAt(i,c);
  }
  // Short lived drops lift off the emerging side of the wheel.
  const dropGeo=own(new THREE.SphereGeometry(1,5,4));
  const dropMat=own(new THREE.MeshStandardMaterial({
    color:0xb6d5d4,roughness:.35,metalness:.15
  }));
  const spray=new THREE.InstancedMesh(dropGeo,dropMat,110);
  spray.frustumCulled=false; root.add(spray);
  const drops=Array.from({length:110},()=>({
    phase:rand(),side:rand(),z:(rand()-.5)*.8,r:.008+rand()*.018,v:rand()
  }));

  // Layered basalt and an open, pale spillway close the north end of the estuary.
  const rockGeo=own(new THREE.DodecahedronGeometry(1,0));
  const rockBatches=new Map();
  function rock(x,y,z,sx,sy,sz,mat) {
    if(!rockBatches.has(mat)) rockBatches.set(mat,[]);
    dummy.position.set(x,y,z); dummy.scale.set(sx,sy,sz);
    dummy.rotation.set(0,rand()*Math.PI,(rand()-.5)*.16);
    dummy.updateMatrix(); rockBatches.get(mat).push(dummy.matrix.clone());
  }
  for(const s of [-1,1]) {
    for(let i=0;i<19;i++) {
      const x=s*(13+rand()*19), z=22-rand()*71;
      rock(x,-2.6+rand()*.7,z,1.3+rand()*2.9,1.3+rand()*2.7,1.6+rand()*3.6,
        rand()<.4?mats.wet:mats.darkStone);
    }
  }
  // Continuous, broken shelves of basalt, rising behind the spillway.
  function shore(zFront,width,depth,height,offset,material) {
    const nx=72,nz=7,points=[];
    for(let j=0;j<=nz;j++) for(let i=0;i<=nx;i++) {
      const x=offset-width/2+i*width/nx, t=j/nz;
      const edge=Math.pow(Math.max(0,Math.sin(t*Math.PI)),.38);
      const jag=noise(x*.19+43,j*.41+9,128);
      const broad=noise(x*.065+7,j*.13+5,128);
      const notch=1-.7*Math.exp(-x*x/38);
      const y=-2.2+edge*height*(.37+.53*broad+.10*jag)*notch;
      const z=zFront-t*depth+(noise(x*.22+39,j*.21,128)-.5)*2.8;
      points.push([x,y,z]);
    }
    const pos=[];
    for(let j=0;j<nz;j++) for(let i=0;i<nx;i++) {
      const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;
      for(const k of (i+j)%2?[a,b,c,b,d,c]:[a,b,d,a,d,c]) pos.push(...points[k]);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));
    g.computeVertexNormals();
    const m=mesh(own(g),material); m.receiveShadow=true;
  }
  shore(-32,85,11,8.6,0,mats.darkStone);
  shore(-45,108,14,13,-4,mats.wet);
  for(const [mat,matrices] of rockBatches) {
    const rocks=new THREE.InstancedMesh(rockGeo,mat,matrices.length);
    matrices.forEach((m,i)=>rocks.setMatrixAt(i,m));
    rocks.receiveShadow=true; root.add(rocks);
  }
  // A sloping spill of water behind the traversable end of the stone chute.
  const spillMat=surface(0x567c80,waterTex,.45,false,.45,.18);
  const spill=mesh(own(new THREE.PlaneGeometry(4.5,9,10,10)),spillMat);
  spill.rotation.x=-Math.PI*.32;
  spill.position.set(0,-2.8,-27.7);
  const foamMat=own(new THREE.MeshStandardMaterial({color:0x91aaa7,roughness:.8}));
  for(let i=0;i<28;i++) {
    const x=(rand()-.5)*4.1, z=-25.5-rand()*5;
    box(x,-.78-(Math.abs(z)-25.5)*.85,z,.025+rand()*.055,.018,.25+rand()*.9,
      foamMat,-Math.PI*.32);
  }

  // Twilight sky and moon, with a soft horizon behind the courier.
  const skyMat=own(new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,
    uniforms:{},
    vertexShader:`varying vec3 dir;
      void main(){ dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader:`varying vec3 dir;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
          mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);}
      void main(){
        vec3 d=normalize(dir-cameraPosition);
        float h=clamp(d.y,0.0,1.0);
        float facing=exp(-pow(length(d-normalize(vec3(0.0,.07,-1.0)))*2.8,2.0));
        vec3 horizon=mix(vec3(.085,.15,.20),vec3(.34,.41,.40),facing);
        vec3 c=mix(horizon,vec3(.014,.028,.058),smoothstep(.015,.42,h)*.9);
        vec2 p=d.xz/(max(.14,d.y+.23))*vec2(3.0,7.0);
        float cloud=n(p)*.65+n(p*2.1)*.25+n(p*4.3)*.10;
        c=mix(c,c*vec3(.76,.83,.88),smoothstep(.46,.79,cloud)*.48);
        float m=length(d-normalize(vec3(-.35,.34,-1.0)));
        c+=vec3(.17,.18,.16)*exp(-m*12.0);
        float maria=n(d.xy*180.0)*.10+n(d.xy*450.0)*.035;
        c=mix(c,vec3(.56,.59,.53)-maria,1.0-smoothstep(.031,.033,m));
        gl_FragColor=vec4(c,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  const sky=mesh(own(new THREE.SphereGeometry(105,32,16)),skyMat);
  sky.renderOrder=-10; sky.frustumCulled=false;
  // Thin drifting haze lives beyond the bridge and leaves the shot lane clear.
  const mistTime={value:0};
  const mistMat=own(new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{t:mistTime},
    vertexShader:`varying vec2 v;
      void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`uniform float t; varying vec2 v;
      float hash(vec2 p){return fract(sin(dot(p,vec2(37.1,117.7)))*43758.54);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
          mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);}
      void main(){
        vec2 p=v*vec2(5.5,3.8)+vec2(t*.025,0);
        float w=n(p)*.7+n(p*2.2)*.3;
        float edge=sin(v.x*3.14159)*sin(v.y*3.14159);
        gl_FragColor=vec4(.49,.59,.57,edge*edge*smoothstep(.22,.75,w)*.29);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  const mistGeo=own(new THREE.PlaneGeometry(1,1));
  for(const [x,y,z,w,h] of [[0,2.4,-32,23,5.8],[-4,3.1,-37,33,8],[6,2,-40,32,6]]) {
    const m=mesh(mistGeo,mistMat);
    m.position.set(x,y,z); m.scale.set(w,h,1);
  }
  const oldBackground=scene.background, oldFog=scene.fog;
  scene.background=new THREE.Color(0x758c94);
  scene.fog=new THREE.FogExp2(0x758c94,.014);
  const hemi=new THREE.HemisphereLight(0xc9dce1,0x6a716c,1.45);
  root.add(hemi);
  const moon=new THREE.DirectionalLight(0xc9e1eb,2.25);
  moon.position.set(-11,24,-29); moon.target.position.set(0,0,-3);
  moon.castShadow=true; moon.shadow.mapSize.set(2048,2048);
  Object.assign(moon.shadow.camera,{left:-24,right:24,top:25,bottom:-25,near:1,far:85});
  moon.shadow.camera.updateProjectionMatrix();
  moon.shadow.bias=-.00015; moon.shadow.normalBias=.035;
  root.add(moon,moon.target);

  // Commit all immobile boxes in a handful of draw calls.
  for (const [mat,entries] of batches) {
    const inst=new THREE.InstancedMesh(cube,mat,entries.length);
    entries.forEach(([matrix,color],i)=>{inst.setMatrixAt(i,matrix);inst.setColorAt(i,color);});
    inst.castShadow=true; inst.receiveShadow=true; root.add(inst);
  }
  let time=0;
  function update(snapshot,dt=0) {
    time+=Math.max(0,Math.min(dt,.1));
    waterTime.value=time;
    mistTime.value=time;
    syncWheel(snapshot.tick ?? 0);
    for(let i=0;i<drops.length;i++) {
      const d=drops[i], t=(time*(.8+d.v*.4)+d.phase)%1;
      const x=wc.x-wc.radius*.67+d.side*1.2-t*(.25+d.v*.5);
      const y=-1.35+Math.sin(t*Math.PI)*(.25+d.v*.85);
      dummy.position.set(x,y,wc.z+d.z);
      dummy.rotation.set(0,0,0);
      const r=d.r*Math.sin(t*Math.PI);
      dummy.scale.set(r,r*1.65,r); dummy.updateMatrix();
      spray.setMatrixAt(i,dummy.matrix);
    }
    spray.instanceMatrix.needsUpdate=true;
  }
  update({tick:0},0);
  return {
    update,
    handleEvents() {},
    dispose() {
      scene.remove(root);
      if(scene.background!==oldBackground) scene.background=oldBackground;
      if(scene.fog instanceof THREE.FogExp2) scene.fog=oldFog;
      moon.shadow.map?.dispose();
      root.traverse(o=>{if(o.isInstancedMesh) o.dispose();});
      for(const o of owned) o.dispose();
    }
  };
}
