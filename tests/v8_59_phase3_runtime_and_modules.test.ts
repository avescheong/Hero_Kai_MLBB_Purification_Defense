import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  distSq,
  withinRange,
  isUnitAlive,
  clampHp,
  applyShieldedDamage,
  pushCapped,
  clearPooledArray,
} from "../src/modules/combatPrimitives";
import {
  isVoidFactionHero,
  buildWorldForFaction,
  createParallelRival,
  createSanctuaryParallelRival,
  buildEnemyParallelList,
} from "../src/modules/worldFactory";
import { createWaveSpawner } from "../src/modules/waveSpawner";
import { createDuoAndSpells } from "../src/modules/duoAndSpells";
import { MAPS } from "../src/data/mapsAndModes";
import { PARALLEL_KINGS } from "../src/data/heroes";

const read = (rel: string) => fs.readFileSync(path.resolve(rel), "utf8");

test("v8.59.0 Phase 3: combatPrimitives pure helpers behave accurately", () => {
  assert.equal(distSq(0, 0, 3, 4), 25);
  assert.equal(withinRange(10, 10, 13, 14, 5), true);
  assert.equal(withinRange(10, 10, 13, 14, 4.9), false);
  assert.equal(withinRange(0, 0, 0, 0, -1), false);

  assert.equal(isUnitAlive({ hp: 100, respawnTimer: 0 }), true);
  assert.equal(isUnitAlive({ hp: 0, respawnTimer: 0 }), false);
  assert.equal(isUnitAlive({ hp: 100, respawnTimer: 2 }), false);
  assert.equal(isUnitAlive(null), false);

  assert.equal(clampHp(150, 100), 100);
  assert.equal(clampHp(-10, 100), 0);
  assert.equal(clampHp(42, 100), 42);

  const u = { hp: 200, shield: 60 };
  const res = applyShieldedDamage(u, 100);
  assert.deepEqual(res, { absorbed: 60, hpLoss: 40, remainingHp: 160 });
  assert.equal(u.shield, 0);
  assert.equal(u.hp, 160);

  const arr: number[] = [];
  assert.equal(pushCapped(arr, 1, 2), true);
  assert.equal(pushCapped(arr, 2, 2), true);
  assert.equal(pushCapped(arr, 3, 2), false);
  assert.deepEqual(arr, [1, 2]);
  clearPooledArray(arr);
  assert.equal(arr.length, 0);
});

test("v8.59.0 Phase 3: worldFactory builds Hero & Void worlds and parallel rival rosters", () => {
  assert.equal(isVoidFactionHero("kai"), false);
  assert.equal(isVoidFactionHero("bug_king"), true);
  assert.equal(isVoidFactionHero("frost_king"), true);
  assert.equal(isVoidFactionHero("storm_king"), true);

  const heroWorld = buildWorldForFaction(MAPS as any, "royal_causeway_modular", "kai");
  const voidWorld = buildWorldForFaction(MAPS as any, "royal_causeway_modular", "bug_king");
  assert.equal(heroWorld.PLAYER_FACTION, "hero");
  assert.equal(heroWorld.ADV_DIR, 1);
  assert.equal(voidWorld.PLAYER_FACTION, "void");
  assert.equal(voidWorld.ADV_DIR, -1);
  assert.equal(voidWorld.HEART.x, heroWorld.RIFT.x);
  assert.equal(voidWorld.RIFT.x, heroWorld.HEART.x);

  const ctx = {
    getWorld: () => heroWorld,
    getParallelKings: () => PARALLEL_KINGS as any,
    getMapAiAdv: () => ({ hpMult: 1, atkMult: 1, spdMult: 1 }),
    getAiHpMult: () => 1,
  };
  const diff = { multHp: 1, multAtk: 1 };
  const frost = createParallelRival(ctx, "frost", diff, 2, 99998, 1.0, 1);
  assert.equal(frost.variantKey, "frost");
  assert.equal(frost.isParallel, true);
  assert.ok(frost.maxHp > 1000);

  const sanct = createSanctuaryParallelRival(ctx, "ironwood", diff, 1, 99998, 1.0, -1);
  assert.equal(sanct.isSanctuaryHero, true);
  assert.equal(sanct.heroKey, "ironwood");

  const omegaHero = buildEnemyParallelList(ctx, diff, "4v7_omega", false);
  const omegaVoid = buildEnemyParallelList(ctx, diff, "4v7_omega", true);
  assert.equal(omegaHero.length, 6);
  assert.equal(omegaVoid.length, 6);
  assert.equal(omegaVoid.every((r: any) => r.isSanctuaryHero), true);
});

