export const chartSites={
  launch:{ sector:'bay', label:'Camp landing', note:'Skiff passage to the offshore reef.' },
  westPoint:{ sector:'bay', label:'West headland', note:'Shallow rock shelters the mussel bank.' },
  eastPoint:{ sector:'bay', label:'East shoal', note:'Clear water and a sandy channel between the rocks.' },
  mooring:{ sector:'reef', label:'Reef mooring', note:'Surface near the skiff for the ride back.' },
  reef:{ sector:'reef', label:'Reef crest', note:'Dive here, then follow the drop-off to the forest.' },
  wild:{ sector:'reef', label:'Kelp forest', note:'Dive to the golden fronds at 26 m, west of the deep channel.' },
  outerEdge:{ sector:'reef', label:'Outer drop-off', note:'The deep channel separates the reef from the kelp forest.' },
  cayLanding:{ sector:'cay', label:'Sandbar landing', note:'Leave the work skiff in water beside the sandbar.' },
  fieldCamp:{ sector:'cay', label:'Field shelter', note:'Pitch a shelter and sleep here after dark.' },
  workBoat:{ sector:'bay', label:'Work skiff', note:'Swim up beside the boat to board.' },
};

const sectors={
  bay:{ left:-88, top:-110, width:166, height:143, grid:25, scale:25 },
  reef:{ left:-77, top:-1077, width:154, height:133, grid:25, scale:25 },
  cay:{ left:57, top:-414, width:137, height:118, grid:25, scale:25 },
};

function sectorAt(z,offshore) {
  return z<offshore/2 ? 'reef' : z<-180 ? 'cay' : 'bay';
}

export function workBoatPlace(s) {
  return {x:s.boat.x,y:.54,z:s.boat.z,name:'Work skiff'};
}

function siteSector(state,id,offshore) {
  return id==='workBoat' ? sectorAt(state.boat.z,offshore) : chartSites[id].sector;
}

export function newChart() {
  return { waypoint:'', visited:{} };
}

export function chartTarget(state,offshore) {
  const { waypoint }=state.chart;
  if (!Object.hasOwn(chartSites,waypoint)) return '';
  if (waypoint==='workBoat' && state.boat.aboard) return '';
  if (state.boat.aboard) return waypoint;
  const current=sectorAt(state.z,offshore), destination=siteSector(state,waypoint,offshore);
  if (current!==destination && destination==='reef') return 'launch';
  if (current!==destination && current==='reef') return 'mooring';
  return waypoint;
}

export function checkChart(state,places) {
  if (state.phase!=='farm' || state.passage || state.sleep) return;
  for (const id of Object.keys(chartSites)) {
    if (id==='workBoat' && state.boat.aboard) continue;
    const site=id==='workBoat' ? workBoatPlace(state) : places[id];
    if (Math.hypot(site.x-state.x,site.z-state.z)>7 || Math.abs(site.y-state.y)>3.4) continue;
    state.chart.visited[id]=true;
    if (state.chart.waypoint===id && (id!=='workBoat' || Math.hypot(site.x-state.x,site.z-state.z)<1.9)) {
      state.chart.waypoint='';
    }
  }
}

function palette(elevation) {
  if (elevation>11) return [145,157,117];
  if (elevation>3.5) return [173,177,128];
  if (elevation>0) return [209,190,141];
  if (elevation>-3) return [168,200,174];
  if (elevation>-9) return [125,177,162];
  if (elevation>-16) return [94,154,150];
  if (elevation>-24) return [71,127,136];
  if (elevation>-33) return [56,103,116];
  return [46,88,103];
}

