import * as THREE from 'three';
import { den, ground, places, trenchSand } from './rules.js';

const {sin,cos,PI}=Math, tau=2*PI;
const v=(...p)=>new THREE.Vector3(...p);
const up=v(0,1,0), smooth=THREE.MathUtils.smoothstep;
function joint(parent,x=0,y=0,z=0) {
  const part=new THREE.Group();
  parent.add(part);
  part.position.set(x,y,z);
  return part;
}

// Batch each articulated part separately. A section is [x,y,z,radius],
// with an optional second radius for flattened blades and ragged shell plates.
function sculpt(parent,material,span=1) {
  const pos=[],rgb=[],index=[];
  function skin(rows,n,color,rough=0) {
    // Build the rings at the segment's nominal length before animating
    // the joint span. Otherwise raised shell scales stretch along the bone.
    if (span!==1) rows=rows.map(([x,y,...rest])=>[x,y*span,...rest]);
    const tint=new THREE.Color(color);
    let u=v(1,0,0);
    for (let j=0;j<rows.length;j++) {
      const row=rows[j],p=v(...row);
      const dir=v(...rows[Math.min(j+1,rows.length-1)]).sub(v(...rows[Math.max(j-1,0)])).normalize();
      if (Math.abs(u.dot(dir))>.98) u.copy(up);
      const w=dir.clone().cross(u).normalize();
      u=w.clone().cross(dir);
      const base=pos.length/3;
      for (let i=0;i<n;i++) {
        const a=tau*i/n;
        const b=1+rough*(.49*sin(a*3+row[1])+.28*cos(a*7+j*.67)+.23*sin(a*2-j*2.7));
        const point=p.clone().addScaledVector(u,b*row[3]*cos(a)).addScaledVector(w,b*(row[4]??row[3])*sin(a));
        pos.push(point.x,point.y,point.z);
        const light=(row[5]??1)*b*b;
        rgb.push(tint.r*light,tint.g*light,tint.b*light);
        if (j) {
          const k=base+i,l=base+(i+1)%n;
          index.push(k-n,l-n,k,k,l-n,l);
        }
      }
    }
  }
  function lump(x,y,z,rx,ry,rz,color,rough=0,n=10) {
    const rows=[];
    for (let i=0;i<=n;i++) {
      const a=i*PI/n-PI/2;
      rows.push([x,y+ry*sin(a),z,rx*cos(a),rz*cos(a),.78+.22*sin(a)]);
    }
    skin(rows,n+3,color,rough);
  }
  function finish() {
    const geo=new THREE.BufferGeometry();
    geo.setIndex(index);
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    geo.computeVertexNormals();
    parent.add(new THREE.Mesh(geo,material));
  }
  return {skin,lump,finish};
}

