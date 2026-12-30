# Hero Kai: MLBB Purification Defense — Antigravity Handover (`v8.40.1`)
- **Date:** 2026-12-30
- **Version:** `v8.40.0` (Cumulative Drop-In Pack atop GitHub `e7fe1cf` `v8.31.0`, covering `v8.32–v8.39.1` + Exportable Match Telemetry JSON Summary & GitHub Actions CI Quality Gate)
- **Verification:** `npx tsc --noEmit` (0 errors) · `npm test` (37/37 PASS) · `npm run build && npm run verify` (330 WebP + 2 MP3, 0 CDN links) · `sha256sum -c SHA256SUMS` PASS · Live Playwright Chromium QA (0 console/page errors, `#end-dialog` MVP Scorecard + `AI Tactics Mix` + `Export Match JSON` visually verified).
- **Standing Locks Preserved:** Map 1 (`royal_causeway_modular`) terrain/colliders (`b95f0bb`) UNTOUCHED; Hero Kai `Row 3 Col 2` pose ban; 0 CDN & relative `./` paths; no `desynchronized: true`; `dist/` in `.gitignore`.

## Pre-Playtest Visual Polish (`v8.40.1`)
- Added `2.6–2.8px` dark halo outlines (`strokeText`) behind all Enemy Hero (`rv`, `rv2`) and Allied Companion overhead nameplates for AAA legibility over bright sunlit marble & sandstone.
- Added crisp dark contrast rings on `.squad-ai-tag` (including `is-7boss` status dots) and locked mobile 3-column `.partner-hud-title-row` / `.partner-hud-info` single-line containment (`partnerTitleHeights: [9, 9, 9]`, `0px` overflow across `1280×720`, `390×844`, and `844×390`).

## What Shipped in `v8.40.0`
1. **Exportable Match Telemetry JSON Summary (`src/modules/aiTelemetry.ts`, `index.html`, `src/legacy/engine.ts`, `src/modules/inputControls.ts`, `src/legacy/data.ts`):**
   - Added deterministic `buildMatchTelemetryReport()` (`kai-mlbb-telemetry/v1`) and `downloadMatchTelemetryJson()` exporting map/mode, victory, duration, MVP Grade, K/D/Purified, Last-Hit %, Tower Damage, Neutral Camps/Shrines, Partner Assists, Boss Purifications, AI Profile, and 100%-summed `AI Tactics Mix` shares + raw seconds.
   - Added bilingual **Export Match JSON / 匯出對戰 JSON** button (`#btn-export-telemetry`) in `#end-dialog` and `ENGINE.exportMatchTelemetry(triggerDownload?)`.
2. **GitHub Actions CI Quality Gate (`.github/workflows/ci.yml`):**
   - Automated `push` / `pull_request` workflow on `main` running `npm ci`, `npx tsc --noEmit`, `npm test`, `npm run build`, `npm run verify`, and `sha256sum -c SHA256SUMS`.

---
# Hero Kai: MLBB Purification Defense — Antigravity Handover (`v8.39.1` Audit-Hardening Patch)
- **Date:** 2026-12-30
- **Version:** `v8.39.1` (Cumulative Patch atop GitHub `e7fe1cf` `v8.31.0`, including `v8.32–v8.39.0` + all 14 HIGH & 8 MED 4-slice audit fixes)
- **Verification:** `npx tsc --noEmit` (0 errors) · `npm test` (36/36 PASS) · `npm run build && npm run verify` (330 WebP + 2 MP3, 0 CDN) · Live Playwright Chromium QA across Desktop `1280x720`, Mobile Portrait `390x844` (0px Atelier/utility-row overlap, 19px gap), and Mobile Landscape `844x390` (0 console/page errors, 0px overflow).
- **Standing Locks Preserved:** Map 1 (`royal_causeway_modular`) terrain/colliders (`b95f0bb`) UNTOUCHED; Hero Kai `Row 3 Col 2` pose ban; 0 CDN & relative `./` paths; no `desynchronized: true`; `dist/` in `.gitignore`.

