# Antigravity Drop-In Git Push Pack — Hero Kai: MLBB Purification Defense (`v8.46.4 -> v8.50.1`)

- **Repository:** `https://github.com/avescheong/Hero_Kai_MLBB_Purification_Defense`
- **GitHub `origin/main` Baseline:** `2ab1eb4` (byte-for-byte identical to VM base `3512701`, `v8.46.4`)
- **Cumulative Target:** `v8.50.1` (VM commit `45a8ce8` / `45a8ce876355a27f2bc1360e2ec4853c17f4672f`)
- **Changed Files Included:** `27` files (`0` deleted)
- **Verification Gates Passed:**
  - `npx tsc --noEmit` — **0 errors**
  - `npm test` — **65/65 PASS**
  - `npm run build && npm run verify` — **PASS** (`351 WebP + 2 MP3`, relative `./` paths, `0` CDN links, both Dojos verified, zero `desynchronized: true`)
  - `sha256sum -c SHA256SUMS` — **100% OK**
  - Live Playwright Chromium QA (`dist/index.html`, `dist/kai_animation_dojo.html`, `dist/companion_animation_dojo.html`, Desktop `1440x900` + Mobile `390x844` @ DPR=2) — **0 console/page errors, 0px horizontal overflow, live Sage Lin dynamic HUD verified**

## Included Commits (`3512701..HEAD`)
```text
45a8ce8 fix(v8.50.1): resolve all 11 HIGH + top MED deep-audit findings & seal cumulative release
b63bb6e fix(v8.50.0): fix Royal Causeway viewport/DPR/2048px bake, lengthen Kai+Companion Ults & wire playable companion ranged/S2/Ult dispatch
18deeb5 chore(release): seal v8.49.9 cumulative release (full locked companion kits + Hero Kai)
4c51d00 fix(v8.49.9): wire full locked companion kits (1:1 Dojo timings, shadow sync & dynamic atlas crops) for playable & AI partners
675a3ce feat(v8.49.8): lock Sunpetal (Hit 1-2 swap + Hit 3 Grand Crimson Arrow-Rain & Red Thunder) & seal cumulative v8.46.4->v8.49.8 release
f6e3890 feat(v8.49.7): lock Ironwood & upgrade Sunpetal 3-beat Solar Marksman combo in engine and Dojo
0d01fd5 feat(v8.49.6): polish Ironwood Hit 3 with earth elements & seal cumulative v8.46.4->v8.49.6 release
8dcbe07 feat(v8.49.5): lock Sage Lin with longer Hit 3 bubble hold & upgrade Ironwood 3-beat Bastion Tank combo
4fd24fa feat(v8.49.4): cinema-polish Sage Lin Hit 1-3 cel-shaded water bubbles & Hit 3 giant forming/exploding bubble
510a897 feat(v8.49.3): upgrade Sage Lin Hit 1 & Hit 3 to Bubble & Water theme with T3 Water Splashing
778152a feat(v8.49.2): adapt Kai locked 3-beat preferences into Sage Lin distinct Water-Lotus style & Hit 1-3 Dojo controls
a1d8716 feat(v8.49.1): wire existing painted Companion VFX atlases (CUSTOM_22/22B/21/06) into Companion Animation Dojo
5f955b7 feat(v8.49.0): add Companion Animation Dojo & cinema T1-T3 VFX escalation for Sage Lin, Ironwood & Sunpetal
1245ae5 chore(release): seal v8.48.2 Hero Kai Locked Combo & Dojo Release
bacd880 feat(v8.48.2): cinema-grade Hit 3 Grand Thunder (T1 thin yellow, T2 thicker gold, T3 blue+white+yellow)
2f6bc48 feat(v8.48.1): polish Kai normal combo 1-3 & include kai_animation_dojo in build
4fc3d8a v8.48.0: Wire pure-code 60 FPS turn-smoothing polish (thin-edge turnScaleX, angular-phase spin ghosts, 80ms damped walk turns)
49293f8 v8.47.0: Add combo3 crackle-thunder Web Audio snap + scaffold role-distinct companion action choreography
```

