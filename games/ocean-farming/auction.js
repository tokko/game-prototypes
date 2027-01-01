// The camp clock and auction durations are in game minutes.
export const durations=[30,6*60,1440,3*1440,7*1440];
export const wares={
  pearl: {name:'Tide pearl',store:'oysters',key:'pearls',price:11,market:'jewel'},
  clam: {name:'Crown clam',store:'farm',key:'crownClams',price:14,market:'sea'},
  meat: {name:'Crown clam meat',store:'farm',key:'clamMeat',price:8,market:'sea'},
  gold: {name:'Golden kelp tip',store:'farm',key:'goldTips',price:7,market:'leaf'},
  oyster: {name:'Market oysters',store:'oysters',key:'stock',price:2.5,market:'sea'},
  bream: {name:'Sea bream',store:'fishery',key:'stock',price:4.7,market:'sea'},
  mussel: {name:'Mussel clusters',store:'mussels',key:'stock',price:2.5,market:'sea'},
  crab: {name:'Brown crab',store:'crabPot',key:'stock',price:4.5,market:'sea'},
  cured: {name:'Cured bream crate',store:'saltHouse',key:'crates',price:17,market:'sea'},
  dulse: {name:'Red dulse',store:'dulse',key:'fresh',price:2.5,market:'leaf'},
  dryDulse: {name:'Dried dulse',store:'dulse',key:'dried',price:4,market:'leaf'},
  kelp: {name:'Fresh kelp',store:'farm',key:'fresh',price:1.75,market:'leaf'},
  dryKelp: {name:'Dried kelp',store:'farm',key:'dried',price:4,market:'leaf'},
  razor: {name:'Razor clams',store:'farm',key:'razorClams',price:3,market:'sea'},
  barnacles: {name:'Leviathan barnacles',store:'farm',key:'barnacles',price:13,market:'sea'},
  caviar: {name:'Hybrid caviar',store:'farm',key:'caviar',price:15,market:'sea'},
  fungus: {name:'Glowing fungus',store:'farm',key:'fungus',price:12,market:'leaf'},
  platter: {name:'Abyssal tasting menu',store:'farm',key:'platter',price:48,market:'sea'},
  roast: {name:'Understone spit roast',store:'farm',key:'roast',price:16,market:'sea'},
};

export function available(s,id) {
  const item=wares[id];
  const count=s[item.store][item.key] ?? 0;
  // Leave the first two portions for the trial, including kelp already drying.
  const f=s.farm;
  const drying=f.rackCrop==='kelp' && (f.rack==='drying' || f.rack==='ready');
  if (f.order==='trial' && (id==='dryKelp' || (id==='kelp' && f.dried<2 && !drying)))
    return Math.max(0,count-2);
  return count;
}

export function shuckClam(s) {
  if (!s.farm.crownClams) return false;
  s.farm.crownClams--;
  s.oysters.pearls++;
  s.farm.clamMeat++;
  return true;
}

const buyers={
  jewel:['Vela Jewels','Moon Bay Gallery','Sena Goldsmiths','Coral House','Nacre Studio','The Pearl Exchange'],
  leaf:['Kelp & Co.','Tidewater Spa','East Quay Kitchen','The Botanist','Isla Sea Farms','The Herbarium'],
  sea:['The Lantern Inn','Cape Fish Market','East Quay Kitchen','Orla’s Bistro','Westport Hotel','Salt & Smoke'],
};

export function listLot(s,id,quantity,reserve,duration) {
  if (!durations.includes(duration) || !Object.hasOwn(wares,id) || !Number.isSafeInteger(quantity) || quantity<1 ||
      quantity>available(s,id) || (reserve!==null && (!Number.isSafeInteger(reserve) || reserve<0))) return false;
  const item=wares[id];
  s[item.store][item.key]-=quantity;
  const number=++s.auction.round;
  // Each buyer has a fixed budget for this lot. A high reserve never inflates bids.
  let seed=(number*7919+Object.keys(wares).indexOf(id)*403+quantity*41)>>>0;
  const roll=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const value=item.price*quantity;
  const demand=.61+.53*roll();
  const reach=2+durations.indexOf(duration);
  const paddles=buyers[item.market].slice(0,reach).map(name=>({name,limit:Math.max(1,Math.round(value*(demand+.48*roll())))}));
  const lot={id,number,quantity,reserve,paddles,duration,left:duration,bids:[],call:0};
  s.auction.lots.push(lot);
  return lot;
}

function advanceLot(lot,delta) {
  lot.left=Math.max(0,lot.left-delta);
  if (lot.left<1e-8) lot.left=0;
  const value=wares[lot.id].price*lot.quantity;
  // Process every missed bid when sleeping through part or all of an auction.
  const calls=lot.paddles.length+3;
  while (lot.call<calls && lot.left<=lot.duration*(1-(lot.call+1)/(calls+.5))+1e-8) {
    const turn=lot.call++;
    const high=lot.bids.at(-1);
    const price=high?.price ?? 0;
    const bidders=lot.paddles.filter(p=>p.name!==high?.name && p.limit>price);
    if (!bidders.length) continue;
    const buyer=bidders[(turn+lot.number)%bidders.length];
    const offer=turn===0 ? Math.ceil(value*.58) : price+Math.max(1,Math.round(value*(.09+.025*turn)));
    lot.bids.push({name:buyer.name,price:Math.min(buyer.limit,offer)});
  }
}

export function tickAuction(s,delta) {
  let notice='';
  for (const lot of s.auction.lots) {
    if (lot.settled) continue;
    advanceLot(lot,delta);
    if (!lot.left) {
      const result=settle(s,lot,won(lot));
      notice=notice ? 'Auctions ended · Check results at camp' : result;
    }
  }
  return notice;
}

export function won(lot) {
  const price=lot.bids.at(-1)?.price ?? 0;
  return !lot.left && lot.reserve!=null && price>=lot.reserve ? price : 0;
}

function settle(s,lot,payment) {
  const item=wares[lot.id];
  if (payment) s.farm.coins+=payment;
  else s[item.store][item.key]+=lot.quantity;
  lot.settled=true;
  return payment ? 'Received '+payment+' coins for '+item.name.toLowerCase()+'.'
    : 'Returned to stock · '+item.name+' × '+lot.quantity;
}

// A withdrawal must never turn into a sale if a bid arrived during the tap.
export function settleLot(s,number,acceptedBid=0) {
  const lots=s.auction.lots;
  const index=lots.findIndex(l=>l.number===number);
  const lot=lots[index];
  if (!lot || (lot.left && acceptedBid!==(lot.bids.at(-1)?.price ?? 0))) return '';
  const result=lot.settled ? 'Result dismissed.' : settle(s,lot,lot.left ? acceptedBid : won(lot));
  lots.splice(index,1);
  return result;
}
