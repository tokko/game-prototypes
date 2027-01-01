import { listLot, wares } from './auction.js';
import { useDock } from './dock.js';
import { bunkPrice, wage } from './crew.js';
import { useFishPen } from './fish-pen.js';

export const roster={
  freja:{ name:'Freja',age:26,role:'Oyster diver',station:'Crew board',
    quote:'Low tide at six. If I’m still on the towel at seven, check the tide table.',
    work:'Lifts oysters, mussels and kelp. At the tide pools she finds razor clams, mussels and pot bait.' },
  elena:{ name:'Elena',age:28,role:'Deep scuba diver',station:'Pontoon tip',seconds:48,
    quote:'The leviathan’s asleep. Hand me the little scraper.',
    work:'Dives the drop-off for auction specimens and kitchen ingredients. Brings back one lot per trip.',
    tasks:{barnacles:'Leviathan barnacles',caviar:'Hybrid caviar',fungus:'Glowing fungus',rescue:'Free a mole rat'} },
  maren:{ name:'Maren',age:25,role:'Processing crew',station:'Deck cooler',seconds:18,
    quote:'That’s three bream, four oysters and one very short trip to the ice.',
    work:'Packs mixed orders on ice or tends the bream pen. A box takes three bream and four oysters or mussel clusters.',
    tasks:{box:'Pack & chill',pen:'Tend pen'} },
  claire:{ name:'Claire',age:29,role:'Contracts manager',station:'Harbour desk',seconds:18,
    quote:'I’ve put the glowing jar down as a liquid asset.',
    work:'Dispatches chilled boxes for 30 coins or lists one rare find at auction for 30 minutes with a 6-coin reserve.',
    tasks:{dispatch:'Ship orders',auction:'List rare finds'} },
  tove:{ name:'Tove',age:28,role:'Marine mechanic',station:'Gear bench',seconds:18,
    quote:'It’ll float. I put the expensive bolts back in.',
    work:'Salvages two wood, two cord and a stone. Or builds a universal kit from one of each for a free kit placement in Build.',
    tasks:{parts:'Salvage parts',kit:'Build kit'} },
  astrid:{ name:'Astrid',age:27,role:'Coastal chef',station:'Beach kitchen',seconds:24,
    quote:'I asked for a lively service. The lobster took it personally.',
    work:'Makes three meals from bream, crab or market lobster. Roasts dressed game or plates bream, caviar and glowing fungus for auction.',
    tasks:{bream:'Fillet bream',crab:'Boil crab',lobster:'Market lobster · +4 coins',roast:'Spit roast · +4 coins',platter:'Tasting menu'} },
};
export const specialists=Object.keys(roster).filter(id=>id!=='freja');
const rare=['platter','barnacles','caviar','fungus','roast'];
const specimen=s=>rare.find(key=>s.farm[key]>0);

export function hireBlock(s,id) {
  if (!specialists.includes(id) || s.crew.team[id]) return 'Already hired';
  if (!s.crew.hired) return 'Hire Freja at the crew board first';
  if (s.wet || s.boat.aboard || s.z< -90) return 'Return to camp to hire';
  if (s.farm.coins<bunkPrice) return 'Need '+bunkPrice+' coins for a bunk';
  return '';
}

export function staffOrder(s,id,task) {
  if (s.phase!=='farm' || s.sleep || s.passage || !s.dock.sales || !specialists.includes(id)) return false;
  const team=s.crew.team;
  if (task==='hire') {
    if (hireBlock(s,id)) return false;
    s.farm.coins-=bunkPrice;
    team[id]={next:'',active:'',left:0,shifts:0};
  } else if (id==='claire' && task==='advance') {
    if (!team.claire || s.dock.advance || s.wet || s.boat.aboard || s.z< -90) return false;
    s.dock.advance=12;
    s.farm.coins+=s.dock.advance;
  } else {
    if (!team[id] || !(task==='' || Object.hasOwn(roster[id].tasks,task))) return false;
    team[id].next=task;
  }
  return true;
}

