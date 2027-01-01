const kitPrice = 8;
const ration = 2;
const batch = 3;
const pay = 14;
const growSeconds = 63;

export function startFishPen() {
  return { pen: 'unbuilt', kit: false, elapsed: 0, stock: 0, sales: 0 };
}

export function fishPenOptions(s) {
  if (s.phase !== 'farm' || s.oysters.sales === 0) return [];
  const f = s.fishery;
  if (s.wet) {
    if (s.y < -.65) return [];
    if (!f.kit) return [];
    if (f.pen === 'unbuilt') return [{ id: 'fishPen', label: 'Moor the bream pen' }];
    if (f.pen === 'empty') return [{ id: 'fishPen', label: 'Stock bream fry' }];
    if (f.pen === 'hungry') return [{ id: 'fishPen', label: 'Feed the pen · 2 fresh kelp', disabled: s.farm.fresh < ration }];
    if (f.pen === 'ready') return [{ id: 'fishPen', label: 'Net 3 market bream' }];
  } else {
    if (!f.kit) return [{ id: 'fishTrade', label: 'Buy pen kit · 8 coins', disabled: s.farm.coins < kitPrice }];
    if (f.stock >= batch) return [{ id: 'fishTrade', label: 'Sell 3 bream · 14 coins' }];
  }
  return [];
}

export function fishPenObjective(s,repeat=false) {
  const f = s.fishery;
  if (!s.oysters.sales || !repeat && f.sales) return null;
  if (!f.kit) return s.farm.coins >= kitPrice ? ['Start a bream pen', 'fishTrade'] : null;
  if (f.stock >= batch) return ['Bring the bream to the buyer', 'fishTrade'];
  if (f.pen === 'unbuilt') return ['Moor the bream pen in the bay', 'fishPen'];
  if (f.pen === 'empty') return ['Stock the pen with bream fry', 'fishPen'];
  if (f.pen === 'hungry' && s.farm.fresh >= ration) return ['Feed the bream fresh kelp', 'fishPen'];
  if (f.pen === 'ready') return ['Harvest market-size bream', 'fishPen'];
  return null;
}

export function fishPenHint(s, target) {
  if (target === 'fishTrade') {
    return s.fishery.kit ? 'The buyer pays 14 coins for 3 sea bream.' : 'The 8-coin kit includes a floating pen and fry.';
  }
  if (target !== 'fishPen') return '';
  switch (s.fishery.pen) {
    case 'empty': return 'Stock the pen from the surface.';
    case 'hungry': return 'Feed 2 fresh kelp to the school. One ration grows a batch.';
    case 'ready': return 'Take three market fish. The smaller fish stay in the pen.';
    default: return 'Swim out with the pen kit and moor it from the surface.';
  }
}

export function useFishPen(s, id) {
  const f = s.fishery;
  if (id === 'fishTrade') {
    if (!f.kit) {
      s.farm.coins -= kitPrice;
      f.kit = true;
      return 'Bought a floating pen and a box of bream fry';
    }
    f.stock -= batch;
    s.farm.coins += pay;
    f.sales++;
    return 'Sold 3 sea bream · 14 coins';
  }
  if (f.pen === 'unbuilt') {
    f.pen = 'empty';
    return 'Bream pen moored in the bay';
  }
  if (f.pen === 'empty') {
    f.pen = 'hungry';
    return 'Fry stocked · Feed them 2 fresh kelp';
  }
  if (f.pen === 'hungry') {
    s.farm.fresh -= ration;
    f.pen = 'growing';
    return 'Fed the bream · They grow while you explore';
  }
  f.stock += batch;
  f.pen = 'hungry';
  f.elapsed = 0;
  return 'Netted 3 sea bream · Smaller fish left in the pen';
}

export function growFishPen(f, delta) {
  if (f.pen !== 'growing') return false;
  f.elapsed = Math.min(growSeconds, f.elapsed + delta);
  if (f.elapsed < growSeconds) return false;
  f.pen = 'ready';
  return true;
}

export function fishPenStatus(f) {
  if (!f.kit) return '';
  if (f.stock) return f.stock + ' bream';
  if (f.pen === 'growing') return 'Bream · ' + Math.ceil(growSeconds - f.elapsed) + ' s';
  if (f.pen === 'ready') return 'Bream ready';
  if (f.pen === 'hungry') return 'Bream need kelp';
  return 'Bream pen kit';
}
