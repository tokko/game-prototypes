// Turns real time into simulation ticks. Slow motion only scales what is fed in.
import { DT } from './constants.js';

const MAX_TICKS = 5;

export function createClock({ manual = false } = {}) {
  let pending = 0;
  let paused = false;
  let slowFactor = 1;
  let slowLeft = 0;
  const clock = {
    alpha: 1,
    viewDt: 0,
    get paused() { return paused; },
    pause(on) { paused = !!on; },
    /** Runs at `factor` speed for `realSeconds`. */
    slow(factor, realSeconds) {
      slowFactor = factor;
      slowLeft = realSeconds;
    },
    advance(realDt) {
      if (paused || manual) {
        clock.viewDt = 0;
        return 0;
      }
      let dt = Math.max(realDt, 0);
      if (slowLeft > 0) {
        const slowed = Math.min(dt, slowLeft);
        slowLeft -= slowed;
        dt = slowed * slowFactor + (dt - slowed);
      }
      pending += dt;
      const due = Math.floor(pending / DT + 1e-6);
      pending = Math.max(0, pending - due * DT);
      clock.alpha = Math.min(1, pending / DT);
      clock.viewDt = Math.min(dt, MAX_TICKS * DT);
      return Math.min(due, MAX_TICKS);
    },
  };
  return clock;
}
