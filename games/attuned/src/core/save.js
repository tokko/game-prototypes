// Reading the saved game. A save that is damaged or of another version is ignored and moved aside,
// so that nothing the player had is lost (TECH.md 22).

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const listed = (rows, id) => rows.some((row) => row.id === id);

function sound(save, data) {
  if (!isObject(save) || save.v !== data.tuning.save.version) return false;
  const { broken = [], waystone = null } = save;
  return Array.isArray(broken) && broken.every((id) => listed(data.world.anchors, id))
    && (waystone === null || listed(data.world.waystones, waystone));
}

/** The stored save, or null. `storage` is localStorage or anything with the same three calls. */
export function readSave(storage, data) {
  const { key, badKey } = data.tuning.save;
  const text = storage.getItem(key);
  if (text === null) return null;
  try {
    const save = JSON.parse(text);
    if (sound(save, data)) return save;
  } catch {
    // Not JSON: moved aside like any other damaged save.
  }
  storage.setItem(badKey, text);
  storage.removeItem(key);
  return null;
}
