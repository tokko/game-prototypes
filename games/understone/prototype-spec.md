# Understone prototype specification

## Status and provenance

Documentation checkpoint, 2026-12-18. This records the existing design; it does not authorize implementation or add new product decisions.

Source of truth: original local Codex thread `01a28866-80d9-7f90-84ab-59474885dd86`, user messages at saved-record lines 12 and 295, and completed assistant replies at lines 286 and 450. The source file is `rollout-2026-12-18T10-05-51-01a28866-80d9-7f90-84ab-59474885dd86.jsonl`. Only user messages and completed assistant text were read for design evidence; no transcript was imported. This continuation wrote the spec because native `codex_app.read_thread` and `codex_app.send_message_to_thread` were not exposed. The original session was not resumed or modified.

Project guidance: `.agents/skills/threejs-prototype/SKILL.md`. Existing `README.md` covers playing and references but was not a sufficient canonical specification. Paths below are relative to this game unless stated otherwise.

## Confirmed direction

Andreas requested a visuals-driven, first-person Three.js spelunking prototype in its own subfolder, playable on mobile. Tight spaces should evoke claustrophobia; openings into beautiful bioluminescent chambers and sunlight through cracks should invite awe. Squeezing, rappelling, collapsible ladders and flooded underwater traversal are core beats. AAA environment staging and lighting techniques should inform the visual treatment.

His later choice is a cave the player learns to navigate: get a little lost, take branching passages, sketch a map while exploring, and choose optional underwater shortcuts. The cave itself is the threat. The earlier single authored route is superseded by this branching direction, while its traversal and vista beats remain.

The following concrete design is recorded in the original assistant's completed delivery, not separately approved rule by rule:

- Bell Pocket is a dead end that requires backtracking.
- Mirror Cut is a flooded alternative around the first squeeze.
- Clay Traverse is the dry crawl around the deeper sump; diving there is optional.
- The field map begins blank. The player sketches passages, marks flooded routes with dashed lines, and writes landmarks. Opening the map pauses the expedition. Sketches and notes persist in the browser between runs.
- The expedition leads to the Sunwell. The Living Vault provides a bioluminescent reveal; the Sunwell provides the contrasting warm daylight reveal.
- Darkness, tight rock, depth and dwindling air supply tension. No enemy or combat system is specified.

## Smallest playable slice

This is the existing slice as described in the old thread, not a new layout mandate. Its defining test is whether a player can become briefly uncertain, use their own map, recover orientation and choose a dry route or underwater shortcut.

1. **Fresh start:** enter the cave in first person, with a usable light, access to the notebook and the equipment needed for the existing traversal beats. A first-time notebook is blank; a returning browser may retain its earlier sketch. No collection, purchase or crafting prerequisite is confirmed.
2. **Learn and choose:** encounter a branch, optionally investigate Bell Pocket, sketch connections and backtrack. Choose the first squeeze or Mirror Cut rather than being forced underwater.
3. **Traverse and reveal:** squeeze, clip to the fixed rope and descend, discover the Living Vault, and use the collapsible ladder. These beats establish bodily confinement, vertical scale and release into awe.
4. **Choose again:** at the deeper flooded passage, take the sump or remain dry through Clay Traverse. Underwater, follow the guide line and reach air before the supply is exhausted.
5. **Success:** reach the Sunwell and its daylight reveal. The source establishes this destination, but does not specify a score, reward economy or exact victory-screen behavior.
6. **Failure and recovery:** air depletion is the documented failure case. The source reports underwater retry at the pool; the README describes returning to that passage's pool entrance on Retry. Bell Pocket is a recoverable navigation mistake, not a death state. No other lethal rules are confirmed.
7. **Restart:** a complete route and restart were reported tested for the first version. A fresh expedition should make the loop repeatable; the precise restart reset contract for the later branching version remains to be checked. Preserve the documented notebook persistence between runs; clearing the notebook is a distinct decision.

## Core actions, resources and feedback

