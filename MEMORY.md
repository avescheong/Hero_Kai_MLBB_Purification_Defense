# MEMORY.md — Hero Kai: Sanctuary of the Kind Heart (v7.5.1)

- **Exact Resume Pointer**: **v7.5.1 Sakura Shrine 0-BG Modular Tilemap, 9-Slice Lego Builder, PixiJS v8 Shader Warmup & Rate-Limited Hit-Stop** built atop v7.3.0 & v6.8.1 (strict TypeScript, Vite 5 `base: './'`, PixiJS v8, 6 anti-hang guards, zero `@ts-nocheck`). `108 WebP + 2 MP3` in `public/assets/`, 19 `src/modules/`.
- **v7.5.1 Features Added**:
  1. **`sakura_shrine_modular` (`0-BG TILEMAP`) (`src/modules/tilemapEngine.ts`)**: Single-bake offscreen ground canvas (`bakeScale: 0.5`, 1 GPU draw call, zero legacy backdrop image / ~59 MB VRAM saved) stamping seamless `256×256` tiles and freely-rotated decals.
  2. **9-Slice Lego Builder & Sakura Blueprint (`src/modules/legoBuilder.ts`, `src/modules/sakuraLegoBlueprint.ts`)**: Scalable bridges, `~82–86°` courtyard walls/gates, riverbanks, and ridges with unified automatic colliders using **+36 WebP** assets (`20 LEGO_*.webp`, `4 TILE_*.webp`, `4 DECAL_*.webp`, `4 STRUCT_*.webp`, `4` new `PROP_*.webp`: `PROP_BAMBOO_GROVE`, `PROP_BOULDER_B`, `PROP_PINE_TREE`, `PROP_SAKURA_TREE_B`).
  3. **PixiJS v8 Shader Warmup & Staggered GPU Upload (`src/render/rendererPixi.ts`, `src/modules/pixiRenderAdapter.ts`)**: Pre-warms normal/additive/glow sprite and batched + `no-batch` Graphics shaders at startup, staggers GPU texture uploads on a 12ms queue, and adds `setCanvasTile` for baked tilemap canvas textures.
  4. **Frame-Pacing & Reflow Hygiene (`src/modules/simTick.ts`, `src/modules/combatActions.ts`, `src/legacy/engine.ts`, `src/legacy/banners.ts`)**: Rate-limited `triggerHitStop` (55ms cap, 0.45s cooldown, real-time `rawDt` decay so 4v7 team fights cannot chain-freeze) and reflow-free CSS banner animation restarts via `requestAnimationFrame`.
- **v7.3.0 Features Added**:
  1. **Sakura Lotus Shrine (`sakura_lotus_shrine`, AI Advantage trial)**: 3rd map (`3840×2160`, 3 lanes, `MAP_SAKURA_SHRINE_2560x1440.webp`) with `aiAdvantage` modifiers (`1.18×` HP, `1.15×` ATK, `1.12×` SPD, `1.20×` XP, `0.85×` wave cadence, `0.70×` enemy ward CD, max 3 enemy wards, `0.88×` player vision), 4 ally vs 5 enemy towers, 6 jungle camps, and 4 secret shrines/caches.
  2. **Per-Map Lazy Texture Loader (`src/modules/mapLoader.ts`)**: Loads only the active map's heavy backdrop tiles and releases inactive textures on map switch to bound mobile VRAM.
  3. **Data-Driven Solid Map Props (`src/modules/mapProps.ts` + 16 `PROP_*.webp`)**: Collidable/depth-sorted props (`bridge`, `lamp`, `fountain`, `wall`, `tree`, `bush`, `boulder`, `void_spire`, `sakura_tree`, `gazebo`, `stone_arch`, `lotus_pond`, `banner`, `ruin_pillar`, `void_brazier`, `crystal_cluster`) with prop-bush stealth and AI steering.
  4. **Fog of War & Spy Wards (`src/modules/fogAndWards.ts` + `CUSTOM_08d`)**: Allied vision circles, fog-of-war world & minimap overlay, **Sanctuary Spy Ward** consumable (`75✨`, max stack 3, 5m life, 90s stealth, `440px` vision, max 5 active), AI rival counter-warding, and Companion **`👁 Sweep` Stance** (`#btn-stance-sweep`).
  5. **Ancient Obsidian Warden Boss & Relic Altar (`src/modules/neutralBoss.ts` + `CUSTOM_08a–c`)**: Pit boss guarded by Obsidian Lackeys (damage reduction while alive) dropping a 10s contestable Relic Altar granting **Heart of Sanctuary** (`+55 Power, +450 HP, +15% Spd, +15% Lifesteal`, limit 1/hero), with minimap icon & radial claim ring.
  6. **Tier-2 Post-Tower Siege Minions (`CUSTOM_09a–d`)**: Mixed melee/ranged T2 waves unlock after a tower falls (Ally Ironbark Vanguard + Sunpetal Marksman; Enemy Void Carapace Juggernaut + Void Spore-Bolt Artillery).
  7. **UX, Polish & Mobile Hardening**: Companion Shop Upgrade (`#btn-upgrade-partner`, `140✨`), Jing Si Aphorisms Pause button & toast mute toggles (`#btn-pause-lore`, `#btn-aphorism-mute-start`, `#btn-aphorism-mute`), grounded melee thrust/crescent VFX, updated `CUSTOM_07_Botanical_Skill_Icons_4x4.webp`, global iOS Safari anti-zoom guard (`inputControls.ts`), and mobile `#enter-atelier-fab` clearance.
