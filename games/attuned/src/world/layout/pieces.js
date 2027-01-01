// Footprints of the pieces of props.glb, so that a region can list a thing once and get both the
// drawing and the solid. Metres at scale 1, `h` above the ground there.
const circle = (r, h) => ({ type: 'circle', r, h });
const box = (hx, hz, h) => ({ type: 'box', hx, hz, h });

const FOOTPRINTS = {
  rock_a: circle(1, 1.4), rock_b: circle(1.35, 0.8), rock_c: circle(0.75, 1.55),
  rubble_a: box(1.8, 1.3, 3), rubble_b: box(3.8, 1.4, 3), rubble_c: box(1.7, 0.9, 0.8),
  wall_a: box(2, 0.5, 4), wall_low_a: box(1.5, 0.4, 0.8), wall_half_a: box(1, 0.5, 4),
  wall_broken_a: box(2, 0.5, 2.6), wall_broken_b: box(2, 0.5, 2.6),
  pillar_a: circle(0.7, 4), pillar_broken_a: circle(0.7, 2.8), column_a: circle(0.3, 1.4),
  tent: box(2.5, 2.7, 2.6), brazier: circle(0.4, 1.2), crate: box(0.41, 0.41, 0.8), barrel: circle(0.5, 1.1),
  waystone: circle(0.75, 2.3), dead_tree: circle(0.45, 5), banner_pole: circle(0.15, 6.5),
};

/** One placed piece. `sink` lets it into the ground; `scale` may be a number or [x, y, z]. */
export const place = (piece, x, z, yaw = 0, scale = 1, sink = 0) => ({ piece, x, z, yaw, scale, sink });

export function solidsOf(props) {
  const out = [];
  for (const { piece, x, z, yaw, scale, sink } of props) {
    const f = FOOTPRINTS[piece];
    if (!f) continue;
    const [sx, sy, sz] = Array.isArray(scale) ? scale : [scale, scale, scale];
    const h = f.h * sy - sink;
    if (h < 0.35) continue;   // low enough to step over
    out.push(f.type === 'circle' ? { type: 'circle', x, z, r: f.r * Math.max(sx, sz), h }
      : { type: 'box', x, z, hx: f.hx * sx, hz: f.hz * sz, yaw, h });
  }
  return out;
}
