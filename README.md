# Hero Kai: Sanctuary of the Kind Heart (v8.61.2)

An MLBB-inspired, non-violent **Kind Heart Purification Defense** MOBA built with **Pure Canvas 2D, strict TypeScript, and Vite 5** — zero runtime dependencies (`dependencies: {}`), offline-first with Service Worker caching (`public/sw.js`), zero-CDN, bilingual (`EN / 繁體中文`), and hardened for WCAG AA contrast & mobile landscape ergonomics.

**Play Live (GitHub Pages):** https://avescheong.github.io/Hero_Kai_MLBB_Purification_Defense/

**Offline Dojos (Live):**
- Skill Lab Dojo: https://avescheong.github.io/Hero_Kai_MLBB_Purification_Defense/skill_lab_dojo.html
- Hero Kai Animation Dojo: https://avescheong.github.io/Hero_Kai_MLBB_Purification_Defense/kai_animation_dojo.html
- Companion Animation Dojo: https://avescheong.github.io/Hero_Kai_MLBB_Purification_Defense/companion_animation_dojo.html

## Key Features
- **Two-Faction Team Play, 11 Playable Heroes & Sanctuary Co-op AI (`v8.51.0–v8.55.0`)**:
  - Choose **Sanctuary Team** (Left Base — **Hero Kai**, **Sage Lin**, **Ironwood Tank**, **Sunpetal Archer**) or **Void Bug King Team** (Right Base — **Void Bug King** + all **6 Parallel Bug Kings**: *Frost Mantis*, *Clockwork Brass Emperor*, *Solar Ember Sovereign*, *Abyssal Phantom Lord*, *Venom Stag King*, *Storm Tempest King*).
  - Includes a two-faction start menu, East/West mirrored Atelier & terrain symmetry, striker partner AI, MP-draining 0-DMG 5s Flicker, and full **Duo Combos** across all 11 heroes (`COMIC_DUO_*.webp`).
  - **Sanctuary Team Co-op AI (`sanctuaryCoop.ts`)**: Void-mode Sanctuary buffs, staggered CC chain coordination, Sage Lin emergency triage heals/cleanses, and low-HP retreat/rallying.
- **Plug-and-Play S1/S2 Skill Loadouts, Skill Lab Dojo & Painted Status Cards (`v8.55.0–v8.61.2`)**:
  - **Skill Registry v2 (`src/modules/skills/`)**: Mix-and-match pre-match S1/S2 loadouts wiring 6 confirmed Dojo skills alongside each hero's signature kit:
    - **S1 Loadouts:** *Hero Signature S1*, *Chain Lightning* (5-jump diminishing arc + dense sparks, +1 jump in water), *Impale Spikes* (obsidian spires knock-up + 1.6s Stun), *Shadow Zigzag* (untargetable 4-target teleport spin-dash + Bleed).
    - **S2 Loadouts:** *Hero Signature S2*, *Bladestorm* (3s CC-immune mobile cyclone + Armor Shred), *Crystal Fissure* (glacial wall + 2.2s ice-encased Frozen & pre-baked cold mist), *Tranquility / Void Meteors* (faction-adaptive AoE Heal+Shield or meteor barrage).
  - **5 MP-Costed Kindness Spells** (*Petal Flicker*, *Sanctuary Aegis*, *Dewdrop Revitalize*, *Radiant Push*, *Portal Recall*), overall hero-level minion HP scaling, **12 Painted Status Effect Cards** (`STATUS_EFFECT_CARDS_ATLAS.webp`, `statusCardHud.ts`) with docked compact status tray & overhead status pills, and standalone **Skill Lab Dojo** (`public/skill_lab_dojo.html`).
- **Pure Canvas 2D Engine, 3-Stage Asset Streaming & Offline Cache (`v8.57.0–v8.61.2`)**:
  - Zero-dependency Pure Canvas 2D renderer replacing the prior WebGL engine (`-38%` bundle size, `0` runtime dependencies, `0` Pixi chunks).
  - T1/T2/T3 staged asset streaming (`assetPipeline.ts`), versioned Service Worker caching (`public/sw.js`), hot-loop GC pooling (`simVfxPruner.ts`, `simMinionSeparation.ts`), per-tick tower-count caching & shared `applyShieldedDamage` (`combatPrimitives.ts`), pre-baked canvas stamps (`renderStamps.ts`), and `-742 KB` unused asset pruning.
