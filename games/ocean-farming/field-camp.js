const kitPrice=10;

export function newFieldCamp() {
  return { built:false };
}

export function fieldCampOptions(s,canSleep) {
  if (s.phase!=='farm' || s.wet || !s.survey.paid) return [];
  if (!s.fieldCamp.built) return [{ id:'fieldCamp', label:'Pitch a field shelter · 10 coins', disabled:s.farm.coins<kitPrice }];
  return canSleep ? [{ id:'fieldCamp', label:'Sleep until dawn at the cay' }] : [];
}

export function buildFieldCamp(s) {
  s.farm.coins-=kitPrice;
  s.fieldCamp.built=true;
  return 'Field shelter pitched · Sleep here after dusk';
}
