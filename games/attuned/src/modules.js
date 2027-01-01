// Which file fills which part of the game, with a stub where the file does not exist yet.
// `?stubs=all` or `?stubs=render,vfx` forces stubs while another part is half written.

const BASE = new URL('./', import.meta.url);
const inBrowser = typeof window !== 'undefined';
const STATIC_IMPORT = /(?:^|\n)\s*(?:import\s*['"]([^'"]+)['"]|(?:import|export)\s[^;'"=]*?\bfrom\s*['"]([^'"]+)['"])/g;

const SLOTS = {
  world: { files: [['world/query.js'], ['world/layout/index.js']], stub: 'stubs/world.js', names: ['createWorldQuery', 'LAYOUTS'] },
  sim: { files: [['sim/index.js']], stub: 'stubs/sim/index.js', names: ['createSim'] },
  render: { files: [['render/index.js']], stub: 'stubs/render.js', names: ['createRender'] },
  avatars: { files: [['chars/index.js']], stub: 'stubs/avatars.js', names: ['createAvatars'] },
  vfx: { files: [['vfx/index.js']], stub: 'stubs/vfx.js', names: ['createVfx'] },
  input: { files: [['input/index.js']], stub: 'stubs/input.js', names: ['createInput'] },
  hud: { files: [['ui/hud.js', 'ui/index.js']], stub: 'stubs/hud.js', names: ['createHud'] },
  audio: { files: [['audio/engine.js', 'audio/index.js']], stub: 'stubs/audio.js', names: ['createAudio'] },
};

const short = (url) => (url.startsWith(BASE.href) ? `src/${url.slice(BASE.href.length)}` : url);

async function read(url) {
  if (!inBrowser) {
    const { readFile } = await import('node:fs/promises');
    return readFile(new URL(url), 'utf8').catch((error) => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
  }
  const response = await fetch(url);
  return response.ok ? response.text() : null;
}

async function exists(url) {
  if (!inBrowser) {
    const { existsSync } = await import('node:fs');
    return existsSync(new URL(url));
  }
  const response = await fetch(url, { method: 'HEAD' });
  if (response.status !== 404 && !response.ok) throw new Error(`${short(url)}: server answered ${response.status}`);
  return response.status !== 404;
}

/** A failed import() does not say which file of the chain was at fault: walk down until one does. */
async function culprit(url, error, seen = new Set([url])) {
  const text = await read(url);
  if (text === null) return { url, message: 'file not found' };
  for (const [, bare, from] of text.matchAll(STATIC_IMPORT)) {
    const spec = bare ?? from;
    if (!spec.startsWith('.')) continue;
    const next = new URL(spec, url).href;
    if (seen.has(next)) continue;
    seen.add(next);
    try {
      await import(next);
    } catch (nested) {
      return culprit(next, nested, seen);
    }
  }
  return { url, message: error.message };
}

async function importNamed(url) {
  try {
    return await import(url);
  } catch (error) {
    const found = await culprit(url, error);
    throw new Error(`${short(found.url)}: ${found.message}`, { cause: error });
  }
}

/**
 * Imports a module of a registry. `path` is relative to src/ or an absolute URL
 * (`new URL('./x.js', import.meta.url).href`). Only a file that does not exist gives null;
 * whatever import() throws is thrown on with the name of the file at fault.
 */
export async function loadOptional(path) {
  const url = new URL(path, BASE).href;
  if (!(await exists(url))) {
    console.log(`missing, skipped: ${short(url)}`);
    return null;
  }
  return importNamed(url);
}

async function loadSlot(name, forced) {
  const slot = SLOTS[name];
  if (!forced) {
    const urls = [];
    for (const choices of slot.files) {
      for (const file of choices) {
        const url = new URL(file, BASE).href;
        if (await exists(url)) {
          urls.push(url);
          break;
        }
      }
    }
    if (urls.length === slot.files.length) {
      const module = Object.assign({}, ...(await Promise.all(urls.map(importNamed))));
      const lacking = slot.names.filter((n) => !(n in module));
      if (lacking.length) throw new Error(`${urls.map(short).join(', ')}: does not export ${lacking.join(', ')}`);
      return { module, stubbed: false };
    }
  }
  console.log(`stub: ${name}`);
  return { module: await importNamed(new URL(slot.stub, BASE).href), stubbed: true };
}

/** Every factory the game is built from (or those of `only`), plus `stubbed`: slots filled by stubs. */
export async function loadSlots({ stubs = '', only = Object.keys(SLOTS) } = {}) {
  const forced = new Set((stubs ?? '').split(',').filter(Boolean));
  const names = only;
  const loaded = await Promise.all(names.map((name) => loadSlot(name, forced.has('all') || forced.has(name))));
  const all = { stubbed: names.filter((_, i) => loaded[i].stubbed) };
  loaded.forEach(({ module }, i) => {
    for (const key of SLOTS[names[i]].names) all[key] = module[key];
  });
  return all;
}