function shellMaterial() {
  const mat=new THREE.MeshStandardMaterial({roughness:.48,metalness:.09,vertexColors:true});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 plate;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n plate=position;');
    shader.fragmentShader='varying vec3 plate;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 p=plate*15.+2.*sin(plate.zyx*7.+plate*.39);
      float freckles=sin(p.x+sin(p.z))*sin(p.y*1.6+p.z)*cos(p.z*1.7);
      float scuff=smoothstep(.35,.76,freckles);
      float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.5);
      outgoingLight *= 1.17+.46*freckles+.11*sin(p.y*6.+sin(p.x*3.));
      outgoingLight += vec3(.036,.024,.021)*scuff+vec3(.063,.103,.15)*grazing+diffuseColor.rgb*vec3(.34,.24,.23);
      #include <opaque_fragment>
    `);
  };
  return mat;
}

// The two eye banks open in a ripple, before the shoulders lift. Anchor
// the small eyes under the brow so they don't ride away on the moving plates.
function eyes(body,shell) {
  const face=joint(body,0,1.08,4.12);
  const brow=sculpt(face,shell),lids=[],gaze=[];
  const iris=new THREE.MeshStandardMaterial({roughness:.16});
  iris.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 irisUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n irisUV=position.xy;');
    shader.fragmentShader='varying vec2 irisUV;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=irisUV;
      float r=length(p),a=atan(p.y,p.x);
      float stria=sin(93.*a+sin(43.*a+r*6.))*sin(a*39.-.7*sin(r*16.));
      float m=abs(p.x)+.31*p.y*p.y;
      vec3 amber=mix(vec3(4.5,.71,.026),vec3(.69,.032,.006),smoothstep(.24,.91,r));
      amber*=.91+.43*stria+.24*sin(209.*a+5.*r);
      amber+=vec3(2.6,.68,.054)*exp(-45.*abs(m-.215));
      amber*=1.-smoothstep(.71,.99,r);
      outgoingLight=mix(vec3(.006,.004,.013),amber,smoothstep(.183,.216,m));
      outgoingLight+=vec3(2.8)*(1.-smoothstep(.018,.137,length((p-vec2(-.27,.39))*vec2(.72,1.))));
      #include <opaque_fragment>
    `);
  };
  const lens=new THREE.SphereGeometry(1,28,18);
  for (const d of [-1,1]) {
    const lid=joint(face);
    const cover=sculpt(lid,shell);
    brow.lump(1.58*d,0,-.17,1.87,.91,.69,0x23151b,.14,18);
    brow.skin([[.15*d,-.42,.24,.13],[1.23*d,-.58,.26,.23],[2.21*d,-.5,.19,.19],
      [3.27*d,-.1,-.04,.28],[4.05*d,.47,-.28,.01]],10,0x653d35,.17);
    for (const [x,y,z,r,delay] of [[1.02,-.04,.55,.81,0],[2.23,.29,.49,.43,.24],[2.93,.12,.33,.32,.5],[1.99,-.32,.42,.25,.68]]) {
      const eye=new THREE.Mesh(lens,iris);
      eye.rotation.z=d*(r>.7 ? .29 : .13);
      face.add(eye);
      gaze.push({eye,x:d*x,y,z,r,delay:delay+(d>0 ? .12 : 0)});
      brow.lump(d*x,y,z-.19,r*1.22,r*.84,r*.43,0x100b15,.09,11);
    }
    cover.skin([[.03*d,-.18,.71,.07],[.82*d,.01,.62,.68,.51],[1.98*d,.34,.47,.86,.54],
      [3.12*d,.48,.21,.56,.52],[4.27*d,1.32,-.33,.012]],12,0x4b5143,.19);
    for (let i=0;i<6;i++) {
      const x=.53+i*.48;
      const h=.55+.19*cos(i*2.7+d);
      cover.skin([[x*d,.21,.23,.27],[(x+.29)*d,h+.16,.5,.18],
        [(x+.74)*d,h+.62+.24*sin(i+d),.66,.008]],7,0x80604a,.22);
      cover.lump(d*x,.12*x,.58-.08*x,.63,.61+.12*sin(2*i+d),.54,0x526557,.28,9);
    }
    cover.finish();
    lids.push({lid,d});
  }
  brow.skin([[0,1.47,-.64,.72],[0,.66,.23,.49],[0,.04,.68,.23],[0,-.52,.83,.009]],10,0x574138,.14);
  brow.finish();
  return (s,t,x,y,z)=>{
    const trackX=Math.tanh((s.x-x)/Math.max(3,Math.abs(s.z-z)*.61));
    const trackY=Math.tanh((s.y-y-1)/5);
    for (const {lid,d} of lids) {
      const open=smooth(t,d>0 ? .12 : 0,.92);
      lid.position.set(0,.71*open,-.23*open);
      lid.rotation.z=d*.075*open;
    }
    for (const {eye,x,y,z,r,delay} of gaze) {
      const slit=smooth(t,delay,delay+.56)*(1-.23*smooth(t,2.4,3.9)+.18*smooth(t,4.7,5.9));
      eye.visible=slit>.002;
      eye.scale.set(r,.56*r*slit,.4*r);
      eye.position.set(x+.1*r*trackX,y+.094*r*trackY,z);
      eye.rotation.y=.27*trackX;
    }
  };
}

