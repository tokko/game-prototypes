import { cutOysterBatch, growOysters, oysterBatch, oysterGrowthLeft } from './oysters.js';
import { cutMussels, growMussels, musselBatch, musselGrowthLeft } from './mussels.js';
import { bedPlanted, bedYield, cutBed, fullBedIn, growBed } from './kelp.js';

export const bunkPrice=9;
const provisionPrice=4;
export const wage=2;
const storageLimit=8;
export const oysterShiftSeconds=16;
export const musselShiftSeconds=27;
export const shiftLengths={ oysters:oysterShiftSeconds, mussels:musselShiftSeconds, kelp:20, pools:38 };
export const poolWork={ start:7.5, cycle:5.6, count:4 };
export const sunBreak={ leave:6, lie:8, rest:12, walk:16, back:18 };
const taskName=task=>task==='pools' ? 'tide pools' : task;
const kelpReturnSeconds=9;

export function startCrew() {
  return { housed:false, hired:false, assigned:false, assignment:'oysters', food:0, water:0, team:{},
    stock:0, musselStock:0, kelpStock:0, razorStock:0, baitStock:0, carriedKelp:0,
    rest:0, shift:0, shiftTask:'oysters', shifts:0, rationLeft:0, rationKind:'' };
}

function stored(c) {
  return c.stock+c.musselStock+c.kelpStock+c.razorStock+c.baitStock;
}

export function crewTasks(s) {
  const tasks=['oysters'];
  if (s.mussels.line==='growing' || s.mussels.line==='ready') tasks.push('mussels');
  if (bedPlanted(s.farm)) tasks.push('kelp');
  tasks.push('pools');
  return tasks;
}

function nextTask(s) {
  const tasks=crewTasks(s);
  return tasks[(tasks.indexOf(s.crew.assignment)+1)%tasks.length];
}

export function pantryOffer(c) {
  const chef=c.team.astrid?.active;
  const reserved=Number(!!c.rationLeft)+Number(['bream','crab','lobster'].includes(chef));
  const meals=c.food+3*reserved<=3 ? 3 : 0;
  const water=c.water<=3 ? 3 : 0;
  if (!meals && !water) return null;
  const price=meals && water ? provisionPrice : provisionPrice/2;
  const label=meals && water ? '3 meals + 3 water' : meals ? '3 meals' : '3 water';
  return { meals,water,price,label };
}

export function assignCrew(s,task) {
  const c=s.crew;
  if (s.phase!=='farm' || !c.hired || (task && !crewTasks(s).includes(task))) return '';
  c.assigned=!!task;
  if (task) c.assignment=task;
  if (!task) return c.shift ? 'Diver will pause after this trip' : 'Diver paused';
  return 'Diver assigned to '+taskName(task)+(c.shift ? ' after this trip' : '');
}

function crewBlock(s) {
  const c=s.crew;
  if (!c.assigned) return 'Paused';
  const isMussels=c.assignment==='mussels';
  const amount=c.assignment==='pools' ? 4 : c.assignment==='kelp' ? bedYield(s.farm) : isMussels ? musselBatch : oysterBatch;
  if (stored(c)+amount>storageLimit) return 'Collect the crate';
  if (!c.food && !c.water) return 'Needs food and water';
  if (!c.food) return 'Needs food';
  if (!c.water) return 'Needs water';
  if (s.farm.coins<wage) return 'Needs 2 coins for wages';
  if (c.assignment==='pools') return '';
  if (c.assignment==='kelp') return fullBedIn(s.farm) ? 'Waiting for kelp' : '';
  if (isMussels ? s.mussels.line!=='ready' : s.oysters.rack!=='ready') {
    return isMussels ? 'Waiting for mussels' : 'Waiting for oysters';
  }
  return '';
}

export function crewOptions(s) {
  if (s.phase !== 'farm' || s.wet || !s.dock.sales) return [];
  const c=s.crew;
  const options=[];
  if (!c.housed) {
    options.push({ id:'bunk', label:'Build diver bunk · 9 coins', disabled:s.farm.coins<bunkPrice });
  } else if (!c.hired) {
    options.push({ id:'recruit', label:'Hire Freja · Oyster diver' });
  } else {
    const task=nextTask(s);
    options.push({ id:'recruit', label:(c.assigned ? 'Pause diver' : 'Assign diver · '+taskName(c.assignment)) });
    if (task!==c.assignment) {
      options.push({ id:'crewTask', label:'Switch to '+taskName(task) });
    }
    const offer=pantryOffer(c);
    if (offer) {
      options.push({ id:'crewStores', label:'Stock '+offer.label+' · '+offer.price+' coins', disabled:s.farm.coins<offer.price });
    }
    if (offer?.meals && !c.rationLeft && !s.campMeal && (s.fishery.stock>0 || s.oysters.stock>=2)) {
      options.push({ id:'crewMeal', label:s.fishery.stock ? 'Cook crew rations from 1 bream' : 'Cook crew rations from 2 oysters' });
    }
    if (c.water<=3 && s.still==='ready') {
      options.push({ id:'crewWater', label:'Fill 3 crew bottles' });
    }
    if (stored(c)) {
      options.push({ id:'crewHarvest', label:'Collect crate · '+stored(c)+' items' });
    }
  }
  return options;
}

