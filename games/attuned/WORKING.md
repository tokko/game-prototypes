# Attuned: working notes

Started 2026-12-31, unattended overnight build for the user. Status: playable, stopped at the quota reset, 2027-01-01 04:00 local time, waiting for the user to play it.

| Step | Owner | Output | State |
|---|---|---|---|
| Design rules | Opus | `DESIGN.md` | done |
| Visual spec, phone HUD, shot list | Fable, xhigh | `VISUAL.md` | done |
| Ten concept screenshots | Codex imagegen | `reference/shots/01` to `08` | 8 of 10. Codex hit its usage limit; it resets 2027-01-06 04:13 |
| Screenshot judging | fresh Fable, xhigh | `reference/shots/verdict-1.md` | one round: 06 accepted, seven rejected for single points (mostly the minotaur's horns), 09 and 10 missing |
| Technical spec and architecture | Opus | `TECH.md`, `ARCHITECTURE.md` | done, 49 critic issues worked in |
| Build, playable slice | packages P01 to P08 | code | done |
| Companions, rituals, sound | twelve parallel parts, then join, judge, polish | code | done |
| Visual judging of the running game | fresh Fable, xhigh | `reviews/companions.md` | 44 of 100 before the last fixes; not judged again since |
| Other six regions, anchors, boss, story | P09, rest of P10, P14, P16 | code | not started, by the user's choice |

## State at the wrap-up, 2027-01-01 04:00

Start and controls: `README.md`. Pictures: `reviews/final-2027-01-01/`.

**Checked**
- All tests pass and `tools/check.mjs` is ok (20.85 of 24 MB).
- On the RTX 3090, 03:45, automatic quality: 57 to 59 frames per second while walking and while all four heroes cast, no errors. The later changes (slope limit, companions setting out) were only run in software.
- Played with real keys and mouse, in software at about 6 frames per second: title, walking, the gate fight won, all four heroes, every spell, ward, Bulwark, pause with orders, two drawn rituals.
- Phone layout at 844 x 390 in desktop Chrome: stick, attack, ward, attunement flick and all four spell buttons.

**Not checked**
- A real phone. Sound by ear. Drawing by hand. How the fights feel to a person.
- The walk to the second fight: it was played after a jump with a developer command, and the Ritualist was still standing when the script ended. The headless tests win it.

**Known faults**
- Both fights are easy; nobody has fallen in any test run. Enemy numbers are in `src/data/encounters.js` and `src/data/actors.js`.
- Big fights are hard to read where many effects overlap; one frame was almost white.
- The thrown boulder breaks up into brush marks right after release. Likely cause: the see-through rule in `src/render/paint.js` (`FRAGMENT_FADE`) treats it as something in front of the hero.
- Quakestep is pale in flight. In a small window the ritual panel covers part of the circle. Ysra's tail has a small crease a third of the way down.
- Close-up scenes in `src/dev/scenes.js` (`closeUp`) cut off the companions' heads, so their faces have not been judged against the sheets.
- The stones of Hark Ridge have no colliders (region not in play).

**Next, in this order:** the user plays it; then a fresh judge on the real card; then balance and the faults above; then the other regions.

**Open for after 2027-01-06:** generate 09 and 10 and redo 01 to 05, 07 and 08 with the prompt corrections at the end of `VISUAL.md` 16. Command per shot: `bash tools/imagegen.sh reference/shots/prompts/NN-name.md reference/shots/NN-name.png <sheets named in the prompt>`. The redo rounds did not run on 2026-12-31 because the planning script compared shot numbers in two formats; the missing quota would have stopped them anyway.

## Standing rules

- Work only inside `games/attuned/`. The rest of this repository has other people's uncommitted work. Commit to the side branch `all-prototypes`. Every push to `main` deploys the public website, and the repository itself is public, so push to `main` only when the user asks to publish.
- The user's choices are binding: Fable xhigh for the visual spec and as visual judge, Opus for the technical spec and architecture, Codex imagegen for pictures.
- Visual work is accepted by looking at frames from the running game, on a desktop and on a phone viewport.
- Close every browser and server you start.

## Later requirements

- 2026-12-31 17:20, user: spells of different attunements must offer synergies (frost and impact shatter, wet and lightning fork, "be creative"), every attunement needs a mobility spell that makes sense, and the wolf can combine his own spells by dancing between attunements. In `DESIGN.md` as requirements 17 to 19. The planning run was restarted for it.
- 2026-12-31 17:22, user: the naga needs a physical constrict that immobilises her, incapacitates one enemy and deals periodic crushing damage. Requirement 20. Planning restarted again.
- 2026-12-31 17:25, user: the naga is life (venom) and death, two sides of the same coin, so that the group has healing. Requirement 21. Planning restarted again.
- 2026-12-31 17:28, user: invent a fourth animal companion with a complementary attunement and spell set, with a more primitive placeholder avatar. Requirement 22: the heron, Tide.
- 2026-12-31 17:31, user: the naga and the heron swap attunements and the venom aspect goes, since nagas are water creatures. Naga: Tide, keeps Constrict. Heron: life and death. This replaces the venom in requirement 21; see requirements 21 to 23. The heron's sheet was repainted; the tide version is in `reference/superseded/`.
- 2027-01-01 01:36, user: keep going until the reset, then wrap up. Finish the spells and models of the companions rather than adding fights and landscape; one or two fights are enough. Right after: go on with the rest if time is left over.
- 2027-01-01 01:00, user: this takes too long for a prototype. Since then: into the running game first, one review by playing it, no double review rounds per part.

## Lessons

- Put a part in the running game before reviewing it. Most of the faults of the night (an invisible naga, a black Bulwark, a blocked path at the start) only showed there.
- When the graphics card is taken, `tools/capture.mjs --software` draws the real shaders on the processor.
- Walk away from the start in several directions after any change of terrain or companions; `tests/ai/march.test.mjs` does it without graphics.

## Facts

- Character sources: `L:/Work/ai_projects/asset-pipeline/candidates/elemental-sorcerers-20261231/{werewolf/Werewolf,minotaur/Minotaur,naga/Naga}.blend`, about 92k, 102k and 99k triangles, 99, 98 and 207 bones, three materials each with 2K BaseColor, Normal and Mask maps in `tex/`. They export to GLB. They hold no animation clips. Read-only: export copies, never save over them.
- Blender: `C:/blender/blender-5.3.1-windows-x64/blender.exe`, runs in the background.
- `tools/imagegen.sh <prompt.md> <out.png> [refs]` makes one picture through Codex in 75 to 150 s.
- Browser for testing: `%LOCALAPPDATA%/Google/Chrome/Application/chrome.exe` or Edge, driven by `playwright-core`.
