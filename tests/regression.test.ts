import fs from "node:fs";
import path from "node:path";
import { computeComebackXpMult, computeKillBounty, computeRespawnSeconds, computeTowerDeficitAura } from "../src/modules/combatBalance";
import { computeAllySquadPlan, computeEnemySquadPlan, updateSquadCoordination } from "../src/modules/squadCoordinator";
import {
  normalizeControlMode,
  cycleControlMode,
  isWc3MouseEnabled,
  isTouchJoystickEnabled,
  shouldArmSkillOnMouseClick,
  getControlModeShortLabel,
  getControlModeBadgeLabel,
} from "../src/modules/controlMode";
import { evaluateChoreographyPose, startChoreography } from "../src/modules/heroChoreography";
import { evaluateZJumpArc } from "../src/modules/leapPhysics";
import {
  ensureMouseControlState,
  evaluateMouseOrder,
  getHeroBasicEngageRange,
  getLockedStructureAtWorldPoint,
  isPointInAtelierClickZone,
  resetMouseControlState,
  pickEnemyAtWorldPoint,
  resolveCanvasCursor,
  screenLocalToWorld,
  WC3_CURSORS,
} from "../src/modules/mouseControls";
import test, { afterEach } from "node:test";
import assert from "node:assert/strict";

import { loadKeybinds, DEFAULT_KEYBINDS, KEYBIND_STORAGE_KEY, type KeybindAction } from "../src/modules/keybinds";
const ALL_ACTIONS = Object.keys(DEFAULT_KEYBINDS) as KeybindAction[];
import { createCombatActions } from "../src/modules/combatActions";
import { createRivalAi } from "../src/modules/rivalAi";
import { createNeutralBossState, getBiomeGuardianProfile, updateNeutralBoss } from "../src/modules/neutralBoss";
import { drawBakedTilemap2D, getOrBakeTilemapCanvas, evictTilemapCache } from "../src/modules/tilemapEngine";
import { createStatusSystem } from "../src/modules/statusSystem";
import { isPointInPropBush, resolvePropAndTowerColliders, steerAroundProps, pushMapPropsToDrawList } from "../src/modules/mapProps";
import { refreshAlliedVisionCircles, isPointInAllyVision, resetFogCache } from "../src/modules/fogAndWards";
import { SpatialHashGrid as SpatialGrid } from "../src/engine/spatialGrid";
import { DeferredCombatQueue as EventQueue } from "../src/engine/eventQueue";
import {
  getLazyLoaderStats,
  getMapScopedKeys,
  isMapExclusiveAssetKey,
  loadMapExclusiveAssets,
} from "../src/modules/mapLoader";
import {
  PRE_BATTLE_DURATION,
  isPreBattleActive,
  canUnitMoveOrAct,
  getPreBattleSecondsLeft,
  tickPreBattleCountdown,
  getRecommendedOpenerRelicId,
  shouldShowRecommendedOpener,
} from "../src/modules/preBattle";

// Minimal DOM/Storage shims for headless Node unit testing
function installLocalStorageShim(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  (globalThis as any).localStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => { store.clear(); },
  };
  return store;
}

function installWindowShim() {
  if (!(globalThis as any).window) (globalThis as any).window = globalThis;
  (globalThis as any).window.KaiMLBB = {
    ANTI_HANG: {
      eventQueue: {
        canEnterDamage: () => true,
        enterDamage: () => {},
        leaveDamage: () => {},
      },
    },
  };
}

const _origGlobals = new Map<string, PropertyDescriptor | undefined>();
for (const k of ["localStorage", "window", "document"]) {
  _origGlobals.set(k, Object.getOwnPropertyDescriptor(globalThis, k));
}
afterEach(() => {
  for (const [k, desc] of _origGlobals.entries()) {
    if (desc === undefined) delete (globalThis as any)[k];
    else Object.defineProperty(globalThis, k, desc);
  }
});

// ============================================================================
// 1. keybinds.ts — Partial localStorage collision repair (HIGH #6)
// ============================================================================
test("keybinds: repairs partial localStorage collision when earlier slot steals later default", () => {
  installLocalStorageShim({
    [KEYBIND_STORAGE_KEY]: JSON.stringify({ moveUp: "KeyS" }),
  });
  const kb = loadKeybinds();
  assert.equal(kb.moveUp, "KeyS");
  assert.notEqual(kb.moveDown, "KeyS", "moveDown must not collide with moveUp");
  const values = ALL_ACTIONS.map((a) => kb[a]);
  assert.equal(new Set(values).size, ALL_ACTIONS.length, "All 24 keybinds must be unique");
});

test("keybinds: repairs multi-slot collisions and ignores blocked/invalid codes", () => {
  installLocalStorageShim({
    [KEYBIND_STORAGE_KEY]: JSON.stringify({
      moveUp: "KeyS",
      moveLeft: "KeyD",
      s1: "Escape", // blocked
      s2: 12345,    // invalid type
    }),
  });
  const kb = loadKeybinds();
  assert.equal(kb.s1, DEFAULT_KEYBINDS.s1);
  assert.equal(kb.s2, DEFAULT_KEYBINDS.s2);
  const values = ALL_ACTIONS.map((a) => kb[a]);
  assert.equal(new Set(values).size, ALL_ACTIONS.length, "All 24 keybinds must remain unique");
});

// ============================================================================
// 2. combatActions.ts — damageTarget NaN/<=0 boss guard & applyDamageToKai (HIGH #2 + MED)
// ============================================================================
test("combatActions: damageTarget blocks NaN and <=0 damage on neutral_boss and boss_lackey", () => {
  installWindowShim();
  const boss = createNeutralBossState({ x: 1600, y: 1100 }, 1.0);
  const lackey = boss.lackies[0];
  const initBossHp = boss.hp;
  const initLackeyHp = lackey.hp;

  const state: any = {
    kai: { x: 1600, y: 1100, hp: 1000, maxHp: 1000, mp: 200, maxMp: 200, shards: 0, respawnTimer: 0, shield: 0, statuses: {}, cds: {}, atk: 80, atkCd: 0, atkCdMult: 1, passiveStacks: 0, facing: 1 },
    rival: { x: 2000, y: 700, hp: 1000, maxHp: 1000, respawnTimer: 0, stealthRevealT: 0, statuses: {} },
    enemyHeroes: [],
    towers: [{ team: "ally", hp: 1000, x: 1600, y: 1100, range: 500, heroAggroTarget: null, heroAggroTimer: 0 }],
    enemies: [],
    allies: [],
    neutrals: [],
    neutralBoss: boss,
    camera: { shake: 0 },
    elemBursts: [],
    vfxBursts: [],
    slashes: [],
    projectiles: [],
  };

  const actions = createCombatActions({
    getState: () => state,
    getWorld: () => ({ W: 3200, H: 1400, RIFT: { x: 3000, y: 700 } }),
    getLang: () => "en",
    getCalmMode: () => false,
    getSelectedStatusSkillId: () => "frost",
    getSelectedSpellId: () => "flash",
    AUDIO: { sfx: () => {} },
    TERRAIN: null,
    MANA_COST: {},
    STATUS_SKILLS: {},
    BATTLE_SPELLS: {},
    t: (k: string) => k,
    addPopup: () => {},
    addComicCallout: () => {},
    addShockwave: () => {},
    spawnParticles: () => {},
    showAnnouncer: () => {},
    showUltComicBanner: () => {},
    addResonance: () => {},
    gainKaiXp: () => {},
    awardNearbyRivalsXp: () => {},
    isKaiNear: () => true,
    updateShopUI: () => {},
    applyStatus: () => {},
    getEnemyTargetsInRange: () => [],
    findKaiTarget: () => null,
    registerClashHit: () => {},
    finishMatch: () => {},
  } as any);

  // NaN / 0 / negative must NOT damage or poison boss or lackey
  actions.damageTarget({ type: "neutral_boss" as any, ref: boss, dist: 0 }, Number.NaN, true, "skill");
  actions.damageTarget({ type: "neutral_boss" as any, ref: boss, dist: 0 }, 0, true, "skill");
  actions.damageTarget({ type: "neutral_boss" as any, ref: boss, dist: 0 }, -150, true, "skill");
  assert.equal(boss.hp, initBossHp, "neutral_boss HP must be untouched by NaN/0/negative damage");

  actions.damageTarget({ type: "boss_lackey" as any, ref: lackey, dist: 0 }, Number.NaN, true, "skill");
  actions.damageTarget({ type: "boss_lackey" as any, ref: lackey, dist: 0 }, 0, true, "skill");
  actions.damageTarget({ type: "boss_lackey" as any, ref: lackey, dist: 0 }, -20, true, "skill");
  assert.equal(lackey.hp, initLackeyHp, "boss_lackey HP must be untouched by NaN/0/negative damage");

  // Positive damage works cleanly
  actions.damageTarget({ type: "boss_lackey" as any, ref: lackey, dist: 0 }, 100, true, "skill");
  assert.equal(lackey.hp, initLackeyHp - 100);

  // applyDamageToKai ignores NaN/0 and does NOT trigger stealthRevealT or tower aggro
  actions.applyDamageToKai(Number.NaN, true, state.rival);
  actions.applyDamageToKai(0, true, state.rival);
  assert.equal(state.kai.hp, 1000);
  assert.equal(state.rival.stealthRevealT, 0);
  assert.equal(state.towers[0].heroAggroTarget, null);
});

// ============================================================================
// 3. neutralBoss.ts — Contested altar expireTimer + recall interrupt + aiHpMult (HIGH #3, #4 + MED)
// ============================================================================
test("neutralBoss: contested altar expires after 75s and respawn preserves aiHpMult", () => {
  const nb = createNeutralBossState({ x: 1600, y: 1100 }, 1.5);
  nb.hp = 0;
  nb.respawnTimer = 10;
  nb.altar.active = true;
  nb.altar.progress = 0.5;
  nb.altar.contested = true;
  (nb.altar as any).expireTimer = 2.0;

  const state: any = {
    neutralBoss: nb,
    kai: { x: 1600, y: 1100, hp: 1000, maxHp: 1000, respawnTimer: 0, r: 24 },
    allyPartners: [],
    enemyHeroes: [{ x: 1600, y: 1100, hp: 1000, maxHp: 1000, respawnTimer: 0, r: 24 }],
  };
  const deps: any = {
    lang: "en",
    AUDIO: { sfx: () => {} },
    addShockwave: () => {},
    spawnParticles: () => {},
    addPopup: () => {},
    showAnnouncer: () => {},
    applyDamageToKai: () => {},
  };

  // Both heroes standing in altar -> contested stays true, expireTimer must still tick down & expire
  updateNeutralBoss(1.5, state, deps);
  assert.equal(nb.altar.active, true);
  updateNeutralBoss(1.0, state, deps);
  assert.equal(nb.altar.active, false, "Contested altar must expire after timeout");
  assert.equal(nb.altar.progress, 0);
  assert.equal(nb.altar.contested, false);

  // Now respawn countdown completes -> lackies must inherit 1.5x aiHpMult
  updateNeutralBoss(11.0, state, deps);
  assert.ok(nb.hp > 0, "Boss should respawn once altar expires");
  const expectedLackeyHp = Math.round(680 * (1 + nb.cycle * 0.12) * 1.5);
  assert.equal(nb.lackies[0].maxHp, expectedLackeyHp, "Respawned lackies must preserve aiHpMult");
});

test("neutralBoss: boss hit interrupts retreating companion recallTimer", () => {
  const nb = createNeutralBossState({ x: 1600, y: 1100 }, 1.0);
  nb.atkCd = 0;
  const partner: any = { x: 1620, y: 1100, hp: 800, maxHp: 800, respawnTimer: 0, r: 22, recallTimer: 2.5, hitAnimT: 0, flashTimer: 0 };
  nb.aggroTarget = partner;
  const state: any = {
    neutralBoss: nb,
    kai: { x: 200, y: 200, hp: 1000, maxHp: 1000, respawnTimer: 0, r: 24 },
    allyPartners: [partner],
    enemyHeroes: [],
  };
  const deps: any = {
    lang: "en",
    AUDIO: { sfx: () => {} },
    addShockwave: () => {},
    spawnParticles: () => {},
    addPopup: () => {},
    showAnnouncer: () => {},
    applyDamageToKai: () => {},
  };

  updateNeutralBoss(0.1, state, deps);
  assert.ok((nb.slamWindupT ?? 0) > 0, "First tick should enter double-fist slam windup");
  updateNeutralBoss(0.4, state, deps);
  assert.ok(partner.hp < 800, "Boss should damage adjacent partner on slam impact");
  assert.equal(partner.recallTimer, 0, "Boss hit must interrupt partner recallTimer");
  assert.ok(partner.hitAnimT > 0, "Boss hit must set hitAnimT");
});

// ============================================================================
// 4. tilemapEngine.ts — drawBakedTilemap2D source-rect clamping (HIGH #10)
// ============================================================================
test("tilemapEngine: drawBakedTilemap2D clamps out-of-bounds viewport to baked canvas", () => {
  // Minimal HTMLCanvasElement shim so getOrBakeTilemapCanvas produces a real-sized offscreen canvas
  const fakeCtx = {
    fillStyle: "",
    strokeStyle: "",
    globalAlpha: 1,
    lineWidth: 1,
    save: () => {},
    restore: () => {},
    translate: () => {},
    scale: () => {},
    rotate: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    arc: () => {},
    ellipse: () => {},
    rect: () => {},
    quadraticCurveTo: () => {},
    bezierCurveTo: () => {},
    fill: () => {},
    stroke: () => {},
    fillRect: () => {},
    clearRect: () => {},
    clip: () => {},
    setLineDash: () => {},
    drawImage: () => {},
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
  };
  (globalThis as any).document = {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => fakeCtx,
    }),
  };

  const baked = getOrBakeTilemapCanvas("royal_causeway_modular", {});
  assert.ok(baked && baked.canvas.width > 0 && baked.canvas.height > 0);

  const calls: number[][] = [];
  const targetCtx: any = {
    drawImage: (_img: any, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number) => {
      calls.push([sx, sy, sw, sh, dx, dy, dw, dh]);
    },
  };

  // Out-of-bounds view rect (negative left/top and oversized right/bottom)
  const ok = drawBakedTilemap2D(targetCtx, "royal_causeway_modular", {}, -400, -300, 9999, 9999);
  assert.equal(ok, true);
  assert.equal(calls.length, 1);
  const [sx, sy, sw, sh] = calls[0];
  assert.ok(sx >= 0 && sy >= 0, "Source x/y must be clamped >= 0");
  assert.ok(sx + sw <= baked!.canvas.width + 0.01, "Source right edge must not exceed baked width");
  assert.ok(sy + sh <= baked!.canvas.height + 0.01, "Source bottom edge must not exceed baked height");

  // Completely off-screen view rect should not call drawImage with negative/zero dimensions
  calls.length = 0;
  drawBakedTilemap2D(targetCtx, "royal_causeway_modular", {}, -900, -900, -100, -100);
  assert.equal(calls.length, 0);
});

// ============================================================================
// 5. fogAndWards.ts — resetFogCache + dead-Kai wardTimer gate (HIGH #9 + MED)
// ============================================================================
test("fogAndWards: resetFogCache clears stale circles and dead Kai wardTimer does not grant global vision", () => {
  resetFogCache();
  const S: any = {
    kai: { x: 300, y: 700, respawnTimer: 0, wardTimer: 0 },
    allyPartners: [],
    towers: [],
    allies: [],
    wards: [],
  };
  const WORLD = { W: 3200, H: 1400, HEART: { x: 200, y: 700 } };
  refreshAlliedVisionCircles(S, WORLD);
  assert.equal(isPointInAllyVision(300, 700, S), true);

  // Reset cache and verify point far from Heart is not revealed when Kai is dead even with wardTimer > 0
  resetFogCache();
  S.kai.respawnTimer = 6.0;
  S.kai.wardTimer = 12.0;
  assert.equal(isPointInAllyVision(2800, 700, S, WORLD), false, "Dead Kai wardTimer must not reveal entire map");
});

// ============================================================================
// 6. mapProps.ts, spatialGrid.ts & eventQueue.ts invariants (HIGH #11 + MED)
// ============================================================================
test("mapProps: all 4 modular maps run collision/steering/draw checks cleanly", () => {
  const maps = ["royal_causeway_modular", "sanctuary_valley_modular", "luminous_mire_modular", "sakura_shrine_modular"];
  for (const m of maps) {
    const unit = { x: 1600, y: 700, r: 22 };
    assert.doesNotThrow(() => isPointInPropBush(1600, 700, m));
    assert.doesNotThrow(() => resolvePropAndTowerColliders(unit, false, m, []));
    assert.doesNotThrow(() => steerAroundProps(unit, 2400, 700, m, []));
    const list: { y: number; fn: () => void }[] = [];
    assert.doesNotThrow(() => pushMapPropsToDrawList(list, {} as any, m, {}, 1.0, () => true, false));
  }
});

test("spatialGrid: ignores non-finite coordinates without throwing", () => {
  const grid = new SpatialGrid();
  grid.insert(1, Number.NaN, 100, { id: 1 });
  grid.insert(2, 200, Infinity, { id: 2 });
  grid.insert(3, 100, 100, { id: 3 });
  assert.deepEqual(grid.queryRadiusSq(Number.NaN, 100, 50), []);
  assert.deepEqual(grid.queryRadiusSq(100, 100, -10), []);
  assert.equal(grid.queryRadiusSq(100, 100, 50).length, 1);
});

test("eventQueue: drain clears queue even if handler throws", () => {
  const q = new EventQueue();
  q.beginTick();
  q.enqueue({ kind: "damage", sourceId: 1, targetRef: { id: 2 }, amount: 10, sourceType: "basic", chainDepth: 0 });
  q.enqueue({ kind: "damage", sourceId: 1, targetRef: { id: 3 }, amount: 10, sourceType: "basic", chainDepth: 0 });
  assert.throws(() => {
    q.drain(() => { throw new Error("boom"); });
  }, /boom/);
  // Queue must be empty on subsequent drain
  let called = 0;
  q.beginTick();
  q.drain(() => { called++; });
  assert.equal(called, 0, "Queue must be cleared in finally block after exception");
});


// ============================================================================
// v8.27.0 Audit Regression Tests — statusSystem NaN guard & evictTilemapCache
// ============================================================================
test("statusSystem: ignores NaN or non-positive duration without poisoning unit.statuses", () => {
  const sys = createStatusSystem({
    getState: () => ({ time: 10, elemBursts: [], statusBursts: [] } as any),
    TERRAIN: { isWaterZone: () => false },
    t: (k: string) => k,
    addPopup: () => {},
    addShockwave: () => {},
    applyDamageToKai: () => {},
    applyDamageToAllyPartner: () => {},
    damageTarget: () => {},
    triggerSteamReaction: () => {},
    getImgs: () => ({}),
    getCtx: () => ({} as any),
    AUDIO: { sfx: () => {} },
    addComicCallout: () => {},
    getEnemyTargetsInRange: () => [],
    drawSpriteCell: () => true,
  });
  const unit: any = { x: 100, y: 100, hp: 500, maxHp: 500, statuses: {} };
  sys.applyStatus(unit, "burn", Number.NaN, 20, true, 1);
  sys.applyStatus(unit, "poison", 0, 15, true, 1);
  sys.applyStatus(unit, "chill", -2, 0, true, 1);
  assert.equal(Object.keys(unit.statuses).length, 0);
  sys.applyStatus(unit, "poison", 3.0, Number.NaN, true, 1);
  assert.ok(unit.statuses.poison);
  assert.equal(unit.statuses.poison.dps, 0);
});

test("tilemapEngine: evictTilemapCache runs cleanly without throwing", () => {
  assert.doesNotThrow(() => evictTilemapCache("royal_causeway_modular"));
  assert.doesNotThrow(() => evictTilemapCache());
});

// ============================================================================
// Anti-Bridge-Lure & Wall-Blocking Boss Regression Tests
// ============================================================================
test("neutralBoss: wall blocks aggro acquisition, drops existing aggro with leash regen, and resolves obstacles", () => {
  const nb = createNeutralBossState({ x: 1920, y: 695 }, 1.0);
  nb.x = 1920;
  nb.y = 755;
  nb.hp = nb.maxHp - 500;
  nb.lackies[0].hp = nb.lackies[0].maxHp - 200;
  nb.lackies[0].x = nb.lackies[0].homeX + 30;
  nb.lackies[0].y = nb.lackies[0].homeY + 30;

  let wallActive = true;
  const resolvedUnits: any[] = [];
  const mockTerrain = {
    isBlockedByWall: () => wallActive,
    resolveObstacles: (u: any) => { resolvedUnits.push(u); },
  };
  const kai = { x: 1920, y: 805, hp: 1000, maxHp: 1000, respawnTimer: 0, r: 24 };
  const state: any = {
    neutralBoss: nb,
    kai,
    allyPartners: [],
    enemyHeroes: [],
  };
  const deps: any = {
    lang: "en",
    AUDIO: { sfx: () => {} },
    addShockwave: () => {},
    spawnParticles: () => {},
    addPopup: () => {},
    showAnnouncer: () => {},
    applyDamageToKai: () => {},
    renderEquippedStrip: () => {},
    updateShopUI: () => {},
    TERRAIN: mockTerrain,
    worldW: 3840,
    worldH: 2160,
  };

  // Blocked by wall: refuses to acquire aggro, leashes back, regenerates HP, and resolves obstacles on boss + 4 lackies
  const prevBossHp = nb.hp;
  const prevLackeyHp = nb.lackies[0].hp;
  updateNeutralBoss(0.5, state, deps);
  assert.equal(nb.aggroTarget, null, "Boss must not aggro hero through a wall");
  assert.ok(nb.hp > prevBossHp, "Boss must regenerate HP while leashing");
  assert.ok(nb.lackies[0].hp > prevLackeyHp, "Lackey must regenerate HP while leashing");
  assert.ok(resolvedUnits.includes(nb), "resolveObstacles must run on Obsidian Warden");
  for (const lk of nb.lackies) {
    assert.ok(resolvedUnits.includes(lk), "resolveObstacles must run on each living lackey");
  }

  // Existing aggro drops immediately when target steps behind a wall
  nb.aggroTarget = kai;
  updateNeutralBoss(0.1, state, deps);
  assert.equal(nb.aggroTarget, null, "Existing aggro must drop when wall separates boss and target");

  // Unblocked hero inside 190px acquires aggro normally
  wallActive = false;
  updateNeutralBoss(0.1, state, deps);
  assert.equal(nb.aggroTarget, kai, "Unblocked nearby hero must acquire boss aggro");
});

