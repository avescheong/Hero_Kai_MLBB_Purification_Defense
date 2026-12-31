# Antigravity Drop-In Git Push Pack — Hero Kai MLBB Purification Defense (`v8.46.4 -> v8.49.8`)

- **Base Commit:** `3512701` (`v8.46.4` — 100% byte-for-byte identical to GitHub `origin/main` `2ab1eb4`)
- **Target `HEAD`:** `675a3ce` (`v8.49.8` — All 4 Heroes/Companions Locked: Hero Kai + Sage Lin + Ironwood + Sunpetal & Both Animation Dojos in Build)
- **Included Files:** 12 changed/added repo files + `ANTIGRAVITY_GIT_PUSH_INSTRUCTIONS.md`
- **Verification Gate:** `npx tsc --noEmit` (0 errors) | `npm test` (62/62 PASS) | `npm run verify` (351 WebP + 2 MP3, 0 CDN links) | `sha256sum -c SHA256SUMS` (100% OK)

## Included Cumulative Releases (`v8.46.4 -> v8.49.8`)
- **v8.47.0 (`49293f8`):** Combo 3 crackle-thunder Web Audio snap (`combo3_thunder`) + role-distinct Companion Action Choreography (`src/modules/companionChoreography.ts`).
- **v8.48.0 (`4fc3d8a`):** Pure-Code 60 FPS Turn-Smoothing Polish (`src/modules/turnSmoothing.ts`): thin-edge `0.07` `turnScaleX`, angular-phase spin ghosts, and 80ms smoothstep damped walk turns.
- **v8.48.1–v8.48.2 (`2f6bc48`, `bacd880`, `1245ae5`) — Hero Kai 🔒 LOCKED:** Hit 1 outward fire slash (0% overlap), Hit 2 pure-code 360° airborne paper-turn, Hit 3 Grand Thunder (T1 Thin Yellow / T2 Thicker Gold / T3 Grand Blue+White+Yellow Storm), Ult Sky-Drop, S2 Dash, S1 Ripple, Recall, plus standalone `public/kai_animation_dojo.html` in Vite build.
- **v8.49.0–v8.49.5 (`a1d8716`..`8dcbe07`) — Sage Lin (Support) 🔒 LOCKED:** Standalone `public/companion_animation_dojo.html` in Vite build + wired existing painted VFX atlases (`CUSTOM_22`, `CUSTOM_22B`, `CUSTOM_06`, `CUSTOM_21`) + cinema-polished cel-shaded Water Bubble Hit 1–3 combo (extended pre-rupture giant bubble hold on Hit 3, 0% overlap).
- **v8.49.5–v8.49.6 (`8dcbe07`, `0d01fd5`) — Ironwood (Tank) 🔒 LOCKED:** Heavy 3-beat Bastion Tank combo — Hit 1 outward shield-cleave, Hit 2 armored 360° pure-code paper-turn cyclone with orbiting rock plates, Hit 3 forward tectonic shield-slam with crater turf plates, soil mound, roots, cel-shaded boulders & basalt-gold monolith spikes (0% overlap).
- **v8.49.7–v8.49.8 (`f6e3890`, `675a3ce`) — Sunpetal (Marksman) 🔒 LOCKED:** 3-beat Solar-Blossom Marksman combo — Hit 1 acrobatic 360° pure-code paper-turn vault-spin, Hit 2 crisp taut bow-draw & piercing sun-arrow release, Hit 3 Grand Crimson Arrow-Rain & Red Thunder finisher (4-level midpoint-displacement crimson-gold lightning + descending arrow barrage, 0% overlap), with all 3 companions marked locked in `public/companion_animation_dojo.html`.

## Apply & Push
```bash
unzip -o Hero_Kai_MLBB_Purification_Defense_v8.46.4_to_v8.49.8_Antigravity_Git_Push_Pack.zip -x ANTIGRAVITY_GIT_PUSH_INSTRUCTIONS.md
npx tsc --noEmit && npm test && npm run build && npm run verify && sha256sum -c SHA256SUMS
git add -A
git commit -m "v8.49.8: lock Sunpetal (Hit 1-2 swap + Hit 3 Grand Crimson Arrow-Rain & Red Thunder) & all 4 Hero/Companion kits"
git push origin main
```
