# WP-002 visual integration checks

Source and simulation snapshot from 2026-11-24 while visual integration was in progress. All 12 JavaScript modules passed `node --check`.

The HTML entry references the local stylesheet and the `src/main.js` module, with the Three.js import map declared first. Local module imports and HUD IDs resolve. The entry continues to step the shipped melee, magic, and life domains through `stepWorld` before rendering and updating the HUD. The existing movement, defense, attack, rune, ward, pistol, opportunity, and surrender bindings are wired in `src/main.js`.

The four GLBs loaded by the visual modules resolve relative to the document. Both fighter models and both motion packs have valid glTF 2 headers and readable JSON chunks. Their external buffer and image references, where present, resolve locally.

Inline 60 Hz assertions exercised the shipped domains together.

| Scenario | Observed simulation behavior |
| --- | --- |
| Rune preparation and release | Spark and force stayed prepared while moving, with mana at 100. Release cleared the held spell, spent mana, and emitted the hero's 1.2-energy spell cast. |
| Parry and riposte | Matched guard parried an AI strike at sword range. The next frame stepped at 0.28 speed. Manual riposte consumed the opportunity and hit the enemy. |
| Ward | Holding ward at sword range produced a ward-hit event and spent mana. |
| Pistol and reload | The action spent the charge and emitted the hero's pistol event. Completing reload emitted the reload event and restored the charge. |
| Fresh duel | A fresh world started in duel phase with full mana, a loaded pistol, and an empty held spell. |

## Presentation findings at this snapshot

- The soldier's five detachable meshes reference its skin. `updateWounds` clones those skinned meshes with `.clone(true)`, which shares the live skeleton. Detached pieces need independent posed geometry so they can fall with their own transforms.
- The heroine collapses severed limb bones. Her model currently exposes no removable limb mesh or cut cap to the presenter.
- Surrender and execution both spawn the soldier's dropped sword. Execution after an existing yield adds a second copy.
- The terminal pose only has kneeling and falling branches. Incapacitation, death, and execution share the fall.
- The held-spell effect gates on `heldSpell` alone. A prepared spell can remain in state after loss of casting function or entry into a terminal state, leaving the palm effect visible.

These findings were sent to the coordinator. Browser loading and the actual visual checkpoints are covered by the coordinator's browser verification and Astra review.
## Coordinator integration evidence

The existing standalone entry ran in Edge at 1280×720. Normal browser inputs selected guard lines, spent mana on a cantrip and an absorbed ward hit, composed and released all three runes, fired and reloaded the pistol, and opened and used riposte and counterattack opportunities. I captured [the final held-spell motion](development-wp002/05-held-spell-final-motion.webm) with aim, hold, circle, release, and approach. The final browser playback reported no warnings or errors.

The presentation owner corrected posed limb baking, sword-drop duplication, terminal poses, and held-spell visibility. The final heroine asset exposes all five hidden detached counterparts and matching stump caps. The browser loaded the counterparts, restored the uncollapsed branch during the snapshot, and restored the collapsed scale afterward. [Astra's comparison](visual-implementation-review.md) distinguishes the visible frame coverage from these technical checks. Targeted normal-input attempts did not produce the surrender frame, so end-to-end surrender and severance visuals remain unverified in this build.
