import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  S1_LOADOUT_SKILLS,
  S2_LOADOUT_SKILLS,
  getS1LoadoutMeta,
  getS2LoadoutMeta,
  getOverallHeroLevel,
  getMinionLevelHpMult,
  castCustomS1Skill,
  castCustomS2Skill,
  tickLoadoutSkills,
} from "../src/modules/loadoutSkills";

function makeMockEnv(playerFaction: "hero" | "void" = "hero") {
  const enemies = [
    { id: 1, x: 520, y: 400, hp: 600, maxHp: 600, statuses: {}, stunTimer: 0, slowTimer: 0, freezeImmuneTimer: 0 },
    { id: 2, x: 600, y: 400, hp: 600, maxHp: 600, statuses: {}, stunTimer: 0, slowTimer: 0, freezeImmuneTimer: 0 },
    { id: 3, x: 680, y: 400, hp: 600, maxHp: 600, statuses: {}, stunTimer: 0, slowTimer: 0, freezeImmuneTimer: 0 },
  ];
  const S: any = {
    time: 10.0,
    playerFaction,
    kai: {
      x: 420,
      y: 400,
      hp: 600,
      maxHp: 1000,
      mp: 300,
      maxMp: 400,
      atk: 100,
      level: 6,
      shield: 0,
      cdMult: 1,
      respawnTimer: 0,
      stunTimer: 0,
      slowTimer: 0,
      hasteTimer: 0,
      statuses: {},
      cds: { s1: 0, s2: 0, ult: 0, spell: 0 },
    },
    allyPartners: [{ x: 450, y: 410, hp: 500, maxHp: 900, shield: 0, level: 5, respawnTimer: 0, statuses: {} }],
    allies: [{ x: 460, y: 400, hp: 300, maxHp: 450 }],
    enemyHeroes: [{ x: 650, y: 400, hp: 1200, maxHp: 1200, level: 7, respawnTimer: 0, statuses: {} }],
    rival: { x: 650, y: 400, hp: 1200, maxHp: 1200, level: 7, respawnTimer: 0, statuses: {} },
    enemies,
  };
  const WORLD: any = {
    W: 2400,
    H: 1400,
    ADV_DIR: 1,
    HEART: { x: 160, y: 700 },
    SHOP_ZONE: { x: 220, y: 610 },
  };
  const damaged: Array<{ ref: any; dmg: number }> = [];
  const appliedStatuses: Array<{ unit: any; type: string; dur: number }> = [];
  const deps = {
    getState: () => S,
    getWorld: () => WORLD,
    TERRAIN: { isInWater: () => false, resolveObstacles: () => {} },
    AUDIO: { sfx: () => {} },
    damageTarget: (tObj: any, dmg: number) => {
      tObj.ref.hp = Math.max(0, tObj.ref.hp - dmg);
      damaged.push({ ref: tObj.ref, dmg });
    },
    applyStatus: (unit: any, type: string, dur: number) => {
      unit.statuses = unit.statuses || {};
      unit.statuses[type] = { t: dur };
      appliedStatuses.push({ unit, type, dur });
    },
    cleanseStatuses: (unit: any) => { unit.statuses = {}; },
    getEnemyTargetsInRange: (x: number, y: number, r: number) =>
      enemies
        .filter((e) => Math.hypot(e.x - x, e.y - y) <= r)
        .map((e) => ({ type: "enemy", ref: e, dist: Math.hypot(e.x - x, e.y - y) })),
    addShockwave: () => {},
    spawnParticles: () => {},
    addPopup: () => {},
    startChoreography: () => {},
  };
  return { S, WORLD, enemies, damaged, appliedStatuses, deps };
}

test("v8.56.0: " + "defines 4 S1 options and 4 S2 options, all with positive Mana costs", () => {
    assert.deepEqual(S1_LOADOUT_SKILLS.map((s) => s.id), [
      "default",
      "chain_lightning",
      "impale_spikes",
      "shadow_zigzag",
    ]);
    assert.deepEqual(S2_LOADOUT_SKILLS.map((s) => s.id), [
      "default",
      "bladestorm",
      "crystal_fissure",
      "tranquility_meteor",
    ]);
    for (const sk of [...S1_LOADOUT_SKILLS, ...S2_LOADOUT_SKILLS]) {
      assert.ok(sk.mpCost >= 40, `Expected mpCost >= 40 for ${sk.id}`);
      assert.ok(sk.cd > 0, `Expected cd > 0 for ${sk.id}`);
    }
    assert.equal(getS1LoadoutMeta("chain_lightning").mpCost, 45);
    assert.equal(getS2LoadoutMeta("crystal_fissure").mpCost, 55);
  });

