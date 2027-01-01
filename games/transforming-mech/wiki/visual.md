# Vehicle and flight visual specification

Motion direction and initial timings by Astra. Use the [jet front/top](../reference/01-jet.png), [VTOL silhouette](../reference/02-vtol.png), [walker stance](../reference/03-walker.png), [unfolding poses](../reference/04-transform.png), and [corrected jet rear](../reference/06-cloud-dogfight.png).

## One articulated machine

Use a continuous rig with permanent wing roots, visible engine yokes, hips, knees, feet, and weapon arms. The lower aircraft fairings unfold into legs. The split wedge nose and amber slit tip into the chest. Paired octagonal engine pods stay on their yokes, and the same wings fold back. Keep the two outboard exhausts, compact armored silhouette, slate blue, ochre, rotary wells and central cannon legible in a silhouette. Check hinge clearance from front, side and chase views.

## Motion beats

| Beat | Tuning target | Visual and sound response |
|---|---|---|
| Takeoff | 0.25–0.35 s anticipation, 0.7–1.0 s lift | Knee compression and rising thrust wash precede lift. Feet trail the body, then fold up. Fade wash with clearance. |
| VTOL to jet | 0.8–1.2 s | Nose lowers, pods rotate aft and wings lock. Acceleration starts while they rotate. Camera lags the craft slightly. |
| Supersonic | 4–6 s from low speed as a tuning target | Widen chase field of view and sustain exhaust, terrain parallax and wind. Emit a short condensation pulse and bass crack once on crossing Mach 1. |
| Jet to VTOL | 1.8–2.6 s from boost | Pop airbrakes, pitch up, pivot pods toward downward thrust, and fold wings late. The craft continues along its incoming path while slowing. Hover settles after deceleration. |
| Midair walker deployment | 0.9–1.2 s | Stagger wing fold, leg swing, partial knee extension, torso pitch and gun-arm drop. Feet lead the silhouette before lock. Fade lift so gravity and lateral momentum carry the walker down. |
| Ground impact | 0.08–0.12 s contact, 0.5–0.7 s recovery | Feet stop at terrain, pelvis and knees compress, then chest settles. Add one short camera impulse, metallic thud and expanding gravel or dust before the planted firing stance. |

Show an initial mechanism response immediately on command. Use overlapping joint motion with different starts and finish times. Retain velocity continuously through transformations. Grounding, thrust, drag and momentum drive the effects and explain the motion.

## Chase camera and environment

Start near 60–65° vertical field of view for walker and hover, rising toward 76–82° at maximum jet speed. Ease over about half a second. Frame around a quarter of screen width in ordinary flight and slightly larger on foot. Keep the travel corridor above the craft, both exhausts closest to camera in the rear view, and camera roll smaller than airframe roll. Let the vehicle pull away under acceleration, then close smoothly during braking.

Build a low route with nearby treetops and cliffs, middle-distance ridges, distant mountains, river bends and a clear travel corridor. Clouds should show lit edges and dense interiors with navigable gaps. Entering and leaving cloud changes visibility gradually. The [valley reference](../reference/05-valley-run.png) governs terrain and lighting. The [convoy reference](../reference/07-convoy-support.png) governs the scale relationship among walker, friendly infantry and armor.

Keep rotary flashes, cannon recoil, missile trails, and cloud condensation visually distinct. Layer thrust, speed-dependent wind, mechanical lock accents and impact separately. Review the takeoff through landing sequence at normal speed and with audio muted. Review impact recovery under aiming input and check that the player can launch again.
