// The line while it is drawn, and on the ground beside it what it will become (VISUAL.md 8.5). Once the
// rules have fixed the footprint, the preview is exactly that.
import { ramp } from './skyrig.js';

const CRIMSON = '#C0283A';
const HOT = { fire: '#FFE9B8', frost: '#FFFFFF', storm: '#FFFFFF', stone: '#FFE9B8', void: '#FFFFFF', tide: '#E4F2E6', lifedeath: '#FFF6DC' };

const turnAt = (line, a, b, c) => {
  const first = Math.atan2(line[b * 2] - line[a * 2], line[b * 2 + 1] - line[a * 2 + 1]);
  const second = Math.atan2(line[c * 2] - line[b * 2], line[c * 2 + 1] - line[b * 2 + 1]);
  return Math.atan2(Math.sin(second - first), Math.cos(second - first));
};

/** What a line looks like so far, for a preview only: the rules read it themselves. */
function guess(line, count) {
  let length = 0;
  let turned = 0;
  for (let i = 1; i < count; i++) length += Math.hypot(line[i * 2] - line[i * 2 - 2], line[i * 2 + 1] - line[i * 2 - 1]);
  if (length < 1.5) return 'pillar';
  for (let i = 1; i < count - 1; i++) turned += turnAt(line, i - 1, i, i + 1);
  const chord = Math.hypot(line[count * 2 - 2] - line[0], line[count * 2 - 1] - line[1]);
  if (Math.abs(turned) > 9.4) return 'vortex';
  if (chord < Math.max(1.5, length * 0.08) && length > 6) return 'field';
  return chord > length * 0.95 ? 'rift' : 'wave';
}

