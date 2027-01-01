import * as T from '../vendor/three.module.min.js';
export const group=(parent,x=0,y=0,z=0)=>{const a=new T.Group();a.position.set(x,y,z);parent.add(a);return a};
const bytes=new Uint8Array(256*256*4);
let seed=3471;
for(let i=0;i<bytes.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;bytes[i]=seed>>>24}
const tex=new T.DataTexture(bytes,256,256);
tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
export const lights={grain:{value:tex},time:{value:0},beam:{value:new T.Vector3()},eye:{value:new T.Vector3()},
 power:{value:1},flick:{value:1},laundry:{value:new T.Vector2(1,1)},creep:{value:new T.Vector2(0,0)}};
// paint styles: 1 limewash, 2 tile, 3 wood, 4 metal, 5 wet lino, 6 glazed light,
// 7 cloth, 8 skin, 9 wet hair, 10 saturated fabric
export const material=new T.ShaderMaterial({uniforms:lights,side:T.DoubleSide,
 vertexShader:`
 attribute vec4 paint;
 varying vec3 pos,N; varying vec4 pigment;
 void main(){
  vec4 v=modelMatrix*vec4(position,1.);
  pos=v.xyz;N=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
  pigment=paint;gl_Position=projectionMatrix*viewMatrix*v;
 }`,
 fragmentShader:`
 varying vec3 pos,N;varying vec4 pigment;
 uniform sampler2D grain;
 uniform vec3 beam,eye;
 uniform vec2 laundry,creep;
 uniform float time,power,flick;
 vec3 lamp(vec3 at, vec3 tint,vec3 norm,vec3 dir,float wet){
   vec3 path=at-pos;
   float d=length(path);path/=max(.01,d);
   float lum=max(dot(norm,path),0.);
   float reflectivity=pow(max(0.,dot(norm,normalize(path+dir))),25.);
   return tint*(.17+.8*lum+reflectivity*wet*1.9)/(1.+.26*d*d);
 }
 void main(){
   vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
   vec3 V=normalize(cameraPosition-pos);
   vec2 P=abs(n.y)>.68?pos.xz:vec2(abs(n.z)>.66?pos.x:pos.z,pos.y);
   vec3 g=texture2D(grain,P*.51).rgb-.5;
   vec3 m=texture2D(grain,P*.039).rgb-.5;
   vec3 h=texture2D(grain,P*.011).rgb-.5;
   vec3 albedo=pigment.rgb;
   float style=pigment.a;
   float rough=0.,wet=.12;
   if(style>5.5&&style<6.5){gl_FragColor=vec4(albedo*flick,1.);return;}
   if(style>.5&&style<1.5){
    rough=.21;albedo*=.98+.24*h.r+.15*m.g+.11*g.r;
    albedo*=1.-.33*smoothstep(.22,.47,texture2D(grain,P*vec2(.085,.009)).x-.45)*max(0.,.9-pos.y*.52+h.g);
   }else if(style>1.5&&style<2.5){
    vec2 grid=fract(P*4.);
    float seam=min(min(grid.x,1.-grid.x),min(grid.y,1.-grid.y));
    albedo*=.98+.26*texture2D(grain,(floor(P*4.)+.5)/256.).r;
    albedo=mix(albedo*.29,albedo,smoothstep(.0,.017,seam));
    rough=.043;wet=.84;
   }else if(style>2.5&&style<3.5){
    albedo*=.9+.3*h.r+.16*m.r+.071*sin(123.*P.x+15.*h.r+3.6*m.r);
    wet=.35;rough=.055;
   }else if(style>3.5&&style<4.5){
    rough=.095;wet=1.35;albedo*=.96+.12*g.x+.08*m.y;
   }else if(style>4.5&&style<5.5){
    float pool=smoothstep(.07,.25,h.x+.33*m.y);
    rough=.07+.085*pool;wet=.87+pool*1.85;
    albedo*=.95+.19*h.g+.22*g.g+.15*m.r-.28*pool;
    vec2 edge=abs(fract(P*1.38)-.5);
    albedo*=1.-.23*smoothstep(.491,.5,max(edge.x,edge.y));
   }else if(style>7.5){
    albedo*=1.+.12*g.r+.13*m.r;
    rough=.07;
   }else if(style>6.5){albedo*=1.+.16*g.r+.18*m.r;rough=.22;}
   n=normalize(n+rough*(g*.55+.45*m));
   vec3 warm=vec3(1.,.61,.3),cool=vec3(.52,.9,.95);
   float side=pos.x>0.?1.:-1.;
   float z=clamp(floor((pos.z+3.)/6.)*6.,-6.,6.);
   float bank=pos.x< -2.&&pos.z>0.&&pos.z<8.?(pos.z<4.?laundry.x:laundry.y):1.;
   float door=1.-smoothstep(1.,3.,abs(abs(pos.z)-5.));
   float nearHall=1.-smoothstep(1.95,3.8,abs(pos.x));
   vec3 light=vec3(.084,.109,.138)+.048*n.y;
   light+=lamp(vec3(0.,2.94,z),cool*1.29*flick,n,V,wet)*(nearHall+.24*door);
   light+=lamp(vec3(side*1.82,2.38,z+2.14),warm*1.15,n,V,wet)*nearHall;
   light+=lamp(vec3(side*6.8,2.91,pos.z>0.?4.3:-5.3),vec3(.75,.89,.84)*1.78,n,V,wet)*bank;
   light+=lamp(vec3(side*9.38,2.18,pos.z>0.?3.45:-6.86),warm*1.26,n,V,wet);
   light+=lamp(vec3(side*3.82,2.36,9.73),warm*2.,n,V,wet);
   light+=lamp(vec3(0.,2.56,-11.65),warm*1.9,n,V,wet);
   light+=lamp(vec3(side*6.66,1.95,-10.65),vec3(.32,.54,1.)*1.49,n,V,wet);
   vec3 ray=pos-eye;
   float d=length(ray),r=length(normalize(ray)-beam);
   float cone=1.-smoothstep(.17,.42,r+.009*h.y);
   float hotspot=(1.-smoothstep(.03,.17,r))*.23;
   float spot=power*(.92*cone+hotspot+.11*max(0.,1.-r))*(.21+.79*max(0.,dot(n,-normalize(ray))))/(1.+.084*d*d);
   light+=vec3(1.,.947,.789)*spot*.94;
   float ao=1.-.31*exp(-max(pos.y,0.)*6.)-.26*exp(-max(3.21-pos.y,0.)*7.);
   if(style>4.5&&style<5.5)ao=1.-.45*exp(-min(abs(10.-abs(pos.x)),abs(2.-abs(pos.x)))*5.);
   vec3 col=light*albedo*ao;
   if(style>7.5){
    float edge=pow(1.-clamp(dot(n,V),0.,1.),3.);
    if(style<8.5)col*=vec3(.90,.91,.94);
    col+=vec3(.39,.55,.63)*(.048+.111*spot)*edge;
    if(style>8.5){
     vec3 rim=normalize(V+vec3(.32,.68,-.46));
     float wetFold=pow(max(0.,dot(n,rim)),26.);
     float glint=pow(max(0.,dot(n,V)),52.);
     col+=vec3(.44,.62,.71)*(.19*wetFold+.13*edge)*(.88+.56*g.g);
     col+=vec3(.18,.22,.23)*(.12+spot)*glint;
    }
   }
   if(style>4.5&&style<5.5){
    float width=abs(pos.x-h.x*.55-m.r*.38);
    float smear=exp(-width*width*2.35)*(.29+.27*g.x+.12*h.z)*smoothstep(0.,.9,1.-V.y);
    col+=mix(cool,warm,smoothstep(.35,2.45,abs(z-pos.z)))*smear*wet;
    col*=.98-.56*exp(-5.*abs(abs(pos.x)-9.));
   }
   if((pos.y>3.18&&style<7.5)||pos.y<.03){
    float d2=length((pos.xz-creep)*vec2(1.,.76));
    col*=1.-(pos.y>3.18?.8:.52)*exp(-d2*d2*1.8);
   }
   if(wet>.5)col+=vec3(.36,.35,.29)*min(1.3,wet)*spot*pow(max(0.,dot(n,V)),32.);
   col=mix(col,vec3(.042,.083,.093),smoothstep(2.,27.,length(pos-cameraPosition))*.92);
   col=col/(1.+max(vec3(0.),col-.63)*.92);
   gl_FragColor=vec4(pow(max(col,vec3(0.)),vec3(1.09)),1.);
 }`});
