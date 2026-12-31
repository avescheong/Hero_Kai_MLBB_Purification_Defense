# MEMORY.md — Live Execution State (`Hero_Kai_MLBB_Purification_Defense`)

- **Last Updated:** 2026-12-31 22:42 MYT
- **Active Phase:** `v8.55.0` Sanctuary Co-op Buff + Painted Status Effect Cards + Chain Lightning & Skill Lab Dojo Sealed (Cumulative Antigravity Pack diffed from `54cc462` / `v8.54.1` baseline)
- **Current Blocker:** None (VM blocks `git push`; push single cumulative `v8.54.1_to_v8.55.0` ZIP via Antigravity)
- **Last Gate Verdict:** `PASS` — `tsc --noEmit` (0 errors) · `npm run typecheck:tests` (0 errors) · `npm test` (93/93 PASS) · `npm run build && npm run verify` (352 WebP headers valid + 2 MP3, 5 index refs resolved, Dojo SHA-256 parity OK, 0 CDN) · Live headless Chrome QA across all 4 `dist/` pages (`index.html`, `skill_lab_dojo.html`, `kai_animation_dojo.html`, `companion_animation_dojo.html` — `0` pageerrors, `0` console errors) · `sha256sum -c SHA256SUMS` (100% OK)
- **Exact Resume Pointer:** Push `Hero_Kai_MLBB_Purification_Defense_v8.54.1_to_v8.55.0_Antigravity_Git_Push_Pack.zip` to GitHub `origin/main` via Antigravity, test `skill_lab_dojo.html` live, and decide which of the 5 extra MLBB/WC3 Skill Lab prototypes to wire into the main game next.

## Completed Checkpoints (Do Not Redo)
- [x] **v8.54.1 (`54cc462`, current cumulative packaging baseline):** 9-slice regression deep audit + full 4-step regression overhaul.
- [x] **v8.54.2 (`8b2a25a`):** Fixed Rollup circular chunk TDZ boot crash (`src/main.ts` lazy `pixiRenderAdapter` import, `src/modules/mapProps.ts` lazy modular getters, 2 unit guards).
- [x] **v8.54.3 (`9a6bea0`):** Added Playwright Production Boot Smoke Gate (`scripts/smoke_boot_dist.mjs`) to both `.github/workflows/ci.yml` and `.github/workflows/deploy-pages.yml` (gates Pages upload).
- [x] **v8.55.0:**
  1. **Sanctuary Team Cooperation & Void-Mode Buff (`src/modules/sanctuaryCoop.ts`):** When player is Void, opposing Sanctuary heroes get `+32%` maxHp, `+15%` ATK, `15%` incoming damage reduction, **Staggered CC Chain Coordinator** (Ironwood Stun → Kai Lotus Chain → Sage Sanctuary Seal, anti-overlap `0.22s` window), **Sage Lin Emergency Triage** (`+18%` heal + `12%` Shield + 1-debuff Cleanse), and low-HP `< 36%` `RETREAT` / grouped `HUNT` rallying.
  2. **Painted Status Effect Card Atlas & HUD (`public/assets/webp/STATUS_EFFECT_CARDS_ATLAS.webp`, `src/modules/statusCardHud.ts`):** 12 custom hand-painted 4×3 WebP cards (`poison`, `bleed`, `burn`, `chill`, `freeze`, `stun`, `silence`, `shred`, `blind`, `chrono`, `shield`, `haste`), bottom-center `#status-card-tray` with duration sweeps & stack badges, plus high-contrast overhead status pills above heroes.
  3. **Chain Lightning Spell (`src/modules/chainLightning.ts`, key `6` / `#btn-chain-lightning`) & Standalone Skill Lab Dojo (`public/skill_lab_dojo.html`):** 5-jump diminishing arc (`100%→82%→67%→55%→45%`, +1 bonus jump & +15% dmg in water) live in-game, plus standalone Skill Lab Dojo with all 6 MLBB/WC3 skills (`Chain Lightning`, `Bladestorm`, `Impale Spikes`, `Shadow Zigzag`, `Crystal Fissure`, `Tranquility / Void Meteors`), live tuning sliders, and Status Card Showcase.

## Verified Decisions & Standing Locks
- **Cumulative Antigravity Packaging Baseline:** `54cc462` (`v8.54.1`, `origin/main`, byte-identical to local `509f39b`). All cumulative ZIPs diff from `54cc462..HEAD` until the next user-confirmed GitHub push baseline.
- **Locked Dojo SHA-256 Hashes (0 bytes changed):**
  - `kai_animation_dojo.html`: `a87d9334d35c3ea0c891eeacdef6da9f76523758381f323b6842787b639e26e2`
  - `companion_animation_dojo.html`: `5997824244e651ef8885ccee8dac34c2f6bd707a8a5573bbebc079c511eb885d`
- **Standing Locks:** Map 1 (`royal_causeway_modular`) terrain/colliders (`b95f0bb`) untouched; Hero Kai `Row 3 Col 2` ban; `0` CDN links; relative `./` paths; no `desynchronized: true`; no optional `heart?:` on `GameState`; `dist/` gitignored; Drive `agent.md` read-only.

## Dead Ends / Do-Not-Repeat
- **Rollup Circular Chunk TDZ Traps:** Never add static runtime `./modules/*` or `./legacy/*` imports in `src/main.ts`, and keep modular `MAP_PROP_LAYOUTS` keys in `src/modules/mapProps.ts` as lazy getters.
- **Vite CSS `public/` URL Trap:** Set `background-image: url('./assets/webp/...')` inline on DOM elements rather than inside bundled `src/css/theme.css` so Vite doesn't fail resolving `public/` assets during CSS bundling.
- **VM Sandbox Limits:** Use `executable_path="/usr/bin/google-chrome"` with `file://` + `--allow-file-access-from-files` for local VM Playwright QA and push via Antigravity ZIP.

## Next Queue
1. Push `Hero_Kai_MLBB_Purification_Defense_v8.54.1_to_v8.55.0_Antigravity_Git_Push_Pack.zip` to GitHub `origin/main` via Antigravity and confirm CI (`verify` + `smoke-boot`) and Pages deploy go green.
2. Playtest `skill_lab_dojo.html` live and pick which of the other 5 MLBB/WC3 prototype skills (Bladestorm, Impale Spikes, Shadow Zigzag, Crystal Fissure, Tranquility/Meteor) to wire into specific heroes next.
3. Run a Void-team match on `v8.55.0` and export fresh telemetry JSON to verify the buffed Sanctuary AI cooperation & K/D balance.
