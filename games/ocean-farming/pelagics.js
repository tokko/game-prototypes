import * as THREE from 'three';

const tau=Math.PI*2;

function jellyBell() {
  const profile=[[0,.22],[.095,.219],[.168,.199],[.219,.166],[.248,.118],[.258,.075],
    [.254,.040],[.224,.029],[.167,.059],[.086,.072],[0,.076]];
  return new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),19);
}

function jellyThreads() {
  const vertices=[], uv=[], indices=[];
  for (let strand=0;strand<12;strand++) {
    const theta=strand/12*tau, foot=strand%3===0 ? .086 : .197;
    const drift=strand%3===0 ? .055 : .104;
    const span=(strand%3===0 ? .49 : .26)*(.63+.36*Math.sin(1.7*strand)**2);
    const width=strand%3===0 ? .019 : .005;
    const start=vertices.length/3;
    for (let i=0;i<=9;i++) {
      const t=i/9;
      const s=.032*Math.sin(t*7.7+strand)*t;
      const cx=(foot+drift*t*t)*Math.sin(theta)+s*Math.cos(theta);
      const cz=(foot+drift*t*t)*Math.cos(theta)-s*Math.sin(theta);
      for (const sign of [-1,1]) {
        const w=sign*width*(.97-.70*t);
        vertices.push(cx+w*Math.cos(theta),.045-span*t,cz-w*Math.sin(theta));
        uv.push(sign<0 ? 0 : 1,t);
      }
      if (i) {
        const q=start+i*2;
        indices.push(q-2,q-1,q,q-1,q+1,q);
      }
    }
  }
  const shape=new THREE.BufferGeometry();
  shape.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  shape.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  return shape;
}

function jellyFinish(clock,night,crown) {
  const material=new THREE.MeshStandardMaterial({
    color:crown ? 0x9fd2d3 : 0x9c94a3,
    transparent:true, depthWrite:false, side:THREE.DoubleSide,
    opacity:crown ? .49 : .60, roughness:.39, metalness:.02,
  });
  material.customProgramCacheKey=()=>crown ? 'pelagic-jelly-bell' : 'pelagic-jelly-strands';
  material.onBeforeCompile=shader=>{
    shader.uniforms.jellyClock=clock;
    shader.uniforms.jellyNight=night;
    shader.vertexShader='uniform float jellyClock; varying vec3 jellyPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
        #include <begin_vertex>
        float shift=instanceMatrix[3].x*.40+instanceMatrix[3].z*.27;
        float t=shift+jellyClock*2.50;
        float pulse=.91+.105*cos(t)+.038*sin(2.*t-.45);
        transformed.xz*=pulse;
        transformed.y*=1.+.19*sin(t);
        float drift=1.-smoothstep(-.40,.02,position.y);
        transformed.x+=.103*drift*drift*sin(jellyClock*1.30+position.y*7.+shift);
        transformed.z+=.092*drift*cos(jellyClock*.90+position.y*5.7+shift);
        jellyPoint=position;
      `);
    shader.fragmentShader='varying vec3 jellyPoint; uniform float jellyNight;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        vec3 p=jellyPoint;
        float rim=1.-abs(dot(normal,normalize(vViewPosition)));
        float width=length(p.xz);
        ${crown ? `
          float gonads=0.;
          for(int i=0;i<4;i++) {
            float a=float(i)*1.570796;
            vec2 q=vec2(cos(a),sin(a))*.080;
            float split=(length(p.xz-q)-.025)/.011;
            gonads+=exp(-split*split)*(1.-smoothstep(.066,.12,p.y));
          }
          outgoingLight+=vec3(.17,.48,.51)*pow(rim,2.)*(.60+.77*jellyNight)
            +vec3(.66,.36,.47)*gonads*.24;
          diffuseColor.a*=.37+.53*pow(rim,1.3)+.21*gonads;
        ` : `
          outgoingLight+=vec3(.14,.28,.36)*(.52+.70*jellyNight);
          diffuseColor.a*=.65+.35*smoothstep(-.5,-.05,p.y);
        `}
        #include <opaque_fragment>
      `);
  };
  return material;
}