const templates=new Map();
function shape(p,key,make,color,k,x,y,z,w,h,d){
 const name=key+':'+color+':'+k;
 let geo=templates.get(name);
 if(!geo){
  geo=make();const a=new Float32Array(geo.attributes.position.count*4);
  for(let i=0;i<a.length;i+=4){a[i]=((color>>16)&255)/255;a[i+1]=((color>>8)&255)/255;a[i+2]=(color&255)/255;a[i+3]=k}
  geo.setAttribute('paint',new T.BufferAttribute(a,4));templates.set(name,geo)
 }
 const o=new T.Mesh(geo,material);p.add(o);o.scale.set(w,h,d);o.position.set(x,y,z);return o;
}
export function box(p,c,x,y,z,w,h,d,k=0){return shape(p,'b',()=>new T.BoxGeometry(),c,k,x,y,z,w,h,d)}
export function ball(p,c,x,y,z,w,h,d,k=0){return shape(p,'s',()=>new T.SphereGeometry(.5,12,9),c,k,x,y,z,w,h,d)}
export function cyl(p,c,x,y,z,r,h,k=4,ratio=1){return shape(p,'c'+ratio,()=>new T.CylinderGeometry(ratio,1,1,16),c,k,x,y,z,r,h,r)}
export function ring(p,c,x,y,z,r,t,k=4){return shape(p,'r'+t,()=>new T.TorusGeometry(1,t,6,24),c,k,x,y,z,r,r,r)}
const yAxis=new T.Vector3(0,1,0),v=new T.Vector3();
export function span(o,a,b){
 v.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);o.scale.y=v.length();
 o.position.set(a[0]+v.x/2,a[1]+v.y/2,a[2]+v.z/2);o.quaternion.setFromUnitVectors(yAxis,v.normalize());return o
}
export function rod(p,c,a,b,r,k=4,ratio=1){return span(cyl(p,c,0,0,0,r,1,k,ratio),a,b)}
// Bake each immutable assembly to one draw call, retaining its local pivot.
export function bake(root){
 root.updateWorldMatrix(true,true);
 const inv=root.matrixWorld.clone().invert(),all=[];let size=0,count=0;
 root.traverse(o=>{if(o.isMesh&&o.material===material){all.push(o);size+=o.geometry.attributes.position.count;count+=o.geometry.index.count}});
 if(!size)return;
 const pos=new Float32Array(size*3),norm=new Float32Array(size*3),colors=new Float32Array(size*4),index=new Uint32Array(count);
 let i=0,j=0;
 for(const o of all){
  const g=o.geometry,m=new T.Matrix4().multiplyMatrices(inv,o.matrixWorld);
  const a=g.attributes.position.clone().applyMatrix4(m),n=g.attributes.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(m));
  pos.set(a.array,i*3);norm.set(n.array,i*3);colors.set(g.attributes.paint.array,i*4);
  for(const k of g.index.array)index[j++]=i+k;
  i+=a.count;o.removeFromParent()
 }
 const geo=new T.BufferGeometry();
 for(const [name,data,k] of [['position',pos,3],['normal',norm,3],['paint',colors,4]])geo.setAttribute(name,new T.BufferAttribute(data,k));
 geo.setIndex(new T.BufferAttribute(index,1));root.add(new T.Mesh(geo,material));
}
export function label(p,text,x,y,z,w,h,ang=0,ink='#ffe6a4',paper='#182426'){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
 const g=canvas.getContext('2d');g.fillStyle=paper;g.fillRect(0,0,512,128);
 g.strokeStyle=ink;g.lineWidth=2;g.strokeRect(7,7,498,114);
 g.fillStyle=ink;g.font='bold 77px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,70,474);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
 o.position.set(x,y,z);o.rotation.y=ang;p.add(o);return o
}
let halo;
export function glow(parent,x,y,z,c,size,opacity=.3){
 if(!halo){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const g=canvas.getContext('2d'),grad=g.createRadialGradient(64,64,0,64,64,64);
  for(const [stop,a] of [[0,1],[.18,.34],[.5,.09],[1,0]])grad.addColorStop(stop,'rgba(255,255,255,'+a+')');
  g.fillStyle=grad;g.fillRect(0,0,128,128);halo=new T.CanvasTexture(canvas)
 }
 const sprite=new T.Sprite(new T.SpriteMaterial({map:halo,color:c,depthWrite:false,opacity,transparent:true,blending:T.AdditiveBlending}));
 sprite.position.set(x,y,z);sprite.scale.setScalar(size);parent.add(sprite);return sprite
}
