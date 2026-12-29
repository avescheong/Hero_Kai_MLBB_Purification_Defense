# Hero Kai: Sanctuary of the Kind Heart (v8.31.0)

An MLBB-inspired, non-violent **Kind Heart Purification Defense** MOBA built with **strict TypeScript, Vite 5, and PixiJS v8** — offline-first, zero-CDN, bilingual (`EN / 繁體中文`), and hardened for WCAG AA contrast & mobile landscape ergonomics.

**Play Live (GitHub Pages):** https://avescheong.github.io/Hero_Kai_MLBB_Purification_Defense/

## Key Features
- **Full Squad Progression (`1v1` through `2v7` / `4v7`)**: From classic `1v1` duels and `1v2`/`1v3` rotations up to **`2v7` / `4v7` Seven Kings** squad battles.
- **4 All-Modular Elegance Arenas (`0-BG TILEMAP`)**: All 4 arenas run exclusively on the single-bake 9-slice modular tilemap engine with zero legacy backdrop images (legacy map IDs seamlessly aliased):
  - **Royal Causeway · Imperial Elegance (`royal_causeway_modular`)** — 1-lane `3840×2160` (`src/modules/royalCausewayEleganceBlueprint.ts`), whole-piece West Imperial Citadel V2 & East Obsidian Fortress V2, organic Catmull-Rom S-curve river with spline-warped bank ribbons & 3-layer shoreline flora, arched white-marble lotus bridge (water-free deck + vaultable rails), NW/SW waterfall & southern hillside cliff walls, 4 neutral ruin camp habitats, NE Rune Shrine, and non-blocking decorative boulevard ornaments.
  - **Sanctuary Valley · Sylvan Elegance (`sanctuary_valley_modular`)** — 2-lane `5120×2880` (`src/modules/sanctuaryValleyEleganceBlueprint.ts`), Y-fork emerald lagoon with dry central Sunken Lotus Island, 2 angled Wisteria bridges (`±0.23 rad`) + 1 curved bottom marble bridge (`+0.02 rad`), symmetric inner towers anchored on the sweeping cobblestone bends, 6 bespoke wildlife habitats, aqueduct & diagonal obsidian bastion perimeter walls, and tactical camera zoom (`X`).
  - **Luminous Mire · Whispering Fen (`luminous_mire_modular`)** — 2-lane `4200×2360` bioluminescent twilight marshland (`src/modules/luminousMireEleganceBlueprint.ts`) with sweeping elliptical timber boardwalks (`+10%` out-of-combat vs `-25%` swamp drag), 2 arched timber lantern bridges, continuous lagoon with dry central Mangrove Temple Island, 6 muddy bog slow zones, and 4 corner boardwalk staircase ramps.
  - **Sakura Shrine · Kyoto Elegance (`sakura_shrine_modular`, AI Advantage Trial)** — 3-lane `3840×2160` (`src/modules/sakuraEleganceBlueprint.ts`) with tuned `aiAdvantage` modifiers (`1.12×` HP, `1.10×` ATK, `1.08×` SPD, `1.12×` XP, `0.90×` wave cadence, `0.75×` enemy ward cooldown, up to 3 enemy wards, `0.90×` player vision), 3 arched vermilion bridges spanning a continuous lagoon over the dry central Sunken Lotus Island, 4 ally vs 5 enemy towers (including Void Top & Bot Inner curve guards), 6 habitats, and 4 unobstructed secret shrines/caches.
