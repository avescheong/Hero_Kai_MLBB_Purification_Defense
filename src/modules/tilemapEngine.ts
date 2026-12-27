import { getSakuraLegoAssembly } from "./sakuraLegoBlueprint";
/**
 * Modular Tilemap Engine — Single-Bake Ground Texture + Unified Colliders (v7.4.0 Phase 2)
 * Stamps seamless 256x256 ground/water tiles + freely-rotated (0-360°) ground decals ONCE
 * into a single offscreen canvas texture (1 GPU draw call, zero legacy backdrop image needed).
 */

export type TileKind = "grass" | "road" | "void" | "water";

export interface GroundDecalSpec {
  assetKey: "decalSakuraPetals" | "decalLilyPads" | "decalMossStones" | "decalVoidCracks";
  x: number;
  y: number;
  size: number;
  rotDeg: number;
  alpha?: number;
}

export interface TilemapDef {
  id: string;
  W: number;
  H: number;
  bakeScale: number; // 0.5 => 1920x1080 crisp cached floor for 3840x2160 world
  tileSize: number;  // 256 world px
  lanes: number[];
  riverX1: number;
  riverX2: number;
  voidStartX: number;
  centerIsland: { x: number; y: number; r: number };
  westPlaza: { x1: number; y1: number; x2: number; y2: number };
  eastPlaza: { x1: number; y1: number; x2: number; y2: number };
  decals: GroundDecalSpec[];
}

export const MODULAR_TILEMAPS: Record<string, TilemapDef> = {
  sakura_shrine_modular: {
    id: "sakura_shrine_modular",
    W: 3840,
    H: 2160,
    bakeScale: 0.5,
    tileSize: 256,
    lanes: [360, 1080, 1800],
    riverX1: 1680,
    riverX2: 2160,
    voidStartX: 2160,
    centerIsland: { x: 1920, y: 1080, r: 235 },
    westPlaza: { x1: 150, y1: 680, x2: 820, y2: 1480 },
    eastPlaza: { x1: 3020, y1: 680, x2: 3690, y2: 1480 },
    decals: [
      // Scattered Sakura Petals across Western Sanctuary & Lanes (rotated 0-360°)
      { assetKey: "decalSakuraPetals", x: 340, y: 480, size: 220, rotDeg: 18, alpha: 0.92 },
      { assetKey: "decalSakuraPetals", x: 340, y: 1680, size: 220, rotDeg: 142, alpha: 0.92 },
      { assetKey: "decalSakuraPetals", x: 640, y: 860, size: 190, rotDeg: 75, alpha: 0.85 },
      { assetKey: "decalSakuraPetals", x: 640, y: 1300, size: 190, rotDeg: 235, alpha: 0.85 },
      { assetKey: "decalSakuraPetals", x: 980, y: 360, size: 175, rotDeg: 310, alpha: 0.82 },
      { assetKey: "decalSakuraPetals", x: 980, y: 1800, size: 175, rotDeg: 44, alpha: 0.82 },
      { assetKey: "decalSakuraPetals", x: 1220, y: 1080, size: 185, rotDeg: 198, alpha: 0.78 },
      { assetKey: "decalSakuraPetals", x: 1460, y: 540, size: 170, rotDeg: 112, alpha: 0.86 },
      { assetKey: "decalSakuraPetals", x: 1460, y: 1620, size: 170, rotDeg: 288, alpha: 0.86 },
      { assetKey: "decalSakuraPetals", x: 1820, y: 1020, size: 160, rotDeg: 52, alpha: 0.80 },
      { assetKey: "decalSakuraPetals", x: 2020, y: 1140, size: 160, rotDeg: 215, alpha: 0.80 },

      // Floating Lotus Lily Pads along the Koi Canal (rotated 0-360°)
      { assetKey: "decalLilyPads", x: 1810, y: 110, size: 180, rotDeg: 25, alpha: 0.95 },
      { assetKey: "decalLilyPads", x: 2040, y: 145, size: 165, rotDeg: 165, alpha: 0.95 },
      { assetKey: "decalLilyPads", x: 1790, y: 580, size: 195, rotDeg: 88, alpha: 0.96 },
      { assetKey: "decalLilyPads", x: 2055, y: 690, size: 175, rotDeg: 260, alpha: 0.96 },
      { assetKey: "decalLilyPads", x: 1795, y: 1460, size: 195, rotDeg: 132, alpha: 0.96 },
      { assetKey: "decalLilyPads", x: 2050, y: 1580, size: 175, rotDeg: 318, alpha: 0.96 },
      { assetKey: "decalLilyPads", x: 1820, y: 2040, size: 180, rotDeg: 47, alpha: 0.95 },
      { assetKey: "decalLilyPads", x: 2035, y: 2020, size: 165, rotDeg: 202, alpha: 0.95 },

      // Mossy Stepping Stones in Western Jungle & Crossroads (rotated 0-360°)
      { assetKey: "decalMossStones", x: 1120, y: 680, size: 210, rotDeg: 30, alpha: 0.90 },
      { assetKey: "decalMossStones", x: 1120, y: 1480, size: 210, rotDeg: 145, alpha: 0.90 },
      { assetKey: "decalMossStones", x: 1420, y: 840, size: 185, rotDeg: 250, alpha: 0.88 },
      { assetKey: "decalMossStones", x: 1420, y: 1320, size: 185, rotDeg: 80, alpha: 0.88 },
      { assetKey: "decalMossStones", x: 860, y: 560, size: 190, rotDeg: 192, alpha: 0.85 },
      { assetKey: "decalMossStones", x: 860, y: 1600, size: 190, rotDeg: 12, alpha: 0.85 },
      { assetKey: "decalMossStones", x: 1340, y: 210, size: 175, rotDeg: 305, alpha: 0.88 },
      { assetKey: "decalMossStones", x: 1340, y: 1950, size: 175, rotDeg: 118, alpha: 0.88 },

      // Glowing Void Ground Cracks on Eastern AI Citadel Half (rotated 0-360°)
      { assetKey: "decalVoidCracks", x: 2420, y: 640, size: 210, rotDeg: 15, alpha: 0.90 },
      { assetKey: "decalVoidCracks", x: 2420, y: 1520, size: 210, rotDeg: 172, alpha: 0.90 },
      { assetKey: "decalVoidCracks", x: 2740, y: 420, size: 195, rotDeg: 95, alpha: 0.88 },
      { assetKey: "decalVoidCracks", x: 2740, y: 1740, size: 195, rotDeg: 265, alpha: 0.88 },
      { assetKey: "decalVoidCracks", x: 2660, y: 1080, size: 225, rotDeg: 42, alpha: 0.86 },
      { assetKey: "decalVoidCracks", x: 3020, y: 840, size: 205, rotDeg: 210, alpha: 0.92 },
      { assetKey: "decalVoidCracks", x: 3020, y: 1320, size: 205, rotDeg: 325, alpha: 0.92 },
      { assetKey: "decalVoidCracks", x: 3360, y: 560, size: 190, rotDeg: 64, alpha: 0.88 },
      { assetKey: "decalVoidCracks", x: 3360, y: 1600, size: 190, rotDeg: 244, alpha: 0.88 },
    ],
  },
};

