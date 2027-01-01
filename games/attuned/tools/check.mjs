// The common checks of every package (ARCHITECTURE.md 12).
//
//   node tools/check.mjs              tests, syntax, imports, module rules, random play, sizes
//   node tools/check.mjs --release    also fails on any stub or fake
//   node tools/check.mjs --size       only the size of the game
//   --ticks N, --no-tests             shorter runs while working
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { layoutHash, webpHash } from './capture.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MB = 1024 * 1024;
const SIZE_LIMIT = 24 * MB;
// Never downloaded by the game.
const NOT_SHIPPED = ['tools', 'tests', 'reference', 'reviews', 'node_modules', '.git'];
const run = promisify(execFile);
const failures = [];
const fail = (what) => failures.push(what);
const rel = (file) => path.relative(ROOT, file).replace(/\\/g, '/');

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const sources = () => ['src', 'tools', 'tests'].flatMap((d) => walk(path.join(ROOT, d))).filter((f) => /\.m?js$/.test(f));

async function syntax(files) {
  const queue = [...files];
  const one = async () => {
    for (let file = queue.pop(); file; file = queue.pop()) {
      await run(process.execPath, ['--check', file]).catch((error) => fail(`syntax: ${rel(file)}: ${
        error.stderr.split('\n').find((l) => /Error/.test(l)) ?? 'does not parse'}`));
    }
  };
  await Promise.all(Array.from({ length: 8 }, one));
}

