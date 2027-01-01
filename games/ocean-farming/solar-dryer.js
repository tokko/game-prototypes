import { dulseUnlocked } from './dulse.js';

export const cabinetPrice=14;
const batteryCapacity=18;
const cycleEnergy=8;
const cycleSeconds=7;
const chargeRate=.73;
const portions={ kelp:2, dulse:3 };

export function newDryer() {
  return { built:false, mode:'off', charge:0, crop:'', left:0, batches:0 };
}

export function dryerAvailable(s) {
  return s.phase==='farm' && (s.dock.sales>0 || s.dulse.sales>0);
}

export function dryerOptions(s) {
  if (!dryerAvailable(s) || s.wet) return [];
  const d=s.dryer;
  if (!d.built) return [];
  const options=[];
  if (d.mode!=='off') options.push({ id:'solarPause', label:'Pause automatic drying' });
  if (d.mode!=='kelp') options.push({ id:'solarKelp', label:'Auto-dry kelp' });
  if (d.mode!=='dulse' && dulseUnlocked(s)) options.push({ id:'solarDulse', label:'Auto-dry dulse' });
  return options;
}

export function dryerStatus(s) {
  const d=s.dryer;
  if (!d.built) return 'Kit available';
  const battery=Math.round(100*d.charge/batteryCapacity)+'% battery';
  if (d.crop) return 'Drying '+d.crop+' · '+Math.ceil(d.left)+' s · '+battery;
  if (d.mode==='off') return 'Paused · '+battery;
  return 'Waiting for '+d.mode+' or charge · '+battery;
}

export function dryerHint(s,target) {
  if (target!=='solarDryer') return '';
  return s.dryer.built ? 'Auto-drying draws from the crew crate too. A stocked pen keeps 2 fresh kelp in reserve.'
    : 'Build a solar cabinet to dry spare seaweed automatically.';
}

export function useDryer(s,id,price=cabinetPrice) {
  const d=s.dryer;
  if (id==='solarDryer') {
    s.farm.coins-=price;
    d.built=true;
    d.charge=4;
    return 'Solar cabinet built · Choose kelp or dulse';
  }
  if (id==='solarPause') {
    d.mode='off';
    return d.crop ? 'New drying cycles paused · Current batch continues' : 'Automatic drying paused';
  }
  d.mode=id==='solarKelp' ? 'kelp' : 'dulse';
  return 'Automatic drying set to '+d.mode;
}

function stockOf(s,crop) {
  return crop==='kelp' ? s.farm : s.dulse;
}

function reserve(s,crop) {
  return crop==='kelp' && s.fishery.pen!=='unbuilt' && s.fishery.pen!=='empty' ? 2 : 0;
}

export function runDryer(s,seconds,sunny) {
  const d=s.dryer;
  if (!d.built) return '';
  const rate=sunny ? chargeRate : 0;
  let notice='';
  while (seconds>0) {
    if (d.crop) {
      const step=Math.min(seconds,d.left);
      d.charge=Math.min(batteryCapacity,d.charge+step*rate);
      d.left-=step;
      seconds-=step;
      if (!d.left) {
        stockOf(s,d.crop).dried+=portions[d.crop];
        notice='Cabinet dried '+portions[d.crop]+' '+d.crop;
        d.batches++;
        d.crop='';
      }
      continue;
    }
    const stored=d.mode==='kelp' ? s.crew.kelpStock : 0;
    if (d.mode==='off' || stockOf(s,d.mode).fresh+stored<portions[d.mode]+reserve(s,d.mode)) {
      d.charge=Math.min(batteryCapacity,d.charge+seconds*rate);
      break;
    }
    if (d.charge<cycleEnergy) {
      if (!rate) break;
      const wait=(cycleEnergy-d.charge)/rate;
      if (wait>=seconds) {
        d.charge=Math.min(cycleEnergy,d.charge+seconds*rate);
        break;
      }
      seconds-=wait;
      d.charge=cycleEnergy;
    }
    const fromCrate=Math.min(stored,portions[d.mode]);
    s.crew.kelpStock-=fromCrate;
    stockOf(s,d.mode).fresh-=portions[d.mode]-fromCrate;
    d.charge-=cycleEnergy;
    d.crop=d.mode;
    d.left=cycleSeconds;
  }
  return notice;
}
