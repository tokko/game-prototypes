const maxSpeed=20;
const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));

export function newBoat({x,z}) {
  return { x, z, heading:0, speed:0, heel:0, aboard:false, grounded:false };
}

export function boatOption(s) {
  if (s.boat.aboard) return { id:'leaveSkiff', label:'Stop and enter the water', range:0, angle:0 };
  if (s.y<-.3 || s.y>2.65) return null;
  return { id:s.boat.launched ? 'boardSkiff' : 'driveSkiff', label:s.boat.launched ? 'Board work skiff' : 'Drive skiff', position:{ x:s.boat.x, z:s.boat.z, y:.55 } };
}

export function enterBoat(s) {
  const b=s.boat;
  b.launched=true;
  b.aboard=true;
  if (s.chart.waypoint==='workBoat') s.chart.waypoint='';
  s.x=b.x+Math.sin(b.heading)*.56;
  s.z=b.z+Math.cos(b.heading)*.56;
  s.y=1.48;
  s.yaw=b.heading;
  s.pitch=-.08;
  s.wet=false;
  s.surfacing=false;
  return 'Work skiff · Move up to accelerate, left or right to steer';
}

export function leaveBoat(s,ground) {
  const b=s.boat;
  const sideX=Math.cos(b.heading)*1.46, sideZ=-Math.sin(b.heading)*1.46;
  const port=ground(b.x-sideX,b.z-sideZ);
  const starboard=ground(b.x+sideX,b.z+sideZ);
  const side=port>-.65 && starboard<port ? 1 : -1;
  s.x=b.x+side*sideX;
  s.z=b.z+side*sideZ;
  const bottom=side===1 ? starboard : port;
  s.wet=bottom<-.58;
  s.y=s.wet ? .54 : bottom+1.58;
  b.aboard=false;
  s.yaw=wrap(b.heading+side*Math.PI/2);
  s.pitch=-.08;
  b.speed=0;
  b.heel=0;
  b.grounded=false;
  return 'Work skiff stays here until you board again';
}

export function driveBoat(s,input,dt,ground,dockHeight) {
  const b=s.boat;
  const targetSpeed=input.forward*(input.forward>=0 ? maxSpeed : 4.6);
  b.speed+=(targetSpeed-b.speed)*(1-Math.exp(-dt*(input.forward ? 1.65 : 2.8)));
  if (!input.forward && Math.abs(b.speed)<.035) b.speed=0;
  const turn=-input.right*(.54+.81*Math.min(1,Math.abs(b.speed)/5))*dt;
  b.heading=wrap(b.heading+turn);
  s.yaw=wrap(s.yaw+turn);
  b.heel+=(.115*input.right*Math.min(1,Math.abs(b.speed)/8)-b.heel)*(1-Math.exp(-dt*5));

  const dx=-Math.sin(b.heading), dz=-Math.cos(b.heading);
  const bx=b.x+dx*b.speed*dt, bz=b.z+dz*b.speed*dt;
  const sign=Math.sign(b.speed);
  const bowX=bx+dx*sign*1.65, bowZ=bz+dz*sign*1.65;
  const sideX=-dz*.77, sideZ=dx*.77;
  b.grounded=!!b.speed && [[bowX,bowZ],[bowX+sideX,bowZ+sideZ],[bowX-sideX,bowZ-sideZ]].some(([x,z])=>
    ground(x,z)>-.48 || (s.dock.built && dockHeight(x,z)!==null));
  if (!b.grounded) {
    b.x=bx;
    b.z=bz;
  } else {
    b.speed=0;
  }
  s.x=b.x-dx*.56;
  s.z=b.z-dz*.56;
  s.y=1.48+.034*Math.sin(s.elapsed*1.45);
  s.wet=false;
}
