# Antigravity Cumulative Drop-In Git Push Pack — Hero Kai MLBB Purification Defense (`v8.32.0 -> v8.46.4`)

- **Base GitHub Commit:** `e7fe1cf` (`v8.31.0`)
- **Target `HEAD`:** `3512701` (`35127011eb588a91ea93ebf624b17bbcdda6b431`, `v8.46.4`)
- **Included Files:** 82 repo files + `ANTIGRAVITY_GIT_PUSH_INSTRUCTIONS.md`

## What's New in `v8.46.4`
- **Hero Kai T3 Forward Sky-Lightning Storm & Floor Electricity Sparks (`src/modules/heroChoreography.ts`):**
  - Added `computeT3ForwardStrikePoint()` guaranteeing `>= 92px` horizontal clearance (and `124px` forward projection) so descending sky bolts, lightning pillars, and ground sparks stay strictly **in front of Hero Kai (0% hero overlap)** across all 8 aim directions.
  - Upgraded T3 **Combo 3**, **S1 (Celestial Thunder)**, and **Ult Touchdown** with a 5-bolt multi-fork sky-to-ground lightning storm, broad sky-crack flare, 3 forward-biased `CUSTOM_21 Q3` pillars, 16 contrast-backed crackling floor electricity arcs, tangential ground webbing cross-sparks, 24 hopping floor spark motes, and 16 upward-leaping electric spark needles.
  - All existing T1/T2 animations, Combo 1/2 outward slashes, and Recall-Vortex 3x Ult spin remain strictly preserved.

## Apply & Push
```bash
unzip -o Hero_Kai_MLBB_Purification_Defense_v8.32_to_v8.46.4_Antigravity_Git_Push_Pack.zip -x ANTIGRAVITY_GIT_PUSH_INSTRUCTIONS.md
npm ci
npx tsc --noEmit && npm test && npm run build && npm run verify && sha256sum -c SHA256SUMS
git add -A && git commit -m "Release v8.46.4 (Hero Kai T3 forward sky-lightning & floor sparks)" && git push origin main
```
