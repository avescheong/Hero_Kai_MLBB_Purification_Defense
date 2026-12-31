# Handover: Hero Kai — Sanctuary of the Kind Heart (`v8.54.3`)

- **Last Updated:** 2026-12-31 21:58 MYT
- **Status:** Active — `v8.54.3` Boot Hotfix + Playwright CI/Pages Smoke Gate Sealed (Cumulative Pack diffed from `v8.54.1` / `54cc462` baseline)
- **Repository:** `https://github.com/avescheong/Hero_Kai_MLBB_Purification_Defense`
- **Live Pages:** `https://avescheong.github.io/Hero_Kai_MLBB_Purification_Defense/`

## 1. Build Objective & Scope
An offline-first, zero-CDN, bilingual (`EN / 繁體中文`) MLBB-inspired **Kind Heart Purification Defense** MOBA built with strict TypeScript, Vite 5, and PixiJS v8 + Canvas 2D. Features Two-Faction Team Play (4 Sanctuary Heroes vs 7 Void Bug Kings — all 11 playable), 4 all-modular `0-BG` arenas, locked 3-beat hero/companion choreography with standalone Animation Dojos, WC3 classic mouse controls, an 89-test offline regression suite, and a Playwright Production Boot Smoke Gate in CI + GitHub Pages deploy.

## 2. Completed Milestones & Verification Proof (`v8.54.1 -> v8.54.3`)
- **`v8.54.3` — Playwright Production Boot Smoke Gate (`ci.yml` + `deploy-pages.yml`):**
  - Added `scripts/smoke_boot_dist.mjs` (`npm run smoke`) which serves `dist/` on local HTTP, launches headless Chromium, verifies `dist/index.html` boots all 9 `window.KaiMLBB` namespaces, opens `#start-dialog`, clicks `#btn-start-game` to launch the live canvas, and verifies both locked Dojos (`kai_animation_dojo.html`, `companion_animation_dojo.html`) render with `0` `pageerror`, `0` `console.error`, and `0` HTTP `>=400` responses.
  - Added `smoke-boot` job (`needs: verify`) to `.github/workflows/ci.yml` and gated `.github/workflows/deploy-pages.yml` with `npm run smoke` right **before** `actions/upload-pages-artifact@v3`, so any future Rollup TDZ or runtime boot error blocks broken deploys before they reach GitHub Pages.
  - Keeps `package-lock.json` untouched (`npm install --no-save playwright-core` in CI, reusing GitHub runner's pre-installed `/usr/bin/google-chrome` with automatic Chromium fallback).
- **`v8.54.2` — GitHub Pages Boot Hotfix (Rollup Circular Chunk TDZ Fix):**
  - Fixed `ReferenceError: Cannot access 'Ce' before initialization` on production boot by switching `src/main.ts` to lazy dynamic `import("./modules/pixiRenderAdapter")` inside `PIXI_BRIDGE.destroy()` and converting the 4 modular `MAP_PROP_LAYOUTS` keys in `src/modules/mapProps.ts` to lazy getters.
- **Verification Proof (`v8.54.3`):**
  - `npm run typecheck` → **0 errors** · `npm run typecheck:tests` → **0 errors**
  - `npm test` → **89/89 PASS** (`0` fail, `0` skipped)
  - `npm run build && npm run verify` → **PASS** (`351` WebP headers valid + `2` MP3, `5` `dist/index.html` refs resolved, Dojo SHA-256 parity confirmed, `0` CDN links)
  - `node --check scripts/smoke_boot_dist.mjs` + YAML validation on `ci.yml` & `deploy-pages.yml` → **PASS**
  - Live Headless Chrome QA across all 3 `dist/` pages (`index.html` + `#btn-start-game` launch, `kai_animation_dojo.html`, `companion_animation_dojo.html`) → **PASS** (`0` pageerrors, `0` console errors)
  - `sha256sum -c SHA256SUMS` → **100% OK**

## 3. Cumulative Hotfix Package (`54cc462..HEAD`)
- **Baseline:** `54cc462` (`v8.54.1`, `origin/main`)
- **Cumulative ZIP:** `Hero_Kai_MLBB_Purification_Defense_v8.54.1_to_v8.54.3_Antigravity_Git_Push_Pack.zip` (11 tiny files — includes BOTH `v8.54.2` TDZ hotfix AND `v8.54.3` Playwright CI/Pages smoke gate)

## 4. Open Questions & Blockers
- **GitHub Push:** VM sandbox blocks `git push origin main`; apply `Hero_Kai_MLBB_Purification_Defense_v8.54.1_to_v8.54.3_Antigravity_Git_Push_Pack.zip` in Antigravity to push once and fix + protect GitHub Pages.

## 5. Recommended Next Steps (Always 3)
1. **Push `v8.54.3` in Antigravity:** Unzip `Hero_Kai_MLBB_Purification_Defense_v8.54.1_to_v8.54.3_Antigravity_Git_Push_Pack.zip` over your `v8.54.1` clone, run the verification one-liner, and `git push origin main` — then confirm both `CI Quality Gate` (`verify` + `smoke-boot`) and `Build & Deploy to GitHub Pages` turn green.
2. **Resume Hero Kai's Normal Combo Refinement in the Dojo (If Needed):** Continue any remaining polish on Hero Kai's 3-hit normal combo in `public/kai_animation_dojo.html` while keeping Ult sky-drop, S2, S1 ripple, and Recall locked.
3. **Optional Mobile Viewport Assertion:** Extend `scripts/smoke_boot_dist.mjs` to also check `390×844` portrait viewport (`0px` horizontal overflow) in a future polish pass.
