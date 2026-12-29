# ANTIGRAVITY HANDOVER — Hero Kai: Sanctuary of the Kind Heart (v6.2.0 TS + Vite + PixiJS + 4v7 Anti-Hang)

## 1. Pre-Migration Audit Findings (v6.1.1 Baseline)
Scanned all 7 JS modules before migrating:
- **`while (` loops (5 hits):** `engine.js:666, 724, 1473, 1474`, `squad.js:196` → **ALL 5 now guarded with explicit `MAX_ITERATIONS` caps**.
- **`ctx.shadowBlur` (5 hits):** `combat.js:4, 286, 322`, `engine.js:4304, 4318` → **DISABLED in hot render loops** (Rule 5).
- **`createRadialGradient` / `createLinearGradient` (11 hits):** `combat.js:256`, `engine.js:3754, 3774, 4133, 4367`, `terrain.js:635, 688, 751` (candidates for pre-baked sprites when completing full PixiJS draw swap).
- **`Math.hypot()` (136 hits) & `.filter()/.map()` (32 hits):** Ready for progressive replacement using `src/engine/spatialGrid.ts` (`queryRadiusSq`) and `src/engine/pool.ts` (`FixedPool`).
- **Map Tile Dimensions:** `MAP_VALLEY_*` = `2560×1440`, `CUSTOM_13` = `3061×1312` (note `> 2048px` on legacy mobile GPUs; slice to `<= 2048×2048` when completing Phase 3 full PixiJS tile culling).

## 2. What Is Built & Verified in This Package (v6.2.0-ts)
- **Phase 1 — Strict TypeScript + Vite 5 Scaffold (DONE & PASS):**
  - `vite.config.ts` (`base: './'` GitHub Pages subpath-safe), `tsconfig.json` (`strict: true`), `package.json` (`pixi.js@8`, `vite@5`, `typescript`).
  - `src/types/game.ts`, `src/main.ts` (proper async boot + `ENGINE.init()` when `readyState === 'complete'`), and all 7 v6.1.1 modules migrated to `src/legacy/*.ts`.
- **Phase 2 — All 6 Anti-Hang Performance Rules Implemented (DONE & PASS):**
  - **Rule 1 (`src/engine/loop.ts`):** `FIXED_DT = 1/60`, `MAX_FRAME_DT = 0.05`, `MAX_SUBSTEPS = 3` spiral-of-death guard + clamped `dt` wired into `engine.ts`.
  - **Rule 2 (`src/engine/eventQueue.ts`):** `DeferredCombatQueue` (`MAX_EVENTS_PER_TICK = 200`, `MAX_CHAIN_DEPTH = 2`) wired as a `try/finally` re-entrancy guard around `damageTarget()` in `engine.ts`.
  - **Rule 3 (`src/engine/spatialGrid.ts`):** Flat `128px`-cell `SpatialHashGrid` with `queryRadiusSq()` (zero `Math.hypot`) + 10 Hz staggered AI helper (`shouldRunAiTick`).
  - **Rule 4 (`src/engine/pool.ts`):** `FixedPool<T>` + live hard caps wired in `engine.ts` (`projectiles <= 250`, `particles <= 400`, `popups <= 60`, `shockwaves <= 48`).
  - **Rule 5 (`src/render/rendererPixi.ts`):** PixiJS v8 `sliceWebpSheet()` (cached gutter-safe 4×4 GPU `Texture` frames) + `isInCamera()` frustum culling + `shadowBlur` removed from hot render loops.
  - **Rule 6 (`src/engine/hudBridge.ts` + `src/legacy/audio.ts`):** Dirty-checked `HudBridge` + Web Audio voice limiter (`MAX_VOICES = 14`, `50ms` per-SFX-ID cooldown).
- **Phase 4 — GitHub Pages CI Workflow (DONE & PASS):**
  - `.github/workflows/deploy-pages.yml` runs `npm ci`, `npx tsc --noEmit`, `npm run build`, `npm run verify`, and deploys `dist/` automatically to GitHub Pages.

## 3. Section 7 Done-Proof Verification Results (PASS)
- `npx tsc --noEmit` → **0 errors**
- `npm run build && npm run verify` → **dist/index.html 19.86 kB, 43 WebP + 2 MP3, relative `./` paths, 0 CDN links**
- **GitHub Pages Subpath Check (`/Hero_Kai_MLBB_Purification_Defense/`):** **0 HTTP 404s**
- **3-Viewport Playwright QA (`1440×900`, `390×844`, `844×390`):** **0 console/page errors, 0px overflow, live Studio MP3 playback confirmed**
- **4v7 Sanctuary Valley Stress Profile (20s, 1,136 frames):** `avgMs = 19.23 ms` (`< 20ms`), heap `6.3 MB` (down from `9.5 MB` baseline), `0` hangs, `0` errors.

## 4. Next Steps for Antigravity
1. **Run locally & push to GitHub:**
   ```bash
   npm install
   npx tsc --noEmit && npm run build && npm run verify
   npm run dev
   ```
2. **Finish Progressive Phase 3 GPU Render Swap:** Replace Canvas 2D sprite/VFX draw calls inside `src/legacy/engine.ts` with `src/render/rendererPixi.ts` (`PIXI.Application` + `sliceWebpSheet` + `<= 2048×2048` map tile culling), and progressively remove `// @ts-nocheck` from `src/legacy/*.ts`.
3. **Optional Tauri v2 Desktop Wrapper:** Wrap `dist/` with `npm create tauri-app@latest` (pointing `frontendDist` to `../dist`) for ~5–10 MB native Windows `.exe` / macOS `.app` builds.

## 5. v6.8.1 Feature & Mobile HUD Upgrade
- **New Module (`src/modules/keybinds.ts`) + `#keybinds-dialog`:** Full click-to-rebind shortcut remapping for all 24 actions (Movement, Combat & Skills, Utility/Partner/Inventory), duplicate auto-swap, `Esc` cancel, `Reset Defaults`, `localStorage` persistence (`kai_mlbb_keybinds_v1`), and live HUD badge/tooltip/Skills Guide sync.
- **AI Enemy HP Slider (`70%`–`200%`, step `5%` + presets):** Synchronized across `#start-dialog` and `#pause-dialog` (`localStorage: kai_mlbb_ai_hp_pct`), scaling main Bug King, parallel Bug Kings, enemy minions, and Colossus live with zero drift via `baseMaxHp`.
- **6-Slot Inventory Drag-and-Drop & Inline Keybinds (`src/modules/atelierShop.ts`):** Pointer drag-to-swap with bounding-rect hit-testing (top-layer `<dialog>` & `force-landscape` safe), inline clickable key badges + `⌨ Keys` button in `#shop-inv-bar`, and `⌨` edit mode + right-click rebind on `#equipped-strip`.
- **Mobile Landscape HUD Redesign & Fullscreen Button (`index.html`, `src/css/theme.css`, `src/legacy/engine.ts`):** Web-app fullscreen meta tags, crisp SVG Fullscreen toggle in topbar & Menu (native Fullscreen API + synchronous `fullscreenEnabled` check + `.immersive-hud` fallback for iPhone Safari), single-row topbar (no `::before` overlap), hidden `#shop-rail` on short landscape, compact horizontal 3-ally card (`198.33px` clear above joystick), top-docked Atelier CTA, hidden world-space `"Tap Atelier"` pill at base, horizontal bottom dock (`844×390`), and `52.96px` portrait clearance (`390×844`).
- **Strict All-Towers-Before-Base Lock & Active Base Defense (`src/modules/combatActions.ts`, `src/modules/simTick.ts`, `src/modules/overlayRenderer.ts`):** Neither `S.rift` nor `S.heart` takes damage until all towers on that side are destroyed; both actively fire `390px` defense shots with range rings, lock-on sightlines, beams, and overcharged knockback (`120px` Rift / `95px` Heart) while towers still stand.
- **Progressive Respawn (`+3s`/death):** Kai `7.5 + (deaths-1)*3`s (live countdown in `#vital-hp-text`), Ally Partners `8.5 + (deaths-1)*3`s, Enemy Bug Kings `10 + (deaths-1)*3`s.
- **Slot-1 Chooseable Status Skill (`STATUS_SKILLS`):** Pre-match picker for **Frost Lotus Slow**, **Nightshade Poison**, or **Thorn Petal Bleed** (`0 MP · 12s CD`, `265px` pulse, `CUSTOM_14_Status_Effects_VFX_4x4.webp`, `localStorage: kai_mlbb_status_skill`), while **Channel Lotus Recall** remains in the Atelier Shop.
- **Verification:** `npx.cmd tsc --noEmit` → **0 errors**; `npm.cmd run build` → **PASS**; `npm.cmd run verify` → **PASS (`45 WebP + 2 MP3`, relative `./` paths, `0` CDN links)**; Browser QA across `1280×800`, `844×390` (`4v7` Sanctuary Valley), and `390×844` → **0 console errors, 0 failed requests**.

