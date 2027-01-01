/**
 * Plug-and-Play Map Pack Registry (v8.58.0)
 * Single Source of Truth for all modular arena definitions, extra required asset keys,
 * and biome boss sheets. To add a new arena in the future:
 *   1. Create src/maps/<newMap>.ts exporting a MapPackDefinition
 *   2. Register it in BUILTIN_MAP_PACKS below (or call registerMapPack at runtime)
 */
import type { CanonicalMapId, MapPackDefinition, TilemapDef } from "./types";
import { ROYAL_CAUSEWAY_MAP_PACK } from "./royalCauseway";
import { SANCTUARY_VALLEY_MAP_PACK } from "./sanctuaryValley";
import { SAKURA_SHRINE_MAP_PACK } from "./sakuraShrine";
import { LUMINOUS_MIRE_MAP_PACK } from "./luminousMire";

export type { CanonicalMapId, GroundDecalSpec, MapPackDefinition, TileKind, TilemapDef } from "./types";

export const CANONICAL_MAP_IDS = [
  "royal_causeway_modular",
  "sanctuary_valley_modular",
  "sakura_shrine_modular",
  "luminous_mire_modular",
] as const;

const BUILTIN_MAP_PACKS: readonly MapPackDefinition[] = [
  ROYAL_CAUSEWAY_MAP_PACK,
  SANCTUARY_VALLEY_MAP_PACK,
  SAKURA_SHRINE_MAP_PACK,
  LUMINOUS_MIRE_MAP_PACK,
];

export const MAP_PACKS: Record<string, MapPackDefinition> = {};
export const MODULAR_TILEMAPS: Record<string, TilemapDef> = {};
export const EXTRA_MAP_REQUIRED_KEYS: Record<string, readonly string[]> = {};
export const BIOME_BOSS_SHEET_KEYS: Record<string, readonly string[]> = {};

export function registerMapPack(pack: MapPackDefinition): void {
  MAP_PACKS[pack.id] = pack;
  MODULAR_TILEMAPS[pack.id] = pack.tilemapDef;
  EXTRA_MAP_REQUIRED_KEYS[pack.id] = pack.extraRequiredKeys;
  BIOME_BOSS_SHEET_KEYS[pack.id] = pack.biomeBossSheets;
}

for (const pack of BUILTIN_MAP_PACKS) {
  registerMapPack(pack);
}

export function getMapPack(mapId: string): MapPackDefinition | undefined {
  return MAP_PACKS[mapId];
}

export function listMapPacks(): MapPackDefinition[] {
  return Object.values(MAP_PACKS);
}

const LAZY_MAP_LOADERS: Record<string, () => Promise<MapPackDefinition>> = {};

/**
 * Register a lazy code-split loader for future 5th+ arenas without bloating the core tilemaps chunk.
 */
export function registerLazyMapLoader(mapId: string, loader: () => Promise<MapPackDefinition>): void {
  LAZY_MAP_LOADERS[mapId] = loader;
}

/**
 * Resolve any built-in or lazily registered map pack asynchronously.
 */
export async function loadMapPackDynamic(mapId: string): Promise<MapPackDefinition> {
  if (MAP_PACKS[mapId]) return MAP_PACKS[mapId];
  const loader = LAZY_MAP_LOADERS[mapId];
  if (loader) {
    const pack = await loader();
    registerMapPack(pack);
    return pack;
  }
  return ROYAL_CAUSEWAY_MAP_PACK;
}

export type BuiltinCanonicalMapId = CanonicalMapId;
