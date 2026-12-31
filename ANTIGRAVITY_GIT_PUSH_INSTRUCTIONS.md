# Antigravity Git Push Instructions (`v8.54.1` -> `v8.54.3` Cumulative Pack)

- **Baseline Commit on `origin/main`:** `54cc462` (`v8.54.1`)
- **Cumulative Pack:** `Hero_Kai_MLBB_Purification_Defense_v8.54.1_to_v8.54.3_Antigravity_Git_Push_Pack.zip`
- **Includes:**
  1. `v8.54.2`: Rollup circular chunk TDZ boot hotfix (`src/main.ts`, `src/modules/mapProps.ts`, 2 unit guards).
  2. `v8.54.3`: Playwright Production Boot Smoke Gate (`scripts/smoke_boot_dist.mjs`, `.github/workflows/ci.yml`, `.github/workflows/deploy-pages.yml`).

## Copy-Paste Commands for Antigravity

```bash
# 1. Unzip the cumulative pack directly into your Hero_Kai_MLBB_Purification_Defense repo root
unzip -o Hero_Kai_MLBB_Purification_Defense_v8.54.1_to_v8.54.3_Antigravity_Git_Push_Pack.zip -d .

# 2. Verify TypeScript, all 89 unit tests, production build, dist assets, and SHA256SUMS
npm run typecheck && npm run typecheck:tests && npm test && npm run build && npm run verify && sha256sum -c SHA256SUMS --quiet

# 3. Stage, commit, and push to origin/main (triggers CI verify + smoke-boot + gated Pages deploy)
git status -s
git add -A
git commit -m "fix(v8.54.3): fix GitHub Pages TDZ boot crash and add Playwright smoke gate to CI & Pages"
git push origin main
```

After GitHub Actions finishes (~1 min), check the Actions tab to confirm `smoke-boot` is green and hard-refresh `https://avescheong.github.io/Hero_Kai_MLBB_Purification_Defense/`.
