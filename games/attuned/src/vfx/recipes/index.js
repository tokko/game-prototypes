// Every recipe file of the game. Files of a later package are listed from the start and skipped
// while they do not exist.
import { loadOptional } from '../../modules.js';

const FILES = [
  'frost', 'fire', 'storm', 'stone', 'void', 'minotaur', 'naga', 'heron',
  'basic', 'shift', 'ward', 'bulwark', 'tells',
  'slice_statuses', 'slice_zones', 'slice_reactions', 'statuses', 'zones', 'reactions', 'enemies', 'ambient',
];

export async function registerAll(vfx) {
  const files = await Promise.all(FILES.map((name) => loadOptional(`vfx/recipes/${name}.js`)));
  for (const file of files) file?.register(vfx);
}
