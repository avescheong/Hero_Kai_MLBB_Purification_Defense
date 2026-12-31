# Antigravity Drop-In Git Push Pack — Hero Kai MLBB Purification Defense (`v8.46.4 -> v8.49.9`)

- **Base Commit:** `3512701` (`v8.46.4` — GitHub `origin/main` baseline `2ab1eb4`)
- **Target `HEAD`:** `18deeb5` (`v8.49.9` — Cumulative Hero Kai + All 3 Locked Companion Kits & Full Engine Wiring)
- **Included Files:** 14 changed/added repo files + `ANTIGRAVITY_GIT_PUSH_INSTRUCTIONS.md`
- **Verification Gate:** `npx tsc --noEmit` (0 errors) | `npm test` (63/63 PASS) | `npm run verify` (351 WebP + 2 MP3, 0 CDN links) | `sha256sum -c SHA256SUMS` (355/355 OK)

## Included Cumulative Releases (`v8.46.4 -> v8.49.9`)
- **v8.47.0 (`49293f8`):** Combo 3 crackle-thunder Web Audio snap (`combo3_thunder`) + role-distinct Companion Action Choreography (`src/modules/companionChoreography.ts`).
- **v8.48.0 (`4fc3d8a`):** Pure-Code 60 FPS Turn-Smoothing Polish (`src/modules/turnSmoothing.ts`): thin-edge `0.07` `turnScaleX`, angular-phase spin ghosts, and 80ms smoothstep damped walk turns across Hero Kai, Companions, and all 7 Bug Kings.
- **v8.48.1–v8.48.2 (`2f6bc48` / `bacd880` / `1245ae5`):** **Hero Kai Locked Full Kit + Standalone Dojo** (`public/kai_animation_dojo.html`): Hit 1 outward fire slash (0% hero overlap), Hit 2 pure-code 360° airborne paper-turn, Hit 3 Grand Thunder (3-act tapered fractal plasma, T1 thin yellow / T2 thicker gold / T3 blue+white+yellow storm, 0% overlap). Ult Sky-Drop, S2 Dash, S1 Ripple, Recall, and Map 1 (`b95f0bb`) remain locked untouched.
- **v8.49.0–v8.49.9 (`5f955b7` -> `4c51d00` -> `18deeb5`):** **All 3 Companions Locked + Standalone Companion Dojo** (`public/companion_animation_dojo.html`):
  - **Sage Lin (Support — Locked):** Cel-shaded anime water bubbles (`Hit 1` liquid stream & pop, `Hit 2` 360° paper-turn with orbiting bubbles, `Hit 3` giant forming & exploding bubble with extended hold).
  - **Ironwood (Tank — Locked):** 3-beat Bastion Tank combo (`Hit 1` outward shield-cleave, `Hit 2` 360° armored paper-turn cyclone, `Hit 3` tectonic shield-slam with crater turf plates, soil mound, roots & cel boulders).
  - **Sunpetal (Marksman — Locked):** 3-beat Solar Marksman combo (`Hit 1` 360° vault paper-turn, `Hit 2` piercing solar shot, `Hit 3` Grand Crimson Arrow-Rain & Red Thunder).
  - **v8.49.9 (`4c51d00`):** Wired full locked companion kits (1:1 Dojo timings, shadow sync & dynamic atlas crops) into live playable & AI partner combat (`src/legacy/squad.ts`, `src/modules/combatActions.ts`, `src/modules/simTick.ts`, `src/modules/overlayRenderer.ts`, `src/modules/companionChoreography.ts`).

## Option A — Push via 1-Click Colab Git Push Worker (Zero Local Setup)
1. Open `Colab_1Click_Git_Push_Worker.ipynb` (`https://colab.research.google.com/drive/1Uov3efW-pvA5RSci8YwtAJMrjW7tLrPj?ouid=105403315594343730003`) in Chrome/Safari.
2. In Step 2:
   - `REPO_URL`: `https://github.com/avescheong/Hero_Kai_MLBB_Purification_Defense.git`
   - `BRANCH`: `main`
   - `DRIVE_PACK_PATH`: `001_Games/261226_MLBB_Kai_Purification_Defense/01_Releases/Hero_Kai_MLBB_Purification_Defense_v8.46.4_to_v8.49.9_Antigravity_Git_Push_Pack.zip`
   - `RUN_CHECKS`: `sha256sums` (or `npm_test_and_verify` if npm is installed)
   - `DRY_RUN`: `True` first to verify diff/SHA-256, then `False` to push live.

## Option B — Apply & Push Locally from Antigravity
```bash
unzip -o Hero_Kai_MLBB_Purification_Defense_v8.46.4_to_v8.49.9_Antigravity_Git_Push_Pack.zip -x ANTIGRAVITY_GIT_PUSH_INSTRUCTIONS.md
npx tsc --noEmit && npm test && npm run build && npm run verify && sha256sum -c SHA256SUMS
git add -A
git commit -m "v8.49.9: Hero Kai + all 3 locked companion kits (1:1 Dojo wiring) & Animation Dojos"
git push origin main
```