## Key `v8.39.1` Audit-Hardening Fixes (14 HIGH + 8 MED)
1. **Combat & AI (`combatActions.ts`, `neutralBoss.ts`, `rivalAi.ts`, `simTick.ts`, `squad.ts`):**
   - Neutral Boss & Lackey damage now applies `blessingTimer`/`overdriveTimer`/`blind`/`shred`/`freeze` shatter, `combatTimer`/`stealthRevealT`, and rival `attackerRef` aggro (H1).
   - Parallel Rival respawn preserves & re-applies owned counter-relics and `Heart of Sanctuary` (H2).
   - `SPECIAL_BOSS_RELIC` stores exact applied lifesteal & speed deltas so `unapply` restores exact pre-buff stats with zero cap-clipping leak (H3).
   - Shared shield-absorption before HP subtraction in `damageTarget`, `dealBossHit`, and neutral camp attacks (H4).
   - Enemy cosmetic ranged-minion projectiles guarded (`!p.cosmetic`) to prevent phantom parries/VFX (H5).
   - Clockwork Bug King S2 heal popups accurately display `+HP` instead of `+Shield` (H6) and Phantom S2 uses safe `Math.max(1, a.maxHp)` divisor.
   - Companion Z-Jump Ults store exact `ultAnimDur` (`0.52`/`0.56`/`0.54`) and fire heal/shield/stun/damage/shockwave payloads right at `touchdownAt` (`0.72`/`0.74`) (H7).
   - Silence now gates `status_hex`; tower `heroScaleDmg` scales from targeted hero's level; neutral jungle camps honor `slowTimer` & `stunTimer`.
2. **Controls, Audio & HUD (`engine.ts`, `keybinds.ts`, `inputControls.ts`, `audio.ts`, `hudSync.ts`, `theme.css`):**
   - Mid-match Calm Mode toggle immediately calls `AUDIO.setCalmMode(v)` and attenuates BGM + fallback BGM + non-leap SFX (`0.65×`) while keeping leap SFX at `0.55×` (H8, M5).
   - `duoCombo` (`KeyF`) registered in `keybinds.ts` & routed through `inputControls.ts`, removing hardcoded `KeyF` listener (H9); `buildControlsHint()` synced with WC3 mouse controls & Duo hotkey (M6).
   - Mobile Portrait `#btn-enter-atelier` raised to `bottom: calc(254px + safe-area)` (0px overlap / 19px clearance above `.utility-row`) (H10).
   - Right-click drag steering persists across HUD hover; `Escape` cancel calls `preventDefault()` (M1).
   - `force-landscape` scopes utility hiding to `:not(.hud-tools-open)` and sets Atelier FAB `top: 68px !important` (M2); `#start-dialog` sets `overflow-x: hidden` + opaque `.start-sticky-footer` (M3); map selection syncs `#btn-start-game` text (M4); 1v1–1v3 boss bars render color-coded `.boss-bar-ai-pill` badges (M7).
3. **Rendering, Maps & Regression Tests (`overlayRenderer.ts`, `terrain.ts`, `tests/regression.test.ts`):**
   - `renderSpyWardsWorld` & `renderNeutralBoss` Z-sorted inside `drawList` before `drawList.sort` (H11).
   - Hero sprite renders on Canvas 2D during `ultTimer`/`overdriveTimer` so ground mandalas & halos stay strictly under the hero when PixiJS is active (H12).
   - Map 3 & Map 4 `RELIC_BOSS_PIT`, `COLOSSUS_PIT`, and `riverShrine` placed on `dryIslands` clear of rapids (Map 1 untouched) (H13).
   - Fixed Map 2 test ID (`sanctuary_valley_modular`) in `tests/regression.test.ts` + added 4 new `v8.39.1` regression suites (36/36 PASS) (H14).

---
# Antigravity Handover — Hero Kai: MLBB Purification Defense (`v8.39.0`)

**Canonical Repo:** `https://github.com/avescheong/Hero_Kai_MLBB_Purification_Defense`
**Base Push on GitHub:** `e7fe1cf` (`v8.31.0`)
**Local Verified Release:** `v8.39.0` (Cumulative Drop-In Pack: `v8.32.0` → `v8.39.0`)

## What Shipped in `v8.39.0` (Spatial Stereo Z-Jump Audio, Mobile Touchdown Haptics & Post-Match AI Tactics Telemetry)

### 1. Web Audio Spatial Stereo Panning on Off-Center Z-Jumps (`src/legacy/audio.ts`, `src/modules/leapPhysics.ts`)
- Upgraded `playTone()` and `sfx(name, opts?)` with native `StereoPannerNode` routing (clamped `[-0.85, +0.85]`, automatic disconnect in `releaseVoice()`, graceful fallback when unsupported).
- Added `computeStereoPan(unitX, focusX, halfSpan = 560)` and wired live left/right stereo panning across **Allied Companions**, **4 Biome Guardians**, and **all 7 Bug Kings** relative to Hero Kai's X position.

