import {layout,colors,guest,targetRoom,room,jobFloor,plots,stairs,availablePlots,publicClean} from './sim.js'
import * as P from './plan.js'
import * as M from './site.js'
import * as N from './night.js'

let c,seed=5
function random(){seed=(seed*16807)%2147483647;return seed/2147483647}
function rect(x,y,w,h,fill,r=0,stroke='',lw=1){
  if(!r && !stroke){c.fillStyle=fill;c.fillRect(x,y,w,h);return}
  c.beginPath()
  c.roundRect(x,y,w,h,r)
  paint(fill,stroke,lw)
}
function paint(fill,stroke,lw){
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=lw;c.strokeStyle=stroke;c.stroke()}
}
function oval(x,y,rx,ry,fill,stroke='',lw=1,angle=0){
  c.beginPath()
  c.ellipse(x,y,rx,ry,angle,0,Math.PI*2)
  paint(fill,stroke,lw)
}
function dot(x,y,r,f,s,l){oval(x,y,r,r,f,s,l)}
function path(p,fill,stroke,lw=1){
  c.beginPath()
  for(let i=0;i<p.length;i+=2) c.lineTo(p[i],p[i+1])
  if(fill)c.closePath()
  paint(fill,stroke,lw)
}
function line(stroke,lw,...p){path(p,'',stroke,lw)}
function group(x,y,angle=0,s=1){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s)
}
function end(){c.restore()}
function label(x,y,t,size,color,weight=900,font='Trebuchet MS, Arial'){
  c.textAlign='center';c.textBaseline='middle'
  c.fillStyle=color;c.font=weight+' '+size+'px '+font;c.fillText(t,x,y)
}
function grad(y,dy,col1,col2){
  const g=c.createLinearGradient(0,y,0,y+dy)
  g.addColorStop(0,col1);g.addColorStop(1,col2);return g
}
const dark='#563e39',shade='#533b3940',ivory='#fff4d6',teal='#154e57'
function leaf(x,y,angle,len,w,color,split=false){
  group(x,y,angle)
  if(split){
    path([0,0,len*.23,-w*.76,len*.63,-w,len*.52,-w*.35,len*.7,-w*.85,len*.83,-w*.6,len*.66,-w*.17,len*.86,-w*.42,len,0,len*.81,w*.63,len*.76,w*.27,len*.72,w*.8,len*.54,w,len*.62,w*.25,len*.43,w*.97,len*.16,w*.64],color)
  } else {
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(len*.38,-w,len,0);c.quadraticCurveTo(len*.5,w,0,0);c.fillStyle=color;c.fill()
  }
  path([0,0,len*.34,-w*.5,len*.66,-w*.55,len,0],'#fff99547')
  line('#254c3c4d',.6,1,0,len*.93,0)
  end()
}
function pot(x,y,s=1){
  group(x,y,0,s)
  oval(2,2,7,5,shade);dot(0,0,6,'#a94e31');dot(0,-1.7,6,'#f2975e');dot(0,-1.7,4.7,'#785338')
  for(let i=0;i<9;i++)leaf(0,-2,i*2.39,10-i*.43,5,['#167665','#2d985d','#70af3c','#297548'][i%4])
  end()
}
function palm(x,y,s=1,angle=0){
  group(x,y,angle,s)
  c.save();c.translate(10,12);c.scale(1.05,.8)
  for(let i=0;i<9;i++)oval(15*Math.cos(i*.7),15*Math.sin(i*.7),19,4,'#67413422','',0,i*.7)
  c.restore()
  line('#96583a',5,0,8,-2,3,0,-1)
  for(let i=0;i<11;i++)leaf(0,0,i*2.4,28+random()*11,5+random()*2,['#176651','#1f7955','#237349','#318753'][i%4],true)
  for(let i=0;i<8;i++)leaf(0,0,i*2.4+.3,16+random()*12,5,['#9ebb41','#4b9c50','#6ea446','#9bbf3d'][i%4],true)
  dot(-.8,-1,2.4,'#e1cd55')
  end()
}
function bush(x,y,s=1,flowers=false){
  group(x,y,0,s)
  oval(2,3,13,9,shade)
  for(let i=0;i<23;i++){
    const a=2.4*i,r=11-i*.41,u=Math.cos(a)*r,v=Math.sin(a)*r*.8
    dot(u,v,3+random()*2,['#2d7854','#318445','#569847','#94b544'][Math.floor(i/6)])
    if (flowers && i%4===0){
      dot(u,v,2.2,'#d94c55');dot(u-.5,v-1,1.8,'#ff836b');dot(u,v-.3,.65,ivory)
    }
  }
  end()
}
function cactus(x,y,s){
  group(x,y,0,s)
  oval(4,4,8,3,shade)
  for (const [col,width,dx] of [['#30694f',6,0],['#6d9d52',4,-.6],['#baca61',1,-1.6]]) {
    line(col,width,dx,3,dx,-16)
    line(col,width*.7,dx,-4,-6+dx,-7,-6+dx,-11)
    line(col,width*.7,dx,-8,6+dx,-10,6+dx,-16)
  }
  dot(0,-18,2.2,'#ff654d');end()
}
function terrain(){
  rect(-530,-440,1460,1500,'#efbb7f')
  for(let i=0;i<1500;i++){
    const x=random()*1460-530,y=random()*1500-440
    oval(x,y,6+random()*33,2+random()*11,i%2?'#e5946326':'#ffe6a22e')
    for(let k=0;k<6;k++)oval(x+random()*30,y+random()*16,random()*2.2,random()*1.25,'#af5d3940')
  }
  for(let i=0;i<730;i++){
    const x=random()*1460-530,y=random()*1500-440
    if (x>-25 && x<425 && y>-134 && y<577 || x>-200 && x<600 && y>100 && y<382 || y>520 && y<658) continue
    const scale=.5+random()*.88
    if(i%11===1) cactus(x,y,scale)
    else if(i%4===0) bush(x,y,scale,i%3===0)
    else {
      oval(x+2,y+2,7*scale,4*scale,'#c77d54')
      oval(x,y,7*scale,4*scale,'#d38d5e')
      oval(x-2,y-2,5*scale,2*scale,'#f5c486')
      for(let j=0;j<7;j++)leaf(x+8,y+5,Math.PI+j*.5,random()*9,3,'#9b9f4d')
    }
  }
  rect(-530,555,1460,93,'#c28863')
  rect(-530,558,1460,86,'#62616a')
  for(let i=-530;i<930;i+=45)rect(i,600,22,2,'#ffe7a4')
  for(const y of [564,636])rect(-530,y,1460,1.6,'#e3cfb4')
  for(const x of [-274,530]){
    for (let i=0;i<10;i++)bush(x+i*18,538,.85,i%4===0)
    palm(x,536,1.5)
    palm(x+132,536,1.2)
  }
}
function tile(x,y,w,h,d,base,a,b){
  rect(x,y,w,h,base)
  for(let i=0;i<w;i+=d)for(let j=0;j<h;j+=d){
    rect(x+i+.35,y+j+.35,Math.min(w-i,d)-.7,Math.min(h-j,d)-.7,random()>.5?a:b)
  }
}
function boards(x,y,w,h){
  // Align the grain across grid cells so a row reads as continuous planks.
  const oak=['#e6a862','#ecb272','#e8ad69','#e3a361','#eaae6b']
  const pitch=20/3
  rect(x,y,w,h,oak[2])
  for(let j=0;j<h-.01;j+=pitch){
    const row=Math.round((y+j)/pitch),offset=row*17%43
    for(let a=Math.floor((x+offset)/43)*43-offset;a<x+w;a+=43){
      const u=Math.max(x,a),length=Math.min(x+w,a+43)-u
      const tone=(Math.floor((a+offset)/43)+row*3)%oak.length
      rect(u,y+j,length+.15,Math.min(pitch+.1,h-j),oak[tone])
      rect(u,y+j,length,.55,'#91512e73')
      rect(u,y+j+.55,length,.55,'#fff3b940')
      if(u===a)rect(u,y+j,.65,Math.min(pitch,h-j),'#934b2959')
    }
  }
}
function wall(x,y,w,h){
  rect(x+1.6,y+3,w+1,h+1,'#63363544',.8)
  rect(x,y,w,h,'#774836',.6,'#563832',1.25)
  rect(x+.5,y-.4,w-1,h-2,'#f6d29a',.6,'#975b3e',.6)
  rect(x+.5,y-.5,w-1,1.3,'#ffedbc')
}
function table(x,y,w,h,tint='#d68144'){
  rect(x+2,y+3,w,h,'#462c2b50',2)
  rect(x+.5,y+1.5,w,h,'#462c2b51',2)
  rect(x,y,w,h,'#99532f',2,dark,1)
  rect(x,y-1,w,h-2,tint,2,'#894431',.7)
  rect(x+1.5,y,w-3,1.4,'#ffe7a97a',1)
}
function pillow(x,y,w=16,h=10,a=0){
  group(x,y,a)
  rect(.5,1.5,w,h,'#b8977c',2)
  rect(0,0,w,h,'#fcead6',2,'#b6927a',.7)
  rect(1.5,.7,w-3,h-3,'#fffdf1',2)
  end()
}
function bed(x,y,color,dirty,small=false,suite=false){
  group(x,y)
  const w=small?22:43,h=small?40:54
  rect(2,1,w+3,h+5,'#4c292b44',3)
  rect(0,0,w+3,h+4,'#4c292b60',3)
  rect(-1,-4,w+2,h+6,'#904a33',2,dark,1)
  rect(0,-4,w,5,'#c47c4c',1)
  for(let a=2;a<w;a+=5)rect(a,-3.5,2,4,'#ab5d37')
  rect(0,1,w,h,'#ba9c8b',3,dark,.8)
  rect(0,0,w,h-3,'#fff6df',2.5)
  pillow(2,2,small?17:18,10,dirty?.18:-.05)
  if(!small)pillow(22,dirty?9:1,18,10,dirty?-.32:.035)
  rect(-.3,14,w+.6,h-15,color,2,'#6d423a',.65)
  rect(-.3,h-6,w+.6,5,'#40264237',1.5)
  rect(.7,15,2,h-21,'#ffffff3f')
  rect(w-3,15,2.5,h-18,'#452e4633',1)
  for(const [i,j,r] of small?[[11,28,8]]:[[8,25,5.6],[21.5,29,8],[35,33,5.6]]){
    if(color===colors[0] || color===colors[2]){
      for(let k=0;k<5;k++){
        const a=k*Math.PI*2/5-.45
        oval(i+r*.53*Math.cos(a),j+r*.53*Math.sin(a),r*.54,r*.3,'#fff4d6ed','',0,a)
      }
      dot(i,j,r*.25,'#ffc844','#ac6329',.55)
    }else{
      path([i,j-r,i+r*.32,j-r*.32,i+r,j,i+r*.32,j+r*.32,i,j+r,i-r*.32,j+r*.32,i-r,j,i-r*.32,j-r*.32],'#fff7e2eb')
      dot(i,j,r*.25,color)
    }
  }
  if(dirty) {
    path([0,10,22,18,37,33,w,24,w,11,27,15,19,10],'#fff6de','#ba9474',.65)
    line('#93464455',1.5,5,23,17,28,11,39,20,43)
    pillow(-5,42,15,8,.35)
  } else {
    rect(-.6,12,w+1.2,6,'#faffee',1.5,'#927b6a',.65)
    rect(2,16,w-4,1,'#cbbcac')
  }
  if(!small){
    rect(0,h-14,w,6,suite?'#ffcd56':'#fff4dccc',.8)
    rect(0,h-12,w,1.8,suite?'#bc6d24':color)
  }
  end()
}
function chair(x,y,color,ang=0,s=1){
  group(x,y,ang,s)
  rect(-9,-7,22,21,'#462a2b61',6)
  rect(-10,-8,21,20,'#462a2b4d',5)
  rect(-10,-9,20,19,color,5,dark)
  rect(-7,-6,14,14,'#ffebb23f',3.5,'#4e363347',1)
  rect(-10,-10,20,6,color,3,dark,.8)
  rect(-8,-9,16,1.7,'#fff9ce7a',1)
  for(const u of [-10,6])rect(u,-5,4,13,color,2,'#64433a',.65)
  end()
}
function lamp(x,y){
  const glow=c.createRadialGradient(x,y,0,x,y,18)
  glow.addColorStop(0,'#ffec80cc');glow.addColorStop(1,'#ffec8000')
  dot(x,y,18,glow)
  oval(x+1,y+1,5,4,'#7f482b')
  dot(x,y-1,5,'#ffbf43','#8a512c',.85)
  dot(x,y-2,3.8,'#fff3af')
  dot(x,y-2,.98,'#ffcb71')
}
function bath(){
  tile(5,73,43,33,8,'#b4bab1','#e6efe0','#fff2d6')
  wall(4,71,45,3.2);wall(46,90,3.5,17)
  rect(7,76,15,26,'#acd5d5',2,teal,.8)
  rect(9,78,11,22,'#f3f5e5',2)
  rect(10,79,9,20,'#bfe4de',1.6)
  dot(14,96,1,'#91afb0')
  line('#fcfffe',1,12,88,16,84)
  rect(26,76,13,5,'#fffcef',1,'#80766a',.8)
  oval(32.5,85,5,6.6,'#fffdf3','#827867',.85)
  oval(32.5,85,3.2,4,'#a8c9c7')
  rect(26,96,13,8,'#fff9eb',1,'#827867',.7)
  oval(32,99.5,4.8,2.5,'#b1cbc7')
  rect(31,101,2,3,'#8b9597')
}
function fixture(i,color,dirty=false,suite=false){
  group(0,0,i.rot*Math.PI/2)
  if(i.kind==='bed'||i.kind==='cot'){
    const small=i.kind==='cot'
    c.scale(small?.8:.83,small?.9:.68)
    bed(small?-11:-21.5,small?-18:-24,color,dirty && !small,small,suite)
  }else if(i.kind==='shower'){
    rect(-7,-6,17,17,'#183b4352',2)
    rect(-8,-8,16,16,'#f1ffff',2,teal,.9)
    rect(-6,-6,12,12,'#89d9d4',2,'#549992',.7)
    line('#eeffff',1,-4,1,1,-4,4,-4,-1,1)
    dot(3,3,1.3,'#48888d')
    rect(-2,-8,4,3,'#c6daec',1,teal,.65)
  }else if(i.kind==='wc'){
    oval(1,3,6,7,shade)
    oval(0,1.5,5.6,6.6,'#fffdf3','#827867',.85)
    oval(0,1.5,3.2,4,'#a8c9c7')
    rect(-6.5,-8,13,5,'#fffcef',1,'#80766a',.8)
    dot(3,-6,.8,'#789394')
  }else if(i.kind==='chair')chair(0,0,color,0,.79)
  else if(i.kind==='desk'){
    table(-17,-6,34,13)
    rect(-7,-5,14,9,'#496171',1,dark,.7)
    rect(-6,-4,12,3,'#9bdbda',.6)
    rect(-4,1,8,2,'#bcc7c8')
    dot(11,-1,2.7,ivory,dark,.6);dot(11,-1,1.7,dark)
  }else if(i.kind==='front'){
    table(-19,-8,38,17,'#b7673c')
    rect(-17,-5,13,9,teal,1,dark,.8);rect(-16,-4,11,5,'#89c6bd')
    dot(10,0,5,'#7c422b');dot(10,-1,4,'#ffb427',dark,.7);dot(9,-2,1.7,ivory)
  }else if(i.kind==='wash'){
    rect(-16,-7,36,19,'#193d4359',3)
    for(const x of [-9,9]){
      rect(x-8,-9,16,18,'#fff2dc',2,dark,1);dot(x,1,6,'#78929c',dark,.75)
      dot(x,1,4,'#2e5669');oval(x,2,3,1.6,'#78d2ee');dot(x+5,-6,1,'#da7146')
    }
  }else if(i.kind==='food'){
    rect(-7,-7,18,19,'#193d4359',2)
    rect(-8,-9,16,18,'#e0614c',2,dark,1)
    rect(-6,-2,12,8,dark,1)
    label(0,-5,'Soda',4.6,ivory)
    for(let j=0;j<3;j++)rect(-5+j*4,0,2.5,4,colors[j],1)
  }else if(i.kind==='lamp'){table(-7,-6,14,13);lamp(0,0)}
  else if(P.lures.includes(i.kind))lure(i.kind)
  else pot(0,0,.86)
  end()
}
// Lures are ordinary furniture by day. The residents are drawn on top at night.
function lure(kind){
  if(kind==='wardrobe'){
    rect(-7,-6,18,17,shade,2);rect(-9,-9,18,17,'#7c4630',1.5,dark,1)
    rect(-8,-8,16,5,'#a9683f',1);rect(-7.5,-2,7,9,'#8f5335',.6,'#57301f',.6);rect(.5,-2,7,9,'#8f5335',.6,'#57301f',.6)
    dot(-1.6,3,.8,'#ffcf62');dot(1.6,3,.8,'#ffcf62')
  }else if(kind==='mirror'){
    oval(2,3,7,8,shade);oval(0,0,7,8.6,'#c98e37',dark,1);oval(0,0,5.2,6.8,'#bfe6e8','#7d5522',.6)
    line('#fff',1.3,-3,1,1,-4);line('#fff',.8,-1,3,3,-2)
  }else if(kind==='valve'){
    rect(-9,-2.5,18,5,'#9aa6a6',1,dark,.8);dot(0,0,6,'#d14d3b',dark,1);dot(0,0,3.6,'#f3d9ae')
    line('#d14d3b',1.8,-4,0,4,0);line('#d14d3b',1.8,0,-4,0,4);dot(0,0,1.3,dark)
  }else if(kind==='fan'){
    rect(-8,-8,16,16,'#dfe3da',2,dark,1);dot(0,0,6.3,'#33474e')
    for(let k=0;k<4;k++)leaf(0,0,k*Math.PI/2+.4,6,2.6,'#9db0b1')
    for(const v of [-4,0,4])line('#f4f2e4',.9,-7,v,7,v)
  }else if(kind==='pail'){
    oval(2,3,7,5,shade);dot(0,0,6.6,'#b7c4c4',dark,1);dot(0,0,5,'#4aa9b5');oval(-1,-1,2.6,1.2,'#c9f4f2')
    line('#6b7b7d',1,-6.4,-1,-4,-7,4,-7,6.4,-1)
  }else if(kind==='top'){
    oval(2,4,5,2.4,shade);path([0,7,-6,-1,6,-1],'#d9503e',dark,.9);oval(0,-1,6,2.6,'#ffcb54',dark,.9);line('#8a512c',1.8,0,-2,0,-7)
  }else{
    rect(-2,0,4,8,'#54666b',1,dark,.7);oval(0,8,5,2,'#54666b',dark,.7)
    rect(-7,-7,12,8,'#e9ecdf',1.5,dark,.9);rect(5,-5,3.5,4,'#33474e',.6,dark,.6);dot(-4,-4.4,1.1,'#e5432f')
  }
}
// One small figure per Night Maintenance encounter. Feet stand at the origin.
function spirit(id,t,held=false){
  const sway=Math.sin(t*1.7),pale='#d8e6df',ink='#15202c'
  const eyes=(x,y,color='#fff7c8',gap=2.6,r=1)=>{for(const z of [-1,1])dot(x+z*gap,y,r,color)}
  if(id==='wardrobe'){
    if(!held)path([-8,-1,-22+sway*3,17,-15,20,-10+sway*2,25,-4,19,3,22,8,-1],'#0b122599')
    rect(-12,-34,24,35,'#64351f',2,dark,1.2);rect(-13.5,-36,27,5,'#925536',1.5,dark,.9)
    if(held){
      rect(-10,-29,9.5,27,'#8b5032',.8,'#492616',.8);rect(.5,-29,9.5,27,'#8b5032',.8,'#492616',.8)
      line('#f3e4c0',1.7,-5,-17,5,-13);line('#f3e4c0',1.7,-5,-13,5,-17)
      dot(0,-10,2.3,'#ffc53c',dark,.7)
    }else{
      rect(-10,-29,20,27,'#080d16',.8)
      path([-10,-29,-18,-26,-18,2,-10,-2],'#8b5032','#492616',.9);path([10,-29,18,-26,18,2,10,-2],'#8b5032','#492616',.9)
      eyes(0,-20+sway*.6)
      for(const z of [-1,1])for(let k=0;k<3;k++)line(pale,1.1,z*10,-13+k*2,z*13,-12+k*2.4)
    }
  }else if(id==='ceiling'){
    // She is seen from above, flat against the ceiling.
    for(const [x,y,k] of [[-9,-13,0],[9,-14,2],[-10,0,3],[9,1,1]]){
      const m=Math.sin(t*3+k)*1.6
      line(ink,3.6,x*.35,y*.55-4,x+m,y);line('#a9bfc0',2.2,x*.35,y*.55-4,x+m,y)
      for(const f of [-1,0,1])line('#a9bfc0',.8,x+m,y,x+m+f*1.8+Math.sign(x),y+Math.sign(y+6)*2.6)
    }
    oval(0,-4,5.4,9,'#737f83',ink,.9);path([-5,-1,-7,8,-3,6,0,10,3,6,7,8,5,-1],'#606d73',ink,.7)
    dot(0,-14,5.6,'#121822',ink,.8);oval(0,-15.6,2.6,2,'#c2d3ce');eyes(0,-15.8,'#101318',1.1,.5)
    for(let k=-2;k<3;k++)line('#121822',1.5,k*1.9,-11,k*2.7+sway,-2+Math.abs(k))
    const drop=(t*14)%16
    dot(-4,4+drop*.7,1,'#8be4ee');dot(5,1+(drop+7)%16*.7,.9,'#8be4ee')
  }else if(id==='girl'){
    oval(0,1,9,3.6,'#17384b70')
    for(const z of [-1,1])rect(z*2.6-1.9,-6,3.8,7,'#c62f33',1.2,dark,.7)
    path([-4.5,-17,-7,-5,7,-5,4.5,-17],'#dfa52c',dark,.9)
    for(const v of [-14,-11,-8])line('#6f4522',1,-1.4,v,1.4,v)
    for(const z of [-1,1]){line(dark,3.6,z*4.6,-15,z*6.6,-9);line('#dfa52c',2.4,z*4.6,-15,z*6.4,-10);dot(z*6.6,-8.4,1.5,'#333e51')}
    dot(0,-22,6,'#dce8df',dark,.9);path([-6.4,-18,-6.8,-25,-3,-28.6,3,-28.6,6.8,-25,6.4,-18,4.4,-23,-4.4,-23],'#5a3c2e',dark,.7)
    eyes(0,-21,'#26323c',2.1,.9);rect(-5,-17.5,10,3,'#8d2f45',1.4,dark,.6)
    if(held){group(12,-1,Math.sin(t*9)*.12,.75);lure('top');end()}
  }else if(id==='laundry'){
    rect(-10,-34,20,35,held?'#d5c388':'#21384a',1.5,dark,1.2);rect(-8,-32,16,31,held?'#fff0a6':'#3d6276',1)
    oval(0,-19,4,5,ink);rect(-6.5,-14,13,13,ink,3);rect(-5.5,-26,11,3,ink,1);rect(-3.5,-29,7,4,ink,1)
    if(!held){eyes(0,-19,'#eaf7ff',1.5,.7);dot(6,-20+Math.abs(Math.sin(t*6))*2,1.8,pale)}
    line('#ffffff66',1,-6,-30,-2,-3)
  }else if(id==='mirror'){
    rect(-10,-33,20,31,'#b47b2f',3,dark,1.1);rect(-8,-31,16,27,held?'#1d2b3a':'#a9d3d8',2)
    if(held){
      for(let k=0;k<5;k++)line('#40566a',1,-8,-26+k*5,8,-26+k*5)
      line('#f3e4c0',1,0,-4,0,1);dot(0,1.6,1.1,'#f3e4c0')
    }else{
      rect(2.5,-29,4.6,25,'#4c5a60',2);dot(4.8,-28,2.4,'#9fa9a4')
      dot(-1.5,-18,5,'#f0bd8f',dark,.7);rect(-6,-12,9,8,'#2c6ca0',2);path([-6.5,-20,-5,-24,2,-24,3.6,-20],'#4a3328')
      eyes(-1.5,-19,'#111',1.7,.7);path([-5,-16.8,-1.5,-13,2,-16.8],'#fff',ink,.6)
    }
  }else if(id==='follower'){
    c.globalAlpha*=held?.45:.92
    for(let k=0;k<3;k++)line('#0a0f1a66',2.6,-2+k*2,-4,-5+k*5+sway*2,3)
    path([-3,-30,-5,-12,-3,1,3,1,5,-12,3,-30],ink);oval(0,-34,3.2,4.6,ink)
    for(const z of [-1,1])line(ink,1.7,z*3,-28,z*6,-15,z*5+sway,-3)
    if(held)for(let k=0;k<9;k++)dot(8+Math.cos(k*.7)*3.6,-16+Math.sin(k*.7)*6,1.2,'#d2793c',dark,.4)
    else eyes(0,-35,'#ecf4e8',1.2,.55)
  }else if(id==='pipes'){
    for(const x of [-7,7]){rect(x-2.4,-35,4.8,36,'#b9835a',1.5,dark,.9);line('#f2c795',1,x-1,-33,x-1,-1)}
    rect(-12,-9,24,4,'#8c9a9a',1,dark,.8)
    if(held){dot(7,-18,5,'#d14d3b',dark,.9);dot(7,-18,2,'#f3d9ae')}
    else{
      const k=Math.abs(Math.sin(t*5))*3
      oval(0,-20,4,5.5,'#090d15');line(ink,4.2,0,-20,10+k,-24);line(pale,2.8,0,-20,10+k,-24)
      for(const f of [-1.6,0,1.6])line(pale,1.1,10+k,-24,14+k,-24+f*1.5)
      for(const r of [5,8]){c.beginPath();c.arc(14+k,-24,r,-.6,.6);c.strokeStyle='#ffe9a1';c.lineWidth=1.1;c.stroke()}
    }
  }else if(id==='vent'){
    rect(-11,-26,22,20,'#dfe3da',2,dark,1.1);rect(-8.5,-23.5,17,15,'#10171f',1)
    if(!held)eyes(0,-17,'#ff9c52',3)
    for(const v of [-21,-17.6,-14.2,-10.8])line('#aab6b4',1.5,-8,v,8,v+(held?0:sway*.7))
    if(held){line('#f3e4c0',1.5,-9,-24,9,-9);for(let k=0;k<4;k++)leaf(0,-9,1+k*.35,9,2.6,'#6f9b4c')}
    else for(const x of [-6,-2,2,6]){line(pale,1.5,x,-13,x,-6+sway);path([x-.8,-6+sway,x+.8,-6+sway,x,-2.5+sway],'#333a40')}
  }else{
    oval(0,1,8,3,'#17384b70')
    path([-4,-18,-8,0,8,0,4,-18],'#75617f',dark,.9);path([-4,-17,-6,-8,0,-5,6,-8,4,-17],'#b5a4b5',dark,.7)
    dot(0,-21,5.2,pale,dark,.8);path([-6,-17,-6,-25,0,-28.5,6,-25,6,-17,3.8,-22,0,-24,-3.8,-22],'#a33d4b',dark,.8)
    for(const z of [-1,1])dot(z*2,-21,1.35,'#0b0f16');path([-2.6,-18.4,0,-17,2.6,-18.4],'#0b0f16')
    line(pale,1.8,5,-11,11,-13);line('#ffc53c',1.3,11,-13,15,-13);dot(15.5,-13,1.5,'','#ffc53c',1)
  }
}
const spirits={}
export function spiritURL(id){
  if(!spirits[id]){
    const old=c,el=document.createElement('canvas')
    el.width=el.height=100
    c=el.getContext('2d');c.lineJoin=c.lineCap='round'
    c.translate(50,id==='ceiling'?62:88);c.scale(2.3,2.3)
    spirit(id,.5);spirits[id]=el.toDataURL();c=old
  }
  return spirits[id]
}
function spiritsAt(s,floor,time,hits){
  const placed=[]
  for(const g of s.night?.ghosts||[]){
    if(!['loose','held'].includes(g.state) || !g.home || g.floor!==floor)continue
    // Stand clear of the bed and its job badge, and of the stairs sign. Residents
    // that share a room stand side by side.
    let {x,y}=g
    const r=g.home?.room && room(s,g.home.room)
    if(r?.plan){
      const [u,v,w,h]=P.bounds(r.plan)
      x+=(u+w/2-x)*.75;y+=(v+h/2+8-y)*.75
    }else if(g.id==='girl')x-=22
    x+=30*placed.filter(q=>Math.hypot(q.x-g.x,q.y-g.y)<20).length
    placed.push(g)
    const held=g.state==='held',glow=c.createRadialGradient(x,y-10,2,x,y-10,held?24:46)
    glow.addColorStop(0,held?'#ffe29a66':g.breakout?'#ff6b5c99':'#7ff5d68c');glow.addColorStop(1,held?'#ffe29a00':'#7ff5d600')
    dot(x,y-10,held?24:46,glow)
    group(x,y-(held?0:1+Math.sin(time*2)*1.4),0,1.12)
    c.globalAlpha=held?.88:.94
    spirit(g.id,time,held)
    end()
    hits.push({x,y:y-15,r:18,type:'ghost',id:g.id})
  }
}
const itemIcons={}
export function itemURL(kind){
  if(!itemIcons[kind]){
    const old=c,el=document.createElement('canvas')
    el.width=el.height=90
    c=el.getContext('2d')
    c.translate(45,45)
    const scale=P.goods[kind].slice(1,3).includes(2)?2:3.6
    c.scale(scale,scale)
    fixture({kind,rot:0},colors[0])
    itemIcons[kind]=el.toDataURL()
    c=old
  }
  return itemIcons[kind]
}
// A pale sill spans the opening. The two jambs stay visible through the build grid.
function threshold(){
  rect(5.5,-8,10,17,'#50342e40',1.5)
  rect(5,-8,10,16,'#fff0c7',1.2,'#674431',.8)
  rect(7,-7,6,14,'#21897e',.8)
  rect(9,-7,2,14,'#fff6d8')
  for(const y of [-8,8]){
    rect(5.5,y-2,9,4,'#143e43',.8,'#412f29',.7)
    rect(7,y-1.6,6,1.4,'#ffcb64',.5)
  }
}
function roomPlan(p,color,dirty,suite,s){
  const ns=P.cells(p)
  // Follow enclosed service rooms when the player moves laundry or snacks.
  const service=new Set()
  if(p.zones)for(const i of p.items){
    if((i.kind==='wash'||i.kind==='food') && !service.has(i.n))
      for(const n of M.enclosure(p,i.n))service.add(n)
  }
  group(p.x,p.y,0,p.size/20)
  for(const n of ns){
    const x=P.col(n)*20,y=P.row(n)*20
    if(p.zones?.[n]==='pool'){
      rect(x,y,20.2,20.2,p.zones[n+1]==='pool' && p.zones[n-1]==='pool'?'#22b1bf':'#3bbfc0')
      for(let j=0;j<3;j++){
        const u=x+3+random()*11,v=y+2+random()*15
        line('#bbffefaa',.7,u-2,v,u+2,v-1,u+5,v)
      }
      for(const d of P.dirs)if(p.zones[n+d]!=='pool'){
        group(x+10,y+10,P.dirs.indexOf(d)*Math.PI/2)
        rect(6,-10,4,20,'#fbebcc');rect(4,-10,2,20,'#237d8b')
        rect(2,-10,2,20,'#95ece2');rect(6,-1,4,1,'#c4915a');end()
      }
    }else if(p.tiles[n]==='tile' && p.zones?.[n]==='hall'){
      tile(x,y,20,20,20,'#cfbe9e','#f7edd3','#f2e7ca')
      if(n%3===0)oval(x+5,y+7,2.4,.85,'#b79b7133')
      if(n%7===0)dot(x+15,y+12,.8,'#be9c7355')
    }else if(p.tiles[n]==='tile' && p.zones?.[n]==='lobby'){
      if(service.has(n))tile(x,y,20,20,10,'#89aea5','#b4d3c7','#c2dbcf')
      else tile(x,y,20,20,20,'#cda57d','#f3d2a7','#f9dcb6')
    }else if(p.tiles[n]==='tile')tile(x,y,20,20,10,'#80aca9','#c9e8dc','#b5dacf')
    else if(p.tiles[n]==='carpet'){
      rect(x,y,20.1,20.1,'#b9524c')
      path([x+10,y+6,x+14,y+10,x+10,y+14,x+6,y+10],'#e98b66')
      dot(x+10,y+10,1.5,'#ffd891')
    }else boards(x,y,20,20)
  }
  if(p.zones)for(const i of p.items){
    if(i.kind!=='bed')continue
    const r=room(s,p.ids[i.n]),color=colors[r?.color??0]
    for(const d of [2,-2,64,-64]){
      const n=i.n+d,area=[n,n+1,n+32,n+33]
      if(!area.every(k=>p.ids[k] && p.ids[k]===p.ids[i.n] && p.tiles[k]==='wood' && !P.objectAt(p,k)))continue
      group(P.col(n)*20+20,P.row(n)*20+20)
      rect(-18,-16,36,32,color,4,'#81482e',.7)
      rect(-15,-13,30,26,'',3,'#fff5cdcc',1.5)
      path([-8,0,0,-8,8,0,0,8],'#fff4c374')
      end()
      break
    }
  }
  const playSpot=s?.built.play && p.floor===1?(p.items.find(i=>i.kind==='chair' && p.zones?.[i.n]==='lobby')??p.items.find(i=>i.kind==='front')):null
  for(const i of p.items){
    const area=P.footprint(i),b=area.at(-1)
    group((P.col(i.n)+P.col(b)+1)*10,(P.row(i.n)+P.row(b)+1)*10)
    const r=s && room(s,p.ids[i.n])
    fixture(i,r?colors[r.color]:color,r?r.dirty:dirty,r?r.fit==='suite':suite)
    if(playSpot===i){
      // Reuse the lobby chair's footprint for its amenity illustration; if the
      // chair was removed, display a toy basket on reception instead.
      if(i.kind==='chair')rect(-9,-9,18,18,'#ffce60',2,'#a45f3d',.7)
      const u=i.kind==='chair'?0:-10,v=i.kind==='chair'?0:2
      for(const [x,y,j] of [[-5,-3,0],[1,-4,1],[-1,2,2],[5,4,3]])
        rect(u+x-2,v+y-2,4,4,colors[j],.7,dark,.55)
    }
    if(s && i.kind==='wash'){
      group(0,0,i.rot*Math.PI/2)
      if(s.built.shelves){
        rect(-15,-9,30,6,'#a96a41',1,dark,.65)
        for(let x=-13;x<13;x+=5)rect(x,-8,4,4,ivory,.7,'#c5b88d',.45)
      }
      if(s.built.linen){
        rect(3,3,14,7,'#dfcfbc',1,dark,.65)
        rect(5,2,10,5,'#fff5dc',1,'#b6a58f',.55)
        dot(5,10,1.4,dark);dot(15,10,1.4,dark)
      }
      end()
    }
    if(s && i.kind==='food' && s.built.cafe){
      table(-9,-7,18,14);dot(-3,0,4,ivory);dot(-3,0,2.5,dark);dot(5,1,2.8,'#ffc757')
    }
    end()
  }
  if(p.zones){
    for(const [key,type] of Object.entries(p.edges)){
      const [a,b]=key.split(',').map(Number)
      const n=p.tiles[a]?a:b,d=n===a?b-a:a-b
      group(P.col(n)*20+10,P.row(n)*20+10,P.dirs.indexOf(d)*Math.PI/2)
      if(type==='door')threshold()
      else wall(8,-10,4,20)
      end()
    }
    end()
    return
  }
  for(const n of ns)for(const d of P.dirs){
    const b=n+d,outer=!p.tiles[b]
    if(!outer && b<n)continue
    const door=outer?p.entry?.[0]===n && p.entry[1]===d:p.edges[P.edge(n,b)]==='door'
    if(!outer && !p.edges[P.edge(n,b)])continue
    group(P.col(n)*20+10,P.row(n)*20+10,P.dirs.indexOf(d)*Math.PI/2)
    if(door)threshold()
    else wall(8,-10,4,20)
    end()
  }
  end()
}
function siteArt(p,s){
  if(p.floor>1)rect(-530,-440,1460,1500,'#1b243875')
  if(p.floor===1){
    const walks=new Set(p.paths?.flat().map(([x,y])=>P.keyAt(p,x,y)))
    for(const x of [6,24])for(let y=17;y<=37;y++){
      if(p.tiles[P.cell(x,y)]||walks.has(P.cell(x,y)))continue
      const [u,v]=P.point(p,P.cell(x,y))
      const step=(y+(x===6?0:3))%7
      if(step===1)continue
      bush(u+Math.sin(y)*3,v,.7+step*.055,step===3||step===4)
      if(step===0)palm(u,v,.95,y*.21)
    }
    for(let i=7;i<=23;i++){
      const n=P.cell(i,17)
      if(p.tiles[n] || walks.has(n) || !p.tiles[n+32] || [10,14,15,20].includes(i))continue
      const [u,v]=P.point(p,n)
      bush(u,v+Math.sin(i*2)*4,.78+(i%3)*.14,i%4<2)
      if((i===9||i===21) && !p.tiles[n-32] && !walks.has(n-32))palm(u,v-8,.85,i)
    }
    for(const [i,walk] of (p.paths||[]).entries()){
      const points=[...P.point(p,M.entrances(p)[i].n),...walk.flat()]
      line('#a47d59',16,...points)
      line('#f4e9cd',14,...points)
      c.save();c.lineCap='butt';c.setLineDash([1,14]);line('#c9b692',13,...points);c.restore()
    }
  }
  roomPlan(p,colors[0],false,false,s)
  const water=P.cells(p).filter(n=>p.zones[n]==='pool')
  if(water.length>=4){
    const [x,y]=P.point(p,water[Math.floor(water.length*.4)])
    dot(x,y,7,'','#fff9de',4)
    for(let k=0;k<4;k++){group(x,y,k*Math.PI/2);rect(-2,-9,4,4,'#ee7657');end()}
    const [u,v]=P.point(p,water.at(-1))
    for(const dx of [-5,5])line('#2a666c',2,u+dx,v+2,u+dx,v+13)
    for(const dy of [4,8,12])line('#fff3cf',1.7,u-5,v+dy,u+5,v+dy)
  }
}
export function accessSigns(ctx,p,actors=[],hits){
  c=ctx
  const badge=(x,y)=>{
    group(x,y)
    rect(-10,-8,20,20,'#4e302a70',5)
    rect(-10,-10,20,20,'#082e35',5,'#fff0d4',1.4)
  }
  for(const {n,d} of M.entrances(p)){
    const [x,y]=P.point(p,n),angle=P.dirs.indexOf(d)*Math.PI/2
    // Keep the doorway visible when staff or a party stand in the entrance.
    const covered=actors.some(a=>Math.abs(a.x-x)<19 && Math.abs(a.y-13-y)<24)
    const offset=covered?p.size+3:0
    const u=x+offset*Math.cos(angle),v=y+offset*Math.sin(angle)
    if(covered)hits.push({x:u,y:v,r:10,type:'build'})
    badge(u,v)
    line('#fff0d4',1.9,-1,-6,5,-6,5,6,-1,6)
    line('#ffcd56',2.2,-6,0,1,0,-2,-3)
    line('#ffcd56',2.2,1,0,-2,3)
    c.rotate(angle+(covered?Math.PI:0))
    path([11,-4,16,0,11,4],'#ffcd56','#563e39',1)
    end()
  }
  for(const n of M.stairsOf(p)){
    badge(...P.point(p,n))
    line('#fff0d4',2.4,-6,5,-2,5,-2,1,2,1,2,-3,6,-3,6,-6)
    end()
  }
}
export function drawMap(ctx,p,s){
  c=ctx;seed=273
  terrain();roadside(p)
  siteArt(p,s)
}
function roomArt(r){
  if(r.plan){roomPlan(r.plan,colors[r.color],r.dirty,r.fit==='suite');return}
  const l=layout(r.id), suite=r.fit==='suite',color=colors[r.color]
  group(l.x,l.y)
  c.scale(l.side,1)
  boards(3,4,116,102)
  rect(4,4,115,13,grad(4,13,'#64332e67','#64332e00'))
  rect(4,4,4,102,'#6b39252b')
  rect(56,24,49,44,color,6)
  rect(57,25,47,42,'#fff5d76e',5)
  rect(59,27,43,38,'',4,'#ffedd69e',1.5)
  rect(61,29,39,34,'',3,color,.8)
  for(let i=0;i<5;i++)line('#fffbcd',.8,78+i*2,36+i*1.6,86-i*2,46,78+i*2,54-i*1.6)
  wall(0,0,5,111);wall(118,0,5,65);wall(118,96,5,16);wall(0,0,123,6);wall(0,106,123,5)
  bath()
  bed(11,12,color,r.dirty,false,suite)
  table(57,9,14,14);lamp(64,15)
  if(r.fit==='family') bed(90,11,color,false,true)
  else {
    table(84,9,29,13)
    rect(88,8,18,6,'#493d37',1)
    rect(89,8,16,3,'#273943')
    rect(91,9,5,1,'#668994')
    dot(110,15,2.5,ivory)
    chair(98,43,suite?'#ffcc57':color,.45,1.03)
    if(suite){chair(77,44,'#ffc34a',-.4,.87);dot(85,59,6,'#9e5831');dot(85,58,5.6,'#fce5b0')}
  }
  pot(110,98,.94)
  table(62,95,34,10)
  rect(68,93,15,8,'#82432e',1)
  rect(69,92,13,7,'#ae6243',1)
  for(const x of [71,79])rect(x,92,1,7,'#fab669')
  rect(118,65,5,31,'#ae6a46')
  rect(119,66,2,29,'#ffe8a6')
  rect(83,0,23,5,'#79adbb',0,'#69473b')
  rect(84,.6,21,1.8,'#c0f1ee')
  rect(94,0,1.2,5,ivory)
  if(r.dirty) {
    for(let i=0;i<6;i++)dot(48+random()*40,60+random()*23,1+random()*2.7,'#70443489')
    pillow(73,68,11,7,.28)
  }
  end()
}
function pool(hasStairs){
  rect(162,88,80,209,shade,15)
  rect(160,84,80,209,'#fff3d4',14,'#a98664',1.3)
  rect(163,87,74,203,'#41989d',12,'#e3c9a5',.7)
  rect(165,90,70,198,grad(90,192,'#3edfd9','#00aac6'),11,'#167c90',1.4)
  c.save();c.clip()
  for(let i=0;i<260;i++){
    const x=165+random()*69,y=90+random()*198
    line('#d8fff946',.9,x,y,x+2,y-1,x+6,y+.6,x+9,y-.42)
  }
  rect(166,88,68,201,'',12,'#ffffff52',2)
  rect(170,93,60,191,'',10,'#f4ffff4f',.8)
  for(let i=0;i<4;i++)rect(183-i*3,271+i*4,34+i*6,5,'#bafdf189',1,'#55b6be',.7)
  c.restore()
  for(const y of [132,141]){
    line('#217a8c',3,229,y+1,241,y+1)
    line('#fbffe8',2,229,y,241,y)
  }
  for(const x of [230,234,238])line('#fcfcee',.8,x,132,x,141)
  for(const x of [172,208]){
    group(x,35,.11)
    rect(2,3,16,37,shade,3)
    rect(0,0,16,36,ivory,2,dark,.6)
    for(let j=0;j<7;j++)rect(1,j*5+1,14,2.7,'#ef7953')
    pillow(1,2,14,8)
    end()
  }
  umbrella(200,40,20)
  if(!hasStairs){
    bush(178,316,.8,true);bush(220,320,.94,true)
    pot(234,307,1.15)
    palm(197,311,.9,.13)
  }
}
function umbrella(x,y,r){
  group(x,y)
  dot(5,7,r,shade)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,b=a+Math.PI/6
    path([0,0,r*Math.cos(a),r*Math.sin(a),r*Math.cos(b),r*Math.sin(b)],i%2?'#fff5cb':'#ff6446','#b9613a',.35)
  }
  dot(0,0,3.2,ivory,'#a74523',.7)
  end()
}

