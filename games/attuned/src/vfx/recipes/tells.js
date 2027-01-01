// Enemy tells (VISUAL 9.2): a crimson shape on the ground that fills from the attacker outwards. When
// it is full the blow lands. One recipe per kind of shape, all the same but the thin aim line.
import { palette } from '../../data/palette.js';
import { alongEdge } from '../outline.js';

const { tell: OUTLINE, tellFront: FRONT } = palette.ashen;
const AIM_LINE = 0.25;
const AIM = '#C8323C';
// The line turns bright this long before the shot.
const LAST = 0.2;
const at = { x: 0, y: 0, z: 0 };

/** Bowman and Hexer: a hairline from the weapon that stays quiet and lights up just before the shot. */
function aimLine(fx, threat) {
  const { shape } = threat;
  const o = { style: 'light', hex: AIM, core: AIM, bright: 1, white: 0.6, width: 0.02, alpha: 0.6 };
  const place = () => {
    if (!fx.socket(threat.actorId, 'Weapon', at)) return false;
    const y = at.y;
    Object.assign(o, { ax: at.x, ay: y, az: at.z, bx: shape.bx, by: fx.ground(shape.bx, shape.bz) + 1.1, bz: shape.bz });
    return true;
  };
  return {
    line: place() ? fx.beam.take(o) : null,
    update(now) {
      const last = now.until - fx.now < LAST;
      o.core = last ? FRONT : AIM;
      o.white = last ? 1.5 : 0.6;
      o.alpha = last ? 1 : 0.6;
      if (place()) this.line?.set(o);
    },
    end() { this.line?.end(); },
  };
}

function travel(fx, e, threat) {
  const { shape } = threat;
  const caster = fx.actor(threat.actorId);
  const aims = shape.type === 'capsule' && shape.r <= AIM_LINE;
  const o = aims ? {
    // The outline of so thin a shape would be a fat double band: one thin line runs along its middle.
    shape: { ...shape, r: 0.03 }, style: 'ground', hex: AIM, to: AIM, fill: 1, alpha: 0.45, grow: Math.max(0.01, threat.until - threat.t0), t0: threat.t0, until: threat.until + 0.05,
  } : {
    shape, style: 'tell', hex: OUTLINE, to: FRONT, bright: 1.25, dim: 1.5, from: caster ? { x: caster.x, z: caster.z } : undefined,
    t0: threat.t0, until: threat.until + 0.05, edge: threat.heavy ? 1 : 0,
  };
  // The shape sits still while it fills, even if the attacker is pushed.
  const decal = fx.decal.hold('tell', o);
  const line = aims ? aimLine(fx, threat) : null;
  let lit = false;
  const rune = caster?.kind === 'hexer' && shape.type === 'disc';
  const iris = rune ? fx.ring.hold({ x: shape.x, z: shape.z, r: shape.r, width: 0.09, hex: FRONT }) : null;
  return {
    update(now) {
      line?.update(now);
      if (aims && !lit && now.until - fx.now < LAST) {
        lit = true;
        decal.set({ ...o, hex: FRONT, to: FRONT, alpha: 0.9 });
      }
      if (!iris) return;
      // The Hexer's rune closes on its target like an iris.
      const k = Math.min(1, (fx.now - now.t0) / Math.max(0.01, now.until - now.t0));
      iris.set({ x: shape.x, z: shape.z, r: shape.r * (1 - k * 0.92), width: 0.09 + 0.1 * k, hex: FRONT, bright: 1.3 + k, dash: 0.32, gap: 0.12, spin: 0.5, lift: 0.07 });
    },
    event(end) {
      if (end.type !== 'tell.end' || (end.why && end.why !== 'done')) return;
      // Full: the outline flashes once as the blow lands.
      const n = fx.budget.count(18, 2);
      alongEdge(shape, n, (x, z, ox, oz) => fx.particles.put({ x, y: fx.ground(x, z) + 0.08, z, v: [ox, 1.6, oz], align: 'velocity', cell: 'spark', size: 0.13, thin: 1.6, life: 0.25, hex: FRONT, to: OUTLINE, bright: 1.6, imp: 2 }));
    },
    end() {
      decal.end();
      line?.end();
      iris?.end();
    },
  };
}

export function register(vfx) {
  for (const type of ['disc', 'capsule', 'sector', 'ring', 'poly', 'multi']) vfx.register(`tell:${type}`, { travel });
}
