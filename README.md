# Hero Kai: Sanctuary of the Kind Heart (v8.54.1)

An MLBB-inspired, non-violent **Kind Heart Purification Defense** MOBA built with **strict TypeScript, Vite 5, and PixiJS v8** — offline-first, zero-CDN, bilingual (`EN / 繁體中文`), and hardened for WCAG AA contrast & mobile landscape ergonomics.

**Play Live (GitHub Pages):** https://avescheong.github.io/Hero_Kai_MLBB_Purification_Defense/

## Key Features
- **Two-Faction Team Play & 11 Playable Heroes (`v8.51.0–v8.54.0`)**: Choose **Sanctuary Team** (Left Base — **Hero Kai**, **Sage Lin**, **Ironwood Tank**, **Sunpetal Archer**) or **Void Bug King Team** (Right Base — **Void Bug King** + all **6 Parallel Bug Kings**: *Frost Mantis*, *Clockwork Brass Emperor*, *Solar Ember Sovereign*, *Abyssal Phantom Lord*, *Venom Stag King*, *Storm Tempest King*). Includes a revamped two-faction start menu, East/West mirrored Atelier & terrain symmetry, striker partner AI, MP-draining 0-DMG 5s Flicker, and full **Duo Combos** across all 11 heroes (`COMIC_DUO_*.webp`).
- **Locked 3-Beat Hero/Companion Choreography & Standalone Animation Dojos (`v8.47.0–v8.50.1`)**:
  - Dedicated 16-frame (`4×4`) T1/T2/T3 combat sheets, 60 FPS pure-code `turnSmoothing.ts` (thin-edge `turnScaleX`, angular-phase spin ghosts, 80ms damped walk turns), high-arc `leapPhysics.ts` Z-jumps with detached shrinking shadows, and locked 3-beat kits for **Hero Kai** (`v8.48.2` Grand Thunder), **Sage Lin** (`v8.49.5` Water-Lotus Bubble Cascade), **Ironwood** (`v8.49.6` Tectonic Earth Slam), and **Sunpetal** (`v8.49.8` Grand Crimson Arrow-Rain + Red Thunder).
  - Ships standalone offline **Animation Dojos** (`public/kai_animation_dojo.html` and `public/companion_animation_dojo.html`) verified byte-identical in `dist/`.
- **4 All-Modular Elegance Arenas (`0-BG TILEMAP`)**: Single-bake 9-slice modular tilemap engine (`tilemapEngine.ts`) with zero legacy backdrop images, per-map lazy texture loading (`mapLoader.ts`), and interactive `F9` Terrain Debug Overlay:
  - **Royal Causeway · Imperial Elegance (`royal_causeway_modular`)** — 1-lane `3840×2160` (2048px bake), West Imperial Citadel V2 & East Obsidian Fortress V2, organic Catmull-Rom S-curve river, arched white-marble lotus bridge, and 4 neutral camps.
  - **Sanctuary Valley · Sylvan Elegance (`sanctuary_valley_modular`)** — 2-lane `5120×2880`, Y-fork emerald lagoon with dry Sunken Lotus Island, 2 angled Wisteria bridges + bottom marble bridge, and 6 wildlife habitats.
  - **Luminous Mire · Whispering Fen (`luminous_mire_modular`)** — 2-lane `4200×2360` bioluminescent marshland with sweeping elliptical boardwalks, 2 timber lantern bridges, and muddy bog slow zones.
  - **Sakura Shrine · Kyoto Elegance (`sakura_shrine_modular`, AI Advantage Trial)** — 3-lane `3840×2160` with tuned `aiAdvantage` modifiers, 3 arched vermilion lantern bridges with firefly trails, and 4 secret shrines/caches.