test("v8.59.0 Phase 3: waveSpawner spawns minion waves and Colossus cleanly", () => {
  const announcements: string[] = [];
  const popups: string[] = [];
  const sfx: string[] = [];
  const world = buildWorldForFaction(MAPS as any, "royal_causeway_modular", "kai");
  const S: any = {
    waveCount: 0,
    nextId: 1,
    allies: [],
    enemies: [],
    towers: [{ team: "ally", hp: 1000 }, { team: "enemy", hp: 1000 }],
    kai: { level: 3, relics: [] },
    rival: { level: 3, relics: [] },
    allyPartners: [],
    enemyHeroes: [],
  };
  const spawner = createWaveSpawner({
    getState: () => S,
    getWorld: () => world,
    getLang: () => "en",
    getAiHpMult: () => 1,
    t: (k) => k,
    showAnnouncer: (m) => announcements.push(m),
    addPopup: (_x, _y, txt) => popups.push(txt),
    playAudioSfx: (k) => sfx.push(k),
  });

  const spawned = spawner.spawnMinionWave(false);
  assert.ok(spawned >= 3, "Should spawn at least 3 allied minions on wave 1");
  assert.equal(S.waveCount, 1);
  assert.ok(S.enemies.length >= 3, "Should spawn at least 3 enemy minions on wave 1");

  spawner.spawnColossus();
  assert.equal(S.enemies.filter((e: any) => e.isColossus).length, 1);
  assert.ok(sfx.includes("warn"));
  // Idempotent when Colossus already exists
  spawner.spawnColossus();
  assert.equal(S.enemies.filter((e: any) => e.isColossus).length, 1);
});

test("v8.59.0 Phase 3: duoAndSpells executes Chain Lightning, Sunpetal Duo (fromKai), and Partner Upgrades", () => {
  const damaged: Array<{ type: string; dmg: number }> = [];
  const popups: string[] = [];
  const S: any = {
    running: true,
    paused: false,
    ended: false,
    time: 30,
    preBattleTimer: 0,
    playerFaction: "hero",
    duoSynergy: 100,
    duoCd: 0,
    partnerUpgradeTier: 0,
    kai: { heroKey: "kai", x: 400, y: 400, hp: 1000, maxHp: 1000, mp: 200, atk: 80, level: 5, facing: 1, shards: 300, respawnTimer: 0, statuses: {} },
    rival: { x: 520, y: 400, hp: 900, maxHp: 900, respawnTimer: 0 },
    enemyHeroes: [],
    enemies: [{ x: 560, y: 410, hp: 300, maxHp: 300 }],
    neutrals: [],
    allyPartners: [{ archetypeKey: "sunpetal", x: 450, y: 400, hp: 800, maxHp: 800, atk: 50, speed: 210, shield: 0, respawnTimer: 0 }],
    projectiles: [],
    voidBursts: [],
  };
  S.enemyHeroes = [S.rival];

  const mod = createDuoAndSpells({
    getState: () => S,
    getLang: () => "en",
    getAssets: () => ({}),
    getParallelKings: () => PARALLEL_KINGS as any,
    getTerrain: () => ({ isWaterZone: () => false }),
    getAudio: () => ({ sfx: () => {}, ult: () => {} }),
    damageTarget: (t, dmg) => damaged.push({ type: t.type, dmg }),
    applyStatus: () => {},
    addPopup: (_x, _y, txt) => popups.push(txt),
    addComicCallout: () => {},
    addShockwave: () => {},
    spawnParticles: () => {},
    showAnnouncer: () => {},
    updateShopUI: () => {},
    syncHud: () => {},
  });

  mod.castChainLightningSpell();
  assert.ok(damaged.length >= 1, "Chain Lightning should hit in-range targets");
  assert.equal(S.kai.mp, 155, "Chain Lightning should consume 45 MP");
  assert.equal(S.chainLightningCd, 10.0);

  const duoOk = mod.triggerPartnerDuoCombo(false);
  assert.equal(duoOk, true);
  assert.equal(S.projectiles.length, 9, "Sunpetal Duo should fire 9 projectiles");
  assert.equal(S.projectiles.every((p: any) => p.fromKai === true), true, "Sunpetal Duo projectiles must tag fromKai: true");

  const upOk = mod.upgradeAllyPartners();
  assert.equal(upOk, true);
  assert.equal(S.partnerUpgradeTier, 1);
  assert.equal(S.kai.shards, 160);
  assert.equal(S.allyPartners[0].maxHp, 1020);
});

test("v8.59.0 Phase 3: Hot-loop FPS/GC optimizations verified in overlayRenderer.ts, simTick.ts & engine.ts", () => {
  const ovSrc = read("src/modules/overlayRenderer.ts");
  assert.ok(ovSrc.includes("const _pooledDrawList"), "overlayRenderer must use pooled drawList");
  assert.ok(ovSrc.includes("clearPooledArray(drawList)"), "overlayRenderer must clear pooled drawList");
  assert.ok(!ovSrc.includes("drawList.forEach("), "overlayRenderer must use zero-closure for-loop instead of drawList.forEach");

  const simSrc = read("src/modules/simTick.ts");
  const getStateBangCount = (simSrc.match(/deps\.getState\(\)!/g) || []).length;
  assert.equal(getStateBangCount, 0, `simTick.ts update() must cache S instead of calling deps.getState()! (found ${getStateBangCount})`);

  const engLines = read("src/legacy/engine.ts").split("\n").length;
  assert.ok(engLines < 2900, `engine.ts should be slimmed under 2,900 lines after Phase 3 extraction (got ${engLines})`);
});
