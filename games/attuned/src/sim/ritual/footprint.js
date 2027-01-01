// The ground a form covers and when it is struck (TECH.md 14.3). Hits, preview, decals and the
// cataclysm effects all use the same object.
import { area, centre } from '../../core/shapes.js';
import { data } from '../../data/index.js';
import { corners, lengthOf, spaced } from './stroke.js';

const rules = data.tuning.ritual;
const forms = rules.forms;
const LOOP_POINTS = 48;
const CURVE_POINTS = 16;
const RIFT_PIECE = 5;

const point = (p, i) => ({ x: p[i * 2], z: p[i * 2 + 1] });
const disc = (p, r) => ({ type: 'disc', x: p.x, z: p.z, r });

/** The side a wave sweeps to: where it bulges; for a flat one, away from the caster. */
function waveNormal(points, from) {
  const n = points.length / 2;
  const a = point(points, 0);
  const b = point(points, n - 1);
  const mid = point(points, n >> 1);
  let nx = -(b.z - a.z);
  let nz = b.x - a.x;
  let len = Math.hypot(nx, nz);
  // A curve that ends where it began has no chord to speak of.
  if (len < 1) [nx, nz, len] = [mid.x - from.x, mid.z - from.z, Math.hypot(mid.x - from.x, mid.z - from.z) || 1];
  nx /= len;
  nz /= len;
  const bulge = (mid.x - (a.x + b.x) / 2) * nx + (mid.z - (a.z + b.z) / 2) * nz;
  const away = (mid.x - from.x) * nx + (mid.z - from.z) * nz;
  const outward = (Math.abs(bulge) > 0.5 ? bulge : away) >= 0 ? 1 : -1;
  return { x: nx * outward, z: nz * outward, outward };
}

/** `points`: the line; `sigils`, `echo`: how many; `from`: the caster's place. */
export function footprint(form, points, sigils, echo, from) {
  const n = points.length / 2;
  let shape;
  let steps;
  let outward = 1;
  let normal = null;
  if (form === 'pillar') {
    shape = disc(point(points, 0), forms.pillar.rBase + forms.pillar.rPer * sigils);
  } else if (form === 'field' && n >= 3) {
    shape = { type: 'poly', pts: n > LOOP_POINTS ? spaced(points, LOOP_POINTS).slice(0, -2) : Array.from(points) };
  } else if (form === 'wave' && n >= 3) {
    normal = waveNormal(points, from);
    outward = normal.outward;
    const sweep = forms.wave.sweep + forms.wave.perEcho * echo;
    const pts = spaced(points, Math.min(CURVE_POINTS, n - 1));
    for (let i = pts.length - 2; i >= 0; i -= 2) pts.push(pts[i] + normal.x * sweep, pts[i + 1] + normal.z * sweep);
    shape = { type: 'poly', pts };
  } else if (form === 'chain') {
    const at = corners(points);
    const items = Array.from({ length: at.length / 2 }, (_, i) => disc(point(at, i), forms.chain.r));
    shape = { type: 'multi', items };
    steps = items.map((item, i) => ({ at: i * forms.chain.gap, shape: item }));
  } else if (form === 'vortex') {
    let cx = 0;
    let cz = 0;
    for (let i = 0; i < n; i++) {
      cx += points[i * 2] / n;
      cz += points[i * 2 + 1] / n;
    }
    const near = (i) => Math.hypot(points[i * 2] - cx, points[i * 2 + 1] - cz);
    const inner = point(points, near(0) < near(n - 1) ? 0 : n - 1);
    let r = forms.pillar.rBase;
    for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(points[i * 2] - inner.x, points[i * 2 + 1] - inner.z));
    shape = disc(inner, r);
    steps = [{ at: forms.vortex.pull, shape }];
  } else {
    const half = forms.rift.half;
    const length = lengthOf(points);
    const line = length ? spaced(points, Math.max(1, Math.min(8, Math.ceil(length / RIFT_PIECE)))) : Array.from(points);
    const items = [];
    for (let i = 2; i < line.length; i += 2) {
      items.push({ type: 'capsule', ax: line[i - 2], az: line[i - 1], bx: line[i], bz: line[i + 1], r: half });
    }
    shape = { type: 'multi', items: items.length ? items : [disc(point(points, 0), half)] };
  }
  return {
    form, shape, points: Float32Array.from(points), area: area(shape), centre: centre(shape), outward,
    steps: steps ?? [{ at: 0, shape }],
  };
}

/** Which way a strike pushes "along the stroke": a wave's sweep, else away from the caster. */
export function alongStroke(fp, from) {
  if (fp.form === 'wave' && fp.points.length >= 6) return waveNormal(fp.points, from);
  const dx = fp.centre.x - from.x;
  const dz = fp.centre.z - from.z;
  const d = Math.hypot(dx, dz) || 1;
  return { x: dx / d, z: dz / d };
}

/** Seconds after the strike at which a rift running along the line, or a wave front, reaches (x, z). */
export function delayAt(fp, from, echo, x, z) {
  if (fp.form !== 'rift' && fp.form !== 'wave') return 0;
  const p = fp.points;
  let best = Infinity;
  let reached = 0;
  let run = 0;
  for (let i = 0; i < p.length; i += 2) {
    if (i) run += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    const d = Math.hypot(x - p[i], z - p[i + 1]);
    if (d < best) {
      best = d;
      reached = run;
    }
  }
  if (fp.form === 'rift') return run ? (reached / run) * forms.rift.run : 0;
  return Math.min(1, best / (forms.wave.sweep + forms.wave.perEcho * echo)) * forms.wave.run;
}
