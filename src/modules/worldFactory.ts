/* ============================================================================
 * src/modules/worldFactory.ts — Faction World & Rival Factory Module (v8.59.0)
 * Extracted from src/legacy/engine.ts (Phase 3):
 * - isVoidFactionHero
 * - buildWorldForFaction (Hero Sanctuary vs Void Bug King right-base mirroring)
 * - createParallelRival, createSanctuaryParallelRival, buildEnemyParallelList
 * ============================================================================ */

import { clamp } from "./hudHelpers";

export interface WorldFactoryContext {
  getWorld: () => any;
  getParallelKings: () => Record<string, any>;
  getMapAiAdv: () => { hpMult: number; atkMult: number; spdMult: number };
  getAiHpMult: () => number;
}

export function isVoidFactionHero(heroKey: string): boolean {
  return heroKey === "bug_king" || (typeof heroKey === "string" && heroKey.endsWith("_king"));
}

export function buildWorldForFaction(
  mapsRegistry: Record<string, any>,
  mapId: string,
  heroKey: string,
): any {
  const baseMap = mapsRegistry[mapId] || mapsRegistry.royal_causeway_modular;
  const isVoid = isVoidFactionHero(heroKey);
  if (!isVoid) {
    return {
      ...baseMap,
      HEART: structuredClone(baseMap.HEART),
      RIFT: structuredClone(baseMap.RIFT),
      ALLIED_TOWERS: structuredClone(baseMap.ALLIED_TOWERS || []),
      ENEMY_TOWERS: structuredClone(baseMap.ENEMY_TOWERS || []),
      SHOP_ZONE: structuredClone(baseMap.SHOP_ZONE),
      ADV_DIR: 1,
      PLAYER_FACTION: "hero",
    };
  }
  const swappedHeart = structuredClone(baseMap.RIFT);
  const swappedRift = structuredClone(baseMap.HEART);
  const alliedTowers = structuredClone(baseMap.ENEMY_TOWERS || []);
  const enemyTowers = structuredClone(baseMap.ALLIED_TOWERS || []);
  // Preserve map difficulty parity on asymmetric AI-advantage maps (e.g. Sakura Shrine):
  // Player base keeps standard Heart HP while AI Sanctuary keeps fortified Rift HP & tower scaling.
  if (baseMap.aiAdvantage && baseMap.aiAdvantage.enabled) {
    swappedHeart.maxHp = baseMap.HEART.maxHp;
    swappedRift.maxHp = baseMap.RIFT.maxHp;
    alliedTowers.forEach((tw: any) => {
      tw.maxHp = Math.round(tw.maxHp * 0.88);
      if (typeof tw.atk === "number") tw.atk = Math.round(tw.atk * 0.94);
    });
    enemyTowers.forEach((tw: any) => {
      tw.maxHp = Math.round(tw.maxHp * 1.15);
      if (typeof tw.atk === "number") tw.atk = Math.round(tw.atk * 1.08);
    });
  }
  const shopZone = {
    ...(baseMap.SHOP_ZONE || { r: 165 }),
    x: clamp(swappedHeart.x - 140, 200, baseMap.W - 200),
    y: clamp(swappedHeart.y - 110, 180, baseMap.H - 180),
  };
  return {
    ...baseMap,
    HEART: swappedHeart,
    RIFT: swappedRift,
    ALLIED_TOWERS: alliedTowers,
    ENEMY_TOWERS: enemyTowers,
    SHOP_ZONE: shopZone,
    ADV_DIR: -1,
    PLAYER_FACTION: "void",
  };
}

