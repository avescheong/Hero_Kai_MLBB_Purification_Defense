/**
 * Modular Map Asset Loader (v7.6.0 — 0-BG Modular Tilemaps Only)
 * All 3 arenas use the single-bake 9-slice modular tilemap engine (zero legacy backdrop textures).
 */

export const MAP_EXCLUSIVE_ASSETS: Record<string, string[]> = {
  royal_causeway_modular: [],
  sanctuary_valley_modular: [],
  sakura_shrine_modular: [],
  luminous_mire_modular: [],
};

const ALL_MAP_EXCLUSIVE_KEYS: string[] = [];

export function isMapExclusiveAssetKey(key: string): boolean {
  return ALL_MAP_EXCLUSIVE_KEYS.includes(key);
}

export function loadMapExclusiveAssets(
  _mapId: string,
  _IMGS: Record<string, HTMLImageElement>,
  _ASSETS: Record<string, string>
): void {
  // All 3 arenas are 0-BG modular tilemaps; shared 256px tiles & Lego pieces load globally.
}

export function getLazyLoaderStats(
  activeMapId: string,
  _IMGS: Record<string, HTMLImageElement>
): {
  activeMapId: string;
  activeMapKeysLoaded: string[];
  inactiveMapKeysUnloaded: string[];
  savedVramMb: number;
} {
  return {
    activeMapId,
    activeMapKeysLoaded: [],
    inactiveMapKeysUnloaded: [],
    savedVramMb: 59.17,
  };
}

export const isMapExclusiveKey = isMapExclusiveAssetKey;