/** Comments and template text must not count as imports or as forbidden words. */
const code = (text) => text.replace(/\/\*[\s\S]*?\*\/|(^|[^:'"\\])\/\/.*$/gm, '$1');

function specifiers(text) {
  const found = [];
  const patterns = [
    /(?:^|[\n;])\s*(?:import|export)\s[^;'"=()]*?\bfrom\s*['"]([^'"\n]+)['"]/g,
    /(?:^|[\n;])\s*import\s*['"]([^'"\n]+)['"]/g,
    /\bimport\(\s*['"]([^'"\n]+)['"]\s*\)/g,
  ];
  for (const pattern of patterns) for (const match of text.matchAll(pattern)) found.push(match[1]);
  return found;
}

function resolve(file, spec) {
  if (spec.startsWith('.')) return path.resolve(path.dirname(file), spec);
  if (spec === 'three') return path.join(ROOT, 'vendor/three/build/three.module.js');
  if (spec.startsWith('three/addons/')) return path.join(ROOT, 'vendor/three/examples/jsm', spec.slice(13));
  return null;
}

// ARCHITECTURE.md 11. `not` lists folders under src/ (or packages) that may not be imported.
const RULES = [
  { in: /^src\/core\//, only: /^src\/core\//, say: 'core imports only core' },
  { in: /^src\/data\//, only: /^src\/(data|core)\//, say: 'data imports only data and core' },
  { in: /^src\/(sim|stubs\/sim)\//, not: /^(three|src\/(render|chars|vfx|ui|audio|input)\/)/, say: 'sim has no presentation' },
  { in: /^src\/world\/(height|query|layout)/, not: /^three/, say: 'world data has no Three.js' },
  { in: /^src\/render\//, not: /^src\/(sim|input|vfx|ui)\//, say: 'render knows no rules and no input' },
  { in: /^src\/(ui|input)\//, not: /^src\/sim\//, say: 'ui and input ask the sim object, not its files' },
];
const WORDS = [
  { in: /^src\/(sim|stubs\/sim)\//, word: /\bMath\.random\b|\bDate\b|\bperformance\b/, say: 'the simulation uses its rng and ticks' },
  { in: /^src\/vfx\//, word: /new\s+(THREE\.)?\w*Material\s*\(/, say: 'vfx uses makePaint and makeFx' },
  { in: /^src\/vfx\//, word: /new\s+(THREE\.)?\w*Light\s*\(/, say: 'vfx adds no lights' },
  { in: /^(src|styles)\/|^index\.html$/, word: /https?:\/\/(?!www\.w3\.org\/)/, say: 'no network addresses', raw: true },
];

function imports() {
  const game = [...walk(path.join(ROOT, 'styles')), path.join(ROOT, 'index.html')];
  for (const file of [...sources(), ...game]) {
    const name = rel(file);
    const text = readFileSync(file, 'utf8');
    const stripped = code(text);
    for (const rule of WORDS) {
      if (rule.in.test(name) && rule.word.test(rule.raw ? text : stripped)) fail(`rule: ${name}: ${rule.say}`);
    }
    if (!/\.m?js$/.test(name)) continue;
    for (const spec of specifiers(stripped)) {
      const target = resolve(file, spec);
      if (!target) {
        // modules.js also runs under Node, where it looks at the disk.
        const tool = (!name.startsWith('src/') || name === 'src/modules.js')
          && (spec.startsWith('node:') || spec === 'playwright-core');
        if (!tool) fail(`package: ${name} imports '${spec}'`);
      } else if (!existsSync(target)) {
        fail(`import: ${name} -> '${spec}' does not exist`);
      }
      const what = target ? rel(target) : spec;
      const imported = spec === 'three' || spec.startsWith('three/') ? 'three' : what;
      for (const rule of RULES) {
        if (!rule.in.test(name)) continue;
        if ((rule.only && !rule.only.test(imported)) || rule.not?.test(imported)) fail(`rule: ${name} -> '${spec}': ${rule.say}`);
      }
    }
  }
}

/** Every number in the snapshot must be a number; NaN spreads silently. */
function badNumber(value, at, seen) {
  if (typeof value === 'number') return Number.isNaN(value) ? at : null;
  if (value === null || typeof value !== 'object') return value === undefined ? `${at} is undefined` : null;
  if (seen.has(value) || ArrayBuffer.isView(value) || value instanceof Set) return null;
  seen.add(value);
  for (const key of Object.keys(value)) {
    const found = badNumber(value[key], `${at}.${key}`, seen);
    if (found) return found;
  }
  return null;
}

const LISTS = ['actors', 'projectiles', 'zones', 'beams', 'bulwarks', 'rituals', 'solids', 'anchors', 'waystones', 'threats'];
const ACTOR = ('id kind side name x y z px py pz yaw pyaw moveYaw speed airborne water r h alive down hp hpMax mana manaMax '
  + 'poise poiseMax element shift afterglow cadence coin ward act hold ritual stance statuses cd again orders targetId '
  + 'engaged ai immuneUntil hidden swimming ritualReadyAt').split(' ');

function snapshotProblem(s) {
  for (const key of ['tick', 'time', 'paused', 'seed', 'mode', 'region', 'controlled', 'quest', 'discovered', 'interact']) {
    if (s[key] === undefined) return `snapshot.${key} is missing`;
  }
  for (const key of LISTS) if (!Array.isArray(s[key])) return `snapshot.${key} is not a list`;
  if (['wolf', 'minotaur', 'naga', 'heron'].some((kind, i) => s.actors[i]?.kind !== kind)) return 'the party is not in its fixed order';
  const ids = new Set();
  for (const actor of s.actors) {
    if (ids.has(actor.id)) return `actor id ${actor.id} appears twice`;
    ids.add(actor.id);
    const lacking = ACTOR.find((key) => actor[key] === undefined);
    if (lacking) return `${actor.kind}.${lacking} is missing`;
  }
  return null;
}

async function randomPlay(ticks) {
  const src = (p) => import(pathToFileURL(path.join(ROOT, 'src', p)).href);
  const [{ loadSlots }, { data }, { validateEvent }, { cmd, validateCommand }, { makeRng }] = await Promise.all(
    ['modules.js', 'data/index.js', 'core/events.js', 'core/commands.js', 'core/rng.js'].map(src),
  );
  const slots = await loadSlots({ only: ['world', 'sim'] });
  const problems = new Set();
  const enemies = Object.keys(data.actors).filter((k) => data.actors[k].side === 'ashen' && k !== 'anchor' && k !== 'magister');
  const shifts = data.actors.wolf.elements;
  const spells = Object.values(data.spells).filter((s) => data.actors[s.owner].side === 'party' && s.kind !== 'basic');
  const cast = new Set();

  function play(seed) {
    const rng = makeRng(seed ^ 0x5eed);
    const sim = slots.createSim({ seed, world: slots.createWorldQuery(slots.LAYOUTS), data, dev: true });
    const s = sim.snapshot;
    let worst = 0;
    const spot = (a, reach = 16) => ({ x: a.x + (rng.next() - 0.5) * reach * 2, z: a.z + (rng.next() - 0.5) * reach * 2 });
    const foes = () => s.actors.filter((a) => a.side === 'ashen' && a.alive);
    function command() {
      const me = s.actors.find((a) => a.id === s.controlled) ?? s.actors[0];
      const actor = rng.next() < 0.6 ? me.id : s.actors[rng.int(4)].id;
      const foe = foes().length ? rng.pick(foes()) : null;
      const aim = foe ? { x: foe.x, z: foe.z, target: foe.id } : spot(me);
      const slot = rng.pick([1, 2, 3, 4, 'sig']);
      const angle = rng.next() * Math.PI * 2;
      return rng.pick([
        () => cmd.move({ x: Math.sin(angle), z: Math.cos(angle) }),
        () => cmd.aim({ ...aim, y: 1 }),
        () => cmd.cast({ actor, slot, ...aim }),
        () => cmd.cast({ actor, slot, ...aim }),
        () => cmd.cast({ actor, slot, ...aim }),
        () => cmd.castEnd({ actor, slot }),
        () => cmd.basic({ on: rng.next() < 0.6, actor }),
        () => cmd.callBulwark({ x: aim.x, z: aim.z, yaw: angle }),
        () => cmd.shift({ actor: s.actors[0].id, element: rng.pick(shifts) }),
        // A committed ward blocks casting, as a circle does, so it goes up less often than down.
        () => cmd.ward({ actor, on: rng.next() < 0.2 }),
        () => cmd.stance({ actor, stance: rng.pick(['tactical', 'strategic']) }),
        () => cmd.inscribe({ actor, sigil: rng.pick(Object.keys(data.sigils)) }),
        () => cmd.stroke({ actor, phase: rng.pick(['start', 'add', 'end', 'end', 'cancel']), points: Array.from({ length: 12 },
          (_, i) => [me.x + Math.sin(i / 11 * 6.28) * 6, me.z + Math.cos(i / 11 * 6.28) * 6]).flat() }),
        () => cmd.select({ actor: s.actors[rng.int(4)].id }),
        () => cmd.pause({ on: !s.paused }),
        () => cmd.order({ actor, order: { kind: 'move', x: aim.x, z: aim.z } }),
        () => (foe ? cmd.order({ actor, order: { kind: 'attack', targetId: foe.id } }) : cmd.orderClear({ actor })),
        () => cmd.orderClear({ actor }),
      ])();
    }
    const began = performance.now();
    for (let tick = 0; tick < ticks; tick++) {
      const commands = [];
      if (tick % 700 === 0) {
        const me = s.actors[0];
        for (let i = 0; i < 6; i++) commands.push(cmd.dev({ op: 'spawn', args: { kind: rng.pick(enemies), ...spot(me, 12) } }));
      }
      if (tick % 4000 === 1999) commands.push(cmd.dev({ op: 'ritual', args: {
        actor: s.actors[0].id, cataclysm: rng.pick(Object.keys(data.cataclysms)), form: 'field', n: 3, at: spot(s.actors[0], 8),
      } }));
      if (tick % 6000 === 5999) commands.push(cmd.restart());
      if (rng.next() < 0.2) commands.push(command());
      if (s.paused && rng.next() < 0.05) commands.push(cmd.pause({ on: false }));
      for (const c of commands) {
        const wrong = validateCommand(c);
        if (wrong) problems.add(wrong);
      }
      const t = performance.now();
      sim.step(commands);
      worst = Math.max(worst, performance.now() - t);
      for (const event of sim.drainEvents()) {
        const wrong = validateEvent(event);
        if (wrong) problems.add(`tick ${tick}: ${wrong}`);
        if (event.type === 'cast.start') cast.add(event.spell);
      }
      if (tick % 50 === 0 || tick === ticks - 1) {
        const wrong = snapshotProblem(s) ?? badNumber(s, 'snapshot', new Set());
        if (wrong) problems.add(`tick ${tick}: ${wrong}`);
      }
    }
    return { hash: sim.hash(), mean: (performance.now() - began) / ticks, worst, stubbed: slots.stubbed };
  }

  try {
    const first = play(20261231);
    const second = play(20261231);
    if (first.hash !== second.hash) problems.add(`the same seed gave ${first.hash} and ${second.hash}`);
    console.log(`random play: ${ticks} ticks twice, hash ${first.hash}, ${first.mean.toFixed(3)} ms a tick with checks`
      + `, worst tick ${first.worst.toFixed(1)} ms${first.stubbed.length ? `, stubs: ${first.stubbed.join(' ')}` : ''}`);
    const used = spells.filter((s) => cast.has(s.id)).length;
    console.log(`random play: ${used} of ${spells.length} party spells cast`);
    // A full run that leaves many out is not exercising the companions.
    if (ticks >= 20000 && used < spells.length * 0.8) problems.add(`only ${used} of ${spells.length} party spells were cast`);
  } catch (error) {
    problems.add(`${error.message}\n${error.stack.split('\n').slice(1, 4).join('\n')}`);
  }
  [...problems].slice(0, 12).forEach((p) => fail(`play: ${p}`));
}

function size() {
  const byFolder = new Map();
  for (const file of walk(ROOT)) {
    const name = rel(file);
    const top = name.includes('/') ? name.split('/')[0] : '.';
    if (NOT_SHIPPED.includes(top) || name.endsWith('.md') || name.endsWith('.cmd')) continue;
    byFolder.set(top, (byFolder.get(top) ?? 0) + statSync(file).size);
  }
  const total = [...byFolder.values()].reduce((a, b) => a + b, 0);
  console.log(`size: ${(total / MB).toFixed(2)} MB of ${SIZE_LIMIT / MB} (${[...byFolder]
    .map(([k, v]) => `${k} ${(v / MB).toFixed(2)}`).join(', ')})`);
  if (total > SIZE_LIMIT) fail(`size: ${(total / MB).toFixed(1)} MB is over ${SIZE_LIMIT / MB} MB`);
}

function sunmap() {
  const file = path.join(ROOT, 'assets/world/sunmap.webp');
  if (!existsSync(file)) return;
  if (webpHash(readFileSync(file)) !== layoutHash(ROOT)) {
    fail('sunmap: stale, bake it again with node tools/capture.mjs --sunmap');
  }
}

// The files alone decide it: importing the presentation is not possible outside a browser.
function release() {
  const slots = {
    world: ['world/query.js', 'world/layout/index.js'], sim: ['sim/index.js'], render: ['render/index.js'],
    avatars: ['chars/index.js'], vfx: ['vfx/index.js'], input: ['input/index.js'], hud: ['ui/hud.js'], audio: ['audio/engine.js'],
  };
  for (const [name, files] of Object.entries(slots)) {
    if (files.some((f) => !existsSync(path.join(ROOT, 'src', f)))) fail(`release: ${name} is still a stub`);
  }
  if (existsSync(path.join(ROOT, 'src/sim/ritual/fake.js'))) fail('release: the ritual fake is still there');
}

async function tests() {
  // NODE_TEST_CONTEXT would make a nested test run report to its parent instead of failing.
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const result = await run(process.execPath, ['--test', '--test-reporter=dot', 'tests/**/*.test.mjs'], {
    cwd: ROOT, env, maxBuffer: 8 * MB,
  }).then(() => null, (error) => `${error.stdout}${error.stderr}`);
  console.log(`tests: ${result ? 'FAILED' : 'passed'}`);
  if (result) fail(`tests:\n${result.slice(-4000)}`);
}

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
if (!flag('--size')) {
  const ticks = args.includes('--ticks') ? Number(args[args.indexOf('--ticks') + 1]) : 20000;
  await syntax(sources());
  imports();
  if (!flag('--no-tests')) await tests();
  await randomPlay(ticks);
  sunmap();
  if (flag('--release')) release();
}
size();
if (failures.length) {
  console.log(`\n${failures.length} problem${failures.length > 1 ? 's' : ''}:\n${failures.map((f) => `- ${f}`).join('\n')}`);
  process.exit(1);
}
console.log('check: ok');
