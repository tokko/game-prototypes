import { openings } from './openings.js?v=13';

const makeLayout = () => {
  const tiles = [];
  const shadowTiles = new Set(['2,0','3,0','7,0','5,1','9,0','1,4','4,5','8,4','11,6','2,7','7,8','10,10','1,11','5,11','8,13','3,15','11,15']);
  const planters = new Set(['2,9','9,9','4,12','7,12']);
  for (let z = 0; z < 17; z += 1) {
    for (let x = 0; x < 12; x += 1) {
      let tile;
      if (z >= 4) tile = { x, z, y: 0, kind: 'terrace' };
      else if ((z === 2 || z === 3) && x >= 10) {
        tile = { x, z, y: z === 3 ? 0.4 : 0.8, kind: 'stair' };
      } else if (z <= 1 && x >= 1) tile = { x, z, y: 1.2, kind: 'bridge' };
      if (!tile) continue;
      if (planters.has(x+','+z)) tile.blocked = true;
      if (shadowTiles.has(`${x},${z}`)) tile.shadow = true;
      tiles.push(Object.freeze(tile));
    }
  }
  return Object.freeze({ width:12, height:17, tiles: Object.freeze(tiles) });
};

export const layout = makeLayout();

const START_UNITS = [
  { id: 'silas', name: 'Silas', side: 'party', x: 3, z: 14, hp: 10, maxHp: 10, move: 5, main: true, quick: true },
  { id: 'nilia', name: 'Nilia', side: 'party', x: 8, z: 14, hp: 10, maxHp: 10, move: 5, main: true, quick: true },
  { id: 'sylvara', name: 'Sylvara', side: 'party', x: 7, z: 0, hp: 9, maxHp: 9, move: 5, main: true, quick: true },
  { id: 'lirien', windup:{x:0,z:1}, name: 'Lirien', side: 'enemy', x: 6, z: 9, hp: 7, maxHp: 10, move: 4, main: false, quick: false, mindSeized: true },
  { id: 'vask', name: 'Ilyan Vask', side: 'enemy', x: 6, z: 5, hp: 14, maxHp: 14, move: 3, main: true, quick: true },
  { id: 'mook1', aim: {x:3,z:14}, name: 'West sorcerer', side: 'enemy', x: 1, z: 8, hp: 5, maxHp: 5, move: 3, main: true, quick: true },
  { id: 'mook2', aim:{x:8,z:14}, name: 'East sorcerer', side: 'enemy', x: 10, z: 8, hp: 5, maxHp: 5, move: 3, main: true, quick: true },
  { id: 'mook3', name: 'West keeper', side: 'enemy', x: 3, z: 6, hp: 4, maxHp: 4, move: 2, keeper: true },
  { id: 'mook4', name: 'East keeper', side: 'enemy', x: 9, z: 5, hp: 4, maxHp: 4, move: 2, keeper: true },
  { id: 'mercurial', riposte:true, name: 'Mercurial', side: 'enemy', x: 10, z: 1, hp: 10, maxHp: 10, move: 9, main: true, quick: true, unkillable: true },
];

const START_TILE_KEYS = new Set(layout.tiles.filter(t=>!t.blocked).map(({ x, z }) => `${x},${z}`));
const DIRECTIONS = [
  { x: 1, z: 0 }, { x: 0, z: 1 }, { x: -1, z: 0 }, { x: 0, z: -1 },
];
const STEPS = [...DIRECTIONS,{x:1,z:1},{x:1,z:-1},{x:-1,z:1},{x:-1,z:-1}];
const coordKey = ({ x, z }) => `${x},${z}`;
const flanks = (p,u) => !!u.exposed && ((p.x-u.x)*u.facing.x+(p.z-u.z)*u.facing.z<=0);
const sameTile = (a, b) => a.x === b.x && a.z === b.z;
const distance = (a, b) => Math.max(Math.abs(a.x - b.x),Math.abs(a.z - b.z));
const copyPos = ({ x, z }) => ({ x, z });
const living = (unit) => unit && unit.hp > 0;
const unitAt = (units, pos, exceptId) => units.find((unit) => unit.id !== exceptId && living(unit) && sameTile(unit, pos));
const shadowKeys = new Set(layout.tiles.filter(t=>t.shadow).map(coordKey));
const getTile = pos => START_TILE_KEYS.has(coordKey(pos));
const canStep = (a,b,occupied) => {
  if (!getTile(b) || occupied.has(coordKey(b))) return false;
  if (a.x===b.x || a.z===b.z) return true;
  return [{x:a.x,z:b.z},{x:b.x,z:a.z}].some(p=>getTile(p)&&!occupied.has(coordKey(p)));
};
const cardinal = (direction) => {
  if (!direction || !Number.isFinite(direction.x) || !Number.isFinite(direction.z)) return null;
  const x = Math.sign(direction.x);
  const z = Math.sign(direction.z);
  if (Math.abs(direction.x) >= Math.abs(direction.z)) return x ? { x, z: 0 } : null;
  return z ? { x: 0, z } : null;
};

const ACTIONS = {
  silas: [
    { id: 'move', name: 'Move', slot: 'move', description: "Diagonals cost 1. Leaving adjacency risks one hit per foe. Orange shows risk." },
    { id: 'longsword', name: 'First Blade', slot: 'main', description: "Adjacent foe · 3 damage. Stun stops their next attack." },
    { id: 'gravity-tilt', name: 'Gravity Tilt', slot: 'main', description: "Tilt a 3 × 4 strip. Everyone slides 2, takes 1 and becomes Open. Hits allies." },
    { id: 'reciprocal-pull', name: 'Reciprocal Pull', slot: 'main', modes: [{ id: 'enemy', name: 'Pull foe to Silas' }, { id: 'self', name: 'Draw Silas to foe' }], description: "Range 10 · Pull them adjacent or fly to them. Deal 1 and leave them Open." },
    { id: 'prepared-dart', name: 'Prepared Dart', slot: 'main', description: "Range 5 · 3 damage before protection. Shadows limit sight to 3." },
    { id: 'blindness', name: 'Blindness', slot: 'quick', description: "Range 5 · Blind and leave Open. Blocks attacks and reactions this round." },
  ],
  nilia: [
    { id: 'move', name: 'Move', slot: 'move', description: "Diagonals cost 1. Leaving adjacency risks one hit per foe. Orange shows risk." },
    { id: 'poleaxe-hook', name: 'Poleaxe Hook', slot: 'main', description: "Range 3 · Deal 1, push and leave Open. Stops attacks." },
    { id: 'counterspell', name: 'Counterspell', slot: 'main', description: 'Range 5 · Suppress casting and reactions. Allies within 4 can defend Vask.' },
    { id: 'thrust', name: 'Poleaxe Thrust', slot: 'main', description: 'Adjacent foe · Deal 3 damage without pushing.' },
    { id: 'angled-ward', name: 'Angled Ward', slot: 'quick', modes: [{id:'north',name:'↑'},{id:'east',name:'→'},{id:'south',name:'↓'},{id:'west',name:'←'}], description: 'Range 8 · Tap a tile, then choose its edge. Blocks three crossing attacks or shoves.' },
    { id: 'warden-step', name: 'Warden’s Step', slot: 'quick', description: 'Dash up to 5 in a straight line. Charge a foe or tackle an ally clear. Blocked impacts hurt Nilia.' },
    { id: 'trip', name: 'Trip field', slot: 'main', description: 'Range 7 · Stagger foes in a 3 × 3 area. Interrupt attacks and expose their flanks.' },
    { id: 'exchange', name: 'Soul Exchange', slot: 'main', description: 'Swap positions with an ally or enemy. Uses the stored charge for this encounter.' },
  ],
  sylvara: [
    { id: 'move', name: 'Move', slot: 'move', description: "Diagonals cost 1. Leaving adjacency risks one hit per foe. Orange shows risk." },
    { id: 'shadowstep', name: 'Shadowstep', slot: 'move', description: "Any shadow to another. Ambush adds 3 to your next hit this phase. Uses remaining steps." },
    { id: 'snare', name: 'Rope Snare', slot: 'quick', description: 'Range 6 · Drag up to 2. Stops reactions and windups. Displacement opens a flank.' },
    { id: 'dagger', name: 'Dagger', slot: 'main', description: "Adjacent · 3 damage. Ambush and flank each add 3." },
    { id: 'rope-dart', name: 'Rope Dart', slot: 'main', description: "Range 7 · 2 damage. Ambush adds 3." },
  ],
  lirien: [
    { id: 'move', name: 'Move', slot: 'move', description: "Diagonals cost 1. Leaving adjacency risks one hit per foe. Orange shows risk." },
    { id: 'hammer-cast', name: 'Hammer Cast', slot: 'main', description: 'Range 7 · 3 damage and stagger.' },
    { id: 'snare', name: 'Chain Snare', slot: 'quick', description: 'Range 6 · Drag up to 2. Stops reactions and windups. Displacement opens a flank.' },
    { id: 'hammer-sweep', name: 'Meteor Hammer Sweep', slot: 'main', description: "Sweep 5 wide, 5 deep. Deal 2, stagger and leave foes Open." },
  ],
};