test("combatActions: damageTarget blocks neutral boss aggro across walls or beyond leashR", () => {
  installWindowShim();
  const boss = createNeutralBossState({ x: 1920, y: 695 }, 1.0);
  const lackey = boss.lackies[0];
  let wallBlocked = true;

  const state: any = {
    kai: { x: 1920, y: 780, hp: 1000, maxHp: 1000, mp: 200, maxMp: 200, shards: 0, respawnTimer: 0, shield: 0, statuses: {}, cds: {}, atk: 80, atkCd: 0, atkCdMult: 1, passiveStacks: 0, facing: 1 },
    rival: { x: 2400, y: 700, hp: 1000, maxHp: 1000, respawnTimer: 0, stealthRevealT: 0, statuses: {} },
    enemyHeroes: [],
    towers: [],
    enemies: [],
    allies: [],
    neutrals: [],
    neutralBoss: boss,
    camera: { shake: 0 },
    elemBursts: [],
    vfxBursts: [],
    slashes: [],
    projectiles: [],
  };

  const actions = createCombatActions({
    getState: () => state,
    getWorld: () => ({ W: 3840, H: 2160, RIFT: { x: 3345, y: 1080 } }),
    getLang: () => "en",
    getCalmMode: () => false,
    getSelectedStatusSkillId: () => "frost",
    getSelectedSpellId: () => "flash",
    AUDIO: { sfx: () => {} },
    TERRAIN: { isBlockedByWall: () => wallBlocked },
    MANA_COST: {},
    STATUS_SKILLS: {},
    BATTLE_SPELLS: {},
    t: (k: string) => k,
    addPopup: () => {},
    addComicCallout: () => {},
    addShockwave: () => {},
    spawnParticles: () => {},
    showAnnouncer: () => {},
    showUltComicBanner: () => {},
    addResonance: () => {},
    gainKaiXp: () => {},
    awardNearbyRivalsXp: () => {},
    isKaiNear: () => true,
    updateShopUI: () => {},
    applyStatus: () => {},
    getEnemyTargetsInRange: () => [],
    findKaiTarget: () => null,
    registerClashHit: () => {},
    finishMatch: () => {},
  } as any);

  // Blocked by wall -> hitting boss or lackey must NOT set aggroTarget
  actions.damageTarget({ type: "neutral_boss" as any, ref: boss, dist: 85 }, 50, true, "skill");
  assert.equal(boss.aggroTarget, null, "Wall-blocked hit on boss must not set aggroTarget");
  actions.damageTarget({ type: "boss_lackey" as any, ref: lackey, dist: 85 }, 50, true, "skill");
  assert.equal(boss.aggroTarget, null, "Wall-blocked hit on lackey must not set aggroTarget");

  // Unblocked but outside leashR -> must NOT set aggroTarget
  wallBlocked = false;
  state.kai.y = boss.pitY + boss.leashR + 40;
  actions.damageTarget({ type: "neutral_boss" as any, ref: boss, dist: 285 }, 50, true, "skill");
  assert.equal(boss.aggroTarget, null, "Out-of-leash hit must not set aggroTarget");

  // Unblocked and inside leashR -> sets aggroTarget normally
  state.kai.y = boss.pitY + 120;
  actions.damageTarget({ type: "neutral_boss" as any, ref: boss, dist: 120 }, 50, true, "skill");
  assert.equal(boss.aggroTarget, state.kai, "Unblocked in-leash hit must set aggroTarget");
});


// ============================================================================
// v8.28.0 Biome Guardian Animation & Ground-Crack Fissure Tests
// ============================================================================
test("neutralBoss: selects distinct Biome Guardian per modular map", () => {
  const m1 = createNeutralBossState({ x: 1560, y: 1540 }, 1.0, "royal_causeway_modular");
  const m2 = createNeutralBossState({ x: 2560, y: 2320 }, 1.0, "sanctuary_valley_modular");
  const m3 = createNeutralBossState({ x: 2100, y: 335 }, 1.0, "luminous_mire_modular");
  const m4 = createNeutralBossState({ x: 1920, y: 695 }, 1.0, "sakura_shrine_modular");
  assert.equal(m1.sheetKey, "obsidianWardenSheet");
  assert.equal(m2.sheetKey, "sylvanTreantSheet");
  assert.equal(m3.sheetKey, "mireBehemothSheet");
  assert.equal(m4.sheetKey, "sakuraKomainuSheet");
  assert.equal(new Set([m1.variantKey, m2.variantKey, m3.variantKey, m4.variantKey]).size, 4);
});

test("neutralBoss: 2-phase ground slam spawns persistent ground-crack fissure and deals impact damage", () => {
  const nb = createNeutralBossState({ x: 1560, y: 1540 }, 1.0, "royal_causeway_modular");
  nb.cracks = [];
  let hits = 0;
  const kai: any = { x: 1610, y: 1540, r: 24, hp: 1000, maxHp: 1000, respawnTimer: 0 };
  const S: any = { kai, rival: { respawnTimer: 10 }, parallelRivals: [], allyPartners: [], neutralBoss: nb, camera: { shake: 0 }, towers: [] };
  const deps: any = {
    lang: "en",
    AUDIO: { sfx: () => {} },
    TERRAIN: { isBlockedByWall: () => false, resolveObstacles: () => {} },
    WORLD: { W: 3840, H: 2160 },
    applyDamageToKai: () => { hits++; },
    addPopup: () => {},
    addShockwave: () => {},
    spawnParticles: () => {},
    showAnnouncer: () => {},
    grantSpecialRelic: () => true,
  };
  // Tick 1: acquires aggro and begins overhead windup
  updateNeutralBoss(0.05, S, deps);
  assert.ok(((nb.slamWindupT ?? 0) || 0) > 0, "Expected overhead slam windup to begin");
  // Tick 2: completes windup and lands double-fist ground slam with crack fissure
  updateNeutralBoss(0.60, S, deps);
  assert.equal(hits, 1, "Expected ground slam impact to hit Kai");
  assert.ok((nb.cracks || []).some((c) => c.heavy), "Expected heavy ground-crack fissure to spawn");
  assert.ok((S.camera.shake || 0) >= 7, "Expected camera micro-shake on heavy slam");
});

test("neutralBoss: 1.5x base HP (6900) and 300% aiHpMult scaling", () => {
  const w1 = createNeutralBossState({ x: 1560, y: 1540 }, 1.0, "royal_causeway_modular");
  const w3 = createNeutralBossState({ x: 1560, y: 1540 }, 3.0, "royal_causeway_modular");
  assert.equal(w1.maxHp, 6900, "Obsidian Warden base HP should be 6900 (1.5x of 4600)");
  assert.equal(w3.maxHp, 20700, "Obsidian Warden at 300% AI HP should be 20700");
});

// ============================================================================
// v8.33.0 16-Frame Kai Combat & 4 Biome Guardian Floor Medallion Tests
// ============================================================================
test("heroChoreography: v8.33.0 uses dedicated 16-frame attack rows 0-3 for combos/S1 and keeps Ult off Row 3 Col 2", () => {
  const kai: any = { x: 100, y: 100, facing: 1, level: 9, items: [1, 2, 3, 4] };
  startChoreography(kai, "combo1", { dur: 0.4, ang: 0 });
  kai.choreo.t = 0.2;
  const p1 = evaluateChoreographyPose(kai, 1.0);
  assert.equal(p1?.useAttack16, true);
  assert.equal(p1?.row, 0);

  startChoreography(kai, "combo2", { dur: 0.4, ang: 0 });
  kai.choreo.t = 0.2;
  const p2 = evaluateChoreographyPose(kai, 1.0);
  assert.equal(p2?.useAttack16, true);
  assert.equal(p2?.row, 1);

  startChoreography(kai, "combo3", { dur: 0.4, ang: 0 });
  kai.choreo.t = 0.2;
  const p3 = evaluateChoreographyPose(kai, 1.0);
  assert.equal(p3?.useAttack16, true);
  assert.equal(p3?.row, 2);

  startChoreography(kai, "magic", { dur: 0.4, ang: 0, skillSlot: "s1" });
  kai.choreo.t = 0.2;
  const ps1 = evaluateChoreographyPose(kai, 1.0);
  assert.equal(ps1?.useAttack16, true);
  assert.equal(ps1?.row, 3);

  // v8.44.0: Ult uses dedicated 16-frame Attack16 choreography and NEVER touches banned Row 3 Col 2
  startChoreography(kai, "magic", { dur: 0.68, ang: 0, skillSlot: "ult" });
  for (let s = 0; s <= 10; s++) {
    kai.choreo.t = (s / 10) * 0.67;
    const pu = evaluateChoreographyPose(kai, 1.0);
    assert.equal(pu?.useAttack16, true, "Ult must use 16-frame Attack16 sheet");
    assert.ok(!(pu?.row === 3 && pu?.col === 2), "Ult must never use banned Row 3 Col 2");
  }
});

// ============================================================================
// v8.34.0 Allied Companions 16-Frame T1/T2/T3 & Painted VFX/Projectile Tests
// ============================================================================
test("assets: v8.34.0 registers all 13 Companion 16F sheets, VFX atlas, and painted projectile atlas", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const dataSrc = ["assets.ts", "heroes.ts", "mapsAndModes.ts", "itemsAndSkills.ts", "i18n.ts"].map((fn) => fs.readFileSync(path.resolve("src/data", fn), "utf8")).join("\n");
  const expectedFiles = [
    "CUSTOM_22_Companion_VFX_2x2.webp",
    "CUSTOM_23_Kai_Painted_Slashes_2x2.webp",
    "CUSTOM_23_BugKing_Signature_VFX_2x2.webp",
    "CUSTOM_22B_Companion_Projectiles_2x2.webp",
    "CUSTOM_28_Sage_Attack16_T1_4x4.webp",
    "CUSTOM_28B_Sage_Attack16_T2_4x4.webp",
    "CUSTOM_28C_Sage_Attack16_T3_4x4.webp",
    "CUSTOM_29_Ironwood_Attack16_T1_4x4.webp",
    "CUSTOM_29B_Ironwood_Attack16_T2_4x4.webp",
    "CUSTOM_29C_Ironwood_Attack16_T3_4x4.webp",
    "CUSTOM_30_Sunpetal_Attack16_T1_4x4.webp",
    "CUSTOM_30B_Sunpetal_Attack16_T2_4x4.webp",
    "CUSTOM_30C_Sunpetal_Attack16_T3_4x4.webp",
  ];
  for (const fn of expectedFiles) {
    assert.ok(dataSrc.includes(fn), `data.ts must register ${fn}`);
    assert.ok(fs.existsSync(path.resolve("public/assets/webp", fn)), `public/assets/webp/${fn} must exist`);
  }
});

test("rivals: v8.34.2 covers all 7 Bug Kings (Original 6-Limb Void + 6 Parallel Kings) with painted Signature VFX", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const dataSrc = ["assets.ts", "heroes.ts", "mapsAndModes.ts", "itemsAndSkills.ts", "i18n.ts"].map((fn) => fs.readFileSync(path.resolve("src/data", fn), "utf8")).join("\n");
  const ovSrc = ["src/modules/overlayRenderer.ts", "src/modules/render/renderPostLayer.ts", "src/modules/render/renderBugKingVfx.ts"].map((p) => fs.readFileSync(path.resolve(p), "utf8")).join("\n");
  for (const key of ["bugKing:", "frost:", "clockwork:", "solar:", "phantom:", "venom:", "storm:"]) {
    assert.ok(dataSrc.includes(key), `Expected Bug King definition ${key} in data.ts`);
  }
  assert.ok(ovSrc.includes('drawBugKingSignatureVfx("original"'), "Original 6-Limb Void Bug King must call drawBugKingSignatureVfx");
  assert.ok(ovSrc.includes("drawBugKingSignatureVfx(rv2.variantKey"), "All 6 Parallel Bug Kings must call drawBugKingSignatureVfx");
});

test("rivals: v8.35.0 registers and wires painted signature projectiles for all 7 Bug Kings (CUSTOM_23B & CUSTOM_23C)", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const dataSrc = ["assets.ts", "heroes.ts", "mapsAndModes.ts", "itemsAndSkills.ts", "i18n.ts"].map((fn) => fs.readFileSync(path.resolve("src/data", fn), "utf8")).join("\n");
  const rivalSrc = fs.readFileSync(path.resolve("src/modules/rivalAi.ts"), "utf8");
  const simSrc = fs.readFileSync(path.resolve("src/modules/simTick.ts"), "utf8");
  const ovSrc = ["src/modules/overlayRenderer.ts", "src/modules/render/renderPostLayer.ts", "src/modules/render/renderBugKingVfx.ts"].map((p) => fs.readFileSync(path.resolve(p), "utf8")).join("\n");
  for (const fn of ["CUSTOM_23B_BugKing_Projectiles_A_2x2.webp", "CUSTOM_23C_BugKing_Projectiles_B_2x2.webp"]) {
    assert.ok(dataSrc.includes(fn), `data.ts must register ${fn}`);
    assert.ok(fs.existsSync(path.resolve("public/assets/webp", fn)), `public/assets/webp/${fn} must exist`);
  }
  for (const style of ["frost", "clockwork", "phantom", "venom", "storm", "solar", "void", "void_s1"]) {
    assert.ok(rivalSrc.includes(`kingProjStyle: "${style}"`), `rivalAi.ts must tag kingProjStyle "${style}"`);
  }
  assert.ok(simSrc.includes('kingProjStyle: "clockwork_ult"'), 'simTick.ts must tag kingProjStyle "clockwork_ult"');
  assert.ok(ovSrc.includes("IMGS.bugKingProjectilesA") && ovSrc.includes("IMGS.bugKingProjectilesB"), "overlayRenderer.ts must render both Bug King projectile atlases");
});

test("bundleA: symmetric backdoor shield and no dead-rival or unassisted tower-kill bounty", () => {
  installWindowShim();
  const rival: any = { id: 99999, x: 2500, y: 1000, r: 28, hp: 50, maxHp: 1200, level: 1, deaths: 0, respawnTimer: 0, variantKey: "void", shards: 60 };
  const allyTower: any = { id: "ally_t1", team: "ally", x: 900, y: 1000, r: 36, hp: 1000, maxHp: 1000 };
  const enemyTower: any = { id: "enemy_t1", team: "enemy", x: 2400, y: 1000, r: 36, hp: 1000, maxHp: 1000 };
  const state: any = {
    time: 20,
    kaiKills: 0,
    rivalKills: 0,
    purifiedTotal: 0,
    towerDamageDealt: 0,
    multiKillCount: 0,
    multiKillTimer: 0,
    bossPurifications: { void: 0 },
    kai: { x: 400, y: 1000, r: 22, hp: 1000, maxHp: 1000, level: 1, shards: 100, respawnTimer: 0, relics: [], statuses: {} },
    rival,
    enemyHeroes: [rival],
    allyPartners: [],
    allies: [],
    enemies: [],
    towers: [allyTower, enemyTower],
    neutrals: [],
    secrets: [],
    heart: { x: 300, y: 1000, r: 70, hp: 5000, maxHp: 5000, team: "ally" },
    rift: { x: 3300, y: 1000, r: 70, hp: 5000, maxHp: 5000, team: "enemy" },
  };
  const noop = () => {};
  const ca = createCombatActions({
    getState: () => state,
    getWorld: () => ({ W: 3840, H: 2160, LANE_Y: 1000, HEART: state.heart, RIFT: state.rift, BUSHES: [] } as any),
    getLang: () => "en",
    getDiff: () => ({ multHp: 1, multAtk: 1, cdMult: 1 } as any),
    getSelectedMatchMode: () => "1v1_duel",
    getCalmMode: () => false,
    t: (k: string) => k,
    AUDIO: { sfx: noop, ult: noop },
    PARALLEL_KINGS: {},
    PARALLEL_ROTATION: [],
    TERRAIN: null,
    STATUS_SKILLS: {},
    getSelectedStatusSkill: () => "frost_slow",
    applyStatus: noop,
    gainKaiXp: noop,
    gainRivalXp: noop,
    awardNearbyRivalsXp: () => [],
    addResonance: noop,
    triggerMultiKillFx: noop,
    triggerBossClashBanner: noop,
    showAnnouncer: noop,
    showAphorismToast: noop,
    addPopup: noop,
    addShockwave: noop,
    spawnParticles: noop,
    spawnButterfly: noop,
    addComicCallout: noop,
    updateShopUI: noop,
    finishMatch: noop,
  } as any);

  // 1. Symmetric backdoor shield: enemy tower without ally minion takes 0.35x; ally tower without enemy minion takes 0.35x
  ca.damageTarget({ type: "tower", ref: enemyTower } as any, 100, true, "melee");
  assert.equal(enemyTower.hp, 1000 - 35, "Enemy tower without ally minion must take 35% backdoor damage");
  ca.damageTarget({ type: "tower", ref: allyTower } as any, 100, false, "melee", true);
  assert.equal(allyTower.hp, 1000 - 35, "Ally tower without enemy minion must take 35% symmetric backdoor damage");

  // With enemy minion near ally tower, damage is unshielded (100%)
  state.enemies.push({ id: 1, x: allyTower.x + 50, y: allyTower.y, hp: 300 });
  ca.damageTarget({ type: "tower", ref: allyTower } as any, 100, false, "melee", true);
  assert.equal(allyTower.hp, 1000 - 35 - 100, "Ally tower with enemy minion cover must take full damage");

  // 2. Unassisted tower kill on rival far from Kai must NOT award Kai shards or kaiKills
  ca.damageTarget({ type: "rival", ref: rival } as any, 200, false, "tower");
  assert.equal(rival.hp, 0);
  assert.ok(rival.respawnTimer > 0, "Rival killed by tower must enter respawn");
  assert.equal(state.kai.shards, 100, "Unassisted distant tower kill must not award Kai shards bounty");
  assert.equal(state.kaiKills, 0, "Unassisted distant tower kill must not increment kaiKills");

  // 3. Dead rival guard: hitting already-dead rival (respawnTimer > 0) must not increment deaths or award bounty
  const prevDeaths = rival.deaths;
  rival.hp = 10; // stale hp while still respawning
  ca.damageTarget({ type: "rival", ref: rival } as any, 500, true, "melee");
  assert.equal(rival.deaths, prevDeaths, "Dead rival with respawnTimer > 0 must not die again");
  assert.equal(state.kai.shards, 100, "Dead rival must not grant bounty");
});

test("bundleA: engine wiring preserves sakura_shrine_modular tower atk/cd, c.shards scaling, Ironwood stunTimer, and rivalBuyCounterRelic(rv)", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const engSrc = ["src/legacy/engine.ts", "src/modules/duoAndSpells.ts", "src/modules/progression.ts"].map((p) => fs.readFileSync(path.resolve(p), "utf8")).join("\n");
  const simSrc = fs.readFileSync(path.resolve("src/modules/simTick.ts"), "utf8");
  assert.ok(engSrc.includes("function rivalBuyCounterRelic(targetRv?: any)"), "rivalBuyCounterRelic must accept targetRv");
  assert.ok(engSrc.includes("const baseShards = c.shards ?? c.gold ?? 45;") && engSrc.includes("shards: mShards"), "Neutral pack scaling must scale c.shards");
  assert.ok(engSrc.includes("e.stunTimer = Math.max(e.stunTimer || 0, 1.25);"), "Ironwood Duo must apply stunTimer");
  assert.ok(engSrc.includes("baseAtk: tw.atk ?? null, baseCd: tw.cd ?? null"), "Tower init must preserve sakura_shrine_modular atk and cd");
  assert.ok(simSrc.includes("const customAtk = typeof (tw as any).baseAtk") && simSrc.includes("const customCd = typeof (tw as any).baseCd"), "simTick must use custom tower atk/cd");
});

test("bundleB: Role-Based FSM stickiness, 750-900px hunt radius, AI Profile selector, and main Bug King targeting allyPartners/HEART/Altar", () => {
  let activeProfile: "balanced" | "auto_hunt" | "siege" | "objective_first" = "auto_hunt";
  let matchEndedVictory: boolean | null = null;
  const noop = () => {};
  const rival: any = {
    id: 99999, x: 2000, y: 1000, vx: 0, vy: 0, facing: -1, r: 28,
    level: 5, xp: 0, nextXp: 200, relicsOwned: 0, relics: [], shards: 60,
    hp: 1200, maxHp: 1200, mp: 240, maxMp: 240, mpRegen: 8,
    atk: 100, speed: 200, cdMult: 1, variantKey: "void",
    atkCd: 0, s1Cd: 5, s2Cd: 5, ultCd: 15, respawnTimer: 0,
    stunTimer: 0, slowTimer: 0, flashTimer: 0, animT: 0,
    attackAnimT: 0, castAnimT: 0, ultAnimT: 0, hitAnimT: 0, stealthRevealT: 0,
    retreating: false, recallTimer: 0, statuses: {}, aiState: "PUSH", aiStateTimer: 0,
  };
  const partner: any = { id: 2, isPartner: true, x: 1140, y: 1000, r: 22, hp: 900, maxHp: 900, respawnTimer: 0 };
  const state: any = {
    time: 30,
    aiProfile: activeProfile,
    kai: { x: 200, y: 1000, r: 22, hp: 1000, maxHp: 1000, respawnTimer: 5, statuses: {} },
    rival,
    enemyHeroes: [rival],
    allyPartners: [partner],
    allies: [],
    enemies: [],
    towers: [],
    neutrals: [],
    secrets: [],
    projectiles: [],
    slashes: [],
    voidBursts: [],
    telegraphs: [],
    afterimages: [],
    wards: [],
    heart: { x: 400, y: 1000, r: 76, hp: 150, maxHp: 5000, team: "ally" },
    rift: { x: 3400, y: 1000, r: 80, hp: 5000, maxHp: 5000, team: "enemy" },
    neutralBoss: { x: 1920, y: 695, hp: 0, respawnTimer: 40, altar: { active: false, x: 1920, y: 695, r: 90, contested: false } },
  };

  let partnerDmgReceived = 0;
  const rai = createRivalAi({
    getState: () => state,
    getWorld: () => ({ W: 3840, H: 2160, LANE_Y: 1000, HEART: state.heart, RIFT: state.rift, COLOSSUS_PIT: { x: 1920, y: 1455 }, BUSHES: [] } as any),
    getLang: () => "en",
    getDiff: () => ({ multHp: 1, multAtk: 1, cdMult: 1 } as any),
    getAiHpMult: () => 1,
    getAiProfile: () => activeProfile,
    finishMatch: (v: boolean) => { matchEndedVictory = v; },
    t: (k: string) => k,
    AUDIO: { sfx: noop },
    PARALLEL_KINGS: {},
    TERRAIN: null,
    RIVAL_MANA_COST: { bolt: 15, s1: 35, s2: 30, ult: 60 },
    isKaiHiddenFromRival: () => false,
    hasAllyMinionNear: () => false,
    hasEnemyMinionNear: (x: number, y: number, r = 315) => state.enemies.some((e: any) => Math.hypot(e.x - x, e.y - y) <= r),
    isPointInBush: () => false,
    applyDamageToKai: noop,
    applyDamageToAllyPartner: (_p: any, d: number) => { partnerDmgReceived += d; },
    applyStatus: noop,
    cleanseStatuses: noop,
    damageTarget: noop,
    gainRivalXp: noop,
    awardNearbyRivalsXp: () => [],
    rivalBuyCounterRelic: noop,
    addPopup: noop,
    addShockwave: noop,
    spawnParticles: noop,
    showAnnouncer: noop,
    showBossIntroBanner: noop,
    showUltComicBanner: noop,
  });

  // 1. Auto-Hunt detects Ally Partner at 860px (>750px, <=900px) and locks HUNT with 1.5-2.0s stickiness
  rai.updateRivalHero(0.1);
  assert.equal(rival.aiState, "HUNT", "Auto-Hunt must acquire Ally Partner at 860px into HUNT state");
  assert.ok((rival.aiStateTimer || 0) >= 1.5 && (rival.aiStateTimer || 0) <= 2.0, "FSM stickiness must be in 1.5-2.0s range");

  // 2. Stickiness keeps HUNT even if Altar activates while timer > 0
  state.neutralBoss.altar.active = true;
  rai.updateRivalHero(0.2);
  assert.equal(rival.aiState, "HUNT", "Stickiness must prevent immediate jitter out of HUNT");

  // 3. Emergency low HP breaks stickiness immediately into RETREAT
  rival.hp = 150;
  rai.updateRivalHero(0.1);
  assert.equal(rival.aiState, "RETREAT", "Emergency low HP must break stickiness into RETREAT");

  // 4. Objective-First prioritizes active Relic Altar once healthy & stickiness reset
  rival.hp = 1200;
  rival.retreating = false;
  rival.recallTimer = 0;
  rival.aiStateTimer = 0;
  activeProfile = "objective_first";
  state.aiProfile = activeProfile;
  rai.updateRivalHero(0.1);
  assert.equal(rival.aiState, "OBJECTIVE", "Objective-First must lock onto active Relic Altar");
  assert.equal(rival.aiTargetKind, "altar");

  // 5. Main Bug King targets & damages Ally Partner in melee
  state.neutralBoss.altar.active = false;
  activeProfile = "auto_hunt";
  rival.aiStateTimer = 0;
  partner.x = rival.x - 80;
  partner.y = rival.y;
  rival.atkCd = 0;
  rai.updateRivalHero(0.1);
  assert.ok(partnerDmgReceived > 0, "Main Bug King must attack Ally Partner");

  // 6. Main Bug King sieges HEART when all ally towers are down (with symmetric backdoor shield) and can finishMatch(false)
  partner.respawnTimer = 10;
  activeProfile = "siege";
  rival.aiStateTimer = 0;
  rival.x = state.heart.x + 90;
  rival.y = state.heart.y;
  rival.atkCd = 0;
  // Without enemy minion cover, 100 atk -> 35 dmg
  rai.updateRivalHero(0.1);
  assert.equal(state.heart.hp, 150 - 35, "Heart without enemy minion cover must take 35% backdoor damage");
  // With enemy minion cover, full 100 atk finishes Heart
  state.enemies.push({ id: 9, x: state.heart.x + 40, y: state.heart.y, hp: 300 });
  rival.atkCd = 0;
  state.heart.hp = 80;
  rai.updateRivalHero(0.1);
  assert.equal(state.heart.hp, 0);
  assert.equal(matchEndedVictory, false, "Main Bug King destroying HEART must trigger finishMatch(false)");
});

