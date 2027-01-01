const kitPrice=7;
const batch=3;
const growingSeconds=29;
const dryingSeconds=10;
const repeatSeconds=34;
const payment=12;

export function newDulse() {
  return { cuttings:false, bed:'unbuilt', elapsed:0, fresh:0, dried:0, sales:0, pickup:0 };
}

export function dulseUnlocked(s) {
  return s.phase==='farm' && s.farm.deliveries>=2;
}

export function dulseOptions(s) {
  if (!dulseUnlocked(s)) return [];
  const d=s.dulse, f=s.farm;
  const options=[];
  if (s.wet) {
    if (s.y>-.45) return [];
    if (!d.cuttings && d.bed==='unbuilt') options.push({ id:'dulseSource', label:'Cut wild dulse starters' });
    if (d.cuttings && d.bed==='unbuilt') options.push({ id:'dulseBed', label:'Lay dulse grow ropes · 7 coins', disabled:f.coins<kitPrice });
    if (d.bed==='empty') options.push({ id:'dulseBed', label:'Tie cuttings onto the ropes' });
    if (d.bed==='ready') options.push({ id:'dulseBed', label:'Cut 3 dulse portions' });
    return options;
  }
  if (d.fresh>=batch && f.rack==='empty') options.push({ id:'dulseDry', label:'Hang fresh dulse' });
  if (f.rack==='ready' && f.rackCrop==='dulse') options.push({ id:'dulseDry', label:'Collect dried dulse' });
  if (d.dried>=batch && d.pickup<=0) options.push({ id:'dulseTrade', label:'Deliver 3 dried dulse · 12 coins' });
  return options;
}

export function dulseJob(s) {
  const d=s.dulse,f=s.farm;
  if (d.dried>=batch && d.pickup<=0) return ['Deliver the dried dulse','dulseTrade'];
  if (f.rack==='ready' && f.rackCrop==='dulse') return ['Collect dried dulse','dulseDry'];
  if (d.fresh>=batch && f.rack==='ready') return ['Collect kelp to free the rack','rack'];
  if (d.fresh>=batch && f.rack==='empty') return ['Hang dulse on the drying rack','dulseDry'];
  if (!d.cuttings && d.bed==='unbuilt') return ['Find wild dulse off the east shoal','dulseSource'];
  if (d.bed==='unbuilt') return ['Lay dulse ropes closer to camp','dulseBed'];
  if (d.bed==='empty') return ['Tie dulse cuttings to the ropes','dulseBed'];
  if (d.bed==='ready') return ['Trim the mature dulse','dulseBed'];
  return ['Dulse growing on the ropes','dulseBed'];
}

export function dulseHint(s,id) {
  if (id==='dulseSource') return 'Dive off the rocky east shoal. Look for red fronds on the low rocks.';
  if (id==='dulseBed') return s.dulse.bed==='growing' ?
    'Ready to trim in '+Math.ceil(growingSeconds-s.dulse.elapsed)+' s. The holdfasts stay on the ropes.'
    : 'Plant the wild cuttings here so future harvests are closer to camp.';
  if (id==='dulseDry') return 'A batch of dulse uses the same drying rack as kelp.';
  if (id==='dulseTrade') return 'The shore buyer pays 12 coins for three portions of dried dulse.';
  return '';
}

export function dulseStatus(s) {
  const d=s.dulse;
  if (d.dried || d.fresh) return `Dulse ${d.fresh} fresh · ${d.dried} dried`;
  if (d.bed==='growing') return 'Dulse growing · '+Math.ceil(growingSeconds-d.elapsed)+' s';
  return d.cuttings ? 'Dulse cuttings' : dulseJob(s)[0];
}

export function useDulse(s,id) {
  const d=s.dulse,f=s.farm;
  if (id==='dulseSource') {
    d.cuttings=true;
    d.fresh+=batch;
    return 'Cut wild dulse · 3 portions and starter cuttings';
  }
  if (id==='dulseTrade') {
    d.dried-=batch;
    d.sales++;
    d.pickup=repeatSeconds;
    f.coins+=payment;
    return 'Delivered 3 dried dulse · 12 coins';
  }
  if (id==='dulseDry') {
    if (f.rack==='empty') {
      d.fresh-=batch;
      f.rack='drying';
      f.rackCrop='dulse';
      f.dryTime=0;
      return 'Three portions of dulse hanging to dry';
    }
    d.dried+=batch;
    f.rack='empty';
    f.rackCrop='kelp';
    f.dryTime=0;
    return 'Collected 3 dried dulse';
  }
  if (d.bed==='unbuilt') {
    f.coins-=kitPrice;
    d.bed='empty';
    return 'Dulse grow ropes anchored';
  }
  if (d.bed==='empty') {
    d.bed='growing';
    return 'Dulse cuttings tied to the ropes';
  }
  d.fresh+=batch;
  d.bed='growing';
  d.elapsed=0;
  return 'Trimmed 3 dulse portions · Holdfasts left in place';
}

export function tickDulse(d,time) {
  d.pickup=Math.max(0,d.pickup-time);
  if (d.bed!=='growing') return false;
  d.elapsed=Math.min(growingSeconds,d.elapsed+time);
  if (d.elapsed<growingSeconds) return false;
  d.bed='ready';
  return true;
}

export const dulseHangSeconds=dryingSeconds;
