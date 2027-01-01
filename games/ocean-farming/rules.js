import { createWorkshop, newWorkshop, recipes, materialText } from './workshop.js';
import { advanceTeam } from './roster.js';
import { tickAuction } from './auction.js';
import { fishStep, fishingTitle, lineActions, tackle } from './fishing.js';
import { oysterHint, oysterObjective, oysterOptions, oysterStatus, startOysters, useOysters } from './oysters.js';
import { fishPenHint, fishPenObjective, fishPenOptions, fishPenStatus, growFishPen, startFishPen, useFishPen } from './fish-pen.js';
import { chillSeafood, dockHint, dockHeight, dockObjective, dockOptions, dockStatus, startDock, useDock } from './dock.js';
import { advanceFarmWork, assignCrew, crewHint, crewObjective, crewOptions, crewStatus, startCrew, useCrew } from './crew.js';
import { bedPlanted, bedYield, cutBed, fullBedIn, kelpBatch, kelpTiming } from './kelp.js';
import { airCapacity, fitGear, gearOptions, gearStatus, lampAvailable, startGear } from './gear.js';
import { potHint, potObjective, potOptions, potStatus, soakPot, startPot, usePot } from './crab-pot.js';
import { musselHint, musselObjective, musselOptions, musselStatus, startMussels, useMussels } from './mussels.js';
import { chartSites, chartTarget, checkChart, newChart, workBoatPlace } from './chart.js';
import { boatOption, driveBoat, enterBoat, leaveBoat, newBoat } from './boat.js';
import { cureBream, drySalt, maxSalt, newSaltHouse, saltHint, saltJob, saltOptions, saltStatus, useSalt } from './salt.js';
import { dulseHangSeconds, dulseHint, dulseJob, dulseOptions, dulseStatus, dulseUnlocked, newDulse, tickDulse, useDulse } from './dulse.js';
import { fieldCount, fieldJob, newSurvey, surveyCount, surveyHint, surveyJob, surveyOptions, surveyRecordOption, useSurvey } from './survey.js';
import { dryerAvailable, dryerHint, dryerOptions, dryerStatus, newDryer, runDryer, useDryer } from './solar-dryer.js';
import { buildFieldCamp, fieldCampOptions, newFieldCamp } from './field-camp.js';

export { airCapacity } from './gear.js';

export const tick = 1 / 60;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const coast = x => -1.6 + 0.0045 * x * x + 0.55 * Math.sin(x * 0.18);
export const offshore = -1000;
export const cay={ x:126, z:-351, width:41, length:44 };
export const headlands = [
  [-34, -35, 18, 33, 8.9], [42, -55, 17, 26, 6.8], [-75, -93, 34, 28, 12],
  [75, -131, 43, 24, 11], [-52, -166, 55, 29, 13],
];
export function ground(x, z) {
  const shore = z - coast(x);
  const land = Math.min(1.3, shore * .21) + .11 * Math.sin(x * .43) * Math.min(1, shore);
  const edge = clamp((-z - .35 * x + .8 * Math.sin(x*.51) - 14.8) / 6.8, 0, 1);
  const drop = edge * edge * (3 - 2 * edge) * (4 + 10 * Math.exp(-x * x / 186));
  const inshore = shore > 0 ? land : Math.max(-18, shore * .39) - drop
    + 0.32 * Math.sin(z * 0.47 + x * 0.25) * Math.min(1, -shore / 3);
  const shoal = Math.exp(-(((x - 28 * Math.sin(z * .009)) / 106) ** 2));
  const shelf = -43 + 22 * shoal + 6 * Math.sin(z * .025 + x * .014)
    + 3.8 * Math.sin(x * .073 - z * .091) + 1.6 * Math.sin(x * .17 + z * .11);
  const bank = Math.exp(-(((z - offshore + 6) / 27) ** 2 + (x / 51) ** 2));
  let floor = shelf + (-14 + 1.5 * Math.sin(x * .22 + z * .16) - shelf) * bank;
  const dropOff = clamp((offshore - 9 - z) / 17,0,1);
  floor -= 9 * dropOff * dropOff * (3 - 2*dropOff) * Math.exp(-((x/48) ** 2)) *
    Math.exp(-(((z-offshore+38)/46) ** 2));
  const bay = clamp((120 - Math.hypot(x * .90, (z + 11) * 1.6)) / 83, 0, 1);
  floor += (inshore - floor) * bay * bay * (3 - 2 * bay);
  const hills = 31 - Math.hypot(x * .51 + 14 * Math.sin(z * .022), (z - 63) * .48)
    + 2.8 * Math.sin(x * .10 + z * .075) + 2.1 * Math.cos(x * .18 - z * .08);
  const inland = clamp((z - 14) / 21, 0, 1);
  if (inland > 0) floor += (Math.max(hills, floor) - floor) * inland * inland * (3 - 2 * inland);
  for (const [cx, cz, width, length, height] of headlands) {
    const r = Math.hypot((x-cx)/width, (z-cz)/length);
    if (r < 1.65) {
      // Round the submerged foot into the seabed instead of cutting a vertical wall.
      const ledge=height*(1-r*r)-1.1+.68*Math.sin(x*.29+z*.31);
      const rim=clamp((1.65-r)/.26,0,1);
      floor+=Math.max(0,ledge-floor)*rim*rim*(3-2*rim);
    }
  }
  const c=Math.hypot((x-cay.x)/cay.width,(z-cay.z)/cay.length);
  if (c<1.38) {
    const ridge=1.38*Math.exp(-((x-cay.x-12)**2+(z-cay.z+17)**2)/248);
    const shelf=6.9*(1-c*c)-2.04+ridge+.28*Math.sin(x*.45+z*.31)*Math.min(1,c*2.7);
    const rim=clamp((1.38-c)/.23,0,1);
    floor=Math.max(floor,floor+(shelf-floor)*rim*rim*(3-2*rim));
  }
  return floor;
}

// Each bank has a rounded crown and a steeper skirt. The swimmer, schooling
// fish and attached colonies all use the same height as the rendered rock.
export const reefCap = r2 => 1 - r2 * (.32 + .68 * r2);
export const reefBanks = [];
function bank(x,z,radius,height) {
  const y=ground(x,z);
  reefBanks.push({x,y,z,radius,height:Math.min(height,-y-1.15)});
}
for (const side of [-1,1]) {
  for (let i=0;i<12;i++) {
    const z=offshore+13-i*3.65+side*.96;
    const x=side*(7.8+1.35*Math.cos(i*1.35+side)+Math.max(0,i-7)*1.1);
    const radius=3.23+.46*Math.sin(i*2.35);
    const height=6.9+2.6*Math.sin(i*1.48+side*2)+Math.max(0,i-7)*.78;
    bank(x,z,radius,height);
    bank(x-side*2.1,z-1.15,radius*.65,height*.61);
    bank(x+side*3.8,z+1.5,radius*1.25,height*(.95+.34*Math.cos(i)));
  }
  for (let i=0;i<6;i++) {
    const z=-10.55-2.67*i+side*.58;
    const x=side*(3.52+.48*Math.sin(i*1.7)+.39*i);
    bank(x,z,1.67+i*.19,1.31+i*.66+Math.sin(i*2.78+side)*.55);
  }
}
bank(-2.2,offshore-1.5,1.45,1.72);
bank(4.6,offshore-4.1,1.36,1.43);
bank(-2.4,offshore-6.1,2.4,2.2);
bank(2.6,offshore-9.6,2.25,1.5);
bank(-1.6,offshore+7.6,1.36,1.25);
bank(2.7,-12.1,1.46,1.1);
bank(-1.85,-15.6,1.32,1.64);

export function swimFloor(x,z) {
  let floor=ground(x,z);
  if (Math.abs(z-den.z)<11 && Math.abs(x-den.x)<14)
    return Math.max(floor,trenchSand(x,z,floor));
  if (Math.abs(x)>23 || Math.min(Math.abs(z+17),Math.abs(z-offshore))>35) return floor;
  for (const b of reefBanks) {
    if (Math.abs(z-b.z)>b.radius || Math.abs(x-b.x)>b.radius) continue;
    const r2=((x-b.x)**2+(z-b.z)**2)/(b.radius*b.radius);
    if (r2<1) floor=Math.max(floor,b.y+b.height*reefCap(r2));
  }
  return floor;
}

