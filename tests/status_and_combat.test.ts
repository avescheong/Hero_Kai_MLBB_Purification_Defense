import test from "node:test";
import assert from "node:assert/strict";
import { createStatusSystem } from "../src/modules/statusSystem";
import { createCombatActions } from "../src/modules/combatActions";
import { createFakeDocument, withGlobalOverrides } from "./helpers/shims";

function makeStatusHarness() {
  const S: any = {
    time: 10,
    elemBursts: [],
    statusBursts: [],
    kai: { x: 100, y: 100, hp: 500, maxHp: 500, statuses: {} },
    allies: [],
    enemies: [],
  };
  const popups: string[] = [];
  const steamCalls: any[] = [];
  const damageCalls: Array<{ target: any; amount: number; src?: string }> = [];
  const sfxCalls: string[] = [];

  const sys = createStatusSystem({
    getState: () => S,
    getCtx: () => ({} as CanvasRenderingContext2D),
    getImgs: () => ({}),
    TERRAIN: { isWaterZone: (z: string) => z === "water" || z === "river" },
    AUDIO: { sfx: (name: string) => sfxCalls.push(name) },
    t: (k: string) => k,
    addPopup: (_x: number, _y: number, text: string) => popups.push(text),
    addShockwave: () => {},
    addComicCallout: () => {},
    triggerSteamReaction: (u) => steamCalls.push(u),
    getEnemyTargetsInRange: () => [],
    damageTarget: (tObj, amt, _fromKai, src) => damageCalls.push({ target: tObj, amount: amt, src }),
    applyDamageToKai: () => {},
    applyDamageToAllyPartner: () => {},
    drawSpriteCell: () => false,
  });

  return { S, sys, popups, steamCalls, damageCalls, sfxCalls };
}

test("statusSystem: burn in water triggers Steam Reaction with 4.5s per-unit ICD", () => {
  const { S, sys, steamCalls } = makeStatusHarness();
  const unit: any = { x: 200, y: 200, hp: 300, maxHp: 300, terrainZone: "water", statuses: {} };

  sys.applyStatus(unit, "burn", 3.0, 20, true);
  assert.equal(steamCalls.length, 1);
  assert.equal(unit.statuses.burn, undefined, "burn in water converts to steam instead of burning");

  // Within 4.5s ICD -> suppressed
  S.time = 12.0;
  sys.applyStatus(unit, "burn", 3.0, 20, true);
  assert.equal(steamCalls.length, 1, "steam reaction must respect 4.5s per-unit ICD");

  // After 4.5s ICD -> triggers again
  S.time = 14.6;
  sys.applyStatus(unit, "burn", 3.0, 20, true);
  assert.equal(steamCalls.length, 2);
});

test("statusSystem: 3-stack chill promotes to freeze and respects freezeImmuneTimer", () => {
  const { S, sys, sfxCalls } = makeStatusHarness();
  const unit: any = { x: 200, y: 200, hp: 400, maxHp: 400, terrainZone: "lane", statuses: {} };

  sys.applyStatus(unit, "chill", 3.5, 0, true, 1);
  assert.equal(unit.statuses.chill?.stacks, 1);
  assert.equal(unit.statuses.freeze, undefined);

  sys.applyStatus(unit, "chill", 3.5, 0, true, 1);
  assert.equal(unit.statuses.chill?.stacks, 2);

  // 3rd stack promotes to Deep Freeze
  sys.applyStatus(unit, "chill", 3.5, 0, true, 1);
  assert.equal(unit.statuses.chill, undefined);
  assert.ok(unit.statuses.freeze, "3x chill must promote to freeze");
  assert.ok(sfxCalls.includes("freeze"));
  assert.equal(S.elemBursts.length, 1);

  // Freeze immunity prevents immediate re-freeze
  unit.freezeImmuneTimer = 4.5;
  delete unit.statuses.freeze;
  sys.applyStatus(unit, "freeze", 1.15, 0, true, 1);
  assert.equal(unit.statuses.freeze, undefined, "freezeImmuneTimer must block freeze");
});

