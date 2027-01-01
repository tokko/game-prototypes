# Golden Cove oyster diver

The game uses the four actions in the [Moss and H3 motion study](../oyster-diver-moss/). The [turnaround](Turnaround.png) and the hair, skin and tricot samples came from Moss Image SFT. The [game views](Game-Turnaround.jpg) use the skinned Three.js character under studio lighting. The game adds the mask and harvest bag during a shift.

The [360° video](Diver-360.mp4) pairs the full model with a closer look at the hair. The [gameplay captures](In-Game.jpg) show the four actions with the HUD hidden. Underwater, the game samples the strand color for a small amount of transmitted daylight. This fades out at night and on land.

## Material maps

The [map archive](Diver-Maps.zip) contains the original Moss samples and exported textures. Open [the material board](Materials.jpg) to compare representative details. The skin color combines the registered MPFB diffuse with freckle detail from the Moss scan. The fabric uses the tricot sample with raised borders in the actual swimsuit UV islands. The hair atlas uses eight strips cut from the blonde sample, graded from brown roots to pale tips, with varying opacity.

* Base color uses sRGB. Strand opacity is also in the hair color texture’s alpha channel.
* Tangent normals, roughness, ambient occlusion, height and opacity are linear data. They are derived from the samples and geometry. Roughness is an artistic estimate.
* Each ORM texture packs ambient occlusion in red, roughness in green and zero metalness in blue. The asset sets metallic strength to zero for all four materials.
* The game uses the embedded base color, normal and ORM textures. Height and separate grayscale layers are provided for editing. UV wireframes come from the actual mesh triangles. The overlapping hair strips share atlas space.

## Editable character

Open [Oyster-Diver-Cove.blend](Oyster-Diver-Cove.blend) in Blender 5.3 with Material Preview. The timeline plays Idle, Walk, Swim and Collect at 30 fps. The NLA strips bind each action to the original armature and a second slot for the hair. Breeze and Eddies move the strands. Buoyancy lifts them during underwater motion. The guide curves in the hidden rest-pose collection are separate from the editable card mesh.

The body, eyes and baseline skin use [MakeHuman materials](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md). The fitted and recolored swimwear adapts Elvaerwyn’s CC BY [All Tied Up Bikini](https://static.makehumancommunity.org/assets/assetpacks/underwear03.html). The original Long01 hair has been replaced.