test("bundleB: Biome Guardian deals lethal damage to AI rival (no 1-HP non-lethal clamp)", () => {
  const nb = createNeutralBossState({ x: 1920, y: 695 }, 1.0, "royal_causeway_modular");
  const rival: any = { id: 99999, x: 1920, y: 740, r: 28, hp: 30, maxHp: 1200, deaths: 0, respawnTimer: 0, recallTimer: 1.5, statuses: {} };
  nb.respawnTimer = 0;
  nb.hp = nb.maxHp;
  nb.aggroTarget = rival;
  nb.atkCd = 0;
  nb.slamWindupT = 0.05;
  nb.slamTargetX = rival.x;
  nb.slamTargetY = rival.y;
  const state: any = {
    time: 60,
    kai: { x: 400, y: 1000, r: 22, hp: 1000, maxHp: 1000, respawnTimer: 0, inventory: [null] },
    rival,
    enemyHeroes: [rival],
    allyPartners: [],
    neutralBoss: nb,
  };
  const noop = () => {};
  const nbDeps: any = {
    AUDIO: { sfx: noop },
    TERRAIN: { isBlockedByWall: () => false, resolveObstacles: noop },
    WORLD: { W: 3840, H: 2160 },
    lang: "en",
    addShockwave: noop,
    spawnParticles: noop,
    addPopup: noop,
    showAnnouncer: noop,
    applyDamageToKai: noop,
    renderEquippedStrip: noop,
    updateShopUI: noop,
  };
  updateNeutralBoss(0.05, state, nbDeps);
  updateNeutralBoss(0.60, state, nbDeps);
  assert.equal(rival.hp, 0, "Biome Guardian hit must be lethal to AI rival (not clamped at 1 HP)");
  assert.equal(rival.deaths, 1, "Lethal Biome Guardian hit must increment rival deaths");
  assert.ok(rival.respawnTimer >= 10, "Lethal Biome Guardian hit must start rival respawnTimer");
  assert.equal(nb.aggroTarget, null, "Boss aggroTarget must clear when rival dies");
});

test("v8.36.0 leapPhysics: high-arc Z-jump peaks, shrinking shadows & strict touchdown burst gating", () => {
  const rolePeaks = [
    { name: "Kai combo3", peak: 76, td: 0.70 },
    { name: "Kai ult", peak: 112, td: 0.76 },
    { name: "Ironwood tank", peak: 105, td: 0.72 },
    { name: "Sunpetal marksman", peak: 78, td: 0.74 },
    { name: "Sage Lin support", peak: 72, td: 0.74 },
    { name: "Biome Guardian", peak: 94, td: 0.72 },
    { name: "Bug King Dive-Ult", peak: 104, td: 0.72 },
  ];
  for (const rp of rolePeaks) {
    let maxZ = 0;
    let minShadow = 1;
    for (let i = 1; i < 70; i++) {
      const p = (i / 70) * (rp.td - 0.01);
      const ev = evaluateZJumpArc(p, rp.peak, { touchdownAt: rp.td });
      assert.equal(ev.touchdownBurstAlpha, 0, `${rp.name} must have 0 touchdownBurstAlpha while airborne at p=${p.toFixed(3)}`);
      assert.equal(ev.landProgress, 0, `${rp.name} must have 0 landProgress while airborne`);
      if (ev.z > maxZ) maxZ = ev.z;
      if (ev.shadowScale < minShadow) minShadow = ev.shadowScale;
    }
    assert.ok(maxZ >= rp.peak * 0.96, `${rp.name} maxZ (${maxZ.toFixed(1)}) must reach >=96% of ${rp.peak}px`);
    assert.ok(minShadow <= 0.42, `${rp.name} shadowScale at apex (${minShadow.toFixed(2)}) must shrink to <=0.42`);

    const postLand = evaluateZJumpArc(rp.td + 0.06, rp.peak, { touchdownAt: rp.td });
    assert.equal(postLand.airborne, false, `${rp.name} must be grounded after touchdown`);
    assert.equal(postLand.z, 0, `${rp.name} z must be 0 after touchdown`);
    assert.ok(postLand.touchdownBurstAlpha > 0.5, `${rp.name} touchdownBurstAlpha must peak right after landing`);
    assert.ok(postLand.scaleX > 1.0 && postLand.scaleY < 1.0, `${rp.name} must show landing squash-and-stretch`);
  }
});

test("v8.36.0 heroChoreography: Kai combo3 (76px) & ult (112px) Z-jump + strict Row 3 Col 2 ban", () => {
  const kaiC3: any = { x: 1000, y: 1000, facing: 1, level: 8, items: [1, 2, 3, 4] };
  startChoreography(kaiC3, "combo3", { dur: 0.52, ang: 0 });
  kaiC3.choreo.t = 0.52 * 0.30; // near apex
  const c3Apex = evaluateChoreographyPose(kaiC3, 1.0);
  assert.ok(c3Apex && (c3Apex.zHeight || 0) >= 68, `Kai combo3 apex zHeight (${c3Apex?.zHeight}) must be >= 68px`);
  assert.ok((c3Apex?.shadowScale || 1) <= 0.48, "Kai combo3 shadow must shrink at apex");
  assert.equal(c3Apex?.touchdownLandP, 0, "Kai combo3 must not trigger touchdown while airborne");

  kaiC3.choreo.t = 0.52 * 0.80; // post touchdown
  const c3Land = evaluateChoreographyPose(kaiC3, 1.5);
  assert.equal(c3Land?.zHeight, 0, "Kai combo3 zHeight must be 0 after touchdown");
  assert.ok((c3Land?.touchdownLandP || 0) > 0, "Kai combo3 touchdownLandP must be > 0 after landing");

  const kaiUlt: any = { x: 1000, y: 1000, facing: 1, level: 8, items: [1, 2, 3, 4] };
  startChoreography(kaiUlt, "magic", { dur: 0.80, ang: 0, skillSlot: "ult" });
  let ultMaxZ = 0;
  for (let i = 0; i <= 40; i++) {
    kaiUlt.choreo.t = 0.80 * (i / 40);
    const pose = evaluateChoreographyPose(kaiUlt, i * 0.02);
    assert.ok(pose && !(pose.row === 3 && pose.col === 2), `Kai Ult must NEVER use Row 3 Col 2 (step ${i})`);
    if (pose && (pose.zHeight || 0) > ultMaxZ) ultMaxZ = pose.zHeight || 0;
  }
  assert.ok(ultMaxZ >= 106, `Kai Ult maxZ (${ultMaxZ.toFixed(1)}) must reach >= 106px`);
});

test("v8.37.0 mouseControls: WC3 right-click move, enemy pick red cursor, auto-chase lock & WASD override", () => {
  const rival: any = { id: 901, x: 1400, y: 1000, r: 26, hp: 900, respawnTimer: 0 };
  const minion: any = { id: 101, x: 1180, y: 1010, r: 16, hp: 200 };
  const tower: any = { id: "et1", team: "enemy", x: 2200, y: 1000, r: 34, hp: 1500 };
  const state: any = {
    kai: { x: 1000, y: 1000, r: 20, hp: 1000, respawnTimer: 0 },
    enemyHeroes: [rival],
    enemies: [minion],
    towers: [tower],
    neutrals: [],
    secrets: [],
    rift: { x: 3400, y: 1000, r: 48, hp: 5000 },
    camera: { x: 600, y: 600, zoom: 0.85 },
  };
  const world: any = { W: 3840, H: 2160 };

  // 1. Screen -> World conversion respects zoom
  const wPt = screenLocalToWorld(170, 85, 1280, 720, state, world, 1.0, false);
  assert.ok(Math.abs(wPt.x - (600 + 200)) < 1e-6 && Math.abs(wPt.y - (600 + 100)) < 1e-6, "screenLocalToWorld must divide by effective zoom");

  // 2. Picking Bug King & Minion switches cursor to Red Attack Target SVG
  const mc = ensureMouseControlState(state);
  const pickedKing = pickEnemyAtWorldPoint(state, 1405, 1004);
  assert.ok(pickedKing && pickedKing.type === "rival" && pickedKing.ref === rival, "Must pick Bug King on hover/click");
  mc.hovered = pickedKing;
  assert.equal(resolveCanvasCursor(mc), WC3_CURSORS.attack, "Hovering Bug King must return WC3 red attack cursor");
  assert.ok(WC3_CURSORS.attack.startsWith('url("data:image/svg+xml,'), "Red cursor must be zero-CDN inline SVG data URI");

  const pickedMinion = pickEnemyAtWorldPoint(state, 1184, 1012);
  assert.ok(pickedMinion && pickedMinion.type === "enemy" && pickedMinion.ref === minion, "Must pick enemy minion");
  assert.equal(pickEnemyAtWorldPoint(state, 1000, 1000), null, "Empty ground must return null");

  // 3. Armed skill overrides cursor to WC3 cast crosshair
  mc.armedSkill = "s1";
  assert.equal(resolveCanvasCursor(mc), WC3_CURSORS.cast, "Armed S1 must return WC3 cast crosshair cursor");
  mc.armedSkill = null;

  // 4. Right-click ground move steers toward destination & stops on arrival
  mc.order = { type: "move", x: 1200, y: 1000 };
  const mv = evaluateMouseOrder(state, false);
  assert.ok(mv.mx > 0.99 && Math.abs(mv.my) < 1e-6 && !mv.shouldAttack, "Ground move order must steer east without attacking");
  state.kai.x = 1192;
  const arrived = evaluateMouseOrder(state, false);
  assert.equal(mc.order, null, "Move order must clear upon reaching destination within 14px");
  assert.equal(arrived.mx, 0);

  // 5. Right-click enemy auto-chases until in melee range, then engages basic attack (3-hit combo)
  state.kai.x = 1000;
  mc.order = { type: "chase", target: pickedKing! };
  const chasing = evaluateMouseOrder(state, false);
  assert.ok(chasing.mx > 0.99 && !chasing.shouldAttack, "Far locked target must trigger auto-chase movement");

  state.kai.x = 1330; // 70px away -> within engageRange
  const engaged = evaluateMouseOrder(state, false);
  assert.equal(engaged.mx, 0, "In-range locked target must stop walking");
  assert.equal(engaged.shouldAttack, true, "In-range locked target must trigger basic attack auto-fire");

  // 6. Dead target clears chase lock cleanly
  rival.hp = 0;
  const afterKill = evaluateMouseOrder(state, false);
  assert.equal(mc.order, null, "Killing locked target must clear chase order");
  assert.equal(afterKill.shouldAttack, false);

  // 7. Manual WASD/joystick input immediately cancels mouse order
  mc.order = { type: "move", x: 2000, y: 1000 };
  evaluateMouseOrder(state, true);
  assert.equal(mc.order, null, "Manual WASD/joystick input must cancel active mouse order");
});

test("v8.38.0: Z-jump takeoff/touchdown SFX edge latches & AI State Telemetry badge mapping", async () => {
  const { evaluateZJumpArc, syncLeapAudioTriggers } = await import("../src/modules/leapPhysics");
  const { getAiTelemetryBadge, formatAiTelemetryLabel, AI_TELEMETRY_STORAGE_KEY } = await import("../src/modules/aiTelemetry");

  // 1. Edge-triggered takeoff & touchdown SFX latches once per leap and resets on null
  const fired: string[] = [];
  const unit: Record<string, any> = {};
  const air1 = evaluateZJumpArc(0.25, 104, { touchdownAt: 0.72 });
  const air2 = evaluateZJumpArc(0.50, 104, { touchdownAt: 0.72 });
  const land1 = evaluateZJumpArc(0.75, 104, { touchdownAt: 0.72 });
  const land2 = evaluateZJumpArc(0.92, 104, { touchdownAt: 0.72 });

  assert.equal(syncLeapAudioTriggers(unit, air1, { heavy: false, onSfx: (n) => fired.push(n) }), "takeoff");
  assert.equal(syncLeapAudioTriggers(unit, air2, { heavy: false, onSfx: (n) => fired.push(n) }), null, "Mid-air must not re-fire takeoff");
  assert.equal(syncLeapAudioTriggers(unit, land1, { heavy: false, onSfx: (n) => fired.push(n) }), "land");
  assert.equal(syncLeapAudioTriggers(unit, land2, { heavy: false, onSfx: (n) => fired.push(n) }), null, "Post-landing must not re-fire land");
  assert.deepEqual(fired, ["leap_takeoff", "leap_land"]);

  // Reset and fire heavy boss jump
  syncLeapAudioTriggers(unit, null);
  const heavyFired: string[] = [];
  syncLeapAudioTriggers(unit, air1, { heavy: true, onSfx: (n) => heavyFired.push(n) });
  syncLeapAudioTriggers(unit, land1, { heavy: true, onSfx: (n) => heavyFired.push(n) });
  assert.deepEqual(heavyFired, ["leap_takeoff_heavy", "leap_land_heavy"]);

  // 2. All 5 AI states map to distinct compact color-coded badges (EN + ZH)
  assert.equal(AI_TELEMETRY_STORAGE_KEY, "kai_mlbb_ai_telemetry_v1");
  const expected: [string, string, string, string][] = [
    ["HUNT", "HUNT", "獵殺", "ai-hunt"],
    ["PUSH", "PUSH", "推線", "ai-push"],
    ["OBJECTIVE", "OBJ", "目標", "ai-objective"],
    ["DEFEND", "DEF", "守塔", "ai-defend"],
    ["RETREAT", "RET", "撤退", "ai-retreat"],
  ];
  for (const [state, enCode, zhCode, cls] of expected) {
    const spec = getAiTelemetryBadge(state);
    assert.equal(spec.code, enCode);
    assert.equal(spec.zh, zhCode);
    assert.equal(spec.cssClass, cls);
    assert.equal(formatAiTelemetryLabel(state, "en"), enCode);
    assert.equal(formatAiTelemetryLabel(state, "zh"), zhCode);
  }

  // 3. Audio source contains rate-limited leap_takeoff & leap_land handlers
  const nodeFs = await import("node:fs");
  const nodePath = await import("node:path");
  const audioSrc = nodeFs.readFileSync(nodePath.join(process.cwd(), "src/legacy/audio.ts"), "utf8");
  assert.ok(audioSrc.includes('case "leap_takeoff":'), "audio.ts must implement leap_takeoff");
  assert.ok(audioSrc.includes('case "leap_land":'), "audio.ts must implement leap_land");
  assert.ok(audioSrc.includes("LEAP_SFX_COOLDOWN_MS = 90"), "audio.ts must rate-limit leap SFX");
});

test("v8.38.1 audit hardening: Fog/bush stealth pick gate, NaN resilience, locked structure exclusion, wall-slide & stall timeout", async () => {
  const { resetMouseControlState, isMouseTargetAlive } = await import("../src/modules/mouseControls");
  const nodeFs = await import("node:fs");
  const nodePath = await import("node:path");

  const fogRival: any = { id: 911, x: 2400, y: 1000, r: 26, hp: 900, respawnTimer: 0 };
  const bushRival: any = { id: 912, x: 1180, y: 1000, r: 26, hp: 900, respawnTimer: 0, inBush: true, stealthRevealT: 0 };
  const outerTw: any = { id: "et_outer", team: "enemy", x: 1500, y: 1000, r: 34, hp: 1500 };
  const innerTw: any = { id: "et_inner", team: "enemy", x: 1900, y: 1000, r: 34, hp: 1500, requires: "et_outer" };
  const rift: any = { id: "rift", x: 3400, y: 1000, r: 48, hp: 5000 };
  const state: any = {
    kai: { x: 1000, y: 1000, r: 20, hp: 1000, respawnTimer: 0, wardTimer: 0, stunTimer: 0 },
    enemyHeroes: [fogRival, bushRival],
    enemies: [],
    towers: [outerTw, innerTw],
    neutrals: [],
    secrets: [],
    rift,
    camera: { x: 600, y: 600, zoom: 1.0 },
  };
  const world: any = { W: 3840, H: 2160 };

  // H1: Fog of War & bush stealth must NOT be pickable without vision/ward
  assert.equal(pickEnemyAtWorldPoint(state, 2400, 1000, world), null, "Unseen rival in Fog of War must not be pickable");
  assert.equal(pickEnemyAtWorldPoint(state, 1180, 1000, world), null, "Stealthed rival in bush must not be pickable");
  bushRival.stealthRevealT = 1.5;
  assert.ok(pickEnemyAtWorldPoint(state, 1180, 1000, world)?.ref === bushRival, "Revealed bush rival must be pickable");
  bushRival.stealthRevealT = 0;
  state.kai.wardTimer = 4;
  assert.ok(pickEnemyAtWorldPoint(state, 2400, 1000, world)?.ref === fogRival, "Active ward vision reveals fog rival");
  state.kai.wardTimer = 0;

  // M3: Locked inner tower & locked Rift must NOT be pickable while outer tower stands
  assert.ok(pickEnemyAtWorldPoint(state, 1500, 1000, world)?.ref === outerTw, "Unlocked outer tower must be pickable");
  assert.equal(pickEnemyAtWorldPoint(state, 1900, 1000, world), null, "Locked inner tower must not be pickable");
  assert.equal(pickEnemyAtWorldPoint(state, 3400, 1000, world), null, "Locked Rift must not be pickable while enemy towers live");
  assert.equal(isMouseTargetAlive({ type: "rift", ref: rift, dist: 0, hitR: 60 }, state), false);
  outerTw.hp = 0;
  innerTw.hp = 0;
  assert.ok(pickEnemyAtWorldPoint(state, 3400, 1000, world)?.ref === rift, "Unlocked Rift must be pickable after all enemy towers fall");

  // M5: NaN / Infinity resilience
  const nanPt = screenLocalToWorld(Number.NaN, Number.POSITIVE_INFINITY, 0, Number.NaN, state, world, Number.NaN, false);
  assert.ok(Number.isFinite(nanPt.x) && Number.isFinite(nanPt.y), "screenLocalToWorld must never return NaN");
  assert.equal(pickEnemyAtWorldPoint(state, Number.NaN, 1000, world), null, "pickEnemyAtWorldPoint must reject NaN coords");

  // M1: Wall-blocked chase slides around wall instead of attacking air, and unreachable move clears on stall timeout
  const mc = ensureMouseControlState(state);
  const nearTarget = { type: "rival" as const, ref: { x: 1060, y: 1000, r: 24, hp: 500, respawnTimer: 0 }, dist: 60, hitR: 42 };
  mc.order = { type: "chase", target: nearTarget };
  const wallTerrain = {
    isBlockedByWall: (x1: number, y1: number, x2: number, y2: number) => Math.abs(y2 - y1) < 10 && x2 > x1,
  };
  const slideSteer = evaluateMouseOrder(state, false, wallTerrain, 0.016);
  assert.equal(slideSteer.shouldAttack, false, "Wall-blocked target must not trigger blind air swing");
  assert.ok(Math.abs(slideSteer.my) > 0.5, "Wall-blocked chase must steer tangentially around obstacle");

  mc.order = { type: "move", x: 1600, y: 1000 };
  mc.lastKx = state.kai.x;
  mc.lastKy = state.kai.y;
  mc.stallT = 0;
  evaluateMouseOrder(state, false, null, 0.25);
  assert.ok(mc.order !== null, "Move order stays active before stall threshold");
  evaluateMouseOrder(state, false, null, 0.25);
  assert.equal(mc.order, null, "Unreachable stalled move order must auto-clear after 0.45s");

  // H2: resetMouseControlState clears all transient WC3 mouse fields
  mc.order = { type: "move", x: 1500, y: 1000 };
  mc.armedSkill = "s1";
  mc.rightHeld = true;
  mc.hovered = nearTarget;
  resetMouseControlState(state);
  assert.equal(mc.order, null);
  assert.equal(mc.armedSkill, null);
  assert.equal(mc.rightHeld, false);
  assert.equal(mc.hovered, null);

  // H3, H5, H6, M2, M4, M6, M7 static regression guards
  const htmlSrc = nodeFs.readFileSync(nodePath.join(process.cwd(), "index.html"), "utf8");
  const cssSrc = ["01_tokens_and_core_hud.css", "02_dialogs_and_shop.css", "03_combat_banners_and_squad.css", "04_controls_and_mobile_ergonomics.css", "05_faction_lobby_and_modern_hud.css"].map((fn) => nodeFs.readFileSync(nodePath.join(process.cwd(), "src/css/partials", fn), "utf8")).join("\n");
  const simSrc = nodeFs.readFileSync(nodePath.join(process.cwd(), "src/modules/simTick.ts"), "utf8");
  const combatSrc = nodeFs.readFileSync(nodePath.join(process.cwd(), "src/modules/combatActions.ts"), "utf8");
  const dataSrc = ["assets.ts", "heroes.ts", "mapsAndModes.ts", "itemsAndSkills.ts", "i18n.ts"].map((fn) => nodeFs.readFileSync(nodePath.join(process.cwd(), "src/data", fn), "utf8")).join("\n");
  assert.ok(htmlSrc.includes('id="btn-orient-pause" type="button" class="btn-secondary span-2"'), "Pause menu btn-orient-pause must span 2 columns");
  assert.ok(cssSrc.includes(".skill-btn.is-armed"), "theme.css must define .skill-btn.is-armed");
  assert.ok(simSrc.includes("const kImmobilized = kFrozen || kStunned;"), "simTick.ts must gate Kai movement on stunTimer");
  assert.ok(combatSrc.includes("k.recallTimer = 0;"), "combatActions.ts must interrupt recall on basic attack");
  assert.ok(dataSrc.includes("Right-Click Move/Attack-Chase/Cancel") && dataSrc.includes("右鍵移動／鎖定追擊／取消施法"), "EN & ZH controls must document WC3 mouse controls");
});

test("v8.39.0: Stereo pan clamping, rate-limited Calm-safe touchdown haptics & post-match AI Tactics summary", async () => {
  const { computeStereoPan, triggerTouchdownHaptic, resetTouchdownHapticCooldown, syncLeapAudioTriggers, evaluateZJumpArc } = await import("../src/modules/leapPhysics");
  const { summarizeAiStateTelemetry } = await import("../src/modules/aiTelemetry");

  // 1. Stereo pan clamping [-0.85, +0.85] and NaN safety
  assert.equal(computeStereoPan(1000, 1000), 0);
  assert.equal(computeStereoPan(1280, 1000, 560), 0.5);
  assert.equal(computeStereoPan(2500, 1000, 560), 0.85, "Right pan must clamp at +0.85");
  assert.equal(computeStereoPan(-500, 1000, 560), -0.85, "Left pan must clamp at -0.85");
  assert.equal(computeStereoPan(NaN, 1000), 0, "Non-finite coordinates must return 0");

  // 2. syncLeapAudioTriggers forwards stereo pan to onSfx
  const captured: { name: string; pan?: number }[] = [];
  const u: Record<string, any> = {};
  syncLeapAudioTriggers(u, evaluateZJumpArc(0.25, 104, { touchdownAt: 0.72 }), {
    heavy: true,
    pan: -0.62,
    haptic: false,
    onSfx: (name, o) => captured.push({ name, pan: o?.pan }),
  });
  syncLeapAudioTriggers(u, evaluateZJumpArc(0.80, 104, { touchdownAt: 0.72 }), {
    heavy: true,
    pan: -0.62,
    haptic: false,
    onSfx: (name, o) => captured.push({ name, pan: o?.pan }),
  });
  assert.deepEqual(captured, [
    { name: "leap_takeoff_heavy", pan: -0.62 },
    { name: "leap_land_heavy", pan: -0.62 },
  ]);

  // 3. Touchdown haptics: Calm Mode / muted blocked, rate-limited >= 120ms, heavy vs light patterns
  resetTouchdownHapticCooldown();
  const patterns: (number | number[])[] = [];
  const fakeVib = (p: number | number[]) => { patterns.push(p); return true; };
  assert.equal(triggerTouchdownHaptic(true, { calmMode: true, nowMs: 1000, vibrateFn: fakeVib }), false);
  assert.equal(triggerTouchdownHaptic(true, { muted: true, nowMs: 1000, vibrateFn: fakeVib }), false);
  assert.equal(triggerTouchdownHaptic(true, { nowMs: 1000, vibrateFn: fakeVib }), true);
  assert.equal(triggerTouchdownHaptic(false, { nowMs: 1050, vibrateFn: fakeVib }), false, "Must rate-limit within 120ms");
  assert.equal(triggerTouchdownHaptic(false, { nowMs: 1150, vibrateFn: fakeVib }), true);
  assert.deepEqual(patterns, [[24, 18, 36], [16]]);

  // 4. Post-match AI Tactics summary rounds cleanly to 100% and sorts descending
  const summary = summarizeAiStateTelemetry({ HUNT: 41.2, PUSH: 33.7, OBJECTIVE: 15.1, DEFEND: 6.4, RETREAT: 3.6 });
  assert.equal(summary.entries.length, 5);
  assert.equal(summary.entries[0].state, "HUNT");
  assert.equal(summary.entries.reduce((a, e) => a + e.pct, 0), 100, "Percentages must sum cleanly to 100%");
  assert.equal(summarizeAiStateTelemetry({}).entries.length, 0);

  // 5. audio.ts implements StereoPanner routing
  const nodeFs = await import("node:fs");
  const nodePath = await import("node:path");
  const audioSrc = nodeFs.readFileSync(nodePath.join(process.cwd(), "src/legacy/audio.ts"), "utf8");
  assert.ok(audioSrc.includes("createStereoPanner"), "audio.ts must support StereoPannerNode");
});

