# WP-003 — Grave Muster and Death Cloud

completed

## Goal

Let the wizard sustain an accumulating undead force from casualty ground and release a moving lethal cloud through an enemy formation. The human authorized immediate implementation of Grave Muster and Death Cloud in the existing parallel setup on 2026-12-01.

## Done when

- Both spells are discoverable in the strategic roster and use the established preparation, readiness and deliberate invocation flow in the continuing battle.
- Grave Muster establishes a visible circle, sustains while the wizard holds its marked tether area, and raises available corpses at a measured cadence up to a visible active-undead cap.
- An invoked Muster persists through empty-corpse periods and cap saturation, automatically resuming raising when a fresh eligible corpse and population space become available.
- Each corpse is claimable once across Last Duty and Grave Muster. Same-tick eligibility is resolved consistently, and killed or expired undead leave spent remains that cannot feed further raising.
- Raised undead fight autonomously as the wizard's allies, seek living enemies around the ritual area, respect physical terrain, and remain vulnerable to hostile attacks. Their repeated melee behavior, affiliation and lasting presence are readable.
- Muster ends raising when the wizard leaves its tether, dies, cancels or replaces the ritual. Existing raised undead decay after a clearly communicated grace interval. One active circle and a bounded population prevent unlimited growth.
- Death Cloud telegraphs its chosen origin and travel direction during preparation. Invocation releases a broad cloud with finite travel and lifetime, dealing repeated damage to living occupants from either army while undead can pass through unharmed.
- The moving cloud's visible ground boundary agrees with its actual damage area. A living actor that leaves it stops receiving exposure damage, and a committed cloud continues independently of the wizard's later movement.
- Both views show charge, readiness, active sustain or travel, population and expiry clearly enough to play without developer tools. Enemy casualties can become fresh Muster candidates on a later update.
- Restart clears both spells, undead and corpse claims. Existing spells, unit commands, battle outcome and portal navigation remain usable.
- Existing typecheck/build passes, the local assembled portal includes both spells, and actual gameplay captures receive Astra visual review with concrete corrections addressed.
- The [spell wiki](../wiki/spells.md) records current behavior and first-playtest tuning after integration.

## Protected scope

- Preserve caster-following autonomous soul targeting and minimum overlap, one-action Last Duty, existing living actors' team relationships, physical cover, ritual commitment semantics and proximity-based orders.
- Undead receive no ordinary company formation, musket firing or cavalry commands. Other proposed rituals, campaign progression, multiplayer and remote publication remain future scope.

## Decisions

- 2026-12-01 — The human selected these two strategic necromancy spells for the next implementation and retained the shared-worktree parallel model responsibilities.
- Initial reversible tuning targets approximately six seconds of preparation, six Muster undead, one raising opportunity per two seconds, an eight-metre sustain tether and five seconds of decay grace. Death Cloud travels for approximately twenty seconds. Runtime owners may tune these values while preserving the behaviors above.
- Continuous raising requires an active sustained circle and unclaimed corpses. It waits during temporary corpse scarcity and population saturation. Living allies are susceptible to Death Cloud, and raised undead are immune.

## Depends on

[WP-002 — Field sorcery and Sun Strike](WP-002-field-sorcery-and-sun-strike.md), whose strategic invocation and ground-effect foundations are integrated.
