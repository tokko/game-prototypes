// The line of a ritual, drawn with the mouse or a finger (TECH.md 14.2 and 20).
import { cmd } from '../core/commands.js';
import { clock } from './actions.js';
import { canDraw, controlledOf } from './spells.js';

const MAX_POINTS = 2048;
const TRAIL = 48;             // screen points kept for the phone's loupe

export function createStroke({ ui, sim, data, send, aim }) {
  const { minStep, cancelTime, cancelLength } = data.tuning.stroke;
  const points = new Float32Array(MAX_POINTS * 2);

  const drawable = () => canDraw(sim.snapshot, controlledOf(sim.snapshot));

  /** Returns { add(x, y), up(cancelled) }, or null where there is nothing to draw on. */
  function start(x, y, touch) {
    const ground = drawable() ? aim.groundAt(x, y) : null;
    if (!ground) return null;
    const ritual = controlledOf(sim.snapshot).ritual;
    const t0 = clock();
    let count = 1;
    let length = 0;
    points[0] = ground.x;
    points[1] = ground.z;
    const trail = [x, y];
    const show = () => {
      const read = sim.readStroke(points, count, ritual);
      ui.stroke = { points, count, form: read?.form ?? null, ink: read?.ink ?? null };
      ui.finger = { x, y, t0, trail };
    };
    send(cmd.stroke({ phase: 'start', points: [ground.x, ground.z] }));
    show();
    return {
      add(px, py) {
        x = px;
        y = py;
        trail.push(x, y);
        if (trail.length > TRAIL * 2) trail.splice(0, 2);
        ui.finger = { x, y, t0, trail };
        const next = aim.groundAt(px, py);
        if (!next || count >= MAX_POINTS) return;
        const step = Math.hypot(next.x - points[count * 2 - 2], next.z - points[count * 2 - 1]);
        if (step < minStep) return;
        points[count * 2] = next.x;
        points[count * 2 + 1] = next.z;
        count++;
        length += step;
        send(cmd.stroke({ phase: 'add', points: [next.x, next.z] }));
        show();
      },
      up(cancelled) {
        // A stray touch must not spend the ritual; a press that is held is a Pillar.
        const stray = touch && clock() - t0 < cancelTime - 1e-6 && length < cancelLength;
        send(cmd.stroke({ phase: cancelled || stray ? 'cancel' : 'end', points: [] }));
        ui.stroke = null;
        ui.finger = null;
      },
    };
  }

  return { start, drawable };
}
