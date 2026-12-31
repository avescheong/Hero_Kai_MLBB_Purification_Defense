# Agent Router: Hero_Kai_MLBB_Purification_Defense

## 1. Project Identity
- **Project:** Hero Kai: Sanctuary of the Kind Heart (MLBB Purification Defense)
- **Repository:** `https://github.com/avescheong/Hero_Kai_MLBB_Purification_Defense`
- **Live Pages:** `https://avescheong.github.io/Hero_Kai_MLBB_Purification_Defense/`
- **Target Stack:** Strict TypeScript (`tsc --noEmit`), Vite 5 (`base: './'`), PixiJS v8 + Canvas 2D overlay, Node `node:test` + bundled `esbuild` offline test suite (`86` tests across 5 suites)
- **Updated:** 2026-12-31

## 2. Boot Protocol (Run First Every Session)
1. Read `agent.md`, `MEMORY.md`, and `ANTIGRAVITY_HANDOVER.md` before taking action.
2. Check `Last Gate Verdict` in `MEMORY.md`; never advance past a `fail:` gate.
3. Resume from the **Exact Resume Pointer** in `MEMORY.md`. Do not redo `[x]` checkpoints.
4. Update `MEMORY.md` in place (`<= 150` lines) after every completed step, test pass, or resolved error.

## 3. Standing Locks & Build Guardrails
- **Locked Hero & Companion Kits:** Hero Kai (`v8.48.2`), Sage Lin (`v8.49.5`), Ironwood (`v8.49.6`), and Sunpetal (`v8.49.8`) locked kits + standalone Dojos (`public/kai_animation_dojo.html`, `public/companion_animation_dojo.html`) must never be altered without explicit user approval.
- **Locked Map 1 Geometry:** Map 1 (`royal_causeway_modular`) terrain and colliders (`b95f0bb`) remain untouched.
- **Hard Visual/Engine Bans:** Hero Kai `Row 3 Col 2` pose banned in combat/casting/recall/parry/ascension; `0` external CDN links & relative `./` paths only; never use `desynchronized: true`; never add optional `heart?:` on `GameState`; keep `dist/` gitignored.
- **Zone 1 Read-Only Core Lock:** Never silently rewrite `agent.md` (local or Google Drive) during active execution; propose concise diffs for human approval.
- **Single-Handover & Archive-Never-Delete:** Maintain strictly ONE canonical handover (`ANTIGRAVITY_HANDOVER.md`) updated in place; archive superseded artifacts to `99_Archive_Superseded/`.
- **Zero-Secret Hygiene & 3 Next Steps:** Never store tokens/keys in repo files or logs; close every completed milestone in both `ANTIGRAVITY_HANDOVER.md` and chat with exactly 3 concrete next steps.
