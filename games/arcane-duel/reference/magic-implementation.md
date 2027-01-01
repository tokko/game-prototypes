# Magic domain implementation

Implemented the frozen `src/magic.js` contract for spell, ward, projectile, counter, and pistol behavior.

- Tapping a rune key casts a small cantrip. Holding the combo input while pressing up to three spark, force, and frost runes composes a spell. Releasing with `command: 'cast'` launches a projectile whose speed, size, energy, and mana cost come from its recipe. Enemy intents can cast a one-rune traveling spell.
- A cantrip impact carries an interrupt marker. Life cancels target windup or recovery only after the impact survives ward and guard defense. Committed attacks stay committed.
- Counter begins a short windup and fires down the supplied world-space aim. Swept projectile paths are checked against incoming interceptable spells before fighter contact. A real collision consumes both projectiles and grants the hero's timed counter opportunity. `riposte` during that counter opportunity fires the deliberate follow-up.
- Wards remain up while held in eligible idle or recovery frames. Raising from recovery clears that recovery. Each hit consumes mana proportional to absorbed impact, and a partly funded ward lets the residual impact continue. Ward drops when an action winds up or commits.
- The off-hand pistol fires a fast aimed piercing projectile and spends its loaded shot. Reload is a committed action and refills on completion.
- Cooldowns use simulation-time deadlines. A counter projectile has an immediate recovery after release, so a successful interception can accept its follow-up during the slowed opportunity.

## Checks performed

- `node --check games/arcane-duel/src/magic.js`
- `git diff --check -- games/arcane-duel/src/magic.js`
- Inline Node assertions for quick cantrips, held combos, target zones, ward absorption, recovery cancellation into ward, moving projectile interception and recovery follow-up, pistol fire/reload, and impact-gated cantrip interruption.

Visual feedback is emitted through the shared domain events. The integrated browser presentation has not yet been reviewed.