export function createJellies(root,{cay,offshore,bankSite,ground,clock,night,consider}) {
  const banks=[
    [bankSite.x,bankSite.z,bankSite.y],
    [cay.x+29,cay.z-26,-3.3],
    [16,offshore-12,-8.6],
    [-11,-24,-4.9],
    [12,-78,-6.7],
    [-8,-284,-5.7],
    [6,-547,-6.8],
    [-14,-793,-5.2],
    [13,offshore+22,-4.4],
  ];
  const count=16;
  const bellShape=jellyBell(), threadShape=jellyThreads();
  const bellFinish=jellyFinish(clock,night,true), threadFinish=jellyFinish(clock,night,false);
  const actor=new THREE.Object3D();
  const groups=banks.map(([cx,cz,level],index)=>{
    const bell=new THREE.InstancedMesh(bellShape,bellFinish,count);
    const tentacles=new THREE.InstancedMesh(threadShape,threadFinish,count);
    bell.name='Moon jelly bank';
    bell.renderOrder=2;
    tentacles.renderOrder=2;
    const bounds=new THREE.Sphere(new THREE.Vector3(cx,level,cz),17);
    for (const part of [bell,tentacles]) {
      part.boundingSphere=bounds;
      part.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      root.add(part);
    }
    const items=Array.from({length:count},(_,i)=>{
      const turn=i*2.39996+index;
      const r=2.3+Math.sqrt((i+.3)/count)*9.4;
      const color=new THREE.Color(i%4===0 ? 0xdfb2b4 : i%3===0 ? 0x98b8e3 : 0xb5e1d7);
      bell.setColorAt(i,color);
      tentacles.setColorAt(i,color);
      return { x:cx+Math.cos(turn)*r, z:cz+Math.sin(turn)*r, y:level-Math.cos(turn*1.52)*1.62,
        size:.49+.73*Math.sin(i*2.6+index)**2, turn };
    });
    return { cx,cz,items,bell,tentacles };
  });
  return s=>{
    for (const {cx,cz,items,bell,tentacles} of groups) {
      const visible=s.wet && s.y<-.07 && Math.hypot(s.x-cx,s.z-cz)<45;
      bell.visible=tentacles.visible=visible;
      if (!visible) continue;
      for (const [i,jelly] of items.entries()) {
        const time=s.elapsed, phase=jelly.turn;
        const drift=.53*Math.sin(time*.23+phase);
        const x=jelly.x+drift,z=jelly.z+.44*Math.cos(time*.33+phase);
        const floor=ground(x,z);
        const y=Math.min(-.46,Math.max(floor+.88,jelly.y+.45*Math.sin(time*.43+phase)));
        const push=s.wet ? 1-THREE.MathUtils.smoothstep(Math.hypot(s.x-x,s.y-y,s.z-z),.30,1.34) : 0;
        actor.position.set(x+push*.26*Math.cos(phase),y,z+push*.22*Math.sin(phase));
        actor.rotation.set(.18+drift*.30,phase,.13*Math.sin(time*.61+phase),'YXZ');
        actor.scale.setScalar(floor<-.72 ? jelly.size : 0);
        actor.updateMatrix();
        bell.setMatrixAt(i,actor.matrix);
        tentacles.setMatrixAt(i,actor.matrix);
        if (floor<-.72) consider('jelly',actor.position.x,actor.position.y,actor.position.z);
      }
      bell.instanceMatrix.needsUpdate=tentacles.instanceMatrix.needsUpdate=true;
    }
  };
}

