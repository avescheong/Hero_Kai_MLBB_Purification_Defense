# Antigravity Handover — Hero Kai: MLBB Purification Defense (`v8.35.0`)

**Canonical Repo:** `https://github.com/avescheong/Hero_Kai_MLBB_Purification_Defense`
**Base Push on GitHub:** `e7fe1cf` (`v8.31.0`)
**Local Verified Release:** `v8.35.0` (Cumulative Drop-In Pack: `v8.32.0` → `v8.35.0`)

## What Shipped in `v8.35.0` (Bundle A + Bundle B)
### Bundle A — Bug Fixes & Parity
1. **`rivalBuyCounterRelic(rv)` fixed:** Accepts `targetRv?: any` (defaults to `S.rival`) instead of hardcoding `S.rival`, and parallel rivals now purchase counter relics at Rift, respawn, and level-up.
2. **Dead-rival & unassisted tower-kill bounty removed:** `damageTarget` blocks already-dead rivals (`respawnTimer > 0`), omits Kai shard/kill bounties on distant unassisted tower kills and neutral/boss executions, and never credits dead `S.rival` with neutral/secret bounties.
3. **`c.gold → c.shards` neutral habitat scaling fixed:** Multi-level habitat packs now scale `c.shards` (`shards: mShards, gold: mShards`) cleanly.
4. **Ironwood Duo `stunTimer` fixed:** `Aegis Fortress Slam` now applies `e.stunTimer = Math.max(e.stunTimer || 0, 1.25)` (respecting `freezeImmuneTimer`) alongside `slowTimer`.
5. **Symmetric backdoor shield:** Enemy attacks on ally towers/Heart check `hasEnemyMinionNear(x, y, 315)`; ally attacks on enemy towers/Rift check `hasAllyMinionNear(x, y, 315)` (0.35× shielded damage when uncovered).
6. **`sakura_shrine_modular` tower `atk`/`cd` respected:** Tower initialization preserves `baseAtk`/`baseCd` and `simTick.ts` fires using map-defined `atk`/`cd` instead of overwriting with defaults.
7. **`aiState` observability:** Added `aiState` (`HUNT` | `PUSH` | `OBJECTIVE` | `DEFEND` | `RETREAT`), `aiStateTimer`, `aiTargetKind`, and `S.aiProfile` to `S.rival` and all parallel rivals.

### Bundle B — Smarter AI & Real Pressure
1. **Role-based FSM with `1.5–2.0s` stickiness:** Shared `evaluateRivalFsm` across `S.rival` and parallel rivals (`HUNT` / `PUSH` / `OBJECTIVE` / `DEFEND` / `RETREAT`), with emergency `RETREAT` breaking stickiness immediately.
2. **Expanded hunting radius (`750–900px`):** Profile-modulated hunting radius (`Balanced` 820px, `Auto-Hunt` 900px, `Siege` 750px, `Objective-First` 760px).
3. **Main Bug King targeting `allyPartners`, `HEART`, and active `Relic Altar`:** `S.rival` actively hunts living Ally Partners, sieges `HEART` when ally towers fall (triggering `finishMatch(false)`), contests active `Relic Altar`, and engages `Biome Guardian`.
4. **Lethal Biome Guardian & neutral mob damage on AI:** Removed `Math.max(1, ...)` non-lethal clamp in `neutralBoss.ts` and enabled lethal neutral camp attacks on AI rivals & ally partners in `simTick.ts`, properly triggering death/respawn timers and clearing aggro.
5. **AI Tactical Profile selector (`Balanced` / `Auto-Hunt` / `Siege` / `Objective-First`):** Added alongside the AI Enemy HP slider in both Start and Pause dialogs, persisted via `localStorage`, localized in EN/ZH, and exposed via `ENGINE.getAiProfile()` / `ENGINE.setAiProfile()`.

## Verification Proof (`v8.35.0`)
- `npx tsc --noEmit`: PASS (0 errors)
- `npm test`: **26/26 PASS** (including 4 new Bundle A & B regression tests)
- `npm run build && npm run verify`: **PASS** (`330 WebP + 2 MP3`, relative `./` paths, `0` CDN links)
- Playwright Chromium Live QA (`dist/index.html`): **PASS** (`0` console/page errors, Start & Pause AI Profile selectors verified visually, live `S.rival.aiState` & `S.aiProfile` verified)
- `sha256sum -c SHA256SUMS`: **PASS**

## 3 Recommended Next Steps
1. **Bundle C — HUD & Minimap AI Telemetry:** Add an optional compact AI State badge (`HUNT` / `PUSH` / `OBJ` / `DEF` / `RET`) on enemy hero frames or debug overlay so players can read Bug King macro shifts live.
2. **Bundle D — Squad Coordination & Target Focus:** Add timed multi-king focus-fire windows around Relic Altar spawns and River Colossus waves so `2v5` / `4v7` matches feel like coordinated teamfights.
3. **Push `v8.35.0` to GitHub & Sync Drive SSOT (`01_Releases`):** Apply the cumulative drop-in ZIP on your local machine, push to `origin/main`, and upload the verified build to Google Drive `01_Releases` when ready.
