# Arcane Duel presentation handoff

The standalone browser entry is `../index.html`. It imports Three.js 0.187.0 through the repository's existing jsDelivr import-map pattern and composes `createWorld`/`stepWorld` with the melee, magic, and life domains from `src/main.js`.

The presentation module builds the open octagonal slate arena, subdued gold floor markings, surrounding stone ground, broken observatory arches, bronze astrolabe, and right-side telescope/dome silhouette. It follows both fighters with an offset third-person camera and keeps the three defense lines, attack cue, visible opportunity, health-bar-free mana and ammunition, held runes, wound feedback, and surrender choices on the HUD. A pointer-adjacent aim pip shows the same nearest anatomical zone passed into combat, bright over the opponent and dim outside its projected silhouette. Short mouse taps become buffered attacks. Keyboard input supports camera-relative movement, line selection, physical block, ward, rune taps, hold-and-release combinations, aimed counters and anatomical targets, pistol, reload, riposte/counterattack, surrender choices, and a fresh restart.

`src/hero-model.js` supplies the skinned adult heroine and matching animation clips. The presenter blends its idle, walk, sword attack, block, spell, and pistol clips with simulation time. A compact articulated fallback remains available if the local model downloads fail. The runtime enemy uses `assets/fullplate-knight.glb` and its included idle and walk clips, with attached sword and buckler and a small red sleeve/tabard accent. Procedural shapes supply the pistol, observatory, magic orb, ward, projectile trails, and impact marks.

## Runtime asset licenses

- `assets/hero/base/`, `assets/hero/hair/`, and `assets/hero/outfit/` contain selected Quaternius Standard GLTF files and required sidecar data and textures. `assets/hero/LICENSE-base.txt` and `assets/hero/LICENSE-outfit.txt` retain their CC0 notices.
- `assets/hero/motion/UAL1_Standard.glb` and `UAL2_Standard.glb` provide the CC0 in-place sword, walk, block, held-spell, and pistol animation clips. `assets/hero/LICENSE-motion.txt` retains the CC0 notice.
- `assets/fullplate-knight.glb` is Luana Coppio's free Fullplate Armor Knight download. `assets/fullplate-knight-source.txt` preserves its credit for the CC0 armor photograph by Petr Kratochvil.
- The game uses an original procedural flintlock model. The separate OpenGameArt Blender pistol source and KayKit CC0 environment packs remain staged research candidates and are not runtime dependencies.

Three.js and the Google font stylesheet need internet access in this plain static prototype, matching existing repository entries. No game has been registered with the shared site.

## Development captures and limits

The coordinator captured these normal Edge frames to review the visible flows against the supplied references. The soldier mesh was corrected before this capture set:

`L:\Work\ai_projects\game-prototypes-staging\arcane-duel-browser\22-arena-verified.png`

`L:\Work\ai_projects\game-prototypes-staging\arcane-duel-browser\23-cantrip-verified.png`

`L:\Work\ai_projects\game-prototypes-staging\arcane-duel-browser\24-ward-verified.png`

`L:\Work\ai_projects\game-prototypes-staging\arcane-duel-browser\25-held-spell-verified.png`

`L:\Work\ai_projects\game-prototypes-staging\arcane-duel-browser\26-pistol-verified.png`

`L:\Work\ai_projects\game-prototypes-staging\arcane-duel-browser\27-riposte-verified.png`

Those frames showed the intended interface and core action feedback; `22-bilateral-soldier.png` documents the repaired fullplate silhouette. The presentation now collapses severed branches on both loaded rigs, and freezes terminal actors into visible fallen or kneeling poses. The soldier surrenders with a lowered, grounded weapon. The latest browser captures do not include these injury and terminal states, so their visual appearance remains pending an in-browser review. Astra's earlier visual review noted remaining gaps against the references in character and arena fidelity. Combat-domain inline checks and the coordinator's separate integrated checks provide mechanical evidence for those behaviors.