- **Complete Neutral Ecosystem & 3-Stage Biome Guardians (`v8.28.0–v8.41.0`)**: 4 bespoke animated `4×4` Biome Guardians (*Obsidian Warden*, *Sylvan Elder Treant*, *Mire Spore Behemoth*, *Crimson Komainu*) with 3-stage telegraphed floor-hazard finishers, 4 animated Map Colossi, 4 Biome Lackeys, multi-level Habitat Packs (`[Lv.1,3,5]` / `[Lv.4,7,9]`), and a contestable Relic Altar granting *Heart of Sanctuary*.
- **WC3 Mouse Controls, Control Mode Toggle & Exportable Telemetry (`v8.37.0–v8.43.0`)**: Right-click ground move & enemy auto-chase lock (`mouseControls.ts`), keyboard press-aim-press skill steering, Auto/Mouse/Touch control mode toggle, spatial stereo Z-jump audio & Calm-safe mobile haptics, 10-second pre-battle countdown with recommended opener, symmetric comeback XP/bounty balance (`combatBalance.ts`), AI Tactics HUD badges, and `kai-mlbb-telemetry/v1` JSON match export (`#btn-export-telemetry`).
- **Fog of War, Spy Wards, WC3 Inventory & Studio BGM**: Allied vision circles & Spy Wards (`fogAndWards.ts`), companion **`👁 Sweep`** stance, 24 remappable keybinds (`keybinds.ts`), drag-and-drop 6-slot `F1–F6` inventory, live `70%–300%` AI Enemy HP slider, Jing Si aphorisms, procedural biome ambient soundscapes, and dual-track studio BGM (*Sanctuary Calm* / *Arena Battle*).
- **4-Layer Regression Suite & CI Quality Gate (`v8.54.1`)**:
  - Offline strict TypeScript checks for both `src/` (`npm run typecheck`) and `tests/` (`npm run typecheck:tests`, `tsconfig.test.json`).
  - **86 automated tests** across 5 modular suites (`regression`, `engine_primitives`, `status_and_combat`, `terrain_and_render`, `ui_shop_audio`) with self-restoring global shims (`tests/helpers/shims.ts`), inline sourcemaps, and `--unhandled-rejections=strict`.
  - Hardened `verify_dist.mjs` (validates all `351` WebP headers, resolves `dist/index.html` `./assets/` & `./bundle/` refs, blocks external/CDN links, enforces `public/` ↔ `dist/` Dojo SHA-256 parity) + `SHA256SUMS` manifest verification in `.github/workflows/ci.yml`.

## Controls *(all shortcuts customizable in Keyboard Shortcuts)*
| Action | Default Keyboard | Mobile / Touch |
| :--- | :--- | :--- |
| Move | `WASD` / Arrows / Right-Click | Left virtual joystick |
| Basic Melee Attack (3-hit) | `7` / `Space` / Click | Right Attack button |
| Skills (`S1` / `S2` / `Ult`) | `8` / `9` / `0` | Drag-to-aim skill wheel |
| Status Skill / Regen / Flicker | `1` (Slow/Poison/Bleed) / `2` / `3` | Utility buttons |
| Overdrive (`Bloom`) / Duo Combo | `Q` / `E` | Bloom & Duo pills |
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
npm run typecheck
npm run typecheck:tests
npm test
npm run build
npm run verify
sha256sum -c SHA256SUMS --quiet
npm run dev
```
*(On Windows PowerShell, use `npm.cmd` / `npx.cmd` if script execution policy blocks `.ps1` shims.)*

## Architecture & Deployment
- `index.html` & `src/main.ts` — App shell, compact `⋯` HUD utility toggle, web-app fullscreen tags, anti-hang runtime wiring, lazy PixiJS bridge, and sequential boot.
- `src/css/theme.css` — Sunlit Botanical palette, two-faction Start Menu cards, responsive 3-viewport layout, WCAG AA contrast, and drag-and-drop / keybind / slider styles.
- `src/engine/` (`5` modules) — `loop.ts`, `eventQueue.ts`, `spatialGrid.ts`, `pool.ts`, `hudBridge.ts`.
- `src/modules/` (`35+` modules) — Combat, choreography (`heroChoreography.ts`, `companionChoreography.ts`, `turnSmoothing.ts`, `leapPhysics.ts`), AI (`rivalAi.ts`, `squadCoordinator.ts`, `aiTelemetry.ts`, `neutralBoss.ts`), terrain/tilemaps, fog/wards, Atelier shop, mouse/input controls, HUD sync, and overlay rendering.
- `src/render/rendererPixi.ts` — PixiJS v8 sprite-sheet slicing, frustum culling, and scene bridge.
- `src/legacy/` (`7` modules) — `data.ts`, `audio.ts`, `terrain.ts`, `banners.ts`, `combat.ts`, `squad.ts`, `engine.ts`.
- `public/` — `351` WebP assets (`public/assets/webp/`), `2` Studio MP3 BGM tracks (`public/assets/audio/`), and standalone Animation Dojos (`kai_animation_dojo.html`, `companion_animation_dojo.html`).
- `scripts/run_tests.mjs` & `tests/` — Zero-dependency offline TypeScript regression suite (`86` tests across 5 suites via bundled `esbuild` + `node:test`).
- `scripts/verify_dist.mjs`, `vite.config.ts`, `netlify.toml` & `.github/workflows/` — Code-split Vite production builds, CI quality gate (`ci.yml`), and GitHub Pages deployment (`deploy-pages.yml`).