export const places = {
  reef: { x: 0, y: -5.8, z: offshore + 5, name: 'Offshore reef' },
  launch: { x: 3.6, y: .52, z: -5.6, name: 'Camp landing' },
  mooring: { x: 3.6, y: .52, z: offshore + 15, name: 'Offshore mooring' },
  shore: { x: 0, y: 1.4, z: 1, name: 'Beach' },
  bait: { x: -3.2, y: 0.45, z: 0.4, name: 'Tide wrack' },
  fish: { x: -5.5, y: 0.5, z: 0.7, name: 'Fishing spot' },
  fire: { x: 2.7, y: 1.35, z: 3.2, name: 'Campfire' },
  still: { x: 4.9, y: 1.35, z: 2.6, name: 'Solar still' },
  crate: { x:-1.10, y:ground(-1.10,5.32)+.5, z:5.32, name:'Supply crate' },
  seawater: { x: 4.9, y: .18, z: coast(4.9)-.55, name: 'Surf' },
  wild: { x: -14, y: ground(-14, offshore - 59) + 3.4, z: offshore - 59, name: 'Kelp forest' },
  bed: { x: 6.35, y: ground(6.35,-6.15)+.74, z: -6.15, name: 'Kelp bed' },
  rack: { x: -0.5, y: 1.64, z: 2.8, name: 'Drying rack' },
  order: { x: 1.65, y: 2.15, z: 4.35, name: 'Kelp order board' },
  sleep: { x: 3.85, y: 1.35, z: 5.25, name: 'Sleeping bag' },
  oysterTrade: { x: -3.25, y: 2.0, z: 4.65, name: 'Shellfish buyer' },
  oysterRack: { x: -6.5, y: ground(-6.5, -7.3) + .58, z: -7.3, name: 'Oyster baskets' },
  fishTrade: { x: 7.1, y: 1.8, z: 5.35, name: 'Fresh fish buyer' },
  fishPen: { x: 8.6, y: .49, z: -8.7, name: 'Bream pen' },
  dock: { x: .52, y: 1.25, z: 1.62, name: 'Pontoon landing' },
  cooler: { x: .53, y: .81, z: -6.17, name: 'Deck cooler' },
  seafoodOrder: { x: -3.25, y: 2.0, z: 4.65, name: 'Seafood buyer' },
  bunk: { x: -6.55, y: 2.27, z: 9.0, name: 'Diver bunk site' },
  recruit: { x: -5.15, y: 2.59, z: 7.02, name: 'Freja · Crew board' },
  kitchen: { x:2.3,z:7.85,name:'Beach kitchen' },
  office: { x:-1.5,z:8.4,name:'Harbour desk' },
  mechanic: { x:4.81,z:7.92,name:'Mechanic' },
  crewTask: { x: -5.15, y: 2.59, z: 7.02, name: 'Oyster diver' },
  crewStores: { x: -8.13, y: 2.0, z: 8.0, name: 'Crew pantry' },
  crewMeal: { x: 2.7, y: 1.35, z: 3.2, name: 'Campfire' },
  crewWater: { x: 4.9, y: 1.35, z: 2.6, name: 'Solar still' },
  crewHarvest: { x: -8.03, y: 1.94, z: 6.3, name: 'Crew crate' },
  tidePools: { x:-10.12, y:.16, z:-1.98, name:'Tide pools' },
  sunMat: { x:-6.15, y:1.55, z:5.34, name:'Beach towel' },
  fins: { x: 4.6, y: 2.13, z: 8.6, name: 'Gear bench' },
  tank: { x: 4.6, y: 2.13, z: 8.6, name: 'Gear bench' },
  headlamp: { x: 5.84, y: 2.33, z: 9.56, name: 'Dive lamp stand' },
  campMeal: { x: 2.7, y: 1.35, z: 3.2, name: 'Campfire' },
  crabTrade: { x: 7.1, y: 1.8, z: 5.35, name: 'Fresh fish buyer' },
  crabBait: { x: -3.2, y: .45, z: .40, name: 'Tide wrack' },
  crabPot: { x: -10.8, y: ground(-10.8,-18.3)+.55, z: -18.3, name: 'Crab pot' },
  musselSource: { x: -27, y: ground(-27,-69)+.32, z: -69, name: 'Wild mussel bank' },
  musselLine: { x: 15, y: .49, z: -14, name: 'Mussel longline' },
  musselBox: { x: .53, y: .81, z: -6.17, name: 'Deck cooler' },
  westPoint: { x: -19, y: .8, z: -48, name: 'West headland' },
  eastPoint: { x: 27, y: .8, z: -47, name: 'East shoal' },
  outerEdge: { x: 4, y: -9, z: offshore-28, name: 'Outer drop-off' },
  saltTray: { x: 5.85, y: 1.94, z: 5.35, name: 'Solar salt tray' },
  curingFrame: { x: 8.86, y: 1.88, z: 5.31, name: 'Curing frame' },
  saltOrder: { x: 8.97, y: 2.26, z: 8.25, name: 'Cured fish buyer' },
  dulseSource: { x: 25, y: ground(25,-40)+.48, z: -40, name: 'Wild red dulse' },
  dulseBed: { x: -12.6, y: ground(-12.6,-7.7)+.62, z: -7.7, name: 'Dulse grow ropes' },
  dulseDry: { x: -0.5, y: 1.64, z: 2.8, name: 'Drying rack' },
  dulseTrade: { x: 1.65, y: 2.15, z: 4.35, name: 'Seaweed buyer' },
  surveyBoard: { x: -1.60, y: 1.82, z: 1.44, name: 'Wildlife survey board' },
  surveyRay: { x: 6, y: -4.9, z: -30, name: 'Sand channel' },
  surveySchool: { x: -1, y: -7.3, z: offshore+.3, name: 'Silver shoal habitat' },
  surveyWhale: { x: -5.7, y: -6, z: offshore-16, name: 'Whale passage' },
  solarDryer: { x: .20, y: 2.45, z: 7.07, name: 'Solar drying cabinet' },
  solarKelp: { x: .20, y: 2.45, z: 7.07, name: 'Solar drying cabinet' },
  solarDulse: { x: .20, y: 2.45, z: 7.07, name: 'Solar drying cabinet' },
  solarPause: { x: .20, y: 2.45, z: 7.07, name: 'Solar drying cabinet' },
  fieldCamp: { x: 120.3, y: ground(120.3,-343.1)+.94, z: -343.1, name: 'Cay shelter site' },
  cayLanding: { x: 97.9, y: .45, z: -328.7, name: 'Sandbar landing' },
  fieldNotes: { x: 120.3, y: ground(120.3,-343.1)+.94, z: -343.1, name: 'Field survey notes' },
  surveyJellies: { x: cay.x-32, y: -2.05, z: cay.z+30, name: 'Moon jelly bank' },
  surveySwordfish: { x: 18, y: -9.25, z: offshore-13, name: 'Swordfish passage' },
};
// The central trench stays open for the crab and the outer hunter's turn.
export const kelpStands=[places.wild];
for (const side of [-1,1]) {
  for (let row=0; row<12; row++) for (let col=0; col<8; col++) {
    const i=side*137+row*8+col;
    const x=side*(14+col*4.4+1.6*Math.sin(i*42.1)+1.4*Math.cos(row*.7));
    const z=offshore-54-row*4.1-2.1*Math.cos(i*13.4)-3.8*Math.sin(col*.93);
    if (Math.hypot(x-places.wild.x,z-places.wild.z-1.6)<4.2 || Math.sin(i*4.62)<-.81) continue;
    kelpStands.push({x,z,y:ground(x,z)+3.4});
  }
}

export const baits = { shrimp: 'Sea bream', worm: 'Sand perch' };
places.secondRope = places.bed;
export const workshop=createWorkshop(places,ground,coast);
export { kelpBatch, kelpTiming };
export const sunYaw = -0.15;
const day = 24 * 60;
const dawn = 6 * 60;
const dusk = 19 * 60 + 40;
export const sleepDuration = .95;
export const passageDuration = 2.8;
export const filletDuration = 7.6;
export const turn = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
const distance = (p, target) => Math.hypot(p.x - target.x, p.z - target.z);
export const bearing = (p, target) => Math.atan2(p.x - target.x, p.z - target.z);
// The whale and the hunter take turns in open water. The third animal
// stays buried until a diver reaches the channel into the kelp.
export function encounter(age) {
  if (!(age>=0)) return null;
  const t=(age+10)%72-10;
  if (t<16) {
    return {kind:'whale',x:(t-4)*3.95,y:-5.15+.34*Math.sin(t*.52),z:offshore-29+1.4*Math.cos(t*.17)};
  }
  if (t<40) return {kind:'hunter',...leviathanAt(age)};
  return null;
}
export const den={x:-7,z:offshore-46,pitch:-.66,roll:.061,burial:2.48};
den.y=ground(den.x,den.z);
places.crownClam={x:den.x+4.2,y:den.y+2.35,z:den.z+1.4,name:'Crown clam'};
const clamPrice=12;
export function trenchSand(x,z,floor=ground(x,z)) {
  const dx=x-den.x,dz=z-den.z;
  const r=Math.hypot(dx/11.2,(dz+.27)/8.3);
  const u=clamp((r-.18)/.9,0,1);
  const drift=.89+.19*Math.sin(dx*1.17+dz*.55)+.13*Math.cos(dz*1.7+dx*.4);
  const lip=Math.exp(-((dz-4.9)**2/3.3+(dx/6.7)**2));
  return floor-.16+1.23*drift*(1-u*u*(3-2*u))+1.68*lip;
}
export function nearSleeper(s) {
  return s.ambushAt===undefined && s.wet && !s.surfacing && s.y < -10 && distance(s,den)<28;
}

