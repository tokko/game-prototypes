// The naga's tail (TECH.md 10). A curve is a polyline in the world; the bones are laid on it by chord
// length. What changes between curves is blended as joint positions, around the victim's axis while one is
// held, so that nothing jumps and nothing cuts through a body. No Three.js.
import { betweenQ, mulQ, rotateV } from './flat.js';

const TURN = Math.PI * 2;
const DEG = Math.PI / 180;
const RT = 0.19;                 // tail radius used for clearance around a victim
const ENTRY = 38 * DEG;          // from her hips to where the coil touches the body
const ROOT_TO_BODY = 0.4;        // her hips stand this far outside the coil
const STEP = 0.1;
const TRAIL = 100;
const WAVE = { size: 0.37, length: 3, from: 0.5, full: 1.6 };      // two bends in her length
const MAX_BEND = 44 * DEG;
const CALM = 0.05;                              // seconds
// Stretched out she would look like a rope: on her way each [bone, k] is k times as thick as modelled.
const STOUT = [[0, 1], [6, 1.42], [9, 1.45], [11, 1.65], [13, 1.58], [16, 1.5], [19, 1.5], [25, 1]];
const SWELL = 4;                 // how fast she takes on that shape, per second
const COIL = { first: 0.44, grow: 0.34 };       // radius of the resting coil at its start, and per loop
const FADE = { coil: 0.4, rest: 0.75, trail: 0.6, strike: 0.2, loose: 0.4 };
const ORBIT = 0.4;               // seconds for her way around the victim

const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => k * k * (3 - 2 * k);
const step = (a, b, x) => smooth(clamp((x - a) / (b - a), 0, 1));
const wrap = (a) => a - TURN * Math.round(a / TURN);

/** `bones` from naga.tail.json; `local` the rest turns of the bones (4 per bone), for the belly of the thin end. */
export function makeTail(bones, local = null) {
  const count = bones.length;
  const length = Float32Array.from(bones, (b) => b.length);
  const radius = Float32Array.from(bones, (b) => b.radius);
  const belly = new Float32Array(count * 3);
  const start = new Float32Array(count + 1);
  const t = new Float32Array(4);
  const y = new Float32Array(3);
  for (let i = 0; i < count; i++) {
    start[i + 1] = start[i] + length[i];
    const a = bones[i].bellyAngle * DEG;
    belly.set([Math.cos(a), 0, Math.sin(a)], i * 3);
    // Behind bone 21 the measured angle is noise: carry the belly on along the rest pose.
    if (i < 21 || !local) continue;
    rotateV(local, i * 4, 0, 1, 0, y, 0);
    betweenQ(0, 1, 0, y[0], y[1], y[2], t, 0);
    rotateV(t, 0, belly[i * 3 - 3], belly[i * 3 - 2], belly[i * 3 - 1], y, 0);
    const back = [-local[i * 4], -local[i * 4 + 1], -local[i * 4 + 2], local[i * 4 + 3]];
    rotateV(back, 0, y[0], y[1], y[2], belly, i * 3);
  }
  const total = start[count];
  const stout = Float32Array.from(radius, (_, i) => {
    const n = Math.max(STOUT.findIndex(([bone]) => bone >= i), 1);
    const [[a, ka], [b, kb]] = [STOUT[n - 1], STOUT[n]];
    return lerp(ka, kb, (i - a) / (b - a));
  });
  return {
    count, length, radius, belly, start, total, stout,
    radiusAt: (s) => radius[clamp(Math.floor((s / total) * count), 0, count - 1)],
  };
}

export function createCurve(capacity = 420) {
  const p = new Float32Array(capacity * 3);
  const curve = {
    p, n: 0, length: 0,
    clear() { curve.n = curve.length = 0; },
    add(x, y, z) {
      const k = curve.n * 3;
      if (curve.n) curve.length += Math.hypot(x - p[k - 3], y - p[k - 2], z - p[k - 1]);
      p[k] = x;
      p[k + 1] = y;
      p[k + 2] = z;
      curve.n++;
    },
    /** A bow from the last point to (x, y, z), with the directions there and here. */
    bow(ax, ay, az, x, y, z, bx, by, bz, parts) {
      const k = (curve.n - 1) * 3;
      const [x0, y0, z0] = [p[k], p[k + 1], p[k + 2]];
      for (let i = 1; i <= parts; i++) {
        const t = i / parts, t2 = t * t, t3 = t2 * t;
        const a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = 3 * t2 - 2 * t3, d = t3 - t2;
        curve.add(a * x0 + b * ax + c * x + d * bx, a * y0 + b * ay + c * y + d * by, a * z0 + b * az + c * z + d * bz);
      }
    },
  };
  return curve;
}

