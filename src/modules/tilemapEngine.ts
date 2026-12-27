import { getSakuraLegoAssembly } from "./sakuraLegoBlueprint";
import { getRoyalCausewayLegoAssembly } from "./royalCausewayLegoBlueprint";
import { getSanctuaryValleyLegoAssembly } from "./sanctuaryValleyLegoBlueprint";
import { getLuminousMireLegoAssembly } from "./luminousMireLegoBlueprint";
/**
 * Modular Tilemap Engine — Single-Bake Ground Texture + Unified Colliders (v7.6.0)
 * Stamps seamless 256x256 ground/water tiles + modular 9-slice Lego ground pieces +
 * freely-rotated (0-360°) ground decals ONCE into a single offscreen canvas texture
 * (1 GPU draw call, zero legacy backdrop image needed).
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
  bakeScale: number;
  tileSize: number; // 256 world px
  baseGroundTileKey?: string;
  roadTileKey?: string;
  roadBorderColor?: string;
  roadShadowColor?: string;
  lanes: number[];
  laneX1?: number;
  laneX2?: number;
  laneHalfW?: number;
  verticalConnectors?: Array<{ x: number; y1: number; y2: number; halfW?: number }>;
  diagLanes?: Array<Array<[number, number]>>;
  waterPolys?: Array<Array<[number, number]>>;
  riverX1: number;
  riverX2: number;
  voidStartX: number;
  centerIsland: { x: number; y: number; r: number };
  centerBasinR?: number;
  westPlaza: { x1: number; y1: number; x2: number; y2: number };
  skipWestPlazaRect?: boolean;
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
    laneX1: 420,
    laneX2: 3420,
    laneHalfW: 78,
    verticalConnectors: [
      { x: 420, y1: 360 - 78, y2: 1800 + 78, halfW: 68 },
      { x: 3420, y1: 360 - 78, y2: 1800 + 78, halfW: 68 },
    ],
    riverX1: 1680,
    riverX2: 2160,
    voidStartX: 2160,
    centerIsland: { x: 1920, y: 1080, r: 235 },
    centerBasinR: 455,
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

  royal_causeway_modular: {
    id: "royal_causeway_modular",
    W: 3840,
    H: 1646,
    bakeScale: 0.5,
    tileSize: 256,
    roadBorderColor: "rgba(222, 206, 162, 0.55)",
    roadShadowColor: "rgba(18, 30, 22, 0.34)",
    lanes: [844],
    laneX1: 880,
    laneX2: 3480,
    laneHalfW: 112,
    riverX1: 2040,
    riverX2: 2700,
    voidStartX: 2620,
    waterPolys: [
      // Diagonal turquoise river north of the bridge (matches terrain.ts)
      [[1030, 0], [2020, 0], [2330, 390], [2680, 725], [2060, 725], [1860, 495], [1640, 465], [1510, 320], [1370, 215], [1160, 145], [1030, 95]],
      // Diagonal turquoise river south of the bridge (matches terrain.ts)
      [[2140, 980], [2680, 980], [2920, 1646], [2360, 1646]],
      // Water channel passing directly under the arched lotus bridge
      [[2060, 715], [2680, 715], [2680, 990], [2140, 990]],
    ],
    centerIsland: { x: 2370, y: 844, r: 0 },
    centerBasinR: 0,
    westPlaza: { x1: 260, y1: 560, x2: 920, y2: 1120 },
    skipWestPlazaRect: true,
    eastPlaza: { x1: 2740, y1: 455, x2: 3740, y2: 1235 },
    decals: [
      // Sunlit moss stepping stones & Atelier terrace accents
      { assetKey: "decalMossStones", x: 1120, y: 540, size: 195, rotDeg: 22, alpha: 0.88 },
      { assetKey: "decalMossStones", x: 1480, y: 560, size: 185, rotDeg: 138, alpha: 0.86 },
      { assetKey: "decalMossStones", x: 1180, y: 1260, size: 205, rotDeg: 64, alpha: 0.90 },
      { assetKey: "decalMossStones", x: 1620, y: 1180, size: 190, rotDeg: 225, alpha: 0.88 },
      { assetKey: "decalMossStones", x: 1940, y: 1180, size: 180, rotDeg: 310, alpha: 0.85 },
      // Floating lotus pads in the diagonal river
      { assetKey: "decalLilyPads", x: 1680, y: 160, size: 175, rotDeg: 34, alpha: 0.95 },
      { assetKey: "decalLilyPads", x: 2060, y: 455, size: 185, rotDeg: 168, alpha: 0.96 },
      { assetKey: "decalLilyPads", x: 2320, y: 590, size: 170, rotDeg: 274, alpha: 0.95 },
      { assetKey: "decalLilyPads", x: 2420, y: 1135, size: 185, rotDeg: 85, alpha: 0.96 },
      { assetKey: "decalLilyPads", x: 2680, y: 1510, size: 175, rotDeg: 210, alpha: 0.94 },
      // Scattered petals near west Sanctuary Citadel garden fringes
      { assetKey: "decalSakuraPetals", x: 1020, y: 495, size: 175, rotDeg: 45, alpha: 0.72 },
      { assetKey: "decalSakuraPetals", x: 640, y: 1215, size: 180, rotDeg: 195, alpha: 0.76 },
      // Glowing Void cracks in East Obsidian Bastion
      { assetKey: "decalVoidCracks", x: 2940, y: 640, size: 215, rotDeg: 18, alpha: 0.92 },
      { assetKey: "decalVoidCracks", x: 2940, y: 1050, size: 215, rotDeg: 195, alpha: 0.92 },
      { assetKey: "decalVoidCracks", x: 3220, y: 844, size: 230, rotDeg: 74, alpha: 0.88 },
      { assetKey: "decalVoidCracks", x: 3460, y: 580, size: 195, rotDeg: 285, alpha: 0.90 },
      { assetKey: "decalVoidCracks", x: 3460, y: 1110, size: 195, rotDeg: 122, alpha: 0.90 },
    ],
  },

  luminous_mire_modular: {
    id: "luminous_mire_modular",
    W: 4200,
    H: 2100,
    bakeScale: 0.5,
    tileSize: 256,
    baseGroundTileKey: "tileMirePeatGround",
    roadTileKey: "tileMireBoardwalkRoad",
    roadBorderColor: "rgba(30, 58, 56, 0.52)",
    roadShadowColor: "rgba(8, 18, 22, 0.48)",
    lanes: [560, 1540],
    laneX1: 860,
    laneX2: 3340,
    laneHalfW: 86,
    diagLanes: [
      [[690, 960], [920, 474], [1080, 646], [850, 1120]],
      [[690, 1140], [850, 980], [1080, 1454], [920, 1626]],
      [[3180, 474], [3520, 860], [3380, 1000], [3080, 646]],
      [[3080, 1454], [3380, 1100], [3520, 1240], [3180, 1626]],
    ],
    riverX1: 1920,
    riverX2: 2280,
    voidStartX: 2880,
    centerIsland: { x: 2100, y: 1050, r: 145 },
    centerBasinR: 325,
    westPlaza: { x1: 180, y1: 720, x2: 880, y2: 1380 },
    skipWestPlazaRect: true,
    eastPlaza: { x1: 3360, y1: 520, x2: 4140, y2: 1580 },
    decals: [
      { assetKey: "decalLilyPads", x: 2020, y: 180, size: 185, rotDeg: 22, alpha: 0.96 },
      { assetKey: "decalLilyPads", x: 2180, y: 390, size: 175, rotDeg: 148, alpha: 0.96 },
      { assetKey: "decalLilyPads", x: 2010, y: 760, size: 190, rotDeg: 78, alpha: 0.96 },
      { assetKey: "decalLilyPads", x: 2190, y: 1340, size: 190, rotDeg: 252, alpha: 0.96 },
      { assetKey: "decalLilyPads", x: 2020, y: 1740, size: 180, rotDeg: 115, alpha: 0.96 },
      { assetKey: "decalLilyPads", x: 2180, y: 1930, size: 185, rotDeg: 305, alpha: 0.96 },
      { assetKey: "decalMossStones", x: 1120, y: 840, size: 200, rotDeg: 35, alpha: 0.88 },
      { assetKey: "decalMossStones", x: 1120, y: 1260, size: 200, rotDeg: 155, alpha: 0.88 },
      { assetKey: "decalMossStones", x: 1720, y: 1050, size: 195, rotDeg: 84, alpha: 0.86 },
      { assetKey: "decalMossStones", x: 2480, y: 1050, size: 195, rotDeg: 264, alpha: 0.86 },
      { assetKey: "decalVoidCracks", x: 3180, y: 760, size: 205, rotDeg: 18, alpha: 0.90 },
      { assetKey: "decalVoidCracks", x: 3180, y: 1340, size: 205, rotDeg: 196, alpha: 0.90 },
      { assetKey: "decalVoidCracks", x: 3620, y: 1050, size: 225, rotDeg: 68, alpha: 0.90 },
    ],
  },
  sanctuary_valley_modular: {
    id: "sanctuary_valley_modular",
    W: 5120,
    H: 2880,
    bakeScale: 0.5, // 2560x1440 single-bake texture vs four 2560x1440 legacy tiles!
    tileSize: 256,
    baseGroundTileKey: "tileValleyGoldenMeadow",
    roadTileKey: "tileValleyMossFlagstone",
    roadBorderColor: "rgba(88, 114, 72, 0.42)",
    roadShadowColor: "rgba(18, 30, 18, 0.30)",
    lanes: [760, 2120],
    laneX1: 1120,
    laneX2: 4000,
    laneHalfW: 110,
    diagLanes: [
      // West Citadel Stairs -> Top Lane (extends cleanly under east stairs)
      [[740, 1340], [1160, 650], [1340, 870], [920, 1500]],
      // West Citadel Stairs -> Bot Lane (extends cleanly under east stairs)
      [[740, 1540], [920, 1380], [1340, 2010], [1160, 2230]],
      // Top Lane -> East Void Bastion (45-deg obsidian connector)
      [[3820, 650], [4280, 1180], [4120, 1340], [3720, 870]],
      // Bot Lane -> East Void Bastion (45-deg obsidian connector)
      [[3720, 2010], [4120, 1540], [4280, 1700], [3820, 2230]],
    ],
    riverX1: 2320,
    riverX2: 2800,
    voidStartX: 2800,
    centerIsland: { x: 2560, y: 1440, r: 135 },
    centerBasinR: 345,
    westPlaza: { x1: 180, y1: 1020, x2: 980, y2: 1860 },
    skipWestPlazaRect: true,
    eastPlaza: { x1: 4050, y1: 600, x2: 5040, y2: 2280 },
    decals: [
      // Floating lotus lily pads along vertical river
      { assetKey: "decalLilyPads", x: 2450, y: 170, size: 190, rotDeg: 28, alpha: 0.95 },
      { assetKey: "decalLilyPads", x: 2670, y: 520, size: 180, rotDeg: 175, alpha: 0.95 },
      { assetKey: "decalLilyPads", x: 2440, y: 1030, size: 195, rotDeg: 82, alpha: 0.96 },
      { assetKey: "decalLilyPads", x: 2680, y: 1840, size: 195, rotDeg: 255, alpha: 0.96 },
      { assetKey: "decalLilyPads", x: 2450, y: 2360, size: 180, rotDeg: 134, alpha: 0.95 },
      { assetKey: "decalLilyPads", x: 2670, y: 2710, size: 190, rotDeg: 312, alpha: 0.95 },
      // Mossy stepping stones in West & Mid Jungle clearings
      { assetKey: "decalMossStones", x: 1420, y: 1140, size: 215, rotDeg: 20, alpha: 0.88 },
      { assetKey: "decalMossStones", x: 1420, y: 1740, size: 215, rotDeg: 160, alpha: 0.88 },
      { assetKey: "decalMossStones", x: 1960, y: 1440, size: 220, rotDeg: 78, alpha: 0.90 },
      { assetKey: "decalMossStones", x: 1820, y: 460, size: 190, rotDeg: 240, alpha: 0.85 },
      { assetKey: "decalMossStones", x: 1820, y: 2420, size: 190, rotDeg: 112, alpha: 0.85 },
      // Scattered petals near West Sanctuary Citadel garden fringes
      { assetKey: "decalSakuraPetals", x: 480, y: 865, size: 195, rotDeg: 35, alpha: 0.76 },
      { assetKey: "decalSakuraPetals", x: 610, y: 1920, size: 195, rotDeg: 215, alpha: 0.76 },
      // Glowing Void cracks across East Jungle & Void Bastion
      { assetKey: "decalVoidCracks", x: 3180, y: 960, size: 220, rotDeg: 15, alpha: 0.88 },
      { assetKey: "decalVoidCracks", x: 3180, y: 1920, size: 220, rotDeg: 188, alpha: 0.88 },
      { assetKey: "decalVoidCracks", x: 3680, y: 1440, size: 235, rotDeg: 62, alpha: 0.90 },
      { assetKey: "decalVoidCracks", x: 4240, y: 1040, size: 220, rotDeg: 295, alpha: 0.92 },
      { assetKey: "decalVoidCracks", x: 4240, y: 1840, size: 220, rotDeg: 118, alpha: 0.92 },
      { assetKey: "decalVoidCracks", x: 4680, y: 840, size: 210, rotDeg: 44, alpha: 0.90 },
      { assetKey: "decalVoidCracks", x: 4680, y: 2040, size: 210, rotDeg: 232, alpha: 0.90 },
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

const BASE_REQUIRED_TILE_KEYS = [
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
  "legoMedallionGoldLotus",
] as const;

const EXTRA_MAP_REQUIRED_KEYS: Record<string, readonly string[]> = {
  sakura_shrine_modular: ["legoStairsStone", "legoMedallionVoidRune", "legoIslandSunkenRing"],
  royal_causeway_modular: [
    "sanctuaryCitadelWhole",
    "legoRapidsWaterfall",
    "legoShrineRuneRing",
    "legoDirtTrailPatch",
    "legoJunglePadStone",
    "legoVoidRiftFloor",
  ],
  luminous_mire_modular: [
    "mireStiltCitadelWhole",
    "tileMirePeatGround",
    "tileMireBoardwalkRoad",
    "legoMudBogPool",
    "legoTimberBoardwalk",
    "legoRapidsWaterfall",
    "legoIslandPoolCenter",
    "legoJunglePadStone",
    "legoVoidRiftFloor",
  ],
  sanctuary_valley_modular: [
    "valleySylvanCitadelWhole",
    "tileValleyGoldenMeadow",
    "tileValleyMossFlagstone",
    "legoRapidsWaterfall",
    "legoIslandPoolCenter",
    "legoDirtTrailPatch",
    "legoJunglePadStone",
    "legoVoidRiftFloor",
  ],
};

export function isModularTilemap(mapId: string): boolean {
  return Boolean(MODULAR_TILEMAPS[mapId]);
}

function areTileAssetsReady(mapId: string, IMGS: Record<string, HTMLImageElement>): boolean {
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

function fillTiledPoly(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  poly: Array<[number, number]>,
  s: number,
  tilePx: number,
  borderStroke?: string
) {
  if (!poly.length) return;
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

function getLegoAssemblyForMap(mapId: string) {
  if (mapId === "royal_causeway_modular") return getRoyalCausewayLegoAssembly();
  if (mapId === "sanctuary_valley_modular") return getSanctuaryValleyLegoAssembly();
  if (mapId === "luminous_mire_modular") return getLuminousMireLegoAssembly();
  return getSakuraLegoAssembly();
}

export function getOrBakeTilemapCanvas(
  mapId: string,
  IMGS: Record<string, HTMLImageElement>
): { canvas: HTMLCanvasElement; version: number; complete: boolean } | null {
  const def = MODULAR_TILEMAPS[mapId];
  if (!def) return null;

  const existing = bakedCache.get(mapId);
  if (existing && existing.complete) return existing;

  const assetsReady = areTileAssetsReady(mapId, IMGS);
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
  const baseGroundImg = (def.baseGroundTileKey && IMGS[def.baseGroundTileKey]) || IMGS.tileGrassMeadow;
  fillTiledRect(ctx, baseGroundImg, 0, 0, Math.round(def.voidStartX * s), ch, tPx);
  fillTiledRect(ctx, IMGS.tileVoidGround, Math.round(def.voidStartX * s), 0, cw - Math.round(def.voidStartX * s), ch, tPx);

  // 2. Unified Two-Pass Road Network (Zero internal intersection seams or harsh square joints!)
  const roadImg = (def.roadTileKey && IMGS[def.roadTileKey]) || IMGS.tileStoneRoad;
  const roadBorder = def.roadBorderColor ?? "rgba(214, 198, 154, 0.55)";
  const roadShadow = def.roadShadowColor ?? "rgba(18, 30, 22, 0.34)";
  const laneX1 = def.laneX1 ?? 420;
  const laneX2 = def.laneX2 ?? (def.W - 420);
  const laneHalfW = def.laneHalfW ?? 78;

  const traceRoundRect = (x1: number, y1: number, x2: number, y2: number, rad = 18) => {
    const rx = Math.round(x1 * s);
    const ry = Math.round(y1 * s);
    const rw = Math.round((x2 - x1) * s);
    const rh = Math.round((y2 - y1) * s);
    const rr = Math.min(Math.round(rad * s), rw * 0.5, rh * 0.5);
    ctx.roundRect(rx, ry, rw, rh, rr);
  };
  const tracePoly = (poly: Array<[number, number]>) => {
    for (let i = 0; i < poly.length; i++) {
      const px = Math.round(poly[i][0] * s);
      const py = Math.round(poly[i][1] * s);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };
  const traceAllRoads = () => {
    ctx.beginPath();
    for (const ly of def.lanes) {
      traceRoundRect(laneX1, ly - laneHalfW, def.riverX1 + 12, ly + laneHalfW, 20);
      traceRoundRect(def.riverX2 - 12, ly - laneHalfW, laneX2, ly + laneHalfW, 20);
    }
    if (def.verticalConnectors) {
      for (const vc of def.verticalConnectors) {
        const hw = vc.halfW ?? 68;
        traceRoundRect(vc.x - hw, vc.y1, vc.x + hw, vc.y2, 16);
      }
    }
    if (def.diagLanes) {
      for (const poly of def.diagLanes) {
        tracePoly(poly);
      }
    }
    if (!def.skipWestPlazaRect) {
      traceRoundRect(def.westPlaza.x1, def.westPlaza.y1, def.westPlaza.x2, def.westPlaza.y2, 18);
    }
    traceRoundRect(def.eastPlaza.x1, def.eastPlaza.y1, def.eastPlaza.x2, def.eastPlaza.y2, 18);
  };

  // Pass 1: Soft outer shadow + subtle outer curb border
  ctx.save();
  ctx.lineJoin = "round";
  traceAllRoads();
  ctx.strokeStyle = roadShadow;
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.strokeStyle = roadBorder;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.restore();

  // Pass 2: Single unified non-zero clip filled seamlessly with biome road texture
  ctx.save();
  traceAllRoads();
  ctx.clip("nonzero");
  fillTiledRect(ctx, roadImg, 0, 0, cw, ch, tPx);
  ctx.restore();

  // Tint Eastern Void Citadel Plaza
  ctx.save();
  ctx.fillStyle = "rgba(38, 20, 62, 0.58)";
  ctx.fillRect(
    Math.round(def.eastPlaza.x1 * s),
    Math.round(def.eastPlaza.y1 * s),
    Math.round((def.eastPlaza.x2 - def.eastPlaza.x1) * s),
    Math.round((def.eastPlaza.y2 - def.eastPlaza.y1) * s)
  );
  ctx.restore();

  // 3. River Canal (Either custom diagonal waterPolys or vertical canal + circular lake basin)
  if (def.waterPolys && def.waterPolys.length > 0) {
    // Deep shoreline ambient shadow under diagonal river polygons
    for (const poly of def.waterPolys) {
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < poly.length; i++) {
        const px = Math.round(poly[i][0] * s);
        const py = Math.round(poly[i][1] * s);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.lineWidth = 18;
      ctx.strokeStyle = "rgba(10, 30, 34, 0.48)";
      ctx.stroke();
      ctx.restore();
      fillTiledPoly(ctx, IMGS.tileKoiWater, poly, s, tPx);
    }
  } else {
    const rx1 = Math.round(def.riverX1 * s);
    const rw = Math.round((def.riverX2 - def.riverX1) * s);
    const ix = Math.round(def.centerIsland.x * s);
    const iy = Math.round(def.centerIsland.y * s);
    const basinR = Math.round((def.centerBasinR ?? 455) * s);

    ctx.save();
    ctx.fillStyle = "rgba(10, 30, 34, 0.52)";
    ctx.fillRect(rx1 - 10, 0, rw + 20, ch);
    if (basinR > 0) {
      ctx.beginPath();
      ctx.arc(ix, iy, basinR + 12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    fillTiledRect(ctx, IMGS.tileKoiWater, rx1, 0, rw, ch, tPx);
    if (basinR > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(ix, iy, basinR, 0, Math.PI * 2);
      ctx.clip();
      fillTiledRect(ctx, IMGS.tileKoiWater, ix - basinR, iy - basinR, basinR * 2, basinR * 2, tPx);
      const basinGlow = ctx.createRadialGradient(ix, iy, basinR * 0.25, ix, iy, basinR);
      basinGlow.addColorStop(0, "rgba(80, 235, 220, 0.16)");
      basinGlow.addColorStop(1, "rgba(6, 46, 54, 0.28)");
      ctx.fillStyle = basinGlow;
      ctx.fillRect(ix - basinR, iy - basinR, basinR * 2, basinR * 2);
      ctx.restore();
    }
  }

  // 4. Stamp Modular 9-Slice Lego Ground Pieces (Plaza, Rapids, Shrines, Cliffs, Trails, Bridge Decks, Rift Floor)
  const legoAssembly = getLegoAssemblyForMap(mapId);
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

  // 5. Stamp Freely-Rotated (0-360°) Ground Decals for Hand-Painted Organic Variety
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

  // 6. Soft twilight atmospheric tint on Eastern Void half
  const voidGrad = ctx.createLinearGradient(Math.round(def.voidStartX * s), 0, cw, 0);
  voidGrad.addColorStop(0, "rgba(32, 12, 54, 0.0)");
  voidGrad.addColorStop(0.35, "rgba(32, 12, 54, 0.14)");
  voidGrad.addColorStop(1, "rgba(22, 8, 42, 0.28)");
  ctx.fillStyle = voidGrad;
  ctx.fillRect(Math.round(def.voidStartX * s), 0, cw - Math.round(def.voidStartX * s), ch);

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
