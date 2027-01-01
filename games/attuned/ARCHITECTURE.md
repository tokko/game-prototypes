# Attuned: architecture and contract

The contract between modules. `DESIGN.md` owns the rules, `VISUAL.md` the look, `TECH.md` the methods. If code and this file disagree, this file wins until the owner of package P01 (wave 1), P09 (wave 3) or P16 (wave 5) changes it. **[U]** user requirement, **[D]** reversible decision made on the user's behalf on 2026-12-31.

Contents: 1 Conventions. 2 File tree and owners. 3 Boot and frame. 4 Module exports. 5 Simulation: snapshot, hits, events. 6 Commands. 7 Avatars. 8 Data files. 9 Asset, node and clip names. 10 How VFX, HUD and audio subscribe. 11 What each module may not do. 12 Work packages.

## 1. Conventions

- Plain ES modules, browser and Node 24. JSDoc types in `src/core/types.js`. Two spaces, single quotes, semicolons. No build step, no packages at runtime.
- **Units**: metres, seconds, radians. Degrees appear only in data keys that end in `Deg`.
- **Axes**: +Y up, +X east, +Z south. `x = E - 250`, `z = 250 - N` for the (E, N) positions of `VISUAL.md`. Lake surface y = 0. Valley: x and z from -250 to 250.
- **Facing**: a character with `yaw = 0` faces +Z (south); its left hand is at +X. `forward = (sin yaw, 0, cos yaw)`. `object.rotation.y = yaw`. From a compass bearing b: `yaw = π - b`. Angles are wrapped to (-π, π]. All models and props are exported facing +Z with the origin on the ground between the feet.
- **Sun**: direction towards the sun `(-0.959, 0.122, -0.257)`; for casting shadows the same bearing at 22°: `(-0.896, 0.375, -0.240)`.
- **Tick**: `DT = 1/60`. `time = tick * DT`. All times in the snapshot are absolute simulation seconds (`t0`, `until`, `readyAt`), never "remaining".
- **Ids**: strings from the data files (below). Actors, projectiles, zones, rituals and casts have integer ids that are never reused in a session. 0 means none.
- **Names**: element ids `frost fire storm stone void lifedeath tide`. Party kinds `wolf minotaur naga heron`. Enemy kinds `reaver bowman brute hexer ritualist magister`, and `anchor`. Tiers `high medium low`.
- **Slots**: `Slot = 1 | 2 | 3 | 4 | 'sig'`, in every command, event and preview that has a slot. `'sig'` is the signature.
- World vectors in data that crosses modules are plain `x, y, z` numbers, not `Vector3`.

## 2. File tree and owners

One owner per file. In a wave nobody writes outside his own rows. P09 and P16 run alone and may repair any file.

```
attuned/
  index.html, Play Attuned.cmd                       P01
  styles/base.css                                    P01
  styles/hud-desktop.css, hud-phone.css, menus.css   P08
  vendor/three/**                                    P01
  src/
    boot.js            start, load order, frame loop  P01
    modules.js         real module or stub per slot   P01
    assets.js          GLB, texture, clip, bin loader P01
    core/              constants math rng shapes clock commands events types tiers save   P01
    data/              index elements statuses reactions surfaces spells sigils
                       cataclysms actors clips world tuning palette                  P01
    data/encounters.js, data/lines.js                 P01 creates, P10 owns from wave 4
    stubs/**           null versions of every module  P01
    dev/               dev.js scenes.js               P01
    world/             height.js query.js             P05
    world/layout/      lingmoor.js index.js           P05
    world/layout/      silverholt vespermere harkridge sear pass marrowhold   P14
    world/regions/     lingmoor.js index.js           P05
    world/regions/     <id>.far.js for all seven      P05 writes, P14 owns the other six from wave 4
    world/regions/     the other six                  P14
    render/**          index tiers paint post sky terrain grass scatter water
                       camera sunmap shadow chunks/   P05
    chars/             index avatar sampler director layers springs ik coat
                       kinds skinned/wolf skinned/ashen                       P06
    chars/             skinned/minotaur skinned/naga tail heron               P11
    vfx/               index kernel/** registry markers bodies sheath
                       recipes/{shift,ward,bulwark,frost,fire,storm,basic,tells}.js
                       recipes/slice_{statuses,zones,reactions}.js            P07
    vfx/recipes/       stone void minotaur naga heron reactions statuses zones enemies ambient   P12
    vfx/ritual/**      circle seats line forms release cataclysms/** skyrig   P13
    sim/               index state step actors movement targeting orders casts
                       projectiles zones hits statuses reactions wards bulwark
                       holds mobility resources publish hash                  P04
    sim/kinds/**       one file per spell kind        P04
    sim/ai/index.js, sim/ai/slice.js                  P04
    sim/ai/brains/**, sim/ai/{blackboard,steer,path}.js   P10
    sim/ritual/fake.js   P01 writes, P10 deletes
    sim/ritual/**      combine stroke footprint sequence  P10
    sim/{encounters,quest,save,barks}.js              P10
    input/**           index keyboard mouse touch aim P08
    ui/**              hud desktop phone wheel capacitor portraits slots
                       target ritual pause map title help toast glyphs        P08
    audio/**           engine voices beat ambience recipes/**                 P15
  assets/
    chars/**           models, clips, tail data        P02
    enemies/**         models, clips, weapons          P02
    art/**             painted art (webp)              P03
    props/**           converted props and atlas       P03
    world/sunmap.webp  baked for Low                   P05 writes, P14 bakes again
  tools/
    serve.mjs capture.mjs check.mjs package.json       P01
    blender/**                                         P02
    art/** (prompts, slicing, tiling, keying), props/** (conversion)   P03
    imagegen.sh        exists, leave as it is
  tests/
    data.test.mjs contracts.test.mjs shell.test.mjs    P01
    sim/**                                             P04
    world/**                                           P05
    chars/**                                           P06, P11 (tail.test.mjs, heron.test.mjs)
    input/**                                           P08
    ritual/**, ai/**, story/**                         P10
    slice/**                                           P09
    replay/**                                          P16
```

`src/modules.js` loads the real file of a slot and falls back to the stub if the file does not exist, with one console line `stub: <slot>`. `node tools/check.mjs --release` fails if any stub is used.

**Registries.** Files that arrive in a later wave are listed from the start, so that no package has to edit another one's index: `world/layout/index.js` and `world/regions/index.js` (all seven regions), `chars/kinds.js` (all kinds), `vfx/recipes/index.js`, `vfx/index.js` (slot `ritual`), `sim/ai/index.js`, `sim/index.js` (systems, 5.4), `audio/recipes/index.js`. All of them load through `loadOptional(path)` of `src/modules.js`. It asks first with `fetch(path, { method: 'HEAD' })`: only a 404 there means "missing" and is skipped with one log line. Whatever `import()` throws after that, a syntax error or a missing file two imports further down, is thrown on with the file name. (A failed `import()` alone does not say which of the two it was.) In Node the same function checks the disk. `check.mjs` follows the import paths of all files and names every one that does not exist.

**Working stubs.** The stubs of `render` and `world` are small but real: the render stub has a scene, a camera, a sun, `makePaint` as a plain `MeshStandardMaterial` **with the `patch` hook of 4.4**, and `makeFx` with hardware depth; the world stub is flat ground with one box, one circle and one pool of water. The stub simulation replays recorded event scripts: for `scene=spell:<id>` the whole sequence of that spell with times, shape and range from `data/spells.js`, and its `preview` returns the shape of the same row. So P06, P07 and P08 can work in the same wave as P04 and P05, and P07 sees the real sizes.

## 3. Boot and frame

```js
// src/boot.js, shortened
const clock = createClock({ manual: url.freeze });   // core/clock.js, first: render and vfx receive it
const tier = pickTier(url);                          // core/tiers.js
const assets = createAssets({ base: './assets/', tier });
const bus = createBus();
const world = createWorldQuery(LAYOUTS);             // world/query.js, no Three.js
const sim = createSim({ seed, world, data, dev, save: readSave() });
const render = await createRender({ canvas, tier, world, assets, data, clock });
const avatars = await createAvatars({ render, assets, world, data, bus });
const vfx = await createVfx({ render, avatars, assets, world, data, bus, clock });
const queue = [];
const send = (command) => queue.push(command);
const input = createInput({ canvas, root, render, sim, data, send });
const hud = createHud({ root, render, input, assets, data, bus, sim, send });
const audio = createAudio({ data, bus });

// the one frame function; freeze=1 and run(n) call advanceFrame(1/60, false) n times, then render.draw()
function advanceFrame(dt, draw, ticks = 1, alpha = 1) {
  if (ticks === 0 && queue.length && sim.snapshot.paused) sim.step(queue.splice(0));
  for (let i = 0; i < ticks; i++) sim.step(i === 0 ? queue.splice(0) : NONE);
  for (const event of sim.drainEvents()) bus.emit(event);
  const s = sim.snapshot;
  render.update(s, alpha, dt);                       // camera, sky, world uniforms
  avatars.update(s, alpha, dt);
  vfx.update(s, alpha, dt, input.ui);
  audio.update(s, render.camera, dt);
  hud.update(s, input.ui, dt);
  if (draw) render.draw();
}

function frame(realDt) {
  input.poll(sim.snapshot);
  clock.pause(sim.snapshot.paused);                  // before advance, every frame
  const ticks = clock.advance(realDt);               // 0 to 5, scaled by clock.slow(); 0 while paused
  advanceFrame(clock.viewDt, true, ticks, clock.alpha);
}
```

- While the clock is paused `advance()` returns 0, `viewDt` is 0 and `alpha` keeps its last value, so the world stands still without a jump; the HUD gets real time from `input.ui.now`. There is one kind of pause, that of the simulation: opening a menu other than the title sends `pause {on: true}`, closing it restores what was before.
- `clock.slow(factor, realSeconds)` is the only way to slow the game down. Only `vfx/ritual` and `render/camera` may call it; that is why `render` and `vfx` receive the clock.
- Order matters: avatars before VFX (sockets), VFX before HUD (label positions).

## 4. Module exports

Exact names. Extra internal exports are allowed; other modules may use only these.

### 4.1 core

```js
// constants.js
TICK = 60; DT; WORLD = { half: 250, lakeY: 0 }; SUN_DIR; SHADOW_DIR;
fromMap(E, N) -> { x, z };  yawFromBearing(deg) -> rad;  forward(yaw, out)
// math.js
clamp lerp smoothstep wrapAngle angleDelta damp hash2 dist2
// rng.js
makeRng(seed) -> { next(), range(a, b), int(n), pick(array), state, fork(name) }
// shapes.js   pure, xz plane
Shape = { type: 'disc', x, z, r }
      | { type: 'capsule', ax, az, bx, bz, r }
      | { type: 'sector', x, z, yaw, half, r, r0? }          // half angle in radians
      | { type: 'ring', x, z, r, r0 }
      | { type: 'poly', pts: [x0, z0, x1, z1, ...] }
      | { type: 'multi', items: Shape[] }
contains(shape, x, z, pad = 0) -> bool;  distanceTo(shape, x, z) -> signed metres
area(shape);  bounds(shape, out);  grow(shape, metres) -> Shape;  centre(shape, out)
// clock.js
createClock({ manual }) -> { advance(realDt) -> ticks, alpha, viewDt, paused, slow(factor, s), pause(bool) }
// commands.js   creators and validation, section 6
cmd.move(...), cmd.cast(...), ...;  validateCommand(c) -> null | string
// events.js     names, field lists, bus, section 5.5
EVENT_FIELDS;  validateEvent(e) -> null | string
createBus() -> { on(type | '*', fn) -> off, emit(event) }
// tiers.js
TIERS = { high: {...}, medium: {...}, low: {...} };  pickTier(params) -> 'high' | 'medium' | 'low'
// save.js       storage is localStorage or anything with its getItem, setItem and removeItem
readSave(storage, data) -> object | null   // null for no save, and for a damaged or unknown one, which
                                           // is moved to tuning.save.badKey
```