/** Lays the bones on a curve: `out` gets count + 1 joints. Behind the curve's end the tail goes straight on. */
export function solveTail(curve, tail, out, stretch = 1) {
  const { p, n } = curve;
  let k = 0;
  let x = p[0], y = p[1], z = p[2];
  out[0] = x;
  out[1] = y;
  out[2] = z;
  for (let i = 0; i < tail.count; i++) {
    const length = tail.length[i] * stretch;
    while (k < n - 1 && Math.hypot(p[k * 3 + 3] - x, p[k * 3 + 4] - y, p[k * 3 + 5] - z) < length) k++;
    const last = k >= n - 1;
    const a = (last ? n - 2 : k) * 3;
    const ax = last ? x : p[a], ay = last ? y : p[a + 1], az = last ? z : p[a + 2];
    // The end goes on in the direction of a longer piece, which does not flicker.
    const b0 = last ? Math.max(n - 5, 0) * 3 : a;
    let dx = p[a + 3] - p[b0], dy = last ? 0 : p[a + 4] - p[b0 + 1], dz = p[a + 5] - p[b0 + 2];
    const size = Math.hypot(dx, dy, dz) || 1;
    dx /= size;
    dy /= size;
    dz /= size;
    // Where the segment leaves the ball of one bone's length around the last joint.
    const mx = ax - x, my = ay - y, mz = az - z;
    const b = mx * dx + my * dy + mz * dz;
    const c = mx * mx + my * my + mz * mz - length * length;
    const t = -b + Math.sqrt(Math.max(b * b - c, 0));
    x = ax + dx * t;
    y = ay + dy * t;
    z = az + dz * t;
    out.set([x, y, z], i * 3 + 3);
  }
  return out;
}

// A broad victim gives way no further than a slim one.
const coilRadius = ({ r, shrink = 1 }) => r + RT - (1 - shrink) * Math.min(r + RT, 0.45);

/** The sweep around a victim, from her hips down to the ground. `hold` = { x, z, r, yTop, lift, shrink? }. */
export function coilCurve(curve, tail, hips, hold, fit, ground) {
  const base = ground(hold.x, hold.z);
  const R = coilRadius(hold);
  const from = Math.atan2(hips.z - hold.z, hips.x - hold.x);
  const grapple = fit.mode === 'grapple';
  const flat = (grapple ? 120 : fit.loops === 2 ? 360 : 200) * DEG;
  const sweep = fit.loops * TURN - ENTRY;
  const drop = fit.loops === 2 ? 0.38 : 0.1;
  const top = base + (grapple ? 0.9 : hold.yTop + hold.lift - 0.05);
  const start = from + ENTRY;
  const at = (a) => [hold.x + Math.cos(start + a) * R, hold.z + Math.sin(start + a) * R];
  const side = (a) => [-Math.sin(start + a), Math.cos(start + a)];

  curve.clear();
  curve.add(hips.x, hips.y, hips.z);
  const [x0, z0] = at(0);
  const [tx, tz] = side(0);
  const [hx, hz] = side(-ENTRY);
  curve.bow(hx * 0.3, -0.45, hz * 0.3, x0, top, z0, tx * 0.45, -0.05, tz * 0.45, 12);
  const parts = Math.ceil(sweep / (5 * DEG));
  let x = x0, z = z0;
  for (let i = 1; i <= parts; i++) {
    const a = (i / parts) * sweep;
    const wide = R + ROOT_TO_BODY * step(sweep - 150 * DEG, sweep, a);
    const low = ground(hold.x, hold.z) + tail.radiusAt(curve.length);
    const body = top - drop * Math.min(a / flat, 1);
    x = hold.x + Math.cos(start + a) * wide;
    z = hold.z + Math.sin(start + a) * wide;
    curve.add(x, lerp(body, low, step(flat, sweep, a)), z);
  }
  const sweepLength = curve.length;
  // What is left lies on the ground in a wider bow.
  let way = start + sweep + 90 * DEG;
  for (let i = 1; i <= 45; i++) {
    way += STEP / lerp(R + ROOT_TO_BODY, 1.5, Math.min(i / 10, 1));
    x += Math.cos(way) * STEP;
    z += Math.sin(way) * STEP;
    curve.add(x, ground(x, z) + tail.radiusAt(curve.length), z);
  }
  return sweepLength;
}

