# Hero Kai: Sanctuary of the Kind Heart (v7.8.0)

An MLBB-inspired, non-violent **Kind Heart Purification Defense** MOBA built with **strict TypeScript, Vite 5, and PixiJS v8** — offline-first, zero-CDN, bilingual (`EN / 繁體中文`), and hardened for WCAG AA contrast & mobile landscape ergonomics.

**Play Live (GitHub Pages):** https://avescheong.github.io/Hero_Kai_MLBB_Purification_Defense/

## Key Features
- **Full Squad Progression (`1v1` through `2v7` / `4v7`)**: From classic `1v1` duels and `1v2`/`1v3` rotations up to **`2v7` / `4v7` Seven Kings** squad battles.
- **4 All-Modular Arenas (`0-BG TILEMAP`)**: All 4 arenas run exclusively on the single-bake 9-slice Lego tilemap engine with zero legacy backdrop images (legacy map IDs seamlessly aliased via `LEGACY_MAP_ALIAS`):
  - **Royal Causeway · Modular (`royal_causeway_modular`)** — 1-lane `3840×1646` (`src/modules/royalCausewayLegoBlueprint.ts`), west waterfall fountain plaza, Grand Sanctuary Courtyard & curved colonnade (`LEGO_ATELIER_COURTYARD_FLOOR`, `LEGO_ATELIER_PERGOLA_MAIN`, `LEGO_COLONNADE_ARCH_NW`, `LEGO_TERRACE_BALCONY_SW`), sunlit Atelier terrace, manicured hedge-lined causeway, diagonal turquoise river & rapids, central arched lotus bridge, NE rune shrine, and spiked eastern Void bastion.
  - **Sanctuary Valley · Modular (`sanctuary_valley_modular`)** — 2-lane `5120×2880` (`src/modules/sanctuaryValleyLegoBlueprint.ts`), 45° marble arms branching into Top & Bot lanes, twin arched lotus bridges across a vertical turquoise river with rapids, glowing central island pool, Grand Sanctuary Courtyard & colonnade polish, fixed Golem-pad mud patches with richer woodland canopy/boulders/stealth bushes, 4 mossy jungle camp clearings, `CUSTOM_33` valley props, `CUSTOM_34` extra monster summons, per-lane tower locks, and tactical camera zoom (`X`).
  - **Luminous Mire · Whispering Fen (`luminous_mire_modular`, `NEW · STEALTH FEN`)** — 2-lane `4200×2100` bioluminescent twilight marshland (`src/modules/luminousMireLegoBlueprint.ts`, `TILE_MIRE_PEAT_GROUND.webp` via `baseGroundTileKey`) with 6 muddy bog slow zones (`mudZones`, `LEGO_MUD_BOG_POOL.webp`), elevated weathered timber boardwalks (`LEGO_TIMBER_BOARDWALK.webp`), glowing turquoise-gold mushroom groves (`LEGO_GLOW_MUSHROOM_GROVE.webp`), and 14 swaying stealth reed ambush thickets (`LEGO_REED_STEALTH_THICKET.webp`).
  - **Sakura Shrine · Modular (`sakura_shrine_modular`, AI Advantage Trial)** — 3-lane `3840×2160` (`src/modules/sakuraLegoBlueprint.ts`) with `aiAdvantage` modifiers (`1.18×` HP, `1.15×` ATK, `1.12×` SPD, `1.20×` XP, `0.85×` wave cadence, `0.70×` enemy ward cooldown, up to 3 enemy wards, `0.88×` player vision), 4 ally towers vs 5 enemy towers, 6 jungle camps, and 4 secret shrines/caches.
