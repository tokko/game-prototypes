// What a press means, for keys, mouse and thumbs alike. A press that lasts returns a handle:
// { move(dx, dy, x, y), tick(), up(cancelled) }. `at` is the finger of a thumb press, else null.
import { cmd } from '../core/commands.js';
import { SIGIL_SLOTS, controlledOf, forParty, isPlanted, spellOf, takesAlly } from './spells.js';

const FLICK = 28;                                              // VISUAL.md 12.3
const FLICK_ORDER = ['fire', 'frost', 'void', 'stone', 'storm'];   // counter-clockwise from the top

export const clock = () => performance.now() / 1000;

function flickSector(dx, dy) {
  if (Math.hypot(dx, dy) < FLICK) return null;
  const degrees = Math.atan2(-dy, dx) * (180 / Math.PI);
  return FLICK_ORDER[Math.floor(((degrees - 54 + 720) % 360) / 72)];
}

export function createActions({ ui, sim, data, send, aim, cursor }) {
  const { tapHold, holdMove } = data.tuning.assist;
  const active = new Set();
  const snap = () => sim.snapshot;
  const me = () => controlledOf(snap());
  const byId = (id) => snap().actors.find((a) => a.id === id) ?? null;
  const member = (kind) => snap().actors.find((a) => a.side === 'party' && a.kind === kind) ?? null;
  const cursorPoint = () => ({ x: ui.aim.x, y: ui.aim.y, z: ui.aim.z, targetId: ui.aim.targetId });
  const facing = (from, to) => (Math.hypot(to.x - from.x, to.z - from.z) > 0.5
    ? Math.atan2(to.x - from.x, to.z - from.z) : from.yaw);
  // A thumb's aim; the side a held key or button looks for; the wolf's last attunement.
  const state = { drag: null, seeks: undefined, previous: null };
  const later = new Map();       // what waits until the simulation has run a tick: name -> { tick, run }
  let back = null;
  let resume = false;

  function track(press) {
    if (!press) return null;
    const { up } = press;
    press.up = (cancelled = false) => {
      if (active.delete(press)) up(cancelled);
    };
    active.add(press);
    return press;
  }

  const afterTick = (name, run) => later.set(name, { tick: snap().tick, run });

  /** Every frame. While paused nothing would ever tick, so nothing is kept waiting. */
  function settle() {
    for (const [name, { tick, run }] of later) {
      if (snap().tick === tick && !snap().paused) continue;
      later.delete(name);
      run();
    }
  }

  /** Where a thumb holds the aim; null gives it back. */
  function hand(point) {
    later.delete('drag');
    state.drag = point;
  }

  function cancelAll() {
    for (const press of [...active]) press.up(true);
    for (const { run } of later.values()) run();
    later.clear();
    ui.orderCursor = null;
    ui.aiming = null;
    ui.flick = null;
  }

  const showAim = (actorId, slot, point) => {
    ui.aiming = { slot, preview: sim.preview(actorId, slot, { ...point, target: point.targetId }) };
  };

  function castCommand(actor, slot, point) {
    const spell = spellOf(data, actor, slot);
    return cmd.cast({
      slot, x: point.x, z: point.z, target: point.targetId || undefined,
      yaw: spell?.input === 'aimRelease' ? facing(actor, point) : undefined,
    });
  }

  const toward = (a) => ({ x: a.x, y: a.y, z: a.z, targetId: a.id });

  function assistedPoint(actor, slot, spell) {
    const range = spell.range || 8;
    // The wolf's fourth slot is his dash. Boltstep and Quakestep strike where they land and go to the
    // target like any tap; the other three are ways out and go where he is heading.
    const dash = actor.kind === 'wolf' && slot === 4;
    const flees = dash && spell.kind !== 'dash.strike' && spell.kind !== 'dash.leap';
    const target = flees ? null : aim.assisted(actor, 'ashen', range, ui.targetId);
    return target ? toward(target) : { ...aim.ahead(actor, dash ? range : range * 0.6), targetId: 0 };
  }

  /** A thumb's ally spell. The pool is a place: the caster's feet, or wherever the drag puts it. */
  function allyPoint(actor, spell, pull, keep) {
    if (!takesAlly(spell)) {
      return pull ? { ...aim.dragged(actor, pull.dx, pull.dy, spell.range), targetId: 0 } : toward(actor);
    }
    const ally = aim.friend(actor, spell, pull, keep);
    return ally ? toward(ally) : { ...aim.ahead(actor, spell.range * 0.6), targetId: 0 };
  }

  function cursorSpell(actor, slot, spell) {
    if (spell.input === 'aimRelease') {
      showAim(actor.id, slot, cursorPoint());
      return {
        tick: () => showAim(actor.id, slot, cursorPoint()),
        up(cancelled) {
          ui.aiming = null;
          if (!cancelled) send(castCommand(actor, slot, cursorPoint()));
        },
      };
    }
    const point = cursorPoint();
    // An ally spell takes the one of the party under the cursor, never the enemy beside him.
    if (takesAlly(spell)) {
      const { x, y } = cursor();
      point.targetId = aim.underCursor(x, y, spell.kind === 'tether' ? actor.id : 0, 'party')?.id ?? 0;
      state.seeks = 'party';
    }
    send(castCommand(actor, slot, point));
    return {
      up(cancelled) {
        state.seeks = undefined;
        send(cmd.castEnd({ actor: actor.id, slot, cancel: cancelled || undefined }));
      },
    };
  }

  function thumbSpell(actor, slot, spell) {
    const hold = spell.input === 'hold';
    const ally = forParty(spell);
    const t0 = clock();
    let pulled = null;         // what the thumb stood for when it last moved: a later turn of the
    let sent = false;          // camera does not carry it elsewhere
    let held = 0;              // whom a held spell went to: it stays on him
    const point = () => {
      const caster = byId(actor.id);
      if (!ally) return pulled ?? assistedPoint(caster, slot, spell);
      if (pulled && !pulled.targetId) return pulled;        // a place, not one of the party
      return allyPoint(caster, spell, null, pulled?.targetId ?? held);
    };
    // What is aimed for a thumb is not to be overruled by the aim of the enemy ahead.
    const follow = () => {
      const at = point();
      if (ally || pulled) hand(at);
      return at;
    };
    const cast = () => {
      const at = point();
      sent = true;
      if (hold) held = at.targetId;
      send(castCommand(byId(actor.id), slot, at));
    };
    showAim(actor.id, slot, follow());
    return {
      move(dx, dy) {
        if (!pulled && Math.hypot(dx, dy) < holdMove) return;
        const caster = byId(actor.id);
        pulled = ally ? allyPoint(caster, spell, { dx, dy }, 0)
          : { ...aim.dragged(caster, dx, dy, spell.range || 8), targetId: 0 };
        follow();
        if (hold && !sent) cast();
      },
      tick() {
        if (hold && !sent && clock() - t0 >= tapHold) cast();
        showAim(actor.id, slot, follow());
      },
      up(cancelled) {
        ui.aiming = null;
        if (!cancelled && !sent) cast();
        if (sent && hold) send(cmd.castEnd({ actor: actor.id, slot, cancel: cancelled || undefined }));
        // The aim stands until the release has been simulated: a new one in the same step would take
        // a held spell off the one it was dragged to.
        if (cancelled) hand(null);
        else afterTick('drag', () => { state.drag = null; });
      },
    };
  }

  /** While paused a spell is armed; the next tap on the world queues it there. */
  function orderSpell(actor, slot, at) {
    const armed = ui.orderCursor?.actorId === actor.id && ui.orderCursor.slot === slot;
    ui.aiming = null;
    ui.orderCursor = armed && !at ? null : { actorId: actor.id, slot };
    if (!at) return null;
    let end = null;
    return {
      move(dx, dy, x, y) {
        if (Math.hypot(dx, dy) >= holdMove) end = { x, y };
      },
      up(cancelled) {
        if (cancelled) ui.orderCursor = null;
        else if (end) orderAt(end.x, end.y);
        else if (armed) ui.orderCursor = null;
      },
    };
  }

  function slotPress(slot, at) {
    const actor = me();
    if (!actor) return null;
    if (isPlanted(snap(), actor)) {
      if (slot !== 'sig') send(cmd.inscribe({ sigil: SIGIL_SLOTS[slot - 1] }));
      else if (actor.kind === 'heron') send(cmd.cast({ slot, x: actor.x, z: actor.z }));
      return null;
    }
    const spell = spellOf(data, actor, slot);
    if (!spell) return null;
    if (snap().paused) return track(orderSpell(actor, slot, at));
    return track(at ? thumbSpell(actor, slot, spell) : cursorSpell(actor, slot, spell));
  }

  function shift(element) {
    const actor = me();
    if (actor?.kind !== 'wolf' || !element) return;
    if (snap().paused) send(cmd.order({ actor: actor.id, order: { kind: 'shift', element } }));
    else send(cmd.shift({ element }));
  }

  function ward() {
    if (snap().paused) {
      send(cmd.order({ actor: snap().controlled, order: { kind: 'ward' } }));
      return null;
    }
    send(cmd.ward({ on: true }));
    return track({ up: () => send(cmd.ward({ on: false })) });
  }

  function basic(at) {
    later.delete('basic');
    const pressed = snap().tick;
    const off = () => send(cmd.basic({ on: false }));
    send(cmd.basic({ on: true }));
    return track({
      move: at ? (dx, dy) => {
        const actor = me();
        if (Math.hypot(dx, dy) < holdMove) return;
        const range = data.spells[data.actors[actor.kind].basic]?.range || 8;
        hand({ ...aim.dragged(actor, dx, dy, range), targetId: 0 });
      } : undefined,
      up(cancelled) {
        hand(null);
        // On and off within one tick would undo each other before the attack could start.
        if (!cancelled && snap().tick === pressed) afterTick('basic', off);
        else off();
      },
    });
  }

  function callBulwark(point) {
    const actor = me();
    const bull = member('minotaur');
    if (!actor || !bull || !point) return;
    const where = { x: point.x, z: point.z, yaw: facing(actor, point) };
    if (snap().paused) {
      const spell = data.actors.minotaur.spells[4];
      send(cmd.order({ actor: bull.id, order: { kind: 'cast', slot: 'sig', spell, ...where } }));
    } else send(cmd.callBulwark(where));
  }

  /** The button: a tap raises the wall in front of the controlled one, a drag places it. */
  function callPress() {
    const actor = me();
    const bull = member('minotaur');
    if (!actor || !bull) return null;
    let point = aim.ahead(actor, data.tuning.bulwark.radius);
    showAim(bull.id, 'sig', point);
    return track({
      move(dx, dy) {
        if (Math.hypot(dx, dy) < holdMove) return;
        point = aim.dragged(me(), dx, dy, data.tuning.bulwark.range);
      },
      tick: () => showAim(bull.id, 'sig', point),
      up(cancelled) {
        ui.aiming = null;
        if (!cancelled) callBulwark(point);
      },
    });
  }

  /** ATT: the wolf flicks to an attunement, a companion uses the signature. */
  function attune(at) {
    const actor = me();
    if (!actor) return null;
    if (actor.kind !== 'wolf') return slotPress('sig', at?.thumb ? at : null);
    ui.flick = { x: at?.x ?? 0, y: at?.y ?? 0, sector: null };
    return track({
      move(dx, dy) {
        if (ui.flick) ui.flick.sector = flickSector(dx, dy);
      },
      up(cancelled) {
        const chosen = ui.flick?.sector ?? state.previous;
        ui.flick = null;
        if (!cancelled) shift(chosen);
      },
    });
  }

  function select(id) {
    if (!id || id === snap().controlled) return;
    cancelAll();
    send(cmd.select({ actor: id }));
  }

  /** A tap on the world while paused: cast, hold, select, attack or move. */
  function orderAt(x, y) {
    const actor = me();
    if (!actor) return;
    const armed = ui.orderCursor;
    const caster = armed && byId(armed.actorId);
    const spell = armed && spellOf(data, caster, armed.slot);
    const target = aim.underCursor(x, y, spell?.kind === 'tether' ? caster.id : 0, takesAlly(spell) ? 'party' : undefined);
    const point = target ?? aim.groundAt(x, y);
    const queue = (who, order) => send(cmd.order({ actor: who, order }));
    if (armed) {
      if (!spell || !point) return;
      const order = { kind: 'cast', slot: armed.slot, spell: spell.id, x: point.x, z: point.z };
      if (target) order.targetId = target.id;
      if (spell.input === 'aimRelease') order.yaw = facing(caster, point);
      queue(caster.id, order);
      ui.orderCursor = null;
    } else if (target?.id === actor.id) queue(actor.id, { kind: 'hold' });
    else if (target?.side === 'party') select(target.id);
    else if (target) queue(actor.id, { kind: 'attack', targetId: target.id });
    else if (point) queue(actor.id, { kind: 'move', x: point.x, z: point.z });
  }

  function closeMenu() {
    if (ui.menu === null || ui.menu === 'title') return;
    ui.menu = back;
    if (resume) send(cmd.pause({ on: false }));
    resume = false;
  }

  /** One kind of pause: a menu (not the title) holds the simulation and gives it back. */
  function menu(name) {
    if (name === 'begin') ui.menu = null;
    else if (name === 'close' || name === ui.menu) closeMenu();
    else {
      if (ui.menu === null || ui.menu === 'title') {
        cancelAll();
        back = ui.menu;
        resume = !snap().paused;
        if (resume) send(cmd.pause({ on: true }));
      }
      ui.menu = name;
    }
  }

  // The party comes first in the snapshot, always in the same order.
  const selectPlace = (index) => select(snap().actors[index]?.id);

  function escape() {
    if (ui.orderCursor || ui.aiming || ui.flick) cancelAll();
    else if (ui.menu) closeMenu();
    else menu('pause');
  }

  const after = (run) => ({ up: (cancelled) => cancelled || run() });

  /** The HUD's buttons, by name. */
  function button(name, at) {
    const [head, first, second] = String(name).split(':');
    if (head === 'menu') return after(() => menu(first));
    if (head === 'restart') {
      return after(() => {
        closeMenu();
        send(cmd.restart());
      });
    }
    if (ui.menu) return null;
    const once = {
      party: () => selectPlace(Number(first)),
      order: () => send(cmd.orderClear({ actor: snap().actors[Number(first)]?.id, index: Number(second) })),
      shift: () => shift(first),
      pause: () => send(cmd.pause()),
      stance: () => send(cmd.stance()),
      interact: () => send(cmd.interact()),
    }[head];
    if (once) {
      once();             // `send` returns whatever the queue gives back: not a press
      return null;
    }
    const finger = at?.thumb ? at : null;      // a mouse aims at the cursor, a thumb drags
    if (head === 'basic') return basic(finger);
    if (head === 'ward') return ward();
    if (head === 'call') return callPress();
    if (head === 'att') return attune(at);
    if (head === 'cancel') return null;
    return slotPress(head === 'sig' ? 'sig' : Number(head), finger);
  }

  return {
    state, active, settle, button, slotPress, shift, ward, basic, callBulwark, select, orderAt, menu, escape, cancelAll, me,
    pause: () => send(cmd.pause()),
    stance: () => send(cmd.stance()),
    interact: () => send(cmd.interact()),
    clearOrders: () => send(cmd.orderClear({ actor: snap().controlled })),
    selectPlace,
  };
}
