// Which sounds an event asks for. Pure: nothing here touches Web Audio.
// A cue: { sound, p?, level?, at? {x,z}, delay?, key?, gap?, duck? [dB, seconds], priority? }.
import { SHIFTS } from './elements.js';
import { SPELLS } from './sounds.js';

export function weight(spell) {
  if (!spell || spell.kind === 'basic') return 0;
  if (spell.damage >= 30 || (spell.tags?.includes('impact') && spell.damage >= 26)) return 2;
  return spell.damage >= 14 || spell.poise >= 25 || spell.heal >= 20 ? 1 : 0;
}

/** The recipe for an element as a given body casts it: Borran forges, the unattuned Ashen clang. */
function recipe(element, actor) {
  if (!element) return 'iron';
  return element === 'fire' && actor?.kind === 'minotaur' ? 'forge' : element;
}

const sideOf = (e, actor) => e.side ?? actor?.coin ?? 'life';
const here = (e) => (Number.isFinite(e.x) ? { x: e.x, z: e.z } : null);

/**
 * `look` is { data, actor(id) -> ActorView | undefined, controlled }.
 * Returns the cues of one event, most often one.
 */
export function cuesFor(e, look) {
  const { data } = look;
  const actorOf = (id) => look.actor(id);
  const at = here(e);
  const one = (sound, more = {}) => ({ sound, at, ...more });
  const ofActor = (id, sound, more = {}) => {
    const a = actorOf(id);
    return { sound, at: at ?? (a ? { x: a.x, z: a.z } : null), ...more };
  };
  const mine = (id) => id === look.controlled;
  const party = (id) => actorOf(id)?.side === 'party';
  const spellOf = (id) => data.spells[id];

  switch (e.type) {
    case 'cast.start': {
      const spell = spellOf(e.spell);
      const a = actorOf(e.actor);
      if (!spell || spell.kind === 'basic') return [];
      if (spell.id === 'stillpoint') return [one('stillpoint:draw', { duck: [7, 0.5] })];
      const cues = [one(`cast:${recipe(e.element, a)}`, {
        p: { w: weight(spell), side: sideOf(e, a) }, level: a?.side === 'ashen' ? 0.45 : 0.9, key: `cast:${e.actor}`, gap: 0.08,
      })];
      // A companion's great spell is announced in its own breath.
      if (a && a.side === 'party' && a.kind !== 'wolf' && spell.cd >= 8) {
        cues.push(one(`mark:${a.kind}`, { level: 0.6, key: `mark:${a.kind}`, gap: 4 }));
      }
      return cues;
    }
    case 'cast.release': {
      const spell = spellOf(e.spell);
      const a = actorOf(e.actor);
      if (!spell) return [];
      const p = { w: weight(spell), side: sideOf(e, a) };
      if (SPELLS[spell.id]) return [one(`spell:${spell.id}`, { p, priority: mine(e.actor) ? 4 : 3 })];
      const name = recipe(e.element, a);
      const level = spell.kind === 'basic' ? 0.5 : a?.side === 'ashen' ? 0.6 : 1;
      return [one(`release:${name}`, {
        p, level, key: `release:${name}`, gap: 0.05, priority: mine(e.actor) ? 4 : 2,
        duck: name === 'void' && spell.kind !== 'basic' ? [9, 0.08] : undefined,
      })];
    }
    case 'spell.arrive': {
      if (e.part === 'launch') return [];
      const spell = spellOf(e.spell);
      const name = recipe(e.element, actorOf(e.actor));
      const w = e.strong ? 2 : weight(spell);
      return [one(`impact:${name}`, {
        p: { w, side: sideOf(e, actorOf(e.actor)) }, level: e.part === 'bounce' ? 0.6 : 1, key: `impact:${name}`, gap: 0.07,
        duck: name === 'void' && w === 2 ? [14, 0.16] : undefined,
      })];
    }
    case 'hit': {
      const a = actorOf(e.src);
      const name = recipe(e.element, a);
      // A beam, a field or an orb strikes again and again: each blow is a small one.
      const tick = e.cls === 'tick' || spellOf(e.spell)?.args.every !== undefined;
      const w = e.heavy ? 2 : tick ? 0 : weight(spellOf(e.spell));
      return [one(`impact:${name}`, {
        p: { w, side: sideOf(e, a) }, level: tick ? 0.3 : e.cls === 'basic' ? 0.55 : 0.85,
        key: `impact:${name}`, gap: tick ? 0.4 : 0.08, priority: tick ? 1 : 2,
      })];
    }
    case 'zone.electrify': return [{ sound: 'release:storm', at: null, p: { w: 2 }, level: 0.8 }];
    case 'heal': {
      const w = e.amount >= 30 ? 2 : e.amount >= 10 ? 1 : 0;
      return [one('heal', { p: { w }, level: w ? 1 : 0.6, key: 'heal', gap: w ? 0.3 : 0.9 })];
    }
    case 'reaction': {
      const pair = data.reactions[e.id]?.pair ?? ['impact', 'impact'];
      return [one('reaction', { p: { pair }, key: `reaction:${e.id}`, gap: 0.2 })];
    }
    case 'cadence.step':
      return party(e.actor) ? [ofActor(e.actor, 'cadence', { p: { steps: e.steps }, level: mine(e.actor) ? 1 : 0.4, key: 'cadence', gap: 0.08 })] : [];
    case 'shift.start':
      return SHIFTS.includes(e.to) ? [ofActor(e.actor, `shift:${e.to}`, { level: 1, duck: e.to === 'void' ? [10, 0.5] : undefined })] : [];
    case 'shift.ready': return mine(e.actor) ? [ofActor(e.actor, 'shift:ready')] : [];
    case 'coin.turn': return [ofActor(e.actor, 'coin', { p: { side: e.side }, key: 'coin', gap: 0.25 })];
    case 'ward.full': return party(e.actor) ? [ofActor(e.actor, 'ward:full', { level: mine(e.actor) ? 1 : 0.4, key: 'ward:full', gap: 0.3 })] : [];
    case 'ward.stop': return mine(e.actor) ? [ofActor(e.actor, 'ward:still', { key: 'ward:still', gap: 0.2 })] : [];
    case 'ward.hit': return [one('ward:hit', { key: `ward:hit:${e.actor}`, gap: 0.09 })];
    case 'ward.break': return [one('ward:break', { level: party(e.actor) ? 1 : 0.7, duck: party(e.actor) ? [6, 0.15] : undefined })];
    case 'ward.unlock': return party(e.actor) ? [one('ward:unlock', { level: mine(e.actor) ? 1 : 0.4 })] : [];
    case 'bulwark.raise': return [one('bulwark:raise')];
    case 'bulwark.absorb':
      return [one('bulwark:absorb', { p: { plate: e.plate, perfect: e.perfect }, key: 'absorb', gap: 0.06 })];
    case 'bulwark.end': return [one('bulwark:end', { key: 'bulwark:end', gap: 0.1 })];
    case 'hold.strike': return [ofActor(e.holder, 'hold:strike')];
    case 'hold.squeeze': return [ofActor(e.holder, 'hold:squeeze', { p: { n: e.n } })];
    case 'hold.release':
    case 'hold.torn': return [ofActor(e.holder, 'hold:release')];
    case 'mote': return [{ sound: 'mote', at: e.to && Number.isFinite(e.to.x) ? e.to : null, delay: 0.5, key: 'mote', gap: 0.3 }];
    case 'tell.start': {
      const a = actorOf(e.actor);
      return a?.side === 'ashen' ? [ofActor(e.actor, 'tell', { p: { heavy: e.heavy }, key: `tell:${e.heavy}`, gap: 0.15 })] : [];
    }
    case 'stagger': return [ofActor(e.victim, 'stagger', { key: 'stagger', gap: 0.12 })];
    case 'knockdown': return [ofActor(e.victim, 'knockdown', { key: 'knockdown', gap: 0.12 })];
    case 'down': return party(e.actor) ? [ofActor(e.actor, 'down')] : [];
    case 'rise': return [ofActor(e.actor, 'rise', { level: 0.7, key: 'rise', gap: 0.15 })];
    case 'revive': return [ofActor(e.actor, 'revive')];
    case 'death': return [one(`death:${['shatter', 'wither'].includes(e.way) ? e.way : 'plain'}`, { key: `death:${e.way}`, gap: 0.08 })];
    case 'ritual.plant': return [one('ritual:plant')];
    case 'ritual.ready': return [one('ritual:ready')];
    case 'ritual.sigil': return [ofActor(e.actor, 'ritual:sigil', { p: { element: e.element, side: e.side } })];
    case 'ritual.crack': return [ofActor(e.actor, 'ritual:crack')];
    case 'ritual.form': return [{ sound: 'ritual:form', at: null }];
    case 'ritual.breath': return [{ sound: 'ritual:inhale', at: null, duck: [40, Math.max(0.12, (e.strikeAt ?? 0) - e.time)] }];
    case 'ritual.strike': {
      const elements = data.cataclysms[e.cataclysm]?.pair ?? ['stone'];
      const first = !e.index;
      return [one('ritual:strike', { p: { elements }, level: first ? 1 : 0.6, key: 'strike', gap: 0.25, near: true })];
    }
    case 'ritual.done':
      return [{ sound: 'ritual:done', at: null, p: { elements: [] }, delay: 0.6 }];
    case 'ritual.broken': return [{ sound: 'ritual:broken', at: null }];
    case 'enemy.phase': return [{ sound: 'encounter:start', at: null }];
    case 'anchor.break': return [one('anchor:break')];
    case 'encounter.start': return [{ sound: 'encounter:start', at: null }];
    case 'encounter.clear': return [{ sound: 'encounter:clear', at: null, delay: 0.5 }];
    case 'waystone': return [one('waystone', { key: 'waystone', gap: 3 })];
    case 'quest.step': return [{ sound: 'quest', at: null, delay: 0.3, key: 'quest', gap: 1 }];
    case 'bark':
    case 'callout': {
      const a = actorOf(e.actor);
      return a && data.actors[a.kind]?.side === 'party' ? [ofActor(e.actor, `mark:${a.kind}`, { level: 0.8, key: `mark:${a.kind}`, gap: 2 })] : [];
    }
    case 'control': {
      const a = actorOf(e.actor);
      return a && a.side === 'party' ? [{ sound: `mark:${a.kind}`, at: null, key: `mark:${a.kind}`, gap: 0.4 }] : [];
    }
    case 'order.add': return [{ sound: 'ui:order', at: null, key: 'order', gap: 0.08 }];
    case 'pause': return [{ sound: 'ui:pause', at: null }];
    case 'resume': return [{ sound: 'ui:resume', at: null }];
    case 'cast.refused': return mine(e.actor) ? [{ sound: 'ui:refused', at: null, key: 'refused', gap: 0.25 }] : [];
    case 'footstep': {
      const a = actorOf(e.actor);
      return [one('step', { p: { kind: a?.kind }, level: mine(e.actor) ? 1 : 0.6, key: `step:${e.actor}`, gap: 0.14, near: true })];
    }
    default: return [];
  }
}
