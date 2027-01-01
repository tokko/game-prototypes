// All twenty cataclysms by id. The companions' own have a file each; the wolf's stand by element.
import * as blaze from './blaze.js';
import * as cold from './cold.js';
import * as deep from './deep.js';
import last_autumn from './last_autumn.js';
import second_spring from './second_spring.js';
import spring_tide from './spring_tide.js';
import * as storm from './storm.js';
import sunfall from './sunfall.js';
import the_turning from './the_turning.js';

export const CATACLYSMS = Object.freeze({ ...cold, ...blaze, ...storm, ...deep, sunfall, spring_tide, last_autumn, second_spring, the_turning });
