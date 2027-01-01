import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  COMPANION_DOJO_TIMINGS,
  evaluateCompanionMotion,
  renderCompanionActionFlourish,
  heroKeyToCompanionRole,
} from "../src/modules/companionChoreography";
import {
  TIER_PALETTES,
  KAI_ULT_ANIM_DUR,
  getHeroTier,
  computeT3ForwardStrikePoint,
  getCombo3ThunderProfile,
} from "../src/modules/heroChoreography";

const read = (rel: string) => fs.readFileSync(path.resolve(rel), "utf8");

test("v8.60.0 Phase 4: companionChoreography & heroChoreography split cleanly into src/modules/choreography/*", () => {
  const expectedFiles = [
    "src/modules/choreography/companionTypes.ts",
    "src/modules/choreography/companionSageFx.ts",
    "src/modules/choreography/companionIronwoodFx.ts",
    "src/modules/choreography/companionSunpetalFx.ts",
    "src/modules/choreography/heroTypesAndPose.ts",
    "src/modules/choreography/heroThunderFx.ts",
  ];
  for (const rel of expectedFiles) {
    assert.ok(fs.existsSync(path.resolve(rel)), `${rel} must exist`);
  }

  const ccLines = read("src/modules/companionChoreography.ts").split("\n").length;
  const hcLines = read("src/modules/heroChoreography.ts").split("\n").length;
  assert.ok(ccLines < 400, `companionChoreography.ts barrel should be <400 lines (got ${ccLines})`);
  assert.ok(hcLines < 800, `heroChoreography.ts barrel should be <800 lines (got ${hcLines})`);

  // Runtime smoke check on barrel re-exports
  assert.equal(heroKeyToCompanionRole("sage"), "support");
  assert.equal(heroKeyToCompanionRole("ironwood"), "tank");
  assert.equal(heroKeyToCompanionRole("sunpetal"), "marksman");
  assert.ok(COMPANION_DOJO_TIMINGS.support.ultDur > 1.0);
  const pose = evaluateCompanionMotion({
    role: "support",
    facing: 1,
    moving: false,
    moveRatio: 0,
    strideLift: 0,
    animT: 10,
    smoothRot: 0,
    attackAnimT: 0.40,
    attackDur: 0.65,
    atkRow: 2,
    castAnimT: 0,
    ultAnimT: 0,
    ultProg: 0,
    hitAnimT: 0,
    allyJump: null,
  });
  assert.equal(pose.flourishKind, "sage_atk3");
  assert.equal(typeof renderCompanionActionFlourish, "function");

  assert.equal(KAI_ULT_ANIM_DUR, 1.35);
  assert.equal(getHeroTier({ level: 12, relics: [{}, {}, {}, {}] }), 3);
  assert.ok(TIER_PALETTES[3].primary);
  const pt = computeT3ForwardStrikePoint(500, 400, 1, 100);
  assert.ok(pt.x > 500, "T3 forward strike point must sit in front of Hero Kai");
  assert.equal(getCombo3ThunderProfile(3).tier, 3);
});

test("v8.60.0 Phase 4: theme.css split into 5 cascade-ordered partials with dead #btn-lock-* rules removed", () => {
  const themeSrc = read("src/css/theme.css");
  assert.ok(themeSrc.split("\n").length <= 20, "src/css/theme.css should be a thin @import entrypoint");

  const partials = [
    "01_tokens_and_core_hud.css",
    "02_dialogs_and_shop.css",
    "03_combat_banners_and_squad.css",
    "04_controls_and_mobile_ergonomics.css",
    "05_faction_lobby_and_modern_hud.css",
  ];
  let combined = "";
  for (const fn of partials) {
    assert.ok(themeSrc.includes(`@import "./partials/${fn}";`), `theme.css must import ${fn}`);
    const full = path.resolve("src/css/partials", fn);
    assert.ok(fs.existsSync(full), `src/css/partials/${fn} must exist`);
    combined += fs.readFileSync(full, "utf8") + "\n";
  }

  assert.ok(!combined.includes("#btn-lock-swarm"), "Dead #btn-lock-swarm rules must be removed");
  assert.ok(!combined.includes("#btn-lock-boss"), "Dead #btn-lock-boss rules must be removed");
  assert.ok(combined.includes('#start-dialog[data-faction="void"]'), "Void faction start theme must be preserved");
  assert.ok(combined.includes(".skill-btn.is-armed"), "Armed skill button style must be preserved");
});
