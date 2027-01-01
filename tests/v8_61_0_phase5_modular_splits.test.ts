import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  S1_SKILL_REGISTRY,
  S2_SKILL_REGISTRY,
  registerS1Skill,
  registerS2Skill,
  castCustomS1Skill,
  castCustomS2Skill,
  type SkillCastContext,
  type LoadoutCastDeps,
} from "../src/modules/loadoutSkills";
import { separateMinionWave } from "../src/modules/sim/simMinionSeparation";
import { pruneVfxPools } from "../src/modules/sim/simVfxPruner";
import { atlas3x2BgPos } from "../src/modules/lobbyPickers";

const ROOT = path.resolve(process.cwd());

test("v8.61.0 Phase 5: Plug-and-play Skill Registry supports registering & dispatching new S1 and S2 skills", () => {
  assert.ok("chain_lightning" in S1_SKILL_REGISTRY, "chain_lightning must be registered in S1_SKILL_REGISTRY");
  assert.ok("impale_spikes" in S1_SKILL_REGISTRY, "impale_spikes must be registered in S1_SKILL_REGISTRY");
  assert.ok("shadow_zigzag" in S1_SKILL_REGISTRY, "shadow_zigzag must be registered in S1_SKILL_REGISTRY");
  assert.ok("bladestorm" in S2_SKILL_REGISTRY, "bladestorm must be registered in S2_SKILL_REGISTRY");
  assert.ok("crystal_fissure" in S2_SKILL_REGISTRY, "crystal_fissure must be registered in S2_SKILL_REGISTRY");
  assert.ok("tranquility_meteor" in S2_SKILL_REGISTRY, "tranquility_meteor must be registered in S2_SKILL_REGISTRY");

  let s1Fired = 0;
  registerS1Skill("test_solar_lance", (ctx: SkillCastContext) => {
    s1Fired += ctx.rk;
    return true;
  });

  let s2Fired = 0;
  registerS2Skill("test_astral_nova", (ctx: SkillCastContext) => {
    s2Fired += ctx.k.level;
    return true;
  });

  const S: any = { time: 10, kai: { x: 100, y: 100, facing: 0, atk: 50, level: 5, cds: { s1: 0, s2: 0 } } };
  const WORLD: any = { W: 3600, H: 2000 };
  const deps = {
    getState: () => S,
    getWorld: () => WORLD,
    AUDIO: { sfx: () => {} },
    TERRAIN: null,
    damageTarget: () => {},
    applyStatus: () => {},
    addPopup: () => {},
    addShockwave: () => {},
    spawnParticles: () => {},
    addResonance: () => {},
  } as unknown as LoadoutCastDeps;

  try {
    assert.equal(castCustomS1Skill("test_solar_lance", S.kai, 1, 0, 3, 1, deps), true);
    assert.equal(s1Fired, 3);
    assert.equal(castCustomS2Skill("test_astral_nova", S.kai, 1, 0, 2, 1, deps), true);
    assert.equal(s2Fired, 5);
    assert.equal(castCustomS1Skill("default", S.kai, 1, 0, 1, 1, deps), false);
    assert.equal(castCustomS2Skill("default", S.kai, 1, 0, 1, 1, deps), false);
    assert.equal(castCustomS1Skill("unknown_skill_xyz", S.kai, 1, 0, 1, 1, deps), false);
  } finally {
    delete S1_SKILL_REGISTRY["test_solar_lance"];
    delete S2_SKILL_REGISTRY["test_astral_nova"];
  }
});

test("v8.61.0 Phase 5: separateMinionWave separates overlapping minions using pooled buckets", () => {
  const m1: any = { x: 500, y: 500, r: 16 };
  const m2: any = { x: 504, y: 500, r: 16 };
  const m3: any = { x: 1500, y: 500, r: 16 };
  const buckets = new Map<number, any[]>();
  const beforeDist = Math.hypot(m2.x - m1.x, m2.y - m1.y);
  separateMinionWave([m1, m2, m3], buckets, false, null, 3600, 2000);
  const afterDist = Math.hypot(m2.x - m1.x, m2.y - m1.y);
  assert.ok(afterDist > beforeDist, "overlapping minions must be pushed apart");
  assert.equal(m3.x, 1500, "distant minion must not be disturbed");
});

