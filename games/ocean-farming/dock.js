import { musselBatch } from './mussels.js';

const kitPrice = 12;
const chillingSeconds = 12;
const oysterCount = 4;
const breamCount = 3;
const cratePay = 30;

export const dock = { width: 1.85, shoreEnd: 1.25, rampEnd: -1.35, seaEnd: -8.55, deckY: .44, shoreY: .66 };

export function dockHeight(x, z) {
  if (Math.abs(x) > dock.width/2 || z < dock.seaEnd || z > dock.shoreEnd) return null;
  const ramp=Math.max(0,(z-dock.rampEnd)/(dock.shoreEnd-dock.rampEnd));
  return dock.deckY+(dock.shoreY-dock.deckY)*ramp;
}

export function startDock() {
  return { built: false, cooler: 'empty', elapsed: 0, sales: 0, advance:0 };
}

export function dockOptions(s) {
  if (s.phase !== 'farm' || s.wet || !s.fishery.sales) return [];
  const d=s.dock;
  if (!d.built) return [{ id: 'dock', label: 'Build farm pontoon · 12 coins', disabled: s.farm.coins < kitPrice }];
  const options=[];
  if (d.cooler==='empty' && s.oysters.stock>=oysterCount && s.fishery.stock>=breamCount) {
    options.push({ id: 'cooler', label: 'Pack seafood · 4 oysters + 3 bream' });
  }
  if (d.cooler==='empty' && s.mussels.stock>=musselBatch && s.fishery.stock>=breamCount) {
    options.push({ id: 'musselBox', label: 'Pack seafood · 4 mussels + 3 bream' });
  }
  if (d.cooler==='ready') options.push({ id: 'cooler', label: 'Pick up chilled seafood' });
  if (d.cooler==='packed') options.push({ id: 'seafoodOrder', label: 'Deliver seafood box · '+(cratePay-d.advance)+' coins' });
  return options;
}

export function dockObjective(s,repeat=false) {
  const d=s.dock;
  if (!s.fishery.sales || !repeat && d.sales) return null;
  if (!d.built) return s.farm.coins>=kitPrice ? ['Build the farm pontoon', 'dock'] : null;
  if (d.cooler==='empty' && s.oysters.stock>=oysterCount && s.fishery.stock>=breamCount) {
    return ['Pack a mixed seafood box', 'cooler'];
  }
  if (d.cooler==='ready') return ['Collect the chilled seafood box', 'cooler'];
  if (d.cooler==='packed') return ['Deliver the seafood box', 'seafoodOrder'];
  return null;
}

export function dockHint(s, target) {
  if (target==='dock') return 'The 12-coin kit connects the beach to a landing in the bay.';
  if (target==='seafoodOrder') return s.dock.advance ? 'The buyer deducts your 12-coin advance from this delivery.'
    : 'The shellfish buyer pays 30 coins for a chilled box.';
  if (target==='cooler') return s.dock.cooler==='ready' ? 'Take the chilled box to the shellfish buyer.'
    : 'Combine four oysters and three bream at the deck cooler.';
  return '';
}

export function useDock(s, id) {
  const d=s.dock;
  if (id==='dock') {
    s.farm.coins-=kitPrice;
    d.built=true;
    return 'Pontoon built · A cooler is ready on the deck';
  }
  if (id==='seafoodOrder') {
    d.cooler='empty';
    d.elapsed=0;
    d.sales++;
    const net=cratePay-d.advance;
    s.farm.coins+=net;
    d.advance=0;
    return 'Chilled seafood delivered · '+net+' coins';
  }
  if (d.cooler==='ready') {
    d.cooler='packed';
    return 'Picked up chilled seafood';
  }
  if (id==='musselBox') s.mussels.stock-=musselBatch;
  else s.oysters.stock-=oysterCount;
  s.fishery.stock-=breamCount;
  d.cooler='chilling';
  return 'Mixed order chilling in the deck cooler';
}

export function chillSeafood(d, delta) {
  if (d.cooler!=='chilling') return false;
  d.elapsed=Math.min(chillingSeconds,d.elapsed+delta);
  if (d.elapsed<chillingSeconds) return false;
  d.cooler='ready';
  return true;
}

export function dockStatus(d) {
  if (d.cooler==='chilling') return 'Seafood · ' + Math.ceil(chillingSeconds-d.elapsed) + ' s';
  if (d.cooler==='ready') return 'Seafood chilled';
  if (d.cooler==='packed') return '1 chilled box';
  return '';
}

