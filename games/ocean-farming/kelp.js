export const kelpBatch = 2;
export const kelpTiming = { grow: 24, wild: 36, repeat: 30, harvest: .59 };

export function bedPlanted(farm) {
  return farm.bed === 'growing' || farm.bed === 'ready';
}

export function bedYield(farm) {
  return farm.secondTime >= kelpTiming.grow ? 2 * kelpBatch : kelpBatch;
}

// The extra rope can be tied partway through a crop. A full cut synchronizes both.
export function fullBedIn(farm) {
  if (!bedPlanted(farm)) return Infinity;
  const first = farm.bed === 'ready' ? kelpTiming.grow : farm.growTime;
  return kelpTiming.grow - Math.min(first, farm.secondTime ?? kelpTiming.grow);
}

export function growBed(farm, seconds) {
  if (!bedPlanted(farm)) return false;
  const waiting = fullBedIn(farm) > 0;
  if (farm.secondTime != null) farm.secondTime = Math.min(kelpTiming.grow, farm.secondTime + seconds);
  if (farm.bed === 'growing') {
    farm.growTime = Math.min(kelpTiming.grow, farm.growTime + seconds);
    if (farm.growTime >= kelpTiming.grow) farm.bed = 'ready';
  }
  return waiting && !fullBedIn(farm);
}

export function cutBed(farm) {
  const amount = bedYield(farm);
  farm.bed = 'growing';
  farm.growTime = 0;
  if (amount > kelpBatch) farm.secondTime = 0;
  return amount;
}