// ============================================================================
// v8.39.1 Audit-Hardening Patch (14 HIGH + 8 MED fixes)
// ============================================================================
test("v8.39.1 (H3): SPECIAL_BOSS_RELIC apply/unapply restores exact lifesteal & speed without stat leak", async () => {
  const { SPECIAL_BOSS_RELIC } = await import("../src/modules/neutralBoss");
  // Hero with 0.35 lifesteal (above 0.30 cap boundary) and odd speed 237
  const hero: any = { atk: 120, maxHp: 1800, hp: 1800, speed: 237, lifesteal: 0.35 };
  SPECIAL_BOSS_RELIC.apply(hero);
  assert.equal(hero.lifesteal, 0.45, "Lifesteal should cap at 0.45");
  assert.equal(hero.hasSpecialRelic, true);
  SPECIAL_BOSS_RELIC.unapply(hero);
  assert.equal(hero.lifesteal, 0.35, "Unapply must restore exact pre-cap lifesteal 0.35 (no clipped leak)");
  assert.equal(hero.speed, 237, "Unapply must restore exact pre-buff speed 237 (no rounding drift)");
  assert.equal(hero.atk, 120);
  assert.equal(hero.maxHp, 1800);
  assert.equal(hero.hasSpecialRelic, false);
});

test("v8.39.1 (H9 + M6): duoCombo keybind registered & buildControlsHint includes WC3 mouse controls", async () => {
  const { DEFAULT_KEYBINDS, KEYBIND_GROUPS, buildControlsHint } = await import("../src/modules/keybinds");
  assert.equal(DEFAULT_KEYBINDS.duoCombo, "KeyF");
  const allActionIds = KEYBIND_GROUPS.flatMap((g) => g.actions.map((a) => a.id));
  assert.ok(allActionIds.includes("duoCombo"), "duoCombo must appear in KEYBIND_GROUPS");
  const hintEn = buildControlsHint(DEFAULT_KEYBINDS, "en");
  const hintZh = buildControlsHint(DEFAULT_KEYBINDS, "zh");
  assert.ok(hintEn.includes("Right-Click") && hintEn.includes("Duo"), "EN hint must document mouse & Duo");
  assert.ok(hintZh.includes("滑鼠") && hintZh.includes("合擊"), "ZH hint must document mouse & Duo");
});

test("v8.39.1 (H13): Map 3 & Map 4 objective pits sit on dryIslands clear of rapids", async () => {
  const nodeFs = await import("node:fs");
  const nodePath = await import("node:path");
  const terrainSrc = nodeFs.readFileSync(nodePath.join(process.cwd(), "src/legacy/terrain.ts"), "utf8");
  assert.ok(terrainSrc.includes("{ x: 2100, y: 335, r: 155 }"), "Map 3 RELIC_BOSS_PIT dryIsland missing");
  assert.ok(terrainSrc.includes("{ x: 1920, y: 695, r: 155 }"), "Map 4 RELIC_BOSS_PIT dryIsland missing");
  assert.ok(terrainSrc.includes("{ x: 1920, y: 1515, r: 175 }"), "Map 4 COLOSSUS_PIT / riverShrine dryIsland missing");
});

test("v8.39.1 (H1/H2/H4/H5/H6/H7/H8/H10/H11/H12): Static behavioral invariants for all audit fixes", async () => {
  const nodeFs = await import("node:fs");
  const nodePath = await import("node:path");
  const read = (p: string) => nodeFs.readFileSync(nodePath.join(process.cwd(), p), "utf8");

  const combatSrc = read("src/modules/combatActions.ts");
  assert.ok(combatSrc.includes("assignBossAggro"), "H1: neutral boss/lackey rival aggro helper required");
  assert.ok(combatSrc.includes("typeof ref.shield === \"number\" && ref.shield > 0"), "H4: damageTarget shield absorption required");
  assert.ok(combatSrc.includes('slot === "status_hex"'), "MED: silence must gate status_hex");

  const simSrc = read("src/modules/simTick.ts") + "\n" + read("src/modules/sim/simNeutralCamps.ts");
  assert.ok(simSrc.includes("} else if (!p.cosmetic) {"), "H5: enemy cosmetic projectile guard required");
  assert.ok(simSrc.includes("applyShieldedDamage(n.aggro") || simSrc.includes("campHpDmg"), "H4: neutral camp shield absorption required");

  const rivalSrc = read("src/modules/rivalAi.ts");
  assert.ok(rivalSrc.includes("SPECIAL_BOSS_RELIC.apply(rv)"), "H2: Parallel rival respawn must restore Heart of Sanctuary");
  assert.ok(!rivalSrc.includes('+${healSelf} Shield'), "H6: Clockwork S2 popup must not claim Shield when healing HP");

  const squadSrc = read("src/legacy/squad.ts");
  assert.ok(squadSrc.includes("_pendingUltPayload") && squadSrc.includes("p.ultAnimDur"), "H7: companion Ult must sync payload & divisor to touchdownAt");

  const engSrc = read("src/legacy/engine.ts");
  assert.ok(engSrc.includes("AUDIO.setCalmMode(v)"), "H8: setCalmMode must propagate mid-match to AUDIO");
  assert.ok(!engSrc.includes('ev.code === "KeyF"'), "H9: hardcoded KeyF listener must be removed");
  assert.ok(engSrc.includes("syncStartButtonLabel"), "M4: map picker must sync start button label");

  const ovSrc = read("src/modules/overlayRenderer.ts");
  const sortIdx = ovSrc.indexOf("drawList.sort((a, b) => a.y - b.y)");
  const nbIdx = ovSrc.indexOf("renderNeutralBoss(ctx");
  const wardIdx = ovSrc.indexOf("renderSpyWardsWorld(ctx");
  assert.ok(nbIdx > 0 && nbIdx < sortIdx, "H11: renderNeutralBoss must be pushed into drawList before sort");
  assert.ok(wardIdx > 0 && wardIdx < sortIdx, "H11: renderSpyWardsWorld must be pushed into drawList before sort");
  assert.ok(!ovSrc.includes("pixiRenderAdapter") && !ovSrc.includes("pixiGpuFrameActive"), "H12/v8.57.0: Pure Canvas 2D single-layer compositing keeps ground mandalas under Hero");

  const cssSrc = ["01_tokens_and_core_hud.css", "02_dialogs_and_shop.css", "03_combat_banners_and_squad.css", "04_controls_and_mobile_ergonomics.css", "05_faction_lobby_and_modern_hud.css"].map((fn) => read("src/css/partials/" + fn)).join("\n");
  assert.ok(/bottom:\s*calc\((?:25[4-9]|2[6-9]\d|[3-9]\d\d)px \+ env\(safe-area-inset-bottom, 0px\)\) !important;/.test(cssSrc), "H10: portrait Atelier FAB must clear utility-row (>=254px)");
  assert.ok(cssSrc.includes(".icon-btn-row:not(.hud-tools-open) #btn-lore"), "M2: force-landscape must allow hud-tools-open expansion");
  assert.ok(cssSrc.includes("boss-bar-ai-pill"), "M7: color-coded AI telemetry pills on 1v1-1v3 boss bars required");
});

test("v8.40.0: Exportable Match Telemetry JSON report schema, 100% AI Tactics Mix & CI workflow", async () => {
  const { buildMatchTelemetryReport } = await import("../src/modules/aiTelemetry");
  const nodeFs = await import("node:fs");
  const nodePath = await import("node:path");

  const report = buildMatchTelemetryReport(
    {
      time: 184.6,
      kaiKills: 6,
      rivalKills: 1,
      purifiedTotal: 42,
      minionsCleared: 40,
      lastHits: 28,
      towerDamageDealt: 7200,
      neutralsCleared: 3,
      secretsClaimed: 2,
      partnerAssists: 5,
      aiProfile: "auto_hunt",
      bossPurifications: { void: 2, frost: 1, solar: 0 },
      aiStateTime: { HUNT: 45, PUSH: 30, OBJECTIVE: 15, DEFEND: 7, RETREAT: 3 },
    },
    { victory: true, mapId: "royal_causeway_modular", modeKey: "4v7_grand", version: "8.40.0" }
  );

  assert.equal(report.schema, "kai-mlbb-telemetry/v1");
  assert.equal(report.version, "8.40.0");
  assert.equal(report.victory, true);
  assert.equal(report.mvpGrade, "S+");
  assert.equal(report.lastHitPct, 70);
  assert.deepEqual(report.bossPurifications, { void: 2, frost: 1 });
  assert.equal(report.aiProfile, "auto_hunt");
  const pctSum = report.aiTacticsMix.shares.reduce((acc, s) => acc + s.pct, 0);
  assert.equal(pctSum, 100, "AI Tactics Mix percentages must sum cleanly to 100%");
  assert.equal(report.aiTacticsMix.shares[0].state, "HUNT");

  const ciPath = nodePath.join(process.cwd(), ".github/workflows/ci.yml");
  assert.ok(nodeFs.existsSync(ciPath), ".github/workflows/ci.yml must exist");
  const ciTxt = nodeFs.readFileSync(ciPath, "utf8");
  assert.ok(ciTxt.includes("npx tsc --noEmit") && ciTxt.includes("npm test") && ciTxt.includes("npm run verify") && ciTxt.includes("sha256sum -c SHA256SUMS"));
});


// ============================================================================
// v8.41.0 4 Biome Guardians 3-Stage Heavy Elemental Floor Finisher Tests
// ============================================================================
test("v8.41.0 neutralBoss: all 4 Biome Guardians define distinct 3-stage floor finisher configs", () => {
  const maps = [
    { id: "royal_causeway_modular", effect: "lava", quad: 0 },
    { id: "sanctuary_valley_modular", effect: "roots", quad: 1 },
    { id: "luminous_mire_modular", effect: "spores", quad: 2 },
    { id: "sakura_shrine_modular", effect: "thunder", quad: 3 },
  ];
  for (const m of maps) {
    const prof = getBiomeGuardianProfile(m.id);
    assert.equal(prof.floorQuad, m.quad, `${m.id} floorQuad mismatch`);
    assert.equal(prof.finisher.effectType, m.effect, `${m.id} finisher effectType mismatch`);
    assert.ok(prof.finisher.hazardRadius >= 125, `${m.id} hazardRadius should be >= 125`);
    assert.ok(prof.finisher.dotAtkMult > 0, `${m.id} dotAtkMult should be > 0`);
    assert.ok(prof.finisher.label.en.length > 0 && prof.finisher.label.zh.length > 0, `${m.id} bilingual label required`);
    assert.ok(prof.finisher.hazardPopup.en.length > 0 && prof.finisher.hazardPopup.zh.length > 0, `${m.id} bilingual hazardPopup required`);
  }
});

test("v8.41.0 neutralBoss: 3rd slam triggers Stage 1 Telegraph -> Stage 2 Eruption -> Stage 3 active 3.0s Floor Hazard DoT & Roots", () => {
  const nb = createNeutralBossState({ x: 2560, y: 2320 }, 1.0, "sanctuary_valley_modular");
  nb.cracks = [];
  nb.lackies = [];
  nb.slamCount = 2; // Next slam is the 3rd slam -> 3-Stage Heavy Elemental Floor Finisher
  const dmgLog: number[] = [];
  const kai: any = { x: 2600, y: 2320, r: 24, hp: 1200, maxHp: 1200, respawnTimer: 0, slowTimer: 0, stunTimer: 0 };
  const safeAlly: any = { isPartner: true, x: 2950, y: 2320, r: 22, hp: 1000, maxHp: 1000, respawnTimer: 0, slowTimer: 0 };
  const S: any = { kai, rival: { respawnTimer: 10 }, parallelRivals: [], allyPartners: [safeAlly], neutralBoss: nb, camera: { shake: 0 }, towers: [] };
  const deps: any = {
    lang: "en",
    AUDIO: { sfx: () => {} },
    TERRAIN: { isBlockedByWall: () => false, resolveObstacles: () => {} },
    WORLD: { W: 5120, H: 2880 },
    applyDamageToKai: (dmg: number) => { dmgLog.push(dmg); kai.hp = Math.max(0, kai.hp - dmg); },
    applyDamageToAllyPartner: (p: any, dmg: number) => { p.hp = Math.max(0, p.hp - dmg); },
    addPopup: () => {},
    addShockwave: () => {},
    spawnParticles: () => {},
    showAnnouncer: () => {},
    grantSpecialRelic: () => true,
  };
  // Stage 1: Telegraph starts with 0.78s windup and finisherActive=true
  updateNeutralBoss(0.05, S, deps);
  assert.equal(nb.finisherActive, true, "Expected 3rd slam to activate Heavy Floor Finisher");
  assert.ok(((nb.slamWindupT ?? 0) || 0) > 0.7, "Expected 0.78s Stage-1 Finisher telegraph windup");
  assert.equal(dmgLog.length, 0, "No damage should apply during Stage-1 telegraph");

  // Stage 2: Eruption lands after 0.80s -> 1.35x primary hit + 3.0s active finisher hazard
  updateNeutralBoss(0.80, S, deps);
  assert.equal(dmgLog.length, 1, "Expected Stage-2 Eruption impact hit");
  assert.equal(dmgLog[0], Math.round(nb.atk * 1.35), "Expected 1.35x finisher eruption damage");
  const finCrack = (nb.cracks || []).find((c) => c.isFinisher);
  assert.ok(finCrack && finCrack.hazardActive, "Expected active Stage-3 finisher floor hazard");
  assert.equal(finCrack!.maxLife, 3.0, "Expected 3.0s Stage-3 floor hazard duration");
  assert.ok(kai.slowTimer > 0, "Expected Sylvan Treant Briar Roots to slow/bind Kai");

  // Stage 3: 0.55s later -> first active floor hazard DoT tick hits Kai inside zone, spares safeAlly outside
  kai.slowTimer = 0;
  updateNeutralBoss(0.55, S, deps);
  assert.equal(dmgLog.length, 2, "Expected Stage-3 active floor hazard 0.50s DoT tick");
  assert.ok(kai.slowTimer >= 0.7, "Expected Stage-3 Briar Roots tick to re-apply root slow");
  assert.equal(safeAlly.hp, 1000, "Ally outside hazard radius must take zero floor hazard damage");
});

test("v8.41.0 neutralBoss: Crimson Komainu Thunder Seal Stage-3 hazard triggers micro-stun on pulse #2", () => {
  const nb = createNeutralBossState({ x: 1920, y: 695 }, 1.0, "sakura_shrine_modular");
  nb.cracks = [{
    x: 1920, y: 720, r: 130, life: 3.0, maxLife: 3.0, seed: 1, color: "#fda4af",
    heavy: true, isFinisher: true, hazardActive: true, tickCd: 0.5, tickCount: 0, effectType: "thunder",
  }];
  nb.atkCd = 5.0; // isolate hazard ticks from regular melee
  const rival: any = { id: 99999, x: 1920, y: 725, r: 28, hp: 1200, maxHp: 1200, deaths: 0, respawnTimer: 0, slowTimer: 0, stunTimer: 0, freezeImmuneTimer: 0, statuses: {} };
  const S: any = {
    kai: { x: 400, y: 1000, r: 22, hp: 1000, maxHp: 1000, respawnTimer: 0 },
    rival, enemyHeroes: [rival], parallelRivals: [], allyPartners: [], neutralBoss: nb, camera: { shake: 0 }, towers: [],
  };
  const noop = () => {};
  const deps: any = {
    lang: "en", AUDIO: { sfx: noop }, TERRAIN: { isBlockedByWall: () => false, resolveObstacles: noop },
    WORLD: { W: 3840, H: 2160 }, applyDamageToKai: noop, addPopup: noop, addShockwave: noop, spawnParticles: noop, showAnnouncer: noop,
  };
  updateNeutralBoss(0.55, S, deps); // pulse #1
  assert.equal(rival.stunTimer, 0, "Pulse #1 should deal DoT without stun");
  assert.ok(rival.hp < 1200, "Pulse #1 should deal Thunder Seal DoT");
  updateNeutralBoss(0.55, S, deps); // pulse #2
  assert.ok(rival.stunTimer >= 0.30, "Pulse #2 of Thunder Seal should apply 0.35s micro-stun");
});


// === v8.41.0: True Per-Map Lazy Loading & 10-Second Pre-Battle Countdown ===
test("v8.41.0: True Per-Map Lazy Loading classifies map-scoped assets and unloads inactive maps on switch", () => {
  assert.equal(isMapExclusiveAssetKey("tileGrassMeadow"), false, "Base global tile must stay globally loaded");
  assert.equal(isMapExclusiveAssetKey("svCenterLotusIsland"), true, "Sanctuary Valley landmark must be lazy-loaded");
  assert.equal(isMapExclusiveAssetKey("lmCenterMangroveTemple"), true, "Luminous Mire landmark must be lazy-loaded");
  assert.equal(isMapExclusiveAssetKey("legoSakuraGrandCenterBridge"), true, "Sakura Shrine landmark must be lazy-loaded");
  assert.equal(isMapExclusiveAssetKey("obsidianWardenSheet"), true, "Biome Guardian sheet must be lazy-loaded");

  const fakeAssets: Record<string, string> = {};
  for (const mid of ["royal_causeway_modular", "sanctuary_valley_modular", "sakura_shrine_modular", "luminous_mire_modular"]) {
    for (const k of getMapScopedKeys(mid)) fakeAssets[k] = `./assets/webp/${k}.webp`;
  }
  const imgs: Record<string, any> = {};
  const makeFakeImg = () => ({ src: "", decoding: "", complete: true, naturalWidth: 512 } as unknown as HTMLImageElement);

  const loadSakura = loadMapExclusiveAssets("sakura_shrine_modular", imgs, fakeAssets, makeFakeImg);
  assert.ok(loadSakura.loadedKeys.length >= 20, `Expected Sakura to load >=20 scoped keys, got ${loadSakura.loadedKeys.length}`);
  assert.ok(loadSakura.skippedTotal >= 100, `Expected Sakura to skip >=100 inactive keys, got ${loadSakura.skippedTotal}`);
  assert.ok(Boolean(imgs.legoSakuraGrandCenterBridge), "Active Sakura landmark must be loaded");
  assert.equal(Boolean(imgs.lmCenterMangroveTemple), false, "Inactive Luminous Mire landmark must NOT be loaded");

  const statsSakura = getLazyLoaderStats("sakura_shrine_modular", imgs);
  assert.equal(statsSakura.activeMapId, "sakura_shrine_modular");
  assert.ok(statsSakura.savedVramMb > 40, `Expected >40 MB saved VRAM on Sakura, got ${statsSakura.savedVramMb}`);

  // Switch to Luminous Mire: Sakura-only keys must be unloaded and Mire keys loaded
  const loadMire = loadMapExclusiveAssets("luminous_mire_modular", imgs, fakeAssets, makeFakeImg);
  assert.ok(loadMire.unloadedKeys.includes("legoSakuraGrandCenterBridge"), "Switching maps must unload previous map-only assets");
  assert.equal(Boolean(imgs.legoSakuraGrandCenterBridge), false, "Unloaded Sakura key must be deleted from IMGS");
  assert.ok(Boolean(imgs.lmCenterMangroveTemple), "New active Luminous Mire landmark must be loaded");
});

test("v8.41.0: 10-Second Pre-Battle Countdown locks movement/actions until 0s then unlocks cleanly", () => {
  assert.equal(PRE_BATTLE_DURATION, 10);
  const st: { preBattleTimer?: number } = { preBattleTimer: PRE_BATTLE_DURATION };
  assert.equal(isPreBattleActive(st), true);
  assert.equal(canUnitMoveOrAct(st), false);
  assert.equal(getPreBattleSecondsLeft(st), 10);

  // Tick 3.2 seconds -> 6.8s remaining (ceil = 7s)
  const t1 = tickPreBattleCountdown(st, 3.2);
  assert.equal(t1.active, true);
  assert.equal(t1.secondsLeft, 7);
  assert.equal(t1.tickedSecond, true);
  assert.equal(t1.justFinished, false);
  assert.equal(canUnitMoveOrAct(st), false);

  // Tick 6.0 seconds -> 0.8s remaining (ceil = 1s)
  const t2 = tickPreBattleCountdown(st, 6.0);
  assert.equal(t2.active, true);
  assert.equal(t2.secondsLeft, 1);
  assert.equal(t2.justFinished, false);

  // Tick final 0.9 seconds -> 0s, justFinished = true, unlocked!
  const t3 = tickPreBattleCountdown(st, 0.9);
  assert.equal(t3.active, false);
  assert.equal(t3.secondsLeft, 0);
  assert.equal(t3.justFinished, true);
  assert.equal(isPreBattleActive(st), false);
  assert.equal(canUnitMoveOrAct(st), true);
});

test("v8.41.1: Pre-Battle Recommended Opener maps per hero and hides once owned or after gates open", () => {
  assert.equal(getRecommendedOpenerRelicId("kai"), "lotus_dew");
  assert.equal(getRecommendedOpenerRelicId("sage"), "lotus_dew");
  assert.equal(getRecommendedOpenerRelicId("ironwood"), "sunlit_cloak");
  assert.equal(getRecommendedOpenerRelicId("sunpetal"), "bamboo_staff");
  assert.equal(getRecommendedOpenerRelicId(undefined), "lotus_dew");

  const activeKai = { preBattleTimer: 8.5, heroKey: "kai" };
  assert.equal(shouldShowRecommendedOpener(activeKai, "lotus_dew", false), true);
  assert.equal(shouldShowRecommendedOpener(activeKai, "sunlit_cloak", false), false);
  assert.equal(shouldShowRecommendedOpener(activeKai, "lotus_dew", true), false, "Badge must hide once relic is owned");

  const activeIronwood = { preBattleTimer: 6.0, kai: { heroKey: "ironwood" } };
  assert.equal(shouldShowRecommendedOpener(activeIronwood, "sunlit_cloak", false), true);
  assert.equal(shouldShowRecommendedOpener(activeIronwood, "lotus_dew", false), false);

  const postCountdown = { preBattleTimer: 0, heroKey: "kai" };
  assert.equal(shouldShowRecommendedOpener(postCountdown, "lotus_dew", false), false, "Badge must hide once pre-battle countdown ends");
});

