// Static file server for the game. No packages.
//   node tools/serve.mjs [--port 8130] [--lan] [--open] [--root <dir>]
// Without --lan it listens on 127.0.0.1 only.
import { createServer } from 'node:http';
import { promises as fs } from 'node:fs';
import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.wasm': 'application/wasm', '.bin': 'application/octet-stream',
  '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
};
const COMPRESS = new Set(['.html', '.js', '.mjs', '.css', '.json', '.wasm', '.bin', '.svg']);
const zip = promisify(gzip);

function resolveFile(root, url) {
  let name;
  try {
    name = decodeURIComponent(new URL(url, 'http://x').pathname);
  } catch {
    return null;
  }
  const parts = name.split(/[\\/]+/).filter(Boolean);
  if (parts.some((p) => p.startsWith('.') || p === 'node_modules')) return null;
  const file = path.join(root, ...parts);
  return file === root || file.startsWith(root + path.sep) ? file : null;
}

export async function startServer({ port = 8130, host = '127.0.0.1', root = ROOT } = {}) {
  const base = path.resolve(root);
  const zipped = new Map();

  async function handle(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405).end();
      return;
    }
    let file = resolveFile(base, req.url);
    let stat = file && await fs.stat(file).catch(() => null);
    if (stat?.isDirectory()) {
      file = path.join(file, 'index.html');
      stat = await fs.stat(file).catch(() => null);
    }
    if (!stat?.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-cache' }).end('not found');
      return;
    }
    const ext = path.extname(file).toLowerCase();
    const etag = `W/"${stat.size.toString(36)}-${Math.round(stat.mtimeMs).toString(36)}"`;
    const headers = {
      'Content-Type': TYPES[ext] ?? 'application/octet-stream',
      'Cache-Control': 'no-cache',
      ETag: etag,
      Vary: 'Accept-Encoding',
    };
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, headers).end();
      return;
    }
    let body = null;
    const wantsGzip = COMPRESS.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
    if (wantsGzip) {
      let entry = zipped.get(file);
      if (!entry || entry.etag !== etag) {
        entry = { etag, body: await zip(await fs.readFile(file)) };
        zipped.set(file, entry);
      }
      body = entry.body;
      headers['Content-Encoding'] = 'gzip';
    } else {
      body = await fs.readFile(file);
    }
    headers['Content-Length'] = body.length;
    res.writeHead(200, headers).end(req.method === 'HEAD' ? undefined : body);
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((error) => {
      console.error(`${req.url}: ${error.message}`);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });
  const actual = server.address().port;
  return {
    server,
    host,
    port: actual,
    url: `http://127.0.0.1:${actual}/`,
    close: () => new Promise((resolve) => {
      server.closeAllConnections();
      server.close(resolve);
    }),
  };
}

export function lanAddresses() {
  return Object.values(networkInterfaces()).flat()
    .filter((a) => a && a.family === 'IPv4' && !a.internal)
    .map((a) => a.address);
}

function openBrowser(url) {
  const [command, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
    : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  spawn(command, args, { detached: true, stdio: 'ignore' }).unref();
}

async function main(argv) {
  const value = (flag) => (argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : undefined);
  const port = Number(value('--port') ?? 8130);
  const lan = argv.includes('--lan');
  const local = `http://localhost:${port}/`;
  try {
    await startServer({ port, host: lan ? '0.0.0.0' : '127.0.0.1', root: value('--root') ?? ROOT });
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    console.log(`Port ${port} is already in use. If the game is running, it is at ${local}`);
    if (argv.includes('--open')) openBrowser(local);
    return;
  }
  console.log(`Attuned on this computer:  ${local}`);
  if (lan) {
    for (const address of lanAddresses()) console.log(`On the local network:      http://${address}:${port}/`);
  } else {
    console.log('Local only. Start with --lan to reach it from a phone on the same network.');
  }
  console.log('Close this window to stop.');
  if (argv.includes('--open')) openBrowser(local);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2));
}