### 4.2 assets.js

```js
createAssets({ base, tier }) -> {
  gltf(path) -> Promise<{ scene, nodes: Map, materials: Map }>,   // Draco, WebP, cached
  texture(path, { srgb = true, repeat = false, flipY = false }) -> Promise<Texture>,
  clips(path) -> Promise<ClipSet>,       // section 9.3
  json(path), bin(path) -> Promise<ArrayBuffer>,
  image(path) -> string,                 // URL for the HUD
  progress: { loaded, total }, onProgress(fn)
}
```
A missing file resolves to a grey placeholder (1 x 1 texture, 0.5 m box) and logs once. Nothing may reject because of missing art.

### 4.3 world (no Three.js in `height.js`, `query.js`, `layout/*`)

```js
createWorldQuery(layouts) -> World {
  heights: Float32Array(513 * 513), size: 513, cell: 0.9765625,
  groundY(x, z), normal(x, z, out), waterDepth(x, z),        // 0 on dry land
  regionAt(x, z) -> regionId, regionBlend(x, z, out) -> weights,
  walkable(x, z, kind) -> bool,                              // slope, water, border; ice: sim.canStand
  nearestShore(x, z, out) -> { x, z },                       // the course of a swimmer without input
  resolveCircle(x, z, r, y, out) -> pushes out of static and dynamic colliders,
  segmentHit(ax, ay, az, bx, by, bz, r, out) -> { t, colliderId } | null,   // solids and terrain
  rayGround(ox, oy, oz, dx, dy, dz, max, out) -> { x, y, z } | null,
  addDynamic(collider) -> id, removeDynamic(id),             // called by the simulation only
  landmarks: { [id]: { x, y, z, yaw } }
}
// layout/<region>.js exports
LAYOUT = { id, flatten: [{ x, z, r, y? }], colliders: Collider[], landmarks: {}, scatterMask?(x, z) }
Collider = { type: 'circle', x, z, r, h } | { type: 'box', x, z, hx, hz, yaw, h }
         | { type: 'segment', ax, az, bx, bz, r, h }         // h = top above the ground there
// regions/<region>.js exports (Three.js): built in code from the pieces of props.glb
buildRegion({ render, assets, world, data }) -> Promise<{ group, update(s, dt) }>
// regions/<region>.far.js exports: the landmark seen across the valley, under 400 triangles
buildFar({ render, assets, world, data }) -> Object3D
```

### 4.4 render

```js
createRender({ canvas, tier, world, assets, data, clock }) -> Render {
  renderer, scene, camera,               // THREE objects
  solid, water, fx,                      // THREE.Group: pass 1, pass 1 blended, pass 4
  PAINT,                                 // shared uniform object, TECH 4
  makePaint({ map, orm, normal, alphaTest, fur, wet, wind, snow, terrain, triplanar, vertexColor,
              rigid, twoSided, glow: { hex, channel }, patch }) -> Material,
                                         // the only list of flags; skinned, instanced and low tier are detected
                                         // patch = { key, uniforms, vertex, fragment, vertexPars?, fragmentPars? }:
                                         // code after the base colour and before the bands (chars/coat.js uses it);
                                         // the two Pars are its declarations
  makeFx({ vertex, fragment, uniforms, blend: 'add' | 'alpha', defines }) -> ShaderMaterial,
                                         // adds attuned_fog and attuned_depth, works on all tiers; its shaders may
                                         // call attunedFog(color, worldPos) and attunedDepth()
  cam: { mode, yaw, pitch, orbit(dx, dy), zoom(d), pan(dx, dz), shake(size, s), punch(fovDeg, s),
         setMode('auto' | 'ritual' | 'witness', args) },   // args, all optional, pin the camera:
                                         // { preset, yaw, pitch, distance, fov, x, y, z }
  sunmap() -> { size, data: Uint8Array },   // or a Promise of it; tools/capture.mjs --sunmap bakes from it
  sky: { darken(v), tint(hex, k), swirl({ x, z, turn, eye }), body(slot, params | null),
         window(params | null), threadBreak(anchorId),
         fogVolume(slot, { x, z, r, height, density, hex } | null) },   // slots 0 and 1, in attuned_fog
  light: { override({ color, dir, intensity, k }),
           point(slot, { x, y, z, hex, intensity, range } | null) },    // 0 lantern, 1 effect; never added or
                                         // removed, null = intensity 0. Without effect on tiers without the slot
  caster(mesh, { shadowOnly = false }),  // every shadow caster goes through this: adds layer 1, or sets it alone
  screen: { flash(kind, frames), lens({ x, y, z, r, k } | null), pauseLook(k) },
  bend: { stamp(x, z, r, dx, dz, kind) },   // grass texture, kind 'bend' | 'burn' | 'rime' | 'flat'
  groundFromScreen(px, py, out) -> { x, y, z } | null, rayFromScreen(px, py, out),
  project(x, y, z, out) -> { px, py, visible },
  quality: { tier, scale, density, set(tier) }, resize(), update(s, alpha, dt), draw(), stats(),
  hold(object),                          // keeps one hidden example of a material and variant for compile()
  compile() -> Promise, warm()           // TECH 14.4: after all modules have held their examples
}
```
`stats()` returns `{ calls: { world, characters, shadow, effects, total }, triangles, frameMs, cpuMs, gpuMs, overdraw, textures, programs, tier, scale }`. `gpuMs` is null without `EXT_disjoint_timer_query_webgl2`. Calls are counted by the group an object hangs in, so that the shares of `TECH.md` 3.2 can be read off.

The shadow camera sees **layer 1 only**. A mesh that casts without `caster()` has no shadow, and a shadow-only level does not appear in the picture.

### 4.5 chars, vfx, ui, input, audio

```js
createAvatars({ render, assets, world, data, bus }) -> { update(s, alpha, dt), get(actorId) -> Avatar | null, preload(kinds) }
createVfx({ render, avatars, assets, world, data, bus, clock }) -> { update(s, alpha, dt, ui), register(key, recipe), has(key), kernel, stats() }
createInput({ canvas, root, render, sim, data, send }) -> { poll(s), ui: UiState, bindButton(node, slot), dispose() }
createHud({ root, render, input, assets, data, bus, sim, send }) -> { update(s, ui, dt), setLayout('desktop' | 'phone') }
createAudio({ data, bus }) -> { start(), update(s, camera, dt), set({ master, world, music, hud }), stats() }

UiState = {
  layout: 'desktop' | 'phone', now, hidden,               // now = real seconds
  aim: { x, y, z, targetId },                             // aim of the controlled character
  aiming: { slot: Slot, preview: CastPreview } | null,    // shown on the ground by vfx/markers
  hoverId, orderCursor: { actorId, slot } | null,
  stroke: { points: Float32Array, count, form, ink } | null,   // the line being drawn
  menu: null | 'title' | 'pause' | 'map' | 'help' | 'settings', settings: {...}
}
```

## 5. Simulation

### 5.1 Interface

```js
createSim({ seed, world, data, dev = false, save = null }) -> Sim {
  step(commands),                 // one tick; while paused only applies commands
  snapshot,                       // read-only live object, the same reference for the whole session
  drainEvents() -> Event[],       // each event exactly once, in order
  preview(actorId, slot, aim) -> CastPreview,          // slot: Slot
  predictReaction(victimId, element, tags, sheath?) -> reactionId | null,   // sheath: default is the actor's Afterglow
  readStroke(points, count, ritualId) -> { form, footprint, ink, valid },   // caster, side and sigils come from the ritual
  canStand(x, z, actorId) -> bool,                     // ice, or world.walkable
  hash() -> string, toSave() -> object   // at least { v: tuning.save.version, waystone: id | null,
                                         //   broken: [anchor ids] }, which core/save.js checks
}
CastPreview = { ok, reason, spell, shape: Shape, origin: {x,y,z}, landing: {x,y,z} | null,
                path: Float32Array | null, targets: [{ id, effect: 'hit' | 'mend' | 'hold' }], range }
reason: null | 'mana' | 'cooldown' | 'range' | 'blocked' | 'busy' | 'silenced' | 'no-target' | 'warding' | 'locked'
```
The snapshot is reused and changed in place by `step`. Nobody may keep parts of it across frames or write to it; `dev` builds freeze it in tests.

### 5.2 Snapshot

```js
Snapshot = {
  tick, time, paused, seed,
  mode: 'roam' | 'fight' | 'ritual' | 'defeat' | 'ending',
  region, controlled: actorId,
  actors: ActorView[],            // party in fixed order wolf, minotaur, naga, heron, then enemies
  projectiles: ProjectileView[], zones: ZoneView[], beams: BeamView[],
  bulwarks: BulwarkView[], rituals: RitualView[], solids: SolidView[],
  anchors: [{ id, x, y, z, broken, brokenAt }], waystones: [{ id, x, y, z, lit }],
  threats: [{ id, kind: 'tell' | 'footprint' | 'projectile', shape, t0, until, actorId, heavy }],
  quest: { step, text, target: { x, z } | null }, discovered: Set<reactionId>, interact: { id, text } | null
}
ActorView = {
  id, kind, side: 'party' | 'ashen', name, phase,            // phase: Magister 1 to 3
  x, y, z, px, py, pz, yaw, pyaw, moveYaw, speed, airborne, water,   // p* = previous tick
  r, h, alive, down, hp, hpMax, mana, manaMax, poise, poiseMax,
  element, shift: { from, to, t0, readyAt, until } | null, afterglow: { element, until } | null,
  cadence: { steps, until }, coin: 'life' | 'death' | null,
  ward: { v, max, element, committing, lockUntil, leaking },
  act: Act | null, hold: HoldView | null, ritual: ritualId, stance: 'tactical' | 'strategic',
  statuses: [{ id, stacks, t0, until, owner }],              // oldest first
  cd: { [spellId]: { readyAt, dur } }, again: { spell, until, left } | null,
  orders: Order[], targetId, engaged, ai: bool, immuneUntil,
  hidden: bool, swimming: bool, ritualReadyAt                // in a Mirrorpool's mist; TECH 17; TECH 14.4
}
Act = { kind: 'cast' | 'basic' | 'mobility' | 'stagger' | 'fall' | 'rise' | 'interact',
        spell, serial, phase: 'tell' | 'run' | 'hold' | 'recover',
        t0, releaseAt, until, x, z, targetId, k }            // k 0..1 progress of 'hold' or 'run'
HoldView = { role: 'holder' | 'held', otherId, phase: 'strike' | 'wind' | 'hold' | 'release' | 'torn',
             t0, until, squeezes, lastSqueeze }
ProjectileView = { id, spell, cast, owner, side, x, y, z, px, py, pz, vx, vy, vz, r, element, sheath, returned, targetId }
ZoneView  = { id, kind, spell, cast, owner, side, shape, y, t0, until, element, body, electrified }   // body: water body id
BeamView  = { id, spell, cast, owner, ax, ay, az, bx, by, bz, targetId, ramp }
BulwarkView = { id, owner, x, y, z, yaw, r: 2.6, half: 0.873, h: 3.0, t0, perfectUntil, until, absorbed, side }
SolidView = { id, kind: 'obelisk' | 'ridge' | 'ice_jaw' | 'monolith', shape, h, owner, t0, until, colliderId }
RitualView = {
  id, owner, side, x, y, z, yaw, phase: 'planting' | 'inscribing' | 'drawing' | 'gathering' | 'striking' | 'dwelling' | 'leaving',
  t0, until, sigils: [{ type, element, side, t0, free }], cataclysm, dominant, undertone,
  ink: { used, max }, line: Float32Array | null, lineCount,      // the line drawn so far, for both sides
  form, footprint: Footprint | null, strikes: [{ at, done, shape }]
}
Footprint = { form, shape: Shape, points: Float32Array, area, centre: {x,z}, steps: [{ at, shape }], outward: 1 | -1 }
```

