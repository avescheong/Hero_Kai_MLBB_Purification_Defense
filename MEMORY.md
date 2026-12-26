# MEMORY.md — Hero Kai: Sanctuary of the Kind Heart (v6.8.0)

- **Exact Resume Pointer**: **v6.8.0 Hardened & Optimized** unpacked to workspace root; migrated from legacy vanilla v6.1.1 to **strict TypeScript** (`strict: true`, `noImplicitAny`, `noUnusedLocals`, `noUnusedParameters`, zero `@ts-nocheck`), **Vite 5** (`base: './'`), **PixiJS v8** (`src/render/rendererPixi.ts` + `src/modules/pixiRenderAdapter.ts`), **6 anti-hang performance guards** (`src/engine/*`), **11 extracted simulation/UI modules** (`src/modules/*`), **WCAG AA contrast & `>=44px` touch ergonomics**, and automated GitHub Pages deployment (`.github/workflows/deploy-pages.yml`).
- **Art Drop-In (Batch 2B) Complete**: All 4 painted `MAP_VALLEY_*_2560x1440.webp` tiles, `CUSTOM_29–32`, `PORTRAIT_06`/`08–11`, plus `CUSTOM_33_Sanctuary_Valley_Props_4x4.webp` and `CUSTOM_34_Extra_Monster_Summons_4x4.webp` (**45 WebP + 2 MP3** total in `public/assets/`).
- **Archive Hygiene**:
  - Legacy v6.1.1 vanilla build archived to `99_Archive_Superseded/mlbb_kai_purification_defense_v6_1_1_legacy_vanilla.zip` (62 files).
  - Superseded v4.4/v4.5/v5.0 `.docx` docs moved to `99_Archive_Superseded/docs_v4_5/`.
  - Source archive preserved at `99_Archive_Superseded/mlbb_kai_purification_defense_v6_8_0_hardened_optimized_antigravity.zip`.
- **Architecture Summary**:
  - `src/engine/` (5): `loop.ts`, `eventQueue.ts`, `spatialGrid.ts`, `pool.ts`, `hudBridge.ts`.
  - `src/modules/` (11): `atelierShop.ts`, `combatActions.ts`, `engineTypes.ts`, `hudHelpers.ts`, `hudSync.ts`, `inputControls.ts`, `overlayRenderer.ts`, `pixiRenderAdapter.ts`, `rivalAi.ts`, `simTick.ts`, `statusSystem.ts`.
  - `src/render/rendererPixi.ts`, `src/types/game.ts`, `src/main.ts`, `src/css/theme.css`.
  - `src/legacy/` (7): `data.ts`, `audio.ts`, `terrain.ts`, `banners.ts`, `combat.ts`, `squad.ts`, `engine.ts`.
- **Bug King Canon Lock**: Default Void Bug King = bare black-obsidian carapace + dark glossy obsidian eyes (`CUSTOM_04` + `PORTRAIT_02`). `CUSTOM_16` = **Abyssal Phantom Lord** (`phantom`, `nativeFacing: -1`, `PORTRAIT_07`).
- **Dead Ends / Do-Not-Repeat**:
  1. In NumPy BFS luminance math, cast RGB to `np.int32` (never `np.int16`).
  2. Never enable `desynchronized: true` on 2D Canvas with multi-tile backdrops or DOM overlays (causes mid-frame scanout flicker).
  3. On Windows PowerShell where script execution policy blocks `.ps1` shims, invoke `npm.cmd` and `npx.cmd`.
  4. Keep `dist/` in `.gitignore` so Vite build outputs are not committed alongside `.github/workflows/deploy-pages.yml` and `netlify.toml`.
- **GitHub Target**: `https://github.com/avescheong/Hero_Kai_MLBB_Purification_Defense.git` (`main` → GitHub Actions `.github/workflows/deploy-pages.yml` deploys `dist/` to GitHub Pages; repo Pages source must be set to **GitHub Actions**).
