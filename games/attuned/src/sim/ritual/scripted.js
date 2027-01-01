// Lines and sigils nobody draws by hand: the dev scenes' and the Ashen's.
import { data } from '../../data/index.js';
import { lengthOf } from './stroke.js';

export function devSigils(args, owner) {
  if (args.sigils) return args.sigils;
  const cataclysm = data.cataclysms[args.cataclysm ?? 'sunfall'];
  const n = args.n ?? Math.max(3, cataclysm.pair.length);
  const types = ['strike', 'bind', 'strike', 'dwell', 'echo'];
  const sides = { last_autumn: ['death'], second_spring: ['life'], the_turning: ['life', 'death'] }[cataclysm.id];
  return Array.from({ length: n }, (_, i) => ({
    type: types[i % types.length],
    element: cataclysm.pair[i % cataclysm.pair.length],
    ...(sides && { side: sides[i % sides.length] }),
  }));
}

/** A line that reads as `form`, centred on (x, z), drawn from a caster looking along `yaw`. */
function lineFor(form, x, z, yaw) {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const at = (side, ahead) => [x - cos * side + sin * ahead, z + sin * side + cos * ahead];
  if (form === 'pillar') return at(0, 0);
  if (form === 'rift') return [-8, -4, 0, 4, 8].flatMap((side) => at(side, 0));
  if (form === 'wave') return [-6, -3, 0, 3, 6].flatMap((side) => at(side, -(side * side) / 18));
  if (form === 'chain') return [...at(-7, -3), ...at(-2, 4), ...at(3, -3), ...at(8, 4)];
  const turns = form === 'vortex' ? 2 : 1;
  const points = [];
  for (let i = 0; i <= 24 * turns; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = form === 'vortex' ? 8 - (i / (24 * turns)) * 7 : 7;
    points.push(x + Math.cos(a) * r, z + Math.sin(a) * r);
  }
  return points;
}

/** The widest distance between two points of a line. */
function across(points) {
  let widest = 0;
  for (let i = 0; i < points.length; i += 2) {
    for (let j = i + 2; j < points.length; j += 2) {
      widest = Math.max(widest, Math.hypot(points[j] - points[i], points[j + 1] - points[i + 1]));
    }
  }
  return widest;
}

/**
 * The line a scripted ritual draws: shrunk to the ink there is, or, with `size`, that many metres
 * across whatever the rules say, the ink raised to match.
 */
export function scriptedLine(r) {
  const x = r.at?.x ?? r.x + Math.sin(r.yaw) * 12;
  const z = r.at?.z ?? r.z + Math.cos(r.yaw) * 12;
  const line = lineFor(r.wanted ?? 'field', x, z, r.yaw);
  const wide = across(line);
  if (!wide) return line;
  const k = r.size ? r.size / wide : Math.min(1, r.ink.max / lengthOf(line));
  const scaled = line.map((v, i) => (i % 2 ? z + (v - z) * k : x + (v - x) * k));
  if (r.size) r.ink.max = Math.max(r.ink.max, lengthOf(scaled));
  return scaled;
}
