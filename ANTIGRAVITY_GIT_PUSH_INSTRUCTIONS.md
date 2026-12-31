# Antigravity Git Push Instructions (`v8.54.1` -> `v8.55.0` Cumulative Pack)

- **Baseline Commit on `origin/main`:** `54cc462` (`v8.54.1`)
- **Cumulative Pack:** `Hero_Kai_MLBB_Purification_Defense_v8.54.1_to_v8.55.0_Antigravity_Git_Push_Pack.zip`
- **Includes Everything Since `v8.54.1`:**
  1. `v8.54.2`: Rollup circular chunk TDZ boot hotfix (`src/main.ts`, `src/modules/mapProps.ts`).
  2. `v8.54.3`: Playwright Production Boot Smoke Gate in `.github/workflows/ci.yml` & `.github/workflows/deploy-pages.yml`.
  3. `v8.55.0`: Sanctuary Team Co-op AI Buff (`sanctuaryCoop.ts`), 12 Painted Status Effect Cards (`STATUS_EFFECT_CARDS_ATLAS.webp`, `statusCardHud.ts`), 5-Bounce Chain Lightning Spell (`chainLightning.ts`, key `6`), and standalone `public/skill_lab_dojo.html` (6 MLBB/WC3 skills).

## Copy-Paste Commands for Antigravity

```bash
# 1. Unzip the cumulative pack directly into your Hero_Kai_MLBB_Purification_Defense repo root
unzip -o Hero_Kai_MLBB_Purification_Defense_v8.54.1_to_v8.55.0_Antigravity_Git_Push_Pack.zip -d .

# 2. Verify TypeScript, all 93 unit tests, production build, dist assets, and SHA256SUMS
npm run typecheck && npm run typecheck:tests && npm test && npm run build && npm run verify && sha256sum -c SHA256SUMS --quiet

# 3. Stage, commit, and push to origin/main
git status -s
git add -A
git commit -m "feat(v8.55.0): Sanctuary co-op buff, painted status cards, Chain Lightning, Skill Lab Dojo & Playwright CI smoke gate"
git push origin main
```

Once GitHub Actions completes (~1 min), check:
- Main Game: `https://avescheong.github.io/Hero_Kai_MLBB_Purification_Defense/`
- Skill Lab Dojo: `https://avescheong.github.io/Hero_Kai_MLBB_Purification_Defense/skill_lab_dojo.html`
