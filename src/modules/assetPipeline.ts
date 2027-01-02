/**
 * 3-Stage Asset Streaming Pipeline & Browser Cache Coordinator (v8.57.0)
 *
 * Stage 1 (Pre-Game Boot Loader):
 *   Pre-downloads & decodes T1 Critical Boot Pack (21 WebP, ~1.48 MB: portraits,
 *   UI/skill/relic/loadout atlases, core structures) and registers ./sw.js.
 *
 * Stage 2 (Match-Enter + 10s Pre-Battle Window):
 *   Prioritizes the active arena's tiles/props, selected Hero & Partner T1 sheets,
 *   primary Rival T1 sheet, lane minions, core VFX, and battle BGM warm-up.
 *
 * Stage 3 (5-6s Lane-Walk Silent Background Preloader):
 *   Streams Biome Bosses, Colossi, T2/T3 evolutions, Attack16 T2/T3, T2/T3 siege
 *   minions, and Duo Comic Cut-Ins at low concurrency (2) via requestIdleCallback
 *   so 60 FPS gameplay never drops a frame.
 */
import { BASE_REQUIRED_TILE_KEYS, getLegoAssemblyForMap } from "./tilemap/tilemapPrimitives";
import { EXTRA_MAP_REQUIRED_KEYS, MODULAR_TILEMAPS } from "../maps";
import { BIOME_BOSS_SHEET_KEYS, getMapScopedKeys, loadMapExclusiveAssets, resolveCanonicalMapId } from "./mapLoader";

export const ASSET_CACHE_VERSION = "v8.63.0";

export const T1_CRITICAL_BOOT_KEYS: readonly string[] = [
  // 11 Hero & Rival Portraits (Start Dialog + HUD)
  "portraitKai",
  "portraitVoid",
  "portraitFrost",
  "portraitClockwork",
  "portraitSolar",
  "portraitSage",
  "portraitPhantom",
  "portraitIronwood",
  "portraitSunpetal",
  "portraitVenom",
  "portraitStorm",
  // 5 UI / Skill / Relic / Loadout / Consumable Atlases
  "skills",
  "relics",
  "statusCardsAtlas",
  "skillLabIconsAtlas",
  "consumables",
  // 5 Core Structures & Base Terrain Fallback
  "shopPavilion",
  "allyTower",
  "enemyTower",
  "structures",
  "terrain",
] as const;