test("statusSystem: silence, shred, blind, chrono apply cleanly and cleanseStatuses clears debuffs", () => {
  const { sys } = makeStatusHarness();
  const unit: any = { x: 100, y: 100, hp: 500, maxHp: 500, terrainZone: "lane", statuses: {} };

  sys.applyStatus(unit, "silence", 1.5, 0, true);
  sys.applyStatus(unit, "shred", 3.5, 0, true);
  sys.applyStatus(unit, "blind", 2.5, 0, true);
  sys.applyStatus(unit, "chrono", 3.0, 0, true);
  sys.applyStatus(unit, "burn", 3.0, 15, true);

  assert.ok(unit.statuses.silence && unit.statuses.shred && unit.statuses.blind && unit.statuses.chrono && unit.statuses.burn);

  sys.cleanseStatuses(unit);
  assert.equal(Object.keys(unit.statuses).length, 0, "cleanseStatuses must clear all active debuffs");
});

test("statusSystem: bleed DoT deals extra damage when unit moves", () => {
  const { sys, damageCalls } = makeStatusHarness();
  const stationary: any = { id: 1, x: 100, y: 100, hp: 500, maxHp: 500, statuses: {} };
  const moving: any = { id: 2, x: 100, y: 100, hp: 500, maxHp: 500, statuses: {} };

  sys.applyStatus(stationary, "bleed", 4.0, 20, true, 1);
  sys.applyStatus(moving, "bleed", 4.0, 20, true, 1);

  // Move the second unit before tick
  moving.x = 140;
  sys.updateUnitStatuses(stationary, 0.55, "minion");
  sys.updateUnitStatuses(moving, 0.55, "minion");

  const dmgStationary = damageCalls.find((d) => d.target?.ref === stationary)?.amount ?? 0;
  const dmgMoving = damageCalls.find((d) => d.target?.ref === moving)?.amount ?? 0;
  assert.ok(dmgStationary > 0, "bleed must deal DoT damage");
  assert.ok(dmgMoving > dmgStationary, `moving bleed (${dmgMoving}) must exceed stationary bleed (${dmgStationary})`);
});