function chartBackground(width,height,bounds,ground) {
  const map=document.createElement('canvas');
  map.width=width;
  map.height=height;
  const ctx=map.getContext('2d');
  const pixels=ctx.createImageData(width,height);
  const xStep=bounds.width/width, zStep=bounds.height/height;
  const elevations=new Float32Array((width+1)*(height+1));
  for (let j=0;j<=height;j++) for (let i=0;i<=width;i++) {
    elevations[j*(width+1)+i]=ground(bounds.left+i*xStep,bounds.top+j*zStep);
  }
  for (let j=0;j<height;j++) for (let i=0;i<width;i++) {
    const k=j*(width+1)+i, offset=(j*width+i)*4;
    const elevation=elevations[k];
    const east=elevations[k+1], south=elevations[k+width+1];
    const contour=Math.floor(elevation/5)!==Math.floor(east/5) ||
      Math.floor(elevation/5)!==Math.floor(south/5);
    const coast=(elevation>0)!==(east>0) || (elevation>0)!==(south>0);
    const shade=(coast ? -.16 : contour ? -.07 : 0)+Math.min(.07,(elevation-east)*.08);
    const tone=palette(elevation);
    for (let channel=0;channel<3;channel++) pixels.data[offset+channel]=tone[channel]*(1+shade);
    pixels.data[offset+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  return map;
}

export function createChart(panel,{ ground, places, offshore, bindButton, getState, onWaypoint }) {
  const canvas=panel.querySelector('canvas'), ctx=canvas.getContext('2d');
  const tabs=[...panel.querySelectorAll('[data-sector]')];
  const list=panel.querySelector('#chart-sites');
  const clear=panel.querySelector('#chart-clear');
  const status=panel.querySelector('#chart-status');
  const cached={};
  let sector='bay';
  const select=id=>{
    onWaypoint(getState().chart.waypoint===id ? '' : id);
    draw();
  };
  const draw=()=>{
    const s=getState();
    const w=canvas.width, h=canvas.height, bounds=sectors[sector];
    const xy=(x,z)=>[(x-bounds.left)/bounds.width*w,(z-bounds.top)/bounds.height*h];
    if (!cached[sector]) cached[sector]=chartBackground(w,h,bounds,ground);
    ctx.drawImage(cached[sector],0,0);
    ctx.strokeStyle='#edeee449';
    ctx.lineWidth=1;
    ctx.beginPath();
    for (let x=Math.ceil(bounds.left/bounds.grid)*bounds.grid;x<bounds.left+bounds.width;x+=bounds.grid) {
      const [px]=xy(x,0);
      ctx.moveTo(px,0);
      ctx.lineTo(px,h);
    }
    for (let z=Math.ceil(bounds.top/bounds.grid)*bounds.grid;z<bounds.top+bounds.height;z+=bounds.grid) {
      const [,py]=xy(0,z);
      ctx.moveTo(0,py);
      ctx.lineTo(w,py);
    }
    ctx.stroke();
    const local=sectorAt(s.z,offshore)===sector;
    const waypoint=chartTarget(s,offshore);
    const [sx,sy]=xy(s.x,s.z);
    if (local && waypoint && siteSector(s,waypoint,offshore)===sector) {
      const location=waypoint==='workBoat' ? workBoatPlace(s) : places[waypoint];
      const [x,y]=xy(location.x,location.z);
      ctx.strokeStyle='#fff0ad';
      ctx.lineWidth=2;
      ctx.setLineDash([6,5]);
      ctx.beginPath();
      ctx.moveTo(sx,sy);
      ctx.lineTo(x,y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const [id,site] of Object.entries(chartSites)) {
      if (siteSector(s,id,offshore)!==sector || (id==='workBoat' && s.boat.aboard)) continue;
      const position=id==='workBoat' ? workBoatPlace(s) : places[id];
      const [x,y]=xy(position.x,position.z);
      if (x<0 || y<0 || x>w || y>h) continue;
      ctx.fillStyle=waypoint===id ? '#fff0ad' : s.chart.visited[id] ? '#cbf6d5' : '#f7f6de';
      ctx.strokeStyle='#254b4d';
      ctx.lineWidth=2;
      ctx.beginPath();
      ctx.arc(x,y,5.3,0,Math.PI*2);
      ctx.stroke();
      ctx.fill();
      ctx.font='600 13px system-ui';
      // Keep the boat name on the opposite side of the pin from its landing.
      const closeToLanding=id==='workBoat' && [places.launch,places.mooring].some(
        p=>Math.hypot(p.x-position.x,p.z-position.z)<10);
      const right=closeToLanding || id==='westPoint' || (id!=='eastPoint' && x>w*.65);
      ctx.textAlign=right ? 'right' : 'left';
      ctx.textBaseline='middle';
      const nudge=right ? -10 : 10;
      const textY=id==='outerEdge' ? y+13 : y;
      ctx.fillStyle='#f9f2cf';
      ctx.strokeStyle='#1f3a3b';
      ctx.lineWidth=3.5;
      ctx.strokeText(site.label,x+nudge,textY);
      ctx.fillText(site.label,x+nudge,textY);
    }
    if (local && sx>=3 && sy>=3 && sx<w-3 && sy<h-3) {
      ctx.save();
      ctx.translate(sx,sy);
      ctx.rotate(-s.yaw);
      ctx.beginPath();
      ctx.moveTo(0,-11);
      ctx.lineTo(5,6);
      ctx.lineTo(0,3);
      ctx.lineTo(-5,6);
      ctx.closePath();
      ctx.fillStyle='#fff3be';
      ctx.strokeStyle='#183d42';
      ctx.lineWidth=2;
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle='#fff4d2';
    ctx.textAlign='left';
    ctx.font='600 13px system-ui';
    ctx.fillText('▲ N',13,17);
    const bar=bounds.scale/bounds.width*w;
    ctx.fillRect(13,h-19,bar,2);
    ctx.fillText(bounds.scale+' m',13,h-31);
    for (const tab of tabs) tab.setAttribute('aria-pressed',String(tab.dataset.sector===sector));
    for (const button of list.children) {
      const id=button.dataset.site;
      button.hidden=siteSector(s,id,offshore)!==sector || (id==='workBoat' && s.boat.aboard);
      button.setAttribute('aria-pressed',String(s.chart.waypoint===id));
      button.querySelector('small').textContent=s.chart.visited[id] ? 'Visited' : 'Set bearing';
    }
    clear.disabled=!s.chart.waypoint;
    const selected=Object.hasOwn(chartSites,s.chart.waypoint) ? chartSites[s.chart.waypoint] : null;
    status.textContent=selected ? selected.label+' · '+selected.note : 'Choose a site to show its bearing while you explore.';
  };
  for (const [id,site] of Object.entries(chartSites)) {
    const button=document.createElement('button');
    const note=document.createElement('small');
    button.type='button';
    button.dataset.site=id;
    button.append(site.label,note);
    bindButton(button,()=>select(id));
    list.append(button);
  }
  for (const tab of tabs) bindButton(tab,()=>{
    sector=tab.dataset.sector;
    draw();
  });
  bindButton(clear,()=>{ onWaypoint(''); draw(); });
  return ()=>{
    sector=sectorAt(getState().z,offshore);
    draw();
  };
}