const HERO_ASSET_GROUPS: Record<string, { t1: string[]; t3: string[] }> = {
  kai: {
    t1: ["kai", "kaiAttack16"],
    t3: ["kaiT2", "kaiT3", "kaiAttack16T2", "kaiAttack16T3", "kaiTier3ImpactVfx"],
  },
  sage: {
    t1: ["lotusSage", "lotusSageAttack16"],
    t3: ["lotusSageT2", "lotusSageT3", "lotusSageAttack16T2", "lotusSageAttack16T3", "comicDuoSageLin"],
  },
  ironwood: {
    t1: ["ironwoodTank", "ironwoodTankAttack16"],
    t3: ["ironwoodTankT2", "ironwoodTankT3", "ironwoodTankAttack16T2", "ironwoodTankAttack16T3", "comicDuoIronwood"],
  },
  sunpetal: {
    t1: ["sunpetalArcher", "sunpetalArcherAttack16"],
    t3: ["sunpetalArcherT2", "sunpetalArcherT3", "sunpetalArcherAttack16T2", "sunpetalArcherAttack16T3", "comicDuoSunpetal"],
  },
  bug_king: {
    t1: ["bugKing", "bugKingAttack16"],
    t3: ["bugKingT2", "bugKingT3", "bugKingAttack16T2", "bugKingAttack16T3"],
  },
  void: {
    t1: ["bugKing", "bugKingAttack16"],
    t3: ["bugKingT2", "bugKingT3", "bugKingAttack16T2", "bugKingAttack16T3"],
  },
  phantom_king: {
    t1: ["bugKingCaped", "bugKingCapedAttack16"],
    t3: ["bugKingCapedT2", "bugKingCapedT3", "bugKingCapedAttack16T2", "bugKingCapedAttack16T3"],
  },
  phantom: {
    t1: ["bugKingCaped", "bugKingCapedAttack16"],
    t3: ["bugKingCapedT2", "bugKingCapedT3", "bugKingCapedAttack16T2", "bugKingCapedAttack16T3"],
  },
  frost_king: {
    t1: ["frostKing", "frostKingAttack16"],
    t3: ["frostKingT2", "frostKingT3", "frostKingAttack16T2", "frostKingAttack16T3"],
  },
  frost: {
    t1: ["frostKing", "frostKingAttack16"],
    t3: ["frostKingT2", "frostKingT3", "frostKingAttack16T2", "frostKingAttack16T3"],
  },
  clockwork_king: {
    t1: ["clockworkKing", "clockworkKingAttack16"],
    t3: ["clockworkKingT2", "clockworkKingT3", "clockworkKingAttack16T2", "clockworkKingAttack16T3"],
  },
  clockwork: {
    t1: ["clockworkKing", "clockworkKingAttack16"],
    t3: ["clockworkKingT2", "clockworkKingT3", "clockworkKingAttack16T2", "clockworkKingAttack16T3"],
  },
  solar_king: {
    t1: ["solarKing", "solarKingAttack16"],
    t3: ["solarKingT2", "solarKingT3", "solarKingAttack16T2", "solarKingAttack16T3"],
  },
  solar: {
    t1: ["solarKing", "solarKingAttack16"],
    t3: ["solarKingT2", "solarKingT3", "solarKingAttack16T2", "solarKingAttack16T3"],
  },
  venom_king: {
    t1: ["venomKing", "venomKingAttack16"],
    t3: ["venomKingT2", "venomKingT3", "venomKingAttack16T2", "venomKingAttack16T3"],
  },
  venom: {
    t1: ["venomKing", "venomKingAttack16"],
    t3: ["venomKingT2", "venomKingT3", "venomKingAttack16T2", "venomKingAttack16T3"],
  },
  storm_king: {
    t1: ["stormKing", "stormKingAttack16"],
    t3: ["stormKingT2", "stormKingT3", "stormKingAttack16T2", "stormKingAttack16T3"],
  },
  storm: {
    t1: ["stormKing", "stormKingAttack16"],
    t3: ["stormKingT2", "stormKingT3", "stormKingAttack16T2", "stormKingAttack16T3"],
  },
};

const CORE_MATCH_COMBAT_KEYS: readonly string[] = [
  "swarm",
  "vfx",
  "voidVfx",
  "statusVfx",
  "skillLabVfxAtlas",
  "kaiPaintedSlashes",
  "companionVfx",
  "companionProjectiles",
  "neutrals",
  "secrets",
  "mapProps",
  "relicAltar",
  "spyWard",
];

const TIER3_SHARED_LATE_KEYS: readonly string[] = [
  "obsidianWarden",
  "obsidianLackey",
  "biomeLackeys",
  "biomeHabitatMobs",
  "extraSummons",
  "guardianHeavyFloorVfx",
  "bugKingSignatureVfx",
  "bugKingProjectilesA",
  "bugKingProjectilesB",
  "elemVfx",
  "allyT2Melee",
  "allyT2Ranged",
  "allyT3Melee",
  "allyT3Ranged",
  "enemyT2Melee",
  "enemyT2Ranged",
  "enemyT3Melee",
  "enemyT3Ranged",
  "comicDuoSageLin",
  "comicDuoIronwood",
  "comicDuoSunpetal",
];

export interface MatchLoadSelection {
  mapId: string;
  heroKey?: string;
  partnerKeys?: string[];
  rivalKeys?: string[];
}

export interface TierProgress {
  loaded: number;
  total: number;
  ratio: number;
  done: boolean;
}

export interface AssetPipelineStats {
  cacheVersion: string;
  activeStage: "idle" | "tier1" | "tier2" | "tier3" | "ready";
  swSupported: boolean;
  swRegistered: boolean;
  tier1: TierProgress;
  tier2: TierProgress;
  tier3: TierProgress;
}

let _swRegistered = false;
let _activeStage: AssetPipelineStats["activeStage"] = "idle";
let _tier1Progress: TierProgress = { loaded: 0, total: T1_CRITICAL_BOOT_KEYS.length, ratio: 0, done: false };
let _tier2Progress: TierProgress = { loaded: 0, total: 0, ratio: 0, done: false };
let _tier3Progress: TierProgress = { loaded: 0, total: 0, ratio: 0, done: false };
let _tier2RunToken = 0;
let _tier3RunToken = 0;