interface CachedBake {
  canvas: HTMLCanvasElement;
  version: number;
  complete: boolean;
}

const bakedCache = new Map<string, CachedBake>();
let bakeVersionCounter = 1;

const REQUIRED_TILE_KEYS = [
  "tileGrassMeadow",
  "tileStoneRoad",
  "tileVoidGround",
  "tileKoiWater",
  "decalSakuraPetals",
  "decalLilyPads",
  "decalMossStones",
  "decalVoidCracks",
  "legoBridgeDeckMid",
  "legoBridgeEndCap",
  "legoBankSanctuary",
  "legoBankVoid",
  "legoStairsStone",
  "legoMedallionGoldLotus",
  "legoMedallionVoidRune",
  "legoIslandSunkenRing",
] as const;

export function isModularTilemap(mapId: string): boolean {
  return Boolean(MODULAR_TILEMAPS[mapId]);
}

function areTileAssetsReady(IMGS: Record<string, HTMLImageElement>): boolean {
  for (const k of REQUIRED_TILE_KEYS) {
    const img = IMGS[k];
    if (!img || !img.complete || img.naturalWidth <= 0) return false;
  }
  return true;
}

function fillTiledRect(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  tilePx: number
) {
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

export function getOrBakeTilemapCanvas(
  mapId: string,
  IMGS: Record<string, HTMLImageElement>
): { canvas: HTMLCanvasElement; version: number; complete: boolean } | null {
  const def = MODULAR_TILEMAPS[mapId];
  if (!def) return null;

  const existing = bakedCache.get(mapId);
  if (existing && existing.complete) return existing;

  const assetsReady = areTileAssetsReady(IMGS);
  if (existing && !assetsReady) return existing;

  const s = def.bakeScale;
  const cw = Math.round(def.W * s);
  const ch = Math.round(def.H * s);
  const canvas = existing ? existing.canvas : document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const tPx = Math.round(def.tileSize * s);

  if (!assetsReady) {
    // Clean fast placeholder gradient while 256px WebPs finish decoding (1-2 frames)
    const grad = ctx.createLinearGradient(0, 0, cw, 0);
    grad.addColorStop(0, "#3b6e3c");
    grad.addColorStop(0.45, "#2f5f3a");
    grad.addColorStop(0.5, "#1f7d82");
    grad.addColorStop(0.56, "#2c2538");
    grad.addColorStop(1, "#231c31");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cw, ch);
    const entry: CachedBake = { canvas, version: bakeVersionCounter++, complete: false };
    bakedCache.set(mapId, entry);
    return entry;
  }

  // 1. Base Ground Biomes: Western Sanctuary Meadow + Eastern Void Courtyard
  fillTiledRect(ctx, IMGS.tileGrassMeadow, 0, 0, Math.round(def.voidStartX * s), ch, tPx);
  fillTiledRect(ctx, IMGS.tileVoidGround, Math.round(def.voidStartX * s), 0, cw - Math.round(def.voidStartX * s), ch, tPx);

  // 2. Stone Road Lanes (Top, Mid, Bot) + Connecting Courtyard Promenades
  const drawStoneLane = (x1: number, y1: number, x2: number, y2: number) => {
    const rx = Math.round(x1 * s);
    const ry = Math.round(y1 * s);
    const rw = Math.round((x2 - x1) * s);
    const rh = Math.round((y2 - y1) * s);
    // Soft mossy curb shadow
    ctx.save();
    ctx.fillStyle = "rgba(18, 30, 22, 0.34)";
    ctx.fillRect(rx - 4, ry - 4, rw + 8, rh + 8);
    ctx.restore();
    fillTiledRect(ctx, IMGS.tileStoneRoad, rx, ry, rw, rh, tPx);
    // Subtle gold-stone border trim
    ctx.save();
    ctx.strokeStyle = "rgba(214, 198, 154, 0.55)";
    ctx.lineWidth = 2;
    ctx.strokeRect(rx + 1, ry + 1, rw - 2, rh - 2);
    ctx.restore();
  };

  // Horizontal lanes (left of river & right of river)
  for (const ly of def.lanes) {
    drawStoneLane(420, ly - 78, def.riverX1 + 12, ly + 78);
    drawStoneLane(def.riverX2 - 12, ly - 78, 3420, ly + 78);
  }
  // Vertical connector avenues on West & East sanctuary edges
  drawStoneLane(420 - 68, 360 - 78, 420 + 68, 1800 + 78);
  drawStoneLane(3420 - 68, 360 - 78, 3420 + 68, 1800 + 78);

  // Western Sanctuary Plaza & Eastern Void Citadel Plaza
  drawStoneLane(def.westPlaza.x1, def.westPlaza.y1, def.westPlaza.x2, def.westPlaza.y2);
  // Dark violet glaze over Eastern Void Plaza so Void citadel feels distinct
  drawStoneLane(def.eastPlaza.x1, def.eastPlaza.y1, def.eastPlaza.x2, def.eastPlaza.y2);
  ctx.save();
  ctx.fillStyle = "rgba(38, 20, 62, 0.56)";
  ctx.fillRect(
    Math.round(def.eastPlaza.x1 * s),
    Math.round(def.eastPlaza.y1 * s),
    Math.round((def.eastPlaza.x2 - def.eastPlaza.x1) * s),
    Math.round((def.eastPlaza.y2 - def.eastPlaza.y1) * s)
  );
  ctx.restore();

  // 3. Central Turquoise Koi-Lotus River Canal + Circular Central Lake Basin (Matches Sakura Shrine!)
  const rx1 = Math.round(def.riverX1 * s);
  const rw = Math.round((def.riverX2 - def.riverX1) * s);
  const ix = Math.round(def.centerIsland.x * s);
  const iy = Math.round(def.centerIsland.y * s);
  const basinR = Math.round(455 * s);

  // Deep shoreline ambient shadow around canal & circular lake
  ctx.save();
  ctx.fillStyle = "rgba(10, 30, 34, 0.52)";
  ctx.fillRect(rx1 - 10, 0, rw + 20, ch);
  ctx.beginPath();
  ctx.arc(ix, iy, basinR + 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Fill river canal & circular basin with seamless turquoise koi water
  fillTiledRect(ctx, IMGS.tileKoiWater, rx1, 0, rw, ch, tPx);
  ctx.save();
  ctx.beginPath();
  ctx.arc(ix, iy, basinR, 0, Math.PI * 2);
  ctx.clip();
  fillTiledRect(ctx, IMGS.tileKoiWater, ix - basinR, iy - basinR, basinR * 2, basinR * 2, tPx);
  // Subtle turquoise-teal radial glow in center basin
  const basinGlow = ctx.createRadialGradient(ix, iy, basinR * 0.25, ix, iy, basinR);
  basinGlow.addColorStop(0, "rgba(80, 235, 220, 0.16)");
  basinGlow.addColorStop(1, "rgba(6, 46, 54, 0.28)");
  ctx.fillStyle = basinGlow;
  ctx.fillRect(ix - basinR, iy - basinR, basinR * 2, basinR * 2);
  ctx.restore();

  // 4. Stamp Modular 9-Slice Lego Ground Pieces (Riverbank Cliffs, Medallions, Stairs, Bridge Decks & End-Caps)
  const legoAssembly = getSakuraLegoAssembly();
  for (const st of legoAssembly.groundStamps) {
    const img = IMGS[st.imgKey];
    if (!img || !img.complete || img.naturalWidth <= 0) continue;
    const sx = Math.round(st.x * s);
    const sy = Math.round(st.y * s);
    const sw = Math.round(st.w * s);
    const sh = Math.round(st.h * s);
    ctx.save();
    ctx.globalAlpha = st.alpha ?? 1.0;
    ctx.translate(sx, sy);
    if (st.rotation) ctx.rotate(st.rotation);
    if (st.flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, -sw / 2, -sh / 2, sw, sh);
    ctx.restore();
  }

  // 6. Stamp Freely-Rotated (0-360°) Ground Decals for Hand-Painted Organic Variety
  for (const d of def.decals) {
    const img = IMGS[d.assetKey];
    if (!img || !img.complete || img.naturalWidth <= 0) continue;
    const dx = Math.round(d.x * s);
    const dy = Math.round(d.y * s);
    const dw = Math.round(d.size * s);
    const dh = Math.round((d.size * img.naturalHeight / img.naturalWidth) * s);
    ctx.save();
    ctx.globalAlpha = d.alpha ?? 0.9;
    ctx.translate(dx, dy);
    ctx.rotate((d.rotDeg * Math.PI) / 180);
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  }

  // Soft twilight atmospheric tint on Eastern Void half
  const voidGrad = ctx.createLinearGradient(Math.round(def.riverX2 * s), 0, cw, 0);
  voidGrad.addColorStop(0, "rgba(32, 12, 54, 0.0)");
  voidGrad.addColorStop(0.35, "rgba(32, 12, 54, 0.14)");
  voidGrad.addColorStop(1, "rgba(22, 8, 42, 0.28)");
  ctx.fillStyle = voidGrad;
  ctx.fillRect(Math.round(def.riverX2 * s), 0, cw - Math.round(def.riverX2 * s), ch);

  const entry: CachedBake = { canvas, version: bakeVersionCounter++, complete: true };
  bakedCache.set(mapId, entry);
  return entry;
}

export function drawBakedTilemap2D(
  ctx: CanvasRenderingContext2D,
  mapId: string,
  IMGS: Record<string, HTMLImageElement>,
  viewL: number,
  viewT: number,
  viewR: number,
  viewB: number
): boolean {
  const def = MODULAR_TILEMAPS[mapId];
  if (!def) return false;
  const baked = getOrBakeTilemapCanvas(mapId, IMGS);
  if (!baked) return false;

  const s = def.bakeScale;
  const visW = Math.max(1, viewR - viewL);
  const visH = Math.max(1, viewB - viewT);
  ctx.drawImage(
    baked.canvas,
    viewL * s, viewT * s, visW * s, visH * s,
    viewL, viewT, visW, visH
  );
  return true;
}

export function getTilemapTelemetry(mapId: string): {
  isModular: boolean;
  bakedComplete: boolean;
  bakedDimensions: string | null;
  decalCount: number;
} {
  const def = MODULAR_TILEMAPS[mapId];
  if (!def) return { isModular: false, bakedComplete: false, bakedDimensions: null, decalCount: 0 };
  const entry = bakedCache.get(mapId);
  return {
    isModular: true,
    bakedComplete: Boolean(entry && entry.complete),
    bakedDimensions: entry ? `${entry.canvas.width}x${entry.canvas.height}` : null,
    decalCount: def.decals.length,
  };
}
