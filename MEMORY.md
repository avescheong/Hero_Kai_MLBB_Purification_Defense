# MEMORY.md — Live Execution State (`Hero_Kai_MLBB_Purification_Defense`)

- **Last Updated:** 2026-12-31 21:00 MYT
- **Active Phase:** `v8.54.1` Regression Overhaul Sealed & Cumulative Antigravity Git Push Pack Ready
- **Current Blocker:** None (VM blocks `git push`; push via Antigravity using the cumulative ZIP)
- **Last Gate Verdict:** `PASS` — `tsc --noEmit` (0 errors) · `npm run typecheck:tests` (0 errors) · `npm test` (86/86 PASS, 1.33s) · `npm run build && npm run verify` (351 WebP headers valid + 2 MP3, 6 index refs resolved, Dojo SHA-256 parity OK, 0 CDN) · `sha256sum -c SHA256SUMS` (100% OK)
- **Exact Resume Pointer:** Push `Hero_Kai_MLBB_Purification_Defense_v8.46.4_to_v8.54.1_Antigravity_Git_Push_Pack.zip` to GitHub `origin/main` via Antigravity, then resume Hero Kai's 3-hit normal combo refinement in `public/kai_animation_dojo.html` (only if further tweaks are requested).

## Completed Checkpoints (Do Not Redo)
- [x] **v8.47.0–v8.50.1:** Locked Hero Kai (`v8.48.2`), Sage Lin (`v8.49.5`), Ironwood (`v8.49.6`), Sunpetal (`v8.49.8`) 3-beat kits & standalone Animation Dojos (`public/kai_animation_dojo.html`, `public/companion_animation_dojo.html`); Royal Causeway 2048px bake; 9-slice deep-audit fixes.
- [x] **v8.51.0–v8.53.0:** Playable Bug King, MP-draining 0-DMG 5s Flicker, Two-Faction Team Play (Bug King Void Team on Right Base vs Sanctuary Hero Team on Left Base), revamped two-faction start menu, and all 6 Parallel Bug Kings playable (11 total playable heroes).
- [x] **v8.54.0 (`9daf7b5`):** 9-slice audit hardening — Void Atelier click-zone & terrain symmetry, striker partner AI, Sanctuary rival respawn guard, and telemetry faction fields.
- [x] **v8.54.1:** 9-slice regression deep audit + full 4-step regression overhaul:
  - Fixed 5 non-animation production bugs (`resetPixiAdapterState` wired on Pixi destroy, `coverFloor` aligned between `engine.ts` and `overlayRenderer.ts`, Sanctuary rival fallback to `IMGS.kai`, `atelierShop` `escapeHtml` + removed broken `#btn-recall.click()`, `NaN` guards in `leapPhysics.ts` and `fogAndWards.ts`).
  - Added `tsconfig.test.json` + offline `tests/node-shims.d.ts` + `npm run typecheck:tests` + `tests/helpers/shims.ts` (`afterEach` global teardown).
  - Added 4 modular behavioral test suites (`engine_primitives`, `status_and_combat`, `terrain_and_render`, `ui_shop_audio`) bringing suite to **86/86 PASS**.
  - Hardened `scripts/run_tests.mjs` (recursive discovery, inline sourcemaps, strict unhandled rejections), `scripts/verify_dist.mjs` (all 351 WebP headers, `dist/index.html` ref resolution, protocol-relative URL block, `public/` ↔ `dist/` Dojo SHA-256 parity), and `.github/workflows/ci.yml`.
- [x] **Continuity & Docs Sync (`v8.54.1`):** Updated `agent.md`, `MEMORY.md`, `ANTIGRAVITY_HANDOVER.md`, `README.md`, `ANTIGRAVITY_GIT_PUSH_INSTRUCTIONS.md`, `SHA256SUMS`, and cumulative ZIP pack.

## Verified Decisions & Standing Locks
- **Locked Dojo SHA-256 Hashes (0 bytes changed):**
  - `kai_animation_dojo.html`: `a87d9334d35c3ea0c891eeacdef6da9f76523758381f323b6842787b639e26e2`
  - `companion_animation_dojo.html`: `5997824244e651ef8885ccee8dac34c2f6bd707a8a5573bbebc079c511eb885d`
- **Deferred Parity Item:** Left `public/companion_animation_dojo.html` (`computeSpinGhostPose` and `squashStrength = 0.20`) untouched to strictly preserve locked Dojo animations.
- **Standing Locks:** Map 1 (`royal_causeway_modular`) terrain/colliders (`b95f0bb`) untouched; Hero Kai `Row 3 Col 2` ban; `0` CDN links; relative `./` paths; no `desynchronized: true`; no optional `heart?:` on `GameState`; `dist/` gitignored; Drive `agent.md` read-only.

## Dead Ends / Do-Not-Repeat
- **VM Sandbox Limits:** `git push origin main`, `rm`, and `http://127.0.0.1` in headless Chromium are blocked in VM; always use `file://` with `--allow-file-access-from-files` for Playwright QA and push via Antigravity ZIP.
- **`tsconfig.test.json` Offline Types:** `@types/node` is not installed in `node_modules`; keep `tests/node-shims.d.ts` and inherit `strict: true` from `tsconfig.json` (never set `noImplicitAny: false` in `tsconfig.test.json` or `src/` strictNullChecks infer `never`).
- **CI Test Coupling:** `tests/regression.test.ts` checks for `npx tsc --noEmit` in `.github/workflows/ci.yml`; keep that exact command string when extending CI steps.
- **ESLint/JSDoc `/**/` Trap:** Never write `tests/**/*.test.ts` inside a JS `/* ... */` block comment (`*/` prematurely terminates the comment).

## Next Queue
1. Push cumulative `Hero_Kai_MLBB_Purification_Defense_v8.46.4_to_v8.54.1_Antigravity_Git_Push_Pack.zip` to GitHub `origin/main` in Antigravity and verify GitHub Actions CI + Pages deploy.
2. Resume Hero Kai's 3-hit normal combo visual tuning in `public/kai_animation_dojo.html` (keeping Ult sky-drop, S2, S1 ripple, and Recall locked).
3. Add a headless Playwright Chromium E2E smoke test job to `.github/workflows/ci.yml` covering `dist/index.html` and both Dojos.