- **Locked 3-Beat Hero/Companion Choreography & Standalone Animation Dojos (`v8.47.0–v8.50.1`)**:
  - Dedicated 16-frame (`4×4`) T1/T2/T3 combat sheets, modularized choreography (`src/modules/choreography/*`), 60 FPS `turnSmoothing.ts` (thin-edge `turnScaleX`, angular-phase spin ghosts, damped walk turns), high-arc `leapPhysics.ts` Z-jumps with shrinking shadows, and locked 3-beat kits for **Hero Kai**, **Sage Lin**, **Ironwood**, and **Sunpetal**.
  - Ships locked, byte-identical standalone offline **Animation Dojos** (`public/kai_animation_dojo.html`, `public/companion_animation_dojo.html`).
- **4 All-Modular Elegance Arenas (`0-BG TILEMAP`)**: Single-bake 9-slice modular tilemap engine (`tilemapEngine.ts`, `src/modules/tilemap/*`), plug-and-play `src/maps/*` configs, per-map lazy texture loading (`mapLoader.ts`), and interactive `F9` Terrain Debug Overlay:
  - **Royal Causeway · Imperial Elegance (`royal_causeway_modular`)** — 1-lane `3840×2160` (2048px bake), West Imperial Citadel V2 & East Obsidian Fortress V2, organic Catmull-Rom S-curve river, arched white-marble lotus bridge, and 4 neutral camps.
  - **Sanctuary Valley · Sylvan Elegance (`sanctuary_valley_modular`)** — 2-lane `5120×2880`, Y-fork emerald lagoon with dry Sunken Lotus Island, 2 angled Wisteria bridges + bottom marble bridge, and 6 wildlife habitats.
  - **Luminous Mire · Whispering Fen (`luminous_mire_modular`)** — 2-lane `4200×2360` bioluminescent marshland with sweeping elliptical boardwalks, 2 timber lantern bridges, and muddy bog slow zones.
  - **Sakura Shrine · Kyoto Elegance (`sakura_shrine_modular`, AI Advantage Trial)** — 3-lane `3840×2160` with tuned `aiAdvantage` modifiers, 3 arched vermilion lantern bridges with firefly trails, and 4 secret shrines/caches.
- **Complete Neutral Ecosystem & 3-Stage Biome Guardians (`v8.28.0–v8.41.0`)**: 4 bespoke animated `4×4` Biome Guardians (*Obsidian Warden*, *Sylvan Elder Treant*, *Mire Spore Behemoth*, *Crimson Komainu*) with 3-stage telegraphed floor-hazard finishers, 4 animated Map Colossi, 4 Biome Lackeys, multi-level Habitat Packs (`[Lv.1,3,5]` / `[Lv.4,7,9]`), and a contestable Relic Altar granting *Heart of Sanctuary*.
- **WC3 Mouse Controls, Control Mode Toggle & Exportable Telemetry (`v8.37.0–v8.43.0`)**: Right-click ground move & enemy auto-chase lock (`mouseControls.ts`), Auto/Mouse/Touch control mode toggle, spatial stereo Z-jump audio & Calm-safe mobile haptics, 10s pre-battle countdown, symmetric comeback XP/bounty balance (`combatBalance.ts`), AI Tactics HUD badges, and `kai-mlbb-telemetry/v1` JSON match export (`#btn-export-telemetry`).
- **Fog of War, Spy Wards, WC3 Inventory & Studio BGM**: Allied vision circles & Spy Wards (`fogAndWards.ts`), companion **`👁 Sweep`** stance, **25 remappable keybinds (`keybinds.ts`)**, drag-and-drop 6-slot `F1–F6` inventory, live `70%–300%` AI Enemy HP slider, Jing Si aphorisms, procedural biome ambient soundscapes, and dual-track studio BGM (*Sanctuary Calm* / *Arena Battle*).
- **4-Layer Regression Suite, Playwright Smoke Gate & CI (`v8.54–v8.61.2`)**:
  - Offline strict TypeScript checks for both `src/` (`npm run typecheck`) and `tests/` (`npm run typecheck:tests`, `tsconfig.test.json`).
  - **138 automated tests** across **15 modular test suites** in `tests/` (`esbuild` + `node:test`, self-restoring `tests/helpers/shims.ts`, `--unhandled-rejections=strict`).
  - Hardened `scripts/verify_dist.mjs` (validates all `347` WebP headers + `2` MP3s, resolves `dist/index.html` refs, checks `sw.js` + loaders, enforces Pure Canvas 2D with `0` Pixi chunks & `public/` ↔ `dist/` locked Dojo SHA-256 parity, blocks external CDN links) + `SHA256SUMS` (`474` entries).
  - Headless Chromium **Playwright Production Boot Smoke Gate** (`scripts/smoke_boot_dist.mjs` / `npm run smoke`) booting `dist/index.html` and all 3 Dojos (`0` pageerrors, `0` console errors, `0` 404s) in both `.github/workflows/ci.yml` and `.github/workflows/deploy-pages.yml`.

