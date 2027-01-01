const kitPrice=6;
const potDuration=34;
const haul=2;
const pay=9;
const cutBait=3;

export function startPot() {
  return { kit:false, pot:'unbuilt', elapsed:0, bait:0, stock:0, sales:0 };
}

export function potOptions(s) {
  if (s.phase!=='farm' || !s.fishery.sales) return [];
  const c=s.crabPot;
  if (s.wet) {
    if (!c.kit || s.y>=-.8) return [];
    if (c.pot==='unbuilt') return [{ id:'crabPot', label:'Set the crab pot' }];
    if (c.pot==='empty') return [{ id:'crabPot', label:'Bait the pot', disabled:c.bait<1 }];
    if (c.pot==='ready') return [{ id:'crabPot', label:'Lift 2 brown crabs' }];
    return [];
  }
  const options=[];
  if (!c.kit) options.push({ id:'crabTrade', label:'Buy crab pot · 6 coins', disabled:s.farm.coins<kitPrice });
  if (c.stock>=haul) options.push({ id:'crabTrade', label:'Sell 2 brown crabs · 9 coins' });
  if (c.kit && c.bait<=1) options.push({ id:'crabBait', label:'Gather 3 pieces of pot bait' });
  return options;
}

export function potObjective(s) {
  const c=s.crabPot;
  if (!c.kit) return ['Visit the fish buyer for a crab pot','crabTrade'];
  if (c.stock>=haul) return ['Bring the crabs to the buyer','crabTrade'];
  if (c.pot==='unbuilt') return ['Set the crab pot by the reef','crabPot'];
  if (c.pot==='empty' && !c.bait) return ['Gather bait at the tide wrack','crabBait'];
  if (c.pot==='ready') return ['Check the crab pot','crabPot'];
  return ['Visit the crab pot','crabPot'];
}

export function potHint(s,target) {
  if (target==='crabTrade') return s.crabPot.kit ? 'The buyer pays 9 coins for two crabs.'
    : 'The 6-coin kit includes a pot, a float, and bait.';
  if (target==='crabBait') return 'There are fish scraps in the tide wrack.';
  if (target==='crabPot') return s.crabPot.pot==='soaking' ? potStatus(s.crabPot) : 'Dive beneath the marker float to reach the pot.';
  return '';
}

export function usePot(s,id) {
  const c=s.crabPot;
  if (id==='crabTrade') {
    if (!c.kit) {
      s.farm.coins-=kitPrice;
      c.kit=true;
      c.bait+=cutBait;
      return 'Bought a crab pot and 3 pieces of bait';
    }
    c.stock-=haul;
    c.sales++;
    s.farm.coins+=pay;
    return 'Sold 2 brown crabs · 9 coins';
  }
  if (id==='crabBait') {
    c.bait+=cutBait;
    return 'Gathered 3 pieces of pot bait';
  }
  if (c.pot==='unbuilt') {
    c.pot='empty';
    return 'Crab pot set and marked with a float';
  }
  if (c.pot==='empty') {
    c.bait--;
    c.pot='soaking';
    return 'Crab pot baited';
  }
  c.stock+=haul;
  c.pot='empty';
  c.elapsed=0;
  return 'Lifted 2 brown crabs';
}

export function soakPot(c,delta) {
  if (c.pot!=='soaking') return false;
  c.elapsed=Math.min(potDuration,c.elapsed+delta);
  if (c.elapsed<potDuration) return false;
  c.pot='ready';
  return true;
}

export function potStatus(c) {
  if (c.stock) return c.stock+' crabs';
  if (c.pot==='ready') return 'Crab pot ready';
  if (c.pot==='soaking') return 'Soaking · '+Math.ceil(potDuration-c.elapsed)+' s';
  if (c.pot==='empty') return 'Pot empty · '+c.bait+' bait';
  return c.kit ? 'Crab pot kit' : 'Crab pot and starter bait';
}
