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
