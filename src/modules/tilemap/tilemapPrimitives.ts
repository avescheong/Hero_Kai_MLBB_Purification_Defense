/**
 * Tilemap Baking Primitives & Asset Readiness Helpers (v8.61.0)
 */
import {
  EXTRA_MAP_REQUIRED_KEYS,
  MODULAR_TILEMAPS,
} from "../../maps";
import { getRoyalCausewayEleganceAssembly } from "../royalCausewayEleganceBlueprint";
import { getSanctuaryValleyEleganceAssembly } from "../sanctuaryValleyEleganceBlueprint";
import { getLuminousMireEleganceAssembly } from "../luminousMireEleganceBlueprint";
import { getSakuraEleganceAssembly } from "../sakuraEleganceBlueprint";

export const BASE_REQUIRED_TILE_KEYS = [
  "tileEmeraldGrass",
  "tileVoidGround",
  "tileCobbleRoad",
  "tileKoiWater",
  "decalFlowerClump",
  "decalCobbleMoss",
  "decalVoidCracks",
  "decalAutumnLeaves",
  "decalWaterRipple",
  "legoEmeraldIsland",
  "legoVoidPlatform",
  "legoRoadTile",
  "legoMidBridge",
  "legoRiverChannel",
  "legoGoldBorder",
  "legoMedallionGoldLotus",
] as const;

export function areTileAssetsReady(mapId: string, IMGS: Record<string, HTMLImageElement>): boolean {
  const def = MODULAR_TILEMAPS[mapId];
  if (def?.showcaseBackdropKey) {
    const bgImg = IMGS[def.showcaseBackdropKey];
    return Boolean(bgImg && bgImg.complete && bgImg.naturalWidth > 0);
  }
  for (const k of BASE_REQUIRED_TILE_KEYS) {
    const img = IMGS[k];
    if (!img || !img.complete || img.naturalWidth <= 0) return false;
  }
  const extra = EXTRA_MAP_REQUIRED_KEYS[mapId];
  if (extra) {
    for (const k of extra) {
      const img = IMGS[k];
      if (!img || !img.complete || img.naturalWidth <= 0) return false;
    }
  }
  if (def?.roadTileKey) {
    const rImg = IMGS[def.roadTileKey];
    if (!rImg || !rImg.complete || rImg.naturalWidth <= 0) return false;
  }
  if (def?.eastRoadTileKey) {
    const erImg = IMGS[def.eastRoadTileKey];
    if (!erImg || !erImg.complete || erImg.naturalWidth <= 0) return false;
  }
  return true;
}

export function fillTiledRect(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  tilePx: number
) {
  if (!Number.isFinite(tilePx) || tilePx <= 0 || !Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0 || !img) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const startX = Math.floor(x / tilePx) * tilePx;
  const startY = Math.floor(y / tilePx) * tilePx;
  for (let ty = startY; ty < y + h; ty += tilePx) {
    for (let tx = startX; tx < x + w; tx += tilePx) {
      ctx.drawImage(img, tx, ty, tilePx, tilePx);
    }
  }
  ctx.restore();
}

export function fillTiledPoly(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  poly: Array<[number, number]>,
  s: number,
  tilePx: number,
  borderStroke?: string
) {
  if (!poly.length || !Number.isFinite(tilePx) || tilePx <= 0 || !Number.isFinite(s) || s <= 0 || !img) return;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < poly.length; i++) {
    const px = Math.round(poly[i][0] * s);
    const py = Math.round(poly[i][1] * s);
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.clip();
  const startX = Math.floor(minX / tilePx) * tilePx;
  const startY = Math.floor(minY / tilePx) * tilePx;
  for (let ty = startY; ty < maxY; ty += tilePx) {
    for (let tx = startX; tx < maxX; tx += tilePx) {
      ctx.drawImage(img, tx, ty, tilePx, tilePx);
    }
  }
  ctx.restore();

  if (borderStroke) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < poly.length; i++) {
      const px = Math.round(poly[i][0] * s);
      const py = Math.round(poly[i][1] * s);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = borderStroke;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

export function getLegoAssemblyForMap(mapId: string) {
  if (mapId === "royal_causeway_modular") return getRoyalCausewayEleganceAssembly();
  if (mapId === "sanctuary_valley_modular") return getSanctuaryValleyEleganceAssembly();
  if (mapId === "luminous_mire_modular") return getLuminousMireEleganceAssembly();
  if (mapId === "sakura_shrine_modular") return getSakuraEleganceAssembly();
  return getSakuraEleganceAssembly();
}

export const MAX_TILEMAP_BAKE_DIM = 2048;

export function getEffectiveBakeScale(def: { W: number; H: number; bakeScale: number }): number {
  const w = Number.isFinite(def?.W) && def.W > 0 ? def.W : 1;
  const h = Number.isFinite(def?.H) && def.H > 0 ? def.H : 1;
  const rawScale = Number.isFinite(def?.bakeScale) && def.bakeScale > 0 ? def.bakeScale : 0.5;
  const maxDim = Math.max(w, h, 1);
  return Math.min(rawScale, MAX_TILEMAP_BAKE_DIM / maxDim);
}

