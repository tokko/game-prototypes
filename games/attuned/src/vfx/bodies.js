// What the snapshot says a body carries: its ward, the marks on it, a shift in progress, the element
// in its hands. Everything here is right even if the event that began it was never seen.
import { DT } from '../core/constants.js';
import { afterglowEnds, handGlow } from './recipes/shift.js';
import { travelSheath } from './sheath.js';

const FIGHT = 25;
const STOP = { basic: 0.03, spell: 0.04, impact: 0.07 };

export function createBodies(fx) {
  const bodies = new Map();
  const place = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1 };

  const open = () => ({ mark: 0, ward: null, statuses: new Map(), shift: null, glow: null });

  function closeStatuses(body) {
    for (const s of body.statuses.values()) s.handle?.end?.();
    body.statuses.clear();
  }

  function close(body) {
    body.ward?.end();
    body.shift?.handle?.end?.();
    closeStatuses(body);
  }

  /** Whether an opponent stands within 25 m: wards are quiet otherwise. */
  function fighting(actor, actors) {
    for (let i = 0; i < actors.length; i++) {
      const o = actors[i];
      if (o.side !== actor.side && o.alive && (o.x - actor.x) ** 2 + (o.z - actor.z) ** 2 < FIGHT * FIGHT) return true;
    }
    return false;
  }

  function updateWard(body, actor, dt, actors) {
    const { ward } = actor;
    const shown = actor.alive && !actor.down && (ward.v > 0 || ward.committing || fx.now < ward.lockUntil || actor.side === 'party');
    if (shown && !body.ward) body.ward = fx.recipe(`ward:${ward.element ?? 'frost'}`).travel(fx, null, actor);
    else if (!shown && body.ward) {
      body.ward.end();
      body.ward = null;
    }
    body.ward?.update(actor, dt, fighting(actor, actors));
  }

  function updateStatuses(body, actor, dt, frame) {
    const { statuses } = actor;
    for (let i = 0; i < statuses.length; i++) {
      const status = statuses[i];
      let entry = body.statuses.get(status.id);
      if (!entry) {
        entry = { mark: 0, handle: fx.recipe(`status:${status.id}`).travel?.(fx, null, actor) ?? null };
        body.statuses.set(status.id, entry);
      }
      entry.mark = frame;
      entry.handle?.update?.(actor, dt, status);
    }
    for (const [id, entry] of body.statuses) {
      if (entry.mark === frame) continue;
      entry.handle?.end?.();
      body.statuses.delete(id);
    }
  }

  function updateShift(body, actor, dt) {
    const { shift } = actor;
    if (body.shift && body.shift.t0 !== shift?.t0) {
      body.shift.handle?.end?.();
      body.shift = null;
    }
    if (shift && !body.shift) body.shift = { t0: shift.t0, handle: fx.recipe(`shift:${shift.to}`).travel?.(fx, null, actor) ?? null };
    body.shift?.handle?.update?.(actor, dt);
  }

  function updateHands(body, actor, dt) {
    if (actor.kind !== 'wolf' || actor.down) return;
    const old = actor.afterglow && fx.now < actor.afterglow.until ? actor.afterglow.element : null;
    if (body.glow && !old) afterglowEnds(fx, actor.id, body.glow);
    body.glow = old;
    if (!actor.shift) handGlow(fx, actor.id, actor.element, old, dt);
  }

  return {
    /** Hit stop on the body that was struck; the look of the blow belongs to its spell. */
    hit(e) {
      if (e.cls === 'tick' || !(e.damage > 0 || e.absorbed > 0)) return;
      const basic = fx.data.spells[e.spell]?.kind === 'basic';
      fx.freeze(e.victim, e.tags?.includes('impact') ? STOP.impact : basic ? STOP.basic : STOP.spell);
    },

    event(e) {
      if (e.type === 'ward.break') fx.recipe(`break:${e.element ?? 'frost'}`).impact(fx, e);
      const body = bodies.get(e.actor ?? e.victim);
      if (!body) return;
      if (e.type.startsWith('ward.')) body.ward?.event?.(e);
      else if (e.type.startsWith('status.')) body.statuses.get(e.status)?.handle?.event?.(e);
    },

    /** The old element around a body that dashes in Afterglow. */
    mobilitySheath(e, element) {
      const sheath = travelSheath(fx, element, 0.35);
      fx.handles.add({
        name: 'mobility sheath', owner: e.actor, until: fx.now + e.dur,
        update(dt) {
          const actor = fx.actor(e.actor);
          if (!actor || !fx.socket(e.actor, 'Cast_Chest', place)) return;
          const vx = (actor.x - actor.px) / DT;
          const vz = (actor.z - actor.pz) / DT;
          const speed = Math.hypot(vx, vz);
          place.dx = speed > 0.1 ? vx / speed : Math.sin(actor.yaw);
          place.dz = speed > 0.1 ? vz / speed : Math.cos(actor.yaw);
          sheath.update(place, dt);
        },
        end: () => sheath.end(),
      });
    },

    clear() {
      for (const body of bodies.values()) close(body);
      bodies.clear();
    },

    update(s, dt, frame) {
      const { actors } = s;
      for (let i = 0; i < actors.length; i++) {
        const actor = actors[i];
        let body = bodies.get(actor.id);
        if (!body) bodies.set(actor.id, body = open());
        body.mark = frame;
        updateWard(body, actor, dt, actors);
        if (actor.alive) updateStatuses(body, actor, dt, frame);
        else if (body.statuses.size) closeStatuses(body);
        updateShift(body, actor, dt);
        updateHands(body, actor, dt);
      }
      for (const [id, body] of bodies) {
        if (body.mark === frame) continue;
        close(body);
        bodies.delete(id);
      }
    },
  };
}