const probe = createCurve();
const flatGround = () => 0;

/** How often the tail goes around a victim with body radius `r` and coil top `yTop` when he hangs `lift` high. */
export function fitCoil({ r, yTop, lift }, tail) {
  const hips = { x: -(r + RT + ROOT_TO_BODY), y: hipsOver({ yTop }), z: 0 };
  for (const loops of r + RT > 0.95 ? [] : [2, 1]) {
    const fit = { loops, stretch: 1, anchor: 0.4, mode: 'coil' };
    const need = coilCurve(probe, tail, hips, { x: 0, z: 0, r, yTop, lift }, fit, flatGround);
    for (const [stretch, anchor] of [[1, 0.4], [1.08, 0.4], [1.08, 0.3]]) {
      if (need + anchor > tail.total * stretch) continue;
      return { ...fit, stretch: clamp((need + anchor) / tail.total, 1, stretch), anchor };
    }
  }
  return { loops: 0.5, stretch: 1, anchor: 0.3, mode: 'grapple' };
}

const hipsOver = ({ yTop }) => Math.min(1.5, yTop + 0.12);

/** Where her hips have been, newest first. The wave stands still in the world: she slides along it. */
function createTrail() {
  let points = [];
  let loose = false;
  const head = () => points[0];
  const trail = {
    get points() { return points; },
    /** How far along her way she is; the same measure as `way` of the points. */
    get way() { return head().way + Math.hypot(trail.x - head().x, trail.z - head().z); },
    x: 0, z: 0,
    /** A new track for one who stands on (x, z): through `places` ([x, z] each), for what is left of a coil without a wave. */
    reset(x, z, places, wave = 0) {
      let way = points.length ? trail.way : 0;
      points = [];
      for (let n = 1; n < places.length; n++) {
        const [ax, az] = places[n - 1], [bx, bz] = places[n];
        const d = Math.hypot(bx - ax, bz - az);
        for (let s = 0; s < d && points.length < TRAIL; s += STEP) {
          points.push({ x: ax + ((bx - ax) * s) / d, z: az + ((bz - az) * s) / d, way: way - s, wave });
        }
        way -= d;
      }
      if (!points.length) points.push({ x, z, way, wave });      // places without any length between them
      trail.x = x;
      trail.z = z;
      loose = true;
    },
    push(x, z) {
      trail.x = x;
      trail.z = z;
      // What is left of a coil gives way where it meets her new track, or there would be a kink.
      const seam = points.findIndex((p) => !p.wave);
      for (let pass = 0; seam >= 0 && pass < 4; pass++) {
        for (let n = Math.max(seam - 4, 1); n < seam + 16 && n < points.length - 1; n++) {
          const [a, p, b] = [points[n - 1], points[n], points[n + 1]];
          p.x = (a.x + b.x) / 2;
          p.z = (a.z + b.z) / 2;
        }
      }
      // Out of a coil she may pass over its first bow, which must not become a fold.
      if (loose && Math.hypot(x - head().x, z - head().z) < 0.7) return;
      loose = false;
      for (let n = 0; n < TRAIL; n++) {
        const first = head();
        const d = Math.hypot(x - first.x, z - first.z);
        if (!(d >= STEP)) break;
        const next = points.length >= TRAIL ? points.pop() : {};
        next.x = first.x + ((x - first.x) / d) * STEP;
        next.z = first.z + ((z - first.z) / d) * STEP;
        next.way = first.way + STEP;
        next.wave = 1;
        points.unshift(next);
      }
    },
  };
  return trail;
}