## Controls *(all shortcuts customizable in Keyboard Shortcuts)*
| Action | Default Keyboard | Mobile / Touch |
| :--- | :--- | :--- |
| Move | `WASD` / Arrows / Right-Click | Left virtual joystick |
| Basic Melee Attack (3-hit) | `7` / `Space` / Click | Right Attack button |
| Skills (`S1` / `S2` / `Ult`) | `8` / `9` / `0` | Drag-to-aim skill wheel |
| Status Skill / Regen / Kindness Spell | `1` (Slow/Poison/Bleed) / `2` (Dew Regen) / `3` (5 MP-costed Spells, incl. Portal Recall) | Utility buttons |
| Overdrive (`Bloom`) / Duo Combo | `Q` / `F` | Bloom & Duo pills |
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
npm run smoke
sha256sum -c SHA256SUMS --quiet
npm run dev
```
*(On Windows PowerShell, use `npm.cmd` / `npx.cmd` if script execution policy blocks `.ps1` shims. `npm run smoke` requires Playwright/Chromium and runs automatically in CI.)*

## Architecture & Deployment
- `index.html` & `src/main.ts` — App shell, Kai WebP favicon, compact `⋯` HUD utility toggle, web-app fullscreen tags, anti-hang runtime wiring, and sequential lazy boot (zero static `./modules/*` or `./legacy/*` top-level imports).
- `src/css/` (`6` files) — `theme.css` plus 5 cascade-ordered partials in `src/css/partials/` covering Sunlit Botanical tokens, dialogs/shop, combat banners/squad, mobile ergonomics, and two-faction lobby/modern HUD.
- `src/data/` (`6` modules) — Modular registries for assets, heroes, i18n, items/skills, and maps/modes (`assets.ts`, `heroes.ts`, `i18n.ts`, `index.ts`, `itemsAndSkills.ts`, `mapsAndModes.ts`).
- `src/maps/` (`6` modules) — Plug-and-play map definitions (`royalCauseway.ts`, `sanctuaryValley.ts`, `luminousMire.ts`, `sakuraShrine.ts`, `types.ts`, `index.ts`).
- `src/engine/` (`5` modules) — `loop.ts`, `eventQueue.ts`, `spatialGrid.ts`, `pool.ts`, `hudBridge.ts`.
- `src/modules/` (`64` files) — Core combat/AI/UI/terrain modules plus modular subdirectories: `choreography/` (hero & companion FX), `render/` (`renderBugKingVfx.ts`, `renderPostLayer.ts`, `renderStamps.ts`), `sim/` (`simMinionSeparation.ts`, `simNeutralCamps.ts`, `simVfxPruner.ts`), `skills/` (`skillCatalog.ts`, `s1Handlers.ts`, `s2Handlers.ts`, `loadoutVfx.ts`), and `tilemap/` (`riverBakers.ts`, `tilemapPrimitives.ts`).
- `src/legacy/` (`7` modules) — `data.ts`, `audio.ts`, `terrain.ts`, `banners.ts`, `combat.ts`, `squad.ts`, `engine.ts`.
- `src/types/game.ts` — Shared game state and entity type definitions.
- `public/` — `347` WebP assets (`public/assets/webp/`), `2` Studio MP3 BGM tracks (`public/assets/audio/`), `sw.js`, and 3 standalone Dojos (`skill_lab_dojo.html`, `kai_animation_dojo.html`, `companion_animation_dojo.html`).
- `scripts/` (`run_tests.mjs`, `verify_dist.mjs`, `smoke_boot_dist.mjs`) & `tests/` — Zero-dependency offline TypeScript regression suite (`138` tests across `15` suites via bundled `esbuild` + `node:test`).
- `vite.config.ts`, `netlify.toml`, `SHA256SUMS` (`474` entries) & `.github/workflows/` — Code-split Vite production builds, CI quality gate (`ci.yml`), and GitHub Pages deployment (`deploy-pages.yml`).
