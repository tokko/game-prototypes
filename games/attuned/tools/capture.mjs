// Pictures and numbers from the running game. Starts its own server and headless Chrome.
//
//   node tools/capture.mjs --scene bench --out <dir>        one picture per scene (comma list)
//     --tick N | --ticks 30,60,90   --tier high|medium|low   --phone   --size 1920x1080   --dpr 1
//     --hud 0|1   --seed N   --stubs all   --query "key=value"   --sheet   --live --seconds 2
//     --software   draws on the processor: slow, but works while another program holds the graphics card
//   node tools/capture.mjs --bench [--tier low] [--phone] [--seconds 20]     frame numbers
//   node tools/capture.mjs --sunmap [--out <file>]           bakes assets/world/sunmap.webp
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';
import { TIERS } from '../src/core/tiers.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const READY_MS = 90000;
const LIMIT_MS = 240000;
const LEASE = process.env.GPU_LEASE_STATE ?? 'L:/ai-tools/gpu-lease/state/lease.json';
const SHARES = { low: { world: 45, characters: 32, shadow: 13, effects: 40 } };

/** Hash of the files that decide where shadows fall; the sun map carries it. */
export function layoutHash(root = ROOT) {
  const layout = path.join(root, 'src/world/layout');
  const files = [
    'src/data/world.js', 'src/world/height.js',
    ...(existsSync(layout) ? readdirSync(layout).filter((f) => f.endsWith('.js')).sort().map((f) => `src/world/layout/${f}`) : []),
  ].filter((f) => existsSync(path.join(root, f)));
  const hash = createHash('sha1');
  for (const file of files) hash.update(file).update(readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n'));
  return hash.digest('hex');
}

/** Rewraps a WebP as the extended format with the layout hash in its own chunk. */
export function tagWebp(webp, size, hash) {
  const chunk = (name, body) => {
    const head = Buffer.alloc(8);
    head.write(name, 0, 'ascii');
    head.writeUInt32LE(body.length, 4);
    return Buffer.concat([head, body, Buffer.alloc(body.length % 2)]);
  };
  const header = Buffer.alloc(10);
  header.writeUIntLE(size - 1, 4, 3);
  header.writeUIntLE(size - 1, 7, 3);
  let image = webp.subarray(12);
  if (image.subarray(0, 4).toString() === 'VP8X') image = image.subarray(8 + image.readUInt32LE(4));
  const body = Buffer.concat([Buffer.from('WEBP'), chunk('VP8X', header), image, chunk('HASH', Buffer.from(hash))]);
  return chunk('RIFF', body);
}

export function webpHash(bytes) {
  const at = bytes.indexOf('HASH');
  return at < 0 ? null : bytes.subarray(at + 8, at + 8 + bytes.readUInt32LE(at + 4)).toString();
}

function chromePath() {
  const places = [
    process.env.CHROME_PATH,
    ...[process.env.LOCALAPPDATA, process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)']]
      .filter(Boolean).map((base) => path.join(base, 'Google/Chrome/Application/chrome.exe')),
    '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ];
  const found = places.find((p) => p && existsSync(p));
  if (!found) throw new Error('Chrome not found; set CHROME_PATH');
  return found;
}

/** Collects what the page complains about. Missing files are listed apart. */
function watch(page) {
  const seen = { errors: [], warnings: [], missing: [] };
  page.on('pageerror', (error) => seen.errors.push(error.message));
  page.on('console', (message) => {
    const text = message.text();
    if (text.startsWith('Failed to load resource')) return;
    if (message.type() === 'error') seen.errors.push(text);
    else if (message.type() === 'warning') seen.warnings.push(text);
  });
  // A HEAD 404 is only modules.js asking whether a file exists yet.
  page.on('response', (response) => {
    if (response.status() >= 400 && response.request().method() !== 'HEAD') {
      seen.missing.push(new URL(response.url()).pathname);
    }
  });
  return seen;
}

async function open(context, url) {
  const page = await context.newPage();
  const seen = watch(page);
  // The first uncaught error ends the wait: a page that threw on the way up rarely gets ready.
  const crashed = new Promise((resolve) => page.once('pageerror', resolve));
  await page.goto(url);
  const ready = page.waitForFunction(
    () => window.__attuned?.ready || document.getElementById('note')?.textContent.startsWith('The game could not'),
    null, { timeout: READY_MS, polling: 50 },
  ).then(() => null);
  // It still settles after an error has won the race, when the browser closes.
  ready.catch(() => {});
  const error = await Promise.race([ready, crashed]).catch(() => {
    throw new Error(`not ready after ${READY_MS / 1000} s: ${seen.errors.join(' | ') || 'no errors reported'}`);
  });
  const failed = await page.evaluate(() => (window.__attuned?.ready ? null : document.getElementById('note').textContent));
  if (failed?.startsWith('The game could not')) throw new Error(failed);
  if (error) throw new Error(error.stack || error.message);
  return { page, seen };
}

/** Two frames, so that the compositor has the last draw before the picture is taken. */
const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

const short = (stats) => ({
  calls: stats.calls, triangles: stats.triangles, cpuMs: +stats.cpuMs.toFixed(2), simMs: +stats.simMs.toFixed(3),
  programs: stats.programs, textures: stats.textures, heapMB: stats.heapMB && +stats.heapMB.toFixed(0),
  tier: stats.tier, tick: stats.tick, actors: stats.actors, stubs: stats.stubs,
});

async function sheet(browser, files, out) {
  const page = await browser.newPage();
  const images = files.map((file) => ({ name: path.basename(file, '.png'), data: readFileSync(file).toString('base64') }));
  const url = await page.evaluate(async (list) => {
    const loaded = await Promise.all(list.map(async ({ name, data }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${data}`;
      await img.decode();
      return { name, img };
    }));
    const columns = Math.ceil(Math.sqrt(loaded.length));
    const width = 640;
    const height = Math.round((width * loaded[0].img.height) / loaded[0].img.width);
    const canvas = document.createElement('canvas');
    canvas.width = columns * width;
    canvas.height = Math.ceil(loaded.length / columns) * height;
    const g = canvas.getContext('2d');
    g.font = '18px sans-serif';
    loaded.forEach(({ name, img }, i) => {
      const x = (i % columns) * width;
      const y = Math.floor(i / columns) * height;
      g.drawImage(img, x, y, width, height);
      g.fillStyle = 'rgba(0,0,0,0.6)';
      g.fillRect(x, y, g.measureText(name).width + 12, 24);
      g.fillStyle = '#fff';
      g.fillText(name, x + 6, y + 18);
    });
    return canvas.toDataURL('image/png');
  }, images);
  await writeFile(out, Buffer.from(url.split(',')[1], 'base64'));
  await page.close();
}

async function bakeSunmap(context, base, target) {
  const { page, seen } = await open(context, `${base}?dev=1&freeze=1`);
  const stubbed = await page.evaluate(() => window.__attuned.stats().stubs);
  const real = path.join(ROOT, 'assets/world/sunmap.webp');
  const out = target ?? real;
  if (stubbed.includes('world') && path.resolve(out) === real) {
    throw new Error('the world is still a stub: refusing to write assets/world/sunmap.webp (pass --out to test)');
  }
  const baked = await page.evaluate(async () => {
    const { size, data } = await window.__attuned.render.sunmap();
    const canvas = new OffscreenCanvas(size, size);
    const image = new ImageData(size, size);
    for (let i = 0; i < data.length; i++) image.data.set([data[i], data[i], data[i], 255], i * 4);
    canvas.getContext('2d').putImageData(image, 0, 0);
    const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 1 });
    return { size, bytes: Array.from(new Uint8Array(await blob.arrayBuffer())) };
  });
  const tagged = tagWebp(Buffer.from(baked.bytes), baked.size, layoutHash());
  const width = await page.evaluate(async (bytes) => (await createImageBitmap(new Blob([new Uint8Array(bytes)]))).width, Array.from(tagged));
  if (width !== baked.size) throw new Error('the tagged sun map does not decode');
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, tagged);
  console.log(`${out}: ${baked.size} x ${baked.size}, ${tagged.length} bytes, layout ${webpHash(tagged)}`);
  return seen;
}

async function main() {
  const { values: args } = parseArgs({
    options: {
      scene: { type: 'string', multiple: true }, out: { type: 'string' }, tick: { type: 'string' },
      ticks: { type: 'string' }, tier: { type: 'string' }, phone: { type: 'boolean' }, size: { type: 'string' },
      dpr: { type: 'string' }, hud: { type: 'string' }, seed: { type: 'string' }, stubs: { type: 'string' },
      query: { type: 'string' }, sheet: { type: 'boolean' }, live: { type: 'boolean' }, seconds: { type: 'string' },
      software: { type: 'boolean' }, bench: { type: 'boolean' }, sunmap: { type: 'boolean' },
    },
  });
  const scenes = (args.scene ?? []).flatMap((s) => s.split(',')).filter(Boolean);
  if (!args.bench && !args.sunmap && (!scenes.length || !args.out)) {
    throw new Error('usage: capture.mjs --scene <name>[,name] --out <dir> | --bench | --sunmap');
  }
  const { chromium } = await import('playwright-core');
  const server = await startServer({ port: 0 });
  let browser = null;
  const limit = setTimeout(async () => {
    console.error(`capture: stopped after ${LIMIT_MS / 1000} s`);
    await browser?.close();
    process.exit(2);
  }, LIMIT_MS);
  const complaints = { errors: [], warnings: new Set(), missing: new Set() };
  const note = (seen) => {
    complaints.errors.push(...seen.errors);
    seen.warnings.forEach((w) => complaints.warnings.add(w));
    seen.missing.forEach((m) => complaints.missing.add(m));
  };
  try {
    const flags = [`--use-angle=${args.software ? 'd3d11-warp' : 'd3d11'}`, '--enable-gpu', '--ignore-gpu-blocklist', '--enable-precise-memory-info'];
    if (args.bench) {
      flags.push('--disable-gpu-vsync', '--disable-frame-rate-limit');
      if (existsSync(LEASE)) console.log('warning: the GPU lease is held, frame numbers will be low');
    }
    browser = await chromium.launch({ executablePath: chromePath(), headless: true, args: flags });
    const [width, height] = (args.size ?? (args.phone ? '844x390' : '1920x1080')).split('x').map(Number);
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: Number(args.dpr ?? (args.phone ? 3 : 1)),
      isMobile: !!args.phone,
      hasTouch: !!args.phone,
    });
    const address = (scene, extra = {}) => {
      const query = new URLSearchParams({ dev: '1', ...(scene && { scene }), ...extra });
      for (const key of ['tier', 'hud', 'seed', 'stubs']) if (args[key] !== undefined) query.set(key, args[key]);
      if (args.phone) query.set('phone', '1');
      for (const [key, value] of new URLSearchParams(args.query ?? '')) query.set(key, value);
      return `${server.url}?${query}`;
    };

    if (args.sunmap) {
      note(await bakeSunmap(context, server.url, args.out && path.resolve(args.out)));
    } else if (args.bench) {
      const { page, seen } = await open(context, address('bench', { hud: '1' }));
      await page.waitForTimeout(1500);
      const result = await page.evaluate((s) => window.__attuned.bench(s), Number(args.seconds ?? 20));
      const stats = await page.evaluate(() => window.__attuned.stats());
      const budget = TIERS[stats.tier];
      console.log(JSON.stringify({
        tier: stats.tier, size: `${width}x${height}`, stubs: stats.stubs, ...result,
        budget: {
          drawCalls: budget.drawCalls, triangles: budget.triangles, shares: SHARES[stats.tier],
          textureCount: stats.textures, programs: stats.programs, heapMB: budget.heapMB, heapNow: stats.heapMB,
        },
      }, null, 2));
      note(seen);
    } else {
      const dir = path.resolve(args.out);
      await mkdir(dir, { recursive: true });
      const files = [];
      for (const scene of scenes) {
        const wanted = (args.ticks ?? args.tick)?.split(',').map(Number);
        const extra = args.live ? {} : { freeze: '1', ...(wanted && { tick: String(wanted[0]) }) };
        const began = Date.now();
        const { page, seen } = await open(context, address(scene, extra));
        if (args.live) await page.waitForTimeout(Number(args.seconds ?? 2) * 1000);
        const shots = wanted && !args.live ? wanted : [null];
        for (let i = 0; i < shots.length; i++) {
          if (i) await page.evaluate((n) => window.__attuned.run(n), shots[i] - shots[i - 1]);
          await settle(page);
          const name = [scene.replace(/:/g, '-'), shots.length > 1 ? `t${shots[i]}` : null, args.phone ? 'phone' : null]
            .filter(Boolean).join('-');
          const file = path.join(dir, `${name}.png`);
          await page.screenshot({ path: file });
          files.push(file);
          const stats = await page.evaluate(() => window.__attuned.stats());
          console.log(`${file}  ${Date.now() - began} ms  ${JSON.stringify(short(stats))}`);
        }
        note(seen);
        await page.close();
      }
      if (args.sheet && files.length > 1) {
        const out = path.join(dir, 'sheet.png');
        await sheet(browser, files, out);
        console.log(out);
      }
    }
  } finally {
    clearTimeout(limit);
    await browser?.close();
    await server.close();
  }
  if (complaints.missing.size) console.log(`missing files: ${[...complaints.missing].join(', ')}`);
  if (complaints.warnings.size) console.log(`warnings:\n  ${[...complaints.warnings].join('\n  ')}`);
  if (complaints.errors.length) {
    console.log(`errors:\n  ${[...new Set(complaints.errors)].join('\n  ')}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`capture: ${error.message}`);
    process.exitCode = 1;
  });
}