/**
 * The whole motion. `ground(x, z)` is the height the tail lies on. `update(input)` with
 * { dt, x, z, yaw, hips: {x, y, z}, swim: 0..1, surface, strike, hold }, where `hips` is where the clip has them in
 * the world, `strike` is true while she throws herself at someone, and `hold` is null or { x, z, r, yTop, lift, kind, shrink } while her coil is around someone.
 * Afterwards `joints` (27 points), `turns` (26 quaternions) and `body` tell where everything is:
 * body = { x, z, turn, out, rise }: turn the body by `turn` around (x, z), then move it outwards and up.
 */
export function createTailMotion(tail, ground) {
  const size = (tail.count + 1) * 3;
  const joints = new Float32Array(size);
  const target = new Float32Array(size);
  const from = new Float32Array(size);
  const last = new Float32Array(size);
  const eased = new Float32Array(size);
  const turns = new Float32Array(tail.count * 4);
  const around = new Float32Array(tail.count + 1);
  const curve = createCurve();
  const trail = createTrail();
  const hips = { x: 0, y: 0, z: 0 };
  const body = { x: 0, z: 0, turn: 0, out: 0, rise: 0 };
  const nest = { x: 0, z: 0, ahead: 0, side: 1 };
  const axis = { x: 0, z: 0, r: 0, yTop: 0, lift: 0, shrink: 1, on: 0, fit: null };
  let mode = '';
  let fade = 0;
  let faded = 0;
  let still = 0;
  let orbit = 0;
  let heading = 0;               // angle of her hips around the axis, counted on over full turns
  let headingFrom = 0;
  let stretch = 1;               // a coil that does not quite reach around lengthens her a little
  let stretchFrom = 1;
  let course = null;             // that of the target's last bone while two lines blend, counted on in the same way
  let fresh = true;
  let swell = 0;

  const motion = {
    joints, turns, body, hips,
    get mode() { return mode; },
    get coiled() { return axis.on; },
    /** How much thicker than modelled bone `i` is at the moment. */
    girth: (i) => 1 + (tail.stout[i] - 1) * swell,
    /** After a teleport: the tail comes along as it lies. */
    shift(dx, dz) {
      for (let k = 0; k < size; k += 3) {
        for (const set of [joints, from]) {
          set[k] += dx;
          set[k + 2] += dz;
        }
      }
      nest.x += dx;
      nest.z += dz;
      trail.reset(trail.x + dx, trail.z + dz, onGround());
    },
  };

  const onGround = () => {
    const places = [];
    for (let k = 9; k < size; k += 3) places.push([joints[k], joints[k + 2]]);
    return places;
  };

  /** Her body goes half around the victim, so that she looks over his shoulder. */
  function circle(at, hold, dt) {
    const way = hold ? 1 : -1;
    orbit = clamp(orbit + (way * dt) / ORBIT, 0, 1);
    hips.x = at.x;
    hips.y = at.y;
    hips.z = at.z;
    body.turn = body.out = body.rise = 0;
    if (!orbit) return;
    body.x = axis.x;
    body.z = axis.z;
    const k = smooth(orbit);
    const dx = at.x - axis.x, dz = at.z - axis.z;
    const d = Math.hypot(dx, dz) || 1e-3;
    const far = lerp(d, axis.r + RT + ROOT_TO_BODY, smooth(Math.min(orbit * 2.5, 1)));
    const angle = Math.atan2(dz, dx) - Math.PI * k;
    body.turn = Math.PI * k;
    body.out = far - d;
    body.rise = (ground(axis.x, axis.z) + hipsOver(axis) - at.y) * k;
    hips.x = axis.x + Math.cos(angle) * far;
    hips.z = axis.z + Math.sin(angle) * far;
    hips.y = at.y + body.rise;
  }

  const straight = ({ x, z }, wx, wz, wave = 0) => trail.reset(x, z, [[x, z], [x + wx * 9, z + wz * 9]], wave);

  function enter(next, input) {
    const loose = mode === 'coil';
    from.set(joints);
    headingFrom = heading;
    stretchFrom = stretch;
    course = null;
    fade = loose ? FADE.loose : FADE[next];
    faded = 0;
    if (next === 'rest') {
      const dx = joints[size - 3] - input.x, dz = joints[size - 1] - input.z;
      nest.ahead = input.yaw;
      // The tip sweeps in on the side it already lies on.
      nest.side = dx * Math.cos(input.yaw) - dz * Math.sin(input.yaw) > 0 ? -1 : 1;
      nest.x = input.x - Math.sin(input.yaw) * 0.05;
      nest.z = input.z - Math.cos(input.yaw) * 0.05;
    } else if (next === 'strike') {
      straight(input, -Math.sin(input.yaw), -Math.cos(input.yaw));
    } else if (next === 'trail' && !loose && mode !== 'strike') {
      const dx = trail.x - input.x, dz = trail.z - input.z;
      const d = Math.hypot(dx, dz) || 1;
      straight(input, dx / d, dz / d, 1);
    }
    mode = next;
  }

  /** From the hips to the place where the tail meets the ground. */
  function column(x, z, wx, wz, height) {
    curve.clear();
    curve.add(hips.x, hips.y, hips.z);
    const y = height(x, z, 0.9);
    const pull = Math.max(hips.y - y, 0.15) * 1.1;
    curve.bow(0, -pull, 0, x, y, z, wx * pull, 0, wz * pull, 14);
  }

  function layTrail(height) {
    const { points } = trail;
    const tall = hips.y - ground(hips.x, hips.z);
    const touch = clamp(0.25 + 0.32 * tall, 0.3, 0.8);
    let begun = false;
    for (let i = 0; i < points.length - 1; i++) {
      const p = points[i];
      const back = trail.way - p.way;
      if (back < touch) continue;
      const a = points[Math.max(i - 1, 0)], b = points[i + 1];
      const d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const wx = (b.x - a.x) / d, wz = (b.z - a.z) / d;
      const swing = WAVE.size * p.wave * step(WAVE.from, WAVE.full, back) * Math.sin((TURN * p.way) / WAVE.length);
      const x = p.x - wz * swing, z = p.z + wx * swing;
      if (begun) curve.add(x, height(x, z, curve.length), z);
      else column(x, z, wx, wz, height);
      begun = true;
    }
  }

  function layNest(height) {
    const fx = Math.sin(nest.ahead), fz = Math.cos(nest.ahead);
    const sx = fz * nest.side, sz = -fx * nest.side;
    const at = (a) => {
      const r = COIL.first + (COIL.grow * a) / TURN;
      return [nest.x + (fx * Math.cos(a) + sx * Math.sin(a)) * r, nest.z + (fz * Math.cos(a) + sz * Math.sin(a)) * r];
    };
    const first = 20 * DEG;
    const [x, z] = at(first);
    column(x, z, sx * Math.cos(first) - fx * Math.sin(first), sz * Math.cos(first) - fz * Math.sin(first), height);
    for (let a = first + 6 * DEG; curve.length < tail.total + 0.5; a += 6 * DEG) {
      const [bx, bz] = at(a);
      const tip = step(tail.total - 1.1, tail.total, curve.length);
      curve.add(bx, height(bx, bz, curve.length) + 0.34 * tip, bz);
    }
  }

  /** The course of the first bone of a chain that does not hang straight down. */
  function firstCourse(set) {
    for (let k = 3; k < size; k += 3) {
      const dx = set[k] - set[k - 3], dz = set[k + 2] - set[k - 1];
      if (Math.hypot(dx, dz) > 0.1) return Math.atan2(dz, dx);
    }
    return 0;
  }

  /** Between two lines on the ground the tail bends: the courses of its bones blend, and it winds or unwinds. */
  function bend(w) {
    let a = firstCourse(from);
    let b = a + wrap(firstCourse(target) - a);
    // Her hips may turn meanwhile; the far end must not change its mind about which way round it goes.
    let end = b;
    for (let k = 3; k < size; k += 3) {
      const bx = target[k] - target[k - 3], bz = target[k + 2] - target[k - 1];
      if (Math.hypot(bx, bz) > 0.05) end += wrap(Math.atan2(bz, bx) - end);
    }
    if (course !== null) b += Math.round((course - end) / TURN) * TURN;
    course = course === null ? end : course + wrap(end - course);
    let [x, y, z] = [hips.x, hips.y, hips.z];
    joints.set([x, y, z]);
    for (let k = 3; k < size; k += 3) {
      const ax = from[k] - from[k - 3], ay = from[k + 1] - from[k - 2], az = from[k + 2] - from[k - 1];
      const bx = target[k] - target[k - 3], by = target[k + 1] - target[k - 2], bz = target[k + 2] - target[k - 1];
      const ah = Math.hypot(ax, az), bh = Math.hypot(bx, bz);
      if (ah > 0.05) a += wrap(Math.atan2(az, ax) - a);
      if (bh > 0.05) b += wrap(Math.atan2(bz, bx) - b);
      const way = lerp(a, b, w);
      const pitch = lerp(Math.atan2(ay, ah), Math.atan2(by, bh), w);
      const length = Math.hypot(bh, by);
      x += Math.cos(way) * Math.cos(pitch) * length;
      y += Math.sin(pitch) * length;
      z += Math.sin(way) * Math.cos(pitch) * length;
      joints.set([x, y, z], k);
    }
  }

  /** Around a victim the joints travel on circles around his axis, never through him. */
  function wind(w, stretch) {
    let a = headingFrom;
    let b = heading;
    curve.clear();
    curve.add(hips.x, hips.y, hips.z);
    for (let k = 0; k < size; k += 3) {
      const ax = from[k] - axis.x, az = from[k + 2] - axis.z, bx = target[k] - axis.x, bz = target[k + 2] - axis.z;
      a += wrap(Math.atan2(az, ax) - a);
      b += wrap(Math.atan2(bz, bx) - b);
      if (!k) continue;
      // The first metres go along with her hips, or she would run into her own tail.
      const along = (heading - headingFrom) * (1 - step(0, 2, tail.start[k / 3]));
      const angle = lerp(a + along, b, w);
      // Drawn in faster than it goes round, or its end would sweep the whole field; let out the same way back.
      const r = lerp(Math.hypot(ax, az), Math.hypot(bx, bz), mode === 'coil' ? 1 - (1 - w) ** 2 : w ** 2);
      curve.add(axis.x + Math.cos(angle) * r, lerp(from[k + 1], target[k + 1], w), axis.z + Math.sin(angle) * r);
    }
    solveTail(curve, tail, joints, stretch);
  }

  /** Where she turned on the spot a joint may skip over the narrow bow in her track: its bones turn there smoothly. */
  function calm(dt) {
    const k = 1 - Math.exp(-dt / CALM);
    let [x, y, z] = last;
    for (let n = 3; n < size; n += 3) {
      const ax = last[n] - x, ay = last[n + 1] - y, az = last[n + 2] - z;
      [x, y, z] = [last[n], last[n + 1], last[n + 2]];
      for (let c = 0; c < 3; c++) eased[n + c] = lerp([ax, ay, az][c], joints[n + c] - joints[n + c - 3], k);
    }
    for (let n = 3; n < size; n++) joints[n] = joints[n - 3] + eased[n];
  }

  /** From the hips on: every bone at its length, no kink, outside the victim, above the ground. */
  function link(stretch, low) {
    let px = 0, py = -1, pz = 0;
    joints[0] = hips.x;
    joints[1] = hips.y;
    joints[2] = hips.z;
    const keep = axis.on > 0 ? coilRadius(axis) - 0.02 : 0;
    const roof = ground(axis.x, axis.z) + axis.yTop + axis.lift + 0.25;
    for (let i = 0; i < tail.count; i++) {
      const k = i * 3;
      const x = joints[k], y = joints[k + 1], z = joints[k + 2];
      const length = tail.length[i] * stretch;
      let dx = joints[k + 3] - x, dy = joints[k + 4] - y, dz = joints[k + 5] - z;
      let d = Math.hypot(dx, dy, dz);
      if (d < 1e-4) [dx, dy, dz, d] = [px, py, pz, 1];
      dx /= d;
      dy /= d;
      dz /= d;
      const dot = dx * px + dy * py + dz * pz;
      if (dot < Math.cos(MAX_BEND)) {
        let ox = dx - px * dot, oy = dy - py * dot, oz = dz - pz * dot;
        let o = Math.hypot(ox, oy, oz);
        // Straight back: always over the same side, or the loop would flip from one to the other.
        if (dot < -0.97 || o < 1e-3) [ox, oy, oz, o] = [pz, 0, -px, Math.hypot(px, pz) || 1];
        const s = Math.sin(MAX_BEND) / o, c = Math.cos(MAX_BEND);
        dx = px * c + ox * s;
        dy = py * c + oy * s;
        dz = pz * c + oz * s;
      }
      let qx = x + dx * length, qy = y + dy * length, qz = z + dz * length;
      for (let n = 0; n < 4; n++) {
        const floor = low(qx, qz, i);
        if (qy < floor) qy = floor;
        const vx = qx - axis.x, vz = qz - axis.z;
        const v = Math.hypot(vx, vz) || 1e-3;
        if (v < keep && qy < roof) {
          qx = axis.x + (vx / v) * keep;
          qz = axis.z + (vz / v) * keep;
        }
        const e = length / (Math.hypot(qx - x, qy - y, qz - z) || 1);
        qx = x + (qx - x) * e;
        qy = y + (qy - y) * e;
        qz = z + (qz - z) * e;
      }
      px = (qx - x) / length;
      py = (qy - y) / length;
      pz = (qz - z) / length;
      joints[k + 3] = qx;
      joints[k + 4] = qy;
      joints[k + 5] = qz;
    }
  }

  /** Bone Y along the chord; the belly starts as her front and rolls towards the ground, or the one she holds. */
  function roll(yaw) {
    let cx = 0, cy = -1, cz = 0;
    belly.set([Math.sin(yaw), 0, Math.cos(yaw)]);
    for (let i = 0; i < tail.count; i++) {
      const k = i * 3;
      const length = Math.hypot(joints[k + 3] - joints[k], joints[k + 4] - joints[k + 1], joints[k + 5] - joints[k + 2]);
      const dx = (joints[k + 3] - joints[k]) / length, dy = (joints[k + 4] - joints[k + 1]) / length, dz = (joints[k + 5] - joints[k + 2]) / length;
      betweenQ(cx, cy, cz, dx, dy, dz, tilt, 0);
      rotateV(tilt, 0, belly[0], belly[1], belly[2], belly, 0);
      const mx = axis.x - joints[k], mz = axis.z - joints[k + 2];
      const m = Math.hypot(mx, mz) || 1;
      const high = axis.on * step(0.2, 0.6, joints[k + 1] - ground(joints[k], joints[k + 2]) - tail.radius[i]) * step(axis.r + 1, axis.r + 0.5, m);
      let ox = (mx / m) * high, oy = high - 1, oz = (mz / m) * high;
      const along = ox * dx + oy * dy + oz * dz;
      ox -= dx * along;
      oy -= dy * along;
      oz -= dz * along;
      const weight = Math.hypot(ox, oy, oz);
      const sin = (belly[1] * oz - belly[2] * oy) * dx + (belly[2] * ox - belly[0] * oz) * dy + (belly[0] * oy - belly[1] * ox) * dz;
      const angle = clamp(Math.atan2(sin, belly[0] * ox + belly[1] * oy + belly[2] * oz) * weight * 0.7, -0.5, 0.5);
      const s = Math.sin(angle / 2);
      tilt.set([dx * s, dy * s, dz * s, Math.cos(angle / 2)]);
      rotateV(tilt, 0, belly[0], belly[1], belly[2], belly, 0);
      turnTo(tail.belly, k, belly, dx, dy, dz, turns, i * 4);
      [cx, cy, cz] = [dx, dy, dz];
    }
  }

  motion.update = (input) => {
    const { dt, hold } = input;
    if (hold) Object.assign(axis, hold);
    if (hold && mode !== 'coil') axis.fit = fitCoil(hold, tail);
    if (fresh) {
      trail.x = input.x;
      trail.z = input.z;
      straight(input, -Math.sin(input.yaw), -Math.cos(input.yaw));
    }
    const moved = Math.hypot(input.x - trail.x, input.z - trail.z);
    still = dt > 0 && moved / dt > 0.35 ? 0 : still + dt;
    circle(input.hips, hold, dt);

    const before = heading;
    heading = before + wrap(Math.atan2(hips.z - axis.z, hips.x - axis.x) - before);
    let next = mode;
    if (hold) next = 'coil';
    else if (input.strike) next = 'strike';
    // Out of a coil the tail first flies straight, then it winds up at her side.
    else if (still === 0 || input.swim > 0.5 || mode === 'coil') next = 'trail';
    else if (still > 0.1 && faded >= fade) next = 'rest';
    if (fresh) next = 'rest';
    if (next !== mode) enter(next, input);
    if (mode === 'trail' && axis.on) {
      // Let go or thrown off: until it is straight the tail points away from him, wherever she is pushed.
      const d = Math.hypot(input.x - axis.x, input.z - axis.z) || 1;
      straight(input, (input.x - axis.x) / d, (input.z - axis.z) / d);
    } else {
      trail.push(input.x, input.z);
    }
    faded = fresh ? fade : faded + dt;
    const w = fresh ? 1 : smooth(clamp(faded / fade, 0, 1));
    axis.on = mode === 'coil' ? 1 : axis.on > 0 && w < 1 ? 1 : 0;

    swell += ((mode === 'trail' && !axis.on ? 1 : 0) - swell) * (1 - Math.exp(-SWELL * dt));

    const { swim, surface } = input;
    const sea = surface - 0.26;
    const low = (x, z, i) => {
      const y = ground(x, z) + tail.radius[i] * motion.girth(i);
      return swim > 0 ? Math.max(y, lerp(y, sea, swim)) : y;
    };
    const height = (x, z, s) => {
      const i = clamp(Math.floor((s / tail.total) * tail.count), 0, tail.count - 1);
      const y = ground(x, z) + tail.radius[i] * motion.girth(i);
      return swim > 0 ? Math.max(y, lerp(y, sea, swim)) : y;
    };
    let long = 1;
    if (mode === 'coil') {
      coilCurve(curve, tail, hips, axis, axis.fit, ground);
      long = axis.fit.stretch;
    } else if (mode === 'rest') layNest(height);
    else layTrail(height);
    stretch = lerp(stretchFrom, long, w);
    solveTail(curve, tail, target, stretch);
    if (w >= 1) joints.set(target);
    else if (axis.on) wind(w, stretch);
    else bend(w);
    if (w >= 1 && !fresh && !axis.on) calm(dt);
    link(stretch, low);
    last.set(joints);
    roll(input.yaw + body.turn);
    fresh = false;
  };
  return motion;
}

