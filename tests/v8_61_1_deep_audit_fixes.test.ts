/**
 * v8.61.1 9-Slice Deep Audit Surgical Fix & Phase 5 Direct Module Coverage Tests
 */
import test from "node:test";
import assert from "node:assert/strict";

import { pruneVfxPools } from "../src/modules/sim/simVfxPruner";
import { separateMinionWave } from "../src/modules/sim/simMinionSeparation";
import { tickNeutralCamps } from "../src/modules/sim/simNeutralCamps";
import { getEffectiveBakeScale, fillTiledRect, fillTiledPoly } from "../src/modules/tilemap/tilemapPrimitives";
import { drawBugKingSignatureVfx } from "../src/modules/render/renderBugKingVfx";
import { getProjGlowStamp, getSoftBloomStamp } from "../src/modules/render/renderStamps";
import { computeAllySquadPlan } from "../src/modules/squadCoordinator";
import { tickLoadoutSkills } from "../src/modules/loadoutSkills";
import { createProgressionSystem } from "../src/modules/progression";
import { createStatusSystem } from "../src/modules/statusSystem";
import { tickChoreography } from "../src/modules/choreography/heroTypesAndPose";
import { S1_LOADOUT_SKILLS, S2_LOADOUT_SKILLS } from "../src/modules/skills/skillCatalog";

test("v8.61.1 simVfxPruner preserves gameplay-critical telegraphs and caps dojoMeteors/dojoZigzagQueue/pickups", () => {
  const mk = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i }));
  const S: any = {
    telegraphs: mk(45),
    dojoMeteors: mk(40),
    dojoZigzagQueue: mk(15),
    pickups: mk(70),
    afterimages: mk(50),
  };
  pruneVfxPools(S);
  assert.equal(S.telegraphs.length, 45);
  assert.equal(S.dojoMeteors.length, 24);
  assert.equal(S.dojoZigzagQueue.length, 8);
  assert.equal(S.pickups.length, 48);
  assert.equal(S.afterimages.length, 40);
});

test("v8.61.1 simMinionSeparation separates exact-overlapping minions and clamps without TERRAIN", () => {
  const m1: any = { x: 100, y: 100, isColossus: false };
  const m2: any = { x: 100, y: 100, isColossus: false };
  const mEdge: any = { x: -50, y: 5000, isColossus: false };
  const buckets = new Map<number, any[]>();
  separateMinionWave([m1, m2, mEdge], buckets, true, null, 2000, 1200);
  const dist = Math.hypot(m2.x - m1.x, m2.y - m1.y);
  assert.ok(dist > 1, `Expected overlapping minions to separate, got dist=${dist}`);
  assert.equal(mEdge.x, 24);
  assert.equal(mEdge.y, 1176);
});

test("v8.61.1 simNeutralCamps guards NaN dt, resets timers on respawn, and keeps regenerating HP at home", () => {
  const camp: any = {
    x: 400, y: 400, homeX: 400, homeY: 400,
    hp: 100, maxHp: 500, atk: 20, spd: 120,
    animT: 0, atkCd: 1.0, slowTimer: 2.0, stunTimer: 1.5, flashTimer: 0.4,
    respawnTimer: 0.2, aggro: null, statuses: { burn: { t: 2 } },
  };
  const S: any = { kai: { x: 0, y: 0, hp: 100, respawnTimer: 0 }, neutrals: [camp], time: 1 };
  const deps: any = {
    TERRAIN: null, worldW: 2000, worldH: 1200, lang: "en",
    updateUnitStatuses: () => {}, applyDamageToKai: () => {},
    applyDamageToAllyPartner: () => {}, spawnParticles: () => {}, addPopup: () => {},
  };
  tickNeutralCamps(S, Number.NaN, deps);
  assert.equal(camp.respawnTimer, 0.2);

  tickNeutralCamps(S, 0.5, deps);
  assert.equal(camp.hp, 500);
  assert.equal(camp.slowTimer, 0);
  assert.equal(camp.stunTimer, 0);
  assert.equal(camp.flashTimer, 0);
  assert.equal(camp.atkCd, 0);

  // Drop HP while standing at home (dHome === 0) and verify continuous regen
  camp.hp = 200;
  tickNeutralCamps(S, 1.0, deps);
  assert.equal(camp.hp, 235);
});

