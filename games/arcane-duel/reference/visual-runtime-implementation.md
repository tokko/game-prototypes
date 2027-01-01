# WP-002 visual runtime implementation

Owner: Astra High visual lead, 2026-11-24. Scoped authored files: `src/presentation.js`, `src/combat-poses.js`, this receipt. Shared asset, effects, HUD, simulation and input files were not edited by this owner.

## Implemented

- Integrated the authored heroine, fitted soldier, observatory and socket-based combat effects through their existing owner APIs. Removed the old primitive arena/fighter fallback construction and duplicate ward/orb/projectile effects from the presenter.
- Calibrated a 40-degree third-person camera, warm directional key, cool hemisphere and restrained environment reflection. The final camera uses a 3.3 m minimum chase distance, 1.7 m lateral offset and 1.0 m look height. This restores the foreground heroine and medium-distance opponent while retaining room for feet. No camera-relative input or target-zone calculation was changed.
- Added concrete two-bone arm/leg pose correction from each authored rig's actual world-space bone lengths and rotations. Held spell and ward expose a cupped left palm below the face and lower the right-hand sword. Directional melee has line-specific anticipation, contact and recovery; imported hero attack body motion is sampled against the existing action clock. Hands remain the weapon parents. Fingers receive explicit grip/cup curl, standing ankles retain their animation world orientation, and transitions blend over 0.1 simulation seconds.
- Parry events briefly align both weapons toward a shared reachable central contact before attacker deflection. `parts.bladeContact` exposes this visual location to the effect owner. It is presentation data only, and neither moves the gameplay impact nor changes timing, reach or defense.
- Pistol/reload use the left hand with the right sword lowered, with a small recoil correction. Cast/cantrip/counter share an open casting hand; shield/ward posture is distinct from the three sword lines. Wounded arms drop, blood-loss weakness bends the torso, and existing pain reactions add a flinch. Surrender kneels; death/incapacitation fall separately and remain above the ground plane.
- Soldier missing-limb visibility uses its authored groups and caps. Detached skinned surfaces are baked from their current posed vertices to ordinary meshes, rather than cloning a live skeleton. Associated sword/buckler travels with the arm. Yielded equipment drops once; execution does not duplicate the sword. Reset disposes baked geometry and clears dropped equipment and pose state.
- Suppressed the inactive aim-zone label while retaining pointer targeting and active labels. Existing guard, opportunity, rune and pistol HUD bindings remain.

## Checks and observed frames

`node --check` passed on both authored JS files after the final correction. Normal-entry Edge/Playwright sessions at 1280x720 loaded all integrated assets without page errors. These used normal keyboard/pointer controls, not fabricated simulation state. Screenshots are in `L:/Work/ai_projects/game-prototypes-staging/arcane-duel-browser/`:

- `wp002-held-integrated.png`: first authored hero/soldier/arena/effects integration.
- `wp002-held-framed.png`: lower left palm and closer framing; this preceded the final hair, blade winding and camera corrections.
- `wp002-held-final.png`, `wp002-parry-final.png`, `wp002-riposte-final.png`: normal hold/release, approach, matched guard and explicit X riposte. All three were inspected. This revealed the oversized hit ring, too-close backward contact direction, and insufficient blade visibility; the relevant owners corrected effects and hero blade winding, and the pose helper corrected near-contact direction.
- `wp002-held-review.png`, `wp002-ward-review.png`, `wp002-pistol-review.png`: final integrated normal control states, inspected for hand occupancy, lower sword, ward distinction and muzzle feedback. These precede the final minor ankle orientation and 3.3 m camera-distance correction. Latest canonical captures and motion are owned by the coordinator under `reference/development-wp002`.

No gameplay module, action timing, collision rule, target semantics, input binding, wound/surrender decision, or projectile path was changed. No new test harness was introduced. Normal-input surrender, actual detached-limb motion and both surrender resolutions were not independently replayed by this owner; source repairs alone do not constitute visual acceptance.

## Remaining acceptance limits

**Reference quality is not fully reached.** The integrated image has the intended palette, equipment occupancy, character costume categories and observatory landmarks, but the references retain materially richer hair/face/costume detailing, stonework, landscape and atmospheric lighting. This receipt records an implementation candidate, not blanket eight-frame acceptance.

**Hero dismemberment is incomplete.** The hero owner confirmed the anatomical body remains one unsplit skinned mesh and has no matching authored cut surfaces or detached anatomy groups. Its current limb branch collapse remains a visual fallback; it cannot honestly satisfy the capped, matching detached-part requirement. The soldier supplies such groups and caps, but their normal-input severance and yield frame still need independent replay.

**Pose solver limits:** this is a concrete IK correction over the imported motion and authored models, not authored paired combat choreography. Parry contact uses the actors' midpoint at 1.4 m and a short visual hold; it is not a blade collision simulation. At minimum separation the models may overlap, and a fresh three-line contact review must judge grips and crossing. Imported moving feet are not terrain/contact constrained, and broad robe intersections are still possible. Pistol smoke/flash and enemy interruption/interception require the coordinator's transient captures for full acceptance.

Further changes should follow the coordinator's concrete review findings rather than reopening general style iteration.

## Final 08 adapter addendum

The coordinator reopened only hero detached-part integration. `presentation.js` now wraps posed baking with optional synchronous `model.withDetachedPose(zone, callback)`. This lets the hero asset owner restore a collapsed branch only during the snapshot. Standard limb visibility does not touch models exposing that callback, so hidden counterpart geometry stays hidden; caps still follow severed state. Soldier visibility and baking retain their original path. Continuous hero skin shrink remains owned by `hero-model.js`. No other runtime file was edited for this follow-up. The hero asset subsequently arrived. Source review confirms the callback returns its snapshot result and restores collapsed scale in a finally block. A focused browser model check found all five limb groups and all five caps, hidden counterpart parent, initially hidden caps, restored normal branch scale inside the callback, and the original collapsed scale afterward. Both changed presenter and owning loader passed syntax checks. Normal browser entry had no page errors; `wp002-hero-counterparts-normal.png` was inspected and showed no duplicate figure. This supersedes the missing-counterpart/cap blocker above, but actual normal-input severance and cut-surface appearance still require coordinator replay. The isolated model API check is not claimed as gameplay acceptance.
