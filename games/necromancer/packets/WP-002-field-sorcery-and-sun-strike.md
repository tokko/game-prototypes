# WP-002 — Field sorcery and Sun Strike

completed

## Goal

Give the wizard Fireball, Fog Cloud, Earth Wall and Sun Strike in the existing battle, with three planned spell rosters including strategic necromancy. The human authorized planning followed directly by implementation on 2026-11-30.

## Done when

- All four new spells are discoverable and castable through the normal controls, and the existing spells remain accessible across the three roster groups.
- Fireball has a readable short preparation, visible projectile travel, collision with substantial cover, and a local damage/stagger blast that can affect either army.
- Fog Cloud creates a finite pale cloud at the chosen ground position. It obscures targeting through its volume for both armies while movement and physical projectile travel remain possible.
- Earth Wall visibly rises along a short chosen line, provides physical cover and blocks movement for both armies. Occupants are safely cleared as it rises, cannon impacts can breach sections, and expiration restores the passage.
- Sun Strike requires a planted casting origin and approximately 6–8 seconds of visible charge before deliberate invocation. Leaving the origin or suffering a strong interruption disrupts preparation. A committed invocation produces an overhead strike, severe central damage, wider disruption and a readable scorched aftermath.
- Both views expose the actual committed spell positions, boundaries and preparation state. Walls affect movement and ballistic cover consistently with their rendered geometry, and fog affects visibility consistently with its rendered footprint.
- The player can use fog to conceal an advance, wall cover to shelter a flank, and Fireball or Sun Strike to disrupt an enemy formation during the continuing battle.
- Restart clears temporary terrain, projectiles, clouds and ritual preparation. Spell lifetime and recast limits keep repeated casting bounded.
- The game typecheck/build passes and the assembled portal serves the new spells and their runtime assets through its existing game subpath.
- The [spell wiki](../wiki/spells.md) records the three rosters, the current four-spell delivery, and the future strategic necromancy concepts. Astra reviews actual gameplay captures and Sol addresses concrete visual acceptance failures.

## Protected scope

- Preserve caster-following autonomous soul targeting, minimum target overlap, brief Last Duty behavior, proximity commands, melee and the existing browser packaging.
- Future roster entries, including continuous undead raising and Death Cloud, are design scope for this packet. Campaign, progression, multiplayer and remote publication remain outside this delivery.

## Decisions

- 2026-11-30 — The human selected these four spells for the first playtest and authorized immediate execution after Astra planning in the same worktree with the prior model responsibilities.
- Elemental hazards affecting both armies, finite temporary ground effects, numeric tuning and the exact controls are reversible first-playtest design choices. The runtime lead owns shared world consistency, and each production file retains one active writer.
- Strategic necromancy receives persistent corpse raising and Death Cloud proposals in the ritual roster. The raised undead consume available corpses and have bounded population and sustain costs.

## Depends on

[WP-001 — A necromancer commands and breaks the line](WP-001-necromancer-battle.md), whose playable implementation is present.
