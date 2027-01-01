# Arcane Duel motion and character downloads

Downloaded the four free Quaternius Standard archives through their official itch.io flow. No payment, account, or paid/source tier was used. The original ZIPs and extracted files are staged outside the repository at:

`L:\Work\ai_projects\game-prototypes-staging\arcane-duel-motion-downloads`

The archives have valid ZIP signatures and extracted successfully. Source pages describe these releases as free Standard packs; the included license files identify CC0 1.0 Universal.

| Pack | Official source | Archive | Bytes | Included license |
|---|---|---|---:|---|
| Universal Base Characters | [itch.io download](https://quaternius.itch.io/universal-base-characters/purchase), [publisher CC0 page](https://quaternius.com/packs/universalbasecharacters.html) | `universal-base-characters.zip` | 128,968,391 | `universal-base-characters\Universal Base Characters[Standard]\License_Standard.txt` |
| Modular Character Outfits - Fantasy | [itch.io download](https://quaternius.itch.io/modular-character-outfits-fantasy/purchase), [publisher CC0 page](https://quaternius.com/packs/modularcharacteroutfitsfantasy.html) | `modular-character-outfits-fantasy.zip` | 294,347,394 | `modular-character-outfits-fantasy\Modular Character Outfits - Fantasy[Standard]\License_Standard.txt` |
| Universal Animation Library | [itch.io download](https://quaternius.itch.io/universal-animation-library/purchase), [publisher CC0 page](https://quaternius.com/packs/universalanimationlibrary.html) | `universal-animation-library.zip` | 15,904,933 | `universal-animation-library\Universal Animation Library[Standard]\License.txt` |
| Universal Animation Library 2 | [itch.io download](https://quaternius.itch.io/universal-animation-library-2/purchase), [publisher CC0 page](https://quaternius.itch.io/universal-animation-library-2) | `universal-animation-library-2.zip` | 18,735,003 | `universal-animation-library-2\Universal Animation Library 2[Standard]\License.txt` |

## Compatible asset paths and observed clip names

Paths below are relative to the staging root. Keep each glTF's sidecars alongside it; the base character and outfit formats use external `.bin` and texture files. The animation `.glb` files are self-contained.

- Female base: `universal-base-characters\Universal Base Characters[Standard]\Base Characters\Godot - UE\Superhero_Female_FullBody.gltf`; its same-directory `.bin` and textures are required. The package offers two bases (female and male) and hairstyles; this Standard character reads as a superhero base rather than the finished purple-and-gold duelist.
- Female Ranger outfit pieces: `modular-character-outfits-fantasy\Modular Character Outfits - Fantasy[Standard]\Exports\glTF (Godot-Unreal)\Modular Parts\Female_Ranger_Body.gltf`, `Female_Ranger_Arms.gltf`, `Female_Ranger_Legs.gltf`, and `Female_Ranger_Feet.gltf`, with matching `.bin` and textures. The free tier includes Ranger and Peasant outfit selections, not the full paid/source wardrobe.
- UAL1 in-place Godot/Unreal bundle: `universal-animation-library\Universal Animation Library[Standard]\Unreal-Godot\UAL1_Standard.glb` (7,618,436 bytes). Embedded animation names observed from the GLB: `Sword_Idle`, `Sword_Attack`, `Walk_Loop`, `Walk_Formal_Loop`, `Roll`, `Hit_Chest`, `Hit_Head`, `Death01`, `Spell_Simple_Enter`, `Spell_Simple_Idle_Loop`, `Spell_Simple_Exit`, `Spell_Simple_Shoot`, `Pistol_Idle_Loop`, `Pistol_Aim_Up`, `Pistol_Aim_Neutral`, `Pistol_Aim_Down`, `Pistol_Shoot`, and `Pistol_Reload`.
- UAL2 in-place Godot/Unreal bundle: `universal-animation-library-2\Universal Animation Library 2[Standard]\Unreal-Godot\UAL2_Standard.glb` (8,091,444 bytes). Embedded names observed: `Sword_Regular_A`, `Sword_Regular_B`, `Sword_Regular_C`, `Sword_Regular_A_Rec`, `Sword_Regular_B_Rec`, `Sword_Regular_Combo`, `Sword_Block`, `Sword_Dash`, `Idle_Shield_Loop`, `Shield_OneShot`, `Idle_Shield_Break`, and `Hit_Knockback`.

I inspected GLB node names, container structure, archive presence, and glTF external references. I did not import these files into the game or verify playback, retargeting, deformation, scale, or weapon grip. In-place tracks should fit a code-owned combat timing loop after rig compatibility is checked. The UAL2 Standard bundle also includes `Mannequin_F.glb`, a Unity FBX export, and a separate `*_RM` root-motion GLB; use the in-place track bundle above for code-owned travel.

## Download route and failures

Each archive came from a fresh anonymous GET of the official `/purchase` page, followed by the site's zero-price “No thanks” flow to retrieve the Standard upload. The signed CDN URL was temporary. An initial request used the wrong generic endpoint and returned 404; no files were obtained through that attempt. The creator-scoped endpoint and file-selection route succeeded for all four packs. One intermediate failed retry left a temporary zero-byte outfit file locked during the active download; the completed file is the 294,347,394-byte ZIP listed above. No zero-byte archive remains.