### 5.3 Update order

As in `TECH.md` 15. Commands of a tick are applied in array order. Two commands that exclude each other: the later one wins.

### 5.4 Hits, and how spell kinds are written

```js
Hit = { src, victim, spell, cast, cls: 'spell' | 'tick' | 'basic',      // TECH 15: only 'spell' triggers reactions
        element: elementId | null, sheath, tags: ['impact' | 'ritual' | 'squeeze'],
        damage, heal, cleanse, poise, prime: { id, stacks, dur, throughWard } | null,
        push: { x, z, up } | null, x, y, z, cause: reactionId | null, echo, strong, side }

// sim/kinds/<kind>.js
export const kind = 'projectile';
export function plan(ctx, actor, spell, aim) -> CastPreview       // pure, also used by preview and AI
export function begin(ctx, actor, spell, act) {}                  // at releaseAt
export function run(ctx, actor, spell, act, dt) {}                // optional, each tick of 'run' or 'hold'
export function end(ctx, actor, spell, act, why) {}               // 'done' | 'released' | 'broken' | 'dry'
// ctx: { state, world, data, rng, time, emit(event), hit(Hit), spawnProjectile, spawnZone, spawnSolid,
//        spawnBeam, query: { enemiesIn(shape, side), alliesIn, nearest } }

// a system: rituals, encounters, quest, save and barks are added to the tick this way
export const system = { name: 'ritual', after: 'zones', init(ctx, save), command(ctx, c) -> handled, update(ctx, dt), publish(ctx, snapshot) };
```

There is no field for ward loss: the factor 2 against an Ashen ward follows from `strippedBy` (8.1), and a party ward never has a factor.

### 5.5 Events

Every event has `type, tick, time`. `x, y, z` is where it happens. Fields marked ? may be missing.

| Type | Fields |
|---|---|
| `cast.start` | actor, spell, cast, element, sheath?, releaseAt, x, y, z, tx, tz, target?, side?, strong? |
| `cast.release` | the same |
| `cast.end` | actor, spell, cast, why |
| `cast.refused` | actor, slot (`Slot`, or `stance`, `shift`, `ward`), spell?, reason |
| `spell.arrive` | actor, spell, cast, part (`impact`, `land`, `bounce`, `end`, `echo`, `launch`), shape?, x, y, z, element, sheath?, side?, strong? |
| `spell.again` | actor, spell, until, left |
| `projectile.spawn`, `projectile.end` | id, spell, cast, owner, element, x, y, z, why (`hit`, `ground`, `solid`, `bulwark`, `range`)? |
| `projectile.returned` | id, by, x, y, z |
| `beam.start`, `beam.end` | id, spell, cast, owner |
| `zone.start`, `zone.change`, `zone.end` | id, kind, from?, spell, owner, shape, y, until |
| `zone.electrify` | body, zones: id[], strikeAt |
| `solid.start`, `solid.end` | id, kind, shape, h, why? |
| `hit` | src, victim, spell, cast, cls, element, sheath?, tags, damage, absorbed, x, y, z, dirX, dirZ, heavy, echo |
| `heal` | src, victim, spell, amount, x, y, z, strong? |
| `mana.gain` | actor, amount, why (`basic`, `regen-pool`, `cadence`, `pour`, `drain`, `squeeze`), from? |
| `status.add`, `status.stack`, `status.end` | victim, status, stacks, until, owner, why? |
| `reaction` | id, victim, src, cast, prime, trigger, x, y, z, power, first, targets: id[], echo |
| `reaction.jump` | id, from, to, index |
| `cadence.step`, `cadence.fade` | actor, steps |
| `shift.start`, `shift.ready`, `shift.front`, `shift.end` | actor, from, to, dur |
| `afterglow.used`, `afterglow.end` | actor, element, cast? |
| `coin.turn` | actor, side, cast? |
| `ward.commit`, `ward.stop`, `ward.full` | actor, v, max |
| `ward.hit` | actor, src, amount, v, element, stripped, x, y, z |
| `ward.break`, `ward.unlock` | actor, element, x, y, z |
| `bulwark.raise`, `bulwark.end` | id, owner, x, y, z, yaw, why? |
| `bulwark.absorb` | id, owner, amount, perfect, plate (0 to 6), x, y, z |
| `mobility.start`, `mobility.land` | actor, spell, cast, path: Float32Array, dur, x, y, z, linkFrom? |
| `hold.strike`, `hold.miss`, `hold.wind`, `hold.squeeze`, `hold.release`, `hold.torn` | holder, victim?, n?, damage?, why? |
| `mote` | from: {x,y,z}, to, kind (`wither`, `reap`, `firebird`, `mana`), amount |
| `tell.start`, `tell.end` | id, actor, spell, shape, until, heavy, why? |
| `stagger`, `knockdown` | victim, src |
| `down`, `rise`, `revive` | actor, by? |
| `death` | victim, src, spell, way (`plain`, `shatter`, `wither`), x, y, z |
| `ritual.plant`, `ritual.ready`, `ritual.leave` | id, actor, side, x, y, z, yaw |
| `ritual.sigil` | id, actor, index, sigil, element, side?, name, free? |
| `ritual.crack` | id, actor, index |
| `ritual.form` | id, form |
| `ritual.gather` | id, actor, cataclysm, dominant, undertone, counts, footprint, strikeAt |
| `ritual.breath` | id, strikeAt (0.12 s before) |
| `ritual.strike` | id, actor, cataclysm, index, shape, x, y, z, scale, victims: id[] |
| `ritual.done`, `ritual.broken` | id, actor, why? |
| `enemy.alert`, `enemy.phase` | actor, phase? |
| `anchor.break` | id, x, y, z |
| `encounter.start`, `encounter.clear` | id |
| `waystone` | id, x, y, z |
| `region.enter` | region, from |
| `quest.step` | step, text |
| `bark` | actor, line, to? |
| `callout` | actor, victim, reaction |
| `order.add`, `order.done`, `order.drop` | actor, index, order, why? |
| `pause`, `resume` | |
| `control` | actor, from, why (`select`, `down`) |
| `footstep` | actor, foot, x, y, z, element, ground (from `chars/director`, not the simulation) |

`footstep` and `clip` marks are the only events that do not come from the simulation; `chars/director.js` emits them on the bus with `local: true`.

## 6. Commands

`{ type, actor?, ... }`. Without `actor` the controlled character is meant. Created only with `cmd.*`.

| Type | Fields | Meaning |
|---|---|---|
| `move` | x, z | direction in world space, length 0 to 1; stays until changed |
| `aim` | x, y, z, target | sent when it changes, at most once per tick |
| `cast` | slot: Slot, x, z, yaw?, target? | cast at the point; `yaw` for Bulwark. Slot `'sig'`: Bulwark, Pour, Crossing; in the heron's circle: turn the coin |
| `castEnd` | slot: Slot, cancel? | button released; only spells with `input: 'hold'` need it (`TECH.md` 15 and 20) |
| `basic` | on | basic attack held or not |
| `callBulwark` | x, z, yaw | the minotaur raises it, whoever is controlled |
| `shift` | element | wolf only |
| `ward` | on | |
| `stance` | | tactical to strategic and back; refused with `cooldown` before `ritualReadyAt` |
| `inscribe` | sigil | `strike bind dwell echo` |
| `stroke` | phase (`start`, `add`, `end`, `cancel`), points: [x, z, ...] | ground points; `end` releases the ritual |
| `select` | actor | take control |
| `pause` | on? | toggles without `on` |
| `order` | actor, order: Order, replace? | queue an order (at most 3) |
| `orderClear` | actor, index? | |
| `interact` | | waystone. Anchors are broken by damage, once their encounter is cleared |
| `restart` | | at the last waystone |
| `dev` | op, args | only if the simulation was created with `dev: true`. ops: `spawn, remove, set, prime, teleport, shift, cooldowns, ritual, anchor, mode, ai, immortal`. `play` and `view` are handled by `dev/dev.js` and never reach the simulation |

```js
Order = { kind: 'move' | 'attack' | 'cast' | 'shift' | 'ward' | 'hold',   // hold = stand still
          slot?: Slot, spell?, x?, z?, yaw?, targetId?, element?, ride? }  // ride: Riptide carries her
```
A `cast` order names the `spell` as well as the slot, because the wolf's slots change with a queued shift.

Arguments of the dev operations that the dev scenes rely on:

| op | args |
|---|---|
| `set` | `actor, hp?, mana?, ward?, down?, yaw?, x?, z?, coin?, element?, afterglow?, cadence?, clear?`; `clear` removes every status |
| `immortal` | `actor?` (without it every Ashen), `on?`, `steady?`. A steady body cannot be interrupted: no status that blocks an action, no stagger, no push, no sigil knocked out |
| `ritual` | `actor?, cataclysm?, form?, sigils?, n?, at?, size?, from?, draw?, crack?, end?`. The line is shrunk to the ink. `size` draws it that many metres across instead and raises the ink to match |
| `view` | `preset?, yaw?, pitch?, distance?, fov?, x?, y?, z?, aiming?: { actor, slot, x, z }` |
| `play` | `actorId, clip, layer?` |

## 7. Avatars

One interface for skinned and rigid characters. The placeholder heron implements it completely; no caller may ask which kind it has.

```js
Avatar = {
  id, kind, root,                       // THREE.Group at the feet
  height, radius,
  sockets: { Cast_L, Cast_R, Cast_Chest, Head, Hips, Foot_L, Foot_R, ... },   // THREE.Object3D
  socket(name, out) -> { x, y, z },     // world position this frame; unknown name = chest
  bonePoints(out) -> count,             // up to 24 points on the body, for effects
  play(clip, { layer, dur, releaseAt, fade, hold, rate }), stop(layer),
  has(clip) -> bool,
  freeze(seconds),                      // hit stop of this body only
  update(view, alpha, dt), dispose()
}
```