- **Playable Hero Picker & Duo-Combo Comic Cut-Ins (v7.7.0 / v7.8.0)**: Play as **Hero Kai**, **Sage Lin**, **Ironwood Tank**, or **Sunpetal Archer** with custom stats, hero-specific S1/combat VFX, and `#player-hud-card` portrait HUD; build `duoSynergy` to `100%` near a partner (`<= 460px`) to fire **Duo Combos** (`#btn-duo-combo`) with bespoke `#duo-comic-strip` cut-ins (`COMIC_DUO_SAGE_LIN.webp`, `COMIC_DUO_IRONWOOD.webp`, `COMIC_DUO_SUNPETAL.webp`).
- **v7.5.1 / v7.6.0 Frame-Pacing, GPU & Runtime Hardening**: PixiJS v8 startup WebGL shader warmup (normal/add/glow sprites + batched and `no-batch` Graphics shaders), 12ms staggered GPU texture upload queue, sprite rotation (`rot`), finite-bounds guard, parallel-rival frustum culling, and graceful Canvas 2D fallback on WebGL render errors (`src/render/rendererPixi.ts`, `src/modules/overlayRenderer.ts`, `src/modules/pixiRenderAdapter.ts`); rate-limited hit-stop (`triggerHitStop` — 55ms cap, 0.45s cooldown, real-time `rawDt` decay in `src/modules/simTick.ts`); pre-baked `128×128` fog-of-war radial cutout stamp (`src/modules/fogAndWards.ts`); hard `< 250` projectile caps & cosmetic ranged minion bolts (`src/legacy/squad.ts`, `src/modules/simTick.ts`); safe Web Audio voice timeout cleanup (`src/legacy/audio.ts`); reflow-free CSS banner animation restarts via `requestAnimationFrame` & bounded boss banner queue (`src/legacy/banners.ts`); squad-strip boss-bar hiding (`src/modules/hudSync.ts`); and main-loop error guard (`src/legacy/engine.ts`).
- **Fog of War, Sanctuary Spy Wards & Companion Sweep Stance**: Allied vision circles drive world and minimap fog of war (`src/modules/fogAndWards.ts`). Purchase **Sanctuary Spy Wards** (`75✨`, max stack 3, 5m lifespan, 90s stealth/invulnerability window, `440px` vision, max 5 active; `CUSTOM_08d_Spy_Ward.webp`) while rival AI counter-wards near the Warden pit. Toggle companions to **`👁 Sweep`** (`#btn-stance-sweep`) to hunt exposed enemy wards.
- **Ancient Obsidian Warden Boss & Relic Altar**: Neutral pit boss (`src/modules/neutralBoss.ts`, `CUSTOM_08a–c`) guarded by Obsidian Lackeys (damage reduction while lackeys live) drops a 10s contestable **Relic Altar** granting **Heart of Sanctuary** (`+55 Power, +450 HP, +15% Spd, +15% Lifesteal`, limit 1/hero), tracked on the minimap with a boss icon and radial claim ring.
- **Tier-2 Post-Tower Siege Minions**: Mixed melee/ranged T2 waves (`CUSTOM_09a–d`) unlock after a tower falls — Ally **Ironbark Vanguard** + **Sunpetal Marksman** and Enemy **Void Carapace Juggernaut** + **Void Spore-Bolt Artillery**.
- **Data-Driven Solid Map Props & Per-Map Lazy Texture Loader**: 16 collidable, depth-sorted prop sprites (`PROP_*.webp`, `src/modules/mapProps.ts`) with prop-bush stealth and AI steering (`steerAroundProps`, `resolvePropAndTowerColliders`). `src/modules/mapLoader.ts` loads only the active map's heavy backdrop tiles and releases inactive textures on map switch to bound mobile VRAM.
- **Companion Shop Upgrades, Jing Si Toasts & Martial VFX**: Upgrade companion partners from the Atelier Shop (`#btn-upgrade-partner`, `140✨`), browse **Jing Si Aphorisms** from the Pause menu (`#btn-pause-lore`), toggle toast notifications (`#btn-aphorism-mute-start`, `#btn-aphorism-mute`), and enjoy grounded melee martial thrust & crescent wave VFX plus updated `CUSTOM_07_Botanical_Skill_Icons_4x4.webp` skill icons.
- **Mobile Anti-Zoom Guard & Atelier FAB Clearance**: Global iOS Safari pinch/double-tap anti-zoom guard (`viewport` meta + `src/modules/inputControls.ts`) keeps dialogs scrollable while `#enter-atelier-fab` docks cleanly above the bottom hero bar on mobile.
- **4-Ally Sanctuary Squad**: **Hero Kai**, **Sage Lin** (Lotus-Bamboo Guardian), **Ironwood Tank**, and **Sunpetal Archer**, with live tactical stances (`Z` Guard · `C` Push · `V` Hunt).
- **7 Bug King Bosses**: **Void** (bare obsidian carapace & dark obsidian eyes — strict canon), **Frost Mantis**, **Clockwork Brass Emperor**, **Solar Ember Sovereign**, **Abyssal Phantom Lord**, **Venom Stag King**, and **Storm Tempest King**.
- **Slot-1 Chooseable Status Skill**: Pick **Frost Lotus Slow**, **Nightshade Poison**, or **Thorn Petal Bleed** (`0 MP · 12s CD`, `265px` pulse around Kai, persisted in `localStorage`) before entering battle. **Channel Lotus Recall** stays inside the Atelier Shop.
- **Strict All-Towers-Before-Base Lock & Active Base Defense (`390px`)**: Neither base (`Heart` / `Rift`) takes damage until **all** of that team's towers fall. Both bases fire at enemies within `390px` with range rings, lock-on sightlines, and cannon beams — overcharged with ramping damage and knockback (`95px`/`120px`) while towers still stand.
- **Progressive Hero Respawn (`+3s` per death)**: Every death extends respawn time by `+3s` for **Hero Kai** (`7.5s` → `10.5s` → `13.5s`…), **Ally Partners** (`8.5s` + `3s`/death), and **Enemy Bug Kings** (`10s` + `3s`/death).
- **Keyboard Shortcut Settings (`#keybinds-dialog`)**: Remap all **24 actions** across Movement, Combat & Skills, and Utility/Partner/Inventory from **Start Setup**, **Sanctuary Menu**, or **Atelier Shop**. Saved in `localStorage`, swaps duplicates automatically, and live-syncs HUD key badges, tooltips, and Skills Guide.
- **AI Enemy HP Slider (`70%`–`200%`)**: Synchronized slider + quick presets (`70%`, `100%`, `150%`, `200%`) in Start Setup & Sanctuary Menu, persisted in `localStorage`, rescaling enemy Bug Kings, minions, and Colossus live with zero rounding drift (`baseMaxHp`).
- **WC3 6-Slot Inventory with Drag-and-Drop & Inline Keybinds**: Drag to swap slots on both the **Atelier Shop rack** (`#shop-inv-bar`) and the **bottom HUD strip** (`#equipped-strip`), click inline key badges in the shop, or toggle **`⌨`** mode (or right-click any HUD slot) to rebind inventory shortcuts directly.
- **Fullscreen Toggle & Mobile Landscape HUD**: Dedicated Fullscreen button (topbar & Menu) using the native Fullscreen API with automatic `.immersive-hud` fallback for iPhone Safari (plus `apple-mobile-web-app-capable` meta tags for Add-to-Home-Screen). Single-row topbar, compact horizontal ally card clear of the joystick, top-docked Atelier CTA, and ultra-low horizontal bottom dock keep the center arena unobstructed even on `844×390` phones.
- **Dual-Ult `VS` Clash & Co-Op Twin-Ult**: 11 bespoke `4.0H` anime-comic Ultimate cut-in portraits (`PORTRAIT_01–11`), playable Clash Break prompts, manga comic callouts, and `2×`–`5×+` Multi-Purification streaks.
- **Living Terrain & Combat Systems**: River drag & rapids, burn-extinguish `STEAM!`, vaultable bridge railings, Dew Fruit Buds, Breeze Wind Runes, Northern River Shrine, Void Fissure Vents, `Lotus Mark` combos, S2 graze parry, and elemental status reactions.
- **Dual-Track Studio BGM & Hardened Audio**: Seamless switching between *Sanctuary Calm* and *Arena Battle* with voice-limited Web Audio SFX.
- **6 Anti-Hang Performance Guards + PixiJS v8 Adapter**: Fixed-timestep loop clamping (`src/engine/loop.ts`), deferred combat queue (`src/engine/eventQueue.ts`), spatial hash grid & staggered AI (`src/engine/spatialGrid.ts`), fixed pools & entity caps (`src/engine/pool.ts`), dirty-checked HUD bridge (`src/engine/hudBridge.ts`), and PixiJS v8 GPU adapter (`src/render/rendererPixi.ts`, `src/modules/pixiRenderAdapter.ts`).

