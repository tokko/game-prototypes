// Which body each kind of actor has. An entry is `async (kit, kind) => (view) => Avatar`, or null while
// its model does not exist. Swapping the heron's placeholder means changing one line.
import { loadOptional } from '../modules.js';
import { skinnedAshen } from './skinned/ashen.js';
import { skinnedWolf } from './skinned/wolf.js';

/** For files that arrive in a later wave: a missing one leaves its kind with the stub's capsule. */
const optional = (path, name) => async (kit, kind) => (await loadOptional(path))?.[name](kit, kind) ?? null;

export const KINDS = Object.freeze({
  wolf: skinnedWolf,
  minotaur: optional('chars/skinned/minotaur.js', 'skinnedMinotaur'),
  naga: optional('chars/skinned/naga.js', 'skinnedNaga'),
  heron: optional('chars/heron.js', 'heronPlaceholder'),
  reaver: skinnedAshen,
  bowman: skinnedAshen,
  brute: skinnedAshen,
  hexer: skinnedAshen,
  ritualist: skinnedAshen,
  magister: skinnedAshen,
});
