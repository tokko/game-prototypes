import * as THREE from 'three';

const TAU = Math.PI * 2;
const output = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const vertex = `varying vec3 vWorld; varying vec2 vUv;
void main(){vUv=uv;vec4 p=modelMatrix*vec4(position,1.);vWorld=p.xyz;
gl_Position=projectionMatrix*viewMatrix*p;}`;
const rainOcclusion=`bool shelteredRain(vec3 point,float contactDepth){
  vec3 ray=point-cameraPosition,origin=cameraPosition/vec3(340.,110.,340.),direction=ray/vec3(340.,110.,340.);
  float a=dot(direction,direction),b=2.*dot(origin,direction),c=dot(origin,origin)-1.;
  float discriminant=b*b-4.*a*c;if(discriminant<0.)return false;
  float t=(-b+sqrt(discriminant))/(2.*a);if(t<=0.||t>=1.)return false;
  vec3 hit=cameraPosition+ray*t;float x=hit.x-81.;
  return hit.y>0.&&hit.z+60.-.0003*x*x<0.&&length(point-hit)>contactDepth;
}`;

// Atmosphere has its own distance palette; it never changes the world's lights or fog.
export function buildSky(b) {
  const root = new THREE.Group();
  root.name = 'Sky, Great Geyser and Barrier';
  b.moving.add(root);
  let seed = 75219;
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const time = { value: 0 }, storm = { value: 0 }, sunset = { value: 0 }, citySunset={value:0};
  const uniforms = () => ({ time, storm, sunset, citySunset });
  function shader(fragmentShader, extra = {}) {
    return new THREE.ShaderMaterial({ uniforms: uniforms(), vertexShader: vertex,
      fragmentShader, fog: false, ...extra });
  }
  function mesh(geometry, material, name) {
    const object = new THREE.Mesh(geometry, material);
    object.name = name;
    root.add(object);
    return object;
  }
  function geometry(positions, colors) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }
  const sky = mesh(new THREE.SphereGeometry(3900, 40, 24), shader(`
    uniform float storm, sunset,citySunset; varying vec3 vWorld;
    ${b.painterly?`
    float washHash(vec2 p){return fract(sin(dot(p,vec2(99.6,217.2)))*47451.71);}
    float washNoise(vec2 p,float repeatX){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      vec2 a=vec2(mod(i.x,repeatX),i.y),b=vec2(mod(i.x+1.,repeatX),i.y);
      return mix(mix(washHash(a),washHash(b),f.x),mix(washHash(a+vec2(0,1)),washHash(b+vec2(0,1)),f.x),f.y);
    }`:''}
    void main(){
      vec3 d=normalize(vWorld-cameraPosition);float h=d.y;
      vec3 top=mix(vec3(.012,.065,.34),vec3(.008,.028,.25),sunset);
      vec3 col=mix(vec3(.18,.36,.73),top,smoothstep(-.065,.43,h));
      float bandHeight=(h+.055)/mix(.055,.095,sunset);
      float warmBand=exp(-bandHeight*bandHeight);
      col=mix(col,mix(vec3(.74,.47,.36),vec3(.95,.40,.19),sunset),warmBand*(.38+.35*sunset));
      col=mix(col,vec3(.035,.23,.38),smoothstep(.055,.30,-h));
      float glow=pow(max(0.,dot(d,normalize(vec3(-.425,.035,-.904)))),55.);
      col=mix(col,vec3(1.,.46,.17),glow*(.28+.57*sunset)*(1.-smoothstep(.03,.25,h)));
      vec3 terraceSunset=mix(vec3(.94,.48,.27),vec3(.55,.20,.32),smoothstep(0.,.8,h));
      col=mix(col,terraceSunset,citySunset*(1.-smoothstep(.65,1.,h))*.90);
      ${b.painterly?`
      vec2 cloud=vec2(atan(d.x,-d.z)/6.2831853,h+.06*d.x);
      float ribbons=washNoise(cloud*vec2(44.,42.),44.)+.38*washNoise(cloud*vec2(94.,87.)+vec2(2.6,.7),94.);
      float breakUp=washNoise(cloud*vec2(119.,110.)+vec2(1.7,-2.3),119.);
      float altitude=smoothstep(.018,.064,h)*(1.-smoothstep(.24,.50,h));
      float cloudAlpha=smoothstep(.52,.87,ribbons)*altitude*(1.-.75*storm);
      vec3 duskCloud=mix(vec3(.40,.23,.47),vec3(.94,.39,.25),smoothstep(.27,.81,breakUp)*(.77-.27*smoothstep(.12,.5,h)));
      vec3 dayCloud=mix(vec3(.40,.47,.68),vec3(.76,.70,.79),breakUp);
      col=mix(col,mix(dayCloud,duskCloud,sunset),cloudAlpha*.78);`:''}
      vec3 stormSky=mix(vec3(.075,.12,.24),vec3(.006,.011,.043),smoothstep(-.04,.48,h));
      float stormBreak=pow(max(0.,dot(d,normalize(vec3(-.1,.19,-1.)))),15.);
      stormSky+=vec3(.025,.055,.11)*stormBreak;
      col=mix(col,stormSky,storm);
      gl_FragColor=vec4(col,1.);${output}
    }`, { side: THREE.BackSide, depthWrite: false }), '360 degree graduated sky');
  sky.renderOrder = -100;
  sky.frustumCulled = false;

  const sun = mesh(new THREE.CircleGeometry(380, 48), shader(`
    uniform float storm; varying vec2 vUv;
    void main(){float r=length(vUv-.5)*2.;float disc=1.-smoothstep(.155,.165,r);
      float halo=exp(-r*r*5.)*max(0.,1.-r)*.62;
      gl_FragColor=vec4(mix(vec3(1.,.31,.045),vec3(1.,.91,.56),disc),min(1.,disc+halo)*(1.-storm));${output}}
  `, { transparent: true, depthWrite: false, side: THREE.DoubleSide }), 'Apricot sun');
  sun.renderOrder = -90;
  sun.scale.setScalar(900/3100);
  const sunDirection = new THREE.Vector3(-.425, .035, -.904).normalize();

  const sea = mesh(new THREE.PlaneGeometry(16000, 16000, 1, 1), shader(`
    uniform float time,storm,sunset; varying vec3 vWorld;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    void main(){
      vec2 p=vWorld.xz;float d=length(vWorld-cameraPosition);
      float tone=.5+.5*sin(p.x*.0012+p.y*.0008)*sin(p.y*.0017-p.x*.0003);
      vec3 col=mix(vec3(.012,.22,.40),vec3(.025,.30,.49),tone);
      vec2 right=normalize(vec2(viewMatrix[0][0],viewMatrix[2][0]));
      vec2 away=vec2(-right.y,right.x);
      vec2 id=floor((p+90.)/180.);vec2 q=mod(p+90.,180.)-90.;
      float r=hash(id),across=dot(q,right),depth=dot(q,away);
      float strokeLength=42.+r*92.,strokeWidth=2.+r*4.;
      float stroke=abs(depth-sin(across*.017+r*5.)*.9)/strokeWidth;
      float glint=(1.-smoothstep(.45,1.15,stroke))*(1.-smoothstep(strokeLength*.65,strokeLength,abs(across)))*step(.48,r);
      glint*=.65+.35*sin(time*.8+r*30.);
      col=mix(col,mix(vec3(.80,.68,.43),vec3(1.,.72,.35),sunset),glint*(.48+sunset*.18));
      float pool=exp(-length(p)/120.);col+=vec3(.08,.52,.65)*pool;
      float along=dot(p,away);
      float row=floor(along/27.),rowHash=hash(vec2(row,17.));
      float reflectionWidth=mix(125.,24.,smoothstep(20.,440.,abs(along)));
      float reflection=exp(-abs(dot(p,right))/(reflectionWidth+rowHash*38.))*exp(-abs(along-125.)/350.);
      float rowOffset=fract(along/27.)-.25-rowHash*.45;
      float reflectionBands=1.-smoothstep(.035,.12,abs(rowOffset));
      col+=vec3(.30,.88,1.)*reflection*reflectionBands*1.12;
      ${b.painterly?`
      float crosswise=dot(p,right);
      float current=sin(p.x*.008+p.y*.021)+.4*sin(p.x*.017-p.y*.044);
      float ripple=along/20.+.35*sin(crosswise*.028+rowHash*3.)+current*.2;
      float wash=smoothstep(.22,.62,fract(ripple))*(1.-smoothstep(.64,.94,fract(ripple)));
      float wind=.5+.5*sin(p.x*.005-p.y*.002);
      vec3 paintedSea=mix(vec3(.026,.11,.21),vec3(.055,.20,.29),wind);
      paintedSea+=vec3(.040,.075,.082)*wash*(.65+.35*sin(crosswise*.037+rowHash*15.));
      paintedSea+=vec3(.065,.24,.31)*pool+vec3(.085,.29,.35)*reflection*wash;
      paintedSea+=vec3(.52,.34,.19)*glint*.35;
      col=paintedSea;`:''}
      vec3 haze=mix(vec3(.12,.29,.51),vec3(.26,.28,.49),sunset);
      col=mix(col,haze,smoothstep(950.,3000.,d)*.98);
      col=mix(col,vec3(.98,.68,.34),glint*sunset*.36*(1.-smoothstep(2300.,3800.,d)));
      col=mix(col,col*vec3(.34,.40,.56),storm*.85);
      gl_FragColor=vec4(col,1.);${output}
    }`), 'Turquoise ocean, 245 metres below');
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -245;

  // Sculpted cloud banks: irregular overlapping low-poly lobes, baked per-face colour.
  const cloudPositions = [], cloudColors = [], stormCloudPositions = [], stormCloudColors = [];
  const cloudSource = new THREE.IcosahedronGeometry(1, 1).getAttribute('position');
  const stormCloudSource = new THREE.IcosahedronGeometry(1, 1).getAttribute('position');
  const face = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const normal = new THREE.Vector3(), edge = new THREE.Vector3();
  const lobeNormals = face.map(() => new THREE.Vector3());
  const warm = new THREE.Color('#ffdbb4'), shade = new THREE.Color('#b49bc8');
  const cloudColor = new THREE.Color();
  const lightDirection = new THREE.Vector3(-.7, .8, .25).normalize();
  for (let bank = 0; bank < 159; bank++) {
    const rideCloud=bank>=154;
    const rideBanks=[[35,-178,640],[180,-245,680],[-100,-235,660],[300,-245,720],[-260,-210,660]];
    const cloudSea=bank>=110&&!rideCloud;
    const stormBank=bank>=74&&bank<110;
    const source=stormBank?stormCloudSource:cloudSource;
    const positions=stormBank?stormCloudPositions:cloudPositions, colors=stormBank?stormCloudColors:cloudColors;
    const angle = bank * 2.399963, radius = bank>=98&&bank<110?850+rand()*850:stormBank?350+rand()*1200:bank < 24 ? 1250 + rand() * 800 : 1500 + rand() * 1550;
    const row=Math.floor((bank-110)/11);
    const layerTint=cloudSea?new THREE.Color(['#ffd0a5','#dab1cb','#a99bc7','#96acd2'][row]):null;
    const ceilingBand=bank>=94&&bank<98;
    const y = rideCloud?rideBanks[bank-154][1]:cloudSea?-15+row*35+rand()*20:ceilingBand?240+(bank-94)*25:bank>=98?35+rand()*75:stormBank?230+rand()*390:bank < 24 ? -225 + rand() * 20 : bank<56?-185+rand()*95:120+rand()*230;
    const cx = rideCloud?rideBanks[bank-154][0]:cloudSea?((bank-110)%11-5)*380+(rand()-.5)*100:ceilingBand?-450+(bank-94)*450:Math.cos(angle) * radius;
    const cz = rideCloud?rideBanks[bank-154][2]:cloudSea?-650-row*470-rand()*150:ceilingBand?-600-(bank-94)*80:Math.sin(angle) * radius;
    const length = bank===154?155:rideCloud?240+rand()*60:cloudSea?440+rand()*230:stormBank?450+rand()*650:250 + rand() * 350;
    const height = rideCloud?(bank===154?40:bank===158?52:24)+rand()*12:cloudSea?55+rand()*30:bank>=98?25+rand()*40:stormBank?45+rand()*65:30 + rand() * 45;
    const lobes = 5 + Math.floor(rand() * 5), yaw = rideCloud?0:cloudSea?(rand()-.5)*.24:angle + Math.PI / 2;
    for (let lobe = 0; lobe < lobes; lobe++) {
      const t = lobe / (lobes - 1), envelope = .3 + Math.sin(t * Math.PI) * .7;
      const x = (t - .5) * length, z = (rand() - .5) * (rideCloud?12:32);
      const sx = length / lobes * (1.45 + rand() * .5), sy = height * envelope * (.8 + rand() * .4), sz = rideCloud?20+rand()*12:50 + rand() * 55;
      let oy = y + sy * .22 + x * (bank%2?.015:-.01);
      const sunX=cx+x*Math.cos(yaw),sunZ=cz+x*Math.sin(yaw)-578,sunY=oy+114;
      const sunDistance=Math.hypot(sunX,sunY,sunZ);
      if(!stormBank&&sunDistance>700&&(-.425*sunX+.035*sunY-.904*sunZ)/sunDistance>.992)oy-=sy*2.1;
      for (let k = 0; k < source.count; k += 3) {
        for (let j = 0; j < 3; j++) {
          face[j].fromBufferAttribute(source, k + j);
          if(b.painterly){
            const nx=face[j].x/sx, nz=face[j].z/sz;
            lobeNormals[j].set(nx*Math.cos(yaw)-nz*Math.sin(yaw),face[j].y/sy,
              nx*Math.sin(yaw)+nz*Math.cos(yaw)).normalize();
          }
          if(!stormBank)face[j].y=Math.max(-.42,face[j].y);
          const px = face[j].x * sx + x, pz = face[j].z * sz + z;
          face[j].set(cx + px * Math.cos(yaw) - pz * Math.sin(yaw), oy + face[j].y * sy,
            cz + px * Math.sin(yaw) + pz * Math.cos(yaw));
        }
        normal.subVectors(face[1], face[0]).cross(edge.subVectors(face[2], face[0])).normalize();
        for(let j=0;j<3;j++){
          const point=face[j], lighting=b.painterly?lobeNormals[j]:normal;
          cloudColor.copy(shade).lerp(warm,Math.max(0,lighting.dot(lightDirection))*.88+.10);
          if(layerTint)cloudColor.lerp(layerTint,.35+row*.12);
          positions.push(point.x,point.y,point.z);colors.push(cloudColor.r,cloudColor.g,cloudColor.b);
        }
      }
    }
  }
  const cloudMaterial = shader(`uniform float storm,sunset; varying vec3 vColor; varying vec3 vWorld;
    void main(){vec3 col=vColor;col=mix(col,col*vec3(1.12,.90,.69),sunset*.65);
    float depth=smoothstep(350.,2100.,length(vWorld-cameraPosition));
    vec3 stormCol=mix(col*vec3(.035,.075,.22),col*vec3(.11,.20,.40)+vec3(.020,.035,.075),depth);
    col=mix(col,stormCol,storm);
    float haze=smoothstep(1250.,3700.,length(vWorld-cameraPosition));
    vec3 air=mix(mix(vec3(.20,.32,.62),vec3(.39,.29,.46),sunset),vec3(.022,.035,.095),storm);
    gl_FragColor=vec4(mix(col,air,haze*.50),1.);${output}}`, {
    vertexColors: true, vertexShader: `varying vec3 vColor; varying vec3 vWorld;
    void main(){vColor=color;vec4 p=modelMatrix*vec4(position,1.);vWorld=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`
  });
  mesh(geometry(cloudPositions, cloudColors), cloudMaterial, 'Peach and lavender faceted cloud banks');
  const stormClouds=mesh(geometry(stormCloudPositions,stormCloudColors),cloudMaterial,'Deep angular storm cloud ceiling');
  stormClouds.visible=false;

  // A distant inhabited silhouette above the departure arcade, separate from the capital.
  const islandPositions=[],islandColors=[];
  function islandPart(g,x,y,z,color){
    g.translate(x,y,z);
    if(g.index)g=g.toNonIndexed();
    const p=g.getAttribute('position'),n=g.getAttribute('normal'),base=new THREE.Color(color);
    for(let i=0;i<p.count;i++){
      const shade=.60+.40*Math.max(0,n.getX(i)*-.50+n.getY(i)*.78+n.getZ(i)*.38);
      islandPositions.push(p.getX(i),p.getY(i),p.getZ(i));
      islandColors.push(base.r*shade,base.g*shade,base.b*shade);
    }
    g.dispose();
  }
  islandPart(new THREE.ConeGeometry(70,65,7).rotateX(Math.PI),-358,407.5,-1200,'#8171b2');
  islandPart(new THREE.CylinderGeometry(70,66,5,7),-358,441,-1200,'#b99ac9');
  for(let i=0;i<15;i++){
    const a=i*2.399963,r=12+Math.sqrt(i/15)*42,x=-358+Math.cos(a)*r,z=-1200+Math.sin(a)*r,h=7+rand()*11;
    islandPart(new THREE.BoxGeometry(8,h,9),x,445+h/2,z,i%2?'#7662a3':'#9b80b5');
    islandPart(new THREE.ConeGeometry(7,7,4).rotateY(Math.PI/4),x,448.5+h,z,'#67558e');
    islandPart(new THREE.BoxGeometry(1.6,2.4,.15),x,447+h*.4,z+4.6,'#ffe2a3');
  }
  islandPart(new THREE.CylinderGeometry(3.3,4.7,30,6),-350,459,-1198,'#9b83b9');
  islandPart(new THREE.ConeGeometry(5.5,23,6),-350,485.5,-1198,'#76619c');
  mesh(geometry(islandPositions,islandColors),cloudMaterial,'Distant inhabited spire island');

  const streaks = [], streakColors = [];
  const streakColor = new THREE.Color('#b6b5ec');
  for (let n = 0; n < 13; n++) {
    const a = n * 2.399, r = 2200 + rand() * 500, y = 850 + rand() * 650;
    const span = 350 + rand() * 650, width = 8 + rand() * 20;
    const p = [[-span / 2, 0],[-span / 8, width],[span / 2, -width],[-span / 8, -width * .5]];
    for (const i of [0,1,2,0,2,3]) {
      streaks.push(Math.cos(a) * r - Math.sin(a) * p[i][0], y + p[i][1], Math.sin(a) * r + Math.cos(a) * p[i][0]);
      streakColors.push(streakColor.r, streakColor.g, streakColor.b);
    }
  }
  const streakMaterial = cloudMaterial.clone();
  streakMaterial.uniforms = uniforms();
  streakMaterial.side = THREE.DoubleSide;
  if(!b.painterly)mesh(geometry(streaks, streakColors), streakMaterial, 'High angular cirrus');

  const ribbons = [], ribbonUV = [];
  for (let strand = 0; strand < 8; strand++) {
    const points = [];
    for (let j = 0; j <= 44; j++) {
      const t = j / 44, a = strand * TAU / 8 + t * (strand % 2 ? 1.35 : -1.25);
      const branch=Math.max(0,(t-.36)/.64);
      const r = 6 + 4 * Math.sin(t * Math.PI) + branch * branch * (strand<4?12:42);
      const halfWidth = strand < 4 ? 3.2 + t * 1.4 : 2.1 + t * 1.05;
      for (const sign of [-1, 1]) points.push([Math.cos(a) * r - Math.sin(a) * halfWidth * sign,
        -243 + (strand<4?127:145) * t, Math.sin(a) * r + Math.cos(a) * halfWidth * sign]);
    }
    for (let j = 0; j < 44; j++) for (const k of [0,2,1,1,2,3]) {
      ribbons.push(...points[j * 2 + k]); ribbonUV.push(k % 2, (j + (k > 1 ? 1 : 0)) / 44);
    }
  }
  const ribbonGeometry = geometry(ribbons);
  ribbonGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(ribbonUV, 2));
  mesh(ribbonGeometry, shader(`uniform float time;varying vec2 vUv;
    void main(){float edge=clamp(1.-abs(vUv.x-.5)*2.,0.,1.);float pulse=.85+.15*sin(vUv.y*32.-time*2.7);
    vec3 col=mix(vec3(.035,.56,.95),vec3(.62,.98,1.),pow(edge,1.3));
    gl_FragColor=vec4(col, (.42+.50*edge)*pulse);${output}}`, {
    side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
  }), 'Eight sweeping blue-white geyser streams');
  const core = mesh(new THREE.CylinderGeometry(15, 36, 106, 20, 24, true), shader(`varying vec2 vUv;uniform float time;
    void main(){float current=.5+.5*sin(vUv.x*31.416-vUv.y*7.+time*2.4);
      float crest=pow(current,7.);float rising=.5+.5*sin(vUv.y*24.-time*4.);
      vec3 col=mix(vec3(.055,.62,.94),vec3(.42,.98,1.),current*.65+rising*.25);
      col=mix(col,vec3(.80,1.,1.),crest*.72);
      gl_FragColor=vec4(col,1.);${output}}`, {
    side:THREE.FrontSide,
    vertexShader:`uniform float time;varying vec2 vUv;varying vec3 vWorld;
      void main(){vUv=uv;vec3 p=position;float t=uv.y;
        p.xz*=.90+.10*abs(t*2.-1.);p.x+=sin(t*5.-time*1.3)*2.2*sin(t*3.14159);
        p.z+=cos(t*6.-time*1.1)*1.8*sin(t*3.14159);
        vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`
  }), 'Flowing turquoise geyser trunk');
  core.position.y = -190;
  const splashPositions = [], splashColors = [];
  const ice = new THREE.Color('#c6efff'), blue = new THREE.Color('#76c6e8');
  for (let i = 0; i < 18; i++) {
    const a = TAU * i / 18, length = 45 + rand() * 90, height = 12 + rand() * 24, width = 6 + rand() * 12;
    const p = [[Math.cos(a) * 8, -243, Math.sin(a) * 8],
      [Math.cos(a) * length, -245 + height, Math.sin(a) * length],
      [Math.cos(a) * length * .67 - Math.sin(a) * width, -243, Math.sin(a) * length * .67 + Math.cos(a) * width],
      [Math.cos(a) * length * .67 + Math.sin(a) * width, -243, Math.sin(a) * length * .67 - Math.cos(a) * width]];
    for (let f = 0; f < 2; f++) for (const k of f ? [0,3,1] : [0,1,2]) {
      splashPositions.push(...p[k]);const col = f ? ice : blue;splashColors.push(col.r,col.g,col.b);
    }
  }
  mesh(geometry(splashPositions, splashColors), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }), 'Angular white ocean splash');
  const surfPositions=[],surfUV=[];
  for(let wave=0;wave<3;wave++)for(let seg=0;seg<72;seg++)for(let band=0;band<6;band++)for(const k of [0,2,1,1,2,3]){
    const a=(seg+(k>1?1:0))/72*TAU,u=(band+k%2)/6,r=25+wave*31+u*(15+wave*3);
    surfPositions.push(Math.cos(a)*r,-244+Math.sin(u*Math.PI)*3,Math.sin(a)*r);
    surfUV.push(u,a+wave*2.1);
  }
  const surfGeometry=geometry(surfPositions);
  surfGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(surfUV,2));
  mesh(surfGeometry,shader(`uniform float time;varying vec2 vUv;
    void main(){float curl=.5+.5*sin(vUv.y*5.-time*1.7);float ridge=pow(max(0.,sin(vUv.x*3.14159)),4.);
      vec3 col=mix(vec3(.035,.38,.55),vec3(.64,.93,.97),ridge*(.6+.4*curl));
      col=mix(col,vec3(.92,.77,.53),ridge*max(0.,cos(vUv.y+2.5))*.22);
      gl_FragColor=vec4(col,(.35+ridge*.60)*(.35+curl*.65));${output}}`,{
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`uniform float time;varying vec2 vUv;varying vec3 vWorld;
      void main(){vUv=uv;vec3 p=position;float swell=sin(uv.x*3.14159);
        p.y+=swell*(3.+2.*sin(uv.y*5.-time*1.7));
        p.xz*=1.+.025*sin(uv.y*4.-time*1.2);
        vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`
  }),'Three curling surf fronts around the geyser');
  const pool = mesh(new THREE.PlaneGeometry(390, 350), shader(`uniform float time;varying vec2 vUv;
    void main(){float r=length(vUv-.5)*2.;float glow=pow(max(0.,1.-r),3.);
    float rings=pow(max(0.,sin(r*39.-time*.7)),24.)*(1.-smoothstep(.25,1.,r));
    gl_FragColor=vec4(.25,.82,1.,glow*.40+rings*.12);${output}}`, {
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  }), 'Geyser sea-light and expanding ripples');
  pool.rotation.x = -Math.PI / 2;pool.position.y = -244.3;
  const mistPositions=[],mistPhases=[];
  for(let i=0;i<96;i++){
    const a=rand()*TAU,r=15+rand()*65;
    mistPositions.push(Math.cos(a)*r,0,Math.sin(a)*r);mistPhases.push(rand());
  }
  const mistGeometry=new THREE.BufferGeometry();
  mistGeometry.setAttribute('position',new THREE.Float32BufferAttribute(mistPositions,3));
  mistGeometry.setAttribute('phase',new THREE.Float32BufferAttribute(mistPhases,1));
  const geyserMist=new THREE.Points(mistGeometry,shader(`varying float vAlpha;
    void main(){float r=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-r*r),2.)*vAlpha;
      gl_FragColor=vec4(.40,.85,1.,a);${output}}`,{
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`uniform float time;attribute float phase;varying float vAlpha;
      void main(){float t=fract(phase+time*.075);vec3 p=position*(.55+t*.65);p.y=-240.+t*(25.+phase*23.);
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      gl_PointSize=(16.+phase*34.)*650./max(1.,-mv.z);vAlpha=sin(t*3.14159)*.09;}`
  }));
  geyserMist.name='Luminous geyser spray mist';geyserMist.frustumCulled=false;root.add(geyserMist);

  const barrier = mesh(new THREE.SphereGeometry(1, 80, 32, 0, TAU, 0, Math.PI / 2), shader(`
    uniform float time,storm;varying vec3 vWorld;varying vec3 vNormal;
    void main(){vec3 view=normalize(cameraPosition-vWorld);float rim=pow(clamp(1.-abs(dot(normalize(vNormal),view)),0.,1.),4.);
    float sheen=.5+.5*sin(vWorld.x*.035+time*.22)*sin(vWorld.z*.055-time*.16);
    float offsetX=vWorld.x-81.;float edge=vWorld.z+60.-.0003*offsetX*offsetX;
    float sheltered=1.-smoothstep(-2.,3.,edge);
    float seam=exp(-edge*edge/1.21)*storm;
    float halo=exp(-edge*edge/64.)*storm;
    vec3 col=mix(vec3(.003,.018,.14),vec3(.012,.16,.60),smoothstep(20.,110.,vWorld.y));
    col+=vec3(.003,.018,.035)*sheen*storm;
    float refraction=.5+.5*sin(vWorld.z*.055+sin(vWorld.x*.023)*1.8-time*.14);
    col+=vec3(.004,.035,.095)*refraction*storm*sheltered;
    col*=mix(1.,.38+.62*exp(-abs(edge)/95.),storm);
    col=mix(col,vec3(.13,.83,1.),min(1.,rim+seam+halo*.22));
    float sheet=storm*(.025+sheltered*(.71+sheen*.025));
    gl_FragColor=vec4(col,min(.96,.008+sheet+pow(rim,2.)*.82+sheen*.006+seam*.82+halo*.15));${output}}`, {
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vWorld;varying vec3 vNormal;
      void main(){vec4 p=modelMatrix*vec4(position,1.);vWorld=p.xyz;
      vNormal=normalize(vec3(position.x/length(modelMatrix[0].xyz),position.y/length(modelMatrix[1].xyz),position.z/length(modelMatrix[2].xyz)));
      gl_Position=projectionMatrix*viewMatrix*p;}`
  }), 'Great Barrier, curved blue canopy');
  barrier.scale.set(250,110,250);
  barrier.renderOrder=3;

  // These rain segments are entirely above the analytic dome. They cannot leak below it.
  function rainGeometry(count, extent) {
    const p = [], phases = [];
    for (let i = 0; i < count; i++) {
      const a = rand() * TAU, r = Math.sqrt(rand()) * extent, phase = rand();
      for (let end = 0; end < 2; end++) { p.push(Math.cos(a)*r,end,Math.sin(a)*r);phases.push(phase); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setAttribute('phase',new THREE.Float32BufferAttribute(phases,1));return g;
  }
  function rainMaterial(above) {
    return shader(`varying float vAlpha;varying vec3 vRainWorld;${above?rainOcclusion:''}
      void main(){${above?'if(shelteredRain(vRainWorld,2.5))discard;':''}gl_FragColor=vec4(${above?'.43,.72,1.':'.13,.43,.84'},vAlpha);${output}}`, {
      transparent:true,depthWrite:false,vertexShader:`uniform float time;attribute float phase;varying float vAlpha;varying vec3 vRainWorld;
      void main(){vec3 p=position;float t=fract(phase-time*${above ? '.19' : '.46'});
      ${above ? 'float base=110.*sqrt(max(0.,1.-dot(p.xz,p.xz)/115600.));p.y=base+2.+t*78.+position.y*(6.+phase*6.);' : 'p.y=-20.+t*65.+position.y*(1.1+phase*2.4);'}
      p.x+=position.y*${above ? '(1.4+phase*2.)' : '(.5+phase*1.8)'};
      p.z+=position.y*phase*.7;vAlpha=${above ? '.88' : '(.16+phase*.20)'}*(.35+.65*sin(t*3.14159));
      ${above ? 'vAlpha*=smoothstep(-30.,16.,p.z+60.-.0003*(p.x-81.)*(p.x-81.));' : ''}
      vRainWorld=(modelMatrix*vec4(p,1.)).xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`
    });
  }
  const upperRain = new THREE.LineSegments(rainGeometry(2200,335),rainMaterial(true));
  upperRain.name='Rain stopped above Barrier';upperRain.frustumCulled=false;root.add(upperRain);
  const localRain = new THREE.LineSegments(rainGeometry(560,48),rainMaterial(false));
  localRain.name='Rain after Barrier failure';localRain.frustumCulled=false;root.add(localRain);
  const ripplePositions=[], rippleCenters=[], ripplePhases=[],rippleStrengths=[], impactPositions=[], impactCenters=[], impactPhases=[], strikePositions=[], strikePhases=[];
  const rayPositions=[],rayCenters=[],rayPhases=[];
  const heroHits=[[-16,-90],[47,-80],[110,-88],[165,-83],[8,-117],[74,-108],[132,-131],[190,-150],[101,-175]];
  for(let i=0;i<heroHits.length;i++){
    const [cx,cz]=heroHits[i],phase=(i*.61803398875)%1;
    for(const ring of [.57,1]) for(let j=0;j<40;j++) for(const k of [0,2,1,1,2,3]){
      const theta=(j+(k>1?1:0))/40*TAU, radius=(k%2?1:.88)*ring;
      ripplePositions.push(Math.cos(theta)*radius*1.45,0,Math.sin(theta)*radius*.62);
      rippleCenters.push(cx,0,cz);ripplePhases.push(phase);
      rippleStrengths.push(k%2?.08:1.);
    }
    for(let spike=-1;spike<=1;spike++)for(const p of [[spike*1.8-.55,0,0],[spike*2.2,spike===0?12:6,0],[spike*1.8+.55,0,.15]]){
      impactPositions.push(...p);impactCenters.push(cx,0,cz);impactPhases.push(phase);
    }
    for(let j=0;j<16;j++)for(const p of [[0,0,0],[Math.cos(j/16*TAU)*1.6,0,Math.sin(j/16*TAU)*.75],[Math.cos((j+1)/16*TAU)*1.6,0,Math.sin((j+1)/16*TAU)*.75]]){
      impactPositions.push(...p);impactCenters.push(cx,0,cz);impactPhases.push(phase);
    }
    for(let j=0;j<6;j++){
      const dx=j===0?0:(rand()-.5)*35,dz=j===0?0:(rand()-.5)*12;
      strikePositions.push(cx+dx,0,cz+dz,cx+dx+2.2,1,cz+dz);strikePhases.push((phase+j*.13)%1,(phase+j*.13)%1);
    }
    for(const p of [[-19,0,0],[0,0,-.8],[19,0,0],[-19,0,0],[19,0,0],[0,0,.8]]){
      rayPositions.push(...p);rayCenters.push(cx,0,cz);rayPhases.push(phase);
    }
  }
  const rippleGeometry=geometry(ripplePositions);
  rippleGeometry.setAttribute('center',new THREE.Float32BufferAttribute(rippleCenters,3));
  rippleGeometry.setAttribute('phase',new THREE.Float32BufferAttribute(ripplePhases,1));
  rippleGeometry.setAttribute('strength',new THREE.Float32BufferAttribute(rippleStrengths,1));
  const ripples=mesh(rippleGeometry,shader(`varying float vAlpha;
    void main(){gl_FragColor=vec4(.06,.64,1.,vAlpha);${output}}`,{
    side:THREE.DoubleSide,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`uniform float time;attribute vec3 center;attribute float phase;attribute float strength;varying float vAlpha;
      void main(){float t=fract(time*.37+phase);float depth=clamp((-center.z-60.)/130.,0.,1.);
      vec3 p=center+position*(12.+t*5.)*mix(1.12,.78,depth);
      p.y=110.*sqrt(max(0.,1.-dot(p.xz,p.xz)/115600.))-.18;
      vAlpha=(.50+(1.-t)*.38)*strength*mix(1.,.55,depth);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`
  }),'Blue impact circles on the Barrier');
  ripples.frustumCulled=false;
  ripples.renderOrder=4;
  const impactGeometry=geometry(impactPositions);
  impactGeometry.setAttribute('center',new THREE.Float32BufferAttribute(impactCenters,3));
  impactGeometry.setAttribute('phase',new THREE.Float32BufferAttribute(impactPhases,1));
  const impacts=mesh(impactGeometry,shader(`varying float vAlpha;
    void main(){gl_FragColor=vec4(.65,.94,1.,vAlpha);${output}}`,{
    transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
    vertexShader:`uniform float time;attribute vec3 center;attribute float phase;varying float vAlpha;
      void main(){float t=fract(time*.37+phase);vec3 p=center+position*vec3(1.,.55+.45*pow(1.-t,2.),1.);
      p.y+=110.*sqrt(max(0.,1.-dot(p.xz,p.xz)/115600.))-.12;vAlpha=.8+(1.-t)*.2;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`
  }),'Blue-white impact spray above the Barrier');
  impacts.frustumCulled=false;impacts.renderOrder=4;
  const rayGeometry=geometry(rayPositions);
  rayGeometry.setAttribute('center',new THREE.Float32BufferAttribute(rayCenters,3));
  rayGeometry.setAttribute('phase',new THREE.Float32BufferAttribute(rayPhases,1));
  const rays=mesh(rayGeometry,shader(`varying float vAlpha;
    void main(){gl_FragColor=vec4(.22,.84,1.,vAlpha);${output}}`,{
    transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
    vertexShader:`uniform float time;attribute vec3 center;attribute float phase;varying float vAlpha;
      void main(){vec3 p=center+position*(.9+.1*sin(time*1.2+phase*6.28));
      p.y=110.*sqrt(max(0.,1.-dot(p.xz,p.xz)/115600.))-.23;
      vAlpha=.28+.13*sin(time*1.2+phase*6.28);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`
  }),'Horizontal blue impact rays');
  rays.frustumCulled=false;rays.renderOrder=4;
  const strikeGeometry=new THREE.BufferGeometry();
  strikeGeometry.setAttribute('position',new THREE.Float32BufferAttribute(strikePositions,3));
  strikeGeometry.setAttribute('phase',new THREE.Float32BufferAttribute(strikePhases,1));
  const strikes=new THREE.LineSegments(strikeGeometry,shader(`varying float vAlpha;varying vec3 vRainWorld;${rainOcclusion}
    void main(){if(shelteredRain(vRainWorld,9.))discard;gl_FragColor=vec4(.38,.80,1.,vAlpha);${output}}`,{
    transparent:true,depthWrite:false,vertexShader:`uniform float time;attribute float phase;varying float vAlpha;varying vec3 vRainWorld;
      void main(){float t=fract(time*.37+phase);vec3 p=position;
      p.y=110.*sqrt(max(0.,1.-dot(p.xz,p.xz)/115600.))+(1.-t)*30.+position.y*7.;
      vRainWorld=(modelMatrix*vec4(p,1.)).xyz;
      vAlpha=.35+smoothstep(.20,.7,t)*.60;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`
  }));
  strikes.name='Rain streaks meeting the Barrier impacts';strikes.frustumCulled=false;strikes.renderOrder=4;root.add(strikes);
  const emberPositions=[],emberPhases=[];
  for(let i=0;i<90;i++){
    const a=rand()*TAU,r=Math.sqrt(rand())*225;
    emberPositions.push(Math.cos(a)*r,0,Math.sin(a)*r);emberPhases.push(rand());
  }
  const emberGeometry=new THREE.BufferGeometry();
  emberGeometry.setAttribute('position',new THREE.Float32BufferAttribute(emberPositions,3));
  emberGeometry.setAttribute('phase',new THREE.Float32BufferAttribute(emberPhases,1));
  const embers=new THREE.Points(emberGeometry,shader(`varying float vAlpha;
    void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.25,.65,1.,max(0.,1.-r*r)*vAlpha);${output}}`,{
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`uniform float time;attribute float phase;varying float vAlpha;
      void main(){float t=fract(time*.13+phase);vec3 p=position;
      p.y=110.*sqrt(max(0.,1.-dot(p.xz,p.xz)/115600.))-.5-t*7.;p.x+=sin(time*.4+phase*30.)*1.6;
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      gl_PointSize=(.35+phase*.6)*650./max(1.,-mv.z);vAlpha=sin(t*3.14159)*.85;}`
  }));
  embers.name='Moon-blue vapor sparks';embers.frustumCulled=false;embers.renderOrder=4;root.add(embers);

  function updateSky(seconds,camera,weather='day') {
    time.value=seconds;
    storm.value=weather==='storm'||weather==='barrier'?1:0;
    sunset.value=weather==='sunset'?1:0;
    citySunset.value=sunset.value*THREE.MathUtils.clamp((camera.position.y+25)/25,0,1);
    sky.position.copy(camera.position);
    sun.position.copy(camera.position).addScaledVector(sunDirection,900);
    sun.quaternion.copy(camera.quaternion);
    barrier.visible=weather!=='storm';
    barrier.scale.set(weather==='barrier'?340:335,weather==='barrier'?110:165,weather==='barrier'?340:335);
    upperRain.visible=ripples.visible=impacts.visible=rays.visible=strikes.visible=embers.visible=weather==='barrier';
    stormClouds.visible=weather==='barrier'||weather==='storm';
    localRain.visible=weather==='storm'&&camera.position.y>-5;
    localRain.position.copy(camera.position);
  }
  upperRain.visible=localRain.visible=ripples.visible=impacts.visible=rays.visible=strikes.visible=embers.visible=false;
  return updateSky;
}
