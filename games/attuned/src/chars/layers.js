// The layers of TECH.md 8.4 on flat arrays: base (idle, walk, run, swim), full, upper, add. A change of
// clip never jumps: what the body showed last is kept as an offset that fades away, for the legs and for
// the upper body on their own. A cast therefore cannot disturb the legs. No Three.js.
import { addQ, blendQ, mulConjQ } from './flat.js';
import { isBelow } from './rig.js';
import { sampleClip } from './sampler.js';

const FADE = 0.12;
const ADDS = 4;
const LOWER = 0;
const UPPER = 1;

/**
 * Where a clip stands. `releaseAt` puts the clip's `release` mark (or `whoosh`, or its end) on that time;
 * `dur` is the time from the start to its `land` mark (or its end); afterwards it runs at its own pace.
 */
function timing(clip, start, { releaseAt = null, dur = null, rate = 1 }) {
  const points = [[0, 0]];
  const mark = clip.at.release ?? clip.at.whoosh ?? clip.dur;
  if (releaseAt !== null) points.push([Math.max(releaseAt - start, 0), mark]);
  if (dur !== null) {
    const end = clip.at.land > (releaseAt === null ? 0 : mark) ? clip.at.land : clip.dur;
    if (dur > points.at(-1)[0] && end > points.at(-1)[1]) points.push([dur, end]);
  }
  return { points, rate };
}

