# Arcane Duel prop download staging

Downloaded and validated originals are staged outside the repository at:

`L:\Work\ai_projects\game-prototypes-staging\arcane-duel-prop-downloads`

The source archives extract cleanly (ZIP local-header signature `50-4B-03-04`); the pistol file begins with the Blender signature `BLENDER`. No conversion or toolkit installation was performed.

## Downloads

| Staged source file | Source | Bytes | License |
|---|---|---:|---|
| `character-pack.zip` | [KayKit Character Pack Adventures 1.0, pinned source](https://codeload.github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0/zip/672074b73ba276876a19e8816ecdc5241817ab47) | 6,147,593 | CC0, confirmed by extracted `character-pack\KayKit-Character-Pack-Adventures-1.0-672074b73ba276876a19e8816ecdc5241817ab47\addons\kaykit_character_pack_adventures\LICENSE.txt` |
| `dungeon-pack.zip` | [KayKit Dungeon Remastered 1.0, pinned source](https://codeload.github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0/zip/b0ca9bd96a8072ab36a3a5464f00ed1e06a16d07) | 6,357,418 | CC0, confirmed by extracted `dungeon-pack\KayKit-Dungeon-Remastered-1.0-b0ca9bd96a8072ab36a3a5464f00ed1e06a16d07\addons\kaykit_dungeon_remastered\Assets\LICENSE.txt` |
| `FlintlockPistolWithFlint.blend` | [OpenGameArt direct download](https://opengameart.org/sites/default/files/FlintlockPistolWithFlint.blend) | 7,119,692 | CC0 source per approved source record |

## Compact GLB fallback candidates

Paths below are relative to the staging root.

- Hero: `character-pack\KayKit-Character-Pack-Adventures-1.0-672074b73ba276876a19e8816ecdc5241817ab47\addons\kaykit_character_pack_adventures\Characters\gltf\Knight.glb` (3,659,532 bytes).
- Enemy: `character-pack\KayKit-Character-Pack-Adventures-1.0-672074b73ba276876a19e8816ecdc5241817ab47\addons\kaykit_character_pack_adventures\Characters\gltf\Rogue.glb` (3,616,284 bytes).
- Arena doorway: `dungeon-pack\KayKit-Dungeon-Remastered-1.0-b0ca9bd96a8072ab36a3a5464f00ed1e06a16d07\addons\kaykit_dungeon_remastered\Assets\gltf\wall_doorway.glb` (100,596 bytes).
- Arched wall: `dungeon-pack\KayKit-Dungeon-Remastered-1.0-b0ca9bd96a8072ab36a3a5464f00ed1e06a16d07\addons\kaykit_dungeon_remastered\Assets\gltf\wall_arched.gltf.glb` (69,124 bytes).
- Sword-and-shield prop: `dungeon-pack\KayKit-Dungeon-Remastered-1.0-b0ca9bd96a8072ab36a3a5464f00ed1e06a16d07\addons\kaykit_dungeon_remastered\Assets\gltf\sword_shield.gltf.glb` (47,764 bytes).
- Pistol Blender source: `FlintlockPistolWithFlint.blend` (7,119,692 bytes).


## Additional official free-route candidate: Fullplate Armor Knight

The creator's official itch.io purchase page describes this pack as free with optional support (`min_price: 0`, `actual_price: 0`). The page's “No thanks, just take me to the downloads” route was attempted anonymously, but the purchase endpoint responded `{"errors":["Please select a valid payment method"]}`. No payment method or account was used, no asset was downloaded, and no staging files or clip inventory are available. Blocked by itch.io's current anonymous endpoint behavior; KayKit remains the usable staged fallback unless the official page flow becomes available.

Source: [Fullplate Armor Knight by Luana Coppio](https://magicalgothgirrl.itch.io/fullplate-armor-knight/purchase)

## Fullplate Armor Knight: official free download succeeded

Using the creator's itch.io page, a fresh anonymous cookie session, and the page's official CSRF-protected `download_url` then per-upload file endpoint (upload ID `3466192`), the free download completed without selecting a payment method or signing in.

- Source: [Fullplate Armor Knight by Luana Coppio](https://magicalgothgirrl.itch.io/fullplate-armor-knight)
- ZIP: `fullplate-knight.zip` (332,949 bytes), under the staging root. Validated as ZIP (`50-4B-03-04`) and extracted to `fullplate-knight\`.
- Rigged-character candidates: `fullplate-knight\knight\knight.glb` (138,244 bytes), `fullplate-knight\knight\knight.fbx` (216,412 bytes), and `fullplate-knight\knight\knight.blend` (927,988 bytes).
- Other files: `fullplate-knight\knight\texture_source.txt` (198 bytes) and one PNG image (size recorded in the extracted staging tree).
- Included attribution/license note `fullplate-knight\knight\texture_source.txt` says the knight armor is by Petr Kratochvil and identifies the source photo “Suit Of Armor” as Public Domain. Preserve this note with the asset.
- Animation clip inventory was not inspected in this download pass.

This provides an adult-proportioned alternative candidate to the KayKit fallback; no conversion or runtime changes were made.
