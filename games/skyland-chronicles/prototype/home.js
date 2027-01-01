import * as THREE from 'three';

// Upper Undercity. All coordinates are local to the residential floor at world Y=-22.
export function buildHome(b) {
  const C = { stone: 0x53357f, deep: 0x302349, edge: 0x7950a1, pale: 0x9565b8,
    gold: 0xd8a25b, amber: 0xffc674, mint: 0x83dbc1, dark: 0x241d37,
    cloth: 0x9b427b, cream: 0xe7d2be, wood: 0x594052 };
  const solid = (x,y,z,w,h,d,c=C.stone) => { b.box(x,y+h/2,z,w,h,d,c); b.wall(x,z,w,d,y,h); };
  const slab = (x,z,w,d,y=0,c=C.edge) => { b.box(x,y-.15,z,w,.3,d,c); b.floor(x,z,w,d,y); };
  const trim = (x,y,z,w,d) => b.box(x,y,z,w,.12,d,C.gold);
  function pointed(x,y,z,w,h,color) {
    b.box(x,y+h*.38,z,w,h*.76,.09,color);
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position',new THREE.Float32BufferAttribute([
      x-w/2,y+h*.76,z+.045,x+w/2,y+h*.76,z+.045,x,y+h,z+.045,
      x+w/2,y+h*.76,z-.045,x-w/2,y+h*.76,z-.045,x,y+h,z-.045],3));
    shape.computeVertexNormals(); b.group.add(new THREE.Mesh(shape,typeof color === 'number' ? b.mat(color) : color));
  }
  function arch(x,y,z,w=3.4,h=4.2) {
    for (const s of [-1,1]) {
      b.box(x+s*w/2,y+h*.36,z,.24,h*.72,.4,C.edge);
      b.beam([x+s*w/2,y+h*.72,z],[x,y+h,z],.13,C.gold);
    }
  }
  function rail(x1,z1,x2,z2,y) {
    const length = Math.hypot(x2-x1,z2-z1), n=Math.ceil(length/2.5);
    for(let i=0;i<=n;i++) { const t=i/n; b.box(x1+(x2-x1)*t,y+.55,z1+(z2-z1)*t,.15,1.1,.15,C.edge); }
    b.beam([x1,y+1.1,z1],[x2,y+1.1,z2],.085,C.gold);
    b.wall((x1+x2)/2,(z1+z2)/2,Math.max(.18,Math.abs(x2-x1)),Math.max(.18,Math.abs(z2-z1)),y,1.1);
  }
  function streetLamp(x,z,y=0) {
    b.box(x,y+1.9,z,.19,3.8,.19,C.deep);
    b.beam([x,y+3.8,z],[x+.8,y+3.8,z],.08,C.gold);
    b.lamp(x+.8,y+3.35,z,.9);
    b.cyl(x,y+.13,z,.28,.4,.26,6,C.edge);
  }
  function planter(x,z,y=0,w=2) {
    solid(x,y,z,w,.42,1,C.deep);
    for(let i=0;i<5;i++) b.rock(x-w*.4+i*w*.2,y+.6+(i%2)*.12,z,.48,.42,.7,C.mint,i+2);
  }
  function table(x,z,y=0,w=1.5,d=.85) {
    solid(x,y+.72,z,w,.12,d,C.wood); trim(x,y+.85,z,w,d);
    for(const sx of [-1,1]) for(const sz of [-1,1]) b.box(x+sx*(w/2-.12),y+.36,z+sz*(d/2-.12),.12,.72,.12,C.deep);
  }
  function chair(x,z,y=0,yaw=0) {
    b.box(x,y+.46,z,.64,.14,.64,C.cloth,yaw);
    b.box(x+Math.sin(yaw)*.25,y+.89,z+Math.cos(yaw)*.25,.67,.8,.13,C.wood,yaw);
    for(const sx of [-1,1]) for(const sz of [-1,1]) b.box(x+sx*.23,y+.2,z+sz*.23,.09,.4,.09,C.deep);
  }
  function bed(x,z,y=0,width=1.6) {
    solid(x,y+.2,z,width,.35,2.4,C.deep);
    b.box(x,y+.6,z,width,.27,2.3,C.cream); b.box(x,y+.77,z+.3,width+.04,.12,1.62,C.cloth);
    b.rock(x,y+.85,z-.8,width*.8,.3,.5,C.cream,3);
    solid(x,y,z-1.22,width+.2,1.25,.16,C.stone); arch(x,y+.65,z-1.24,width,1);
  }
  function cabinet(x,z,y=0,w=1.6) {
    solid(x,y,z,w,1.65,.6,C.stone);
    for(const sx of [-1,1]) { b.box(x+sx*w*.24,y+.86,z+.32,w*.43,1.42,.06,C.edge); b.glow(x+sx*.12,y+.88,z+.37,.035,C.gold); }
    trim(x,y+1.68,z,w+.1,.7);
  }
  function kitchen(x,z,y=0,w=3.4) {
    solid(x,y,z,w,.92,.72,C.stone); trim(x,y+.94,z,w+.1,.84);
    b.cyl(x-w*.22,y+1.0,z,.33,.32,.11,10,C.cream);
    b.cyl(x-w*.22,y+1.06,z,.25,.25,.015,10,C.dark);
    b.beam([x-w*.22,y+1,z-.23],[x-w*.22,y+1.38,z-.23],.035,C.gold);
    b.beam([x-w*.22,y+1.38,z-.23],[x-w*.22,y+1.38,z],.035,C.gold);
    b.box(x,y+1.9,z-.2,w,.12,.43,C.edge);
    for(let i=0;i<4;i++) b.cyl(x-w*.35+i*w*.22,y+2.06,z-.15,.09,.08,.23,7,i%2?C.amber:C.cream);
    b.cyl(x+w*.28,y+1.03,z,.26,.26,.14,10,C.deep);
  }
  function room(x,z,w,d,{y=0,h=5.5,color=C.stone,door=3.4,roof=true,frontage}={}) {
    slab(x,z,w,d,y,C.stone);
    solid(x-w/2,y,z,.5,h,d,color); solid(x+w/2,y,z,.5,h,d,color);
    // Open back window, with a solid sill and lintel so it also reads from inside.
    solid(x,y,z-d/2,w,1.05,.5,color);
    solid(x-w*.32,y+1.05,z-d/2,w*.36,h-1.05,.5,color);
    solid(x+w*.32,y+1.05,z-d/2,w*.36,h-1.05,.5,color);
    solid(x,y+3.6,z-d/2,w,h-3.6,.5,color);
    b.box(x,y+2.3,z-d/2,.12,2.5,.18,C.gold);
    const newFront=frontage&&b.prop(frontage,x,y,z+d/2);
    for(const s of [-1,1]){
      const side=x+s*(w+door)/4;
      if(newFront)b.wall(side,z+d/2,(w-door)/2,.5,y,h);
      else solid(side,y,z+d/2,(w-door)/2,h,.5,color);
    }
    if(newFront)b.wall(x,z+d/2,door,.5,y+4.1,h-4.1);
    else {
      solid(x,y+4.1,z+d/2,door,h-4.1,.5,color);
      arch(x,y,z+d/2+.28,door,4.1);
      for(const s of [-1,1]) {
        pointed(x+s*w*.31,y+1.35,z+d/2+.27,1.25,2.2,b.lit(C.amber));
        b.box(x+s*(w/2-.16),y+h/2,z+d/2+.2,.32,h,.4,C.pale);
      }
    }
    if(roof) b.box(x,y+h+.18,z,w+.7,.36,d+.7,C.edge);
    b.lamp(x+door/2+.7,y+3.6,z+d/2+.8,.8);
    b.box(x,y+.015,z,w-1,.025,d-1,0x684467);
    return {x,z,w,d,y,h};
  }
  function stairs(x,z1,z2,width,y1,y2) {
    const count=Math.ceil(Math.abs(y2-y1)/.25), dz=(z2-z1)/count;
    for(let i=0;i<count;i++) {
      const top=y1+(y2-y1)*(i+1)/count;
      b.box(x,(y1+top)/2-.08,z1+dz*(i+.5),width,top-y1+.16,Math.abs(dz)+.015,C.edge);
      b.box(x,top+.015,z1+dz*(i+.5),width,.03,.09,C.pale);
    }
    b.ramp(x,z1,x,z2,width,y1,y2);
    for(const s of [-1,1]) b.beam([x+s*width/2,y1+1,z1],[x+s*width/2,y2+1,z2],.09,C.gold);
  }
  function facade(x,z,w=11,d=9,h=8) {
    solid(x,0,z,w,h,d,C.stone); b.box(x,h+.2,z,w+.5,.4,d+.5,C.edge);
    for(const sy of [0,1]) for(const s of [-1,1]) pointed(x+s*w*.27,1.2+sy*3.4,z+d/2+.03,1.25,2.1,b.lit(C.amber));
    pointed(x,0,z+d/2+.06,2.1,3.7,C.wood); arch(x,0,z+d/2+.12,2.2,3.7);
    b.lamp(x+2,3.5,z+d/2+.8,.75);
    for(const s of [-1,1]) b.rock(x+s*w/2,2,z+d/2,1.4,4,1.6,C.edge,Math.abs(x)+s+4);
  }
  function flowers(x,y,z,color=0xe7a6bb,size=1) {
    b.cyl(x,y+.24*size,z,.3*size,.21*size,.48*size,7,0x927170);
    b.cyl(x,y+.48*size,z,.31*size,.31*size,.08*size,7,C.gold);
    for(let i=0;i<5;i++) {
      const a=i*2.4, dx=Math.sin(a)*.28*size, dz=Math.cos(a)*.24*size, h=(.75+(i%3)*.14)*size;
      b.beam([x,y+.42*size,z],[x+dx,y+h,z+dz],.025*size,0x588f7e);
      b.rock(x+dx*.7,y+h*.78,z+dz*.7,.32*size,.12*size,.2*size,C.mint,i+2);
      b.rock(x+dx,y+h,z+dz,.26*size,.28*size,.26*size,color,i+9);
      b.rock(x+dx,y+h+.12*size,z+dz,.1*size,.08*size,.1*size,C.cream,i+11);
    }
  }
  function lichen(x,y,z,size=1,seed=1) {
    for(let i=0;i<7;i++) {
      const a=i*2.399+seed, r=Math.sqrt(i/7)*size;
      const px=x+Math.sin(a)*r, pz=z+Math.cos(a)*r*.58, py=y+.08+(i%3)*.07;
      b.rock(px,py,pz,size*(.58+(i%2)*.15),.14+size*.09,size*.45,i%3?0x5cae9e:0x9bdac0,seed+i);
      if(i%3===0) b.glow(px,py+.09,pz,.035*size,0xa0e8bf);
    }
  }
  function windowDress(x,y,z,cloth,shutter=C.wood) {
    // Narrow leaded panes sit in a deep, dressed reveal rather than a flat orange cutout.
    for(const s of [-1,1]) {
      b.box(x+s*.71,y+1.02,z,.14,2.1,.16,C.gold);
      b.box(x+s*1.04,y+1,z-.015,.45,1.9,.13,shutter,s*.15);
      for(let j=0;j<5;j++) b.box(x+s*1.04,y+.28+j*.34,z+.065,.4,.055,.05,C.wood);
      b.box(x+s*.46,y+.89,z+.05,.18,1.65,.07,cloth);
      b.beam([x+s*.71,y+2.03,z],[x,y+2.34,z],.065,C.gold);
    }
    b.box(x,y+1,z+.09,.07,2,.07,C.wood);
    b.box(x,y+.8,z+.1,1.25,.075,.08,C.wood);
    b.box(x,y-.05,z,1.85,.16,.5,shutter);
  }
  function canopy(x,y,z,width,color,accent) {
    const awning=b.box(x,y+.22,z+.8,width,.13,1.7,color); awning.rotation.x=.14;
    for(let i=0;i<10;i++) {
      const px=x-width/2+(i+.5)*width/10;
      b.box(px,y-.04-(i%2)*.035,z+1.63,width/10-.02,.34+(i%2)*.07,.08,i%2?color:accent);
      b.beam([px,y+.34,z],[px,y+.1,z+1.65],.022,accent);
    }
    for(const s of [-1,1]) b.beam([x+s*(width/2-.2),y-.5,z],[x+s*(width/2-.2),y+.08,z+1.55],.055,C.wood);
  }
  function rug(x,y,z,w,d,color) {
    b.box(x,y+.105,z,w,.02,d,color);
    for(const s of [-1,1]) {
      b.box(x+s*(w/2-.14),y+.12,z,.09,.015,d-.2,C.gold);
      b.box(x,y+.12,z+s*(d/2-.14),w-.2,.015,.09,C.gold);
    }
    for(let i=-1;i<=1;i++) b.box(x,y+.125,z+i*d*.25,.37,.018,.37,C.cream,Math.PI/4);
  }
  function book(x,y,z,color,angle=0) {
    b.box(x,y+.015,z,.42,.025,.59,color,angle); b.box(x,y+.055,z,.37,.06,.55,C.cream,angle);
    b.box(x,y+.1,z,.43,.025,.6,color,angle);
  }
  function cup(x,y,z) {
    b.cyl(x,y+.04,z,.16,.16,.055,10,C.cream);
    b.cyl(x,y+.16,z,.1,.075,.21,8,C.cream);
    b.cyl(x,y+.27,z,.072,.072,.009,8,0x795044);
    b.beam([x+.09,y+.09,z],[x+.16,y+.23,z],.025,C.gold);
  }

  // Faceted cave shell is continuous overhead, never a skylight under the crown.
  b.box(0,19,-37,218,2,146,C.deep);
  for(const s of [-1,1]) b.box(s*65,19,53,88,2,38,C.deep);
  for(let z=-100;z<=60;z+=26) {
    for(const s of [-1,1]) {
      b.rock(s*106,8,z,15,20,29,C.stone,z+113);
      b.wall(s*109,z,5,26,0,20);
      b.rock(s*88,16.3,z,39,4,26,C.edge,z+123);
      b.rock(s*55,17.4,z,37,2.7,25,C.stone,z+137);
      if(z<22) b.rock(s*20,17.8,z,39,2.1,27,C.deep,z+143);
      for(let j=0;j<4;j++) b.rock(s*(93-j*1.6),9+j*.7,z+j*1.2,3,.65,2.1,C.mint,j+5);
    }
  }
  solid(0,0,-109,214,18,3,C.deep);
  // The main boulevard leads directly out of the coordinator's hub at (0,36).
  b.box(0,.015,-34,11,.03,138,0x765590);
  for(const z of [-78,-35,19]) b.box(0,.025,z,202,.035,6,0x735080);
  for(let z=-96;z<37;z+=8) {
    for(const s of [-1,1]) b.box(s*5.7,.05,z,.12,.05,5,C.gold);
    if(z%16===0) { streetLamp(-8,z); streetLamp(8,z); }
    b.box(0,.045,z,2.4,.02,.4,C.edge,Math.PI/4);
  }
  for(const x of [-85,-58,-30,29,59,88]) { streetLamp(x,23); streetLamp(x,-32); }

  // Close, modest tenements and a shared wash yard around Kyra and her mother.
  room(-36,4,12,12,{color:0x61546f});
  bed(-39.6,1.1); kitchen(-33.7,-.8,0,3.4); cabinet(-39.6,7.8,0,2.2);
  table(-36,1.5); chair(-36,2.5); b.lamp(-36,4.4,3.5,.75);
  // Bathroom off the east side of the main room, reached through its south opening.
  solid(-32.8,0,4,.2,3.4,4.8,C.edge); solid(-31,0,1.7,3.5,3.4,.2,C.edge);
  b.cyl(-31.25,.32,4,.64,.58,.64,10,C.cream);
  b.cyl(-31.25,.66,4,.49,.49,.025,10,b.lit(0x6bb4b5));
  b.box(-30.8,1.55,2.05,.6,.75,.05,0xb4bdcb); b.beam([-30.7,.6,3],[-30.7,2.2,3],.035,C.gold);
  // The cracked dispenser has an irregular visible flicker; its condition is inspectable.
  solid(-33.7,0,8.5,1.4,2.1,.75,C.deep);
  b.box(-33.7,1.25,8.91,.95,.6,.04,C.gold); b.box(-33.7,.95,8.96,.6,.3,.05,C.dark);
  const faulty=b.glow(-33.7,1.8,8.96,.11,C.mint); b.moving.attach(faulty);
  b.animate(t=>{ faulty.visible=Math.sin(t*2.7)+Math.sin(t*17.1)>.05; });
  b.note(-34,7,'Unreliable dispenser','The worn dispenser hums, flickers, then offers a grudging trickle. Tomorrow, perhaps, it will work.');
  b.note(-36,3,'A room of her own','A bed, a kitchen alcove, a bath and a chair beneath the little window. Every possession has earned its place.');
  b.mark('kyra',"Kyra’s apartment",-35.35,14.4,.13,{frame:4,distance:3.1,shoulder:.7,pitch:.015});
  b.person('kendall',-40,13,.4,{name:'Kendall',line:'A parcel for you. Your mother asked whether you have eaten.'});
  room(-62,-20,17,13,{color:0x8c687c});
  kitchen(-66,-24.5,0,4.2); table(-62,-19,0,2.6,1.2); chair(-60.2,-19,0,Math.PI/2); chair(-63.8,-19,0,-Math.PI/2);
  bed(-67,-19.2); cabinet(-56,-24.5,0,2.1); b.box(-59,.07,-17,5,.06,3.8,0x987970);
  solid(-57,0,-19.8,.2,3.8,7.6,C.edge); b.lamp(-62,4.4,-20,1);
  b.mark('mother',"Mother’s home",-61.3,-8.8,.14,{distance:3.1,shoulder:.72,pitch:.015});
  b.note(-62,-15,'A place at the table','The hall opens onto a warm, carefully kept home. There is room for one more chair.');
  b.person('mother',-62,-16,Math.PI,{name:"Kyra’s mother",line:'Come in, love. Sit down before you tell me what happened.'});
  planter(-69,-11); planter(-55,-11);
  for(const [x,z,w,d,h] of [[-84,3,14,13,9],[-59,4,11,12,10],[-87,-20,13,13,12],[-37,-20,11,13,8],[-36,-52,12,17,11],[-64,-54,17,17,10],[-89,-55,13,16,8],[-35,-91,13,13,10],[-62,-91,16,14,12],[-88,-91,14,14,8],[-39,47,15,17,10],[-67,47,14,17,9],[-90,49,12,18,10]]) facade(x,z,w,d,h);
  for(const [x,z] of [[-49,19],[-72,-34],[-49,-77],[-84,31]]) {
    planter(x,z); b.cyl(x+2.2,.7,z,.45,.52,1.4,8,C.wood); b.box(x+2.2,1.42,z,.9,.09,.9,C.gold);
  }
  b.beam([-49,5,5],[-49,5,-11],.03,C.gold);
  for(let i=0;i<5;i++) b.box(-49,4.35,-8+i*2.6,.06,1.1,1.5,i%2?C.cream:C.cloth);
  b.person('worker',-47,5,.3,{name:'Tessa',line:'The globes on this street go dim before payday. Just like the rest of us.',path:[[-47,5],[-47,-9],[-49,-9],[-49,5]]});
  b.person('artisan',-74,-29,1,{name:'Old Renn',line:'A loose chime I can fix. A loose promise costs extra.'});
  b.person('lady',-57,24,2.1,{name:'Lina',line:'Your mother keeps a bowl ready, you know.'});
  b.person('porter',-25,17,1.4,{action:'carry',path:[[-25,17],[-79,17],[-79,26],[-25,26]],line:'Mind the washing. Still damp down here.'});

  // June's street: open public parlor, a visible alley and an upstairs office.
  room(34,2,23,20,{h:6,roof:false,color:0x68435e,door:4.4,frontage:'HomeParlorFront'});
  b.box(34,6.15,2,23.7,.3,20.7,C.edge); b.floor(34,2,23,20,6.3);
  room(34,-1,18,12,{y:6.3,h:5.2,color:0x674583,frontage:'HomeParlorUpperFront'});
  slab(34,9,24,4,6.3); rail(22,11,46,11,6.3); rail(46,-8,46,11,6.3);
  stairs(20,19,5,3.4,0,6.3); slab(20,3.5,3.4,3,6.3); slab(23,3.5,3,3,6.3); slab(21.5,7,5,4,6.3);
  for(const [x,z] of [[28,5],[39,5],[29,-3],[40,-3]]) {
    table(x,z,0,2,1.1); chair(x-1.3,z,0,-Math.PI/2); chair(x+1.3,z,0,Math.PI/2); b.lamp(x,4.8,z,.8);
    b.cyl(x,1.02,z,.11,.08,.32,8,C.gold);
  }
  b.box(34,.04,4,4,.05,15,C.cloth);
  cabinet(42,-6.8,0,3.4); kitchen(34,-6.8,0,4.8);
  table(34,-3,6.3,3.3,1.4); chair(34,-4.2,6.3,Math.PI); cabinet(27,-5.7,6.3,2.1);
  b.box(34,7.22,-2.8,.85,.1,.6,C.cream); b.box(34,7.28,-2.8,.025,.02,.6,C.deep);
  for(let i=0;i<5;i++) b.box(34.15,7.285,-3+i*.085,.23,.012,.018,C.wood);
  b.lamp(34,10.4,-1,.85);
  b.note(34,-1.2,'June’s ledger','Names, room charges, wages and small debts fill the careful columns. This business keeps its own accounts.',6.3);
  b.note(34,9,'Mama June’s','A discreet public parlor: tea, conversation and a watchful welcome. Private lives stay private.');
  b.mark('june',"Mama June’s parlor",34.8,18,.13,{distance:3.5,shoulder:.85,pitch:.045});
  b.person('june',32.2,9.3,2.6,{name:'Mama June',line:'Keep your eyes open, your voice down, and leave the ledger where it is.'});
  b.person('lady',38,7,-.7,{name:'Nella',line:'The alley gives you a clear view of the street. Just do not linger.'});
  b.person('gentleman',27,5,1.4,{action:'sit',name:'Parlor guest',line:'Another pot, if you please.'});
  b.person('lady',39,15,-.4,{name:'Celia',line:'June looks after her people. Remember that.'});
  // The side passage connects the parlor frontage to the quiet rear lane.
  facade(60,0,12,20,11); facade(85,1,18,20,9);
  b.box(49,.02,0,5,.025,30,0x443352); streetLamp(49,12); b.note(49,8,'The side alley','From this shadowed passage, the street outside June’s remains in plain view.');
  for(const [x,z,w,d,h] of [[37,46,17,18,10],[64,47,16,18,12],[89,46,13,18,10],[89,-24,14,12,10]]) facade(x,z,w,d,h);
  b.person('vendor',70,20,-1,{name:'Iona',line:'Warm cups, clean cups. A rare luxury.',path:[[70,20],[56,20],[56,25],[70,25]]});

  // The better-kept terrace has a real stair route and a generous upper balcony.
  solid(56,0,-54,36,5.7,22,0x44336c);
  slab(58,-39,40,8,6); slab(56,-54,36,22,6);
  room(54,-53,22,18,{y:6,h:6,color:0x9887b0,door:3.8});
  for(const x of [42,66]) b.box(x,3,-42,.6,6,.6,C.pale);
  stairs(35,-16,-36,4,0,6); slab(35,-38,4,4,6); slab(39,-38,4,4,6);
  rail(39,-35,64,-35,6); rail(78,-43,78,-32,6); rail(39,-43,39,-40,6);
  for(const x of [44,61]) planter(x,-40,6,2.6);
  kitchen(59,-59.5,6,3.6); cabinet(62.5,-50,6,2); bed(47,-57,6,2); bed(60,-55,6,1.2);
  table(53,-53,6,2.3,1.2); chair(51.5,-53,6,-Math.PI/2); chair(54.5,-53,6,Math.PI/2);
  b.box(53,6.035,-49,7,.05,4,0x9d789f); b.lamp(54,10.6,-53,1.1);
  solid(61,6,-59.5,1.2,2.2,.85,C.pale); b.box(61,7.1,-59.04,.98,1.9,.05,C.cream);
  b.note(60,-58,'Nearly empty fridge','The apartment is well kept. The fridge has very little left inside.',6);
  b.beam([56.5,9.3,-43.6],[57.5,9.3,-43.6],.04,C.gold);
  for(let i=0;i<4;i++) { b.beam([56.65+i*.23,9.3,-43.6],[56.65+i*.23,8.9-i*.12,-43.6],.015,C.gold); b.rock(56.65+i*.23,8.75-i*.12,-43.6,.13,.43,.13,0xaedfe1,i+5); }
  b.note(57,-42,'Crystal door chime','Four clear crystal notes announce a visitor. Marissa knows the sound.',6);
  b.mark('greg',"Greg and Marissa’s home",54.45,-40.2,.1,{y:6,frame:3,distance:2.55,shoulder:.72,pitch:.025});
  b.person('greg',51,-48,-.8,{y:6,name:'Greg',line:'Come in. Marissa has been asking when you would visit.'});
  b.person('marissa',57,-49,.5,{y:6,name:'Marissa',line:'Listen! I can make the chime sing without touching it.'});
  b.person('clerk',28,-27,.5,{name:'Terrace caretaker',line:'Stairs on your left. Amber rises; blue brings you down.'});
  b.person('lady',80,-33,-.8,{name:'Sera',line:'We keep the terrace swept. Crystal dust gets everywhere.'});

  // Paired chutes: coordinator registers the actual travel at these coordinates.
  function ring(x,y,z,r,color) {
    const m=new THREE.Mesh(new THREE.TorusGeometry(r,.075,6,24),b.mat(color)); m.rotation.x=Math.PI/2; m.position.set(x,y,z); b.group.add(m);
  }
  for(const [x,up] of [[69,false],[75,true]]) {
    const color=up?C.amber:0x6fe4ed;
    for(const y of [0,6]) {
      ring(x,y+.07,-36,1.65,C.gold); ring(x,y+3.5,-36,1.65,C.gold);
      for(let i=1;i<10;i++) { const a=i/12*Math.PI*2; b.box(x+Math.sin(a)*1.7,y+.38,-36+Math.cos(a)*1.7,.48,.7,.42,C.stone,a); }
      b.box(x,y+.035,-34.9,.18,.04,.65,b.lit(color));
      for(const s of [-1,1]) b.beam([x,y+.05,up?-35.3:-34.5],[x+s*.3,y+.05,up?-34.95:-34.85],.06,color);
    }
    for(const s of [-1,0,1]) b.beam([x+s*.38,.1,-36],[x+s*.38,9.4,-36],.022,color);
    for(const y of [1.4,3.2,4.8,7.4,8.8]) ring(x,y,-36,1.12,color);
  }
  b.note(75,-32,'Amber ascent','The amber chute carries residents to the upper landing. The blue chute returns them to the street.');
  for(const [x,z,w,d,h] of [[29,-89,15,15,12],[55,-89,17,15,13],[84,-89,18,16,10],[88,-54,12,17,12]]) facade(x,z,w,d,h);
  for(const [x,z] of [[25,-72],[75,-72],[90,-75],[19,-11]]) planter(x,z,0,3);
  b.person('gentleman',57,-76,1.2,{name:'Orrin',line:'Upstairs windows catch the glow of the whole cavern.',path:[[57,-76],[31,-76],[31,-70],[57,-70]]});
  b.person('apprentice',12,10,2.7,{name:'Pell',line:'June’s is east, the little homes west. The station is back through the hub.'});
  b.note(2,31,'Upper Undercity','Amber globes mark the inhabited streets. Crystal terraces rise beneath the sealed violet ceiling.');

  // Kyra: a repaired little frontage, mismatched shutters and possessions kept within reach.
  canopy(-36,4.35,10.3,4.8,0x6e687d,0xaaa18e);
  const patch=b.box(-37.1,4.51,11.02,.68,.025,.58,0xb99a91); patch.rotation.x=.14;
  for(const s of [-1,1]) windowDress(-36+s*3.72,1.35,10.43,0xc0ad9c,s<0?0x586e70:0x856958);
  for(let i=0;i<6;i++) {
    const x=-41.2+i*1.9;
    if(Math.abs(x+36)>2) b.box(x,.33,10.3,1.7,.58,.13,i%2?0x847182:0x726777);
  }
  b.box(-40.3,.28,11.1,1.55,.56,.85,C.wood); b.box(-40.3,.59,11.1,1.65,.1,.92,0x9b7a69);
  b.box(-40.3,.68,11.1,.8,.13,.55,0xd1baa2); b.box(-40.3,.76,11.1,.83,.07,.55,0x856978);
  flowers(-31.25,.02,10.9,0xe6b888,.72); lichen(-41.5,.04,10.8,.9,4);
  b.box(-33.15,2.15,10.42,.52,.65,.1,C.wood);
  b.beam([-33.34,2.3,10.49],[-32.96,2.3,10.49],.025,C.cream);
  rug(-36,0,6.8,2.7,3.8,0x8f6c76); rug(-36,0,11.1,2.4,1.2,0xa48b76);
  cup(-36.35,.86,1.5); book(-35.6,.86,1.4,0x647b79,.2);
  b.lamp(-39.25,1.99,7.8,.48); b.cyl(-39.25,1.74,7.8,.13,.16,.18,7,C.gold); b.box(-39.6,1.75,7.8,1.15,.1,.45,C.cream);
  b.beam([-41.68,2.3,6],[-41.68,2.3,7.8],.045,C.gold);
  b.box(-41.62,1.72,6.5,.12,1.05,.65,0x84666e); b.box(-41.6,1.65,7.3,.12,1.2,.52,0xc7b4a1);
  for(let i=0;i<3;i++) b.box(-39.6+i*.33,.86,.9,.24,.055,1.4,[0xbb91a5,0xd2b0ad,0x9c7596][i]);
  b.box(-36,3.48,-1.7,3.5,.1,.18,C.wood);
  for(const s of [-1,1]) b.box(-36+s*1.35,2.2,-1.68,.46,2.3,.09,0xb7a89b);
  b.box(-37.25,1.02,-1.63,.66,.05,.5,C.wood); book(-37.25,1.06,-1.63,0x7d596b);

  // Mother's home: a broad green porch, flowering sills, woven cloth and a laid table.
  canopy(-62,4.45,-13.18,13.8,0x617f74,0xb1b68c);
  for(const s of [-1,1]) {
    const x=-62+s*6.2;
    b.box(x,2,-11.72,.16,4,.16,0x819982); b.box(x,.22,-11.72,.36,.44,.36,0xb6aaa0);
    windowDress(-62+s*5.27,1.35,-13.06,0xe6d4b8,0x709487);
    b.box(-62+s*5.27,1.1,-12.94,2.05,.43,.65,0xa47c78);
    for(let i=0;i<3;i++) flowers(-62+s*5.27+(i-1)*.52,1.3,-12.87,i%2?0xe9bf82:0xecb7c9,.62);
    b.beam([x,3.9,-13.1],[x,3.9,-11.7],.07,C.gold);
  }
  for(let i=0;i<9;i++) b.box(-65.2+i*.8,4.92,-13.04,.18,.18,.05,i%2?C.cream:C.gold,Math.PI/4);
  rug(-62,0,-12.2,3.2,2,0xb6918d); rug(-62,0,-19,5.6,4.5,0xa07d76);
  b.box(-62,.87,-19,1.05,.035,1.25,0xe4c9ad);
  for(const x of [-62.8,-61.2]) { cup(x,.86,-19); b.cyl(x,.9,-19.35,.23,.23,.025,10,0xdbbc9e); }
  b.rock(-62,1.03,-19.1,.46,.24,.3,0xba8d62,2); flowers(-62,.89,-18.68,0xe6acaa,.48);
  b.box(-66.9,1.12,-24.4,.5,.3,.38,0xc49b75); b.box(-65.9,1.05,-24.4,.65,.13,.45,0xdeb67d);
  b.lamp(-64.7,2.8,-18,.72); b.beam([-64.7,3.1,-18],[-64.7,5.2,-18],.035,C.gold);
  for(let i=0;i<3;i++) {
    b.box(-67.2+i*.74,2.5,-26.18,.55,.72,.08,0xbca17b);
    b.box(-67.2+i*.74,2.5,-26.11,.4,.56,.035,[0x909c8c,0xafa08e,0xb78d9e][i]);
    b.rock(-67.2+i*.74,2.58,-26.07,.18,.24,.025,C.cream,i+2);
  }
  b.box(-62,3.46,-26.16,4.9,.12,.19,C.gold);
  for(const s of [-1,1]) b.box(-62+s*1.95,2.26,-26.14,.6,2.38,.1,0xd2c3a2);
  for(let i=0;i<5;i++) b.rock(-55.3,1.82+i*.09,-24.45,.8,.12,.4,i%2?0xc0a4a4:0xd9c5ac,i+1);

  // Greg and Marissa: pale carved stone, orderly teal shutters and a child's small treasures.
  for(const s of [-1,1]) {
    windowDress(54+s*6.82,7.35,-43.54,0xe9d7c9,0x648f94);
    const x=54+s*2.65;
    b.box(x,8.2,-43.61,.42,4.4,.36,0xc4b5c8); trim(x,10.45,-43.61,.68,.55); trim(x,6.2,-43.61,.68,.55);
    for(const offset of [-.11,.11]) b.box(x+offset,8.3,-43.39,.035,3.65,.035,0x897491);
    b.box(54+s*7.7,6.45,-43.6,5.5,.72,.17,0xb3a0ba);
  }
  const crest=new THREE.BufferGeometry();
  crest.setAttribute('position',new THREE.Float32BufferAttribute([
    51.1,10.5,-43.56,54,10.5,-43.56,54,11.8,-43.56,
    54,10.5,-43.56,56.9,10.5,-43.56,54,11.8,-43.56],3));
  crest.computeVertexNormals(); b.group.add(new THREE.Mesh(crest,b.mat(0xc3b7cd)));
  for(const s of [-1,1]) b.beam([54+s*2.9,10.5,-43.5],[54,11.8,-43.5],.065,C.gold);
  b.rock(54,11.1,-43.42,.38,.66,.2,0xbbe1df,4);
  rug(54,6,-41.8,3.1,2.8,0x638d92); rug(53,6,-49,7,4,0x8c829e);
  for(const s of [-1,1]) flowers(54+s*8.3,6,-42.2,0xdbcced,1.1);
  b.box(46.7,6.7,-40.4,2.2,.2,.7,0x5c697d); b.box(46.7,7.2,-40.67,2.2,.9,.12,0x799498);
  for(const x of [45.8,47.6]) b.box(x,6.35,-40.4,.15,.7,.5,C.pale);
  b.rock(46.2,6.9,-40.4,.8,.22,.52,0xd3c0d0,4); book(47.2,6.83,-40.4,0x9f7394,-.14);
  cup(53.7,6.86,-53); book(52.4,6.86,-53,0x637b93); b.lamp(53,7.34,-53,.52);
  b.box(60,6.8,-54.4,.65,.08,1.1,0xd7b9cc);
  for(let i=0;i<4;i++) b.box(58.5+i*.28,6.16,-51.8+(i%2)*.3,.22,.32,.22,[0xc39876,0x8ba9a4,0xae91bb,0xd3ba91][i]);
  b.rock(59.3,6.32,-52.7,.25,.5,.24,0xc8ad99,2); b.rock(59.3,6.66,-52.7,.28,.3,.25,0xc8ad99,6);
  b.box(54,9.52,-61.68,6.4,.12,.17,C.gold);
  for(const s of [-1,1]) b.box(54+s*2.7,8.22,-61.68,.55,2.35,.11,0xd1c1ce);

  // June's public rooms: a wine-red canopy, gilded fans and a proper tea service.
  canopy(34,4.6,12.32,16.3,0x823f64,0xb47c8c);
  for(const s of [-1,1]) {
    windowDress(34+s*7.13,1.35,12.48,0xb85d7b,0x663950);
    b.box(34+s*2.75,2.05,12.41,.63,4.1,.2,0x9b4c6a);
    b.box(34+s*2.75,1.42,12.55,.75,.13,.25,C.gold);
    b.cyl(34+s*3.7,.42,13.1,.4,.58,.84,8,0x60435c); flowers(34+s*3.7,.84,13.1,0xe4a2bd,1.3);
    b.lamp(34+s*5.6,3.3,13.5,.9);
    b.beam([34+s*5.6,3.65,13.5],[34+s*5.6,4.6,13.5],.035,C.gold);
  }
  // A crescent-and-globe sign gives the parlor a readable silhouette without lettering.
  b.beam([42,4.5,12.4],[42,4.5,14.25],.085,C.gold);
  b.beam([42,4.5,14.1],[42,3.8,14.1],.035,C.gold);
  b.cyl(42,3.4,14.1,.55,.55,.09,12,C.gold).rotation.x=Math.PI/2;
  b.cyl(42,3.4,14.18,.44,.44,.1,12,0x713b60).rotation.x=Math.PI/2;
  b.glow(42,3.4,14.3,.18,C.amber);
  rug(34,0,11.2,4.2,3.8,0x914965); rug(34,0,3.3,4.1,14.8,0x844768);
  for(const [x,z] of [[28,5],[39,5],[29,-3],[40,-3]]) {
    cup(x-.55,.87,z); cup(x+.55,.87,z); flowers(x,.9,z-.15,0xe2a9c1,.42);
    b.box(x,.87,z,1.3,.025,.78,0xcda5ae);
  }
  b.box(24.1,.63,0,1.1,.33,6,0x9c5474); b.box(23.5,1.1,0,.2,1.4,6,0x6d3e62);
  for(let i=0;i<4;i++) b.rock(24.05,.94,-2.1+i*1.4,.7,.26,.9,i%2?0xc88f99:0x98739e,i+1);
  b.box(44,2.4,3.2,.15,2.2,3.7,C.gold); b.box(43.89,2.4,3.2,.08,1.94,3.45,0x9f929e);
  b.lamp(34,3.6,1.2,1.1); b.beam([34,4,1.2],[34,5.9,1.2],.045,C.gold);
  for(const s of [-1,1]) { b.lamp(34+s*1.3,3.9,1.2,.65); b.beam([34,4.25,1.2],[34+s*1.3,4.25,1.2],.05,C.gold); }
  rug(34,6.3,-1.2,5.6,5.5,0x8e5c76); cup(35.1,7.18,-3.1); b.lamp(32.8,7.64,-3,.5);
  for(let i=0;i<5;i++) book(27+(i%2)*.6,8.0+i*.11,-5.7,i%2?0x8b6c72:0x607a78);
  b.box(41,8.65,-6.69,2.1,1.4,.09,C.gold); b.box(41,8.65,-6.61,1.9,1.2,.05,0x876b81);
  for(let i=0;i<3;i++) b.box(40.4+i*.6,8.65,-6.56,.04,.86,.03,C.cream);

  // Small organic colonies gather at damp street edges and climb the side passages.
  for(const [x,z,size] of [[-43,9,1.3],[-42,-2,1.1],[-71,-13,1.2],[-53,-25,1],[-49,-5,.9],[-78,11,1.3],
    [46,9,1],[52,0,1.4],[52,-9,1.1],[23,-7,1.1],[78,-57,1.7],[95,-39,1.4],[-95,-33,1.4],[-94,30,1.5]]) lichen(x,.04,z,size,Math.abs(x));
  for(const [x,z] of [[-42.3,5],[-70.8,-22],[46.1,-2],[53.7,1],[94.4,-54]]) {
    for(let i=0;i<5;i++) {
      b.rock(x,1.1+i*.7,z+Math.sin(i*1.7)*.5,.2,.9,.6,0x569b90,i+2);
      b.rock(x+.08,1.4+i*.7,z+Math.sin(i*1.7)*.5,.4,.16,.8,i%2?0x78bda7:0x9cd3b9,i+6);
    }
  }
}




