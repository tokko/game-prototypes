// Created by P01, owned by P10 from wave 4. Short lines at places and moments.
const line = (actor, text) => ({ actor, text });
const bark = (id, when, lines, more) => Object.freeze({ id, when, once: true, chance: 1, lines, ...more });

export const lines = Object.freeze({
  start: bark('start', { event: 'waystone' }, [
    line('wolf', 'Four threads. They were not there at midwinter.'),
    line('minotaur', 'Then we cut four.'),
  ]),
  gate: bark('gate', { event: 'encounter.start', region: 'lingmoor' }, [
    line('naga', 'Ashen at the gate. Keep them out of the hollows.'),
  ]),
  gate_clear: bark('gate_clear', { event: 'encounter.clear', region: 'lingmoor' }, [
    line('heron', 'Leave them. The reeds will have them.'),
  ]),
  silverholt: bark('silverholt', { event: 'region.enter', region: 'silverholt' }, [
    line('heron', 'The Mother Birch has gone grey.'),
  ]),
  vespermere: bark('vespermere', { event: 'region.enter', region: 'vespermere' }, [
    line('naga', 'The bell still counts the drowned. Listen.'),
  ]),
  anchor: bark('anchor', { event: 'anchor.break' }, [
    line('minotaur', 'There. The colour is coming back.'),
  ], { once: false, chance: 1 }),
});