- **Who may call what.** VFX, HUD and audio: `id, kind, height, radius, sockets, socket, bonePoints, has, freeze`. `play` and `stop`: `chars/director.js` and `dev/dev.js`. Coat, body treatments, visibility, dissolving, level of detail and tail are not in the interface: the avatar reads them each frame from its `ActorView` (`shift`, `afterglow`, `cadence`, `statuses`, `hold`, `alive`) and from the `death` event. Two writers would fight over the same uniform.
- The uniforms are named after the status ids of 8.2: `uChill uBurn uCharge uCracked uHollow uSoaked uWither uSlagged`, and `uGrey = max(wither / 8, 0.4 * hollow, stasis)`.
- One `Skeleton` per avatar; the meshes of all levels are bound to it (`TECH.md` 7.2).
- `chars/director.js` maps `ActorView.act`, `hold`, `ritual` and events to `play` calls with the table `data/clips.js`. VFX never plays clips.
- Sockets every party avatar has: `Cast_L, Cast_R, Cast_Chest, Head, Hips, Foot_L, Foot_R`. The naga has no feet: her `Foot_L` and `Foot_R` are two points on the ground 0.25 m left and right of her hips. Wolf and minotaur also `Eye_L, Eye_R`. Naga: `Tail_1` to `Tail_26`, `Censer`, `Tail_Tip`. Heron: `Beak_Tip, Lantern, Coin, Wing_L, Wing_R`. Ashen: `Weapon, Shield, Focus, Head`.
- `src/chars/kinds.js`: `KINDS = { wolf: skinnedWolf, minotaur: skinnedMinotaur, naga: skinnedNaga, heron: heronPlaceholder, reaver: skinnedAshen, ... }`. Swapping the heron means changing that one entry. `chars/index.js` makes no avatar for the kind `anchor`: anchors are in `actors` only for hits and targeting, P14 draws the spike, P12 its breaking.
- `src/chars/tail.js` exports pure functions for tests: `fitCoil({ r, yTop, lift }, tail) -> { loops, stretch, anchor, mode: 'coil' | 'grapple' }` and `solveTail(curve, tail, out)`.

## 8. Data files

Each file exports one frozen object or array, no functions, no imports except other data. `src/data/index.js` exports them as `data = { elements, statuses, reactions, surfaces, spells, sigils, cataclysms, actors, clips, world, tuning, palette, encounters, lines }`. `tests/data.test.mjs` checks every reference between files.

### 8.1 elements.js

`{ id, name, key, signal, pale, dark, palette: { core, body, deep, shadow, accent }, prime, strippedBy, note, glyph }`. Colours from `VISUAL.md` 4. `prime`: `chill burn charge cracked hollow wither soaked`. `strippedBy` [D], for Ashen wards only: frost by `fire`, fire by `void`, storm by `stone`, stone by `frost`, void by `storm`; tide and lifedeath `null`. Every attunement is the answer to exactly one ward.

### 8.2 statuses.js

`{ id, name, prime: elementId | null, side: 'foe' | 'ally', dur, maxStacks, slow, tick: { every, damage, heal }, armour, throughWard, manaRegen?, blocks: ['move','mobility','cast','basic','ward','aim','stance'], pip, colour }`. A status that blocks `cast` also breaks a ritual.

| Id | Dur | Notes |
|---|---|---|
| `chill` | 5 | 3 stacks turn into `frozen`; slow 0.15, 0.30 |
| `frozen` | 1.6 | blocks all; counts as a Frost prime |
| `burn` | 5 | 4 damage per s |
| `charge` | 5 | stutter 0.08 s every 0.6 s |
| `cracked` | 6 | damage taken x 1.10, poise damage x 1.5 |
| `hollow` | 5 | -6 mana per s, ward -4 per s; `throughWard` |
| `soaked` | 6 | no effect by itself; `throughWard` |
| `wither` | 6 | up to 8 stacks, 1.2 damage per s and stack, healing -8 % and poise -5 % per stack |
| `mend` | 5 | 4 health per s |
| `flow` | 5 | mana regeneration x 2 (in a Mirrorpool x 3) |
| `slagged` | 4 | slow 0.40, damage taken x 1.25; not a prime, but Frost quenches it |
| `magnetised` | 4 | |
| `stasis` | 1.5 | blocks all, stores hits |
| `mired` | while inside + 0.3 | slow 0.6, root for the first 0.6 s |
| `silenced` | 2 | blocks cast, ward and stance |
| `blinded` | 2 | blocks aim; loses its target |
| `rooted`, `knockdown`, `bound` | by source | `rooted` blocks move and mobility spells, `knockdown` and `bound` block all |
| `holding` | while Constrict lasts | on Ysra: blocks move, cast and stance; bite, ward and slot 3 (let go) stay. Holder and held ignore push, pull, lift and knockdown |
| `exposed` | by source | damage taken x 1.25 (a missed Constrict 0.5 s) |
| `taunted` | 4 | must target Borran |
| `hasted` | while on ice + 0.3 | allies on a Glissade ribbon, speed x 1.35 |

### 8.3 reactions.js

`{ id, name, pair: [a, b], ordered, priority, keep, leaves, wolfPair, mult, effects: [{ op, ...args }], vfx: 'react:<id>', sound: 'react:<id>', alt? }`, where `a` and `b` are element ids or `impact` and `alt` is a second trigger pair. Effect ops (code in `sim/reactions.js`, shared with the cataclysms of 8.6): `burst area prime unprime zone pull push stun blind drainWard drainMana silence store healParty spread forkChain bypassWard root lift knockdown solid surface heal commitWard revive transferLife`.

| Id | Pair | Mult | Effects (starting numbers [D]) |
|---|---|---|---|
| `shatter` | frost + impact, frost + stone | 3.0 frozen, 1.5 chilled, 1.5 Cracked hit by Frost | shards within 4 m: 8 damage, 1 chill; ends chill, frozen and cracked |
| `thaw` | frost + fire | 1.2 | steam disc 3 m, 4 s, blinds 2 s; leaves `soaked` |
| `superconduct` | frost + storm | 1.25 | passes through the ward; an Ashen ward also loses the same amount |
| `stasis` | frost + void | 1.0 | status `stasis` 1.5 s; stored hits land at 1.3 |
| `flashover` | fire + storm | 1.0 | every target of the same lightning: `burn`, burst 12 in 2 m |
| `slag` | fire + stone | 1.2 | `slagged` 4 s |
| `backdraft` | fire + void | 1.0 | all remaining burn at once; pull 3 m within 5 m |
| `magnetise` | storm + stone | 1.0 | `magnetised` 4 s; others within 6 m yanked against it, 10 damage |
| `blackout` | storm + void | 1.0 | its ward's charge hits its owner; `silenced` 2 s |
| `deadfall` | stone + void | 1.0 | lift 0.6 s, then 35 damage; ring 4 m, knockdown 0.8 s |
| `fork` | tide + storm | 1.5 | forks to all within 6 m at 0.7; every soaked enemy forks again once |
| `flash_freeze` | tide + frost | 1.0 | `frozen` |
| `mire` | tide + stone | 1.0 | zone `mire` 2.5 m, 4 s |
| `undertow` | tide + void | 1.0 | all soaked within 8 m pulled together, 8 damage |
| `scald` | tide + fire | 1.0 | 10 damage in 3 m, `blinded` 1.5 s; victim dry |
| `floodplain` | tide + lifedeath | 1.0 | same water body, or 5 m: 2 `wither` on enemies, `mend` on allies, reeds 3 s |
| `pyre` | lifedeath + fire | 1.0 | 6 damage per stack at once; if it dies, a firebird heals each party member 12 |
| `galvanise` | lifedeath + storm | 1.0 | every target of the arc gets the stacks |
| `winterkill` | lifedeath + frost | 1.0 | `keep`, `leaves: 'own'`; not a candidate on a victim that has both already; stacks do not run out while chilled or frozen; a Shatter sprays them within 4 m |
| `open_wound` | lifedeath + impact, lifedeath + stone | 1.0 | `keep`; stacks x 2, at most 8; once per 3 s and victim |
| `reap` | lifedeath + void | 1.0 | stacks removed, party healed 3 per stack |
| `quench` (extra row, not one of the 21) | `slagged` + frost | 1.2 | `frozen` |

`priority`: Shatter 90, Open Wound 80, all others 50; it only decides between primes of the same age. The order of the matcher is in `TECH.md` 16: Quench, then Shatter on ice, then the newest prime, then the sheath.

### 8.4 surfaces.js

Kinds: `{ id, element, water: bool, dur, walk: { slow, slip, haste }, edge }`: `ice_ribbon` (5 s), `ice_sheet` (8 s), `puddle` (6), `water_sheet` (6), `mirrorpool` (6), `lake`, `tide_lake` (60), `burning` (3; 6 damage per s and `burn`), `reedbed` (6), `mire` (4), `steam` (4), `rime` (4), `slag` (3), `dim` (6; silences Ashen inside), `dwell` (by ritual).
Every kind with `water: true` puts `soaked` on Ashen standing in it, every 0.5 s (`TECH.md` 16). `burning` does nothing where a water surface lies. All damage and primes of surfaces are hits of class `tick`.
Rules: `{ on, element | tag, to, effect }`:

| On | Hit by | Result |
|---|---|---|
| `ice_ribbon`, `ice_sheet` | fire | `puddle` of the same shape (over the lake: nothing), small steam |
| any water | storm | `electrify`: 0.3 s warning, then 14 storm damage to every enemy in the body; class `tick`, no prime |
| any water | frost | `ice_sheet` over the hit area, walkable |
| `mirrorpool` | storm, frost, fire | charged 2 s; ice dust that chills; scalding steam and the pool ends |
| `reedbed` | fire | `burning` of the same shape, 3 s |
| Obelisk | storm, fire | bursts: 20 stone damage with impact in 3 m |
| `burning` | tide | ends in steam |

### 8.5 spells.js

```js
{ id: 'ice_lance', name: 'Ice Lance', owner: 'wolf', element: 'frost', slot: 1, kind: 'projectile',
  input: 'press' | 'hold' | 'aimRelease', echo: 'full' | 'landing' | 'none', tags: [], cast: 0.12, cd: 1.5, mana: 10, manaPerS: 0, range: 30,
  damage: 18, heal: 0, poise: 10, prime: { id: 'chill', stacks: 1 },
  args: { speed: 55, r: 0.2, pierce: 3 }, preview: { type: 'lane', w: 0.4 }, icon: 'frost-0', rootsCaster: false }
```

- `rootsCaster` is true for `constrict` alone.
- `input: 'hold'`: `riptide`, `stillpoint`, `eclipse`, `pour`. `'aimRelease'`: `bulwark`. All others `'press'`.
- `echo` (Mirrorpool): `'landing'` for the wolf's five mobility spells and `horn_charge`; `'none'` for the four hold spells, `constrict`, `obelisk`, `kiln_roar`, `mirrorpool` and the signatures; all others `'full'`.

All 32 spells, 3 signatures and the basic attacks. Starting values [D]:

