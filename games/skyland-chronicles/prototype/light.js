import * as T from 'three';

// A narrow two-colour grazing light keeps the cut of a sleeve and the braid
// readable against both the glow of the city and the darkest cave.
export function lightCostume(mesh){
  if(!mesh.isMesh)return;
  mesh.castShadow=!mesh.material.transparent;
  mesh.receiveShadow=true;
  const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
  for(const m of materials)if(!m.transparent)costumeMaterial(m);
}

function costumeMaterial(m){
  if(!m.isMeshStandardMaterial||m.userData.selvedge)return;
  m.userData.selvedge=true;
  // Broader highlights on cloth and hair keep the silhouette clear against bright glass.
  if(m.metalness<.4)m.roughness=Math.max(m.roughness,.61);
  const before=m.onBeforeCompile;
  m.onBeforeCompile=(shader,renderer)=>{
    before.call(m,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 towardEye = normalize(vViewPosition);
      float grazing = clamp(1.0-abs(dot(normal,towardEye)),0.0,1.0);
      float key = dot(normal,normalize(vec3(-.81,.49,-.19)));
      float side = smoothstep(-.22,.19,key);
      vec3 highlight = mix(vec3(.11,.12,.43),vec3(1.,.52,.19),smoothstep(-.17,.54,key));
      float bevel = smoothstep(.5,.91,grazing);
      // A restrained cool terminator and a single sunlit edge keep the facial
      // planes distinct without outlining every fold in a coat.
      vec3 shadowHue=vec3(.85,.76,1.02);
      vec3 facing=mix(shadowHue,vec3(1.2,1.12,1.05),side);
      // Let larger planes of cloth and metal read in two values.
      float panel=dot(normal,vec3(-.61,.71,.36));
      float planeLight=.91+.115*smoothstep(-.08,.015,panel)+.095*smoothstep(.55,.65,panel);
      outgoingLight=outgoingLight*facing*planeLight + diffuseColor.rgb*vec3(.069,.035,.060)
        + highlight*bevel*(.068+.72*side);
      #include <opaque_fragment>`);
  };
}

// A reduced-resolution bright pass gives the lamps, crystal veins and spellwork a soft edge.
export function createLight(renderer,scene,camera,world,{painterly=false,mobile=false}={}) {
  const size=new T.Vector2(),plane=new T.PlaneGeometry(2,2);
  const lens=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const frame=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:mobile?0:4});
  frame.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  const aura=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false});
  const haze=aura.clone();
  const uniforms={image:{value:frame.texture},delta:{value:new T.Vector2()},glow:{value:haze.texture}};
  uniforms.depthMap={value:frame.depthTexture};
  uniforms.frustum={value:new T.Vector2()};
  uniforms.upView={value:new T.Vector3()};
  uniforms.gloss={value:.1};
  uniforms.cameraWorld={value:camera.matrixWorld};
  uniforms.airColor={value:new T.Color()};
  uniforms.keyColor={value:new T.Color()};
  uniforms.keyDirection={value:new T.Vector3()};
  uniforms.airLayer={value:new T.Vector4()};
  uniforms.wetSquare={value:0};
  function quad(fragment){
    const material=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
      vertexShader:'varying vec2 tile; void main(){tile=uv; gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'varying vec2 tile;uniform sampler2D image;uniform sampler2D glow;uniform vec2 delta;\n'+fragment});
    return new T.Mesh(plane,material);
  }
  const scatter=quad(`
    vec3 gleam(vec2 p){
      vec3 c=texture2D(image,p).rgb;
      float v=max(c.r,max(c.g,c.b));
      return min(c,vec3(2.6))*smoothstep(.72,1.45,v);
    }
    void main(){
      vec3 c=gleam(tile)*.2;
      for(int i=1;i<=5;i++){
        vec2 d=delta*float(i);
        c+=(gleam(tile-d)+gleam(tile+d))*(.15-.023*float(i));
      }
      gl_FragColor=vec4(c,1.);
    }`);
  const diffuse=quad(`
    void main(){
      vec3 c=texture2D(image,tile).rgb*.2;
      for(int i=1;i<=5;i++){
        vec2 d=delta*float(i);
        c+=(texture2D(image,tile+d).rgb+texture2D(image,tile-d).rgb)*(.15-.023*float(i));
      }
      gl_FragColor=vec4(c,1.);
    }`);
  const grade=quad(`
    uniform sampler2D depthMap;
    uniform vec2 frustum;
    uniform vec3 upView;
    uniform float gloss;
    uniform mat4 cameraWorld;
    uniform vec3 airColor,keyColor,keyDirection;
    uniform vec4 airLayer;
    uniform float wetSquare;
    vec3 surface(vec2 p){
      float d=textureLod(depthMap,p,0.).r;
      float z=517.5/(4500.-4499.885*d);
      return vec3((p*2.-1.)*frustum,-1.)*z;
    }
    // Trace short, soft reflections in the polished facets underfoot.
    // A missed ray keeps the stone's own color at disocclusions.
    vec3 polished(vec3 base, vec3 p, vec3 normal) {
      float flatness=dot(upView,normal);
      if(gloss<.01 || flatness<.95 || p.z < -24. || dot(p,upView)>-.22)return base;
      vec3 dir=reflect(normalize(p),upView);
      float stride=.083;
      vec3 at=p+upView*.035;
      for(int i=0;i<20;i++){
        at+=stride*dir;
        if(at.z>=-.12)break;
        vec2 uv=at.xy/(-2.*at.z*frustum)+.5;
        if(max(abs(uv.x-.5),abs(uv.y-.5))>.496)break;
        float hit=surface(uv).z-at.z;
        if(hit>=0.&&hit<stride*1.17){
          float fade=(1.-smoothstep(.26,2.1,stride))*smoothstep(.95,.995,flatness);
          float angle=1.-clamp(-dot(normalize(p),upView),0.,1.);
          vec3 shine=mix(textureLod(image,uv,0.).rgb,textureLod(glow,uv,0.).rgb,.27);
          return mix(base,min(shine,vec3(1.45)),fade*gloss*angle);
        }
        stride*=1.24;
      }
      return base;
    }
    float contact(vec3 p, vec3 normal){
      if(p.z < -48. || p.z>-.2)return 1.;
      vec2 ray=vec2(.13,0.);
      float occlusion=0.;
      for(int i=0;i<${mobile?6:12};i++){
        vec3 deltaV=surface(tile+ray*(-.28/p.z)/frustum)-p;
        float distanceToSurface=max(length(deltaV),.001);
        float w=1.-smoothstep(.07,.53,distanceToSurface);
        occlusion+=w*max(0.,dot(normal,deltaV)/distanceToSurface-.13);
        ray=mat2(-.81,.74,-.74,-.81)*ray;
      }
      return 1.-min(.40,occlusion*${mobile?'.34':'.21'});
    }
    // Integrate an exponential density layer along the visible camera ray.
    vec3 aerial(vec3 base,vec3 p,vec3 world){
      float d=length(p);
      float travel=clamp(d-airLayer.w,0.,540.);
      vec3 origin=cameraWorld[3].xyz;
      vec3 ray=normalize(world-origin);
      float first=max(0.,origin.y+ray.y*airLayer.w-airLayer.x)*airLayer.y;
      float last=max(0.,origin.y+ray.y*(airLayer.w+travel)-airLayer.x)*airLayer.y;
      float diff=last-first;
      float density=abs(diff)<.001?exp(-first):(exp(-first)-exp(-last))/diff;
      float fog=(1.-exp(-travel*density*airLayer.z))*(1.-smoothstep(600.,1600.,d));
      const float g=.48;
      float phase=(1.-g*g)/pow(1.+g*g-2.*g*dot(ray,keyDirection),1.5);
      vec3 light=airColor+keyColor*min(.30,phase*.083);
      return mix(base,light,fog);
    }
    float exposedPaving(vec3 p,vec3 n,vec3 world){
      if(wetSquare<.5||dot(n,upView)<.94||abs(world.y)>.13||p.z< -48.)return 0.;
      float clearArcade=smoothstep(-21.,-18.5,world.x);
      float along=smoothstep(-208.,-204.,world.z)*(1.-smoothstep(-133.,-130.,world.z));
      float compass=smoothstep(3.2,3.8,length(world.xz-vec2(-1.65,-151.35)));
      float pooling=.32+.68*smoothstep(-.4,.75,sin(world.x*1.41+world.z*.41)*cos(world.z*1.19-world.x*.21));
      return clearArcade*along*compass*pooling;
    }
    void main(){
      vec3 c=texture2D(image,tile).rgb;
      vec3 light=texture2D(glow,tile).rgb;
      vec3 p=surface(tile);
      vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
      ${painterly?`
      vec3 world=(cameraWorld*vec4(p,1.)).xyz;
      float wetness=exposedPaving(p,normal,world);
      c=mix(c,c*vec3(.62,.67,.78),wetness*.68);
      if(wetness>.02)c=mix(c,polished(c,p,normal),wetness);
      c=aerial(c*contact(p,normal),p,world)+light*.23;
      `:`c=polished(c,p,normal)*contact(p,normal)+light*.29;`}
      float l=dot(c,vec3(.21,.72,.07));
      c=mix(vec3(l),c,${painterly?'1.065':'1.145'});
      c=max(vec3(.002,.001,.005),c);
      c=pow(c,vec3(1.035,1.07,1.02));
      c*=1.145-.42*dot(tile-.5,tile-.5);
      c=c/(1.+max(c-vec3(.67),vec3(0.))*.78);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const sun=new T.DirectionalLight(),sky=new T.HemisphereLight(),rim=new T.DirectionalLight();
  scene.add(sun,sky,rim,sun.target,rim.target);
  sun.castShadow=true;sun.shadow.mapSize.set(mobile?1024:2048,mobile?1024:2048);
  Object.assign(sun.shadow.camera,{left:-22,right:22,bottom:-22,top:22,near:.2,far:117});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.015;sun.shadow.bias=-.00022;sun.shadow.radius=painterly?2.45:1.9;
  const houseLights=Array.from({length:mobile?3:6},()=>new T.PointLight(0xffbb5e,0,11,1.65));
  const bounce=new T.PointLight(0xffb492,9,10,1.6);
  scene.add(...houseLights,bounce);
  const focus=new T.Vector3(),forward=new T.Vector3();
  function light(p,cave,weather,inManor,ride){
    const wet=weather==='storm'||weather==='barrier',dusk=weather==='sunset';
    camera.getWorldDirection(forward);
    focus.set(p.x,p.y+1.2,p.z).addScaledVector(forward,6);
    const square=!cave&&!ride&&p.z< -124;
    const market=cave&&Math.abs(p.y+44)<8;
    const crossing=market&&p.x>55&&p.z< -56;
    const promenade=dusk&&!ride&&p.z>450;
    const night=weather==='barrier';
    const cafe=painterly&&!wet&&!ride&&!cave&&p.x>21&&p.x<58&&p.z> -40&&p.z< -9;
    const interchange=!ride&&Math.abs(p.x)<22&&p.z>40&&p.z<68;
    sky.color.set(cave?0xaca3ff:wet?0x769fff:dusk?0xf9cef8:0xffe4fe);
    sky.groundColor.set(cave?0x593d91:wet?0x4c3390:0x934791);
    sky.intensity=cave?1.08:wet?1.28:inManor?1.11:1.45;
    sun.color.set(inManor?0xbeadff:cave?0xffc6db:wet?0x99bfff:dusk?0xffad6b:0xffe6ce);
    sun.intensity=cave?4.06:wet?4.4:dusk?5.95:inManor?3.71:5.14;
    sun.target.position.copy(focus);
    sun.position.set(crossing?28:promenade?-31:dusk&&!ride?43:wet?-24:-28,
      inManor?24:dusk?13:night?17:wet?44:23,inManor?-32:-39).add(focus);
    rim.target.position.copy(focus);
    rim.position.set(ride&&dusk?-32:28,20,31).add(focus);
    rim.intensity=ride&&dusk?1.84:cave?1.35:wet?1.67:inManor?1.2:1.38;
    rim.color.set(ride&&dusk?0xffbd83:cave?0x957eff:wet?0x8da1ff:dusk?0xcaacff:0xbed0ff);
    bounce.position.set(p.x+(crossing?1.73:-.65),p.y+2.45,p.z).addScaledVector(forward,crossing?.28:-1.7);
    bounce.color.set(cave?0xffb288:wet?0xb39cfd:0xffc59c);
    bounce.intensity=crossing?8.82:market?4.7:cave?3.7:wet?4.7:dusk?4.8:3.88;
    uniforms.gloss.value=night?.038:wet?.068:square||dusk&&!ride?.093:0;
    scene.fog.color.set(market?0x5364d1:cave?0x5449b4:wet?0x6a66c3:inManor?0x6136a5:dusk?0xbc84b3:0xaaacf3);
    scene.fog.near=cave?8:inManor?7:wet?8:ride?220:dusk&&p.z<150?9:square?49:430;
    scene.fog.far=market?81:cave?69:inManor?56:night?129:wet?154:ride?1450:dusk&&p.z<150?157:square?960:1800;
    if(cafe){
      sky.color.set(0xd0badf);sky.groundColor.set(0x584166);sky.intensity=1.49;
      sun.color.set(0xffbf89);sun.intensity=4.75;
      sun.position.set(-19,12,-42).add(focus);
      rim.color.set(0xe4c6ff);rim.intensity=1.2;
      bounce.color.set(0xffb489);bounce.intensity=3.35;
      scene.fog.color.set(0xa788b7);scene.fog.near=7;scene.fog.far=135;
    }
    if(painterly){
      if(interchange){
        sky.color.set(0xa6a7e5);sky.intensity=1.13;sun.intensity*=.72;
        bounce.intensity=2.2;
      }else if(crossing){
        sky.color.set(0x9ca5e3);sky.intensity=.93;bounce.intensity=5.1;
      }else if(market){
        sky.color.set(0x88b6d2);sky.groundColor.set(0x3e456e);bounce.intensity=3.45;
      }else if(inManor){
        sky.groundColor.set(0x75518b);sun.intensity*=.81;
      }else if(square&&!wet){
        sun.position.set(-49,18,-34).add(focus);rim.intensity=1.1;
      }
      uniforms.wetSquare.value=weather==='storm'?1:0;
      uniforms.gloss.value=weather==='storm'&&!mobile?.29:0;
      uniforms.airColor.value.set(crossing?0x403e73:market?0x6686a4:wet?0x6a72b2:
        inManor?0x61386e:interchange?0x847ea0:cafe?0xa786b3:ride||dusk?0xcf9dba:0xa8a7db);
      uniforms.keyColor.value.copy(sun.color);
      uniforms.keyDirection.value.copy(sun.position).sub(sun.target.position).normalize();
      const base=ride?-95:Math.round(p.y/22)*22;
      const density=interchange?.008:market?.007:wet?.006:inManor?.006:cafe?.004:ride?.0018:promenade?.00082:.0025;
      uniforms.airLayer.value.set(base,ride?.025:wet?.053:.18,density,ride?55:crossing?4:8);
    }
    const lamps=[];
    for(const a of world.lamps){
      if(a.zone&&!a.zone.visible)continue;
      const d=(a.x-focus.x)**2+(a.z-focus.z)**2+(a.y-focus.y)**2;
      if(d<625)lamps.push({a,d});
    }
    lamps.sort((a,b)=>a.d-b.d);
    for(let i=0;i<houseLights.length;i++){
      const l=houseLights[i],q=lamps[i];
      if(!q){l.intensity=0;continue}
      const {a,d}=q;
      l.color.set(a.c);l.position.set(a.x,a.y-.22,a.z);
      l.intensity=Math.min(47,a.r*(night?98:market||inManor?119:98))*Math.max(0,1-d/625);
    }
  }
  function paint(){
    renderer.getDrawingBufferSize(size);
    const scale=mobile?4:3,w=Math.ceil(size.x/scale),h=Math.ceil(size.y/scale);
    frame.setSize(size.x,size.y);aura.setSize(w,h);haze.setSize(w,h);
    renderer.setRenderTarget(frame);renderer.render(scene,camera);
    uniforms.image.value=frame.texture;uniforms.delta.value.set(1.45/w,0);
    renderer.setRenderTarget(aura);renderer.render(scatter,lens);
    uniforms.image.value=aura.texture;uniforms.delta.value.set(0,1.45/h);
    renderer.setRenderTarget(haze);renderer.render(diffuse,lens);
    uniforms.image.value=frame.texture;
    const tangent=Math.tan(T.MathUtils.degToRad(camera.fov*.5));
    uniforms.frustum.value.set(camera.aspect*tangent,tangent);
    uniforms.upView.value.set(0,1,0).transformDirection(camera.matrixWorldInverse);
    renderer.setRenderTarget(null);renderer.render(grade,lens);
  }
  return {light,paint};
}
