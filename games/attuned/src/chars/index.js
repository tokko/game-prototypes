// createAvatars (ARCHITECTURE.md 4.5): one avatar per actor, its level of detail, its shadow, its end.
import * as THREE from 'three';
import { DT } from '../core/constants.js';
import { contains } from '../core/shapes.js';
import { TIERS } from '../core/tiers.js';
import { createBlobs } from './blobs.js';
import { coatRamp } from './coat.js';
import { KINDS } from './kinds.js';

const EVENTS = ['hit', 'death', 'mobility.start', 'mobility.land', 'cast.end', 'hold.miss'];
const ENEMY_RANGE = { high: [12, 25], medium: [0, 20], low: [0, 9] };      // metres: E0, E1, then E2
const STICKY = 1.08;             // a level is only left when the distance is this much over its border

export async function createAvatars({ render, assets, world, data, bus }) {
  const avatars = new Map();
  const { surfaces } = data;
  const shared = {
    time: { value: 0 },
    sun: render.PAINT.uSunDir,
    brush: { value: await assets.texture('art/brush-strokes.webp', { srgb: false, repeat: true }) },
    ramp: coatRamp(data),
    wind: { x: 0, z: 0 },
  };
  const eye = render.camera.position;
  const blobs = createBlobs({ render, world });
  render.fx.add(blobs.mesh);
  let snapshot = null;
  let capsules = null;
  let stock = { tier: render.quality.tier, makers: new Map() };      // the kinds with the levels of a tier
  let coming = null;                                                // the same for a tier that is on its way

  const view = { now: 0, ritual: null, slippery: false };
  const frame = {
    now: 0, count: 0, tier: stock.tier,
    actor: (id) => snapshot.actors.find((a) => a.id === id) ?? null,
    distance: (at) => Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z),
    /** What the director wants to know beyond the actor itself. */
    of(actor) {
      view.now = frame.now;
      view.ritual = actor.ritual ? snapshot.rituals.find((r) => r.id === actor.ritual) ?? null : null;
      view.slippery = actor.side === 'ashen' && snapshot.zones.some((z) => surfaces.kinds[z.kind]?.walk.slip && contains(z.shape, actor.x, actor.z));
      return view;
    },
  };
  const kitFor = (tier) => ({
    render, assets, world, data, bus, shared, frame,
    /** The levels a tier can show or cast. */
    levels(party) {
      if (party) return tier === 'low' ? [1, 2] : [0, 1];
      return tier === 'high' ? [0, 1, 2] : [1, 2];
    },
  });

  /** Loads a kind once. `make` is undefined while it is on its way and null if it has no body of its own. */
  function load(kind, { tier, makers } = stock) {
    let entry = makers.get(kind);
    if (!entry) {
      entry = { make: undefined, done: null };
      entry.done = Promise.resolve(KINDS[kind]?.(kitFor(tier), kind)).then((make) => { entry.make = make ?? null; });
      makers.set(kind, entry);
    }
    return entry;
  }

  /** Another tier needs other levels. The bodies on screen stay until all of those have arrived. */
  function followTier() {
    const { tier } = render.quality;
    if (tier === frame.tier) {
      coming = null;
      return;
    }
    if (coming?.tier !== tier) coming = { tier, makers: new Map() };
    const entries = [...stock.makers.keys()].map((kind) => load(kind, coming));
    if (entries.some(({ make }) => make === undefined)) return;
    for (const avatar of avatars.values()) avatar.dispose();
    avatars.clear();
    stock = coming;
    coming = null;
    frame.tier = tier;
  }

  /** The capsules of the stub stand in for kinds without a body. */
  async function standIns() {
    const { createAvatars: createCapsules } = await import('../stubs/avatars.js');
    capsules ??= await createCapsules({ render, assets, world, data, bus });
  }

  function chooseLevels(s) {
    const { tier } = frame;
    const { partyLod, enemyLod0 } = TIERS[tier];
    const [near, middle] = ENEMY_RANGE[tier];
    const low = tier === 'low';
    let closest = 0;
    for (const avatar of avatars.values()) {
      avatar.far = frame.distance(avatar.root.position);
      avatar.party = data.actors[avatar.kind].side === 'party';
    }
    let others = 0;
    for (const avatar of avatars.values()) {
      if (!avatar.show) continue;
      if (avatar.party) {
        const level = avatar.id === s.controlled ? partyLod[0] : partyLod[1 + (others++ % 2)];
        avatar.show(level, low ? 2 : 1);
        continue;
      }
      const reach = (limit, level) => limit * (avatar.level <= level ? STICKY : 1);
      let level = avatar.far < reach(middle, 1) ? 1 : 2;
      if (enemyLod0 && avatar.far < reach(near, 0)) {
        let rank = 0;
        for (const other of avatars.values()) if (!other.party && other !== avatar && other.far < avatar.far) rank++;
        if (rank < enemyLod0 && closest++ < enemyLod0) level = 0;
      }
      avatar.level = level;
      avatar.show(level, low ? -1 : Math.max(level, 1));
      if (low && avatar.root.visible) blobs.add(avatar.root.position.x, avatar.root.position.z, avatar.radius * 1.5);
    }
  }

  for (const type of EVENTS) bus.on(type, (event) => avatars.get(event.victim ?? event.actor ?? event.holder)?.on?.(event));

  return {
    update(s, alpha, dt) {
      snapshot = s;
      frame.now = s.time - (1 - alpha) * DT;
      frame.count++;
      shared.time.value = frame.now;
      const wind = render.PAINT.uWind.value;
      const gust = wind.z * (2.7 + 1.5 * Math.sin(frame.now * 1.3) + 0.7 * Math.sin(frame.now * 3.7));
      shared.wind.x = wind.x * gust;
      shared.wind.z = wind.y * gust;
      followTier();

      const waiting = [];
      for (const actor of s.actors) {
        if (actor.kind === 'anchor') continue;
        let avatar = avatars.get(actor.id);
        if (!avatar) {
          const { make } = load(actor.kind);
          if (!make) {
            waiting.push(actor);
            continue;
          }
          avatar = make(actor);
          avatars.set(actor.id, avatar);
        }
        avatar.present = frame.count;
        avatar.update(actor, alpha, dt);
      }
      for (const [id, avatar] of avatars) {
        if (avatar.present === frame.count) continue;
        // Whoever dies may leave the simulation before the body has fallen and dissolved.
        if (avatar.dying && !avatar.gone) avatar.update(null, alpha, dt);
        else {
          avatar.dispose();
          avatars.delete(id);
        }
      }
      if (waiting.length && !capsules) standIns();
      capsules?.update({ ...s, actors: waiting }, alpha, dt);
      blobs.begin();
      chooseLevels(s);
      blobs.end();
    },
    get: (actorId) => avatars.get(actorId) ?? capsules?.get(actorId) ?? null,
    /** Loads the kinds and leaves one hidden example of each with the renderer, so that nothing compiles later. */
    async preload(kinds) {
      await Promise.all(kinds.map((kind) => load(kind).done));
      if (kinds.some((kind) => !load(kind).make)) await standIns();
      kinds.forEach((kind, i) => {
        const { root } = load(kind).make?.({ id: -1 - i, kind, element: data.actors[kind].elements[0] ?? null }) ?? {};
        root?.traverse((o) => {
          o.visible = true;
          if (o.isMesh) render.caster(o);
        });
        if (root) render.hold(root);
      });
    },
  };
}
