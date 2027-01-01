const kitPrice = 4;
export const oysterBatch = 4;
const pay = 10;
const growSeconds = 46;

export function startOysters() {
  return { rack: 'unbuilt', kit: false, elapsed: 0, stock: 0, sales: 0, liftAt:null, pearls:0, lifts:0 };
}

export function oysterOptions(s) {
  if (s.phase !== 'farm' || s.farm.order === 'trial') return [];
  const o = s.oysters;
  if (s.wet) {
    if (s.y > -.42) return [];
    if (o.rack === 'unbuilt' && o.kit) return [{ id: 'oysterRack', label: 'Set oyster baskets' }];
    if (o.rack === 'empty') return [{ id: 'oysterRack', label: 'Stock oyster spat' }];
    if (o.rack === 'ready' && !(s.crew.shift && s.crew.shiftTask==='oysters')) {
      return [{ id: 'oysterRack', label: 'Lift market oysters' }];
    }
  } else {
    if (!o.kit) return [{ id: 'oysterTrade', label: 'Buy oyster kit · 4 coins', disabled: s.farm.coins < kitPrice }];
    if (o.stock >= oysterBatch) return [{ id: 'oysterTrade', label: 'Sell 4 oysters · 10 coins' }];
  }
  return [];
}

export function oysterObjective(s,repeat=false) {
  const o = s.oysters;
  if (s.farm.order !== 'standing' || !repeat && o.sales) return null;
  if (!o.kit) return s.farm.coins >= kitPrice ? ['Start an oyster farm', 'oysterTrade'] : null;
  if (o.stock >= oysterBatch) return ['Bring the oysters to the buyer', 'oysterTrade'];
  if (o.rack === 'unbuilt') return ['Set oyster baskets in the bay', 'oysterRack'];
  if (o.rack === 'empty') return ['Stock the baskets with spat', 'oysterRack'];
  if (s.crew.shift && s.crew.shiftTask==='oysters') return ['Diver lifting market oysters',null];
  if (o.rack === 'ready') return ['Harvest market-size oysters', 'oysterRack'];
  return null;
}

export function oysterHint(s, target) {
  const o = s.oysters;
  if (!target && s.trackedJob==='oysters' && s.crew.shift && s.crew.shiftTask==='oysters') {
    return 'Oysters reach the crew crate in '+Math.ceil(s.crew.shift)+' s.';
  }
  if (target === 'oysterTrade') return o.kit ? 'The buyer pays 10 coins for a basket of 4 oysters.'
    : 'The 4-coin kit includes mesh baskets and starter spat.';
  if (target === 'oysterRack') {
    if (o.rack === 'ready') return 'Lift the larger oysters. Leave the broodstock in the water.';
    if (o.rack === 'empty') return 'The spat feed from the current and grow while you explore.';
    return 'Dive off the rocky side of the beach to set the baskets.';
  }
  return '';
}

export function useOysters(s, id) {
  const o = s.oysters;
  if (id === 'oysterTrade') {
    if (!o.kit) {
      s.farm.coins -= kitPrice;
      o.kit = true;
      return 'Oyster kit bought · Mesh baskets and starter spat';
    }
    o.stock -= oysterBatch;
    s.farm.coins += pay;
    o.sales++;
    return 'Sold 4 oysters · 10 coins';
  }
  if (o.rack === 'unbuilt') {
    o.rack = 'empty';
    return 'Oyster baskets set in the shallows';
  }
  if (o.rack === 'empty') {
    o.rack = 'growing';
    return 'Baskets stocked. The current brings the oysters food.';
  }
  const before=o.pearls;
  o.stock += cutOysterBatch(o);
  o.liftAt=s.elapsed;
  if (o.pearls>before) return 'Lifted 4 oysters · Found a tide pearl for auction';
  return 'Lifted 4 oysters · Broodstock left in the baskets';
}

export function cutOysterBatch(o) {
  if (o.lifts++%3===0) o.pearls++;
  o.rack = 'growing';
  o.elapsed = 0;
  return oysterBatch;
}

export function oysterGrowthLeft(o) {
  return o.rack === 'growing' ? Math.max(0,growSeconds-o.elapsed) : Infinity;
}

export function growOysters(o, delta) {
  if (o.rack !== 'growing') return false;
  o.elapsed = Math.min(growSeconds, o.elapsed + delta);
  if (o.elapsed < growSeconds) return false;
  o.rack = 'ready';
  return true;
}

export function oysterStatus(o) {
  if (!o.kit) return '';
  if (o.stock) return o.stock + ' oysters';
  if (o.rack === 'growing') return 'Oysters · ' + Math.ceil(growSeconds - o.elapsed) + ' s';
  if (o.rack === 'ready') return 'Oysters ready';
  return 'Oyster kit';
}
