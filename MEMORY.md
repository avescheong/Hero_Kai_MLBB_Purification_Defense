# MEMORY.md — Hero Kai: Sanctuary of the Kind Heart (v6.1)

- **Exact Resume Pointer**: **v6.1.1 Complete** — Fixed Sanctuary Valley mid-frame scanout flicker by removing `desynchronized: true` from `canvas.getContext("2d", { alpha: false })`, upgrading `WORLD.tiles` rendering to integer-aligned 9-arg source-cropped `drawImage`, removing redundant `clearRect()`, and adding `?v=6.1.1` version-locking query strings to `css/theme.css` and all 7 `js/*.js` tags in `index.html`. Builds on v6.1 (`Q` Bloom, `X` Zoom, `venom` & `storm` kings, `2v7`/`4v7`, redesigned Sanctuary menus, clean skill wheel). Verified at Colossus Pit 4-tile intersection `(2560, 1440)` under heavy combat with 0 seams, 0 dark-green quadrant flashes, 0 console/page errors.
- **Next Step — v6.0 Batch 2B (Art Drop-In After Quota Reset, ~4h from 2026-12-26T11:49Z)**: Replace these 12 exact files via `image-generator` (ZERO code changes needed!):
  1. `assets/webp/MAP_VALLEY_TL_2560x1440.webp`, `TR`, `BL`, `BR` (4× `2560×1440` painted 2-lane valley tiles, aligned to `TERRAIN_PROFILES.sanctuary_valley`)
  2. `assets/webp/CUSTOM_29_Ironwood_Tank_4x4.webp` (`768×768` RGBA, BFS-stripped & scale-locked to `CUSTOM_19` 2.0H chibi)
  3. `assets/webp/CUSTOM_30_Sunpetal_Archer_4x4.webp` (`768×768` RGBA, BFS-stripped & scale-locked to `CUSTOM_19` 2.0H chibi)
  4. `assets/webp/PORTRAIT_08_IronwoodTank_Ult.webp`, `PORTRAIT_09_SunpetalArcher_Ult.webp` (`512×256` RGB 4.0H comic Ult cut-ins)
  5. `assets/webp/CUSTOM_31_Venom_Stag_King_4x4.webp` (`768×768` RGBA, BFS-stripped toxic lime stag beetle boss)
  6. `assets/webp/CUSTOM_32_Storm_Tempest_King_4x4.webp` (`768×768` RGBA, BFS-stripped electric storm gold boss)
  7. `assets/webp/PORTRAIT_10_VenomKing_Ult.webp`, `PORTRAIT_11_StormKing_Ult.webp` (`512×256` RGB 4.0H comic Ult cut-ins)
- **v6.0 Batch 2A Baseline**: Multi-Map `MAPS` (`royal_causeway` 1-lane + `sanctuary_valley` 2-lane `5120×2880`), N-ally squad architecture (`js/squad.js`), per-lane sequential tower locks, multi-lane minion waves, `0.85×`/`1×` tactical camera zoom.
- **v6.0 Batch 1 Baseline**: Active Dual-Ult `VS` Clash + Playable `CLASH BREAK!!`, Co-Op Twin-Ult (`CO-OP!` / `TWIN BLOOM!!`), Manga Comic FX (`js/combat.js`), Extended Statuses & 4 Elemental Reactions, Live `#kai-status-tray` & `#clash-prompt-pill`, 7 Web Audio SFX, 20 EN/ZH keys + 2 `SKILL_GUIDE` cards.
- **v5.1 Baseline**: Twin 2.0H Chibi **Sage Lin** (`CUSTOM_28` v2, `88×88`) + HUD Strip Relocation.
- **Bug King Canon Lock**: Default Void Bug King = bare black-obsidian carapace + dark glossy obsidian eyes (`CUSTOM_04` + `PORTRAIT_02`). `CUSTOM_16` = **Abyssal Phantom Lord** (`phantom`, `nativeFacing: -1`, `PORTRAIT_07`).
- **JS Modules (7)**: `js/data.js`, `js/audio.js`, `js/terrain.js`, `js/banners.js`, `js/combat.js`, `js/squad.js`, `js/engine.js`.
- **Dead Ends / Do-Not-Repeat**: (1) In NumPy BFS luminance math, cast RGB to `np.int32` (never `np.int16`). (2) `image-generator` hit HTTP 429 on 2026-12-26T11:49Z; build engine + drop-in placeholders first when quota-limited. (3) In `openBattleSetupFromPause()`, open `#start-dialog` BEFORE closing `#pause-dialog` so `resumeIfNoModal` stays paused, and snapshot/restore setup state when resuming mid-game. (4) Never enable `desynchronized: true` on 2D Canvas with multi-tile backdrops or DOM overlays — bypasses double-buffering and causes mid-frame front-buffer scanout flicker (missing quadrants/entities).
- **GitHub Target**: `https://github.com/avescheong/Hero_Kai_MLBB_Purification_Defense.git` (`main` -> GitHub Pages root).
