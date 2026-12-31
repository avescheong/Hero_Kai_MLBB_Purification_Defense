import { getOrBakeTilemapCanvas, isModularTilemap } from "./tilemapEngine";
import { BIOME_BOSS_SHEET_KEYS, resolveCanonicalMapId } from "./mapLoader";
import type { CameraBounds } from "../types/game";
import type { PixiSceneBridge } from "../render/rendererPixi";

const SPRITE_SHEET_KEYS = [
  "kai", "bugKing", "bugKingCaped", "swarm", "vfx", "statusVfx",
  "neutrals", "secrets", "voidVfx", "frostKing", "clockworkKing",
  "solarKing", "lotusSage", "ironwoodTank", "sunpetalArcher",
  "elemVfx", "mapProps", "venomKing", "stormKing", "extraSummons",
  "biomeLackeys", "biomeHabitatMobs"
] as const;

let currentMapKey = "";
const imgToKey = new WeakMap<HTMLImageElement, string>();

const _cssHexCache = new Map<string, number>();
export function cssColorToHex(color: string, fallback = 0x10b981): number {
  if (!color) return fallback;
  const cached = _cssHexCache.get(color);
  if (cached !== undefined) return cached;
  const cacheAndReturn = (val: number) => {
    if (_cssHexCache.size >= 128) _cssHexCache.clear();
    _cssHexCache.set(color, val);
    return val;
  };
  const trimmed = color.trim();
  if (trimmed.startsWith("#")) {
    const raw = trimmed.slice(1);
    const full = raw.length === 3
      ? raw[0] + raw[0] + raw[1] + raw[1] + raw[2] + raw[2]
      : raw.slice(0, 6);
    const parsed = Number.parseInt(full, 16);
    return Number.isFinite(parsed) ? cacheAndReturn(parsed) : fallback;
  }
  const m = trimmed.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (m) {
    const r = Math.min(255, Number(m[1]) || 0);
    const g = Math.min(255, Number(m[2]) || 0);
    const b = Math.min(255, Number(m[3]) || 0);
    return cacheAndReturn((r << 16) | (g << 8) | b);
  }
  return fallback;
}

export function registerImageKeys(imgs: Record<string, HTMLImageElement>): void {
  for (const [k, img] of Object.entries(imgs)) {
    if (img) imgToKey.set(img, k);
  }
}

export function getBridge(): PixiSceneBridge | null {
  const pb = window.KaiMLBB && window.KaiMLBB.PIXI_BRIDGE;
  if (!pb || !pb.bridge) return null;
  return pb.bridge as PixiSceneBridge;
}

export async function initAndMountPixi(
  targetCanvas: HTMLCanvasElement | null,
  vw: number,
  vh: number,
  assets: Record<string, string>,
  dpr?: number
): Promise<boolean> {
  const pb = window.KaiMLBB && window.KaiMLBB.PIXI_BRIDGE;
  if (!pb || typeof pb.init !== "function") return false;
  const ok = await pb.init(vw, vh, dpr);
  const bridge = getBridge();
  if (!ok || !bridge) return false;
  bridge.mountBehind(targetCanvas);
  if (targetCanvas) {
    bridge.resize(targetCanvas.clientWidth || vw, targetCanvas.clientHeight || vh, dpr);
  }
  for (const key of SPRITE_SHEET_KEYS) {
    const url = assets[key];
    if (url) bridge.preloadSheet(key, url, 4, 4, 2);
  }
  if (currentMapKey) {
    preloadPixiBiomeSheets(currentMapKey, assets);
  }
  return true;
}

export function preloadPixiBiomeSheets(mapId: string, assets: Record<string, string>): void {
  const bridge = getBridge();
  if (!bridge || !bridge.isActive()) return;
  const resolved = resolveCanonicalMapId(mapId);
  const biomeKeys = BIOME_BOSS_SHEET_KEYS[resolved] || [];
  for (const key of biomeKeys) {
    const url = assets[key];
    if (url) bridge.preloadSheet(key, url, 4, 4, 2);
  }
}