// Growth on the shell stays rigidly rooted throughout the heave.
function outcrop(body,shell,sign,random) {
  const part=joint(body,sign*3.62,.73,-.55);
  part.rotation.z=-sign*.24;
  const {skin,lump,finish}=sculpt(part,shell);
  lump(0,0,0,3.8,1.84,4.35,0x423e37,.22,20);
  for (let i=0;i<11;i++) {
    const a=PI*i/10, x=sign*(3.25*sin(a)-.49), z=3.63*cos(a);
    lump(x,.08,z,1.21,.94,1.06,0x51534a,.25,9);
    skin([[x,.25,z,.67],[x+sign*.71,.81,z+.28,.42],[x+sign*(1.3+random()),1.35+random(),z+.5,.012]],9,0x776955,.23);
  }
  for (let i=0;i<7;i++) {
    const a=PI*i/6;
    lump(sign*(.4-3*cos(a)),.52,3.54*sin(a),1.28,1.1,1.35,0x556253,.27,10);
  }
  for (let i=0;i<27;i++) {
    const a=i*2.4,r=Math.sqrt(i/27), x=2.86*r*cos(a),z=3.63*r*sin(a);
    const y=1.61-r*r+.44*random(),h=.47+random()*.97;
    lump(x,y,z,.95+random()*.7,h,.81+random()*.63,[0x656457,0x445752,0x526158,0x747466][i%4],.32,9);
    const top=y+.84*h;
    if (i%3===0) {
      // Fingers of branching coral.
      const color=[0xe48766,0xe2bc76,0x738aab,0xae5258][i%4];
      for (let j=-3;j<=3;j++) {
        const height=.46+.64*random(),dx=.32*j,dz=random()-.5;
        skin([[x,top-.24,z,.135],[x+dx*.74,top+.25,z+dz*.7,.091],
          [x+dx,top+height,z+dz,.052],[x+dx,top+height+.07,z+dz,.002]],6,color,.14);
        for (const k of [-1,1]) {
          skin([[x+dx*.81,top+.26,z+dz*.74,.068],[x+dx+.14*k,top+.48,z+dz,.064],
            [x+dx+.16*k,top+height*.92,z+dz+.06,.01]],5,color);
        }
      }
    } else if (i%3===1) {
      // Ragged ribbon kelp.
      for (let j=-3;j<=3;j++) {
        const rows=[],h=.94+1.05*random();
        for (let k=0;k<=8;k++) {
          const u=k/8;
          rows.push([x+.23*j*u+.24*u*sin(5*u+i),top-.21+h*u,z+.24*cos(j+i)*u,
            .026+.112*sin(PI*u),.031]);
        }
        skin(rows,5,j%2 ? 0x879735 : 0x557c3f,.21);
      }
    } else {
      for (let j=0;j<18;j++) {
        const dx=x+.51*cos(j*2.4)*Math.sqrt(j/18),dz=z+.49*sin(j*2.4)*Math.sqrt(j/18);
        const size=.072+.116*random(),y=top+.1;
        skin([[dx,top-.24,dz,1.44*size],[dx,y+size,dz,.91*size],
          [dx,y+size,dz,.58*size],[dx,y-.04,dz,.29*size,.29*size,.06]],7,0xd5be94,.12);
      }
    }
  }
  finish();

}