export function crewObjective(s,repeat=false) {
  if (!s.dock.sales) return null;
  const c=s.crew;
  if (!c.housed) return s.farm.coins>=bunkPrice ? ['Build a bunk for the oyster diver','bunk'] : null;
  if (!c.hired) return ['Meet Freja at the crew board','recruit'];
  if (c.shift && c.shiftTask==='pools' && c.shift>8 && !stored(c)) return ['Meet the diver at the tide pools','tidePools'];
  if (stored(c)) return ['Collect the crew’s harvest','crewHarvest'];
  if (!repeat && c.shifts) return null;
  if (c.shift) return [c.shiftTask==='pools' ? 'Diver returning from the pools' : 'Diver harvesting '+c.shiftTask,null];
  if (c.rest>sunBreak.leave) return [c.assigned || c.rest>sunBreak.rest ? 'Diver getting ready' : 'Diver on a beach break','sunMat'];
  if (!c.assigned) return ['Choose a shift in Farm or at the board','recruit'];
  if (!c.food || !c.water) return ['Stock the crew pantry','crewStores'];
  if (s.farm.coins<wage) return ['Earn 2 coins for the diver',null];
  return repeat ? [crewBlock(s) || 'Diver on duty',null] : null;
}

export function crewHint(s,target) {
  if (target==='tidePools') return 'Watch the sand beside her bait. Five feelers mean a sand striker.';
  if (target==='sunMat') return s.crew.assigned ? 'She’ll head out after her break.' : 'Choose a shift in Farm to call her back.';
  if (target==='bunk') return 'Build a dry place for the diver to sleep.';
  if (target==='recruit') return s.crew.hired ? 'A shift costs 2 coins, a meal and fresh water.'
    : 'Assign her to the tide pools or one of your crops.';
  if (target==='crewStores') return 'You can also cook meals at the fire and fill bottles at the still.';
  if (target==='crewMeal') return 'Cook farm seafood into three meals for the pantry.';
  if (target==='crewWater') return 'Fill three crew bottles with the next batch from the still.';
  if (target==='crewHarvest') return crateContents(s.crew);
  if (!target && s.trackedJob==='crew') {
    if (s.crew.shift) return 'Back in '+Math.ceil(s.crew.shift)+' s. Change the next trip in Farm.';
    return 'The diver waits without spending wages or provisions.';
  }
  return '';
}

export function useCrew(s,id) {
  const c=s.crew;
  if (id==='bunk') {
    s.farm.coins-=bunkPrice;
    c.housed=true;
    return 'Diver bunk built';
  }
  if (id==='recruit') {
    if (!c.hired) {
      c.hired=true;
      return 'Freja hired. Choose shifts and hire crew in Farm.';
    }
    return assignCrew(s,c.assigned ? '' : c.assignment);
  }
  if (id==='crewTask') return assignCrew(s,nextTask(s));
  if (id==='crewStores') {
    const offer=pantryOffer(c);
    if (!offer || s.farm.coins<offer.price) return '';
    s.farm.coins-=offer.price;
    c.food+=offer.meals;
    c.water+=offer.water;
    return 'Pantry stocked · '+offer.label;
  }
  if (id==='crewMeal') {
    c.rationKind=s.fishery.stock ? 'bream' : 'oysters';
    if (c.rationKind==='bream') s.fishery.stock--;
    else s.oysters.stock-=2;
    c.rationLeft=6;
    return 'Crew rations cooking over the campfire';
  }
  if (id==='crewWater') {
    c.water+=3;
    s.still='collected';
    return 'Filled 3 crew bottles from the solar still';
  }
  const contents=crateContents(c);
  s.oysters.stock+=c.stock;
  s.mussels.stock+=c.musselStock;
  s.farm.fresh+=c.kelpStock;
  s.farm.razorClams+=c.razorStock;
  s.crabPot.bait+=c.baitStock;
  c.razorStock=0;
  c.baitStock=0;
  c.stock=0;
  c.musselStock=0;
  c.kelpStock=0;
  return 'Collected '+contents;
}