function isImageReady(img: HTMLImageElement | undefined): boolean {
  return Boolean(img && img.complete && img.naturalWidth > 0);
}

function loadAndDecodeImage(
  key: string,
  IMGS: Record<string, HTMLImageElement>,
  ASSETS: Record<string, string>,
  timeoutMs = 6000
): Promise<boolean> {
  const src = ASSETS[key];
  if (!src) return Promise.resolve(false);
  const existing = IMGS[key];
  if (isImageReady(existing)) return Promise.resolve(true);

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const img = existing || new Image();
    try {
      img.decoding = "async";
    } catch (_) {}
    if (!existing) {
      IMGS[key] = img;
    }

    const onLoad = () => {
      if (typeof img.decode === "function") {
        img.decode().then(() => finish(true)).catch(() => finish(true));
      } else {
        finish(true);
      }
    };
    const onErr = () => finish(false);

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      img.removeEventListener("load", onLoad);
      img.removeEventListener("error", onErr);
      resolve(ok);
    };
    const timer = window.setTimeout(() => finish(false), timeoutMs);

    const hasSrc = Boolean(img.getAttribute("src"));
    if (hasSrc && img.complete && img.naturalWidth > 0) {
      onLoad();
      return;
    }

    img.addEventListener("load", onLoad, { once: true });
    img.addEventListener("error", onErr, { once: true });
    if (!hasSrc || (img.complete && img.naturalWidth === 0)) {
      img.src = src;
    }
  });
}

export function ensureAssetLoaded(
  key: string,
  IMGS: Record<string, HTMLImageElement>,
  ASSETS: Record<string, string>
): HTMLImageElement | undefined {
  const src = ASSETS[key];
  if (!src) return undefined;
  if (!IMGS[key]) {
    const img = new Image();
    try {
      img.decoding = "async";
    } catch (_) {}
    img.src = src;
    IMGS[key] = img;
  }
  return IMGS[key];
}

export function getTier2MatchKeys(
  sel: MatchLoadSelection,
  ASSETS: Record<string, string>
): string[] {
  const canonicalMap = resolveCanonicalMapId(sel.mapId);
  const bossSet = new Set<string>(BIOME_BOSS_SHEET_KEYS[canonicalMap] || []);
  const keys = new Set<string>();

  for (const k of BASE_REQUIRED_TILE_KEYS) {
    if (ASSETS[k]) keys.add(k);
  }
  for (const k of getMapScopedKeys(canonicalMap)) {
    if (!bossSet.has(k) && ASSETS[k]) keys.add(k);
  }
  for (const k of EXTRA_MAP_REQUIRED_KEYS[canonicalMap] || []) {
    if (!bossSet.has(k) && ASSETS[k]) keys.add(k);
  }
  const mapDef = MODULAR_TILEMAPS[canonicalMap];
  if (mapDef) {
    for (const k of [mapDef.roadTileKey, mapDef.eastRoadTileKey, mapDef.baseGroundTileKey, mapDef.voidGroundTileKey, mapDef.waterTileKey, mapDef.showcaseBackdropKey]) {
      if (k && !bossSet.has(k) && ASSETS[k]) keys.add(k);
    }
    for (const d of mapDef.decals || []) {
      if (d.assetKey && !bossSet.has(d.assetKey) && ASSETS[d.assetKey]) keys.add(d.assetKey);
    }
  }
  const legoAsm = getLegoAssemblyForMap(canonicalMap);
  for (const st of legoAsm?.groundStamps || []) {
    if (st.imgKey && !bossSet.has(st.imgKey) && ASSETS[st.imgKey]) keys.add(st.imgKey);
  }
  for (const k of CORE_MATCH_COMBAT_KEYS) {
    if (ASSETS[k]) keys.add(k);
  }

  const actors = [
    sel.heroKey || "kai",
    ...(sel.partnerKeys || []),
    ...(sel.rivalKeys || ["bug_king"]),
  ];
  for (const actor of actors) {
    const grp = HERO_ASSET_GROUPS[actor];
    if (grp) {
      for (const k of grp.t1) {
        if (ASSETS[k]) keys.add(k);
      }
    }
  }
  return Array.from(keys);
}