- **v6.8.1 Features Retained** (all 15 verified intact in `v7.3.0`): Keybind settings (`src/modules/keybinds.ts`, 24 actions, `kai_mlbb_keybinds_v1`), AI Enemy HP slider (`70%–200%`, `kai_mlbb_ai_hp_pct`, `baseMaxHp`), 6-slot inventory drag-drop & inline keybinds, mobile landscape HUD + Fullscreen button (`.immersive-hud` fallback), strict all-towers-before-base lock + `390px` active base defense turrets, `+3s`/death progressive respawn, and Slot-1 chooseable Status Skill (`frost_slow`, `venom_poison`, `thorn_bleed`, `kai_mlbb_status_skill`).
- **Art Drop-In (Batch 2B + v7.3.0)**: `MAP_VALLEY_*`, `CUSTOM_29–34`, `PORTRAIT_06`/`08–11`, plus v7.3.0 `MAP_SAKURA_SHRINE_2560x1440.webp`, 16 `PROP_*.webp`, `CUSTOM_08_Neutral_Boss_And_Ward_2x2.webp` + `CUSTOM_08a–d`, `CUSTOM_09_Tier2_Siege_Minions_2x2.webp` + `CUSTOM_09a–d`, and refreshed `CUSTOM_07_Botanical_Skill_Icons_4x4.webp` (**72 WebP + 2 MP3** total; master sheets `CUSTOM_08_Neutral_Boss_And_Ward_2x2.webp` and `CUSTOM_09_Tier2_Siege_Minions_2x2.webp` retained alongside individual `a–d` sprites).
- **Archive Hygiene**:
  - Legacy v6.1.1 vanilla build archived to `99_Archive_Superseded/mlbb_kai_purification_defense_v6_1_1_legacy_vanilla.zip` (62 files).
  - Superseded v4.4/v4.5/v5.0 `.docx` docs moved to `99_Archive_Superseded/docs_v4_5/`.
  - v6.8.0 source archive preserved at `99_Archive_Superseded/mlbb_kai_purification_defense_v6_8_0_hardened_optimized_antigravity.zip`.
  - v6.8.1 tracked snapshot archived to `99_Archive_Superseded/mlbb_kai_purification_defense_v6_8_1.zip` (89 files).
  - v7.3.0 source zip moved to `99_Archive_Superseded/Hero_Kai_MLBB_Purification_Defense_v7_3_0.zip` (19.2 MB).
  - v7.3.0 tracked snapshot archived to `99_Archive_Superseded/mlbb_kai_purification_defense_v7_3_0.zip` (120 files, 9.6 MB).
  - v7.5.1 source zip moved to `99_Archive_Superseded/Hero_Kai_MLBB_Purification_Defense_v7_5_1.zip` (21.6 MB).
- **Architecture Summary**:
  - `src/engine/` (5): `loop.ts`, `eventQueue.ts`, `spatialGrid.ts`, `pool.ts`, `hudBridge.ts`.
  - `src/modules/` (19): `atelierShop.ts`, `combatActions.ts`, `engineTypes.ts`, `fogAndWards.ts`, `hudHelpers.ts`, `hudSync.ts`, `inputControls.ts`, `keybinds.ts`, `legoBuilder.ts`, `mapLoader.ts`, `mapProps.ts`, `neutralBoss.ts`, `overlayRenderer.ts`, `pixiRenderAdapter.ts`, `rivalAi.ts`, `sakuraLegoBlueprint.ts`, `simTick.ts`, `statusSystem.ts`, `tilemapEngine.ts`.
  - `src/render/rendererPixi.ts`, `src/types/game.ts`, `src/main.ts`, `src/css/theme.css`.
  - `src/legacy/` (7): `data.ts`, `audio.ts`, `terrain.ts`, `banners.ts`, `combat.ts`, `squad.ts`, `engine.ts`.
- **Bug King Canon Lock**: Default Void Bug King = bare black-obsidian carapace + dark glossy obsidian eyes (`CUSTOM_04` + `PORTRAIT_02`). `CUSTOM_16` = **Abyssal Phantom Lord** (`phantom`, `nativeFacing: -1`, `PORTRAIT_07`).
- **Dead Ends / Do-Not-Repeat**:
  1. In NumPy BFS luminance math, cast RGB to `np.int32` (never `np.int16`).
  2. Never enable `desynchronized: true` on 2D Canvas with multi-tile backdrops or DOM overlays.
  3. On Windows PowerShell where script execution policy blocks `.ps1` shims, invoke `npm.cmd` and `npx.cmd`.
  4. Keep `dist/` in `.gitignore` so Vite build outputs are not committed alongside `.github/workflows/deploy-pages.yml` and `netlify.toml`.
  5. Do not add optional `heart?:` on `GameState` (overrides index signature `any` and breaks strict null checks).
  6. On short mobile landscape (`max-height: 500px`), disable `::before` hit-target bleed on adjacent topbar chips so they never occlude neighboring buttons.
  7. In GitHub Pages, make sure `Settings -> Pages -> Source` stays **GitHub Actions** (previous branch deploy `#7` raced with `deploy-pages.yml` `#1` until switched and re-run).
- **GitHub Target**: `https://github.com/avescheong/Hero_Kai_MLBB_Purification_Defense.git` (`main` → GitHub Actions `.github/workflows/deploy-pages.yml` deploys `dist/` to GitHub Pages).
