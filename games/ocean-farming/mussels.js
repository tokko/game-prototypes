const kitPrice=8;
const growthSeconds=57;
export const musselBatch=4;

export function startMussels() {
  return { seed:false, line:'unbuilt', elapsed:0, stock:0, harvests:0 };
}

export function musselOptions(s) {
  const m=s.mussels;
  if (s.phase!=='farm' || !s.dock.sales || !s.wet) return [];
  const options=[];
  if (!m.seed && m.line==='unbuilt' && s.y<-.65) options.push({ id:'musselSource', label:'Collect blue mussel seed' });
  if (s.y<-.63) return options;
  if (m.seed && m.line==='unbuilt') options.push({ id:'musselLine', label:'Moor mussel line · 8 coins', disabled:s.farm.coins<kitPrice });
  if (m.line==='empty') options.push({ id:'musselLine', label:'Hang seeded mussel socks' });
  if (m.line==='ready' && !(s.crew.shift && s.crew.shiftTask==='mussels')) {
    options.push({ id:'musselLine', label:'Lift 4 mussel clusters' });
  }
  return options;
}

export function musselObjective(s) {
  const m=s.mussels;
  if (s.dock.cooler==='ready') return ['Collect the chilled seafood box','cooler'];
  if (s.dock.cooler==='packed') return ['Deliver the seafood box','seafoodOrder'];
  if (m.stock>=musselBatch && s.fishery.stock>=3 && s.dock.cooler==='empty') return ['Pack mussels and bream','musselBox'];
  if (!m.seed && m.line==='unbuilt') return ['Look for blue mussels beyond the headland','musselSource'];
  if (m.line==='unbuilt') return ['Moor a mussel line in flowing water','musselLine'];
  if (m.line==='empty') return ['Hang seeded mussel socks','musselLine'];
  if (m.line==='ready') return [s.crew.shift && s.crew.shiftTask==='mussels' ?
    'Diver lifting market mussels' : 'Lift the market mussels','musselLine'];
  return ['Check the mussel longline','musselLine'];
}

export function musselHint(s,target) {
  if (target==='musselSource') return 'Follow the west headland and dive to the rocky bank below the surface.';
  if (target==='musselBox') return 'Pack four mussel clusters and three bream at the deck cooler.';
  if (target==='musselLine') return s.mussels.line==='growing' ? musselStatus(s.mussels)
    : 'Work from the surface beside the longline floats.';
  return '';
}

export function useMussels(s,id) {
  const m=s.mussels;
  if (id==='musselSource') {
    m.seed=true;
    return 'Collected blue mussel seed · The wild bed remains';
  }
  if (m.line==='unbuilt') {
    s.farm.coins-=kitPrice;
    m.line='empty';
    return 'Mussel longline moored';
  }
  if (m.line==='empty') {
    m.seed=false;
    m.line='growing';
    return 'Mussel socks seeded in the current';
  }
  m.stock+=cutMussels(m);
  return 'Lifted 4 mussel clusters · Smaller mussels remain';
}

export function cutMussels(m) {
  m.harvests++;
  m.line='growing';
  m.elapsed=0;
  return musselBatch;
}

export function musselGrowthLeft(m) {
  return m.line==='growing' ? Math.max(0,growthSeconds-m.elapsed) : Infinity;
}

export function growMussels(m,delta) {
  if (m.line!=='growing') return false;
  m.elapsed=Math.min(growthSeconds,m.elapsed+delta);
  if (m.elapsed<growthSeconds) return false;
  m.line='ready';
  return true;
}

export function musselStatus(m) {
  if (m.stock) return m.stock+' mussel clusters';
  if (m.line==='ready') return 'Mussels ready';
  if (m.line==='growing') return 'Mussels · '+Math.ceil(growthSeconds-m.elapsed)+' s';
  if (m.seed) return 'Mussel seed collected';
  return 'Wild seed beyond the headland';
}
