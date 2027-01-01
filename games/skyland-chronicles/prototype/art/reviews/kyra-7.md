# Kyra Zorantis | Independent visual review

**Hold for repairs.** Each category must independently reach 9/10. The generous bust and open sweetheart corset are approved features and should stay.

| Category | Score | Deciding observation |
| --- | ---: | --- |
| Anatomy and facial structure | 8.3/10 | Convincing adult proportions and defined facial landmarks. A hollow lower cheek, abrupt chin shelf and unusually small, thin hands weaken the close views. |
| Likeness to approved design | 8.5/10 | Immediately recognizable in the rear gameplay view. The heavier front hair, eye treatment and lower face give the portrait a different expression. |
| Costume and silhouette | 8.4/10 | The collar, gold borders, diagonal belt, cuffs and split coat read clearly. The broad, smoothly rounded back and rolled coat edges lose the crisp planes and taper of the design. |
| Deformation during animation | 7.8/10 | The braid and cloth respond to motion and joints generally retain volume. The scabbard intersects the moving coat, the arms and hands lack convincing follow-through, and the back shows a transient seam during the sword swing. |

## Evidence

I compared the turnaround and gameplay targets 01, 05, 06, 07, 08, 09 and 10 with all ten WebGL captures and seven isolated Blender renders. I inspected the five time-ordered sheets and numbered gameplay frames, including the complete walk/run/jump sequence and selected transitions in the other sequences. The supplied movie files are 15 fps. Timing observations apply to those samples. I did not inspect the rig or source.

The clearest matches are the braid sweeping across the shoulders during the lunge and the shield hand spreading against the spell in `duel/025–029` and `049–055`. In `ride/001, 014, 025` the palm stays at the rail as the hem shifts. The café pose holds the elbow at the table in `cafe/001, 025`. Those two quieter sequences provide limited evidence about bending through a large range. The isolated run and cast renders establish individual shapes only.

## Repairs in priority order

1. **Keep the coat outside the body and behind the hip gear.** In `final-proofs/run.png`, the brown scabbard ends squarely inside the pink panel. In `walk-run/021–027` its visible length changes as the near leg rises. In `final-canvas/action.jpg` the opposite tail curls into a blunt, thick roll. Give each panel a fixed belt attachment, clearance around the sheath and thigh, and independent lower-edge swing. Fan the ends into the broad pointed folds in targets 05 and 06. The sheath should remain readable through a complete stride.

2. **Restore the fitted back and shoulder structure.** Compare `final-proofs/reverse.png` and `final-canvas/05.jpg, 09.jpg` with targets 05 and 09. The section between the armholes and waist reads as a single rounded mass with an abrupt horizontal pinch. Shape separate shoulder-blade planes and taper the side-back panels into the waist. Keep the approved volume at the front. During `duel/030–032`, a bright dotted vertical line appears down the upper back, especially in 031. Check adjoining panel edges and weights through that twist so they stay closed and consistently shaded.

3. **Refine the cheek, jaw and eye planes together.** In `final-proofs/portrait.png, quarter.png`, the cheek projects beside the mouth and hollows abruptly above a short, squared chin. The eyes are very horizontal with a dark continuous upper edge. The sheet has a gentler cheek-to-chin taper and more lifted outer lids. Soften the hollow, narrow and round the chin corners, lift the outer lids slightly and check the iris alignment from the front. Verify in `final-canvas/front.jpg` lighting, where the lower-face shadow is strongest.

4. **Give the hands more volume and animate the wrists by action.** The hands look short relative to the forearm in `final-proofs/silhouette.png`. In `walk-run/022, 025, 039–044` the wrists droop and both hands reach forward with the same hooked fingers during the jump. The near hand also looks wafer-thin against the tabletop in `final-canvas/07.jpg`. Broaden the palm and thumb base, add knuckle depth, then use a loose running curl and staggered jump hands with the wrists closer to the forearm line. Preserve the clear shield spread.

5. **Restore the swept hairline and free cheek curls.** The fringe forms several blunt overlapping blocks above the eyebrows in `final-proofs/portrait.png, quarter.png`. In `side.png` and `final-canvas/profile.jpg`, a nearly straight lock lies over the cheek and obscures the eye. Consolidate the fringe into a dominant asymmetric sweep and bend each lock away from the face before tapering inward. The reference leaves a visible gap at the jaw, particularly in targets 01 and 09. Keep the existing braid motion.

6. **Blend the weapon transitions.** In `aim/023–024` and `039–040`, the low arm becomes fully extended with the pistol in one sampled interval. In `duel/022–023` the relaxed hand similarly becomes a raised sword grip. Bring the shoulder forward first, follow with the elbow and close the hand around the grip as the weapon appears. Preserve the attack timing. This is a visible pose transition issue. The frames alone cannot establish its implementation cause.

7. **Correct boot contact over the gold floor marking.** In `walk-run/022` the leading boot disappears up to the ankle band and in 023 the trailing leg ends against the gold surface. Compare the exposed boot in 025. Check the marking's visible surface against the foot contact plane and keep the sole above it throughout stance and push-off. This is a separate gameplay contact issue and did not lower the anatomy or skin deformation scores.
