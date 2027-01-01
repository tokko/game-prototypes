# Kyra locomotion

The idle, comparison walk, jog, and sprint are adapted from [Quaternius Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html), Standard v2, under [CC0 1.0](https://quaternius.itch.io/universal-animation-library). The runtime ships the retargeted joints only. The original source asset was the in-place `UAL1_Standard.glb` from the [byte-identical release mirror](https://github.com/WaviestSun/atelier-packs/releases/tag/characters-1), SHA-256 `69591853d817488edaa8fd9bf8fc1d821eaeaf789f8627b3cd23b41c4ed67997`.

Run `blender --background --factory-startup --python retarget.py -- UAL1_Standard.glb`, then `blender --background --factory-startup --python heel_walk.py` to rebuild `locomotion.js`.

The default walk is an authored gait baked separately for the original and fitted rigs. The fitted cycle covers 1.55 m of movement. The forefoot rolls around the raised toe while the other heel receives weight. The pelvis shifts over the support leg, and the rib cage and arms counter-rotate. The bake solves both leg chains against the exported soles and leaves the gameplay root at floor height. The controller advances the gait by distance travelled and blends with the original idle, jog, sprint, and timed action tracks.
