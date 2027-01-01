import * as THREE from 'three';

// Skyway coordinates are world coordinates. Deck origin is the passenger's feet.
export function buildSkyway(b) {
  const C = { hull: 0x432569, edge: 0x7040a6, dark: 0x241d42, gold: 0xdca15c,
    seat: 0x843559, glass: 0xffc777, rail: 0x7ceeff, white: 0xdbffff };
  const materials = new Map();
  const material = (color, lit = false) => {
    const key = `${color}:${lit}`;
    if (!materials.has(key)) materials.set(key, lit
      ? new THREE.MeshBasicMaterial({ color })
      : new THREE.MeshStandardMaterial({ color, roughness: .78, flatShading: true }));
    return materials.get(key);
  };
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  function box(g, x,y,z, w,h,d, color, lit=false) {
    const m = new THREE.Mesh(boxGeo, material(color,lit));
    m.position.set(x,y,z); m.scale.set(w,h,d); g.add(m); return m;
  }
  function beam(g,a,c,r,color,lit=false) {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...c);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r,r,p.distanceTo(q),6),material(color,lit));
    mesh.position.copy(p).add(q).multiplyScalar(.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),q.sub(p).normalize());
    g.add(mesh); return mesh;
  }
  function lantern(g,x,y,z,size=.25) {
    beam(g,[x,y+.5,z],[x,y+.13,z],.025,C.gold);
    const glass = new THREE.Mesh(new THREE.IcosahedronGeometry(size,0),material(C.glass,true));
    glass.position.set(x,y,z); glass.scale.y=1.35; g.add(glass);
    box(g,x,y+.31,z,.17,.08,.17,C.gold);
    box(g,x,y-.3,z,.14,.08,.14,C.gold);
  }
  const points = [
    [[0,-22,78],[65,-22,78],[150,-22,78],[174,-22,78],[201,-22,78],[210,-23.3,78],
      [256.6,-34,71.9],[300,-45,53.9],[345,-55,25.3],[374,-58,-12],
      [379.5082491650,-57.3720630678,-38.0747396027],
      [380.2337329813,-58.1650338466,-43.4687057294],
      [380.9592167976,-58.9580046254,-48.8626718561],[381.1,-60,-55.4],
      [390,-69,-102],[390,-80,-210],[300,-85,-260],
      [210,-95,-200],[170,-100,-50],[150,-112,120],[55,-145,300],
      [60,-190,500],[200,-202,720],[230,-160,860],[200,-116,760],[145,-116,726],
      [80,-116,726],[0,-116,726]],
    [[0,-22,78],[-65,-22,78],[-150,-22,78],[-185,-22,78],[-240,-24,80],
      [-310,-27,101],[-390,-21,139],[-425,-8,191],[-450,-8,191],[-482,-8,191]],
    [[0,-22,78],[65,-22,78],[150,-22,78],[174,-22,78],[201,-22,78],[210,-23.3,78],
      [256.6,-34,71.9],[300,-45,53.9],[345,-55,25.3],
      [420,-40,15],[500,-22,80],[540,-10,201],[590,-10,201]],
    [[0,-22,78],[35,-22,78],[75,-22,78],[115,-22,78],[132,-25,80],
      [139,-32,88],[142,-39,103],[128,-44,116],[111,-44,113],
      [113,-44,96],[115,-44,78],[100,-44,78],[75,-44,78],[35,-44,78],[0,-44,78]],
    [[0,-44,78],[-35,-44,78],[-75,-44,78],[-112,-44,78],[-133,-47,80],
      [-146,-54,88],[-149,-61,103],[-135,-66,116],[-112,-66,113],
      [-92,-66,96],[-68,-66,78],[-35,-66,78],[0,-66,78]],
  ];
  const paths = points.map(p => {
    const curve = new THREE.CatmullRomCurve3(p.map(v=>new THREE.Vector3(...v)),false,'centripetal');
    curve.arcLengthDivisions=1200; curve.updateArcLengths(); return curve;
  });
  const names = ['The Lantern Isle','Westward Gardens','Eastward Terrace'];
  const duration = [72,36,35];
  const routes = [];
  for (let i=0;i<3;i++) {
    routes.push({ id:`home-island${i}`, label:names[i], from:'home', to:`island${i}`, duration:duration[i] });
    routes.push({ id:`island${i}-home`, label:'Upper Undercity', from:`island${i}`, to:'home', duration:duration[i] });
  }
  routes.push(
    {id:'subway-home-farms',label:'Farms',from:'home',to:'farms',duration:30},
    {id:'subway-farms-home',label:'Home',from:'farms',to:'home',duration:30},
    {id:'subway-farms-works',label:'Tavern',from:'farms',to:'works',duration:32},
    {id:'subway-works-farms',label:'Farms',from:'works',to:'farms',duration:32},
  );
  const routeLookup = new Map(routes.map((r,i)=>[r.id,{ path:Math.floor(i/2), reverse:i%2===1 }]));
  const clamp = t=>Math.max(0,Math.min(1,Number.isFinite(t)?t:0));
  const laneBlend = u => THREE.MathUtils.smoothstep(u,.16,.23)
    * (1-THREE.MathUtils.smoothstep(u,.87,.96));
  // Constant cruising speed with six-second-scale acceleration and braking.
  function distanceAt(t) {
    const r=.10; t=clamp(t);
    if(t<r) return t*t/(2*r*(1-r));
    if(t>1-r) return 1-(1-t)*(1-t)/(2*r*(1-r));
    return (t-r*.5)/(1-r);
  }
  function frame(path,u,reverse=false,lateral=0) {
    const curve=paths[path], p=curve.getPointAt(clamp(u));
    const f=curve.getTangentAt(clamp(u)).normalize();
    const right=new THREE.Vector3(-f.z,0,f.x).normalize();
    p.addScaledVector(right,lateral*laneBlend(u));
    if(reverse) f.negate();
    const yaw=Math.atan2(-f.x,-f.z), pitch=Math.asin(Math.max(-1,Math.min(1,f.y)));
    const before=curve.getTangentAt(clamp(u-.004)), after=curve.getTangentAt(clamp(u+.004));
    const bend=before.z*after.x-before.x*after.z;
    const endFade=Math.min(1,u*22,(1-u)*22);
    const bank=path===0?.035:.105;
    const roll=THREE.MathUtils.clamp(bend*2.7,-bank,bank)*endFade*(reverse?-1:1);
    return {x:p.x,y:p.y,z:p.z,yaw,pitch,roll};
  }
  function pose(routeId,t) {
    const r=routeLookup.get(routeId)||routeLookup.get(routes[0].id);
    const u=distanceAt(t),p=frame(r.path,r.reverse?1-u:u,r.reverse);
    const riderOffset=new THREE.Vector3(.16,0,0).applyEuler(new THREE.Euler(p.pitch,p.yaw,p.roll,'YXZ'));
    p.x+=riderOffset.x;p.y+=riderOffset.y;p.z+=riderOffset.z;return p;
  }
  function place(g,p) { g.position.set(p.x,p.y,p.z); g.rotation.set(p.pitch,p.yaw,p.roll,'YXZ'); }

  // Closed cyan light ribbons stay luminous from above, below and either direction.
  const railGroups=[];
  const railFade={value:new THREE.Vector2(900,1200)};
  function ribbons(path,lateral=0) {
    const railGroup=new THREE.Group(); b.moving.add(railGroup); railGroups.push(railGroup);
    const curve=paths[path], count=Math.ceil(curve.getLength()/3);
    const sections=Array.from({length:count+1},(_,i)=>{
      const u=i/count,p=curve.getPointAt(u),f=curve.getTangentAt(u);
      const right=new THREE.Vector3(-f.z,0,f.x).normalize();
      const up=new THREE.Vector3().crossVectors(right,f).normalize();
      p.y-=.53;
      return {p,right,up,lane:lateral*laneBlend(u)};
    });
    for (const rail of (path===0?[-1.2,1.2]:[-1.4,1.4])) {
      for(const [width,height,color,intensity,halo] of [
        [.30,.12,0x299dff,2.1,false],
        [.14,.19,0xc0f4ff,2.3,false],
        [.56,.26,0x167fff,1.8,true],
      ]) {
        const positions=[],indices=[],sides=6;
        for(let i=0;i<=count;i++) {
          const {p,right,up,lane}=sections[i];
          for(let j=0;j<sides;j++) {
            const a=j*Math.PI*2/sides;
            const v=p.clone().addScaledVector(right,lane+rail+Math.cos(a)*width)
              .addScaledVector(up,Math.sin(a)*height);
            positions.push(v.x,v.y,v.z);
            if(i<count) {
              const k=i*sides+j,n=i*sides+(j+1)%sides;
              indices.push(k,n,k+sides,n,n+sides,k+sides);
            }
          }
        }
        const geom=new THREE.BufferGeometry();
        geom.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
        geom.setIndex(indices);
        const mat=new THREE.MeshBasicMaterial({color:new THREE.Color(color).multiplyScalar(intensity),
          side:THREE.DoubleSide,forceSinglePass:true,fog:false,transparent:true,opacity:halo?.14:1,
          depthWrite:false,blending:halo?THREE.AdditiveBlending:THREE.NormalBlending});
        mat.onBeforeCompile=shader=>{
          shader.uniforms.skywayRailFade=railFade;
          shader.vertexShader='varying float vSkywayRailDistance;\n'+shader.vertexShader;
          shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
            '#include <project_vertex>\nvSkywayRailDistance=length(mvPosition.xyz);');
          shader.fragmentShader='uniform vec2 skywayRailFade;\nvarying float vSkywayRailDistance;\n'+shader.fragmentShader;
          shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
            '#include <opaque_fragment>\ngl_FragColor.a*=1.0-smoothstep(skywayRailFade.x,skywayRailFade.y,vSkywayRailDistance);');
        };
        const mesh=new THREE.Mesh(geom,mat);mesh.frustumCulled=false;railGroup.add(mesh);
      }
    }
  }
  paths.forEach((_,i)=>ribbons(i));

  // An inhabited outcrop sits left of the inbound window sightline.
  const islandPosition=[336.5,49.058019,390.784747];
  const authoredVillage=b.prop('SkywayVillage',...islandPosition);
  if(authoredVillage){
    authoredVillage.scale.set(1.4,1,1.4);
    authoredVillage.traverse(m=>{if(m.isMesh)m.material.fog=false;});
  }else buildVillage();
  function buildVillage(){
    const village=new THREE.Group(); village.position.set(...islandPosition);
    village.scale.set(1.4,1,1.4); b.group.add(village);
    const rockVertices=[],rockColors=[],rockRings=[[0,48],[-12,39],[-34,22],[-72,1.3]];
    const rockPalette=[0x704897,0x68498a,0x8155a5,0x573b7c].map(c=>new THREE.Color(c));
    const rockPoint=(ring,i)=>{
      const [y,r]=rockRings[ring],a=i*Math.PI/4+ring*.12;
      return [Math.cos(a)*r*(1+.07*Math.sin(i*2.3)),y,Math.sin(a)*r];
    };
    for(let ring=0;ring<3;ring++) for(let i=0;i<8;i++) {
      const a=rockPoint(ring,i),c=rockPoint(ring,i+1),d=rockPoint(ring+1,i),e=rockPoint(ring+1,i+1);
      const color=rockPalette[(i+ring)%4];
      for(const p of [a,d,c,c,d,e]) {rockVertices.push(...p);rockColors.push(color.r,color.g,color.b);}
    }
    const rockGeometry=new THREE.BufferGeometry();
    rockGeometry.setAttribute('position',new THREE.Float32BufferAttribute(rockVertices,3));
    rockGeometry.setAttribute('color',new THREE.Float32BufferAttribute(rockColors,3));rockGeometry.computeVertexNormals();
    village.add(new THREE.Mesh(rockGeometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,flatShading:true,side:THREE.DoubleSide})));
    const lip=new THREE.Mesh(new THREE.CylinderGeometry(48,44,3,7),material(0x77569d));
    lip.position.y=-1; village.add(lip);
    const grass=new THREE.Mesh(new THREE.CylinderGeometry(46,45,.8,12),material(0x567c72));
    grass.position.y=.35;village.add(grass);
    for(let i=0;i<24;i++) {
      const angle=i*2.399, radius=11+Math.sqrt(i)*6.5;
      const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius,h=7+(i%3)*1.8;
      box(village,x,h/2,z,7.2,h,7.4,i%2?0xa0859e:0x8c719c);
      const roof=new THREE.Mesh(new THREE.ConeGeometry(6.5,8.5,4),material(i%3?0x674691:0x80467c));
      roof.rotation.y=Math.PI/4; roof.position.set(x,h+4.25,z); village.add(roof);
      for(const row of [2.4,5.5]) for(const s of [-1,0,1]) {
        box(village,x+s*2.1,row,z+3.74,1.25,1.65,.06,0xffd495,true);
        box(village,x+s*2.1,row,z-3.74,1.25,1.65,.06,0xffd495,true);
      }
      for(const s of [-1,1]) for(const row of [2.4,5.5])
        box(village,x+3.64,row,z+s*1.8,.06,1.65,1.25,C.glass,true);
      box(village,x,h+.05,z,7.7,.18,7.8,0xc3a17b);
      const windowPool=new THREE.Mesh(new THREE.CircleGeometry(6.5,8),new THREE.MeshBasicMaterial({
        color:0xffae5c,transparent:true,opacity:.13,depthWrite:false,blending:THREE.AdditiveBlending}));
      windowPool.rotation.x=-Math.PI/2;windowPool.position.set(x,.78,z);village.add(windowPool);
    }
    for(const [x,z,height,radius] of [[1,0,43,5],[-22,9,28,3.8],[23,14,24,3.2]]) {
      box(village,x,height/2,z,radius*1.8,height,radius*1.8,0x9a80ac);
      const steeple=new THREE.Mesh(new THREE.ConeGeometry(radius*1.5,height*.75,6),material(0x65438d));
      steeple.position.set(x,height*1.375,z);village.add(steeple);
      for(const row of [height*.55,height*.82]) for(const s of [-1,1])
        box(village,x+s*radius*.35,row,z-radius*.91,1.35,2.8,.07,C.glass,true);
    }
    for(let i=0;i<36;i++) {
      const a=i*2.399,r=34+(i%4)*3.1,x=Math.cos(a)*r,z=Math.sin(a)*r;
      for(let j=0;j<3;j++) {
        const h=1.5+(i+j)%4*.65;
        const blade=new THREE.Mesh(new THREE.ConeGeometry(.65,h,4),material(j===1?0x9fd6be:0x5cae99));
        blade.position.set(x+(j-1)*.7,.7+h/2,z+Math.sin(j)*.8);blade.rotation.z=(j-1)*.17;village.add(blade);
      }
    }
    const villageMaterials=new Map();
    village.traverse(object=>{
      if(!object.isMesh) return;
      if(!villageMaterials.has(object.material)) {
        const m=object.material.clone();m.fog=false;
        if(m.isMeshBasicMaterial&&!m.transparent)m.color.multiplyScalar(1.55);
        villageMaterials.set(object.material,m);
      }
      object.material=villageMaterials.get(object.material);
    });
  }

  // Baked indigo facets keep the enclosed subway legible without extra lights.
  function subwayTunnel(path) {
    const curve=paths[path],length=curve.getLength(),steps=Math.ceil(length/2.5);
    const section=[[-4.6,-1.15],[4.6,-1.15],[4.6,3.7],[3.2,5.6],[-3.2,5.6],[-4.6,3.7]];
    const colors=[0x29233e,0x46316c,0x59417d,0x493468,0x604584,0x423061].map(c=>new THREE.Color(c));
    const positions=[],vertexColors=[];
    function ring(u) {
      const p=curve.getPointAt(u),f=curve.getTangentAt(u);
      const right=new THREE.Vector3(-f.z,0,f.x).normalize();
      const up=new THREE.Vector3().crossVectors(right,f).normalize();
      return section.map(([x,y])=>p.clone().addScaledVector(right,x).addScaledVector(up,y));
    }
    for(let i=0;i<steps;i++) {
      const u=i/steps,v=(i+1)/steps,p=curve.getPointAt((u+v)/2);
      if(u*length<35 || (1-v)*length<35) continue;
      const a=ring(u),c=ring(v);
      // The shared bore is one open volume until the branch is wholly below it.
      const sharedJunction=path===3 && p.x<180 && p.z<90 && p.y+5.6>-27;
      if(sharedJunction)continue;
      for(let j=0;j<6;j++) {
        const k=(j+1)%6;
        for(const q of [a[j],c[j],a[k],a[k],c[j],c[k]]) {
          positions.push(q.x,q.y,q.z); vertexColors.push(colors[j].r,colors[j].g,colors[j].b);
        }
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(vertexColors,3));
    geometry.computeVertexNormals();
    b.group.add(new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide})));
    for(let d=40;d<length-35;d+=14) {
      const p=curve.getPointAt(d/length),f=curve.getTangentAt(d/length);
      if(path===3 && p.x<180 && p.z<90 && p.y+5.6>-27)continue;
      const right=new THREE.Vector3(-f.z,0,f.x).normalize();
      const up=new THREE.Vector3().crossVectors(right,f).normalize();
      for(const side of [-1,1]) {
        const foot=p.clone().addScaledVector(right,side*4.48).addScaledVector(up,.15);
        const top=foot.clone().addScaledVector(up,3.4);
        beam(b.group,foot.toArray(),top.toArray(),.085,C.edge);
        const light=foot.clone().addScaledVector(up,2.25);
        const lamp=box(b.group,light.x,light.y,light.z,.18,.72,.28,C.glass,true);
        lamp.rotation.y=Math.atan2(-f.x,-f.z);
      }
    }
  }
  subwayTunnel(3); subwayTunnel(4);

  // Eight-sided body, sloping windscreen, warm individual window panes.
  function carriage(observation=false,scenic=false,rearCab=false) {
    const name=observation?'SkywayObservation':scenic?(rearCab?'SkywayScenicRear':'SkywayScenic'):'SkywayService';
    const model=b.cloneProp?.(name);
    if(model){
      if(scenic){
        model.userData.carSpacing=25.5;
        model.scale.set(1.25,2.05,1.7);
      }
      return model;
    }
    const g=new THREE.Group();
    if(scenic) {
      g.userData.carSpacing=25.5; g.scale.set(1.25,2.05,1.7);
      const body=new THREE.Shape();
      body.moveTo(-1.48,-.3);body.lineTo(1.48,-.3);body.lineTo(1.82,.1);
      body.lineTo(1.82,2.25);body.lineTo(1.46,2.65);body.lineTo(-1.46,2.65);
      body.lineTo(-1.82,2.25);body.lineTo(-1.82,.1);body.closePath();
      const shell=new THREE.Mesh(new THREE.ExtrudeGeometry(body,{depth:12.1,bevelEnabled:true,
        bevelThickness:.13,bevelSize:.13,bevelSegments:1,steps:1}),material(C.hull));g.add(shell);
      const nose=new THREE.BufferGeometry();
      nose.setAttribute('position',new THREE.Float32BufferAttribute([
        -1.35,.05,-2.25, 1.35,.05,-2.25, 1.48,.56,-2.1,
        -1.35,.05,-2.25, 1.48,.56,-2.1, -1.48,.56,-2.1,
        -1.35,.05,-2.25,-1.48,.56,-2.1,-1.82,2.25,0,
        -1.35,.05,-2.25,-1.82,2.25,0,-1.82,.1,0,
        1.35,.05,-2.25,1.82,2.25,0,1.48,.56,-2.1,
        1.35,.05,-2.25,1.82,.1,0,1.82,2.25,0,
        -1.48,.56,-2.1,-1.56,2.44,-.15,-1.82,2.25,0,
        1.48,.56,-2.1,1.82,2.25,0,1.56,2.44,-.15],3));
      nose.computeVertexNormals();g.add(new THREE.Mesh(nose,new THREE.MeshStandardMaterial({
        color:C.edge,roughness:.78,flatShading:true,side:THREE.DoubleSide})));
      const windshield=new THREE.BufferGeometry();
      windshield.setAttribute('position',new THREE.Float32BufferAttribute([
        -1.48,.56,-2.11,1.48,.56,-2.11,1.56,2.44,-.16,
        -1.48,.56,-2.11,1.56,2.44,-.16,-1.56,2.44,-.16],3));
      const cabGlass=material(0x263e63,true);cabGlass.side=THREE.DoubleSide;
      windshield.computeVertexNormals();g.add(new THREE.Mesh(windshield,cabGlass));
      const drivingPane=new THREE.BufferGeometry();
      drivingPane.setAttribute('position',new THREE.Float32BufferAttribute([
        -1.32,1.58,-1.075,1.32,1.58,-1.075,1.38,2.18,-.452,
        -1.32,1.58,-1.075,1.38,2.18,-.452,-1.38,2.18,-.452],3));
      const drivingGlass=new THREE.MeshBasicMaterial({color:0x8eabc8,side:THREE.DoubleSide});
      g.add(new THREE.Mesh(drivingPane,drivingGlass));
      for(const s of [-1,1]) {
        beam(g,[s*1.49,.56,-2.13],[s*1.57,2.46,-.17],.065,0xa48491);
        for(let i=0;i<5;i++) {
          box(g,s*1.96,1.47,1.13+i*2.16,.045,1.36,1.98,i%2?0xf9c274:0xe9a957,true);
          box(g,s*1.99,2.17,1.13+i*2.16,.055,.12,2.06,C.edge);
          box(g,s*1.99,2.06,1.13+i*2.16,.05,.10,1.98,0xaccbd4,true);
        }
        box(g,s*1.95,.72,5.6,.045,.055,11.8,C.gold);
        box(g,s*.96,-.36,5.3,.09,.07,12.4,C.rail,true);
      }
      beam(g,[-1.57,2.46,-.17],[1.57,2.46,-.17],.075,0xa48491);
      beam(g,[0,.56,-2.13],[0,2.45,-.17],.035,C.dark);
      box(g,0,.32,-2.32,.88,.14,.08,C.glass,true);
      box(g,0,2.76,5.7,2.65,.12,11.4,C.edge);
      for(const z of [2.4,8.5]) box(g,0,2.86,z,1.4,.15,1.7,C.dark);
      box(g,0,.8,12.35,2.5,1.5,.24,C.dark);
      if(rearCab) {
        const rearNose=nose.clone().scale(1,1,-1).translate(0,0,12.1);
        g.add(new THREE.Mesh(rearNose,new THREE.MeshStandardMaterial({
          color:C.edge,roughness:.78,flatShading:true,side:THREE.DoubleSide})));
        const rearGlass=new THREE.BufferGeometry();
        rearGlass.setAttribute('position',new THREE.Float32BufferAttribute([
          -1.48,.56,14.25,1.48,.56,14.25,1.56,2.44,12.26,
          -1.48,.56,14.25,1.56,2.44,12.26,-1.56,2.44,12.26],3));
        rearGlass.computeVertexNormals();g.add(new THREE.Mesh(rearGlass,cabGlass));
        g.add(new THREE.Mesh(drivingPane.clone().scale(1,1,-1).translate(0,0,12.1),drivingGlass));
        for(const s of [-1,1]) beam(g,[s*1.49,.56,14.27],[s*1.57,2.46,12.27],.065,0xa48491);
        beam(g,[-1.57,2.46,12.27],[1.57,2.46,12.27],.075,0xa48491);
        beam(g,[0,.56,14.27],[0,2.45,12.27],.035,C.dark);
        box(g,0,.32,14.08,2.8,.5,.5,C.edge);
        box(g,0,.32,14.36,.88,.14,.08,C.glass,true);
      }
      return g;
    }
    const shape=new THREE.Shape();
    shape.moveTo(-1.5,-.35); shape.lineTo(1.5,-.35); shape.lineTo(2.05,.05);
    shape.lineTo(2.05,2.38); shape.lineTo(1.65,2.9); shape.lineTo(-1.65,2.9);
    shape.lineTo(-2.05,2.38); shape.lineTo(-2.05,.05); shape.closePath();
    if(!observation) {
      const geom=new THREE.ExtrudeGeometry(shape,{depth:7.6,bevelEnabled:false,steps:1});
      const shell=new THREE.Mesh(geom,material(C.hull)); shell.position.z=-.55; g.add(shell);
      for(const side of [-1,1]) for(let i=0;i<4;i++) {
        box(g,side*2.065,1.7,.4+i*1.72,.035,1.08,1.48,C.glass,true);
        box(g,side*2.09,2.3,.4+i*1.72,.06,.12,1.65,C.edge);
      }
      const windshield=box(g,0,1.65,-.59,3.04,1.26,.045,C.glass,true);
      windshield.rotation.x=-.19;
      box(g,0,.33,-.67,1.1,.19,.09,C.glass,true);
      box(g,0,2.88,3.25,3.3,.13,7.7,C.edge);
    } else {
      // Unsealed observation aperture: no translucent pane between camera and city.
      box(g,1,-.14,3.08,6.6,.28,7.2,C.hull);
      const canopy=new THREE.BufferGeometry();
      canopy.setAttribute('position',new THREE.Float32BufferAttribute([
        -2.2,2.4,-.5, .35,3.05,-.5, -2.2,2.4,6.7,
        .35,3.05,-.5, .35,3.05,6.7, -2.2,2.4,6.7,
        .35,3.05,-.5, 4.25,2.4,-.5, .35,3.05,6.7,
        4.25,2.4,-.5, 4.25,2.4,6.7, .35,3.05,6.7],3));
      canopy.computeVertexNormals();
      g.add(new THREE.Mesh(canopy,new THREE.MeshStandardMaterial({color:C.hull,roughness:.8,side:THREE.DoubleSide,flatShading:true})));
      const sillTop=x=>.82-.12*(x-THREE.MathUtils.clamp(x,.35,.80));
      const sillXs=[-2.3,.35,.80,4.4];
      const sill=new THREE.Shape();sill.moveTo(-2.3,0);sill.lineTo(4.4,0);
      for(const x of [...sillXs].reverse())sill.lineTo(x,sillTop(x)-.05);sill.closePath();
      const sillMesh=new THREE.Mesh(new THREE.ExtrudeGeometry(sill,{depth:.13,bevelEnabled:false}),material(C.hull));
      sillMesh.position.z=-.488;g.add(sillMesh);
      const corner=new THREE.Shape();corner.moveTo(4.08,0);corner.lineTo(4.4,0);
      corner.lineTo(4.4,sillTop(4.4)-.05);corner.lineTo(4.08,sillTop(4.08)-.05);corner.closePath();
      const cornerMesh=new THREE.Mesh(new THREE.ExtrudeGeometry(corner,{depth:.37,bevelEnabled:false}),material(C.hull));
      cornerMesh.position.z=-.358;g.add(cornerMesh);
      const cap=new THREE.Shape();cap.moveTo(sillXs[0],sillTop(sillXs[0])-.025);
      for(const x of sillXs.slice(1))cap.lineTo(x,sillTop(x)-.025);
      for(const x of [...sillXs].reverse())cap.lineTo(x,sillTop(x));cap.closePath();
      const capMesh=new THREE.Mesh(new THREE.ExtrudeGeometry(cap,{depth:.18,bevelEnabled:false}),material(0x76505c));
      capMesh.position.z=-.47;g.add(capMesh);
      for(let i=0;i<sillXs.length-1;i++) {
        const x=sillXs[i],next=sillXs[i+1];
        beam(g,[x,sillTop(x)-.028,-.423],[next,sillTop(next)-.028,-.423],.028,0xb37c55);
      }
      const arch=[[-.72,.45,-.43],[-.88,1.45,-.43],[-.65,2.3,-.43],[.35,3.05,-.43],[4.1,2.4,-.1]];
      for(let i=0;i<arch.length-1;i++) {
        beam(g,arch[i],arch[i+1],.19,C.dark);
        const a=arch[i].map((v,j)=>j===1?v-.22:j===2?v+.06:v),c=arch[i+1].map((v,j)=>j===1?v-.22:j===2?v+.06:v);
        beam(g,a,c,.025,C.gold);
      }
      beam(g,[4.1,.25,-.1],[4.1,2.42,-.1],.105,C.edge);
      beam(g,[3.97,.25,-.1],[3.97,2.42,-.1],.025,C.gold);
      for(const x of [-1.25,4.2]) beam(g,[x,.20,-.343],[x,sillTop(x),-.343],.045,C.edge);
      for(const side of [-1,1]) {
        const wallX=side<0?-2.17:4.25;
        box(g,wallX,2.96,3,.10,.10,7.1,C.gold);
        box(g,wallX,.35,3.4,.12,.65,7,C.hull);
        for(const z of [4.8,6.6]) box(g,wallX,1.89,z,.11,2.2,.11,C.edge);
        for(const z of [2.7,4.7]) {
          box(g,side*1.45,.42,z,.83,.3,1.28,C.seat);
          box(g,side*1.83,.8,z,.18,.84,1.3,C.seat);
          box(g,side*1.45,.19,z,.85,.14,1.3,C.gold);
        }
      }
      const jewelProfile=[[0,-.14],[.055,-.095],[.09,0],[.06,.105],[0,.145]].map(p=>new THREE.Vector2(...p));
      const jewel=new THREE.Mesh(new THREE.LatheGeometry(jewelProfile,6),new THREE.MeshStandardMaterial({
        color:0xffd88f,emissive:0xd98b2f,emissiveIntensity:.65,roughness:.22,metalness:.1,flatShading:true}));
      jewel.position.set(-.078,1.94,-.28);g.add(jewel);
      beam(g,[-.078,2.08,-.28],[-.078,2.79,-.28],.009,0x9c6a32);
      for(const y of [1.82,2.06]) box(g,-.078,y,-.28,.13,.035,.13,0xb98542);
      for(let i=0;i<6;i++) {
        const a=i*Math.PI/3,x=-.078+Math.cos(a)*.075,z=-.28+Math.sin(a)*.075;
        beam(g,[x,1.845,z],[x,2.035,z],.007,0xb98542);
      }
      box(g,0,1.2,6.6,3.9,2.5,.18,C.hull);
      for(const x of [-.45,.45]) box(g,x,1.55,6.48,.61,1.35,.04,C.glass,true);
    }
    for(const side of [-1,1]) {
      box(g,side*1.4,-.37,3.1,.11,.08,7.1,C.rail,true);
      box(g,side*1.84,.12,3.1,.08,.09,7.2,C.edge);
    }
    return g;
  }
  function train(observation=false,scenic=false) {
    const cars=[];
    for(let i=0;i<3;i++) { const car=carriage(observation&&i===0,scenic,i===2); b.moving.add(car); cars.push(car); }
    return cars;
  }
  const rideCars=train(true), passing=train(false,true);
  function moveTrain(cars,path,u,reverse=false,lateral=0) {
    const length=paths[path].getLength(), dir=reverse?-1:1;
    cars.forEach((car,i)=> {
      const carU=u-dir*i*(car.userData.carSpacing||8.15)/length;
      const p=frame(path,carU,reverse,lateral);
      // Extend the straight station track beyond path endpoints for the rear cars.
      if(carU<0 || carU>1) {
        const f=paths[path].getTangentAt(carU<0?0:1);
        const extra=(carU-clamp(carU))*length;
        p.x+=f.x*extra; p.y+=f.y*extra; p.z+=f.z*extra;
      }
      place(car,p);
    });
  }
  const parked=[];
  const stopKeys=['home','island0','island1','island2','farms','works'];
  const stops=[[0,-22,78],[0,-116,726],[-482,-8,191],[590,-10,201],[0,-44,78],[0,-66,78]];
  stops.forEach(([x,y,z])=> {
    const cars=train();
    cars.forEach((g,j)=> {g.position.set(x+38+j*8.15,y,z);g.rotation.y=Math.PI/2;});
    parked.push(cars);
    for(const side of [-1,1]) box(b.group,x+16,y-.53,z+side*1.4,100,.045,.19,C.rail,true);
    // Platform edge is on the north side, open toward the interchange.
    box(b.group,x,y-.25,z-4.9,54,.5,2.4,C.hull);
    box(b.group,x,y+.015,z-3.78,54,.045,.15,C.gold);
    if(y===-44 || y===-66) {
      b.floor(x,z-4.9,54,2.4,y);
      // Side entry remains flush with the district and its interaction at z=73.
      box(b.group,x,y-.16,z-6.5,12,.32,1.3,C.hull);
      b.floor(x,z-6.5,12,1.3,y);
      for(const sign of [-1,1]) {
        box(b.group,x+sign*28,y+1.9,z-5,.35,3.8,.35,C.edge);
        box(b.group,x+sign*28,y+3.75,z-2.8,.35,.3,4.7,C.edge);
      }
    }
    for(const side of [-1,1]) {
      box(b.group,x+side*25,y+1.6,z-5,.17,3.2,.17,C.edge);
      lantern(b.group,x+side*25,y+2.7,z-5,.27);
    }
  });
  // The station reads as an inhabited vaulted hall behind the boarding train.
  if(!b.prop('SkywayStationFacade',0,-22,84.45)){
    box(b.group,0,-18,84.8,120,8,.7,0x3f2b61);
    box(b.group,0,-14.05,82.5,120,.35,5.1,C.hull);
    for(let x=-54;x<=54;x+=9) {
      box(b.group,x,-18.5,84.36,6.6,5.8,.14,0x583b7c);
      box(b.group,x,-18.2,84.21,4.2,3.8,.15,C.dark);
      for(const s of [-1,1]) {
        beam(b.group,[x+s*2.24,-20.3,84.05],[x+s*2.24,-16.9,84.05],.12,C.edge);
        beam(b.group,[x+s*2.24,-16.9,84.05],[x,-15.6,84.05],.12,C.edge);
        box(b.group,x+s*.84,-18.13,84.09,.92,1.6,.05,C.glass,true);
      }
      box(b.group,x,-20.3,84.01,4.65,.12,.15,C.gold);
    }
  }
  // Tunnel shells stop before the platform; no wall occludes the central hall.
  for(const side of [-1,1]) {
    for(let x=side*57;Math.abs(x)<=174;x+=side*13) {
      const y=-22,z=78;
      for(const s of [-1,1]) {
        box(b.group,x,y+1.6,z+s*4.9,.32,4.9,.35,C.edge);
        beam(b.group,[x,y+4.05,z+s*4.9],[x,y+6.6,z],.20,C.edge);
      }
      if(Math.abs(x)>100) lantern(b.group,x,y+5.25,z,.28);
    }
    box(b.group,side*119,-15.1,78,116,.7,10.4,C.hull);
    if(side>0) {
      // The descending farm branch passes through the south wall here.
      box(b.group,89.5,-19.2,83.15,57,7.8,.65,C.hull);
      box(b.group,163.5,-19.2,83.15,27,7.8,.65,C.hull);
    } else box(b.group,side*119,-19.2,83.15,116,7.8,.65,C.hull);
    box(b.group,side*139,-19.2,72.85,76,7.8,.65,C.hull);
    // Gold-edged portal follows the track through the hull, never caps it.
    for(const z of [73.1,82.9]) beam(b.group,[side*174,-22,z],[side*174,-17.5,z],.16,C.gold);
    beam(b.group,[side*174,-17.5,73.1],[side*174,-15.4,78],.16,C.gold);
    beam(b.group,[side*174,-15.4,78],[side*174,-17.5,82.9],.16,C.gold);
  }
  const portal=[[174,-22,71.8],[174,-16.8,71.8],[174,-13.1,78],
    [174,-16.8,84.2],[174,-22,84.2]];
  for(let i=0;i<portal.length-1;i++) {
    const a=portal[i].map((v,j)=>j===0?v+1.6:v),c=portal[i+1].map((v,j)=>j===0?v+1.6:v);
    beam(b.group,a,c,.65,C.hull);
    beam(b.group,a.map((v,j)=>j===0?v+.7:v),c.map((v,j)=>j===0?v+.7:v),.20,C.glass,true);
  }

  // Inbound observation highlight; route order stays home-island0 first.
  const highlight=.7785754746218816;
  function update(time,ride) {
    const r=ride && routeLookup.get(ride.id);
    const t=ride?clamp(ride.t):0;
    const path=r?r.path:0, reverse=r?r.reverse:false;
    railFade.value.set(r?250:900,r?370:1200);
    const u=distanceAt(t);
    moveTrain(rideCars,path,reverse?1-u:u,reverse);
    // The leading service rounds the bend ahead, giving a broad three-car profile.
    const gap=225/paths[0].getLength();
    const leadingU=(reverse?1-u:u)+(reverse?-gap:gap);
    const passU=r&&path===0 ? clamp(leadingU) : .145-((time*.002+.01)%.025);
    // A leading service clears the platform before the observation tram arrives.
    passing.forEach(car=>{car.visible=!(r&&path===0&&(leadingU<=0||leadingU>=1));});
    moveTrain(passing,0,passU,r&&path===0?reverse:true);
    railGroups.forEach((g,i)=>{g.visible=!(r&&path===0) || i===0;});
    const activeRoute=r?routes.find(route=>route.id===ride.id):null;
    parked.forEach((cars,i)=>cars.forEach(g=> {
      g.visible=!(activeRoute && (activeRoute.from===stopKeys[i] || activeRoute.to===stopKeys[i]));
    }));
  }
  update(0,null);
  return {routes,update,pose,highlight};
}