// Anchor the feeding ledge in the buried pose. It rides the shell when it rises.
function crownClam(body,shell) {
  const ledge=joint(body),site=places.crownClam;
  ledge.quaternion.setFromEuler(new THREE.Euler(den.pitch,0,den.roll,'YXZ')).invert();
  ledge.position.set(site.x-den.x,site.y-den.y+den.burial,site.z-den.z).applyQuaternion(ledge.quaternion);
  const rock=sculpt(ledge,shell);
  rock.lump(0,-.87,0,1.12,.62,.92,0x405e56,.21,14);
  for (let i=0;i<36;i++) {
    const a=2.4*i,r=.77+.14*sin(i*8.13),x=r*cos(a),z=.81*r*sin(a),h=-.37+.14*cos(i*4.2);
    const size=.07+.038*sin(i*.88);
    rock.skin([[x,-.69,z,size*1.6],[x,h,z,size],[x,h+.012,z,size*.68],
      [x,h-.078,z,size*.44,size*.44,.05]],9,i%3 ? 0xb28b64 : 0xe9c995,.18);
  }
  rock.finish();
  const clam=joint(ledge);
  clam.rotation.set(.26,-.36,0);
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.36});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 valve;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n valve=position;');
    shader.fragmentShader='varying vec3 valve;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 uv=valve.xz*vec2(35.,46.)+sin(valve.zx*26.+valve.y*12.)*.48;
      float dots=smoothstep(.65,.94,sin(uv.x*3.)*cos(uv.y*3.+sin(uv.x)));
      float veins=.5+.5*sin(uv.x*4.+sin(uv.y*1.5)+3.*sin(uv.x+uv.y));
      float flesh=smoothstep(.08,.38,diffuseColor.b-diffuseColor.r);
      outgoingLight+=diffuseColor.rgb*(.16+flesh*(.22+.35*veins));
      outgoingLight+=flesh*dots*vec3(.26,.88,1.12);
      #include <opaque_fragment>
    `);
  };
  // Two fluted limestone valves with a folded, spotted blue mantle inside each lip.
  const valves=[];
  for (const side of [-1,1]) {
    const pos=[],rgb=[],index=[];
    for (let i=0;i<=96;i++) {
      const a=PI*(i/96-.5),u=sin(a),span=cos(a),x=.76*u;
      const rib=cos(17.5*u+.49*sin(8*u)+side*.5);
      const edge=span*(1+.19*rib+.034*sin(56*u));
      const lip=.41+.072*rib+.046*sin(8*u+side);
      const slit=.103*Math.exp(-((u+.31)**2)*32);
      const rows=[[0,.014,0x342948],[.37,.19,0x786952],[.46,.33,0xaf8a64],
        [.48,.37,0xfce6ad],[.44,.4,0xfff0cc],[.39,.38,0x47385c],[.42,.405,0x2d399f],
        [.4,.435,0x36efff],[.33,.463,0x1558df],[.21,.48,0x049ec5],
        [.09+slit,.45,0x59ffef],[.04+slit,.415,0x1860a2],[slit,.38,0x0a365f],[0,.33,0x101631]];
      for (let j=0;j<rows.length;j++) {
        const [width,height,color]=rows[j],k=pos.length/3,m=rows.length;
        const y=height+(lip-.41)*Math.min(1,height*2.7,width*4);
        pos.push(x,y*(.65+.35*span),side*width*edge);
        const c=new THREE.Color(color).multiplyScalar((.8+.19*rib)*(.53+.47*span));
        rgb.push(c.r,c.g,c.b);
        if (i && j) index.push(k-m-1,k-m,k,k-m-1,k,k-1);
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setIndex(index);
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    geo.computeVertexNormals();
    const valve=new THREE.Mesh(geo,mat);
    valve.position.y=-.34;
    clam.add(valve);
    valves.push(valve);
  }
  return (s,t)=>{
    const lift=s.gathered.crownClam===undefined ? 0 : (s.elapsed-s.gathered.crownClam)/.6;
    clam.visible=lift<1;
    if (!clam.visible) return;
    const close=Math.max(t>=0 ? 1 : s.stir,smooth(lift,0,.26));
    for (const valve of valves) valve.scale.z=.97+.03*sin(s.elapsed*2.7)-.81*close;
    clam.position.y=.79*smooth(lift,.17,1);
    clam.scale.setScalar(1-smooth(lift,.55,1));
  };
}

function siphon(body,shell) {
  const mantle=joint(body,0,.4,-.92);
  const {skin,finish}=sculpt(mantle,shell);
  skin([[0,-2,0,.2],[0,0,0,3,3.15],[0,2,0,2.77,3.1],[0,4.3,-.48,2.32,2.96],
    [0,6.37,-1.23,1.77,2.2],[0,7.64,-2.14,.91,1.35],[0,8.52,-3.3,.04]],32,0xc64649,.14);
  for (let i=0;i<17;i++) {
    const a=(i-8)*.21;
    const x=sin(a),z=cos(a);
    skin([[2.89*x,.41,3.05*z,.18],[2.67*x,2.65,3.18*z-.21,.19],
      [2.26*x,4.56,2.94*z-.52,.11],[1.68*x,6.43,2.25*z-1.3,.073],
      [.8*x,7.69,1.32*z-2.21,.01]],7,i%3 ? 0x842d45 : 0xf09462);
  }
  for (const d of [-1,1]) {
    skin([[1.97*d,3.33,-.91,.15],[2.85*d,4.9,-1.1,.86,.37],[3.23*d,6.37,-1.65,1.07,.42],
      [2.31*d,7.33,-2.35,1.31,.5],[.57*d,8.22,-3,.39,.45],[.03*d,8.57,-3.2,.01]],14,0xa12f43,.18);
  }
  finish();
  const spots=new THREE.MeshStandardMaterial({vertexColors:true,emissive:0xff421a});
  const pores=sculpt(mantle,spots);
  for (let i=0;i<9;i++) {
    const a=(i-4)*.43;
    for (let j=0;j<11;j++) {
      const h=j*.41,r=.054+.062*sin(j*PI/11);
      pores.lump((2.83-h*.23)*sin(a),2.08+h,(3.27-h*.21)*cos(a)-.04-h*.22,r,r*1.45,r,0xffcb71,0,5);
    }
  }
  pores.finish();
  return (t,rise,jet)=>{
    const pulse=.065*sin(4.3*t)+.18*smooth(t,7.75,8.38)-.24*jet;
    mantle.scale.set(1+pulse,1-pulse*.54,1+pulse);
    mantle.rotation.x=-.54+.46*rise-.84*jet+.046*sin(t*1.76);
    spots.emissiveIntensity=rise*(1.65+3.1*pulse);
  };
}

function forelimb(body,shell,d) {
  const arm=joint(body,4.52*d,-.24,.38);
  const {skin,finish}=sculpt(arm,shell);
  skin([[0,0,0,.73],[2.12*d,.46,.61,1.15],[4*d,1.06,1.48,.78],
    [4.57*d,1.14,1.89,.9],[4.12*d,1.15,3.5,.67],[3.32*d,1.47,4.76,.94]],13,0x68423a,.2);
  for (let i=0;i<5;i++) {
    const x=(4.34-i*.18)*d,z=2.06+i*.57;
    skin([[x,1.55,z,.37],[x+.54*d,2.14,z,.22],[x+1.1*d,2.62,z+.12,.013]],8,0x977955,.2);
  }
  finish();
  const hand=joint(arm,3.25*d,1.47,4.69);
  const palm=sculpt(hand,shell);
  const jaws=[];
  if (d<0) {
    palm.lump(-.52,.38,0,1.87,2.14,1.4,0x8c4a31,.22,17);
    for (let j=0;j<7;j++) {
      const y=j*.59-1.6;
      palm.skin([[-1,y,.22,.52],[-2.08,y+.44,.37,.45],[-2.88,y+.87,.45,.02]],8,0xc58249,.16);
    }
    for (const k of [-1,1]) {
      const jaw=joint(hand,.15,.29+k*.55,.09);
      const digit=sculpt(jaw,shell);
      digit.skin([[-.24,.4*k,0,1.19],[.94,1.16*k,.47,.86],[2.34,1.5*k,.81,.62],
        [3.42,1.12*k,1.12,.42],[4.13,.53*k,1.39,.24],[4.41,-.19*k,1.51,.01]],14,0xb56136,.13);
      for (let j=0;j<7;j++) {
        const x=1.21+j*.38,y=k*(.48+.38*sin(j*.44)),z=x*.35;
        digit.skin([[x,y,z,.22],[x+.05,y-k*.23,z,.15],[x+.22,y-k*(j%2 ? .4 : .62),z+.11,.006]],7,0xf3cb90);
      }
      digit.finish();
      jaws.push({jaw,k});
    }
  } else {
    palm.lump(0,0,0,1.21,1.02,1.23,0x6a3641,.21,14);
    for (let k=-1;k<=1;k++) {
      const jaw=joint(hand,k*.5,.35*k,.53);
      const digit=sculpt(jaw,shell);
      digit.skin([[0,0,0,.48],[1.08,1.3,1,.48],[.96,2.6,1.75,.34],
        [.26,3.27,2.28,.21],[-.96,3.2,2.57,.013]],11,0xa96850,.17);
      for (let i=0;i<5;i++) {
        const y=.97+.33*i;
        digit.skin([[.96,y,.33+y*.61,.18],[.46,y-.12,.43+y*.61,.111],[.13,y-.51,.54+y*.61,.01]],7,0xd4b886);
      }
      digit.lump(.94,1.47,1.18,.54,.56,.58,0x723638,.16);
      digit.finish();
      jaws.push({jaw,k});
    }
  }
  palm.finish();
  return (t,rise,jet)=>{
    // Drag the heavy claws out behind the chest, with different lag per side.
    arm.rotation.x=(1-smooth(t,2.1+d*.26,5.08+d*.31))*1.34+.06*sin(t*1.9+d);
    arm.rotation.z=d*(-.22+.3*rise+.12*sin(t*2.08+d));
    arm.rotation.y=d*(-.21+1.61*jet);
    hand.rotation.x=-.19+.23*sin(t*1.72+d);
    hand.rotation.z=d*(.27*sin(t*1.5)+.15);
    for (const {jaw,k} of jaws) {
      jaw.rotation.z=d<0 ? k*(.17+.28*sin(2.84*t)) : 1.26*k+.49+.39*sin(2.37*t+k*.73);
      jaw.rotation.x=d<0 ? 0 : .37*k+.3*sin(t+k);
    }
  };
}

// Feet remain on the actual local sand during the heave and take turns
// finding new footholds during the sideways scuttle.
function leg(root,body,shell,d,i) {
  const thigh=joint(root), shin=joint(root);
  const a=sculpt(thigh,shell,5), b=sculpt(shin,shell,10);
  // Wide load-bearing merus, overlapping shin armour and a curved dactyl.
  a.skin([[0,0,0,1.04],[0,.2,0,1.26],[0,.45,0,1.29],[0,.77,0,.92],[0,1,0,.83]],13,0x714234,.15);
  for (let j=0;j<4;j++) {
    const h=.19+j*.19;
    a.skin([[0,h,0,.55],[1.08*d,h+.06,0,.34],[1.81*d,h+.14,0,.009]],8,0xad7542);
  }
  a.finish();
  b.lump(0,0,0,1.07,.113,1.09,0x472d2b,.14,12);
  b.skin([[0,0,0,.89],[.28*d,.21,0,.96],[.44*d,.55,0,.65],[.42*d,.72,0,.47],
    [.32*d,.87,0,.32],[.16*d,.955,0,.19],[0,1,0,.015]],13,0x4c302d,.12);
  for (let j=0;j<3;j++) {
    const h=.049+j*.203,r=1.08-j*.176,x=d*(.11+.17*j);
    b.skin([[x,h-.04,0,r*.75],[x,h+.043,0,r],[x+.11*d,h+.17,0,.9*r],
      [x+.13*d,h+.198,0,.95*r],[x+.14*d,h+.219,0,.72*r]],12,j%2 ? 0x7d4835 : 0x925439,.16);
    b.skin([[x+.7*r*d,h+.058,0,.35],[x+1.26*r*d,h+.135,0,.219],
      [x+1.68*r*d,h+.116,0,.008]],8,0xce8551,.15);
  }
  b.finish();
  const axes=new THREE.Matrix4(),axis=v(),cross=v(),outward=v();
  function align(bone,start,end) {
    const dir=end.clone().sub(start);
    bone.position.copy(start);
    bone.scale.y=dir.length()/(bone===thigh ? 5 : 10);
    // Keep the outside edge of each plate facing out as the joint bends.
    dir.normalize();
    cross.crossVectors(outward,dir).normalize();
    axis.crossVectors(dir,cross);
    bone.quaternion.setFromRotationMatrix(axes.makeBasis(axis,dir,cross));
  }
  return (p)=>{
    const {rise,jet,step,t,yaw}=p;
    const plant=.03+i*.105+(d>0 ? .19 : 0);
    const stride=smooth(step,plant,plant+.41),lift=sin(PI*stride);
    const hip=v(d*3.1,-.28,1.2-1.31*i).applyEuler(body.rotation).add(p);
    const knee=v(d*(6.33+i*.77),-1.34+rise*(2.76+sin(2.14*i))+.81*lift,1.42-2.37*i-4*jet)
      .applyAxisAngle(up,yaw).add(p);
    const foot=v(den.x+d*(11.7-i*.59)-3.6*stride,0,den.z+4.89-i*4.76+2*stride);
    foot.y=Math.max(ground(foot.x,foot.z),trenchSand(foot.x,foot.z))-.16+1.44*lift;
    knee.y-=1.51*(1-smooth(rise,0,.29));
    foot.y=Math.min(foot.y,knee.y-2.7);
    foot.lerp(v(5.41*d,-3+sin(t+i),-9-i).applyAxisAngle(up,yaw).add(p),jet);
    outward.set(1,-.28*d,.42).applyAxisAngle(up,yaw);
    align(thigh,hip,knee);
    outward.set(1,0,0).applyAxisAngle(up,yaw);
    // The buried ends stay full-length until the last part of the lift.
    const span=knee.distanceTo(foot);
    if (span<9.5 && rise<1) foot.sub(knee).setLength(span+(9.5-span)*(1-rise)).add(knee);
    align(shin,knee,foot);
  };
}

const jawY=-1.69;
function maw(body,shell) {
  const mouth=joint(body,0,jawY,3.8);
  const gums=sculpt(mouth,shell);
  gums.lump(0,0,0,2.38,2.15,.84,0x781f31,.15,26);
  gums.lump(0,0,.39,1.88,1.77,.57,0x11091b,.05,30);
  for (let ring=0;ring<2;ring++) {
    const n=ring ? 21 : 33;
    for (let i=0;i<n;i++) {
      const a=i*tau/n+ring*.18,c=cos(a),s=sin(a),r=1.86-ring*.57;
      const end=r-.57-.18*cos(9*a),z=.64+ring*.24;
      gums.skin([[r*c,r*s,z,.17],[(r-.17)*c,(r-.17)*s,z+.32,.124],
        [end*c,end*s,z+.55,.009]],8,0xffddb0,.09);
    }
  }
  gums.finish();
  const beaks=[];
  for (const k of [-1,1]) {
    const beak=joint(mouth,0,k*.59,1.12);
    const tip=sculpt(beak,shell);
    tip.skin([[0,.04*k,-.47,.66,.42],[0,0,.26,.56,.27],[0,-.17*k,.62,.31,.23],
      [0,-.64*k,.85,.025]],14,0x201822);
    tip.finish();
    beaks.push({beak,k});
  }
  return t=>{
    const opening=smooth(t,2.41,4.66);
    mouth.scale.set(1,.86+.14*opening,1);
    for (const {beak,k} of beaks) beak.rotation.x=k*(.34*cos(4.66*t)-.18);
  };
}

// A single flexible sweep for each arm, with the sucker rings attached in
// its moving cross-section frame. Keep the buffers between frames.
function tentacle(body,shell,d,i) {
  // Roots fan out around the throat, outside both rows of teeth. Curl in
  // the distal half only, so the sucking discs also clear the rim on launch.
  const a=-1.04+i*.462,rx=3.19*cos(a),ry=3.19*sin(a);
  const side=joint(body,d*rx,jawY+ry,3.39-.16*i);
  const {skin,lump,finish}=sculpt(side,shell);
  const rows=[],length=6.75-.19*i;
  const radius=u=>.056+.503*Math.pow(1-u,1.26);
  for (let j=0;j<=36;j++) {
    const u=j/36,r=radius(u);
    rows.push([0,-u*length,0,j===36 ? .004 : r,r*.84]);
  }
  skin(rows,12,i%2 ? 0x983f5a : 0x793651,.09);
  for (let j=0;j<20;j++) {
    const u=(j+1)/22,r=radius(u),y=-u*length;
    for (const k of [-1,1]) {
      const x=r*k*.41;
      skin([[x,y,r*.54,r*.29],[x,y,r*.91,r*.33],[x,y,r*.99,r*.27],
        [x,y,r*.97,r*.19,r*.19,.68],[x,y,r*.84,.004,.004,.018]],8,0xda9487);
    }
    lump(r*.93*d,y,0,r*.105,r*.17,r*.17,0xadddea,0,4);
  }
  finish();
  const mesh=side.children[0],geo=mesh.geometry,attr=geo.attributes.position;
  mesh.frustumCulled=false;
  const bind=attr.array.slice(),points=Array.from({length:38},()=>v());
  const across=points.map(()=>v()),front=points.map(()=>v()),dir=v();
  const move=v(),tmp=v();
  return (t,rise,jet)=>{
    const spread=smooth(t,2.61+i*.12,5.54);
    const buried=1-smooth(t,2.26+i*.17,4.52+i*.16);
    const phase=t*(1.71+.143*i)+1.79*i+d;
    for (let j=0;j<points.length;j++) {
      const u=j/36, wave=sin(phase-6*u),curl=smooth(u,.41,1);
      const x=u*(.68+1.57*i+.43*spread)+curl*1.44*wave;
      const y=-u*length*(.92-i*.157)+curl*(1.38+1.35*cos(phase-6*u))-4.9*u*buried;
      const z=(1-Math.exp(-7*u))*(1.79+.1*i)+u*(.71+1.34*wave-2.2*buried)-jet*u*9.5;
      points[j].set(x*d,y,z);
    }
    for (let j=0;j<37;j++) {
      dir.subVectors(points[j+1],points[Math.max(0,j-1)]).normalize();
      across[j].set(-dir.y,dir.x,0).normalize();
      if (j && across[j].dot(across[j-1])<0) across[j].negate();
      front[j].crossVectors(dir,across[j]);
    }
    for (let k=0;k<bind.length;k+=3) {
      const u=THREE.MathUtils.clamp(-bind[k+1]/length*36,0,35.999),j=Math.floor(u);
      move.copy(points[j]).lerp(points[j+1],u-j)
        .addScaledVector(tmp.copy(across[j]).lerp(across[j+1],u-j),bind[k])
        .addScaledVector(tmp.copy(front[j]).lerp(front[j+1],u-j),bind[k+2]);
      move.toArray(attr.array,k);
    }
    attr.needsUpdate=true;
    geo.computeVertexNormals();
  };
}

function sediment(parent,random) {
  // A soft contact stain follows the slope, even after the rock leaves.
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=96;
  const ctx=canvas.getContext('2d'),wash=ctx.createRadialGradient(48,48,0,48,48,48);
  wash.addColorStop(0,'white');
  wash.addColorStop(.47,'rgba(255,255,255,.55)');
  wash.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=wash;
  ctx.fillRect(0,0,96,96);
  const map=new THREE.CanvasTexture(canvas);
  const bed=new THREE.PlaneGeometry(27,20,48,36).rotateX(-PI/2).translate(den.x,0,den.z);
  const points=bed.attributes.position;
  for (let i=0;i<points.count;i++) {
    const x=points.getX(i),z=points.getZ(i);
    points.setY(i,Math.max(ground(x,z),trenchSand(x,z))+.094);
  }
  const shade=new THREE.MeshStandardMaterial({map,transparent:true,color:0x011023,depthWrite:false});
  parent.add(new THREE.Mesh(bed,shade));
  // Uneven, feathered plumes from the footfalls and the leading shell lip.
  // Dust is emitted in world space so it lags behind the rising mass.
  const mist=canvas.cloneNode(),brush=mist.getContext('2d');
  for (let i=0;i<78;i++) {
    const x=random()*56+20,y=random()*56+20,r=8+random()*12;
    brush.globalAlpha=.12+.22*random();
    brush.drawImage(canvas,x-r,y-r,2*r,2*r);
  }
  const plume=new THREE.CanvasTexture(mist);
  const clouds=[];
  for (const [size,count,drape] of [[6.5,145,false],[3.3,124,true],[.125,660,true]]) {
    const geo=new THREE.BufferGeometry(),dust=[];
    for (let i=0;i<count;i++) {
      const a=i*2.4,r=drape ? 3.65+random()*3.6 : 5.57+6.6*random();
      const x=den.x+r*cos(a),z=den.z+r*sin(a)*.59;
      const delay=drape ? 1.94+random()*2.2 : 1.02+random()*2.33;
      const shed=drape ? .55+smooth(delay,1.91,4.14)*5.87+1.49*random() : 0;
      dust.push({x,y:Math.max(trenchSand(x,z),ground(x,z))+shed,z,a,lift:.63+random()*4.43,delay});
    }
    const position=new THREE.BufferAttribute(new Float32Array(count*3),3);
    geo.setAttribute('position',position);
    const opacity=new THREE.BufferAttribute(new Float32Array(count*4).fill(1),4);
    geo.setAttribute('color',opacity);
    const mat=new THREE.PointsMaterial({map:size>1 ? plume : map,size,vertexColors:true,
      color:size>1 ? 0x657a70 : 0xc3b38f,transparent:true,depthWrite:false});
    const cloud=new THREE.Points(geo,mat);
    cloud.frustumCulled=false;
    parent.add(cloud);
    clouds.push(t=>{
      cloud.visible=t>1 && t<10;
      if (!cloud.visible) return;
      mat.opacity=(size>1 ? .34 : .68)*smooth(t,1.04,2.7)*(1-smooth(t,4.17,8.52));
      dust.forEach(({x,y,z,a,lift,delay},i)=>{
        const u=t-delay;
        opacity.setW(i,smooth(u,0,drape ? .22 : .54));
        if (u<=0) { position.setXYZ(i,x,den.y-12,z);return; }
        const drift=1-Math.exp(-u*.87),wash=.74*sin(a*7+u)*drift;
        const height=drape ? .61*drift-.82*u*u : lift*drift-.125*u;
        position.setXYZ(i,x+cos(a)*(drift*2.3+u*.44)+wash,y+height,z+sin(a)*(drift*2.3+u*.46));
      });
      position.needsUpdate=opacity.needsUpdate=true;
    });
  }
  return (t,rise)=>{
    shade.opacity=.49-.29*rise;
    for (const update of clouds) update(t);
  };
}

export function createAbyssal(root) {
  let seed=978184;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const group=joint(root),body=joint(group);
  group.name='Abyssal crab';
  group.visible=false;
  const shell=shellMaterial();
  const core=sculpt(body,shell);
  core.lump(0,-.45,0,5.3,2.4,4.14,0x522837,.12,22);
  for (let j=0;j<6;j++) core.lump(0,-.8-j*.39,1.16,4.61-j*.36,.68,2.91-j*.13,0x743c41,.15,16);
  for (const d of [-1,1]) {
    // Muscular collar carries the eight tentacle bases below the carapace.
    core.skin([[.32*d,-2.16,1.98,.8],[1.08*d,-3.39,2.39,1.04],
      [1.73*d,-4.14,3.14,.91],[2.67*d,-3.16,3.12,.96],[3.07*d,-2.08,2.94,.97],
      [3.34*d,-.94,2.83,1.02],[3.81*d,-.4,1.56,1.01]],15,0x63263b,.12);
  }
  core.finish();
  const gaze=eyes(body,shell);
  const clam=crownClam(body,shell);
  const parts=[siphon(body,shell),maw(body,shell)],legs=[];
  for (const d of [-1,1]) {
    outcrop(body,shell,d,random);
    parts.push(forelimb(body,shell,d));
    for (let i=0;i<4;i++) {
      parts.push(tentacle(body,shell,d,i));
      legs.push(leg(group,body,shell,d,i));
    }
  }
  const silt=sediment(group,random);
  return (p,s)=>{
    group.visible=!!p && Math.hypot(p.x-s.x,p.z-s.z)<68;
    if (!group.visible) return;
    const {rise,jet}=p,t=Math.max(0,p.t);
    body.position.copy(p);
    // Buried nose-up, the shell, eyes, mantle and arms lift together.
    const pitch=den.pitch*(1-rise)-.18*jet+.039*rise*sin(t*2.4);
    body.rotation.set(pitch,p.yaw,.071*sin(t*2.38)*rise+den.roll*(1-rise),'YXZ');
    clam(s,p.t);
    gaze(s,p.t<0 ? s.stir*.32 : t+.32,p.x,p.y,p.z);
    for (const update of parts) update(t,rise,jet);
    for (const update of legs) update(p);
    silt(t,rise);
  };
}
