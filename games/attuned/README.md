# Attuned: Wolf of Carrow Vale

A party RPG prototype in Three.js, in the spirit of Dragon Age: Origins. You are Varn, a white wolf mage who changes element at will. Borran the minotaur (Fire, shield), Ysra the naga (Tide) and Hernshaw the heron (Life and Death, healer) travel with you.

## Start

- **PC:** double-click `Play Attuned.cmd`. It opens http://localhost:8130. It needs Node.js.
- **Phone:** start it on the PC, then open the address that the black window prints, on the same Wi-Fi. Hold the phone sideways. Windows may ask once whether Node may use the network.
- `?tier=low`, `?tier=medium` or `?tier=high` after the address sets the picture quality.

## Controls

| PC | |
|---|---|
| W A S D, mouse | move, aim; hold the left button to attack |
| Right drag, wheel | turn and zoom |
| Q E R T F | Frost, Fire, Storm, Stone, Void (wolf); Q is the signature of a companion |
| 1 2 3 4 | spells; slot 4 is always the mobility spell |
| Left Shift | hold the ward: 2 mana per point of health it absorbs |
| Middle button or B | call Borran's Bulwark: 0.25 mana per point of damage |
| Z X C V | take control of wolf, minotaur, naga, heron |
| Tab | plant or leave the ritual circle; 1 to 4 add up to five sigils, then draw with the mouse |
| Space | pause and give orders |
| G, M, H, Esc | interact, map, help, menu |

On the phone: left thumb moves, buttons cast (drag to aim), flick the ring to attune, and a two-finger tap pauses. The help page in the game lists everything.

## What is in it

- One finished region, Lingmoor, with two fights: the camp at the Wether Gate, and a harder one on the birch road with a Brute and a Ritualist.
- All 32 spells and the three signatures, 21 reactions between elements, wards, and rituals with 20 outcomes and six drawn shapes.
- The other six regions are only rough shapes in the distance. Their enemies, the four anchors and the final boss are in the data but do not run.

## Where things are

`DESIGN.md` rules and the user's requirements, `VISUAL.md` look, `TECH.md` and `ARCHITECTURE.md` how it is built, `WORKING.md` status and open points, `reviews/` verdicts of the visual judge, `reference/` character sheets and concept pictures.

Checks: `node --test "tests/**/*.test.mjs"`, `node tools/check.mjs`, and `node tools/capture.mjs` for pictures of any scene (`--software` draws without the graphics card).