function wakeTrench(s,effort) {
  const range=distance(s,den);
  if (s.ambushAt!==undefined) {
    // Displaced water pushes a swimmer clear, even directly over the back.
    const age=s.elapsed-s.ambushAt;
    if (age>1.6 && age<8.6 && s.wet && s.y<-14 && range<17) {
      const swell=clamp((age-1.6)/1.3,0,1)*clamp((8.6-age)/.65,0,1);
      const push=swell*clamp((17-range)*.86,0,5.3)*tick;
      s.x+=range ? (s.x-den.x)/range*push : 0;
      s.z+=range ? (s.z-den.z)/range*push : push;
      s.y=Math.max(s.y,swimFloor(s.x,s.z)+.78);
    }
    // Reset only out of sight. Waiting at the empty hole won't respawn it.
    if (age>13 && (range>56 || s.y>-.12)) delete s.ambushAt;
    return;
  }
  if (!nearSleeper(s)) {
    s.gliding=false;
    s.stir=0;
    return;
  }
  // A hard kick stirs the shell. Let short course corrections settle.
  const loud=s.y<=-15 && range<19 && effort>.62;
  s.stir=clamp(s.stir+tick*(loud ? 1.15 : -1.6),0,1);
  if (s.stir>=1) {
    s.ambushAt=s.elapsed;
    s.gliding=false;
    s.stir=0;
  }
}

export function trenchGiant(s) {
  const t=s.ambushAt===undefined ? -1 : s.elapsed-s.ambushAt;
  if (t>13 || !s.wet || distance(s,den)>94) return null;
  const ease=(a,b)=>{
    const u=clamp((t-a)/(b-a),0,1);
    return u*u*(3-2*u);
  };
  const rise=.14*ease(1.48,2.78)+.86*ease(2.23,5.52);
  const step=ease(5.4,7.8),jet=ease(8.35,10.05),run=ease(9.25,13);
  return {kind:'crab',t,rise,step,jet,
    x:den.x-3.6*step+16*jet+59*run,
    y:den.y-den.burial+10.89*rise-1.6*ease(7.7,8.35)+8.7*jet+5*run,
    z:den.z+1.5*step+17*jet-16*run,
    yaw:.28*step+.56*ease(7.85,9.3)+1.15*ease(9.48,11)};
}
export function leviathanAt(age) {
  const t=(age+10)%72-40;
  return {x:t*4.55,y:-13.6+1.13*Math.sin(t*.44),z:offshore-39-.082*t*t};
}

export function start() {
  return {
    x: 0, y: ground(0, 5) + 1.58, z: 5, yaw: 0, pitch: -0.08, wet: false, air: 75,
    elapsed: 0, reef: false, sighting: false, phase: 'reef', bait: '', cast: 0, line: tackle(), prepTime:0, surfacing: false,
    fish: '', still: 'packed', bucket:false, salvaged:false, buildPlan:'', distill: 0, water: false, sunset: 0, served: false,
    hunger: 0, thirst: 0, notice: '', noticeTime: 0, dining: 0, cook: 0, freeLook: 0,
    campTime: null, night: 0, sleep: 0, passage: 0, destination: null,
    gliding:false, stir:0,
    auction: {round:0, lots:[]},
    oysters: startOysters(),
    fishery: startFishPen(),
    dock: startDock(),
    crew: startCrew(),
    gear: startGear(),
    crabPot: startPot(),
    mussels: startMussels(),
    chart: newChart(),
    boat: newBoat(places.launch),
    ...newWorkshop(),
    saltHouse: newSaltHouse(),
    dulse: newDulse(),
    survey: newSurvey(),
    dryer: newDryer(),
    fieldCamp: newFieldCamp(),
    campMeal: '',
    mealKind: '',
    mealHeat: 0,
    trackedJob: '',
    farm: {
      barnacles:0, caviar:0, fungus:0, released:0, platter:0, roast:0, kits:0,
      wild: 'ready', bed: 'unbuilt', rack: 'unbuilt', rackCrop:'kelp', order: 'trial',
      fresh: 0, dried: 0, seed: 0, crownClams:0, razorClams:0, goldTips:0, clamMeat:0, deliveries: 0, coins: 0, secondTime: null,
      wildTime: 0, growTime: 0, dryTime: 0, cooldown: 0, harvestAt: null, harvestPlot: null, harvestPending: false,
    },
  };
}

function canExpand(f) {
  return f.deliveries >= 2 && bedPlanted(f) && f.secondTime == null;
}

export function buildList(s) {
  const dry={...s,wet:false};
  const items=Object.entries(recipes).map(([id,item])=>({
    id,label:item.name,built:workshop.built(s,id),lock:workshop.lock(s,id),
    detail:materialText(item.needs)+(item.fee ? ' · '+item.fee+' coins' : ''),
    short:s.farm.coins<(item.fee ?? 0),
  }));
  for (const [id,label,options,built,requirement] of [
    ['dock','Farm pontoon',dockOptions,s.dock.built,'Sell your first bream'],
    ['bunk','Diver bunk',crewOptions,s.crew.housed,'Make a pontoon delivery'],
    ['saltTray','Salt & curing station',saltOptions,s.saltHouse.built,'Make a pontoon delivery'],
  ]) {
    const offer=options(dry).find(o=>o.id===id);
    items.push({id,label,built,detail:offer?.label.split(' · ').at(-1),lock:!offer ? requirement : '',short:offer?.disabled});
  }
  return items;
}

export function planGoal(s) {
  if (s.boat.aboard || s.dining || s.sleep || s.passage || ['line','filleting','grilling'].includes(s.phase)) return null;
  if (s.project) return workshop.goal(s);
  const id=s.buildPlan;
  if (!id) return null;
  if (s.z<offshore/2) return ['Return to camp to build','mooring'];
  if (id==='still') return waterGoal(s);
  if (id==='findStill') return ['Find the solar still','still'];
  if (recipes[id] && workshop.built(s,id)) return ['Find the '+recipes[id].name.toLowerCase(),id];
  if (['dock','bunk','saltTray'].includes(id)) return ['Install the '+places[id].name.toLowerCase(),id];
  return null;
}

function farmObjective(s) {
  const f = s.farm;
  if (f.order === 'offered') return ['Choose whether to take the recurring order', 'order'];
  if (f.dried >= kelpBatch && f.cooldown <= 0) return ['Deliver dried kelp', 'order'];
  if (f.rack === 'ready') return f.rackCrop==='dulse' ? ['Collect dried dulse to free the rack','dulseDry']
    : ['Collect the dried kelp', 'rack'];
  if (s.fishery.pen === 'hungry' && f.fresh >= kelpBatch) return ['Feed the bream fresh kelp', 'fishPen'];
  if (f.fresh >= kelpBatch && f.rack === 'unbuilt') return ['Open Build to make a drying rack',null];
  if (f.fresh >= kelpBatch && f.rack === 'empty' && s.dryer.mode !== 'kelp') return ['Hang the fresh kelp to dry', 'rack'];
  if (s.crew.kelpStock) return ['Collect fresh kelp from the crew', 'crewHarvest'];
  if (s.crew.shift && s.crew.shiftTask === 'kelp') {
    return [s.crew.carriedKelp ? 'Diver returning with kelp' : 'Diver tending the kelp bed', null];
  }
  if (f.bed === 'ready') return ['Harvest kelp from the shallows', 'bed'];
  if (f.order === 'standing' && f.seed && f.bed === 'unbuilt') return ['Open Build to anchor a kelp bed',null];
  if (f.order === 'standing' && f.seed && f.bed === 'empty') return ['Seed the kelp bed', 'bed'];
  if (f.rack === 'drying') return f.rackCrop==='dulse' ? ['Let the dulse dry',null] : ['Kelp dries by dawn','sleep'];
  if (f.dried >= kelpBatch) return ['Next kelp pickup is scheduled', 'order'];
  if (f.bed === 'growing') return ['Kelp is growing in the shallows', null];
  return f.wild === 'ready' ? ['Harvest kelp beyond the reef', 'wild'] : ['Let the wild kelp regrow', null];
}

