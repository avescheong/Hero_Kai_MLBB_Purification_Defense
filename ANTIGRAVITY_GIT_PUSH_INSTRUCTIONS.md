# Antigravity Drop-In Git Push Pack (v8.32.0 -> v8.41.1)

- **Base GitHub Commit:** `e7fe1cf` (v8.31.0)
- **Target Local VM Commit:** `d9f7ac3` (v8.41.1)
- **Included Repo Files:** 55 files (cumulative, duplicate-free)

## Highlights (v8.41.0 -> v8.41.1)
- **v8.41.1:** Hero-aware **Recommended Opener** badge (`★ Recommended Opener` / `★ 開局推薦`) inside the Atelier Shop during the 10-second pre-battle countdown (Hero Kai / Sage Lin -> Lotus Dew Vial, Ironwood -> Sunlit Botanical Cloak, Sunpetal -> Jade Bamboo Staff); hides immediately once purchased or when gates open.
- **v8.41.0:** True Per-Map Lazy Loading (52.8–73.15 MB VRAM saved per arena) + 10-Second Pre-Battle Countdown (Atelier Shop open, movement/combat locked) + 4 Biome Guardians 3-stage Heavy Elemental Floor Finishers.
- **v8.32.0 -> v8.40.1:** 16-frame Hero Kai & Companion sheets, painted VFX & Bug King projectiles, Role-Based FSM AI, Z-jump physics + stereo audio + haptics, WC3 mouse controls, AI Tactics Mix scorecard, Exportable Match Telemetry JSON, GitHub Actions CI, and 4v7 pre-playtest visual polish.

## Apply & Push
```bash
unzip -o Hero_Kai_MLBB_Purification_Defense_v8.32_to_v8.41.1_Antigravity_Git_Push_Pack.zip -d .
npm ci
npx tsc --noEmit && npm test && npm run build && npm run verify && sha256sum -c SHA256SUMS
git add -A
git commit -m "Release v8.41.1 (cumulative v8.32.0 -> v8.41.1)"
git push origin main
```
