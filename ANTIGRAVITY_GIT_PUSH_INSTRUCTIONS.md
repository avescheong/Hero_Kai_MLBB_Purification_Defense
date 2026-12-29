# Antigravity Git Push Instructions (`v8.32.0` → `v8.35.0`)

1. Unzip `Hero_Kai_MLBB_Purification_Defense_v8.32_to_v8.35.0_Antigravity_Git_Push_Pack.zip` directly into the root of your local `Hero_Kai_MLBB_Purification_Defense` git clone (overwrite existing files).
2. Run verification:
   ```bash
   npx tsc --noEmit && npm test && npm run build && npm run verify
   sha256sum -c SHA256SUMS
   ```
3. Commit and push to GitHub:
   ```bash
   git add -A
   git commit -m "feat(v8.35.0): Bundle A parity fixes + Bundle B Role-Based FSM AI & Tactical Profile selector"
   git push origin main
   ```
