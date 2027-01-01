# Prototype development

[Wiki index](index.md) · [Visual references](visual-references.md) · [Feature packet](../packets/WP-001-necromancer-battle.md)

## Shared-worktree development

Implement in one shared worktree. A Sol or Terra lead establishes the runnable browser shell, representative battlefield and small shared contracts before dispatch. Four lanes then write in parallel with exclusive paths. The lead owns shared state resolution, the composition root, build files and portal wiring.

| Owner | Area |
| --- | --- |
| Planning Astra | Implementation plan and packet |
| Separate visual Astra | Visual spec and all implementation screenshot reviews |
| Luna High battle | Companies, orders, formations, morale, conventional artillery and cavalry in `src/battle/` |
| Luna High melee | Directional combat and defense in `src/melee/` |
| Luna High magic | Persistent souls, reanimation, fog and rituals in `src/magic/` |
| Sol presentation | Terrain, units, animation, effects, cameras and HUD in `src/view/` |
| Sol or Terra lead | `src/app/`, `src/contracts/`, shared integration and complex architectural work or escalated repairs |

The selected stack is TypeScript, Vite with a relative base, and Three.js inside presentation. Both cameras read one fixed-step simulation. The game ships as static browser files under its prototype portal subpath. [Implementation plan](../IMPLEMENTATION_PLAN.md) · [Architecture](../ARCHITECTURE.md)

## Nine visual passes

Capture a gameplay baseline. Sol makes nine visual passes after that baseline. The same visual Astra reviews matched before-and-after screenshots at gameplay size, with the same camera and comparable battle state. For each mismatch, identify what is hard to read, why it matters, and the exact change Sol should make.

If a pass yields little or no visible improvement, starting with pass one, rethink the underlying approach and use a materially different direction for the next pass. Record any remaining gaps after pass nine. [Review requirements](../IMPLEMENTATION_PLAN.md#play-and-review-the-assembled-battle)

## Free asset selections

| Category | Staged sources and remaining work |
| --- | --- |
| Props | Vinish flintlock, sabre and smallsword. Tevy cannon, cannonballs, crate and ritual brazier. Preserve Vinish attribution if used. |
| Characters | Quaternius rigged humanoid and animated horse. Fit period clothing, first-person hands and rider equipment. |
| Clothing | MakeHuman gloves and boots, CharacterCreator coat and Poly Haven wool and leather. The infantry coatee needs authoring. The Sketchfab shako remains a sign-in-gated reference. |
| Environment | Tevy dry-stone wall, intact chapel and leafless tree, with Poly Haven ground and overcast sky. Create broken wall ends and a ruined chapel variant. |
| Animation | Quaternius Universal Animation Libraries 1 and 2 share the selected humanoid's joint names. Create or adapt the musket reload, bayonet thrust, first-person grips and rider clips. |

The files are staged as source assets. Deformation, animation timing and gameplay appearance still need integration checks. [Asset inventory and provenance](../asset-sources/README.md)

## First playable question

Can the player read and win the gamble of leaving the line? Use one battlefield to give a nearby unit a standing order, place a ritual, then exploit a flank with auto-targeting souls and melee. Compare a well-timed attempt with a mistimed one. The first milestone should show how each company's behavior and the wizard's intervention contributed to the outcome. The packet also requires the assembled battle to exercise conventional artillery and cavalry.
