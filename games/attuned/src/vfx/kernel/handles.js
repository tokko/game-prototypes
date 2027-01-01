// Everything that runs over several frames: handles with an update, and calls that wait.
const GRACE = 10;

export function createHandles({ clock, log }) {
  const list = [];
  const waiting = [];

  return {
    /**
     * Runs `h.update(dt, age)` every frame until `h.until` passes, `h.done` is set, or its owner has
     * been gone for 10 s, then `h.end()` once. `name` is for the log.
     */
    add(h) {
      h.t0 ??= clock.now;
      h.until ??= Infinity;
      h.orphaned = 0;
      list.push(h);
      return h;
    },

    /** Ends a handle now. */
    stop(h) {
      const at = list.indexOf(h);
      if (at < 0) return;
      list.splice(at, 1);
      h.end?.();
    },

    /** Calls `fn(a, b)` after `seconds`. */
    after(seconds, fn, a, b) { waiting.push({ at: clock.now + seconds, fn, a, b }); },

    /** `present(id)` says whether an actor still exists; `h.owner` is an actor id. */
    update(dt, present) {
      for (let i = 0; i < waiting.length; i++) {
        const w = waiting[i];
        if (w.at > clock.now) continue;
        waiting.splice(i--, 1);
        w.fn(w.a, w.b);
      }
      for (let i = 0; i < list.length; i++) {
        const h = list[i];
        if (h.owner && !h.orphaned && !present(h.owner)) h.orphaned = clock.now;
        const lost = h.orphaned && clock.now - h.orphaned > GRACE;
        if (lost) log(`effect ${h.name ?? 'without a name'} outlived its owner by ${GRACE} s and was ended`);
        if (!lost && !h.done && clock.now < h.until) {
          h.update?.(dt, clock.now - h.t0);
          if (!h.done) continue;
        }
        const at = list.indexOf(h);
        if (at < 0) {
          i--;
          continue;
        }
        list.splice(at, 1);
        i = at - 1;
        h.end?.();
      }
    },

    clear() {
      waiting.length = 0;
      while (list.length) list.pop().end?.();
    },

    live: () => list.length,
    waiting: () => waiting.length,
  };
}
