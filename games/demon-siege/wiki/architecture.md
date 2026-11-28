# First-night implementation architecture

Frozen implementation contract for [WP-001](../packets/WP-001-survive-the-first-night.md), 2026-11-27. The runtime lives in `games/demon-siege/prototype/`. Plain browser ES modules and the repository's existing Three.js import-map pattern are sufficient. References are documentation only. All runtime meshes, materials, icons, and effects are procedural.

## Ownership and dependencies

Four parallel Luna-high owners implement these exclusive paths. Each may add helpers only inside its named directory. The composition owner alone joins the modules; nobody edits another owner's files to repair an interface.

| Domain | Exclusive writable paths under `prototype/` | Responsibility |
| --- | --- | --- |
| Simulation | `src/sim/**` | Rules, tuning, seeded encounter, authoritative terrain, movement/collision, routing, combat, souls/mana, recipe validation, wall preview/cast, clock and outcomes |
| Actors | `src/render/actors.js`, `src/render/actors/**` | Procedural knight, beasts, bolts and souls; their poses and combat/pickup/death effects |
| World | `src/render/world.js`, `src/render/world/**` | Procedural ground, cliffs, trees, atmospheric dressing, portal, ice walls, terrain preview, lighting and dawn transition |
| Composition | `index.html`, `style.css`, `src/main.js`, `src/input.js`, `src/ui.js` | Three renderer/scene/camera, fixed-step loop, pointer projection, controls, radial, HUD, outcome/restart, disposal |

Dependency direction: `main -> sim + world + actors + input + ui`; `input/ui` never mutate simulation; render modules receive data and never import simulation internals. The simulation has no Three.js, DOM, browser globals, wall clock, or unseeded randomness. Do not add shared mutable registries, an engine framework, or a second gameplay geometry definition. Root owns wiki, packet and repository publication integration outside these paths.

## Coordinates and authoritative data

World units approximate metres. Y is up, playable ground is Y=0, positions are `{x,z}`. Heading `yaw=0` faces +Z; +PI/2 faces +X. Models are built facing +Z at rest. Seconds are the only time unit. Every ID is a stable string unique within a run. Array order and seeded generation are deterministic. Snapshot data are read-only to consumers, with no Three vectors or mesh references.

`Layout = {seed, bounds:{minX,maxX,minZ,maxZ}, playerSpawn:{x,z}, portal:{id,x,z,yaw}, cliffs:[{id,minX,maxX,minZ,maxZ,height}], path:[{x,z}], scenery:[{id,kind:'pine'|'rock',x,z,scale,yaw,radius,height,resource:'wood'|'stone',amount}]}`.

Use the adopted compact 10 by 9 unit mountain pass, with the player near its lower-left screen end and portal toward upper-right. The initial 34 by 30 unit overview was rejected for failing the reference composition and character scale. Simulation owns and serializes the revised layout below; the schema and module ownership are unchanged.

| Layout field | Adopted value |
| --- | --- |
| Bounds | X `[-5,5]`, Z `[-4.5,4.5]` |
| Player spawn | `(-2.8,3.4)` |
| Portal | `(1.4,-3.4)`, yaw `0` |
| `rear-left-main` | X `[-5,-2.2]`, Z `[-4.5,-0.5]`, height `3.6` |
| `rear-left-step` | X `[-5,-3.2]`, Z `[-0.5,1.3]`, height `2.8` |
| `front-right-low` | X `[2.2,5]`, Z `[1.6,4.5]`, height `1.0` |
| `right-shoulder` | X `[3.6,5]`, Z `[-1.4,1.6]`, height `2.8` |
| Road points, in XZ order | `(-2.8,3.4), (-1.8,2.4), (-0.3,1.8), (1.1,1), (1.5,-0.5), (1.4,-2), (1.4,-3.4)` |

Adjacent cliff rectangles form two connected stepped masses, with seamless rendered joins rather than independent slabs. The near-right mass remains low so its crest cannot obscure the fighting opening. Cliffs are solid axis-aligned footprints extending upward to `height`; actors cannot walk on them. Their rendered edges must stay within 0.2 units of the footprint at the foot; upper faces may lean inward up to 0.5 units inside it, never outward past 0.2. `path` is visual dirt-road guidance, not a separate collision map. A representative funnel stroke runs from about `(-1.8,-0.2)` to `(0.3,0.4)`, approaching the rear-left rock and leaving an opening before the near-right corner `(2.2,1.6)`; the simulation's actual preview and actor radii decide valid clearance.

Scenery pines and rocks are solid circular obstacles of `radius` that block movement, routing, wall placement and bolts, and carry `resource`/`amount` for later gathering (no gathering in this slice). Simulation places a sparse set that preserves road clearance and keeps each pine's canopy (up to `height`) projected off the road and portal mouth, using the fixed camera's ground sweep `(x - 0.7071y, z - 0.7071y)`. No tall foreground pine or tree canopy may cover the playable lane, knight, approaching beasts, loose souls, painted wall footprint, opening, or portal mouth. A trunk outside the path does not establish canopy clearance. Build tall forest silhouettes at the rear edge and suitable rear cliff tops; use low rock/grass dressing at the near edge. Render-only exterior terrain and rear-edge dressing may continue beyond bounds to remove a floating-board silhouette, but never create apparent barriers in walkable space. Derive scenery sampling from the compact layout bounds. Ice uses the same canonical segments for collision, preview, rendering, and route planning.