test("v8.61.1 tilemapPrimitives guards zero/negative/NaN inputs safely", () => {
  assert.equal(getEffectiveBakeScale({ W: 0, H: Number.NaN, bakeScale: -1 }), 0.5);
  assert.equal(getEffectiveBakeScale({ W: 4096, H: 2048, bakeScale: 1.0 }), 0.5);
  let drew = 0;
  const fakeCtx: any = {
    save() {}, restore() {}, beginPath() {}, rect() {}, clip() {},
    moveTo() {}, lineTo() {}, closePath() {}, drawImage() { drew++; },
  };
  fillTiledRect(fakeCtx, {} as any, 0, 0, 100, 100, 0);
  fillTiledRect(fakeCtx, {} as any, 0, 0, 100, 100, Number.NaN);
  fillTiledPoly(fakeCtx, {} as any, [[0, 0], [10, 0], [10, 10]], 1, -5);
  assert.equal(drew, 0);
});

test("v8.61.1 renderBugKingVfx renders ground Ult mandala when skipTouchdownGate is true", () => {
  let drawOps = 0;
  const fakeCtx: any = {
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {},
    beginPath() {}, arc() {}, stroke() {}, fill() {}, ellipse() {},
    drawImage() { drawOps++; },
    createRadialGradient() { return { addColorStop() {} }; },
  };
  const imgs: any = { bugKingSignatureVfx: { complete: true, naturalWidth: 1024, naturalHeight: 1024 }, guardianHeavyFloorVfx: { complete: true, naturalWidth: 512, naturalHeight: 512 } };
  // Without skipTouchdownGate, ultAnimT=0.65 (still airborne) early-returns
  drawBugKingSignatureVfx(fakeCtx, imgs, "void", 500, 400, 1, 2, 0, 0, 0.65, 10, false);
  assert.equal(drawOps, 0);
  // With skipTouchdownGate=true (ground Ult for Playable/Parallel Bug Kings), it draws the mandala
  drawBugKingSignatureVfx(fakeCtx, imgs, "void", 500, 400, 1, 2, 0, 0, 0.65, 10, true);
  assert.ok(drawOps > 0, "Expected ground Bug King Ult VFX to draw when skipTouchdownGate=true");
});

test("v8.61.1 renderStamps returns null safely in Node (no document) without throwing", () => {
  assert.equal(getProjGlowStamp("#38bdf8"), null);
  assert.equal(getSoftBloomStamp("#fde047"), null);
});

test("v8.61.1 squadCoordinator reads live state.mouseCtrl.order chase target", () => {
  const targetRival = { id: "r2", x: 520, y: 400, hp: 900, maxHp: 1000, respawnTimer: 0 };
  const otherRival = { id: "r1", x: 500, y: 400, hp: 100, maxHp: 1000, respawnTimer: 0 };
  const state: any = {
    kai: { x: 400, y: 400, hp: 1000, maxHp: 1000, respawnTimer: 0 },
    allyPartners: [{ id: "p1", x: 420, y: 410, hp: 900, maxHp: 900, respawnTimer: 0 }],
    enemyHeroes: [otherRival, targetRival],
    mouseCtrl: { order: { type: "chase", target: { type: "rival", ref: targetRival } } },
    towers: [],
    allies: [],
    enemies: [],
  };
  const plan = computeAllySquadPlan(state, { W: 3840, H: 2160 });
  assert.equal(plan.focusTarget, targetRival);
});

test("v8.61.1 loadoutSkills aborts dojoZigzagQueue immediately if caster dies", () => {
  let damaged = 0;
  const S: any = {
    kai: { x: 100, y: 100, hp: 0, respawnTimer: 5 },
    dojoZigzagQueue: [{ targets: [{ type: "rival", ref: { x: 200, y: 200, hp: 500 } }], idx: 0, stepT: 0, dmg: 100, bleedDps: 10 }],
    dojoSpikes: [], dojoFissures: [], dojoMeteors: [], dojoSlashes: [], dojoKaiGhosts: [], dojoMistClouds: [],
    enemies: [], enemyHeroes: [], rival: null,
  };
  tickLoadoutSkills(S, 0.1, {
    getState: () => S,
    getWorld: () => ({ W: 3840, H: 2160 }),
    TERRAIN: null, AUDIO: { sfx() {} },
    getEnemyTargetsInRange: () => [],
    damageTarget: () => { damaged++; },
    applyStatus: () => {}, cleanseStatuses: () => false, startChoreography: () => {},
    spawnParticles: () => {}, addShockwave: () => {}, addPopup: () => {},
  });
  assert.equal(S.dojoZigzagQueue.length, 0);
  assert.equal(damaged, 0);
});

