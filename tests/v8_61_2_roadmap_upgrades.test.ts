/**
 * v8.61.2 Roadmap Upgrades Tests:
 * 1. 5 unused WebPs pruned cleanly (-742 KB)
 * 2. Skill Registry v2 (iconUrl + cast/tick/draw/reset plugin hooks)
 * 3. Per-tick cached tower alive counts & combatPrimitives adoption
 * 4. Pre-baked Crystal Fissure mist stamp (getFrostMistStamp)
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { ASSETS } from "../src/data/assets";
import {
  registerS1Skill,
  S1_SKILL_REGISTRY,
  SKILL_PLUGIN_HOOKS,
  S1_LOADOUT_SKILLS,
  resetCustomSkillPlugins,
} from "../src/modules/skills/skillCatalog";
import { castCustomS1Skill, tickLoadoutSkills, drawLoadoutSkillsVfx } from "../src/modules/loadoutSkills";
import { getFrostMistStamp } from "../src/modules/render/renderStamps";
import { applyShieldedDamage } from "../src/modules/combatPrimitives";

test("v8.61.2 item 1: 5 unreferenced WebPs removed from src/data/assets.ts and public/assets/webp/", () => {
  const removedKeys = [
    "legoPlazaMarbleCurved",
    "legoAtelierCourtyardFloor",
    "tileMirePeatGround",
    "tileMireBoardwalkRoad",
    "bgRcImperialElegance2k",
  ];
  for (const key of removedKeys) {
    assert.equal((ASSETS as Record<string, string>)[key], undefined, `Expected ${key} to be pruned from ASSETS`);
  }
  const removedFiles = [
    "LEGO_PLAZA_MARBLE_CURVED.webp",
    "LEGO_ATELIER_COURTYARD_FLOOR.webp",
    "TILE_MIRE_PEAT_GROUND.webp",
    "TILE_MIRE_BOARDWALK_ROAD.webp",
    "BG_RC_IMPERIAL_ELEGANCE_2K.webp",
  ];
  for (const fn of removedFiles) {
    const fp = path.join(process.cwd(), "public/assets/webp", fn);
    assert.equal(fs.existsSync(fp), false, `Expected ${fn} to be deleted from public/assets/webp`);
  }
});

test("v8.61.2 item 2: Skill Registry v2 supports SkillPluginSpec (cast/tick/draw/reset) and iconUrl", () => {
  const skillId = "test_plugin_v2_nova";
  let castCount = 0;
  let tickCount = 0;
  let drawCount = 0;
  let resetCount = 0;

  registerS1Skill(
    skillId,
    {
      cast: () => { castCount++; return true; },
      tick: () => { tickCount++; },
      draw: () => { drawCount++; },
      reset: () => { resetCount++; },
    },
    {
      id: skillId as any,
      slot: "s1",
      mpCost: 42,
      cd: 6.0,
      iconUrl: "assets/webp/CUSTOM_ICON_TEST.webp",
      tag: { en: "Nova", zh: "新星" },
      name: { en: "Test Nova", zh: "測試新星" },
      desc: { en: "Plugin v2 test", zh: "插件測試" },
    }
  );

  const S: any = { kai: { x: 100, y: 100, cds: { s1: 0 }, hp: 500, respawnTimer: 0 } };
  const deps: any = {
    getState: () => S,
    getWorld: () => ({ W: 3840, H: 2160 }),
    TERRAIN: null, AUDIO: { sfx() {} },
    getEnemyTargetsInRange: () => [], damageTarget: () => {},
    applyStatus: () => {}, cleanseStatuses: () => false, startChoreography: () => {},
    spawnParticles: () => {}, addShockwave: () => {}, addPopup: () => {},
  };

  assert.equal(castCustomS1Skill(skillId, S.kai, 1, 0, 1, 1, deps), true);
  tickLoadoutSkills(S, 0.05, deps);
  drawLoadoutSkillsVfx({ save() {}, restore() {} } as any, S, {});
  resetCustomSkillPlugins(S);

  assert.equal(castCount, 1);
  assert.equal(tickCount, 1);
  assert.equal(drawCount, 1);
  assert.equal(resetCount, 1);

  const meta = S1_LOADOUT_SKILLS.find((m) => (m.id as string) === skillId);
  assert.equal(meta?.iconUrl, "assets/webp/CUSTOM_ICON_TEST.webp");

  // Clean up test plugin so global registry stays spotless
  delete S1_SKILL_REGISTRY[skillId];
  delete SKILL_PLUGIN_HOOKS[skillId];
  const idx = S1_LOADOUT_SKILLS.findIndex((m) => (m.id as string) === skillId);
  if (idx !== -1) S1_LOADOUT_SKILLS.splice(idx, 1);
});

test("v8.61.2 item 3: simTick caches _allyTowersAlive/_enemyTowersAlive and combat/AI/boss adopt applyShieldedDamage", () => {
  const unit = { hp: 500, shield: 120 };
  const res = applyShieldedDamage(unit, 200);
  assert.equal(res.absorbed, 120);
  assert.equal(res.hpLoss, 80);
  assert.equal(unit.shield, 0);
  assert.equal(unit.hp, 420);

  const simTickSrc = fs.readFileSync(path.join(process.cwd(), "src/modules/simTick.ts"), "utf8");
  assert.ok(simTickSrc.includes("_allyTowersAlive") && simTickSrc.includes("_enemyTowersAlive"));

  for (const rel of [
    "src/modules/combatActions.ts",
    "src/modules/rivalAi.ts",
    "src/modules/neutralBoss.ts",
    "src/modules/sim/simNeutralCamps.ts",
  ]) {
    const src = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
    assert.ok(src.includes("applyShieldedDamage"), `Expected ${rel} to use applyShieldedDamage`);
  }
});

test("v8.61.2 item 4: getFrostMistStamp returns null safely in Node and loadoutVfx wires it", () => {
  assert.equal(getFrostMistStamp(), null);
  const vfxSrc = fs.readFileSync(path.join(process.cwd(), "src/modules/skills/loadoutVfx.ts"), "utf8");
  assert.ok(vfxSrc.includes("getFrostMistStamp()"));
});
