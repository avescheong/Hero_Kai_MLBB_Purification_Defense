# MEMORY.md — Live Execution State (`Hero_Kai_MLBB_Purification_Defense`)

- **Last Updated:** 2026-12-31 21:58 MYT
- **Active Phase:** `v8.54.3` GitHub Pages Boot Hotfix + Playwright Production Boot Smoke Gate Sealed & Cumulative Antigravity Pack Ready (diffed from `54cc462` / `v8.54.1` baseline)
- **Current Blocker:** None (VM blocks `git push`; push `v8.54.1_to_v8.54.3` ZIP via Antigravity)
- **Last Gate Verdict:** `PASS` — `tsc --noEmit` (0 errors) · `npm run typecheck:tests` (0 errors) · `npm test` (89/89 PASS) · `npm run build && npm run verify` (351 WebP headers valid + 2 MP3, 5 index refs resolved, Dojo SHA-256 parity OK, 0 CDN) · Live headless Chrome QA on all 3 dist pages (`index.html`, `kai_animation_dojo.html`, `companion_animation_dojo.html` — `0` pageerrors, `0` console errors) · `sha256sum -c SHA256SUMS` (100% OK)
- **Exact Resume Pointer:** Push `Hero_Kai_MLBB_Purification_Defense_v8.54.1_to_v8.54.3_Antigravity_Git_Push_Pack.zip` to GitHub `origin/main` via Antigravity and confirm both `CI Quality Gate` (`verify` + `smoke-boot`) and `Build & Deploy to GitHub Pages` go green.

## Completed Checkpoints (Do Not Redo)
- [x] **v8.47.0–v8.50.1:** Locked Hero Kai (`v8.48.2`), Sage Lin (`v8.49.5`), Ironwood (`v8.49.6`), Sunpetal (`v8.49.8`) 3-beat kits & standalone Animation Dojos (`public/kai_animation_dojo.html`, `public/companion_animation_dojo.html`); Royal Causeway 2048px bake; 9-slice deep-audit fixes.
- [x] **v8.51.0–v8.53.0:** Playable Bug King, MP-draining 0-DMG 5s Flicker, Two-Faction Team Play (Bug King Void Team on Right Base vs Sanctuary Hero Team on Left Base), revamped two-faction start menu, and all 6 Parallel Bug Kings playable (11 total playable heroes).
- [x] **v8.54.0 (`9daf7b5`):** 9-slice audit hardening — Void Atelier click-zone & terrain symmetry, striker partner AI, Sanctuary rival respawn guard, and telemetry faction fields.
- [x] **v8.54.1 (`54cc462`, current cumulative packaging baseline):** 9-slice regression deep audit + full 4-step regression overhaul.
- [x] **v8.54.2 (`8b2a25a`):** Fixed Rollup circular chunk TDZ crash (`ReferenceError: Cannot access 'Ce' before initialization`) on production `dist/index.html` boot (lazy `import("./modules/pixiRenderAdapter")` in `src/main.ts`, lazy getters for modular `MAP_PROP_LAYOUTS` in `src/modules/mapProps.ts`, plus 2 unit guards).
- [x] **v8.54.3:** Added `scripts/smoke_boot_dist.mjs` (`npm run smoke`) and wired Playwright Production Boot Smoke gates into both `.github/workflows/ci.yml` (`smoke-boot` job) and `.github/workflows/deploy-pages.yml` (runs before `actions/upload-pages-artifact@v3` to block broken Pages deploys), booting `dist/index.html` (+ clicking `#btn-start-game`) and both locked Dojos with `0` errors.

## Verified Decisions & Standing Locks
- **Cumulative Antigravity Packaging Baseline:** `54cc462` (`v8.54.1`, `origin/main`, byte-identical to local `509f39b`). All cumulative ZIPs diff from `54cc462..HEAD` until the next user-confirmed GitHub push baseline.
- **Locked Dojo SHA-256 Hashes (0 bytes changed):**
  - `kai_animation_dojo.html`: `a87d9334d35c3ea0c891eeacdef6da9f76523758381f323b6842787b639e26e2`
  - `companion_animation_dojo.html`: `5997824244e651ef8885ccee8dac34c2f6bd707a8a5573bbebc079c511eb885d`
- **Standing Locks:** Map 1 (`royal_causeway_modular`) terrain/colliders (`b95f0bb`) untouched; Hero Kai `Row 3 Col 2` ban; `0` CDN links; relative `./` paths; no `desynchronized: true`; no optional `heart?:` on `GameState`; `dist/` gitignored; Drive `agent.md` read-only.

## Dead Ends / Do-Not-Repeat
- **Rollup Circular Chunk TDZ Traps (v8.54.2):**
  1. Never add static runtime `import ... from "./modules/..."` or `"./legacy/..."` at the top of `src/main.ts`.
  2. Never call `*EleganceBlueprint` assembly getters eagerly at module top-level inside `src/modules/mapProps.ts` — keep `MAP_PROP_LAYOUTS` modular entries as lazy getters.
- **VM Sandbox Limits:** `git push origin main`, `rm`, and `http://127.0.0.1` in headless Chromium are blocked in VM; always use `executable_path="/usr/bin/google-chrome"` with `file://` + `--allow-file-access-from-files` for local VM Playwright QA and push via Antigravity ZIP.
- **`tsconfig.test.json` Offline Types:** `@types/node` is not installed in `node_modules`; keep `tests/node-shims.d.ts` and inherit `strict: true` from `tsconfig.json`.
- **CI Test Coupling:** `tests/regression.test.ts` checks for `npx tsc --noEmit` in `.github/workflows/ci.yml`; keep that exact command string when extending CI steps.

## Next Queue
1. Push `Hero_Kai_MLBB_Purification_Defense_v8.54.1_to_v8.54.3_Antigravity_Git_Push_Pack.zip` to GitHub `origin/main` in Antigravity and confirm both CI (`verify` + `smoke-boot`) and GitHub Pages deploy pass cleanly.
2. Resume Hero Kai's 3-hit normal combo visual tuning in `public/kai_animation_dojo.html` (keeping Ult sky-drop, S2, S1 ripple, and Recall locked) whenever ready.
3. Expand `scripts/smoke_boot_dist.mjs` later if needed to also assert mobile `390x844` zero horizontal overflow.
