// Effects: events start them, the snapshot keeps them (ARCHITECTURE.md 10). This file only decides
// which recipe is called when; what is drawn stands in recipes/ and kernel/.
import { Vector3 } from 'three';
import { DT } from '../core/constants.js';
import { lerp } from '../core/math.js';
import { loadOptional } from '../modules.js';
import { createBodies } from './bodies.js';
import { createKernel } from './kernel/index.js';
import { createMarkers } from './markers.js';
import { registerAll } from './recipes/index.js';
import { createRegistry } from './registry.js';
import { groundSheath, travelSheath } from './sheath.js';

const NOTHING = Object.freeze({ update() {}, end() {} });

export async function createVfx({ render, avatars, assets, world, data, bus, clock }) {
  const kernel = await createKernel({ render, assets, world, data });
  const registry = createRegistry({ log: kernel.log, elements: data.elements, surfaces: data.surfaces });
  const queue = [];
  const point = new Vector3();
  let snapshot = null;
  let alpha = 1;
  let frame = 0;

  const actor = (id) => {
    const { actors } = snapshot;
    for (let i = 0; i < actors.length; i++) if (actors[i].id === id) return actors[i];
    return null;
  };
  const spellOf = (id) => {
    const spell = data.spells[id];
    if (spell?.kind === 'basic') return registry.get(`basic:${spell.owner}`);
    return registry.get(`spell:${spell?.base ?? id}`);
  };

  // What a recipe gets: the kernel's modules and the few questions it may ask about the game.
  const fx = {
    __proto__: kernel,
    data, world, avatars, render, clock, actor,
    get s() { return snapshot; },
    get alpha() { return alpha; },
    elements: data.elements,
    ground: (x, z) => world.groundY(x, z),
    /** Drawn position of an actor's feet, written into `out`. */
    feet(id, out) {
      const a = actor(id);
      if (!a) return null;
      out.x = lerp(a.px, a.x, alpha);
      out.y = lerp(a.py, a.y, alpha);
      out.z = lerp(a.pz, a.z, alpha);
      return out;
    },
    /** World position of a socket, written into `out`; the chest of the view if there is no avatar. */
    socket(id, name, out) {
      const avatar = avatars.get(id);
      if (avatar) {
        avatar.socket(name, point);
        out.x = point.x;
        out.y = point.y;
        out.z = point.z;
        return out;
      }
      if (!fx.feet(id, out)) return null;
      out.y += actor(id).h * 0.6;
      return out;
    },
    freeze(id, seconds) { avatars.get(id)?.freeze(seconds); },
    recipe: (key) => registry.get(key),
    has: (key) => registry.has(key),
  };

  const vfx = { register: registry.register, has: registry.has, kernel, fx, update, stats: () => kernel.stats() };
  await registerAll(vfx);
  const ritual = await loadOptional('vfx/ritual/index.js');
  const rituals = ritual ? await ritual.createRitual({ vfx, fx, render, avatars, assets, world, data, bus, clock }) : null;
  const bodies = createBodies(fx);
  const markers = createMarkers(fx);

  /** Keeps one open handle per view of a snapshot list. */
  function createFollower(open) {
    const entries = [];
    return {
      entries,
      update(list, dt, place) {
        for (let i = 0; i < list.length; i++) {
          const view = list[i];
          let entry = null;
          for (let n = 0; n < entries.length; n++) if (entries[n].id === view.id) entry = entries[n];
          if (!entry) {
            entry = { id: view.id, mark: 0, handle: open(view) ?? NOTHING, sheath: null };
            if (view.sheath) entry.sheath = travelSheath(fx, view.sheath, view.r);
            entries.push(entry);
          }
          entry.mark = frame;
          const at = place?.(view);
          entry.handle.update?.(view, dt, at);
          entry.sheath?.update(at, dt);
        }
        for (let i = entries.length - 1; i >= 0; i--) {
          if (entries[i].mark === frame) continue;
          const [gone] = entries.splice(i, 1);
          gone.handle.end?.();
          gone.sheath?.end();
        }
      },
      event(id, e) {
        for (const entry of entries) if (entry.id === id) entry.handle.event?.(e);
      },
      clear() {
        for (const entry of entries.splice(0)) {
          entry.handle.end?.();
          entry.sheath?.end();
        }
      },
    };
  }

  const started = new Map();
  const startOf = (id) => started.get(id) ?? null;
  const projectiles = createFollower((p) => spellOf(p.spell).travel?.(fx, startOf(p.id), p));
  const beams = createFollower((b) => spellOf(b.spell).travel?.(fx, startOf(b.id), b));
  const zones = createFollower((z) => registry.get(`zone:${z.kind}`).travel?.(fx, startOf(z.id), z));
  const bulwarks = createFollower((b) => registry.get('spell:bulwark').travel(fx, startOf(b.id), b));
  const solids = createFollower((v) => registry.get(`solid:${v.kind}`).travel?.(fx, startOf(v.id), v));
  const tells = createFollower((t) => (t.kind === 'tell' ? registry.get(`tell:${t.shape.type}`).travel(fx, null, t) : NOTHING));
  const followers = [projectiles, beams, zones, bulwarks, solids, tells];

  const spot = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1 };
  function flying(p) {
    spot.x = lerp(p.px, p.x, alpha);
    spot.y = lerp(p.py, p.y, alpha);
    spot.z = lerp(p.pz, p.z, alpha);
    const speed = Math.hypot(p.vx, p.vy, p.vz);
    if (speed > 0.01) {
      spot.dx = p.vx / speed;
      spot.dy = p.vy / speed;
      spot.dz = p.vz / speed;
    }
    return spot;
  }

  function strike(e) {
    const recipe = spellOf(e.spell);
    recipe.impact?.(fx, e);
    if (e.type !== 'hit') recipe.residue?.(fx, e);
  }

  const on = {
    'cast.start': (e) => spellOf(e.spell).tell?.(fx, e),
    'cast.release': (e) => spellOf(e.spell).release?.(fx, e),
    'spell.arrive': (e) => {
      strike(e);
      if (e.sheath && e.shape) groundSheath(fx, e.sheath, e.shape);
    },
    'projectile.end': (e) => {
      projectiles.event(e.id, e);
      strike(e);
    },
    'spell.again': (e) => spellOf(e.spell).again?.(fx, e),
    hit(e) {
      if (data.spells[e.spell]) {
        if (e.cls === 'tick') spellOf(e.spell).tick?.(fx, e);
        else strike(e);
      }
      bodies.hit(e);
    },
    'mobility.start': (e) => {
      const view = actor(e.actor);
      const handle = spellOf(e.spell).travel?.(fx, e, view);
      if (handle) kernel.handles.add({ name: e.spell, owner: e.actor, until: kernel.now + e.dur + 1, ...handle });
      if (sheathOf(e.cast)) bodies.mobilitySheath(e, sheathOf(e.cast));
    },
    reaction: (e) => registry.get(`react:${e.id}`).impact?.(fx, e),
    'reaction.jump': (e) => registry.get(`react:${e.id}`).travel?.(fx, e, null),
    'bulwark.absorb': (e) => bulwarks.event(e.id, e),
    'bulwark.end': (e) => bulwarks.event(e.id, e),
    'projectile.returned': (e) => projectiles.event(e.id, e),
    'zone.electrify': (e) => e.zones.forEach((id) => zones.event(id, e)),
    'zone.change': (e) => zones.event(e.id, e),
    'zone.end': (e) => zones.event(e.id, e),
    'tell.end': (e) => tells.event(e.id, e),
    'solid.end': (e) => solids.event(e.id, e),
  };
  const sheaths = new Map();
  const sheathOf = (cast) => sheaths.get(cast);

  bus.on('*', (event) => queue.push(event));

  function handle(e) {
    if (e.type === 'cast.start' && e.sheath) {
      sheaths.set(e.cast, e.sheath);
      if (sheaths.size > 32) sheaths.delete(sheaths.keys().next().value);
    }
    if (/^(projectile\.spawn|zone\.start|beam\.start|solid\.start|bulwark\.raise)$/.test(e.type)) {
      started.set(e.id, e);
      if (started.size > 64) started.delete(started.keys().next().value);
    }
    on[e.type]?.(e);
    bodies.event(e);
    rituals?.event?.(e);
    if (registry.has(`event:${e.type}`)) registry.get(`event:${e.type}`).impact(fx, e);
  }

  function update(s, viewAlpha, dt, ui) {
    snapshot = s;
    alpha = viewAlpha;
    frame++;
    kernel.screen.reduceMotion = !!ui?.settings?.reduceMotion;
    kernel.budget.quiet = s.rituals.some((r) => r.phase === 'striking');
    const passed = kernel.begin(s.time - (1 - viewAlpha) * DT);
    if (passed < -0.5) {
      for (const follower of followers) follower.clear();
      bodies.clear();
      markers.clear();
      rituals?.clear?.();
    }
    const step = Math.max(0, passed);
    for (let i = 0; i < queue.length; i++) handle(queue[i]);
    queue.length = 0;
    projectiles.update(s.projectiles, step, flying);
    beams.update(s.beams, step);
    zones.update(s.zones, step);
    solids.update(s.solids, step);
    bulwarks.update(s.bulwarks, step);
    tells.update(s.threats, step);
    bodies.update(s, step, frame);
    rituals?.update(s, viewAlpha, step, ui);
    markers.update(s, ui);
    kernel.handles.update(step, actor);
    kernel.finish(step);
  }

  return vfx;
}
