# Antigravity Drop-In Git Push Pack — v8.46.4 -> v8.51.0 (`2a495e3`)

This cumulative pack contains every file added or updated from GitHub `origin/main` (`2ab1eb4`, v8.46.4) through local verified release **v8.51.0** (`2a495e3`):
- **v8.48.2–v8.49.9**: Locked combat kits & Dojos (Hero Kai, Sage Lin, Ironwood, Sunpetal), Biome Guardian Heavy Elemental Floor Finishers, Painted Companion VFX Atlas (`CUSTOM_22`) & T1–T3 companion FX.
- **v8.50.1**: 9-slice deep-audit hardening (all 15 High + top Med fixes).
- **v8.51.0 (`2a495e3`)**:
  1. **5th Playable Hero — Bug King (`bug_king`)**: Full 3-hit Rift Claw combo, S1 Void Nova (3-spread Void Bolts), S2 Rift Dash (phase-dash + Void Carapace shield + toxic burst), Ult Abyssal Dive (painted `CUSTOM_23_BugKing_Signature_VFX` + spinning violet hex-ring), `bugKingAttack16` (T1/T2/T3), `PORTRAIT_02_VoidKing_Ult.webp`, EN/ZH HUD labels, and native facing fix.
  2. **MP-Draining `Petal Flicker` Teleport**: Costs `45 MP` (clean `lowMp` guard & `#btn-spell.is-oom` visual state, no CD consumed when OOM), strictly `0` damage, cooldown reduced `16s -> 5s`.
  3. **Zero-Waste Kingdom Atelier Shop**: Pre-validates `boost_wave`, `boost_towers`, and `boost_elixir` before deducting shards; raises empowered Golden Vanguard cap `10 -> 18` per lane with live `X/18` status badge & `Full` disabled state.
  4. **Master AI Teamwork & Anti-Idle Tuning** (calibrated from both S+ match telemetry JSONs): Widened Master AI focus-fire (`650 -> 860px`), Master AI retreat peel, 3-man objective rally, `siege` profile rebalance (`huntRadius: 790, huntBias: 0.96`), and active lateral patrol weave + wave-escort staging to prevent idling outside allied towers.

## 1-Paste Apply, Verify & Push Command (Run in Antigravity Repo Root)

```bash
unzip -o Hero_Kai_MLBB_Purification_Defense_v8.46.4_to_v8.51.0_Antigravity_Git_Push_Pack.zip -x ANTIGRAVITY_GIT_PUSH_INSTRUCTIONS.md && \
npx tsc --noEmit && npm test && npm run build && npm run verify && \
sha256sum -c SHA256SUMS --quiet && \
git add -A && \
git commit -m "release(v8.51.0): Playable Bug King, MP-draining 0-DMG 5s Flicker, zero-waste Kingdom Atelier & Master AI teamwork" && \
git push origin main
```
