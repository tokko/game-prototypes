# Blackwater Mill

One static browser entry, relative ES modules, Three.js and addons pinned together at 0.170.0. No bundler. This file owns the interfaces. VISUAL.md owns art direction. Keep implementation details private to each owner.

## Shared space

Use plain records. P means {x,y,z} in metres, +Y up, north -Z. Feet lie on the floor. Radians, positive yaw to the right, positive pitch up. Aim = (sin(yaw) cos(pitch), sin(pitch), -cos(yaw) cos(pitch)). For a -Z facing model use Three rotation.y = -yaw. Time in seconds except integer tick at 60 Hz. Stable string IDs. Snapshots and layout are read-only to consumers. No Three, DOM or browser time in rules.

The courier stops in a screened bay then crosses the moonlit bridge, near (0,0,-14). A turning wheel interrupts the shot from the exposed south loft (0,5,14). Preserve a real shooting gap and a second angle on the west stair landing. A patrol sweeps the loft. A shaded east route supports repositioning. Take the seal from the body or pickpocket the courier, then reach the spillway beyond the bridge. A witness can reach and pull the bell to start a yard search. Escape remains possible until player health reaches zero.

### Layout owner, layout.js and geometry.js

Export named `layout` from layout.js. All positions are world space. Provide these fields.

- `spawn` = P + {yaw,pitch}, `bell` and `exit` = P at ground interaction points.
- `floors` = [{id,x,z,w,d,y,yn?,ys?,xn?,xp?,kind,blinkPerch?,thickness?}]. Centre x,z and full widths along X,Z. Use top y for flat floors. The west stair and its lean-to interpolate yn to ys from north to south. Both mill houses have two pitches each, interpolating xn to xp from west to east. `blinkPerch: true` marks a reachable roof or ledge. Render each slab at its walkable height. Slabs block arrows, sight and movement through their undersides. Keep the route and shade underneath separate from the exposed top.
- `blocks` = [{id,x,y,z,w,h,d,kind}]. Solid axis-aligned boxes, centres and full extents. `shade` = [{x,z,w,d}] for shadow footprints.
- `guards` = [{id,role,x,y,z,yaw,patrol:[{x,y,z,wait}]}]. Roles courier, sentry, keeper, rover. `wheel` = P at axle + {radius}. Add private routing or visual metadata as needed.

Named exports from geometry.js use layout internally.

- `floorAt(x,z)` returns the highest non-perch floor or null, so guards can walk below a roof. `floorHeightAt(floor,x,z)` evaluates a particular plane. `onBlinkPerch(p)` tests the feet against a perch at the same height.
- `move(p,delta,radius,height,tick)` returns new feet P, constrained by solid walls, walkable boundary, step/ramp height and wheel. Delta is P, y ignored. For a blocked player step toward a clear edge, `dropOff(p,delta,radius,height,tick)` returns {edge,landing} as two feet positions or null. The simulation also checks the landing for guards.
- `traceWorld(a,b,tick)` returns nearest solid segment hit {t,point,id,kind} or null, t in [0,1], point P. Include platforms, blocks and moving wheel, exclude actors. `wheelPose(tick)` returns [{id,x,y,z,w,h,d,rz,kind}] in world space with local box dimensions and rotation about +Z. This is the only definition of the moving colliders and visible boards. Fractional tick allowed for rendering.
- `route(a,b)` returns feet P[] excluding start, including reachable destination, [] if unreachable. `inShade(p)` returns boolean. `canStand(p,radius,height,tick)` validates a feet position including clearance. Navigation and blink use the same floor and blockers as walking.

### Assets

Blender Y-up exported metres, -Z forward, neutral transforms, rigid hierarchies. Load each once. assets/bow.glb has BowRoot at palm, LimbUpper and LimbLower pivoting with TipUpper and TipLower string anchors as children, Rest at arrow shelf, Nock at brace. Span 1.48 m. Draw string and shaft at runtime. assets/hands.glb has LeftArm and RightArm roots at grip and pinch with forearms extending toward +Z.

