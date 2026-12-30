/**
 * True Per-Map Lazy Asset Loader (v8.41.0)
 * Dynamically derives each arena's exact tilemap, prop, landmark, and biome-boss
 * asset sets from MODULAR_TILEMAPS, EXTRA_MAP_REQUIRED_KEYS, and MAP_PROP_LAYOUTS.
 * Defers inactive maps' WebP assets at boot and unloads unused textures on map switch.
 */
import { BASE_REQUIRED_TILE_KEYS, EXTRA_MAP_REQUIRED_KEYS, MODULAR_TILEMAPS } from "./tilemapEngine";
import { MAP_PROP_LAYOUTS, PROP_CATALOG } from "./mapProps";

export const CANONICAL_MAP_IDS = [
  "royal_causeway_modular",
  "sanctuary_valley_modular",
  "sakura_shrine_modular",
  "luminous_mire_modular",
] as const;

export type CanonicalMapId = (typeof CANONICAL_MAP_IDS)[number];

const LEGACY_MAP_ID_ALIAS: Record<string, CanonicalMapId> = {
  royal_causeway: "royal_causeway_modular",
  royal_causeway_elegance: "royal_causeway_modular",
  sanctuary_valley: "sanctuary_valley_modular",
  sanctuary_valley_elegance: "sanctuary_valley_modular",
  luminous_mire: "luminous_mire_modular",
  luminous_mire_elegance: "luminous_mire_modular",
  sakura_lotus_shrine: "sakura_shrine_modular",
  sakura_shrine_elegance: "sakura_shrine_modular",
};

export const BIOME_BOSS_SHEET_KEYS: Record<CanonicalMapId, readonly string[]> = {
  royal_causeway_modular: ["obsidianWardenSheet", "colossusJadeSentinel"],
  sanctuary_valley_modular: ["sylvanTreantSheet", "colossusCrystalHydra"],
  sakura_shrine_modular: ["sakuraKomainuSheet", "colossusKitsuneSpirit"],
  luminous_mire_modular: ["mireBehemothSheet", "colossusAnglerLeviathan"],
};

export const MAP_EXCLUSIVE_ASSETS: Record<string, string[]> = {
  royal_causeway_modular: [],
  sanctuary_valley_modular: [],
  sakura_shrine_modular: [],
  luminous_mire_modular: [],
};

interface MapAssetRegistry {
  perMapRequired: Record<CanonicalMapId, Set<string>>;
  allMapScoped: Set<string>;
}

let _registry: MapAssetRegistry | null = null;

export function resolveCanonicalMapId(rawMapId: string): CanonicalMapId {
  const aliased = LEGACY_MAP_ID_ALIAS[rawMapId] || rawMapId;
  if ((CANONICAL_MAP_IDS as readonly string[]).includes(aliased)) {
    return aliased as CanonicalMapId;
  }
  return "royal_causeway_modular";
}

function ensureRegistry(): MapAssetRegistry {
  if (_registry) return _registry;

  const baseGlobal = new Set<string>(BASE_REQUIRED_TILE_KEYS as readonly string[]);
  const rawPerMap: Record<CanonicalMapId, Set<string>> = {
    royal_causeway_modular: new Set<string>(),
    sanctuary_valley_modular: new Set<string>(),
    sakura_shrine_modular: new Set<string>(),
    luminous_mire_modular: new Set<string>(),
  };

  for (const mapId of CANONICAL_MAP_IDS) {
    const bucket = rawPerMap[mapId];
    const extra = EXTRA_MAP_REQUIRED_KEYS[mapId];
    if (extra) {
      for (const k of extra) bucket.add(k);
    }
    const def = MODULAR_TILEMAPS[mapId];
    if (def) {
      if (def.showcaseBackdropKey) bucket.add(def.showcaseBackdropKey);
      if (def.baseGroundTileKey) bucket.add(def.baseGroundTileKey);
      if (def.voidGroundTileKey) bucket.add(def.voidGroundTileKey);
      if (def.roadTileKey) bucket.add(def.roadTileKey);
      if (def.eastRoadTileKey) bucket.add(def.eastRoadTileKey);
      if (def.waterTileKey) bucket.add(def.waterTileKey);
      if (Array.isArray(def.decals)) {
        for (const d of def.decals) if (d.assetKey) bucket.add(d.assetKey);
      }
      const anyDef = def as Record<string, any>;
      if (Array.isArray(anyDef.structures)) {
        for (const st of anyDef.structures) if (st && st.imgKey) bucket.add(st.imgKey);
      }
    }
    const props = MAP_PROP_LAYOUTS[mapId];
    if (Array.isArray(props)) {
      for (const p of props) {
        const cat = PROP_CATALOG[p.kind];
        if (cat && cat.imgKey) bucket.add(cat.imgKey);
      }
    }
    for (const bossKey of BIOME_BOSS_SHEET_KEYS[mapId]) {
      bucket.add(bossKey);
    }
  }

  // Union of all keys referenced by any map; keep only keys NOT used on all 4 maps and NOT in BASE_REQUIRED_TILE_KEYS
  const union = new Set<string>();
  for (const mapId of CANONICAL_MAP_IDS) {
    for (const k of rawPerMap[mapId]) union.add(k);
  }

  const allMapScoped = new Set<string>();
  for (const k of union) {
    if (baseGlobal.has(k)) continue;
    const usedOnAllMaps = CANONICAL_MAP_IDS.every((id) => rawPerMap[id].has(k));
    if (!usedOnAllMaps) allMapScoped.add(k);
  }

  const perMapRequired: Record<CanonicalMapId, Set<string>> = {
    royal_causeway_modular: new Set<string>(),
    sanctuary_valley_modular: new Set<string>(),
    sakura_shrine_modular: new Set<string>(),
    luminous_mire_modular: new Set<string>(),
  };

  for (const mapId of CANONICAL_MAP_IDS) {
    const scopedForMap: string[] = [];
    for (const k of rawPerMap[mapId]) {
      if (allMapScoped.has(k)) {
        perMapRequired[mapId].add(k);
        scopedForMap.push(k);
      }
    }
    MAP_EXCLUSIVE_ASSETS[mapId] = scopedForMap;
  }

  _registry = { perMapRequired, allMapScoped };
  return _registry;
}