test("v8.42.0: Control Mode toggle normalizes, cycles, gates mouse/touch, and localizes badges", () => {
  assert.equal(normalizeControlMode(undefined), "hybrid");
  assert.equal(normalizeControlMode("invalid"), "hybrid");
  assert.equal(normalizeControlMode("wc3_mouse"), "wc3_mouse");
  assert.equal(normalizeControlMode("WC3"), "wc3_mouse");
  assert.equal(normalizeControlMode("touch"), "touch");
  assert.equal(normalizeControlMode("mobile"), "touch");

  assert.equal(cycleControlMode("hybrid"), "wc3_mouse");
  assert.equal(cycleControlMode("wc3_mouse"), "touch");
  assert.equal(cycleControlMode("touch"), "hybrid");

  assert.equal(isWc3MouseEnabled("hybrid"), true);
  assert.equal(isTouchJoystickEnabled("hybrid"), true);
  assert.equal(shouldArmSkillOnMouseClick("hybrid"), true);

  assert.equal(isWc3MouseEnabled("wc3_mouse"), true);
  assert.equal(isTouchJoystickEnabled("wc3_mouse"), false);
  assert.equal(shouldArmSkillOnMouseClick("wc3_mouse"), true);

  assert.equal(isWc3MouseEnabled("touch"), false);
  assert.equal(isTouchJoystickEnabled("touch"), true);
  assert.equal(shouldArmSkillOnMouseClick("touch"), false);

  assert.equal(getControlModeShortLabel("hybrid", "en"), "HYBRID");
  assert.equal(getControlModeShortLabel("wc3_mouse", "en"), "WC3 MOUSE");
  assert.equal(getControlModeShortLabel("touch", "en"), "TOUCH");
  assert.equal(getControlModeShortLabel("wc3_mouse", "zh"), "WC3 滑鼠");
  assert.equal(getControlModeBadgeLabel("touch", "zh"), "👆 觸控");
});

test("v8.42.0: 7-slice WC3 audit — velocity stall check, sage/sunpetal engage range, stealth break, locked structure & Atelier hitbox", () => {
  // 1. Hero engage ranges fix sage typo & ranged spacing
  assert.ok(getHeroBasicEngageRange("kai", 18, 20) <= 116);
  assert.ok(getHeroBasicEngageRange("sage", 18, 20) >= 240, "sage must use ranged engage range");
  assert.ok(getHeroBasicEngageRange("sunpetal", 18, 20) >= 340, "sunpetal must use marksman engage range");

  // 2. Velocity-based stall check: slow per-frame step at 120 FPS (1.0px in 0.008s = 125 px/s) must NOT stall
  const stMove: any = {
    kai: { x: 100, y: 100, r: 20, respawnTimer: 0, stunTimer: 0, statuses: {}, heroKey: "kai" },
    mouseCtrl: { order: { type: "move", x: 600, y: 100 }, hovered: null, worldX: 0, worldY: 0, hasCursor: false, rightHeld: false, armedSkill: null, armedInvSlot: null, ping: null, stallT: 0, lastKx: 99, lastKy: 100 },
  };
  for (let i = 0; i < 80; i++) {
    stMove.kai.x += 1.0; // 125 px/s at dt=0.008s
    const res = evaluateMouseOrder(stMove, false, null, 0.008);
    assert.ok(res.mx > 0, "120 FPS normal movement must never falsely trigger stall timeout");
  }

  // Stationary hero stalls & clears order after 0.45s
  for (let i = 0; i < 40; i++) {
    evaluateMouseOrder(stMove, false, null, 0.016);
  }
  assert.equal(stMove.mouseCtrl.order, null, "Unreachable stationary move order must clear after 0.45s");

  // 3. Stealth chase break when target enters unrevealed bush
  const target: any = { x: 400, y: 100, r: 22, hp: 500, respawnTimer: 0, inBush: true, stealthRevealT: 0 };
  const stStealth: any = {
    kai: { x: 100, y: 100, r: 20, respawnTimer: 0, stunTimer: 0, wardTimer: 0, statuses: {}, heroKey: "kai" },
    mouseCtrl: { order: { type: "chase", target: { type: "rival", ref: target, dist: 300, hitR: 40 } }, hovered: null, worldX: 0, worldY: 0, hasCursor: false, rightHeld: false, armedSkill: null, armedInvSlot: null, ping: null, stallT: 0, lastKx: 100, lastKy: 100 },
  };
  const stealthRes = evaluateMouseOrder(stStealth, false, null, 0.016);
  assert.equal(stealthRes.mx, 0);
  assert.equal(stStealth.mouseCtrl.order, null, "Chase order must break when enemy hides in unrevealed bush");

  // 4. Locked structure detection for right-click toast
  const stStruct: any = {
    towers: [
      { id: "e_outer", team: "enemy", x: 1200, y: 500, r: 34, hp: 2000 },
      { id: "e_inner", team: "enemy", x: 1600, y: 500, r: 34, hp: 2500, requires: "e_outer" },
    ],
    rift: { x: 2000, y: 500, r: 48, hp: 5000 },
  };
  assert.equal(getLockedStructureAtWorldPoint(stStruct, 1200, 500), null, "Unlocked outer tower must return null");
  assert.equal(getLockedStructureAtWorldPoint(stStruct, 1600, 500)?.type, "tower", "Locked inner tower must be detected");
  assert.equal(getLockedStructureAtWorldPoint(stStruct, 2000, 500)?.type, "rift", "Locked Rift must be detected");

  // 5. Atelier click zone matches both SHOP_ZONE and rendered courtyard halo
  const worldRc: any = { W: 3840, H: 2160, SHOP_ZONE: { x: 785, y: 790, r: 175 } };
  assert.equal(isPointInAtelierClickZone(785, 790, worldRc, "royal_causeway_modular"), true);
  assert.equal(isPointInAtelierClickZone(430, 1033, worldRc, "royal_causeway_modular"), true, "Courtyard halo click must open Atelier");
  assert.equal(isPointInAtelierClickZone(2200, 1200, worldRc, "royal_causeway_modular"), false);

  // 6. resetMouseControlState clears armedSkill & armedInvSlot
  const stArm: any = {
    mouseCtrl: { order: null, hovered: null, worldX: 0, worldY: 0, hasCursor: false, rightHeld: true, armedSkill: "spy_ward", armedInvSlot: 2, ping: null, stallT: 0.2 },
  };
  resetMouseControlState(stArm);
  assert.equal(stArm.mouseCtrl.armedSkill, null);
  assert.equal(stArm.mouseCtrl.armedInvSlot, null);
  assert.equal(stArm.mouseCtrl.rightHeld, false);
});

test("v8.43.0 combatBalance: symmetric comeback XP, shutdown vs anti-feed bounty, capped respawn & tower deficit aura", () => {
  assert.equal(computeComebackXpMult(5, 5), 1.0);
  assert.equal(computeComebackXpMult(4, 6), 1.36);
  assert.equal(computeComebackXpMult(2, 10), 1.75);
  assert.equal(computeComebackXpMult(8, 5), 0.76);
  assert.equal(computeComebackXpMult(15, 5), 0.55);

  const shutdown = computeKillBounty({ killerLevel: 4, victimLevel: 7, victimKillStreak: 3, victimDeathStreak: 0, baseShards: 115, baseXp: 140 });
  assert.equal(shutdown.isShutdown, true);
  assert.ok(shutdown.shutdownBonusShards >= 115 && shutdown.shutdownBonusShards <= 150);
  assert.ok(shutdown.xp > 140);

  const antiFeed = computeKillBounty({ killerLevel: 7, victimLevel: 4, victimKillStreak: 0, victimDeathStreak: 4, baseShards: 115, baseXp: 140 });
  assert.equal(antiFeed.isShutdown, false);
  assert.equal(antiFeed.feedMult, 0.55);
  assert.equal(antiFeed.shards, Math.round(115 * 0.55));
  assert.ok(antiFeed.xp < 140);

  assert.equal(computeRespawnSeconds({ deaths: 1, victimLevel: 1, avgOpponentLevel: 1, role: "rival" }), 10.0);
  assert.equal(computeRespawnSeconds({ deaths: 12, victimLevel: 10, avgOpponentLevel: 10, role: "kai" }), 18.0);
  assert.equal(computeRespawnSeconds({ deaths: 12, victimLevel: 10, avgOpponentLevel: 10, role: "rival" }), 22.0);
  assert.equal(computeRespawnSeconds({ deaths: 3, victimLevel: 3, avgOpponentLevel: 6, role: "kai" }), 9.4);

  const even = computeTowerDeficitAura(2, 2);
  assert.equal(even.allyDamageReduction, 0);
  assert.equal(even.allyPassiveShardMult, 1.0);
  const down2 = computeTowerDeficitAura(1, 3);
  assert.equal(down2.allyDamageReduction, 0.08);
  assert.equal(down2.allyPassiveShardMult, 1.15);
  const down3 = computeTowerDeficitAura(0, 3);
  assert.equal(down3.allyDamageReduction, 0.14);
  assert.equal(down3.allyPassiveShardMult, 1.25);
});

test("v8.43.0 squadCoordinator: ally focus-fire/tank-peel/support-triage & enemy rally/flank/artillery-peel", () => {
  const world = { W: 3840, H: 2160, LANE_Y: 1080, lanes: [560, 1600], RIFT: { x: 3455, y: 1080 } };
  const diver = { id: 99999, variantKey: "void", x: 1120, y: 1080, hp: 500, maxHp: 1380, respawnTimer: 0 };
  const artillery = { id: 99997, variantKey: "clockwork", x: 1350, y: 1100, hp: 400, maxHp: 1200, respawnTimer: 0 };
  const bruiser = { id: 99998, variantKey: "frost", x: 1500, y: 1120, hp: 1100, maxHp: 1200, respawnTimer: 0 };
  const bruiser2 = { id: 99996, variantKey: "solar", x: 1750, y: 980, hp: 1080, maxHp: 1200, respawnTimer: 0 };
  const kai = { x: 1000, y: 1080, hp: 700, maxHp: 1240, facing: 1, respawnTimer: 0 };
  const ironwood = { id: 88887, role: "tank", x: 1050, y: 1040, hp: 1600, maxHp: 1780, respawnTimer: 0 };
  const sage = { id: 88888, role: "support", x: 920, y: 1120, hp: 1200, maxHp: 1360, respawnTimer: 0 };
  const sunpetal = { id: 88886, role: "marksman", x: 1300, y: 1090, hp: 1100, maxHp: 1200, respawnTimer: 0 };

  const state: any = {
    kai,
    allyPartners: [sage, ironwood, sunpetal],
    enemyHeroes: [diver, artillery, bruiser, bruiser2],
    rival: diver,
    enemies: [],
    towers: [{ team: "enemy", x: 2400, y: 1080, hp: 4000 }],
    neutralBoss: { x: 1920, y: 700, hp: 2000, maxHp: 6900, respawnTimer: 0, altar: { active: false, x: 1920, y: 700 } },
  };

  const allyPlan = computeAllySquadPlan(state, world);
  assert.equal(allyPlan.focusTarget, diver);
  assert.equal(allyPlan.tankPeelTarget, diver);
  assert.ok(allyPlan.tankInterceptPos && allyPlan.tankInterceptPos.x > kai.x && allyPlan.tankInterceptPos.x < diver.x);
  assert.equal(allyPlan.supportHealTarget, kai);
  assert.equal(Object.keys(allyPlan.laneAssignments).length, 3);

  const enemyPlan = computeEnemySquadPlan(state, world);
  assert.ok(enemyPlan.focusTarget);
  assert.equal(enemyPlan.objectiveRallyIds.length, 2);
  assert.ok(enemyPlan.peelBoostByRivalId[bruiser.id]);
  assert.notEqual(enemyPlan.flankOffsetsByRivalId[diver.id], enemyPlan.flankOffsetsByRivalId[artillery.id]);

  const cached = updateSquadCoordination(state, world, 0.016);
  assert.ok(cached && state.squadPlan === cached);
});


test("v8.44.0: Item 2 keyboard press-aim-press keeps moving Kai while steering aim arrow", () => {
  const inputSrc = fs.readFileSync(path.resolve("src/modules/inputControls.ts"), "utf8");
  const simSrc = fs.readFileSync(path.resolve("src/modules/simTick.ts"), "utf8");
  const overlaySrc = ["src/modules/overlayRenderer.ts", "src/modules/render/renderPostLayer.ts"].map((p) => fs.readFileSync(path.resolve(p), "utf8")).join("\n");
  assert.ok(inputSrc.includes("toggleArmOrAimCast"), "inputControls must expose press-aim-press handler");
  assert.ok(inputSrc.includes('aimSource = "keyboard"'), "keyboard arming must set aimSource=keyboard");
  assert.ok(simSrc.includes("mc.kbAimX") && simSrc.includes("mc.kbAimY"), "simTick must update kbAimX/kbAimY while Kai keeps moving");
  assert.ok(overlaySrc.includes('mcVis.aimSource === "keyboard"'), "overlayRenderer must render aim arrow for keyboard-armed skills");
});

test("v8.44.0: Item 3 Ult painted VFX atlases wired for Hero Kai & Companions", () => {
  const choreoSrc = fs.readFileSync(path.resolve("src/modules/heroChoreography.ts"), "utf8");
  const combatSrc = fs.readFileSync(path.resolve("src/legacy/combat.ts"), "utf8");
  const overlaySrc = fs.readFileSync(path.resolve("src/modules/overlayRenderer.ts"), "utf8");
  assert.ok(choreoSrc.includes("kaiPaintedSlashes") && choreoSrc.includes("kaiTier3ImpactVfx"), "heroChoreography must layer painted VFX on Ult");
  assert.ok(combatSrc.includes("IMGS.kaiTier3ImpactVfx") && combatSrc.includes("IMGS.vfx"), "combat.ts Ult Act 2 must draw painted VFX");
  assert.ok(overlaySrc.includes("IMGS.companionVfx"), "overlayRenderer must layer CUSTOM_22 companion VFX on companion Ults");
});

test("v8.44.0: Item 4 Ult diagonal manga comic strip restored without v6.9.1 mobile crush", () => {
  const cssSrc = ["01_tokens_and_core_hud.css", "02_dialogs_and_shop.css", "03_combat_banners_and_squad.css", "04_controls_and_mobile_ergonomics.css", "05_faction_lobby_and_modern_hud.css"].map((fn) => fs.readFileSync(path.resolve("src/css/partials", fn), "utf8")).join("\n");
  const bannerSrc = fs.readFileSync(path.resolve("src/legacy/banners.ts"), "utf8");
  assert.ok(!cssSrc.includes("max-height: 44px !important"), "v6.9.1 44px pill crush must be removed");
  assert.ok(!cssSrc.includes(".ult-comic-banner .ult-comic-portrait {\n    width: 30px !important"), "v6.9.1 30px portrait crush must be removed");
  assert.ok(cssSrc.includes("z-index: 62;"), "Ult comic strip must sit above HUD at z-index 62");
  assert.ok(!bannerSrc.includes("isCompactMobileViewport() ? 1150 : 2000"), "Mobile Ult comic banner must not cut off at 1150ms");
});

test("v8.45.0: all 7 Bug Kings x 3 tiers (21 sheets) Attack16 keys exist in DATA.ASSETS", async () => {
  (globalThis as any).window = (globalThis as any).window || {};
  await import("../src/legacy/data");
  const assets = (globalThis as any).window.KaiMLBB?.DATA?.ASSETS || {};
  const bases = [
    "bugKing",
    "frostKing",
    "clockworkKing",
    "solarKing",
    "bugKingCaped",
    "venomKing",
    "stormKing",
  ];
  for (const base of bases) {
    for (const suf of ["", "T2", "T3"]) {
      const k = `${base}Attack16${suf}`;
      assert.ok(typeof assets[k] === "string" && assets[k].endsWith("_Attack16_4x4.webp"), `Missing or invalid asset key: ${k}`);
    }
  }
});

test("v8.46.4: Hero Kai T3 sky-lightning & floor-sparks strike point stays strictly in front of hero (0% overlap)", async () => {
  const { computeT3ForwardStrikePoint } = await import("../src/modules/heroChoreography");
  const kaiX = 1200;
  const kaiY = 800;
  const angles = [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4, Math.PI, (-3 * Math.PI) / 4, -Math.PI / 2, -Math.PI / 4];
  for (const ang of angles) {
    const facing = Math.cos(ang) < 0 ? -1 : 1;
    const pt = computeT3ForwardStrikePoint(kaiX, kaiY, ang, facing);
    const dx = Math.abs(pt.x - kaiX);
    if (pt.y > kaiY - 46) {
      assert.ok(dx >= 92, `Expected >=92px horizontal clearance for ang=${ang.toFixed(2)}, got dx=${dx.toFixed(1)}`);
    } else {
      assert.ok(pt.y <= kaiY - 46, `Expected strike above Kai head for upward ang=${ang.toFixed(2)}`);
    }
    assert.ok(pt.fwdSign === 1 || pt.fwdSign === -1, "fwdSign must be +/-1");
  }
  const rightPt = computeT3ForwardStrikePoint(kaiX, kaiY, 0, 1);
  assert.ok(rightPt.x >= kaiX + 120 && rightPt.fwdSign === 1, "Right-facing strike must be >=120px in front");
  const leftPt = computeT3ForwardStrikePoint(kaiX, kaiY, Math.PI, -1);
  assert.ok(leftPt.x <= kaiX - 120 && leftPt.fwdSign === -1, "Left-facing strike must be >=120px in front");
});

// ============================================================================
// v8.47.0 — Combo3 Sky-Lightning Thunder Snap SFX & Companion Action Polish
// ============================================================================
test("v8.47.0: combo3 touchdown emits dedicated combo3_thunder cue and audio.ts synthesizes noise+thunder", async () => {
  const { syncLeapAudioTriggers, evaluateZJumpArc } = await import("../src/modules/leapPhysics");
  const captured: { name: string; pan?: number }[] = [];
  const u: Record<string, any> = {};
  syncLeapAudioTriggers(u, evaluateZJumpArc(0.25, 76, { touchdownAt: 0.70 }), {
    heavy: false,
    pan: 0,
    haptic: false,
    landSfxName: "combo3_thunder",
    onSfx: (name, o) => captured.push({ name, pan: o?.pan }),
  });
  syncLeapAudioTriggers(u, evaluateZJumpArc(0.76, 76, { touchdownAt: 0.70 }), {
    heavy: false,
    pan: 0,
    haptic: false,
    landSfxName: "combo3_thunder",
    onSfx: (name, o) => captured.push({ name, pan: o?.pan }),
  });
  assert.deepEqual(captured, [
    { name: "leap_takeoff", pan: undefined },
    { name: "combo3_thunder", pan: undefined },
  ]);

  const audioSrc = fs.readFileSync(path.join(process.cwd(), "src/legacy/audio.ts"), "utf8");
  assert.ok(audioSrc.includes('case "combo3_thunder":'), "audio.ts must define combo3_thunder SFX");
  assert.ok(audioSrc.includes("function playNoiseBurst("), "audio.ts must provide playNoiseBurst helper");

  const ovSrc = fs.readFileSync(path.join(process.cwd(), "src/modules/overlayRenderer.ts"), "utf8");
  assert.ok(ovSrc.includes('landSfxName: kaiIsCombo3Choreo ? "combo3_thunder" : undefined'), "overlayRenderer must route combo3 touchdown to combo3_thunder");
});

test("v8.47.0: companionChoreography scaffolds distinct role action motion onto existing 16F sheets", async () => {
  const { evaluateCompanionMotion } = await import("../src/modules/companionChoreography");
  const base = {
    facing: 1,
    moving: false,
    moveRatio: 0,
    strideLift: 0,
    animT: 1.0,
    smoothRot: 0,
    attackAnimT: 0,
    castAnimT: 0,
    ultAnimT: 0,
    ultProg: 0,
    hitAnimT: 0,
    allyJump: null,
  };

  // Ironwood heavy shield bash: windup pull-back then strong forward lunge with afterimages
  const tankWindup = evaluateCompanionMotion({ ...base, role: "tank", attackAnimT: 0.32, attackDur: 0.36, atkRow: 0 });
  const tankStrike = evaluateCompanionMotion({ ...base, role: "tank", attackAnimT: 0.18, attackDur: 0.36, atkRow: 0 });
  assert.ok(tankWindup.offsetX < 0, "Ironwood must pull back during windup");
  assert.ok(tankStrike.offsetX > 10, "Ironwood must lunge forward during shield bash");
  assert.ok(tankStrike.ghostCount >= 1, "Ironwood cleave must emit momentum ghost");
  assert.equal(tankStrike.flourishKind, "ironwood_bash");

  // Sunpetal archer: bow-draw & recoil kickback opposite to facing
  const archKick = evaluateCompanionMotion({ ...base, role: "marksman", attackAnimT: 0.18, attackDur: 0.34, atkRow: 2 });
  assert.ok(archKick.offsetX < -4, "Sunpetal must recoil backward on arrow release");
  assert.equal(archKick.flourishKind, "sunpetal_release3");

  // Sage Lin: levitating lotus cast with staff flourish
  const sageCast = evaluateCompanionMotion({ ...base, role: "support", castAnimT: 0.15, castDur: 0.30 });
  assert.ok(sageCast.offsetY < -4, "Sage Lin must levitate gently during lotus cast");
  assert.equal(sageCast.flourishKind, "sage_cast");
  assert.equal(sageCast.ghostCount, 1);
});

test("v8.48.0: turnSmoothing thinEdgeTurnScaleX, angular-phase spin ghosts, and 80ms damped walk turns", async () => {
  const {
    TURN_EDGE_MIN,
    WALK_TURN_DURATION_SEC,
    thinEdgeTurnScaleX,
    computeSpinGhostPose,
    stepDampedWalkTurn,
    syncWalkTurnFacing,
  } = await import("../src/modules/turnSmoothing");
  const { evaluateChoreographyPose, turnScaleX } = await import("../src/modules/heroChoreography");
  const { evaluateCompanionMotion } = await import("../src/modules/companionChoreography");

  // 1. Thin-edge turnScaleX: 0.07 floor at 90/270 deg, exact +/-1 at 0/pi/2pi
  assert.equal(TURN_EDGE_MIN, 0.07);
  assert.equal(WALK_TURN_DURATION_SEC, 0.08);
  assert.ok(Math.abs(thinEdgeTurnScaleX(0, 1) - 1) < 1e-6);
  assert.ok(Math.abs(thinEdgeTurnScaleX(Math.PI, 1) + 1) < 1e-6);
  assert.ok(Math.abs(Math.abs(thinEdgeTurnScaleX(Math.PI / 2, 1)) - 0.07) < 0.005);
  assert.ok(Math.abs(Math.abs(thinEdgeTurnScaleX(Math.PI * 1.5, -1)) - 0.07) < 0.005);
  assert.equal(turnScaleX(Math.PI / 2, 1), thinEdgeTurnScaleX(Math.PI / 2, 1));
  assert.ok(Number.isFinite(thinEdgeTurnScaleX(Number.NaN, 1)));

  // 2. Angular-phase spin ghosts trail behind spinTheta with distinct widths & decaying alpha
  const g1 = computeSpinGhostPose(1.5, 1, 1, 0.36, 0.1);
  const g2 = computeSpinGhostPose(1.5, 1, 2, 0.36, 0.1);
  const g3 = computeSpinGhostPose(1.5, 1, 3, 0.36, 0.1);
  assert.ok(g1.gTheta < 1.5 && g2.gTheta < g1.gTheta && g3.gTheta < g2.gTheta);
  assert.ok(g1.alphaScale > g2.alphaScale && g2.alphaScale > g3.alphaScale);
  assert.notEqual(Math.round(g1.scaleX * 1000), Math.round(g3.scaleX * 1000));

  // 3. 80ms damped walk turns: instant first-frame lock, thin edge at 40ms, settled at 80ms
  const unit: Record<string, number> = {};
  const init = stepDampedWalkTurn(unit, 1, 0.016);
  assert.equal(init.scaleX, 1);
  assert.equal(init.flipX, false);
  assert.equal(init.turning, false);

  // Flip to -1 and advance 40ms (halfway -> crosses 0 at thin edge)
  const mid = stepDampedWalkTurn(unit, -1, 0.04);
  assert.equal(mid.turning, true);
  assert.ok(mid.scaleX <= 0.12 && mid.scaleX >= TURN_EDGE_MIN, `Expected thin edge at 40ms, got ${mid.scaleX}`);
  assert.ok(mid.scaleY > 1.02 && mid.scaleY <= 1.05);

  // Advance another 40ms (80ms total -> fully settled at -1)
  const done = stepDampedWalkTurn(unit, -1, 0.04);
  assert.equal(done.turning, false);
  assert.equal(done.scaleX, 1);
  assert.equal(done.scaleY, 1);
  assert.equal(done.flipX, true);

  // Rapid zig-zag reversal preserves continuity without snapping
  const zig1 = stepDampedWalkTurn(unit, 1, 0.02);
  assert.equal(zig1.turning, true);
  const zig2 = stepDampedWalkTurn(unit, -1, 0.02);
  assert.equal(zig2.turning, true);
  assert.ok(zig2.visualFacing < zig1.visualFacing);

  // syncWalkTurnFacing locks immediately after a spin choreography
  syncWalkTurnFacing(unit, 0.8);
  const synced = stepDampedWalkTurn(unit, 1, 0.016);
  assert.equal(synced.turning, false);
  assert.equal(synced.flipX, false);

  // 4. Hero & Companion spinning choreographies emit spinTheta while honoring Row 3 Col 2 ban
  const ultPose = evaluateChoreographyPose(
    { facing: 1, recallTimer: 0, choreo: { kind: "magic", skillSlot: "ult", t: 0.45, dur: 1.0, dir: 1, ang: 0, tier: 3 } },
    1.0
  );
  assert.ok(ultPose && typeof ultPose.spinTheta === "number" && ultPose.ghostCount === 3);

  const recallPose = evaluateChoreographyPose({ facing: -1, recallTimer: 1.2 }, 2.0);
  assert.ok(recallPose && typeof recallPose.spinTheta === "number" && !(recallPose.row === 3 && recallPose.col === 2));

  const compUlt = evaluateCompanionMotion({
    role: "marksman",
    facing: 1,
    moving: false,
    moveRatio: 0,
    strideLift: 0,
    animT: 1.0,
    smoothRot: 0,
    attackAnimT: 0,
    castAnimT: 0,
    ultAnimT: 0.3,
    ultProg: 0.37,
    hitAnimT: 0,
    allyJump: { z: 72, airborne: true, apexRatio: 0.9, shadowScale: 0.5, shadowAlpha: 0.5, landProgress: 0, touchdownBurstAlpha: 0, scaleX: 1, scaleY: 1 },
  });
  assert.ok(typeof compUlt.spinTheta === "number" && compUlt.ghostCount === 3);
});

