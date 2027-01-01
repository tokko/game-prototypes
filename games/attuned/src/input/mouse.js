// Mouse on the world: attack or draw with the left button, turn with the right, wall with the middle.
import { screenToWorld } from './aim.js';
import { controlledOf, isPlanted } from './spells.js';

const TURN = 0.005;
const TILT = 0.003;
const PAN = 0.04;          // metres per pixel of the overhead view

export function createMouse({ actions, stroke, aim, ui, sim, data, render }) {
  const cursor = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const planted = () => isPlanted(sim.snapshot, controlledOf(sim.snapshot));

  function move(e) {
    cursor.x = e.clientX;
    cursor.y = e.clientY;
  }

  /** Where the middle button and B raise the wall: under the cursor, or as far as it goes towards the sky. */
  function wallPoint() {
    const me = controlledOf(sim.snapshot);
    return aim.groundAt(cursor.x, cursor.y) ?? (me && aim.skyward(cursor.x, cursor.y, me, data.tuning.bulwark.range));
  }

  /** Right drag: orbit, or slide the overhead view. */
  function turn(e) {
    let { clientX: x, clientY: y } = e;
    return {
      move(next) {
        const dx = next.clientX - x;
        const dy = next.clientY - y;
        x = next.clientX;
        y = next.clientY;
        if (planted()) {
          const way = screenToWorld(render.cam.yaw, -dx, -dy);
          render.cam.pan(way.x * PAN, way.z * PAN);
        } else render.cam.orbit(-dx * TURN, -dy * TILT);
      },
      up() {},
    };
  }

  function down(e) {
    move(e);
    if (ui.menu) return null;
    if (e.button === 2) return turn(e);
    if (e.button === 1) {
      actions.callBulwark(wallPoint());
      return null;
    }
    if (e.button !== 0) return null;
    if (sim.snapshot.paused) {
      actions.orderAt(cursor.x, cursor.y);
      return null;
    }
    if (planted()) {
      const line = stroke.start(cursor.x, cursor.y, false);
      return line && {
        move: (next) => line.add(next.clientX, next.clientY),
        up: (_, cancelled) => line.up(cancelled),
      };
    }
    const press = actions.basic(null);
    return { up: (_, cancelled) => press.up(cancelled) };
  }

  return {
    down,
    move,
    cursor,
    wallPoint,
    wheel(e) {
      e.preventDefault();
      if (!ui.menu) render.cam.zoom(Math.sign(e.deltaY));
    },
  };
}
