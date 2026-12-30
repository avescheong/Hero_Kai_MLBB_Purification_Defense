# Antigravity Drop-In Git Push Pack (v8.32.0 -> v8.42.0)

- **Base GitHub Commit:** `e7fe1cf` (v8.31.0)
- **Target Local VM Commit:** `d55aa2d` (v8.42.0)
- **Included Repo Files:** 56 files (cumulative, duplicate-free)

## Highlights (v8.42.0)
- **Control Mode Toggle (`f9289bc`):** Hybrid / WC3 Mouse / Touch toggle, live HUD badge, and desktop joystick hide.
- **7-Slice WC3 Mouse & Keyboard Audit Fixes (`d55aa2d`):**
  - Hero Kai `stunTimer` decrement every tick in `simTick.ts` + reset on death (`combatActions.ts`) & respawn (`simTick.ts`).
  - Velocity-based stall check (`speed < 24 px/s` over `0.45s`) for both `move` and `chase` orders (120 FPS safe).
  - Fixed `sage` heroKey typo & true ranged engage ranges (`sage` 240px, `sunpetal` 340px) + matching `combatActions.ts` lock range.
  - Stealth chase break when a target enters unrevealed bush stealth or leaves allied vision.
  - Fixed HUD `pointer-events` dead zones on `.hero-center-bar`, `.skill-cluster`, and `.hud-control-mode-row`.
  - Stuck `KEYS` / `rightHeld` self-heal (`ev.buttons & 2`, `pointercancel`, `window.focus`, `MetaLeft`/`MetaRight` keyup).
  - `!e.repeat` + hotkey arm-then-left-click for `s1`, `s2`, `flicker`, and `spy_ward` (with `armedInvSlot` + target placement clamped to `360px`).
  - Atelier click hitbox synced to both `SHOP_ZONE` and the rendered citadel courtyard halo across all 4 modular maps.
  - Rate-limited bilingual locked-structure toast on right-clicking locked inner towers or Rift.
  - Regression suite upgraded to **45/45 PASS**.

## Apply & Push
```bash
unzip -o Hero_Kai_MLBB_Purification_Defense_v8.32_to_v8.42.0_Antigravity_Git_Push_Pack.zip -d .
npm ci
npx tsc --noEmit && npm test && npm run build && npm run verify && sha256sum -c SHA256SUMS
git add -A
git commit -m "Release v8.42.0 (cumulative v8.32.0 -> v8.42.0)"
git push origin main
```
