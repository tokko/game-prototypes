# WP-001 — A necromancer commands and breaks the line

completed

## Goal

Deliver a browser-hostable battle in which the player commands nearby gunpowder-era units, prepares long-range rituals, and flanks with first-person melee and autonomous necromancy. Human direction from the current conversation on 2026-11-30.

## Done when

- One playable battle supports infantry, artillery and cavalry, enemy resistance, formation disruption and a visible battle outcome.
- Only one nearby friendly unit receives new orders at a time, and issued standing orders continue while the player moves away.
- Infantry supports tighten/spread, line/column, volley, fire at will, advance/retreat ten feet and charge. Artillery accepts targeting orders. Cavalry has appropriate movement, formation, charge and recovery orders.
- First-person fighting requires directional/timed weapon actions and defense. Quick magic visibly creates openings or disruption while enemies can still threaten the player.
- The isometric tactical/ritual view presents the same battlefield and enables long-range ritual placement while preserving proximity-command rules.
- Persistent spells acquire nearby enemies automatically after casting, accompany the necromancer and retarget without manual victim selection.
- Several persistent spells minimize target overlap when spare enemies are available and can share targets when necessary.
- Brief reanimation, a lingering obscuring curse cloud, spectral siphoning and entrenched long-range magic all contribute to the battle.
- Sol makes nine visual iterations after the baseline. The same visual Astra reviews matched gameplay captures against the seven references, returns precise corrections, and records remaining gaps. A pass with little visible improvement triggers a rethink of the approach as specified in the implementation plan.
- The game opens through the locally assembled prototype portal at its own subpath and returns to the portal correctly.
- Multiple implementation agents deliver their assigned domains concurrently in the same worktree with explicit exclusive writing ownership.

## Protected scope

- Existing prototypes and unrelated local edits are preserved. The game uses the current portal packaging and hosting model.
- The user owns any expanded campaign, multiplayer, persistent progression, additional game modes or publication scope.
- Current user instructions govern spell targeting and command proximity when illustrative image details differ.

## Decisions

- 2026-11-30 — The human selected shock commander play and the first-person/isometric pairing.
- 2026-11-30 — The human explicitly selected automatic persistent-spell targeting and minimum overlap among active spells.
- 2026-11-30 — The human selected one shared worktree and the Astra, Sol, Luna High and Terra responsibilities recorded in `../IMPLEMENTATION_PLAN.md`.
- The implementation plan governs sequencing and ownership. `../ARCHITECTURE.md` governs shared technical boundaries, and the separate visual Astra owns `../VISUAL_SPEC.md`.
- Numeric balance, representative battle population and input bindings are reversible implementation choices inside this outcome. No wiki impact.
