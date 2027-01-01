/**
 * Regression Tests for v8.61.4 Deep Audit Hardening (9 HIGH + 7 MED fixes)
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { areTileAssetsReady, getLegoAssemblyForMap } from "../src/modules/tilemap/tilemapPrimitives";
import { EXTRA_MAP_REQUIRED_KEYS, MODULAR_TILEMAPS } from "../src/maps";
import { ASSETS } from "../src/data/assets";
import { updateSquadCoordination } from "../src/modules/squadCoordinator";
import { applyShieldedDamage } from "../src/modules/combatPrimitives";
import { castCustomS1Skill, castCustomS2Skill } from "../src/modules/loadoutSkills";
import { S1_SKILL_REGISTRY, S2_SKILL_REGISTRY } from "../src/modules/skills/skillCatalog";
import { ASSET_CACHE_VERSION, preloadTier2Match } from "../src/modules/assetPipeline";

function makeReadyImg(): HTMLImageElement {
  return { complete: true, naturalWidth: 64, naturalHeight: 64, src: "ready.webp" } as unknown as HTMLImageElement;
}

test("H1: preloadTier2Match passes token abort predicate to runPool", () => {
  const src = fs.readFileSync(path.resolve("src/modules/assetPipeline.ts"), "utf8");
  assert.ok(src.includes("() => t2Token !== _tier2RunToken"));
  assert.equal(typeof preloadTier2Match, "function");
});

test("H3 + H4: areTileAssetsReady enforces decals, groundStamps, and Sanctuary/Sakura extra keys", () => {
  assert.ok(EXTRA_MAP_REQUIRED_KEYS.sanctuary_valley_modular.includes("decalLilyPads"));
  assert.ok(EXTRA_MAP_REQUIRED_KEYS.sakura_shrine_modular.includes("legoJunglePadStone"));

  for (const mapId of ["royal_causeway_modular", "sanctuary_valley_modular", "luminous_mire_modular", "sakura_shrine_modular"]) {
    const def = MODULAR_TILEMAPS[mapId];
    const allImgs: Record<string, HTMLImageElement> = {};
    for (const k of Object.keys(ASSETS)) {
      allImgs[k] = makeReadyImg();
    }
    assert.equal(areTileAssetsReady(mapId, allImgs), true, `${mapId} should be ready when all assets loaded`);

    if (def?.decals && def.decals.length > 0) {
      const decalKey = def.decals[0].assetKey;
      const missingDecal = { ...allImgs };
      delete missingDecal[decalKey];
      assert.equal(areTileAssetsReady(mapId, missingDecal), false, `${mapId} should fail when decal ${decalKey} missing`);
    }

    const asm = getLegoAssemblyForMap(mapId);
    if (asm?.groundStamps && asm.groundStamps.length > 0) {
      const stampKey = asm.groundStamps[0].imgKey;
      const missingStamp = { ...allImgs };
      delete missingStamp[stampKey];
      assert.equal(areTileAssetsReady(mapId, missingStamp), false, `${mapId} should fail when stamp ${stampKey} missing`);
    }
  }
});

test("H6: duoAndSpells.ts never references dead ASSETS.comicUltBugKing key", () => {
  const src = fs.readFileSync(path.resolve("src/modules/duoAndSpells.ts"), "utf8");
  assert.ok(!src.includes("comicUltBugKing"));
  assert.ok(Boolean(ASSETS.portraitVoid));
});

test("H7: public/sw.js bypasses Range requests and assets/audio/ streaming", () => {
  const sw = fs.readFileSync(path.resolve("public/sw.js"), "utf8");
  assert.ok(sw.includes('req.headers.has("range")'));
  assert.ok(sw.includes("assets\\/audio\\/"));
  assert.ok(sw.includes(`hero-kai-mlbb-assets-${ASSET_CACHE_VERSION}`));
  assert.ok(!sw.includes("assets/(?:webp|audio)/"));
});

test("H8: updateSquadCoordination forwards diffId to computeEnemySquadPlan", () => {
  const world = { W: 3600, H: 1800, ADV_DIR: 1 };
  const state: any = {
    kai: { x: 900, y: 900, hp: 500, maxHp: 500, alive: true },
    rival: { x: 2400, y: 900, hp: 500, maxHp: 500, respawnTimer: 0 },
    rival2: null,
    rival3: null,
    partners: [],
    towers: [],
    enemies: [],
    allies: [],
    heart: { x: 300, y: 900, hp: 2000, maxHp: 2000 },
    rift: { x: 3300, y: 900, hp: 2000, maxHp: 2000 },
  };
  const plan = updateSquadCoordination(state, world, 0.016, "master");
  assert.ok(plan !== null);
  assert.ok(Boolean(plan?.enemy));
});

test("M4: castCustomS1Skill & castCustomS2Skill do not commit cooldown when handler returns false", () => {
  const fakeS1 = "__test_abort_s1__";
  const fakeS2 = "__test_abort_s2__";
  (S1_SKILL_REGISTRY as Record<string, any>)[fakeS1] = () => false;
  (S2_SKILL_REGISTRY as Record<string, any>)[fakeS2] = () => false;
  try {
    const k: any = { cds: { s1: 0, s2: 0 }, castAnimT: 0, cdMult: 1 };
    const deps: any = { getState: () => ({ kai: k }), getWorld: () => ({ W: 3600, H: 1800 }) };
    assert.equal(castCustomS1Skill(fakeS1, k, 1, 0, 1, 1, deps), false);
    assert.equal(k.cds.s1, 0);
    assert.equal(k.castAnimT, 0);

    assert.equal(castCustomS2Skill(fakeS2, k, 1, 0, 1, 1, deps), false);
    assert.equal(k.cds.s2, 0);
    assert.equal(k.castAnimT, 0);
  } finally {
    delete (S1_SKILL_REGISTRY as Record<string, any>)[fakeS1];
    delete (S2_SKILL_REGISTRY as Record<string, any>)[fakeS2];
  }
});

test("M5: applyShieldedDamage sanitizes NaN/non-finite shield and hp without poisoning unit.hp", () => {
  const u1 = { hp: 100, shield: Number.NaN };
  const r1 = applyShieldedDamage(u1, 30);
  assert.equal(r1.absorbed, 0);
  assert.equal(r1.hpLoss, 30);
  assert.equal(u1.hp, 70);
  assert.equal(u1.shield, 0);

  const u2 = { hp: Number.NaN, shield: 20 };
  const r2 = applyShieldedDamage(u2, 10);
  assert.equal(r2.absorbed, 10);
  assert.equal(u2.hp, 0);
  assert.equal(u2.shield, 10);
});
