// The brains beyond the first slice, by actor kind; each one replaces the simple one.
import { brute } from './brute.js';
import { heron } from './heron.js';
import { minotaur } from './minotaur.js';
import { naga } from './naga.js';
import { ritualist } from './ritualist.js';
import { wolf } from './wolf.js';

export const brains = Object.freeze({ wolf, minotaur, naga, heron, brute, ritualist });
