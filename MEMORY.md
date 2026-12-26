# MEMORY.md — Hero Kai: Sanctuary of the Kind Heart (v6.0 Batch 2A)

- **Exact Resume Pointer**: **v6.0 Batch 2A Complete (Engine First — zero quota)** — Multi-Map `MAPS` architecture (`royal_causeway` 1-lane + `sanctuary_valley` 2-lane `5120×2880` 2×2 viewport-culled WebP tiles), `#map-row` selector with auto-select for `3v5`/`4v5`, toggleable `0.85×`/`1×` tactical camera zoom (`#btn-zoom-quick` / `Q` hotkey), multi-map `TERRAIN_PROFILES` (`js/terrain.js`), N-ally squad architecture (`js/squad.js`) with **Sage Lin** (`support`), **Ironwood** (`tank`), and **Sunpetal** (`marksman`) role kits + `3v5 · Vanguard` & `4v5 · Grand Alliance`, per-lane sequential tower progression locks, multi-lane minion waves, dynamic `#partner-hud-list` across 3 viewports, and 8 drop-in placeholder WebP assets.
- **Next Step — v6.0 Batch 2B (Art Drop-In After Quota Reset, ~4h from 2026-12-26T11:49Z)**: Replace these 8 exact files via `image-generator` (ZERO code changes needed!):
  1. `assets/webp/MAP_VALLEY_TL_2560x1440.webp`, `TR`, `BL`, `BR` (4× `2560×1440` painted 2-lane valley tiles, aligned to `TERRAIN_PROFILES.sanctuary_valley`)
  2. `assets/webp/CUSTOM_29_Ironwood_Tank_4x4.webp` (`768×768` RGBA, BFS-stripped & scale-locked to `CUSTOM_19` 2.0H chibi)
  3. `assets/webp/CUSTOM_30_Sunpetal_Archer_4x4.webp` (`768×768` RGBA, BFS-stripped & scale-locked to `CUSTOM_19` 2.0H chibi)
  4. `assets/webp/PORTRAIT_08_IronwoodTank_Ult.webp`, `PORTRAIT_09_SunpetalArcher_Ult.webp` (`512×256` RGB 4.0H comic Ult cut-ins)
- **v6.0 Batch 1 Baseline**: Active Dual-Ult `VS` Clash + Playable `CLASH BREAK!!`, Co-Op Twin-Ult (`CO-OP!` / `TWIN BLOOM!!`), Manga Comic FX (`js/combat.js`), Extended Statuses & 4 Elemental Reactions, Live `#kai-status-tray` & `#clash-prompt-pill`, 7 Web Audio SFX, 20 EN/ZH keys + 2 `SKILL_GUIDE` cards.
- **v5.1 Baseline**: Twin 2.0H Chibi **Sage Lin** (`CUSTOM_28` v2, `88×88`) + HUD Strip Relocation.
- **Bug King Canon Lock**: Default Void Bug King = bare black-obsidian carapace + dark glossy obsidian eyes (`CUSTOM_04` + `PORTRAIT_02`). `CUSTOM_16` = **Abyssal Phantom Lord** (`phantom`, `nativeFacing: -1`, `PORTRAIT_07`).
- **JS Modules (7)**: `js/data.js`, `js/audio.js`, `js/terrain.js`, `js/banners.js`, `js/combat.js`, `js/squad.js`, `js/engine.js`.
- **Dead Ends / Do-Not-Repeat**: (1) In NumPy BFS luminance math, cast RGB to `np.int32` (never `np.int16`). (2) `image-generator` hit HTTP 429 on 2026-12-26T11:49Z; build engine + drop-in placeholders first when quota-limited.
- **GitHub Target**: `https://github.com/avescheong/Hero_Kai_MLBB_Purification_Defense.git` (`main` -> GitHub Pages root).