export function resetPixiAdapterState(): void {
  currentMapKey = "";
}

export function syncPixiBackdropTiles(
  mapId: string,
  world: { W: number; H: number; tiles?: Array<{ key: string; x: number; y: number; w: number; h: number }> | null },
  assets: Record<string, string>,
  cam: CameraBounds,
  imgs?: Record<string, HTMLImageElement>
): boolean {
  const bridge = getBridge();
  if (!bridge || !bridge.isActive()) return false;
  if (currentMapKey !== mapId) {
    bridge.clearTiles();
    currentMapKey = mapId;
  }
  if (isModularTilemap(mapId) && imgs) {
    const baked = getOrBakeTilemapCanvas(mapId, imgs);
    if (baked) {
      bridge.setCanvasTile(`tilemap:${mapId}`, baked.canvas, baked.version, 0, 0, world.W, world.H);
      bridge.cullBackdropTiles(cam, 128);
      return true;
    }
    return false;
  }
  if (world.tiles && world.tiles.length > 0) {
    let allLoaded = true;
    for (const tile of world.tiles) {
      const url = assets[tile.key];
      if (!url) continue;
      if (!bridge.hasTile(tile.key)) {
        allLoaded = false;
        void bridge.ensureTile(tile.key, url, tile.x, tile.y, tile.w, tile.h);
      }
    }
    bridge.cullBackdropTiles(cam, 128);
    return allLoaded;
  }
  const url = assets.backdrop;
  if (url) {
    if (!bridge.hasTile("backdrop")) {
      void bridge.ensureTile("backdrop", url, 0, 0, world.W, world.H);
      return false;
    }
    bridge.cullBackdropTiles(cam, 128);
    return true;
  }
  return false;
}

export function syncPixiOverlayTile(
  key: string,
  img: HTMLImageElement | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  cam: CameraBounds
): boolean {
  if (!img || !img.complete || img.naturalWidth <= 0) return false;
  const bridge = getBridge();
  if (!bridge || !bridge.isActive()) return false;
  const ok = bridge.setImageTile(key, img, x, y, w, h, 1);
  const margin = (typeof location !== "undefined" && location.search.includes("overview=1")) ? 2048 : 128;
  if (ok) bridge.cullBackdropTiles(cam, margin);
  return ok;
}

export function tryDrawGpuSprite(
  img: HTMLImageElement | null | undefined,
  col: number,
  row: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  flipX: boolean,
  alpha: number,
  cam: CameraBounds,
  rot = 0
): boolean {
  if (!img) return false;
  const bridge = getBridge();
  if (!bridge || !bridge.isActive()) return false;
  const key = imgToKey.get(img);
  if (!key) return false;
  const frames = bridge.getSheetFramesSync(key);
  if (!frames || frames.length === 0) return false;
  const idx = Math.max(0, Math.min(frames.length - 1, Math.floor(row) * 4 + Math.floor(col)));
  return bridge.drawSprite(
    { key, col, row, x: dx, y: dy, w: dw, h: dh, flipX, rot, alpha },
    cam,
    frames[idx]
  );
}

export function tryDrawGpuHpBar(
  x: number,
  y: number,
  w: number,
  h: number,
  ratio: number,
  color: string,
  cam?: CameraBounds
): boolean {
  const bridge = getBridge();
  if (!bridge || !bridge.isActive()) return false;
  bridge.drawWorldHpBar(x, y, w, h, ratio, cssColorToHex(color), cam);
  return true;
}

export function emitGpuGlow(
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha: number,
  cam: CameraBounds
): boolean {
  const bridge = getBridge();
  if (!bridge || !bridge.isActive()) return false;
  return bridge.drawGlow({ x, y, radius, color: cssColorToHex(color, 0xfde047), alpha }, cam);
}
