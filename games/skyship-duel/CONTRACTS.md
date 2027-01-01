# Runtime contracts

The prototype uses static ES modules. The coordinator owns `index.html`, `main.js`, and `world-model.js`. Each slice owns its module and its own assets. Modules interact through the interfaces below. `world-model.js` is authoritative for terrain, weather, cloud concealment, bounds, ordered altitude limits, scenario starts, and gun envelope.

## Coordinates

Use metres and seconds. Y is up and is the height of a ship's main gun deck. Heading is in degrees clockwise from north (−Z); east is +X. `weatherAt` reports the direction **toward** which the wind blows, and its speed is metres per second. A model faces −Z in local space. Store numeric positions as `x`, `y`, `z` fields.

## Simulation · `sim.js`

Export `createSimulation()` returning `{ state, command(order), step(dt) }`. Mutate the shared `state` object in place. A step receives seconds (fixed at 1/60 by the coordinator), advances gameplay, and can append discrete events to `state.events`. The coordinator drains events once per render. Simulation imports no browser or Three.js code.

- Orders are `{type:'engine', value:'fast'|'normal'|'slow'|'drift'|'reverse'}`, `{type:'heading', value:degrees}`, `{type:'altitude', value:metres}`, `{type:'battery', value:'auto'|'port'|'starboard'}`, `{type:'fire'}`, `{type:'aircraft', value:'scout'|'attack'|'defend'|'recall'}`, `{type:'start'}`, and `{type:'restart'}`. Helm, aircraft and fire orders can engage from ready. Restart resets the duel to ready. Any loaded battery can fire during an engagement.
- `state = { time, phase, player, rival, wind, orderedWind, shot, battery, aircraft, rivalVisible, events, loss }`. `phase` is `'ready'|'running'|'falling'|'victory'|'defeat'`. During a fall, `loss` identifies the actor and damage cause, with cook-off and crash flags. `time` is simulation seconds. Wind fields use the `weatherAt` return shape. `rivalVisible` is a boolean.
- Both ships expose `{ x,y,z, heading, pitch, roll, vx,vy,vz, hp, maxHp, reload }`. `pitch` and `roll` are visual angles in radians, positive pitch raises the nose and positive roll rotates local +X upward. `reload` is seconds remaining. Player also exposes `{ engine, orderedHeading, orderedAltitude }` in the order units above. Optional informational `state.notice` is a short current gameplay message or empty string.
- `state.shot` reports the selected side, gun count, chance, range, loading status, and aim guidance. Chance is 0–1, range is metres, and corrections and spread are degrees. `canFire` reflects loading and encounter phase. `aligned` describes the rival AI's preferred aim window. The visible cone represents two standard deviations of estimated dispersion. Root and other slices only read this state.
- `state.aircraft = { mode, units }`. Modes are `'ready'|'scout'|'attack'|'defend'|'recall'|'lost'`. Each unit is `{ id, team:'player'|'rival', kind:'gyrocopter'|'biplane', x,y,z,heading }`. Use stable unique IDs. Air wing ships themselves remain under simulation control.
- Render events are `{type:'broadside', actor:'player'|'rival', side:'port'|'starboard', guns, hits, x,y,z, heading}` and `{type:'impact', actor:'player'|'rival', x,y,z, sourceX,sourceZ, hits?}`. Cannon impacts carry the number of hits. Optional aircraft flashes use `{type:'aircraft-fire', x,y,z}`. Broadside event fields describe the moment of fire. `actor` on impact is the recipient. If an order emits an event between simulation steps it still appears in the next render.
- Ships expose their most recent hull damage as `{amount, cause, time}` and each deck gun as `{side, hp, reload, aim}`. Deck guns emit `deck-fire` with the target position. Gun losses, aircraft losses, cook-offs, and crashes emit `defense-disabled`, `aircraft-down`, `cookoff`, or `crash` with world positions. Audio also consumes `{type:'reload-ready'}` once per completed player reload.

## Landscape · `landscape.js`

Export `createLandscape(scene)` which adds lights, terrain, river, sky, and clouds, returning `{ update(state, dt, camera) }`. Sample terrain height and cloud positions from `world-model.js`. The navigator uses the low western river route around the inner shoulder or climbs near its eastern wind. Decorative distant terrain beyond the arena is welcome. Match visible fog to concealment around the encounter; keep the opening combat area well lit and mostly clear. Root owns camera, renderer, and resize.

## Ships and battle presentation · `ships.js`

Export `createShips(scene)` returning `{ update(state, events, dt, camera) }`. Draw both ships, small aircraft, their effects and the player's shot dispersion. Use ship coordinates at main gun-deck height and heading as defined above. Hero about 82 m long; no collision logic in the visuals. Use `state.rivalVisible` to avoid leaking a concealed enemy. Highlight the battery selected by `state.shot.side`. Draw effects at real positions, with visual-only lifetime and cleanup on reset. Root projects target readout into screen coordinates.

## Quarterdeck · `hud.js` and `hud.css`

Export `createHud(root, issueOrder)` returning `{ update(state, view) }`. Own presentation and controllable DOM in `#quarterdeck` and send order objects unchanged through `issueOrder`. `view.target` is either null or `{ x,y }` in viewport CSS pixels, a candidate anchor above the rival that is visible in frame. The HUD can clamp its placement to usable screen bounds. Engine telegraph, compass heading, continuous altitude, two winds, fire/reload and aircraft orders should work with pointer and keyboard where practical. Use `state.phase` to show an unobtrusive engage instruction or a result/restart control. The stage can keep ordinary pointer events; enable events on interactive HUD elements explicitly.
