const finsPrice=10;
const tankPrice=12;
const lampPrice=8;

export function startGear() {
  return { fins:false, tank:false, lamp:false, lampOn:false };
}

export function airCapacity(s) {
  return s.gear.tank ? 115 : 75;
}

export function gearOptions(s) {
  if (s.phase !== 'farm' || s.wet || !s.dock.sales) return [];
  const options=[];
  if (!s.gear.fins) options.push({ id:'fins', label:'Fit longer fins · 10 coins', disabled:s.farm.coins<finsPrice });
  if (!s.gear.tank) options.push({ id:'tank', label:'Fit reserve bottle · 12 coins', disabled:s.farm.coins<tankPrice });
  if (!s.gear.lamp) options.push({ id:'headlamp', label:'Fit a dive lamp · 8 coins', disabled:s.farm.coins<lampPrice });
  return options;
}

export function fitGear(s,id) {
  if (id==='headlamp') {
    s.farm.coins-=lampPrice;
    s.gear.lamp=true;
    return 'Dive lamp fitted · Toggle it when diving or after dark';
  }
  if (id==='fins') {
    s.farm.coins-=finsPrice;
    s.gear.fins=true;
    return 'Long fins fitted · Faster swimming';
  }
  s.farm.coins-=tankPrice;
  s.gear.tank=true;
  s.air=airCapacity(s);
  return 'Reserve bottle fitted · 115 seconds of air';
}

export function gearStatus(s) {
  const fitted=[s.gear.fins ? 'Long fins' : '',s.gear.tank ? '115 s air' : '',s.gear.lamp ? 'Dive lamp' : ''].filter(Boolean);
  return fitted.length ? fitted.join(' · ') : 'Long fins, reserve bottle and lamp';
}

export function lampAvailable(s) {
  return s.gear.lamp && !s.sleep && !s.passage && !s.boat.aboard && (s.wet || s.night>.24);
}