export function createPreview({ fx, strips, marks, columns }, view) {
  const strip = strips.take();
  const hatch = marks.take();
  const ghost = strips.take();
  const ghostColumn = columns.take();
  const ashen = view.side === 'ashen';
  let field = null;
  let measured = null;
  let form = null;
  let since = 0;
  let born = fx.now;
  let count = 0;
  let stamp = '';

  const shapeOf = (kind, line, n) => {
    if (kind === 'field' && n > 2) return { type: 'poly', pts: Array.from(line.subarray(0, n * 2)) };
    if (kind === 'pillar') return { type: 'disc', x: line[0], z: line[1], r: 3 };
    if (kind === 'vortex') {
      const x = line[n * 2 - 2];
      const z = line[n * 2 - 1];
      let r = 0;
      for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(line[i * 2] - x, line[i * 2 + 1] - z));
      return { type: 'disc', x, z, r };
    }
    if (kind === 'chain') {
      const items = [{ type: 'disc', x: line[0], z: line[1], r: 3.5 }];
      for (let i = 1; i < n - 1; i++) {
        if (Math.abs(turnAt(line, i - 1, i, i + 1)) > 0.8) items.push({ type: 'disc', x: line[i * 2], z: line[i * 2 + 1], r: 3.5 });
      }
      items.push({ type: 'disc', x: line[n * 2 - 2], z: line[n * 2 - 1], r: 3.5 });
      return { type: 'multi', items };
    }
    return null;
  };

  return {
    id: view.id,

    /** `stroke` is the line of the input if it is this ritual's, a little ahead of the rules. */
    update(r, stroke, dt) {
      const { now } = fx;
      const line = stroke?.points ?? r.line;
      const n = stroke?.count ?? r.lineCount;
      const element = fx.elements[r.dominant] ?? fx.elements.fire;
      const edge = ashen ? CRIMSON : element.signal;
      const hot = ashen ? '#FF9A8A' : HOT[r.dominant] ?? '#FFFFFF';
      if (!line || !n) {
        strip?.set({ kind: 'line', size: 0, hex: edge, alpha: 0 });
        hatch?.set({ kind: 'hatch', field: { x: 0, z: 0, half: 1, r: 1, layer: -1 }, hex: edge, alpha: 0 });
        ghost?.set({ kind: 'band', size: 0, hex: edge, alpha: 0 });
        ghostColumn?.set({ kind: 'shaft', x: 0, y: 0, z: 0, r: 1, h: 1, hex: edge, alpha: 0 });
        count = 0;
        stamp = '';
        return;
      }
      const fixed = r.footprint;
      const read = fixed?.form ?? stroke?.form ?? guess(line, n);
      if (read !== form) {
        form = read;
        since = now;
        if (n > 2) {
          // A ripple runs out from the head when the form is recognised.
          const [x, z] = [line[n * 2 - 2], line[n * 2 - 1]];
          fx.ring.pulse({ x, z, r: [0.2, 2.4], width: [0.3, 0.03], life: 0.45, hex: hot, to: edge, add: 0.6, lift: 0.08 });
        }
      }
      const closed = form === 'field' && (!!fixed || Math.hypot(line[n * 2 - 2] - line[0], line[n * 2 - 1] - line[1]) < 3);
      if (count !== n || stamp !== `${form}${closed}`) {
        strip?.follow(line, n, closed);
        ghost?.follow(line, n, false);
        count = n;
        stamp = `${form}${closed}`;
        const shape = fixed ? fixed.shape : shapeOf(form, line, n);
        if (shape !== measured) {
          field?.free();
          field = shape ? marks.measure(shape) : null;
          measured = shape;
        }
      } else if (fixed && measured !== fixed.shape) {
        field?.free();
        field = marks.measure(fixed.shape);
        measured = fixed.shape;
      }
      const gather = r.phase === 'gathering' ? ramp(now, r.t0, r.until) : 0;
      const fade = ramp(now - born, 0, 0.12);
      const shown = ramp(now - since, 0, 0.25) * fade;
      const full = r.ink.max > 0 && !fixed && r.ink.used > r.ink.max * 0.985 ? 0.97 : 1;
      strip?.set({
        kind: 'line', size: 0.62 + 0.5 * gather, hex: edge, to: ashen ? '#7A1A12' : element.palette.deep === '#3B1E5C' ? edge : element.palette.deep, hot,
        bright: 1.15 + gather * 0.5, alpha: fade, shown: full, add: 0.4,
      });
      const small = field ? Math.min(1.5, Math.max(0.85, 8 / field.r)) : 1;
      if (field) {
        hatch?.set({
          kind: 'hatch', field, hex: edge, to: edge, hot, alpha: shown * (0.75 + 0.35 * gather) * small, ragged: ashen ? 1 : 0,
          heat: ashen && fixed ? Math.max(0.001, gather) : 0, seed: 0.3,
        });
      } else hatch?.set({ kind: 'hatch', field: { x: 0, z: 0, half: 1, r: 1, layer: -1 }, hex: edge, alpha: 0 });
      const wide = form === 'rift' ? fx.data.tuning.ritual.forms.rift.half : 0;
      const sweep = form === 'wave' && !fixed;
      const way = outward(line, n, r);
      if (wide && !fixed) ghost?.set({ kind: 'band', size: wide, hex: edge, hot, alpha: shown * 0.6, add: 0.5 });
      else if (sweep || (fixed && form === 'wave')) {
        ghost?.set({ kind: 'light', size: 1.1, shift: fx.data.tuning.ritual.forms.wave.sweep, outward: fixed?.outward ?? way, hex: edge, to: edge, hot, alpha: shown * 0.5, add: 0.7 });
      } else ghost?.set({ kind: 'band', size: 0, hex: edge, alpha: 0 });
      if (form === 'pillar') ghostColumn?.set({ kind: 'shaft', x: line[0], y: fx.ground(line[0], line[1]), z: line[1], r: 2.6, top: 2.6, h: 40, hex: edge, hot, alpha: shown * 0.45, add: 0.9 });
      else ghostColumn?.set({ kind: 'shaft', x: 0, y: 0, z: 0, r: 1, h: 1, hex: edge, alpha: 0 });
      if (form === 'wave' || form === 'vortex') chevrons(line, n, form, way, edge, shown);

      // Sparks at the head of the line, and light on the ground beside it.
      const hx = line[n * 2 - 2];
      const hz = line[n * 2 - 1];
      if (dt > 0 && !fixed) {
        fx.light.glow(hx, fx.ground(hx, hz) + 0.8, hz, edge, 20, 7);
        fx.particles.put({ x: hx, y: fx.ground(hx, hz) + 0.1, z: hz, v: [fx.rng.range(-1, 1), fx.rng.range(1, 3), fx.rng.range(-1, 1)], gravity: 6, cell: 'spark', align: 'velocity', thin: 2, stretch: 0.2, size: 0.09, life: 0.5, hex: hot, to: edge, bright: 2, add: 0.5, imp: 3 });
        fx.particles.put({ x: hx, y: fx.ground(hx, hz) + 0.25, z: hz, cell: 'glow', size: 1.1, life: 0.06, hex: edge, bright: 1.2, add: 1, erode: 0, imp: 3 });
      }
    },

    end() {
      for (const item of [strip, hatch, ghost, ghostColumn]) item?.end();
      field?.free();
    },
  };

  function outward(line, n, r) {
    const nx = -(line[n * 2 - 1] - line[1]);
    const nz = line[n * 2 - 2] - line[0];
    const m = (n >> 1) * 2;
    const bulge = (line[m] - (line[0] + line[n * 2 - 2]) / 2) * nx + (line[m + 1] - (line[1] + line[n * 2 - 1]) / 2) * nz;
    const away = (line[m] - r.x) * nx + (line[m + 1] - r.z) * nz;
    return (Math.abs(bulge) > 0.5 * Math.hypot(nx, nz) ? bulge : away) >= 0 ? 1 : -1;
  }

  /** Arrows on the ground: the way a wave runs, or the turn of a spiral. */
  function chevrons(line, n, kind, way, hex, alpha) {
    const step = Math.max(1, Math.floor(n / 6));
    for (let i = step; i < n - 1; i += step) {
      const dx = line[i * 2 + 2] - line[i * 2 - 2];
      const dz = line[i * 2 + 3] - line[i * 2 - 1];
      const d = Math.hypot(dx, dz) || 1;
      const beat = (fx.now * 0.9 + i * 0.07) % 1;
      if (kind === 'wave') {
        const nx = (-dz / d) * way;
        const nz = (dx / d) * way;
        const far = 1 + beat * 8;
        const [x, z] = [line[i * 2] + nx * far, line[i * 2 + 1] + nz * far];
        fx.icons.chevron(x, fx.ground(x, z) + 0.12, z, Math.atan2(nx, nz), 0.55, hex, alpha * Math.sin(beat * Math.PI) * 0.9);
      } else {
        fx.icons.chevron(line[i * 2], fx.ground(line[i * 2], line[i * 2 + 1]) + 0.14, line[i * 2 + 1], Math.atan2(dx, dz), 0.45, hex, alpha * (0.4 + 0.5 * beat));
      }
    }
  }
}