## Controls *(all shortcuts customizable in Keyboard Shortcuts)*
| Action | Default Keyboard | Mobile / Touch |
| :--- | :--- | :--- |
| Move | `WASD` / Arrows | Left virtual joystick |
| Basic Melee Attack (3-hit) | `7` / `Space` / Click | Right Attack button |
| Skills (`S1` / `S2` / `Ult`) | `8` / `9` / `0` | Drag-to-aim skill wheel |
| Status Skill / Regen / Spell | `1` (Slow/Poison/Bleed) / `2` / `3` | Utility buttons |
| Overdrive (`Bloom`) | `Q` | Bloom pill |
| Tactical Camera Zoom | `X` | Zoom chip |
| Partner Stance | `Z` Guard / `C` Push / `V` Hunt | Partner HUD buttons (`👁 Sweep` to hunt wards) |
| Botanical Atelier Shop | `B` (at Base) | Atelier button |
| WC3 6-Slot Inventory | `F1–F6` (rebind inline or via `⌨`) | Tap to use · Drag to swap |
| Fullscreen / Immersive HUD | `⛶` button (Topbar / Menu) | Tap `⛶` |
| Terrain Debug Overlay | `F9` | — |
| Menu / Pause | `M` / `Esc` | Menu button |

## Local Development & Verification
```powershell
npm ci
npm run typecheck
npm run build
npm run verify
npm run dev
```
*(On Windows PowerShell, use `npm.cmd` / `npx.cmd` if script execution policy blocks `.ps1` shims.)*