test("v8.61.0 Phase 5: pruneVfxPools enforces hard caps across all 14 VFX/callout/arc pools", () => {
  const mk = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i }));
  const S: any = {
    afterimages: mk(60),
    slashes: mk(50),
    statusBursts: mk(60),
    elemBursts: mk(60),
    voidBursts: mk(60),
    vfxBursts: mk(60),
    telegraphs: mk(50),
    dojoMistClouds: mk(80),
    dojoSpikes: mk(50),
    dojoFissures: mk(50),
    dojoSlashes: mk(40),
    dojoKaiGhosts: mk(40),
    comicCallouts: mk(40),
    chainLightningArcs: mk(40),
  };
  pruneVfxPools(S);
  assert.equal(S.afterimages.length, 40);
  assert.equal(S.slashes.length, 36);
  assert.equal(S.statusBursts.length, 48);
  assert.equal(S.elemBursts.length, 40);
  assert.equal(S.voidBursts.length, 40);
  assert.equal(S.vfxBursts.length, 48);
  assert.equal(S.telegraphs.length, 50); // v8.61.1: active gameplay telegraphs are preserved
  assert.equal(S.dojoMistClouds.length, 64);
  assert.equal(S.dojoSpikes.length, 32);
  assert.equal(S.dojoFissures.length, 32);
  assert.equal(S.dojoSlashes.length, 24);
  assert.equal(S.dojoKaiGhosts.length, 24);
  assert.equal(S.comicCallouts.length, 24);
  assert.equal(S.chainLightningArcs.length, 24);
});

test("v8.61.0 Phase 5: lobbyPickers atlas3x2BgPos maps 3x2 skill atlas coordinates accurately", () => {
  assert.equal(atlas3x2BgPos(0, 0), "0% 0%");
  assert.equal(atlas3x2BgPos(1, 0), "50% 0%");
  assert.equal(atlas3x2BgPos(2, 1), "100% 100%");
});

test("v8.61.0 Phase 5: All modular subdirectories exist and parent files stay cleanly slimmed", () => {
  const expectedFiles = [
    "src/modules/skills/skillCatalog.ts",
    "src/modules/skills/s1Handlers.ts",
    "src/modules/skills/s2Handlers.ts",
    "src/modules/skills/loadoutVfx.ts",
    "src/modules/render/renderStamps.ts",
    "src/modules/render/renderBugKingVfx.ts",
    "src/modules/render/renderPostLayer.ts",
    "src/modules/tilemap/tilemapPrimitives.ts",
    "src/modules/tilemap/riverBakers.ts",
    "src/modules/sim/simMinionSeparation.ts",
    "src/modules/sim/simNeutralCamps.ts",
    "src/modules/sim/simVfxPruner.ts",
    "src/modules/progression.ts",
    "src/modules/lobbyPickers.ts",
  ];
  for (const rel of expectedFiles) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Expected Phase 5 module ${rel} to exist`);
  }

  const lineCount = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8").split("\n").length;
  assert.ok(lineCount("src/modules/loadoutSkills.ts") < 275, "loadoutSkills.ts must be a lean facade + ticker (<275 lines)");
  assert.ok(lineCount("src/modules/overlayRenderer.ts") < 2000, "overlayRenderer.ts must be <2000 lines after render/* split");
  assert.ok(lineCount("src/modules/tilemapEngine.ts") < 1450, "tilemapEngine.ts must be <1450 lines after tilemap/* split");
  assert.ok(lineCount("src/legacy/engine.ts") < 2600, "engine.ts must be <2600 lines after progression + lobbyPickers split");
});
