// The shell: loading parts that may not exist yet, the server, and the sun map tag.
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readSave } from '../src/core/save.js';
import { data } from '../src/data/index.js';
import { loadOptional } from '../src/modules.js';
import { layoutHash, tagWebp, webpHash } from '../tools/capture.mjs';
import { startServer } from '../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let temp;
let server;

before(async () => {
  temp = await mkdtemp(path.join(tmpdir(), 'attuned-test-'));
  server = await startServer({ port: 0 });
});

after(async () => {
  await server.close();
  await rm(temp, { recursive: true, force: true });
});

const file = async (name, text) => {
  await writeFile(path.join(temp, name), text);
  return pathToFileURL(path.join(temp, name)).href;
};

test('a missing file is null, a broken one is named', async () => {
  assert.equal(await loadOptional(pathToFileURL(path.join(temp, 'none.mjs')).href), null);
  const good = await file('good.mjs', 'export const a = 1;\n');
  assert.equal((await loadOptional(good)).a, 1);
  const broken = await file('broken.mjs', 'export const a = (;\n');
  await assert.rejects(loadOptional(broken), /broken\.mjs: /);
});

test('the file at fault is named two imports down', async () => {
  await file('deep.mjs', 'export const d = {;\n');
  await file('middle.mjs', "import './deep.mjs';\n");
  const top = await file('top.mjs', "import './middle.mjs';\n");
  await assert.rejects(loadOptional(top), /deep\.mjs: /);
  await file('gone-user.mjs', "import { x } from './gone.mjs';\nexport default x;\n");
  const user = await file('user.mjs', "import './gone-user.mjs';\n");
  await assert.rejects(loadOptional(user), /gone\.mjs: file not found/);
});

/** A request whose path is sent as written. */
const ask = (target, { method = 'GET', headers } = {}) => new Promise((resolve, reject) => {
  const request = http.request({ host: server.host, port: server.port, path: target, method, headers }, (response) => {
    response.resume();
    response.on('end', () => resolve(response));
  });
  request.on('error', reject);
  request.end();
});

test('the server listens on this machine only unless told otherwise', () => {
  assert.equal(server.host, '127.0.0.1');
});

test('the server answers HEAD, 404, ETag and gzip', async () => {
  const head = await ask('/index.html', { method: 'HEAD' });
  assert.equal(head.statusCode, 200);
  assert.ok(head.headers.etag);
  assert.equal((await ask('/index.html', { headers: { 'If-None-Match': head.headers.etag } })).statusCode, 304);
  assert.equal((await ask('/src/none.js', { method: 'HEAD' })).statusCode, 404);
  const zipped = await ask('/src/boot.js', { headers: { 'Accept-Encoding': 'gzip' } });
  assert.equal(zipped.headers['content-encoding'], 'gzip');
  assert.match(zipped.headers['content-type'], /javascript/);
});

test('the server gives nothing outside the game', async () => {
  for (const target of ['/../package.json', '/%2e%2e/%2e%2e/package.json', '/.git/config', '/tools/node_modules/playwright-core/package.json']) {
    assert.equal((await ask(target)).statusCode, 404, target);
  }
});

test('the sun map carries the hash of the layouts', () => {
  const hash = layoutHash(ROOT);
  assert.equal(hash, layoutHash(ROOT));
  // A 1 x 1 lossless WebP.
  const webp = Buffer.from('UklGRhoAAABXRUJQVlA4TA4AAAAvAAAAAAcQ/Y/+ByKi/wEA', 'base64');
  const tagged = tagWebp(webp, 1, hash);
  assert.equal(tagged.subarray(0, 4).toString(), 'RIFF');
  assert.equal(tagged.readUInt32LE(4), tagged.length - 8);
  assert.equal(webpHash(tagged), hash);
  assert.equal(webpHash(webp), null);
});

/** A localStorage with one saved text. */
function stored(text) {
  const map = new Map([[data.tuning.save.key, text]]);
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: (k) => map.delete(k) };
}

test('a sound save is read and stays where it is', () => {
  const { version, key, badKey } = data.tuning.save;
  const save = { v: version, waystone: data.world.waystones[1].id, broken: [data.world.anchors[0].id], more: 1 };
  const storage = stored(JSON.stringify(save));
  assert.deepEqual(readSave(storage, data), save);
  assert.ok(storage.map.has(key) && !storage.map.has(badKey));
  assert.deepEqual(readSave(stored(JSON.stringify({ v: version, waystone: null })), data), { v: version, waystone: null });
});

test('a damaged or unknown save is moved aside', () => {
  const { version, key, badKey } = data.tuning.save;
  const bad = [
    '{oops', '', '5', 'null', '[]', '"text"', '{"broken":5}', JSON.stringify({ v: 99 }),
    JSON.stringify({ v: version, broken: 5 }), JSON.stringify({ v: version, broken: ['anchor_none'] }),
    JSON.stringify({ v: version, waystone: 'way_none' }),
  ];
  for (const text of bad) {
    const storage = stored(text);
    assert.equal(readSave(storage, data), null, text);
    assert.equal(storage.map.get(badKey), text, text);
    assert.ok(!storage.map.has(key), text);
  }
});