## Architecture & Deployment
- `index.html` & `src/main.ts` — App shell, web-app fullscreen tags, anti-hang runtime wiring, lazy PixiJS bridge, and sequential boot.
- `src/css/theme.css` — Sunlit Botanical palette, responsive 3-viewport layout (including ultra-low horizontal mobile landscape HUD), WCAG AA contrast, and drag-and-drop / keybind / slider styles.
- `src/engine/` (5 modules) — `loop.ts`, `eventQueue.ts`, `spatialGrid.ts`, `pool.ts`, `hudBridge.ts`.
- `src/modules/` (22 modules) — `atelierShop.ts`, `combatActions.ts`, `engineTypes.ts`, `fogAndWards.ts`, `hudHelpers.ts`, `hudSync.ts`, `inputControls.ts`, `keybinds.ts`, `legoBuilder.ts`, `luminousMireLegoBlueprint.ts`, `mapLoader.ts`, `mapProps.ts`, `neutralBoss.ts`, `overlayRenderer.ts`, `pixiRenderAdapter.ts`, `rivalAi.ts`, `royalCausewayLegoBlueprint.ts`, `sakuraLegoBlueprint.ts`, `sanctuaryValleyLegoBlueprint.ts`, `simTick.ts`, `statusSystem.ts`, `tilemapEngine.ts`.
- `src/render/rendererPixi.ts` — PixiJS v8 sprite-sheet slicing, frustum culling, and scene bridge.
- `src/legacy/` (7 modules) — `data.ts`, `audio.ts`, `terrain.ts`, `banners.ts`, `combat.ts`, `squad.ts`, `engine.ts`.
- `src/types/game.ts` — Shared TypeScript types and global `window.KaiMLBB` declarations.
- `public/assets/` — `130` WebP assets (`public/assets/webp/`) and `2` Studio MP3 BGM tracks (`public/assets/audio/`).
- `scripts/verify_dist.mjs` — Validates `dist/` asset counts, relative `./` paths, and zero external CDN links.
- `netlify.toml` & `.github/workflows/deploy-pages.yml` — Automated Vite builds; GitHub Actions deploys `dist/` to GitHub Pages on pushes to `main`.