function clipTime(player, now) {
  const { points, rate } = player.timing;
  const t = Math.max(now - player.start, 0);
  let i = 0;
  while (i < points.length - 1 && t >= points[i + 1][0]) i++;
  const [t0, c0] = points[i];
  if (i === points.length - 1) return c0 + (t - t0) * rate;
  const [t1, c1] = points[i + 1];
  return c0 + ((t - t0) / (t1 - t0)) * (c1 - c0);
}

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export function createLayers(rig, clips) {
  const size = rig.count * 4;
  const q = new Float32Array(size);
  const hips = new Float32Array(3);
  const restHips = rig.restP.slice(rig.hips * 3, rig.hips * 3 + 3);
  const other = new Float32Array(size);
  const third = new Float32Array(size);
  const otherHips = new Float32Array(3);
  const thirdHips = new Float32Array(3);
  const shown = new Float32Array(size);          // the last pose before the additive layer
  const shownHips = new Float32Array(3);
  const offset = new Float32Array(size);
  const offsetHips = new Float32Array(3);
  const groups = [{ start: -9, fade: 0, ask: 0 }, { start: -9, fade: 0, ask: 0 }];
  let fresh = true;

  const chest = rig.role('chest');
  const spine = rig.role('spine');
  // 0 legs and hips, 1 spine (half), 2 from the chest up
  const mask = Uint8Array.from(rig.names, (_, i) => (isBelow(rig, i, chest) ? 2 : i === spine ? 1 : 0));

  const players = { base: null, full: null, upper: null };
  const adds = [];

  const change = (group, fade) => { groups[group].ask = Math.max(fade, 0.001); };
  function changed(layer, fade) {
    if (layer !== 'upper') change(LOWER, fade);
    change(UPPER, fade);
  }

  function play(name, options, now) {
    const clip = clips.get(name);
    if (!clip) return false;
    const { layer = clip.layer, fade = FADE, hold = false } = options ?? {};
    const player = { clip, start: now, hold, timing: timing(clip, now, options ?? {}), fade, end: null };
    if (layer === 'add') {
      // A new gesture takes over from the one before it; a blow lands on top of either.
      const family = name.split('_')[0];
      for (const old of adds) if (old.clip.name.split('_')[0] === family) old.end ??= now;
      player.fade = adds.some((old) => old.end === now) ? 0.1 : 0;
      adds.push(player);
      if (adds.length > ADDS) adds.shift();
      return true;
    }
    players[layer] = player;
    changed(layer, fade);
    return true;
  }

  function stop(layer, now, fade = FADE) {
    if (layer === 'add') {
      for (const old of adds) old.end ??= now;
    } else if (players[layer]) {
      players[layer] = null;
      changed(layer, fade);
    }
  }

  function sampleRest(clip, t, to, toHips) {
    to.set(rig.restQ);
    toHips.set(restHips);
    sampleClip(clip, t, to, toHips);
  }

  function mix(a, aHips, b, bHips, k) {
    for (let i = 0; i < size; i += 4) blendQ(a, i, b, i, k, a, i);
    for (let c = 0; c < 3; c++) aHips[c] += (bHips[c] - aHips[c]) * k;
  }

  function locomotion(gait, now) {
    const { phase, moving, running, swimming } = gait;
    if (swimming > 0 && clips.has('swim')) {
      const swim = clips.get('swim');
      sampleRest(swim, phase * swim.dur, q, hips);
      if (swimming >= 1) return;
      sampleRest(clips.get('idle'), now, other, otherHips);
      mix(q, hips, other, otherHips, 1 - swimming);
      return;
    }
    if (moving < 1) sampleRest(clips.get('idle'), now, q, hips);
    else q.set(rig.restQ);
    if (moving <= 0) return;
    const walk = clips.get('walk');
    const run = clips.get('run');
    const [to, toHips] = moving < 1 ? [other, otherHips] : [q, hips];
    const first = running >= 1 ? run : walk;
    sampleRest(first, phase * first.dur, to, toHips);
    if (running > 0 && running < 1) {
      sampleRest(run, phase * run.dur, third, thirdHips);
      mix(to, toHips, third, thirdHips, running);
    }
    if (moving < 1) mix(q, hips, other, otherHips, moving);
  }

  /** Drops what has run out and returns where the layer's clip stands. */
  function advance(layer, now) {
    const player = players[layer];
    if (!player) return 0;
    const t = clipTime(player, now);
    if (player.clip.loop || player.hold || t < player.clip.dur) return t;
    stop(layer, now, 0.15);
    return 0;
  }

  function settle(now) {
    for (const [g, group] of groups.entries()) {
      if (group.ask && !fresh) {
        for (let i = 0; i < rig.count; i++) {
          if ((mask[i] === 2) === (g === UPPER)) mulConjQ(q, i * 4, shown, i * 4, offset, i * 4);
        }
        if (g === LOWER) for (let c = 0; c < 3; c++) offsetHips[c] = shownHips[c] - hips[c];
        group.start = now;
        group.fade = group.ask;
      }
      group.ask = 0;
      const left = 1 - ease((now - group.start) / (group.fade || 1));
      if (left <= 0 || !group.fade) continue;
      for (let i = 0; i < rig.count; i++) {
        if ((mask[i] === 2) === (g === UPPER)) addQ(q, i * 4, offset, i * 4, left, q, i * 4);
      }
      if (g === LOWER) for (let c = 0; c < 3; c++) hips[c] += offsetHips[c] * left;
    }
    fresh = false;
    shown.set(q);
    shownHips.set(hips);
  }

  function additive(now) {
    for (let n = adds.length - 1; n >= 0; n--) {
      const player = adds[n];
      const { clip } = player;
      const t = clipTime(player, now);
      const out = player.end === null ? 1 : 1 - (now - player.end) / 0.1;
      if ((!clip.loop && t >= clip.dur) || out <= 0) {
        adds.splice(n, 1);
        continue;
      }
      const w = out * (player.fade ? ease((now - player.start) / player.fade) : 1);
      sampleClip(clip, t, other, null);
      for (let k = 0; k < clip.bones.length; k++) {
        const i = clip.bones[k] * 4;
        if (i >= 0) addQ(q, i, other, i, w, q, i);
      }
    }
  }

  return {
    q, hips, play, stop,
    /** The clip that owns a layer, or null. */
    playing: (layer) => players[layer]?.clip.name ?? null,
    /** Blends from the pose on screen to wherever the clips are by now. */
    resume(fade) { changed('full', fade); },
    update(now, gait) {
      const base = advance('base', now);
      const full = advance('full', now);
      const upper = advance('upper', now);
      if (players.full) sampleRest(players.full.clip, full, q, hips);
      else if (players.base) sampleRest(players.base.clip, base, q, hips);
      else locomotion(gait, now);
      if (players.upper) {
        sampleRest(players.upper.clip, upper, other, otherHips);
        for (let i = 0; i < rig.count; i++) {
          if (mask[i] === 2) for (let c = i * 4; c < i * 4 + 4; c++) q[c] = other[c];
          else if (mask[i] === 1) blendQ(q, i * 4, other, i * 4, 0.5, q, i * 4);
        }
      }
      settle(now);
      if (adds.length) additive(now);
    },
  };
}
