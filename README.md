# Hero Kai: Sanctuary of the Kind Heart (v6.8.0)

An MLBB-inspired, non-violent **Kind Heart Purification Defense** MOBA built with **strict TypeScript, Vite 5, and PixiJS v8** — offline-first, zero-CDN, bilingual (`EN / 繁體中文`), and hardened for WCAG AA contrast & `>=44px` touch ergonomics.

**Play Live (GitHub Pages):** https://avescheong.github.io/Hero_Kai_MLBB_Purification_Defense/

## Key Features
- **Full Squad Progression (`1v1` through `2v7` / `4v7`)**: From classic `1v1` duels and `1v2`/`1v3` rotations up to **`2v7` / `4v7` Seven Kings** squad battles.
- **2 Maps**:
  - **Royal Causeway** — classic 1-lane Lotus Bridge showdown.
  - **Sanctuary Valley** — 2-lane `5120×2880` painted 4-tile valley (`MAP_VALLEY_TL/TR/BL/BR_2560x1440.webp`) with `CUSTOM_33` valley props, `CUSTOM_34` extra monster summons, per-lane tower locks, and tactical camera zoom (`X`).
- **4-Ally Sanctuary Squad**: **Hero Kai**, **Sage Lin** (Lotus-Bamboo Guardian), **Ironwood Tank**, and **Sunpetal Archer**, with live tactical stances (`Z` Guard · `C` Push · `V` Hunt).
- **7 Bug King Bosses**: **Void** (bare obsidian carapace & dark obsidian eyes — strict canon), **Frost Mantis**, **Clockwork Brass Emperor**, **Solar Ember Sovereign**, **Abyssal Phantom Lord**, **Venom Stag King**, and **Storm Tempest King**.
- **Dual-Ult `VS` Clash & Co-Op Twin-Ult**: 11 bespoke `4.0H` anime-comic Ultimate cut-in portraits (`PORTRAIT_01–11`), playable Clash Break prompts, manga comic callouts, and `2×`–`5×+` Multi-Purification streaks.
- **Living Terrain & Combat Systems**: River drag & rapids, burn-extinguish `STEAM!`, vaultable bridge railings, Dew Fruit Buds, Breeze Wind Runes, Northern River Shrine, Void Fissure Vents, `Lotus Mark` combos, S2 graze parry, and elemental status reactions.
- **WC3 6-Slot Inventory & Mythic Crafting**: Botanical consumables + Tier-2 Mythic relics (`F1–F6`).
- **Dual-Track Studio BGM & Hardened Audio**: Seamless switching between *Sanctuary Calm* and *Arena Battle* with voice-limited Web Audio SFX.
- **6 Anti-Hang Performance Guards + PixiJS v8 Adapter**: Fixed-timestep loop clamping (`src/engine/loop.ts`), deferred combat queue (`src/engine/eventQueue.ts`), spatial hash grid & staggered AI (`src/engine/spatialGrid.ts`), fixed pools & entity caps (`src/engine/pool.ts`), dirty-checked HUD bridge (`src/engine/hudBridge.ts`), and PixiJS v8 GPU adapter (`src/render/rendererPixi.ts`, `src/modules/pixiRenderAdapter.ts`).

## Controls
| Action | Keyboard | Mobile / Touch |
| :--- | :--- | :--- |
| Move | `WASD` / Arrows | Left virtual joystick |
| Basic Melee Attack (3-hit) | `7` / `Space` / Click | Right Attack button |
| Skills (`S1` / `S2` / `Ult`) | `8` / `9` / `0` | Drag-to-aim skill wheel |
| Utility (`Recall` / `Regen` / `Spell`) | `1` / `2` / `3` | Utility buttons |
| Overdrive (`Bloom`) | `Q` | Bloom pill |
| Tactical Camera Zoom | `X` | Zoom chip |
| Partner Stance | `Z` Guard / `C` Push / `V` Hunt | Partner HUD buttons |
| Botanical Atelier Shop | `B` (at Base) | Atelier button |
| WC3 6-Slot Inventory | `F1–F6` | Tap slots `1–6` |
| Terrain Debug Overlay | `F9` | — |
| Menu / Pause | `M` / `Esc` | Menu button |

## Local Development & Verification
```powershell
npm ci
npm run typecheck
npm run build
npm run verify
npm run dev
```
*(On Windows PowerShell, use `npm.cmd` / `npx.cmd` if script execution policy blocks `.ps1` shims.)*

## Architecture & Deployment
- `index.html` & `src/main.ts` — App shell, anti-hang runtime wiring, lazy PixiJS bridge, and sequential boot.
- `src/css/theme.css` — Sunlit Botanical palette, responsive 3-viewport layout, WCAG AA contrast, and `>=44px` touch targets.
- `src/engine/` (5 modules) — `loop.ts`, `eventQueue.ts`, `spatialGrid.ts`, `pool.ts`, `hudBridge.ts`.
- `src/modules/` (11 modules) — `atelierShop.ts`, `combatActions.ts`, `engineTypes.ts`, `hudHelpers.ts`, `hudSync.ts`, `inputControls.ts`, `overlayRenderer.ts`, `pixiRenderAdapter.ts`, `rivalAi.ts`, `simTick.ts`, `statusSystem.ts`.
- `src/render/rendererPixi.ts` — PixiJS v8 sprite-sheet slicing, frustum culling, and scene bridge.
- `src/legacy/` (7 modules) — `data.ts`, `audio.ts`, `terrain.ts`, `banners.ts`, `combat.ts`, `squad.ts`, `engine.ts`.
- `src/types/game.ts` — Shared TypeScript types and global `window.KaiMLBB` declarations.
- `public/assets/` — `45` WebP assets (`public/assets/webp/`) and `2` Studio MP3 BGM tracks (`public/assets/audio/`).
- `scripts/verify_dist.mjs` — Validates `dist/` asset counts, relative `./` paths, and zero external CDN links.
- `netlify.toml` & `.github/workflows/deploy-pages.yml` — Automated Vite builds; GitHub Actions deploys `dist/` to GitHub Pages on pushes to `main`.