export function createParallelRival(
  ctx: WorldFactoryContext,
  variantKey: string,
  diff: any,
  level = 1,
  slotId = 99998,
  hpScale = 1.0,
  laneSign = 1,
): any {
  const WORLD = ctx.getWorld();
  const PARALLEL_KINGS = ctx.getParallelKings();
  const pk = PARALLEL_KINGS[variantKey] || PARALLEL_KINGS.frost;
  const lvlScale = Math.max(0, level - 1);
  const mapAdv = ctx.getMapAiAdv();
  const baseMaxHp = Math.round((1320 * pk.hpMult + lvlScale * 125) * diff.multHp * hpScale * mapAdv.hpMult);
  const maxHp = Math.max(100, Math.round(baseMaxHp * ctx.getAiHpMult()));
  const atk = Math.round((44 * pk.atkMult + lvlScale * 8) * diff.multAtk * (hpScale < 1 ? 0.90 : 1.0) * mapAdv.atkMult);
  const offsetY = pk.laneOffsetY * laneSign;
  const advDir = WORLD.ADV_DIR ?? (WORLD.HEART.x < WORLD.RIFT.x ? 1 : -1);
  return {
    id: slotId,
    hpScale,
    laneSign,
    isParallel: true,
    variantKey: pk.key,
    imgKey: pk.imgKey,
    nativeFacing: pk.nativeFacing || 1,
    color: pk.color,
    aura: pk.aura,
    engageSlot: "kai",
    laneOffsetY: offsetY,
    x: WORLD.RIFT.x - (slotId === 99997 ? 355 : 320) * advDir,
    y: clamp(WORLD.LANE_Y + offsetY, 260, WORLD.H - 220),
    vx: 0, vy: 0,
    facing: -advDir,
    r: 27,
    level, xp: 0, nextXp: Math.round(220 * Math.pow(1.28, lvlScale)),
    relicsOwned: 0, relics: [], shards: 60,
    hp: maxHp, maxHp, baseMaxHp, deaths: 0, killStreak: 0, deathStreak: 0,
    mp: 145, maxMp: 145, mpRegen: 3.2,
    atk, speed: Math.round(pk.speed * mapAdv.spdMult), cdMult: 1.0,
    attackAnimT: 0, castAnimT: 0, ultAnimT: 0, hitAnimT: 0,
    statuses: {}, freezeImmuneTimer: 0, reactionCd: 0, meleeResist: 0, skillResist: 0, lifesteal: 0,
    atkCd: 0, s1Cd: 3.5, s2Cd: 7.5, ultCd: 16.0,
    dashTimer: 0, dashVx: 0, dashVy: 0,
    terrainZone: "meadow", terrainSpeedMult: 1, terrainMpRegenMult: 1,
    terrainCurrVx: 0, terrainCurrVy: 0, breezeTimer: 0, riverTideTimer: 0,
    combatTimer: 0, ambushReady: 0, lotusMarkTimer: 0,
    recallTimer: 0, respawnTimer: 0,
    retreating: false, slowTimer: 0, stunTimer: 0, flashTimer: 0,
    aiState: "PUSH", aiStateTimer: 0, aiTargetKind: "lane",
    inBush: false, stealthRevealT: 0,
    animT: 0, smoothTilt: 0,
  };
}

export function createSanctuaryParallelRival(
  ctx: WorldFactoryContext,
  heroKey: string,
  diff: any,
  level: number,
  slotId: number,
  hpScale = 1.0,
  laneSign = 1,
): any {
  const map: Record<string, any> = {
    sage: { key: "sage", imgKey: "lotusSage", portraitKey: "portraitSage", color: "#2dd4bf", aura: "rgba(45, 212, 191, 0.82)", name: { en: "Sage Lin", zh: "蓮竹行者·林" }, speed: 204, hpMult: 1.02, atkMult: 0.96, laneOffsetY: 96, variantKey: "frost" },
    ironwood: { key: "ironwood", imgKey: "ironwoodTank", portraitKey: "portraitIronwood", color: "#f59e0b", aura: "rgba(245, 158, 11, 0.85)", name: { en: "Ironwood", zh: "鐵木先鋒" }, speed: 196, hpMult: 1.24, atkMult: 0.94, laneOffsetY: -96, variantKey: "clockwork" },
    sunpetal: { key: "sunpetal", imgKey: "sunpetalArcher", portraitKey: "portraitSunpetal", color: "#fb7185", aura: "rgba(251, 113, 133, 0.84)", name: { en: "Sunpetal", zh: "日瓣射手" }, speed: 214, hpMult: 0.92, atkMult: 1.12, laneOffsetY: 64, variantKey: "solar" },
  };
  const spec = map[heroKey] || map.sage;
  const base = createParallelRival(ctx, spec.variantKey, diff, level, slotId, hpScale, laneSign);
  const mapAdv = ctx.getMapAiAdv();
  const lvlScale = 1 + Math.max(0, (level || 1) - 1) * 0.08;
  const baseMaxHp = Math.round(1320 * spec.hpMult * diff.multHp * hpScale * mapAdv.hpMult * lvlScale);
  const maxHp = Math.max(100, Math.round(baseMaxHp * ctx.getAiHpMult()));
  return {
    ...base,
    isSanctuaryHero: true,
    heroKey: spec.key,
    variantKey: spec.key,
    imgKey: spec.imgKey,
    portraitKey: spec.portraitKey,
    nativeFacing: 1,
    color: spec.color,
    aura: spec.aura,
    name: spec.name,
    hp: maxHp,
    maxHp,
    baseMaxHp,
    speed: Math.round(spec.speed * mapAdv.spdMult),
    atk: Math.round(44 * spec.atkMult * diff.multAtk * (hpScale < 1 ? 0.90 : 1.0) * mapAdv.atkMult),
  };
}