function shortestPath(from, to, occupied, maxSteps = Infinity) {
  const queue = [{ pos: copyPos(from), path: [] }];
  const visited = new Set([coordKey(from)]);
  while (queue.length) {
    const current = queue.shift();
    if (sameTile(current.pos, to)) return current.path;
    if (current.path.length >= maxSteps) continue;
    for (const dir of STEPS) {
      const next = { x: current.pos.x + dir.x, z: current.pos.z + dir.z };
      const key = coordKey(next);
      if (visited.has(key) || !canStep(current.pos,next,occupied)) continue;
      visited.add(key);
      queue.push({ pos: next, path: [...current.path, next] });
    }
  }
  return null;
}

function panelSegments(owner, direction) {
  const d = direction;
  const center = { x: owner.x + d.x * 0.5, z: owner.z + d.z * 0.5 };
  if (d.x) {
    return [-1.5, 0].map((offset) => ({
      from: { x: center.x, z: owner.z + offset },
      to: { x: center.x, z: owner.z + offset + 1.5 },
    }));
  }
  return [-1.5, 0].map((offset) => ({
    from: { x: owner.x + offset, z: center.z },
    to: { x: owner.x + offset + 1.5, z: center.z },
  }));
}

function segmentsCross(a, b, c, d) {
  const orient = (p, q, r) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  const o1 = orient(a, b, c); const o2 = orient(a, b, d);
  const o3 = orient(c, d, a); const o4 = orient(c, d, b);
  return o1 * o2 <= 0 && o3 * o4 <= 0;
}

function rayBlockedByWard(source, target, wards) {
  for (const ward of wards) {
    if (!ward.active) continue;
    for (const panel of ward.panels) {
      if (segmentsCross(source, target, panel.from, panel.to)) return ward;
    }
  }
  return null;
}

// Roll only at deployment. All movement, reactions and damage remain deterministic.
const lines=[
  {name:'Centre', positions:{}},
  {name:'West', positions:{vask:[4,6],mook3:[2,5],mook4:[7,5],mook1:[1,10],mook2:[9,7]}},
  {name:'East', positions:{vask:[8,6],mook3:[5,6],mook4:[10,5],mook1:[2,8],mook2:[10,10]}},
];
const lanes=[6,3,8];
export const deploymentCount=lines.length*lanes.length*2;

