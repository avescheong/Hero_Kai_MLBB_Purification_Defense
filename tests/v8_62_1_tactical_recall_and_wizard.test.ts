/**
 * Regression Tests for v8.62.1:
 * - 3-Pillar Tactical Recall Balance (archetype Lv.1 MP/mpRegen, 220x1.28 XP, +100 HP/+15 MP refill,
 *   level-paced basic attack speed, progressive skill unlocks, minion level-diff damage, Regen 38s CD)
 * - Final-Step Enter Sanctuary (#btn-start-game) Gate (hidden on Steps 1-3, shown on Step 4)
 * - 10-Subagent Deep Audit Hardening Fixes (H1-H12, M1-M9)
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  SKILL_UNLOCK_LEVELS,
  getSkillUnlockLevel,
  isSkillUnlocked,
  computeBasicAtkCd,
  computeMinionLevelDiffDamage,
} from "../src/modules/combatBalance";
import { PLAYABLE_HEROES, getHeroByKey } from "../src/data/heroes";
import { RELICS } from "../src/data/itemsAndSkills";
import { createProgressionSystem } from "../src/modules/progression";

const REPO_ROOT = process.cwd();

test("v8.62.1: PLAYABLE_HEROES use archetype-tuned Lv.1 MP and passive MP regen", () => {
  const kai = getHeroByKey("kai");
  const sage = getHeroByKey("sage");
  const ironwood = getHeroByKey("ironwood");
  assert.ok(kai && sage && ironwood);
  assert.equal(kai.mp, 130);
  assert.ok(kai.mpRegen <= 3.4 && kai.mpRegen >= 2.8);
  assert.equal(sage.mp, 155);
  assert.equal(ironwood.mp, 110);
  for (const h of PLAYABLE_HEROES) {
    assert.ok(h.mp >= 110 && h.mp <= 155, `${h.key} mp out of archetype range: ${h.mp}`);
    assert.ok(h.mpRegen >= 2.8 && h.mpRegen <= 3.5, `${h.key} mpRegen out of range: ${h.mpRegen}`);
  }
});

test("v8.62.1: Regen sustain spell tuned to 38s CD and 18% Max HP heal", () => {
  const combat = fs.readFileSync(path.join(REPO_ROOT, "src/modules/combatActions.ts"), "utf8");
  assert.ok(combat.includes("38"), "Regen cooldown 38s should be wired in combatActions.ts");
  assert.ok(combat.includes("0.18"), "Regen 18% Max HP heal should be wired in combatActions.ts");
});

test("v8.62.1: computeBasicAtkCd scales 0.86s -> 0.48s with 0.24s floor and guards non-positive/NaN multipliers", () => {
  assert.ok(Math.abs(computeBasicAtkCd(1, 1) - 0.86) < 0.005);
  assert.ok(Math.abs(computeBasicAtkCd(15, 1) - 0.48) < 0.005);
  assert.ok(computeBasicAtkCd(15, 0.2) >= 0.24);
  assert.ok(Math.abs(computeBasicAtkCd(1, 0) - 0.86) < 0.005);
  assert.ok(Math.abs(computeBasicAtkCd(1, -2) - 0.86) < 0.005);
  assert.ok(Math.abs(computeBasicAtkCd(1, Number.NaN) - 0.86) < 0.005);
});

test("v8.62.1: computeMinionLevelDiffDamage adds +25% per level ahead up to 2.0x cap", () => {
  assert.equal(computeMinionLevelDiffDamage(100, 1, 1), 100);
  assert.equal(computeMinionLevelDiffDamage(100, 1, 3), 100);
  assert.equal(computeMinionLevelDiffDamage(100, 2, 1), 125);
  assert.equal(computeMinionLevelDiffDamage(100, 3, 1), 150);
  assert.equal(computeMinionLevelDiffDamage(100, 5, 1), 200);
  assert.equal(computeMinionLevelDiffDamage(100, 9, 1), 200);
});

test("v8.62.1: progressive skill unlock schedule & prototype-key safety", () => {
  assert.equal(SKILL_UNLOCK_LEVELS.s1, 1);
  assert.equal(SKILL_UNLOCK_LEVELS.s2, 2);
  assert.equal(SKILL_UNLOCK_LEVELS.spell, 3);
  assert.equal(SKILL_UNLOCK_LEVELS.ult, 4);

  assert.equal(isSkillUnlocked("s1", 1), true);
  assert.equal(isSkillUnlocked("s2", 1), false);
  assert.equal(isSkillUnlocked("s2", 2), true);
  assert.equal(isSkillUnlocked("spell", 2), false);
  assert.equal(isSkillUnlocked("spell", 3), true);
  assert.equal(isSkillUnlocked("ult", 3), false);
  assert.equal(isSkillUnlocked("ult", 4), true);

  assert.equal(getSkillUnlockLevel("toString"), 1);
  assert.equal(getSkillUnlockLevel("constructor"), 1);
});

test("v8.62.1: gainKaiXp uses 220 x 1.28 XP curve, +100 HP / +15 MP refill, and guards NaN/negative XP", () => {
  const k: any = {
    x: 100,
    y: 100,
    level: 1,
    xp: 0,
    nextXp: 220,
    hp: 400,
    maxHp: 1200,
    mp: 40,
    maxMp: 130,
    mpRegen: 3.1,
    atk: 65,
    def: 18,
  };
  const S: any = { kai: k, playerStats: { peakLevel: 1 }, enemyRivals: [] };
  const noop = () => {};
  const prog = createProgressionSystem({
    getState: () => S,
    getHeroByKey,
    getSelectedHeroKey: () => "kai",
    getLang: () => "en",
    getSkillLabel: () => "",
    getSkillShortDesc: () => "",
    applySkillUpgrade: noop,
    addPopup: noop,
    spawnParticles: noop,
    addShockwave: noop,
    showAnnouncer: noop,
    AUDIO: { sfx: noop },
    playLevelUpSfx: noop,
    getActiveDuoCombo: () => null,
    getCompanionTier: () => 1,
    applyCompanionEvolution: noop,
    syncEvolutionStrip: noop,
    syncHUD: noop,
    updateHeroScale: noop,
    applyHeroProgression: noop,
  } as any);

  prog.gainKaiXp(Number.NaN);
  prog.gainKaiXp(-50);
  assert.equal(k.level, 1);
  assert.equal(k.xp, 0);

  prog.gainKaiXp(220);
  assert.equal(k.level, 2);
  assert.equal(k.nextXp, Math.round(220 * 1.28));
  assert.equal(k.hp, 500);
  assert.equal(k.mp, 55);
  assert.equal(k.maxMp, 162);
  assert.ok(Math.abs(k.mpRegen - 3.35) < 0.01);
});

test("v8.62.1: #btn-start-game is hidden in index.html and gated to Step 4 in lobbyWizard.ts (plus H1/H2)", () => {
  const html = fs.readFileSync(path.join(REPO_ROOT, "index.html"), "utf8");
  assert.match(html, /id="btn-start-game"[^>]*\bhidden\b/);

  const wizard = fs.readFileSync(path.join(REPO_ROOT, "src/modules/lobbyWizard.ts"), "utf8");
  assert.ok(wizard.includes("startBtn.hidden = currentStep !== 4;"));
  assert.ok(wizard.includes('.replace(/_king$/, "")'));
  assert.ok(wizard.includes('setSelectedMatchMode("1v1")'));
  assert.ok(!wizard.includes('"1v1_duel"'));
});

test("v8.62.1: audit hardening checks (H4 overdrive pointerdown, H5 water conduction, H6-H9)", () => {
  const input = fs.readFileSync(path.join(REPO_ROOT, "src/modules/inputControls.ts"), "utf8");
  assert.ok(input.includes('overdriveBtnEl.addEventListener("pointerdown"'));

  const s1 = fs.readFileSync(path.join(REPO_ROOT, "src/modules/skills/s1Handlers.ts"), "utf8");
  assert.ok(!s1.includes("TERRAIN.isInWater"));
  assert.ok(s1.includes("TERRAIN.isWaterZone"));

  const lotus = RELICS.find((it) => it.id === "lotus_dew");
  const bodhi = RELICS.find((it) => it.id === "bodhi_emblem");
  assert.ok(lotus && bodhi);
  const k: any = { maxMp: 130, mp: 130, mpRegen: 3.0 };
  lotus!.apply(k);
  lotus!.unapply(k);
  assert.equal(k.maxMp, 130);
  assert.ok(Math.abs(k.mpRegen - 3.0) < 0.01);
  bodhi!.apply(k);
  bodhi!.unapply(k);
  assert.equal(k.maxMp, 130);
  assert.ok(Math.abs(k.mpRegen - 3.0) < 0.01);

  const coop = fs.readFileSync(path.join(REPO_ROOT, "src/modules/sanctuaryCoop.ts"), "utf8");
  assert.ok(coop.includes("rv.baseMaxHp"));

  const rival = fs.readFileSync(path.join(REPO_ROOT, "src/modules/rivalAi.ts"), "utf8");
  assert.ok(rival.includes("lowMp"));

  const main = fs.readFileSync(path.join(REPO_ROOT, "src/main.ts"), "utf8");
  assert.ok(main.includes("hudBridge.reset()"));
  const engine = fs.readFileSync(path.join(REPO_ROOT, "src/legacy/engine.ts"), "utf8");
  assert.ok(engine.includes(".reset()"));
});

test("v8.62.2: 10-subagent regression fixes (Tier-1 hero-only +25%, partner level-diff, mouse lock guard, portalRecall cancel, rival lowMp, coop buff)", () => {
  const wave = fs.readFileSync(path.join(REPO_ROOT, "src/modules/waveSpawner.ts"), "utf8");
  assert.ok(wave.includes('kind: "void_lancer"') && wave.includes("atk: 23 + Math.floor(S.rival.level * 1.6)"));

  const sim = fs.readFileSync(path.join(REPO_ROOT, "src/modules/simTick.ts"), "utf8");
  assert.ok(sim.includes('if (kind === "kai" || kind === "partner")'));
  assert.ok(sim.includes("isTier1Minion ? Math.round(e.atk * 1.25) : e.atk"));

  const input = fs.readFileSync(path.join(REPO_ROOT, "src/modules/inputControls.ts"), "utf8");
  assert.ok(input.includes('!isSkillUnlocked(activeSlot, stNow.kai?.level || 1)'));
  assert.ok(input.includes('!isSkillUnlocked("spell", stNow.kai?.level || 1)'));

  const combat = fs.readFileSync(path.join(REPO_ROOT, "src/modules/combatActions.ts"), "utf8");
  assert.ok(combat.includes("portalRecallTimer = 0"));

  const rival = fs.readFileSync(path.join(REPO_ROOT, "src/modules/rivalAi.ts"), "utf8");
  assert.ok(rival.includes("const lowMp = rv.mp < rv.maxMp * 0.16 && rv.hp < rv.maxHp * 0.65;"));

  const coop = fs.readFileSync(path.join(REPO_ROOT, "src/modules/sanctuaryCoop.ts"), "utf8");
  const buffIdx = coop.indexOf("applyVoidModeSanctuaryBuff(rv);");
  const kaiDeadIdx = coop.indexOf("if (!S.kai || S.kai.hp <= 0");
  assert.ok(buffIdx > 0 && kaiDeadIdx > buffIdx, "Void-mode Sanctuary buff must run before player-dead early return");

  const css = fs.readFileSync(path.join(REPO_ROOT, "src/css/partials/05_faction_lobby_and_modern_hud.css"), "utf8");
  assert.ok(!css.includes("#btn-chain-lightning"));
});