export function farmJobs(s) {
  const { farm,oysters,fishery,dock,crew }=s;
  const kelp=farmObjective(s);
  const growing=fullBedIn(farm);
  const bedStatus=bedPlanted(farm) ? (growing ? 'Full crop in '+Math.ceil(growing)+' s' : bedYield(farm)+' ready') : '';
  const jobs=[{ id:'kelp', where:kelp, status:bedStatus ? bedStatus+' · '+kelp[0] : kelp[0] }];
  if (canExpand(farm)) {
    const where=farm.seed ? ['Plant a second rope in the shallows','secondRope']
      : farm.wild==='ready' ? ['Cut wild kelp for a second rope','wild'] : ['Waiting for wild kelp to regrow',null];
    jobs.push({ id:'secondRope',where,status:farm.seed ? 'Plant 1 seed · double the crop' : 'Bring back 1 wild seed · double the crop' });
  }
  if (dulseUnlocked(s)) jobs.push({ id:'dulse',where:dulseJob(s),status:dulseStatus(s) });
  if (dryerAvailable(s)) jobs.push({ id:'solar',where:s.dryer.built ? ['Check the solar cabinet','solarDryer'] : ['Open Build to place a solar cabinet',null],
    status:dryerStatus(s) });
  if (s.survey.paid) jobs.push({ id:'cay',where:[s.fieldCamp.built ? 'Reach the field shelter':'Pitch a shelter on the offshore cay',
    'fieldCamp'],status:s.fieldCamp.built ? 'Shelter pitched' : 'Field shelter kit' });
  if (s.survey.paid && s.fieldCamp.built) jobs.push({ id:'fieldStudy',where:fieldJob(s),
    status:s.survey.fieldPaid ? 'Completed' : fieldCount(s.survey)+' of 2 sightings' });
  if (farm.order!=='trial') {
    const where=oysterObjective(s,true) ?? (oysters.kit ? ['Check your oyster baskets','oysterRack'] : ['Visit the oyster buyer','oysterTrade']);
    jobs.push({ id:'oysters',where,status:oysterStatus(oysters) || where[0] });
  }
  if (oysters.sales) {
    const where=fishPenObjective(s,true) ?? (fishery.kit ? ['Check the bream pen','fishPen'] : ['Visit the fish buyer','fishTrade']);
    jobs.push({ id:'fish',where,status:fishPenStatus(fishery) || where[0] });
  }
  if (fishery.sales) {
    const where=dockObjective(s,true) ?? (dock.built ? ['Check the deck cooler','cooler'] : ['Visit the pontoon site','dock']);
    const waiting=dock.built && (oysters.stock<4 || fishery.stock<3);
    jobs.push({ id:'seafood',where,status:dockStatus(dock) || (waiting ? 'Needs 4 oysters and 3 bream' : where[0]) });
    jobs.push({ id:'crabs',where:potObjective(s),status:potStatus(s.crabPot) });
  }
  if (dock.sales) {
    const where=crewObjective(s,true) ?? (crew.housed ? ['Visit the crew station','recruit'] : ['Visit the bunk site','bunk']);
    jobs.push({ id:'crew',where,status:where[0] });
    jobs.push({ id:'gear',where:['Visit the gear bench',!s.gear.fins ? 'fins' : !s.gear.tank ? 'tank' : 'headlamp'],
      status:gearStatus(s) });
    jobs.push({ id:'mussels',where:musselObjective(s),status:musselStatus(s.mussels) });
    jobs.push({ id:'salt',where:saltJob(s),status:s.saltHouse.built ? saltStatus(s.saltHouse) : 'Salt and curing station' });
    jobs.push({ id:'survey',where:surveyJob(s),status:s.survey.paid ? 'Completed' : surveyCount(s.survey)+' of 3 sightings' });
  }
  return jobs;
}

export const stillSeconds=90;
function sunlight(s) {
  return s.campTime===null || (s.campTime>=dawn && s.campTime<dusk);
}

function distil(s,seconds) {
  if (s.still!=='working' || !sunlight(s)) return;
  s.distill+=seconds;
  if (s.distill+1e-8<stillSeconds) return;
  s.distill=stillSeconds;
  s.still='ready';
  const keep=s.saltHouse.salt<maxSalt;
  if (keep) s.saltHouse.salt++;
  say(s,keep ? 'Fresh water ready · 1 sea salt saved' : 'Fresh water ready · Salt stores full');
}

export function stillHint(s) {
  if (s.still==='packed') return 'Choose Solar still in Build. Your drop includes a sheet and tray.';
  if (s.still==='working') return (sunlight(s) ? 'Distilling · ' : 'Paused until dawn · ')+Math.ceil(stillSeconds-s.distill)+' s of sun needed';
  if (s.still==='ready') return 'Fresh water ready · '+s.saltHouse.salt+' of '+maxSalt+' salt stored';
  return s.bucket ? 'Pour the bucket into the tray for fresh water and salt.' : 'Wade into the surf to fill your bucket.';
}

function waterGoal(s) {
  if (s.still==='packed') return ['Open Build to make a solar still',null];
  if (s.still==='working') return ['Let the still work in sunlight','still'];
  if (s.still==='ready') return ['Collect fresh water from the still','still'];
  return s.bucket ? ['Fill the still with seawater','still'] : ['Scoop seawater at the shore','seawater'];
}

export function objective(s) {
  if (s.passage) return [s.destination === 'mooring' ? 'Crossing to the offshore reef' : 'Returning to camp', null];
  if (s.sleep) return [s.campTime === dawn ? 'Dawn at camp' : 'Sleeping until dawn', null];
  if (s.boat.aboard && !s.chart.waypoint) {
    if (s.phase==='reef' || s.phase==='watch') return [distance(s,places.reef)<24 ? 'Stop and dive to the reef' : 'Steer to the offshore reef','reef'];
    if (s.phase==='return') return ['Steer back to camp','launch'];
    return ['Explore by work skiff',null];
  }
  if (s.dining && !s.served) return ['Dinner at sunset', null];
  if (s.farm.harvestPending) return ['Harvesting kelp', null];
  if (s.gliding && !s.gathered.crownClam && nearSleeper(s)) return ['Glide to the blue clam','crownClam'];
  const plan=planGoal(s);
  if (plan) return plan;
  switch (s.phase) {
    case 'reef': return s.z > offshore/2 ? ['Reach the offshore reef', 'launch'] : ['Dive to the offshore reef', 'reef'];
    case 'watch': return ['Dive into the kelp forest', 'wild'];
    case 'return': return s.z < offshore/2 ? ['Return to the beach', 'mooring'] : ['Head back to camp', 'shore'];
    case 'bait': return ['Scavenge bait in the tide wrack', 'bait'];
    case 'fish': return [s.bait ? 'Cast from the shore' : 'Choose bait for your pole', 'fish'];
    case 'line': return [fishingTitle[s.line.stage],null];
    case 'filleting': return ['Filleting the catch',null];
    case 'caught': return ['Prepare your catch at camp', 'fire'];
    case 'prepared': return ['Grill the fish over the fire', 'fire'];
    case 'grilling': return ['Let the fish cook', 'fire'];
    case 'meal': return s.campTime!==null ? ['Eat the grilled fish','fire'] : s.water ? ['Eat by the fire at sunset', 'fire']
      : waterGoal(s);
    case 'done': return ['Sunset on the beach', null];
    case 'farm': {
      const bearingTarget=chartTarget(s,offshore);
      if (bearingTarget) {
        return [bearingTarget===s.chart.waypoint ? 'Head toward '+chartSites[bearingTarget].label
          : bearingTarget==='launch' ? 'Take the skiff offshore' : 'Take the skiff back to the bay',bearingTarget];
      }
      const kelp = farmObjective(s);
      const oysters = oysterObjective(s);
      const fishery = fishPenObjective(s);
      const delivery = dockObjective(s);
      const crew = crewObjective(s);
      const constructionDue=(s.farm.rack==='unbuilt' && s.farm.fresh>=kelpBatch) || (s.farm.bed==='unbuilt' && s.farm.order==='standing' && s.farm.seed);
      const kelpIsWaiting = !constructionDue && (!kelp[1] || kelp[1] === 'wild');
      const activeFarm = (s.oysters.kit ? oysters : null) ?? (s.fishery.kit ? fishery : null);
      const tracked=s.trackedJob ? farmJobs(s).find(job=>job.id===s.trackedJob)?.where : null;
      const goal = tracked ?? activeFarm ?? (s.dock.built ? delivery : null)
        ?? (s.crew.housed ? crew : null)
        ?? (kelpIsWaiting ? oysters ?? fishery ?? delivery ?? crew : null) ?? kelp;
      if (goal[1] === 'wild' && s.z > offshore/2) return ['Reach the wild kelp grounds', 'launch'];
      if (goal[1]) {
        const remote=workshop.site(s,goal[1]).z<offshore/2;
        if (remote && s.z>=offshore/2) return ['Take the skiff offshore','launch'];
        if (!remote && s.z<offshore/2) return ['Return to the farm at camp','mooring'];
      }
      return goal;
    }
  }
}

