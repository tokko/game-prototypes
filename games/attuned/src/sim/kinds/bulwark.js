// Borran raises the Bulwark where he aims; its workings are in ../bulwark.js.
import { sector, aimWithin, facing } from '../targeting.js';
import { preview } from './common.js';

export const kind = 'bulwark';

export function plan(ctx, a, spell, aim) {
  const at = aimWithin(a, aim, spell.range);
  const shape = sector(at, aim.yaw ?? facing(a, at), spell.args.arcDeg, spell.args.r + 0.3, spell.args.r - 0.3);
  return preview(a, spell, { shape, landing: at });
}

export function begin(ctx, a, spell, act) {
  ctx.raiseBulwark(a, aimWithin(a, act, spell.range), act.yaw);
}
