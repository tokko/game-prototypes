// node tools/blender/check/run.mjs <job.json> : opens the check page in Chrome, runs jobs, writes pictures.
// A job file is a list of { call, args, out? }. Without `out` the result is printed.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const game = resolve(here, '../../..');
const require = createRequire(join(process.env.PLAYWRIGHT_DIR ?? join(game, 'tools'), 'x.js'));
const { chromium } = require('playwright-core');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp' };
const CHROME = process.env.CHROME ?? join(process.env.LOCALAPPDATA ?? '', 'Google/Chrome/Application/chrome.exe');

const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  try {
    const body = await readFile(join(game, path));
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
const listen = (port) => new Promise((done) => {
  server.once('error', () => done(listen(port + 1)));
  server.listen(port, '127.0.0.1', () => done(port));
});

const jobs = JSON.parse(await readFile(process.argv[2], 'utf8'));
const port = await listen(8241);
const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let failed = false;
const guard = setTimeout(() => { console.error('time limit'); process.exitCode = 1; browser.close(); server.close(); }, 540000);
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); });
  page.on('pageerror', (e) => { failed = true; console.log('page error:', e.message); });
  await page.goto(`http://127.0.0.1:${port}/tools/blender/check/page.html`);
  await page.waitForFunction('window.ready', null, { timeout: 90000 });
  for (const job of jobs) {
    const [result, picture] = await page.evaluate(async ([call, args, type]) => {
      const value = await window.check[call](args);
      return [value, type ? document.querySelector('canvas').toDataURL(type, 0.9) : null];
    }, [job.call, job.args, job.out && (job.out.endsWith('.png') ? 'image/png' : 'image/jpeg')]);
    if (picture) await writeFile(job.out, Buffer.from(picture.split(',')[1], 'base64'));
    if (result) console.log(JSON.stringify(result, null, job.out ? 0 : 1));
    if (result?.failures?.length) failed = true;
  }
} finally {
  clearTimeout(guard);
  await browser.close();
  server.close();
}
if (failed) process.exitCode = 1;
