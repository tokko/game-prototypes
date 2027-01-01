// What an effect may do to the whole picture. "Reduce motion" stops everything that moves it.
export function createScreen({ render }) {
  let still = false;
  return {
    set reduceMotion(on) { still = on; },
    flash(kind, frames) { render.screen.flash(kind, frames); },
    lens(params) { render.screen.lens(still ? null : params); },
    /** size: small, medium or large. */
    shake(size) {
      if (still) return;
      const [degrees, seconds] = { small: [0.15, 0.15], medium: [0.3, 0.25], large: [0.6, 0.4] }[size];
      render.cam.shake(degrees, seconds);
    },
    punch(degrees, seconds) { if (!still) render.cam.punch(degrees, seconds); },
  };
}
