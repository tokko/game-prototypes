# Life domain implementation

`src/life.js` applies hit wounds and bleeding, recalculates fighting capacity, chooses soldier intents, and resolves surrender and duel outcomes.

Torso and limb wounds add ongoing blood loss and pain. Injured arms reduce attack, guard, and casting, while leg injuries reduce movement. An ordinary slash can sever an aimed limb and emit an anatomical event. A decisive piercing throat hit schedules a delayed death. Attacks can still land during that delay, and simultaneous fatal impacts resolve as a double death.

Blood loss weakens both fighters and can incapacitate a wounded opponent without further hits. The enemy closes to melee reach, uses independent high, left, and right guard lines, and can thrust during the victim's delayed-fatality window. At range it uses a single-rune cast. Severe pain or blood loss can lead to conscious surrender after any committed attack finishes. A yielding enemy can still become incapacitated if blood loss continues. The player can accept surrender or execute the soldier. Outcome waits for living pending fatality deadlines and remaining projectiles, while ignoring frozen actions on incapacitated or dead fighters.

Checks run inline with Node against the frozen contracts and actual melee, magic, and simulation modules. A severe wound ended the duel by blood loss alone. A normal slash severed an aimed arm. An AI thrust landed during a prior throat wound's delayed-fatality window. Staggered fatal deadlines resolved as double death, and frozen action phases on dead or incapacitated fighters did not block an outcome. An ignored bleeding surrender progressed to incapacitation. Accepting a conscious surrender ended with the surrender outcome. `node --check games/arcane-duel/src/life.js` passed.
