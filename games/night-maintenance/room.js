import * as T from './vendor/three.module.min.js';
import { clamp } from './shift.js';
import { roundArt } from './rounds.js';
const W=1672,H=941,D=W/2, mid=H/2;
const createGroup = (parent,x=0,y=0,z=0) => {
  const g=new T.Group(); g.position.set(x,y,z); parent.add(g); return g;
};
function clothTexture(type) {
  const c=document.createElement('canvas');
  c.width=1024; c.height=type==='ties'?80:576;
  const g=c.getContext('2d');
  if(type==='tile') {
    g.fillStyle='#504b3a'; g.fillRect(0,0,c.width,c.height);
    for(let i=0;i<16;i++) for(let j=0;j<9;j++) {
      const x=i*64,y=j*64, light=g.createLinearGradient(x,y,x+62,y+62);
      light.addColorStop(0,'#42645a');light.addColorStop(.04,'#2d4d47');light.addColorStop(1,'#1b3934');
      g.fillStyle=light;g.fillRect(x+1,y+1,63,63);
      g.fillStyle='#cad8bb4d';g.fillRect(x+2,y+2,59,1);
    }
    const fade=g.createRadialGradient(113,169,22,203,251,850);
    fade.addColorStop(0,'#e1a85944');fade.addColorStop(.4,'#0d191952');fade.addColorStop(1,'#000508cc');
    g.fillStyle=fade;g.fillRect(0,0,1024,576);
  } else if (type==='blind') {
    const grad=g.createLinearGradient(0,0,1024,70);
    ['#443022','#907956','#73634c','#564b39','#322c22'].forEach((col,i)=>grad.addColorStop(i/4,col));
    g.fillStyle=grad; g.fillRect(0,0,1024,576);
    g.fillStyle='#100e0b26';
    for(let x=0;x<1024;x+=3)g.fillRect(x,0,1,576);
    for(let y=0;y<576;y+=3)g.fillRect(0,y,1024,1);
    g.fillStyle='#292114';g.fillRect(0,565,1024,11);
    g.fillStyle='#ab8c5c';g.fillRect(0,566,1024,2);
  } else {
    const grad=g.createLinearGradient(0,10,0,70);
    for(const [v,col] of [[0,'#090605'],[.12,'#77614b'],[.23,'#30241e'],[.67,'#100d0b'],[.9,'#231c15'],[1,'#050504']]) grad.addColorStop(v,col);
    g.fillStyle=grad;g.fillRect(0,10,1024,60);
    g.fillStyle='#73635288';
    for(let x=1;x<1024;x+=11)g.fillRect(x,21,3,36);
    g.fillStyle='#110e0d';g.fillRect(470,0,110,80);g.strokeStyle='#826d50';g.lineWidth=3;g.strokeRect(480,6,90,63);
    g.fillStyle='#483b30';g.fillRect(497,24,55,26);
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map;
}
export async function createRoom(canvas, notify) {
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'low-power'});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,2,9000);
  scene.background=new T.Color(0x070806);
  const maps={},loader=new T.TextureLoader();
  // Keep the office and the current job resident on the phone.
  const sets={
    0:[],406:['tools','hall','rad','bare','breach','silent','shadow','tv','kit'],
    312:['back','side','curtain','marks','warden','grin','kit','mirror-projection','mirror-glass'],
    101:['ceiling','middle','far','cellar','kit'],102:['cab','lift','landing','wraith'],
    103:['patrol','feed','wraith','cab','laundry'],409:['tenant','demon'],
    512:['pipes','reach','kit'],617:['tools','vent','unsealed','bundle','thyme','kit'],
    104:['breaker','laundry','dark','wraith']
  };
  for(const name of new Set(['office',...Object.values(sets).flat()])) {
    const tex=maps[name]=new T.Texture();
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  }
  let current=-1;
  function prepare(job) {
    if(current===job)return;
    const needed=['office',...sets[job]];
    for(const name of sets[current]||[])if(!needed.includes(name)) {
      maps[name].dispose();maps[name].image=null;
    }
    current=job;
    const missing=needed.filter(name=>!maps[name].image);
    if(!missing.length)return;
    let loaded=0;notify(0,missing.length);
    return Promise.all(missing.map(async name=>{
      const url=(name.startsWith('mirror-')?'reference/':'art/')+name+'.png';
      const image=await loader.loadAsync(url);
      maps[name].image=image.image;maps[name].needsUpdate=true;
      notify(++loaded,missing.length);
    }));
  }
  await prepare(0);
  for (const t of ['tile','blind','ties']) maps[t]=clothTexture(t);
  const surfaces=new Set(),mats=new Set();
  function plane(parent,key,w,h,x=0,y=0,z=0,uv=null,alpha=false) {
    const geo=new T.PlaneGeometry(w,h);surfaces.add(geo);
    if(uv) {
      const [u,v,a,b]=uv,attr=geo.attributes.uv;
      for(let i=0;i<4;i++)attr.setXY(i,u+a*attr.getX(i),1-v-b*(1-attr.getY(i)));
    }
    const mat=new T.MeshBasicMaterial({map:maps[key]||null,color:typeof key==='number'?key:0xffffff,
      side:T.DoubleSide,transparent:alpha,alphaTest:alpha?0.035:0,depthWrite:true});
    mats.add(mat);const item=new T.Mesh(geo,mat);parent.add(item);item.position.set(x,y,z);return item;
  }
  function section(parent,key,x,y,w,h,z=0) {
    return plane(parent,key,w,h,x+w/2-D,mid-y-h/2,z,[x/W,y/H,w/W,h/H]);
  }
  function tool(parent,i,size,x,y,z) {
    const pivot=createGroup(parent,x,y,z);
    const [u,v]=[[.119,.129],[.075,.106],[.5,.18],[.5,.978]][i];
    plane(pivot,'kit',size,size,(.5-u)*size,(v-.5)*size,0,[i%2*.5,Math.floor(i/2)*.5,.5,.5],true);
    return pivot;
  }
  // Single camera and stable work positions. Nearby props stand off their plates.
  const stations=createGroup(scene,0,0,-D);
  const background=plane(stations,'office',W,H);
  const rad=createGroup(stations), wardrobe=createGroup(stations), floor=createGroup(stations);
  const wrench=tool(rad,0,934,620-D,mid-450,10);
  const drop=plane(rad,0xd3c6a9,6,12,580-D,0,3,null,true);
  const rippleGeo=new T.RingGeometry(0.9,1,36);surfaces.add(rippleGeo);
  const ripple=new T.Mesh(rippleGeo,new T.MeshBasicMaterial({transparent:true,color:0xffe6bf}));
  mats.add(ripple.material);rad.add(ripple);ripple.position.set(584-D,mid-740,2);
  const cross=tool(floor,3,492,-28,mid-620,6);
  const shadow=tool(floor,3,308,-28,mid-620,2);
  shadow.rotation.z=-1.24;shadow.scale.x=.27;
  shadow.children[0].material.color.set(0x160b00);shadow.children[0].material.opacity=.8;
  function restraint(parent,x,y,k) {
    const root=createGroup(parent,x-D,mid-y,1);
    const bottom=plane(root,'ties',264*k,29*k,0,0,2,null,true);
    const top=plane(root,'ties',264*k,29*k,0,151*k,2,null,true);
    const bell=tool(root,2,227*k,18*k,-8*k,3);
    return (s,t)=>{
      const bz=s.broken&&!s.pinned;
      root.visible=!bz||parent===rad; bottom.visible=s.ties>0;top.visible=s.ties===2;
      if(s.action==='tie') {
        const part=s.ties===1?top:bottom;
        part.visible=true;part.scale.x=.12+.88*s.progress;
      } else top.scale.x=bottom.scale.x=1;
      bell.visible=s.bell;bell.rotation.z=Math.sin(t*12)*(bz?.58:s.work===1?.2:.023);
    };
  }
  const closet=restraint(wardrobe,838,531,1);
  const distant=restraint(rad,1317,271,.154);
  const slit=plane(rad,0x0b0805,7,229,1317-D,mid-258,1);
  // The unlit plate supplies the exact fixtures for either laundry circuit.
  const blackout=plane(stations,'dark',W,H,0,0,.4,null,true);
  const fadeCanvas=document.createElement('canvas');
  fadeCanvas.width=256;fadeCanvas.height=128;
  const g=fadeCanvas.getContext('2d');
  const grad=g.createLinearGradient(0,0,256,0);
  grad.addColorStop(0,'white');grad.addColorStop(.38,'white');grad.addColorStop(.44,'black');
  g.fillStyle=grad;g.fillRect(0,0,256,128);
  const fade=maps.fade=new T.CanvasTexture(fadeCanvas);
  blackout.material.alphaMap=fade;
  const loose=plane(stations,'ties',152,22,537-D,mid-393,3,null,true);
  loose.rotation.z=1.48;
  const leftTie=section(stations,'thyme',703,477,43,188,2);
  const rightTie=section(stations,'thyme',1001,517,38,151,2);
  const extraWrench=tool(stations,0,825,0,0,10);
  const ripple2=new T.Mesh(rippleGeo,new T.MeshBasicMaterial({transparent:true,color:0xffe6bf}));
  mats.add(ripple2.material);stations.add(ripple2);
  const water=plane(stations,0xd3e5e9,3,7,0,0,3,null,true);
  const watcher=plane(stations,'wraith',400,800,0,0,4,null,true);
  const beads=createGroup(stations);
  const beadGeo=new T.SphereGeometry(3.7,10,7);
  surfaces.add(beadGeo);
  const beadColors=[];
  for(let i=0;i<beadGeo.attributes.normal.count;i++) {
    const n=beadGeo.attributes.normal;
    const l=clamp(.65*n.getY(i)+.7*n.getZ(i)-.23*n.getX(i),0,1);
    beadColors.push(.035+.4*l**3,.009+.136*l**3,.003+.043*l**3);
  }
  beadGeo.setAttribute('color',new T.Float32BufferAttribute(beadColors,3));
  const amber=new T.MeshBasicMaterial({vertexColors:true});mats.add(amber);
  for(let i=0;i<32;i++) {
    const a=2*Math.PI*i/32,bead=new T.Mesh(beadGeo,amber);
    bead.position.set(13*Math.sin(a),56*Math.cos(a)-53,1.8*Math.sin(a));
    beads.add(bead);
  }
  const top=createGroup(stations,662-D,mid-712,7);
  const topGeo=new T.LatheGeometry([[0,0],[4,2],[6,13],[37,44],[39,51],[33,59],[6,66],[6,81],[0,81]].map(p=>new T.Vector2(...p)),28);
  const colors=[],vtx=topGeo.attributes.position;
  for(let i=0;i<vtx.count;i++) {
    const y=vtx.getY(i),col=new T.Color(y===51?0x702d19:y===44?0xffd989:0xbe7c3c);
    col.multiplyScalar(.45+.32*Math.sin(i*.68)+.15*Math.sin(i*2.7));colors.push(col.r,col.g,col.b);
  }
  topGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3));surfaces.add(topGeo);
  const wood=new T.MeshBasicMaterial({vertexColors:true});mats.add(wood);
  const spinner=new T.Mesh(topGeo,wood);top.add(spinner);
  function details(s,t,halfWidth) {
    const lost=s.result==='lost', cellar=s.room==='cellar', pipes=s.room==='pipes', vent=s.room==='vent';
    blackout.visible=s.room==='laundry'&&!!s.off&&!lost;
    fade.repeat.x=s.off===2?-1:1;fade.offset.x=s.off===2?1:0;
    loose.visible=vent&&s.cover&&s.phase<4;
    leftTie.visible=vent&&s.phase===3&&!!(s.work&1)&&!lost;
    rightTie.visible=vent&&s.phase===3&&!!(s.work&2)&&!lost;
    extraWrench.visible=(cellar&&s.action==='valve')||(pipes&&['red','blue','trap'].includes(s.action));
    if(extraWrench.visible) {
      const [x,y]=cellar?[260,470]:s.action==='trap'?[804,465]:[s.action==='red'?438:1289,354];
      extraWrench.position.set(x-D,mid-y,10);extraWrench.rotation.z=.12-.76*s.progress;
    }
    const dripping=cellar&&s.work<2;
    water.visible=dripping;
    ripple2.visible=(dripping||pipes&&s.pulse>0)&&!lost;
    if(dripping) {
      const [x,y,k]=[[590,727,1],[763,589,.47],[845,555,.32],[763,589,.47]][s.phase],f=(s.tick%52)/52;
      water.position.set(x-D,mid-y+477*k*(1-f*f),2);
      water.scale.set(k,k,1);water.material.opacity=.53;
      ripple2.position.set(x-D,mid-y,2);ripple2.scale.set(82*f*k,16*f*k,1);
      ripple2.material.opacity=1-f;
    } else if(pipes) {
      ripple2.position.set((s.side===-1?436:1286)-D,mid-354,2);
      ripple2.scale.setScalar(138-102*s.pulse);ripple2.material.opacity=s.pulse*1.4;
    }
    top.visible=s.room==='cab'&&s.cover&&s.phase===2;
    spinner.rotation.y=t*21;
    top.rotation.z=Math.sin(t*7)*.09+(s.pulse===0?1.06:0);
    watcher.visible=false;
    beads.visible=s.room==='patrol'&&s.phase===1;
    if(beads.visible) {
      beads.position.set((s.side===-1?460:1137)-D,mid-416,6);
      beads.rotation.z=.095*Math.sin(6*t);
    }
    if(lost&&['laundry','patrol','cab'].includes(s.room)) {
      watcher.visible=true;
      const rush=Math.min(1,s.startle*1.8);
      watcher.position.set(-165*rush,-80-902*rush,4);watcher.scale.setScalar(.52+2.55*rush);
      watcher.material.opacity=1;
    } else if(s.room==='patrol'&&!s.phase) {
      const recording=s.channel===2;
      watcher.visible=recording||s.channel<0&&!s.delay&&Math.sin(t*1.43)>-.73;
      if(recording) {
        watcher.position.set(s.side*(192-24*s.misses),16-19*s.work,4);
        watcher.scale.set(-s.side*.79,.79,1);watcher.material.opacity=.96;
      } else {
        const k=1.11+.13*s.misses;
        watcher.position.set(camera.position.x+s.side*(halfWidth-24-36*Math.sin(t*1.43)), -147,4);
        watcher.scale.set(-s.side*k,k,1);
        watcher.material.opacity=clamp(.65+.4*Math.sin(t*1.43),0,.87);
      }
    }
  }
  const bath=createGroup(scene);
  const front=createGroup(bath,0,0,-D);
  const image='mirror-glass';
  // A real opening in the front wall. Everything behind it is the virtual room.
  section(front,image,0,0,W,127);
  section(front,image,0,728,W,H-728);
  section(front,image,0,127,305,601);
  section(front,image,1388,127,W-1388,601);
  const pressed=section(front,image,305,127,1083,601,1);
  const shutter=plane(front,'blind',1120,1,11,0,6);
  const lamp=plane(front,0x182424,883,44,15,mid-34,2,null,true);
  const driver=tool(front,1,1130,427-D,mid-37,34);
  const tube=plane(front,0xdde8dd,855,39,14,mid-33,5);
  const sideA=plane(bath,'curtain',W,H,-D,0,0);
  const sideB=plane(bath,'side',W,H,D,0,0);
  sideA.rotation.y=Math.PI/2;sideB.rotation.y=-Math.PI/2;
  const ceiling=plane(bath,0x2c3029,W,W,0,mid,0);
  ceiling.rotation.x=Math.PI/2;
  const tiles=plane(bath,'tile',W,W,0,-mid,0);
  tiles.rotation.x=-Math.PI/2;tiles.material.color.set(0x635540);
  // Exposed hot water lines beside the towels.
  const pipeGeometry=new T.CylinderGeometry(11,11,H,18);surfaces.add(pipeGeometry);
  const pipeMetal=new T.MeshStandardMaterial({color:0xb69267,roughness:.36,metalness:.5});mats.add(pipeMetal);
  const key=new T.PointLight(0xffcd86,430000,1900);key.position.set(-515,270,-495);bath.add(key);
  bath.add(new T.HemisphereLight(0xc8dcec,0x36251b,1.35));
  const sideWall=createGroup(bath,D-25,0,0);
  for(const dz of [431,478]) {
    const pipe=new T.Mesh(pipeGeometry,pipeMetal);sideWall.add(pipe);pipe.position.z=dz;
    for(let y of [-330,264]) {
      const ring=new T.Mesh(pipeGeometry,pipeMetal);ring.position.set(0,y,dz);
      ring.scale.set(1.45,.021,1.45);sideWall.add(ring);
    }
  }
  function backWall(parent) {
    const wall=createGroup(parent);
    const base=plane(wall,'back',W,H);
    const dark=plane(wall,0x080806,390,854,585-D,mid-482,1);
    const door=createGroup(wall,390-D,mid-482,3);
    plane(door,'back',390,854,195,0,0,[390/W,55/H,390/W,854/H]);
    const bolt=createGroup(wall,752-D,mid-412,6);
    plane(bolt,0x453222,97,25);
    plane(bolt,0xa88b63,86,10,3,1,1);
    plane(bolt,0xe3cd9a,84,2,3,4,2);
    plane(bolt,0x614629,12,22,18,0,3);
    const gap=plane(wall,0xe89d4c,7,846,774-D,mid-482,2,null,true);
    const silhouette=plane(wall,'mirror-projection',380,570,557-D,mid-371,4,null,true);
    silhouette.material.color.set(0x66696b);
    return {wall,door,bolt,gap,silhouette,base};
  }
  const rear=backWall(bath);rear.wall.rotation.y=Math.PI;rear.wall.position.z=D;
  const virtual=backWall(bath);
  virtual.wall.scale.set(-2.51,2.51,2.51);virtual.wall.position.z=-D*3;
  const ghost=plane(bath,'mirror-projection',910,1365,0,-276,D*.7,null,true);
  ghost.rotation.y=Math.PI;
  const man=plane(bath,'warden',1700,1133,0,-210,-D*2,null,true);
  const reflection=tool(bath,1,1100,-307,287,-D*1.6);
  reflection.scale.x=-1;
  const v=new T.Vector3();
  function project(t) {
    v.set((t.x-D)*(t.rear?-1:1),mid-t.y,t.rear?D:-D);
    v.project(camera);
    return {x:(1+v.x)*.5,y:(1-v.y)*.5,visible:v.z<1&&v.z>0&&Math.abs(v.x)<1.02&&Math.abs(v.y)<1.04};
  }
  function resize() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 1800/innerWidth, 2));
    renderer.setSize(innerWidth,innerHeight,false);
    camera.aspect=innerWidth/innerHeight;
  }
  resize();
  let oldMap='';
  function render(s) {
    const t=s.tick/60, isBath=s.room==='bath', shake=s.flash*11;
    const advance=Math.sin(s.walk*4)*47;
    const bob=Math.sin(t*1.7)*1.6;
    const aspect=camera.aspect;
    let desired,px,py,angle;
    if(isBath) {
      desired=H*.985;
      px=s.x;py=bob;angle=s.yaw;
      camera.position.set(px,py,-s.z+advance);
      camera.rotation.set(s.tilt,-angle,shake*.002,'YXZ');
    } else {
      // Keep the frame filled even on narrow screens while allowing a close inspection.
      desired=Math.min(H*.975,W/aspect*.985);
      const stepIn=s.room==='patrol'&&s.channel<0&&s.work&&!(s.phase&&s.work===1)?63:0;
      const travel=s.channel>=0?D:D-s.z*.58-advance*.55-stepIn;
      const halfH=desired*.5*travel/D;
      const limX=Math.max(0,D-halfH*aspect-2),limY=Math.max(0,mid-halfH-3);
      px=clamp(s.x+s.yaw*1410,-limX,limX);
      py=clamp(bob+s.tilt*1330,-limY,limY);
      if(s.channel>=0){px=0;py=0}
      if(s.room==='tenant'&&(s.result==='lost'||s.phase===3&&s.deadline<=9)) {px=limX;py=limY}
      camera.position.set(px,py,travel-D);camera.rotation.set(0,0,0);
    }
    const fov=T.MathUtils.radToDeg(2*Math.atan(desired/(2*D)));
    camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
    bath.visible=isBath; stations.visible=!isBath;
    if(isBath) {
      const {stage,work,action,progress}=s;
      pressed.visible=stage>=4;
      shutter.visible=s.pull>0;
      shutter.scale.y=648*s.pull;shutter.position.y=mid-105-324*s.pull;
      lamp.material.opacity=work<2 ? (work===1?.94:Math.sin(t*11)+Math.sin(t*33)>1?.34:.84):0;
      lamp.visible=work<2;
      driver.visible=action==='light'&&work!==1;
      driver.position.x=(work===2?444:1104)-D;
      driver.rotation.z=0.095*Math.sin(progress*22)-(work===2?.18:.32);
      tube.visible=action==='light'&&work===1;
      tube.position.y=mid-38-(1-progress)*566;tube.rotation.z=(1-progress)*.145;
      man.visible=stage<2&&!s.blind; man.material.map=stage===1?maps.grin:maps.warden;
      man.position.set(stage ? 0:s.x+Math.sin(s.yaw)*200,stage ? -191:-203+bob+110*s.tilt,-2*D+s.z);
      man.rotation.y=stage?0:s.yaw;man.rotation.z=stage?0:-.04*s.yaw;
      reflection.visible=stage===1 || (!stage && driver.visible);
      reflection.position.x=stage===1 ? -268 : s.x-driver.position.x;
      reflection.rotation.z=stage===1 ? .32:-driver.rotation.z;
      for(const b of [rear,virtual]){
        b.bolt.visible=s.latched;
        b.base.material.map=stage>=3?maps.marks:maps.back;
        const crack=b===virtual && stage===1 ? 1.16 : s.latched?0:clamp((s.door-5)*.069,0,.91);
        b.door.rotation.y=-crack;
        b.gap.material.opacity=crack;
        b.silhouette.visible=b===virtual&&(stage===1||stage===3);
        b.silhouette.scale.setScalar(stage===3?2.3:1.55);
        b.silhouette.position.set(stage===3?-115:-210,stage===3?-335:-108,stage===3?130:8);
        b.silhouette.material.color.set(stage===3?0xb6c4bd:0x858489);
      }
      ghost.visible=stage>=5&&!s.blind;
      ghost.position.set(-45,stage===5?-325:-480,stage===5?499:295);
      ghost.scale.setScalar(stage===5?.83:.954);
    } else {
      const stateOfDoors=s.broken&&!s.pinned?(s.bell?'breach':'silent'):'bare';
      const id=({desk:'office',bench:'tools',hall:'hall',rad:'rad',ward:stateOfDoors,floor:'shadow',tv:'tv'})[s.room]||roundArt(s);
      if(oldMap!==id) {background.material.map=maps[id];oldMap=id}
      details(s,t,desired*aspect*.5*(1+camera.position.z/D));
      wardrobe.visible=s.room==='ward';rad.visible=s.room==='rad';floor.visible=s.room==='floor';
      closet(s,t);distant(s,t);slit.visible=s.broken&&!s.pinned;
      wrench.visible=s.work<4;
      wrench.rotation.z=.25-(s.action==='tighten'?.46*s.progress:.01*Math.sin(t*1.2));
      const fall=(s.tick%83)/83;
      drop.visible=s.work<4;drop.position.y=mid-513-222*fall*fall;
      drop.material.opacity=0.7;
      ripple.visible=s.work<4;ripple.scale.set(90*fall,13*fall,1);ripple.material.opacity=.74*(1-fall);
      cross.visible=s.pinned||s.action==='pin';cross.position.y=mid-620+(s.pinned?0:170*(1-s.progress));
      shadow.visible=s.pinned;
    }
    renderer.render(scene,camera);
  }
  return {render,resize,project,prepare,dispose(){
    for(const item of [...surfaces,...mats,...Object.values(maps)])item.dispose();
    renderer.dispose();
  }};
}