assets/guard.glb is the one +Z forward exception (rotation.y = PI - yaw), 1.82 m, root at feet. Hips > Torso > Head, Torso > UpperArmR > ForearmR > HandR, Hips > ThighR > ShinR > FootR, mirror limbs L. L/R = wearer's side. Mantle material, Seal on courier, lamp attached to HandR. Other weapons and missiles are Three geometry. Arrow 0.76 m, bolt 0.30 m, tip at origin and shaft along +Z. Knife blade 0.25 m.

## Rules

Simulation owner exports `createSimulation()` from sim.js. Returns {getSnapshot(), step(command)}. One step returns {snapshot,events} after one tick. New instance on restart. Commands have {forward,right,lookX,lookY,aim,sprint,fire,edges}. Axes -1..1 positive forward/right, look deltas in radians positive right/up, booleans for held buttons. Ordered string edges are fireDown, fireUp, bow, crossbow, knife, reload, crouch, interact, hush, blink, flash, cancel. Neutral values zero, false, []. Cancel drops draw without firing. Snapshot copies these public fields.

- `tick, phase` ('playing'|'won'|'lost'), `reason` (display text), `player, guards, projectiles, impacts, prompt` (seal action text or ''), `takedownId` (eligible guard ID or null), `blinkTarget` (valid destination feet P or null), `bellRung` (boolean, initially false).
- `player` = feet P + {yaw,pitch,eyeHeight,speed,crouched,aimed,weapon,draw,arrows,bolts,loaded,reload,cooldown,hp,cinders,hush,seal,shaded}. Eye height 1.62 or 1.04 crouched. Speed m/s. Weapon 'bow'|'crossbow'. Draw 0..1. Bolts reserve excludes chamber. Reload seconds left of 1.8 s. Cooldown seconds until ready, bow auto-nock after 0.55 s. Hush seconds left. Health 0..100. Start with 18 arrows, a loaded crossbow plus 8 reserve bolts and 2 shared cinders. Seal, loaded, shaded, aimed, crouched are booleans.
- Each guard = feet P + {id,role,yaw,hp,alive,mode,awareness,sense,seesPlayer,speed,distance,stun,bellProgress,deathTick,hit,lungs,collapseTick}. Mode 'patrol'|'investigate'|'chase'|'alarm'|'ring'|'stunned'|'dead'. Awareness and bellProgress 0..1. Distance accumulated metres for gait. Stun seconds left. Death tick null until killed. Hit null or {tick,point,dir,part,weapon}, point and unit dir world P. Dead guards stay at their final feet and yaw.
- `projectiles` = [{id,weapon,pos,vel}], pos is tip P, vel P/s. `impacts` = [{id,weapon,point,dir,part,targetId,tick,recoverable}] for lodged missiles, same projectile ID, world-space hit data, targetId guard ID or null, part 'world' for scenery. Keep eligible shafts visible until collected.

sim.js resolves movement, utility, pickups and seal interaction. combat.js resolves weapons and the nearest solid or guard on each projectile sweep. Then advance AI. F steals the seal from behind or retrieves it from the body. An independent `knife` edge starts a takedown from either ranged weapon. combat.js exports `takedownTarget(state)` for the prompt and action. Recheck the same guard at contact, never retarget. Preserve the selected ranged weapon. Bow uses hold and release. Crossbow fires on press. Pressing Fire while empty starts the same loud reload as R. Transfer one reserve bolt only on completion. Require a fresh press to shoot.

Collect intact player shafts automatically within 1.25 m of the hand and clear sight of static timber or fallen guards. Wait 24 ticks after impact and 30 ticks after a guard falls. Credit each projectile ID once to arrows or reserve bolts. Exclude living guards, enemy rounds, the moving wheel, hard surfaces and water. Emit `recover` {id,weapon,pos} per pickup and remove the impact. Keep the latest body impact with `recovered: true` solely for the fall pose. Hide its shaft and exclude it from further pickups.

Q hush and E blink cost one cinder each. G flash costs both and alerts witnesses. Both blink preview and execution call `getBlinkTarget(state, radius, height)` in blink.js. Return the resolved feet P or null. A null result spends nothing. Ordinary blink searches in 0.20 m steps within 1.2 m of a struck surface or 2.6 m of an open aim point. Require 1.25 m horizontal travel, at most 6 m feet to feet and at most 2.5 m elevation change.