- **Complete Neutral Ecosystem, Multi-Level Habitat Packs & Unobstructed Hero Ultimate (v8.28.1 – v8.30.0)**:
  - **4 Distinct Animated `4×4` Biome Guardians (v8.28.1)**: Redesigned Guards 02–04 with distinct silhouettes — **Obsidian Warden** (Map 1), **Sylvan Elder Treant** (Map 2 living tree-spirit), **Mire Spore Behemoth** (Map 3 quadrupedal mushroom toad-beast), and **Crimson Komainu Guardian** (Map 4 4-legged shrine lion-dog) — each with heavy walk, 2-phase ground-crack slam, and seismic roar.
  - **Unobstructed Hero Ultimate & Skyward Ascension Pose (v8.29.0)**: Ground lotus mandala and golden shoulder halo render strictly **under** the hero (`overlayRenderer.ts`), replacing the old center blotch with a Hollow-Center Sacred Lotus Floor Mandala (`combat.ts`) and a 3-phase `0.68s` Heroic Skyward Ascension Pose (`heroChoreography.ts`, honoring the `Row 3 Col 2` ban) with full movement/combo fluidity during active Ult.
  - **4 Animated `4×4` Map Colossi & 4 Biome Guardian Lackeys (v8.31.0)**: Replaced the `bugKing` Colossus placeholder with 4 bespoke `1024×1024` `4×4` animated Colossi (`CUSTOM_08f` Imperial Jade-Bronze Sentinel, `CUSTOM_08g` Emerald Crystal Hydra, `CUSTOM_08h` Lantern Angler Leviathan, `CUSTOM_08i` Nine-Tailed Kitsune Spirit) and added 4 biome-matched animated Guardian Lackeys (`CUSTOM_08j_Biome_Lackeys_4x4.webp`).
  - **Multi-Level Habitat Packs (`[Lv.1, Lv.3, ★ Lv.5]` & `[Lv.4, Lv.7, ★ Lv.9]`, v8.30.0)**: Non-jackpot neutral camps spawn 3-unit habitat packs (`CUSTOM_17b_Biome_Habitat_Mobs_4x4.webp` — Marble Sun-Scarab, Verdant Crystal Elk, Will-o'-Wisp Mire Frog, Sakura Origami Tanuki) with tier-scaled size/HP/ATK/XP/gold, Alpha rings, level labels, and coordinated habitat pack aggro (`simTick.ts`).
- **4 Bespoke Animated Biome Guardians (`4×4` Golem Walk, Double-Fist Ground Slam & Persistent Ground-Crack Fissures — v8.28.0)**:
  - **Map-Specific Neutral Pit Bosses (`src/modules/neutralBoss.ts`)**: Each arena now spawns its own animated `1024×1024` `4×4` Biome Guardian (Row 0 Idle, Row 1 Heavy Golem Walk, Row 2 Double-Fist Ground Slam windup→overhead→impact→crouch, Row 3 Seismic Roar): **Obsidian Warden** (Map 1 Royal Causeway, `CUSTOM_08a_Obsidian_Warden_4x4.webp`), **Sylvan Elder Treant** (Map 2 Sanctuary Valley, `CUSTOM_08c_Sylvan_Treant_4x4.webp`), **Mire Spore Behemoth** (Map 3 Luminous Mire, `CUSTOM_08d_Mire_Behemoth_4x4.webp`), and **Crimson Komainu Guardian** (Map 4 Sakura Shrine, `CUSTOM_08e_Sakura_Komainu_4x4.webp`).
  - **Heavy Stomp Walk & 2-Phase Ground-Crack Slam**: Walking triggers alternating footfall dust bursts and mini-cracks; combat attacks enter a telegraphed `0.34s` double-fist overhead windup before slamming the floor for primary + `45%` AoE splash damage, persistent biome-tinted glowing radial ground-crack fissures (`nb.cracks[]`), flying rock flecks, shockwaves, and camera micro-shake.
- **Biome Ambient Soundscapes, Lantern Firefly Trails & 7-Slice Codebase Hardening (v8.27.0)**:
  - **Procedural Biome Ambient Soundscapes (`src/legacy/audio.ts`)**: Continuous low-volume pink-noise beds + scheduled biome accents per map (river/waterfall stream on Maps 1–2, marsh crickets on Map 3, Kyoto pentatonic wind chimes on Map 4) respecting mute, BGM toggle, Calm Mode, visibility suspend, and `dispose()`.
  - **Map 4 Vermilion Bridge Firefly Trails (`src/modules/overlayRenderer.ts`)**: Animated golden-amber lantern fireflies with trailing embers drifting across Sakura Shrine's 3 Vermilion Bridges (zero per-frame allocations, frustum-culled, disabled in Calm Mode).
  - **7-Slice Deep Audit Hardening (45 Files, ~26k LOC)**: Fixed 14 HIGH + key MED bugs & leaks across engine lifecycle, combat/AI, rendering, terrain/tilemap memory eviction, shop/HUD/touch input, and Web Audio (`12/12` regression tests PASS).
- **Locomotion Polish, Hero Choreography & MLBB Gameplay UX (v8.22.3–v8.26.0)**:
  - **13 Rebuilt `4×4` Stride Sheets**: Alternating Row 1 strides and armor/weapon fixes across Hero Kai (`T1/T2/T3`), `Ironwood` (`T2/T3`), `Sunpetal` (`T1/T2`), and bipedal Rival Kings (`Clockwork`, `Solar`, `Venom`, `Storm`), plus dynamic minion & neutral mob stride bounce/lean.
  - **Hero Choreography (`src/modules/heroChoreography.ts`)**: 5 turning-pose combat/skill sequences (3-hit whirlwind combo, magic focus turn, petal-vortex recall & teleport arrival, 180° parry counter-turn, and automatic T2/T3 720° ascension spin), locked strictly to combat follow-through/landing frames (`Row 2 Col 2/3`).
  - **Tier-Scaled Skill VFX, In-Lane Skill-Up & Quick-Buy**: T1 Jade → T2 Golden Lotus → T3 Celestial Sovereign skill VFX & dynamic `data-tier="1|2|3"` HUD bezels with rank pips (`#pips-s1/s2/ult`), in-lane golden **`+`** skill-up buttons (`#btn-up-s1/s2/ult`), MLBB Quick-Buy / Tap-to-Recall-and-Buy pills (`#shop-rail`), and tier-scaled ally partner aura rings, orbiting motes, and dual shockwaves.
- **3-Tier Sprite Evolution, FPS Sync & Procedural Minion VFX (v8.14.0–v8.19.0)**:
  - **Hero Kai, 3 Companions & 7 Enemy Kings × 3 Tiers**: Redesigned `T0–T1`, `T2–T3`, and `T4–T5 MAX` `4×4` WebP sheets with automatic item/level switching, golden `T3` corona rings, unified animation pacing (`5.2` FPS idle / `7.5–10.0` speed-scaled run / 4-frame `0.28s` attack sweep), and aligned **Row 3, Col 1** Ultimate pose across hero/companion sheets.
  - **Tier-3 Apex Minion Waves & Attack VFX**: Late-game Allied (`CUSTOM_09g–h`) and Enemy (`CUSTOM_09e–f`) Apex waves join T1/T2 waves, complete with real-time lunge, tilt, squash-stretch, melee crescent slash arcs, and ranged muzzle-burst rings (including `void_lancer`/`shadow_wisp` and base T1 waves).
- **Curved Bridge Terrain, Minion Walls & Debug Overlay (v8.20.0–v8.22.2)**:
  - **Pixel-Aligned Curved Bridge Decks & Rails**: All 8 arched/angled bridges across Maps 2–4 and the Imperial Bridge on Map 1 use curved `bridgePolys` and 4-segment arched vaultable rails (`S2` Dash to hop over), paired with continuous river polygons and nested `evenodd` dry-island clipping.
  - **Oscillation-Free Steering & Neutral-Safe Minion AI**: `steerAroundObstacles()` routes heroes and companions cleanly around full bridge mouths. Lane minions lead along `getBridgeDeckTargetY()`, obey `resolveObstacles()` hard wall/cliff/prop/tower collisions, filter aggro with `isBlockedByWall()`, and exclude neutral bosses (`isColossus`) from targeting.
  - **Interactive Terrain Debug Overlay (`F9` / `?terrainDebug=1` / `?overview=1`)**: Renders color-coded water, rapids, mud, roads, water-free bridge decks, dry islands, void zones, cliffs, red/white dashed vaultable rails, citadel back walls, solid prop/tower colliders, outer clamp, and an unobstructed HUD legend.
- **Playable Hero Picker, Cinema UI & Duo-Combo Cut-Ins**: Play as **Hero Kai**, **Sage Lin**, **Ironwood Tank**, or **Sunpetal Archer** via redesigned vertical Start Menu roster cards with a sticky launch footer, compact top-right **`⋯`** utility toggle, refined Atelier header, portrait HUD, and **Duo Combos** (`#btn-duo-combo`) with bespoke `#duo-comic-strip` cut-ins (`COMIC_DUO_*.webp`).
- **Combat Balance, Proximity XP & Audit Hardening (v8.0.2, v8.21.x, v8.22.1)**:
  - 4-segment Canvas 2D HP bars on towers, Heart, and Rift; strict `560px` proximity XP soak for both Hero & AI; `2× / 3× / 4×+` Bug King multi-kill XP scaling.
  - 6-track combat balance tuning, pairwise ally/enemy minion separation, and deep-audit fixes across `keybinds`, `combatActions`, `neutralBoss`, `tilemapEngine`, `fogAndWards`, `spatialGrid`, and `eventQueue`.
- **Frame-Pacing, GPU & Offline Regression Suite (v8.22.2)**:
  - Zero-dependency TypeScript regression suite (`npm test` -> `10` tests via bundled `esbuild` + Node `node:test`) and Vite production code-splitting (`pixi`, `engine`, `gameplay`, `tilemaps`, zero chunk-size warnings).
  - PixiJS v8 startup WebGL shader warmup, 12ms staggered GPU texture upload queue, frustum culling, graceful Canvas 2D fallback, rate-limited hit-stop, pre-baked `128×128` fog stamp, hard `< 250` projectile caps, safe Web Audio voice cleanup, and 6 anti-hang guards (`src/engine/`).
- **Fog of War, Sanctuary Spy Wards & Companion Sweep Stance**: Allied vision circles drive world and minimap fog of war (`src/modules/fogAndWards.ts`). Purchase **Sanctuary Spy Wards** (`75✨`, max stack 3, 5m lifespan, 90s stealth/invulnerability window, `440px` vision, max 5 active; `CUSTOM_08d_Spy_Ward.webp`) while rival AI counter-wards near the Warden pit. Toggle companions to **`👁 Sweep`** (`#btn-stance-sweep`) to hunt exposed enemy wards.
- **Ancient Obsidian Warden Boss & Relic Altar**: Neutral pit boss (`src/modules/neutralBoss.ts`, `CUSTOM_08a–c`) guarded by Obsidian Lackeys (damage reduction while lackeys live) drops a 10s contestable **Relic Altar** granting **Heart of Sanctuary** (`+55 Power, +450 HP, +15% Spd, +15% Lifesteal`, limit 1/hero), tracked on the minimap with a boss icon and radial claim ring.
- **Data-Driven Solid Map Props & Per-Map Lazy Texture Loader**: Collidable, depth-sorted prop sprites (`src/modules/mapProps.ts`) support per-placement `solid: false` overrides, prop-bush stealth, and AI steering (`steerAroundProps`, `resolvePropAndTowerColliders`). `src/modules/mapLoader.ts` manages active-map textures to bound mobile VRAM.
- **4-Ally Squad & 7 Bug King Bosses**: **Hero Kai**, **Sage Lin**, **Ironwood Tank**, and **Sunpetal Archer** (`Z` Guard · `C` Push · `V` Hunt · `Sweep`), facing **Void** (bare obsidian carapace & dark obsidian eyes — strict canon), **Frost Mantis**, **Clockwork Brass Emperor**, **Solar Ember Sovereign**, **Abyssal Phantom Lord**, **Venom Stag King**, and **Storm Tempest King**.
- **Slot-1 Status Skill, Towers-Before-Base & Progressive Respawn**: Choose **Frost Lotus Slow**, **Nightshade Poison**, or **Thorn Petal Bleed** (`0 MP · 12s CD`, persisted in `localStorage`). Bases (`Heart` / `Rift`) are protected until all towers fall and defend actively within `390px`. Every death adds `+3s` respawn time (`Kai`, `Ally Partners`, and `Bug Kings`).
- **Keyboard Shortcuts, AI HP Slider & WC3 6-Slot Inventory**: Remap all **24 actions** in `#keybinds-dialog` with automatic collision repair (`localStorage`), rescale enemy HP live (`70%–300%`), and drag-and-drop swap / inline-rebind `F1–F6` items on both `#shop-inv-bar` and `#equipped-strip`.
- **Fullscreen Toggle, Mobile Landscape HUD & Studio BGM**: Native Fullscreen API with `.immersive-hud` fallback, iOS anti-zoom guard, single-row topbar, compact horizontal ally card, Dual-Ult `VS` Clash portraits (`PORTRAIT_01–11`), Jing Si aphorisms, and dual-track studio BGM (*Sanctuary Calm* / *Arena Battle*).

## Controls *(all shortcuts customizable in Keyboard Shortcuts)*
| Action | Default Keyboard | Mobile / Touch |
| :--- | :--- | :--- |
| Move | `WASD` / Arrows | Left virtual joystick |
| Basic Melee Attack (3-hit) | `7` / `Space` / Click | Right Attack button |
| Skills (`S1` / `S2` / `Ult`) | `8` / `9` / `0` | Drag-to-aim skill wheel |
| Status Skill / Regen / Spell | `1` (Slow/Poison/Bleed) / `2` / `3` | Utility buttons |
| Overdrive (`Bloom`) | `Q` | Bloom pill |
| Tactical Camera Zoom | `X` | Zoom chip (inside `⋯` utilities) |
| Partner Stance | `Z` Guard / `C` Push / `V` Hunt | Partner HUD buttons (`👁 Sweep` to hunt wards) |
| Botanical Atelier Shop | `B` (at Base) | Atelier button |
| WC3 6-Slot Inventory | `F1–F6` (rebind inline or via `⌨`) | Tap to use · Drag to swap |
| Fullscreen / Immersive HUD | `⛶` button (inside `⋯` / Menu) | Tap `⛶` |
| Terrain Debug Overlay | `F9` (or `?terrainDebug=1`) | — |
| Menu / Pause | `M` / `Esc` | Menu button |

## Local Development & Verification
```powershell
npm ci
npm test
npm run typecheck
npm run build
npm run verify
npm run dev
```
*(On Windows PowerShell, use `npm.cmd` / `npx.cmd` if script execution policy blocks `.ps1` shims.)*

## Architecture & Deployment
- `index.html` & `src/main.ts` — App shell, compact `⋯` HUD utility toggle, web-app fullscreen tags, anti-hang runtime wiring, lazy PixiJS bridge, and sequential boot.
- `src/css/theme.css` — Sunlit Botanical palette, vertical Start Menu cards with sticky footer, responsive 3-viewport layout, WCAG AA contrast, and drag-and-drop / keybind / slider styles.
- `src/engine/` (`5` modules) — `loop.ts`, `eventQueue.ts`, `spatialGrid.ts`, `pool.ts`, `hudBridge.ts`.
- `src/modules/` (`27` modules) — `atelierShop.ts`, `combatActions.ts`, `engineTypes.ts`, `fogAndWards.ts`, `heroChoreography.ts`, `hudHelpers.ts`, `hudSync.ts`, `inputControls.ts`, `keybinds.ts`, `legoBuilder.ts`, `luminousMireEleganceBlueprint.ts`, `luminousMireLegoBlueprint.ts`, `mapLoader.ts`, `mapProps.ts`, `neutralBoss.ts`, `overlayRenderer.ts`, `pixiRenderAdapter.ts`, `rivalAi.ts`, `royalCausewayEleganceBlueprint.ts`, `royalCausewayLegoBlueprint.ts`, `sakuraEleganceBlueprint.ts`, `sakuraLegoBlueprint.ts`, `sanctuaryValleyEleganceBlueprint.ts`, `sanctuaryValleyLegoBlueprint.ts`, `simTick.ts`, `statusSystem.ts`, `tilemapEngine.ts`.
- `src/render/rendererPixi.ts` — PixiJS v8 sprite-sheet slicing, frustum culling, and scene bridge.
- `src/legacy/` (`7` modules) — `data.ts`, `audio.ts`, `terrain.ts`, `banners.ts`, `combat.ts`, `squad.ts`, `engine.ts`.
- `src/types/game.ts` — Shared TypeScript types and global `window.KaiMLBB` declarations.
- `public/assets/` — `310` WebP assets (`public/assets/webp/`) and `2` Studio MP3 BGM tracks (`public/assets/audio/`).
- `scripts/run_tests.mjs` & `tests/regression.test.ts` — Zero-dependency offline TypeScript regression suite (`17` automated tests via bundled `esbuild` + `node:test`).
- `scripts/verify_dist.mjs` — Validates `dist/` (`310 WebP + 2 MP3`), relative `./` paths, and zero external CDN links.
- `vite.config.ts`, `netlify.toml` & `.github/workflows/deploy-pages.yml` — Code-split Vite production builds (`pixi`, `engine`, `gameplay`, `tilemaps`); GitHub Actions deploys `dist/` to GitHub Pages on pushes to `main`.
