# MEMORY.md — Live Execution State (`Hero_Kai_MLBB_Purification_Defense`)

- **Last Updated:** 2026-12-31 21:48 MYT
- **Active Phase:** `v8.54.2` GitHub Pages Boot Hotfix Sealed & Cumulative Antigravity Hotfix Pack Ready (diffed from new `54cc462` / `v8.54.1` baseline)
- **Current Blocker:** None (VM blocks `git push`; push tiny `v8.54.1_to_v8.54.2` hotfix ZIP via Antigravity)
- **Last Gate Verdict:** `PASS` — `tsc --noEmit` (0 errors) · `npm run typecheck:tests` (0 errors) · `npm test` (88/88 PASS) · `npm run build && npm run verify` (351 WebP headers valid + 2 MP3, 5 index refs resolved, Dojo SHA-256 parity OK, 0 CDN) · Live headless Chrome `dist/index.html` boot + `#btn-start-game` match launch (`0` pageerrors, `0` console errors, all 9 `window.KaiMLBB` modules loaded) · `sha256sum -c SHA256SUMS` (100% OK)
- **Exact Resume Pointer:** Push `Hero_Kai_MLBB_Purification_Defense_v8.54.1_to_v8.54.2_Antigravity_Git_Push_Pack.zip` to GitHub `origin/main` via Antigravity and verify live GitHub Pages boots cleanly, then add a headless Playwright boot check to `.github/workflows/ci.yml`.

## Completed Checkpoints (Do Not Redo)
- [x] **v8.47.0–v8.50.1:** Locked Hero Kai (`v8.48.2`), Sage Lin (`v8.49.5`), Ironwood (`v8.49.6`), Sunpetal (`v8.49.8`) 3-beat kits & standalone Animation Dojos (`public/kai_animation_dojo.html`, `public/companion_animation_dojo.html`); Royal Causeway 2048px bake; 9-slice deep-audit fixes.
- [x] **v8.51.0–v8.53.0:** Playable Bug King, MP-draining 0-DMG 5s Flicker, Two-Faction Team Play (Bug King Void Team on Right Base vs Sanctuary Hero Team on Left Base), revamped two-faction start menu, and all 6 Parallel Bug Kings playable (11 total playable heroes).
- [x] **v8.54.0 (`9daf7b5`):** 9-slice audit hardening — Void Atelier click-zone & terrain symmetry, striker partner AI, Sanctuary rival respawn guard, and telemetry faction fields.
- [x] **v8.54.1 (`54cc462`, new cumulative packaging baseline):** 9-slice regression deep audit + full 4-step regression overhaul (5 production fixes, `tsconfig.test.json`, 4 new test suites, hardened `run_tests.mjs` & `verify_dist.mjs`, synced `agent.md`/`MEMORY.md`/`ANTIGRAVITY_HANDOVER.md`/`README.md`).
- [x] **v8.54.2 (GitHub Pages Boot Hotfix):** Fixed Rollup circular chunk TDZ crash (`ReferenceError: Cannot access 'Ce' before initialization`) on production `dist/index.html` boot:
  1. Removed top-level static `import { resetPixiAdapterState } from "./modules/pixiRenderAdapter"` in `src/main.ts` (converted to lazy dynamic `import()` inside `PIXI_BRIDGE.destroy()`).
  2. Converted the 4 modular `MAP_PROP_LAYOUTS` entries in `src/modules/mapProps.ts` (`sakura_shrine_modular`, `royal_causeway_modular`, `sanctuary_valley_modular`, `luminous_mire_modular`) from eager module-eval calls to lazy getters so Rollup chunk ordering inside `tilemaps-*.js` never executes `getRoyalCausewayEleganceAssembly()` before its `cached` variable initializes.
  3. Added 2 regression guards in `tests/terrain_and_render.test.ts` (`88/88` PASS) and verified live headless Chrome boot + clicking `#btn-start-game` (`0` pageerrors, `0` console errors).

## Verified Decisions & Standing Locks
- **Cumulative Antigravity Packaging Baseline:** `54cc462` (`v8.54.1`, `origin/main`, byte-identical to local `509f39b`). All cumulative ZIPs diff from `54cc462..HEAD` until the next user-confirmed GitHub push baseline.
- **Locked Dojo SHA-256 Hashes (0 bytes changed):**
  - `kai_animation_dojo.html`: `a87d9334d35c3ea0c891eeacdef6da9f76523758381f323b6842787b639e26e2`
  - `companion_animation_dojo.html`: `5997824244e651ef8885ccee8dac34c2f6bd707a8a5573bbebc079c511eb885d`
- **Deferred Parity Item:** Left `public/companion_animation_dojo.html` (`computeSpinGhostPose` and `squashStrength = 0.20`) untouched to strictly preserve locked Dojo animations.
- **Standing Locks:** Map 1 (`royal_causeway_modular`) terrain/colliders (`b95f0bb`) untouched; Hero Kai `Row 3 Col 2` ban; `0` CDN links; relative `./` paths; no `desynchronized: true`; no optional `heart?:` on `GameState`; `dist/` gitignored; Drive `agent.md` read-only.

## Dead Ends / Do-Not-Repeat
- **Rollup Circular Chunk TDZ Traps (v8.54.2):**
  1. Never add static runtime `import ... from "./modules/..."` or `"./legacy/..."` at the top of `src/main.ts` — it pulls the `tilemaps`/`engine` chunks into the entry chunk before `boot()` runs.
  2. Never call `*EleganceBlueprint` assembly getters eagerly at module top-level inside `src/modules/mapProps.ts` — keep `MAP_PROP_LAYOUTS` modular entries as lazy getters (`get royal_causeway_modular() { ... }`), otherwise Rollup chunk evaluation order throws `ReferenceError: Cannot access 'Ce' before initialization` in `dist/bundle/tilemaps-*.js`.
- **VM Sandbox Limits:** `git push origin main`, `rm`, and `http://127.0.0.1` in headless Chromium are blocked in VM; always use `executable_path="/usr/bin/google-chrome"` with `file://` + `--allow-file-access-from-files` for Playwright QA and push via Antigravity ZIP.
- **`tsconfig.test.json` Offline Types:** `@types/node` is not installed in `node_modules`; keep `tests/node-shims.d.ts` and inherit `strict: true` from `tsconfig.json`.
- **CI Test Coupling:** `tests/regression.test.ts` checks for `npx tsc --noEmit` in `.github/workflows/ci.yml`; keep that exact command string when extending CI steps.
- **ESLint/JSDoc `/**/` Trap:** Never write `tests/**/*.test.ts` inside a JS `/* ... */` block comment.

## Next Queue
1. Push `Hero_Kai_MLBB_Purification_Defense_v8.54.1_to_v8.54.2_Antigravity_Git_Push_Pack.zip` to GitHub `origin/main` in Antigravity and verify live GitHub Pages boots cleanly (`https://avescheong.github.io/Hero_Kai_MLBB_Purification_Defense/`).
2. Add a headless Playwright Chromium E2E boot smoke test job to `.github/workflows/ci.yml` so Rollup bundle TDZ/runtime boot errors are caught automatically on every push.
3. Resume Hero Kai's 3-hit normal combo visual tuning in `public/kai_animation_dojo.html` (only if further tweaks are requested).