test("v8.56.0: " + "casts Chain Lightning, Impale Spikes, and Shadow Zigzag cleanly as S1 loadouts", () => {
    const e1 = makeMockEnv();
    assert.equal(castCustomS1Skill("chain_lightning", e1.S.kai, 1, 0, 1, 1, e1.deps), true);
    assert.ok(e1.S.chainLightningArcs.length >= 3);
    assert.ok(e1.damaged.length >= 3);

    const e2 = makeMockEnv();
    assert.equal(castCustomS1Skill("impale_spikes", e2.S.kai, 1, 0, 1, 1, e2.deps), true);
    assert.equal(e2.S.dojoSpikes.length, 7);
    assert.ok(e2.enemies[0].stunTimer >= 1.5);
    assert.ok(e2.appliedStatuses.some((s) => s.type === "shred"));

    const e3 = makeMockEnv();
    assert.equal(castCustomS1Skill("shadow_zigzag", e3.S.kai, 1, 0, 1, 1, e3.deps), true);
    assert.ok(e3.S.kai.invulnTimer > 0.5);
    assert.equal(e3.S.dojoZigzagQueue.length, 1);
    for (let i = 0; i < 4; i++) tickLoadoutSkills(e3.S, 0.08, e3.deps);
    assert.ok(e3.S.dojoSlashes.length >= 1);
    assert.ok(e3.appliedStatuses.some((s) => s.type === "bleed"));
  });

test("v8.56.0: " + "casts Bladestorm, Crystal Fissure (Frozen + Mist), and Faction-Adaptive Tranquility/Meteor as S2 loadouts", () => {
    const e1 = makeMockEnv();
    assert.equal(castCustomS2Skill("bladestorm", e1.S.kai, 1, 0, 1, 1, e1.deps), true);
    assert.ok(e1.S.kai.ccImmuneTimer >= 1.75);
    assert.ok(e1.S.dojoBladestorm);
    tickLoadoutSkills(e1.S, 0.05, e1.deps);
    assert.ok(e1.damaged.length >= 1);

    const e2 = makeMockEnv();
    assert.equal(castCustomS2Skill("crystal_fissure", e2.S.kai, 1, 0, 1, 1, e2.deps), true);
    assert.equal(e2.S.dojoFissures.length, 6);
    assert.ok(e2.S.dojoMistClouds.length >= 18);
    assert.ok(e2.appliedStatuses.some((s) => s.type === "freeze"));

    const e3 = makeMockEnv("hero");
    const hpBefore = e3.S.kai.hp;
    assert.equal(castCustomS2Skill("tranquility_meteor", e3.S.kai, 1, 0, 1, 1, e3.deps), true);
    assert.ok(e3.S.kai.hp > hpBefore);
    assert.ok(e3.S.kai.shield >= 265);
    assert.equal(e3.S.dojoMeteors[0].kind, "lotus");

    const e4 = makeMockEnv("void");
    assert.equal(castCustomS2Skill("tranquility_meteor", e4.S.kai, 1, 0, 1, 1, e4.deps), true);
    assert.equal(e4.S.dojoMeteors.length, 3);
    assert.equal(e4.S.dojoMeteors[0].kind, "meteor");
  });

test("v8.56.0: " + "channels Portal Recall to Base Fountain with HP/MP restore and interrupts on stun", () => {
    const e1 = makeMockEnv("hero");
    e1.S.kai.x = 1200;
    e1.S.kai.y = 700;
    e1.S.kai.hp = 400;
    e1.S.kai.mp = 100;
    e1.S.kai.portalRecallTimer = 2.2;
    for (let i = 0; i < 24; i++) tickLoadoutSkills(e1.S, 0.1, e1.deps);
    assert.equal(e1.S.kai.portalRecallTimer, 0);
    assert.equal(e1.S.kai.x, 200);
    assert.equal(e1.S.kai.hp, 700);
    assert.equal(e1.S.kai.mp, 200);

    const e2 = makeMockEnv("hero");
    e2.S.kai.x = 1200;
    e2.S.kai.portalRecallTimer = 2.0;
    e2.S.kai.stunTimer = 0.8;
    tickLoadoutSkills(e2.S, 0.1, e2.deps);
    assert.equal(e2.S.kai.portalRecallTimer, 0);
    assert.equal(e2.S.kai.x, 1200);
  });

test("v8.56.0: " + "verifies every Kindness Spell in data.ts (including portal_recall) has a positive mpCost", () => {
    const dataSrc = fs.readFileSync(path.resolve("src/data/itemsAndSkills.ts"), "utf-8");
    const blockMatch = dataSrc.match(/BATTLE_SPELLS\s*=\s*\[([\s\S]*?)\n\];/);
    assert.ok(blockMatch, "BATTLE_SPELLS block not found");
    const block = blockMatch![1];
    for (const id of ["flicker", "aegis", "revitalize", "push", "portal_recall"]) {
      const re = new RegExp(`id:\\s*"${id}"[^\\n]*mpCost:\\s*(\\d+)`);
      const m = block.match(re);
      assert.ok(m, `Expected mpCost on Kindness Spell ${id}`);
      assert.ok(Number(m![1]) >= 35, `Expected mpCost >= 35 on ${id}`);
    }
  });

test("v8.56.0: " + "scales minion HP smoothly with overall average hero level", () => {
    const { S } = makeMockEnv();
    assert.ok(Math.abs(getOverallHeroLevel(S) - 6.0) < 1e-4);
    assert.equal(getMinionLevelHpMult(1), 1);
    assert.ok(getMinionLevelHpMult(6) > 1.6);
    assert.ok(getMinionLevelHpMult(12) > 2.5 && getMinionLevelHpMult(12) <= 2.8);
    assert.ok(getMinionLevelHpMult(12) > getMinionLevelHpMult(6));
  });
