// Obelisk: a stone column that stands as cover and, cast again, flies.
import { offerAgain } from '../actors.js';
import { aimWithin, along, capsule, disc, enemiesOf, facing, inShape } from '../targeting.js';
import { arrive, burst, hitFor, marked, origin, preview, shooter } from './common.js';

export const kind = 'obelisk';

const own = (ctx, a) => ctx.state.solids.find((s) => s.kind === 'obelisk' && s.owner === a.id);

const square = (p, side) => {
  const h = side / 2;
  return { type: 'poly', pts: [p.x - h, p.z - h, p.x + h, p.z - h, p.x + h, p.z + h, p.x - h, p.z + h] };
};

export function plan(ctx, a, spell, aim) {
  const stone = own(ctx, a);
  if (stone) {
    const from = stone.at;
    const shape = capsule(from, along(from, facing({ x: from.x, z: from.z, yaw: a.yaw }, aim), spell.args.launchRange), spell.args.size / 2);
    return preview(a, spell, { shape, targets: marked(inShape(enemiesOf(ctx, a.side), shape)), range: spell.args.launchRange });
  }
  const at = aimWithin(a, aim, spell.range);
  const shape = disc(at, spell.args.size);
  return preview(a, spell, { shape, landing: at, targets: marked(inShape(enemiesOf(ctx, a.side), shape)) });
}

export function begin(ctx, a, spell, act) {
  const stone = own(ctx, a);
  if (act.again && stone) return launch(ctx, a, spell, act, stone);
  if (stone) ctx.endSolid(stone, 'replaced');
  const { size, h, dur, rise } = spell.args;
  const at = aimWithin(origin(a, act), act, spell.range);
  ctx.spawnSolid({
    kind: 'obelisk', shape: square(at, size), h, owner: a.id, dur, at, spell: spell.id,
    collider: { type: 'circle', x: at.x, z: at.z, r: size / 2, h },
  });
  offerAgain(ctx, a, spell, dur, 1);
  ctx.later(rise, () => {
    const shape = disc(at, size);
    arrive(ctx, a, spell, act, 'impact', at, shape);
    burst(ctx, a, spell, act, shape);
  });
}

function launch(ctx, a, spell, act, stone) {
  const { size, launchRange, launchSpeed, launchR } = spell.args;
  const from = stone.at;
  const yaw = facing({ x: from.x, z: from.z, yaw: a.yaw }, act);
  ctx.endSolid(stone, 'launched');
  const struck = new Set();
  const hit = (v, by = a, more) => {
    if (struck.has(v.id)) return;
    struck.add(v.id);
    ctx.hit(hitFor(ctx, by, spell, act, v, more));
  };
  arrive(ctx, a, spell, act, 'launch', from);
  ctx.spawnProjectile({
    spell, act, owner: a, x: from.x, y: ctx.world.groundY(from.x, from.z) + 1, z: from.z, r: size / 2,
    left: launchRange, pierce: 99, vx: Math.sin(yaw) * launchSpeed, vz: Math.cos(yaw) * launchSpeed,
    onHit: (p, v) => hit(v),
    onEnd: (p) => {
      const shape = disc(p, launchR);
      const by = shooter(ctx, a, p);
      arrive(ctx, a, spell, act, 'end', { x: p.x, z: p.z }, shape);
      for (const v of inShape(enemiesOf(ctx, by.side), shape)) hit(v, by, { from: { x: p.x, z: p.z } });
      ctx.touch(shape, act.element, { owner: by.id, spell: spell.id, cast: act.serial, side: by.side });
    },
  });
}