export function farmHint(s) {
  const f = s.farm;
  if (s.passage) return '';
  if (s.phase==='reef' && s.z>offshore/2 && s.still==='working') return stillHint(s);
  if (s.phase === 'reef') return s.z > offshore/2
    ? 'A shore buyer wants 2 dried kelp. The skiff can take you 1 km out.'
    : 'Dive toward the diamond. Wild kelp grows along the deep shelf.';
  if (s.phase === 'watch') return 'Look down and swim beyond the reef to the golden fronds at 26 m.';
  if (s.phase === 'return' && s.z < offshore/2) return 'Surface near the skiff for the ride back.';
  if (s.phase !== 'farm') return null;
  if (s.boat.aboard) {
    return s.boat.grounded ? 'Shallow water or dock ahead. Back up or turn.' : 'Move up to accelerate, sideways to steer, down to reverse.';
  }
  const active = objective(s)[1];
  if (s.farm.rack==='unbuilt' && s.farm.fresh>=kelpBatch && !active) return 'Pick Drying rack to locate driftwood and flax.';
  if (s.farm.bed==='unbuilt' && s.farm.order==='standing' && s.farm.seed && !active) return 'Gather supplies or buy a finished bed in Build.';
  if (s.trackedJob==='solar' && !s.dryer.built) return 'Gather supplies and buy the electronics, or order a finished cabinet.';
  if (active==='fieldCamp') return 'The work skiff reaches the cay. Leave it in shallow water and walk ashore.';
  if (s.chart.waypoint && active===chartTarget(s,offshore)) return chartSites[active].note;
  if (active==='fins' || active==='tank') return 'Long fins shorten swims. A reserve bottle adds 40 seconds underwater.';
  if (active==='headlamp') return 'A hands-free lamp lights nearby rock and gear on deeper or night dives.';
  if (s.trackedJob && active==='mooring') return 'Surface near the skiff for the ride back.';
  if (s.trackedJob==='oysters' && s.oysters.rack==='growing' && active==='oysterRack') return oysterStatus(s.oysters);
  if (s.trackedJob==='fish' && s.fishery.pen==='growing' && active==='fishPen') return fishPenStatus(s.fishery);
  const activityHint = oysterHint(s,active) || fishPenHint(s,active) || dockHint(s,active)
    || crewHint(s,active) || potHint(s,active) || musselHint(s,active) || saltHint(s,active) || dulseHint(s,active)
    || surveyHint(s,active) || dryerHint(s,active);
  if (activityHint) return activityHint;
  if (s.trackedJob==='secondRope' && canExpand(f)) {
    if (f.seed) return 'Dive to the bed. Two ropes yield 4 kelp per full cut.';
    if (f.wild!=='ready') return 'Wild kelp returns in '+Math.ceil(kelpTiming.wild-f.wildTime)+' s.';
    return 'Cut one more wild stand offshore for a spare seed.';
  }
  const [, target] = farmObjective(s);
  if (target === 'wild') return s.z > offshore/2 ? 'Take the skiff back to the offshore reef.' : 'Dive to 26 m inside the kelp forest.';
  if (target === 'bed') {
    if (f.bed==='unbuilt') return 'Swim over the frame, then dive to lash the ropes.';
    if (f.bed !== 'ready') return 'Dive and tie wild seed to the shallow bed.';
    if (fullBedIn(f)) return 'Cut 2 now or wait '+Math.ceil(fullBedIn(f))+' s for 4.';
    return 'Cut '+bedYield(f)+' fresh kelp. The ropes regrow in 24 s.';
  }
  if (target === 'rack') return 'The shore rack holds 2 kelp at a time.';
  if (f.order === 'offered') return 'The next order is optional. A bed brings the harvest closer to camp.';
  if (f.dried >= kelpBatch && f.cooldown > 0) return 'Pickup opens in ' + Math.ceil(f.cooldown) + ' s.';
  if (target === 'order') return 'Bring 2 dried kelp to the buyer’s board.';
  if (s.crew.shift && s.crew.shiftTask==='kelp') return 'Fresh kelp reaches the crew crate in '+Math.ceil(s.crew.shift)+' s.';
  if (f.rack === 'drying') return f.rackCrop==='dulse'
    ? 'Ready in ' + Math.ceil(dulseHangSeconds-f.dryTime) + ' s.'
    : 'Sleep in your bag or collect the kelp after sunrise.';
  if (f.bed === 'growing') return 'Full crop in ' + Math.ceil(fullBedIn(f)) + ' s. Explore while it grows.';
  return 'Wild kelp returns in ' + Math.max(1, Math.ceil(kelpTiming.wild - f.wildTime)) + ' s.';
}

export function farmStatus(s) {
  const { fresh, dried, seed, deliveries, coins, order, cooldown } = s.farm;
  const stores=[s.farm.crownClams ? 'Crown clam ×'+s.farm.crownClams : '',
    s.farm.razorClams ? 'Razor clam ×'+s.farm.razorClams : '',
    s.bucket ? 'Seawater ×1' : '',s.saltHouse.salt ? 'Salt ×'+s.saltHouse.salt : ''].filter(Boolean).join(' · ');
  if (s.dining) return '';
  if (!fresh && !dried && !seed && !deliveries) return [stores,coins ? coins+' coins' : ''].filter(Boolean).join(' · ');
  const crabs=s.crabPot.stock ? potStatus(s.crabPot) : '';
  const mussels=s.mussels.stock ? musselStatus(s.mussels) : '';
  const cargo = [`Kelp ${fresh} fresh · ${dried} dried · ${seed} seed`, oysterStatus(s.oysters),
    stores, fishPenStatus(s.fishery), crabs, mussels, dockStatus(s.dock), crewStatus(s)].filter(Boolean).join(' · ');
  return order === 'standing' && cooldown > 0
    ? cargo + ` · Pickup in ${Math.ceil(cooldown)} s`
    : (coins ? cargo + ` · ${coins} coins` : cargo);
}

function say(s, message) {
  s.notice = message;
  s.noticeTime = 3.6;
}

function kelpAction(s) {
  const f = s.farm;
  if (s.wet) {
    if (s.y > -0.47 || f.harvestPending) return [];
    const options = [];
    if (s.reef && f.wild==='ready' && s.z<offshore-40 && s.y<-15) {
      for (const stand of kelpStands) {
        if (distance(s,stand)<2.8) options.push({id:'wild',position:stand,label:'Cut wild kelp'});
      }
    }
    if (f.bed === 'empty' && f.seed) options.push({ id: 'bed', label: 'Seed kelp bed' });
    if (f.bed === 'ready' && !(s.crew.shift && s.crew.shiftTask==='kelp')) {
      options.push({ id: 'bed', label: 'Cut '+bedYield(f)+' kelp & regrow' });
    }
    if (canExpand(f) && f.seed && !(s.crew.shift && s.crew.shiftTask==='kelp')) {
      options.push({ id:'secondRope', label:'Plant second rope · 1 seed' });
    }
    return options;
  }
  const options = [];
  if (!s.salvaged) options.push({id:'crate',label:'Unpack 1 wood + 1 cord'});
  for (const node of Object.values(workshop.nodes)) {
    if (distance(s,node)>2.8 || !workshop.available(s,node)) continue;
    const label=node.kind==='cord' ? 'Strip flax · 2 cord' : node.kind==='wood' ? 'Gather 2 driftwood' : 'Gather 2 stone';
    options.push({id:node.id,label,position:node});
  }
  if (f.rack === 'empty' && f.fresh >= kelpBatch) options.push({ id: 'rack', label: 'Hang fresh kelp' });
  if (f.rack === 'ready' && f.rackCrop!=='dulse') options.push({ id: 'rack', label: 'Collect dried kelp' });
  if (f.order === 'offered') options.push({ id: 'order', label: 'Accept recurring kelp order' });
  else if (f.dried >= kelpBatch && f.cooldown <= 0) options.push({ id: 'order', label: 'Deliver dried kelp' });
  return options;
}

