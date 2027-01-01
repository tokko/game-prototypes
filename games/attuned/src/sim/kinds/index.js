// One entry per spell kind: plan (pure, the preview), begin, and for channels run and end.
import * as basic from './basic.js';
import * as beam from './beam.js';
import * as bulwark from './bulwark.js';
import * as chain from './chain.js';
import * as cone from './cone.js';
import * as constrict from './constrict.js';
import * as dash from './dash.js';
import * as fan from './fan.js';
import * as field from './field.js';
import * as heal from './heal.js';
import * as line from './line.js';
import * as lob from './lob.js';
import * as lobs from './lobs.js';
import * as melee from './melee.js';
import * as meteor from './meteor.js';
import * as obelisk from './obelisk.js';
import * as orb from './orb.js';
import * as orbit from './orbit.js';
import * as pool from './pool.js';
import * as projectile from './projectile.js';
import * as ring from './ring.js';
import * as strike from './strike.js';
import * as taunt from './taunt.js';
import * as tether from './tether.js';

const byKind = Object.fromEntries([
  basic, beam, bulwark, chain, cone, constrict, fan, field, heal, line, lob, lobs, melee, meteor, obelisk, orb, orbit,
  pool, projectile, ring, strike, taunt, tether,
].map((module) => [module.kind, module]));

export const kinds = Object.freeze({
  ...byKind,
  ...Object.fromEntries(['slide', 'flight', 'strike', 'leap', 'blink', 'charge', 'ride', 'glide'].map((t) => [`dash.${t}`, dash])),
});
export { step as dashStep } from './dash.js';