| Area | Intended player action and essential feedback | Evidence / limit |
| --- | --- | --- |
| Navigation | Move, look, take a branch, turn around and backtrack; spatial openings and landmarks must make route choices readable. | Branch traversal in both directions was reported checked. Exact junction control behavior is described in README, not a user-mandated input scheme. |
| Confinement | Traverse a shoulder-tight squeeze with a first-person sense of body and rock scale. | Requested by Andreas; exact crouch input and movement penalties are not confirmed design rules. |
| Rope and ladder | Set up the contextual traversal action, then move along the rope or ladder. Convey attachment, direction and safe progress. | Original slice used one-tap gear setup. Leaving gear behind was raised as a question, not confirmed as a resource rule. |
| Water | Deliberately enter, swim, follow the line, surface and recover air. Show submersion, dwindling air and Retry on depletion. | Depletion/retry were reported checked. Exact capacity, drain and recovery rates are unspecified. |
| Notebook | Open, draw dry/flooded connections, annotate landmarks and undo; preserve player-authored marks. | Sketching, undo and persistence were reported checked. Do not replace the blank notebook with an automatic revealed route. |
| Light and vistas | Use the headlamp and environmental light to read near rock and distant invitations; reveal chambers through occlusion and openings. | Visual intent and reference targets, not proof of achieved fidelity. Battery drain is not confirmed. |

Starting equipment availability is a minimal slice assumption derived from the reported one-tap traversal, not an approved inventory economy. Air is the only explicitly depleting resource in the source. It must be obtainable from the starting state by remaining in or returning to air; no first-use resource grind is specified. Rope length, ladder count, consumable lights, stamina and health budgets are open rather than implied requirements.

Desktop and touch controls should expose the same playable actions. The existing README lists WASD / left thumbstick movement, mouse / drag look, E / contextual action tap, M / Map, and L / headlamp button. These are the documented current bindings, not a requirement to display actions that are unavailable in the current state.

## Visual contract and assets

The ten existing polished concept images under `reference/` are visual targets, distinct from the original browser captures under `screenshots/`. They are not evidence that the game already matches them. The original delivery explicitly says the playable build uses procedural cave art.

Carry forward first-person framing, close tactile rock and gear, strong foreground-to-background depth, narrow-to-vast spatial rhythm, selectively luminous cool bioluminescence, and a distinct warm Sunwell. The completed reply describes hiding the Living Vault behind rock until entry and using a cave-mesh opening for the Sunwell light shaft. Those are reported implementation choices. Detailed material fidelity, animation quality and device performance require direct review before acceptance.

No new images or visual decisions are needed for this documentation checkpoint.

## Verification and scoped acceptance

**Verified in this documentation task:** the original session record and project guidance were read; no canonical spec existed in the game's Markdown documents before this file; this specification was saved and read back. No gameplay, rendering or device test was run here.

**Reported by the original thread, not independently reverified:** the first route, restart, air depletion and pool retry were tested with keyboard and emulated touch. The later delivery reports branch traversal in both directions, sketching, undo, persistence and underwater retry with desktop and emulated touch. Physical-phone performance remained unverified. These reports establish prior checks, not Andreas's acceptance or a current regression guarantee.

Acceptance checks for a future review of this bounded slice:

- From a fresh browser state, enter with the necessary equipment and a blank map; reach a meaningful choice without collecting an unspecified resource.
- Visit Bell Pocket, recognize the dead end and backtrack without becoming stuck. Traverse actual connections in both directions.
- Reach the Sunwell through dry alternatives; separately prove Mirror Cut and the deeper sump work as optional shortcuts with usable exits.
- Sketch and annotate with desktop and touch input; verify undo, pause and persistence without inventing an automatic map. A returning sketch must not silently count as a first-time blank map test.
- Observe air depletion, clear failure feedback, Retry at the relevant pool and air recovery after surfacing. Repeat the route after restart and verify the agreed reset behavior.
- At the real first-person viewport, confirm squeeze scale, gear interaction readability, the Living Vault reveal and the contrasting Sunwell. Compare the playable build with existing references while keeping reference art separate from game captures.
- Play on a physical phone through movement, map editing, gear, water, outcome and restart. Check usable controls, readable feedback and rendering stability. No frame-rate target or supported-device list is confirmed yet.

## Open and deferred decisions

Confirm the exact success presentation and branching-version restart state, numerical air tuning, and any failure rules beyond air depletion before treating them as settled. The source does not establish whether notebook editing is freehand-only beyond the reported tools, whether navigation aids beyond the existing guide lines are desired, or what further disorientation would remain enjoyable.

Equipment left behind, finite rope/ladder inventory, batteries, stamina, health, procedural cave generation, expanded survival systems and progression are not committed by this spec. Additional cave regions, further art production and fidelity work are outside this documentation task. Physical-phone validation and human visual acceptance remain outstanding.
