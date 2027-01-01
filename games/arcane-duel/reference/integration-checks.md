# WP-001 runtime integration checks

Inline Node assertions exercised `stepWorld` at 60 Hz with the shipped melee, magic, and life modules. Scenarios used natural enemy intent except where controlled spacing and command timing isolated a behavior. No test harness was added. All six JavaScript modules passed `node --check`.

| Scenario | Observed result |
| --- | --- |
| Opening and defense | The default enemy approached, cast traveling spells, and switched to melee. Matched guard parried automatically and the next frames ran at 0.28 speed. A deliberate riposte hit after the parry. Matched physical block prevented the hit without granting an opportunity. |
| Ward and cantrip | A ward spent 9.6 mana on a slash and 10.8 mana on a spell. At 2 mana it emitted ward-break and passed residual sword damage through. Holding ward during a committed swing allowed the swing to hit and raised the ward as soon as it could cancel recovery. A tap cantrip interrupted the enemy's slash windup. |
| Combo and counter | Spark + force persisted across movement until an explicit cast, which landed at 1.2 energy. An aimed counter intercepted a real AI projectile and a manual follow-up on the first opportunity frame landed at 1.6 energy. An off-target counter missed, the incoming spell hit, and the attempted follow-up could not fire. |
| Pistol and attrition | The pistol became spent, a committed reload restored it, and a single pistol hit to the torso was enough to win by blood-loss incapacitation at 24.98 simulation seconds while the player defended and moved away. |
| Dismemberment | A right-line slash aimed at the sword arm severed it, set attack capacity to zero, and prevented sword attacks after the current exchange. |
| Fatal wounds | Two actual throat thrusts landed with deadlines at 2.017 and 2.083 simulation seconds. Both fighters remained active after the hits. The first death left the duel in settling with outcome unset. The second produced double death without a winner. |
| Surrender and reset | Separate leg-sever and disengage runs reached conscious surrender. Accept ended peacefully, and Execute emitted its event and killed the opponent. With the surrender threshold staged after a real enemy spell launched, Accept waited for the projectile to land before ending. A fresh world restored loadout and combat state. |

Earlier composed runs reproduced a sword attack after arm severance and an ignored follow-up immediately after interception. Domain fixes resolved both in the rerun.

Browser presentation was outside these runtime checks. During source inspection, the browser entry lacked a cantrip binding and advertised Q for spell release while binding it to thrust. The inspected HUD lacked selected direction, pistol load, and held-rune state. Projectile aim used a fixed horizontal plane. These observations were sent to the coordinator while the presentation was changing.

## Coordinator browser verification

The standalone [game entry](../index.html) was served over local HTTP and exercised in Edge at 1280×720. Through normal controls, I observed the selected directional guard, mana spent on a tap cantrip and on ward absorption, three held runes and their release on C keyup, a spent pistol and completed reload, and a parry opportunity consumed with X. The latest aim cue separately identified the throat, torso, both arms, and both legs. The browser reported no console warnings or errors in the final smoke checks.

[Development captures](development/) and [Astra High's review](development-visual-review.md) record what the playable scene showed. A normal-input attempt did not reach the surrender prompt before timeout. Surrender and double death are verified by the composed simulation scenarios above. The final severance and terminal pose rendering has no corresponding normal-input capture. The supplied anime screenshots remain the visual target.
