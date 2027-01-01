// Reading a drawn line (TECH.md 14.2). Lines are flat [x, z, ...] lists.
import { angleDelta } from '../../core/math.js';
import { data } from '../../data/index.js';

const rules = data.tuning.stroke;
const DEG = 180 / Math.PI;

export const lengthOf = (points) => {
  let sum = 0;
  for (let i = 2; i < points.length; i += 2) sum += Math.hypot(points[i] - points[i - 2], points[i + 1] - points[i - 1]);
  return sum;
};

/** The line, cut where the ink runs out. */
export function cutAtInk(points, ink) {
  let left = ink;
  for (let i = 2; i < points.length; i += 2) {
    const [ax, az, bx, bz] = [points[i - 2], points[i - 1], points[i], points[i + 1]];
    const d = Math.hypot(bx - ax, bz - az);
    if (d > left) {
      const head = Array.from(points).slice(0, i);
      // Under a millimetre of ink is rounding, not a last piece of line.
      return left > 1e-3 ? [...head, ax + ((bx - ax) * left) / d, az + ((bz - az) * left) / d] : head;
    }
    left -= d;
  }
  return Array.from(points);
}

/** `count` + 1 points at equal distances along the line, ends included. */
export function spaced(points, count) {
  const total = lengthOf(points);
  const out = [points[0], points[1]];
  if (total <= 0 || count < 1) return out;
  const step = total / count;
  let next = step;
  let run = 0;
  for (let i = 2; i < points.length; i += 2) {
    const [ax, az, bx, bz] = [points[i - 2], points[i - 1], points[i], points[i + 1]];
    const d = Math.hypot(bx - ax, bz - az);
    while (d > 0 && next <= run + d + 1e-9 && out.length / 2 < count) {
      const t = (next - run) / d;
      out.push(ax + (bx - ax) * t, az + (bz - az) * t);
      next += step;
    }
    run += d;
  }
  out.push(points[points.length - 2], points[points.length - 1]);
  return out;
}

const resample = (points) => spaced(points, Math.max(1, Math.round(lengthOf(points) / rules.resample)));

function smooth(points) {
  let line = points;
  for (let pass = 0; pass < 2; pass++) {
    const next = line.slice();
    for (let i = 2; i < line.length - 2; i++) next[i] = (line[i - 2] + 2 * line[i] + line[i + 2]) / 4;
    line = next;
  }
  return line;
}

const heading = (p, i, j) => Math.atan2(p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1]);

/** Indices of the corners of a resampled line: where it turns sharply within a short stretch. */
function cornersOf(p) {
  const n = p.length / 2;
  const k = Math.max(1, Math.round(rules.cornerWindow / rules.resample / 2));
  const turn = Array.from({ length: n }, (_, i) =>
    (i < k || i >= n - k ? 0 : angleDelta(heading(p, i - k, i), heading(p, i, i + k)) * DEG));
  const found = [];
  for (let i = k; i < n - k; i++) {
    const size = Math.abs(turn[i]);
    if (size < rules.cornerDeg) continue;
    let peak = true;
    for (let j = i - k; j <= i + k; j++) {
      if (Math.abs(turn[j]) > size + 1e-6 || (j < i && Math.abs(turn[j]) >= size - 1e-6)) peak = false;
    }
    if (peak) found.push({ index: i, turn: turn[i] });
  }
  return found;
}

/** The ends and corners of a zigzag, at most `most` points. */
export function corners(points, most = 8) {
  const line = smooth(resample(points));
  const at = [0, ...cornersOf(line).map((c) => c.index), line.length / 2 - 1];
  return at.slice(0, most - 1).concat(at.length >= most ? at.at(-1) : []).flatMap((i) => [line[i * 2], line[i * 2 + 1]]);
}

function centroid(p) {
  const n = p.length / 2;
  let x = 0;
  let z = 0;
  for (let i = 0; i < p.length; i += 2) {
    x += p[i];
    z += p[i + 1];
  }
  return { x: x / n, z: z / n };
}

/** How steadily the distance from the middle grows or shrinks along the line. */
function spiralness(p) {
  const c = centroid(p);
  const d = [];
  for (let i = 0; i < p.length; i += 2) d.push(Math.hypot(p[i] - c.x, p[i + 1] - c.z));
  const n = d.length;
  const mi = (n - 1) / 2;
  const md = d.reduce((a, b) => a + b, 0) / n;
  let top = 0;
  let ii = 0;
  let dd = 0;
  for (let i = 0; i < n; i++) {
    top += (i - mi) * (d[i] - md);
    ii += (i - mi) ** 2;
    dd += (d[i] - md) ** 2;
  }
  return ii && dd ? Math.abs(top / Math.sqrt(ii * dd)) : 0;
}

/** pillar, rift, field, vortex, chain or wave: the first rule that fits. */
export function readForm(points, count) {
  if (count < 2) return 'pillar';
  const line = resample(Array.from(points).slice(0, count * 2));
  const length = lengthOf(line);
  if (length < rules.pillarMax) return 'pillar';
  const p = smooth(line);
  const n = p.length / 2;
  let turned = 0;
  for (let i = 2; i < n; i++) turned += angleDelta(heading(p, i - 2, i - 1), heading(p, i - 1, i)) * DEG;
  const ax = p[0];
  const az = p[1];
  const bx = p[n * 2 - 2];
  const bz = p[n * 2 - 1];
  const chord = Math.hypot(bx - ax, bz - az);
  const snap = Math.min(rules.snapMax, Math.max(rules.snapMin, rules.snapFrac * length));
  const total = Math.abs(turned);
  if (chord <= snap && length >= rules.fieldMin && total >= rules.fieldTurnMinDeg && total <= rules.fieldTurnMaxDeg) return 'field';
  let off = 0;
  for (let i = 1; i < n - 1; i++) {
    const cross = Math.abs((bx - ax) * (p[i * 2 + 1] - az) - (p[i * 2] - ax) * (bz - az));
    off = Math.max(off, cross / (chord || 1));
  }
  if (off <= Math.max(rules.riftDevFrac * chord, rules.riftDevMin) && chord >= rules.riftStraight * lengthOf(p)) return 'rift';
  if (total >= rules.vortexTurnDeg && spiralness(p) >= rules.vortexCorrelation) return 'vortex';
  const found = cornersOf(p);
  if (found.length >= 2 && found.some((c, i) => i && Math.sign(c.turn) !== Math.sign(found[i - 1].turn))) return 'chain';
  return 'wave';
}