const belly = new Float32Array(3);
const tilt = new Float32Array(4);
const local = new Float32Array(4);
const whole = new Float32Array(4);
const spun = new Float32Array(3);

/** The turn that brings local Y to the direction d and the local belly to `to`. */
function turnTo(from, k, to, dx, dy, dz, out, o) {
  betweenQ(0, 1, 0, dx, dy, dz, local, 0);
  rotateV(local, 0, from[k], from[k + 1], from[k + 2], spun, 0);
  const sin = (spun[1] * to[2] - spun[2] * to[1]) * dx + (spun[2] * to[0] - spun[0] * to[2]) * dy + (spun[0] * to[1] - spun[1] * to[0]) * dz;
  const angle = Math.atan2(sin, spun[0] * to[0] + spun[1] * to[1] + spun[2] * to[2]);
  const s = Math.sin(angle / 2);
  whole.set([dx * s, dy * s, dz * s, Math.cos(angle / 2)]);
  mulQ(whole, 0, local, 0, out, o);
}

/** How much the coil is drawn in, as a factor on its radius, `t` seconds after squeeze number `n`. */
export function squeezeAt(t, n) {
  if (!n) return 1;
  const rest = 0.02 * (n - 1);
  const pull = t < 0.08 ? t / 0.08 : 1 - step(0.18, 0.42, t);
  return 1 - rest - 0.12 * pull - 0.02 * (1 - pull) * Math.min(t / 0.08, 1);
}

/** Thickness of the tail at `s` metres from the hips: a bulge runs from the tip to the hips at 10 m/s. */
export function bulgeAt(s, total, t, height) {
  const d = (s - (total - 10 * t)) / 0.32;
  return Math.abs(d) < 3 ? 1 + height * Math.exp(-d * d) : 1;
}