function car(x,y,a,body){
  group(x,y,a)
  rect(-22,-36,49,82,'#351c285e',12)
  for(const u of [-21,16])for(const v of [-26,16])rect(u,v,6,14,'#413638',2)
  rect(-20,-40,40,80,'#8f8e80',9,dark,1.3)
  rect(-20,-38,40,75,body,8,dark)
  rect(-16,-35,32,14,'#ffffff35',4)
  line('#fff0cb',1.25,-16,-35,-16,-23)
  rect(-17,-18,34,41,'#245260',5,'#fff6d8',1.6)
  path([-14,-16,1,-17,-8,0,-15,2],'#80c1c6a9')
  rect(-15,-8,30,24,'#fff0ce',5,dark,1.1)
  rect(-13,-7,26,19,'#fff9e8',4)
  for(const u of [-15,15]){
    dot(u,-34,3,'#fff7b5',dark,.65)
    rect(u-2.5,31,5,5,'#ed4d40',1.3,dark,.8)
  }
  rect(-6,35,12,4,ivory,.6,dark,.6)
  line('#fff2d6',.85,-16,27,15,27)
  end()
}
const signPosition=p=>[65,-30,-130].find(x=>!p?.paths?.some(w=>Math.abs(w.at(-1)[0]-x)<59))
function roadside(p){
  const clear=(x,r)=>!p?.paths?.some(w=>Math.abs(w.at(-1)[0]-x)<r)
  rect(4,456,391,109,'#d7a170',12)
  rect(117,488,315,67,'#8b7771',5)
  for(let i=0;i<420;i++){
    const x=126+random()*302,y=490+random()*63
    oval(x,y,1.35,.8,'#352f3028')
  }
  for(const x of [126,242,300,358,416])line('#ffebc5',2,x,498,x+16,548)
  if(clear(278,38))car(278,522,-.27,'#39b9b0')
  if(clear(395,38))car(395,521,-.27,'#eb6457')
  for(const x of [16,54,94,347,380])if(clear(x,22))bush(x,489,.83,true)
  if(clear(18,22))bush(18,549,.84,true)
  if(clear(96,22))bush(96,548,.68)
  const sign=signPosition(p)
  if(sign===undefined)return
  group(sign,521,-.1)
  for(const x of [-27,22]){rect(x,0,6,28,'#39777a',1,dark);rect(x+1,0,2,27,'#80c7b5')}
  rect(-43,-14,87,35,'#793d39',6)
  rect(-43,-16,87,33,'#f9585e',6,'#ac3b4e',2)
  rect(-40,-13,81,27,'#b53848',4,'#ffb3a5',1.5)
  label(0,3,'MOTEL',21,'#672734')
  label(0,1.2,'MOTEL',21,'#fff3c9')
  path([-43,-11,-42,-20,31,-20,28,-30,49,-17,30,-4,32,-12],'#f8526e','#ab3346',1.3)
  line('#ffddc6',1.7,-40,-14,-39,-17,37,-17,34,-23,44,-17,34,-10)
  end()
}
function lobby(s){
  tile(14,371,372,110,15,'#c49371','#f2d9ab','#f0cfa6')
  tile(16,374,88,103,10,'#8ea89a','#b8d2bb','#d1e2c6')
  tile(296,374,86,103,10,'#af997f','#f3dfb6','#f6e5c4')
  for(const x of [14,100,295,381]){
    wall(x,371,5,16);wall(x,421,5,59)
    if(x===14 || x===381)wall(x,376,5,50)
  }
  for(const x of [14,266])wall(x,371,120,6)
  wall(163,371,74,6)
  for(const x of [14,224])wall(x,476,162,6)
  for(const x of [19,368])pot(x+4,466,1.12)
  for(const x of [24,48,72]){
    rect(x,380,22,22,'#d6c9b0',2,dark,1)
    rect(x+1,381,20,16,'#fcf7e5',1)
    dot(x+11,393,7,'#7c7970',dark,.85)
    dot(x+11,393,5,'#315269')
    oval(x+10,392,4,2,'#90cacf','',0,-.8)
    rect(x+3,382,7,2,'#849191')
    dot(x+18,383,1.3,'#db6b4c')
  }
  table(20,422,21,32)
  for(let i=0;i<3;i++)pillow(22,423+i*9,17,8)
  rect(61,437,26,21,'#b67748',3,dark,.9)
  for(let i=0;i<6;i++)rect(63+i*4,442,1.4,14,'#ffe2a6')
  for(let i=0;i<8;i++)dot(66+(i%4)*5,438-Math.floor(i/4)*4+random()*2,4,ivory,'#a38267',.6)
  rect(167,372,27,14,'#f5a550',0,dark,1)
  dot(184,378,4,'#ffee83')
  rect(168,381,25,4,'#178b91')
  line(teal,1.2,174,384,176,377,173,375,171,377,176,377,180,375,182,378)
  rect(201,372,30,14,'#925832',0,dark,1)
  for(let i=0;i<5;i++)for(let j=0;j<2;j++){
    rect(202+i*5.7,373+j*6,5,5,'#653c2d')
    dot(204+i*5.7,375+j*6,1.3,'#ffc554')
  }
  rect(151,414,73,21,'#9b5031',2,dark,1)
  for(let i=0;i<14;i++)rect(153+i*5,424,3.8,10,'#c2733f')
  table(150,413,75,13)
  for(let i=0;i<12;i++){
    const a=2*Math.PI*i/12
    line('#ffe283',.8,187,428,187+9*Math.cos(a),428+5*Math.sin(a))
  }
  dot(187,428,3,'#ffbe3b','#b97638',.65)
  rect(199,413,15,8,'#524441',1,'#362929',.8)
  rect(201,413,11,3,'#426272')
  oval(166,417,5,3,'#735234')
  dot(166,415,4,'#ffbc32','#a35317',.9)
  dot(165,412,1.2,'#fff19c')
  pot(117,384,.92);pot(282,383,.82)
  rect(169,462,64,14,'#bb6041',1)
  rect(171,464,60,10,'#e4905a',.6,'#f3c385')
  label(201,470,'WELCOME',8,'#ffdfa3')
  if(s.built.play){
    rect(108,412,35,49,'#ffce60',4,'#a45f3d',.75)
    for(let i=0;i<8;i++)rect(110+random()*22,415+random()*35,7,7,colors[i%5],.7,dark,.7)
  } else {
    chair(121,431,'#36aca5',-1.57,1.2);chair(121,452,'#36aca5',-1.57,1.2)
    pot(117,409)
  }
  chair(274,441,'#eb7755',1.57,1.06)
  if (s.built.linen){
    table(70,413,22,11);pillow(73,412)
    for(const u of [74,88]) dot(u,426,2,dark)
  }
  if(s.built.cafe){
    table(334,377,42,71)
    for (let i=0;i<4;i++){
      const v=388+i*15
      dot(327,v,6,'#fa7253',dark,.8)
      dot(343,v,4.5,ivory,dark,.45);dot(343,v,2.7,'#704937')
    }
    rect(352,382,20,25,'#958674',2,dark)
    rect(354,389,16,14,'#51473e',2)
    pot(362,429,.9)
    umbrella(321,456,15)
  } else {
    rect(339,379,33,45,'#ad3f36',3,dark,1)
    rect(340,379,31,41,'#e84c3c',3)
    label(355,387,'Soda',10,'#fff1c9',800,'Georgia')
    rect(343,394,25,17,'#513c34',1)
    for(let i=0;i<5;i++)for(let j=0;j<2;j++){
      rect(345+i*4.5,395+j*8,3.4,6,colors[(i+j)%5],.8)
      rect(345+i*4.5,397+j*8,3.4,1.6,ivory)
    }
    rect(348,414,13,4,'#642f28',1)
    dot(366,416,1.3,'#ffcf52')
    pot(309,384,1.25);chair(352,443,'#f4af37',.55,1.1)
  }
}
function flight(floor){
  group(...stairs.top)
  const h=stairs.base[1]-stairs.top[1]
  rect(-18,-3,36,h+6,'#724931',3,dark,1)
  for(let i=0;i<8;i++){
    const y=i*h/8
    rect(-15,y,30,h/8-1,i%2?'#e7aa65':'#f6c181')
    rect(-15,y,30,1,'#ffecbb')
  }
  for(const u of [-18,15]){
    rect(u,-4,3,h+8,'#40948c',1,teal,.8)
    for(const v of [-3,h+3])dot(u+1.5,v,2.4,'#ffcc6d',dark,.7)
  }
  rect(-13,10,26,22,teal,5,'#ffefbc',1.2)
  label(0,21,floor===1?'↑2':floor===2?'↕2':'↓2',12,ivory)
  end()
}
function vacantPlot(id,bounds=plots[id]){
  const [x,y,w,h]=bounds
  rect(x,y,w,h,'#ffe9b439',9)
  c.save();c.setLineDash([6,6])
  rect(x+2,y+2,w-4,h-4,'',8,'#fff4c4e6',2)
  c.restore()
  for(const [a,b] of [[x+5,y+5],[x+w-5,y+5],[x+5,y+h-5],[x+w-5,y+h-5]]){
    rect(a-3,b-3,6,6,'#bb6537',1,dark,.7);rect(a-2,b-2,4,2,ivory)
  }
}
function sideWing(id){
  const [x,y,w,h]=plots[id]
  const west=id==='west'
  rect(x+3,y+5,w,h,shade,5)
  tile(x,y,w,h,14,'#dc9c74','#f2ca99','#ffe5bb')
  tile(west?-35:259,354,176,17,17,'#c28663','#f8dbaf','#f1ca97')
  line('#966044',2,west?-40:267,371,west?132:440,371)
  for(let i=0;i<6;i++)bush(west?-8:408,149+34*i,.78,i%2===0)
  pot(west?-33:433,139)
  palm(west?-171:571,133,.99)
  bush(west?-174:574,353,1,true)
}
function upperFloor(s,floor){
  const accent=floor===2?'#1f938a':'#d3664d'
  rect(-530,-440,1460,1500,'#1b243875')
  // The cutaway looks down into the courtyard between two balcony walks.
  for(const x of [10,239]){
    rect(x+4,18,151,358,'#46252a6b',6)
    tile(x,17,151,347,12,'#ba8157','#ecc69a','#ffdead')
    const edge=x===10?159:241
    line(teal,3,edge,85,edge,299)
    for(let i=95;i<299;i+=22)dot(edge,i,2.6,ivory,teal,.8)
    for(const y of [145,245])pot(edge,y,.68)
    const mid=x+69
    boards(x+5,23,135,102)
    rect(mid-49,42,99,64,accent,7,'#904b37')
    rect(mid-43,47,87,54,'',4,'#ffefb780',1.6)
    for(const d of [-1,1]){
      chair(mid+34*d,73,'#ffd57b',d*1.57,1.3)
      pot(mid+53*d,35)
    }
    table(mid-12,63,24,24)
    pot(mid,73,.73)
    wall(x,15,151,5)
    wall(x===10?10:385,18,5,111)
    bush(mid-53,113,.8,true)
    bush(mid+53,113,.8,true)
  }
  tile(158,298,84,66,12,'#bc8f68','#f3d9aa','#ffe2b8')
  tile(158,18,84,66,12,'#bc8f68','#f3d9aa','#ffe2b8')
  wall(158,15,84,5)
  line(teal,3,158,83,242,83,242,88)
  rect(168,37,64,26,accent,6,'#703f2f',1)
  label(200,51,'FLOOR '+floor,12,ivory)
  for(const r of s.rooms)if(layout(r.id).floor===floor)roomArt(r)
  wall(12,357,376,6)
  for(const x of [16,383])palm(x,24,.98)
}
function building(s,floor){
  seed=273
  terrain()
  if(s.site){roadside(s.site[1]);if(floor===1)for(const [id,bounds] of availablePlots(s))vacantPlot(id,bounds);siteArt(s.site[floor],s);return}
  const top=s.built.annex?-86:24
  if(!s.built.annex) {
    for(let i=0;i<21;i++)bush(30+i*17,-7,.89,i%3===0)
  }
  for(let i=0;i<2;i++){
    const x=i===0?-10:409
    for(let j=0;j<18;j++)bush(x,25+j*23,.9+random()*.5,j%3===0)
  }
  rect(15,top+6,377,478-top,'#8d534c80',6)
  tile(11,top-5,378,460-top,17,'#d5a580','#f0cca5','#f8d7af')
  pool(s.built.second)
  roadside()
  lobby(s)
  for(const x of [14,385]){
    palm(x,top-.5,1.15,.85)
    if(!s.built[x>200?'east':'west'])palm(x+(x>200?12:-12),348,1.05,.32)
    palm(x,478,1.12,.52)
    palm(x>200?438:-38,190,1.5,.4)
    if(!s.built[x>200?'east':'west'])bush(x>200?365:35,361,.81,true)
  }
  for(const x of [110,285])bush(x,482,.88,true)
  if(s.built.annex) {
    for (const x of [175,220]){bush(x,-39,1.3,true);palm(x,-55,.82)}
  }
  for(const id of Object.keys(plots)){
    if(!s.built[id] && floor===1)vacantPlot(id)
    if(s.built[id] && id!=='annex')sideWing(id)
  }
  for(const r of s.rooms)if(layout(r.id).floor===1)roomArt(r)
  if(floor>1)upperFloor(s,floor)
  const north=s.rooms.filter(r=>r.plan && !r.plan.fixed && layout(r.id).floor===floor)
  if(north.length){
    tile(2,-125,396,22,11,'#aa7856','#edc99f','#f4ddbc')
    tile(139,-103,22,132,11,'#aa7856','#edc99f','#f4ddbc')
    for(const r of north)for(const n of r.plan.approach){
      const [x,y]=P.point(r.plan,n)
      tile(x-11,y-11,22,22,11,'#aa7856','#edc99f','#f4ddbc')
    }
  }
  if(s.built.second)flight(floor)
}