## 6. v7.3.0 Sakura Lotus Shrine, Fog/Wards, Neutral Boss, T2 Siege & Lazy Map Loader
- **New Modules (4, bringing `src/modules/` to 16):**
  - `src/modules/mapLoader.ts` — Per-map lazy texture loader & VRAM manager (`MAP_EXCLUSIVE_KEYS`: loads only active map's heavy backdrop tiles and releases inactive map textures on switch).
  - `src/modules/mapProps.ts` — Data-driven collidable, depth-sorted map props across all 3 maps (16 prop kinds with `PROP_*.webp`, prop-bush stealth, `resolvePropAndTowerColliders`, and `steerAroundProps`).
  - `src/modules/fogAndWards.ts` — Allied vision circles, fog-of-war world/minimap overlay, **Sanctuary Spy Ward** consumable (`75✨`, max stack 3, 5m lifespan, 90s stealth/invulnerability, `440px` vision, max 5 active), AI rival counter-warding, and Companion `👁 Sweep` stance (`#btn-stance-sweep`).
  - `src/modules/neutralBoss.ts` — **Ancient Obsidian Warden** neutral pit boss guarded by Obsidian Lackeys (damage reduction while lackeys live), dropping a 10s contestable Relic Altar for **Heart of Sanctuary** (`+55 Power, +450 HP, +15% Spd, +15% Lifesteal`, limit 1/hero) with minimap boss icon & claim ring.
- **New & Updated Assets (+27 WebP, total `72 WebP + 2 MP3`):**
  - `MAP_SAKURA_SHRINE_2560x1440.webp` (3rd map — 3-lane `3840×2160` **Sakura Lotus Shrine · AI Advantage** with `1.18×` HP, `1.15×` ATK, `1.12×` SPD, `1.20×` XP, `0.85×` wave cadence, `0.70×` enemy ward CD, max 3 enemy wards, `0.88×` player vision, 4 ally vs 5 enemy towers, 6 jungle camps, 4 secret shrines/caches).
  - `CUSTOM_08_Neutral_Boss_And_Ward_2x2.webp` + `CUSTOM_08a–d` (Obsidian Warden, Lackey, Relic Altar, Spy Ward) and `CUSTOM_09_Tier2_Siege_Minions_2x2.webp` + `CUSTOM_09a–d` (post-tower Ally/Enemy T2 melee & ranged siege waves).
  - 16 `PROP_*.webp` sprites (`BANNER`, `BOULDER`, `BRIDGE`, `BUSH`, `CRYSTAL_CLUSTER`, `FOUNTAIN`, `GAZEBO`, `LAMP`, `LOTUS_POND`, `RUIN_PILLAR`, `SAKURA_TREE`, `STONE_ARCH`, `TREE`, `VOID_BRAZIER`, `VOID_SPIRE`, `WALL`) + refreshed `CUSTOM_07_Botanical_Skill_Icons_4x4.webp`.
- **Gameplay, UI & Mobile Additions:**
  - Companion Shop Upgrade (`#btn-upgrade-partner`, `140✨`), Jing Si Aphorisms Pause button & toast mute toggles (`#btn-pause-lore`, `#btn-aphorism-mute-start`, `#btn-aphorism-mute`), grounded melee martial thrust & crescent wave VFX (`src/legacy/combat.ts`), global iOS Safari anti-zoom guard (`viewport` meta + `src/modules/inputControls.ts`), and mobile `#enter-atelier-fab` clearance above the bottom hero bar (`src/css/theme.css`).
  - All 15 `v6.8.1` features (`keybinds-dialog`, `kai_mlbb_ai_hp_pct`, `baseMaxHp`, `STATUS_SKILLS`, fullscreen/mobile landscape HUD, drag-drop inventory, active base defense, `+3s` respawn) verified preserved intact.
- **Archives:** Previous `v6.8.1` snapshot saved to `99_Archive_Superseded/mlbb_kai_purification_defense_v6_8_1.zip` (89 files); source archive moved to `99_Archive_Superseded/Hero_Kai_MLBB_Purification_Defense_v7_3_0.zip`.
- **Verification (`v7.3.0`):** `npm.cmd ci` → **exit 0** (26 packages audited); `npx.cmd tsc --noEmit` → **0 errors**; `npm.cmd run build` → **PASS** (`dist/index.html 25.56 kB / 25,630 bytes`, 793 modules, 2.57s); `npm.cmd run verify` (`scripts/verify_dist.mjs` threshold raised to `72` WebP) → **`DIST VERIFY PASS: 72 WebP + 2 MP3, relative ./ paths confirmed, 0 CDN links across HTML/JS/CSS.`**

## 7. v7.5.1 Sakura Shrine Modular Tilemap, 9-Slice Lego Builder & Frame-Pacing Hardening
- **New Modules (3, bringing `src/modules/` to 19):**
  - `src/modules/tilemapEngine.ts` — Single-bake offscreen ground canvas (`bakeScale: 0.5`, 1 GPU draw call, zero legacy backdrop image / ~59 MB VRAM saved) stamping seamless `256×256` tiles and freely-rotated decals for `sakura_shrine_modular` (`0-BG TILEMAP`).
  - `src/modules/legoBuilder.ts` — 9-slice modular Lego piece assembler (`buildLegoBridge`, `buildLegoGate86`, `buildLegoWallRun`) emitting flat `LegoGroundStamp[]` for single-bake floor rendering and elevated `PlacedProp[]` with unified automatic colliders.
  - `src/modules/sakuraLegoBlueprint.ts` — Blueprint reconstructing the 3-lane `3840×2160` Sakura Lotus Shrine using modular tiles, decals, structures, flora props, and `~82–86°` Lego kit pieces.
- **New Assets (+36 WebP, total `108 WebP + 2 MP3`):**
  - 4 seamless tiles: `TILE_GRASS_MEADOW.webp`, `TILE_KOI_WATER.webp`, `TILE_STONE_ROAD.webp`, `TILE_VOID_GROUND.webp`.
  - 4 ground decals: `DECAL_LILY_PADS.webp`, `DECAL_MOSS_STONES.webp`, `DECAL_SAKURA_PETALS.webp`, `DECAL_VOID_CRACKS.webp`.
  - 4 structures: `STRUCT_ARCH_H.webp`, `STRUCT_BRIDGE_H.webp`, `STRUCT_VOID_WALL_H.webp`, `STRUCT_WALL_H.webp`.
  - 4 flora/terrain props: `PROP_BAMBOO_GROVE.webp`, `PROP_BOULDER_B.webp`, `PROP_PINE_TREE.webp`, `PROP_SAKURA_TREE_B.webp`.
  - 20 9-slice Lego kit assets: `LEGO_BANK_SANCTUARY`, `LEGO_BANK_VOID`, `LEGO_BRIDGE_DECK_MID`, `LEGO_BRIDGE_END_CAP`, `LEGO_BRIDGE_RAIL_BOT_ARCH`, `LEGO_BRIDGE_RAIL_TOP`, `LEGO_GATE_JADE_86`, `LEGO_GATE_VOID_86`, `LEGO_ISLAND_SUNKEN_RING`, `LEGO_MEDALLION_GOLD_LOTUS`, `LEGO_MEDALLION_VOID_RUNE`, `LEGO_RIDGE_MOSSY`, `LEGO_RIDGE_VOID`, `LEGO_STAIRS_STONE`, `LEGO_WALL_JADE_CORNER`, `LEGO_WALL_JADE_H`, `LEGO_WALL_JADE_V86`, `LEGO_WALL_VOID_CORNER`, `LEGO_WALL_VOID_H`, `LEGO_WALL_VOID_V86` (`.webp`).
- **GPU & Frame-Pacing Hardening (`src/render/rendererPixi.ts`, `src/modules/pixiRenderAdapter.ts`, `src/modules/simTick.ts`, `src/modules/combatActions.ts`, `src/legacy/engine.ts`, `src/legacy/banners.ts`):**
  - PixiJS v8 startup WebGL shader warmup (normal, additive, and glow sprites plus batched and `no-batch` Graphics shaders) to prevent synchronous mid-fight shader stalls, plus 12ms staggered GPU texture upload queue and `setCanvasTile` support for baked tilemap canvases.
  - Rate-limited `triggerHitStop` (55ms single-freeze cap, 0.45s cooldown, real-time `rawDt` decay) so simultaneous 4v7 team-fight ults/kills cannot chain-freeze simulation.
  - Reflow-free CSS banner animation restarts via `requestAnimationFrame` (`restartCssAnimation` in `src/legacy/banners.ts`).
  - `sakura_shrine_modular` map entry added in `src/legacy/data.ts`, `src/legacy/terrain.ts`, `src/modules/mapLoader.ts`, `src/modules/mapProps.ts`, and `src/modules/overlayRenderer.ts`; `package.json` bumped to `7.5.1`.
- **Archives:** Previous `v7.3.0` tracked snapshot archived to `99_Archive_Superseded/mlbb_kai_purification_defense_v7_3_0.zip` (120 files, 9,568,042 bytes); incoming source zip moved to `99_Archive_Superseded/Hero_Kai_MLBB_Purification_Defense_v7_5_1.zip` (21,632,670 bytes).
- **Verification (`v7.5.1`):** `npx.cmd tsc --noEmit` → **exit 0** (0 errors); `npm.cmd run build` → **PASS** (`dist/index.html 25.56 kB / 25,630 bytes`, 796 modules, 2.52s); `npm.cmd run verify` (`scripts/verify_dist.mjs` threshold raised to `108` WebP) → **`DIST VERIFY PASS: 108 WebP + 2 MP3, relative ./ paths confirmed, 0 CDN links across HTML/JS/CSS.`**

## 8. v7.6.0 All-3-Arenas 0-BG Modular Lego Tilemaps & Runtime Hardening
- **New Blueprint Modules (2, bringing `src/modules/` to 21):**
  - `src/modules/royalCausewayLegoBlueprint.ts` — Reconstructs **Royal Causeway · Modular** (`royal_causeway_modular`, 1-lane `3840×1646`) from shared 9-slice Lego pieces (west waterfall fountain plaza, sunlit Atelier terrace, hedge-lined causeway, diagonal turquoise river & rapids, arched lotus bridge, NE rune shrine, eastern Void bastion).
  - `src/modules/sanctuaryValleyLegoBlueprint.ts` — Reconstructs **Sanctuary Valley · Modular** (`sanctuary_valley_modular`, 2-lane `5120×2880`) with 45° marble arms branching into Top & Bot lanes, twin arched lotus bridges, central island pool, 4 mossy jungle clearings, and eastern Void bastion.
  - Extended `src/modules/tilemapEngine.ts` with diagonal lanes, water polygons, and vertical connectors; legacy map IDs seamlessly aliased via `LEGACY_MAP_ALIAS` (`src/legacy/engine.ts`) and `MODULAR_BASE_MAP` (`src/legacy/terrain.ts`); `src/modules/mapLoader.ts` simplified to 0-BG modular maps only.
- **Asset Delta (`+16` shared Lego WebPs, `-6` retired legacy backdrops → `118 WebP + 2 MP3`):**
  - Added (`16`): `LEGO_BALUSTRADE_DIAG`, `LEGO_BALUSTRADE_H`, `LEGO_BRAZIER_GOLD_PILLAR`, `LEGO_DIRT_TRAIL_PATCH`, `LEGO_FOUNTAIN_WALL_W`, `LEGO_HEDGE_TRIM_H`, `LEGO_ISLAND_POOL_CENTER`, `LEGO_JUNGLE_PAD_STONE`, `LEGO_PLAZA_MARBLE_CURVED`, `LEGO_RAPIDS_WATERFALL`, `LEGO_SHRINE_RUNE_RING`, `LEGO_VOID_BASTION_TOWER`, `LEGO_VOID_GATEHOUSE_E`, `LEGO_VOID_RAMPART_DIAG`, `LEGO_VOID_RIFT_FLOOR`, `LEGO_VOID_TREE_CANOPY` (`.webp`).
  - Retired (`6`, zero remaining references, preserved in `mlbb_kai_purification_defense_v7_5_1.zip`): `CUSTOM_13_Royal_Causeway_Arena_21x9.webp`, `MAP_SAKURA_SHRINE_2560x1440.webp`, `MAP_VALLEY_BL_2560x1440.webp`, `MAP_VALLEY_BR_2560x1440.webp`, `MAP_VALLEY_TL_2560x1440.webp`, `MAP_VALLEY_TR_2560x1440.webp`.
- **Runtime Hardening:**
  - Pre-baked `128×128` fog-of-war radial cutout stamp (`src/modules/fogAndWards.ts`).
  - PixiJS sprite rotation (`rot`), finite-bounds guard, parallel-rival frustum culling, and graceful Canvas 2D fallback on WebGL render errors (`src/render/rendererPixi.ts`, `src/modules/overlayRenderer.ts`, `src/modules/pixiRenderAdapter.ts`).
  - Hard `< 250` projectile caps & cosmetic ally ranged minion bolts (`src/legacy/squad.ts`, `src/modules/simTick.ts`), safe Web Audio `releaseVoice` safety timer (`src/legacy/audio.ts`), bounded boss banner queue (`src/legacy/banners.ts`), squad-strip boss-bar hiding (`src/modules/hudSync.ts`), and main-loop error guard (`src/legacy/engine.ts`).
  - `package.json` bumped to `7.6.0`.
- **Archives:** Previous `v7.5.1` tracked snapshot archived to `99_Archive_Superseded/mlbb_kai_purification_defense_v7_5_1.zip` (159 files, 10,791,364 bytes); incoming source zip moved to `99_Archive_Superseded/Hero_Kai_MLBB_Purification_Defense_v7_6_0.zip` (18,519,480 bytes).
- **Verification (`v7.6.0`):** `npx.cmd tsc --noEmit` → **exit 0** (0 errors); `npm.cmd run build` → **PASS** (`dist/index.html 25.56 kB / 25,630 bytes`, 798 modules, 2.51s); `npm.cmd run verify` (`scripts/verify_dist.mjs` threshold raised to `118` WebP) → **`DIST VERIFY PASS: 118 WebP + 2 MP3, relative ./ paths confirmed, 0 CDN links across HTML/JS/CSS.`**

## 9. v7.8.0 Luminous Mire Arena, Playable Hero Picker, Duo-Combo Cut-Ins & Valley Polish
- **New Blueprint Module (1, bringing `src/modules/` to 22):**
  - `src/modules/luminousMireLegoBlueprint.ts` — Adds the 4th 0-BG modular arena **Luminous Mire · Whispering Fen** (`luminous_mire_modular`, `NEW · STEALTH FEN`, 2-lane `4200×2100`) using `baseGroundTileKey: "tileMirePeatGround"` (`TILE_MIRE_PEAT_GROUND.webp`), 6 muddy bog slow zones (`mudZones`, `LEGO_MUD_BOG_POOL.webp`), elevated weathered timber boardwalks (`LEGO_TIMBER_BOARDWALK.webp`), glowing turquoise-gold mushroom groves (`LEGO_GLOW_MUSHROOM_GROVE.webp`), and 14 swaying stealth reed ambush thickets (`LEGO_REED_STEALTH_THICKET.webp`).
- **New Assets (`+12 WebP`, total `130 WebP + 2 MP3`):**
  - 3 Duo-Combo comic cut-ins: `COMIC_DUO_IRONWOOD.webp`, `COMIC_DUO_SAGE_LIN.webp`, `COMIC_DUO_SUNPETAL.webp`.
  - 4 Grand Sanctuary Courtyard / Atelier Lego pieces: `LEGO_ATELIER_COURTYARD_FLOOR.webp`, `LEGO_ATELIER_PERGOLA_MAIN.webp`, `LEGO_COLONNADE_ARCH_NW.webp`, `LEGO_TERRACE_BALCONY_SW.webp`.
  - 5 Luminous Mire biome assets: `LEGO_GLOW_MUSHROOM_GROVE.webp`, `LEGO_MUD_BOG_POOL.webp`, `LEGO_REED_STEALTH_THICKET.webp`, `LEGO_TIMBER_BOARDWALK.webp`, `TILE_MIRE_PEAT_GROUND.webp`.
- **Gameplay, Architecture & UI Upgrades (`v7.7.0 / v7.8.0`):**
  - Playable 4-hero picker (`selectedHeroKey` across **Hero Kai**, **Sage Lin**, **Ironwood Tank**, **Sunpetal Archer** with hero-specific stats, S1/combat VFX, and `#player-hud-card` portrait HUD) and **Duo-Combo synergy system** (`DUO_COMBOS`, `duoSynergy`, `#btn-duo-combo` within `460px`, `#duo-comic-strip` cut-in overlay).
  - Grand Sanctuary Courtyard architectural upgrade & Sanctuary Valley/Causeway cinema polish (curved marble colonnade, Atelier pergola, terrace balcony, fixed rotated Golem-pad mud patches, richer canopy/boulders/stealth bushes).
  - `package.json` bumped to `7.8.0`; `scripts/verify_dist.mjs` updated directly from the zip (`webps.length < 130`).
- **Archives:** Previous `v7.6.0` tracked snapshot archived to `99_Archive_Superseded/mlbb_kai_purification_defense_v7_6_0.zip` (171 files, 9,240,540 bytes); incoming source zip moved to `99_Archive_Superseded/Hero_Kai_Sanctuary_v7_8_0_Luminous_Mire_And_Valley_Polish.zip` (20,710,338 bytes).
- **Verification (`v7.8.0`):** `npx.cmd tsc --noEmit` → **exit 0** (0 errors); `npm.cmd run build` → **PASS** (`dist/index.html 27.17 kB / 27,245 bytes`, 799 modules, 2.51s); `npm.cmd run verify` (`130` WebP threshold) → **`DIST VERIFY PASS: 130 WebP + 2 MP3, relative ./ paths confirmed, 0 CDN links across HTML/JS/CSS.`**
## 10. v8.22.3 – v8.24.0 Locomotion Polish, Hero Choreography, Tier-Scaled Skill VFX & MLBB Gameplay UX (ACTIVE HANDOFF)

- **Git Baseline & Delta:** Built cleanly atop `origin/main` (`78cbc34`, `v8.22.2`) across 6 verified commits (`e8148ef` → `02a5071` + this handover commit). **Map 1 (`royal_causeway_modular`) terrain and collider geometry (`b95f0bb`) is 100% UNTOUCHED.**
- **13 Rebuilt Sprite Sheets (`public/assets/webp/`, `v8.22.3` – `v8.22.5`):**
  - **Hero Kai T1/T2/T3 (`CUSTOM_19`, `19B`, `19C`):** Rebuilt Row 1 alternating 4-frame stride (`C0–C3`) with stride-locked animation cadence.
  - **Ally Partners (`CUSTOM_29B`, `29C`, `30`, `30B`):** Fixed `Sunpetal T1` bow geometry, `Ironwood T3` shield swap, and `Ironwood/Sunpetal T2` frozen legs.
  - **Bipedal Rival Kings (`CUSTOM_22B/C`, `23B/C`, `31B`, `32B`):** Rebuilt Row 1 armored march across 6 sheets and stripped `StormKing T2` orb flicker.
  - **Minions & Neutral Jungle Mobs (`src/legacy/squad.ts`, `src/modules/simTick.ts`, `src/modules/overlayRenderer.ts`):** Added dynamic stride bounce, lean, and monotonic `walkPhase` locomotion.
- **New Module — `src/modules/heroChoreography.ts` (`v8.23.0` + `v8.23.1`):**
  - Implements **5 turning-pose choreography sequences** driven by real-time combat/skill/recall/parry/ascension triggers:
    1. **3-Hit Whirlwind Combo** (`Hit 1 → 180° pivot → 360° leap/slam`)
    2. **Magic Focus Turn** (S1 / S2 / Ult / Status Hex)
    3. **Petal-Vortex Recall & Heroic Teleport Arrival** (Recall & Flicker)
    4. **180° Parry Counter-Turn** with lotus hex-shield
    5. **Automatic T2/T3 720° Ascension Spin**
  - **STRICT POSE CONTRACT (`v8.23.1`):** **NEVER use `Row 3 Col 2`** (happy cheering victory pose) in combat, spell casting, recall, parry, or ascension choreography. Always transition into **`Row 2 Col 2`** (radiant staff follow-through) or **`Row 2 Col 3`** (grounded combat landing).
  - **Tier-Scaled Skill VFX & HUD (`src/modules/combatActions.ts`, `src/modules/overlayRenderer.ts`, `src/legacy/combat.ts`, `src/modules/hudSync.ts`, `index.html`, `src/css/theme.css`):** T1 (Jade) → T2 (Golden Lotus) → T3 (Celestial Sovereign) skill VFX overlays, dynamic `data-tier="1|2|3"` HUD skill button bezels, and skill rank pips (`#pips-s1`, `#pips-s2`, `#pips-ult`).
- **MLBB Gameplay UX Upgrades (`v8.24.0`):**
  - **In-Lane Golden Skill-Up `+` Buttons:** `#btn-up-s1`, `#btn-up-s2`, `#btn-up-ult` in `index.html`, `src/modules/atelierShop.ts`, and `src/css/theme.css` for instant mid-lane skill leveling without opening the Atelier dialog.
  - **MLBB Quick-Buy / Tap-to-Recall-and-Buy Pills:** Live affordable item pills in `#shop-rail` (`src/modules/atelierShop.ts`) that purchase directly at base or trigger recall-and-buy when in lane.
  - **Tier-Scaled Ally Partner VFX (`src/legacy/squad.ts`):** T2 Gold and T3 Celestial rotating aura rings, orbiting motes, and scaled dual shockwaves on allied partners.
- **Standing Locks (Do Not Violate):**
  - **Map 1 (`royal_causeway_modular`)** terrain & collider geometry stays locked at `b95f0bb`.
  - **Offline / Zero-CDN Lock:** `300 WebP + 2 MP3`, relative `./` paths, `0` CDN links across HTML/JS/CSS (`npm run verify` must pass).
  - **Hero Choreography Pose Lock:** Keep `Row 3 Col 2` out of all combat/casting/recall/parry/ascension sequences.
  - **Archive-Never-Delete & Zone 1 Core Lock:** Archive superseded ZIPs to `99_Archive_Superseded/` and never modify Drive `agent.md` without explicit approval.
- **How Antigravity Should Apply, Verify & Push:**
  ```bash
  # 1. Unzip this patch directly into the repo root (overwriting changed files from 78cbc34)
  # 2. Run the full verification gate:
  npx tsc --noEmit && npm test && npm run build && npm run verify
  # 3. Inspect git diff & push to origin/main:
  git status -s
  git add -A
  git commit -m "feat(v8.24.0): locomotion polish, heroChoreography, tier-scaled VFX & MLBB Quick-Buy/Skill-Up UX"
  git push origin main
  ```
- **Suggested Next Engineering Tasks for Antigravity:**
  1. **Push `v8.24.0` to GitHub `main` & Verify Live GitHub Pages / Netlify Deploy:** Confirm zero 404s on `/Hero_Kai_MLBB_Purification_Defense/` and `0` console errors across desktop (`1440×900`) and mobile landscape (`844×390`).
  2. **Playtest & Tune `heroChoreography.ts` Timing on Mobile Touch:** Validate S1/S2/Ult/Recall turning-pose feel and `#btn-up-s1/s2/ult` tap targets on `844×390` touch viewports.
  3. **Continue Progressive Phase 3 PixiJS GPU Render Swap:** Migrate remaining Canvas 2D draw calls in `src/legacy/engine.ts` to `src/render/rendererPixi.ts` while preserving `0` CDN links and `<500 KB` `dist/index.html`.
## 11. v8.25.0 True 4-Frame Articulated Minion Walking & Wing-Beat Animations (ACTIVE PATCH)
- **Root Cause Fixed:** All 8 T2/T3 Ally & Enemy Minion sprites (`CUSTOM_09a–h`) were previously single static `512×512` 1×1 images with frozen legs/wings, `CUSTOM_05` Rows 0 & 2 beetles had nearly identical leg frames, `CUSTOM_34` Row 2 (`void_lancer`) played its attack sparkle mid-walk, and `src/legacy/engine.ts` hardcoded `row: 0` for `wasp` and `mite`.
- **10 Rebuilt Minion Sprite Assets (`public/assets/webp/`):**
  - **All 8 T2 & T3 Minions (`CUSTOM_09a–h`) rebuilt into `1024×256` 4-frame horizontal walk/wing-beat strips (`4 × 256×256`):**
    - 4 Bipedal Melee Minions (`09a_Ally_T2_Melee`, `09g_Ally_T3_Melee`, `09c_Enemy_T2_Melee`, `09e_Enemy_T3_Melee`): True 4-frame alternating left/right stride with knee lift and torso counter-sway.
    - 4 Winged Ranged Minions (`09b_Ally_T2_Ranged`, `09h_Ally_T3_Ranged`, `09d_Enemy_T2_Ranged`, `09f_Enemy_T3_Ranged`): True 4-frame articulated wing-flap (`Up → Mid → Down → Up`) + hovering leg sway.
  - **`CUSTOM_05_Bug_Swarm_Purification_4x4.webp`:** Rebuilt Row 0 (Void Beetle) and Row 2 (Rhino Beetle) with clean alternating front/rear leg stride + shell bob, and smoothed Row 1 (Void Moth) 4-frame wing-beat.
  - **`CUSTOM_34_Extra_Monster_Summons_4x4.webp`:** Rebuilt Row 2 (`void_lancer`) into a clean 4-frame alternating bipedal spear-march (no mid-walk attack sparkles, rigid spear shaft).
- **Renderer & Spawn Wiring (`src/modules/overlayRenderer.ts`, `src/legacy/engine.ts`):**
  - Added `drawMinionStrip4()` to slice 4-frame horizontal strips at stride-locked `walkPhase` (`Math.floor(wp * (2 / Math.PI)) % 4` for melee march; continuous `5.5–8.5 fps` wing-beat for ranged fliers) with automatic 1×1 fallback, and reduced excessive cardboard `waddle` tilt.
  - Fixed `src/legacy/engine.ts` T1 enemy spawn row assignment: `wasp → row 1` (flying Void Moth), `mite → row 2` (Armored Rhino Beetle), `beetle → row 0` (Void Beetle).
- **Zero-Drift Asset Count Lock:** Exact `300 WebP + 2 MP3`, `0` CDN links, Map 1 (`royal_causeway_modular`) untouched at `b95f0bb`.
## 12. v8.25.1 Parallel Deep Audit Remediation — Hero Kai T1/T2/T3 Run Cycles & Runtime Parity
- **Hero Kai T1 (`CUSTOM_19`) & T2 (`CUSTOM_19B`) Row 1:** Rebuilt via clean 3-layer Spine2D-style compositing (Back Leg → Front Leg → Upper Tunic/Staff) into a genuine 4-frame alternating left/right run cycle (`C0–C2 = 27.2% / 28.7%`, `C1–C3 = 22.3% / 23.8%`, zero 2-frame hopping, zero stray boot pixels).
- **Hero Kai T3 (`CUSTOM_19C`) Row 1:** Restored the clean hand-drawn `78cbc34` Row 1 alternating run cycle (removing phantom overlapping boots behind the spear shaft).
- **Runtime Bugs Fixed (`src/modules/overlayRenderer.ts`, `src/legacy/squad.ts`, `scripts/verify_dist.mjs`):**
  - Fixed **Phantom Lord (`bugKingCapedT2/T3`) backwards facing** when upgraded (`!rv2Upgraded && rv2.nativeFacing === -1`).
  - Aligned `rv2Tier` to check `rv2.relics.length >= 4 / >= 2` alongside `rv2.level >= 8 / >= 4`.
  - Upgraded Kai/Rival/Parallel Rival **afterimages** to use resolved T2/T3 sheets and respect `nativeFacing`.
  - Fixed Ally Partner `castAnimT > 0` in `src/legacy/squad.ts` to use **Row 3** (Cast/Magic) instead of Row 2 (Attack).
  - Tightened `drawMinionStrip4` guard to `naturalWidth >= naturalHeight * 3.5` and added WebP header dimension checks (`CUSTOM_09a–h` `4:1` strips + `CUSTOM_19{,B,C}` `768×768`) to `scripts/verify_dist.mjs`.

---

## 13. v8.26.0 Unified Complete Polish Release (Step 2 Partner Walk + Maps 1–4 Cinema Visual Polish)

- **Baseline:** Drop-in unified patch atop GitHub `origin/main` (`87d97e8`, `v8.24.0`) combining:
  - `v8.25.0`: All 8 T2/T3 Ally & Enemy Minions rebuilt as `1024×256` 4-frame horizontal walk/wing-beat strips (`CUSTOM_09a–h`), `CUSTOM_05` Rows 0–2 & `CUSTOM_34` Row 2 rebuilt, `drawMinionStrip4()` wired.
  - `v8.25.1`: Hero Kai T1/T2 3-layer alternating run rebuilt, T3 clean hand-drawn Row 1 restored, Phantom Lord facing & `rv2Tier` fixed, afterimages upgraded to T2/T3, Ally Partner `castAnimT` row fixed (`3`), WebP dimension guards added to `scripts/verify_dist.mjs`.
  - **Step 2 Partner Polish:** `CUSTOM_28_Lotus_Sage_Partner_4x4.webp` Row 1 C1 stride smoothed (`10.8% → 24.3%` diff) and `CUSTOM_29C_Ironwood_Tank_T3_4x4.webp` Row 1 C3 differentiated cleanly with zero double-boot ghosting.
  - **Maps 1–4 Cinema Visual Polish (`v8.26.0`):**
    - Unified macro tonal-variation wash across all 4 modular tilemaps (`src/modules/tilemapEngine.ts`), balanced Map 2 `eastMist` (`0.68 → 0.30`), refined Map 1 East twilight wash & softened `decalVoidCracks` (zero collider/terrain changes on locked Map 1), populated 12 painterly Mire decals + lowered `vMax`/`eastGlaze`, aligned Map 4 footpaths to `480/1110/1820` lanes + 2-tier wet shoreline rim, and mixed `svShoreFernOverhang` into Map 2.
    - Feathered radial `drawShadow()` stamp (preserving `y+14`), spline-aware 20-glint water shimmer across all 4 river/lagoon channels, citadel ground-contact AO skirts & East Rift interior bloom, tower muzzle/beam optical bloom, biome-matched viewport vignette + NW sunlight shaft glaze, rising East Void embers, and Map 3 warm brass boardwalk lantern blooms (`src/modules/overlayRenderer.ts`).
    - Per-placement `PlacedProp.glowColor` override (`src/modules/mapProps.ts`), neutral twilight Fog of War (`src/modules/fogAndWards.ts`), neutral minimap wash + crisp camera frustum box (`src/modules/hudSync.ts`), and non-blocking blueprint cohesion across Maps 1–4.
- **Verification:** `tsc --noEmit` (0), `npm test` (10/10), `npm run build`, `npm run verify` (`300 WebP + 2 MP3`, `0 CDN`), `sha256sum -c SHA256SUMS`, and Playwright Chromium 4-map overview + dual-viewport (`1440×900` & `844×390`) QA (`0` errors, `0px` overflow).

---

## 14. v8.27.0 Step 3 Biome Soundscapes, Map 4 Firefly Trails & 7-Slice Parallel Deep Audit Hardening

- **Baseline:** Unified drop-in release atop GitHub `origin/main` (`87d97e8`, `v8.24.0`), superseding `v8.26.0` (`f9cda7f`).
- **Step 3 Atmospheric Upgrades:**
  - **Procedural Biome Ambient Soundscapes (`src/legacy/audio.ts`):** Added dedicated `ambientGain` + `ambientFilter` bus with cached 2.5s pink-noise buffer, `setBiome(mapId)` / `setCalmMode(v)`, and scheduled biome accents (Maps 1–2 river/waterfall stream bed, Map 3 twilight marsh crickets, Map 4 Kyoto pentatonic wind chimes). Wired into `selectMap()` & `startNewMatch()` in `src/legacy/engine.ts`.
  - **Map 4 Vermilion Bridge Lantern Firefly Trails (`src/modules/overlayRenderer.ts`):** Added 0-alloc, frustum-culled animated golden-amber fireflies with warm trailing embers drifting over Map 4's 3 Vermilion Bridges `(1920, 480)`, `(1920, 1065)`, and `(1920, 1820)` (skipped in `calmMode`).
- **7-Slice Parallel Deep Audit Fixes (45 Files, ~26,014 LOC):**
  - **Core Engine & Lifecycle (`engine.ts`, `banners.ts`):** Wired `evictTilemapCache(mapId)` on map switch (~47 MB RGBA leak fix), cleared `_hudCache` & invalidated minimap cache on rematch, guarded `applyDamageToAllyPartner` / `setAiHpPct` / `loop(ts)` against `NaN`/non-finite inputs, wired `castSkill` into `createAtelierShop`, and reset `ultBannerStartMs` + `.is-clash` in `resetBanners()`.
  - **SimTick, Combat, Status & Neutral Boss (`simTick.ts`, `combatActions.ts`, `statusSystem.ts`, `neutralBoss.ts`):** Guarded `pendingCounterUlt` for alive & non-CC'd Kai, halted post-`finishMatch` tick execution and dead-rival projectile lifesteal, skipped dead enemies in `getEnemyTargetsInRange()` & `tryDetonateLotusMark()`, resolved obstacles after `"push"` knockback, guarded `applyStatus()` against `NaN`/non-positive duration & replaced `Object.keys()` allocation in `updateUnitStatuses()`, and cleared boss statuses/timers on respawn.
  - **Rival AI & Ally Squad (`rivalAi.ts`, `squad.ts`):** Fixed `updateRivalHero` never decrementing `rv.hitAnimT` (which permanently broke recall), cleared `rv.retreating` on healthy recovery, replaced hardcoded `1700`/`1750` X thresholds with `W * 0.44`, passed `rv` to `applyDamageToKai`, and restricted `distToKai > 820` leash-blink to `guard` stance.
  - **Rendering, Pixi & Tilemap/Terrain (`overlayRenderer.ts`, `rendererPixi.ts`, `pixiRenderAdapter.ts`, `tilemapEngine.ts`, `terrain.ts`, `mapProps.ts`):** Moved `refreshAlliedVisionCircles()` out of Kai's `drawList` callback to top of `render()` (fixes stale vision & frozen vision when Kai is dead), capped `_softBloomCache` at 32, updated `activeCamBounds` in-place, converted `imgTexCache` to `Map` with full `destroy()` cleanup, memoized `cssColorToHex()`, exported `evictTilemapCache()` + zeroed transient bake canvases, added O(1) AABB broadphase to `pointInPoly()` (100% identical Map 1 geometry under `b95f0bb` lock), and lazily pre-filtered solid props per map.
  - **Shop, Touch Input, HUD & Audio (`atelierShop.ts`, `inputControls.ts`, `hudSync.ts`, `audio.ts`, `scripts/verify_dist.mjs`, `tests/regression.test.ts`):** Fixed dead `#btn-recall` quick-buy click, guarded `(meta.cost || 0)` refund against `NaN`, separated passive `boss_relic` clicks from usable mythics, scoped mobile `touchend` anti-zoom to same-target non-interactive double-taps, added `e.repeat` guards on toggle keys, cached minimap CSS dimensions & keyed squad-strip rebuilds, fixed audio `safetyTimer` & `visibilitychange` resume + `ctx.close()` in `dispose()`, tightened `readWebpDims()` & MP3 assertions, and added 2 new regression tests (`12/12` PASS).
  - **Locked Map 1 Advisory (No Geometry Changed):** Slice 5 noted `royal_causeway` `bridge_rail_s2`/`s3` meet at `(1920, 1080)` on `LANE_Y=1080`; left intentionally untouched per standing `b95f0bb` Map 1 terrain/collider lock.

---

## 15. v8.28.0 Animated Biome Guardians (4×4 Golem Walk, Double-Fist Ground Slam & Ground-Crack Fissures)

- **Baseline:** Drop-in patch atop GitHub `origin/main` (`ef19da9`, user's mob-relocation & cross-rail aggro tweak atop `9d42941` `v8.27.0`).
- **4 Bespoke `1024×1024` `4×4` Animated Biome Guardian Sprite Sheets (`public/assets/webp/`):**
  - **Map 1 (`royal_causeway_modular`) — Obsidian Warden (`obsidian_warden`):** `CUSTOM_08a_Obsidian_Warden_4x4.webp` (legacy `CUSTOM_08a_Obsidian_Warden.webp` preserved for backward compatibility).
  - **Map 2 (`sanctuary_valley_modular`) — Sylvan Elder Treant (`sylvan_treant`):** `CUSTOM_08c_Sylvan_Treant_4x4.webp`.
  - **Map 3 (`luminous_mire_modular`) — Mire Spore Behemoth (`mire_behemoth`):** `CUSTOM_08d_Mire_Behemoth_4x4.webp`.
  - **Map 4 (`sakura_shrine_modular`) — Crimson Komainu Guardian (`sakura_komainu`):** `CUSTOM_08e_Sakura_Komainu_4x4.webp`.
  - All 4 sheets processed via ACVE border-seeded BFS magenta stripping + enclosed hole clearing + 2px edge despill + `(0.5, 1.0)` bottom-center cell normalization, with standardized 4-row animation layout: Row 0 Idle, Row 1 Heavy Golem Walk, Row 2 Double-Fist Ground Slam (`C0` windup → `C1` overhead raise → `C2` floor impact → `C3` crater crouch), Row 3 Seismic Roar.
- **Engine & Boss Choreography Wiring (`src/modules/neutralBoss.ts`, `src/legacy/data.ts`, `src/modules/pixiRenderAdapter.ts`, `src/legacy/engine.ts`):**
  - Added `BIOME_GUARDIAN_PROFILES` and `getBiomeGuardianProfile(mapId)` with map-specific EN/ZH names, sheet keys, accent/crack-glow/ring/dust palettes, and base stats.
  - Added heavy golem walk cycle (`walkPhase`) emitting footstep dust + subtle footfall mini-cracks on heavy step frames (`Col 1` & `Col 3`), 2-phase Double-Fist Ground Slam (`slamWindupT = 0.34s` overhead warning ring → `slamImpactT = 0.42s` slam impact with primary + `45%` AoE splash, persistent radial jagged glowing ground-crack fissures `nb.cracks[]`, flying rock flecks, shockwaves, camera micro-shake `7`, and SFX), and `1.1s` respawn roar (`roarAnimT`).
  - Registered all 4 sheets in `SPRITE_SHEET_KEYS` (`pixiRenderAdapter.ts`), updated `scripts/verify_dist.mjs` (`304 WebP + 2 MP3` + `1024×1024` dimension assertions for `CUSTOM_08*_4x4.webp`), and expanded `tests/regression.test.ts` to `16` automated tests.

---

## 16. v8.28.1 – v8.30.0 Unified Release — Distinct Biome Guardians, Unobstructed Hero Ultimate & Complete Neutral Ecosystem (ACTIVE HANDOFF)

- **Baseline:** Unified drop-in patch atop GitHub `origin/main` (`ef19da9`, user's mob-relocation & cross-rail aggro tweak), combining `v8.28.0` + `v8.28.1` + `v8.29.0` + `v8.30.0` in a single atomic package. **Map 1 (`royal_causeway_modular`) terrain & collider geometry (`b95f0bb`) is 100% UNTOUCHED.**
- **`v8.28.1` Distinct Animated Biome Guardians (All 4 Approved):**
  - Guard 01 (`Obsidian Warden`) retained; Guards 02–04 redesigned from scratch with distinct silhouettes: **Sylvan Elder Treant** (Map 2 living tree-spirit), **Mire Spore Behemoth** (Map 3 quadrupedal mushroom toad-beast), and **Crimson Komainu Guardian** (Map 4 4-legged shrine lion-dog).
- **`v8.29.0` Unobstructed Hero Ultimate & Skyward Ascension Pose:**
  - Moved Ultimate ground mandala/rings + backlit golden shoulder halo **under** the hero sprite (`src/modules/overlayRenderer.ts`), replaced the `340×340` center blotch with a Hollow-Center Sacred Lotus Floor Mandala (`src/legacy/combat.ts`) & hollow-ring activation particles (`src/modules/combatActions.ts`).
  - Replaced `720°` card-flip with a 3-phase `0.68s` Heroic Skyward Ascension Pose (`Row 3 Col 0 → Row 3 Col 1 → Row 2 Col 3`, strictly honoring the `Row 3 Col 2` ban, wide `r = 60px` orbiting runes in `src/modules/heroChoreography.ts`) with full movement/combo fluidity during active Ult.
- **`v8.30.0` Complete Neutral Mob Ecosystem & Multi-Level Habitat Packs (All 6 Sheets Approved):**
  - **4 Animated `1024×1024` `4×4` Map Colossi (`public/assets/webp/`):** `CUSTOM_08f_Colossus_Jade_Sentinel_4x4.webp` (Map 1), `CUSTOM_08g_Colossus_Crystal_Hydra_4x4.webp` (Map 2), `CUSTOM_08h_Colossus_Angler_Leviathan_4x4.webp` (Map 3), `CUSTOM_08i_Colossus_Kitsune_Spirit_4x4.webp` (Map 4) — replacing the `IMGS.bugKing` placeholder in `overlayRenderer.ts` (`136×136`, Row 0 Idle / Row 1 Move / Row 2 Attack / Row 3 Skill Surge, biome aura rings & HP bars).
  - **4 Animated Biome Guardian Lackeys (`CUSTOM_08j_Biome_Lackeys_4x4.webp`):** R0 Obsidian Ember Imp, R1 Sylvan Sapling Sprite, R2 Mire Spore Tadpole, R3 Shrine Paper-Lantern Spirit — wired in `src/modules/neutralBoss.ts` keyed off `nb.sheetKey` (`Col 0–1` hover/move, `Col 2–3` attack lunge).
  - **Multi-Level Habitat Packs (`CUSTOM_17b_Biome_Habitat_Mobs_4x4.webp`):** R0 Marble Sun-Scarab, R1 Verdant Crystal Elk, R2 Will-o'-Wisp Mire Frog, R3 Sakura Origami Tanuki. Non-jackpot `WORLD.NEUTRAL_CAMPS` in `src/legacy/engine.ts` spawn 3-unit packs alternating **Starter Habitats (`[Lv.1 Scout, Lv.3 Veteran, ★ Lv.5 Alpha]`)** and **Deep Habitats (`[Lv.4 Guard, Lv.7 Elite, ★ Lv.9 Alpha]`)** with scaled `maxHp`/`atk`/`xp`/`gold`/`packScale` (`0.76×–1.24×`), tier-colored HP bars, Alpha rings, `Lv.X`/`★ Lv.X` labels, and coordinated habitat pack aggro in `src/modules/simTick.ts`.
- **Verification (`v8.30.0`):** `npx tsc --noEmit` (`0` errors) · `npm test` (`16/16` PASS) · `npm run build` · `npm run verify` (`310 WebP + 2 MP3`, relative `./`, `0` CDN) · `sha256sum -c SHA256SUMS` · Playwright Chromium live QA (`0` console/page errors, Map 1 `[1, 3, 5]` & `[4, 7, 9]` habitats + Map 4 Komainu + 4 Paper-Lantern Lackeys visually confirmed).

---

## 17. v8.31.0 Balance & Tactical Camera Upgrade (1.5× Warden HP, 0.5× Camera Zoom, 300% AI HP Cap)

- **1.5× Special Warden (Biome Guardian) HP (`src/modules/neutralBoss.ts`, `src/legacy/engine.ts`):** Raised Relic-dropping Biome Guardian base HP by `1.5×` (`4600 → 6900`, floor `1200 → 1800`) across all 4 maps, with live AI HP slider fallback aligned to `6900`.
- **4-Step Tactical Camera Zoom down to `0.5×` (`src/legacy/engine.ts`, `src/modules/inputControls.ts`, `index.html`):** Upgraded `#btn-zoom-quick` / `#btn-zoom-pause` / `X` keybind from 2-step (`1.0× / 0.85×`) to a 4-step cycle (**`1.0× → 0.85× → 0.65× → 0.5×`**) plus `window.KaiMLBB.setCameraZoom(z)` (`0.5..1.0`), with pointer-aim `effZ` floor lowered to `0.45`.
- **Bug King / AI Enemy HP Slider Extended to `300%` (`index.html`, `src/legacy/engine.ts`, `src/legacy/data.ts`, `src/css/theme.css`):** Raised both Start and Pause sliders & `localStorage` clamps from `70%–200%` to **`70%–300%`** (`step="5"`), added **`250%`** and **`300%`** quick-preset buttons in a responsive 6-column grid (3-column on narrow portrait), and updated EN/ZH helper notes.
- **Verification:** `npx tsc --noEmit` (`0`), `npm test` (`17/17` PASS), `npm run build`, `npm run verify` (`310 WebP + 2 MP3`, `0` CDN), `sha256sum -c SHA256SUMS`, and Playwright Chromium live visual QA at `0.5×` zoom & `300%` AI HP (`0` errors).

---

## 18. v8.32.0 Duo Comic Banner, Map 3 Fountain Heart Alignment & Surgical Map 1 Citadel Gate Opening

- **Uncropped Duo Combo Comic Strip (`src/css/theme.css`):** Replaced fixed `176px` `object-fit: cover` crop + `skewX/scale(1.06)` on `.duo-comic-strip` with a full-aspect flex column (`width: min(640px, 88vw)`, `object-fit: contain`, `object-position: center top`, caption bar docked below artwork) so both heroes' full heads and full `960×412` banner display cleanly.
- **Map 3 Luminous Mire Heart Crystal Alignment (`src/legacy/data.ts`, `src/modules/overlayRenderer.ts`):** Centered `HEART` and `waterX/waterY` from `(488, 1180)` to `(588, 1245)` so the Lotus Heart crystal sits directly atop the cyan crystal fountain.
- **Surgical Map 1 West Imperial Citadel Entrance (`public/assets/webp/RC_WEST_IMPERIAL_CITADEL_V2.webp`):** Surgically removed the curved east-facing balustrade railing across the main entrance (`x=685..860, y=345..632`, preserving exact `905×853` dimensions and 100% of all other citadel art; **zero changes to locked Map 1 `b95f0bb` terrain/colliders**).
---

## 19. v8.33.0 – v8.34.2 Cumulative Release — 16-Frame Hero Kai & Companions (T1–T3), Painted Slashes/Projectiles, 4 Biome Guardian Floor Finishers & All 7 Bug Kings Signature VFX (ACTIVE HANDOFF)

- **Baseline:** Cumulative drop-in pack atop GitHub `origin/main` (`e7fe1cf`, `v8.31.0`), bundling **`v8.32.0` + `v8.33.0` + `v8.34.0` + `v8.34.1` + `v8.34.2`** in one atomic Antigravity Git Push Pack. **Map 1 (`royal_causeway_modular`) terrain/colliders (`b95f0bb`) remain 100% UNTOUCHED.**
- **`v8.33.0` Hero Kai 16-Frame Combat Sheets (T1–T3) + Painted Guardian Heavy Floor Finishers:**
  - Wired `CUSTOM_19_Kai_T1_Attack16_4x4.webp`, `CUSTOM_19B_Kai_T2_Attack16_4x4.webp`, `CUSTOM_19C_Kai_T3_Attack16_4x4.webp` (`1024×1024`, staff locked right, Rows 0–3 for Combo 1/2/3 + S1; Ult stays on canonical sheet and strictly honors `Row 3 Col 2` ban).
  - Wired `CUSTOM_21_Kai_Tier3_ImpactVFX_2x2.webp` (Tier-escalating Kai FX `T1 → T2 → T3` with painted impact bursts) and `CUSTOM_20_Guardian_HeavyFloor_VFX_2x2.webp` (all 4 Biome Guardians' 3-Stage Telegraph → Eruption → 3s Painted Heavy Elemental Floor Hazard across Maps 1–4).
- **`v8.34.0` – `v8.34.1` Allied Companions 16-Frame T1–T3 + Painted VFX/Projectiles + Kai Painted Slashes:**
  - Generated, ACVE-cleaned, and wired all 9 Companion `1024×1024` 16-frame combat sheets (`CUSTOM_28/28B/28C` Sage Lin, `CUSTOM_29/29B/29C` Ironwood, `CUSTOM_30/30B/30C` Sunpetal) for both playable hero selection and AI `allyPartners` (`src/legacy/squad.ts`, `src/modules/heroChoreography.ts`, `src/modules/overlayRenderer.ts`).
  - Wired `CUSTOM_22_Companion_VFX_2x2.webp` (Sacred Water-Lotus Burst, Golden Hexagonal Aegis Bastion Dome, Solar Flare Starburst, Solar Arrow-Rain Pillar), `CUSTOM_22B_Companion_Projectiles_2x2.webp` (painted Companion projectiles), and `CUSTOM_23_Kai_Painted_Slashes_2x2.webp` (Hero Kai hand-painted crescent slashes in `src/legacy/combat.ts`).
- **`v8.34.2` All 7 Bug Kings Painted Signature VFX (`CUSTOM_23_BugKing_Signature_VFX_2x2.webp`):**
  - Confirmed and wired all **7 Bug Kings** in `src/modules/overlayRenderer.ts` (`drawBugKingSignatureVfx`):
    1. **Original 6-Limb Void Bug King (`bugKing`, `S.rival`)** → `CUSTOM_23` Q0 Abyssal Void Rift Eruption (+ Tier-3/Ult dual counter-rotating crown burst).
    2. **Frost-Crystal Mantis King (`frost`)** → `CUSTOM_23` Q1 Glacial Shatter Nova.
    3. **Clockwork Brass Emperor (`clockwork`)** → `CUSTOM_23` Q2 Chrono Brass Gear-Shockwave.
    4. **Solar Ember Sovereign (`solar`)** → `CUSTOM_21` Q0 Volcanic Solar Fireburst (+ `CUSTOM_20` Q0 Molten Magma Crest on Ult).
    5. **Abyssal Phantom Lord (`phantom`, `bugKingCaped`)** → `CUSTOM_23` Q0 Amethyst-Void Rift Eruption.
    6. **Venomthorn Stag Lord (`venom`)** → `CUSTOM_23` Q3 Toxic-Tempest Storm Burst.
    7. **Thunderwing Tempest King (`storm`)** → `CUSTOM_23` Q3 Tempest-Lightning Burst.
- **Verification (`v8.34.2`):**
  - `npx tsc --noEmit` → **0 errors**
  - `npm test` → **21/21 PASS**
  - `npm run build && npm run verify` → **`DIST VERIFY PASS: 328 WebP + 2 MP3, relative ./ paths confirmed, 0 CDN links across HTML/JS/CSS.`**
  - `sha256sum -c SHA256SUMS` → **100% OK**
  - Live Playwright Chromium QA (`4v7` mode, Original Void Bug King + 6 Parallel Kings + 3 Companions) → **0 console/page errors**, visually verified.
- **Antigravity Git Push Commands (from local repo root after extracting `v8.32_to_v8.34.2` Pack):**
  ```bash
  npx tsc --noEmit && npm test && npm run build && npm run verify
  sha256sum -c SHA256SUMS
  git status -s
  git add -A
  git commit -m "feat(v8.32-v8.34.2): Duo comic & Map 1/3 fixes, 16F Kai & Companions T1-T3, painted VFX/slashes/projectiles, Guardian floor finishers, & all 7 Bug Kings signature VFX"
  git push origin main
  ```