For a visible perch top or rim within 8° of aim, allow up to 8 m feet to feet and 5.5 m elevation change. Nudge onto supported footing within 1.2 m of the aim point. Require clearance to rise outside the eave, cross the lip and settle. Reject intervening slabs, walls, guards and moving wheel parts. Preview the actual landing with a depth-tested cue visible above the rim from below.

Every perch needs a safe way down with zero cinders. Walking off a clear drop edge steps out past the lip and falls onto supported ground. AI reserves `state.drop.landing` for movement during descent. Sight and attacks track the player's real position. Use ordinary footstep noise on landing unless hushed. Guard crossbow animation and launch use `guardCrossbowAim(guard, player)` from combat.js for the same uphill direction and bolt tip.

Player shots leave the weapon tip and cross the centre sight line at a fixed 25 m for a fully drawn bow or 26 m for the crossbow. Partial draw reduces speed at the same launch angle. Sight calibration uses no target information. Keep the centre clear throughout the draw. Show full tension at the sight, trace actual flight and distinguish a guard strike from a blocked shot or splash visually. A guard hit cue requires a player-owned impact on a guard.

Guard hit records keep the outer `entryPart` and limb `side` for attachment. Classify the path in oriented guard-local volumes. Combat and actor rendering share `guardStridePose` and `guardWoundPose` from combat.js to align head placement during movement and injury. The resulting `part` is 'head', 'neck', 'heart', 'lung', 'arm', 'leg' or 'body'. Only head, neck and heart can drop a guard instantly with a missile. `lungs` uses bits 1 for anatomical left and 2 for right, per strike on the impact and cumulative on the guard. Guard `armWounds` and `legWounds` use the same bits. AI slows attacks and walking and respects `staggerUntil`.

Simulation owns `collapseTick` (null until scheduled). One lung schedules collapse in 240 ticks, both in 90, exhausted health from accumulated wounds in 72. Keep the earliest deadline. At collapse, preserve `collapseSpeed` for gait, set deathTick and emit `collapse` {targetId,pos} once. The original impact stays nonlethal. No second impact or replay.

AI owner exports `createGuards()` and `stepAI(state,events,noises,attack)` from ai.js. Step updates guards and bellRung, consuming {pos,radius,kind} noises and appending events. AI decrements stun, exposes attackProgress 0..1 and attackKind null|'crossbow'|'melee', and calls `attack(guard,kind)` on commit. Sim applies damage, swept enemy missiles and health loss.

Guard `sense` is null, 'sight', 'sound', 'body', 'wound' or 'search'. Show the observer's bearing and current evidence. Only `seesPlayer` indicates live visual or contact information. Shade modifies visibility. On lost contact, investigate the last evidence and return to patrol when the search expires. A physical bell pull can escalate the search once per run. It gives no new player coordinates. Lung casualties cannot attack or ring while collapsing.

### Events

Each event carries {type,tick} plus the following fields. Projectile and impact records also carry ownerId ('player' or guard ID). Impacts on guards include targetPose with position, yaw, gait, attention, attack and wound state copied just before damage for stable attachment.

- `shot` {id,ownerId,weapon,pos,vel} at release. `impact` {id,ownerId,weapon,point,dir,part,targetId,lethal} on contact, same projectile ID. Player hit targetId 'player'. Persist embedded missiles on guards and scenery. Solid scenery contacts add worldId and kind to the impact record and event. Water emits `splash` {id,ownerId,weapon,point,dir} without embedding.
- `knife` {stage,targetId,pos} with stage 'start' then 'hit' or 'miss'. Use the same ID at start and hit, null on miss. Contact at tick +11, recover at +29. `reload` {stage,pos} with 'start' and 'complete'. `hurt` {pos,damage} on player damage.
- `hush`, `blink`, `flash`, `seal` each {pos} at result. Blink adds from P. `reject` {reason} text on invalid action.
- AI appends `alert` {id,pos} on alert and `bell` {id,pos} at completed pull. Sim emits `end` {phase,reason} once when phase changes.

## Browser