export function waitReason(s,task) {
  const {crew:c,farm:f,fishery:pen,dock}=s;
  if (!task) return 'Off duty';
  if (!c.food || !c.water) return !c.food && !c.water ? 'Needs food and water' : !c.food ? 'Needs food' : 'Needs water';
  if (f.coins<wage) return 'Needs 2 coins for wages';
  switch(task) {
    case 'box':
      if (dock.cooler!=='empty') return 'Waiting for an empty cooler';
      if (pen.stock<3 || Math.max(s.oysters.stock,s.mussels.stock)<4) return 'Needs 3 bream and 4 oysters or mussel clusters';
      break;
    case 'pen':
      if (pen.pen==='hungry' && f.fresh<2) return 'Needs 2 fresh kelp';
      if (pen.pen==='growing') return 'Waiting for bream to grow';
      if (!['hungry','ready','empty'].includes(pen.pen)) return 'Moor the bream pen first';
      break;
    case 'dispatch': if (!['ready','packed'].includes(dock.cooler)) return 'Waiting for a chilled box'; break;
    case 'auction': if (!specimen(s)) return 'Waiting for a rare find or dish'; break;
    case 'kit':
      if (f.kits>=3) return 'Kit rack full · Use a kit in Build';
      if (!s.stock.wood || !s.stock.cord || !s.stock.stone) return 'Needs 1 wood, 1 cord and 1 stone';
      break;
    case 'bream': case 'crab': case 'lobster':
      if (c.food+(c.rationLeft ? 3 : 0)>4) return 'Pantry has enough meals';
      if (task==='lobster') return f.coins<wage+4 ? 'Needs 4 coins for lobster plus wages' : '';
      if (!(task==='bream' ? pen.stock : s.crabPot.stock)) return 'Needs 1 '+task;
      break;
    case 'platter': if (!pen.stock || !f.caviar || !f.fungus) return 'Needs bream, caviar and glowing fungus'; break;
    case 'roast': if (f.coins<wage+4) return 'Needs 4 coins for game plus wages'; break;
  }
  return '';
}

// Reserve the actual goods at departure so manual work, auctions and other
// shifts cannot consume them a second time. Paid shifts survive reassignment.
function begin(s,id,job) {
  job.active=job.next;
  job.left=roster[id].seconds;
  s.farm.coins-=wage;
  s.crew.food--;
  s.crew.water--;
  switch(job.active) {
    case 'box':
      useDock(s,s.oysters.stock>=4 ? 'cooler' : 'musselBox');
      s.dock.cooler='packing';
      break;
    case 'pen':
      job.cargo=s.fishery.pen;
      if (job.cargo==='hungry') s.farm.fresh-=2;
      s.fishery.pen='tending';
      break;
    case 'dispatch': s.dock.cooler='shipping'; break;
    case 'auction':
      job.cargo=specimen(s);
      s.farm[job.cargo]--;
      break;
    case 'kit': s.stock.wood--; s.stock.cord--; s.stock.stone--; break;
    case 'bream': s.fishery.stock--; break;
    case 'crab': s.crabPot.stock--; break;
    case 'platter': s.fishery.stock--; s.farm.caviar--; s.farm.fungus--; break;
    case 'roast': case 'lobster': s.farm.coins-=4; break;
    case 'rescue': job.next=''; break;
  }
}

function complete(s,job) {
  switch(job.active) {
    case 'box':
      s.dock.cooler='ready';
      return 'Mixed order on ice';
    case 'pen':
      s.fishery.pen=job.cargo;
      if (job.cargo==='hungry') s.farm.fresh+=2;
      return useFishPen(s,'fishPen');
    case 'dispatch': return useDock(s,'seafoodOrder');
    case 'auction':
      s.farm[job.cargo]++;
      listLot(s,job.cargo,1,6,30);
      return wares[job.cargo].name+' listed';
    case 'parts':
      s.stock.wood+=2; s.stock.cord+=2; s.stock.stone++;
      return 'Recovered 2 wood, 2 cord and 1 stone';
    case 'kit': s.farm.kits++; return 'Kit ready in Build';
    case 'bream': case 'crab': case 'lobster': s.crew.food+=3; return 'Served 3 crew meals';
    case 'rescue': s.farm.released++; return 'Mole rat released · '+s.farm.released+' safe';
    default:
      s.farm[job.active]++;
      return wares[job.active].name+' ready for auction';
  }
}

export function advanceTeam(s,delta) {
  let notice='';
  for (const id of specialists) {
    const job=s.crew.team[id];
    if (!job) continue;
    if (!job.active && job.next && !waitReason(s,job.next)) begin(s,id,job);
    if (!job.active) continue;
    job.left=Math.max(0,job.left-delta);
    if (job.left>1e-8) continue;
    notice=roster[id].name+' · '+complete(s,job);
    job.shifts++;
    job.active='';
    job.left=0;
    delete job.cargo;
  }
  return notice;
}