| Id | Kind | Cast | Cd | Mana | Range | Damage | Poise | Prime | Args |
|---|---|---|---|---|---|---|---|---|---|
| `ice_lance` | projectile | .12 | 1.5 | 10 | 30 | 18 | 10 | chill 1 | speed 55, pierce 3 |
| `rime_fan` | cone | .18 | 6 | 20 | 8 | 12 | 10 | chill 2 | 80° |
| `hail_crown` | orbit | .20 | 10 | 22 | 9 | 8 each | 4 | chill 1 | 6 shards, 8 s, speed 45 |
| `glissade` | dash.slide | .12 | 4 | 14 | 10 | 8 | 10 | chill 1 | 0.35 s, zone `ice_ribbon` 1.2 m |
| `cinder_trio` | projectile | .12 | 2 | 12 | 22 | 8 each | 4 | burn | 3 bolts at -25, 0, 25°, homing, speed 26 |
| `flame_lash` | cone | .15 | 5 | 16 | 6 | 22 | 15 | burn | 140°, sweep 0.18 s |
| `comet` | meteor | .35 | 9 | 30 | 24 | 40 | 35 | burn | r 3.5, falls 0.6 s, zone `burning` 2 m |
| `phoenix_rush` | dash.flight | .12 | 5 | 18 | 11 | 14 | 10 | burn | 0.4 s, zone `burning` 1.5 m wide |
| `arc` | chain | .12 | 2.5 | 14 | 18 | 16 | 8 | charge | 5 targets, jump 6, falloff .85 |
| `thunderclap` (impact) | ring | .20 | 7 | 20 | 6 | 16 | 45 | charge | push 4 |
| `ball_lightning` | orb | .25 | 10 | 26 | 18 | 6 per zap, 14 at the end | 4 | charge | speed 3.5, zap r 4 every .4, end r 3 |
| `boltstep` | dash.strike | .12 | 6 | 16, again 6 | 14 | 18 | 20 | charge | r 2.5, again up to 3 in all within .6 s |
| `boulder` (impact) | lob | .30 | 4 | 16 | 18 | 30 | 60 | cracked | r 2.5, speed 20 |
| `spine_ridge` (impact) | line | .25 | 6 | 18 | 12 | 24 | 40 | cracked | w 1.2, 9 steps of .04 s, toss 1 m |
| `obelisk` (second cast: impact) | obelisk | .30 | 8 | 20 | 16 | 34 launched | 70 | cracked | 10 s, 14 m at 24 m/s |
| `quakestep` (impact) | dash.leap | .15 | 6 | 18 | 9 | 26 | 60 | cracked | .75 s, r 3 |
| `null_dart` | projectile | .12 | 1.5 | 8 | 30 | 10 | 6 | hollow | speed 40; also takes 14 mana, or 20 points of an Ashen ward |
| `gravity_well` | field | .25 | 9 | 24 | 18 | 4 per .5 s | 6 | hollow | r 4, 3 s, pull 5 m/s |
| `eclipse` | beam | .20 | 8 | 8 + 12/s | 16 | 10 to 34 per s | 4 | hollow | up to 3 s, tick .1 s |
| `riftwalk` | dash.blink | .12 | 5 | 16 | 9 | 14 | 20 | hollow | both ends r 2 and 2.5; back within 3 s |
| `magma_maul` (impact) | cone | .30 | 3 | 12 | 3.2 | 32 | 50 | burn | 160° |
| `kiln_roar` | taunt | .25 | 12 | 22 | 9 | 6 per s | 10 | burn | taunt 4 s, aura r 2 for 6 s |
| `slag_barrage` | lobs | .30 | 7 | 22 | 16 | 10 each | 15 | burn | 5 rocks into r 2, each r 1.5, zone `slag` |
| `horn_charge` (impact) | dash.charge | .25 | 6 | 16 | 12 | 28 | 70 | burn | .6 s, carries, toss 3 m |
| `bulwark` (signature) | bulwark | .08 | 2.2 | .25 per point | 14 | | | | 1.2 s, perfect .18, `aimRelease` |
| `tidehook` | projectile | .20 | 5 | 12 | 14 | 8 | 15 | soaked | speed 40, drag 6 m in .35 s |
| `riptide` | dash.ride or wave | .25 | 8 | 20 | 12 | 10 | 25 | soaked | w 4, 1.0 s, zone `water_sheet`, `hold` = rides |
| `constrict` (impact) | constrict | .12 | 9 after | 10 + 6/s | 5 | 5, 6, 7 ... | 10 | soaked first | every .5 s, max 4 s; brute 2.5, magister 1.5 |
| `mirrorpool` | pool | .30 | 12 | 24 | 10 | | | flow | r 2, 6 s, echo at .5; `allyStatus` flow, `manaRegen` x 3 for allies in it |
| `pour` (signature) | tether | .15 | 0 | 40/s | 16 | | | | `hold` |
| `pinions` | fan | .20 | 2.5 | 12 | 12 | 4 per feather | 4 | wither 2, mend | 9 feathers, 50°, 3 per target at most, speed 30 |
| `reedbed` | field | .30 | 9 | 22 | 14 | 3 per s, heals 5 per s | 0 | wither 1 per s, mend | r 2.5, 6 s, slow .35 |
| `stillpoint` | strike | 0 to 1.5 | 8 | 18 | 12 | 15 to 70 | 30 | wither 1 | scales with missing health and with the wait; heals 12 to 62 |
| `moult` | heal | .25 | 10 | 26 | 14 | 12 + afflictions | 5 | wither 1 | heals 35, cleanses; enemy within 10 m of the ally |
| `crossing` (signature) | dash.glide | .10 | 5 | 14 | 9 | 6 | 0 | wither 2, mend | .6 s, w 3.6; revives at 30 % once per 40 s |
| `basic_<kind>` | basic | .10 | .35 | 0 | wolf 16, minotaur 3, naga 2.5, heron 8 | 6 | 5 | none | class `basic`: no reaction, no prime; +3 mana per hit; does not turn the coin [D] |

### 8.6 sigils.js, cataclysms.js

`sigils`: `{ id, key, name, glyph }`. `cataclysms`: `{ id, name, pair: [a, b] | [a], caster: 'any' | 'naga' | 'heron', harms: bool, primes: [{ id, stacks }], effects: [{ op, ...args }], modules: ['SkyDarken', ...], timeline: [{ at, module, args }], ground: seconds, sky: seconds, vfx: 'cata:<id>' }`.

Ids: `long_winter steamburst whiteout glaciers_teeth dead_star sunfall firestorm caldera black_sun heavens_verdict lodestone null_tempest mountains_wake gravemaw event_horizon spring_tide last_autumn second_spring the_turning confluence`. Forms: `pillar rift wave field chain vortex`. `timeline` args are filled by P13 in `src/vfx/ritual/cataclysms/<id>.js`; the data file holds only what the rules and the HUD need plus the module list.

**What each one does** beyond the damage, Bind, Dwell and Echo of `TECH.md` 14.1. "Primes" are left on the survivors after the strike has reacted. Distances are for five sigils and shrink with the size factor. Numbers are starting values [D].

| Id | Primes | `effects` | Stays |
|---|---|---|---|
| `long_winter` | chill 1 | `prime frozen 1.6 s` | any water in the footprint becomes `ice_sheet`, 30 s |
| `steamburst` | soaked | `blind 3 s`; `push 3 m` outwards | zone `steam` over the footprint + 4 m, 12 s; four `puddle` of 3 m, 12 s |
| `whiteout` | chill 2, charge | `blind 3 s`; `push 6 m` along the stroke's outward side | zone `rime`, 12 s |
| `glaciers_teeth` | chill 2, cracked | `root 1.5 s` | solid `ice_jaw` along the footprint, 30 s |
| `dead_star` | chill 1, hollow | `store 1.5 s`, stored hits x 1.3; then `prime frozen 1.6 s` | zone `rime`, 25 s |
| `sunfall` | burn | `area` 15 damage and `burn` within 6 m around the footprint | zone `burning`, 10 s (Borran: `slag`, 10 s) |
| `firestorm` | burn, charge | `pull 4 m` to the centre; three more bolts of 15 on random victims, 0.5 s apart | zone `burning` in three lanes of 1.5 m, 8 s |
| `caldera` | burn | `prime slagged 4 s`; `knockdown 0.8 s` | zone `slag`, 20 s |
| `black_sun` | hollow, burn | all remaining burn on a victim at once; `pull 4 m` to the centre | every `burning` zone in the footprint ends and adds 10 damage |
| `heavens_verdict` | charge | `stun 0.8 s` | |
| `lodestone` | charge, cracked | `pull` to the monolith from up to 10 m outside the footprint; `prime magnetised 6 s`; `root 1.5 s` | solid `monolith`, 20 s |
| `null_tempest` | charge, hollow | `drainWard all`, and the ward's charge hits its owner; `silence 3 s` | zone `dim`, 6 s |
| `mountains_wake` | cracked | `push 4 m` outwards; `knockdown 1.2 s` | solid `ridge` along the footprint, 45 s |
| `gravemaw` | cracked, hollow | `lift 0.8 s`; `pull 4 m` to the centre; `knockdown 1.2 s` | |
| `event_horizon` | hollow | `pull 8 m` to the centre; `drainMana 40`; `drainWard all` | |
| `spring_tide` | soaked | `lift 0.8 s`; `push 6 m` away from the caster | zone `tide_lake` in the footprint, 60 s |
| `last_autumn` | wither 2, + 1 per Bind | `healParty 3` for each enemy that dies in it | |
| `second_spring` | none, `harms: false` | `revive` at 30 % health; `heal` 25 + 15 per Strike, times the area factor; `commitWard` to full, free of mana; `prime mend` | with Dwell the healing meadow |
| `the_turning` | wither 1 | `transferLife 0.5`: half of the damage dealt, shared equally by the standing party members, wherever they are | |
| `confluence` | hollow | five hits of a fifth of the damage, 0.18 s apart: stone, frost, fire, storm, void. Each leaves its prime and reacts by itself with what the ones before it left, without the lock; `knockdown 1.2 s` after the last | |

With the two elements the other way round the row is the same; the dominant one decides the kind of Bind and the element of the strike.

### 8.7 actors.js

`{ id, name, side, r, h, hp, mana, manaPerS, ward, commit, run, walk, turn, poise, elements, spells, basic, coil: { r, yTop, lift, maxHold }, ai: {...weights}, model }`

| | hp | mana, per s | ward, commit | run | poise | r, h | coil r, yTop |
|---|---|---|---|---|---|---|---|
| wolf | 100 | 140, 8 | 40, 70 | 5.6 | 60 | .45, 2.3 | |
| minotaur | 170 | 110, 6 | 60, 60 | 5.2 | 120 | .65, 2.6 | |
| naga | 95 | 190, 12 | 35, 80 | 5.4 | 55 | .55, 2.2 | |
| heron | 75 | 150, 9 | 30, 70 | 5.4 | 40 | .35, 2.5 | |
| reaver | 90 | 0 | 0 | 4.4 | 40 | .40, 1.8 | .25, 1.42 |
| bowman | 60 | 0 | 0 | 4.0 | 25 | .35, 1.75 | .20, 1.38 |
| brute | 260 | 0 | 0 | 3.0 | 120 | .75, 2.5 | .52, 1.85 |
| hexer | 80 | 120, 8 | 40, 40 | 3.8 | 35 | .35, 1.8 | .20, 1.38 |
| ritualist | 100 | 160, 8 | 50, 40 | 3.2 | 50 | .40, 1.9 | .20, 1.38 |
| magister | 900 | 400, 20 | 100, 60 | 4.6 | 160 | .45, 2.3 | .27, 1.70 |
| anchor | 200 | | | | | .8, 9 | |

