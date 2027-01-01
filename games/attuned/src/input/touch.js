// Fingers on the world (TECH.md 20, VISUAL.md 12): floating stick, camera, drawing, two fingers.
import { screenToWorld } from './aim.js';
import { clock } from './actions.js';
import { canDraw, controlledOf, isPlanted } from './spells.js';

const TRAVEL = 44;             // stick travel, px
const RUN_FROM = 0.7;          // share of the travel where walking turns into running
const SLOP = 10;               // px a finger may wobble and still be a tap
const TAP = 0.3;
const ZONE = { right: 0.39, top: 0.28 };     // where a thumb finds the stick, as shares of the screen
const TURN = 0.006;
const TILT = 0.004;
const PAN = 0.05;
const PINCH = 60;              // px of spread for one zoom step

export function createTouch({ actions, stroke, aim, ui, sim, data, render }) {
  const { twoFingerGap, twoFingerDur, stickDead } = data.tuning.assist;
  const fingers = new Set();
  let pair = null;             // the two-finger gesture while it lasts
  let axis = [0, 0];

  const inZone = (x, y) => x < window.innerWidth * ZONE.right && y > window.innerHeight * ZONE.top;
  const paused = () => sim.snapshot.paused;
  const planted = () => isPlanted(sim.snapshot, controlledOf(sim.snapshot));

  function stick(finger) {
    const dx = finger.x - finger.x0;
    const dy = finger.y - finger.y0;
    const length = Math.hypot(dx, dy);
    const held = Math.min(1, TRAVEL / (length || 1));
    ui.stick = { cx: finger.x0, cy: finger.y0, dx: dx * held, dy: dy * held };
    const actor = controlledOf(sim.snapshot);
    if (length < stickDead || !actor) axis = [0, 0];
    else {
      const { walk, run } = data.actors[actor.kind];
      const size = Math.min(1, length / TRAVEL) < RUN_FROM ? walk / run : 1;
      axis = [(-dy / length) * size, (dx / length) * size];
    }
  }

  /** Ends a line or a camera drag, because the finger now belongs to a two-finger gesture. */
  function drop(finger) {
    finger.line?.up(true);
    finger.line = null;
    finger.role = 'pair';
  }

  const spread = () => Math.hypot(pair.a.x - pair.b.x, pair.a.y - pair.b.y);
  const middle = () => [(pair.a.x + pair.b.x) / 2, (pair.a.y + pair.b.y) / 2];

  function gesture() {
    const distance = spread();
    const [x, y] = middle();
    const dx = x - pair.x;
    const dy = y - pair.y;
    if (Math.abs(distance - pair.from) > SLOP || Math.hypot(x - pair.x0, y - pair.y0) > SLOP) pair.moved = true;
    if (pair.moved) {
      render.cam.zoom((pair.distance - distance) / PINCH);
      if (paused() || planted()) {
        const way = screenToWorld(render.cam.yaw, -dx, -dy);
        render.cam.pan(way.x * PAN, way.z * PAN);
      }
    }
    Object.assign(pair, { distance, x, y });
  }

  function join(a, b) {
    drop(a);
    drop(b);
    pair = { a, b, moved: false };
    const distance = spread();
    const [x, y] = middle();
    Object.assign(pair, { from: distance, distance, x0: x, y0: y, x, y });
  }

  function tap(x, y) {
    if (paused()) actions.orderAt(x, y);
    else {
      const actor = controlledOf(sim.snapshot);
      const target = actor && aim.underCursor(x, y, actor.id);
      if (target?.side === 'ashen') ui.targetId = target.id;
    }
  }

  function begin(finger) {
    const others = [...fingers];
    fingers.add(finger);
    // Two that land together may be the pause tap: decided when both have lifted.
    if (others.length === 1 && finger.t0 - others[0].t0 <= twoFingerGap) {
      others[0].both = finger.both = [others[0], finger];
    }
    // A thumb that lands in the stick's place walks, whatever the other hand is doing.
    const steers = !paused() && !planted() && inZone(finger.x, finger.y) && !others.some((o) => o.role === 'stick');
    const mate = !steers && !pair && others.find((o) => o.role === 'camera' || o.role === 'draw');
    if (mate) return join(mate, finger);
    if (!paused() && canDraw(sim.snapshot, controlledOf(sim.snapshot))) {
      finger.line = stroke.start(finger.x, finger.y, true);
      if (finger.line) finger.role = 'draw';
    } else if (steers) {
      finger.role = 'stick';
      stick(finger);
    }
    return undefined;
  }

  function move(finger, e) {
    const dx = e.clientX - finger.x;
    const dy = e.clientY - finger.y;
    finger.x = e.clientX;
    finger.y = e.clientY;
    finger.far = Math.max(finger.far, Math.hypot(finger.x - finger.x0, finger.y - finger.y0));
    if (finger.role === 'stick') stick(finger);
    else if (finger.role === 'draw') finger.line?.add(finger.x, finger.y);
    else if (finger.role === 'pair' && pair) gesture();
    else if (finger.role === 'camera' && finger.far > SLOP) render.cam.orbit(-dx * TURN, -dy * TILT);
  }

  function end(finger, cancelled) {
    fingers.delete(finger);
    if (cancelled) finger.far = Infinity;       // neither a tap nor half of one
    const short = clock() - finger.t0 < TAP && finger.far < SLOP;
    if (finger.role === 'stick') {
      ui.stick = null;
      axis = [0, 0];
    }
    // A short touch that did not steer is a tap, wherever it landed.
    if ((finger.role === 'camera' || finger.role === 'stick') && short) tap(finger.x, finger.y);
    else if (finger.role === 'draw') finger.line?.up(cancelled);
    else if (finger.role === 'pair' && pair && !fingers.has(pair.a) && !fingers.has(pair.b)) pair = null;
    const { both } = finger;
    if (both && both.every((f) => !fingers.has(f) && f.far < SLOP) && clock() - both[0].t0 < twoFingerDur) {
      actions.pause();
    }
  }

  function down(e) {
    if (ui.menu) return null;
    const x = e.clientX;
    const y = e.clientY;
    const finger = { x, y, x0: x, y0: y, t0: clock(), far: 0, role: 'camera', line: null };
    begin(finger);
    return {
      move: (next) => move(finger, next),
      up: (_, cancelled) => end(finger, cancelled),
    };
  }

  return { down, axis: () => axis };
}
