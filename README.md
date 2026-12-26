# Hero Kai: Sanctuary of the Kind Heart (v5.0)

An MLBB-inspired, non-violent **Kind Heart Purification Defense** HTML5 Canvas MOBA with Living Terrain, bespoke **4.0H Anime-Comic Ultimate Cut-In Banners** (with Dual-Ult `VS` Clash), `Lotus Mark` combos, and **1v1 through 2v5 Squad Modes** — offline-first, zero-CDN, and bilingual (`EN / 繁體中文`).

**Play Live (GitHub Pages):** https://avescheong.github.io/Hero_Kai_MLBB_Purification_Defense/

## Key Features
- **8 Match Modes**: `1v1 Classic`, `1v2` (Frost / Brass / Solar / All 3 Rotate), `1v3 · Triple Boss`, **`2v4 · Squad Siege`**, and **`2v5 · Five Kings`**.
- **AI Partner — Sage Lin (`2v4` / `2v5`)**: Lotus-Bamboo Sanctuary Guardian with 3 live tactical stances (`Z` Guard Kai · `C` Push Lane · `V` Hunt Objectives), Emerald Vine Root (`S1`), Bamboo Blossom Aegis (`S2`), and Grand Bodhi Sanctuary (`Ult`).
- **5 Distinct Bug King Bosses**:
  - **6-Limb Void Bug King** (bare obsidian carapace & dark obsidian eyes — strict canon)
  - **Frost-Crystal Mantis King** (hexagonal ice telegraphs & river frostbite synergy)
  - **Clockwork Brass Emperor** (5-bolt gear volley & squad shielding)
  - **Solar Ember Sovereign** (staggered magma craters & burn)
  - **Abyssal Phantom Lord** (5th boss for `2v5`, Phantom Mend healer & amethyst mire Ult)
- **Living Terrain Engine (`js/terrain.js`)**: Turquoise river drag (`-28%`) & rapids current, burn-extinguish `STEAM!`, `S1` Lotus Ripple water tide surge, paved causeway `Royal Stride` (`+10%`), vaultable bridge railings (`S2`/`Flicker` vault), **Dew Fruit Buds**, **Breeze Wind Runes**, **Northern River Shrine** capture pad, and Void Fissure Vents purified into MP wells (`F9` toggles terrain debug overlay).
- **Skill Feel & Combos (`js/combat.js`)**: 3-hit melee choreography, `120ms` input buffer, **S1 → S2/Hit-3 `Lotus Mark` detonation** (`+20 MP`, `-1.5s S2 CD`), **S2 Graze Parry** (`CLUTCH PARRY!`), and **3-Act Ult Petal Supernova**.
- **AAA Comic Cut-Ins & Streaks (`js/banners.js`)**: 7 bespoke `4.0H` diagonal manga Ult cut-in portraits, Dual-Ult `VS` Clash, and `2×`–`5×+` Multi-Purification streaks (`Penta Sanctuary Legend!`).
- **WC3 6-Slot Inventory & Mythic Crafting**: 6 botanical consumables + 3 Tier-2 Mythic relics (`F1–F6`).
- **Dual-Track Studio BGM**: Seamless switching between Track 1 (*Sanctuary Calm*) and Track 2 (*Arena Battle*).

## Controls
| Action | Keyboard | Mobile / Touch |
| :--- | :--- | :--- |
| Move | `WASD` / Arrows | Left virtual joystick |
| Basic Melee Attack (3-hit) | `7` / `Space` / Click | Right Attack button |
| Skills (`S1` / `S2` / `Ult`) | `8` / `9` / `0` | Drag-to-aim skill wheel |
| Utility (`Recall` / `Regen` / `Spell`) | `1` / `2` / `3` | Utility buttons |
| Overdrive (`Bloom`) | `X` | Bloom pill |
| Partner Stance (`2v4` / `2v5`) | `Z` Guard / `C` Push / `V` Hunt | Partner HUD buttons |
| Botanical Atelier Shop | `B` (at Base) | Atelier button |
| WC3 6-Slot Inventory | `F1–F6` | Tap slots `1–6` |
| Terrain Debug Overlay | `F9` | — |
| Menu / Pause | `M` / `Esc` | Menu button |

## Local Verification
```powershell
node --check js/data.js; node --check js/audio.js; node --check js/terrain.js; node --check js/banners.js; node --check js/combat.js; node --check js/squad.js; node --check js/engine.js
node scripts/verify_studio.js
```

## Architecture
Zero-bundler, zero-CDN vanilla HTML/CSS/JS:
- `index.html` — Responsive HUD shell & `<dialog>` modals
- `css/theme.css` — Sunlit Botanical palette, responsive 3-viewport layout, diagonal manga cut-ins, squad strip
- `js/data.js` · `js/audio.js` · `js/terrain.js` · `js/banners.js` · `js/combat.js` · `js/squad.js` · `js/engine.js`
- `assets/webp/` (31 WebP assets) & `assets/audio/` (2 Studio MP3 tracks)
