import * as THREE from 'three';
import { coast, ground, swimFloor, offshore, cay } from './rules.js';
import { species } from './wildlife-models.js';

const {sin,cos,hypot}=Math;
const tau=Math.PI*2;
const fade=THREE.MathUtils.smoothstep;
function randomSource(seed) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}

// Each shoal has a fixed feeding ground. Reuse the silver fish skin and tail shader,
// but let the outer lanes follow the head through the turn instead of rotating a rigid ball.
export function createBaitBalls(root,geometry,material) {
  const rand=randomSource(719);
  const perSchool=360;
  const fish=Array.from({length:perSchool},(_,i)=>{
    const lane=i*2.39996, radius=Math.sqrt(rand()), lead=rand()*2-1;
    const spread=radius*Math.sqrt(1-lead*lead);
    return {lead,depth:spread*sin(lane),side:spread*cos(lane),phase:rand()*tau,size:.36+rand()*.31};
  });
  const mesh=new THREE.InstancedMesh(geometry,material,perSchool*3);
  mesh.name='Open sea · silver bait balls';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled=false;
  const color=new THREE.Color();
  for(let i=0;i<mesh.count;i++) mesh.setColorAt(i,color.setHex(i%7 ? 0xb9e8ff : 0xf3da96).multiplyScalar(.64+.59*rand()));
  root.add(mesh);
  const pose=new THREE.Object3D();
  return (s,consider)=>{
    mesh.count=0;
    const t=s.elapsed;
    // The passages between successive feeding grounds leave open blue water.
    if(s.wet && s.y<.1) feedingGrounds(s,64,(cx,cz,phase)=>{
      if(mesh.count>=perSchool*3) return;
      const a=t*.23+phase;
      const baseDepth=4.9+1.6*sin(.33*t+phase);
      const distance=hypot(cx-s.x,cz-s.z);
      const density=1-.76*fade(distance,23,52);
      const count=Math.floor(perSchool*density*(.83+.17*cos(phase*3)));
      const near=1-fade(distance,48,64);
      for(let i=0;i<count;i++) {
        const f=fish[i];
        const beat=t*1.52+f.phase;
        const turn=a+f.lead*(.94+.23*sin(t*.4+phase))+.037*sin(beat);
        const r=10+f.side*(2.45+.7*cos(2*turn))+.22*cos(beat);
        let x=cx+.9*r*sin(turn),z=cz+.76*r*cos(turn);
        let y=-baseDepth+1.91*f.depth+.57*sin(turn*3)+.21*cos(beat);
        const dx=x-s.x,dz=z-s.z,dy=y-s.y;
        const scatter=1-fade(dx*dx+dz*dz+dy*dy,.22,19);
        const split=f.side+.16*sin(f.phase)>=0 ? 1 : -1;
        x+=split*sin(turn)*scatter*2.65;
        z+=split*cos(turn)*scatter*2.65;
        y+=scatter*(f.depth<0 ? -.88 : .88);
        const angle=Math.atan2(.76*sin(turn),.9*cos(turn));
        pose.position.set(x,Math.min(-.46,y),z);
        pose.rotation.set(.19*sin(beat)+.19*scatter,angle-split*scatter*.8+.034*sin(beat),
          .155*cos(turn*3)-.14*cos(t*.33+phase)+.066*sin(beat),'YXZ');
        const size=f.size*near*(1+.31*(1-density));
        pose.scale.set(size,.94*size,.89*size);
        pose.updateMatrix();
        mesh.setMatrixAt(mesh.count++,pose.matrix);
        consider('silver',x,y,z);
      }
    });
    mesh.visible=mesh.count>0;
    if(mesh.visible) mesh.instanceMatrix.needsUpdate=true;
  };
}

function feedingGrounds(s,range,visit) {
  const row=Math.round((-s.z-43)/84), column=Math.round(s.x/88);
  for(let i=row-1;i<=row+1;i++) for(let j=column-1;j<=column+1;j++) {
    if(i<0) continue;
    const x=j===0 && i<2 ? (i ? 0 : 3.6) : j*88+9*sin(i*7.7+j),z=-43-84*i+8*sin(j*4);
    if(Math.abs(x-s.x)>range || Math.abs(z-s.z)>range || hypot(x-s.x,z-s.z)>range) continue;
    if(Math.abs(z-offshore)<88 && Math.abs(x)<60 || ground(x,z)>-10) continue;
    if(hypot(x-cay.x,z-cay.z)<63) continue;
    if(ground(x-12,z)>-9 || ground(x+12,z)>-9 || ground(x,z+12)>-9 || ground(x,z-12)>-9) continue;
    visit(x,z,i*2.35+j*4.77);
  }
}