## Simulation public API (`src/sim/index.js`)

```js
export const FIXED_DT = 1 / 60;
export function createSimulation({seed = 1} = {}) { /* returns API below */ }
// sim.getLayout() -> Layout (stable for the run)
// sim.getSnapshot() -> Snapshot (detached from mutable internal state)
// sim.step(commands = []) -> {snapshot: Snapshot, events: Event[]}
// sim.previewWall(points) -> WallPreview; read-only, no mana/time mutation
```

Each `step` advances exactly FIXED_DT and consumes the commands once in array order. No variable delta argument. Restart creates a new simulation with the same seed and reconstructs presentation layers. `getSnapshot()` supplies the initial frame. `step` returns events only for that step; presentation receives each event exactly once even if several simulation steps occur in one rendered frame. No event-drain side channel.

```js
// Commands: browser sends move and aim each tick; actions are edge-triggered.
{type:'move', x:Number, z:Number}        // normalized by sim, absent = stationary
{type:'aim', x:Number, z:Number}         // terrain target, absent = retain heading
{type:'sword'}                          // always available without mana
{type:'compose', elements:['water','cold']} // either order; exact two distinct elements
{type:'clearSpell'}
{type:'bolt', target:{x,z}}
{type:'wall', points:[{x,z}, ...]}
```

Only a valid compose command sets `preparedSpell:'ice'`; it costs no mana. Invalid input does not create other spells. Ice remains prepared after a successful cast. Sword remains available while Ice is prepared. Bolt/wall require prepared Ice, sufficient mana, and an active player. Simulation rejects non-finite/out-of-bounds input and enforces range, cooldown, geometry, and costs. A rejected cast spends nothing. Wall placement is atomic; sanitize/resample the drawn polyline and reject overlaps, cliffs, occupied actor space, and out-of-range points. Allow the endpoint to meet a cliff boundary without extending inside it. The preview and committed cast run the same calculation against current state. Do not silently shorten an unaffordable wall.

`WallPreview = {valid:Boolean, reason:String, cost:Number, segments:[WallSegment]}`. Empty `reason` means valid. Invalid previews should still return drawable proposed segments when geometry is finite. `WallSegment = {id,x,z,yaw,length,width,height}`; local long axis is +Z, so `yaw=atan2(dx,dz)`. Preview IDs need only remain stable within that preview. Persistent wall segments add `hp,maxHp,melt` where `melt` is 0 at full size and 1 at removal. Width and height are physical baseline dimensions; rendering scales height by `1-melt`. The sim owns final removal and collision lifetime.

```js
Snapshot = {
  tick, time, phase, phaseProgress, secondsToDawn, outcome,
  // phase: 'dusk'|'night'|'dawn'; outcome: 'playing'|'dead'|'survived'
  player: {id,x,z,yaw,hp,maxHp,mana,maxMana,preparedSpell,
           action,actionT,moving},
  // preparedSpell: null|'ice'; action: 'idle'|'run'|'sword'|'cast'|'hurt'|'dead'
  // actionT = elapsed seconds in action; moving = Boolean
  demons: [{id,x,z,yaw,hp,maxHp,action,actionT,moving}],
  // demon action: 'idle'|'run'|'attack'|'hurt'|'dead'; actionT resets on action change and on each strike (bite event)
  souls: [{id,x,z,value}],
  bolts: [{id,x,z,yaw}],          // x,z advance every tick; each bolt ends with exactly one boltImpact
  walls: [/* WallSegment plus hp,maxHp,melt */],
  portal: {active,spawnProgress}, // progress 0..1 to next spawn while active
  stats: {kills,soulsCollected,manaCollected}
}
Event = {id, type, x, z, entityId, value}
```

All fields above are always present; use `entityId:null` and `value:0` when inapplicable. Events have monotonic IDs within a run. Types: `sword`, `cast`, `bite`, `boltImpact`, `hit`, `demonKilled`, `soulCollected`, `wallBuilt`, `wallHit`, `wallBroken`, `sunfall`, `dawn`, `demonBurned`, `soulBurned`, `playerDied`, `survived`, `rejected`. `value` is damage, gained mana, or spent mana where relevant; `rejected` uses zero (HUD can use current preview reason, without parsing events). Hit positions are the target position. Removed demon/soul effects use event coordinates; no renderer guesses whether disappearance was a kill, pickup, or dawn burn.

