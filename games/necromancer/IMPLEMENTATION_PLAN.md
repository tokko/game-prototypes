# Necromancer implementation plan

## Current expansion on 2026-12-01

[WP-003 — Grave Muster and Death Cloud](packets/WP-003-strategic-necromancy.md) owns the next two strategic rituals. Their lifecycle, corpse eligibility and first-playtest behavior are recorded in the [spell wiki](wiki/spells.md). The four-spell delivery from WP-002 is complete.

The runtime Sol lead agrees the committed meaning of sustained raising, corpse claims, allied undead and the moving hazard with the current lane owners before concurrent production changes depend on it. Luna High owns the magic lifecycle and bounded battle behavior in their respective exclusive directories. Sol owns the presentation, controls and visual integration. A separate visual Astra specifies and reviews the actual two-spell gameplay captures. The coordinator retains single-writer ownership per file and the existing Sol/Terra escalation route.

The first coherent delivery must carry both rituals from preparation through invocation and termination. Grave Muster remains active while empty or capped and responds to later casualties. Its consumption of corpses agrees with Last Duty. Death Cloud exposes living members of either army to repeated damage only inside its current visible footprint, while undead pass through unharmed. These relationships constrain the shared outcome and allow the lanes to work against the same behavior.

Use the existing focused checks during development and the project build for the assembled feature. The coordinator closes the packet after checking normal play, the portal entry and the concrete visual corrections. Other roster proposals stay outside this delivery.

## Current expansion on 2026-11-30

[WP-002 — Field sorcery and Sun Strike](packets/WP-002-field-sorcery-and-sun-strike.md) owns the authorized four-spell delivery. The [spell roster plan](wiki/spells.md) covers necromancy, field sorcery and strategic rituals, including future Grave Muster and Death Cloud. The initial prototype below is complete.

The shared-worktree ownership model continues. The runtime Sol lead first establishes the agreed public meaning of projectile travel, temporary physical cover, visibility obstruction and ritual readiness with the magic, battle and presentation owners. Simulation and presentation must describe the same committed ground effects. The lead retains shared-contract and cross-domain resolution ownership. Exact code structure and identifiers belong to that implementation owner.

After that agreement, Luna High owns the four spell lifecycles in the magic lane, Luna High owns the battle lane's response to physical cover and visibility, and Sol owns the spell controls, effects and HUD in the presentation lane. Runtime Sol delivers the shared world consequences in parallel. Each owner stays in its current exclusive writing area. Terra or Sol handles an escalated failure after the prior writer is confirmed inactive. The existing melee lane needs involvement only if an actual acceptance dependency reaches it.

A separate visual Astra specifies the four spells' readable stages and reviews the same gameplay captures through corrections. Fireball needs readable flight and impact, Fog Cloud needs a visible boundary, Earth Wall needs apparent solidity and breaches, and Sun Strike needs a visible preparation, readiness and committed catastrophe. The current outcome adds focused visual review of these spells to the completed initial nine-pass visual loop.

The coordinator retains the user's focused-check policy during parallel development and runs the existing full project build for the assembled feature. It verifies the ordinary spell controls, the two views and the portal entry point, then reports remaining unverified feel or visual qualities. Final closure includes the user's explicit request to put the computer to sleep after the completed work.

## Initial prototype plan

This plan organizes parallel development in the existing `L:\Work\ai_projects\game-prototypes` worktree. The human selected this arrangement on 2026-11-30. The [feature packet](packets/WP-001-necromancer-battle.md) owns scope and acceptance. [ARCHITECTURE.md](ARCHITECTURE.md) owns runtime contracts and composition. The seven images in [reference](reference/) establish visual and gameplay reference moments.

The current game folder contains reference images and planning artifacts. The repository was inspected on branch `main` at `2e4b23253a7eed88f281ee1dea697c56fa55834f`. It contains unrelated tracked changes and untracked projects. Each execution owner must preserve them and inspect current state when work starts.

## Ownership

The coordinator records the actual agent assigned to each row before dispatch. Each path has one active writer. Assignments include the shared-worktree warning and the current ownership table.

| Owner | Model responsibility | Exclusive writing area | Outcome |
| --- | --- | --- | --- |
| Planning Astra | This plan and feature scope | This file, `backlog.md`, `packets/` | Keep execution scope and dependencies coherent |
| Visual Astra | Visual specification and subsequent screenshot review | `VISUAL_SPEC.md` and its review findings | Translate the seven references into actionable visual criteria and precise corrections |
| Foundation and integration lead | Sol or Terra for architecture and cross-domain assembly | `src/app/`, `src/contracts/`, scenario data, game-root entry/build configuration, portal registration | Give every lane the same runnable game and stable public boundaries |
| Battle owner | Luna High | `src/battle/` | Company behavior, orders, formation, ranged fighting, artillery, cavalry and morale |
| Melee owner | Luna High | `src/melee/` | First-person fighting actions, directional defense, movement effects and combat outcomes |
| Magic owner | Luna High | `src/magic/` | Rituals, brief reanimation, persistent autonomous spirits, curses and siphons |
| Presentation owner | Sol | `src/view/`, visual assets and view-owned styles | Terrain, soldiers, weapons, animation, effects, both cameras and player-facing HUD |

The foundation lead chooses and records the exact scenario and game-root filenames before other writers begin. The presentation owner keeps HUD styles inside its area. The foundation lead owns entry-point wiring and dependency changes. Portal files such as `scripts/build-site.mjs` and `site/index.html` have one integration owner who checks for concurrent work before each edit.