test("v8.48.1 normal combo polish: Hit 2 pure-code 360° paper-turn, Hit 3 forward lightning clearance & Dojo in build", async () => {
  const { computeT3ForwardStrikePoint } = await import("../src/modules/heroChoreography");
  const nodeFs = await import("node:fs");
  const nodePath = await import("node:path");

  // 1. Hit 2 (combo2): 3-phase pure-code 360° airborne paper-turn
  const kai: any = { x: 1000, y: 1000, facing: 1, level: 9, items: [1, 2, 3, 4] };
  startChoreography(kai, "combo2", { dur: 0.42, ang: 0 });

  // Wind-up crouch (p = 0.07)
  kai.choreo.t = 0.42 * 0.07;
  const pWind = evaluateChoreographyPose(kai, 1.0);
  assert.ok(pWind && pWind.zHeight === 0 && pWind.scaleX > 1.0, "Hit 2 wind-up must stay grounded with slight crouch squash");

  // 90° razor-thin vertical edge (sp = 0.25 -> p = 0.14 + 0.18 = 0.32)
  kai.choreo.t = 0.42 * 0.32;
  const pEdge90 = evaluateChoreographyPose(kai, 1.1);
  assert.ok(
    pEdge90 && Math.abs(pEdge90.scaleX) <= 0.12 && (pEdge90.zHeight || 0) >= 20 && typeof pEdge90.spinTheta === "number",
    `Hit 2 90° edge expected |scaleX|<=0.12 and z>=20, got scaleX=${pEdge90?.scaleX}, z=${pEdge90?.zHeight}`
  );

  // 180° mid-air left-flip apex (sp = 0.50 -> p = 0.50)
  kai.choreo.t = 0.42 * 0.50;
  const pFlip180 = evaluateChoreographyPose(kai, 1.2);
  assert.ok(
    pFlip180 && pFlip180.scaleX < -0.95 && (pFlip180.zHeight || 0) >= 33 && (pFlip180.shadowScale || 1) < 0.7 && pFlip180.ghostCount === 2,
    `Hit 2 180° apex expected left flip scaleX<-0.95 & z>=33, got scaleX=${pFlip180?.scaleX}, z=${pFlip180?.zHeight}`
  );

  // 270° razor-thin vertical edge (sp = 0.75 -> p = 0.14 + 0.54 = 0.68)
  kai.choreo.t = 0.42 * 0.68;
  const pEdge270 = evaluateChoreographyPose(kai, 1.3);
  assert.ok(
    pEdge270 && Math.abs(pEdge270.scaleX) <= 0.12 && (pEdge270.zHeight || 0) >= 20,
    `Hit 2 270° edge expected |scaleX|<=0.12, got scaleX=${pEdge270?.scaleX}`
  );

  // Landing bounce (p = 0.93)
  kai.choreo.t = 0.42 * 0.93;
  const pLand = evaluateChoreographyPose(kai, 1.4);
  assert.ok(pLand && pLand.zHeight === 0 && pLand.scaleX > 0.95, "Hit 2 landing must return grounded facing right");

  // 2. Hit 3 (combo3): forward strike point sits strictly in front of Hero Kai (>= 92px clearance)
  const strikeR = computeT3ForwardStrikePoint(1000, 1000, 0, 1);
  assert.ok(strikeR.x - 1000 >= 92, `Right-facing Hit 3 strike must be >=92px ahead, got ${strikeR.x - 1000}`);
  const strikeL = computeT3ForwardStrikePoint(1000, 1000, Math.PI, -1);
  assert.ok(1000 - strikeL.x >= 92, `Left-facing Hit 3 strike must be >=92px ahead, got ${1000 - strikeL.x}`);

  // 3. Dojo is included in public/ with zero CDN links and relative ./assets/webp/ paths
  const dojoPath = nodePath.resolve("public/kai_animation_dojo.html");
  assert.ok(nodeFs.existsSync(dojoPath), "public/kai_animation_dojo.html must exist as part of the build");
  const dojoSrc = nodeFs.readFileSync(dojoPath, "utf8");
  assert.ok(!/https?:\/\//i.test(dojoSrc), "public/kai_animation_dojo.html must have zero CDN/http URLs");
  assert.ok(dojoSrc.includes("./assets/webp/CUSTOM_19_Kai_T1_Attack16_4x4.webp"), "Dojo must use relative ./assets/webp/ paths");
});

test("v8.48.2 Hit 3 Grand Thunder profiles: T1 thin yellow, T2 thicker gold, T3 blue+white+yellow storm", async () => {
  const { getCombo3ThunderProfile } = await import("../src/modules/heroChoreography");
  const t1 = getCombo3ThunderProfile(1);
  const t2 = getCombo3ThunderProfile(2);
  const t3 = getCombo3ThunderProfile(3);

  assert.ok(t1.trunkWidth < t2.trunkWidth && t2.trunkWidth < t3.trunkWidth, "Thunder thickness must escalate T1 < T2 < T3");
  assert.equal(t1.hasBluePlasma, false, "T1 thunder must be pure thin yellow (no blue)");
  assert.equal(t2.hasBluePlasma, false, "T2 thunder must be thicker golden-amber (no blue)");
  assert.equal(t3.hasBluePlasma, true, "T3 thunder must include electric blue plasma");
  assert.equal(t3.hasGoldBraid, true, "T3 thunder must include braided golden-yellow arcs");
  assert.equal(t3.coreColor, "#ffffff", "T3 thunder must have pure white hot core");
  assert.ok(t3.boltCount > t2.boltCount && t2.boltCount > t1.boltCount, "Bolt count must scale T1 < T2 < T3");
});

test("v8.49.0 companionChoreography: T1->T2->T3 visual tier escalation, 0% sprite overlap forward anchors & Companion Dojo in build", async () => {
  const {
    resolveCompanionVisualTier,
    computeCompanionForwardFxPoint,
    evaluateCompanionMotion,
  } = await import("../src/modules/companionChoreography");
  const nodeFs = await import("node:fs");
  const nodePath = await import("node:path");

  // 1. Tier mapping matches partnerUpgradeTier (0/1=T1, 2/3=T2, 4+=T3)
  assert.equal(resolveCompanionVisualTier(0), 1);
  assert.equal(resolveCompanionVisualTier(1), 1);
  assert.equal(resolveCompanionVisualTier(2), 2);
  assert.equal(resolveCompanionVisualTier(3), 2);
  assert.equal(resolveCompanionVisualTier(4), 3);
  assert.equal(resolveCompanionVisualTier(6), 3);

  // 2. Strict forward clearance (0% sprite overlap) for all 3 companions across Attack / Cast / Ult
  for (const dir of [1, -1]) {
    const atkPt = computeCompanionForwardFxPoint(500, 400, dir, "ironwood_bash");
    assert.ok((atkPt.x - 500) * dir >= 56, `Basic flourish must sit >=56px ahead (dir=${dir})`);
    const castPt = computeCompanionForwardFxPoint(500, 400, dir, "sage_cast");
    assert.ok((castPt.x - 500) * dir >= 96, `Skill Cast flourish must sit >=96px ahead (dir=${dir})`);
    const ultPt = computeCompanionForwardFxPoint(500, 400, dir, "sunpetal_ult");
    assert.ok((ultPt.x - 500) * dir >= 116, `Ult flourish must sit >=116px ahead (dir=${dir})`);
  }

  // 3. Ult choreography emits role-specific Ult flourishKind for all 3 companions
  const baseInp = {
    facing: 1, moving: false, moveRatio: 0, strideLift: 0, animT: 1.0, smoothRot: 0,
    attackAnimT: 0, castAnimT: 0, ultAnimT: 0.4, ultProg: 0.55, hitAnimT: 0, allyJump: null,
  };
  assert.equal(evaluateCompanionMotion({ ...baseInp, role: "support" }).flourishKind, "sage_ult");
  assert.equal(evaluateCompanionMotion({ ...baseInp, role: "tank" }).flourishKind, "ironwood_ult");
  assert.equal(evaluateCompanionMotion({ ...baseInp, role: "marksman" }).flourishKind, "sunpetal_ult");

  // 4. Standalone Companion Dojo exists in public/ with zero CDN links and relative ./assets/webp/ paths
  const dojoPath = nodePath.resolve("public/companion_animation_dojo.html");
  assert.ok(nodeFs.existsSync(dojoPath), "public/companion_animation_dojo.html must exist as part of the build");
  const dojoSrc = nodeFs.readFileSync(dojoPath, "utf8");
  assert.ok(!/https?:\/\//i.test(dojoSrc), "public/companion_animation_dojo.html must have zero CDN/http URLs");
  assert.ok(dojoSrc.includes("./assets/webp/CUSTOM_28C_Sage_Attack16_T3_4x4.webp"), "Dojo must load T3 Sage Lin via relative path");
  assert.ok(dojoSrc.includes("./assets/webp/CUSTOM_29C_Ironwood_Attack16_T3_4x4.webp"), "Dojo must load T3 Ironwood via relative path");
  assert.ok(dojoSrc.includes("./assets/webp/CUSTOM_30C_Sunpetal_Attack16_T3_4x4.webp"), "Dojo must load T3 Sunpetal via relative path");
});

test("v8.49.2 Sage Lin Kai-inspired distinct 3-beat combo: Hit 1 outward sweep, Hit 2 360° lotus paper-turn, Hit 3 celestial cascade", async () => {
  const { computeCompanionForwardFxPoint, evaluateCompanionMotion } = await import("../src/modules/companionChoreography");
  const base = {
    role: "support", facing: 1, moving: false, moveRatio: 0, strideLift: 0,
    animT: 1.0, smoothRot: 0, castAnimT: 0, ultAnimT: 0, ultProg: 0, hitAnimT: 0, allyJump: null,
  };

  // Hit 1 (atkRow=0): outward lotus staff sweep (sage_atk, 64px forward clearance)
  const h1 = evaluateCompanionMotion({ ...base, attackAnimT: 0.18, attackDur: 0.36, atkRow: 0 });
  assert.equal(h1.flourishKind, "sage_atk");
  assert.equal(computeCompanionForwardFxPoint(500, 500, 1, "sage_atk").clearanceX, 64);

  // Hit 2 (atkRow=1): Floating Lotus 360° Pure-Code Paper-Turn (90° razor edge & 180° float apex)
  const h2Edge = evaluateCompanionMotion({ ...base, attackAnimT: 0.44 * (1 - 0.31), attackDur: 0.44, atkRow: 1 });
  assert.equal(h2Edge.flourishKind, "sage_atk2");
  assert.ok(typeof h2Edge.spinTheta === "number" && h2Edge.scaleX <= 0.12 && (h2Edge.zHeight || 0) >= 16,
    `Sage Hit 2 90° edge expected scaleX<=0.12 & z>=16, got scaleX=${h2Edge.scaleX}, z=${h2Edge.zHeight}`);

  const h2Apex = evaluateCompanionMotion({ ...base, attackAnimT: 0.44 * 0.50, attackDur: 0.44, atkRow: 1 });
  assert.ok((h2Apex.zHeight || 0) >= 25 && (h2Apex.shadowScale || 1) < 0.75 && h2Apex.ghostCount === 2,
    `Sage Hit 2 180° apex expected z>=25 & shadowScale<0.75, got z=${h2Apex.zHeight}, shadow=${h2Apex.shadowScale}`);

  // Hit 3 (atkRow=2): 44px Levitating Lotus Ascent + 114px forward Celestial Cascade (0% overlap)
  const h3Apex = evaluateCompanionMotion({ ...base, attackAnimT: 0.54 * (1 - 0.33), attackDur: 0.54, atkRow: 2 });
  assert.equal(h3Apex.flourishKind, "sage_atk3");
  assert.ok((h3Apex.zHeight || 0) >= 42 && (h3Apex.shadowScale || 1) < 0.68,
    `Sage Hit 3 apex expected z>=42, got z=${h3Apex.zHeight}`);
  assert.equal(computeCompanionForwardFxPoint(500, 500, 1, "sage_atk3").clearanceX, 114);
});

test("v8.49.5: Sage Lin Hit 3 extended bubble hold + Ironwood 3-beat Bastion Tank combo (Hit 1 cleave, Hit 2 360° paper-turn, Hit 3 tectonic slam)", async () => {
  const { evaluateCompanionMotion, computeCompanionForwardFxPoint } = await import("../src/modules/companionChoreography");
  const nodeFs = await import("node:fs");
  const nodePath = await import("node:path");
  const base = {
    role: "tank" as const,
    facing: 1,
    moving: false,
    moveRatio: 0,
    strideLift: 0,
    animT: 1.0,
    smoothRot: 0,
    attackAnimT: 0,
    castAnimT: 0,
    ultAnimT: 0,
    ultProg: 0,
    hitAnimT: 0,
    allyJump: null,
  };

  // 1. Ironwood Hit 1 (atkRow 0 -> ironwood_bash, clearanceX = 68)
  const h1 = evaluateCompanionMotion({ ...base, attackAnimT: 0.18, attackDur: 0.36, atkRow: 0 });
  assert.equal(h1.flourishKind, "ironwood_bash");
  assert.equal(computeCompanionForwardFxPoint(1000, 1000, 1, "ironwood_bash").clearanceX, 68);

  // 2. Ironwood Hit 2 (atkRow 1 -> ironwood_bash2 pure-code 360° paper-turn at 90° razor edge)
  const h2Edge = evaluateCompanionMotion({ ...base, attackAnimT: 0.44 * (1 - 0.32), attackDur: 0.44, atkRow: 1 });
  assert.equal(h2Edge.flourishKind, "ironwood_bash2");
  assert.ok(typeof h2Edge.spinTheta === "number" && Math.abs(h2Edge.scaleX) <= 0.12 && (h2Edge.zHeight || 0) >= 14);
  assert.equal(h2Edge.ghostCount, 2);

  // 3. Ironwood Hit 3 (atkRow 2 -> ironwood_bash3 48px leaping tectonic slam strictly in front at +114px)
  const h3Leap = evaluateCompanionMotion({ ...base, attackAnimT: 0.62 * (1 - 0.22), attackDur: 0.62, atkRow: 2 });
  assert.equal(h3Leap.flourishKind, "ironwood_bash3");
  assert.ok((h3Leap.zHeight || 0) >= 40, `Expected Ironwood Hit 3 leap zHeight >= 40, got ${h3Leap.zHeight}`);
  assert.equal(computeCompanionForwardFxPoint(1000, 1000, 1, "ironwood_bash3").clearanceX, 114);

  // 4. Sage Lin Hit 3 extended bubble hold (ruptureAt = 0.58) synced in both engine and Dojo
  const compSrc = ["src/modules/companionChoreography.ts", "src/modules/choreography/companionTypes.ts", "src/modules/choreography/companionSageFx.ts", "src/modules/choreography/companionIronwoodFx.ts", "src/modules/choreography/companionSunpetalFx.ts"].map((p) => nodeFs.readFileSync(nodePath.resolve(p), "utf8")).join("\n");
  const dojoSrc = nodeFs.readFileSync(nodePath.resolve("public/companion_animation_dojo.html"), "utf8");
  assert.ok(compSrc.includes("const ruptureAt = 0.58;"), "companionChoreography.ts must hold Sage Lin Hit 3 bubble until 0.58");
  assert.ok(dojoSrc.includes("const ruptureAt = 0.58;"), "companion_animation_dojo.html must hold Sage Lin Hit 3 bubble until 0.58");
});

test("v8.49.6: Ironwood Hit 3 earth-element polish (crater turf plates, soil mound, roots & cel boulders) synced 1:1 in Dojo", async () => {
  const nodeFs = await import("node:fs");
  const nodePath = await import("node:path");
  const compSrc = ["src/modules/companionChoreography.ts", "src/modules/choreography/companionTypes.ts", "src/modules/choreography/companionSageFx.ts", "src/modules/choreography/companionIronwoodFx.ts", "src/modules/choreography/companionSunpetalFx.ts"].map((p) => nodeFs.readFileSync(nodePath.resolve(p), "utf8")).join("\n");
  const dojoSrc = nodeFs.readFileSync(nodePath.resolve("public/companion_animation_dojo.html"), "utf8");

  for (const marker of [
    "function drawEarthBoulderClod(",
    "Upturned Cel-Shaded Earthen Turf / Crust Plates",
    "Billowing Ochre-Clay Earth Dust Plumes",
    "Heaved Earthen Soil Mound & Ironwood Root-Vine Accents",
    "Tumbling Cel-Shaded Earth Boulders, Soil Clods",
  ]) {
    assert.ok(compSrc.includes(marker), `companionChoreography.ts must include '${marker}'`);
    assert.ok(dojoSrc.includes(marker), `companion_animation_dojo.html must stay 1:1 synced with '${marker}'`);
  }
  assert.ok(!/https?:\/\//i.test(dojoSrc), "public/companion_animation_dojo.html must have 0 CDN URLs");
});

test("v8.49.8 Sunpetal 3-beat Solar Marksman combo: Hit 1 360° vault paper-turn, Hit 2 piercing shot & Hit 3 Grand Crimson Arrow-Rain + Red Thunder", async () => {
  const { computeCompanionForwardFxPoint, evaluateCompanionMotion } = await import("../src/modules/companionChoreography");
  const nodeFs = await import("node:fs");
  const nodePath = await import("node:path");

  const baseInput = {
    role: "marksman",
    facing: 1,
    moving: false,
    moveRatio: 0,
    strideLift: 0,
    animT: 1.0,
    smoothRot: 0,
    castAnimT: 0,
    ultAnimT: 0,
    ultProg: 0,
    hitAnimT: 0,
    allyJump: null,
  };

  // Beat 1 (Hit 1 — swapped): sunpetal_release pure-code 360° vault paper-turn
  const p1Edge = evaluateCompanionMotion({ ...baseInput, atkRow: 0, attackDur: 0.44, attackAnimT: 0.44 * (1 - 0.305) });
  assert.equal(p1Edge.flourishKind, "sunpetal_release");
  assert.ok(typeof p1Edge.spinTheta === "number" && (p1Edge.zHeight || 0) >= 18 && p1Edge.scaleX <= 0.14, `Expected 90° thin edge on Sunpetal Hit 1, got scaleX=${p1Edge.scaleX}, z=${p1Edge.zHeight}`);

  const p1Apex = evaluateCompanionMotion({ ...baseInput, atkRow: 0, attackDur: 0.44, attackAnimT: 0.44 * (1 - 0.49) });
  assert.ok((p1Apex.zHeight || 0) >= 28 && (p1Apex.shadowScale || 1) < 0.72 && p1Apex.ghostCount === 2, `Expected 30px vault apex on Sunpetal Hit 1, got z=${p1Apex.zHeight}`);

  // Beat 2 (Hit 2 — swapped): sunpetal_release2 piercing sun-arrow shot with +64px forward clearance
  const p2 = evaluateCompanionMotion({ ...baseInput, atkRow: 1, attackDur: 0.34, attackAnimT: 0.34 * 0.55 });
  assert.equal(p2.flourishKind, "sunpetal_release2");
  assert.equal(computeCompanionForwardFxPoint(1000, 1000, 1, "sunpetal_release2").clearanceX, 64);

  // Beat 3 (Hit 3): sunpetal_release3 48px back-vault leap + Grand Crimson Arrow-Rain & Red Thunder strictly at +118px (0% overlap)
  const p3Apex = evaluateCompanionMotion({ ...baseInput, atkRow: 2, attackDur: 0.72, attackAnimT: 0.72 * (1 - 0.27) });
  assert.equal(p3Apex.flourishKind, "sunpetal_release3");
  assert.ok((p3Apex.zHeight || 0) >= 45 && (p3Apex.shadowScale || 1) <= 0.65, `Expected 48px vault apex on Sunpetal Hit 3, got z=${p3Apex.zHeight}`);
  const fwd3R = computeCompanionForwardFxPoint(1000, 1000, 1, "sunpetal_release3");
  const fwd3L = computeCompanionForwardFxPoint(1000, 1000, -1, "sunpetal_release3");
  assert.equal(fwd3R.clearanceX, 118);
  assert.equal(fwd3R.x, 1118);
  assert.equal(fwd3L.x, 882);

  // Verify 1:1 sync between engine and Companion Dojo for Grand Crimson Arrow-Rain & Red Thunder
  const compSrc = ["src/modules/companionChoreography.ts", "src/modules/choreography/companionTypes.ts", "src/modules/choreography/companionSageFx.ts", "src/modules/choreography/companionIronwoodFx.ts", "src/modules/choreography/companionSunpetalFx.ts"].map((p) => nodeFs.readFileSync(nodePath.resolve(p), "utf8")).join("\n");
  const dojoSrc = nodeFs.readFileSync(nodePath.resolve("public/companion_animation_dojo.html"), "utf8");
  for (const marker of [
    "function buildCrimsonLightningPath(",
    "function drawSunpetalCrimsonThunderBolt(",
    "function drawSunpetalRainingRedArrow(",
    "Grand Staggered Downpour of Crisp Cel-Shaded Red Arrow Darts",
    "Branching Crimson-Gold Floor Electricity Sparks",
  ]) {
    assert.ok(compSrc.includes(marker), `companionChoreography.ts must include '${marker}'`);
    assert.ok(dojoSrc.includes(marker), `companion_animation_dojo.html must stay 1:1 synced with '${marker}'`);
  }
});

test("v8.49.9 companion wiring: 1:1 Dojo timings, playable + AI partner choreography, shadow sync & dynamic atlas crops", async () => {
  const { COMPANION_DOJO_TIMINGS, getCompanionActionTimings, heroKeyToCompanionRole } = await import("../src/modules/companionChoreography");
  const nodeFs = await import("node:fs");
  const nodePath = await import("node:path");

  // 1. Exact 1:1 Dojo timing specs
  assert.deepEqual(COMPANION_DOJO_TIMINGS.support.atkDurs, [0.36, 0.44, 0.66]);
  assert.equal(COMPANION_DOJO_TIMINGS.support.castDur, 0.42);
  assert.equal(COMPANION_DOJO_TIMINGS.support.ultDur, 1.45);
  assert.deepEqual(COMPANION_DOJO_TIMINGS.tank.atkDurs, [0.36, 0.44, 0.62]);
  assert.equal(COMPANION_DOJO_TIMINGS.tank.castDur, 0.44);
  assert.equal(COMPANION_DOJO_TIMINGS.tank.ultDur, 1.55);
  assert.deepEqual(COMPANION_DOJO_TIMINGS.marksman.atkDurs, [0.44, 0.34, 0.72]);
  assert.equal(COMPANION_DOJO_TIMINGS.marksman.castDur, 0.44);
  assert.equal(COMPANION_DOJO_TIMINGS.marksman.ultDur, 1.50);

  assert.equal(heroKeyToCompanionRole("sage"), "support");
  assert.equal(heroKeyToCompanionRole("ironwood"), "tank");
  assert.equal(heroKeyToCompanionRole("sunpetal"), "marksman");
  assert.equal(heroKeyToCompanionRole("kai"), null);
  assert.equal(getCompanionActionTimings("support", 2).atkDur, 0.66);
  assert.equal(getCompanionActionTimings("tank", 2).atkDur, 0.62);
  assert.equal(getCompanionActionTimings("marksman", 0).atkDur, 0.44);
  assert.equal(getCompanionActionTimings("marksman", 2).atkDur, 0.72);

  // 2. AI partners (squad.ts) use Dojo timings, shadow shrinks on non-ult leaps, dynamic atlas crop
  const squadSrc = nodeFs.readFileSync(nodePath.resolve("src/legacy/squad.ts"), "utf8");
  assert.ok(squadSrc.includes("getCompanionActionTimings("), "squad.ts must use getCompanionActionTimings");
  assert.ok(!squadSrc.includes("drawImage(compVfx, 0, 0, 512, 512"), "squad.ts must not hardcode 512x512 crop for companionVfx");
  assert.ok(squadSrc.includes("compPose.shadowScale ?? 1"), "squad.ts must shrink shadow on non-ult leaps");
  assert.ok(squadSrc.indexOf("const compPose = evaluateCompanionMotion(") < squadSrc.indexOf("drawShadow(p.x, p.y + 12,"), "squad.ts must evaluate compPose before drawShadow");

  // 3. Playable companions (combatActions.ts + simTick.ts + overlayRenderer.ts) wire full kits while keeping Hero Kai untouched
  const caSrc = nodeFs.readFileSync(nodePath.resolve("src/modules/combatActions.ts"), "utf8");
  assert.ok(caSrc.includes("heroKeyToCompanionRole("), "combatActions.ts must branch on heroKeyToCompanionRole");
  assert.ok(caSrc.includes('heroStyle: "sunpetal", heroTier: kTier'), "Sunpetal S1 must carry heroTier: kTier");
  assert.ok(caSrc.includes('heroStyle: "sage", heroTier: kTier'), "Sage Lin S1 must carry heroTier: kTier");
  assert.ok(caSrc.includes('heroStyle: "ironwood", heroTier: kTier'), "Ironwood S1 must carry heroTier: kTier");

  const simSrc = nodeFs.readFileSync(nodePath.resolve("src/modules/simTick.ts"), "utf8");
  assert.ok(simSrc.includes("(k as any).ultAnimT = Math.max(0, ((k as any).ultAnimT || 0) - dt);"), "simTick.ts must tick playable companion ultAnimT");
  assert.ok(simSrc.includes("const _twU = getCompanionActionTimings("), "simTick.ts Co-op Twin-Ult must use Dojo ultDur");

  const ovSrc = ["src/modules/overlayRenderer.ts", "src/modules/render/renderPostLayer.ts"].map((p) => nodeFs.readFileSync(nodePath.resolve(p), "utf8")).join("\n");
  assert.ok(ovSrc.includes("const playerCompPose = (playerCompRole && playerCompTimings"), "overlayRenderer.ts must evaluate companionChoreography for playable companions");
  assert.ok(ovSrc.includes("renderCompanionActionFlourish(ctx, k.x + playerCompPose.offsetX"), "overlayRenderer.ts must render companion flourishes for playable companions");
  assert.ok(ovSrc.includes("IMGS.companionProjectiles.naturalWidth / 2"), "overlayRenderer.ts must use dynamic naturalWidth/2 crop for companionProjectiles");
});

test("v8.50.0 3-cluster audit fix: Royal Causeway 2048px bake/viewport/DPR, longer Ults (Kai+3 Companions), and playable companion ranged basic/S2/Ult dispatch", async () => {
  (globalThis as any).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ clearRect() {}, fillRect() {}, drawImage() {}, save() {}, restore() {}, translate() {}, scale() {}, beginPath() {}, arc() {}, fill() {}, stroke() {}, moveTo() {}, lineTo() {}, closePath() {}, createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) }) }) };
  const { MAX_TILEMAP_BAKE_DIM, getEffectiveBakeScale, getOrBakeTilemapCanvas, evictTilemapCache } = await import("../src/modules/tilemapEngine");
  const { KAI_ULT_ANIM_DUR } = await import("../src/modules/heroChoreography");
  const { COMPANION_DOJO_TIMINGS } = await import("../src/modules/companionChoreography");
  const nodeFs = await import("node:fs");
  const nodePath = await import("node:path");

  // Cluster 1: Royal Causeway <= 2048px bake + viewport/DPR self-healing
  assert.equal(MAX_TILEMAP_BAKE_DIM, 2048);
  assert.ok(getEffectiveBakeScale({ W: 3840, H: 2160, bakeScale: 0.65 }) * 3840 <= 2048 + 1e-6);
  evictTilemapCache("royal_causeway_modular");
  const bakedRc = getOrBakeTilemapCanvas("royal_causeway_modular", {});
  assert.ok(bakedRc && bakedRc.canvas.width <= 2048 && bakedRc.canvas.height <= 2048, `Royal Causeway bake must stay <=2048px, got ${bakedRc?.canvas.width}x${bakedRc?.canvas.height}`);
  assert.equal(bakedRc?.canvas.width, 2048);
  assert.equal(bakedRc?.canvas.height, 1152);
  const engSrc = nodeFs.readFileSync(nodePath.resolve("src/legacy/engine.ts"), "utf8");
  const ovSrc = nodeFs.readFileSync(nodePath.resolve("src/modules/overlayRenderer.ts"), "utf8");
  assert.ok(engSrc.includes("function getEffectiveDpr()") && engSrc.includes("const coverFloor = Math.max(vw / Math.max(1, WORLD.W), vh / Math.max(1, WORLD.H));"));
  assert.ok(ovSrc.includes("if (canvas.width !== targetBufW || canvas.height !== targetBufH)"));

  // Cluster 2: Longer Ult durations for Kai (1.35s) and all 3 Companions (1.45/1.55/1.50s), synced with both Dojos
  assert.equal(KAI_ULT_ANIM_DUR, 1.35);
  assert.equal(COMPANION_DOJO_TIMINGS.support.ultDur, 1.45);
  assert.equal(COMPANION_DOJO_TIMINGS.tank.ultDur, 1.55);
  assert.equal(COMPANION_DOJO_TIMINGS.marksman.ultDur, 1.50);
  const kaiDojoSrc = nodeFs.readFileSync(nodePath.resolve("public/kai_animation_dojo.html"), "utf8");
  const compDojoSrc = nodeFs.readFileSync(nodePath.resolve("public/companion_animation_dojo.html"), "utf8");
  assert.ok(kaiDojoSrc.includes('startChoreo("magic", 1.35, { skillSlot: "ult" });'));
  assert.ok(compDojoSrc.includes("ultDur: 1.45") && compDojoSrc.includes("ultDur: 1.55") && compDojoSrc.includes("ultDur: 1.50"));

  // Cluster 3: Playable companion ranged basic attacks, bespoke S2, and touchdown-synced Ult dispatch
  installWindowShim();
  const sfxPlayed: string[] = [];
  const makePlayableFixture = (heroKey: string) => {
    const enemy: any = { id: 77, x: 1290, y: 1000, r: 24, hp: 1000, maxHp: 1000, respawnTimer: 0, slowTimer: 0, stunTimer: 0, statuses: {} };
    const partner: any = { id: 88, x: 1050, y: 1000, r: 20, hp: 400, maxHp: 1000, mp: 0, shield: 0, respawnTimer: 0, cds: { ult: 99 }, statuses: { slow: { t: 2 } } };
    const kai: any = {
      heroKey, x: 1000, y: 1000, r: 20, hp: 600, maxHp: 1000, mp: 300, maxMp: 300,
      atk: 100, atkCd: 0, atkCdMult: 1, cdMult: 1, facing: 1, level: 8, items: [1, 2, 3, 4],
      passiveStacks: 0, respawnTimer: 0, shield: 0, statuses: { slow: { t: 2 } },
      cds: { s1: 0, s2: 0, ult: 0, spell: 0, statusHex: 0 },
      skillRanks: { s1: 2, s2: 2, ult: 2 },
    };
    const state: any = {
      time: 10, preBattleTimer: 0, kai, rival: enemy, enemyHeroes: [enemy],
      allyPartners: [partner], allies: [], enemies: [], towers: [], neutrals: [], secrets: [],
      rift: { x: 3345, y: 1080, r: 48, hp: 5000, maxHp: 5000 },
      projectiles: [], slashes: [], vfxBursts: [], elemBursts: [], camera: { shake: 0 },
    };
    const actions = createCombatActions({
      getState: () => state,
      getWorld: () => ({ W: 3840, H: 2160, RIFT: { x: 3345, y: 1080 } }),
      getLang: () => "en",
      getTargetLock: () => "nearest",
      getCalmMode: () => false,
      getSelectedStatusSkillId: () => "frost",
      getSelectedSpellId: () => "flash",
      AUDIO: { sfx: (name: string) => sfxPlayed.push(name) },
      TERRAIN: null,
      MANA_COST: { s1: 30, s2: 35, ult: 70 },
      STATUS_SKILLS: [],
      BATTLE_SPELLS: [],
      t: (k: string) => k,
      addPopup: () => {},
      addComicCallout: () => {},
      triggerComicEdge: () => {},
      addShockwave: () => {},
      spawnParticles: () => {},
      showAnnouncer: () => {},
      showUltComicBanner: () => {},
      addResonance: () => {},
      gainKaiXp: () => {},
      awardNearbyRivalsXp: () => {},
      updateShopUI: () => {},
      applyStatus: () => {},
      getEnemyTargetsInRange: (x: number, y: number, r: number) =>
        Math.hypot(enemy.x - x, enemy.y - y) <= r ? [{ type: "rival", ref: enemy, dist: Math.hypot(enemy.x - x, enemy.y - y) }] : [],
      findKaiTarget: (range: number) =>
        Math.hypot(enemy.x - kai.x, enemy.y - kai.y) <= range ? { type: "rival", ref: enemy, dist: Math.hypot(enemy.x - kai.x, enemy.y - kai.y) } : null,
      registerClashHit: () => {},
      finishMatch: () => {},
    } as any);
    return { state, kai, enemy, partner, actions };
  };

  // 3A. Sunpetal ranged basic attack at 290px fires ranged projectile (no melee lunge, no Kai slash)
  const sp = makePlayableFixture("sunpetal");
  sp.actions.castBasicAttack();
  assert.equal(sp.kai.x, 1000, "Ranged Sunpetal must not melee-lunge forward");
  assert.equal(sp.state.slashes.length, 0, "Ranged Sunpetal must not push Kai melee slash");
  assert.equal(sp.state.projectiles.length, 1, "Sunpetal basic attack must dispatch a ranged projectile");
  assert.equal(sp.state.projectiles[0].isBasic, true);
  assert.equal(sp.state.projectiles[0].heroStyle, "sunpetal");
  assert.equal(sp.state.projectiles[0].fromKai, true);

  // Sunpetal S2: evasive vault + haste + parting Dawnstar counter-arrow (no Kai s2PendingBloom)
  sp.actions.castSkill("s2");
  assert.equal(sp.kai.s2PendingBloom, null, "Sunpetal S2 must not use Kai bleed bloom");
  assert.ok((sp.kai.breezeTimer || 0) >= 2.0, "Sunpetal S2 must grant breeze haste");
  assert.equal(sp.state.projectiles.length, 2, "Sunpetal S2 must fire parting Dawnstar counter-arrow");

  // Sunpetal Ult: lengthened 1.50s animation + sunpetal_ult SFX + touchdown payload targeting enemy at 290px
  sp.actions.castSkill("ult");
  assert.equal(sp.kai.ultAnimT, 1.50);
  assert.equal(sp.kai._pendingCompUlt?.role, "marksman");
  assert.equal(sp.kai._pendingCompUlt?.tx, sp.enemy.x);
  assert.ok(sfxPlayed.includes("sunpetal_ult"));

  // 3B. Sage Lin ranged basic attack at 220px + Bamboo Blossom Aegis S2 + Grand Bodhi Ult
  const sg = makePlayableFixture("sage");
  sg.enemy.x = 1220;
  sg.actions.castBasicAttack();
  assert.equal(sg.kai.x, 1000, "Ranged Sage Lin must not melee-lunge forward");
  assert.equal(sg.state.projectiles.length, 1);
  assert.equal(sg.state.projectiles[0].heroStyle, "sage");
  assert.equal(sg.state.projectiles[0].isBasic, true);
  const prevHp = sg.kai.hp;
  sg.actions.castSkill("s2");
  assert.ok(sg.kai.hp > prevHp, "Sage Lin S2 must heal self");
  assert.ok(sg.partner.hp > 400 && sg.partner.shield > 0, "Sage Lin S2 must heal & shield nearby ally");
  assert.deepEqual(sg.kai.statuses, {}, "Sage Lin S2 must cleanse self debuffs");
  assert.equal(sg.kai.s2PendingBloom, null);
  sg.actions.castSkill("ult");
  assert.equal(sg.kai.ultAnimT, 1.45);
  assert.equal(sg.kai._pendingCompUlt?.role, "support");
  assert.ok(sfxPlayed.includes("sage_ult"));

  // 3C. Ironwood S2 Living Bark Bulwark + Ancient World-Tree Bastion Ult
  const iw = makePlayableFixture("ironwood");
  iw.actions.castSkill("s2");
  assert.ok(iw.kai.shield >= 400, "Ironwood S2 must grant heavy Living Bark Bulwark shield");
  assert.ok(iw.partner.shield > 0, "Ironwood S2 must share shield with nearby ally");
  assert.equal(iw.kai.s2PendingBloom?.heroKey, "ironwood");
  iw.actions.castSkill("ult");
  assert.equal(iw.kai.ultAnimT, 1.55);
  assert.equal(iw.kai._pendingCompUlt?.role, "tank");
  assert.ok(sfxPlayed.includes("ironwood_ult"));

  // 3D. Hero Kai Ult uses lengthened 1.35s choreography
  const hk = makePlayableFixture("kai");
  hk.actions.castSkill("ult");
  assert.equal(hk.kai.choreo?.dur, 1.35);
  assert.equal(hk.kai.castAnimT, 1.35);
});

