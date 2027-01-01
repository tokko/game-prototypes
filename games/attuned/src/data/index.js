// All game data as one object (ARCHITECTURE.md 8). Data imports only data.
import { actors } from './actors.js';
import { cataclysms } from './cataclysms.js';
import { clips } from './clips.js';
import { elements } from './elements.js';
import { encounters } from './encounters.js';
import { lines } from './lines.js';
import { palette } from './palette.js';
import { reactions } from './reactions.js';
import { sigils } from './sigils.js';
import { spells } from './spells.js';
import { statuses } from './statuses.js';
import { surfaces } from './surfaces.js';
import { tuning } from './tuning.js';
import { world } from './world.js';

export const data = Object.freeze({
  elements, statuses, reactions, surfaces, spells, sigils, cataclysms, actors, clips, world, tuning, palette,
  encounters, lines,
});
