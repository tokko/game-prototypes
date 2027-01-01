# WP-001 — Playable arcane duel

ready

## Goal

Play and restart one complete Three.js duel between an adult arcane knight and an armored soldier in the observatory arena. Human authority is the 2026-11-24 conversation and [v1 reference](../reference/prototype-spec.md), including blood-loss attrition and all eight required visual references.

## Done when

- A standalone browser entry opens the duel with discoverable controls, third-person lock-on, free movement, and left, high, and right attack and defense lines. The player can close, circle, and disengage while keeping both fighters readable.
- Matching an eligible defensive line to an incoming attack automatically parries. A physical block absorbs a defended blow without granting the parry reward. A successful parry opens a visibly signaled, temporary slowed-time opportunity whose riposte requires a deliberate action.
- Melee, off-hand casting, physical defense, warding, and the early black-powder pistol work in the same continuous encounter. Freeing the off hand from a two-handed grip and returning to guard are visible. Wards can cancel recovery and must wait for a committed swing to resolve.
- A temporary force shield intercepts physical and magical attacks and spends mana in proportion to absorbed impact. Mana exhaustion ends its protection with visible feedback. Distinct hits produce proportionate expenditure.
- Tap cantrips create melee openings or interrupt eligible enemy actions. Short rune combinations produce held spells that launch on deliberate release. The current combination and held state are visible during movement and aiming.
- The enemy casts traveling projectiles. A simple counterspell succeeds through aimed, timed interception in space. A mistimed or misaimed cast can miss. A successful counter opens a clearly signaled, temporary slowed-time counterattack opportunity requiring player action.
- The pistol has a readable loaded or spent state, an aimed shot, powder flash and smoke, and a committed reload. Firing and casting preserve the visible weapon and hand state.
- Hit location and damage type affect immediate function. Limb injury can disable movement or weapon use. Qualifying severing hits detach the affected part visibly and remove its function. Dismemberment is included in v1 and follows the attack and anatomy hit.
- Bleeding, accumulated blood loss, immediate injury, and pain have distinct effects. Both fighters progressively lose ability through blood loss. A serious wound can win the duel through subsequent defense or distance alone, without another damaging hit.
- A decisive throat stab causes delayed death. Existing committed attacks and projectiles remain consequential during that delay. Mutual fatal wounds can produce a double death, and a premature victory screen cannot erase a pending fatal outcome.
- Enemy pain and worsening condition visibly affect choices, including hesitation, withdrawal, and conscious surrender. Surrender presents both Accept surrender and Execute. Acceptance ends the encounter peacefully once outstanding danger is resolved. Execution visibly resolves the surrendered opponent's death. Restart restores a fresh duel.
- Combat condition is readable through posture, gait, grip, reactions, wounds, and sound. Health bars and floating damage numbers are absent. Mana, ammunition, direction, spell preparation, and actionable opportunity feedback remain legible.
- The playable scene meets [the visual specification](../visual-spec.md), with Astra High reviewing actual development screenshots against the matching eight references. Free adopted assets and animations have retained source, license, and attribution records. The coordinator validates the combined duel through its normal browser entry and records any remaining visual or behavioral limitation honestly.

## Decisions

- The user's 2026-11-24 answers settle camera, three lines, recovery-only ward cancels, automatic matched-line parries, manual ripostes, aimed projectile counters, opportunity slowdown, spell input model, dismemberment, and surrender choices. Blood-loss attrition and the eight images are subsequent explicit requirements.
- V1 is one arena and one opponent at a time. Exact key bindings, timing, mana costs, spell recipes, enemy tendencies, and injury thresholds are reversible implementation tuning. Counterattack slowdown follows a successful interception. A standalone local browser entry is the delivery default.
- Requested ownership is Astra High for shared domain interfaces, visual specification, and screenshot review, Luna High for gameplay domains, Luna Low for bounded document/scouting or verbose operations, Sol Medium for merge mechanics and test fixes, and the coordinator for validation and integration. Every subagent saves detailed output to a file and returns a brief summary or log tail.

## Execution slices

1. Play a readable directional melee exchange with movement, guarding, automatic parry, manual riposte, and opportunity slowdown.
2. Extend that same exchange with off-hand cantrips, composed spells, wards, projectile counters, and pistol use. It shares the attack-commitment and recovery contract from slice 1.
3. Resolve the same fight through functional injuries, dismemberment, bleeding attrition, delayed death, double death, and enemy surrender choices. It consumes the hit outcomes of slices 1 and 2.
4. Present and control the integrated duel with the reference characters, observatory, animation, effects, and minimal HUD. Presentation work can proceed alongside gameplay once Astra's shared interfaces are available. Final acceptance requires all slices together.

## Don't touch

Other games, user reference files, shared site publication, and unrelated untracked work are outside this packet. V1 excludes campaigns, multiplayer, crowds, progression, and additional arenas. Existing repository systems are preserved. No wiki impact.
