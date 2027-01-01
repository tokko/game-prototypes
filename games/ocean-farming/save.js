import { start, places, offshore } from './rules.js';

const slot='ocean-farming-camp';
const phases=new Set(['reef','watch','return','bait','fish','line','caught','filleting','prepared','grilling','meal','done','farm']);

export function loadCamp() {
  const initial=start();
  try {
    const saved=JSON.parse(localStorage.getItem(slot));
    if (saved?.version!==1 || !phases.has(saved.game?.phase)) return initial;
    const game=saved.game;
    if (![game.x,game.y,game.z,game.yaw,game.pitch,game.elapsed].every(Number.isFinite)) return initial;
    // Pre-landing saves kept an unused work boat beside the future pontoon.
    const parked=!game.boat?.launched && !game.boat?.aboard && !game.dock?.built;
    const landing=game.z<offshore/2 ? places.mooring : places.launch;
    const boat=parked ? { ...initial.boat, x:landing.x, z:landing.z } : game.boat;
    const legacy=game.salvaged && !game.stock;
    const rack=legacy && game.farm?.rack==='unbuilt',bed=legacy && game.farm?.bed==='unbuilt';
    const stock=legacy ? {wood:2*Number(rack)+Number(bed),cord:Number(rack)+Number(bed),stone:0}
      : {...initial.stock,...game.stock};
    // An old fixed-site plan has no construction preview or inventory reservation.
    const buildPlan=!game.stock && ['rack','bed','solarDryer'].includes(game.buildPlan) ? '' : game.buildPlan ?? '';
    return {
      ...initial,...game,stock,buildPlan,
      farm:{...initial.farm,...game.farm},
      oysters:{...initial.oysters,...game.oysters},
      fishery:{...initial.fishery,...game.fishery},
      dock:{...initial.dock,...game.dock},
      crew:{...initial.crew,...game.crew},
      gear:{...initial.gear,...game.gear},
      crabPot:{...initial.crabPot,...game.crabPot},
      mussels:{...initial.mussels,...game.mussels},
      chart:{...initial.chart,...game.chart, visited:{...game.chart?.visited}},
      boat:{...initial.boat,...boat, speed:0, heel:0},
      saltHouse:{...initial.saltHouse,...game.saltHouse},
      dulse:{...initial.dulse,...game.dulse},
      survey:{...initial.survey,...game.survey, focus:'', observed:{...game.survey?.observed}},
      dryer:{...initial.dryer,...game.dryer},
      fieldCamp:{...initial.fieldCamp,...game.fieldCamp},
    };
  } catch {
    return initial;
  }
}

export function saveCamp(game) {
  try {
    localStorage.setItem(slot,JSON.stringify({ version:1,game }));
  } catch {
    // Private storage settings must leave the camp playable.
  }
}