export function actions(s) {
  if (s.sleep || s.passage || s.phase==='filleting') return [];
  if (s.phase==='line') return lineActions(s.line);
  if (s.dining) return s.served ? [{ id: 'continue', label: 'Get up' }] : [];
  if (s.boat.aboard) return [boatOption(s)];
  const ghost=workshop.preview(s);
  if (ghost) return [{id:'place',label:ghost.cost ? 'Place · '+ghost.cost+' coins' : 'Place',disabled:!!ghost.issue}];
  const sleepHere=s.campTime !== null && (s.campTime>=dusk || s.campTime<dawn ||
    (s.farm.rack==='drying' && s.farm.rackCrop!=='dulse'));
  const options = kelpAction(s).concat(oysterOptions(s),fishPenOptions(s),dockOptions(s),crewOptions(s),gearOptions(s),
    potOptions(s),musselOptions(s),saltOptions(s),dulseOptions(s),surveyOptions(s),dryerOptions(s),fieldCampOptions(s,sleepHere));
  const skiff=boatOption(s);
  if (skiff) options.push(skiff);
  if (nearSleeper(s) && !s.gathered.crownClam && !s.stir && distance(s,places.crownClam)<2.1) {
    options.push({id:'crownClam',label:'Lift crown clam'});
  }
  if (s.y > -.14) {
    const harbour=s.z<offshore/2 ? places.mooring : places.launch;
    if (distance(s.boat,harbour)>3) options.push({id:'recallSkiff',position:harbour,label:'Call skiff here'});
    options.push({ id: 'launch', label: 'Cross to reef' },
      { id: 'mooring', label: 'Cross to camp' });
  }
  if (!s.wet) {
    if (s.farm.crownClams) options.push({id:'sellClams',position:places.oysterTrade,
      label:'Sell crown clam'+(s.farm.crownClams>1 ? 's' : '')+' · '+s.farm.crownClams*clamPrice+' coins'});
    if (sleepHere) {
      options.push({ id: 'sleep', label: 'Sleep until dawn' });
    }
    if (s.phase === 'bait') options.push({ id: 'bait', label: 'Scavenge bait' });
    if (s.phase === 'farm' && !s.campMeal && !s.crew.rationLeft) options.push({id:'fish', label:'Fish again'});
    if (s.phase === 'fish' && s.bait) options.push({ id: 'fish', label: 'Ready rod' });
    if (s.phase === 'fish' && s.campTime!==null) options.push({id:'putAway',position:s,label:'Put rod away'});
    if (s.phase === 'caught') options.push({ id: 'fire', label: 'Prepare fish' });
    if (s.phase === 'prepared') options.push({ id: 'fire', label: 'Grill fish' });
    if (s.phase === 'meal' && (s.water || s.campTime!==null)) {
      options.push({ id:'fire', label:s.campTime===null ? 'Eat at sunset' : 'Eat grilled fish' });
    }
    if (s.phase === 'farm') {
      if (s.campMeal==='ready') options.push({ id: 'campMeal', label: 'Eat warm seafood' });
      if (!s.campMeal && !s.crew.rationLeft && s.hunger>=.24 && (s.fishery.stock>0 || s.oysters.stock>=2)) {
        options.push({ id:'campMeal', label: s.fishery.stock>0 ? 'Cook 1 bream' : 'Cook 2 oysters' });
      }
    }
    if (s.still==='ready') options.push({id:'still',label:'Collect & drink'});
    if (!s.bucket && (s.still==='empty' || s.still==='collected')) options.push({id:'still',label:'Mark the surf'});
    if (s.bucket) options.push({id:'still',label:'Pour seawater into still'});
  }
  if ((s.still==='empty' || s.still==='collected') && !s.bucket && s.y>-.14 &&
      Math.abs(s.x)<25 && s.z<=coast(s.x)+.40 && s.z>=coast(s.x)-3 &&
      !(s.dock.built && dockHeight(s.x,s.z)!==null)) {
    options.push({id:'seawater',label:'Fill seawater bucket',position:s});
  }

  const nearby=options.map(option => {
    const target = option.position ?? workshop.site(s,option.id);
    const range = distance(s, target);
    const angle = Math.abs(turn(bearing(s, target) - s.yaw));
    return { ...option, range, angle, elevation: Math.abs(target.y - s.y) };
  }).filter(option => option.range < 2.8 && (!s.wet || option.elevation < 1.7)
    && (option.range < 0.85 || option.angle < 0.74
    || (option.id === 'fish' && Math.abs(s.yaw) < 0.6)))
    .sort((a, b) => a.range + a.angle - b.range - b.angle);
  if (s.project) return nearby.filter(o=>workshop.nodes[o.id] || o.id==='crate');
  if (nearSleeper(s)) nearby.push({id:'glide',label:s.gliding ? 'Swim normally' : 'Glide'});
  const sale=nearby.findIndex(o=>o.id==='sellClams');
  if (sale>0) nearby.unshift(...nearby.splice(sale,1));
  const record=surveyRecordOption(s);
  if (record) nearby.unshift(record);
  const cut=nearby.findIndex(o=>o.id==='wild');
  if (cut>=0) return nearby.filter((o,i)=>o.id!=='wild' || i===cut);
  return nearby;
}

function harvestKelp(s, plot) {
  const f = s.farm;
  f.harvestAt = s.elapsed;
  f.harvestPlot = plot;
  f.harvestPending = true;
  if (plot === 'wild') {
    f.wild = 'regrowing';
    f.wildTime = 0;
  } else {
    f.pendingYield = cutBed(f);
  }
}

function useKelpBed(s) {
  const f = s.farm;
  if (f.bed === 'empty') {
    f.seed -= 1;
    f.bed = 'growing';
    f.growTime = 0;
    say(s, 'Kelp seeded. It grows while you explore.');
  } else {
    harvestKelp(s, 'bed');
  }
}

function useDryingRack(s) {
  const f = s.farm;
  if (f.rack === 'empty') {
    f.fresh -= kelpBatch;
    f.rack = 'drying';
    f.rackCrop='kelp';
    f.dryTime = 0;
    say(s, 'Kelp on the rack · Ready at dawn');
  } else {
    f.dried += kelpBatch;
    f.rack = 'empty';
    f.dryTime = 0;
    say(s, 'Collected 2 dried kelp');
  }
}

function useKelpOrder(s) {
  const f = s.farm;
  if (f.order === 'offered') {
    f.order = 'standing';
    say(s, 'Recurring order accepted · 2 dried kelp per pickup');
    return;
  }
  f.dried -= kelpBatch;
  f.deliveries += 1;
  const trial = f.order === 'trial';
  const pay = trial ? 6 : 8;
  f.coins += pay;
  if (trial) {
    f.order = 'offered';
    say(s, 'Trial delivered · 6 coins · Shallow kelp bed unlocked');
  } else {
    f.cooldown = kelpTiming.repeat;
    say(s, canExpand(f) && f.deliveries===2 ? 'Paid 8 coins · Track Second rope in Farm to double your crop'
      : 'Delivery paid · 8 coins. The next pickup is in 30 s.');
  }
}

function advanceKelp(s, delta = tick) {
  const f = s.farm;
  if (f.harvestPending && s.elapsed-f.harvestAt >= kelpTiming.harvest) {
    f.harvestPending = false;
    const amount = f.pendingYield ?? kelpBatch;
    f.fresh += amount;
    // Older saves can have a cut in progress with the bed already emptied.
    if (f.harvestPlot === 'wild' || f.bed === 'empty') {
      f.seed += 1;
      if (f.harvestPlot==='wild' && !s.gathered.goldTip) {
        s.gathered.goldTip=true;
        f.goldTips++;
        say(s,'2 kelp · 1 seed · Golden kelp tip for auction');
      } else say(s, 'Harvested 2 fresh kelp and 1 seed');
    } else {
      say(s, 'Cut '+amount+' kelp · New fronds growing');
    }
    f.pendingYield = null;
  }
  f.cooldown = Math.max(0, f.cooldown - delta);
  if (f.wild === 'regrowing' && (f.wildTime = Math.min(kelpTiming.wild, f.wildTime + delta)) >= kelpTiming.wild) f.wild = 'ready';
  if (f.rack !== 'drying') return;
  const dulse=f.rackCrop==='dulse';
  if (dulse) f.dryTime=Math.min(dulseHangSeconds,f.dryTime+delta);
  const untilDawn=(dawn-s.campTime+day)%day || day;
  if (dulse ? f.dryTime>=dulseHangSeconds : s.campTime!==null && delta>=untilDawn) {
    f.rack = 'ready';
    say(s,f.rackCrop==='dulse' ? 'The dulse is dry and ready to collect' : 'The kelp is dry and ready to collect');
  }
}

