// Bulwark (VISUAL 6.4): seven plates of forge light that slam up, glow for as long as they
// stand, cool from the outside inwards in the last moment and crumble to cinders. The wall is its own timer.
import { FLAME, lightPool, sparks } from './common.js';

const GOLD = '#F9D89F';
const PERFECT = '#FFF3C4';
const HELD = '#FFE6A8';
const RIM = '#FF9A2E';
const ASH = Object.freeze({ plate: '#8A8680', perfect: '#D8D2C8', rim: '#C0283A' });
const RAISE = 0.08;
const CRUMBLE = 0.2;
const COOL = 0.3;
// As far as the crust gets while the wall stands: the middle plate is still gold when it crumbles.
const CRUSTED = 0.5;
// Below zero no crust shows anywhere, not even at the foot of the outer plates.
const NO_CRUST = -0.1;
const at = { x: 0, y: 0, z: 0 };

/** Ember dots 0.15 m apart on a straight line over the ground, from a hoof to the wall. */
export function emberLine(fx, ax, az, bx, bz, life, delay = 0.1) {
  const length = Math.hypot(bx - ax, bz - az);
  const n = Math.min(110, Math.floor(length / 0.15));
  for (let i = 0; i <= n; i++) {
    const t = n ? i / n : 0;
    const x = ax + (bx - ax) * t;
    const z = az + (bz - az) * t;
    fx.particles.put({ x, y: fx.ground(x, z) + 0.06, z, align: 'flat', cell: 'dab', size: 0.13, end: 0.6, life, delay: t * delay, hex: '#FFD08A', to: RIM, bright: 2.1, erode: 0.3, imp: 4 });
    if (i % 6 === 0) fx.particles.put({ x, y: fx.ground(x, z) + 0.1, z, v: [0, 1.4, 0], cell: 'spark', align: 'velocity', size: 0.1, thin: 2, life: life * 0.8, delay: t * delay, hex: '#FFD08A', to: FLAME.deep, bright: 2, imp: 2 });
  }
}

/** A sun on the middle plate: a disc, a ring and eight rays. It turns to the camera, so it reads from both sides. */
function sun(fx, view, life) {
  const px = view.x + Math.sin(view.yaw) * view.r;
  const pz = view.z + Math.cos(view.yaw) * view.r;
  const eye = fx.render.camera.position;
  const far = Math.hypot(eye.x - px, eye.z - pz) || 1;
  const spot = { x: px + ((eye.x - px) / far) * 0.15, y: fx.ground(px, pz) + view.h * 0.6, z: pz + ((eye.z - pz) / far) * 0.15, life, delay: RAISE, appear: 0.04, erode: 0.2, imp: 4 };
  const parts = [
    fx.cards.put({ ...spot, cell: 'dab', turn: 0, size: 0.46, hex: '#FFD36A', bright: 1.5 }),
    fx.cards.put({ ...spot, cell: 'ring', turn: 0, size: 0.72, hex: '#FF9A2E', bright: 1.3 }),
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    parts.push(fx.cards.put({ ...spot, cell: 'needle', pivot: 1.9, turn: a, thin: 1.3, size: i % 2 ? 0.24 : 0.32, hex: '#FFA83A', bright: 1.4 }));
  }
  return () => parts.forEach((id) => fx.cards.kill(id));
}

