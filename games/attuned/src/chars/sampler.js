// Reads the clip files of ARCHITECTURE.md 9.3 into flat arrays on the bones of one rig. No Three.js.

/**
 * `sets` are clip sets (header plus `bin`); a name in an earlier set hides the same name in a later one.
 * `rig` = { names, hips (index), restP }. Returns Map(name -> Clip), with
 * Clip = { name, dur, loop, layer, speed, frames, turns, bones, hips, events, at }, where `at` holds the
 * time of each kind of event and `bones[n]` is the rig's bone of track n.
 */
export function readClips(sets, rig) {
  const index = new Map(rig.names.map((name, i) => [name, i]));
  const rest = [0, 1, 2].map((c) => rig.restP[rig.hips * 3 + c]);
  const clips = new Map();
  for (const set of sets) {
    // A set made on a rig of another size moves the hips in proportion.
    const ratio = set.hipsRest ? Math.hypot(...rest) / Math.hypot(...set.hipsRest) : 1;
    for (const [name, head] of Object.entries(set.clips)) {
      if (clips.has(name)) continue;
      let offset = head.offset;
      let hips = null;
      if (head.hips) {
        hips = new Float32Array(set.bin, offset, head.frames * 3).slice();
        offset += hips.byteLength;
        for (let i = 0; i < hips.length; i++) hips[i] = (hips[i] - set.hipsRest[i % 3]) * ratio + rest[i % 3];
      }
      const bones = Int16Array.from(head.tracks, (track) => index.get(set.bones[track]) ?? -1);
      const at = {};
      for (const event of head.events ?? []) at[event.name] ??= event.t;
      clips.set(name, {
        name, dur: head.dur, loop: head.loop, layer: head.layer, speed: head.speed ?? 0, frames: head.frames,
        turns: new Int16Array(set.bin, offset, head.tracks.length * head.frames * 4), bones, hips,
        events: head.events ?? [], at,
      });
    }
  }
  return clips;
}

/** Turns of the clip's tracks at `t` seconds into `q` (bone * 4), hips into `hips`; other bones are left alone. */
export function sampleClip(clip, t, q, hips) {
  const { dur, frames, turns, bones } = clip;
  const time = clip.loop ? ((t % dur) + dur) % dur : t < 0 ? 0 : t > dur ? dur : t;
  const f = (time / dur) * (frames - 1);
  const i = Math.min(Math.floor(f), frames - 2);
  const k = f - i;
  for (let n = 0; n < bones.length; n++) {
    if (bones[n] < 0) continue;
    const a = (n * frames + i) * 4;
    const b = a + 4;
    const ax = turns[a], ay = turns[a + 1], az = turns[a + 2], aw = turns[a + 3];
    const bx = turns[b], by = turns[b + 1], bz = turns[b + 2], bw = turns[b + 3];
    const u = ax * bx + ay * by + az * bz + aw * bw < 0 ? -k : k;
    const s = 1 - k;
    const x = ax * s + bx * u, y = ay * s + by * u, z = az * s + bz * u, w = aw * s + bw * u;
    const scale = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
    const o = bones[n] * 4;
    q[o] = x * scale;
    q[o + 1] = y * scale;
    q[o + 2] = z * scale;
    q[o + 3] = w * scale;
  }
  if (clip.hips && hips) {
    for (let c = 0; c < 3; c++) hips[c] = clip.hips[i * 3 + c] * (1 - k) + clip.hips[i * 3 + 3 + c] * k;
  }
}