test("v8.50.1 deep-audit hardening: 11 HIGH + top MED fixes (statusType, audio hit, fog NaN, hero HUD, rival blink/LOS, Dojo parity)", async () => {
  const { getHeroSkillLabels } = await import("../src/modules/hudHelpers");
  const { isPointInAllyVision, deploySpyWard, resetFogCache } = await import("../src/modules/fogAndWards");
  const { MODULAR_TILEMAPS } = await import("../src/modules/tilemapEngine");
  const nodeFs = await import("node:fs");
  const nodePath = await import("node:path");

  // 1. No unhandled statusType: "slow" in combatActions.ts
  const caSrc = nodeFs.readFileSync(nodePath.resolve("src/modules/combatActions.ts"), "utf8");
  assert.ok(!caSrc.includes('statusType: "slow"'), 'combatActions.ts must not set unhandled statusType: "slow"');
  assert.ok(caSrc.includes("k.dashTimer = 0; k.dashVx = 0; k.dashVy = 0; k.s2PendingBloom = null;"), "Flicker must clear active S2 dash/bloom");

  // 2. simTick.ts guards S1 Lotus Mark on p.fromKai
  const stSrc = nodeFs.readFileSync(nodePath.resolve("src/modules/simTick.ts"), "utf8");
  assert.ok(stSrc.includes('if (p.fromKai && p.skillSlot === "s1")'), "simTick.ts must guard S1 Lotus Mark on p.fromKai");

  // 3. audio.ts handles "hit" cue
  const auSrc = nodeFs.readFileSync(nodePath.resolve("src/legacy/audio.ts"), "utf8");
  assert.ok(auSrc.includes('case "hit":'), 'audio.ts must implement case "hit":');

  // 4. fogAndWards.ts NaN/Infinity safety
  resetFogCache();
  const mockState: any = { kai: { x: 400, y: 400, respawnTimer: 0, wardTimer: 0 }, wards: [], nextId: 1 };
  const mockWorld: any = { W: 3840, H: 2160 };
  assert.equal(isPointInAllyVision(Number.NaN, 400, mockState, mockWorld), false, "NaN coordinate must never be in ally vision");
  const w = deploySpyWard(mockState, "ally", Number.NaN, Number.POSITIVE_INFINITY, mockWorld);
  assert.ok(Number.isFinite(w.x) && Number.isFinite(w.y), "deploySpyWard must sanitize NaN/Infinity coordinates");

  // 5. Playable Companion HUD skill labels differ per heroKey (EN + ZH)
  const kaiSk = getHeroSkillLabels("kai", "en");
  const sageSk = getHeroSkillLabels("sage", "en");
  const ironSk = getHeroSkillLabels("ironwood", "en");
  const sunSk = getHeroSkillLabels("sunpetal", "en");
  assert.equal(new Set([kaiSk.s1.tag, sageSk.s1.tag, ironSk.s1.tag, sunSk.s1.tag]).size, 4, "All 4 playable heroes must have distinct S1 HUD tags");
  assert.equal(new Set([kaiSk.ult.name, sageSk.ult.name, ironSk.ult.name, sunSk.ult.name]).size, 4, "All 4 playable heroes must have distinct Ult names");

  // 6. Sakura Shrine bakeScale standardized to 2048/3840
  assert.ok(Math.abs(MODULAR_TILEMAPS.sakura_shrine_modular.bakeScale - 2048 / 3840) < 1e-6);

  // 7. Parallel Bug Kings resolveObstacles on S2 blinks & check wall LOS
  const raSrc = nodeFs.readFileSync(nodePath.resolve("src/modules/rivalAi.ts"), "utf8");
  assert.ok(raSrc.includes("const aimWallBlocked = Boolean(TERRAIN && targetUnit && TERRAIN.isBlockedByWall"), "Parallel rivals must check wall LOS");
  assert.ok((raSrc.match(/TERRAIN\.resolveObstacles\(rv, true,/g) || []).length >= 3, "frost/venom/storm S2 blinks must resolveObstacles");

  // 8. Both Dojos mirror leapPhysics gravityExp=0.78 and Companion Dojo wraps mobile topbar
  const kdSrc = nodeFs.readFileSync(nodePath.resolve("public/kai_animation_dojo.html"), "utf8");
  const cdSrc = nodeFs.readFileSync(nodePath.resolve("public/companion_animation_dojo.html"), "utf8");
  assert.ok(kdSrc.includes("const gExp = opts.gravityExp ?? 0.78;"), "Kai Dojo must match leapPhysics gravityExp 0.78");
  assert.ok(cdSrc.includes("const gExp = 0.78;") && cdSrc.includes("flex-wrap: wrap; align-items: center;"), "Companion Dojo must match leapPhysics & wrap mobile topbar");

  // 9. Desktop .ult-vs-badge z-index >= 64
  const cssSrc = ["01_tokens_and_core_hud.css", "02_dialogs_and_shop.css", "03_combat_banners_and_squad.css", "04_controls_and_mobile_ergonomics.css", "05_faction_lobby_and_modern_hud.css"].map((fn) => nodeFs.readFileSync(nodePath.join(process.cwd(), "src/css/partials", fn), "utf8")).join("\n");
  assert.ok(cssSrc.includes(".ult-vs-badge {\n  position: absolute;\n  top: 204px;\n  left: 50%;\n  transform: translate(-50%, -50%) rotate(-8deg);\n  z-index: 64;"));
});

test("v8.51.0: Playable Bug King, MP-draining 0-DMG 5s Flicker, zero-waste Kingdom Atelier & Master AI teamwork", async () => {
  const { getHeroSkillLabels } = await import("../src/modules/hudHelpers");
  const { getRecommendedOpenerRelicId } = await import("../src/modules/preBattle");
  const { computeEnemySquadPlan } = await import("../src/modules/squadCoordinator");
  const { createAtelierShop } = await import("../src/modules/atelierShop");
  const nodeFs = await import("node:fs");
  const nodePath = await import("node:path");

  // 1. Playable Bug King metadata, HUD labels, opener & Attack16/flipX wiring
  const dataSrc = ["assets.ts", "heroes.ts", "mapsAndModes.ts", "itemsAndSkills.ts", "i18n.ts"].map((fn) => nodeFs.readFileSync(nodePath.resolve("src/data", fn), "utf8")).join("\n");
  const ovSrc = nodeFs.readFileSync(nodePath.resolve("src/modules/overlayRenderer.ts"), "utf8");
  assert.ok(dataSrc.includes('key: "bug_king"') && dataSrc.includes('portraitKey: "portraitVoid"'), "data.ts must register Playable Bug King");
  assert.ok(ovSrc.includes('hBaseKey === "bugKing"'), "overlayRenderer.ts must wire bugKing Attack16 and native walk-flip");
  assert.equal(getRecommendedOpenerRelicId("bug_king"), "bamboo_staff");
  const bkEn = getHeroSkillLabels("bug_king", "en");
  const bkZh = getHeroSkillLabels("bug_king", "zh");
  assert.equal(bkEn.s1.tag, "Nova");
  assert.equal(bkEn.s2.tag, "Rift");
  assert.equal(bkEn.ult.tag, "Abyss");
  assert.equal(bkZh.s1.tag, "新星");

  // 2. Flicker Teleport: 45 MP drain, 0 DMG, 5s CD (blocks cast cleanly when MP < 45)
  installWindowShim();
  const enemyOnLanding: any = { id: 77, x: 1235, y: 1000, r: 24, hp: 500, maxHp: 500 };
  const state: any = {
    time: 20, running: true, paused: false, ended: false, resonance: 100,
    kai: {
      heroKey: "bug_king", level: 4, x: 1000, y: 1000, r: 24, hp: 1380, maxHp: 1380, mp: 30, maxMp: 290,
      atk: 60, atkCd: 0, atkCdMult: 1, cdMult: 1, facing: 1, shield: 0, shards: 1000,
      passiveStacks: 0, respawnTimer: 0, overdriveTimer: 0, dashTimer: 0, dashVx: 0, dashVy: 0,
      skillRanks: { s1: 1, s2: 1, ult: 1 }, cds: { s1: 0, s2: 0, ult: 0, spell: 0, regen: 0, statusHex: 0 },
      statuses: {}, items: [], relics: [], inventory: [null, null, null, null, null, null],
    },
    rival: { id: 99, x: 2500, y: 1000, hp: 1200, maxHp: 1200, respawnTimer: 0, statuses: {} },
    enemyHeroes: [], allyPartners: [], allies: [], enemies: [enemyOnLanding],
    towers: [{ id: "at1", team: "ally", x: 600, y: 1000, hp: 1000, maxHp: 1000 }],
    heart: { x: 300, y: 1000, hp: 5000, maxHp: 5000 },
    neutrals: [], secrets: [], projectiles: [], slashes: [], voidBursts: [], vfxBursts: [], elemBursts: [], statusBursts: [],
  };
  const noop = () => {};
  const ca = createCombatActions({
    getState: () => state,
    getWorld: () => ({ W: 3840, H: 2160, LANE_Y: 1000, lanes: [1000], HEART: state.heart, RIFT: { x: 3400, y: 1000 }, BUSHES: [] } as any),
    getLang: () => "en",
    getCalmMode: () => false,
    getSelectedStatusSkillId: () => "frost_slow",
    getSelectedSpellId: () => "flicker",
    AUDIO: { sfx: noop, ult: noop },
    TERRAIN: null,
    MANA_COST: { s1: 30, s2: 35, ult: 60 },
    STATUS_SKILLS: [],
    BATTLE_SPELLS: [{ id: "flicker", cd: 5, mpCost: 45 }],
    t: (k: string) => k,
    addPopup: noop, addComicCallout: noop, addShockwave: noop, spawnParticles: noop,
    showAnnouncer: noop, showUltComicBanner: noop, addResonance: noop, gainKaiXp: noop,
    awardNearbyRivalsXp: () => [], isKaiNear: () => true, updateShopUI: noop, applyStatus: noop,
    cleanseStatuses: noop, getEnemyTargetsInRange: () => [{ type: "enemy", ref: enemyOnLanding, dist: 0 }],
    findKaiTarget: () => null, registerClashHit: noop, finishMatch: noop,
  } as any);

  // Insufficient MP (30 < 45): must NOT blink or set cooldown
  ca.castSkill("spell", 1, 0);
  assert.equal(state.kai.x, 1000, "Flicker with <45 MP must not blink");
  assert.equal(state.kai.cds.spell, 0, "Flicker with <45 MP must not trigger cooldown");

  // Sufficient MP (200 >= 45): blinks +235px, drains 45 MP, 5s CD, 0 damage to enemy on landing
  state.kai.mp = 200;
  ca.castSkill("spell", 1, 0);
  assert.equal(state.kai.x, 1235, "Flicker must blink +235px");
  assert.equal(state.kai.mp, 155, "Flicker must drain 45 MP");
  assert.equal(state.kai.cds.spell, 5, "Flicker cooldown must be reduced to 5s");
  assert.equal(enemyOnLanding.hp, 500, "Flicker must deal strictly 0 damage");

  // Bug King S1 fires 3-spread Void Bolts & S2 grants Void Carapace shield
  ca.castSkill("s1", 1, 0);
  assert.equal(state.projectiles.length, 3, "Bug King S1 Void Nova must fire 3 Void Bolts");
  assert.equal(state.projectiles[0].heroStyle, "bug_king");
  ca.castSkill("s2", 1, 0);
  assert.ok(state.kai.shield >= 160 && (state.kai.s2PendingBloom as any)?.heroKey === "bug_king");

  // 3. Kingdom Atelier Shop: zero wasted shards when full HP / full Vanguard cap / full Elixir
  if (!(globalThis as any).document || typeof (globalThis as any).document.getElementById !== "function") { (globalThis as any).document = { getElementById: () => null }; }
  let spawnCalls = 0;
  const shop = createAtelierShop({
    getState: () => state,
    getWorld: () => ({ W: 3840, H: 2160, lanes: [1000], HEART: { x: 300, y: 1000 } }),
    getLang: () => "en",
    getActiveShopTab: () => "boosts",
    setActiveShopTab: noop,
    resetLastTs: noop,
    clearInputs: noop,
    AUDIO: { sfx: noop, setModalDucked: noop },
    ASSETS: { relics: "", skills: "" },
    RELICS: [], MYTHIC_RELICS: [], CONSUMABLES: [], SKILL_UPGRADES: [],
    KINGDOM_BOOSTS: [
      { id: "boost_towers", cost: 240, col: 0, row: 0, name: { en: "Lotus Tower Mend", zh: "" }, stat: { en: "", zh: "" } },
      { id: "boost_wave", cost: 210, col: 0, row: 1, name: { en: "Summon Golden Vanguard", zh: "" }, stat: { en: "", zh: "" } },
      { id: "boost_elixir", cost: 170, col: 0, row: 2, name: { en: "Pure Resonance Elixir", zh: "" }, stat: { en: "", zh: "" } },
    ],
    t: (k: string) => k,
    addPopup: noop, addShockwave: noop, spawnParticles: noop, addResonance: noop,
    spawnMinionWave: () => {
      spawnCalls++;
      if (state.allies.length >= 18) return 0;
      state.allies.push({ id: spawnCalls }, { id: spawnCalls + 100 }, { id: spawnCalls + 200 });
      return 3;
    },
    isKaiAtBaseShop: () => true,
  } as any);

  // Full towers & full elixir must spend 0 shards
  state.kai.shards = 1000;
  shop.buyKingdomBoost("boost_towers");
  assert.equal(state.kai.shards, 1000, "Lotus Tower Mend must not spend shards when all towers & Heart are full HP");
  state.kai.hp = state.kai.maxHp; state.kai.mp = state.kai.maxMp; state.resonance = 100;
  shop.buyKingdomBoost("boost_elixir");
  assert.equal(state.kai.shards, 1000, "Pure Resonance Elixir must not spend shards when HP/MP/Resonance are full");

  // Spamming Summon Golden Vanguard 10 times stops cleanly at 18/18 cap (6 valid buys = 18 minions, 4 blocked = 0 wasted shards!)
  state.kai.shards = 2100;
  for (let i = 0; i < 10; i++) shop.buyKingdomBoost("boost_wave");
  assert.equal(state.allies.length, 18, "Golden Vanguard must spawn up to 18 allies per lane");
  assert.equal(state.kai.shards, 2100 - 6 * 210, "Spam clicks past 18/18 cap must spend 0 extra shards");

  // 4. Master AI Teamwork Collaboration (860px focus-fire + retreat peel + 3-man objective rally)
  const lowRv = { id: 1, x: 1400, y: 1000, hp: 300, maxHp: 1200, respawnTimer: 0, retreating: true };
  const peelerRv = { id: 2, x: 1900, y: 1000, hp: 1100, maxHp: 1200, respawnTimer: 0, retreating: false };
  const allyRv3 = { id: 3, x: 2050, y: 1020, hp: 1150, maxHp: 1200, respawnTimer: 0, retreating: false };
  const allyRv4 = { id: 4, x: 2100, y: 980, hp: 1150, maxHp: 1200, respawnTimer: 0, retreating: false };
  const masterPlan = computeEnemySquadPlan({
    diffId: "master",
    kai: { x: 1250, y: 1000, hp: 600, maxHp: 1200, respawnTimer: 0 },
    enemyHeroes: [lowRv, peelerRv, allyRv3, allyRv4],
    allyPartners: [],
    towers: [],
    neutralBoss: { x: 1920, y: 695, hp: 2000, maxHp: 6900, respawnTimer: 0, altar: { active: true, x: 1920, y: 695 } },
  }, { RIFT: { x: 3400, y: 1000 } }, "master");
  assert.ok(masterPlan.focusTarget?.type === "kai", "Master AI must coordinate focus-fire up to 860px");
  assert.ok(masterPlan.peelBoostByRivalId[2]?.attackerType === "kai", "Master AI must assign healthy teammate to peel for retreating Bug King");
  assert.equal(masterPlan.objectiveRallyIds.length, 3, "Master AI must rally up to 3 healthy Bug Kings on active objectives");
});

test("v8.52.0 two-faction team play: choosing Bug King puts player on Bug King Team (Right Base, Void allies vs Sanctuary Heroes)", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const engSrc = ["src/legacy/engine.ts", "src/modules/worldFactory.ts"].map((p) => fs.readFileSync(path.resolve(p), "utf8")).join("\n");
  const sqSrc = fs.readFileSync(path.resolve("src/legacy/squad.ts"), "utf8");
  const ovSrc = ["src/modules/overlayRenderer.ts", "src/modules/render/renderPostLayer.ts", "src/modules/render/renderBugKingVfx.ts"].map((p) => fs.readFileSync(path.resolve(p), "utf8")).join("\n");
  const hudSrc = fs.readFileSync(path.resolve("src/modules/hudSync.ts"), "utf8");
  const simSrc = fs.readFileSync(path.resolve("src/modules/simTick.ts"), "utf8");

  assert.ok(engSrc.includes("function buildWorldForFaction(mapId: string, heroKey: string)"), "engine.ts must define buildWorldForFaction");
  assert.ok(engSrc.includes("structuredClone(baseMap.ENEMY_TOWERS || [])"), "Bug King team must swap to right-side Void towers");
  assert.ok(engSrc.includes('playerFaction: isVoidTeam ? "void" : "hero"'), "State must track playerFaction");
  assert.ok(engSrc.includes("function createSanctuaryParallelRival("), "Bug King team must face Sanctuary Heroes (Hero Kai, Sage, Ironwood, Sunpetal)");
  assert.ok(engSrc.includes("Right Base") && engSrc.includes("Void Bug Kings"), "Start screen must clearly indicate Void Bug Kings Right Base");

  assert.ok(sqSrc.includes('const isVoidTeam = excludedHeroKey === "bug_king" || (WORLD && WORLD.PLAYER_FACTION === "void");'), "squad.ts must spawn Parallel Bug King teammates for Bug King Team");
  assert.ok(sqSrc.includes('isVoidKing: true'), "Void team partner archetypes must be tagged isVoidKing");
  assert.ok(ovSrc.includes('const _hVoid = deps.getState()!.playerFaction === "void"'), "overlayRenderer must swap nexus sprites for Bug King Team");
  assert.ok(ovSrc.includes('const rvIsSanctuary = Boolean((rv as any).isSanctuaryHero)'), "overlayRenderer must render Hero Kai rival for Bug King Team");
  assert.ok(hudSrc.includes('const isVoidHud = deps.getState()!.playerFaction === "void"'), "hudSync must show Bug King vs Hero Kai & Heart HP for Bug King Team");
  assert.ok(simSrc.includes("deps.getWorld().ADV_DIR"), "simTick must use direction-aware ADV_DIR for respawns and minion marching");
});

