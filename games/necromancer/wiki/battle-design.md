# Battle design

[Wiki index](index.md) · [Spells](spells.md) · [Visual references](visual-references.md)

## Core player experience

The player is a **shock commander** in a battle of line infantry, artillery and cavalry. Give companies orders in person, take a position for artillery or precision magic, then leave command range to attack a flank. A well-timed intervention can open a formed company for the infantry to exploit. A fresh company that still has its cohesion can turn on and overwhelm the wizard.

The first playable should let the player see how the result happened. Infantry keeps firing under its standing order, the ritual pressures a company or removes a key threat, and the wizard can exploit a gap with a sword and a short cast. In a mistimed run, the player should be able to see which part failed.

## Unit orders

Only one nearby friendly unit receives new orders at a time. Orders belong to the unit and standing orders continue after the wizard leaves. A proposed command model separates formation, standing order and immediate action, so a company can fire one commanded volley and then resume holding fire.

| Unit | Commands discussed |
| --- | --- |
| Infantry | Tighten or spread, line or marching column, fire volley, fire at will, advance or retreat ten feet, charge |
| Artillery | Target an area. One salvo and sustained fire are proposed choices. |
| Cavalry | Movement and formation orders, charge and recovery. Follow, hold, wheel and rally are candidate commands. |

Distance is measured from the wizard's position in either camera. The ritual camera shows unit positions and facing, while command eligibility follows the same proximity rule as first person.

## Cameras and combat

- **First person** is for movement, nearby command and fighting. Close combat is directional and timing-based, with reach, footwork, guard, parries and recovery. Quick spells spoil a thrust, open a guard or disrupt a soldier long enough to take a follow-up with steel.
- **Isometric** is for tactical reading and ritual placement on the same battlefield. The current architecture keeps the wizard physically at the casting site and advances the same battle simulation in either view. A casting position remains exposed to what is happening on the field.

Exact bindings, company sizes, morale thresholds and attack timings are prototype tuning choices. [Delivery scope](../packets/WP-001-necromancer-battle.md)