// Match the terrain triangles under small feet, including the slope at the surf line.
function sand(x,z) {
  const step=Math.abs(x)<=64 && z>=-96 && z<=32 ? 1 :
    x>=64 && x<=192 && z>=-416 && z<=-288 ? 4/3 : 2;
  const a=Math.floor(x/step)*step,b=Math.floor(z/step)*step;
  const u=(x-a)/step,v=(z-b)/step;
  const p=ground(a+step,b),q=ground(a,b+step);
  return u+v<=1 ? (1-u-v)*ground(a,b)+u*p+v*q :
    (u+v-1)*ground(a+step,b+step)+(1-v)*p+(1-u)*q;
}

function coat(mottled=false) {
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,side:THREE.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec4 stroke; attribute vec2 cycle; varying vec3 hidePoint;\n'+shader.vertexShader
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        hidePoint = position;
        transformed += stroke.xyz * cycle.y * sin(cycle.x + stroke.w);
      `);
    if(mottled) {
      // Pigment stays locked to the undeformed skin as the animal moves.
      shader.fragmentShader='varying vec3 hidePoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 p=hidePoint*74.;
        float detail=1.-smoothstep(.75,3.,length(fwidth(p)));
        vec3 spots=sin(p+2.6*sin(.62*p.yzx+sin(p.zxy)));
        float patches=dot(spots,vec3(.39,.29,.32));
        float speckle=smoothstep(.66,.83,patches);
        float fleck=smoothstep(.15,.55,-patches);
        diffuseColor.rgb*=1.+detail*(.21*patches-.39*fleck+.48*speckle);
        diffuseColor.rgb+=detail*speckle*vec3(.11,.095,.047);
      `);
    }
  };
  material.customProgramCacheKey=()=>mottled ? 'mottled-wildlife' : 'smooth-wildlife';
  return material;
}

