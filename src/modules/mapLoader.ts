/**
 * Per-Map Lazy Texture Loader & VRAM Manager (v7.2.0)
 * Loads only the active map's heavy backdrop tiles and releases inactive map
 * textures on map switch so adding 5–10+ future maps never inflates mobile VRAM.
 */

export const MAP_EXCLUSIVE_KEYS: Record<string, string[]> = {
  royal_causeway: ["backdrop"],
  sanctuary_valley: ["valleyTL", "valleyTR", "valleyBL", "valleyBR", "valleyProps"],
  sakura_lotus_shrine: ["sakuraBackdrop"],
  sakura_shrine_modular: [],
};

const ALL_MAP_EXCLUSIVE_SET = new Set<string>(
  Object.values(MAP_EXCLUSIVE_KEYS).flat()
);

// Estimated uncompressed RGBA VRAM per heavy key (MB) for live telemetry
const KEY_VRAM_MB: Record<string, number> = {
  backdrop: 6.86,
  valleyTL: 9.0,
  valleyTR: 9.0,
  valleyBL: 9.0,
  valleyBR: 9.0,
  valleyProps: 2.25,
  sakuraBackdrop: 14.06,
};

export function isMapExclusiveKey(key: string): boolean {
  return ALL_MAP_EXCLUSIVE_SET.has(key);
}

export function loadMapExclusiveAssets(
  activeMapId: string,
  IMGS: Record<string, HTMLImageElement>,
  ASSETS: Record<string, string>
): { loaded: string[]; unloaded: string[]; savedVramMb: number } {
  const needed = new Set<string>(MAP_EXCLUSIVE_KEYS[activeMapId] || MAP_EXCLUSIVE_KEYS.royal_causeway);
  const loaded: string[] = [];
  const unloaded: string[] = [];

  // 1. Unload inactive map textures to free mobile GPU/RAM
  ALL_MAP_EXCLUSIVE_SET.forEach((key) => {
    if (!needed.has(key) && IMGS[key]) {
      try {
        IMGS[key].src = "";
      } catch {
        /* ignore */
      }
      delete IMGS[key];
      unloaded.push(key);
    }
  });

  // 2. Lazily load active map textures if not already present
  needed.forEach((key) => {
    const src = ASSETS[key];
    if (!src) return;
    if (!IMGS[key] || !IMGS[key].src) {
      const img = new Image();
      img.src = src;
      IMGS[key] = img;
      loaded.push(key);
    }
  });

  let savedVramMb = 0;
  ALL_MAP_EXCLUSIVE_SET.forEach((key) => {
    if (!needed.has(key)) savedVramMb += KEY_VRAM_MB[key] || 0;
  });

  return {
    loaded,
    unloaded,
    savedVramMb: Math.round(savedVramMb * 100) / 100,
  };
}

export function getLazyLoaderStats(
  activeMapId: string,
  IMGS: Record<string, HTMLImageElement>
): { activeMapId: string; activeMapKeysLoaded: string[]; inactiveMapKeysUnloaded: string[]; savedVramMb: number } {
  const needed = new Set<string>(MAP_EXCLUSIVE_KEYS[activeMapId] || MAP_EXCLUSIVE_KEYS.royal_causeway);
  const activeMapKeysLoaded: string[] = [];
  const inactiveMapKeysUnloaded: string[] = [];
  let savedVramMb = 0;

  ALL_MAP_EXCLUSIVE_SET.forEach((key) => {
    if (needed.has(key)) {
      if (IMGS[key]) activeMapKeysLoaded.push(key);
    } else {
      if (!IMGS[key]) {
        inactiveMapKeysUnloaded.push(key);
        savedVramMb += KEY_VRAM_MB[key] || 0;
      }
    }
  });

  return {
    activeMapId,
    activeMapKeysLoaded,
    inactiveMapKeysUnloaded,
    savedVramMb: Math.round(savedVramMb * 100) / 100,
  };
}