### 2. Mobile Touch-Haptic Feedback on Touchdown Slams (`src/modules/leapPhysics.ts`)
- Added `triggerTouchdownHaptic(heavy, opts)` firing `navigator.vibrate([24, 18, 36])` on heavy slams (Kai Ult, Ironwood, Biome Guardians, Bug Kings) and `[16]` on agile leaps (`combo3`, Sunpetal, Sage Lin).
- Rate-limited at `120ms` (`TOUCHDOWN_HAPTIC_COOLDOWN_MS`), strictly gated on touchdown, Calm-Mode safe, mute safe, and graceful no-op on desktop.

### 3. Post-Match AI Tactics Mix in MVP Scorecard (`src/modules/rivalAi.ts`, `src/modules/aiTelemetry.ts`, `src/modules/hudSync.ts`)
- Tracks cumulative enemy FSM seconds in `GameState.aiStateTime` (`HUNT`, `PUSH`, `OBJECTIVE`, `DEFEND`, `RETREAT`) across every living rival tick.
- Added `summarizeAiStateTelemetry()` (largest-remainder rounding summing cleanly to `100%`) and rendered a full-width color-coded **AI Tactics Mix / AI 戰術分佈** pill bar in `#mvp-scorecard` on match end.

## Cumulative Changes Since GitHub `e7fe1cf` (`v8.32.0` → `v8.39.0`)
- **`v8.39.0`**: Spatial Stereo Z-Jump Panning + Mobile Touchdown Haptics + Post-Match AI Tactics Mix in MVP Scorecard (`32/32` tests PASS).
- **`v8.38.0–v8.38.1`**: Bundle C Z-Jump Takeoff/Touchdown Web Audio SFX Layering + Optional Color-Coded AI State HUD Telemetry Badges + WC3/Fog audit hardening (`31/31` tests PASS).
- **`v8.37.0`**: Warcraft III Classic Mouse Controls (`src/modules/mouseControls.ts`).
- **`v8.36.0`**: 3-Wave High-Arc Z-Jump Physics, Shrinking Shadows & Touchdown-Gated Bursts (`src/modules/leapPhysics.ts`).
- **`v8.35.0`**: Painted Signature Projectiles for all 7 Bug Kings (`CUSTOM_23B/23C`), Bundle A parity fixes, Bundle B Role-Based FSM AI & Tactical Profile selector.
- **`v8.34.0–v8.34.2`**: All 9 Allied Companion `T1–T3` 16-frame sheets (`CUSTOM_28–30`), Companion VFX/Projectiles (`CUSTOM_22/22B`), Hero Kai Painted Slashes & 7 Bug Kings Painted Signature VFX (`CUSTOM_23`).
- **`v8.33.0`**: Hero Kai 16F `T1–T3` sheets (`CUSTOM_19/19B/19C`), Tier-escalating impact VFX (`CUSTOM_21`), 4 Biome Guardians painted heavy floor finishers (`CUSTOM_20`).
- **`v8.32.0`**: Uncropped Duo Combo comic strip, Map 3 Heart centered on fountain `(588, 1245)`, surgical Map 1 West Citadel entrance opening.

## Verification Proof (`v8.39.0`)
- `npx tsc --noEmit`: **0 errors**
- `npm test`: **32/32 PASS**
- `npm run build && npm run verify`: **PASS** (`330 WebP + 2 MP3`, `0` CDN links, relative `./` paths)
- Live Playwright Chromium QA (`file://dist/index.html`): **0 console/page errors**, stereo pan `+0.66 → +0.79` confirmed on off-center Bug King dive-ult, `[24, 18, 36]` haptic pattern confirmed on touchdown, and live MVP Scorecard `AI Tactics Mix` (`HUNT/PUSH/OBJ/DEF/RET` summing to `100%`) visually verified.

## 3 Recommended Next Steps
1. Extract `Hero_Kai_MLBB_Purification_Defense_v8.32_to_v8.39.0_Antigravity_Git_Push_Pack.zip` over your local clone (base `e7fe1cf`) and push `v8.39.0` to `origin/main` so GitHub matches VM + Drive SSOT.
2. Playtest on both desktop headphones (to verify left/right Z-jump stereo positioning) and Android/iOS mobile (to feel touchdown slam haptics and verify the post-match AI Tactics Mix card).
3. Plan `v8.40.0` (e.g., exportable Match Replay / JSON Telemetry Summary button on the MVP Scorecard, or GitHub Actions CI running `npm test && npm run build && npm run verify` on every push).
