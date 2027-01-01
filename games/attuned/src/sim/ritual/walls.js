// What a cataclysm leaves standing (TECH.md 14.3): walls along the drawn line, or a monolith.
import { data } from '../../data/index.js';
import { lengthOf, spaced } from './stroke.js';

const THICK = 0.5;
const PIECE = 5;
const HEIGHT = { ice_jaw: 2.2, ridge: 1.8, monolith: 6 };
const MONOLITH_R = 1;

/** The line the walls follow: the stroke, or a circle for the forms that have no line to stand on. */
function outline(fp) {
  if (fp.form === 'field') return [...fp.points, fp.points[0], fp.points[1]];
  if (fp.form === 'rift' || fp.form === 'wave') return Array.from(fp.points);
  const { x, z } = fp.centre;
  const r = (fp.shape.r ?? data.tuning.ritual.forms.chain.r) * 0.9;
  return Array.from({ length: 13 }, (_, i) => [x + Math.sin((i / 12) * Math.PI * 2) * r, z + Math.cos((i / 12) * Math.PI * 2) * r]).flat();
}

const distanceToPiece = (x, z, [ax, az, bx, bz]) => {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};

export function raise(ctx, r, kind, dur) {
  const fp = r.footprint;
  const common = { kind, h: HEIGHT[kind], owner: r.owner, dur, spell: r.cataclysm };
  if (kind === 'monolith') {
    const { x, z } = fp.centre;
    ctx.spawnSolid({
      ...common, shape: { type: 'disc', x, z, r: MONOLITH_R },
      collider: { type: 'circle', x, z, r: MONOLITH_R, h: common.h },
    });
    return;
  }
  const line = outline(fp);
  const points = spaced(line, Math.max(1, Math.min(12, Math.ceil(lengthOf(line) / PIECE))));
  let pieces = [];
  for (let i = 2; i < points.length; i += 2) pieces.push(points.slice(i - 2, i + 2));
  // A closed wall has a gap towards the caster, so that nobody is walled in.
  if (fp.form !== 'rift' && fp.form !== 'wave' && pieces.length > 2) {
    const gap = pieces.reduce((a, b) => (distanceToPiece(r.x, r.z, b) < distanceToPiece(r.x, r.z, a) ? b : a));
    pieces = pieces.filter((p) => p !== gap);
  }
  const party = ctx.state.actors.filter((a) => a.side === 'party' && a.alive);
  for (const piece of pieces) {
    const [ax, az, bx, bz] = piece;
    if (party.some((a) => distanceToPiece(a.x, a.z, piece) < a.r + THICK + 0.3)) continue;
    ctx.spawnSolid({
      ...common, shape: { type: 'capsule', ax, az, bx, bz, r: THICK },
      collider: { type: 'segment', ax, az, bx, bz, r: THICK, h: common.h },
    });
  }
}
