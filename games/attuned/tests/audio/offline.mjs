// Renders every sound through the whole mix in headless Chrome and measures it: none silent, none over
// the ceiling, also not when a fight piles up. Not part of `node --test`; run: node tests/audio/offline.mjs [name regex]
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '../../tools/node_modules/playwright-core/index.mjs';
import { startServer } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const chrome = [process.env.CHROME_PATH, ...['PROGRAMFILES', 'PROGRAMFILES(X86)', 'LOCALAPPDATA']
  .map((v) => process.env[v] && path.join(process.env[v], 'Google/Chrome/Application/chrome.exe')), '/usr/bin/google-chrome']
  .find((p) => p && existsSync(p));

async function measure(only) {
  const keep = new RegExp(only || '.');
  const [{ createRig, CEILING }, { SOUNDS }, { LOOPS }, { createWind }] = await Promise.all(
    ['rig', 'sounds', 'loops', 'ambience'].map((name) => import(`/src/audio/${name}.js`)),
  );
  const RATE = 44100;
  async function render(seconds, build) {
    const ctx = new OfflineAudioContext(2, Math.round(RATE * seconds), RATE);
    const rig = createRig(ctx, { limit: 200 });
    build(rig);
    const buffer = await ctx.startRendering();
    let peak = 0, sum = 0, jump = 0;
    const window = Math.round(RATE * 0.05);
    let loudest = 0, acc = 0;
    for (let c = 0; c < 2; c++) {
      const d = buffer.getChannelData(c);
      acc = 0;
      for (let i = 0; i < d.length; i++) {
        if (!Number.isFinite(d[i])) return { peak: NaN };
        peak = Math.max(peak, Math.abs(d[i]));
        sum += d[i] * d[i];
        acc += d[i] * d[i];
        if (i >= window) acc -= d[i - window] * d[i - window];
        loudest = Math.max(loudest, acc / window);
        if (i) jump = Math.max(jump, Math.abs(d[i] - d[i - 1]));
      }
    }
    const db = (x) => Math.round(200 * Math.log10(Math.max(x, 1e-9))) / 10;
    return { peak: Math.round(peak * 1000) / 1000, loud: db(Math.sqrt(loudest)), rms: db(Math.sqrt(sum / (2 * buffer.length))), jump: Math.round(jump * 100) / 100 };
  }

  const params = { w: 1, side: 'life', pair: ['frost', 'fire'], element: 'frost', steps: 3, plate: 2, elements: ['fire', 'storm'], n: 1 };
  const out = {};
  for (const [name, sound] of Object.entries(SOUNDS).filter(([n]) => keep.test(n))) {
    out[name] = await render(3, (rig) => sound.play(rig.voice({ bus: sound.bus ?? 'world', send: sound.send, level: sound.gain, at: 0.02 }), params));
    if (/^(impact|release|spell):/.test(name)) {
      out[`${name} heavy`] = await render(3, (rig) => sound.play(rig.voice({ send: sound.send, level: sound.gain, at: 0.02 }), { ...params, w: 2, side: 'death' }));
    }
  }
  for (const [name, loop] of Object.entries(LOOPS)) {
    out[`loop:${name}`] = await render(2, (rig) => {
      const handle = loop.start(rig.voice({ long: true }), { type: 'bind', element: 'fire' });
      loop.set?.(handle, 0.5, 0, { element: 'fire' });
    });
  }
  out.wind = await render(20, (rig) => {
    const v = rig.voice({ bus: 'ambience', long: true });
    createWind(rig.ctx, v.buffers, v.out);
  });
  // The worst case: a strike, a break, many blows and spells all in the same instant.
  out.pileup = await render(3, (rig) => {
    rig.level('master', 1);
    for (const name of ['ritual:strike', 'ward:break', 'reaction', 'bulwark:absorb', 'spell:kiln_roar', 'spell:riptide', 'encounter:start']) {
      SOUNDS[name].play(rig.voice({ at: 0.02 }), { ...params, w: 2 });
    }
    for (const name of Object.keys(SOUNDS).filter((n) => n.startsWith('impact:'))) {
      for (let i = 0; i < 3; i++) SOUNDS[name].play(rig.voice({ at: 0.02 + i * 0.01 }), { ...params, w: 2 });
    }
  });
  return { ceiling: CEILING, out };
}

const server = await startServer({ port: Number(process.env.PORT ?? 8237) });
let browser;
try {
  browser = await chromium.launch({ executablePath: chrome, headless: true });
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${Number(process.env.PORT ?? 8237)}/README-none`);
  const { ceiling, out } = await page.evaluate(measure, process.argv[2]);
  const wrong = [];
  for (const [name, m] of Object.entries(out)) {
    console.log(name.padEnd(30), `peak ${m.peak}  loudest ${m.loud} dB  rms ${m.rms} dB  step ${m.jump}`);
    if (!(m.peak <= ceiling + 0.01)) wrong.push(`${name}: clips (${m.peak})`);
    if (!(m.peak >= 0.01)) wrong.push(`${name}: silent (${m.peak})`);
  }
  console.log(wrong.length ? `FAILED\n${wrong.join('\n')}` : `ok: ${Object.keys(out).length} renders, none silent, none over ${ceiling}`);
  process.exitCode = wrong.length ? 1 : 0;
} finally {
  // A busy machine can leave the browser hanging on the way out; the numbers are printed by then.
  await Promise.race([Promise.all([browser?.close(), server.close()]), new Promise((done) => setTimeout(done, 15000).unref())]);
}
process.exit();
