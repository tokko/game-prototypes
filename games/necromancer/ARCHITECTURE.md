# Necromancer prototype architecture

Use TypeScript, Vite, and Three.js for a desktop browser game. TypeScript makes the shared contract checkable by every owner. Three.js stays inside the presentation lane, where it supports the two cameras without imposing an engine lifecycle on gameplay. Build a static bundle with Vite's relative base and serve it under the portal's game subpath. The portal already has a Vite build path in [build-site.mjs](../../scripts/build-site.mjs).

## Shared worktree

| Owner | Exclusive write area | Delivers |
| --- | --- | --- |
| Sol or Terra runtime lead | `src/contracts/`, `src/app/`, `index.html`, package and build files, portal integration | Frozen contracts, browser entry point, player locomotion, battle setup, simulation clock and effect resolution |
| Luna High battle | `src/battle/` | Companies, proximity orders, formation and engagement behavior, unit cohesion, conventional fire and cavalry |
| Luna High melee | `src/melee/` | Directional attacks, guard, parry, reach, timing, stamina and recovery |
| Luna High magic | `src/magic/` | Spell lifetimes, autonomous spirits, brief reanimation, fog, placed artillery and precision rituals |
| Sol presentation | `src/view/`, runtime visual assets and styles | Input and HUD, first-person and orthographic cameras, rendering, animations and effects, wired through the public contract |

Before dispatch, the runtime lead writes the shared types, minimal public signatures at the expected module paths, and a bootable browser shell. Agree on one representative battlefield setup plus a small example of the actual render frame shape. Domain owners then build the real functions in their own directories and can type-check against the agreed inputs and outputs. The game entry point assembles them individually as they land. It is the only place that imports across lanes. The separate Astra visual spec can proceed beside the contract work. Presentation can wire the two cameras and HUD against the shared frame while the underlying gameplay is being written.

Agents stay on the same checkout and branch. Only one owner edits each file. Scope any status or diff review to the assigned paths. The runtime lead owns changes to shared files and any agreed Git staging or commits. Contract changes go through that lead with consumer acknowledgement before the lead lands the change. Preserve unrelated dirty files. At takeover, stop the former writer before handing the same paths to Sol or Terra.

## Public contract

Use plain typed data, stable actor and company IDs, world-space coordinates, and simulation ticks. The app passes each system a read-only world view and the commands for that system. Systems retain only their own state and return typed actions or effects. No system reaches into another system's private state, and the renderer receives a projection of the committed state.

| Exchange | Minimum contents |
| --- | --- |
| Player input and intent | Movement and look, camera mode, melee action and direction, unit ID plus order, spell ID plus any aim point/direction or siphon choice it needs. Persistent soul casts have no victim field. |
| World view | Tick, player pose and camera mode, terrain height and collision queries, actors with IDs, team, pose and life state, companies with IDs, anchors, member IDs, facing and cohesion. Include actor statuses visible to other systems. |
| Actions and effects | Actor or company ID, source ID when needed, effect kind and payload. Cover move/pose, strikes or impacts, wards, stagger, stamina and vitality changes, temporary modifiers, and transient reanimation. |
| Presentation frame | Committed poses and action phases, nearby commandable company, current orders and cohesion, ritual origin/aim/footprint/progress, visible spirit assignments and siphon paths, fog boundary, and recent effect cues. |

The app owns actor IDs, committed poses, team, vitality, life state, the clock, and shared status durations. Battle owns formations, orders and cohesion. Melee owns guard, stamina and attack phases. Magic owns casts, spirit claims and lifetimes, fog boundaries, and spent corpses. Changes to another domain go through typed effects delivered by the app. Do not put rendering objects, DOM state, or renderer hit tests in simulation state.

## One simulation, two cameras

Advance one fixed-step simulation while either view is open. The camera switch changes input context and framing. It keeps the wizard at their actual world position. Use the same terrain coordinates for ritual placement, collision and camera hit conversion. The player can have one active command recipient. Validate proximity at execution against the selected unit. A unit carries out its last standing order as the wizard leaves.

1. Sample input, collect player and company movement, and commit poses so range and reach use one consistent spatial state. Validate and route commands against those poses.
2. Evaluate battle actions, melee windows and magic against those poses. Collect effects before resolving damage. A ward already active or legally cast for that tick participates in the corresponding defense check.
3. Resolve defenses and effects, commit casualties, then expose those casualties to cohesion and the next tick's spell eligibility. A corpse created during resolution is available to Last Duty on the next tick. Publish the resulting frame to the renderer.

Magic acquires a target as soon as a persistent soul cast resolves. Souls follow the wizard without an eligible enemy and acquire again when someone enters range. Allocate as many distinct eligible enemies as possible before sharing any. Preserve valid assignments when coverage is equal and use stable IDs to break ties. Rebalance when an enemy arrives if it improves coverage. A spirit can finish its current brief action before switching. The Collector's attribute choice remains attached to the spell. The following fog and the placed rituals use the same world positions in both views.
