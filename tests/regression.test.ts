import { evaluateChoreographyPose, startChoreography } from "../src/modules/heroChoreography";
import test from "node:test";
import assert from "node:assert/strict";

import { loadKeybinds, DEFAULT_KEYBINDS, KEYBIND_STORAGE_KEY, type KeybindAction } from "../src/modules/keybinds";
const ALL_ACTIONS = Object.keys(DEFAULT_KEYBINDS) as KeybindAction[];
import { createCombatActions } from "../src/modules/combatActions";
import { createNeutralBossState, getBiomeGuardianProfile, updateNeutralBoss } from "../src/modules/neutralBoss";
import { drawBakedTilemap2D, getOrBakeTilemapCanvas, evictTilemapCache } from "../src/modules/tilemapEngine";
import { createStatusSystem } from "../src/modules/statusSystem";
import { isPointInPropBush, resolvePropAndTowerColliders, steerAroundProps, pushMapPropsToDrawList } from "../src/modules/mapProps";
import { refreshAlliedVisionCircles, isPointInAllyVision, resetFogCache } from "../src/modules/fogAndWards";
import { SpatialHashGrid as SpatialGrid } from "../src/engine/spatialGrid";
import { DeferredCombatQueue as EventQueue } from "../src/engine/eventQueue";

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
  assert.ok(nb.slamWindupT > 0, "First tick should enter double-fist slam windup");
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
  const maps = ["royal_causeway_modular", "sylvan_sanctuary_modular", "luminous_mire_modular", "sakura_shrine_modular"];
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
  const grid = new SpatialGrid(128);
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
  q.enqueue({ type: "damage", sourceId: 1, targetId: 2, amount: 10, chainDepth: 0 });
  q.enqueue({ type: "damage", sourceId: 1, targetId: 3, amount: 10, chainDepth: 0 });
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
    spawnParticles: () => {},
    applyDamageToKai: () => {},
    applyDamageToAllyPartner: () => {},
    damageTarget: () => {},
    triggerSteamReaction: () => {},
    IMGS: {},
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
  assert.ok((nb.slamWindupT || 0) > 0, "Expected overhead slam windup to begin");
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

  // Ult must remain on canonical sheet (not attack16) and never touch Row 3 Col 2
  startChoreography(kai, "magic", { dur: 0.68, ang: 0, skillSlot: "ult" });
  for (let s = 0; s <= 10; s++) {
    kai.choreo.t = (s / 10) * 0.67;
    const pu = evaluateChoreographyPose(kai, 1.0);
    assert.ok(!pu?.useAttack16, "Ult must use canonical sheet");
    assert.ok(!(pu?.row === 3 && pu?.col === 2), "Ult must never use banned Row 3 Col 2");
  }
});

test("neutralBoss: v8.33.0 maps all 4 modular maps to distinct painted floorQuad (0..3)", () => {
  const quads = [
    getBiomeGuardianProfile("royal_causeway_modular").floorQuad,
    getBiomeGuardianProfile("sanctuary_valley_modular").floorQuad,
    getBiomeGuardianProfile("luminous_mire_modular").floorQuad,
    getBiomeGuardianProfile("sakura_shrine_modular").floorQuad,
  ];
  assert.deepEqual(quads, [0, 1, 2, 3]);
});

// ============================================================================
// v8.34.0 Allied Companions 16-Frame T1/T2/T3 & Painted VFX/Projectile Tests
// ============================================================================
test("assets: v8.34.0 registers all 11 Companion 16F sheets, VFX atlas, and painted projectile atlas", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const dataSrc = fs.readFileSync(path.resolve("src/legacy/data.ts"), "utf8");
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
  const dataSrc = fs.readFileSync(path.resolve("src/legacy/data.ts"), "utf8");
  const ovSrc = fs.readFileSync(path.resolve("src/modules/overlayRenderer.ts"), "utf8");
  for (const key of ["bugKing:", "frost:", "clockwork:", "solar:", "phantom:", "venom:", "storm:"]) {
    assert.ok(dataSrc.includes(key), `Expected Bug King definition ${key} in data.ts`);
  }
  assert.ok(ovSrc.includes('drawBugKingSignatureVfx("original"'), "Original 6-Limb Void Bug King must call drawBugKingSignatureVfx");
  assert.ok(ovSrc.includes("drawBugKingSignatureVfx(rv2.variantKey"), "All 6 Parallel Bug Kings must call drawBugKingSignatureVfx");
});
