# Antigravity Drop-In Git Push Pack — Hero Kai: MLBB Purification Defense (`v8.46.4 -> v8.54.1`)

- **Repository:** `https://github.com/avescheong/Hero_Kai_MLBB_Purification_Defense`
- **Cumulative Baseline:** `2ab1eb4` (`v8.46.4`) — safe to drop directly over `v8.46.4`, `v8.50.1`, or `v8.54.0`
- **Cumulative Target:** `v8.54.1` (Regression Overhaul + Bug Fixes + Modular Behavioral Test Suites + Hardened Runner/Verify/CI)
- **Changed Files Included:** `48` files (`0` deleted)
- **Locked Dojo Protection:** `public/kai_animation_dojo.html` (`a87d9334...`) & `public/companion_animation_dojo.html` (`59978242...`) are **100% untouched** and verified byte-identical to `dist/`.
- **Verification Gates Passed:**
  - `npx tsc --noEmit` — **0 errors**
  - `npm run typecheck:tests` (`tsc -p tsconfig.test.json --noEmit`) — **0 errors**
  - `npm test` — **86/86 PASS** (5 modular test suites, `0` fail, `0` skipped)
  - `npm run build && npm run verify` — **PASS** (`351` WebP headers valid + `2` MP3, `6` `dist/index.html` refs resolved, Dojo SHA-256 parity confirmed, `0` CDN links)
  - `sha256sum -c SHA256SUMS` — **100% OK**

## What's Included (`v8.46.4 -> v8.54.1`)
- **`v8.54.1`:** 4-step regression overhaul — 5 non-animation production fixes (`resetPixiAdapterState` lifecycle hook, `coverFloor` alignment, Void-Team Sanctuary rival fallback to `IMGS.kai`, `atelierShop` XSS escaping + `#btn-recall` cleanup, `leapPhysics`/`fogAndWards` `NaN` guards), `tsconfig.test.json` offline test typechecking, isolated global shims (`afterEach` teardown), 4 new modular behavioral test suites (`engine_primitives`, `status_and_combat`, `terrain_and_render`, `ui_shop_audio`), and hardened `run_tests.mjs` / `verify_dist.mjs` / `ci.yml`.
- **`v8.54.0`:** 9-slice audit hardening — Void symmetry, striker partner AI, Sanctuary rival respawn & telemetry.
- **`v8.53.0`:** Revamped two-faction start menu UI + all 6 Parallel Bug Kings playable.
- **`v8.52.0`:** Two-Faction Team Play (Bug King Team on Right Void Base vs Sanctuary Hero Team).
- **`v8.51.0`:** Playable Bug King, MP-draining 0-DMG 5s Flicker, zero-waste Kingdom Atelier & Master AI teamwork.
- **`v8.47.0–v8.50.1`:** Locked Hero Kai (`v8.48.2`), Sage Lin (`v8.49.5`), Ironwood (`v8.49.6`), Sunpetal (`v8.49.8`) kits, Animation Dojos, Royal Causeway 2048px bake, and 9-slice deep-audit fixes.

## How to Apply & Push in Antigravity (Copy-Paste)
```bash
# 1. Unzip directly over your clean local clone of Hero_Kai_MLBB_Purification_Defense
unzip -o Hero_Kai_MLBB_Purification_Defense_v8.46.4_to_v8.54.1_Antigravity_Git_Push_Pack.zip -d .

# 2. Verify TypeScript (src + tests), 86/86 regression tests, build, dist checks & SHA256SUMS
npx tsc --noEmit && npm run typecheck:tests && npm test && npm run build && npm run verify && sha256sum -c SHA256SUMS --quiet

# 3. Commit & push to GitHub main (dist/ remains gitignored)
git add -A
git commit -m "release(v8.54.1): cumulative v8.46.4-v8.54.1 Two-Faction + 6 Parallel Kings + 4-step regression overhaul"
git push origin main
```