function crateContents(c) {
  return [c.stock && c.stock+' oysters', c.musselStock && c.musselStock+(c.musselStock===1 ? ' mussel cluster' : ' mussel clusters'),
    c.razorStock && c.razorStock+' razor clams', c.baitStock && c.baitStock+' pot bait',
    c.kelpStock && c.kelpStock+' fresh kelp'].filter(Boolean).join(' · ');
}

export function cookCrewRations(crew,seconds) {
  if (!crew.rationLeft) return false;
  crew.rationLeft=Math.max(0,crew.rationLeft-seconds);
  if (crew.rationLeft) return false;
  crew.food=Math.min(6,crew.food+3);
  crew.rationKind='';
  return true;
}

export function advanceFarmWork(s,delta) {
  const c=s.crew, o=s.oysters, m=s.mussels;
  let notice='';
  while (delta>0) {
    // Pausing in daylight lets the diver rest. Finish lowering before rising,
    // and finish walking back before charging for another shift.
    const b=sunBreak;
    const offDuty=c.hired && !c.shift && !c.assigned && s.night===0 && s.sunset<.65;
    if (!offDuty && c.rest<=b.leave) c.rest=0;
    if (!offDuty && c.rest>b.leave && c.rest<b.lie) c.rest=b.back-(c.rest-b.leave);
    const resting=offDuty && c.rest<=b.rest;
    const returnIn=!resting && c.rest ? b.back-c.rest : Infinity;
    if (!c.shift && !c.rest && c.hired && !crewBlock(s)) {
      s.farm.coins-=wage;
      c.food--;
      c.water--;
      c.shiftTask=c.assignment;
      c.shift=shiftLengths[c.shiftTask];
    }
    // Cut at the bed, then keep the harvest in transit until the diver returns.
    const cutting=c.shift>0 && c.shiftTask==='kelp' && !c.carriedKelp;
    const untilCut=cutting ? Math.max(0,c.shift-kelpReturnSeconds) : Infinity;
    const step=Math.min(delta,untilCut,returnIn,c.shift || Infinity,c.rationLeft || Infinity,
      oysterGrowthLeft(o),musselGrowthLeft(m),fullBedIn(s.farm) || Infinity);
    delta-=step;
    if (resting) c.rest=Math.min(b.rest,c.rest+step);
    else if (c.rest) c.rest=step>=returnIn ? 0 : c.rest+step;
    if (cookCrewRations(c,step)) notice='Stocked 3 meals in the crew pantry';
    if (growBed(s.farm,step)) notice=notice || 'The shallow kelp bed is ready to cut';
    if (growOysters(o,step)) notice=notice || 'Oysters are ready to lift';
    if (growMussels(m,step)) notice=notice || 'Market mussels are ready to lift';
    if (!c.shift) continue;
    c.shift-=step;
    if (cutting && c.shift<=kelpReturnSeconds) c.carriedKelp=cutBed(s.farm);
    if (c.shift>0) continue;
    if (c.shiftTask==='pools') {
      c.razorStock+=2;
      c.musselStock++;
      c.baitStock++;
      notice='Tide pools · 2 razor clams, mussels and pot bait';
    } else if (c.shiftTask==='kelp') {
      c.kelpStock+=c.carriedKelp;
      notice='The diver brought back '+c.carriedKelp+' kelp · Ropes regrowing';
      c.carriedKelp=0;
    } else if (c.shiftTask==='mussels') {
      c.musselStock+=cutMussels(m);
      notice='The diver brought back 4 mussel clusters';
    } else {
      const before=o.pearls;
      c.stock+=cutOysterBatch(o);
      notice='The diver brought back 4 oysters'+(o.pearls>before ? ' and a tide pearl' : '');
    }
    c.shifts++;
  }
  return notice;
}

export function crewStatus(s) {
  const c=s.crew;
  if (!c.hired) return '';
  const status=c.shift ? taskName(c.shiftTask)+' · '+Math.ceil(c.shift)+' s'
    : c.rest>sunBreak.leave ? (c.assigned || c.rest>sunBreak.rest ? 'Getting ready' : 'Sunbathing') : crewBlock(s) || 'On duty';
  return 'Freja · '+status+(stored(c) ? ' · Crate '+stored(c)+'/'+storageLimit : '');
}

export function crewDetails(s) {
  const c=s.crew;
  const next=c.assigned ? c.assignment : 'pause';
  const queued=c.shift && next!==c.shiftTask ? ' · Next '+taskName(next) : '';
  return {
    status:crewStatus(s)+queued,
    supplies:'Pantry · '+c.food+(c.food===1 ? ' meal' : ' meals')+' · '+c.water+' water',
    contents:crateContents(c),
  };
}
