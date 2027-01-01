// Sound, made in the browser (VISUAL.md 13). Nothing exists before the first click, touch or key:
// boot calls start() then, and every event before it is silent.
import { birds, createWind } from './ambience.js';
import { cuesFor } from './cues.js';
import { LOOPS, loopsFor } from './loops.js';
import { createRig } from './rig.js';
import { SOUNDS } from './sounds.js';

const STORE = 'attuned.settings.v1';
const NEAR = 14;

function saved() {
  try {
    return JSON.parse(globalThis.localStorage?.getItem(STORE)) ?? {};
  } catch {
    return {};
  }
}

const context = () => {
  const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  return Context ? new Context({ latencyHint: 'interactive' }) : null;
};

export function createAudio({ data, bus, createContext = context }) {
  const stored = saved();
  const levels = { master: stored.volume ?? 0.8, world: 1, hud: 1, ambience: 1 };
  let muted = !!stored.muted;
  let rig = null;
  let snapshot = null;
  let listener = { x: 0, z: 0 };
  let right = { x: 1, z: 0 };
  let muffled = false;
  let drumAt = 0;
  const loops = new Map();
  const played = new Map();
  const bird = birds();
  let count = 0;

  const look = {
    data,
    actor: (id) => snapshot?.actors.find((a) => a.id === id),
    get controlled() { return snapshot?.controlled; },
  };

  const master = () => rig?.level('master', muted ? 0 : levels.master);

  function place(at, near) {
    if (!at) return { gain: 1, pan: 0 };
    const dx = at.x - listener.x;
    const dz = at.z - listener.z;
    const d = Math.hypot(dx, dz);
    const gain = Math.max(near ? 0 : 0.2, 1 / (1 + (d / NEAR) ** 2));
    return { gain, pan: Math.max(-0.8, Math.min(0.8, (dx * right.x + dz * right.z) / 16)) };
  }

  /** Plays one cue; cues with a key are not repeated inside their gap. */
  function play({ sound, p = {}, level = 1, at = null, delay = 0, key, gap = 0, duck, priority, near }) {
    if (!rig) return false;
    const s = SOUNDS[sound];
    if (!s) return false;
    const now = rig.ctx.currentTime;
    if (key) {
      if (now - (played.get(key) ?? -Infinity) < gap) return false;
      played.set(key, now);
    }
    if (duck) rig.duck(...duck);
    const where = place(at, near);
    if (where.gain * level < 0.04) return false;
    const v = rig.voice({
      bus: s.bus ?? 'world', send: s.send, priority: priority ?? s.priority ?? 1,
      level: level * where.gain * (s.gain ?? 1), pan: where.pan, at: delay,
    });
    if (!v) return false;
    s.play(v, p);
    count++;
    return true;
  }

  function syncLoops(s) {
    const wanted = loopsFor(s, { spells: data.spells, controlled: s.controlled });
    for (const [id, loop] of loops) {
      if (wanted.has(id)) continue;
      rig.release(loop.voice, 0.15);
      loops.delete(id);
    }
    for (const [id, want] of wanted) {
      const kind = LOOPS[want.kind];
      const where = place(want.at);
      let loop = loops.get(id);
      if (!loop) {
        const voice = rig.voice({ level: want.level * where.gain, pan: where.pan, priority: 6, long: true });
        if (!voice) continue;
        loop = { voice, handle: kind.start(voice, want.args ?? {}), cell: Math.floor((want.k ?? 0) * 10) };
        loops.set(id, loop);
      }
      if (want.k !== undefined) kind.set?.(loop.handle, want.k, rig.ctx.currentTime, want.args ?? {});
      if (want.kind === 'ward') {
        // One click for each cell of the capacitor.
        const cell = Math.floor(want.k * 10);
        if (cell > loop.cell && want.level === 1) play({ sound: 'ui:press', level: 0.3, key: 'cell', gap: 0.05 });
        loop.cell = cell;
      }
      if (want.kind === 'gather' && rig.ctx.currentTime >= drumAt) {
        drumAt = rig.ctx.currentTime + 60 / (100 + 60 * want.k);
        play({ sound: 'impact:stone', p: { w: 0 }, level: 0.5 + 0.4 * want.k, at: want.at, priority: 6 });
      }
    }
  }

  function wake() {
    if (rig && rig.ctx.state === 'suspended' && !globalThis.document?.hidden) rig.ctx.resume?.()?.catch?.(() => {});
  }

  function press(event) {
    const node = event.target?.closest?.('[role="button"], button, select, input');
    if (!node) return;
    const label = node.getAttribute('aria-label') ?? '';
    const back = /close|back|resume/.test(label);
    play({ sound: back ? 'ui:back' : 'ui:press', level: node.closest('.menu, .title') ? 1 : 0.5, key: 'press', gap: 0.05 });
  }

  function listen() {
    const doc = globalThis.document;
    if (!doc) return;
    // A touch counts as the player's gesture only when the finger lifts.
    for (const type of ['pointerup', 'touchend', 'click', 'keyup']) globalThis.addEventListener(type, wake, { capture: true });
    globalThis.addEventListener('pointerdown', press, { capture: true });
    globalThis.addEventListener('change', (event) => {
      if (event.target?.closest?.('.menu')) play({ sound: 'ui:press', key: 'press', gap: 0.05 });
    }, { capture: true });
    doc.addEventListener('visibilitychange', () => {
      if (doc.hidden) rig?.ctx.suspend?.()?.catch?.(() => {});
      else wake();
    });
  }

  bus.on('*', (event) => {
    if (!rig || rig.ctx.state === 'suspended') return;
    for (const cue of cuesFor(event, look)) play(cue);
  });

  bus.on('ui:settings', ({ volume, muted: off }) => {
    levels.master = volume ?? levels.master;
    muted = !!off;
    master();
  });

  return {
    start() {
      if (rig) return wake();
      const ctx = createContext();
      if (!ctx) return;
      const phone = globalThis.matchMedia?.('(pointer: coarse)').matches;
      rig = createRig(ctx, { limit: phone ? 24 : 48 });
      for (const [name, value] of Object.entries(levels)) rig.level(name, value);
      master();
      const windOut = rig.voice({ bus: 'ambience', send: 0.1, priority: 10, long: true });
      createWind(ctx, windOut.buffers, windOut.out);
      listen();
      wake();
    },

    update(s, camera, dt) {
      snapshot = s;
      if (!rig) return;
      const me = s.actors.find((a) => a.id === s.controlled) ?? s.actors[0];
      if (me) listener = { x: me.x, z: me.z };
      const m = camera?.matrixWorld?.elements;
      if (m) right = { x: m[0], z: m[2] };
      if (s.paused !== muffled) {
        muffled = s.paused;
        rig.muffle(muffled ? 600 : 8000);
      }
      syncLoops(s);
      const call = bird(dt);
      if (call && s.mode !== 'fight' && s.mode !== 'ritual') {
        const v = rig.voice({ bus: 'ambience', send: 0.7, priority: 0, level: call.level, pan: call.pan });
        if (v) SOUNDS.bird.play(v, {});
      }
    },

    /** Levels 0..1 by bus; `muted` silences everything. */
    set({ muted: off, music, ...next }) {
      Object.assign(levels, next);
      if (off !== undefined) muted = !!off;
      if (!rig) return;
      for (const [name, value] of Object.entries(next)) rig.level(name, value);
      master();
    },

    stats: () => ({ voices: rig?.voices() ?? 0, played: count, state: rig?.ctx.state ?? 'off', volume: muted ? 0 : levels.master }),
  };
}