function act(s, id) {
  if (!id) return;
  const action=actions(s).find(option=>option.id===id && !option.disabled);
  if (!action) return;
  if (id===s.buildPlan || (s.buildPlan==='findStill' && (id==='still' || id==='crewWater')) ||
      (s.buildPlan==='still' && id==='crewWater') ||
      (s.buildPlan==='solarDryer' && id.startsWith('solar')) || (s.buildPlan==='rack' && id==='dulseDry') ||
      (s.buildPlan==='bed' && id==='secondRope')) s.buildPlan='';
  if (id==='glide') {
    s.gliding=!s.gliding;
  } else if (id==='crownClam') {
    s.gathered.crownClam=s.elapsed;
    s.farm.crownClams++;
    say(s,'Crown clam secured · Shellfish buyer pays '+clamPrice+' coins');
  } else if (id==='sellClams') {
    const pay=s.farm.crownClams*clamPrice;
    s.farm.coins+=pay;
    s.farm.crownClams=0;
    say(s,'Crown clam sale · +'+pay+' coins');
  } else if (id==='place') {
    say(s,workshop.place(s));
  } else if (workshop.nodes[id]) {
    say(s,workshop.gather(s,workshop.nodes[id]));
  } else if (id==='crate') {
    s.salvaged=true;
    s.stock.wood++;
    s.stock.cord++;
    say(s,'Unpacked 1 wood and 1 cord');
  } else if (id==='recallSkiff') {
    const target=s.z<offshore/2 ? places.mooring : places.launch;
    s.boat={...newBoat(target),launched:true,heading:target===places.mooring ? Math.PI : 0};
    say(s,'Skiff moored at the landing');
  } else if (id==='driveSkiff' || id==='boardSkiff') {
    s.buildPlan='';
    say(s,enterBoat(s));
  } else if (id==='leaveSkiff') {
    say(s,leaveBoat(s,ground));
  } else if (id === 'sleep') {
    s.sleep = tick;
  } else if (id === 'oysterTrade' || id === 'oysterRack') {
    say(s, useOysters(s,id));
  } else if (id === 'fishTrade' || id === 'fishPen') {
    say(s, useFishPen(s,id));
  } else if (id === 'dock' || id === 'cooler' || id === 'seafoodOrder' || id === 'musselBox') {
    say(s, useDock(s,id));
  } else if (id === 'bunk' || id === 'recruit' || id === 'crewTask' || id === 'crewStores' || id === 'crewHarvest' ||
      id==='crewMeal' || id==='crewWater') {
    say(s, useCrew(s,id));
  } else if (id === 'fins' || id === 'tank' || id==='headlamp') {
    say(s, fitGear(s,id));
  } else if (id === 'crabTrade' || id === 'crabBait' || id === 'crabPot') {
    say(s, usePot(s,id));
  } else if (id === 'musselSource' || id === 'musselLine') {
    say(s, useMussels(s,id));
  } else if (id==='saltTray' || id==='curingFrame' || id==='saltOrder') {
    say(s,useSalt(s,id));
  } else if (id==='dulseSource' || id==='dulseBed' || id==='dulseDry' || id==='dulseTrade') {
    say(s,useDulse(s,id));
  } else if (id==='surveyBoard' || id==='surveyRecord' || id==='fieldNotes') {
    say(s,useSurvey(s,id));
  } else if (id==='solarDryer' || id==='solarKelp' || id==='solarDulse' || id==='solarPause') {
    say(s,useDryer(s,id));
  } else if (id==='fieldCamp') {
    if (s.fieldCamp.built) s.sleep=tick;
    else say(s,buildFieldCamp(s));
  } else if (id === 'campMeal') {
    if (s.campMeal==='ready') {
      s.campMeal='';
      s.mealKind='';
      s.hunger=0;
      say(s,'A warm seafood meal refilled hunger');
    } else {
      s.mealKind=s.fishery.stock>0 ? 'bream' : 'oysters';
      if (s.mealKind==='bream') s.fishery.stock--;
      else s.oysters.stock-=2;
      s.campMeal='cooking';
      s.mealHeat=0;
      say(s,'Seafood cooking over the campfire');
    }
  } else if (id === 'launch' || id === 'mooring') {
    s.buildPlan='';
    s.passage = tick;
    s.destination = id === 'launch' ? 'mooring' : 'launch';
  } else if (id === 'wild') {
    s.farm.cutStand=kelpStands.indexOf(action.position);
    harvestKelp(s, 'wild');
    if (s.phase === 'reef' || s.phase === 'watch') s.phase = 'return';
  } else if (id === 'bed') {
    useKelpBed(s);
  } else if (id === 'secondRope') {
    s.farm.seed--;
    s.farm.secondTime=0;
    if (s.trackedJob==='secondRope') s.trackedJob='kelp';
    say(s,'Second rope seeded · A full cut gives 4 kelp');
  } else if (id === 'rack') {
    useDryingRack(s);
  } else if (id === 'order') {
    useKelpOrder(s);
  } else if (id === 'bait') {
    s.phase = 'fish';
    say(s, 'Found shore shrimp and sandworms');
  } else if (id === 'fish' && s.phase==='farm') {
    s.phase='fish';
    s.fish='';
    s.noticeTime=0;
  } else if (id === 'putAway') {
    s.phase='farm';
  } else if (id === 'fish') {
    s.cast = 0;
    s.line=tackle();
    s.noticeTime = 0;
    s.phase = 'line';
  } else if (id==='seawater') {
    s.bucket=true;
    if (!s.buildPlan) s.buildPlan='still';
    say(s,'Bucket full · Pour it into the solar still');
  } else if (id === 'still') {
    if (!s.bucket && s.still!=='ready') {
      s.buildPlan='still';
      say(s,'Wade into the surf to collect seawater');
    } else if (s.bucket) {
      s.bucket=false;
      s.still='working';
      s.distill=0;
      say(s,sunlight(s) ? 'Still filled · '+stillSeconds+' s of sunlight. Explore while it works.' : 'Still filled · Starts at dawn');
    } else {
      s.still = 'collected';
      s.distill=0;
      s.water = true;
      s.thirst = 0;
      say(s, 'Fresh water collected and drunk');
    }
  } else if (id === 'fire') {
    if (s.phase === 'caught') {
      s.phase = 'filleting';
      s.prepTime=0;
      s.noticeTime=0;
    } else if (s.phase === 'prepared') {
      s.phase = 'grilling';
      s.cook = 0;
      s.noticeTime = 0;
    } else if (s.campTime!==null) {
      s.hunger=0;
      s.phase='farm';
      say(s,'Grilled '+s.fish.toLowerCase()+' · Hunger refilled');
    } else {
      s.dining = tick;
      s.noticeTime = 0;
    }
  }
}

function updateDaylight(s) {
  const time = s.campTime;
  s.night = time < dawn ? clamp((dawn-time)/28,0,1) : clamp((time-dusk)/25,0,1);
  s.sunset = time < dawn+38 ? clamp(1-(time-dawn)/38,0,1)*.74 : clamp((time-dusk+42)/42,0,1);
}