export function isMapExclusiveAssetKey(key: string): boolean {
  return ensureRegistry().allMapScoped.has(key);
}

export function getMapScopedKeys(mapId: string): string[] {
  const reg = ensureRegistry();
  const resolved = resolveCanonicalMapId(mapId);
  return Array.from(reg.perMapRequired[resolved]);
}

export interface LazyLoadResult {
  activeMapId: CanonicalMapId;
  loadedKeys: string[];
  unloadedKeys: string[];
  activeTotal: number;
  skippedTotal: number;
}

export function loadMapExclusiveAssets(
  mapId: string,
  IMGS: Record<string, HTMLImageElement>,
  ASSETS: Record<string, string>,
  imageFactory?: () => HTMLImageElement
): LazyLoadResult {
  const reg = ensureRegistry();
  const resolved = resolveCanonicalMapId(mapId);
  const needed = reg.perMapRequired[resolved];

  const unloadedKeys: string[] = [];
  for (const k of reg.allMapScoped) {
    if (!needed.has(k) && IMGS[k]) {
      try {
        IMGS[k].src = "";
      } catch (_) {}
      delete IMGS[k];
      unloadedKeys.push(k);
    }
  }

  const loadedKeys: string[] = [];
  const makeImg = imageFactory || (() => new Image());
  for (const k of needed) {
    const src = ASSETS[k];
    if (!src) continue;
    if (!IMGS[k]) {
      const img = makeImg();
      try {
        img.decoding = "async";
      } catch (_) {}
      img.src = src;
      IMGS[k] = img;
      loadedKeys.push(k);
    }
  }

  return {
    activeMapId: resolved,
    loadedKeys,
    unloadedKeys,
    activeTotal: needed.size,
    skippedTotal: reg.allMapScoped.size - needed.size,
  };
}

export function getMapAssetLoadProgress(
  mapId: string,
  IMGS: Record<string, HTMLImageElement>,
  ASSETS?: Record<string, string>
): { ready: number; total: number; ratio: number; allReady: boolean } {
  const reg = ensureRegistry();
  const resolved = resolveCanonicalMapId(mapId);
  const needed = reg.perMapRequired[resolved];
  let ready = 0;
  let total = 0;
  for (const k of needed) {
    if (ASSETS && !ASSETS[k]) continue;
    total++;
    const img = IMGS[k];
    if (img && img.complete && img.naturalWidth > 0) ready++;
  }
  const ratio = total > 0 ? ready / total : 1;
  return { ready, total, ratio, allReady: ready >= total };
}

export function getLazyLoaderStats(
  activeMapId: string,
  IMGS: Record<string, HTMLImageElement>
): {
  activeMapId: CanonicalMapId;
  activeMapKeysLoaded: string[];
  inactiveMapKeysUnloaded: string[];
  totalMapScopedKeys: number;
  savedVramMb: number;
} {
  const reg = ensureRegistry();
  const resolved = resolveCanonicalMapId(activeMapId);
  const needed = reg.perMapRequired[resolved];

  const activeMapKeysLoaded: string[] = [];
  const inactiveMapKeysUnloaded: string[] = [];

  for (const k of reg.allMapScoped) {
    if (needed.has(k)) {
      if (IMGS[k]) activeMapKeysLoaded.push(k);
    } else if (!IMGS[k]) {
      inactiveMapKeysUnloaded.push(k);
    }
  }

  // Average decoded RGBA footprint per skipped map tile/prop/landmark/biome sheet (~0.55 MB each)
  const savedVramMb = Math.round(inactiveMapKeysUnloaded.length * 0.55 * 100) / 100;

  return {
    activeMapId: resolved,
    activeMapKeysLoaded,
    inactiveMapKeysUnloaded,
    totalMapScopedKeys: reg.allMapScoped.size,
    savedVramMb,
  };
}

export const isMapExclusiveKey = isMapExclusiveAssetKey;