export function getTier3LateMatchKeys(
  sel: MatchLoadSelection,
  ASSETS: Record<string, string>
): string[] {
  const canonicalMap = resolveCanonicalMapId(sel.mapId);
  const keys = new Set<string>();

  for (const k of BIOME_BOSS_SHEET_KEYS[canonicalMap] || []) {
    if (ASSETS[k]) keys.add(k);
  }
  for (const k of TIER3_SHARED_LATE_KEYS) {
    if (ASSETS[k]) keys.add(k);
  }

  const actors = [
    sel.heroKey || "kai",
    ...(sel.partnerKeys || []),
    ...(sel.rivalKeys || ["bug_king", "frost_king", "clockwork_king", "solar_king"]),
  ];
  for (const actor of actors) {
    const grp = HERO_ASSET_GROUPS[actor];
    if (grp) {
      for (const k of grp.t3) {
        if (ASSETS[k]) keys.add(k);
      }
    }
  }
  // Ensure any remaining non-map-exclusive assets (e.g., extra props/rivals) are also warmed last
  return Array.from(keys);
}

async function runPool(
  keys: string[],
  concurrency: number,
  worker: (key: string) => Promise<void>,
  shouldAbort?: () => boolean
): Promise<void> {
  let idx = 0;
  const runners = Array.from({ length: Math.min(concurrency, Math.max(1, keys.length)) }, async () => {
    while (idx < keys.length) {
      if (shouldAbort && shouldAbort()) return;
      const key = keys[idx++];
      await worker(key);
    }
  });
  await Promise.all(runners);
}

export async function registerAssetServiceWorker(): Promise<boolean> {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  if (!("serviceWorker" in navigator)) return false;
  // Skip on file:// protocol (e.g., local offline smoke tests)
  if (window.location.protocol !== "http:" && window.location.protocol !== "https:") {
    return false;
  }
  try {
    await navigator.serviceWorker.register("./sw.js", { scope: "./" });
    _swRegistered = true;
    return true;
  } catch (err) {
    console.warn("[AssetPipeline] Service Worker registration skipped:", err);
    return false;
  }
}

export async function preloadTier1Critical(
  IMGS: Record<string, HTMLImageElement>,
  ASSETS: Record<string, string>,
  onProgress?: (p: TierProgress) => void
): Promise<TierProgress> {
  _activeStage = "tier1";
  const keys = T1_CRITICAL_BOOT_KEYS.filter((k) => Boolean(ASSETS[k]));
  let loaded = 0;
  const total = keys.length;

  const emit = (done: boolean) => {
    _tier1Progress = {
      loaded,
      total,
      ratio: total > 0 ? Math.min(1, loaded / total) : 1,
      done,
    };
    if (onProgress) onProgress({ ..._tier1Progress });
  };
  emit(false);

  // Safety cap so a flaky offline asset can never trap the boot screen
  const overallCap = new Promise<void>((resolve) => {
    window.setTimeout(resolve, 4500);
  });

  let settled = false;
  const loadAll = runPool(keys, 6, async (key) => {
    await loadAndDecodeImage(key, IMGS, ASSETS, 3500);
    loaded++;
    if (!settled) emit(loaded >= total);
  });

  await Promise.race([loadAll, overallCap]);
  settled = true;
  emit(true);
  if (_activeStage === "tier1") _activeStage = "ready";
  return { ..._tier1Progress };
}

