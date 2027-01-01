# Normal-input capture notes

Scouting notes for reproducing the eight visual references in the browser. The UI binds real keyboard, mouse and held-key input; no developer state changes are required. Existing baseline captures are `01-matched-line-parry.png` through `08-surrender-after-injury.png` in this folder. Their filenames describe intended moments, but do not by themselves prove the exact contact or projectile-intercept frame.

## Reference 05: held spell at medium range

1. Restart to restore the default duel. Let the soldier begin at medium range / approach; use `WASD` to adjust spacing if needed.
2. Put the mouse pointer over the soldier. The aim pip labels the anatomical zone when the pointer is over the target silhouette; the cursor position also supplies the spell aim point.
3. Hold `C`, press `1`, `2`, `3` in sequence, and keep holding `C`. The displayed runes should read `SPARK ◆ FORCE ◆ FROST`; the three-rune orb grows around the off hand. Capture while C is still held, before release, to retain the `HOLD` label and aim pip.
4. Release `C` to launch. Release clears the held combo and starts the cast if the action is available and mana is sufficient.

The combo accepts new presses while C is held and displays at most three runes. Avoid an extra rune press: current input appends to the prepared list, while the visible held recipe is capped at three.

## Matched line and riposte

At close range, watch the enemy's incoming line cue at the lock-on marker and select the matching defense with `←` (left), `↑` (high), or `→` (right). A correctly matched eligible guard automatically parries and opens a short slowed riposte window. Capture the blade contact for the parry frame, then press `X` while the `RIPOSTE` prompt is visible. The prompt/opportunity lasts about 0.85 seconds of real time; riposte requires the fighters within roughly 2.25 m. A generic click attacks; `Q` thrusts at the currently aimed zone.

## Other reference moments

- **Ward (03):** hold `Shift` to raise the off-hand ward; release after the incoming hit. It can cancel recovery, but not an already committed swing. Mana is consumed on absorbed impact. Space holds a physical block; it is separate from the ward.
- **Pistol (07):** point at the desired zone and press `F` once while the pistol is loaded and the hero can act. It fires from the off hand; press `R` after firing to reload. The HUD charge dot indicates loaded/spent state.
- **Counter (06):** wait for an enemy projectile to be visibly incoming, point into its trajectory and right-click (or press `E`) to send a counter projectile. Interception requires the two projectiles' paths to cross; a counter cast alone is not proof of an intercept. If a counter opportunity appears, `X` triggers its counterattack follow-up.
- **Surrender (08):** injure the soldier until his surrender behavior triggers while he remains conscious; then frame the yield pose and the `G ACCEPT · T EXECUTE` prompt. Press `G` or `T` only after capturing the choice. Injury and AI timing make this the least deterministic setup; reload/restart returns to the default duel.

## Current evidence and limits

Playwright 1.65.1 FFmpeg v1013 was installed with its own CLI; `ffmpeg-win64.exe` is present at `C:/Users/andre/AppData/Local/ms-playwright/ffmpeg-1013/ffmpeg-win64.exe`. No repository package or runtime files were changed for this download.

Existing images in this directory: `01-matched-line-parry.png`, `02-riposte-window.png`, `03-recovery-ward.png`, `04-cantrip-interrupt.png`, `05-held-spell-combo.png`, `06-counterspell-intercept.png`, `07-off-hand-pistol.png`, and `08-surrender-after-injury.png`. Related normal-browser captures are recorded in [visual-quality-roadmap.md](visual-quality-roadmap.md). This note was assembled from the current visible control bindings and gameplay input/state code; no new screenshots or live interaction were performed, to avoid competing with the concurrent visual capture session. Exact contact, impact, intercept and surrender evidence still needs visual confirmation in the relevant frame.