export function createWildlife(scene,finish) {
  const sea=coat(),shore=coat(true),bottom=coat(true);
  sea.roughness=.48;
  bottom.roughness=.73;
  finish(sea);
  finish(bottom);
  const batches={},pose=new THREE.Object3D();
  const axis=new THREE.Vector3(),vertical=new THREE.Vector3(0,1,0);
  const counts={dolphin:12,tuna:24,manta:4,turtle:12,tortoise:8,crab:26,landCrab:24,lobster:16,
    clam:28,snail:24,cucumber:18,moray:8,tern:40,gull:18};
  for(const [id,capacity] of Object.entries(counts)) {
    const geometry=species[id](),dry=['gull','tern','tortoise','landCrab'].includes(id);
    const cycle=new THREE.InstancedBufferAttribute(new Float32Array(capacity*2),2);
    geometry.setAttribute('cycle',cycle.setUsage(THREE.DynamicDrawUsage));
    const smooth=id==='dolphin' || id==='tuna' || id==='manta';
    const mesh=new THREE.InstancedMesh(geometry,dry ? shore : smooth ? sea : bottom,capacity);
    mesh.name='Wild '+id;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled=false;
    mesh.castShadow=mesh.receiveShadow=dry && id!=='tern';
    mesh.visible=false;
    scene.add(mesh);
    batches[id]=mesh;
  }
  const shadows=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),
    new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{},
      vertexShader:`varying vec2 st; void main(){st=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 st; void main(){ gl_FragColor=vec4(.023,.042,.034,.51*(1.-smoothstep(.01,.25,dot(st,st)))); }`}),128);
  shadows.frustumCulled=false;
  shadows.renderOrder=-1;
  scene.add(shadows);
  const spray=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),
    new THREE.MeshBasicMaterial({color:0xc2f5ff,transparent:true,opacity:.73,depthWrite:false}),360);
  spray.frustumCulled=false;
  spray.renderOrder=2;
  scene.add(spray);
  function splash(x,z,yaw,age) {
    // Droplets follow short ballistic arcs, breaking into a widening ring of foam.
    for(let i=0;i<36 && spray.count<360;i++) {
      const time=age-.1*sin(i*8.33)**2;
      if(time<0 || time>1.3) continue;
      const angle=i*2.39, r=.15+time*(.79+.67*sin(i*4.31)**2);
      const y=Math.max(.026,(1.83+1.62*cos(i*3.1))*time-4.9*time*time);
      pose.position.set(x+r*sin(angle)+.48*cos(yaw)*time,y,z+r*cos(angle)-.48*sin(yaw)*time);
      const size=(.028+.036*cos(i*5)**2)*(1-fade(time,.53,1.3));
      pose.scale.set(size*(y<.03 ? 2 : .59),y<.03 ? .015 : size*1.72,size);
      pose.rotation.set(0,angle,.21*sin(angle));
      pose.updateMatrix();
      spray.setMatrixAt(spray.count++,pose.matrix);
    }
  }
  const tint=new THREE.Color();
  function draw(id,phase,strength=1,shade=1) {
    const batch=batches[id],i=batch.count;
    if(i>=counts[id]) return;
    pose.updateMatrix();
    batch.setMatrixAt(i,pose.matrix);
    batch.setColorAt(i,tint.setRGB(shade,shade,shade));
    batch.geometry.attributes.cycle.setXY(i,phase,strength);
    batch.count++;
  }
  function fly(id,x,y,z,yaw,pitch,roll,size,phase,strength=1,shade=1) {
    pose.position.set(x,y,z);
    pose.rotation.set(roll,yaw,pitch,'YXZ');
    pose.scale.setScalar(size);
    draw(id,phase,strength,shade);
  }
  function grounded(id,x,z,heading,size,phase,strength,shade,span) {
    const y=sand(x,z),dx=sand(x+.13,z)-sand(x-.13,z),dz=sand(x,z+.13)-sand(x,z-.13);
    pose.position.set(x,y+(id==='clam' ? -.037*size : .004),z);
    pose.quaternion.setFromUnitVectors(vertical,axis.set(-dx,.26,-dz).normalize());
    pose.rotateY(heading);
    pose.scale.setScalar(size);
    draw(id,phase,strength,shade);
    if(shadows.count<128) {
      pose.position.y=y+.018;
      pose.scale.set(size*span,1,size*span*.8);
      pose.updateMatrix();
      shadows.setMatrixAt(shadows.count++,pose.matrix);
    }
  }

  const random=randomSource(4203);
  const colonies=[];
  function resident(id,x,z,scale,heading=random()*tau) {
    colonies.push({id,x,z,scale,heading,phase:random()*tau,shade:.71+.46*random(),alarm:0});
  }
  // Patchy microhabitats, with a clear strip down the middle for the diver.
  for(const [x,z,side] of [[-1.42,-7.7,1],[1.56,-9.6,-1],[-1.43,-13.1,1],[.93,-15.65,-1],
    [-8.7,-13.8,1],[10.6,-13,-1],[-2.8,offshore+10,1],[3.3,offshore+6,-1],[-3.4,offshore+2,1],
    [1.32,offshore-2,-1],[-1.35,offshore-9,1],[3.8,offshore-12,-1],[-9.8,offshore-58,1],[10,offshore-56,-1],
    [cay.x-29,cay.z+33,1],[cay.x-31,cay.z+31,1]]) {
    resident('clam',x,z,.83+.4*random(),.29*side+sin(z));
    if(cos(z*4.8)>.1) resident('clam',x+.34*side,z-.48,.55+.19*random(),1.1);
    resident('cucumber',x+side*.37,z-.52,.81+random()*.26);
    resident('snail',x+.46*side,z+.26,.74+random()*.39);
    resident('crab',x+.81*side,z-.97,.65+random()*.37);
    resident('lobster',x-.21*side,z-1.43,.78+.36*random(),side>0 ? -.62 : -2.35);
  }
  for(const [x,z,yaw] of [[-2.4,-9.2,-.63],[2.12,-14.5,-2.16],[-3.62,offshore+5,-.88],
    [3.7,offshore-6,-2.49],[-3.25,offshore-11,-.72],[11.3,offshore-59,-2.1],[-7,-18,-.21]])
    resident('moray',x,z,1.21,yaw);

  const beaches=[];
  for(const [x,setback] of [[-19,1.4],[-14,3],[-13.2,2.1],[-9,.87],[-6.6,1.86],[-3.2,1.3],[-1.85,.56],
    [-1.57,2.5],[1.68,1.72],[2.15,1.32],[6.7,1.55],[7.8,3.21],[11.3,.83],[16.1,1.33],[21,1.7]]) {
    resident('landCrab',x,coast(x)+setback,.53+.32*random(),1.15+.81*random());
  }
  for(const [x,z,k] of [[-3.77,1.41,1],[5.75,1.3,-1],[-11.3,3.3,-1],[13.2,5.6,1],[cay.x-7,cay.z+32.4,1]])
    resident('tortoise',x,z,.76+.18*random(),k>0 ? 0 : Math.PI);
  for(const x of [-14,-11,-7.4,-6.8,-4.75,-.4,.51,5.1,8,11,11.8,15.2])
    beaches.push({x,z:coast(x)+.44+random()*1.58,phase:random()*tau,lift:0,sign:x<0 ? -1 : 1});
  for(let i=0;i<7;i++) {
    const x=cay.x-9+i*2.88,z=cay.z+33;
    beaches.push({x,z,phase:random()*tau,lift:0,sign:i%2 ? 1 : -1});
    resident('landCrab',x+.91,z+.35,.71);
  }
  const widths={landCrab:.57,crab:.58,clam:.75,tortoise:1.32,lobster:1.14,cucumber:.63,snail:.37,moray:1.28};
  const fixedCount=colonies.length;
  let patch;
  function scatterBottom(s) {
    const cx=Math.round(s.x/16),cz=Math.round(s.z/16);
    if(patch===cx+','+cz) return;
    patch=cx+','+cz;
    colonies.length=fixedCount;
    // Seed on the seabed grid so the same little patches persist on a return dive.
    for(let i=cx-1;i<=cx+1;i++) for(let j=cz-1;j<=cz+1;j++) {
      const roll=randomSource(Math.imul(i,2747636419)^Math.imul(j,13179853));
      const x=16*i+14*roll()-7,z=16*j+14*roll()-7;
      if(Math.abs(x)<15 && (z>-26 || Math.abs(z-offshore)<26 || Math.abs(z-offshore+46)<19)) continue;
      const floor=ground(x,z);
      if(floor> -2 || Math.abs(ground(x+1,z)-floor)>1 || Math.abs(ground(x,z+1)-floor)>1) continue;
      const choices=['lobster','clam','clam','crab','cucumber','snail','moray'];
      for(let k=0;k<6;k++) {
        const px=x+2.35*sin(2.4*k),pz=z+2.35*cos(2.4*k);
        const id=choices[Math.floor(roll()*choices.length)];
        if(ground(px,pz)<-1.6) colonies.push({x:px,z:pz,id,scale:.76+roll()*.64,heading:roll()*tau,
          phase:roll()*tau,shade:.71+.46*roll(),alarm:0});
      }
    }
  }
  const turtleRuns=[
    [0,-12.5,1.62,2.53,1.12,0],[-10,-19,2.5,2.4,2.73,3.1],[12,-25,4,3.2,4,5],
    [-.4,offshore+6,3.8,2.1,3.36,.41],[.7,offshore-8,4.3,2.3,4.3,2.1],
    [-12,offshore-17,4.3,3.6,4.7,1],[cay.x-31,cay.z+32,4,2,2.42,3.6],
    [-12,offshore-61,4,3,14,2.8],[16,offshore-59,4,4,8,1.3]
  ];

  function birds(s,t,dt,reset) {
    // When approached, shorebirds lift from the same footprint and bank out to sea.
    for(const bird of beaches) {
      const {x,z,phase,sign}=bird;
      if(hypot(s.x-x,s.z-z)>50) {bird.lift=0;continue;}
      const a=t*.56+phase;
      const bx=x+.41*sin(a),bz=z+.18*sin(a*1.6);
      if(reset) bird.lift=0;
      if(!bird.lift && hypot(s.x-bx,s.z-bz)<2.9) bird.lift=.001;
      if(bird.lift) {
        const f=bird.lift/12,angle=f*tau;
        const height=sin(Math.PI*f);
        const dx=sign*9*sin(angle),dz=-21*height*height;
        fly('tern',bx+dx,sand(bx,bz)+.27+4.4*height,bz+dz,
          -Math.atan2(-10.5*sin(angle),sign*9*cos(angle)),.29*cos(f*Math.PI),sign*.31,.81,
          16*t+phase,.4+.6*cos(angle)**2);
        bird.lift+=dt;
        if(bird.lift>=12) bird.lift=0;
      } else {
        grounded('gull',bx,bz,-Math.atan2(.288*cos(a*1.6),.41*cos(a)),.86,.8*t*12+phase,.86,1,.74);
      }
    }
    function flock(x,z,n,r,h) {
      if(hypot(s.x-x,s.z-z)>118) return;
      for(let i=0;i<n;i++) {
        const a=t*(.22+.035*cos(i*3.71))+i*2.39;
        const reach=r+4.3*sin(i*8.15);
        const px=x+reach*sin(a),pz=z+.71*reach*cos(a);
        const y=h+2.56*sin(i*2.35)+1.2*sin(1.7*a);
        const flap=.16+.84*fade(sin(t*1.2+i*3.7),.12,.7);
        fly('tern',px,Math.max(y,ground(px,pz)+2),pz,Math.atan2(.71*sin(a),cos(a)),.084*cos(1.7*a),
          .28+.2*sin(a*2),.79+.19*sin(i*9.78),t*13+i*5,flap);
      }
    }
    flock(0,-18,10,16,7.8);
    flock(cay.x-11,cay.z+17,10,24,10.2);
    feedingGrounds(s,88,(cx,cz)=>flock(cx,cz,5,11,5.4));
  }

  function tidalLife(s,t,dt,reset,under) {
    if(under) scatterBottom(s);
    const occupied=Object.values(s.sites);
    for(const animal of colonies) {
      const {id,x,z,phase,heading,scale,shade}=animal;
      const land=id==='landCrab'||id==='tortoise';
      const range=land ? 21 : id==='snail' ? 7 : id==='moray' ? 15 : 11;
      if(under===land || Math.abs(z-s.z)>range || hypot(s.x-x,s.z-z)>range) continue;
      if((x-s.x)*sin(s.yaw)+(z-s.z)*cos(s.yaw)>(s.boat.aboard ? 12 : 5)) continue;
      let px=x,pz=z,yaw=heading,gait=t*1.8+phase,strength=1;
      const dist=hypot(s.x-x,s.z-z,s.y-sand(x,z));
      if(dist>range) continue;
      const flee=land ? 1-fade(dist,1.56,3.8) : 1-fade(dist,.58,2.38);
      if(reset) animal.alarm=0;
      animal.alarm+=(flee-animal.alarm)*(1-Math.exp(-dt*(flee>animal.alarm ? 5 : .7)));
      const alert=animal.alarm;
      if (id==='landCrab'||id==='crab') {
        if(!animal.escape || alert<.025) animal.escape=x<s.x ? -1 : 1;
        const move=t*1.58+phase, step=.26*sin(move)+alert*animal.escape*(land ? 1.18 : .61);
        px+=sin(heading)*step;
        pz+=cos(heading)*step;
        if(land) pz+=alert*.42;
        gait=move*8;
        strength=.39+.56*Math.abs(cos(move))+alert;
      } else if (id==='tortoise'||id==='lobster'||id==='snail') {
        const walk=id==='tortoise',worm=id==='snail';
        const pace=walk ? .126 : worm ? .038 : .44;
        const a=t*pace+phase;
        const stride=walk ? 1.14 : worm ? .18 : .284;
        const l=stride*sin(a)-(id==='lobster' ? alert*.42 : 0);
        const lateral=(walk ? .45 : .063)*cos(a);
        px+=l*cos(yaw)+lateral*sin(yaw);
        pz+=-l*sin(yaw)+lateral*cos(yaw);
        yaw+=Math.atan2((walk ? .45 : .063)*sin(a),stride*cos(a));
        gait=t*(walk ? 3.8 : worm ? 2 : 11)+phase;
        strength=walk ? .84 : .66+alert;
      } else if(id==='moray') {
        strength=1-.78*alert;
        gait=t*2.4+phase;
      }
      if(land && (ground(px,pz)<.05 || occupied.some(site=>hypot(px-site.x,pz-site.z)<1.02))) continue;
      if(!land && swimFloor(px,pz)>ground(px,pz)+.13) continue;
      grounded(id,px,pz,yaw,scale,gait,strength,shade,widths[id]);
    }
  }

  function swimmers(s,t,under) {
    for(const [cx,cz,r,w,depth,phase] of turtleRuns) {
      if(hypot(s.x-cx,s.z-cz)>34) continue;
      const a=phase+t*.22;
      const x=cx+sin(a)*r,z=cz+cos(a)*w;
      const bottom=Math.max(swimFloor(x,z),swimFloor(x+.6,z),swimFloor(x-.6,z),swimFloor(x,z+.6),swimFloor(x,z-.6));
      const y=Math.min(-.62,Math.max(bottom+1.24,-depth+.32*cos(a*2)));
      const flee=1-fade(hypot(s.x-x,s.y-y,s.z-z),.45,3.7);
      const yaw=Math.atan2(w*sin(a),r*cos(a));
      const size=1.02+.14*cos(phase);
      fly('turtle',x,Math.min(-.6,Math.max(bottom+.99,y-.35*flee)),z,yaw,-.14*sin(a*2)-.14*flee,.13*sin(a),size,
        2.71*t+phase,.72+.26*cos(a*3)+.39*flee);
    }
    feedingGrounds(s,63,(cx,cz,phase)=>{
      const approach=1-fade(hypot(s.x-cx,s.z-cz),46,63);
      if(under) {
        for(let i=0;i<8;i++) {
          const a=t*.34+phase+i*.286-.89;
          const radius=10.4+sin(i*4.73)*2.34;
          const x=cx+radius*sin(a),z=cz+.76*radius*cos(a),y=-6.35+1.6*cos(a+phase*2+i*3.15);
          const flee=1-fade(hypot(x-s.x,z-s.z,y-s.y),.52,4);
          fly('tuna',x,y-flee*1.32,z,Math.atan2(.76*sin(a),cos(a)),
            -.136*sin(a+phase*2+i*3.15)-.23*flee,.18*sin(a*2)+.18*flee,(.86+.25*sin(i*2.37))*approach,t*9+i);
        }
        const m=t*.145+phase+2.5;
        const x=cx+11*cos(m),z=cz+11*sin(m);
        const y=Math.max(swimFloor(x,z)+1.72,-9.6+1.57*sin(m*2.15));
        fly('manta',x,y,z,-m-Math.PI/2,.12*cos(m*2.15),.19*sin(m*.9),approach,t*1.97+phase);
      }
      // A family follows a staggered porpoising arc. Pitch follows the vertical
      // derivative, so the rostrum breaks the water first and leads the dive.
      const family=2+Math.round(2*cos(phase*1.21)**2);
      for(let i=0;i<family;i++) {
        const a=t*.29+phase-.22*i;
        const r=11.3+(i%2)*1.6;
        const x=cx+sin(a)*r,z=cz+.865*r*cos(a);
        const wave=.84*t+phase-i*.83;
        const peak=Math.max(0,cos(wave));
        const y=-1.98-.37*i+.48*sin(wave)+3.02*peak**4;
        const vy=.403*cos(wave)-10.15*peak**3*sin(wave);
        const yaw=Math.atan2(.865*sin(a),cos(a));
        const flee=1-fade(hypot(x-s.x,z-s.z,y-s.y),.8,s.boat.aboard ? 6.8 : 3.2);
        fly('dolphin',x,Math.max(swimFloor(x,z)+1.21,y-2.27*flee),z,yaw,Math.atan2(vy,r*.29)-.2*flee,
          .16+.22*sin(a+phase),approach*(i===2 ? .74 : 1.07),t*5.7+i*2.16,.83);
        if(!under && i<3 && flee<.18 && approach>.85) {
          for(const direction of [-1,1]) {
            const crossing=.044+direction*[.45,.35,.23][i];
            const age=((wave-crossing)%tau+tau)%tau/.84;
            if(age<1.4) splash(cx+r*sin(a-.29*age),cz+.865*r*cos(a-.29*age),yaw,age);
          }
        }
      }
    });
  }

  const all=Object.values(batches);
  let last;
  return s=>{
    const t=s.elapsed,reset=last===undefined || t<last;
    const dt=reset ? 0 : Math.min(.17,t-last);
    last=t;
    const under=s.wet && s.y<-.035;
    for(const m of all) m.count=0;
    shadows.count=spray.count=0;
    if(!under) birds(s,t,dt,reset);
    tidalLife(s,t,dt,reset,under);
    swimmers(s,t,under);
    for(const mesh of all) {
      mesh.visible=mesh.count>0;
      if(!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.needsUpdate=true;
      mesh.geometry.attributes.cycle.needsUpdate=true;
    }
    shadows.visible=shadows.count>0;
    if(shadows.visible) shadows.instanceMatrix.needsUpdate=true;
    spray.visible=spray.count>0;
    if(spray.visible) spray.instanceMatrix.needsUpdate=true;
  };
}