test("combatActions: shield absorption, freeze 1.35x shatter, and tower.requires lock work at runtime", async () => {
  const S: any = {
    time: 10,
    ended: false,
    paused: false,
    faction: "sanctuary",
    kai: {
      id: 1, heroId: "kai", x: 300, y: 300, hp: 500, maxHp: 500, atk: 100, shield: 0,
      level: 5, xp: 0, shards: 100, kills: 0, comboStep: 0, comboTimer: 0,
      skillRanks: { s1: 1, s2: 1, ult: 1 }, cds: { atk: 0, s1: 0, s2: 0, ult: 0, hex: 0, recall: 0, regen: 0 },
      statuses: {}, relics: [], inventory: [], facing: 1,
    },
    rival: { id: 2, x: 800, y: 300, hp: 600, maxHp: 600, shield: 0, respawnTimer: 0, statuses: {}, relics: [] },
    enemyHeroes: [],
    allies: [],
    enemies: [],
    towers: [
      { id: "t1", team: "enemy", hp: 500, maxHp: 500, x: 600, y: 300, alive: true, requires: null },
      { id: "t2", team: "enemy", hp: 500, maxHp: 500, x: 900, y: 300, alive: true, requires: "t1" },
    ],
    rift: { hp: 1000, maxHp: 1000, x: 1100, y: 300 },
    heart: { hp: 1000, maxHp: 1000, x: 100, y: 300 },
    neutralBoss: null,
    projectiles: [],
    slashArcs: [],
    shockwaves: [],
    particles: [],
    popups: [],
    elemBursts: [],
    statusBursts: [],
    camera: { x: 0, y: 0, zoom: 1, shake: 0 },
    telemetry: { damageDealt: 0, skillCasts: 0 },
  };
  const popups: string[] = [];

  await withGlobalOverrides(
    {
      document: createFakeDocument(),
      window: { KaiMLBB: { DATA: { PLAYABLE_HEROES: [] } } },
    },
    () => {
      const combat = createCombatActions({
        getState: () => S,
        getWorld: () => ({ W: 5200, H: 2800, ADV_DIR: 1, enemyFountain: { x: 5000, y: 1400 }, allyFountain: { x: 200, y: 1400 } }),
        getLang: () => "en",
        getCalmMode: () => false,
        getMouseWorld: () => ({ x: 400, y: 300 }),
        getArmedSkill: () => null,
        setArmedSkill: () => {},
        COMBAT: { damageScale: () => 1, isCrit: () => false },
        AUDIO: { sfx: () => {} },
        t: (k: string) => k,
        PLAYABLE_HEROES: [],
        ALL_RELICS: [],
        addPopup: (_x: number, _y: number, text: string) => popups.push(text),
        addShockwave: () => {},
        addSlashArc: () => {},
        addComicCallout: () => {},
        spawnParticles: () => {},
        spawnEnemyHitSparks: () => {},
        spawnKaiMeleeSlash: () => {},
        triggerHitstop: () => {},
        triggerScreenFlash: () => {},
        addResonance: () => {},
        grantXp: () => {},
        showAnnouncer: () => {},
        applyStatus: () => {},
        cleanseStatuses: () => {},
        getActiveRelicCount: () => 0,
        computeArmorMitigation: () => 1.0,
        computeKaiArmor: () => 0,
        getKaiEffectiveSpeed: () => 220,
        getKaiEffectiveAtk: () => 100,
        isKaiAtBaseShop: () => false,
        canRecallNow: () => true,
        getEnemyTargetsInRange: () => [],
        getNearestEnemyTarget: () => null,
        findLockedOrNearestTarget: () => null,
        updateTargetHud: () => {},
        updateSkillIcons: () => {},
        updateShopUI: () => {},
        syncLockBtnState: () => {},
        syncHeroUi: () => {},
        triggerRivalDeath: () => {},
        triggerKaiDeath: () => {},
        finishMatch: () => {},
      } as any);

      // 1. Shield absorbs damage before HP
      const shieldedUnit: any = { x: 400, y: 300, hp: 300, maxHp: 300, shield: 80, statuses: {} };
      combat.damageTarget({ type: "enemy", ref: shieldedUnit, dist: 50 }, 100, true, "basic");
      assert.equal(shieldedUnit.shield, 0, "shield should be depleted first");
      assert.equal(shieldedUnit.hp, 280, "only overflow (20) should reduce HP");

      // 2. Frozen target takes 1.35x shatter damage and clears freeze
      const frozenUnit: any = { x: 400, y: 300, hp: 500, maxHp: 500, shield: 0, statuses: { freeze: { type: "freeze", t: 1.0, maxT: 1.15, stacks: 1, fromKai: true } } };
      combat.damageTarget({ type: "enemy", ref: frozenUnit, dist: 50 }, 100, true, "basic");
      assert.equal(frozenUnit.hp, 365, "frozen unit must take 1.35x shatter damage (135)");
      assert.equal(frozenUnit.statuses.freeze, undefined, "shatter must consume freeze");

      // 3. Locked tower (requires living t1) blocks damage
      const lockedTower = S.towers[1];
      combat.damageTarget({ type: "tower", ref: lockedTower, dist: 50 }, 100, true, "basic");
      assert.equal(lockedTower.hp, 500, "tower with living prerequisite must be invulnerable");

      // 4. Rift is locked while enemy towers are alive
      combat.damageTarget({ type: "rift", ref: S.rift, dist: 50 }, 100, true, "basic");
      assert.equal(S.rift.hp, 1000, "enemy rift must be invulnerable while enemy towers stand");

      // 5. Silenced Kai cannot cast S1
      S.kai.statuses.silence = { type: "silence", t: 1.5, maxT: 1.5, stacks: 1, fromKai: false };
      combat.castSkill("s1", 500, 300);
      assert.equal(S.kai.cds.s1, 0, "silenced Kai must not consume S1 cooldown");
    }
  );
});