## How to Apply & Push in Antigravity (Copy-Paste)
```bash
# 1. Unzip directly over your clean local clone of Hero_Kai_MLBB_Purification_Defense (at origin/main)
unzip -o Hero_Kai_MLBB_Purification_Defense_v8.46.4_to_v8.50.1_Antigravity_Git_Push_Pack.zip -d .
rm -f ANTIGRAVITY_GIT_PUSH_INSTRUCTIONS.md

# 2. Verify TypeScript, 65/65 regression tests, production build, dist checks & SHA256SUMS
npx tsc --noEmit && npm test && npm run build && npm run verify && sha256sum -c SHA256SUMS --quiet

# 3. Commit & push to GitHub main (dist/ remains gitignored)
git add -A
git commit -m "release(v8.50.1): cumulative v8.47.0-v8.50.1 Hero Kai + Companions + Royal Causeway 2048px + 9-slice deep-audit fixes"
git push origin main
```

## Summary of `v8.50.1` Deep-Audit Fixes (11 HIGH + Top MED)
1. **HIGH #1 (`combatActions.ts`):** Removed unhandled `statusType: "slow"` from Sage empowered basic, Sage S1, and Ironwood S1; wired Sage S2 `deps.cleanseStatuses`; Flicker now clears `dashTimer/dashVx/dashVy/s2PendingBloom`.
2. **HIGH #2 (`simTick.ts`):** Guarded S1 Lotus Mark application to `p.fromKai && p.skillSlot === "s1"` and passed `Boolean(p.fromKai)` + `casterAtk` into `applyStatus`; aligned `tryDetonateLotusMark(targetUnit, explicitType?)`.
3. **HIGH #3 & #4 (`kai_animation_dojo.html`, `companion_animation_dojo.html`):** Synced Kai Dojo durations (`0.24/0.42/0.42/0.38/0.38/0.88`, Combo 2 Y-offset `-14`), ported exact `leapPhysics.ts` `evaluateZJumpArc` (`gravityExp = 0.78`) into both Dojos, synced Companion `turnSmoothing` & Ult `touchdownAt` (`0.70/0.72`), and fixed Mobile `390x844` `27px` horizontal overflow.
4. **HIGH #5 (`engine.ts`, `overlayRenderer.ts`, `rendererPixi.ts`, `pixiRenderAdapter.ts`, `tilemapEngine.ts`):** Enforced dynamic `coverFloor` zoom clamp in `setCameraZoom`/`toggleCameraZoom`/`overlayRenderer`, fixed `rendererPixi.ts` `destroy()` texture leak, exported `resetPixiAdapterState()`, and standardized `sakura_shrine_modular.bakeScale = 2048 / 3840`.
5. **HIGH #6 & #7 (`rivalAi.ts`, `squad.ts`, `neutralBoss.ts`):** Added `TERRAIN.resolveObstacles` after `frost`/`venom`/`storm` S2 blinks; added wall-LOS, `_stuckT` tangent-slide, interruptible 3.2s `recallTimer`, `RIVAL_MANA_COST`, and `cdMult` to `updateParallelRival`; added companion `stunTimer` + recall cleanup + clamped `staticCol`; reset Biome Guardian slam/finisher state on defeat and rival timers on lethal KO.
6. **HIGH #8 (`fogAndWards.ts`):** Added `Number.isFinite` coordinate guards, expired-ward `w.age < w.maxLife` filter, and `_activeVisionMult = 1.0` reset.
7. **HIGH #9 (`hudHelpers.ts`, `hudSync.ts`, `inputControls.ts`, `theme.css`):** Wired dynamic per-hero skill labels (`getHeroSkillLabels`), active hero name in `#hud-wave`, dynamic Duo keybind, Skills Guide/tooltip sync, Flicker `#btn-spell` mouse arm-or-cast, and `.ult-vs-badge` `z-index: 64`.
8. **HIGH #10 (`audio.ts`, `main.ts`):** Added missing `case "hit":` SFX synthesizer in `audio.ts`; hardened `loadPixiModule` cache reset on error, `try/catch` in `sliceSheet`/`init`, and `.catch()` on `boot()`.
9. **HIGH #11 (`package.json`, `verify_dist.mjs`, `regression.test.ts`, `SHA256SUMS`):** Bumped to `8.50.1`, added Dojo + `desynchronized: true` + root-relative path guards to `verify_dist.mjs`, added regression test #65, and regenerated `SHA256SUMS`.
