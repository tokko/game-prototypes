# Runtime domain handoff

The ready authority is [WP-001](../packets/WP-001-playable-arcane-duel.md). Astra owns `src/contracts.js` and `src/simulation.js`. These files establish runtime state and sequencing. Gameplay tuning belongs to each domain owner. Base checkout is `L:/Work/ai_projects/game-prototypes` at `ca382b0af5b8fa2dfcd6581b50520e4c67dbbea8`.

## Owned modules and exports

| Owner | Files | Required exports |
| --- | --- | --- |
| Melee and movement | `src/melee.js` | `update(world, intents, dt)`, `defend(world, impact)` |
| Magic, pistol and projectiles | `src/magic.js` | `update(world, intents, dt)`, `defend(world, impact)` |
| Injury, AI and outcomes | `src/life.js` | `chooseEnemyIntent(world, dt)`, `resolveImpacts(world, impacts)`, `update(world, dt)`, `finish(world, intents)` |
| Presentation and composition | `index.html`, `style.css`, `src/main.js`, `src/presentation.js` and local rendering/input helpers | Normal browser entry importing the three domains, `createWorld`, and `stepWorld` |

Presentation owns dependency setup if needed and the browser entry. It imports gameplay modules as namespaces and calls `stepWorld(world, intent, deltaSeconds, { melee, magic, life })` once per animation frame, then renders the world and consumes its events. Restart replaces `world` with `createWorld()` and clears presentation transients. Each owner may add helpers only inside its domain and must coordinate shared contract changes with Astra. Other owners read the state directly for presentation or decisions and use their assigned mutations below.

## Input and coordinates

Ground is XZ, up is +Y, distances are metres, yaw zero faces +Z. Hero starts at Z +2.8 facing the opponent. Presentation converts camera-relative movement to world-space `intent.move`, clamped to length one. `aim` is an absolute `{x,y,z}` target point and `targetZone` is the aimed region from `ZONES`. A missing aim defaults to the opponent torso. Left/right anatomy refers to the target's body. The three guard lines are shared offensive/defensive lane identifiers with no mirroring at contact.

`createIntent()` defines the complete input. `command` is one edge from `COMMANDS`; `guardLine` persists; `blockHeld`, `wardHeld`, and `comboHeld` are continuous. `runeInputs` contains newly pressed spark, force, or frost runes. Magic owns the recipe mapping. `cast` releases the prepared combination. Counterattack uses the same deliberate `riposte` command and the current opportunity kind. For opportunity kind riposte, melee executes the close thrust. For kind counter, magic executes an aimed projectile follow-up; melee leaves that command for magic. Each consumes its opportunity on use. Presentation maps and displays actual controls. It must make aiming at throat and individual limbs possible through its normal controls.

## Actions and ownership

Every fighter has one `action` with `kind`, `phase`, `line`, `zone`, `elapsed`, `duration`, and `hitDone`. Phases are idle, windup, committed, and recovery. Kinds are idle, slash, thrust, riposte, cantrip, counter, cast, pistol, and reload. Domain-specific timing fields may be added to an action by its owner through `setAction` details.

Melee owns movement, facing, guard selection, the common action elapsed clock, and melee action transitions. In `update`, advance `action.elapsed` by simulation `dt` once for every active action. Advance melee phases and queue their hit once at the appropriate contact. Leave magic action phase transitions to magic. Existing committed attacks can land after a wound while the fighter remains alive and physically capable. Check status, injured limb capacities, and the duel phase before starting an action.

Magic owns mana, wards, combo, heldSpell, pistolLoaded, cooldowns, its action phase transitions, and the entire projectile list. Magic reads the elapsed clock advanced by melee. It starts its command only if the fighter/action permits it. An active ward may be sustained during idle or recovery; committed swings reject it. Raising a ward from recovery calls `clearAction`. New melee commitments drop the ward. Both domains read `capacity` to scale functional speed and effectiveness. Life alone writes blood, bleeding, pain, wounds, limbs, capacity, status, fatalAt, deathCause, reactions, AI memory, resolution, phase, and outcome. Life may clear an action when injury makes it impossible or an eligible interrupt lands. Losing an arm must disable the equipment in that arm.

## Frame order and defense

`stepWorld` advances real time and simulation time, asks life for AI intent, advances melee and magic, resolves ward then physical defense for every proposed impact, applies the entire surviving impact batch to wounds, advances ongoing injury, and resolves the duel. Attack collection precedes injury resolution so an already committed reciprocal hit survives a same-frame fatal exchange.

Both attack domains use `queueImpact`. `magic.defend` spends mana proportionally and returns the residual impact or null. `melee.defend` applies matched-line automatic parry, explicit physical block, and unguarded passage. Defense works against an incoming hit according to its `canParry`/`canBlock` flags and current eligible pose. An unmatched passive guard allows the strike through; an explicit block protects without granting an opportunity. Neither defender mutates the original impact record. A full ward prevents subsequent weapon parry on that hit.

Projectiles use `{id, ownerId, kind, position, previousPosition, velocity, radius, energy, zone, expiresAt, interceptable}`. Kinds are cantrip, spell, counter, and pistol. Positions and velocities have x/y/z. Magic creates and moves them, resolves aimed counterbolts against incoming interceptable projectiles before fighter contact, and queues any impacts. Pistol can use the same transient representation. A counter miss keeps traveling until expiry. Only successful interception grants a counter opportunity. `heldSpell` is null or `{runes, kind, energy}` and combo is a rune string array.

## Condition and resolution

Blood is a fraction starting at one; bleedRate is fraction lost per simulation second; pain and capacity values are zero to one. Wounds have `{zone, kind, severity, bleedRate}` and limbs have `{function, severed}`. Status is active, surrendered, incapacitated, or dead. Reaction is `{kind, until, zone}`. The renderer must show limb severance and reaction rather than drawing a generic health gauge.

`fatalAt` is a simulation deadline or null. `phase` is duel, settling, or ended. Life stores a requested accept/execute decision in `resolution` as `{kind, requestedAt}` and presents its visible result through events. Life starts settling when no new fighting should begin, continues pending projectiles, committed attacks and fatal deadlines, and only sets ended after outstanding danger resolves. Surrender by itself keeps the choice available in duel. Both deaths take precedence over a single winner. `outcome` is null or `{kind, winnerId, message}`, with kind victory, defeat, double-death, surrender, or execution; winnerId is hero, enemy, or null. Presentation displays message and Restart only after phase ended.

## Timing and visible events

Use `world.time` for action, projectile, cooldown, fatality and reaction deadlines. Opportunity expiry alone uses `world.realTime`, through `grantOpportunity` and `hasOpportunity`. A hero opportunity produces timeScale 0.28 on following frames until its real deadline. The prompt tests that same helper. The owning attack domain consumes the opportunity on deliberate use. Rendering animation uses simulation dt so the visible action slows with contact logic.

`emit` assigns unique ids and world.events lasts one step. Event types are attack, parry, block, ward-hit, ward-break, cast, intercept, pistol, reload, hit, sever, surrender, execute, and outcome, plus opportunity emitted by the helper. Common fields are `fighterId`, `sourceId`, `targetId`, `point`, `zone`, `kind`, and `energy`, populated where relevant. For a sever event include `targetId`, anatomical `zone`, and `point`. Presentation uses these for transient sparks, blood marks, detached parts, smoke, sound, and prompts. Persistent appearance comes from fighter state; do not retain events as combat authority.