Enemy attacks are spells with `tell` (s), `cast` = tell, and a `shape`: `reaver_lunge` (.45, wedge 3 m, 16 damage), `bowman_shot` (.8, line, 35 m/s, 14), `brute_overhead` (.9, disc 3 m, 38, heavy: it empties a full ward by its size, not by a factor), `brute_sweep` (.7, arc 4 m, 26, heavy), `hexer_bolt` (.6, line, 14, prime of its element), `hexer_hex` (.9, disc 1.5 m, 8, prime x 2, slow), `hexer_dash`, `sorn_*` (the wolf's spells with `side: 'ashen'` at 0.7 damage and tells of at least .5 s).

### 8.8 clips.js, world.js, tuning.js, palette.js, encounters.js, lines.js

- `clips.js`: `{ required: { [kind]: [{ name, dur, loop, layer }] }, spell: { [spellId]: { clip, layer } }, shift: { [element]: clip }, act: {...} }`. Its content is the table below; P02 and P01 both work from the table, so neither waits for the other. `layer`: `base full upper add`.
- `world.js`: regions with palette, fog, sky stops, wind, bounds and base height controls; anchors, waystones, landmarks and paths in (x, z).
- `tuning.js`: every other rule number, grouped: `ward bulwark shift afterglow cadence reaction ritual stroke coin hold camera assist ai pause`. Stroke thresholds as in `TECH.md` 14.2.
- `palette.js`: `VISUAL.md` 2.10 and 4.
- `encounters.js`: `{ id, region, x, z, r, kind: 'camp' | 'patrol' | 'anchor' | 'boss', waves: [[{ kind, x, z, element? }]], anchor?, path? }`. The slice camp at Wether Gate is `slice_gate`: two Reavers, one Bowman, one Frost Hexer.
- `lines.js`: `{ id, when: { event, region?, actor? }, once, chance, lines: [{ actor, text }] }`.

**Clips.** The names here replace the other names in `VISUAL.md` 10b and `asset-scout.md` (`die` = `fall`, `getup` = `rise`, `glide` = `walk`, `glide_fast` = `run`, `stalk` = `walk`, `lope` and `glide_hop` = `run`, `plant` = `ritual_plant`). L = loop. `walk`, `run` and `swim` are locked to the speed; their length is that of the source and is not checked. Sources: `TECH.md` 8.3.

| For | Clip and length in s | Layer |
|---|---|---|
| everyone, Ashen included (`ashen.clips.*`) | `idle` 4.0 L, `walk` L, `run` L | base |
| | `hit` 0.25 | add |
| | `stagger` 0.8, `knockdown` 0.8, `fall` 1.0, `down` 2.0 L, `rise` 1.2 | full |
| the party | `swim` L | base |
| | `basic_1` 0.35, `basic_2` 0.35, `ward_hold` 1.0 L | upper |
| | `revived` 0.8, `ritual_plant` 1.2, `ritual_idle` 2.0 L, `ritual_inscribe` 0.45, `ritual_gather` 2.0 L, `ritual_strike` 0.6, `ritual_leave` 0.6 | full |
| wolf | `shift_frost`, `shift_fire`, `shift_storm`, `shift_stone`, `shift_void`, 0.7 each | add |
| | `throw_overarm` 0.7, `flick` 0.4, `sweep_low` 0.5, `whip` 0.5, `clap_overhead` 0.6, `push_both` 0.6, `circle_overhead` 0.6, `stomp_rake` 0.7, `lift_palm` 0.7, `shove` 0.4, `fist_pull` 0.6, `beam_hold` 1.0 L | upper |
| | `mob_glissade` 0.67, `mob_phoenix` 0.67, `mob_bolt_out` 0.12, `mob_bolt_land` 0.25, `mob_quake` 1.2, `mob_rift_fold` 0.12, `mob_rift_unfold` 0.15 | full |
| minotaur | `maul_cleave` 0.7, `kiln_roar` 0.9, `slag_heave` 0.8, `bulwark_raise` 0.08, `bulwark_hold` 1.2 L | upper |
| | `horn_charge_start` 0.25, `horn_charge_loop` 0.6 L, `horn_charge_toss` 0.4 | full |
| naga (tail by code) | `rear_up` 0.5, `tidehook` 0.55, `riptide` 0.6, `mirrorpool` 0.7, `pour` 1.0 L | upper |
| | `riptide_ride` 1.0 L, `constrict_strike` 0.25, `constrict_miss` 0.5, `constrict_wind` 0.4, `constrict_hold` 1.0 L, `constrict_release` 0.4, `constrict_torn` 0.5 | full |
| | `constrict_squeeze` 0.5, `constrict_bite` 0.4 | add |
| heron (functions on joints, P11) | `still` 5.0 L, `look` 0.6, `one_leg` 0.8 | base |
| | `strike` 0.5, `pinions` 0.6, `reedbed` 0.7, `stillpoint_hold` 1.0 L, `stillpoint_strike` 0.3, `moult` 0.7, `revive` 0.8 | upper |
| | `crossing` 0.8 | full |
| every Ashen | `bound` 1.0 L, `float` 1.5 L, `slip` 0.6 | full |
| Reaver | `guard_circle` 1.0 L, `block` 0.5 | upper |
| | `lunge` 1.15, release at 0.45 | full |
| Bowman | `draw` 0.8, `loose` 0.3 | upper |
| | `backstep` 0.5 | full |
| Brute | `overhead` 1.4, release at 0.9; `sweep` 1.1, release at 0.7; `bound_struggle` 1.0 L; `tear_free` 0.5 | full |
| Hexer | `bolt` 0.9, release at 0.6; `hex` 1.2, release at 0.9; `ward_hold` 1.0 L; `fizzle` 0.5 | upper |
| | `dash` 0.4 | full |
| Ritualist | `ritual_plant` 2.0, `ritual_inscribe` 0.9, `ritual_draw` 1.0 L, `ritual_strike` 0.6, `backlash` 1.0 | full |
| Magister | the Hexer's and Ritualist's; five `shift_*` 0.7 | upper, add as above |
| | `phase_change` 2.0 | full |

Spells to clips: `throw_overarm` Boulder, Comet; `flick` Ice Lance, Cinder Trio, Null Dart, Arc; `sweep_low` Rime Fan; `whip` Flame Lash; `clap_overhead` Thunderclap; `push_both` Ball Lightning; `circle_overhead` Hail Crown; `stomp_rake` Spine Ridge; `lift_palm`, then `shove`, Obelisk; `fist_pull` Gravity Well; `beam_hold` Eclipse. The companions' clips carry the name of the spell, with `slag_heave` for Slag Barrage and `maul_cleave` for Magma Maul.

### 8.9 The scene `bench`

One fixed scene for all budgets, in `src/dev/scenes.js` (P01). Capture at 1920 x 1080 on High, 844 x 390 with DPR 3 on Low.

- Place: Lingmoor, the wolf 14 m south of Wether Gate, looking north. Camera tactical, distance 9 m, pitch 22°, not moving. Party of four in formation, all wards full.
- Enemies in a half ring of 8 to 26 m in front, `immortal`, AI off, each repeating its attack every 3 s: High 5 Reavers, 3 Bowmen, 2 Brutes, 3 Hexers, 1 Ritualist (14); Medium 5, 3, 1, 2, 1 (12); Low 4, 2, 1, 2, 1 (10).
- Loop of 20 s, mana and cooldowns off: 0.0 Comet; 1.5 shift to Storm; 2.0 Arc; 3.0 Ball Lightning; 4.0 shift to Frost; 4.5 Glissade; 5.0 Rime Fan; 6.0 Slag Barrage; 7.0 Bulwark; 8.0 Riptide; 9.0 Mirrorpool; 10.0 Reedbed; 11.0 Pinions; 12.0 dev `ritual` Sunfall, a Field 20 m across (`size: 20`: some 63 m of line, more than the ink of five sigils), five sigils, strike at 14.5.
- The party is `immortal` and `steady`, and starts every loop in place, whole and without statuses, so that each loop casts everything and the ritual strikes on every tier.
- What does not exist yet is skipped, so the scene runs in every wave. Reported: the worst second of the loop and the average, per share of `TECH.md` 3.2.

## 9. Assets

### 9.1 Files

| Path | Content |
|---|---|
| `assets/chars/{wolf,minotaur,naga}.L0.glb`, `.L1.glb`, `.L2.glb` | Draco, WebP. L2 has no images |
| `assets/chars/{wolf,minotaur,naga}.clips.json`, `.clips.bin` | motion |
| `assets/chars/wolf_coat.webp`, `naga.tail.json` | coat mask; tail lengths, radii, belly angles |
| `assets/enemies/<kind>.E0.glb`, `.E1.glb`, `.E2.glb`, `<kind>.clips.json`, `.bin` | Ashen; common reactions live in `ashen.clips.*` |
| `assets/enemies/weapons.glb` | nodes `Axe, Shield, Bow, Maul, HexStaff, CarvingStaff, SornStaff, Quiver, Arrow` |
| `assets/art/*.webp` | names of `VISUAL.md` 14 with `.webp`; icon cells `icons/<sheet>-<n>.webp` at 128 px, n from 0, row by row |
| `assets/world/sunmap.webp` | 1024, 8 bit, for Low; written by `tools/capture.mjs --sunmap`, carries a hash of the layouts |
| `assets/props/props.glb`, `props_atlas.webp` | nodes named by piece, e.g. `wall_broken_a`, `pillar_a`, `rock_a`, `rock_b`, `rock_c`, `banner`, `tent`, `brazier`, `dead_tree`, `anchor_spike`, `waystone`. Landmarks have no file: the regions build them in code from these pieces. `tent` (6 m, 200 triangles), `waystone` and `anchor_spike` (9 m, cage and three chains) are made in Blender by P03, since no source has them; `brazier` is Tevy's bronze tripod |

### 9.2 Nodes, materials, bones

- Meshes of L0: `<kind>_body`, `<kind>_hair`, `<kind>_outfit`, `<kind>_tail`; materials the same names. L1 and L2: one mesh `<kind>_all`. Ashen: `<kind>_body`, `<kind>_gear`; in E2 the weapon is part of `<kind>_gear`.
- All levels of a character have the same bones in the same order with the same inverse bind matrices.
- Custom attributes arrive in lower case: `_chest`, `_manet`, `_maneh` (`TECH.md` 7.4).
- Magister also `Orb_<element>`.
- Party bones keep the names of their rigs: `Root, Hips, Spine, Chest, UpperChest, Neck, Head, Shoulder_L, UpperArm_L, LowerArm_L, Hand_L, UpperLeg_L, LowerLeg_L, Foot_L, Toes_L`, and the chains `ManeBack1-3`, `ManeSide_L_1-2`, `Skirt_0_1` to `Skirt_7_3`, `Crest_*`, `Tail_1` to `Tail_26`. Ashen keep UAL names.
- Every `clips.json` has `roles`, which maps `hips spine chest upperChest neck head upperArmL lowerArmL handL ...` to the bone names of that rig. Code uses roles, never names.
- Origin at the feet, facing +Z, metres, no scale on the armature.

### 9.3 Clip set

```js
clips.json = {
  kind, rate, bones: ['Hips', ...], roles: {...},
  clips: { [name]: { dur, loop, layer, speed?, frames, offset, tracks: [boneIndex, ...], hips: bool,
                     events: [{ t, name: 'release' | 'footL' | 'footR' | 'land' | 'whoosh' }] } }
}
// clips.bin: per clip at `offset`: hips positions (frames x 3 float32, if hips), then per track frames x 4 int16 quaternions
```
`release` is the frame that must fall on the simulation's `releaseAt`. A clip that is missing plays `idle` on its layer and logs once.

## 10. Subscribing

- `bus.on(type, fn)` in a module's `create...` function. Handlers run in the order VFX, audio, HUD, others; no handler may depend on another one's work.
- Keys shared by VFX and audio recipes: `spell:<id>`, `react:<id>`, `status:<id>`, `zone:<kind>`, `shift:<element>`, `ward:<element>`, `break:<element>`, `basic:<kind>`, `tell:<shape>`, `seat:<element>`, `sigil:<id>`, `cata:<id>`, `ambient:<id>` (`<region>`, `anchor`, `ashen`), and `event:<type>` for events without a recipe of their own: `event:coin.turn`, `event:cadence.step`, `event:footstep`, `event:mote`, `event:anchor.break`, `event:waystone`, `event:pause`. Audio alone also has `ui:<name>` (`hover`, `press`, `refuse`, `queue`, `menu`), called by the HUD.
- A key registered twice throws. P12 leaves out the keys that P07 has registered in the `slice_*` files, or moves them.

```js
// a recipe file
export function register(vfx) {
  vfx.register('spell:ice_lance', {
    tell(fx, event) {},          // cast.start
    travel(fx, event, view) {},  // projectile.spawn, zone.start, beam.start, mobility.start; return a handle
    impact(fx, event) {},        // hit, spell.arrive, projectile.end
    residue(fx, event) {}        // after impact
  });
}
```

- State that lasts (wards, statuses, zones, beams, rituals, ambient) is drawn from the **snapshot** and must appear correctly even if the start event was missed (loading a scene in dev mode, taking control in the middle). Events add only the transitions.
- Audio: one `register(audio)` per recipe file with `play(event, view)`.
- HUD: bars, slots, wheel, portraits and seats from the snapshot; events only for flashes, names, call-outs, toasts and refusals.
- Reaction names: HUD text on the `reaction` event, size by `event.first`; not for `echo`.

## 11. What each module may not do

| Module | May not |
|---|---|
| `core`, `data` | import anything outside themselves; hold state |
| `sim` | import Three.js, DOM, `render`, `chars`, `vfx`, `ui`, `audio`, `input`; use `Math.random`, `Date`, `performance`; know about cameras, clips, tiers or colours |
| `world/height`, `query`, `layout` | import Three.js; change after loading, except dynamic colliders set by the simulation |
| `render` | decide a rule; read input; start effects by itself |
| `chars` | move an actor; change status; spawn particles (it exposes sockets) |
| `vfx` | change the snapshot; write a uniform of an avatar or call more of it than section 7 allows; add or remove a light; send commands; time a rule by an animation; create materials outside `makePaint` and `makeFx`; allocate per frame |
| `ui` | compute rules (it calls `sim.preview`, `sim.predictReaction`); draw markers that lie on the ground |
| `input` | change the snapshot; do anything but `send(command)` and update `UiState` |
| `audio` | delay or cause a game event; load sample files |
| everybody | write a rule number outside `data/`; use `position` of an avatar as gameplay truth; add a package or a network address |

Rules for everyone: the ground is `world.groundY`; a shape is a `Shape`; if something is missing in the contract, add an optional field, write it here and tell the owner. A stub, a placeholder or an unfinished recipe must look or log like one.

## 12. Work packages

Sixteen packages in five waves. All packages of a wave can run at the same time. Waves 3 and 5 are single integration packages: nobody else works then, and they may repair files of finished packages.

Common checks: `node tools/check.mjs` (tests, import rules of section 11, every import path exists, contract validation of 20,000 ticks of random play, file sizes) passes; the game starts without console errors; captures named in the package were made with `tools/capture.mjs` and **looked at**; the package stays inside its share of `TECH.md` 3.2 in `bench`; no process is left running.

### Wave 1: foundations

**P01 Contracts, data and shell** (sonnet). Owns `index.html`, `Play Attuned.cmd`, `styles/base.css`, `vendor/three/**`, `src/boot.js`, `src/modules.js`, `src/assets.js`, `src/core/**`, `src/data/**`, `src/stubs/**`, `src/dev/**`, `src/sim/ritual/fake.js`, `tools/{serve,capture,check}.mjs`, `tools/package.json`, `tests/{data,contracts,shell}.test.mjs`. Depends on nothing. Order: vendored Three.js, `data/clips.js` and server first.
All data files of section 8 with every row; commands and events with validators; stubs that let the page start and that others can build against (section 2), with an event script for every spell; the stub simulation moves four capsules on a flat ground; dev scenes with `bench`; the ritual fake; capture tool with `--sunmap`.
*Done when*: `node --test "tests/**/*.test.mjs"` passes and counts 32 spells, 3 signatures, 21 reactions plus `quench`, 5 shifts, 20 cataclysms each with an effect on health, ward, status or position, 6 enemy types; `node tools/capture.mjs --scene bench --out <dir>` writes a picture of four capsules with only stubs; the same address with `freeze=1` gives the same picture twice; `scene=spell:<id>` emits a valid sequence for all 35 ids; the ritual fake emits every `ritual.*` event; a file with a syntax error is reported by name and not taken for missing; a second run with the same seed gives the same `sim.hash()`; `http://<LAN address>:8130` answers.

**P02 Characters: models and motion** (opus). Owns `tools/blender/**`, `assets/chars/**`, `assets/enemies/**`. Depends on nothing; reads `VISUAL.md` 5, 9, 10b, `TECH.md` 7 to 12, and 8.8 and 9 here. Until P01 has vendored Three.js its self-test loads the read-only source named in `TECH.md` 2.
Three party models at three levels, coat mask, attributes, tail data; six Ashen with weapons at three levels; all clips. Order: wolf, Reaver, Hexer, Bowman first (the slice needs them), then the rest.
*Done when*: a self-test page in the scratch directory loads every GLB in Three.js 0.187 and asserts: all levels of a character have the same bone names, order and inverse binds; `_chest`, `_manet` and `_maneh` exist and span 0 to 1 (`_maneh` 0 to 4); L1 and L2 are one mesh with one atlas; contact sheets exist and were looked at for each model at each level, for the coat mask, and eight frames of every clip; every name of the table in 8.8 exists with its length within 0.02 s (`walk`, `run`, `swim` exempt); sizes stay under the table in `TECH.md` 7.2 plus 15 %; the SHA-256 of the three source `.blend` files is as listed in `TECH.md` 7.

**P03 Painted art and props** (opus). Owns `assets/art/**`, `assets/props/**`, `tools/art/**`, `tools/props/**`. Depends on nothing.
**Changed 2026-12-31 20:20: the image tool is out of quota until 2027-01-06, so no picture can be generated.** The files, names, sizes and uses of `VISUAL.md` 14 stay; the source changes. Portraits: cut from the character sheets in `reference/sheets/` (they are the approved look), relit, regraded and painted over by script. Ground, rock, sky, moon, brush, grain, smoke, flame, feathers, foliage, ink panel and icons: painted by script with a brush-stroke engine (oriented, textured, overlapping strokes in few flat values), with palette and stroke character sampled from the concept shots, or rendered in Blender and painted over. The prompts in `VISUAL.md` 14 describe the wanted picture. A generated picture can replace a file later under the same name. For the build it is split in three: **P03a** ground, rock, sky, moon, brush, grain, VFX sprites, foliage (`tools/art/surfaces/**`); **P03b** portraits, icons, ink panel (`tools/art/icons/**`); **P03c** props (`assets/props/**`, `tools/props/**`). P02 is split in two: **P02a** wolf, Reaver, Hexer, Bowman and all shared clips; **P02b** the other models and their clips, after P02a.

All 28 pictures of `VISUAL.md` 14, sliced, keyed, tiled and compressed; props converted to one file and one atlas; tent, waystone and anchor spike built in Blender. Order: brush, heath, clouds, Frost, Fire and Storm icons, Varn's portrait first.
*Done when*: every file of section 9.1 under `art` and `props` exists; ground tiles were viewed as 3 x 3 repeats without a visible seam; icons were viewed at 48 px; Borran's portrait has unmatched horns; the three built props were looked at from the game's camera distance; the total is at most 3.5 MB of art and 2.5 MB of props; licences of all props are listed in `assets/props/LICENSES.md`.

### Wave 2: the thin slice

The slice: Varn runs on Lingmoor, shifts between all five coats, uses Frost, Fire and Storm spells with their mobility, sees them react with one another, charges his ward, and fights two Reavers, a Bowman and a Frost Hexer at Wether Gate, with the desktop HUD and on the phone layout.

**P04 Combat simulation** (sonnet). Owns `src/sim/**` except `sim/ai/brains`, `sim/ai/{blackboard,steer,path}.js`, `sim/ritual`, `sim/{encounters,quest,save,barks}.js`; `tests/sim/**`. Depends on P01.
Everything in `TECH.md` 15 to 17: all 32 spells, signatures, basics, hits with their classes, primes, 21 reactions, surfaces, wards, Bulwark, holds, Afterglow, Cadence, coin, Mirrorpool, swimming, orders, pause, targeting and preview; simple brains for Reaver, Bowman and Hexer in `sim/ai/slice.js`. Order: movement, ward, Frost, Fire and Storm first.
*Done when*, each with a test:
- every spell, every reaction in both orders, every surface rule, every mobility kind (water, wall, slope);
- all 20 combinations of old attunement and new spell on a clean target give the pair's reaction; the four lines of `DESIGN.md` "Lines the player should discover" and the naga line give their named reactions with every cast 0.25 to 0.5 s after its shift; burning ground and basic attacks never use up a prime;
- party ward points lost = damage absorbed for every enemy attack, mana spent = 2 x that; Bulwark 0.25 per point; an Ashen ward loses double to its answer only; a Frost sheath with Arc on a Fire Hexer with 40 ward is Superconduct and reaches his health;
- each of Hernshaw's five moves raises an ally's health during a fight; the coin turns as `TECH.md` 16 says; her first heal is strong;
- Wither, Rime Fan, Ice Lance leaves the victim frozen with Wither held, and Boulder then shatters it and sprays the stacks; standing in water soaks; Tidehook, Constrict, Ice Lance at ten offsets shatters on the next squeeze;
- 4 s of Constrict with `move` every tick and every push spell on both moves neither by more than 0.05 m;
- Mirrorpool: each `echo` value, the kept charge, the mist; Pour: rates of 40 per s, a charging ally, a full ally; Glissade to the middle of the lake and 6 s of waiting: the wolf swims ashore;
- two runs of 36,000 ticks with the same seed have the same hash; a tick with 14 enemies takes under 1.5 ms in Node.

**P05 Renderer, valley and Lingmoor** (opus). Owns `src/render/**`, `src/world/{height,query}.js`, `src/world/layout/{index,lingmoor}.js`, `src/world/regions/{index,lingmoor}.js`, `src/world/regions/<id>.far.js` for all seven regions, `assets/world/**`, `tests/world/**`. Depends on P01, P03.
Painterly material with the patch hook, post, sky with threads, fog volumes, terrain of the whole valley, grass, water, sun map in two steps, shadows on layer 1, permanent point lights, `compile` and `warm`, cameras, tiers, GPU timer, Lingmoor with Wether Gate; simple far shapes of all landmarks so that the skyline of target 01 stands.
*Done when*: capture `target-01` with stub characters passes points 1, 2 and 5 (terrain part) of its list and its colour check; captures at all three tiers look like the same place; `groundY` equals the drawn terrain within 3 cm at 1,000 random points; the sun map on High takes no single draw over 50 ms; in `bench` with stub characters the world and post stay within 2.2 ms of GPU time at 1080p on High and within 45 draw calls and 110,000 triangles on Low.

**P06 Avatars, the wolf and the Ashen** (opus). Owns `src/chars/**` except `skinned/minotaur.js`, `skinned/naga.js`, `tail.js`, `heron.js`; `tests/chars/{sampler,director}.test.mjs`. Depends on P01, P02 (starts with the first exported wolf).
Avatar interface, pose sampler, layers, director, springs, foot planting, coat and prime shader as a patch in `chars/coat.js`, one skeleton for all levels, wolf, all Ashen.
*Done when*: captures `coat:*` pass the test of `VISUAL.md` 5.2, also after P05 has replaced the stub's `makePaint`; `shift:frost:fire` at 0.10, 0.25, 0.40, 0.52, 0.70 s shows the front on elbows and knees at 0.52; a capture series shows an unbroken run cycle under every cast and shift; feet slide less than 4 cm per step at run speed; every status of 8.2 with a uniform shows on the wolf's body from the snapshot alone; all six Ashen stand, walk and attack; the sampler takes under 0.15 ms per character; in `bench` characters and their shadows stay within 0.6 ms of GPU time on High and 32 + 13 draw calls on Low.

**P07 VFX kernel, shifts, wards, Frost, Fire, Storm** (opus). Owns `src/vfx/**` except `vfx/ritual/**` and `vfx/recipes/{stone,void,minotaur,naga,heron,reactions,statuses,zones,enemies,ambient}.js`. Depends on P01, P03.
All kernel modules with pools and tiers, the two decal pools, the overdraw budget, five shifts, wards in seven patterns, Bulwark, aim previews, enemy tells, order markers, basics, twelve spells of three elements, sheaths, the Hexer's bolt, and what the slice's synergies need: attachments of `chill`, `frozen`, `burn`, `charge`, `soaked`; zones `ice_ribbon`, `burning`, `puddle`; reactions `thaw`, `superconduct`, `flashover`, `fork`, `shatter`.
*Done when*: a contact sheet of 5 frames per spell, shift, ward, break and each of the five reactions was looked at on High and Low; in greyscale the elements of a sheet can still be told apart; previews cover the shape of `sim.preview` within 5 cm, also on a slope of 25°; a zone that hurts always has a decal, also with 12 cosmetic decals in use; 60 s of `bench` leave no live handle and under 5 MB of heap growth; effects stay within 0.7 ms of GPU time and an overdraw of 12 on High, and within 40 draw calls, 4,000 particles and an overdraw of 4 on Low.

**P08 Input and HUD** (sonnet). Owns `src/input/**`, `src/ui/**`, `styles/{hud-desktop,hud-phone,menus}.css`, `tests/input/**`. Depends on P01, P03.
Keyboard, mouse and touch through commands; desktop HUD, phone HUD, ritual HUD, pause with orders, target frame, title, map, help, settings. Desktop tactical first.
*Done when*: with the stub simulation every command of section 6 can be produced on both layouts (test by synthetic events); on both layouts the four hold spells send `cast` while the finger or key is down and `castEnd` when it lifts, and a short tap sends both; a stray touch of 0.2 s in the drawing view sends `stroke cancel`, a press of 0.25 s is a Pillar; `Esc` and the phone's MENU open map, help and settings; captures at 1920 x 1080 and 844 x 390 for tactical, strategic, paused and companion views match the positions of `VISUAL.md` 11 and 12 within 2 px; Tab, Space and Shift do nothing else in the browser; no control overlaps another at 740 x 360 with safe areas of 44 px.

### Wave 3: gate

**P09 The slice, integrated and felt** (opus). Owns `tests/slice/**` and may repair any file of waves 1 and 2, including this contract and `data/tuning.js`. Depends on P01 to P08.
Puts the real modules together, plays the slice, fixes what does not fit, tunes the feel of moving, shifting, casting and warding.
*Done when*: no stub is used except audio, and the ritual fake is the only ritual; a scripted fight (`tests/slice/gate.mjs`, real page, real input events) goes from the waystone to a cleared Wether Gate; Ice Lance, Comet, Arc shows Thaw and Fork, Glissade, Phoenix Rush, Boltstep shows Thaw and Fork, in captures that were looked at, as was target 02 (in Lingmoor instead of Silverholt); input to first visible change is at most 3 frames; `bench` on High at 1080p, uncapped, needs at most 3.5 ms of GPU time and 4 ms of presentation JavaScript on this machine, measured after reading the GPU lease file; Low keeps its budgets with the shares of `TECH.md` 3.2; `stats().programs` does not change between "Begin" and the end of `bench`; a list of contract changes is written into this file.

### Wave 4: content

**P10 Rituals, AI, encounters and story in the simulation** (sonnet). Owns `src/sim/ritual/**`, `src/sim/ai/brains/**`, `src/sim/ai/{blackboard,steer,path}.js`, `src/sim/{encounters,quest,save,barks}.js`, `src/data/{encounters,lines}.js`, `tests/{ritual,ai,story}/**`. Depends on P09. Deletes `sim/ritual/fake.js` at the end; its events are the reference for P13.
*Done when*, each with a test:
- `combine` returns the right name for all 15 pairs, ties, five elements, the naga and every split of the heron;
- each of the 20 cataclysms, released on a prepared group, changes health, ward, status or position as its row in 8.6 says, and Second Spring heals, fills wards and revives; a strike reacts with every prime its victims carry;
- `readStroke` reads at least 95 % of 600 noisy strokes per form at 0.3 m jitter, and gives the same result as the released `stroke`; footprints hit on a 25° slope;
- heavy damage removes the last sigil; each status that blocks `cast`, a stagger and a knockdown break a planted ritual on both sides, and Constrict breaks a Ritualist's circle with its backlash; `stance` is refused until 14 s after a strike and free after leaving; at five Cadence steps the circle starts with one free Strike sigil and the steps are gone;
- over 100 runs per line of `DESIGN.md` with AI companions at least 95 end in the named reaction (reserved primes, `TECH.md` 18);
- brains for four companions and six Ashen pass scripted situations (Bulwark meets a heavy blow in 60 to 85 % of 200 trials, Ysra interrupts a Ritualist, Hernshaw heals below 50 % and revives); a headless run clears all four anchors and the Magister in 15 to 35 minutes of game time; save and load restore it.

**P11 Borran, Ysra and Hernshaw** (opus). Owns `src/chars/skinned/{minotaur,naga}.js`, `src/chars/{tail,heron}.js`, `tests/chars/{tail,heron}.test.mjs`. Depends on P02, P09.
*Done when*: Ysra glides through an S-curve with her tail following her path, coils at rest and swims; `constrict:<enemy>` captures (strike, wind at 50 %, hold, squeeze, release, torn) for all six enemies show no coil inside the body, feet of the held within 5 cm of the wanted height and no gap over 6 cm at the hem; an interruption at any tick moves no tail joint more than 0.25 m in one frame; `fitCoil` is tested for radii from 0.2 to 1.1 m; Hernshaw plays every clip name of 8.8, holds her head still for 60 % of a step and passes the same avatar test as the wolf; a swap test shows a skinned model in her place without other changes; four party members on Low are four draw calls.

**P12 Tactical effects** (opus). Owns `src/vfx/recipes/{stone,void,minotaur,naga,heron,reactions,statuses,zones,enemies,ambient}.js`; may edit `vfx/recipes/slice_*.js`. Depends on P09.
Remaining 20 spells and 2 signatures (Pour, Crossing; Bulwark is P07's), the other 16 reactions and `quench`, attachments of the remaining statuses, surfaces and their changes, the coin, Ashen spells and tells' endings, anchors breaking, ambient particles of the regions, anchors and Ashen.
*Done when*: a contact sheet for every key was looked at on High and Low; a list of keys without a recipe is empty; primes are named correctly from a capture at 15 m by someone who has not seen the table; targets 03, 04 and 05 pass their lists; nothing of the heron is green or wet, and nothing of the naga looks like ice or poison; ambient particles stay within 300 on Low; `bench` keeps the share of effects, overdraw included.

**P13 Rituals to look at** (opus). Owns `src/vfx/ritual/**`. Depends on P09; uses `sim/ritual` of P10 (until it lands: the ritual fake of P01, which emits the same views and events).
Circle, seats, sigils by element, build-up, drawing line and form previews, gathering, held breath, witness camera cues, 20 cataclysms, dwelling, aftermath, the Ritualist's version.
*Done when*: targets 07, 08, 09 and 10 pass their lists (09 and 10 by their text); a contact sheet of 6 frames for each of the 20 cataclysms and each of the 6 forms was looked at; every cataclysm changes sky, light and ground; a footprint of 40 m lies on the ground without gaps on a slope with a crease; it stays within the budget of `TECH.md` 13.3 and an overdraw of 4 on Low; `stats().programs` does not change by a release, and no frame is over 40 ms on this machine.

**P14 The other six regions** (opus). Owns `src/world/layout/{silverholt,vespermere,harkridge,sear,pass,marrowhold}.js`, `src/world/regions/` of the same names with their `.far.js`, `assets/world/sunmap.webp`. Depends on P03, P09.
*Done when*: a capture from every row of `VISUAL.md` 3.2 shows what must be in view; every anchor site, camp and the courtyard has colliders that match what is drawn (walk test along each wall); all four anchors and the keep can be reached on foot; the sun map for Low was baked again from the final layouts and `check.mjs` accepts its hash; the world stays within 45 draw calls and 110,000 triangles on Low and 2.2 ms of GPU time on High at the worst of 40 sampled viewpoints.

**P15 Sound** (sonnet). Owns `src/audio/**`. Depends on P09.
*Done when*: every key that has a VFX recipe has a sound, as have the `event:` and `ui:` keys of section 10; an offline render of each recipe is neither silent nor above -1 dBFS; spectral checks confirm the "never" column of `VISUAL.md` 13.2 (no energy above 3 kHz for Stone, no pure tone in Fire); voices stay within 48 and 24; ritual layers stay on the beat within 10 ms; ducking and the held breath measure -40 dB. Listening by a person stays open and is reported as such.

### Wave 5: gate

**P16 Whole game, performance and proof** (opus). Owns `tests/replay/**`, `src/data/tuning.js`, and may repair any file. Depends on P10 to P15.
*Done when*: `node tools/check.mjs --release` passes with no stub and no fake; a scripted run in the real page visits all regions, breaks four anchors and beats the Magister; all ten targets were captured and judged against their lists by a separate reviewer; the 23 requirements of `DESIGN.md` are ticked with a capture or a test each; first load is under 24 MB; 60 s of `bench` meet the budgets of `TECH.md` 3.2; the game starts with the network cable out; a page on a real phone was opened, or the report says that it was not.

### Dependencies at a glance

```
P01 ──┬─ P04 ─┐
P02 ──┼─ P06 ─┤
P03 ──┼─ P05 ─┼─ P09 ─┬─ P10 ─┐
      ├─ P07 ─┤       ├─ P11 ─┤
      └─ P08 ─┘       ├─ P12 ─┼─ P16
                      ├─ P13 ─┤
                      ├─ P14 ─┤
                      └─ P15 ─┘
```