export function buildEnemyParallelList(
  ctx: WorldFactoryContext,
  diff: any,
  selectedMatchMode: string,
  isVoidTeam = false,
): any[] {
  if (isVoidTeam) {
    const heroPool = ["sage", "ironwood", "sunpetal", "sage", "ironwood", "sunpetal"];
    const modeSpecs: Record<string, [number, number][]> = {
      "1v2_frost": [[1.0, 1]],
      "1v2_clockwork": [[1.0, 1]],
      "1v2_solar": [[1.0, 1]],
      "1v2_trio": [[1.0, 1]],
      "1v3_gauntlet": [[0.82, 1], [0.82, -1]],
      "2v4_squad": [[0.76, 1], [0.76, -1], [0.76, 0.65]],
      "2v5_legend": [[0.70, 1], [0.70, -1], [0.70, 0.65], [0.70, -0.65]],
      "3v5_vanguard": [[0.78, 1], [0.78, -1], [0.78, 0.65], [0.78, -0.65]],
      "4v5_sanctuary": [[0.88, 1], [0.88, -1], [0.88, 0.65], [0.88, -0.65]],
      "2v7_swarm": [[0.66, 1], [0.66, -1], [0.66, 0.65], [0.66, -0.65], [0.66, 0.9], [0.66, -0.9]],
      "4v7_omega": [[0.80, 1], [0.80, -1], [0.80, 0.65], [0.80, -0.65], [0.80, 0.9], [0.80, -0.9]],
    };
    const rows = modeSpecs[selectedMatchMode] || [];
    return rows.map(([sc, sign], idx) =>
      createSanctuaryParallelRival(ctx, heroPool[idx % heroPool.length], diff, 1, 99998 - idx, sc, sign)
    );
  }
  if (selectedMatchMode === "1v2_frost") return [createParallelRival(ctx, "frost", diff, 1, 99998, 1.0, 1)];
  if (selectedMatchMode === "1v2_clockwork") return [createParallelRival(ctx, "clockwork", diff, 1, 99998, 1.0, 1)];
  if (selectedMatchMode === "1v2_solar") return [createParallelRival(ctx, "solar", diff, 1, 99998, 1.0, 1)];
  if (selectedMatchMode === "1v2_trio") return [createParallelRival(ctx, "frost", diff, 1, 99998, 1.0, 1)];
  if (selectedMatchMode === "1v3_gauntlet") return [
    createParallelRival(ctx, "frost", diff, 1, 99998, 0.82, 1),
    createParallelRival(ctx, "solar", diff, 1, 99997, 0.82, -1),
  ];
  if (selectedMatchMode === "2v4_squad") return [
    createParallelRival(ctx, "frost", diff, 1, 99998, 0.76, 1),
    createParallelRival(ctx, "clockwork", diff, 1, 99997, 0.76, -1),
    createParallelRival(ctx, "solar", diff, 1, 99996, 0.76, 0.65),
  ];
  if (selectedMatchMode === "2v5_legend") return [
    createParallelRival(ctx, "frost", diff, 1, 99998, 0.70, 1),
    createParallelRival(ctx, "clockwork", diff, 1, 99997, 0.70, -1),
    createParallelRival(ctx, "solar", diff, 1, 99996, 0.70, 0.65),
    createParallelRival(ctx, "phantom", diff, 1, 99995, 0.70, -0.65),
  ];
  if (selectedMatchMode === "3v5_vanguard") return [
    createParallelRival(ctx, "frost", diff, 1, 99998, 0.78, 1),
    createParallelRival(ctx, "clockwork", diff, 1, 99997, 0.78, -1),
    createParallelRival(ctx, "solar", diff, 1, 99996, 0.78, 0.65),
    createParallelRival(ctx, "phantom", diff, 1, 99995, 0.78, -0.65),
  ];
  if (selectedMatchMode === "4v5_sanctuary") return [
    createParallelRival(ctx, "frost", diff, 1, 99998, 0.88, 1),
    createParallelRival(ctx, "clockwork", diff, 1, 99997, 0.88, -1),
    createParallelRival(ctx, "solar", diff, 1, 99996, 0.88, 0.65),
    createParallelRival(ctx, "phantom", diff, 1, 99995, 0.88, -0.65),
  ];
  if (selectedMatchMode === "2v7_swarm") return [
    createParallelRival(ctx, "frost", diff, 1, 99998, 0.66, 1),
    createParallelRival(ctx, "clockwork", diff, 1, 99997, 0.66, -1),
    createParallelRival(ctx, "solar", diff, 1, 99996, 0.66, 0.65),
    createParallelRival(ctx, "phantom", diff, 1, 99995, 0.66, -0.65),
    createParallelRival(ctx, "venom", diff, 1, 99994, 0.66, 0.9),
    createParallelRival(ctx, "storm", diff, 1, 99993, 0.66, -0.9),
  ];
  if (selectedMatchMode === "4v7_omega") return [
    createParallelRival(ctx, "frost", diff, 1, 99998, 0.80, 1),
    createParallelRival(ctx, "clockwork", diff, 1, 99997, 0.80, -1),
    createParallelRival(ctx, "solar", diff, 1, 99996, 0.80, 0.65),
    createParallelRival(ctx, "phantom", diff, 1, 99995, 0.80, -0.65),
    createParallelRival(ctx, "venom", diff, 1, 99994, 0.80, 0.9),
    createParallelRival(ctx, "storm", diff, 1, 99993, 0.80, -0.9),
  ];
  return [];
}
