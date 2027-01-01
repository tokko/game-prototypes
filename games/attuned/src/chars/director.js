// Reads what an actor does and starts the clips of data/clips.js on its avatar (ARCHITECTURE.md 7). It
// only speaks when something changes, so a clip that dev mode plays is left alone. No Three.js.

const SPENT = 0.3;               // seconds after a landing or release until walking may cut the clip
const find = (statuses, id) => statuses.find((s) => s.id === id) ?? null;

/**
 * `body` = { play(clip, options), stop(layer, fade), has(clip), playing(layer) -> clip or null }. `update`
 * takes the ActorView and { now, ritual, slippery }: the ritual that plants the actor, if any, and
 * whether it stands on ice that is not its own.
 */
export function createDirector(kind, data, body) {
  const { spell: spells, shift: shifts, act: names } = data.clips;
  const rows = new Map(data.clips.required[kind].map((c) => [c.name, c]));
  const length = (clip) => rows.get(clip)?.dur ?? 0;
  const loops = (clip) => rows.get(clip)?.loop ?? false;
  const party = data.actors[kind].side === 'party';
  const has = (clip) => clip && body.has(clip);
  let full = '';                 // what the full layer shows, as a key; '' = the legs are free
  let since = 0;
  let clearAt = Infinity;        // from here on walking ends the full clip
  let wasDown = false;
  let knocked = false;
  let act = 0;
  let phase = '';
  let upper = '';
  let blow = '';                 // the second clip of the act that runs, still to come
  let shiftAt = null;
  let squeezed = 0;
  let sigils = 0;
  let hitAt = -1;
  let slipping = false;

  function setFull(key, clip, options, now) {
    if (key === full) return;
    if (clip === null) {
      body.stop('full', options?.fade);
    } else {
      if (!has(clip)) return;
      body.play(clip, { layer: 'full', ...options });
    }
    full = key;
    since = now;
    clearAt = Infinity;
  }

  /** A clip that plays once and is then followed by a loop. */
  function chain(key, first, loop, options, now) {
    if (full !== key && full !== `${key}+`) setFull(key, first, { hold: true, ...options }, now);
    else if (full === key && now - since >= length(first)) setFull(`${key}+`, loop, { fade: 0.2 }, now);
  }

  function startAct(view, now) {
    const a = view.act;
    act = a.serial;
    phase = a.phase;
    blow = '';
    if (a.kind === 'basic') {
      const row = spells[a.spell];
      const clip = row?.alt && a.serial % 2 ? row.alt : row?.clip ?? names.basic[a.serial % 2];
      body.play(clip, { layer: 'upper', releaseAt: a.releaseAt, fade: 0.05 });
      upper = 'act';
      return;
    }
    const row = spells[a.spell];
    if (!row || !has(row.clip)) return;
    const options = { releaseAt: a.releaseAt, fade: 0.06 };
    if (row.layer === 'upper') {
      const second = row.then && a.spell === 'obelisk' && view.again?.spell === 'obelisk';
      body.play(second ? row.then : row.clip, { layer: 'upper', ...options });
      upper = 'act';
      if (a.spell !== 'obelisk' && has(row.then) && !loops(row.then)) blow = row.then;
      return;
    }
    // A mobility clip leaves the ground at the release and lands when the spell does.
    const flight = data.spells[a.spell]?.args?.dur;
    if (a.kind === 'mobility' && flight && !row.then) options.dur = a.releaseAt - now + flight;
    setFull(`act:${a.serial}`, row.clip, { ...options, hold: Boolean(row.then) }, now);
    clearAt = a.releaseAt + (flight ?? 0) + SPENT;
  }

  function strike() {
    if (blow) body.play(blow, { layer: 'upper', fade: 0.05 });
    blow = '';
  }

  /** The second clip of a two-part spell: a loop starts at the release, a blow there or when the hold ends. */
  function followAct(view, now) {
    const a = view.act;
    if (a.phase === phase) return;
    phase = a.phase;
    if (phase === 'recover') strike();
    const { then } = spells[a.spell] ?? {};
    if (!has(then) || !loops(then) || (phase !== 'run' && phase !== 'hold')) return;
    if (rows.get(then).layer === 'upper') body.play(then, { layer: 'upper', fade: 0.08 });
    else setFull(`act:${a.serial}:${then}`, then, { fade: 0.08 }, now);
  }

  function endAct(now) {
    const cut = phase === 'tell';
    if (upper === 'act') {
      if (blow && !cut) strike();
      else if (cut || loops(body.playing('upper'))) body.stop('upper', 0.12);
      upper = '';
    }
    if (full.startsWith('act:') && (cut || loops(body.playing('full')))) setFull('', null, { fade: 0.12 }, now);
    act = 0;
    phase = '';
    blow = '';
  }

  /** States that take the whole body, strongest first. Returns true when one of them does. */
  function overwhelmed(view, frame) {
    const { now } = frame;
    const { statuses, hold, act: a } = view;
    if (!view.alive || view.down) {
      wasDown = true;
      chain('down', names.fall, names.down, { fade: 0.08 }, now);
      return true;
    }
    if (wasDown) {
      wasDown = false;
      setFull('up', party ? names.revived : names.rise, { fade: 0.1 }, now);
      clearAt = now + 0.45;
    }
    if (find(statuses, 'knockdown')) {
      knocked = true;
      chain('knockdown', names.knockdown, names.down, { fade: 0.06 }, now);
      return true;
    }
    if (knocked) {
      knocked = false;
      const until = a?.kind === 'rise' ? a.until - now : 0.7;
      setFull('rise', names.rise, { dur: until }, now);
      clearAt = now + until * 0.8;
    }
    if (hold?.role === 'held') {
      const torn = hold.phase === 'torn' && has(names.held.torn);
      const clip = torn ? names.held.torn : has(names.held[kind]) ? names.held[kind] : names.held.default;
      setFull(`held:${torn}`, clip, { fade: 0.15 }, now);
      return true;
    }
    if (hold?.role === 'holder') {
      setFull(`hold:${hold.phase}`, names.hold[hold.phase], { fade: 0.08, hold: hold.phase !== 'hold' }, now);
      if (hold.lastSqueeze > squeezed && has(names.hold.squeeze)) body.play(names.hold.squeeze, { layer: 'add' });
      squeezed = hold.lastSqueeze;
      return true;
    }
    if (a?.kind === 'stagger') {
      if (act !== a.serial) {
        act = a.serial;
        phase = a.phase;
        setFull(`stagger:${a.serial}`, names.stagger, { fade: 0.05 }, now);
        clearAt = Math.min(a.until, now + 0.6);
      }
      return true;
    }
    if (view.airborne && a?.kind !== 'mobility' && has(names.float)) {
      setFull('float', names.float, { fade: 0.15 }, now);
      return true;
    }
    return false;
  }

  function planted(ritual, now) {
    const table = party ? names.ritual : names.ashenRitual;
    if (ritual.sigils.length > sigils && now - since > 0.05 && full !== 'ritual:planting') {
      setFull(`ritual:sigil:${ritual.sigils.length}`, table.inscribe, { fade: 0.08 }, now);
    } else if (!full.startsWith('ritual:sigil') || now - since > length(table.inscribe)) {
      const { phase: at } = ritual;
      const once = at === 'planting' || at === 'striking' || at === 'leaving';
      if (!(at === 'inscribing' && full === 'ritual:planting' && now - since < length(table.planting))) {
        setFull(`ritual:${at}`, table[at], { fade: 0.15, hold: once }, now);
      }
    }
    sigils = ritual.sigils.length;
  }

  return {
    /** Legs and hips belong to a full-body clip. */
    get busy() { return full !== ''; },
    /** The moment of a blow or a landing that only an event tells. */
    on(event) {
      if (event.type === 'mobility.land' && full.startsWith('act:')) {
        const row = spells[event.spell];
        const last = row?.end ?? row?.then;
        if (!has(last) || loops(last)) return;
        setFull(`land:${event.time}`, last, { fade: 0.02 }, event.time);
        clearAt = event.time + 0.12;
      } else if (event.type === 'hold.miss' && has(names.hold.miss)) {
        setFull(`miss:${event.time}`, names.hold.miss, { fade: 0.08 }, event.time);
      } else if (event.type === 'cast.end' && event.why !== 'done') {
        blow = '';
        if (!has('fizzle') || (upper !== 'act' && phase !== 'tell')) return;
        body.play('fizzle', { layer: 'upper' });
        upper = 'fizzle';
      } else if (event.type === 'hit' && event.damage > 0 && event.time - hitAt > 0.25 && has(names.hit)) {
        hitAt = event.time;
        body.play(names.hit, { layer: 'add' });
      }
    },
    update(view, frame) {
      const { now, ritual } = frame;
      const taken = overwhelmed(view, frame);
      const a = view.act;
      if (taken) {
        if (upper) body.stop('upper', 0.08);
        upper = blow = '';
        sigils = 0;
        if (a && a.kind !== 'stagger') act = a.serial;
      } else {
        if (full.startsWith('held') || full.startsWith('hold') || full === 'float') setFull('', null, { fade: 0.2 }, now);
        const mine = a && (a.kind === 'cast' || a.kind === 'basic' || a.kind === 'mobility');
        if (mine && a.serial !== act) startAct(view, now);
        else if (mine) followAct(view, now);
        else if (act) endAct(now);

        if (ritual) planted(ritual, now);
        else if (full.startsWith('ritual')) {
          sigils = 0;
          if (full !== 'ritual:leaving' || now - since > 0.6) setFull('', null, { fade: 0.3 }, now);
        }
        const slips = frame.slippery && view.speed > 0.5;
        if (slips && !slipping && !full && has(names.slip)) {
          setFull('slip', names.slip, { fade: 0.08 }, now);
          clearAt = now + 0.45;
        }
        slipping = slips;
        // The body is free again when its clip has run out, or as soon as the actor walks off.
        const running = view.speed > 0.6 && now > clearAt && !act;
        const over = full && !full.startsWith('ritual') && body.playing('full') === null;
        if (full && (running || over)) setFull('', null, { fade: 0.14 }, now);

        const stance = view.ward?.committing && has(names.ward) ? names.ward
          : has('guard_circle') && view.engaged && !full && view.speed < 2.6 ? 'guard_circle' : '';
        const waits = (upper === 'fizzle' || stance === 'guard_circle') && upper !== stance && body.playing('upper');
        if (upper !== 'act' && !waits && stance !== upper) {
          if (stance) body.play(stance, { layer: 'upper', fade: 0.15 });
          else if (upper) body.stop('upper', 0.18);
          upper = stance;
        }
      }
      if (view.shift && view.shift.t0 !== shiftAt) {
        shiftAt = view.shift.t0;
        const clip = shifts[view.shift.to];
        if (has(clip)) body.play(clip, { layer: 'add', releaseAt: view.shift.readyAt, dur: view.shift.until - now });
      }
    },
  };
}
