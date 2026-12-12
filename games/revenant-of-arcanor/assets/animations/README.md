# Character motion

The actor animations use Quaternius’s [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html), retargeted and distributed by [KinemIQ in its v1.0 GLB pack](https://github.com/Kinemiq/free-game-animations/releases/tag/v1.0). Both sources release the motion under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).

The source archive is `KinemIQ_Free_Animations_CC0_GLB.zip`, SHA-256 `64CA5AB4A92C9DA079C5E88CA509391B0A58A24CCF2A1307B16E2F0FC6B23FFC`.

| In-game state | Source GLB | Adaptation |
| --- | --- | --- |
| Idle | `Idle_with_a_sword.glb` | Loop in a guarded stance |
| Walk | `Walk_forwards.glb` | In-place loop with softened seam |
| Attack | `Sword_slash.glb` | In-place diagonal strike |
| Cast | `Action_interact.glb` | Left-hand reach from the guarded stance |
| Hit | `Hit_to_the_chest.glb` | Recoil offset on the guarded stance |
| Fall | `Death_fall_backwards.glb` | Backward fall entered from the guarded stance |

`quaternius.js` contains uniformly sampled local rotations for thirteen pivots. The conversion collapses intermediate joints and remaps the limb and wrist axes to the game rigs. The stored rotations are signed 16-bit little-endian quaternions in XYZW order, scaled by 32767 and Base64-encoded. The game positions the actor and supplies action progress.