The sim supplies a small, beatable dusk-to-dawn encounter, starting at zero mana. Sword kills produce stationary loose souls. Only physical proximity pickup grants mana; kills alone and time never do. Portal activity starts at sunfall. Walls obstruct player and enemies; beasts route around reachable ends and attack a blocking wall when no route remains. Use a bounded grid/path query inside sim, rebuilt only for changed walls as needed. Never teleport through cliffs or ice. Dawn stops spawns, clears remaining demons and loose souls without mana or soul rewards, and begins gradual wall melt. A living player becomes `survived`; lethal damage resolves before survival if simultaneous. Death freezes encounter rules. Survived state continues daylight/melt so the outcome overlay does not hide the requested consequence. Balance values are local tuning choices in sim, not new scope.

## Rendering interfaces

Both modules import `three` directly. Factories create an owned root group and add it to `scene`. They may create only their own lights/materials/geometries. `dispose()` removes that root, disposes owned resources, and leaves camera/renderer/other roots alone. `dt` below is clamped render-frame seconds; `snapshot.time` drives persistent animation. Cosmetic time never changes gameplay.

```js
// src/render/world.js
export function createWorldView({scene, layout}) { /* returns: */ }
// { update(snapshot, dt), handleEvents(events),
//   setWallPreview(previewOrNull), dispose() }

// src/render/actors.js
export function createActorView({scene}) { /* returns: */ }
// { update(snapshot, dt), handleEvents(events), dispose() }
```

World owns ground/cliff/forest dressing, portal, ice and preview meshes, scene background/fog and all scene lighting. `handleEvents` handles world-only events (`wallBuilt`, `wallHit`, `wallBroken`, `sunfall`, `dawn`). Actors owns knight/beast meshes, bolts, souls and all remaining visible combat/collection/burn/death events. Outcomes/HUD belong to UI. Both reconcile persistent object maps from snapshot IDs; event effects are finite-lived separate objects. Neither uses events as an authoritative entity store. Prevent duplication by keeping particle ownership as above. No shared material module is needed: each owner controls its own palette.

Composition owns an orthographic camera with fixed 45-degree elevation and 45-degree azimuth, direction `(1,sqrt(2),1).normalize()`, looking from positive X and Z toward `(0,1.13,0)`. At 16:9 use an 8.5-unit vertical span, approximately 15.1 units across; allow a small adjustment to 9 only to resolve actual clipping. At narrower aspect ratios preserve the useful pass width rather than clipping the actors. No orbit controls. At 1600 by 900 a roughly 2.4-unit knight should project to approximately 180 pixels tall, with a practical target band of 170–200 pixels. Do not restore the rejected 65–90-pixel overview scale. Frame the useful pass and action, allowing exterior scenery and solid outer corners to crop. Protect reachable actor feet, sword/cast poses, portal mouth and funnel opening. Runtime renderer has antialiasing, capped pixel ratio, shadows, and an appropriate colour/tone pipeline. World initializes and owns background/fog, sets light colour/intensity by phase, and keeps the foreground clear. Actor readability must not depend on postprocessing.

## Browser interaction and loop

WASD/arrows move in screen-relative directions, converted into XZ using the camera basis. Pointer terrain aim is a ray-plane intersection with Y=0, bounded against layout; it is not a raycast against decorative trees or effects. LMB is sword before Ice is prepared and Ice bolt afterward. Space always swings sword. Hold RMB to open a two-node Water/Cold radial at the pointer, clamped within the viewport. Enter each node once by sweeping; release sends `compose` only when both were selected. The world keeps running. This slice exposes only implemented elements. Esc closes/cancels radial or painting; otherwise clears prepared Ice.

With Ice prepared, Shift+LMB drags a wall centreline on terrain; release submits `wall`. Sample points at a modest world-distance interval, request `previewWall` while dragging, and display its cost/reason. Consume this gesture so release never fires a bolt. Cancel unfinished gestures and clear held input on blur. Suppress the browser context menu over the game. The HUD explicitly teaches sword, pickup, Water+Cold, bolt and wall inputs without implying unimplemented powers. Show HP, mana, prepared spell, night progress and cast feedback. Distinct death/survival overlays retain the scene and provide Restart.

`main.js` alone owns the accumulator and calls `sim.step` at FIXED_DT. Cap accumulated catch-up after tab stalls rather than advancing a whole unseen night. Collect events across tick steps, pass them once to both view handlers, update each view from the newest snapshot, then render. UI updates from that same snapshot. Input commands are queued edges plus current held movement/aim. Internal functions of input/ui are composition-owner choices; they are not cross-domain extension points.

## Delivery and bounded checks

Implementers can work concurrently from this contract. Report any required contract change to the coordinator before editing another domain's assumptions. Composition imports the exact exports above and verifies the assembled entry point. Cheap checks: parse/import the pure sim in Node; run one deterministic repeated command sequence if convenient; use the local browser for the required combat/casting/night/outcome flows and console errors. Do not build a test framework, alternate debug game, screenshot harness, or extra public simulation controls. Root supplies ordinary browser screenshots to this architecture/visual-spec author for the required same-agent visual review. Refer to [visual specification](visual-spec.md) for shot priorities and fidelity judgments.