Integration owns index.html, main.js, replay.js. Canvas #game and divs #hud, #overlay. Import named factories from corresponding modules. Mode is 'loading'|'ready'|'playing'|'paused'|'replay'|'won'|'lost'. One bounded 60 Hz accumulator, dt below means cosmetic seconds per frame. Deliver each tick's events once via handleEvents(events), even on multi-step frames. Stop stepping immediately at terminal phase or replay. Pause on blur or lost lock, clear held/queued inputs, reset clock on resume. Restart clears presentation effects, replay buffer, input, and rules. Avoid duplicate listeners or assets.

- Integration owns input.js and touch handling. `createInput` returns {read(),clear(),setMode(mode),lock(),dispose()}. Call setMode on every transition, including replay. read consumes deltas and edges once per step. Desktop keeps pointer lock, WASD mouse, Shift sprint, C crouch, LMB fire or reload an empty crossbow, RMB aim, 1/2 select bow/crossbow, R reload, F take seal, V takedown, Q hush E blink G flash. Esc pause, Space skip.
- Interface owns hud.js and style.css. `createHUD({hud,overlay,onStart,onRestart,onResume,onSkip,onMute})` gets divs and callbacks. Integration sets `html.touch-mode` before HUD creation. Touch starts, resumes, restarts and returns from replay without pointer lock. Keep menu buttons and replay skip separate from gameplay input.
- In touch mode HUD provides stable `#touch-controls` under #hud with `data-touch` values move, fire, aim, crouch, bow, crossbow, knife, interact, hush, blink, flash, cancel and pause. Show Takedown for takedownId independently of the seal prompt. Label the same fire button Reload when the crossbow needs loading. Keep Cinders open while moving, looking and casting until explicitly toggled or a mode change. Keep actions reachable in landscape and portrait. Input sets `--stick-x` and `--stick-y` in px and .is-sprinting on move, .is-active on pressed controls and toggled aim, and .is-drawing on the controls while drawing.
- Capture independent pointers for left stick movement (outer travel requests sprint) and right thumb look on open canvas. Hold fire to draw, drag that same thumb to refine aim while moving, release to shoot. Crossbow and knife act on press. Tap Cancel or release the drawing thumb over Cancel to lower the bow while preserving movement and Aim. Suppress fire drag near Cancel. Clear all captures, held state, deltas and pending actions on mode change, resize, pointer cancellation or unexpected capture loss. Queue only cancel, never a release. Pause on blur or hidden page.
- Audio owns audio.js. `createAudio()` has unlock() called within user gesture. Both HUD and audio have update(snapshot,dt,mode), handleEvents(events), dispose(). HUD displays status, controls, rejection, objective and real prompts. Hide during replay except skip. Audio follows state and one-shot events.
- Await all three view factories. `createWorldView({scene,layout})` in world.js owns scenery, lights, fog and wheel via wheelPose(snapshot.tick). Axle at right of loft sightline. `createActorView({scene,layout})` in actors.js owns guards, moving and embedded missiles, strike reactions and impact effects. `createWeaponView({scene,camera})` in weapons.js owns arms, gear, dedicated FP lighting. Each returns {update(snapshot,dt),handleEvents(events),dispose()}. Pose from snapshot even as replay rewinds. Use dt for cosmetic effects only.
- Integration owns Three WebGLRenderer, sRGB, ACES, shadow map, camera at player eye with 65° vertical FOV, 46° aim. Separate viewmodel scene and camera at origin looking -Z, 55° vertical FOV. Draw after clearDepth(), skip during replay. World owns lights except viewmodel. Render the blink landing only when actionable.

### Replay

Record a rolling window of complete released-flight snapshots. Only a confirmed lethal player projectile impact with matching shot ID and enough visible flight starts replay. Freeze sim at the exact impact tick. Follow the recorded tip in slow motion with an offset camera near 54° vertical FOV, clipping the camera offset against traceWorld. Interpolate positions and wheel tick, preserve the actual collision point, hold briefly for the strike then return to the same frozen state. Do not replay gameplay events, change a hit, advance AI, or accept buffered actions. Skip and natural finish have identical results. Keep the final fall visible via ticking cosmetic time when needed.
