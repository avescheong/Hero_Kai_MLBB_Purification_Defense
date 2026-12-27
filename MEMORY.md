# MEMORY.md — Hero Kai: Sanctuary of the Kind Heart (v6.8.1)

- **Exact Resume Pointer**: **v6.8.1 Settings, Inventory UX, Mobile Landscape HUD & Base Defense Upgrade** built atop v6.8.0 (strict TypeScript, Vite 5 `base: './'`, PixiJS v8, 6 anti-hang guards, zero `@ts-nocheck`). Verified `tsc --noEmit` (0 errors), `vite build` PASS, `verify_dist.mjs` PASS (`45 WebP + 2 MP3`, `0 CDN links`), and multi-viewport browser QA PASS (`1280×800`, `844×390` `4v7` Sanctuary Valley, `390×844`).
- **v6.8.1 Features Added**:
  1. **Keyboard Shortcut Settings (`src/modules/keybinds.ts` + `#keybinds-dialog`)**: Remap all 24 actions from Start Setup, Pause Menu, or Atelier Shop; duplicate auto-swap, `Esc` cancel, live HUD badge / tooltip / Skills Guide sync (`localStorage: kai_mlbb_keybinds_v1`).
  2. **AI Enemy HP Slider (`70%`–`200%`, step `5%` + presets)**: Synchronized across Start & Pause menus (`localStorage: kai_mlbb_ai_hp_pct`); zero-drift live rescaling via `baseMaxHp` on enemy Bug Kings, minions, and Colossus.
  3. **6-Slot Inventory Drag-and-Drop & Inline Keybinds**: Pointer drag-swap (bounding-rect hit-testing inside `<dialog>` and `force-landscape`) + inline key buttons inside `#shop-inv-bar` and `⌨` edit mode / right-click on `#equipped-strip`.
  4. **Mobile Landscape HUD Redesign & Fullscreen Button**: Topbar & Menu fullscreen button (native Fullscreen API + synchronous `fullscreenEnabled` check + `.immersive-hud` fallback for iPhone Safari + web-app meta tags); single-row topbar (removed `::before` overlap on short landscape), `#shop-rail` hidden on short landscape, compact horizontal 3-ally card (`198px` clear of joystick), top-docked Atelier FAB, hidden world-space `"Tap Atelier"` pill at base, horizontal low bottom dock (`844×390`), and `52.96px` portrait clearance (`390×844`).
  5. **Strict All-Towers-Before-Base Lock & Active Base Defense (`390px`)**: Neither `Heart` nor `Rift` takes damage until all team towers fall; both fire range-based defense shots with beams and sightlines (overcharged + `95px`/`120px` knockback while towers stand).
  6. **Progressive Respawn (`+3s` per death)**: Kai `7.5 + (deaths-1)*3`, Ally Partners `8.5 + (deaths-1)*3`, Enemy Bug Kings `10 + (deaths-1)*3` (live countdown in `#vital-hp-text`).
  7. **Slot-1 Chooseable Status Skill**: `frost_slow` / `venom_poison` / `thorn_bleed` (`0 MP · 12s CD`, `265px` pulse, `CUSTOM_14_Status_Effects_VFX_4x4.webp`, `localStorage: kai_mlbb_status_skill`); Recall preserved in Atelier Shop.
- **Art Drop-In (Batch 2B) Complete**: All 4 painted `MAP_VALLEY_*_2560x1440.webp` tiles, `CUSTOM_29–32`, `PORTRAIT_06`/`08–11`, plus `CUSTOM_33_Sanctuary_Valley_Props_4x4.webp` and `CUSTOM_34_Extra_Monster_Summons_4x4.webp` (**45 WebP + 2 MP3** total in `public/assets/`).
- **Archive Hygiene**:
  - Legacy v6.1.1 vanilla build archived to `99_Archive_Superseded/mlbb_kai_purification_defense_v6_1_1_legacy_vanilla.zip` (62 files).
  - Superseded v4.4/v4.5/v5.0 `.docx` docs moved to `99_Archive_Superseded/docs_v4_5/`.
  - v6.8.0 source archive preserved at `99_Archive_Superseded/mlbb_kai_purification_defense_v6_8_0_hardened_optimized_antigravity.zip`.
- **Architecture Summary**:
  - `src/engine/` (5): `loop.ts`, `eventQueue.ts`, `spatialGrid.ts`, `pool.ts`, `hudBridge.ts`.
  - `src/modules/` (12): `atelierShop.ts`, `combatActions.ts`, `engineTypes.ts`, `hudHelpers.ts`, `hudSync.ts`, `inputControls.ts`, `keybinds.ts`, `overlayRenderer.ts`, `pixiRenderAdapter.ts`, `rivalAi.ts`, `simTick.ts`, `statusSystem.ts`.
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
