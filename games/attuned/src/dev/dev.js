// `?dev=1`: window.__attuned, the scene runner and the counters that capture.mjs reads.
// Address: scene, tick, tier, seed, hud, phone, freeze, stubs (TECH.md 23).
import { cmd } from '../core/commands.js';
import { DT } from '../core/constants.js';
import { sceneFor } from './scenes.js';

export async function installDev(game) {
  const { params, sim, render, avatars, vfx, audio, hud, input, clock, send, hooks, tier } = game;
  let scene = null;
  let tick = 0;
  let simMs = 0;
  let simSteps = 0;
  let frames = null;

  const step = sim.step.bind(sim);
  sim.step = (commands) => {
    const began = performance.now();
    step(commands);
    simMs += performance.now() - began;
    simSteps++;
  };

  // `view` and `play` belong to the presentation and never reach the simulation.
  function deliver(command) {
    if (command.type === 'dev' && command.op === 'view') {
      const { preset = 'fight', aiming, ...args } = command.args;
      const own = preset === 'ritual' || preset === 'witness';
      render.cam.setMode(own ? preset : 'auto', own ? args : { preset, ...args });
      input.ui.aiming = aiming
        ? { slot: aiming.slot, preview: sim.preview(aiming.actor, aiming.slot, { x: aiming.x, y: 0, z: aiming.z }) }
        : null;
    } else if (command.type === 'dev' && command.op === 'play') {
      const { actor, actorId = actor, clip, layer } = command.args;
      avatars.get(actorId)?.play(clip, { layer });
    } else {
      send(command);
    }
  }

  hooks.beforeStep = (snapshot) => {
    if (!scene) return;
    for (const [at, run] of scene.steps) {
      if (at === tick) run(snapshot).forEach(deliver);
    }
    tick++;
    if (scene.loop && tick >= scene.loop) tick = 1;
  };

  /** Advances `ticks` simulation steps with fixed time and draws once. */
  function run(ticks = 1) {
    for (let i = 0; i < ticks; i++) {
      input.ui.now = sim.snapshot.time;
      game.advanceFrame(sim.snapshot.paused ? 0 : DT, false, 1, 1);
    }
    render.draw();
  }

  function start(name) {
    scene = null;
    send(cmd.restart());
    game.advanceFrame(0, false, 1, 1);
    scene = sceneFor(name, { tier });
    tick = 0;
    if (!params.has('hud')) input.ui.hidden = !scene.hud;
    if (!params.has('phone') && scene.phone) input.ui.layout = 'phone';
    hud.setLayout(input.ui.layout);
    return scene;
  }

  function stats() {
    return {
      ...render.stats(),
      vfx: vfx.stats(),
      audio: audio.stats(),
      simMs: simSteps ? simMs / simSteps : 0,
      heapMB: performance.memory ? performance.memory.usedJSHeapSize / 1048576 : null,
      tick: sim.snapshot.tick,
      actors: sim.snapshot.actors.length,
      stubs: game.slots.stubbed,
      clockPaused: clock.paused,
    };
  }

  /** Plays the running scene for `seconds` and reports each whole second. */
  function bench(seconds) {
    return new Promise((resolve) => {
      frames = { list: [], until: seconds, elapsed: 0, simMs, simSteps, resolve };
    });
  }

  function summarise(list) {
    const seconds = new Map();
    for (const f of list) {
      const key = Math.floor(f.at);
      if (!seconds.has(key)) seconds.set(key, []);
      seconds.get(key).push(f);
    }
    const mean = (rows) => {
      const out = { frames: rows.length };
      for (const key of ['frameMs', 'jsMs', 'world', 'characters', 'shadow', 'effects', 'total', 'triangles', 'gpuMs']) {
        const values = rows.map((r) => r[key]).filter((v) => v !== null);
        out[key] = values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100 : null;
      }
      return out;
    };
    const whole = [...seconds.values()].map(mean).filter((s) => s.frames > 5);
    const worst = whole.slice().sort((a, b) => b.frameMs - a.frameMs)[0] ?? null;
    return { average: mean(list), worstSecond: worst, seconds: whole.length };
  }

  const api = {
    ready: false,
    sim, send: deliver, render, avatars, vfx, audio, hud, clock,
    stats,
    run,
    bench,
    scene(name) {
      const found = start(name);
      if (game.url.freeze) run(Number(params.get('tick') ?? found.tick));
      return found;
    },
  };
  window.__attuned = api;
  if (params.get('scene')) api.scene(params.get('scene'));
  else if (game.url.freeze) run(Number(params.get('tick') ?? 1));

  return {
    ready() { api.ready = true; },
    sample(realDt, jsMs) {
      if (!frames || realDt <= 0) return;
      const s = render.stats();
      frames.elapsed += realDt;
      frames.list.push({ at: frames.elapsed, frameMs: realDt * 1000, jsMs, ...s.calls, triangles: s.triangles, gpuMs: s.gpuMs });
      if (frames.elapsed < frames.until) return;
      const result = summarise(frames.list);
      result.simMs = (simMs - frames.simMs) / Math.max(1, simSteps - frames.simSteps);
      frames.resolve(result);
      frames = null;
    },
  };
}
