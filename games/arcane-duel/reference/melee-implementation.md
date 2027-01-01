# Melee implementation receipt

`src/melee.js` supplies the frozen melee interface. It advances the shared action clock, moves both fighters within the arena, faces them toward each other, and resolves slash, thrust, and deliberate riposte actions against the common impact queue. Parrying requires an eligible matched guard line and creates a riposte opportunity. Holding block on the matched line prevents the impact without creating that opportunity. Ward behavior remains with the magic domain, and committed attack phases disable the guard.

During a parry opportunity, the attacker stays exposed to the defender's manual riposte. Recovery and new windup phases update guard eligibility before impact resolution, and the action clock advances only once for melee and magic actions.

A physically disabled or severed right arm cannot start or resolve a sword attack, and it cannot automatically parry. An available left arm can still perform a deliberate block.

## Verification

- `node --check games/arcane-duel/src/melee.js` passed.
- Inline Node checks through `stepWorld` confirmed a single action clock advance, windup guard lock, attacker exposure through the parry opportunity and its expiry, movement, a connected close-range slash, an automatic matched-line parry, and a matched block without a riposte opportunity.
- A focused inline Node assertion confirmed a severed sword arm cannot start an attack or parry, while the functioning off arm can block.

The hit check samples a close-range exchange. It does not validate full-scene presentation, animation blending, or extended combat tuning.
