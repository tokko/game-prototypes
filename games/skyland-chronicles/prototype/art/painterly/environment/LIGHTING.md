# Skyland lighting

Astra High and Neon High evaluated the ten painterly targets. Both recommended art-directed key, sky fill and depth separation first, then local bounce from visible sources. The browser build combines analytic exponential height scattering, depth-limited contact occlusion, shader-driven bloom and a small pool of moving local lights. The desktop storm square adds short screen-space reflections. The phone preset uses three local lights, a 1024² shadow map, six contact samples, no MSAA on the scene buffer, and quarter-resolution bloom.

| Target | Placement and treatment |
| --- | --- |
| Skyway breakout | Keep the tram frame dark against peach clouds. Use a white-blue rail core and restrained bloom. Place the visible haze below the track so it keeps its silhouette. |
| Satellite overlook | Backlight the floating hull against the apricot horizon. Separate the city, far islands and cloud decks in depth. Keep the cyan geyser dominant over darker blue water. |
| Chute interchange | Keep separate amber and cyan pools at the drum rims. Preserve the dark stone between them. The Blender trim retains the original openings, and particles and translucent light stay inside each shaft. |
| Fungus thoroughfare | Warm tavern lamps lead against cool fungal spill. Let succeeding arches fade, with subdued cyan fill and a clear dry road. |
| Crossing of the caves | Use a darker back wall, a small source near the crossing, a clean weapon and character rim, and low atmospheric density around the combat plane. |
| Stardust Mansion | Keep the amber practicals and violet recesses distinct. Use ward and spell light for short cool accents. Keep clear silhouettes on the stairs. |
| Café stakeout | Matte blue-violet stone and shaded cloth under the canopy. Amber from the windows and door gives the street a focal point. Match sunset direction to the sky and reserve brass highlights for small fittings. |
| Rain on the Barrier | Treat the overhead impacts as the cyan focal point. Keep the sheltered street dry and let the warm street lamps show through. |
| Edge Square | Put wetness on the exposed low flagstones. The arcade and compass center stay clear. Add broken reflections and a cool dragon rim against a dark cloud layer. |
| The Pioneer | Reuse the dry square and compass with low warm sun, cool lavender fill and a clean silhouette on the sail. |

The recommended next fidelity work is selective architectural shadow proxies and baked indirect light per kit. The desktop effects have mobile fallbacks. Reflection rays are limited to exposed plaza paving in storm weather, and walking back toward the covered street restores the Barrier lighting.

- Art direction for sky, haze and lighting from [Sucker Punch’s Ghost of Tsushima presentation](https://advances.realtimerendering.com/s2021/jpatry_advances2021/index.html).
- Single-scattering and layered density references from [Frostbite’s volumetric lighting presentation](https://www.advances.realtimerendering.com/s2015/index.html) and [Guerrilla’s Nubis presentation](https://www.guerrilla-games.com/read/nubis-authoring-real-time-volumetric-cloudscapes-with-the-decima-engine).
- Wet porous stone and water film from [Sébastien Lagarde’s wet-surface treatment](https://seblagarde.wordpress.com/2013/04/14/water-drop-3b-physically-based-wet-surfaces/).
- Indirect bounce and emissive light hierarchy from [Epic’s Lumen technical overview](https://www.unrealengine.com/tech-blog/unreal-engine-5-goes-all-in-on-dynamic-global-illumination-with-lumen).