const bulwark = {
  tell(fx, e) {
    if (!fx.socket(e.actor, 'Foot_R', at)) return;
    sparks(fx, at.x, at.y + 0.1, at.z, 8, 5);
    fx.cards.put({ x: at.x, y: at.y + 0.2, z: at.z, cell: 'glow', size: 1.4, life: 0.12, hex: RIM, bright: 1.3, add: 1, erode: 0, imp: 3 });
  },

  travel(fx, e, view) {
    const foe = view.side === 'ashen';
    const wall = fx.wall.take();
    // The middle of the arc's circle lies behind the plates: the arc bulges towards the enemy.
    const o = {
      x: view.x, y: view.y, z: view.z, h: view.h, r: view.r, half: view.half, yaw: view.yaw, style: 'plates',
      hex: foe ? ASH.plate : GOLD, rim: foe ? ASH.rim : RIM, alpha: 1, raised: 0, crust: NO_CRUST, white: 1, struck: -1, struckAge: 9, crumbled: 0,
    };
    const holds = view.until - view.t0;
    const dim = foe ? null : sun(fx, view, holds);
    let struckAt = -9;
    let age = fx.now - view.t0;
    let landed = age > RAISE;
    if (!landed && fx.socket(view.owner, 'Foot_R', at)) emberLine(fx, at.x, at.z, view.x + Math.sin(view.yaw) * view.r * 0.96, view.z + Math.cos(view.yaw) * view.r * 0.96, 0.42);
    const edge = (n, put) => {
      for (let i = 0; i < n; i++) {
        const a = view.yaw + ((i + 0.5) / n * 2 - 1) * view.half;
        put(view.x + Math.sin(a) * view.r, view.z + Math.cos(a) * view.r, Math.sin(a), Math.cos(a));
      }
    };
    /** The blow runs on to the plates beside the struck one, weaker from plate to plate. */
    const ripple = (hit) => {
      for (let plate = Math.max(0, hit.plate - 2); plate <= Math.min(6, hit.plate + 2); plate++) {
        const off = Math.abs(plate - hit.plate);
        if (!off) continue;
        const a = view.yaw + ((plate + 0.5) / 7 * 2 - 1) * view.half;
        const x = view.x + Math.sin(a) * (view.r + 0.12);
        const z = view.z + Math.cos(a) * (view.r + 0.12);
        fx.cards.put({ x, y: fx.ground(x, z) + 1.3, z, cell: 'glow', align: 'up', turn: 0, thin: 0.45, size: 3 - off * 0.5, life: 0.24, delay: off * 0.06, hex: '#FFD98A', to: o.rim, bright: 1.7 / off, add: 1, erode: 0, imp: 3 });
      }
    };
    return {
      update(now) {
        age = fx.now - now.t0;
        o.raised = Math.min(1, age / RAISE);
        const perfect = fx.now < now.perfectUntil;
        const window = now.perfectUntil - now.t0;
        const after = Math.max(0, age - window);
        const held = foe ? 0 : 0.3;
        o.white = perfect ? 0.75 : Math.max(held, 0.75 - after * 5);
        o.hex = perfect ? (foe ? ASH.perfect : PERFECT) : foe ? ASH.plate : HELD;
        o.bright = perfect || foe ? 1 : 1.3;
        o.alpha = perfect ? 1 : Math.max(foe ? 0.7 : 0.92, 1 - after * 2.5);
        const cool = Math.min(COOL, holds - window);
        const cooled = Math.max(0, Math.min(1, (age - holds + cool) / cool));
        o.crust = NO_CRUST + (CRUSTED - NO_CRUST) * cooled;
        // Glow on top of the crust would turn it grey.
        o.white *= 1 - 0.7 * cooled;
        o.struckAge = fx.now - struckAt;
        // A blow heats the whole wall for a moment, through the crust, and most of all where it fell.
        o.white = Math.max(o.white, 0.5 * (1 - o.struckAge / 0.35));
        wall?.set(o);
        const mx = now.x + Math.sin(now.yaw) * now.r;
        const mz = now.z + Math.cos(now.yaw) * now.r;
        fx.light.glow(mx, now.y + 1.3, mz, o.rim, 26 * (perfect ? 1 : 0.6) * (1 - cooled * 0.8), 8);
        if (landed || age < RAISE) return;
        landed = true;
        fx.screen.shake('small');
        lightPool(fx, mx, mz, 3.2, foe ? ASH.rim : '#FFC36A', 0.4, 0.9);
        edge(fx.low ? 6 : 11, (x, z, ox, oz) => {
          const y = fx.ground(x, z);
          fx.particles.burst({ n: 4, imp: 3, x, y: y + 0.1, z, dir: [ox * 0.4, 1, oz * 0.4], cone: 0.4, speed: [2, 6], gravity: 11, cell: 'spark', align: 'velocity', size: [0.07, 0.13], thin: 1.8, stretch: 0.3, life: [0.3, 0.6], hex: '#FFE2A0', to: o.rim, bright: 2.2 });
          fx.cards.put({ x: x + ox * 0.2, y: y + 0.2, z: z + oz * 0.2, v: [ox * 1.6, 0.5, oz * 1.6], drag: 3, cell: 'dust', size: 0.7, end: 1.8, life: 0.5, hex: '#E0BC88', to: '#C09660', bright: 1.35, erode: 1, imp: 2 });
        });
      },
      event(hit) {
        if (hit.type === 'bulwark.absorb') {
          o.struck = hit.plate;
          struckAt = fx.now;
          const facing = view.yaw + ((hit.plate + 0.5) / 7 * 2 - 1) * view.half;
          const ox = Math.sin(facing);
          const oz = Math.cos(facing);
          sparks(fx, hit.x, hit.y, hit.z, hit.perfect ? 20 : 9, 8, 3);
          fx.particles.burst({ n: 14, imp: 3, x: hit.x, y: hit.y, z: hit.z, dir: [ox, 0.3, oz], cone: 0.5, speed: [3, 8], gravity: 8, cell: 'spark', align: 'velocity', size: [0.08, 0.14], thin: 1.8, stretch: 0.3, life: [0.25, 0.5], hex: '#FFE2A0', to: o.rim, bright: 2.2 });
          fx.cards.put({ x: hit.x + ox * 0.15, y: hit.y, z: hit.z + oz * 0.15, cell: hit.perfect ? 'ring' : 'glow', size: hit.perfect ? 0.5 : 2, end: hit.perfect ? 5 : 1.4, life: 0.22, hex: '#FFF3C4', to: o.rim, bright: 1.9, add: hit.perfect ? 0 : 1, erode: 0.3, imp: 4 });
          ripple(hit);
        } else if (hit.type === 'bulwark.end') {
          // The follower lets go at once; the plates crumble by themselves.
          const left = { ...o, struck: -1 };
          const ghost = fx.wall.take();
          fx.handles.add({
            name: 'bulwark end', until: fx.now + CRUMBLE,
            update(dt, t) {
              left.crumbled = Math.min(1, t / CRUMBLE);
              left.raised = 1 - 0.25 * (t / CRUMBLE) ** 2;
              left.crust = Math.max(left.crust, 0.9);
              ghost?.set(left);
            },
            end: () => ghost?.end(),
          });
          edge(fx.low ? 7 : 14, (x, z) => {
            const y = fx.ground(x, z);
            fx.particles.burst({ n: 5, imp: 3, x, y: y + 1.3, z, spread: 1, cell: ['shard', 'dab'], size: [0.06, 0.15], life: [0.4, 0.8], speed: 0.7, gravity: 7, floor: y + 0.05, hex: '#3A2A28', to: '#1A1216', bright: 1 });
            fx.particles.burst({ n: 3, imp: 2, x, y: y + 1, z, spread: 1, cell: 'spark', size: [0.06, 0.1], life: [0.4, 0.9], up: [0.3, 1.2], speed: 0.5, hex: '#FFB04A', to: FLAME.deep, bright: 2 });
          });
        }
      },
      end() {
        wall?.end();
        dim?.();
      },
    };
  },
};

export function register(vfx) {
  vfx.register('spell:bulwark', bulwark);
}