test("v8.61.1 progression rivalBuyCounterRelic never underflows HP with low AI HP multiplier", () => {
  const rv: any = {
    x: 100, y: 100, hp: 50, maxHp: 500, baseMaxHp: 500, shards: 500,
    relics: [], relicsOwned: 0,
  };
  const prog = createProgressionSystem({
    getState: () => ({ kai: { level: 5, shards: 0, relics: [], skillRanks: { s1: 1, s2: 1, ult: 1 } }, rival: rv, time: 60 }),
    getWorld: () => ({ W: 3840, H: 2160 }),
    getLang: () => "en",
    t: (k) => k,
    getDiff: () => ({ multHp: 1, multAtk: 1, xpMult: 1, shardMult: 1 }),
    getAiHpMult: () => 0.4,
    getMapAiAdv: () => ({ hpMult: 1, atkMult: 1, xpMult: 1, shardMult: 1 }),
    PARALLEL_KINGS: {},
    RIVAL_COUNTER_RELICS: [{
      id: "tank_mail", cost: 100, name: { en: "Tank Mail", zh: "坦甲" },
      apply(u: any) { u.maxHp += 300; u.hp += 300; },
    }],
    AUDIO: { sfx() {} },
    addPopup: () => {}, addShockwave: () => {}, spawnParticles: () => {},
    spawnButterfly: () => {}, showAnnouncer: () => {}, showAphorismToast: () => {},
  });
  prog.rivalBuyCounterRelic(rv);
  assert.ok(rv.hp > 50, `Expected rival HP to increase above preHp=50, got ${rv.hp}`);
  assert.ok(rv.hp <= rv.maxHp);
});

test("v8.61.1 statusSystem blocks chill->freeze re-lock while already frozen and ignores NaN dt", () => {
  const S: any = {
    kai: { x: 0, y: 0, hp: 500, atk: 80, respawnTimer: 0, statuses: {} },
    rival: { x: 100, y: 100, hp: 500, maxHp: 500, atk: 80, respawnTimer: 0, statuses: {}, terrainZone: "river" },
    statusBursts: [], vfxBursts: [], elemBursts: [],
  };
  const sys = createStatusSystem({
    getState: () => S,
    getCtx: () => ({} as any),
    getImgs: () => ({}),
    TERRAIN: { isWaterZone: () => true, isBlockedByWall: () => false },
    AUDIO: { sfx() {} },
    t: (k) => k,
    addPopup: () => {}, addShockwave: () => {}, addComicCallout: () => {},
    getEnemyTargetsInRange: () => [], damageTarget: () => {},
    applyDamageToKai: () => {}, applyDamageToAllyPartner: () => {},
    triggerSteamReaction: () => {}, drawSpriteCell: () => false,
  });
  sys.applyStatus(S.rival, "freeze", 2.0, 0, true, 1);
  const firstFreezeT = S.rival.statuses.freeze.t;
  S.rival.statuses.freeze.t = 0.5;
  // Applying chill in water while already frozen must NOT reset freeze duration
  sys.applyStatus(S.rival, "chill", 3.5, 0, true, 3);
  assert.equal(S.rival.statuses.freeze.t, 0.5);
  assert.ok(firstFreezeT >= 1.9);

  // NaN dt must not poison status timers
  sys.updateUnitStatuses(S.rival, Number.NaN, "rival");
  assert.equal(S.rival.statuses.freeze.t, 0.5);
});

test("v8.61.1 tickChoreography ignores NaN dt and skillCatalog exposes all 8 loadout skills", () => {
  const k: any = { level: 5, choreo: { kind: "s1", t: 0.1, dur: 0.4 } };
  tickChoreography(k, Number.NaN);
  assert.equal(k.choreo.t, 0.1);
  assert.equal(S1_LOADOUT_SKILLS.length, 4);
  assert.equal(S2_LOADOUT_SKILLS.length, 4);
});