test("v8.53.0 revamped two-faction start menu & all 6 Parallel Bug Kings playable", async () => {
  const fs = await import("node:fs");
  const { getHeroSkillLabels } = await import("../src/modules/hudHelpers");
  const path = await import("node:path");
  const dataSrc = ["assets.ts", "heroes.ts", "mapsAndModes.ts", "itemsAndSkills.ts", "i18n.ts"].map((fn) => fs.readFileSync(path.resolve("src/data", fn), "utf8")).join("\n");
  const engSrc = ["src/legacy/engine.ts", "src/modules/worldFactory.ts"].map((p) => fs.readFileSync(path.resolve(p), "utf8")).join("\n");
  const sqSrc = fs.readFileSync(path.resolve("src/legacy/squad.ts"), "utf8");
  const htmlSrc = fs.readFileSync(path.resolve("index.html"), "utf8");
  const cssSrc = ["01_tokens_and_core_hud.css", "02_dialogs_and_shop.css", "03_combat_banners_and_squad.css", "04_controls_and_mobile_ergonomics.css", "05_faction_lobby_and_modern_hud.css"].map((fn) => fs.readFileSync(path.resolve("src/css/partials", fn), "utf8")).join("\n");
  const ovSrc = ["src/modules/overlayRenderer.ts", "src/modules/render/renderPostLayer.ts", "src/modules/render/renderBugKingVfx.ts"].map((p) => fs.readFileSync(path.resolve(p), "utf8")).join("\n");
  const banSrc = fs.readFileSync(path.resolve("src/legacy/banners.ts"), "utf8");

  const parallelKeys = ["frost_king", "clockwork_king", "solar_king", "phantom_king", "venom_king", "storm_king"];
  for (const pk of parallelKeys) {
    assert.ok(dataSrc.includes(`key: "${pk}"`), `data.ts must register playable ${pk}`);
    assert.ok(getRecommendedOpenerRelicId(pk).length > 0, `preBattle must return opener relic for ${pk}`);
    const en = getHeroSkillLabels(pk, "en");
    const zh = getHeroSkillLabels(pk, "zh");
    assert.ok(en.s1.name && en.s2.name && en.ult.name && en.attack.name, `EN skill labels required for ${pk}`);
    assert.ok(zh.s1.name && zh.s2.name && zh.ult.name && zh.attack.name, `ZH skill labels required for ${pk}`);
  }

  // Start menu two-faction switcher & matchup strip
  assert.ok(htmlSrc.includes('id="faction-switcher"'), "index.html must include #faction-switcher");
  assert.ok(htmlSrc.includes('id="faction-matchup-strip"'), "index.html must include #faction-matchup-strip");
  assert.ok(cssSrc.includes('#start-dialog[data-faction="void"]'), "theme.css must style Void faction start dialog theme");
  assert.ok(engSrc.includes('heroKey.endsWith("_king")'), "engine.ts isVoidFactionHero must match all 6 Parallel Bug Kings");
  assert.ok(sqSrc.includes('key: "bug_king"'), "squad.ts must include bug_king archetype for Void AI partner");
  assert.ok(banSrc.includes("PLAYABLE_ULT_ALIAS"), "banners.ts must normalize playable Void King keys for Ult comic cut-ins");
  assert.ok(ovSrc.includes('hBaseKey === "frostKing"') && ovSrc.includes('hBaseKey === "stormKing"'), "overlayRenderer must wire Attack16 sheets for all 6 Parallel Bug Kings");

  // CombatActions runtime dispatch for Frost King & Storm King
  installWindowShim();
  const noop = () => {};
  for (const [hKey, expectedProj] of [["frost_king", "frost"], ["storm_king", "storm"]] as const) {
    const ultBanners: string[] = [];
    const state: any = {
      time: 20, running: true, paused: false, ended: false, resonance: 100,
      kai: {
        heroKey: hKey, level: 4, x: 1000, y: 1000, r: 24, hp: 1260, maxHp: 1260, mp: 300, maxMp: 300,
        atk: 58, atkCd: 0, atkCdMult: 1, cdMult: 1, facing: -1, shield: 0, shards: 1000,
        passiveStacks: 0, respawnTimer: 0, overdriveTimer: 0, dashTimer: 0, dashVx: 0, dashVy: 0,
        skillRanks: { s1: 1, s2: 1, ult: 1 }, cds: { s1: 0, s2: 0, ult: 0, spell: 0, regen: 0, statusHex: 0 },
        statuses: {}, items: [], relics: [], inventory: [null, null, null, null, null, null],
      },
      rival: { id: 99, x: 880, y: 1000, r: 24, hp: 1500, maxHp: 1500, respawnTimer: 0, statuses: {}, ultCd: 10, mp: 100 },
      enemyHeroes: [], allyPartners: [], allies: [], enemies: [],
      towers: [], heart: { x: 3455, y: 1075, r: 74, hp: 7200, maxHp: 7200 }, rift: { x: 410, y: 1085, r: 76, hp: 7200, maxHp: 7200 },
      neutrals: [], secrets: [], projectiles: [], slashes: [], voidBursts: [], vfxBursts: [], elemBursts: [], statusBursts: [],
    };
    state.enemyHeroes = [state.rival];
    const ca = createCombatActions({
      getState: () => state,
      getWorld: () => ({ W: 3840, H: 2160, LANE_Y: 1080, lanes: [1080], HEART: state.heart, RIFT: state.rift, BUSHES: [] } as any),
      getLang: () => "en",
      getCalmMode: () => false,
      getSelectedStatusSkillId: () => "frost_slow",
      getSelectedSpellId: () => "flicker",
      AUDIO: { sfx: noop, ult: noop },
      TERRAIN: null,
      MANA_COST: { s1: 40, s2: 50, ult: 100 },
      STATUS_SKILLS: [],
      BATTLE_SPELLS: [{ id: "flicker", cd: 5, mpCost: 45 }],
      t: (k: string) => k,
      addPopup: noop, addComicCallout: noop, addShockwave: noop, spawnParticles: noop,
      showAnnouncer: noop, showUltComicBanner: (who: string) => ultBanners.push(who),
      addResonance: noop, gainKaiXp: noop, awardNearbyRivalsXp: () => [], isKaiNear: () => true,
      updateShopUI: noop, applyStatus: noop, cleanseStatuses: noop,
      getEnemyTargetsInRange: () => [], findKaiTarget: () => null,
      registerClashHit: noop, finishMatch: noop, triggerComicEdge: noop,
    } as any);
    ca.castSkill("s1");
    assert.equal(state.projectiles.length, 3, `${hKey} S1 must fire 3 spread bolts`);
    assert.equal(state.projectiles[0].kingProjStyle, expectedProj, `${hKey} S1 must use ${expectedProj} projectile style`);
    ca.castSkill("s2");
    assert.ok(state.kai.shield >= 150 && (state.kai.s2PendingBloom as any)?.heroKey === hKey, `${hKey} S2 must grant shield and set s2PendingBloom`);
    ca.castSkill("ult");
    assert.ok(ultBanners.includes(hKey), `${hKey} Ult must trigger comic cut-in banner`);
  }
});

test("v8.54.0: Void Atelier click-zone uses East SHOP_ZONE and Bug King engage ranges honor atkRange", () => {
  const voidWorld: any = {
    W: 3840, H: 2160, ADV_DIR: -1, PLAYER_FACTION: "void",
    SHOP_ZONE: { x: 3315, y: 965, r: 175 },
  };
  assert.equal(isPointInAtelierClickZone(3315, 965, voidWorld, "royal_causeway_modular"), true, "Void East SHOP_ZONE must open Atelier");
  assert.equal(isPointInAtelierClickZone(430, 1033, voidWorld, "royal_causeway_modular"), false, "Left Sanctuary courtyard must NOT trigger Void Atelier");
  assert.ok(getHeroBasicEngageRange("clockwork_king", 18, 20) >= 195, "Clockwork King must honor ranged engage");
  assert.ok(getHeroBasicEngageRange("storm_king", 18, 20) >= 160, "Storm King must honor mid-range engage");
  assert.ok(getHeroBasicEngageRange("bug_king", 18, 20) >= 126, "Bug King must honor melee reach");
});

test("v8.54.0: buildMatchTelemetryReport includes playerFaction, heroKey, partnerKey, and opposingHeroes", async () => {
  const { buildMatchTelemetryReport } = await import("../src/modules/aiTelemetry");
  const report = buildMatchTelemetryReport({
    playerFaction: "void",
    kai: { heroKey: "frost_king" },
    allyPartner: { archetypeKey: "bug_king" },
    enemyHeroes: [{ variantKey: "kai" }, { variantKey: "sage" }, { variantKey: "ironwood" }],
    kaiKills: 5, rivalKills: 1, purifiedTotal: 42, time: 185.4,
    aiStateTime: { HUNT: 40, PUSH: 100, OBJECTIVE: 25, DEFEND: 15, RETREAT: 5 },
  }, { victory: true, mapId: "sakura_shrine_modular", modeKey: "2v4_squad", version: "8.54.0" });
  assert.equal(report.playerFaction, "void");
  assert.equal(report.heroKey, "frost_king");
  assert.equal(report.partnerKey, "bug_king");
  assert.deepEqual(report.opposingHeroes, ["kai", "sage", "ironwood"]);
  assert.equal(report.version, "8.54.0");
});

test("v8.54.0: All 7 Void Bug Kings have DUO_COMBOS entries and all 6 Parallel Bug Kings cast S1/S2/Ult cleanly", () => {
  installWindowShim();
  const dataSrc = ["assets.ts", "heroes.ts", "mapsAndModes.ts", "itemsAndSkills.ts", "i18n.ts"].map((fn) => fs.readFileSync(path.resolve("src/data", fn), "utf8")).join("\n");
  for (const key of ["bug_king", "frost_king", "clockwork_king", "solar_king", "phantom_king", "venom_king", "storm_king"]) {
    assert.ok(dataSrc.includes(`${key}: {`), `DUO_COMBOS must define ${key}`);
  }
  const noop = () => {};
  const kings: Array<[string, string]> = [
    ["frost_king", "frost"], ["clockwork_king", "clockwork"], ["solar_king", "solar"],
    ["phantom_king", "phantom"], ["venom_king", "venom"], ["storm_king", "storm"],
  ];
  for (const [hKey, expectedProj] of kings) {
    const state: any = {
      time: 20, running: true, paused: false, ended: false, resonance: 100, playerFaction: "void",
      kai: {
        heroKey: hKey, level: 4, x: 2800, y: 1080, r: 24, hp: 1260, maxHp: 1260, mp: 300, maxMp: 300,
        atk: 58, atkCd: 0, atkCdMult: 1, cdMult: 1, facing: -1, shield: 0, shards: 1000,
        passiveStacks: 0, respawnTimer: 0, overdriveTimer: 0, dashTimer: 0, dashVx: 0, dashVy: 0,
        skillRanks: { s1: 1, s2: 1, ult: 1 }, cds: { s1: 0, s2: 0, ult: 0, spell: 0, regen: 0, statusHex: 0 },
        statuses: {}, items: [], relics: [], inventory: [null, null, null, null, null, null],
      },
      rival: { id: 99, x: 2680, y: 1080, r: 24, hp: 1500, maxHp: 1500, respawnTimer: 0, statuses: {}, ultCd: 10, mp: 100, isSanctuaryHero: true },
      enemyHeroes: [], allyPartners: [], allies: [], enemies: [],
      towers: [], heart: { x: 3455, y: 1075, r: 74, hp: 7200, maxHp: 7200 }, rift: { x: 410, y: 1085, r: 76, hp: 7200, maxHp: 7200 },
      neutrals: [], secrets: [], projectiles: [], slashes: [], voidBursts: [], vfxBursts: [], elemBursts: [], statusBursts: [],
    };
    state.enemyHeroes = [state.rival];
    const ca = createCombatActions({
      getState: () => state,
      getWorld: () => ({ W: 3840, H: 2160, LANE_Y: 1080, lanes: [1080], HEART: state.heart, RIFT: state.rift, BUSHES: [], ADV_DIR: -1, PLAYER_FACTION: "void" } as any),
      getLang: () => "en", getCalmMode: () => false, getSelectedStatusSkillId: () => "frost_slow", getSelectedSpellId: () => "flicker",
      AUDIO: { sfx: noop, ult: noop }, TERRAIN: null, MANA_COST: { s1: 40, s2: 50, ult: 100 }, STATUS_SKILLS: [],
      BATTLE_SPELLS: [{ id: "flicker", cd: 5, mpCost: 45 }], t: (k: string) => k,
      addPopup: noop, addComicCallout: noop, addShockwave: noop, spawnParticles: noop,
      showAnnouncer: noop, showUltComicBanner: noop, addResonance: noop, gainKaiXp: noop,
      awardNearbyRivalsXp: () => [], isKaiNear: () => true, updateShopUI: noop, applyStatus: noop, cleanseStatuses: noop,
      getEnemyTargetsInRange: () => [], findKaiTarget: () => null, registerClashHit: noop, finishMatch: noop, triggerComicEdge: noop,
    } as any);
    ca.castSkill("s1");
    assert.equal(state.projectiles.length, 3, `${hKey} S1 must fire 3 bolts`);
    assert.equal(state.projectiles[0].kingProjStyle, expectedProj);
    ca.castSkill("s2");
    assert.ok(state.kai.shield >= 145, `${hKey} S2 must grant carapace shield`);
    ca.castSkill("ult");
    assert.ok(state.kai.ultTimer > 0, `${hKey} Ult must activate`);
  }
});

test("v8.54.0: Audit invariants — striker partner AI, Sanctuary rival respawn guard, Void terrain symmetry & arrival SFX", () => {
  const squadSrc = fs.readFileSync(path.resolve("src/legacy/squad.ts"), "utf8");
  assert.ok(squadSrc.includes('p.role === "striker"'), "squad.ts must implement striker partner combat branch");
  assert.ok(squadSrc.includes('payload.role === "striker"'), "squad.ts must implement striker Ult touchdown payload");
  const rivalSrc = fs.readFileSync(path.resolve("src/modules/rivalAi.ts"), "utf8");
  assert.ok(rivalSrc.includes("const isSanctuaryRv = Boolean((rv as any).isSanctuaryHero)"), "rivalAi.ts must guard Sanctuary rival respawn identity");
  const terrainSrc = fs.readFileSync(path.resolve("src/legacy/terrain.ts"), "utf8");
  assert.ok(terrainSrc.includes("function setActiveFaction("), "terrain.ts must expose setActiveFaction");
  const audioSrc = fs.readFileSync(path.resolve("src/legacy/audio.ts"), "utf8");
  for (const sfxCase of ["kai_arrive", "sage_arrive", "ironwood_arrive", "sunpetal_arrive"]) {
    assert.ok(audioSrc.includes(`case "${sfxCase}":`), `audio.ts must implement ${sfxCase}`);
  }
});
