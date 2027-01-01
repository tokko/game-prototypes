const kitPrice=11;
const saltSeconds=28;
const cureSeconds=21;
export const maxSalt=6;
const saltYield=3;
const breamNeeded=2;
const cratePay=17;

export function newSaltHouse() {
  return { built:false, tray:'empty', drying:0, salt:0, rack:'empty', curing:0, crates:0, sales:0 };
}

export function saltOptions(s) {
  if (s.phase!=='farm' || s.wet || !s.dock.sales) return [];
  const h=s.saltHouse;
  if (!h.built) return [{ id:'saltTray', label:'Build salt and curing station · 11 coins', disabled:s.farm.coins<kitPrice }];
  const options=[];
  if (h.tray==='empty' && h.salt<=maxSalt-saltYield) {
    options.push({ id:'saltTray', label:'Fill the solar salt tray' });
  }
  if (h.tray==='ready' && h.salt<=maxSalt-saltYield) {
    options.push({ id:'saltTray', label:'Rake 3 portions of sea salt' });
  }
  if (h.rack==='empty' && !h.crates && h.salt && s.fishery.stock>=breamNeeded) {
    options.push({ id:'curingFrame', label:'Salt 2 bream for curing' });
  }
  if (h.rack==='ready') options.push({ id:'curingFrame', label:'Pack the cured bream' });
  if (h.crates) options.push({ id:'saltOrder', label:'Deliver cured bream · 17 coins' });
  return options;
}

export function saltJob(s) {
  const h=s.saltHouse;
  if (!h.built) return ['Build the salt station','saltTray'];
  if (h.crates) return ['Deliver the cured bream','saltOrder'];
  if (h.rack==='ready') return ['Pack cured bream','curingFrame'];
  if (h.rack==='curing') return ['Curing the bream','curingFrame'];
  if (h.salt && s.fishery.stock>=breamNeeded) return ['Salt a batch of bream','curingFrame'];
  if (h.tray==='ready') return ['Rake the sea salt','saltTray'];
  if (!h.salt) return [h.tray==='drying' ? 'Evaporate the salt tray' : 'Fill the salt tray','saltTray'];
  return ['Harvest 2 bream for curing','fishPen'];
}

export function saltHint(s,id) {
  const h=s.saltHouse;
  if (id==='saltTray') return h.tray==='drying' ? 'Brine evaporates in daylight. '+left(saltSeconds-h.drying)+' s of sun left.'
    : 'Evaporate a tray of brine to make coarse sea salt.';
  if (id==='curingFrame') return h.rack==='curing' ? left(cureSeconds-h.curing)+' s to finish the cure.'
    : 'Salt two bream in the covered curing frame.';
  if (id==='saltOrder') return 'The shore buyer pays 17 coins for two cured bream.';
  return '';
}

function left(seconds) {
  return Math.max(1,Math.ceil(seconds));
}

export function saltStatus(h) {
  if (h.crates) return 'Cured bream packed';
  if (h.rack==='ready') return 'Cured bream ready';
  if (h.rack==='curing') return 'Bream curing · '+left(cureSeconds-h.curing)+' s';
  if (h.salt) return h.salt+' sea salt';
  if (h.tray==='drying') return 'Salt drying · '+left(saltSeconds-h.drying)+' s of sun';
  return h.tray==='ready' ? 'Sea salt ready' : 'Salt tray empty';
}

export function useSalt(s,id) {
  const h=s.saltHouse;
  if (!h.built) {
    s.farm.coins-=kitPrice;
    h.built=true;
    return 'Built a salt tray and a curing frame';
  }
  if (id==='saltTray') {
    if (h.tray==='empty') {
      h.tray='drying';
      return 'Solar tray filled with brine';
    }
    h.salt+=saltYield;
    h.tray='empty';
    h.drying=0;
    return 'Raked 3 portions of coarse sea salt';
  }
  if (id==='saltOrder') {
    h.crates--;
    h.sales++;
    s.farm.coins+=cratePay;
    return 'Cured bream delivered · 17 coins';
  }
  if (h.rack==='ready') {
    h.crates++;
    h.rack='empty';
    h.curing=0;
    return 'Packed two cured bream';
  }
  h.salt--;
  s.fishery.stock-=breamNeeded;
  h.rack='curing';
  return 'Salted two bream for the rack';
}

export function drySalt(h,seconds) {
  if (h.tray!=='drying') return false;
  h.drying=Math.min(saltSeconds,h.drying+seconds);
  if (h.drying<saltSeconds) return false;
  h.tray='ready';
  return true;
}

export function cureBream(h,seconds) {
  if (h.rack!=='curing') return false;
  h.curing=Math.min(cureSeconds,h.curing+seconds);
  if (h.curing<cureSeconds) return false;
  h.rack='ready';
  return true;
}