export function createSwordfish(root,{offshore,ground,clock,finish,consider}) {
  const swimmer=new THREE.Group();
  swimmer.name='Atlantic swordfish';
  swimmer.visible=false;
  root.add(swimmer);
  const materials=new Set();
  let loading=false,model=false,lastRequest=-Infinity;
  let slipX=0,slipZ=0,lastTime,heading,previousX,previousZ;
  async function load() {
    loading=true;
    try {
      const { GLTFLoader }=await import('./vendor/three/loaders/GLTFLoader.js');
      const asset=await new GLTFLoader().loadAsync(new URL('./assets/swordfish-profile.glb',import.meta.url).href);
      asset.scene.traverse(part=>{
        if (part.isMesh) for (const material of [part.material].flat()) materials.add(material);
      });
      for (const material of materials) {
        material.alphaHash=true;
        material.customProgramCacheKey=()=> 'atlantic-swordfish-'+material.name;
        material.onBeforeCompile=shader=>{
          shader.uniforms.pelagicClock=clock;
          shader.vertexShader='uniform float pelagicClock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
            #include <begin_vertex>
            float tail=1.-smoothstep(-1.51,-.14,position.x);
            float oscillation=sin(pelagicClock*6.8+position.x*5.4);
            transformed.z+=(.045*tail+.138*tail*tail)*oscillation;
            transformed.y+=.029*tail*tail*cos(pelagicClock*6.8+position.x*5.0);
          `);
        };
        finish(material);
      }
      swimmer.add(asset.scene);
      model=true;
    } finally { loading=false; }
  }
  return s=>{
    const time=s.elapsed;
    const withinRegion=s.z<offshore+85 && s.z>offshore-83 && Math.abs(s.x)<102;
    if (withinRegion && !model && !loading && (time<lastRequest || time-lastRequest>27)) {
      lastRequest=time;
      load().catch(error=>console.warn('Swordfish could not load',error.message));
    }
    const dt=time>=lastTime ? Math.min(.09,time-lastTime) : 0;
    lastTime=time;
    const phase=time*.197+.31;
    const bx=21+17*Math.sin(phase), bz=offshore-15+12*Math.cos(phase);
    const y=Math.max(ground(bx,bz)+2,-9.6+.82*Math.sin(phase*1.73));
    const dx=bx-s.x,dz=bz-s.z;
    const gap=Math.hypot(dx,y-s.y,dz);
    const range=Math.max(.31,Math.hypot(dx,dz));
    const escape=1-THREE.MathUtils.smoothstep(gap,3.8,11.0);
    const response=1-Math.exp(-dt*(escape ? 2.8 : .76));
    slipX+=(dx/range*escape*6.1-slipX)*response;
    slipZ+=(dz/range*escape*6.1-slipZ)*response;
    const x=bx+slipX,z=bz+slipZ;
    const distance=Math.hypot(x-s.x,y-s.y,z-s.z);
    const fade=(1-THREE.MathUtils.smoothstep(distance,41,61))*THREE.MathUtils.smoothstep(-s.y,.12,.49);
    swimmer.visible=withinRegion && model && s.wet && fade>.015;
    if (!swimmer.visible) {
      previousX=previousZ=undefined;
      return;
    }
    const vx=previousX===undefined || !dt ? 17*Math.cos(phase) : x-previousX;
    const vz=previousZ===undefined || !dt ? -12*Math.sin(phase) : z-previousZ;
    const next=-Math.atan2(vz,vx);
    if (previousX===undefined) heading=next;
    if (Math.hypot(vx,vz)>1e-4) {
      const change=Math.atan2(Math.sin(next-heading),Math.cos(next-heading));
      heading+=change*(1-Math.exp(-dt*5.7));
    }
    previousX=x;
    previousZ=z;
    swimmer.position.set(x,Math.max(y,ground(x,z)+1.55),z);
    swimmer.rotation.set(.16*Math.sin(phase),heading,.069*Math.cos(phase*1.72),'YXZ');
    for (const material of materials) material.opacity=fade;
    consider('swordfish',x,swimmer.position.y,z);
  };
}