Implementation workers own their lane's normal production behavior. A requested change to another lane is sent to that owner with the observable requirement. Contract changes go through the foundation lead, who informs affected owners before they depend on the revision. A stalled handoff is resolved by the coordinator confirming that the former writer is inactive before assigning a replacement.

## Sequence

### Establish the shared foundation

The foundation lead implements the agreed architecture and a small runnable battle scene through the normal game entry point. All lanes agree on the public data they need, ownership of combat outcomes, terrain queries, input meaning, and the presentation state before parallel work starts. The runtime starts with representative infantry, a player, an artillery position and cavalry so each lane can work against the same scene.

This phase ends when the game opens locally, every assigned lane can use its production boundary, and the lead has published the paths and contracts in ARCHITECTURE.md. Temporary placeholder visuals may support this foundation. They do not satisfy the visual outcome.

The visual Astra can write the specification while the foundation is being established. This is a separate Astra owner from the planning author. It uses the images, the approved first-person/isometric relationship, and the proximity-command rule. It remains the screenshot reviewer through implementation.

### Develop the four domains in parallel

Once the foundation is runnable, battle, melee, magic and presentation work concurrently in their exclusive areas. They share the normal game and its scenario. The coordinator keeps the entry point usable as completed behavior arrives.

| Lane | First coherent delivery | Remaining delivery in the same assignment |
| --- | --- | --- |
| Battle | Nearby infantry selection, line/column and spacing, one volley, persistent orders and short movement orders | Artillery targeting, cavalry equivalents, charge/rally, casualties and formation breaking |
| Melee | Directional attacks and defense against an active enemy | Quick-spell openings, multiple threats and readable consequences of disruption |
| Magic | One persistent soul that auto-acquires after casting and another that prefers a different nearby enemy | Automatic retargeting, siphoning, lingering cloud, brief reanimation and long-range rituals |
| Presentation | Both gameplay cameras, legible opposing companies and first-person weapon/hand poses | Reference-matched environment, combat and magic effects, contextual HUD and visual corrections |

These deliveries order the work inside each lane. Artillery and cavalry remain part of the packet's completion conditions. The seven reference moments guide the first named spell selection. Further spell ideas from brainstorming remain candidates for later scope decisions.

The foundation lead joins the deliveries continuously through the agreed public boundaries. It resolves conflicts in shared outcomes with the affected owners and updates the integration files itself. Each owner reports what is playable, which boundary is blocking them, and any issue another owner must resolve. The coordinator preserves the same attempt and recovery history across reassignment.

### Play and review the assembled battle

The assembled battle must support the player walking to a company, giving orders, leaving it to act, preparing a ritual, and then personally exploiting a flank with melee and autonomous magic. The same ordinary play session must also exercise artillery orders and a cavalry charge followed by recovery or rally. The spell targeting observations include spare enemies, overlapping spirits when enemies are scarce, an enemy leaving range, and the caster moving through the fight.

The visual Astra compares baseline gameplay screenshots with the seven reference images. For each material mismatch, it identifies the visible problem, its gameplay or visual consequence, the relevant view or asset, and the precise change Sol should make. Corrections prioritize camera composition, silhouettes, formation facing, weapon contact, spell-target relationships and readable effect boundaries.

Sol makes nine visual iterations after the baseline. After each pass, the same visual Astra compares matched before-and-after captures at gameplay size, using the same camera and comparable gameplay state. If a pass makes little or no visible improvement, starting with pass one, Astra re-examines the underlying visual approach and specifies a materially different direction for the next pass. After pass nine, Astra reports the remaining gaps and records any needed change of approach for future work.

Use the game's ordinary local browser entry and the repository's existing build path for cheap checks. Report observed behavior and any unverified feel or performance. Verification scope stays bounded by the packet and the existing project policy.

### Complete portal integration

The foundation lead registers the game in the existing portal build and adds its card. The local assembled site must open the game at its subpath and return to the portal correctly. Use the portal's existing Vite build path with the relative base specified in the architecture. Runtime assets belong in the deployed output. Planning material and reference images remain development sources.

The coordinator serializes any authorized Git staging and commits after reviewing only the task-owned changes. Workers do not switch branches or perform repository-wide staging, reset or cleanup. Every worker operates in this same checkout under the ownership table. Publication remains a separate human-authorized action.

## Decisions and constraints

- The human chose shock-command play, proximity orders for one unit at a time, first-person fighting and an isometric tactical/ritual view. Both views retain the proximity restriction.
- Persistent spells acquire targets automatically after casting, remain near the necromancer, seek nearby enemies with the least available overlap, and retarget automatically. The player chooses the spell, and each spell chooses its victim.
- Brief reanimation, soul-bound curses, stolen strength/speed/vitality and obscuring harmful clouds are included. Individual spell names, exact durations and numeric tuning can be adjusted within those behaviors.
- The user specified Astra for planning, another Astra for the visual specification and screenshot reviews, Sol for visuals, Luna High for other bounded implementation, and Sol/Terra for complexity or escalated failures. Use callable permitted routes and disclose a concrete routing failure before substituting a different model.
- The foundation lead owns architecture before concurrent writers begin. A complex failure may transfer to Sol or Terra after the original writer stops. Handoffs retain the candidate and correction history.
- The seven generated images are visual targets. Their decorative UI, scene population and implied spell timing are illustrative. Gameplay decisions in the packet and current user corrections govern behavior.

No project ledger or wiki exists at planning time. There are no necromancer ledger entries to reconcile and no wiki impact.