export async function preloadTier2Match(
  sel: MatchLoadSelection,
  IMGS: Record<string, HTMLImageElement>,
  ASSETS: Record<string, string>,
  onProgress?: (p: TierProgress) => void,
  maxWaitMs = 2600,
  onAllDone?: () => void
): Promise<TierProgress> {
  const t2Token = ++_tier2RunToken;
  _activeStage = "tier2";
  // Unload inactive maps and queue active map scoped assets cleanly, deferring biome boss sheets to Tier 3
  const bossDefer = new Set<string>(BIOME_BOSS_SHEET_KEYS[resolveCanonicalMapId(sel.mapId)] || []);
  loadMapExclusiveAssets(sel.mapId, IMGS, ASSETS, undefined, bossDefer);
  const keys = getTier2MatchKeys(sel, ASSETS);
  let loaded = 0;
  const total = keys.length;

  const emit = (done: boolean) => {
    _tier2Progress = {
      loaded,
      total,
      ratio: total > 0 ? Math.min(1, loaded / total) : 1,
      done,
    };
    if (onProgress) onProgress({ ..._tier2Progress });
  };

  // Fast path: already warm in memory/cache
  for (const k of keys) {
    if (isImageReady(IMGS[k])) loaded++;
  }
  if (loaded >= total) {
    emit(true);
    _activeStage = "ready";
    if (onAllDone) onAllDone();
    return { ..._tier2Progress };
  }
  emit(false);

  // Warm battle BGM metadata/buffer now that player entered a match
  try {
    const bgm2 = document.getElementById("bgm-audio-2") as HTMLAudioElement | null;
    if (bgm2 && bgm2.preload === "none" && bgm2.paused && bgm2.readyState === 0) {
      bgm2.preload = "auto";
      bgm2.load();
    }
  } catch (_) {}

  const remaining = keys.filter((k) => !isImageReady(IMGS[k]));
  const loadPromise = runPool(remaining, 6, async (key) => {
    await loadAndDecodeImage(key, IMGS, ASSETS, 4500);
    if (t2Token !== _tier2RunToken) return;
    loaded++;
    emit(loaded >= total);
  }, () => t2Token !== _tier2RunToken);

  const capPromise = new Promise<void>((resolve) => {
    window.setTimeout(resolve, maxWaitMs);
  });

  await Promise.race([loadPromise, capPromise]);
  // Continue finishing any remaining T2 assets silently during the 10s pre-battle window
  void loadPromise.then(() => {
    if (t2Token !== _tier2RunToken) return;
    emit(true);
    if (_activeStage === "tier2") _activeStage = "ready";
    if (onAllDone) onAllDone();
  });
  return { ..._tier2Progress };
}

export function startTier3BackgroundPreload(
  sel: MatchLoadSelection,
  IMGS: Record<string, HTMLImageElement>,
  ASSETS: Record<string, string>,
  onProgress?: (p: TierProgress) => void
): void {
  const token = ++_tier3RunToken;
  _activeStage = "tier3";
  const keys = getTier3LateMatchKeys(sel, ASSETS);
  let loaded = 0;
  const total = keys.length;

  for (const k of keys) {
    if (isImageReady(IMGS[k])) loaded++;
  }

  const emit = (done: boolean) => {
    _tier3Progress = {
      loaded,
      total,
      ratio: total > 0 ? Math.min(1, loaded / total) : 1,
      done,
    };
    if (onProgress) onProgress({ ..._tier3Progress });
  };
  emit(loaded >= total);
  if (loaded >= total) {
    _activeStage = "ready";
    return;
  }

  const pending = keys.filter((k) => !isImageReady(IMGS[k]));
  const scheduleStep = (fn: () => void) => {
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback;
    if (typeof ric === "function") {
      ric(fn, { timeout: 220 });
    } else {
      window.setTimeout(fn, 65);
    }
  };

  let idx = 0;
  let inFlight = 0;
  const MAX_BG_CONCURRENCY = 2;

  const pump = () => {
    if (token !== _tier3RunToken) return;
    if (idx >= pending.length && inFlight === 0) {
      emit(true);
      if (_activeStage === "tier3") _activeStage = "ready";
      return;
    }
    while (inFlight < MAX_BG_CONCURRENCY && idx < pending.length) {
      const key = pending[idx++];
      inFlight++;
      void loadAndDecodeImage(key, IMGS, ASSETS, 7000).then(() => {
        if (token !== _tier3RunToken) return;
        inFlight--;
        loaded++;
        emit(loaded >= total);
        scheduleStep(pump);
      });
    }
  };

  scheduleStep(pump);
}

export function cancelTier3BackgroundPreload(): void {
  _tier3RunToken++;
}

export function getAssetPipelineStats(): AssetPipelineStats {
  const swSupported = typeof navigator !== "undefined" && "serviceWorker" in navigator;
  return {
    cacheVersion: ASSET_CACHE_VERSION,
    activeStage: _activeStage,
    swSupported,
    swRegistered: _swRegistered,
    tier1: { ..._tier1Progress },
    tier2: { ..._tier2Progress },
    tier3: { ..._tier3Progress },
  };
}