export function createCombat(deployment=Math.floor(Math.random()*deploymentCount), encounter='vask', prep='control', mastery='') {
  const inquiry=encounter==='inquiry';
  const deadline=5;
  const control=prep==='control';
  const wardStrength=control?4:3;
  const line=lines[deployment%lines.length];
  const lane=lanes[Math.floor(deployment/lines.length)%lanes.length];
  const reserve=deployment>=lines.length*lanes.length;
  const formation=inquiry ? ['Twin courts','West breach','East breach'][deployment%3] :
    line.name+' · '+(lane===6?'Middle':lane===3?'Left':'Right')+' sweep · '+(reserve?'Reserve':'Crossfire');
  const newSeals=()=>inquiry ? [{x:3,z:deployment%3===1?6:9,progress:0},{x:8,z:deployment%3===2?6:9,progress:0}] : [];
  let seals=newSeals();
  function deploy(){
    if(inquiry){
      const positions={silas:[4,14],nilia:[7,14],mook1:[3,seals[0].z-2],mook2:[8,seals[1].z-2],mook3:[4,5],mook4:[7,5]};
      return START_UNITS.filter(u=>positions[u.id]).map(u=>{
        const [x,z]=positions[u.id];
        const fighter={...u,x,z};
        if(u.aim)fighter.aim=copyPos(seals[u.id==='mook1'?0:1]);
        return fighter;
      });
    }
    return START_UNITS.map(unit=>{
      const fighter={...unit};
      const pos=line.positions[unit.id];
      if(pos)[fighter.x,fighter.z]=pos;
      if(unit.mindSeized)fighter.x=lane;
      if(reserve && unit.id===(lane<6?'mook1':'mook2')){
        delete fighter.aim;
        fighter.reserve=true;
      }
      return fighter;
    });
  }
  let units=deploy();
  let round = 1;
  let phase = 'party';
  let outcome = null;
  let wards = [];
  let spentGround=[];
  const drawsAmbient=id=>['counterspell','gravity-tilt','reciprocal-pull','trip'].includes(id);
  const drained=p=>spentGround.some(origin=>distance(origin,p)<=1);
  const newLights = () => [{x:5,z:7},{x:8,z:9},{x:3,z:10},{x:6,z:13}];
  let lights = newLights();
  const inShadow = p => Boolean(shadowKeys.has(coordKey(p)) || lights.some(l => l.broken && distance(l,p)<=1));
  const interrupted = u => u.stunned || u.offBalance || u.blinded || u.suppressed;
  const protecting = (u,p) => u.keeper && living(u) && !interrupted(u) && !u.recovering && distance(u,p)<=3;
  const guards = u => u.side === 'enemy' && !u.keeper && !u.unkillable && !u.mindSeized ? units.filter(k => protecting(k,u)) : [];
  const volley = p => [copyPos(p), ...DIRECTIONS.map(d=>({x:p.x+d.x,z:p.z+d.z})).filter(getTile)];
  function disrupt(events,u) {
    if (u.keeper && !u.recovering) {
      u.recovering = 2;
      events.push({kind:'break',at:copyPos(u),actorId:u.id,text:u.name + ' loses concentration. Protection down through next round.'});
    }
    if (u.windup || u.riposte) {
      u.windup = null;
      u.riposte = false;
      events.push({kind:'break',at:copyPos(u),actorId:u.id,text:u.name+' interrupted.'});
    }
    if (u.aim) {
      delete u.aim;
      u.castBroken=true;
      events.push({kind:'break',at:copyPos(u),actorId:u.id,text:u.name + ' interrupted. Mark cleared.'});
    }
  }
  const briefing=inquiry?'Hold both seals twice by round 5. Stay within one tile and disrupt nearby sorcerers. Both heroes must survive.':'Defeat Vask. Keep Lirien and Sylvara alive. Lirien interrupts a main at 2–7 tiles. Watch Mercurial’s lunge.';
  let message = briefing;
  const occupies=(s,side)=>units.some(u=>u.side===side&&living(u)&&distance(s,u)<=1&&!interrupted(u));

  const findUnit = (id) => units.find((unit) => unit.id === id);
  const occupancy = (exceptId) => new Set(units.filter((unit) => living(unit) && unit.id !== exceptId).map(coordKey));
  const counterUser = u => u.id.startsWith('mook') || u.id==='silas' || u.id==='nilia';
  const ready = u => living(u) && !u.reacted && !interrupted(u) && !u.recovering;
  const publicUnit = (unit) => ({
    id: unit.id, name: unit.name, side: unit.side, x: unit.x, z: unit.z,
    hp: unit.hp, maxHp: unit.maxHp, move: unit.move, main: unit.main, quick: unit.quick,
    reserve:!!unit.reserve, counter:counterUser(unit) ? ready(unit)?'ready':'spent' : null,
    reserveReaction:!!unit.reserveReaction, clouded:!!unit.clouded, hammerReady:!!unit.mindSeized && ready(unit), reactionReady:ready(unit) && !unit.retreat,
    canParry:!!unit.unkillable&&!unit.reacted&&!unit.retreat&&!interrupted(unit)&&!unit.exposed, discharged:!!unit.discharged, keeper: !!unit.keeper, channeling: !!protecting(unit,unit), protection: guards(unit).map(k=>k.id),
    exposed: !!unit.exposed, facing:unit.exposed?copyPos(unit.facing):null, opening: unit.exposed || '', ambush: !!unit.ambush, charging: !!unit.windup, riposte: !!unit.riposte && ready(unit),
    shadow: inShadow(unit), aiming: !!unit.aim,
    alive: living(unit), ...(unit.mindSeized ? { mindSeized: true } : {}),
    ...(unit.suppressed ? { suppressed: true } : {}), ...(unit.stunned ? { stunned: true } : {}), ...(unit.blinded ? { blinded: true } : {}),
    ...(unit.offBalance ? { offBalance: true } : {}), ...(unit.escaped ? { escaped: true } : {}),
  });
  const snapshot = () => ({
    encounter, prep, mastery, deadline, depleted:layout.tiles.filter(t=>!t.blocked&&drained(t)).map(copyPos),
    seals:seals.map(s=>({...s,contested:s.progress<2&&occupies(s,'enemy')})),
    round, phase, outcome, deployment, formation, lights: lights.map(l=>({...l})), shadows: layout.tiles.filter(inShadow).map(copyPos),
    sweeps: units.filter(u=>living(u) && u.windup).map(u=>({id:u.id,tiles:footprint(u,u.windup,u.id==='lirien'?5:4,u.id==='lirien'?2:1)})),
    volleys: units.filter(u=>living(u) && u.aim).map(u=>({id:u.id,tiles:volley(u.aim)})),
    units: units.map(publicUnit),
    wards: wards.filter((ward) => ward.active).map((ward) => ({ ...ward, direction: { ...ward.direction }, panels: ward.panels.map((panel) => ({ from: { ...panel.from }, to: { ...panel.to } })) })),
    message,
  });

  const available = (actor, action) => {
    if (!living(actor) || actor.side !== 'party' || phase !== 'party' || outcome) return false;
    if (action.id==='exchange' && actor.discharged) return false;
    if(drawsAmbient(action.id)&&drained(actor))return false;
    if (action.slot === 'move') return actor.move > 0;
    return actor[action.slot];
  };

  function getAction(actor,id) {
    const base=ACTIONS[actor.id]?.find(a=>a.id===id);
    if(!base)return;
    if(mastery==='precision'&&id==='gravity-tilt')return {...base,modes:[{id:'wide',name:'3 wide'},{id:'fine',name:'1 wide'}],description:'Trained · Tilt a strip 1 or 3 wide, 4 deep. Everyone slides 2 and takes 1.'};
    if(mastery==='braking'&&id==='warden-step')return {...base,slot:actor.quick?'quick':'main',description:'Trained · Dash up to 5. Drive a foe or tackle an ally clear. Brake to avoid impact recoil.'};
    if(control&&id==='reciprocal-pull')return {...base,modes:[...base.modes,{id:'short',name:'Stop at 2'}],description:'Range 10 · Pull to contact, stop at 2 or fly to the foe. Deal 1 and leave Open.'};
    if(control&&id==='angled-ward')return {...base,description:base.description.replace('three','four')};
    if(!control&&actor.quick&&['prepared-dart','counterspell'].includes(id))return {...base,slot:'quick',description:'Prepared · quick. '+base.description};
    if(base.slot==='quick'&&!actor.quick&&actor.main)return {...base,slot:'main',description:'Use main instead. '+base.description};
    return base;
  }
  const targetUnit = (target) => target && units.find((unit) => living(unit) && unit.x === target.x && unit.z === target.z);

  function footprint(actor,d,length,width) {
    const cells = [];
    for(let i=1;i<=length;i++) {
      const row={x:actor.x+d.x*i,z:actor.z+d.z*i};
      if (!getTile(row) && !layout.tiles.some(t=>sameTile(t,row))) break;
      for(let j=-width;j<=width;j++) {
        const p={x:row.x-d.z*j,z:row.z+d.x*j};
        if(getTile(p))cells.push(p);
      }
    }
    return cells;
  }

  function preview(actorId, actionId, target = {}) {
    const actor = findUnit(actorId);
    const action = actor && getAction(actor, actionId);
    const result = { ok: false, message: 'That action is unavailable.', actionId, actorId, target: target ? { ...target } : {}, tiles: [], reactions: [], effects: [] };
    if (!action || !available(actor, action)) return result;
    result.message = 'Ready.';
    const pos = { x: target.x, z: target.z };
    const addTile = (at, kind) => { if (START_TILE_KEYS.has(coordKey(at))) result.tiles.push({ x: at.x, z: at.z, kind }); };
    const hostile = (unit) => unit && unit.side !== actor.side;
    const requireTarget = (range, condition = hostile) => {
      const unit = targetUnit(pos);
      if (!unit || !condition(unit) || distance(actor, unit) > range) return null;
      return unit;
    };

    if (actionId === 'move' || actionId === 'shadowstep') {
      if (!getTile(pos) || unitAt(units, pos, actorId)) { result.message = 'That tile is occupied or outside the terrace.'; return result; }
      if (actionId === 'shadowstep') {
        if (sameTile(actor, pos) || !inShadow(actor) || !inShadow(pos)) { result.message = 'Shadowstep needs a shadow at both ends. Choose another marked shadow.'; return result; }
        addTile(actor, 'path'); addTile(pos, 'target');
        result.path = [copyPos(actor), copyPos(pos)];
      } else {
        const path = shortestPath(actor, pos, occupancy(actorId), actor.move);
        if (!path || !path.length) { result.message = 'No clear route within movement range.'; return result; }
        result.path = [copyPos(actor), ...path.map(copyPos)];
        for (const tile of path) addTile(tile, 'path');
        addTile(pos, 'target');
        previewReactions(actor, path, result);
      }
      result.ok = true;
      result.cost = actionId === 'shadowstep' ? actor.move : result.path.length - 1;
      const reach={silas:5,nilia:3,sylvara:7,lirien:7}[actorId];
      const angles=units.filter(u=>actor.main && living(u) && flanks(pos,u) && distance(pos,u)<=reach &&
        (distance(pos,u)<=3 || !inShadow(u))).map(u=>u.name);
      result.flank=angles.length>0;
      result.message = (actor.move - result.cost) + (actor.move-result.cost===1?' step':' steps') + ' left after moving. ' + (reactionText(result) || 'Safe route.')+(angles.length?' Flank +3 · '+angles.join(', '):'');
      return result;
    }

    if (actionId === 'angled-ward') {
      const direction = cardinal(target.direction);
      if (!direction || !getTile(pos) || distance(actor,pos)>8) { result.message='Pick a tile within 8 and choose an edge.'; return result; }
      result.panels=panelSegments(pos,direction);
      result.direction=direction;
      result.ok=true;
      const crossings = units.filter(u=>living(u)&&u.side==='enemy'&&(
        (u.aim && rayBlockedByWard(u,u.aim,[{active:true,panels:result.panels}])) ||
        (u.windup && footprint(u,u.windup,u.mindSeized?5:4,u.mindSeized?2:1).some(t=>unitAt(units,t)?.side==='party'&&rayBlockedByWard(u,t,[{active:true,panels:result.panels}])))));
      result.message=crossings.length?'Covers incoming attacks from '+crossings.map(u=>u.name).join(', ')+'.':wardStrength+' blocks. No marked attacks cross this edge yet.';
      return result;
    }
    if (actionId==='exchange') {
      const other=targetUnit(pos);
      if (!other || other===actor) { result.message='Choose another fighter.'; return result; }
      addTile(pos,'target'); addTile(actor,'path');
      result.ok=true; result.message='Exchange places with '+other.name+'. Uses the stored charge.';
      return result;
    }
    if (actionId==='trip') {
      if (!getTile(pos)||distance(actor,pos)>7) {result.message='Choose a tile within 7.';return result;}
      result.affected=layout.tiles.filter(t=>!t.blocked&&distance(t,pos)<=1);
      const foes=units.filter(u=>living(u)&&hostile(u)&&distance(u,pos)<=1);
      if (!foes.length) {result.message='Aim the field at one or more enemies.';return result;}
      for(const tile of result.affected)addTile(tile,'target');
      result.ok=true;result.message='Trip '+foes.map(f=>f.name).join(', ')+'.';
      return result;
    }
    if (actionId==='warden-step') {
      const dx=pos.x-actor.x,dz=pos.z-actor.z,n=distance(actor,pos);
      if(!n||n>5||(dx&&dz&&Math.abs(dx)!==Math.abs(dz))||!getTile(pos)) {result.message='Choose a straight or diagonal lane up to 5 tiles.';return result;}
      const d={x:Math.sign(dx),z:Math.sign(dz)};
      const path=[copyPos(actor)],occupied=occupancy(actor.id);
      occupied.delete(coordKey(pos));
      for(let i=1;i<=n;i++){
        const next={x:actor.x+i*d.x,z:actor.z+i*d.z};
        if(!canStep(path.at(-1),next,occupied)) {result.message='The dash needs a clear lane.';return result;}
        path.push(next);addTile(next,'path');
      }
      result.impact=targetUnit(pos)?.id;
      result.direction=d;
      result.path=path;
      if(result.impact)path.pop();
      previewReactions(actor,path.slice(1),result);
      result.ok=true;
      result.message=(result.impact?'Drive '+findUnit(result.impact).name+' two tiles.':'Dash without spending movement.')+' '+reactionText(result);
      return result;
    }

    if (['snare','counterspell','hammer-cast','thrust'].includes(actionId)) {
      const range = {snare:6,counterspell:5,'hammer-cast':7,thrust:1}[actionId];
      const foe = requireTarget(range);
      if (foe && actionId==='hammer-cast' && inShadow(foe) && distance(actor,foe)>3) { result.message='Hidden in shadow. Get within 3 tiles.'; return result; }
      if (!foe) { result.message = 'Choose a foe within ' + range + ' tiles.'; return result; }
      if (actionId === 'counterspell' && !caster(foe)) { result.message = 'Choose Vask or a sorcerer.'; return result; }
      if (actionId === 'snare') {
        let p=foe;
        for(let i=0;i<2 && distance(actor,p)>1;i++){
          const next={x:p.x+Math.sign(actor.x-p.x),z:p.z+Math.sign(actor.z-p.z)};
          if(!getTile(next)||unitAt(units,next)) break;
          p=next;
          result.landing=p;
        }
        if (result.landing) { if (!rayBlockedByWard(foe,result.landing,wards)) addTile(result.landing,'path'); }
        else result.message = 'No space to pull. Still stops reactions this round.';
      }
      addTile(pos,'target'); result.ok = true; return result;
    }
    if (actionId === 'longsword' || actionId === 'dagger') {
      if (!requireTarget(1)) { result.message = 'Choose an adjacent enemy.'; return result; }
      addTile(pos, 'target'); result.ok = true; return result;
    }
    if (actionId === 'poleaxe-hook') {
      if (!requireTarget(3)) { result.message = 'Choose an enemy within three tiles.'; return result; }
      addTile(pos, 'target');
      result.ok = true; return result;
    }
    if (actionId === 'prepared-dart' || actionId === 'blindness' || actionId === 'rope-dart') {
      const range = actionId === 'prepared-dart' ? 5 : actionId === 'blindness' ? 5 : 7;
      if (targetUnit(pos) && inShadow(pos) && distance(actor,pos)>3) { result.message = 'Hidden in shadow. Get within 3 tiles.'; return result; }
      if (!requireTarget(range)) { result.message = `Choose an enemy within ${range} tiles.`; return result; }
      addTile(pos, 'target'); result.ok = true; return result;
    }
    if (actionId === 'reciprocal-pull') {
      const enemy = requireTarget(10);
      if (!enemy) { result.message = 'Choose an enemy within ten tiles.'; return result; }
      addTile(pos, 'target');
      if (target.direction === 'self') {
        const candidates = STEPS.map((dir) => ({ x: enemy.x - dir.x, z: enemy.z - dir.z })).filter((tile) => getTile(tile) && !unitAt(units, tile, actorId));
        result.landing = candidates.sort((a, b) => distance(actor, a) - distance(actor, b) || a.z - b.z || a.x - b.x)[0];
        if (!result.landing) { result.message = 'There is no footing beside that foe.'; return result; }
        addTile(result.landing, 'path');
        const path = shortestPath(actor, result.landing, occupancy(actorId), 12);
        if (!path?.length) { result.message = 'Already adjacent or no clear route.'; return result; }
        result.path = [copyPos(actor), ...path.map(copyPos)];
        previewReactions(actor, path || [], result);
      } else {
        const dir = { x:Math.sign(actor.x-enemy.x),z:Math.sign(actor.z-enemy.z) };
        if(target.direction==='short'&&(!control||distance(actor,enemy)<=2)){result.message='Controlled pull needs a more distant foe.';return result;}
        const offset=target.direction==='short'?2:1;
        const landing = { x: actor.x - dir.x*offset, z: actor.z - dir.z*offset };
        if (sameTile(landing,enemy)) { result.message = 'That foe is already beside Silas.'; return result; }
        if (!getTile(landing) || unitAt(units, landing, enemy.id)) { result.message = 'There is no clear landing beside Silas.'; return result; }
        result.landing = landing; addTile(landing, 'path');
      }
      result.ok = true;
      if (result.reactions.length) result.message = reactionText(result);
      return result;
    }
    if (actionId === 'gravity-tilt' || actionId === 'hammer-sweep') {
      const direction = cardinal(target.direction);
      if (!direction) { result.message = 'Choose a cardinal direction.'; return result; }
      const tilt=actionId==='gravity-tilt';
      const narrow=mastery==='precision'&&target.mode==='fine';
      const affected=footprint(actor,direction,tilt?4:5,tilt?(narrow?0:1):2);
      for(const tile of affected)addTile(tile,tilt?'danger':'target');
      if(!affected.some(tile=>unitAt(units,tile)||lights.some(l=>!l.broken&&sameTile(l,tile)))) {
        result.message='Empty area. Aim at a fighter or a golden light.';
        return result;
      }
      result.direction = direction;
      result.affected = affected;
      result.ok = true;
      return result;
    }
    result.message = 'Unknown action.';
    return result;
  }

  function reactionText(result) {
    return result.reactions.map(r => findUnit(r.actorId).name + ' on exit ' + (r.warded ? 'blocked' : '−' + r.damage + ' HP')).join(' · ');
  }

  function previewReactions(actor, route, result) {
    const remaining = wards.filter(w => w.active).map(w => ({...w}));
    let hp = actor.hp;
    let previous = copyPos(actor);
    for (const tile of route) {
      for (const enemy of units) {
        const range = 1;
        if (!living(enemy) || enemy.side === actor.side || enemy.keeper || enemy.aim || enemy.retreat || !ready(enemy) || result.reactions.some(r => r.actorId === enemy.id) || distance(enemy, previous) !== 1 || distance(enemy, tile) <= 1) continue;
        const ward = rayBlockedByWard(enemy, tile, remaining);
        if (ward) ward.active = --ward.hp > 0;
        const reaction = { range, damage: 1, actorId: enemy.id, targetId: actor.id, at: copyPos(tile), warded: Boolean(ward), ...(ward ? { wardId: ward.id } : {}) };
        result.reactions.push(reaction);
        result.tiles.push({ x: tile.x, z: tile.z, kind: ward ? 'path' : 'danger' });
        if (!ward && (hp -= reaction.damage) <= 0) return;
      }
      previous = tile;
    }
  }

  function evaluateOutcome(events) {
    if(inquiry)return;
    const vask = findUnit('vask');
    if (outcome || (vask && vask.hp > 0)) return;
    const fallen = ['lirien', 'sylvara'].find((id) => !living(findUnit(id)));
    outcome = fallen ? 'defeat' : 'victory';
    const mercurial = findUnit('mercurial');
    mercurial.escaped = true;
    mercurial.side = 'enemy';
    message = fallen ? `${findUnit(fallen).name} fell before Vask was defeated.` : 'Vask defeated. Mercurial escapes into the city.';
    events.push({ kind: 'status', actorId: 'mercurial', text: 'Mercurial escaped' });
    events.push({ kind: 'outcome', outcome });
  }

  function evaluateCriticalLoss(events) {
    if (outcome) return;
    const fallen = (inquiry?['silas','nilia']:['lirien','sylvara']).find((id) => !living(findUnit(id)));
    if (!fallen) return;
    outcome = 'defeat';
    message = `${findUnit(fallen).name} fell. The encounter is lost.`;
    events.push({ kind: 'outcome', outcome });
  }

  // The target turns toward the disruption. A hit from the other half-plane cashes in the opening.
  function expose(events,u,source,origin) {
    if (!living(u) || u.side!=='enemy' || u.retreat) return;
    u.facing={x:origin.x-u.x,z:origin.z-u.z};
    if (!u.exposed) events.push({kind:'opening',actorId:u.id,text:u.name+' OPEN · flank or rear +3 ('+source+').'});
    u.exposed = source;
  }

  function damage(events, actorId, target, amount, actionId, hitAt = null) {
    if (!living(target)) return;
    const from = actorId ? copyPos(findUnit(actorId)) : copyPos(target);
    const ranged = ['prepared-dart','rope-dart','hammer-cast'].includes(actionId);
    const actor = findUnit(actorId);
    const direct = actor.side==='party' && target.side==='enemy' &&
      (ranged || ['longsword','thrust','dagger','hammer-sweep','poleaxe-hook','gravity-tilt'].includes(actionId));
    const bonuses=[];
    if (direct && actor.ambush) {
      amount+=3; actor.ambush=false;
      bonuses.push('Ambush +3');
    }
    const flank = direct && flanks(actor,target) && !events.some(e=>e.kind==='opening' && e.actorId===target.id);
    if (flank) {
      amount+=3;
      bonuses.push('Flank +3 ('+target.exposed+')');
      target.exposed=null;
    }
    if (direct && target.riposte && ready(target) && ['thrust','dagger','longsword','poleaxe-hook'].includes(actionId) && !bonuses.length && distance(actor,target)===1) {
      target.reacted=true; target.riposte=false;
      events.push({kind:'shield',at:copyPos(target),actorId:target.id,amount,text:'Mercurial parries and counters for 2.'});
      damage(events,target.id,actor,2,'riposte');
      return;
    }
    // A ready fencer can catch one passing projectile, paying its full cost in guard.
    const fencer = findUnit('mercurial');
    if(ranged && target!==fencer && fencer?.side===target.side && !target.mindSeized &&
       living(fencer) && !fencer.retreat && !fencer.reacted && !interrupted(fencer) &&
       !fencer.exposed && distance(fencer,target)<=2 && (fencer.z<2)===(target.z<2) &&
       !bonuses.includes('Ambush +3')) {
      fencer.reacted=true;
      events.push({kind:'status',actorId:fencer.id,text:'Mercurial intercepts the shot for '+target.name+'.'});
      damage(events,actorId,fencer,amount,'intercept');
      return;
    }
    const reduction = ranged && !flank ? Math.min(amount,guards(target).length) : 0;
    if (reduction) {
      amount = Math.max(0,amount-reduction);
      events.push({kind:'shield',actorId:target.id,at:copyPos(target),amount:reduction,text:target.name + ' · protection absorbs ' + reduction + '.'});
    }
    // A keeper can commit its sustained protection to one impact, giving up its counter.
    const keeper=actor.side==='party' && !flank && !ranged && guards(target).find(ready);
    if(keeper && amount>0) {
      keeper.reacted=true;
      const absorbed=Math.min(3,amount);
      amount-=absorbed;
      events.push({kind:'shield',actorId:keeper.id,at:copyPos(target),amount:absorbed,text:keeper.name+' shields '+target.name+' for '+absorbed+'. Reaction spent.'});
    }
    const actual = Math.min(amount, target.hp - (target.unkillable ? 4 : 0));
    if (actual > 0) {
      target.hp -= actual;
      if (!living(target) || actual >= 3) disrupt(events,target);
      const impact = hitAt ? copyPos(hitAt) : copyPos(target);
      events.push({ kind: 'damage', actorId, targetId: target.id, amount: actual, bonuses, from, to: impact, ...(actionId === 'reaction' ? { at: impact } : {}), actionId });
      if (target.hp <= 0) events.push({ kind: 'defeat', actorId, targetId: target.id });
    }
    if (target.unkillable && target.hp <= 4 && !target.retreat) {
      target.retreat = true; target.exposed=null; target.riposte=false; target.windup=null;
      events.push({ kind: 'status', actorId, targetId: target.id, text: 'Mercurial’s guard breaks. She must disengage.' });
    }
  }

  function condition(events, actorId, target, name, duration = 1) {
    const newly=!target[name];
    target[name] = true;
    if (target.side==='enemy') {
      disrupt(events,target);
      if (name==='offBalance' || name==='stunned') expose(events,target,name==='stunned'?'Stun':'Stagger',findUnit(actorId));
    }
    events.push({ kind: 'condition', actorId, targetId: target.id, condition: name, duration, newly });
  }

  function moveUnit(events, actorId, unit, to, actionId, forced = false, path = null) {
    const from = copyPos(unit);
    unit.x = to.x; unit.z = to.z;
    if (forced && !sameTile(from,to)) {
      disrupt(events,unit);
      expose(events,unit,'Displacement',findUnit(actorId));
      shatter(events,to);
    }
    events.push({ kind: 'move', actorId, targetId: forced ? unit.id : undefined, from, to: copyPos(to), ...(path ? { path: path.map(copyPos) } : {}), ...(forced ? { forced: true } : {}), ...(actionId ? { actionId } : {}) });
  }

  function reactions(events, actor, check, actionId) {
    for (const hit of check.reactions) {
      findUnit(hit.actorId).reacted = true;
      if (hit.warded) {
        const ward = wards.find(w => w.id === hit.wardId);
        ward.active = --ward.hp > 0;
        expose(events,findUnit(hit.actorId),'Ward rebound',ward);
        events.push({ kind: 'ward-intercept', actorId: hit.actorId, targetId: actor.id, wardId: hit.wardId, remaining: ward.hp, at: hit.at, actionId });
      } else {
        damage(events, hit.actorId, actor, hit.damage, 'reaction', hit.at);
        if (living(actor)) condition(events, hit.actorId, actor, 'offBalance', 1);
      }
    }
  }

  // A sustained link takes the strain, even if its owner already countered.
  // Each lost tile breaks one link. A staggered body has already lost its footing.
  function brace(events,unit,force) {
    if(unit.offBalance||unit.stunned)return 0;
    const links=guards(unit).slice(0,force);
    for(const keeper of links){
      events.push({kind:'shield',actionId:'brace',actorId:keeper.id,targetId:unit.id,at:copyPos(unit),amount:0,
        text:keeper.name+' anchors '+unit.name+' for one tile. Link breaks.'});
      disrupt(events,keeper);
    }
    return links.length;
  }

  function pull(events,actor,foe,to,actionId) {
    if (sameTile(foe,to)) return;
    const span=distance(foe,to);
    const resisted=brace(events,foe,span);
    if(resisted===span)return;
    if(resisted){
      const ratio=(span-resisted)/span;
      to={x:Math.round(foe.x+(to.x-foe.x)*ratio),z:Math.round(foe.z+(to.z-foe.z)*ratio)};
      if(!getTile(to)||unitAt(units,to))return;
    }
    const wall = rayBlockedByWard(foe,to,wards);
    if (!wall) {
      moveUnit(events,actor.id,foe,to,actionId,true);
      return;
    }
    wall.active = --wall.hp > 0;
    events.push({kind:'impact',at:copyPos(foe),actorId:actor.id,text:foe.name+' hits a ward.'});
    damage(events,actor.id,foe,foe.offBalance?3:2,'collision');
    if (living(foe)) condition(events,actor.id,foe,'offBalance');
  }

  function shatter(events,p) {
    const lamp = lights.find(l=>!l.broken && sameTile(l,p));
    if (!lamp) return;
    lamp.broken = true;
    events.push({kind:'break',at:copyPos(p),text:'Light shattered. Nearby tiles fall into shadow.'});
  }

  function shove(events,actor,unit,d,actionId,force=1) {
    if (!living(unit)) return;
    // A planted, armoured defender resists the first step. Stagger removes that advantage.
    let steps = force - brace(events,unit,force) + (unit.offBalance ? 1 : unit.id==='nilia' ? -1 : 0);
    while (steps-- > 0 && living(unit)) {
      const to = {x:unit.x+d.x,z:unit.z+d.z};
      const wall = rayBlockedByWard(unit,to,wards);
      const other = unitAt(units,to);
      if (wall || !getTile(to) || other) {
        const impact = unit.offBalance ? 3 : 2;
        if (wall) wall.active = --wall.hp > 0;
        events.push({kind:'impact',at:copyPos(unit),actorId:actor.id,text:unit.name+' hits '+(wall?'a ward':other?.name || (layout.tiles.some(t=>t.blocked&&sameTile(t,to))?'a planter':'the railing'))+'.'});
        damage(events,actor.id,unit,impact,'collision');
        if (other && !wall) {
          damage(events,actor.id,other,impact,'collision');
          if (living(other)) {
            condition(events,actor.id,other,'offBalance');
            if (steps>0) shove(events,actor,other,d,'collision',0);
          }
        }
        break;
      }
      moveUnit(events,actor.id,unit,to,actionId,true);
    }
    if (living(unit) && !(actionId==='warden-step' && actor.side===unit.side)) condition(events,actor.id,unit,'offBalance');
  }

  // Contest the working at its focus, before any physical result exists.
  function counter(events,actor,focus,name,threats) {
    const defenders=units.filter(u=>u.side!==actor.side && counterUser(u) && ready(u) && distance(u,focus)<=4 &&
      (u.side==='party' || threats.includes(u) || (u.reserve && distance(u,focus)<=3) || threats.some(t=>t.id==='vask' || (t.mindSeized && !u.keeper && distance(u,t)<=2))));
    const defender=defenders.sort((a,b)=>distance(a,focus)-distance(b,focus))[0];
    if(!defender)return false;
    defender.reacted=true;
    const text=defender.name+(name==='Counterspell'?' protects Vask from suppression.':' counters '+name+'.');
    events.push({kind:'shield',actionId:defender.side==='party'?'defend':'counter',actorId:defender.id,at:copyPos(focus),amount:0,text});
    return true;
  }

  function contest(events,actor,action,target,check) {
    // The target of suppression cannot answer it, but a nearby ally can.
    if(action.id==='counterspell'){
      const victim=targetUnit(target);
      return victim.id==='vask' && counter(events,actor,victim,action.name,[victim]);
    }
    if(!['reciprocal-pull','exchange','gravity-tilt','trip','blindness','prepared-dart'].includes(action.id))return false;
    const threats=(check.affected?.length?check.affected:[target]).map(targetUnit).filter(t=>t?.side==='enemy');
    if(!threats.length)return false;
    const focus=threats.find(t=>t.id==='vask')||threats.find(t=>counterUser(t)&&ready(t))||threats[0];
    return counter(events,actor,focus,action.name,threats);
  }

  // A committed action leaves time for a cast of the hammer. Inside the arc
  // or behind a panel, the attacker can finish the action.
  function hammerInterrupt(events,actor) {
    if(inquiry)return false;
    const lirien=findUnit('lirien');
    const gap=distance(lirien,actor);
    if(!lirien.mindSeized || !ready(lirien) || gap<2 || gap>7 || (actor.z<2 && lirien.z>=4))return false;
    lirien.reacted=true;
    if(blockedByWall(events,lirien,actor))return false;
    message='Lirien interrupts '+actor.name+' · main lost.';
    events.push({kind:'status',actorId:lirien.id,targetId:actor.id,actionId:'hammer-stop',text:message});
    damage(events,lirien.id,actor,3,'hammer-cast');
    if(living(actor)){
      let to=copyPos(actor);
      for(let i=0;i<2 && distance(to,lirien)>1;i++){
        const next={x:to.x+Math.sign(lirien.x-to.x),z:to.z+Math.sign(lirien.z-to.z)};
        if(!getTile(next)||unitAt(units,next))break;
        to=next;
      }
      pull(events,lirien,actor,to,'snare');
      condition(events,lirien.id,actor,'offBalance');
    }
    return true;
  }

  function perform(actorId, actionId, target = {}) {
    const check = preview(actorId, actionId, target);
    const events = [];
    if (!check.ok) return { events, snapshot: snapshot(), preview: check };
    const actor = findUnit(actorId);
    const action = getAction(actor, actionId);
    if (action.slot === 'move') {
      actor.move -= check.cost;
      if (actionId === 'move') {
        reactions(events, actor, check, actionId);
        if (living(actor)) moveUnit(events, actorId, actor, target, actionId, false, check.path);
      } else moveUnit(events, actorId, actor, target, actionId, false, check.path);
      actor.ambush = actionId==='shadowstep';
      message = actor.ambush ? 'Ambush ready · +3 damage this phase. Snare preserves it.' : actor.name+' moves.';
    } else if (action.slot === 'main' || action.slot === 'quick') {
      actor[action.slot] = false;
      const interruptedMain=action.slot==='main' && hammerInterrupt(events,actor);
      if(!interruptedMain&&drawsAmbient(actionId))spentGround.push(copyPos(actor));
      if (interruptedMain || contest(events,actor,action,target,check)) {
        if(!interruptedMain){
          if(actionId==='exchange')actor.discharged=true;
          message=events.at(-1).text+' Action spent.';
        }
      } else if (actionId === 'angled-ward') {
        const panels = check.panels;
        wards = wards.filter((ward) => ward.ownerId !== actorId);
        wards.push({ id: 'nilia-ward', ownerId: actorId, x: target.x, z: target.z, direction: check.direction, panels, hp: wardStrength, active: true });
        events.push({ kind: 'ward', actorId, wardId: 'nilia-ward', at: copyPos(target), direction: check.direction, panels });
        message = 'Ward raised. '+check.message;
      } else if (actionId==='exchange') {
        const other=targetUnit(target), from=copyPos(actor), to=copyPos(other);
        actor.discharged=true;
        Object.assign(actor,to); Object.assign(other,from);
        events.push({kind:'exchange',actorId,targetId:other.id,from,to});
        if(other.side==='enemy'){
          disrupt(events,other);expose(events,other,'Exchange',actor);
        }
        message='Nilia exchanges places with '+other.name+'. Capacitor spent.';
      } else if (actionId==='trip') {
        events.push({kind:'trip',actorId,tiles:check.affected});
        for(const t of check.affected){
          const victim=targetUnit(t);
          if(victim && victim.side==='enemy')condition(events,actorId,victim,'offBalance');
        }
        message=check.message;
      } else if (actionId==='warden-step') {
        reactions(events,actor,check,actionId);
        if(living(actor)&&check.path.length>1)moveUnit(events,actorId,actor,check.path.at(-1),actionId,false,check.path);
        const victim=findUnit(check.impact);
        if(living(actor)&&victim){
          const start=events.length;
          if(victim.side==='enemy')damage(events,actorId,victim,2,actionId);
          if(living(victim))shove(events,actor,victim,check.direction,actionId,2);
          if(events.slice(start).some(e=>e.kind==='impact')){
            if(mastery==='braking')events.push({kind:'status',actorId,text:'Nilia brakes before impact · recoil avoided.'});
            else damage(events,actorId,actor,2,'collision');
          }
          if(!unitAt(units,target)&&living(actor))moveUnit(events,actorId,actor,target,actionId);
        }
        message='Nilia uses Warden’s Step.';
        evaluateOutcome(events);
      } else if (['snare','counterspell','hammer-cast','thrust'].includes(actionId)) {
        const foe = targetUnit(target);
        if (actionId === 'snare') {
          foe.reacted = true;
          if(foe.windup || foe.riposte)disrupt(events,foe);
          if (check.landing) pull(events,actor,foe,check.landing,actionId);
          evaluateOutcome(events);
          message = foe.name + ' cannot react this round.';
          events.push({kind:'status',actorId,targetId:foe.id,text:message,actionId});
        } else if (actionId === 'counterspell') {
          foe.suppressed = true; disrupt(events,foe); expose(events,foe,'Counterspell',actor);
          message = foe.name + ' cannot cast or react this round.';
          events.push({kind:'status',actorId,targetId:foe.id,text:message,actionId});
        } else {
          damage(events,actorId,foe,3,actionId);
          if (living(foe) && actionId==='hammer-cast') condition(events,actorId,foe,'offBalance');
          message = actor.name + ' strikes ' + foe.name + '.';
          evaluateOutcome(events);
        }
      } else if (actionId === 'longsword' || actionId === 'dagger') {
        const foe = targetUnit(target);
        damage(events, actorId, foe, 3, actionId);
        if (actionId === 'longsword' && living(foe) && !events.some(e=>e.actionId==='riposte')) condition(events, actorId, foe, 'stunned', 1);
        evaluateOutcome(events); message = `${actor.name} strikes with ${action.name}.`;
      } else if (actionId === 'poleaxe-hook') {
        const foe = targetUnit(target); damage(events, actorId, foe, 1, actionId);
        if (living(foe) && !events.some(e=>e.actionId==='riposte')) {
          const dir = { x:Math.sign(foe.x-actor.x), z:Math.sign(foe.z-actor.z) };
          shove(events,actor,foe,dir,actionId);
        }
        evaluateOutcome(events); message = 'Nilia’s poleaxe hook redirects the foe.';
      } else if (actionId === 'prepared-dart' || actionId === 'rope-dart') {
        const foe = targetUnit(target); damage(events, actorId, foe, actionId === 'prepared-dart' ? 3 : 2, actionId);
        evaluateOutcome(events); message = `${actor.name} sends the ${action.name.toLowerCase()}.`;
      } else if (actionId === 'blindness') {
        const foe = targetUnit(target); foe.blinded = true; disrupt(events,foe); expose(events,foe,'Blindness',actor);
        events.push({ kind: 'status', actorId, targetId: foe.id, text: foe.name + ' blinded until next party phase', actionId }); message = foe.name + ' blinded. No attacks or reactions until the next party phase.';
      } else if (actionId === 'reciprocal-pull') {
        const foe = targetUnit(target);
        if (target.direction === 'self') {
          const route = check.path.slice(1);
          reactions(events, actor, check, actionId);
          if (living(actor)) {
            const from = copyPos(actor); moveUnit(events, actorId, actor, check.landing, actionId, false, [from, ...route]);
            damage(events, actorId, foe, 1, actionId);
            if (living(foe)) condition(events, actorId, foe, 'offBalance', 1);
            events.push({ kind: 'condition', actorId, targetId: actor.id, condition: 'airborne', duration: 1 });
          }
        } else {
          pull(events,actor,foe,check.landing,actionId);
          damage(events, actorId, foe, 1, actionId);
        }
        evaluateOutcome(events); message = 'The reciprocal pull shifts footing and momentum.';
      } else if (actionId === 'gravity-tilt' || actionId === 'hammer-sweep') {
        if (actionId==='gravity-tilt') events.push({kind:'tilt',actorId,tiles:check.affected,direction:check.direction});
        for (const tile of check.affected) shatter(events,tile);
        const affectedIds = [...new Set(check.affected.map((tile) => unitAt(units, tile)?.id).filter(Boolean))];
        if (actionId==='gravity-tilt') affectedIds.reverse();
        for (const affectedId of affectedIds) {
          const affected = findUnit(affectedId);
          if (!living(affected) || (actionId === 'hammer-sweep' && affected.side !== 'enemy')) continue;
          if (actionId === 'gravity-tilt') {
            damage(events, actorId, affected, 1, actionId);
            if (living(affected)) {
              shove(events,actor,affected,check.direction,actionId,2);
            }
          } else {
            damage(events, actorId, affected, 2, actionId);
            if (living(affected)) condition(events, actorId, affected, 'offBalance', 1);
          }
        }
        evaluateOutcome(events); message = actionId === 'gravity-tilt' ? 'Silas tilts gravity across the strip.' : 'Lirien sweeps the meteor hammer through its arc.';
      }
    }
    if(!outcome)check.responders=resolveOpenings(events,actor,target.reaction);
    evaluateOutcome(events);
    if (units.filter((unit) => unit.side === 'party' && living(unit)).length === 0 && !outcome) {
      outcome = 'defeat'; message = 'The party has fallen.'; events.push({ kind: 'outcome', outcome });
    }
    evaluateCriticalLoss(events);
    return { events, snapshot: snapshot(), preview: check };
  }

  function resolveOpenings(events,actor,choice='auto'){
    const canReach=(a,b)=>distance(a,b)===1&&canStep(a,b,new Set())&&!rayBlockedByWard(a,b,wards);
    return openings({events,units,actor,damage,condition,shove,distance,copyPos,interrupted,living,choice,canReach});
  }
  const caster = u => u.id === 'vask' || u.id.startsWith('mook');
  function blockedByWall(events,enemy,victim,point= victim) {
    const wall=rayBlockedByWard(enemy,point,wards);
    if (!wall) return false;
    wall.active=--wall.hp>0;
    expose(events,enemy,'Ward rebound',wall);
    events.push({kind:'ward-intercept',actorId:enemy.id,targetId:victim?.id||wall.ownerId,at:copyPos(point),wardId:wall.id,actionId:victim?'enemy-attack':'volley',remaining:wall.hp});
    return true;
  }

  function enemyTurn(events, enemy) {
    if (!living(enemy) || enemy.escaped) return;
    const say = text => events.push({kind:'status',actorId:enemy.id,text});
    const boss = enemy.id === 'vask', duel = enemy.id === 'mercurial';
    const staggered = enemy.stunned || enemy.offBalance;
    const blocked = staggered || enemy.blinded || enemy.suppressed;
    const targets = units.filter(u => living(u) && u.side === 'party');
    if (!targets.length) return;
    const priority = t => distance(enemy,t)+(t.z<4 && enemy.z>=4 ? 12 : 0);
    const nearest = targets.sort((a,b) => priority(a)-priority(b) || a.hp-b.hp)[0];
    // A sweep needs a target in the lane. Lirien can redirect an unused chain.
    if (enemy.windup && !blocked) {
      const d=enemy.windup;
      enemy.windup=null;
      const area=footprint(enemy,d,5,2);
      const caught=targets.filter(t=>area.some(p=>sameTile(p,t)));
      say('Meteor hammer sweep'+(caught.length?' · '+caught.map(t=>t.name).join(', '):' misses.'));
      for(const victim of caught) {
        if(blockedByWall(events,enemy,victim)) continue;
        damage(events,enemy.id,victim,3,'hammer-sweep');
        if(living(victim)) shove(events,enemy,victim,d,'hammer-sweep',2);
      }
      if(!caught.length && distance(enemy,nearest)<=7 && !blockedByWall(events,enemy,nearest)){
        say('Lirien redirects the chain.');
        damage(events,enemy.id,nearest,2,'hammer-cast');
        if(living(nearest) && distance(enemy,nearest)>1) {
          const to={x:nearest.x+Math.sign(enemy.x-nearest.x),z:nearest.z+Math.sign(enemy.z-nearest.z)};
          if(getTile(to)&&!unitAt(units,to))pull(events,enemy,nearest,to,'snare');
        }
      }
      if(round===1) {
        const rival=findUnit('silas');
        const mark=living(rival)?rival:nearest;
        enemy.windup=cardinal({x:mark.x-enemy.x,z:mark.z-enemy.z});
        say('Lirien winds up another sweep. Leave the striped tiles.');
      }
      return;
    }
    const focus = enemy.aim;
    const occupiedMark=focus && volley(focus).some(p=>unitAt(units,p));
    if (focus && !occupiedMark) {
      delete enemy.aim;
      say('Mark empty · switching to a weaker strike.');
    }
    if (occupiedMark) {
      delete enemy.aim;
      if (blocked) { say('Cast interrupted.'); return; }
      if (blockedByWall(events,enemy,null,focus)) return;
      if (targets.some(t=>volley(focus).some(p=>sameTile(p,t))) && counter(events,enemy,enemy,'Blast',[])) return;
      const area = volley(focus);
      events.push({kind:'blast',actorId:enemy.id,at:focus,tiles:area,text:enemy.name+' detonates the marked area.'});
      for (const tile of area) {
        shatter(events,tile);
        const hit = unitAt(units,tile);
        if (!hit) continue;
        damage(events,enemy.id,hit,sameTile(tile,focus)?4:2,'blast');
        if (living(hit)) condition(events,enemy.id,hit,'offBalance');
      }
      evaluateOutcome(events);
      return;
    }
    const support=enemy.id.startsWith('mook');
    const danger=support ? units.filter(u=>living(u)&&u.windup).flatMap(u=>footprint(u,u.windup,u.mindSeized?5:4,u.mindSeized?2:1)) : [];
    const priorityTarget=t=>priority(t)+(inShadow(t)&&distance(t,enemy)>3?3:0)
      -(t.offBalance||t.dazed?5:0)-(t.hp<=4?3:0)-(danger.some(p=>sameTile(t,p))?3:0);
    let target = duel ? findUnit('sylvara') : enemy.mindSeized && living(findUnit('silas')) ? findUnit('silas')
      : support ? targets.sort((a,b)=>priorityTarget(a)-priorityTarget(b))[0] : nearest;
    const reach = boss ? 7 : duel ? 4 : enemy.keeper ? 7 : enemy.mindSeized ? 7 : 6;
    const retreat = duel && enemy.retreat;
    const occupied = occupancy(enemy.id);
    // Compare legal firing positions. Use route distance to approach across the stairs.
    const options = [{pos:copyPos(enemy),path:[]}];
    const seen = new Set([coordKey(enemy)]);
    for (const option of options) {
      if (option.path.length >= (staggered ? 1 : enemy.move)) continue;
      for (const d of STEPS) {
        const pos = {x:option.pos.x+d.x,z:option.pos.z+d.z};
        const key = coordKey(pos);
        if (seen.has(key) || !canStep(option.pos,pos,occupied)) continue;
        seen.add(key);
        options.push({pos,path:[...option.path,pos]});
      }
    }
    // Prefer a target visible from a reachable firing tile, including a
    // shadowed opponent only if the caster can close to three tiles.
    const canAim=(p,t)=>distance(p,t)<=(inShadow(t)?3:reach) && (!enemy.keeper || t.z>=4);
    if(support)target=targets.find(t=>options.some(o=>canAim(o.pos,t))) || target;
    if((boss||support) && wards.some(w=>w.active)){
      target=targets.find(t=>options.some(o=>distance(o.pos,t)<=reach && (boss||canAim(o.pos,t)) &&
        !rayBlockedByWard(o.pos,t,wards))) || target;
    }
    const marks=units.filter(u=>u.aim).map(u=>u.aim);
    const flank = (enemy.id === 'mook1' ? -1 : 1) * (round % 2 ? 1 : -1);
    for (const option of options) {
      const p = option.pos, gap = distance(p,target);
      const safe = Math.min(...targets.map(u => distance(p,u)));
      const ideal = duel ? 2 : enemy.mindSeized || (support && inShadow(target) && distance(enemy,target)<=5) ? 3 : reach;
      const cover = units.filter(u => living(u) && u.side === 'enemy' && u.id !== enemy.id && distance(u,p)<=1).length;
      option.score = retreat ? -safe*5 : Math.abs(gap-ideal)*5
        + (caster(enemy) ? Math.max(0,3-safe)*3 : 0)
        + (boss ? -cover : enemy.id.startsWith('mook') ? cover + (p.x-target.x)*-flank*.6 : 0);
      if(duel && !retreat && gap<=4){
        const aim=cardinal({x:target.x-p.x,z:target.z-p.z});
        const lane=footprint(p,aim,4,1);
        if(!lane.some(t=>sameTile(t,target)))option.score+=40;
        else {
          const beyond={x:target.x+aim.x,z:target.z+aim.z};
          if(!getTile(beyond)||unitAt(units,beyond)?.side==='party')option.score-=4;
          option.score-=targets.filter(t=>t!==target && lane.some(q=>sameTile(q,t))).length*5;
        }
      }
      if (duel && !retreat && gap === 1) {
        const beyond = {x:2*target.x-p.x,z:2*target.z-p.z};
        if (!getTile(beyond)) option.score -= 2;
        if (sameTile(p,enemy)) option.score += 1;
      }
      if (enemy.keeper) {
        const leader=inquiry?seals[enemy.id==='mook3'?0:1]:findUnit('vask');
        const spaced=units.some(u=>u!==enemy&&living(u)&&u.keeper&&distance(u,p)<4);
        option.score = Math.max(0,distance(leader,p)-3)*8+Math.abs(gap-reach)*2+(spaced?5:0)+(sameTile(enemy,p)?1:0);
        if(gap<=reach){
          const d=cardinal({x:target.x-p.x,z:target.z-p.z});
          for(let i=1;i<=2;i++){
            const to={x:target.x+i*d.x,z:target.z+i*d.z};
            const body=unitAt(units,to);
            if(body||!getTile(to)){
              option.score+=body?.side==='enemy'?18:-8;
              break;
            }
            if(marks.some(t=>sameTile(t,to))||danger.some(t=>sameTile(t,to)))option.score-=12;
          }
        }
      }
      if(support && !canAim(p,target))option.score+=60;
      if(support && gap<=reach && targets.some(t=>counterUser(t)&&ready(t)&&distance(p,t)<=4)) option.score+=5;
      if(inquiry&&!blocked){
        const home=seals[enemy.id==='mook1'||enemy.id==='mook3'?0:1];
        const goal=home.progress<2?home:seals.find(s=>s.progress<2);
        if(goal)option.score+=Math.max(0,distance(p,goal)-1)*15;
      }
      if (boss) {
        const links=units.filter(k=>protecting(k,p)).length;
        const exits=STEPS.filter(d=>getTile({x:p.x+d.x,z:p.z+d.z})&&!occupied.has(coordKey({x:p.x+d.x,z:p.z+d.z}))).length;
        // Hold the screen while it lasts. Without it, leave room to evade a charge.
        option.score-=links*7+Math.min(5,safe)*4;
        if(!links)option.score+=Math.max(0,7-exits)*4;
      }
      if(!retreat && !blocked && gap<=reach && rayBlockedByWard(p,target,wards))option.score+=12;
      if(boss && !blocked && gap>reach)option.score+=25;
      option.score += option.path.length*.18;
    }
    let path = options.sort((a,b) => a.score-b.score)[0].path;
    if (!boss && !enemy.keeper && !retreat && !options.some(o => duel ? footprint(o.pos,cardinal({x:target.x-o.pos.x,z:target.z-o.pos.z}),4,1).some(t=>sameTile(t,target)) : distance(o.pos,target)<=reach)) {
      const route = shortestPath(enemy,target,new Set([...occupied].filter(k=>k!==coordKey(target))));
      if (route) path = route.slice(0,Math.min(route.length-1,staggered ? 1 : enemy.move));
    }
    if (path.length) moveUnit(events,enemy.id,enemy,path.at(-1),duel?'duel-advance':'enemy-advance',false,[copyPos(enemy),...path]);
    if (retreat) {
      enemy.retreat = false;
      enemy.hp = enemy.maxHp; enemy.riposte=false; enemy.windup=null;
      say('Mercurial retreats and regains her guard. She cannot attack this turn.');
      return;
    }
    const victim = target;
    if (blocked) say(enemy.blinded ? 'Blinded · attack lost' : enemy.suppressed ? 'Spell countered' : 'Staggered · attack lost');
    else if (duel) {
      enemy.riposte=true;
      const aim=cardinal({x:victim.x-enemy.x,z:victim.z-enemy.z});
      const lane=footprint(enemy,aim,4,1);
      if(lane.some(p=>sameTile(p,victim))) {
        if (distance(enemy,victim)<=2 && !blockedByWall(events,enemy,victim)) {
          damage(events,enemy.id,victim,2,'stiletto');
          if (!living(victim)) return;
        }
        say('Mercurial lunges · 4 damage and push 2.');
        for(const t of targets.filter(t=>living(t)&&lane.some(p=>sameTile(p,t)))){
          if(blockedByWall(events,enemy,t))continue;
          damage(events,enemy.id,t,4,'duel');
          if(living(t))shove(events,enemy,t,aim,'sabre-push',2);
        }
      } else say('Mercurial pursues Sylvara.');
    }
    else if(support && inShadow(victim) && distance(enemy,victim)>3) say('Target lost in shadow.');
    else if (enemy.keeper && distance(enemy,victim)<=reach && victim.z>=4) {
      if(!blockedByWall(events,enemy,victim) && !counter(events,enemy,enemy,'Repulse',[])) {
        damage(events,enemy.id,victim,1,'repulse');
        if(living(victim))shove(events,enemy,victim,cardinal({x:victim.x-enemy.x,z:victim.z-enemy.z}),'repulse',2);
      }
    }
    else if (!enemy.keeper && enemy.id.startsWith('mook') && distance(enemy,victim)<=reach) {
      if(focus || victim.offBalance || victim.dazed || victim.hp<=4 || danger.some(p=>sameTile(p,victim))){
        if(!blockedByWall(events,enemy,victim) && !counter(events,enemy,enemy,'Force strike',[])){
          damage(events,enemy.id,victim,focus?2:3,'force-strike');
          if(living(victim))condition(events,enemy.id,victim,'offBalance');
        }
      }else{
        enemy.aim = copyPos(victim);
        events.push({kind:'status',actorId:enemy.id,targetId:victim.id,actionId:'mark',text:enemy.name+' marks '+victim.name+' · blast next enemy phase.'});
      }
    }
    else if (enemy.keeper && !path.length) say(enemy.recovering?'Recovering focus.':'Sustains protection.');
    else if (enemy.keeper) return;
    else if (!boss && inShadow(victim) && distance(enemy,victim)>3) say('Target lost in shadow.');
    else if (victim && distance(enemy,victim)<=reach) {
      if (!blockedByWall(events,enemy,victim)) {
        damage(events,enemy.id,victim,2,enemy.mindSeized?'hammer-cast':'enemy-attack');
        if (boss && living(victim)) {
          victim.dazed = true;
          victim.reacted=true;
          events.push({kind:'status',actorId:enemy.id,targetId:victim.id,text:'Vask clouds '+victim.name+'’s mind. Reaction lost. No quick action and −2 steps next round.'});
        }
        if (enemy.mindSeized && living(victim)) {
          const to={x:victim.x+Math.sign(enemy.x-victim.x),z:victim.z+Math.sign(enemy.z-victim.z)};
          if (getTile(to)&&!unitAt(units,to)) pull(events,enemy,victim,to,'snare');
        }
      }
    } else say('Closes the distance.');
  }

  function secureSeals(events){
    for(const s of seals){
      if(s.progress===2)continue;
      const held=occupies(s,'party')&&!occupies(s,'enemy');
      if(held)s.progress++;
      const name=s.x<6?'West':'East';
      events.push({kind:'status',at:copyPos(s),text:name+' seal · '+(held?(s.progress===2?'secured':'1/2 held'):occupies(s,'enemy')?'contested':'no steady defender')});
    }
    if(seals.every(s=>s.progress===2)){
      outcome='victory';message='Both enchantments secured. The infiltrators lose their hold.';
    }else if(round>=deadline){
      outcome='defeat';message='The saboteurs erased the traces before both seals were secured.';
    }
    if(outcome)events.push({kind:'outcome',outcome});
  }

  function endPhase() {
    const events = [];
    if (outcome) return { events, snapshot: snapshot() };
    if (phase === 'party') {
      for(const u of units){ u.exposed=null; u.ambush=false; }
      phase = 'enemy'; message = 'The enemy phase begins.';
      for (const enemy of units) {
        if (enemy.side==='enemy' && !enemy.castBroken && living(enemy)) {
          const turn=[];
          enemyTurn(turn,enemy);
          if(!outcome)resolveOpenings(turn,enemy);
          events.push(...turn);
        }
        evaluateCriticalLoss(events);
        evaluateOutcome(events);
        if (outcome) break;
      }
      if(inquiry&&!outcome)secureSeals(events);
      if (!outcome&&!units.some((unit) => unit.side === 'party' && living(unit))) {
        outcome = 'defeat'; message = 'The party has fallen.'; events.push({ kind: 'outcome', outcome });
      } else if (!outcome) {
        round += 1; phase = 'party'; spentGround=[];
        for (const unit of units) {
          unit.castBroken=false; unit.reacted = false; unit.stunned = false;
          unit.main = living(unit) && unit.side === 'party';
          unit.quick = living(unit) && unit.side === 'party' && !unit.dazed;
          unit.move = unit.dazed ? 3 : unit.id === 'mercurial' ? 9 : unit.side === 'party' ? 5 : unit.keeper ? 2 : 3;
          unit.clouded=!!unit.dazed; unit.dazed = false;
          if (unit.recovering) {
            unit.recovering--;
            if (!unit.recovering && living(unit)) events.push({kind:'status',actorId:unit.id,text:unit.name+' resumes protection.'});
          }
          if (unit.blinded || unit.suppressed) events.push({kind:'status',actorId:unit.id,text:unit.name + ' · ' + [unit.blinded && 'Blindness',unit.suppressed && 'Counterspell'].filter(Boolean).join(' and ') + ' expired.'});
          unit.offBalance = false; unit.blinded = false; unit.suppressed = false;
        }
        if (round === 3&&!inquiry) {
          const lirien = findUnit('lirien');
          lirien.side = 'party'; lirien.mindSeized = false;
          lirien.castBroken=false; lirien.main = true; lirien.quick = true; lirien.move = 5; lirien.windup=null; lirien.exposed=null;
          events.push({ kind: 'status', actorId: 'lirien', text: 'Lirien breaks free', position: copyPos(lirien), hp: lirien.hp });
          events.push({ kind: 'condition', actorId: 'vask', targetId: 'lirien', condition: 'mindSeized', active: false });
          message = 'Lirien breaks free. She keeps her position and wounds.';
        } else message = `Round ${round} · Party phase`;
      }
    } else {
      phase = 'party'; message = `Round ${round} · Party phase`;
    }
    return { events, snapshot: snapshot() };
  }

  return {
    snapshot,
    setReserve(id,value){
      const actor=findUnit(id);
      if(actor?.side==='party'&&phase==='party'&&!outcome)actor.reserveReaction=!!value;
      return snapshot();
    },
    restart() {
      seals=newSeals();
      spentGround=[];
      units=deploy();
      round = 1; phase = 'party'; outcome = null; wards = []; lights = newLights();
      message = briefing;
      return snapshot();
    },
    actions(actorId) {
      const actor = findUnit(actorId);
      return actor ? (ACTIONS[actor.id] || []).map(a=>getAction(actor,a.id)).map((action) => ({
        available: available(actor, action),
        depleted:drawsAmbient(action.id)&&drained(actor),
        drawsAmbient:drawsAmbient(action.id),
        ...action,
        targeting: ['gravity-tilt', 'hammer-sweep'].includes(action.id) ? 'direction' : ['move','shadowstep','warden-step','trip','angled-ward'].includes(action.id) ? 'tile' : action.id==='exchange'?'fighter':'unit',
      })) : [];
    },
    preview,
    forecast(actorId,actionId,target) {
      // Preview runs the same resolution on isolated state, including chained impacts.
      const saved = {units,wards,lights,outcome,message,spentGround};
      try {
        spentGround=spentGround.slice();
        units = units.map(u=>({...u}));
        wards = wards.map(w=>({...w}));
        lights = lights.map(l=>({...l}));
        const {preview:plan,events} = perform(actorId,actionId,target);
        if (!plan.ok) return plan;
        plan.effects = events;
        if(events.some(e=>e.actionId==='brace')&&['snare','reciprocal-pull'].includes(actionId)){
          plan.tiles=plan.tiles.filter(t=>t.kind!=='path');
          plan.landing=events.find(e=>e.kind==='move'&&e.forced)?.to;
        }
        const interruption=events.find(e=>e.actionId==='counter'||e.actionId==='hammer-stop');
        if(interruption){
          plan.message=interruption.text;
          plan.tiles=[{...copyPos(target),kind:'danger'}];
          plan.path=[]; plan.reactions=[]; plan.landing=null; plan.affected=[];
        }
        plan.outcome = outcome;
        for (const e of events) {
          if (e.kind==='move' && e.forced) plan.tiles.push({...e.to,kind:'path'});
          if (e.kind==='impact') plan.tiles.push({...e.at,kind:'danger'});
        }
        return plan;
      } finally {
        ({units,wards,lights,outcome,message,spentGround} = saved);
      }
    },
    perform,
    endPhase,
  };
}