export function advance(s, input) {
  if (input.action==='cancelBuild') s.project=null;
  if (input.action==='rotateBuild' && s.project) s.project.angle=turn(s.project.angle+Math.PI/6);
  if (input.toggleLamp && lampAvailable(s)) s.gear.lampOn=!s.gear.lampOn;
  s.survey.focus=input.surveyTarget || '';
  s.elapsed += tick;
  s.noticeTime = Math.max(0, s.noticeTime - tick);
  const result=tickAuction(s,tick);
  if (result) say(s,result);
  if (input.shift!==undefined) {
    const assignment=assignCrew(s,input.shift);
    if (assignment) say(s,assignment);
  }
  if (!s.sleep) distil(s,tick);
  advanceKelp(s);
  if (tickDulse(s.dulse,tick)) say(s,'Dulse is ready to trim');
  const crewNotice=advanceFarmWork(s,tick);
  if (crewNotice) say(s,crewNotice);
  const teamNotice=advanceTeam(s,tick);
  if (teamNotice) say(s,teamNotice);
  if (growFishPen(s.fishery,tick)) say(s,'Sea bream are ready to net');
  if (chillSeafood(s.dock,tick)) say(s,'The mixed seafood box is chilled');
  if (soakPot(s.crabPot,tick)) say(s,'The crab pot is ready');
  if (s.night<.35 && drySalt(s.saltHouse,tick)) say(s,'Sea salt is ready to rake');
  if (cureBream(s.saltHouse,tick)) say(s,'Cured bream is ready to pack');
  const dryerNotice=runDryer(s,tick,s.campTime>=dawn && s.campTime<dusk && s.night<.35);
  if (dryerNotice) say(s,dryerNotice);
  if (s.passage) {
    const before = s.passage;
    s.passage += tick;
    if (before < passageDuration / 2 && s.passage >= passageDuration / 2) {
      const target = places[s.destination];
      s.boat={...newBoat(target),launched:true,heading:s.destination==='mooring' ? Math.PI : 0};
      s.x = target.x;
      s.z = target.z + (s.destination === 'mooring' ? -2.4 : 2.4);
      s.y = .52;
      s.yaw = s.destination === 'mooring' ? 0 : Math.PI;
      s.pitch = -.08;
      s.wet = true;
      s.air = airCapacity(s);
      if (s.destination === 'launch' && s.phase === 'watch') s.phase = 'return';
    }
    if (s.passage >= passageDuration) s.passage = 0;
    return;
  }
  if (s.sleep) {
    const before = s.sleep;
    s.sleep += tick;
    if (before < sleepDuration / 2 && s.sleep >= sleepDuration / 2) {
      const skipped = (dawn-s.campTime+day)%day || day;
      const staffed=Object.keys(s.crew.team).length>0;
      let overnight=staffed ? '' : tickAuction(s,skipped);
      distil(s,Math.min(skipped,dusk-s.campTime));
      advanceKelp(s, skipped);
      s.campTime = dawn;
      s.gathered={};
      tickDulse(s.dulse,skipped);
      // When the cabinet can empty the crate mid-sleep, keep its timing in
      // lockstep with the diver so both see the same stock as during play.
      if (staffed || s.crew.hired && s.dryer.mode==='kelp') {
        for (let left=skipped; left>0; left-=tick) {
          const step=Math.min(left,tick);
          if (staffed) overnight=tickAuction(s,step) || overnight;
          advanceFarmWork(s,step);
          if (staffed) {
            advanceTeam(s,step);
            growFishPen(s.fishery,step);
            chillSeafood(s.dock,step);
          }
          runDryer(s,step,false);
        }
      } else {
        advanceFarmWork(s,skipped);
        runDryer(s,skipped,false);
      }
      if (!staffed) {
        growFishPen(s.fishery,skipped);
        chillSeafood(s.dock,skipped);
      }
      soakPot(s.crabPot,skipped);
      cureBream(s.saltHouse,skipped);
      updateDaylight(s);
      say(s, overnight || (s.farm.rack==='ready' && s.farm.rackCrop==='kelp' ? 'Dawn · Collect dried kelp at the rack' : 'Dawn at camp'));
    }
    if (s.sleep >= sleepDuration) s.sleep = 0;
    return;
  }
  if (s.dining) {
    if (s.served && input.action === 'continue') {
      s.dining = 0;
      s.phase = 'farm';
      s.campTime = dusk;
      say(s, 'Sleep in your bag until dawn, or stay up');
      return;
    }
    s.yaw += turn(sunYaw - s.yaw) * 2.8 * tick;
    s.pitch += (0.045 - s.pitch) * 2.8 * tick;
    s.sunset = Math.min(1, s.sunset + tick / 2);
    if (!s.served) {
      s.dining += tick;
      if (s.dining > 2.5) {
        s.served = true;
        s.phase = 'done';
        s.hunger = 0;
      }
    }
    return;
  }
  if (s.campTime !== null) {
    if (s.campTime<dawn && s.campTime+tick>=dawn) s.gathered={};
    s.campTime = (s.campTime + tick) % day;
    updateDaylight(s);
  }
  // An eight-hour reserve per meal/drink. No exertion drains or empty-meter penalties.
  const need = tick * 3 / day;
  s.hunger = Math.min(1, s.hunger + need);
  s.thirst = Math.min(1, s.thirst + need);
  s.yaw = turn(s.yaw + input.yaw);
  s.pitch = clamp(s.pitch + input.pitch, -1.35, 1.35);
  if (s.phase==='filleting') {
    s.prepTime+=tick;
    if (s.prepTime>=filletDuration) {
      s.phase='prepared';
      say(s,'Fish filleted and ready to grill');
    }
    return;
  }
  if (s.boat.aboard) {
    driveBoat(s,input,tick,ground,dockHeight);
    s.air=Math.min(airCapacity(s),s.air+22*tick);
    act(s,input.action);
    checkChart(s,places);
    return;
  }

  const anchored = s.phase === 'line';
  // Manual look always releases aim. Ease toward nearby useful objects, never reef wildlife.
  s.freeLook = input.looking || input.yaw || input.pitch ? 0.55 : Math.max(0, s.freeLook - tick);
  if (!s.freeLook && !anchored) {
    const id=objective(s)[1];
    const target=id==='workBoat' ? workBoatPlace(s) : workshop.site(s,id);
    if (target && target !== places.shore && target !== places.reef && !s.wet && !input.right && !input.forward) {
      const gap = distance(s, target);
      const angle = turn(bearing(s, target) - s.yaw);
      if (gap > 0.6 && gap < 4.5 && Math.abs(angle) < 0.63) {
        s.yaw += angle * 3 * tick;
      }
    }
  }
  if (anchored && !input.yaw && !input.pitch) {
    s.yaw += turn(-s.yaw) * 4 * tick;
    s.pitch += (-0.18 - s.pitch) * 4 * tick;
  }
  const effort=Math.hypot(input.right,input.forward,input.vertical);
  const glide=s.gliding && nearSleeper(s) ? .5/Math.max(1,effort) : 1;
  const swimSpeed=(s.gear.fins ? 4.65 : 3.55)*glide;
  const scale = (s.wet ? swimSpeed : 3.9) * tick / Math.max(1, Math.hypot(input.right, input.forward));
  if (!anchored) {
    // The resting view tilts slightly down. Swim level there, then follow the
    // sightline. Explicit depth controls and automatic surfacing take priority.
    const tilt = s.wet && !s.surfacing && !input.vertical
      ? s.pitch * clamp((Math.abs(s.pitch) - .105) / .16, 0, 1) : 0;
    const forward = input.forward * Math.cos(tilt);
    const previousDeck=s.dock.built ? dockHeight(s.x,s.z) : null;
    s.x += (Math.cos(s.yaw) * input.right - Math.sin(s.yaw) * forward) * scale;
    s.z -= (Math.sin(s.yaw) * input.right + Math.cos(s.yaw) * forward) * scale;
    const deck=s.dock.built ? dockHeight(s.x,s.z) : null;
    const stepOntoDeck=deck !== null && (!s.wet || (previousDeck === null && s.y >= .29));
    let floor=stepOntoDeck ? Math.max(ground(s.x,s.z),deck) : swimFloor(s.x,s.z);
    if ((s.ambushAt===undefined || s.elapsed-s.ambushAt<2.8) && Math.abs(s.z-den.z)<6) {
      const r=Math.hypot((s.x-den.x)/8,(s.z-den.z)/5.5);
      if (r<1) floor=Math.max(floor,den.y+2.85*Math.sqrt(1-r*r));
    }
    s.wet=floor < -.58;
    if (s.wet) {
      const vertical = s.surfacing ? 4.4 : input.vertical * (s.gear.fins ? 4.1 : 3.7)*glide;
      const ceiling=deck===null ? .54 : deck-.14;
      s.y = clamp(s.y + vertical * tick + input.forward * Math.sin(tilt) * scale,
        Math.min(ceiling, floor + 0.78), ceiling);
    } else {
      s.y += (floor + 1.58 - s.y) * 0.24;
    }
  }

  if (s.wet && s.y < -0.12) {
    s.air -= tick;
    if (s.air < 8 && !s.surfacing) {
      s.surfacing = true;
      say(s, 'Low air · Swimming up for a breath');
    }
  } else {
    s.air = Math.min(airCapacity(s), s.air + 22 * tick);
    if (s.air > 30) s.surfacing = false;
  }

  if ((s.phase === 'reef' || s.revealTime === undefined) && distance(s, places.reef) < 23 && s.y < -3.5) {
    s.reef = true;
    if (s.phase === 'reef') s.phase = 'watch';
    s.revealTime = s.elapsed;
  }
  wakeTrench(s,effort*glide);
  if (!s.sighting && (s.ambushAt===undefined || s.elapsed-s.ambushAt>13)
      && s.revealTime !== undefined && s.y < -3.5 && distance(s, places.reef) < 52) {
    const giant = encounter(s.elapsed - s.revealTime);
    const vertical = giant && Math.atan2(giant.y - s.y, distance(s, giant));
    if (giant?.kind==='hunter' && distance(s,giant)<45 && Math.abs(turn(bearing(s, giant) - s.yaw)) < 0.28
        && Math.abs(vertical - s.pitch) < 0.38) {
      s.sighting = true;
      say(s, 'The leviathan slips past the drop-off');
    }
  }
  if ((s.phase === 'return' || s.phase === 'watch') && !s.wet && distance(s, places.shore) < 16) {
    s.phase = 'bait';
    say(s, 'First mission · Scavenge bait');
  }
  if (s.phase === 'fish' && Object.hasOwn(baits, input.bait)) s.bait = input.bait;
  if (s.phase === 'line') {
    s.cast += tick;
    const result=fishStep(s.line,input,tick,s.bait);
    if (result==='landed') {
      s.fish=baits[s.bait];
      s.phase='caught';
      say(s,'Caught a '+s.fish.toLowerCase());
    } else if (result) {
      s.phase='fish';
      say(s,result==='snap' ? 'Line snapped · Cast again with the same bait' :
        result==='cancel' ? 'Line retrieved' : 'Fish got away · Bait saved');
    }
  }
  if (s.phase === 'grilling') {
    s.cook += tick;
    if (s.cook >= 4) {
      s.phase = 'meal';
      say(s, 'Dinner is ready');
    }
  }
  if (s.campMeal==='cooking') {
    s.mealHeat+=tick;
    if (s.mealHeat>=5) {
      s.campMeal='ready';
      say(s,'Seafood at the fire is ready');
    }
  }
  act(s, input.action);
  checkChart(s,places);
  if (s.phase === 'meal' && s.campTime===null) s.sunset = Math.min(1, s.sunset + tick / 12);
}

