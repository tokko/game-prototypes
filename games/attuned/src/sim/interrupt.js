// What a status that blocks an action cuts off at the moment it lands.
import { setWard } from './wards.js';
import { breakCast } from './casts.js';
import { releaseHold } from './holds.js';

export function interrupt(ctx, a, blocks) {
  if (blocks.includes('ward')) setWard(ctx, a, false);
  if (a.hold?.role === 'holder') {
    // Silence leaves the coil closed; what stops the whole body tears it open.
    if (!blocks.includes('basic')) return;
    releaseHold(ctx, a, 'torn');
  }
  if (blocks.includes('cast') || (blocks.includes('mobility') && a.act?.kind === 'mobility')) breakCast(ctx, a);
}