const shirts=['#f39c33','#e95d51','#42a681','#546cab','#d97aba','#49a4b7','#ee7141','#fff3b7','#a688df','#da434a']
const skin=['#edac72','#f2bc8e','#bb714b','#eba078','#965138','#ffcf98']
const hair=['#572f24','#352936','#814135','#56352c','#d89742','#32272a']
function person(actor,time){
  const {p,staff,i,child,x,y}=actor
  const look=staff?[0,2,1,3,4,5,6,4][p.id]:(p.look+i*3)%10
  const complexion=skin[look%skin.length],mop=hair[look%hair.length]
  const shirt=staff?['#13ae99','#f07e51','#469bd4','#efb029','#bf85b9','#58a9ae','#9683ce','#4b6a86'][p.id]:shirts[look]
  const moving=!!p.route.length, stride=moving?Math.sin(time*10+i)*2.1:0
  const bob=moving?Math.abs(stride)*.68:Math.sin(time*2.7+p.id)*.42
  const long=staff?[1,3,4,6].includes(p.id):look%2===0
  group(x,y,0,child?.76:1)
  oval(1,1,10.5,4,'#46222455')
  if(staff && !p.id){
    oval(0,0,12,5,'#ffec8b66','#fff7a4',1.8)
    oval(0,0,13,6,'','#bc7a21',.85)
  }else if(staff){
    path([-9,1,0,4,9,1,9,5,0,8,-9,5],'#41dfc5','#082e35',1.3)
    line('#fff0d4',1,-7,3,0,5.4,7,3)
  }
  for(const z of [-1,1]){
    rect(z*3-2,-7+stride*z,4,8,'#264156',1,dark,.8)
    rect(z*3-2.4,-2+stride*z,5,3.8,'#443531',1.2,dark,.8)
  }
  c.translate(0,-bob)
  if(long)rect(-9,-23,18,14,mop,5,dark,.85)
  for(const z of [-1,1]){
    line(dark,4.7,z*5,-12,z*8,-7+z*stride)
    line(shirt,3.2,z*5,-12,z*7,-9+z*stride)
    dot(z*8,-7+stride*z,1.8,complexion,dark,.5)
  }
  rect(-5.9,-14,11.8,9.5,shirt,2.4,dark,.9)
  path([-3,-13,0,-9,3,-13],'#fff4d9')
  if(staff){
    rect(1,-10,3.5,2.3,ivory,.4)
    if(p.id===0){dot(-3,-8,1.1,'#ffec8a');dot(1,-6,.65,ivory)}
  }
  dot(-8,-18,2.2,complexion,dark,.8)
  dot(8,-18,2.2,complexion,dark,.8)
  rect(-8,-26,16,14,complexion,6,dark,1.05)
  for(const z of [-1,1]){
    oval(z*3.4,-19,1,1.4,'#382429')
    oval(z*5.2,-16.6,1.4,.74,'#c857435e')
  }
  line('#6c372c',.85,-1.6,-15.7,0,-15,1.6,-15.7)
  if(staff && p.id===0){
    oval(-1.5,-16.5,2,1,mop,'',0,-.2)
    oval(1.5,-16.5,2,1,mop,'',0,.2)
  }
  oval(0,-25.1,8.9,4.7,mop,'#412723',.9)
  oval(-6.2,-23.2,3.8,2.1,mop,'',0,-.7)
  oval(3.2,-24.2,5.8,2.5,mop,'',0,.4)
  oval(-1,-26.5,4,1.2,'#fff8c334','',0,-.2)
  if(long)dot(5,-28,3.7,mop,dark,.6)
  if(!staff && (p.state==='waiting'||p.state==='arriving') && !i) {
    rect(9,-10,9,12,'#ffb729',2,dark,.9)
    line(ivory,1,12,-8,12,0)
    line('#854632',1,14,-8,14,0)
  }
  if(staff && p.id===2) {
    oval(0,-25,9,4,'#3378ad',teal,.8)
    oval(2,-23,9,2,'#4ab6dc',teal,.8)
  }
  end()
}
const faces=[]
export function faceURL(id){
  if(!faces[id]){
    const tile=document.createElement('canvas')
    tile.width=tile.height=100
    c=tile.getContext('2d')
    c.translate(50,119);c.scale(3.65,3.65)
    c.lineJoin=c.lineCap='round'
    person({staff:true,p:{id,route:[]},i:0,x:0,y:0},0)
    faces[id]=tile.toDataURL()
  }
  return faces[id]
}
function badge(j,x,y,t){
  group(x,y+1.6*Math.sin(t*3+j.id),.04)
  oval(1,2,16.3,15.2,shade)
  path([-5,12,-6,20,5,12],'#fff3d4','#634532',1.6)
  oval(0,0,16.2,15.4,j.assigned===null?'#fff5d8':'#a2efcb',dark,1.4)
  if(j.type==='desk'){
    dot(0,-8,2,'#faaf13','#734123',1)
    rect(-8,-6,16,12,'#ffa718',[8,8,1,1],'#7a401c',1.2)
    rect(-10,4,20,3.8,'#ffce3c',1.8,'#7a401c',1.2)
    oval(-3,-2,1.4,3,'#fff396','',0,.62)
    for(let i=0;i<2;i++)line('#d46622',1.65,7+i*2,-8+i*3,9+i*3,-11+i*4)
  } else if(j.type==='laundry'){
    rect(-8,-10,16,20,'#bcd6d4',2,dark,1.2)
    rect(-7,-9,14,4,ivory,1)
    dot(4,-7,1.3,'#e76044')
    dot(0,2,6,'#387587',dark,1)
    dot(0,2,4.2,'#204856')
    oval(0,3.8,3.6,1.7,'#88dee5')
  } else if(j.type==='fix'){
    line(dark,5,-6,7,5,-4)
    line('#708b98',3,-6,7,5,-4)
    dot(5,-5,5,'#678597',dark,1)
    dot(7,-7,3,ivory)
  } else if(j.type==='ward'){
    line(dark,1.8,-4,-8,0,-12,4,-8);rect(-7,-8,14,4,'#37a092',1,dark,1)
    rect(-5.5,-4,11,11,'#ffe89a',1,dark,1.1);path([0,5,-2.6,2,0,-3,2.6,2],'#ff8a3c');rect(-7,7,14,3.5,'#37a092',1,dark,1)
  } else {
    line(dark,4,-3,2,7,-10);line('#b26e39',2,-3,2,7,-10)
    path([-4,-3,3,3,-3,11,-12,4],'#ffb721',dark,1.3)
    line('#c97523',.95,-8,6,-5,3);line('#c97523',.95,-5,8,-2,5)
    line(dark,1.9,-4,-1,1,3)
  }
  end()
}
// Place the number on the room side of the door. Try nearby clear tiles
// when a person or job bubble is in the way, without moving the actual door.
function roomNumbers(s,view,rooms,hits){
  const scale=Math.min(1.6,Math.max(1,1/view.scale))
  const floor=s.site?.[view.floor]
  const positions=[[0,0],[1,0],[0,-1],[0,1],[1,-1],[1,1],[2,0]]
  for(const r of rooms){
    const p=r.plan,l=layout(r.id)
    const [u,v]=p?P.point(p,p.entry[0]):l.at(105,79)
    const d=p?p.entry[1]:l.side,dx=Math.abs(d)===1?d:0,dy=Math.abs(d)===32?d/32:0
    const half=r.id>99?15:11,w=half*scale,h=9*scale,step=p?.size||22
    const inset=Math.max(0,(dx?w:h)+6-step/2)
    let x=u-dx*inset,y=v-dy*inset
    for(const [back,side] of positions){
      const a=u-dx*(inset+back*step)-dy*side*step
      const b=v-dy*(inset+back*step)+dx*side*step
      if(p){
        const n=P.keyAt(p,a,b)
        if(!p.tiles[n] || floor?.blocked.includes(n))continue
      }
      if(hits.some(t=>Math.abs(t.x-a)<w+(t.type==='job'?19:13) &&
          Math.abs(t.y-b)<h+(t.type==='staff'?27:t.type==='job'?21:18)))continue
      x=a;y=b;break
    }
    group(x,y,0,scale)
    const ink='#082e35',cream='#fff0d4'
    rect(-half,-7,2*half,18,'#38242355',6)
    rect(-half,-9,2*half,18,r.guest?ink:cream,6,r.guest?cream:ink,1.3)
    label(0,.6,r.id,12.5,r.guest?cream:ink)
    if(r.broken)line('#db5336',2,-half+2,7,-half+6,3,-half+6,6,-half+10,2)
    end()
  }
}
let cache,cacheKey,cachePlan,desert
function ground(ctx,s,view){
  const key=JSON.stringify([view.floor,s.built,s.revision,s.rooms.map(r=>[r.id,r.fit,r.color,r.dirty,s.site?null:r.plan])])
  if(!cache || cacheKey!==key || cachePlan!==s.site?.[view.floor]){
    cachePlan=s.site?.[view.floor]
    cacheKey=key
    cache ||= document.createElement('canvas')
    cache.width=2920;cache.height=3000
    c=cache.getContext('2d',{alpha:false})
    c.scale(2,2);c.translate(530,440)
    c.lineCap=c.lineJoin='round'
    building(s,view.floor)
    const tile=document.createElement('canvas')
    tile.width=360;tile.height=370
    tile.getContext('2d').drawImage(cache,0,0,720,740,0,0,360,370)
    desert=ctx.createPattern(tile,'repeat')
  }
  c=ctx
  const dx=view.width/view.scale/2,dy=view.height/view.scale/2
  if(view.x-dx<-530 || view.x+dx>930 || view.y-dy<-440 || view.y+dy>1060){
    rect(view.x-dx,view.y-dy,2*dx,2*dy,desert)
    for(const offset of [-1,1]){
      const start=offset<0?-530:930
      c.drawImage(cache,0,1990,190,186,start-(offset<0?2*dx:0),555,2*dx,93)
    }
  }
  c.drawImage(cache,-530,-440,1460,1500)
}
// Build the light and shadow mask once per floor. Its soft gradients only
// need half a pixel per world unit, even on high density phone displays.
let nightMask,nightBase
const shadowColor='rgba(12,24,80,.62)'
function nightLights(s,floor,rooms){
  if(nightMask && nightBase===cacheKey && nightMask.plan===cachePlan)return nightMask
  const mask=nightMask??document.createElement('canvas')
  mask.width=730;mask.height=750
  const ctx=mask.getContext('2d')
  ctx.scale(.5,.5);ctx.translate(530,440)
  ctx.fillStyle=shadowColor;ctx.fillRect(-530,-440,1460,1500)
  const p=s.site?.[floor]
  function light(x,y,r,strength,color){
    const glow=ctx.createRadialGradient(x,y,0,x,y,r)
    glow.addColorStop(0,'#fff');glow.addColorStop(.38,'#ffffff90');glow.addColorStop(1,'#ffffff00')
    ctx.globalAlpha=strength;ctx.globalCompositeOperation='destination-out'
    ctx.fillStyle=glow;ctx.fillRect(x-r,y-r,2*r,2*r)
    const tint=ctx.createRadialGradient(x,y,0,x,y,r*.75)
    tint.addColorStop(0,color+'9c');tint.addColorStop(.44,color+'37');tint.addColorStop(1,color+'00')
    ctx.globalCompositeOperation='source-over'
    ctx.fillStyle=tint;ctx.fillRect(x-r,y-r,2*r,2*r)
  }
  for(const r of rooms){
    const l=layout(r.id,s)
    light(...(r.plan?l.door:l.at(105,79)),36,.39,'#ffb355')
    if(!p)light(...l.at(59,25),83,.95,'#ffd57f')
  }
  if(p){
    for(const i of p.items){
      const [x,y]=P.point(p,i.n)
      if(i.kind==='lamp')light(x,y-2,86,.95,'#ffd376')
      if(i.kind==='front'||i.kind==='wash'||i.kind==='food'){
        const [u,v]=P.point(p,P.footprint(i).at(-1))
        light((x+u)/2,(y+v)/2,i.kind==='front'?96:55,.8,'#ffc562')
      }
    }
    for(const {n} of M.entrances(p))light(...P.point(p,n),60,.74,'#ffcd70')
    for(const n of M.stairsOf(p))light(...P.point(p,n),40,.54,'#ffd989')
    for(const n of P.cells(p))if(p.zones[n]==='pool')light(...P.point(p,n),55,.23,'#2bf7ed')
  }else if(floor===1){
    light(186,412,96,.86,'#ffc562')
    for(const y of [125,190,255])light(200,y,80,.86,'#2bf7ed')
  }
  const sign=signPosition(p)
  if(floor===1 && sign!==undefined)light(sign,520,82,.94,'#ff5570')
  nightBase=cacheKey;mask.plan=cachePlan
  return nightMask=mask
}
export function draw(ctx,s,view,time){
  const {width:w,height:h,x,y,scale}=view
  const hits=[]
  c=ctx
  rect(0,0,w,h,'#edb681')
  group(w/2,h/2,0,scale)
  c.translate(-x,-y)
  c.lineCap=c.lineJoin='round'
  ground(ctx,s,view)
  const rooms=s.rooms.filter(r=>layout(r.id).floor===view.floor)
  const workers=s.staff.filter(p=>!p.home && p.floor===view.floor)
  if(!s.site){
  for(let i=0;i<18;i++){
    const u=173+(i*79)%55,v=106+(i*121)%151+Math.sin(time+i)
    const a=1.1+Math.sin(2.4*time+i*23)
    line('#edffffcf',.75,u-a*1.6,v,u+a*1.6,v)
    line('#edffffad',.68,u,v-a,u,v+a)
  }
  group(187+1.5*Math.sin(time*.7),156+3*Math.sin(time*.85),time*.07)
  dot(2,1,8,'','#1d727970',4)
  dot(0,0,8,'','#fffbea',4.4)
  for(let i=0;i<4;i++){c.rotate(Math.PI/2);rect(-2,-10,4,4.4,'#f25e46')}
  end()
  }
  const actors=[]
  for(const g of s.guests) {
    if(g.floor!==view.floor)continue
    const n=g.kind==='family'||g.kind==='party'?3:g.kind==='short'?2:1
    if(g.state==='sleep'){
      const l=layout(g.room,s),extra=n===3 && s.rooms.find(r=>r.id===g.room).fit==='family'
      for(let i=0;i<n;i++){
        const [u,v,angle]=l.plan?P.pillow(l.plan,i,n):l.at(extra && i===2?101:n===1?32:n===3 && !extra?19+i*13:22+i*20,21)
        const look=(g.look+i*3)%10
        group(u,v,angle,n===3 && !extra?.78:1)
        oval(0,0,8,7,hair[look%hair.length],dark,.8)
        oval(0,1,7,5.7,skin[look%skin.length],dark,.6)
        oval(-1,-4,6,2.4,hair[look%hair.length])
        for(const a of [-3,3])line(dark,.9,a-1.6,1,a,2,a+1.6,1)
        rect(-8,5+Math.sin(time*2+i)*.45,16,4,ivory,2)
        end()
        hits.push({x:u,y:v,r:14,type:'guest',id:g.id})
      }
      continue
    }
    for(let i=n-1;i>=0;i--){
      const child=g.kind==='family' && i===2
      const spread=g.state==='room' && !g.route.length
      const x=g.x+(i===0?0:spread?layout(g.room).side*(i===1?17:5):i===1?-12:11)
      const y=g.y+(i===0?0:spread?i===1?6:20:i===1?-9:9)
      actors.push({p:g,x,y,i,child})
    }
  }
  for(const p of workers){
    actors.push({p,x:p.x,y:p.y,i:0,staff:true})
    if(p.task && p.route.length) {
      c.save();c.beginPath();c.moveTo(p.x,p.y)
      for(const q of p.route){
        c.lineTo(q[0],q[1])
        if(q[2])break
      }
      c.setLineDash([3.5,5]);c.lineDashOffset=-time*10
      c.strokeStyle='#9763348a';c.lineWidth=3.3;c.stroke()
      c.strokeStyle='#ffed87';c.lineWidth=1.85;c.stroke()
      c.restore()
    }
  }
  if(!s.site && view.floor===1 && s.jobs.some(j=>j.type==='laundry' && j.assigned!==null)) {
    for(const x of [35,59,83]){
      group(x,393,time*3)
      oval(0,2,4,2,'#90ece7')
      dot(2,-2,1.3,ivory)
      end()
    }
  }
  if(view.floor===1 && s.jobs.some(j=>j.type==='spill' && !publicClean(j))) {
    const [u,v]=s.site?M.location(s,M.stop(s,'food')):[244,457]
    oval(u,v,11,5,'#ef8a1b')
    dot(u+12,v+1,3,'#ef8a1b')
  }
  const minute=s.now%1440
  const dusk=Math.min(1,Math.max(0,Math.min((minute-605)/135,(1380-minute)/110)))
  if(dusk){
    c.save();c.globalAlpha=dusk
    c.beginPath();c.rect(x-w/scale,y-h/scale,2*w/scale,2*h/scale)
    c.rect(-530,-440,1460,1500);c.fillStyle=shadowColor;c.fill('evenodd')
    c.drawImage(nightLights(s,view.floor,rooms),-530,-440,1460,1500)
    c.restore()
  }
  if(s.site)accessSigns(c,s.site[view.floor],actors,hits)
  actors.sort((a,b)=>a.y-b.y)
  for(const a of actors){
    person(a,time)
    hits.push({x:a.x,y:a.y-13,r:15,type:a.staff?'staff':'guest',id:a.p.id})
  }
  spiritsAt(s,view.floor,time,hits)
  for(const p of workers) {
    if(p.task && !p.route.length){
      rect(p.x-13,p.y-37,26,5,teal,2.5,dark,.8)
      rect(p.x-12,p.y-36,Math.max(.5,24*(1-p.remaining/p.duration)),3,'#78efbb',1.5)
    } else if (!p.id && p.mode!=='off'){
      group(p.x,p.y-37+Math.sin(time*3))
      path([-5,0,-6,-6,-2,-4,0,-8,3,-4,6,-6,4,0],'#ffcf3d',dark,1)
      end()
    } else if(p.mode==='off'||p.rest) label(p.x,p.y-36,'z Z',10,teal)
  }
  let queueIndex=0
  for (const j of s.jobs) {
    if(jobFloor(j)!==view.floor || j.type==='fix' && j.target && room(s,j.target).dirty)continue
    const assigned=s.staff.find(a=>a.task===j.id)
    if(assigned && (!assigned.route.length || j.type==='desk'))continue
    const g=j.type==='desk' && guest(s,j.target)
    const [u,v]=g?[g.x+(queueIndex++%2?26:-26),g.y-33]:targetRoom(j)?layout(j.target,s).bed:j.type==='ward'?M.location(s,N.spot(s,N.ghost(s,j.target))):s.site?M.location(s,M.stop(s,j.type==='laundry'?'wash':'food')):j.type==='fix'?[288,358]:j.type==='laundry'?[55,432]:[251,433]
    badge(j,u,v,time)
    hits.push({x:u,y:v,type:'job',id:j.id,r:21})
  }
  roomNumbers(s,view,rooms,hits)
  if(view.floor===1){
    for(const [id,[px,py,pw,ph]] of availablePlots(s)){
      group(px+pw/2,py+ph/2,0,Math.min(1.7,Math.max(1,1/scale)))
      rect(-42,-13,84,26,'#082e35',8,'#fff0d4',1.4)
      label(0,1,'+  '+(id==='annex'?'NORTH':id.toUpperCase()),12,'#fff0d4')
      end()
    }
  }
  end()
  return hits
}
