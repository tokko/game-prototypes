// Rebuilds assets/props/props.glb and props_atlas.webp from the sources.
// usage: node tools/props/build.mjs <empty work dir> [--port 8231]
// Needs Blender, Chrome, Python with numpy and Pillow, and playwright-core in tools/node_modules
// (or PLAYWRIGHT_CORE pointing at its folder). The sources are copied into the work dir, never changed.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, '../../assets/props');
const games = path.resolve(here, '../../..');
const staging = path.resolve(games, '../../game-prototypes-staging');
const BLENDER = process.env.BLENDER ?? 'C:/blender/blender-5.3.1-windows-x64/blender.exe';
const CHROME = process.env.CHROME ?? path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe');
const KAYKIT = path.join(staging, 'arcane-duel-prop-downloads/dungeon-pack',
  'KayKit-Dungeon-Remastered-1.0-b0ca9bd96a8072ab36a3a5464f00ed1e06a16d07/addons/kaykit_dungeon_remastered/Assets');
const TEVY = path.join(games, 'necromancer/public/assets');

const kit = ['wall', 'wall_broken', 'wall_half', 'wall_archedwindow_open', 'pillar', 'column', 'rubble_half',
  'rubble_large', 'stairs_wide', 'barrel_large', 'box_large', 'banner_red'];
const dumps = [
  ['spooky-tree-lod1.glb', path.join(games, 'necromancer/asset-sources/environment/tevy')],
  ['spooky-tree-lod2.glb', TEVY],
  ['bronze-tripod-brazier-lod1.glb', TEVY],
  ['rocks.glb', path.join(games, 'halcyon-drift/explorer/assets/models/verdant')],
];

const work = path.resolve(process.argv[2] ?? '');
if (!process.argv[2]) throw new Error('usage: node tools/props/build.mjs <work dir> [--port n]');
const portFlag = process.argv.indexOf('--port');
const port = portFlag > 0 ? Number(process.argv[portFlag + 1]) : 8231;

for (const dir of ['src', 'kaykit', 'dump']) mkdirSync(path.join(work, dir), { recursive: true });
for (const [file, from] of dumps) copyFileSync(path.join(from, file), path.join(work, 'src', file));
for (const name of kit) copyFileSync(path.join(KAYKIT, 'gltf', `${name}.gltf.glb`), path.join(work, 'kaykit', `${name}.gltf.glb`));
copyFileSync(path.join(KAYKIT, 'gltf/wall_doorway.glb'), path.join(work, 'kaykit/wall_doorway.glb'));

await dump();
mkdirSync(out, { recursive: true });
const atlas = path.join(out, 'props_atlas.webp');
execFileSync('python', [path.join(here, 'atlas.py'), atlas], { stdio: 'inherit', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
const raw = path.join(work, 'props_raw.glb');
execFileSync(BLENDER, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(here, 'build.py'),
  '--', work, atlas, raw], { stdio: ['ignore', 'ignore', 'inherit'] });
linkAtlas(raw, path.join(out, 'props.glb'));
for (const file of ['props.glb', 'props_atlas.webp']) console.log(file, statSync(path.join(out, file)).size);

async function dump() {
  const three = path.join(games, 'necromancer/node_modules/three');
  const roots = [['/three/', three], ['/src/', path.join(work, 'src')], ['/', here]];
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary' };
  const server = http.createServer(async (req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    const [prefix, dir] = roots.find(([p]) => url.startsWith(p));
    try {
      const body = await readFile(path.join(dir, url.slice(prefix.length)));
      res.writeHead(200, { 'content-type': types[path.extname(url)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
  const require = createRequire(path.join(here, '../package.json'));
  const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
  const browser = await chromium.launch({ executablePath: CHROME, timeout: 90000,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${port}/dump.html`);
    await page.waitForFunction(() => window.ready, null, { timeout: 90000 });
    for (const [file] of dumps) {
      const prims = await page.evaluate((f) => window.dump(f), file);
      const folder = path.join(work, 'dump', file.replace('.glb', ''));
      mkdirSync(folder, { recursive: true });
      writeFileSync(path.join(folder, 'prims.json'), JSON.stringify(prims));
    }
  } finally {
    await browser.close();
    server.close();
  }
}

// Blender exports without images; every material then points at the one atlas file beside the GLB.
function linkAtlas(from, to) {
  const data = readFileSync(from);
  const jsonLength = data.readUInt32LE(12);
  const json = JSON.parse(data.subarray(20, 20 + jsonLength).toString('utf8'));
  const rest = data.subarray(20 + jsonLength);
  json.images = [{ uri: 'props_atlas.webp', mimeType: 'image/webp' }];
  json.samplers = [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }];
  json.textures = [{ sampler: 0, extensions: { EXT_texture_webp: { source: 0 } } }];
  for (const list of ['extensionsUsed', 'extensionsRequired']) json[list] = [...new Set([...(json[list] ?? []), 'EXT_texture_webp'])];
  for (const material of json.materials) {
    material.pbrMetallicRoughness = { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.9 };
    if (material.emissiveFactor) material.emissiveTexture = { index: 0 };
    delete material.doubleSided;
  }
  let text = JSON.stringify(json);
  while (Buffer.byteLength(text) % 4) text += ' ';
  const body = Buffer.from(text);
  const header = Buffer.alloc(20);
  header.write('glTF', 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(20 + body.length + rest.length, 8);
  header.writeUInt32LE(body.length, 12);
  header.write('JSON', 16);
  writeFileSync(to, Buffer.concat([header, body, rest]));
}
