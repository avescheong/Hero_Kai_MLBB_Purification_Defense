import { getRoyalCausewayEleganceAssembly } from "./royalCausewayEleganceBlueprint";
import { getSanctuaryValleyEleganceAssembly } from "./sanctuaryValleyEleganceBlueprint";
import { getLuminousMireEleganceAssembly } from "./luminousMireEleganceBlueprint";
import { getSakuraEleganceAssembly } from "./sakuraEleganceBlueprint";
/**
 * Modular Tilemap Engine — Single-Bake Ground Texture + Unified Colliders (v7.6.0)
 * Stamps seamless 256x256 ground/water tiles + modular 9-slice Lego ground pieces +
 * freely-rotated (0-360°) ground decals ONCE into a single offscreen canvas texture
 * (1 GPU draw call, zero legacy backdrop image needed).
 */

export type TileKind = "grass" | "road" | "void" | "water";

export interface GroundDecalSpec {
  assetKey:
    | "decalSakuraPetals"
    | "decalLilyPads"
    | "decalMossStones"
    | "decalVoidCracks"
    | "decalSylvanWildflowers"
    | "decalVoidRootsVein";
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
  voidGroundTileKey?: string;
  featherVoidBlendPx?: number;
  roadTileKey?: string;
  eastRoadTileKey?: string;
  waterTileKey?: string;
  curvedStyle?: "sylvan" | "mire" | "royal" | "sakura";
  curvedDiagonalRiver?: boolean;
  showcaseBackdropKey?: string;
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
  skipEastPlazaRect?: boolean;
  curvedOvalLanes?: boolean;
  curvedLagoonRiver?: boolean;
  yForkSlantedRiver?: boolean;
  sunlitWestWash?: boolean;
  eastPlaza: { x1: number; y1: number; x2: number; y2: number };
  decals: GroundDecalSpec[];
}

export const MODULAR_TILEMAPS: Record<string, TilemapDef> = {
  sakura_shrine_modular: {
    id: "sakura_shrine_modular",
    W: 3840,
    H: 2160,
    bakeScale: 2048 / 3840,
    tileSize: 256,
    lanes: [480, 1110, 1820],
    laneX1: 420,
    laneX2: 3420,
    laneHalfW: 78,
    verticalConnectors: [],
    riverX1: 1715,
    riverX2: 2125,
    voidStartX: 2125,
    centerIsland: { x: 1920, y: 1225, r: 235 },
    centerBasinR: 445,
    westPlaza: { x1: 150, y1: 680, x2: 820, y2: 1480 },
    eastPlaza: { x1: 3020, y1: 680, x2: 3690, y2: 1480 },
    curvedOvalLanes: true,
    curvedLagoonRiver: true,
    curvedStyle: "sakura",
    baseGroundTileKey: "tileValleyGoldenMeadow",
    featherVoidBlendPx: 560,
    roadTileKey: "tileSanctuaryRoad",
    eastRoadTileKey: "tileVoidRoad",
    skipWestPlazaRect: true,
    skipEastPlazaRect: true,
    sunlitWestWash: true,
    decals: [
      { assetKey: "decalSakuraPetals", x: 560,  y: 780,  size: 205, rotDeg: 24,  alpha: 0.88 },
      { assetKey: "decalSakuraPetals", x: 560,  y: 1380, size: 205, rotDeg: 148, alpha: 0.88 },
      { assetKey: "decalSakuraPetals", x: 960,  y: 360,  size: 180, rotDeg: 310, alpha: 0.84 },
      { assetKey: "decalSakuraPetals", x: 960,  y: 1800, size: 180, rotDeg: 44,  alpha: 0.84 },
      { assetKey: "decalSakuraPetals", x: 1220, y: 1080, size: 190, rotDeg: 198, alpha: 0.34 },
      { assetKey: "decalSakuraPetals", x: 1540, y: 460,  size: 175, rotDeg: 112, alpha: 0.86 },
      { assetKey: "decalSakuraPetals", x: 1540, y: 1700, size: 175, rotDeg: 288, alpha: 0.86 },
      { assetKey: "decalSylvanWildflowers", x: 860,  y: 590,  size: 195, rotDeg: 22,  alpha: 0.72 },
      { assetKey: "decalSylvanWildflowers", x: 860,  y: 1570, size: 195, rotDeg: 164, alpha: 0.72 },
      { assetKey: "decalLilyPads", x: 1805, y: 635,  size: 155, rotDeg: 45,  alpha: 0.90 },
      { assetKey: "decalLilyPads", x: 2045, y: 645,  size: 150, rotDeg: 215, alpha: 0.90 },
      { assetKey: "decalLilyPads", x: 1805, y: 1655, size: 155, rotDeg: 132, alpha: 0.90 },
      { assetKey: "decalLilyPads", x: 2045, y: 1645, size: 150, rotDeg: 310, alpha: 0.90 },
      { assetKey: "decalVoidRootsVein", x: 2560, y: 950,  size: 230, rotDeg: 22,  alpha: 0.64 },
      { assetKey: "decalVoidRootsVein", x: 2560, y: 1210, size: 230, rotDeg: 204, alpha: 0.64 },
      { assetKey: "decalVoidRootsVein", x: 2940, y: 410,  size: 210, rotDeg: 118, alpha: 0.58 },
      { assetKey: "decalVoidRootsVein", x: 2940, y: 1750, size: 210, rotDeg: 298, alpha: 0.58 },
      { assetKey: "decalSakuraPetals",  x: 1380, y: 950,  size: 165, rotDeg: 78,  alpha: 0.62 },
      { assetKey: "decalSakuraPetals",  x: 1380, y: 1270, size: 165, rotDeg: 235, alpha: 0.62 },
      { assetKey: "decalVoidCracks",    x: 2740, y: 1090, size: 185, rotDeg: 14,  alpha: 0.42 },
      { assetKey: "decalMossStones",    x: 1580, y: 1110, size: 155, rotDeg: 112, alpha: 0.44 }
    ]
  },
  royal_causeway_modular: {
    id: "royal_causeway_modular",
    W: 3840,
    H: 2160,
    bakeScale: 2048 / 3840,
    tileSize: 256,
    baseGroundTileKey: "tileValleyGoldenMeadow",
    voidGroundTileKey: "tileSvTwilightSlate",
    featherVoidBlendPx: 560,
    roadTileKey: "tileRcImperialMarbleRoad",
    eastRoadTileKey: "tileRcVoidSlateRoad",
    waterTileKey: "tileSvWaterStorybook",
    roadBorderColor: "rgba(222, 206, 162, 0.50)",
    roadShadowColor: "rgba(18, 30, 22, 0.28)",
    lanes: [1080],
    laneX1: 880,
    laneX2: 2980,
    laneHalfW: 110,
    riverX1: 1580,
    riverX2: 2260,
    voidStartX: 2260,
    centerIsland: { x: 1920, y: 1080, r: 0 },
    centerBasinR: 0,
    westPlaza: { x1: 120, y1: 680, x2: 960, y2: 1440 },
    eastPlaza: { x1: 2860, y1: 620, x2: 3780, y2: 1520 },
    skipWestPlazaRect: true,
    skipEastPlazaRect: true,
    curvedOvalLanes: true,
    curvedStyle: "royal",
    curvedDiagonalRiver: true,
    sunlitWestWash: true,
    decals: [
      { assetKey: "decalSylvanWildflowers", x: 1020, y: 690, size: 220, rotDeg: 22, alpha: 0.82 },
      { assetKey: "decalSylvanWildflowers", x: 1050, y: 1480, size: 230, rotDeg: 64, alpha: 0.84 },
      { assetKey: "decalSylvanWildflowers", x: 1620, y: 1520, size: 210, rotDeg: 225, alpha: 0.8 },
      { assetKey: "decalSakuraPetals", x: 760, y: 1510, size: 195, rotDeg: 145, alpha: 0.78 },
      { assetKey: "decalSakuraPetals", x: 680, y: 540, size: 185, rotDeg: 45, alpha: 0.74 },
      { assetKey: "decalVoidCracks", x: 2660, y: 740, size: 210, rotDeg: 44, alpha: 0.46 },
      { assetKey: "decalVoidCracks", x: 2740, y: 1440, size: 210, rotDeg: 224, alpha: 0.46 },
      { assetKey: "decalVoidRootsVein", x: 2920, y: 690, size: 205, rotDeg: 32, alpha: 0.34 },
      { assetKey: "decalVoidRootsVein", x: 2920, y: 1490, size: 205, rotDeg: 212, alpha: 0.34 },
    ],
  },
  luminous_mire_modular: {
    id: "luminous_mire_modular",
    W: 4200,
    H: 2360,
    bakeScale: 0.5,
    tileSize: 256,
    baseGroundTileKey: "tileLmMossyMarshWest",
    voidGroundTileKey: "tileLmIndigoBogPainterly",
    featherVoidBlendPx: 680,
    roadTileKey: "tileLmBoardwalkSunlit",
    eastRoadTileKey: "tileLmBoardwalkSunlit",
    waterTileKey: "tileLmWaterMistyLagoon",
    roadBorderColor: "rgba(62, 42, 24, 0.65)",
    roadShadowColor: "rgba(10, 18, 22, 0.34)",
    lanes: [690, 1670],
    laneX1: 840,
    laneX2: 3360,
    laneHalfW: 78,
    riverX1: 1890,
    riverX2: 2310,
    voidStartX: 2320,
    centerIsland: { x: 2100, y: 1180, r: 165 },
    centerBasinR: 565,
    westPlaza: { x1: 180, y1: 850, x2: 880, y2: 1510 },
    skipWestPlazaRect: true,
    skipEastPlazaRect: true,
    curvedOvalLanes: true,
    curvedLagoonRiver: true,
    curvedStyle: "mire",
    eastPlaza: { x1: 3340, y1: 750, x2: 4180, y2: 1610 },
    decals: [
      { assetKey: "decalMossStones",    x: 1040, y: 840,  size: 185, rotDeg: 28,  alpha: 0.56 },
      { assetKey: "decalMossStones",    x: 1040, y: 1520, size: 185, rotDeg: 196, alpha: 0.56 },
      { assetKey: "decalMossStones",    x: 1540, y: 760,  size: 170, rotDeg: 118, alpha: 0.50 },
      { assetKey: "decalMossStones",    x: 1540, y: 1600, size: 170, rotDeg: 284, alpha: 0.50 },
      { assetKey: "decalMossStones",    x: 2660, y: 760,  size: 170, rotDeg: 62,  alpha: 0.44 },
      { assetKey: "decalMossStones",    x: 2660, y: 1600, size: 170, rotDeg: 244, alpha: 0.44 },
      { assetKey: "decalVoidRootsVein", x: 2980, y: 830,  size: 215, rotDeg: 40,  alpha: 0.42 },
      { assetKey: "decalVoidRootsVein", x: 2980, y: 1530, size: 215, rotDeg: 220, alpha: 0.42 },
      { assetKey: "decalVoidCracks",    x: 3260, y: 1020, size: 190, rotDeg: 115, alpha: 0.36 },
      { assetKey: "decalVoidCracks",    x: 3260, y: 1340, size: 190, rotDeg: 295, alpha: 0.36 },
      { assetKey: "decalLilyPads",      x: 1960, y: 690,  size: 135, rotDeg: 18,  alpha: 0.62 },
      { assetKey: "decalLilyPads",      x: 2240, y: 1670, size: 135, rotDeg: 204, alpha: 0.62 },
    ],
  },
  sanctuary_valley_modular: {
    id: "sanctuary_valley_modular",
    W: 5120,
    H: 2880,
    bakeScale: 0.5,
    tileSize: 256,
    baseGroundTileKey: "tileSvMeadowPainterly",
    voidGroundTileKey: "tileSvTwilightSlate",
    featherVoidBlendPx: 540,
    roadTileKey: "tileSvRoadSunlitFlagstone",
    eastRoadTileKey: "tileSvRoadTwilightFlagstone",
    waterTileKey: "tileSvWaterStorybook",
    roadBorderColor: "rgba(138, 152, 92, 0.30)",
    roadShadowColor: "rgba(32, 46, 28, 0.18)",
    lanes: [560, 2320],
    laneX1: 1120,
    laneX2: 4000,
    laneHalfW: 76,
    diagLanes: [
      [[740, 1340], [1160, 650], [1340, 870], [920, 1500]],
      [[740, 1540], [920, 1380], [1340, 2010], [1160, 2230]],
      [[3820, 650], [4380, 1255], [4210, 1415], [3720, 870]],
      [[3720, 2010], [4210, 1465], [4380, 1625], [3820, 2230]],
    ],
    riverX1: 2320,
    riverX2: 2800,
    voidStartX: 2880,
    centerIsland: { x: 2560, y: 1440, r: 140 },
    centerBasinR: 350,
    westPlaza: { x1: 180, y1: 1020, x2: 980, y2: 1860 },
    skipWestPlazaRect: true,
    skipEastPlazaRect: true,
    curvedOvalLanes: true,
    curvedLagoonRiver: true,
    yForkSlantedRiver: true,
    sunlitWestWash: true,
    eastPlaza: { x1: 4050, y1: 1030, x2: 5095, y2: 1850 },
    decals: [
      // Sweeping golden wildflower carpets in NW & SW sunlit outer meadows
      { assetKey: "decalSylvanWildflowers", x: 1020, y: 470, size: 285, rotDeg: 18, alpha: 0.92 },
      { assetKey: "decalSylvanWildflowers", x: 1290, y: 520, size: 270, rotDeg: 144, alpha: 0.90 },
      { assetKey: "decalSylvanWildflowers", x: 1020, y: 2410, size: 285, rotDeg: 210, alpha: 0.92 },
      { assetKey: "decalSylvanWildflowers", x: 1290, y: 2360, size: 270, rotDeg: 64, alpha: 0.90 },
      // (Legacy vertical-river lily pads removed — lagoon lily pads are placed inside open water in blueprint)
      { assetKey: "decalSylvanWildflowers", x: 780, y: 680, size: 215, rotDeg: 15, alpha: 0.84 },
      { assetKey: "decalSylvanWildflowers", x: 1220, y: 1060, size: 210, rotDeg: 142, alpha: 0.86 },
      { assetKey: "decalSylvanWildflowers", x: 1220, y: 1820, size: 210, rotDeg: 248, alpha: 0.86 },
      { assetKey: "decalSylvanWildflowers", x: 1620, y: 455, size: 225, rotDeg: 64, alpha: 0.86 },
      { assetKey: "decalSylvanWildflowers", x: 1620, y: 2425, size: 225, rotDeg: 198, alpha: 0.86 },
      { assetKey: "decalSylvanWildflowers", x: 1860, y: 1460, size: 230, rotDeg: 310, alpha: 0.88 },
      { assetKey: "decalSylvanWildflowers", x: 2140, y: 1320, size: 195, rotDeg: 95, alpha: 0.84 },
      { assetKey: "decalSylvanWildflowers", x: 2140, y: 1580, size: 195, rotDeg: 215, alpha: 0.84 },
      { assetKey: "decalSylvanWildflowers", x: 780, y: 2200, size: 215, rotDeg: 118, alpha: 0.84 },


      { assetKey: "decalSakuraPetals", x: 480, y: 865, size: 195, rotDeg: 35, alpha: 0.78 },
      { assetKey: "decalSakuraPetals", x: 610, y: 1920, size: 195, rotDeg: 215, alpha: 0.78 },
      // Clean misty twilight ground (spider-web void root clutter removed to match blueprint)
      { assetKey: "decalVoidCracks", x: 3680, y: 500, size: 215, rotDeg: 44, alpha: 0.84 },
      { assetKey: "decalVoidCracks", x: 3680, y: 2380, size: 215, rotDeg: 224, alpha: 0.84 },
      { assetKey: "decalVoidCracks", x: 4540, y: 790, size: 205, rotDeg: 112, alpha: 0.82 },
      { assetKey: "decalVoidCracks", x: 4540, y: 2090, size: 205, rotDeg: 292, alpha: 0.82 },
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

export function evictTilemapCache(keepMapId?: string): void {
  for (const [key, entry] of bakedCache.entries()) {
    if (keepMapId && key === keepMapId) continue;
    try {
      entry.canvas.width = 0;
      entry.canvas.height = 0;
    } catch (_e) {}
    bakedCache.delete(key);
  }
}

export const BASE_REQUIRED_TILE_KEYS = [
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

export const EXTRA_MAP_REQUIRED_KEYS: Record<string, readonly string[]> = {
  sakura_shrine_modular: [
    "sakuraCitadelWhole", "sakuraVoidCitadelWhole", "legoSakuraVermilionBridgeWhole",
    "legoSakuraGrandCenterBridge", "legoRoadCurveSandstone90", "legoRoadCurveTwilight90",
    "legoSakuraTeahouseCourtyard", "legoVoidPagodaTerrace", "legoSakuraCliffWaterfall",
    "legoKyotoHillsideCliffW", "legoVoidHillsideCliffE",
    "legoRiverbankMossRockW", "legoRiverbankBasaltRockE",
    "legoRiverbankCoveCurveW", "legoRiverbankCoveCurveE",
    "legoRiverCurveBankS", "legoRiverToriiWaterfall", "legoRiverKoiEddy",
    "habitatToriiBellCourtyard", "habitatKoiTeastonePool", "habitatLanternOfferingShrine",
    "habitatVoidToriiCrystalPool", "legoIslandSunkenRing", "decalCitadelVoidFissures",
    "tileValleyGoldenMeadow", "decalSylvanWildflowers", "decalVoidRootsVein",
    "legoSylvanFernStealthThicket"
  ],
  royal_causeway_modular: [
    "sanctuaryCitadelWhole", "rcVoidCitadelWhole", "legoRcImperialBridgeWhole",
    "legoRcVoidParapetH", "propRcRuneShrineNe", "tileValleyGoldenMeadow",
    "tileRcImperialMarbleRoad", "tileRcVoidSlateRoad", "decalCitadelVoidFissures",
    "decalSylvanWildflowers", "decalVoidRootsVein", "legoSylvanCampShrineRing",
    "legoSylvanFernStealthThicket", "legoSylvanCliffWaterfall", "legoSylvanPerimeterWall",
    "legoVoidPerimeterWall", "legoRapidsWaterfall", "legoJunglePadStone",
    "legoMedallionGoldLotus", "legoRiverbankMossRockW", "legoRiverbankBasaltRockE",
    "legoRiverKoiEddy", "habitatMireCrabTidepool", "habitatSylvanGolemDais",
    "habitatSylvanDeerGlade", "habitatSylvanBeetleHollow", "rcWestImperialCitadelV2",
    "rcEastObsidianFortressV2", "rcNwRainbowWaterfallCliff", "rcSwCornerWaterfallCliff",
    "rcMossyStatueRuinHabitat", "rcStoneCircleRuinHabitat", "tileSvTwilightSlate",
    "tileSvWaterStorybook", "svShoreBoulderSunlit", "svShoreBoulderTwilight",
    "svShoreReedsCattail", "svShoreFernOverhang", "lmLilyPadDelicate",
    "legoKyotoHillsideCliffW", "legoVoidHillsideCliffE", "legoRiverbankCoveCurveW",
    "legoRiverbankCoveCurveE", "stripRcBankSunlit", "stripRcBankTwilight",
    "propBush", "propShortShrubBloom", "decalSakuraPetals", "decalLilyPads",
    "legoSylvanRiverShoalReeds", "lmCattailClumpMoss", "lmShoreReedsGlow",
    "legoGlowMushroomGrove",
  ],
  luminous_mire_modular: [
    "tileLmFenPeatPainterly",
    "tileLmIndigoBogPainterly",
    "tileLmWaterBiolumPainterly",
    "tileLmBoardwalkSunlit",
    "tileLmBoardwalkTwilight",
    "lmWestCitadelLanternTree",
    "lmEastCitadelObsidianBog",
    "lmCenterMangroveTemple",
    "lmBridgeTimberLantern",
    "lmWestMarshWaterfalls",
    "lmHabitatCrabTidepool",
    "lmHabitatGolemDolmen",
    "lmHabitatStagGlade",
    "lmHabitatBeetleMushrooms",
    "lmShoreBoulderMoss",
    "lmShoreBoulderIndigo",
    "lmMudBogPoolPainterly",
    "lmBaldCypressPerimeter",
    "lmTwilightRootRidge",
    "lmShoreReedsGlow",
    "tileLmWaterMistyLagoon",
    "tileLmMossyMarshWest",
    "lmBoardwalkStairRamp",
    "lmBoardwalkLanternPost",
    "lmSunkenPillarLantern",
    "lmCypressCanopyVariantB",
    "lmEastTwilightCypress",
    "lmLilyPadDelicate",
    "lmSunkenRuinArch",
    "lmWoodenPierDock",
    "lmCattailClumpMoss",
    "lmEastCrystalRootTree",
    "lmSwampFernRock",
    "mireStiltCitadelWhole",
    "mireVoidCitadelWhole",
    "tileMireTwilightBog",
    "tileMireTimberBoardwalk",
    "tileValleyMossFlagstone",
    "tileSylvanVoidTransition",
    "legoMireMangroveIsland",
    "legoMireArchedWoodBridge",
    "propMireStoneLantern",
    "legoMireTerraceWallW",
    "legoMireRootRampartE",
    "legoMudBogPool",
    "legoRapidsWaterfall",
    "legoSylvanCampShrineRing",
    "legoJunglePadStone",
    "legoSylvanCliffWaterfall",
    "propWeepingWillowRiver",
    "propVoidThornTree",
    "decalCitadelVoidFissures",
    "decalVoidRootsVein",
    "legoRiverbankMossRockW",
    "legoRiverbankBasaltRockE",
    "legoRiverbankCoveCurveW",
    "legoRiverbankCoveCurveE",
    "habitatMireCrabTidepool",
    "habitatSylvanGolemDais",
    "habitatObsidianGolemForge",
    "habitatMireGlowcapHollow",
    "legoSylvanWisteriaBridgeWhole",
    "legoSylvanRiverCascadeStep",
    "legoSylvanAncientTreeHollow",
    "legoSylvanShroomGrotto",
    "legoSylvanPeninsulaGlade",
    "legoSylvanVoidDaisForge",
    "legoSylvanNwAqueductCliff",
    "legoSylvanSwAqueductCliff",
    "legoSylvanNorthViaductRim",
    "legoSylvanVoidWallDiag",
  ],
  sanctuary_valley_modular: [
    "valleySylvanCitadelWhole",
    "valleyVoidCitadelWhole",
    "tileValleyGoldenMeadow",
    "tileValleyMossFlagstone",
    "tileSylvanVoidTransition",
    "legoSylvanLaneCurbH",
    "decalSylvanWildflowers",
    "decalVoidRootsVein",
    "legoSylvanRiverbankSteps",
    "legoSylvanBridgeArchWisteria",
    "legoSylvanBridgeWhole",
    "legoSylvanSpringIsland",
    "legoSylvanAqueductRuin",
    "legoSylvanCampShrineRing",
    "legoSylvanFernStealthThicket",
    "legoSylvanPerimeterWall",
    "legoSylvanCliffWaterfall",
    "legoVoidPerimeterWall",
    "propVoidThornTree",
    "propWeepingWillowRiver",
    "decalCitadelVoidFissures",
    "legoRapidsWaterfall",
    "legoDirtTrailPatch",
    "legoRiverbankMossRockW",
    "legoRiverbankBasaltRockE",
    "legoRiverbankCoveCurveW",
    "legoRiverbankCoveCurveE",
    "habitatMireCrabTidepool",
    "habitatSylvanGolemDais",
    "habitatSylvanDeerGlade",
    "habitatSylvanBeetleHollow",
    "habitatObsidianGolemForge",
    "habitatMireGlowcapHollow",
    "legoSylvanWisteriaBridgeWhole",
    "legoSylvanRiverCascadeStep",
    "legoSylvanAncientTreeHollow",
    "legoSylvanShroomGrotto",
    "legoSylvanPeninsulaGlade",
    "legoSylvanVoidDaisForge",
    "legoSylvanNwAqueductCliff",
    "legoSylvanSwAqueductCliff",
    "legoSylvanNorthViaductRim",
    "legoSylvanVoidWallDiag",
    "legoSylvanBankSunlitCurve",
    "legoSylvanBankTwilightCurve",
    "legoSylvanWillowPromontory",
    "legoSylvanPeninsulaBankRim",
    "legoSylvanRiverShoalReeds",
    "legoSylvanWeirCascadeWide",
    "tileSvMeadowPainterly",
    "tileSvTwilightSlate",
    "tileSvWaterStorybook",
    "tileSvRoadSunlitFlagstone",
    "tileSvRoadTwilightFlagstone",
    "svWestCitadelBasilica",
    "svEastCitadelCathedral",
    "svCenterLotusIsland",
    "svBridgeWisteriaTop",
    "svBridgeMarbleBottom",
    "svShoreBoulderSunlit",
    "svShoreBoulderTwilight",
    "svShoreReedsCattail",
    "svShoreFernOverhang",
    "svRevetmentSunlit",
    "svRevetmentTwilight",
    "svWeirCascadeTwilight",
  ],
};

export function isModularTilemap(mapId: string): boolean {
  return Boolean(MODULAR_TILEMAPS[mapId]);
}

function areTileAssetsReady(mapId: string, IMGS: Record<string, HTMLImageElement>): boolean {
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
  if (mapId === "royal_causeway_modular") return getRoyalCausewayEleganceAssembly();
  if (mapId === "sanctuary_valley_modular") return getSanctuaryValleyEleganceAssembly();
  if (mapId === "luminous_mire_modular") return getLuminousMireEleganceAssembly();
  if (mapId === "sakura_shrine_modular") return getSakuraEleganceAssembly();
  return getSakuraEleganceAssembly();
}

export const MAX_TILEMAP_BAKE_DIM = 2048;

export function getEffectiveBakeScale(def: { W: number; H: number; bakeScale: number }): number {
  const maxDim = Math.max(def.W, def.H, 1);
  return Math.min(def.bakeScale, MAX_TILEMAP_BAKE_DIM / maxDim);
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

  const s = getEffectiveBakeScale(def);
  const cw = Math.min(MAX_TILEMAP_BAKE_DIM, Math.round(def.W * s));
  const ch = Math.min(MAX_TILEMAP_BAKE_DIM, Math.round(def.H * s));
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
    evictTilemapCache(mapId);
  bakedCache.set(mapId, entry);
    return entry;
  }

  // 0. Bespoke 2K Hand-Painted Showcase Master Fast-Path (100% blueprint-faithful single GPU texture!)
  if (def.showcaseBackdropKey) {
    const bgImg = IMGS[def.showcaseBackdropKey];
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bgImg, 0, 0, cw, ch);
      const entry: CachedBake = { canvas, version: bakeVersionCounter++, complete: true };
      evictTilemapCache(mapId);
  bakedCache.set(mapId, entry);
      return entry;
    }
  }

  // 1. Base Ground Biomes: Western Sanctuary Meadow + Eastern Void Courtyard (optional smooth feathered blend)
  const baseGroundImg = (def.baseGroundTileKey && IMGS[def.baseGroundTileKey]) || IMGS.tileGrassMeadow;
  const voidGroundImg = (def.voidGroundTileKey && IMGS[def.voidGroundTileKey]) || IMGS.tileVoidGround;
  const voidX = Math.round(def.voidStartX * s);
  const featherPx = Math.round((def.featherVoidBlendPx ?? 0) * s);
  if (featherPx > 0) {
    fillTiledRect(ctx, baseGroundImg, 0, 0, cw, ch, tPx);
    const vCanvas = document.createElement("canvas");
    vCanvas.width = cw;
    vCanvas.height = ch;
    const vCtx = vCanvas.getContext("2d");
    if (vCtx) {
      fillTiledRect(vCtx, voidGroundImg, 0, 0, cw, ch, tPx);
      vCtx.globalCompositeOperation = "destination-in";
      const blendStart = Math.max(0, voidX - featherPx);
      const blendEnd = Math.min(cw, voidX + featherPx);
      const vMask = vCtx.createLinearGradient(blendStart, 0, blendEnd, 0);
      vMask.addColorStop(0, "rgba(0, 0, 0, 0)");
      vMask.addColorStop(0.35, "rgba(0, 0, 0, 0.25)");
      vMask.addColorStop(0.65, "rgba(0, 0, 0, 0.78)");
      vMask.addColorStop(1, "rgba(0, 0, 0, 1)");
      vCtx.fillStyle = vMask;
      vCtx.fillRect(0, 0, cw, ch);
      ctx.drawImage(vCanvas, 0, 0);
    }
    vCanvas.width = 0; vCanvas.height = 0;
  } else {
    fillTiledRect(ctx, baseGroundImg, 0, 0, voidX, ch, tPx);
    fillTiledRect(ctx, voidGroundImg, voidX, 0, cw - voidX, ch, tPx);
  }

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
    if (!def.skipEastPlazaRect) {
      traceRoundRect(def.eastPlaza.x1, def.eastPlaza.y1, def.eastPlaza.x2, def.eastPlaza.y2, 18);
    }
  };

  // v8.26.0 Cinema Visual Polish: Unified Macro Tonal-Variation Wash across all 4 maps (dissolves 256px tile grid seams)
  ctx.save();
  if (def.sunlitWestWash) {
    const sunGrad = ctx.createLinearGradient(0, 0, Math.round((def.voidStartX + 200) * s), 0);
    sunGrad.addColorStop(0, "rgba(255, 240, 155, 0.17)");
    sunGrad.addColorStop(0.65, "rgba(250, 232, 145, 0.10)");
    sunGrad.addColorStop(1, "rgba(255, 240, 155, 0.0)");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, Math.round((def.voidStartX + 200) * s), ch);
    if (def.yForkSlantedRiver) {
      // Map 2: Sunlit meadow glow on West + balanced misty twilight violet wash on East (0.30 cap prevents dark crush!)
      const meadowGlow = ctx.createRadialGradient(1150 * s, 1440 * s, 180 * s, 1350 * s, 1440 * s, 1850 * s);
      meadowGlow.addColorStop(0, "rgba(244, 236, 156, 0.26)");
      meadowGlow.addColorStop(0.55, "rgba(154, 188, 102, 0.18)");
      meadowGlow.addColorStop(1, "rgba(110, 148, 86, 0.0)");
      ctx.fillStyle = meadowGlow;
      ctx.fillRect(0, 0, Math.round(3000 * s), ch);

      const eastMist = ctx.createLinearGradient(2780 * s, 0, cw, 0);
      eastMist.addColorStop(0, "rgba(44, 34, 72, 0.0)");
      eastMist.addColorStop(0.35, "rgba(46, 36, 78, 0.16)");
      eastMist.addColorStop(0.75, "rgba(38, 28, 66, 0.24)");
      eastMist.addColorStop(1, "rgba(30, 22, 56, 0.30)");
      ctx.fillStyle = eastMist;
      ctx.fillRect(Math.round(2780 * s), 0, cw - Math.round(2780 * s), ch);
    } else if (def.curvedStyle === "royal") {
      // Map 1: Subtle warm imperial meadow radial + refined indigo-violet East flank atmosphere (pure visual, zero collider change)
      const rcWestGlow = ctx.createRadialGradient(920 * s, 1080 * s, 120 * s, 1080 * s, 1080 * s, 1380 * s);
      rcWestGlow.addColorStop(0, "rgba(255, 242, 176, 0.16)");
      rcWestGlow.addColorStop(0.6, "rgba(180, 206, 124, 0.09)");
      rcWestGlow.addColorStop(1, "rgba(180, 206, 124, 0.0)");
      ctx.fillStyle = rcWestGlow;
      ctx.fillRect(0, 0, Math.round(2300 * s), ch);

      const rcEastGlow = ctx.createLinearGradient(2400 * s, 0, cw, 0);
      rcEastGlow.addColorStop(0, "rgba(44, 28, 76, 0.0)");
      rcEastGlow.addColorStop(0.5, "rgba(44, 28, 76, 0.13)");
      rcEastGlow.addColorStop(1, "rgba(34, 20, 64, 0.22)");
      ctx.fillStyle = rcEastGlow;
      ctx.fillRect(Math.round(2400 * s), 0, cw - Math.round(2400 * s), ch);
    } else if (def.curvedStyle === "sakura") {
      // Map 4: Warm blossom-gold West courtyard glow + cool Kyoto twilight indigo on East
      const sakWestGlow = ctx.createRadialGradient(960 * s, 1100 * s, 140 * s, 1060 * s, 1100 * s, 1420 * s);
      sakWestGlow.addColorStop(0, "rgba(254, 232, 198, 0.16)");
      sakWestGlow.addColorStop(0.6, "rgba(251, 207, 232, 0.08)");
      sakWestGlow.addColorStop(1, "rgba(251, 207, 232, 0.0)");
      ctx.fillStyle = sakWestGlow;
      ctx.fillRect(0, 0, Math.round(2200 * s), ch);

      const sakEastGlow = ctx.createLinearGradient(2320 * s, 0, cw, 0);
      sakEastGlow.addColorStop(0, "rgba(46, 28, 78, 0.0)");
      sakEastGlow.addColorStop(0.55, "rgba(46, 28, 78, 0.12)");
      sakEastGlow.addColorStop(1, "rgba(32, 18, 62, 0.20)");
      ctx.fillStyle = sakEastGlow;
      ctx.fillRect(Math.round(2320 * s), 0, cw - Math.round(2320 * s), ch);
    }
  } else if (def.curvedStyle === "mire") {
    // Map 3: Soft sunlit fen-mist West glow + subtle luminous cyan-indigo East variation (breaks 256px grid seams)
    const mireWestGlow = ctx.createRadialGradient(1120 * s, 1180 * s, 160 * s, 1260 * s, 1180 * s, 1520 * s);
    mireWestGlow.addColorStop(0, "rgba(186, 240, 198, 0.14)");
    mireWestGlow.addColorStop(0.6, "rgba(86, 176, 154, 0.09)");
    mireWestGlow.addColorStop(1, "rgba(86, 176, 154, 0.0)");
    ctx.fillStyle = mireWestGlow;
    ctx.fillRect(0, 0, Math.round(2400 * s), ch);
  }
  ctx.restore();

  // Optional jungle footpaths linking Citadels -> Shrines -> River
  if (def.curvedOvalLanes) {
    const isMireCurved = def.curvedStyle === "mire";
    const isRoyalCurved = def.curvedStyle === "royal";
    const isSakuraCurved = def.curvedStyle === "sakura";
    const drawFootpath = (pts: Array<[number, number]>, col: string, w: number) => {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(pts[0][0] * s, pts[0][1] * s);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = ((pts[i][0] + pts[i + 1][0]) * 0.5) * s;
        const my = ((pts[i][1] + pts[i + 1][1]) * 0.5) * s;
        ctx.quadraticCurveTo(pts[i][0] * s, pts[i][1] * s, mx, my);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last[0] * s, last[1] * s);
      ctx.strokeStyle = "rgba(18, 28, 22, 0.10)";
      ctx.lineWidth = (w + 18) * s;
      ctx.stroke();
      ctx.strokeStyle = col;
      ctx.lineWidth = w * s;
      ctx.stroke();
      ctx.restore();
    };
    const westSand = isMireCurved ? "rgba(68, 120, 108, 0.28)" : "rgba(222, 202, 146, 0.36)";
    const westCore = isMireCurved ? "rgba(96, 168, 152, 0.18)" : "rgba(232, 214, 162, 0.28)";
    const eastPath = isMireCurved ? "rgba(110, 88, 148, 0.24)" : "rgba(130, 118, 138, 0.26)";
    const westRoutes: Array<Array<[number, number]>> = isSakuraCurved ? [
      [[840, 860], [1120, 500], [1380, 480]],
      [[1120, 500], [1340, 760], [1460, 1110]],
      [[1340, 760], [1640, 740]],
      [[840, 1300], [1120, 1700], [1380, 1820]],
      [[1120, 1700], [1340, 1450], [1460, 1110]],
      [[1340, 1450], [1640, 1460]],
    ] : isRoyalCurved ? [
      [[920, 1320], [1120, 1490], [1260, 1680], [1560, 1540]],
      [[940, 820], [1040, 620], [1110, 420]],
      [[1495, 1210], [1540, 1400], [1560, 1540]],
    ] : isMireCurved ? [
      [[760, 1180], [1080, 1180], [1380, 950], [1660, 960], [1880, 1090]],
      [[760, 1180], [1080, 1180], [1380, 1410], [1660, 1400], [1880, 1270]],
      [[1360, 740], [1380, 950], [1380, 1410], [1360, 1620]],
    ] : [
      [[860, 1440], [1220, 1440], [1560, 1160], [1860, 1120], [2200, 1260]],
      [[860, 1440], [1220, 1440], [1560, 1720], [1860, 1760], [2200, 1620]],
      [[1520, 820], [1680, 1140], [1740, 1440], [1680, 1740], [1520, 2060]],
    ];
    for (const r of westRoutes) {
      drawFootpath(r, westSand, isMireCurved ? 76 : 94);
      drawFootpath(r, westCore, isMireCurved ? 42 : 54);
    }
    const eastRoutes: Array<Array<[number, number]>> = isSakuraCurved ? [
      [[2440, 480], [2660, 720], [2380, 1110]],
      [[2660, 720], [2980, 860]],
      [[2440, 1820], [2660, 1490], [2380, 1110]],
      [[2660, 1490], [2980, 1300]],
    ] : isRoyalCurved ? [
      [[2320, 620], [2460, 500], [2560, 410], [2760, 680], [2840, 960]],
      [[2380, 1680], [2620, 1520], [2860, 1240]],
    ] : isMireCurved ? [
      [[2320, 1090], [2540, 960], [2820, 950], [3120, 1180], [3440, 1180]],
      [[2320, 1270], [2540, 1400], [2820, 1410], [3120, 1180], [3440, 1180]],
      [[2840, 740], [2820, 950], [2820, 1410], [2840, 1620]],
    ] : [
      [[2920, 1260], [3360, 1140], [3760, 1320], [4220, 1440]],
      [[2920, 1620], [3360, 1740], [3760, 1560], [4220, 1440]],
      [[3560, 820], [3360, 1140], [3260, 1440], [3360, 1740], [3560, 2060]],
    ];
    for (const r of eastRoutes) {
      drawFootpath(r, eastPath, isMireCurved ? 72 : 82);
    }
  }

  if (def.curvedOvalLanes) {
    const isMireCurved = def.curvedStyle === "mire";
    const isRoyalCurved = def.curvedStyle === "royal";
    const isSakuraCurved = def.curvedStyle === "sakura";
    const traceWestHalf = (c: CanvasRenderingContext2D) => {
      c.beginPath();
      if (isSakuraCurved) {
        // Straight Top & Bot Bridge Connectors (90-deg curved arcs are stamped via hand-painted LEGO_ROAD_CURVE_SANDSTONE_90!)
        c.moveTo(1310 * s, 480 * s);
        c.lineTo(1675 * s, 480 * s);
        // Grand Mid Avenue (West Citadel -> Mid Inner & Outer -> Grand Center Vermilion Bridge)
        c.moveTo(790 * s, 1110 * s);
        c.lineTo(1525 * s, 1110 * s);
        c.moveTo(1310 * s, 1820 * s);
        c.lineTo(1675 * s, 1820 * s);
      } else if (isRoyalCurved) {
        c.moveTo(890 * s, 1080 * s);
        c.lineTo(1645 * s, 1080 * s);
      } else if (isMireCurved) {
        c.moveTo(760 * s, 995 * s);
        c.bezierCurveTo(780 * s, 630 * s, 920 * s, 560 * s, 1120 * s, 560 * s);
        c.lineTo(1925 * s, 560 * s);
        c.moveTo(760 * s, 1105 * s);
        c.bezierCurveTo(780 * s, 1470 * s, 920 * s, 1540 * s, 1120 * s, 1540 * s);
        c.lineTo(1925 * s, 1540 * s);
      } else if (def.yForkSlantedRiver) {
        // Graceful Blueprint Diamond-Oval Valley Ring: sweeps from West Citadel -> Top-West Bridge (1880,560) -> gently arched North Peninsula (2560,485)
        c.moveTo(820 * s, 1370 * s);
        c.bezierCurveTo(920 * s, 820 * s, 1180 * s, 610 * s, 1680 * s, 565 * s);
        c.moveTo(2080 * s, 535 * s);
        c.quadraticCurveTo(2320 * s, 495 * s, 2560 * s, 490 * s);
        // Sweeping Bottom Valley Path: West Citadel -> Bottom Grand Bridge (2180,2320)
        c.moveTo(820 * s, 1510 * s);
        c.bezierCurveTo(940 * s, 2040 * s, 1240 * s, 2260 * s, 1960 * s, 2320 * s);
      } else {
        c.moveTo(840 * s, 1390 * s);
        c.bezierCurveTo(880 * s, 910 * s, 1120 * s, 760 * s, 1540 * s, 760 * s);
        c.lineTo(2320 * s, 760 * s);
        c.moveTo(840 * s, 1490 * s);
        c.bezierCurveTo(880 * s, 1970 * s, 1120 * s, 2120 * s, 1540 * s, 2120 * s);
        c.lineTo(2320 * s, 2120 * s);
      }
    };
    const traceEastHalf = (c: CanvasRenderingContext2D) => {
      c.beginPath();
      if (isSakuraCurved) {
        // Straight East Top & Bot Bridge Connectors (90-deg curved arcs are stamped via LEGO_ROAD_CURVE_TWILIGHT_90!)
        c.moveTo(2165 * s, 480 * s);
        c.lineTo(2530 * s, 480 * s);
        // Grand East Void Mid Avenue (Grand Center Bridge -> Void Mid Towers -> East Citadel)
        c.moveTo(2315 * s, 1110 * s);
        c.lineTo(3050 * s, 1110 * s);
        c.moveTo(2165 * s, 1820 * s);
        c.lineTo(2530 * s, 1820 * s);
      } else if (isRoyalCurved) {
        c.moveTo(2195 * s, 1080 * s);
        c.lineTo(2940 * s, 1080 * s);
      } else if (isMireCurved) {
        c.moveTo(2275 * s, 560 * s);
        c.lineTo(3080 * s, 560 * s);
        c.bezierCurveTo(3280 * s, 560 * s, 3420 * s, 630 * s, 3460 * s, 995 * s);
        c.moveTo(2275 * s, 1540 * s);
        c.lineTo(3080 * s, 1540 * s);
        c.bezierCurveTo(3280 * s, 1540 * s, 3420 * s, 1470 * s, 3460 * s, 1105 * s);
      } else if (def.yForkSlantedRiver) {
        // North Peninsula twilight arch (2560,490) -> Top-East Bridge (3240,560) -> East Citadel
        c.moveTo(2560 * s, 490 * s);
        c.quadraticCurveTo(2800 * s, 495 * s, 3040 * s, 535 * s);
        c.moveTo(3440 * s, 565 * s);
        c.bezierCurveTo(3940 * s, 610 * s, 4200 * s, 820 * s, 4300 * s, 1370 * s);
        // Bottom Grand Bridge East abutment (2400,2320) -> sweeps gracefully to East Citadel
        c.moveTo(2400 * s, 2320 * s);
        c.bezierCurveTo(3240 * s, 2360 * s, 4120 * s, 2120 * s, 4300 * s, 1510 * s);
      } else {
        c.moveTo(2800 * s, 760 * s);
        c.lineTo(3580 * s, 760 * s);
        c.bezierCurveTo(4000 * s, 760 * s, 4240 * s, 910 * s, 4280 * s, 1390 * s);
        c.moveTo(2800 * s, 2120 * s);
        c.lineTo(3580 * s, 2120 * s);
        c.bezierCurveTo(4000 * s, 2120 * s, 4240 * s, 1970 * s, 4280 * s, 1490 * s);
      }
    };

    const roadW = laneHalfW * 2 * s;
    const strokeCurvedRibbon = (
      traceFn: (c: CanvasRenderingContext2D) => void,
      texImg: HTMLImageElement,
      outerCurb: string,
      innerCurb: string,
      tintStyle: string | CanvasGradient
    ) => {
      ctx.save();
      ctx.lineCap = "butt";
      ctx.lineJoin = "round";
      traceFn(ctx);
      ctx.strokeStyle = isMireCurved ? "rgba(8, 16, 20, 0.36)" : "rgba(18, 30, 18, 0.14)";
      ctx.lineWidth = roadW + 28 * s;
      ctx.stroke();
      ctx.strokeStyle = isMireCurved ? "rgba(8, 16, 20, 0.42)" : "rgba(24, 38, 22, 0.22)";
      ctx.lineWidth = roadW + 16 * s;
      ctx.stroke();
      ctx.strokeStyle = outerCurb;
      ctx.lineWidth = roadW + 10 * s;
      ctx.stroke();
      ctx.strokeStyle = innerCurb;
      ctx.lineWidth = roadW + 4 * s;
      ctx.stroke();
      ctx.restore();
      const patTile = document.createElement("canvas");
      patTile.width = tPx;
      patTile.height = tPx;
      const pctx = patTile.getContext("2d");
      if (pctx) {
        pctx.drawImage(texImg, 0, 0, tPx, tPx);
        const pat = ctx.createPattern(patTile, "repeat");
        if (pat) {
          ctx.save();
          ctx.lineCap = "butt";
          ctx.lineJoin = "round";
          traceFn(ctx);
          ctx.strokeStyle = pat;
          ctx.lineWidth = roadW;
          ctx.stroke();
          ctx.strokeStyle = tintStyle;
          ctx.lineWidth = roadW;
          ctx.stroke();
          ctx.restore();
        }
      }
    };

    if (isRoyalCurved) {
      const eastImg = (def.eastRoadTileKey && IMGS[def.eastRoadTileKey]) || roadImg;
      const royalWarmGrad = ctx.createLinearGradient(890 * s, 0, 1140 * s, 0);
      royalWarmGrad.addColorStop(0, "rgba(252, 236, 188, 0.34)");
      royalWarmGrad.addColorStop(1, "rgba(255, 244, 198, 0.14)");
      strokeCurvedRibbon(traceWestHalf, roadImg, "#dfd0a6", "#8c7d55", royalWarmGrad);
      strokeCurvedRibbon(traceEastHalf, eastImg, "#5a4d75", "#2d243f", "rgba(46, 32, 76, 0.24)");
    } else if (isMireCurved) {
      // Dedicated Luminous Mire Master Blueprint Sweeping Elliptical Timber Boardwalk with Post-and-Rail Fences!
      const cxM = 2100, cyM = 1180, rxM = 1400, ryM = 545, expN = 2.6;
      const sampleOvalPt = (theta: number) => {
        const ct = Math.cos(theta), st = Math.sin(theta);
        const x = cxM + Math.sign(ct) * rxM * Math.pow(Math.abs(ct), 2 / expN);
        const y = cyM + Math.sign(st) * ryM * Math.pow(Math.abs(st), 2 / expN);
        return { x, y };
      };
      // Build 4 continuous boardwalk arcs (Top-West, Top-East, Bot-West, Bot-East) stopping cleanly at Citadel exits and Bridges
      const buildArcPts = (tStart: number, tEnd: number, steps = 96) => {
        const pts: Array<{ x: number; y: number; nx: number; ny: number }> = [];
        const raw: Array<{ x: number; y: number }> = [];
        for (let i = 0; i <= steps; i++) {
          const t = tStart + (tEnd - tStart) * (i / steps);
          raw.push(sampleOvalPt(t));
        }
        for (let i = 0; i < raw.length; i++) {
          const prev = raw[Math.max(0, i - 1)];
          const next = raw[Math.min(raw.length - 1, i + 1)];
          const dx = next.x - prev.x, dy = next.y - prev.y;
          const len = Math.hypot(dx, dy) || 1;
          pts.push({ x: raw[i].x, y: raw[i].y, nx: -dy / len, ny: dx / len });
        }
        return pts;
      };
      // Top-West: ~pi*1.08 -> pi*1.415 (enters West Citadel ~760,1010, ends at Top Bridge West ~1875,640)
      // Top-East: ~pi*1.585 -> pi*1.92 (starts at Top Bridge East ~2325,640, enters East Fortress ~3440,1010)
      // Bot-East: ~pi*0.08 -> pi*0.415 (enters East Fortress ~3440,1350, ends at Bot Bridge East ~2325,1720)
      // Bot-West: ~pi*0.585 -> pi*0.92 (starts at Bot Bridge West ~1875,1720, enters West Citadel ~760,1350)
      const mireArcs = [
        buildArcPts(Math.PI * 1.045, Math.PI * 1.418, 96),
        buildArcPts(Math.PI * 1.582, Math.PI * 1.940, 96),
        buildArcPts(Math.PI * 0.060, Math.PI * 0.418, 96),
        buildArcPts(Math.PI * 0.582, Math.PI * 0.928, 96),
      ];
      const traceArcs = (c: CanvasRenderingContext2D, offsetW = 0) => {
        c.beginPath();
        for (const arc of mireArcs) {
          for (let i = 0; i < arc.length; i++) {
            const px = (arc[i].x + arc[i].nx * offsetW) * s;
            const py = (arc[i].y + arc[i].ny * offsetW) * s;
            if (i === 0) c.moveTo(px, py);
            else c.lineTo(px, py);
          }
        }
      };

      // 1) Soft cast drop shadow beneath the elevated boardwalk onto the marsh
      ctx.save();
      ctx.lineCap = "butt";
      ctx.lineJoin = "round";
      ctx.translate(0, 7 * s);
      traceArcs(ctx, 0);
      ctx.strokeStyle = "rgba(12, 22, 20, 0.44)";
      ctx.lineWidth = roadW + 18 * s;
      ctx.stroke();
      ctx.restore();

      // 2) Dark timber side-beam border + warm boardwalk plank base fill
      ctx.save();
      ctx.lineCap = "butt";
      ctx.lineJoin = "round";
      traceArcs(ctx, 0);
      ctx.strokeStyle = "#312013";
      ctx.lineWidth = roadW + 10 * s;
      ctx.stroke();
      ctx.strokeStyle = "#9c7548";
      ctx.lineWidth = roadW;
      ctx.stroke();
      // Overlay warm sunlit timber texture subtly
      const patTileM = document.createElement("canvas");
      patTileM.width = tPx;
      patTileM.height = tPx;
      const pctxM = patTileM.getContext("2d");
      if (pctxM) {
        pctxM.drawImage(roadImg, 0, 0, tPx, tPx);
        const patM = ctx.createPattern(patTileM, "repeat");
        if (patM) {
          ctx.globalAlpha = 0.65;
          ctx.strokeStyle = patM;
          ctx.lineWidth = roadW;
          ctx.stroke();
          ctx.globalAlpha = 1.0;
        }
      }
      ctx.restore();

      // 3) Crisp perpendicular hand-drawn timber planks & subtle color variation following the oval curve!
      ctx.save();
      for (const arc of mireArcs) {
        let accum = 0;
        let plankIdx = 0;
        for (let i = 1; i < arc.length; i++) {
          const seg = Math.hypot(arc[i].x - arc[i - 1].x, arc[i].y - arc[i - 1].y);
          accum += seg;
          if (accum >= 19) {
            accum = 0;
            plankIdx++;
            const p = arc[i];
            const hw = laneHalfW - 3;
            const x1 = (p.x - p.nx * hw) * s, y1 = (p.y - p.ny * hw) * s;
            const x2 = (p.x + p.nx * hw) * s, y2 = (p.y + p.ny * hw) * s;
            // Alternate slight warm highlight / honey plank tint
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.strokeStyle = plankIdx % 2 === 0 ? "rgba(222, 186, 134, 0.24)" : "rgba(74, 48, 26, 0.16)";
            ctx.lineWidth = 7 * s;
            ctx.stroke();
            // Crisp dark-ink plank seam
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.strokeStyle = "rgba(42, 26, 14, 0.62)";
            ctx.lineWidth = 1.6 * s;
            ctx.stroke();
          }
        }
      }
      ctx.restore();

      // 4) Gentle cool twilight glaze on the eastern side (preserves warm wood planks under twilight!)
      ctx.save();
      ctx.lineCap = "butt";
      ctx.lineJoin = "round";
      const eastGlaze = ctx.createLinearGradient(2250 * s, 0, 3550 * s, 0);
      eastGlaze.addColorStop(0, "rgba(46, 38, 72, 0)");
      eastGlaze.addColorStop(0.55, "rgba(46, 38, 72, 0.10)");
      eastGlaze.addColorStop(1, "rgba(42, 32, 74, 0.17)");
      traceArcs(ctx, 0);
      ctx.strokeStyle = eastGlaze;
      ctx.lineWidth = roadW + 8 * s;
      ctx.stroke();
      ctx.restore();

      // 5) Iconic Blueprint Wooden Post-and-Rail Fences along BOTH outer & inner boardwalk edges!
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const sideSign of [-1, 1]) {
        const railOff = sideSign * (laneHalfW - 2);
        // Dark ink rail outline
        traceArcs(ctx, railOff);
        ctx.strokeStyle = "#2b1a0e";
        ctx.lineWidth = 9.5 * s;
        ctx.stroke();
        // Warm timber top rail highlight
        traceArcs(ctx, railOff);
        ctx.strokeStyle = "#a87e4e";
        ctx.lineWidth = 4.8 * s;
        ctx.stroke();
        // Vertical wooden fence posts spaced every ~54 world px
        for (const arc of mireArcs) {
          let postAccum = 28;
          for (let i = 1; i < arc.length; i++) {
            postAccum += Math.hypot(arc[i].x - arc[i - 1].x, arc[i].y - arc[i - 1].y);
            if (postAccum >= 54) {
              postAccum = 0;
              const p = arc[i];
              const px = (p.x + p.nx * railOff) * s;
              const py = (p.y + p.ny * railOff) * s;
              // Post shadow
              ctx.fillStyle = "rgba(18, 12, 8, 0.45)";
              ctx.fillRect(px - 4.5 * s, py - 2 * s, 9 * s, 10 * s);
              // Post ink casing
              ctx.fillStyle = "#2a190d";
              ctx.fillRect(px - 5 * s, py - 11 * s, 10 * s, 14 * s);
              // Post warm timber cap
              ctx.fillStyle = "#ba905e";
              ctx.fillRect(px - 3.2 * s, py - 9.2 * s, 6.4 * s, 9.6 * s);
            }
          }
        }
      }
      ctx.restore();
    } else if (isSakuraCurved) {
      const eastImg = (def.eastRoadTileKey && IMGS[def.eastRoadTileKey]) || roadImg;
      strokeCurvedRibbon(traceWestHalf, roadImg, "#dfd0a6", "#8c7d55", "rgba(255, 244, 198, 0.16)");
      strokeCurvedRibbon(traceEastHalf, eastImg, "#5c5274", "#2c243f", "rgba(48, 36, 78, 0.34)");
    } else if (def.yForkSlantedRiver) {
      // Dedicated Sanctuary Valley Organic Flagstone Paths: sunlit mossy cream flagstones on West, twilight lavender-slate flagstones on East, soft grassy-dirt shoulder (no hard highway curb!)
      const eastImg = (def.eastRoadTileKey && IMGS[def.eastRoadTileKey]) || roadImg;
      const strokeOrganicFlagstone = (
        traceFn: (c: CanvasRenderingContext2D) => void,
        texImg: HTMLImageElement,
        outerShoulder: string,
        innerShoulder: string,
        washTint: string
      ) => {
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        traceFn(ctx);
        ctx.strokeStyle = outerShoulder;
        ctx.lineWidth = roadW + 24;
        ctx.stroke();
        ctx.strokeStyle = innerShoulder;
        ctx.lineWidth = roadW + 10;
        ctx.stroke();
        ctx.restore();
        const patTile = document.createElement("canvas");
        const patSize = Math.round(tPx * 0.72);
        patTile.width = patSize;
        patTile.height = patSize;
        const pctx = patTile.getContext("2d");
        if (pctx) {
          pctx.drawImage(texImg, 0, 0, patSize, patSize);
          const pat = ctx.createPattern(patTile, "repeat");
          if (pat) {
            ctx.save();
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            traceFn(ctx);
            ctx.strokeStyle = pat;
            ctx.lineWidth = roadW;
            ctx.stroke();
            ctx.strokeStyle = washTint;
            ctx.lineWidth = roadW;
            ctx.stroke();
            ctx.restore();
          }
        }
      };
      strokeOrganicFlagstone(traceWestHalf, roadImg, "rgba(154, 168, 96, 0.34)", "rgba(196, 186, 134, 0.42)", "rgba(255, 246, 206, 0.12)");
      strokeOrganicFlagstone(traceEastHalf, eastImg, "rgba(74, 68, 102, 0.36)", "rgba(104, 94, 132, 0.38)", "rgba(62, 52, 92, 0.14)");
    } else {
      const rfGrad = ctx.createLinearGradient(0, 0, cw, 0);
      rfGrad.addColorStop(0, "rgba(255, 240, 186, 0.24)");
      rfGrad.addColorStop(0.46, "rgba(250, 236, 182, 0.16)");
      rfGrad.addColorStop(0.64, "rgba(62, 56, 86, 0.16)");
      rfGrad.addColorStop(1, "rgba(48, 40, 74, 0.28)");
      strokeCurvedRibbon(traceWestHalf, roadImg, "#d5c79e", "rgba(92, 108, 72, 0.65)", rfGrad);
      strokeCurvedRibbon(traceEastHalf, roadImg, "#d5c79e", "rgba(92, 108, 72, 0.65)", rfGrad);
    }
  } else {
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
  }

  // Tint Eastern Void Citadel Plaza (skipped when whole-piece East Citadel replaces rectangular plaza)
  if (!def.skipEastPlazaRect) {
    ctx.save();
    ctx.fillStyle = "rgba(38, 20, 62, 0.58)";
    ctx.fillRect(
      Math.round(def.eastPlaza.x1 * s),
      Math.round(def.eastPlaza.y1 * s),
      Math.round((def.eastPlaza.x2 - def.eastPlaza.x1) * s),
      Math.round((def.eastPlaza.y2 - def.eastPlaza.y1) * s)
    );
    ctx.restore();
  }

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
  } else if (def.curvedDiagonalRiver) {
    // Organic Catmull-Rom S-curve turquoise river + affine triangle-warped bank strips + 3-pass shoreline foliage
    const riverNodes: Array<[number, number, number]> = [
      [1460, -80, 166],
      [1540, 140, 172],
      [1830, 380, 194],
      [1620, 720, 162],
      [1920, 1080, 152],
      [2170, 1420, 190],
      [1820, 1740, 172],
      [1980, 2040, 184],
      [2040, 2240, 194],
    ];

    const sampleBanks = (expandPx = 0, offsetY = 0) => {
      const dense: Array<{ x: number; y: number; hw: number }> = [];
      for (let i = 0; i < riverNodes.length - 1; i++) {
        const p0 = riverNodes[Math.max(0, i - 1)];
        const p1 = riverNodes[i];
        const p2 = riverNodes[i + 1];
        const p3 = riverNodes[Math.min(riverNodes.length - 1, i + 2)];
        for (let k = 0; k < 20; k++) {
          const t = k / 20;
          const t2 = t * t;
          const t3 = t2 * t;
          const cr = (a: number, b: number, c: number, d: number) =>
            0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
          dense.push({
            x: cr(p0[0], p1[0], p2[0], p3[0]),
            y: cr(p0[1], p1[1], p2[1], p3[1]),
            hw: cr(p0[2], p1[2], p2[2], p3[2]),
          });
        }
      }
      const last = riverNodes[riverNodes.length - 1];
      dense.push({ x: last[0], y: last[1], hw: last[2] });

      let westPts: Array<[number, number]> = [];
      let eastPts: Array<[number, number]> = [];
      for (let i = 0; i < dense.length; i++) {
        const frac = i / Math.max(1, dense.length - 1);
        const wobbleW = Math.sin(frac * Math.PI * 9 + 0.6) * 14 + Math.cos(frac * Math.PI * 17 + 1.4) * 6;
        const wobbleE = Math.sin(frac * Math.PI * 8.5 + 2.5) * 14 + Math.cos(frac * Math.PI * 15.5 + 0.3) * 6;
        const hwW = Math.max(36, dense[i].hw + expandPx + wobbleW);
        const hwE = Math.max(36, dense[i].hw + expandPx + wobbleE);
        westPts.push([(dense[i].x - hwW) * s, (dense[i].y + offsetY) * s]);
        eastPts.push([(dense[i].x + hwE) * s, (dense[i].y + offsetY) * s]);
      }

      const smoothPts = (pts: Array<[number, number]>, passes = 5) => {
        let cur = pts;
        for (let p = 0; p < passes; p++) {
          const next: Array<[number, number]> = [cur[0]];
          for (let i = 1; i < cur.length - 1; i++) {
            next.push([
              cur[i - 1][0] * 0.25 + cur[i][0] * 0.5 + cur[i + 1][0] * 0.25,
              cur[i - 1][1] * 0.25 + cur[i][1] * 0.5 + cur[i + 1][1] * 0.25,
            ]);
          }
          next.push(cur[cur.length - 1]);
          cur = next;
        }
        return cur;
      };

      const resampleUniform = (pts: Array<[number, number]>, spacing: number) => {
        const out: Array<[number, number]> = [pts[0]];
        let accum = 0;
        for (let i = 1; i < pts.length; i++) {
          let x0 = pts[i - 1][0];
          let y0 = pts[i - 1][1];
          const x1 = pts[i][0];
          const y1 = pts[i][1];
          let seg = Math.hypot(x1 - x0, y1 - y0);
          while (accum + seg >= spacing && seg > 1e-4) {
            const need = spacing - accum;
            const frac = need / seg;
            x0 = x0 + (x1 - x0) * frac;
            y0 = y0 + (y1 - y0) * frac;
            out.push([x0, y0]);
            seg -= need;
            accum = 0;
          }
          accum += seg;
        }
        out.push(pts[pts.length - 1]);
        return out;
      };

      westPts = resampleUniform(smoothPts(westPts, 5), 16 * s);
      eastPts = resampleUniform(smoothPts(eastPts, 5), 16 * s);
      return { westPts, eastPts };
    };

    const traceDiagRiver = (c: CanvasRenderingContext2D, expandPx = 0, offsetY = 0) => {
      const { westPts, eastPts } = sampleBanks(expandPx, offsetY);
      c.beginPath();
      c.moveTo(westPts[0][0], westPts[0][1]);
      for (let i = 1; i < westPts.length; i++) c.lineTo(westPts[i][0], westPts[i][1]);
      for (let i = eastPts.length - 1; i >= 0; i--) c.lineTo(eastPts[i][0], eastPts[i][1]);
      c.closePath();
    };

    // Soft outer river drop shadow
    ctx.save();
    ctx.fillStyle = "rgba(18, 42, 46, 0.28)";
    traceDiagRiver(ctx, 18, 3);
    ctx.fill();
    ctx.restore();

    // Clipped turquoise water layer + radial glow
    const wCanvas = document.createElement("canvas");
    wCanvas.width = cw;
    wCanvas.height = ch;
    const mCanvas = document.createElement("canvas");
    mCanvas.width = cw;
    mCanvas.height = ch;
    const wCtx = wCanvas.getContext("2d");
    const mCtx = mCanvas.getContext("2d");
    if (!wCtx || !mCtx) { wCanvas.width = 0; wCanvas.height = 0; mCanvas.width = 0; mCanvas.height = 0; }
    if (wCtx && mCtx) {
      const waterImg = (def.waterTileKey && IMGS[def.waterTileKey]) || IMGS.tileKoiWater;
      fillTiledRect(wCtx, waterImg, 0, 0, cw, ch, Math.round(tPx * 1.4));
      const rg = wCtx.createRadialGradient(1920 * s, 1080 * s, 70 * s, 1920 * s, 1080 * s, 820 * s);
      rg.addColorStop(0, "rgba(136, 252, 240, 0.28)");
      rg.addColorStop(0.55, "rgba(48, 200, 204, 0.12)");
      rg.addColorStop(1, "rgba(32, 148, 176, 0.08)");
      wCtx.fillStyle = rg;
      wCtx.fillRect(0, 0, cw, ch);
      mCtx.fillStyle = "#ffffff";
      traceDiagRiver(mCtx, 6, 0);
      mCtx.fill();
      wCtx.globalCompositeOperation = "destination-in";
      wCtx.drawImage(mCanvas, 0, 0);
      ctx.drawImage(wCanvas, 0, 0);
    }
    wCanvas.width = 0; wCanvas.height = 0;
    mCanvas.width = 0; mCanvas.height = 0;

    const drawAffineTri = (
      targetCtx: CanvasRenderingContext2D,
      srcCanvas: HTMLCanvasElement,
      x0: number, y0: number,
      x1: number, y1: number,
      x2: number, y2: number,
      u0: number, v0: number,
      u1: number, v1: number,
      u2: number, v2: number
    ) => {
      const denom = u0 * (v1 - v2) + u1 * (v2 - v0) + u2 * (v0 - v1);
      if (Math.abs(denom) < 1e-4) return;
      const a = (x0 * (v1 - v2) + x1 * (v2 - v0) + x2 * (v0 - v1)) / denom;
      const b = (y0 * (v1 - v2) + y1 * (v2 - v0) + y2 * (v0 - v1)) / denom;
      const c = (x0 * (u2 - u1) + x1 * (u0 - u2) + x2 * (u1 - u0)) / denom;
      const d = (y0 * (u2 - u1) + y1 * (u0 - u2) + y2 * (u1 - u0)) / denom;
      const e = (x0 * (u1 * v2 - u2 * v1) + x1 * (u2 * v0 - u0 * v2) + x2 * (u0 * v1 - u1 * v0)) / denom;
      const f = (y0 * (u1 * v2 - u2 * v1) + y1 * (u2 * v0 - u0 * v2) + y2 * (u0 * v1 - u1 * v0)) / denom;
      const cx = (x0 + x1 + x2) / 3;
      const cy = (y0 + y1 + y2) / 3;
      const expand = (px: number, py: number): [number, number] => {
        const dx = px - cx;
        const dy = py - cy;
        const len = Math.hypot(dx, dy) || 1;
        return [px + (dx / len) * 0.85, py + (dy / len) * 0.85];
      };
      const [ex0, ey0] = expand(x0, y0);
      const [ex1, ey1] = expand(x1, y1);
      const [ex2, ey2] = expand(x2, y2);
      targetCtx.save();
      targetCtx.beginPath();
      targetCtx.moveTo(ex0, ey0);
      targetCtx.lineTo(ex1, ey1);
      targetCtx.lineTo(ex2, ey2);
      targetCtx.closePath();
      targetCtx.clip();
      targetCtx.setTransform(a, b, c, d, e, f);
      targetCtx.drawImage(srcCanvas, 0, 0);
      targetCtx.restore();
    };

    const stampBankStrip = (
      pts: Array<[number, number]>,
      img: HTMLImageElement | undefined,
      isEast: boolean,
      outerW: number,
      innerW: number
    ) => {
      if (!img || !img.complete || img.naturalWidth <= 0) return;
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const tile = document.createElement("canvas");
      tile.width = iw * 2;
      tile.height = ih;
      const tCtx = tile.getContext("2d");
      if (!tCtx) return;
      tCtx.drawImage(img, 0, 0);
      tCtx.drawImage(img, iw, 0);

      const outPx = outerW * s;
      const inPx = innerW * s;
      const totalPx = outPx + inPx;
      const uvScale = ih / totalPx;

      let norms: Array<[number, number]> = [];
      for (let i = 0; i < pts.length; i++) {
        const prev = pts[Math.max(0, i - 3)];
        const next = pts[Math.min(pts.length - 1, i + 3)];
        const dx = next[0] - prev[0];
        const dy = next[1] - prev[1];
        const len = Math.hypot(dx, dy) || 1;
        norms.push([isEast ? dy / len : -dy / len, isEast ? -dx / len : dx / len]);
      }
      for (let pass = 0; pass < 3; pass++) {
        const sm: Array<[number, number]> = [norms[0]];
        for (let i = 1; i < norms.length - 1; i++) {
          const nx = norms[i - 1][0] * 0.25 + norms[i][0] * 0.5 + norms[i + 1][0] * 0.25;
          const ny = norms[i - 1][1] * 0.25 + norms[i][1] * 0.5 + norms[i + 1][1] * 0.25;
          const len = Math.hypot(nx, ny) || 1;
          sm.push([nx / len, ny / len]);
        }
        sm.push(norms[norms.length - 1]);
        norms = sm;
      }

      const outerPts: Array<[number, number]> = [];
      const innerPts: Array<[number, number]> = [];
      for (let i = 0; i < pts.length; i++) {
        const [nx, ny] = norms[i];
        outerPts.push([pts[i][0] + nx * outPx, pts[i][1] + ny * outPx]);
        innerPts.push([pts[i][0] - nx * inPx, pts[i][1] - ny * inPx]);
      }

      let distAccum = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const segU = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) * uvScale;
        const u0 = distAccum % iw;
        const u1 = u0 + segU;
        distAccum += segU;
        const [ox0, oy0] = outerPts[i];
        const [ox1, oy1] = outerPts[i + 1];
        const [ix0, iy0] = innerPts[i];
        const [ix1, iy1] = innerPts[i + 1];
        drawAffineTri(ctx, tile, ox0, oy0, ox1, oy1, ix0, iy0, u0, 0, u1, 0, u0, ih);
        drawAffineTri(ctx, tile, ox1, oy1, ix1, iy1, ix0, iy0, u1, 0, u1, ih, u0, ih);
      }
    };

    const { westPts, eastPts } = sampleBanks(0, 0);
    stampBankStrip(westPts, IMGS.stripRcBankSunlit, false, 74, 36);
    stampBankStrip(eastPts, IMGS.stripRcBankTwilight, true, 74, 36);

    const dressBankFoliage = (pts: Array<[number, number]>, isEast: boolean) => {
      const hash = (seed: number) => {
        const v = Math.sin(seed * 127.1 + (isEast ? 311.7 : 17.3)) * 43758.5453123;
        return v - Math.floor(v);
      };
      let norms: Array<[number, number]> = [];
      for (let i = 0; i < pts.length; i++) {
        const prev = pts[Math.max(0, i - 3)];
        const next = pts[Math.min(pts.length - 1, i + 3)];
        const dx = next[0] - prev[0];
        const dy = next[1] - prev[1];
        const len = Math.hypot(dx, dy) || 1;
        norms.push([isEast ? dy / len : -dy / len, isEast ? -dx / len : dx / len]);
      }
      for (let pass = 0; pass < 3; pass++) {
        const sm: Array<[number, number]> = [norms[0]];
        for (let i = 1; i < norms.length - 1; i++) {
          const nx = norms[i - 1][0] * 0.25 + norms[i][0] * 0.5 + norms[i + 1][0] * 0.25;
          const ny = norms[i - 1][1] * 0.25 + norms[i][1] * 0.5 + norms[i + 1][1] * 0.25;
          const len = Math.hypot(nx, ny) || 1;
          sm.push([nx / len, ny / len]);
        }
        sm.push(norms[norms.length - 1]);
        norms = sm;
      }

      const drawBankProp = (
        key: string,
        px: number,
        py: number,
        wWorld: number,
        hWorld: number,
        flipX: boolean,
        rot: number,
        alpha: number,
        inWater = false,
        castShadow = true
      ) => {
        const img = IMGS[key];
        if (!img || !img.complete || img.naturalWidth <= 0) return;
        const dw = wWorld * s;
        const dh = hWorld * s;
        ctx.save();
        ctx.translate(px, py);
        if (castShadow && !inWater) {
          ctx.save();
          ctx.fillStyle = isEast ? "rgba(18, 16, 36, 0.24)" : "rgba(24, 44, 24, 0.20)";
          ctx.beginPath();
          ctx.ellipse(0, dh * 0.26, dw * 0.42, dh * 0.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        if (inWater) {
          ctx.save();
          ctx.fillStyle = "rgba(14, 72, 84, 0.28)";
          ctx.beginPath();
          ctx.ellipse(0, dh * 0.22, dw * 0.46, dh * 0.18, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.rotate(rot);
        if (flipX) ctx.scale(-1, 1);
        ctx.globalAlpha = alpha;
        ctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
        ctx.restore();

        if (inWater) {
          ctx.save();
          ctx.translate(px, py);
          const waterBlend = ctx.createLinearGradient(0, dh * 0.04, 0, dh * 0.48);
          waterBlend.addColorStop(0, "rgba(56, 192, 198, 0.0)");
          waterBlend.addColorStop(0.45, "rgba(44, 174, 186, 0.44)");
          waterBlend.addColorStop(1, "rgba(32, 146, 166, 0.56)");
          ctx.fillStyle = waterBlend;
          ctx.beginPath();
          ctx.ellipse(0, dh * 0.24, dw * 0.48, dh * 0.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(224, 255, 252, 0.56)";
          ctx.lineWidth = Math.max(1.1, 2.2 * s);
          ctx.beginPath();
          ctx.ellipse(0, dh * 0.2, dw * 0.36, dh * 0.11, 0, 0.12 * Math.PI, 0.88 * Math.PI);
          ctx.stroke();
          ctx.strokeStyle = "rgba(176, 244, 242, 0.34)";
          ctx.lineWidth = Math.max(0.8, 1.5 * s);
          ctx.beginPath();
          ctx.ellipse(0, dh * 0.25, dw * 0.46, dh * 0.14, 0, 0.18 * Math.PI, 0.82 * Math.PI);
          ctx.stroke();
          ctx.restore();
        }
      };

      const isBridgeY = (wy: number) => wy > 940 && wy < 1235;
      const inVerticalRange = (wy: number) => wy > 55 && wy < 1975;

      // Pass 1: In-water reeds, cattails & lily pads
      for (let i = 4; i < pts.length - 4; i += 2) {
        const wy = pts[i][1] / s;
        if (!inVerticalRange(wy) || isBridgeY(wy) || hash(i * 3.1 + 11) > 0.3) continue;
        const [nx, ny] = norms[i];
        const off = (14 + hash(i * 5.7) * 28) * s;
        const px = pts[i][0] - nx * off;
        const py = pts[i][1] - ny * off;
        const pick = hash(i * 9.3 + 2);
        if (pick < 0.34) {
          const key = isEast && hash(i * 4.1) < 0.58 ? "lmShoreReedsGlow" : "legoSylvanRiverShoalReeds";
          const sz = 58 + hash(i * 7.3) * 34;
          drawBankProp(key, px, py, sz, sz * 0.88, hash(i * 2.1) > 0.5, (hash(i * 6.1) - 0.5) * 0.18, 0.92, true, false);
        } else if (pick < 0.68) {
          const key = hash(i * 8.1) < 0.5 ? "svShoreReedsCattail" : "lmCattailClumpMoss";
          const sz = 54 + hash(i * 7.9) * 30;
          drawBankProp(key, px, py, sz, sz * 0.92, hash(i * 3.7) > 0.5, (hash(i * 4.9) - 0.5) * 0.16, 0.9, true, false);
        } else {
          const key = hash(i * 6.7) < 0.55 ? "decalLilyPads" : "lmLilyPadDelicate";
          const sz = 54 + hash(i * 8.3) * 32;
          drawBankProp(key, px - nx * 14 * s, py - ny * 14 * s, sz, sz, hash(i * 5.3) > 0.5, hash(i * 2.9) * Math.PI * 2, 0.88, false, false);
        }
      }

      // Pass 2: Outer embankment shrubs, wildflowers, ferns, glowing mushrooms & petals
      for (let i = 3; i < pts.length - 3; i += 2) {
        const wy = pts[i][1] / s;
        if (!inVerticalRange(wy) || isBridgeY(wy)) continue;
        const density = 0.5 + 0.5 * Math.sin(i * 0.34 + (isEast ? 2.1 : 0.4));
        if (hash(i * 7.1 + 31) > 0.24 + density * 0.4) continue;
        const [nx, ny] = norms[i];
        const off = (40 + hash(i * 11.3) * 34) * s;
        const px = pts[i][0] + nx * off;
        const py = pts[i][1] + ny * off;
        const pick = hash(i * 13.7 + 5);
        if (isEast) {
          if (pick < 0.28) {
            const sz = 62 + hash(i * 4.3) * 32;
            drawBankProp("propShortShrubBloom", px, py, sz, sz * 0.86, hash(i * 2.3) > 0.5, (hash(i * 5.1) - 0.5) * 0.22, 0.88, false, true);
          } else if (pick < 0.52) {
            const sz = 60 + hash(i * 6.3) * 30;
            drawBankProp("propBush", px, py, sz, sz * 0.86, hash(i * 3.3) > 0.5, (hash(i * 7.7) - 0.5) * 0.2, 0.86, false, true);
          } else if (pick < 0.72) {
            const sz = 66 + hash(i * 8.9) * 28;
            drawBankProp("svShoreFernOverhang", px, py, sz, sz * 0.9, hash(i * 4.7) > 0.5, (hash(i * 9.1) - 0.5) * 0.24, 0.9, false, true);
          } else if (pick < 0.88) {
            const sz = 64 + hash(i * 9.7) * 26;
            drawBankProp("lmShoreReedsGlow", px, py, sz, sz * 0.92, hash(i * 6.9) > 0.5, (hash(i * 3.9) - 0.5) * 0.18, 0.9, false, true);
          } else {
            const sz = 58 + hash(i * 5.9) * 24;
            drawBankProp("legoGlowMushroomGrove", px, py, sz, sz * 0.88, hash(i * 1.9) > 0.5, (hash(i * 8.7) - 0.5) * 0.14, 0.88, false, true);
          }
        } else {
          if (pick < 0.3) {
            const sz = 66 + hash(i * 4.3) * 34;
            drawBankProp("propShortShrubBloom", px, py, sz, sz * 0.86, hash(i * 2.3) > 0.5, (hash(i * 5.1) - 0.5) * 0.22, 0.94, false, true);
          } else if (pick < 0.56) {
            const sz = 62 + hash(i * 6.3) * 32;
            drawBankProp("propBush", px, py, sz, sz * 0.86, hash(i * 3.3) > 0.5, (hash(i * 7.7) - 0.5) * 0.2, 0.92, false, true);
          } else if (pick < 0.8) {
            const sz = 72 + hash(i * 8.9) * 36;
            drawBankProp("decalSylvanWildflowers", px, py, sz, sz * 0.82, hash(i * 4.7) > 0.5, (hash(i * 9.1) - 0.5) * 0.45, 0.92, false, false);
          } else if (pick < 0.92) {
            const sz = 64 + hash(i * 9.7) * 28;
            drawBankProp("svShoreFernOverhang", px, py, sz, sz * 0.9, hash(i * 6.9) > 0.5, (hash(i * 3.9) - 0.5) * 0.24, 0.92, false, true);
          } else {
            const sz = 66 + hash(i * 5.9) * 28;
            drawBankProp("decalSakuraPetals", px, py, sz, sz * 0.85, hash(i * 1.9) > 0.5, hash(i * 8.7) * Math.PI, 0.82, false, false);
          }
        }
      }

      // Pass 3: Rim overhangs hugging the water edge
      for (let i = 3; i < pts.length - 3; i += 2) {
        const wy = pts[i][1] / s;
        if (!inVerticalRange(wy) || isBridgeY(wy) || hash(i * 17.3 + 53) > 0.34) continue;
        const [nx, ny] = norms[i];
        const off = (4 + hash(i * 19.1) * 28) * s;
        const px = pts[i][0] + nx * off;
        const py = pts[i][1] + ny * off;
        const pick = hash(i * 23.1 + 7);
        if (pick < 0.34) {
          const sz = 52 + hash(i * 14.3) * 26;
          drawBankProp("svShoreFernOverhang", px, py, sz, sz * 0.9, hash(i * 12.1) > 0.5, (hash(i * 15.7) - 0.5) * 0.26, 0.94, false, true);
        } else if (pick < 0.64) {
          const sz = 50 + hash(i * 16.7) * 26;
          drawBankProp("propShortShrubBloom", px, py, sz, sz * 0.85, hash(i * 13.3) > 0.5, (hash(i * 11.9) - 0.5) * 0.22, isEast ? 0.88 : 0.95, false, true);
        } else if (pick < 0.84) {
          const key = isEast ? "lmCattailClumpMoss" : "decalSylvanWildflowers";
          const sz = 56 + hash(i * 18.9) * 26;
          drawBankProp(key, px, py, sz, sz * 0.86, hash(i * 14.9) > 0.5, (hash(i * 16.3) - 0.5) * 0.32, 0.92, false, false);
        } else {
          const sz = 48 + hash(i * 21.1) * 24;
          drawBankProp("propBush", px, py, sz, sz * 0.84, hash(i * 17.9) > 0.5, (hash(i * 19.7) - 0.5) * 0.2, isEast ? 0.86 : 0.92, false, true);
        }
      }
    };

    dressBankFoliage(westPts, false);
    dressBankFoliage(eastPts, true);
  } else if (def.yForkSlantedRiver) {
    // Natural Variable-Width Organic Y-Forked Turquoise River + 3-Layer Seamless Embankment Architecture:
    // 1) Smooth variable-width Catmull-Rom channels + multi-cove central lagoon (zero sharp SW notches)
    // 2) Continuous 4-tier carved 2.5D embankment (turf overhang -> 2.5D stone cliff shelf -> wet moss bevel -> aqua foam rim)
    // 3) Algorithmic shoreline micro-asset dressing along EVERY true outer & inner bank edge (zero isolated floating clumps!)
    const ix = def.centerIsland.x * s;
    const iy = def.centerIsland.y * s;

    const sampleVariableRibbon = (
      nodes: Array<[number, number, number]>,
      expandPx: number,
      wobbleAmp: number,
      seedPhase: number
    ) => {
      const dense: Array<{ x: number; y: number; hw: number }> = [];
      const segSteps = 16;
      for (let i = 0; i < nodes.length - 1; i++) {
        const p0 = nodes[Math.max(0, i - 1)];
        const p1 = nodes[i];
        const p2 = nodes[i + 1];
        const p3 = nodes[Math.min(nodes.length - 1, i + 2)];
        for (let k = 0; k < segSteps; k++) {
          const t = k / segSteps;
          const t2 = t * t;
          const t3 = t2 * t;
          const cr = (a: number, b: number, cc: number, d: number) =>
            0.5 * ((2 * b) + (-a + cc) * t + (2 * a - 5 * b + 4 * cc - d) * t2 + (-a + 3 * b - 3 * cc + d) * t3);
          dense.push({
            x: cr(p0[0], p1[0], p2[0], p3[0]),
            y: cr(p0[1], p1[1], p2[1], p3[1]),
            hw: Math.max(40, cr(p0[2], p1[2], p2[2], p3[2])),
          });
        }
      }
      const last = nodes[nodes.length - 1];
      dense.push({ x: last[0], y: last[1], hw: last[2] });

      const leftPts: Array<[number, number, number, number]> = [];  // [wx, wy, nx, ny]
      const rightPts: Array<[number, number, number, number]> = [];
      for (let i = 0; i < dense.length; i++) {
        const prev = dense[Math.max(0, i - 1)];
        const next = dense[Math.min(dense.length - 1, i + 1)];
        const dx = next.x - prev.x;
        const dy = next.y - prev.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const frac = i / Math.max(1, dense.length - 1);
        const wL = Math.sin(frac * Math.PI * 5.5 + seedPhase) * wobbleAmp + Math.cos(frac * Math.PI * 11 + seedPhase * 1.7) * (wobbleAmp * 0.42);
        const wR = Math.sin(frac * Math.PI * 6.0 + seedPhase + 2.1) * wobbleAmp + Math.cos(frac * Math.PI * 10.5 + seedPhase) * (wobbleAmp * 0.42);
        const hwL = dense[i].hw + expandPx + wL;
        const hwR = dense[i].hw + expandPx + wR;
        leftPts.push([dense[i].x + nx * hwL, dense[i].y + ny * hwL, nx, ny]);
        rightPts.push([dense[i].x - nx * hwR, dense[i].y - ny * hwR, -nx, -ny]);
      }
      return { leftPts, rightPts };
    };

    const traceVariableRibbon = (
      c: CanvasRenderingContext2D,
      nodes: Array<[number, number, number]>,
      expandPx: number,
      wobbleAmp: number,
      seedPhase: number,
      offsetY = 0
    ) => {
      const { leftPts, rightPts } = sampleVariableRibbon(nodes, expandPx, wobbleAmp, seedPhase);
      c.beginPath();
      c.moveTo(leftPts[0][0] * s, (leftPts[0][1] + offsetY) * s);
      for (let i = 1; i < leftPts.length; i++) c.lineTo(leftPts[i][0] * s, (leftPts[i][1] + offsetY) * s);
      for (let i = rightPts.length - 1; i >= 0; i--) c.lineTo(rightPts[i][0] * s, (rightPts[i][1] + offsetY) * s);
      c.closePath();
      c.fill();
    };

    const sampleOrganicLagoon = (expandPx: number) => {
      const steps = 72;
      const pts: Array<[number, number, number, number]> = [];
      for (let i = 0; i <= steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        const rx = 565 + expandPx;
        const ry = 485 + expandPx;
        const undul =
          Math.sin(ang * 3 + 0.4) * 32 +
          Math.cos(ang * 5 - 0.8) * 16 +
          Math.sin(ang * 7 + 1.2) * 9;
        const sePinch = Math.exp(-Math.pow((ang - 0.92) / 0.42, 2)) * 125;
        const nDiff = Math.atan2(Math.sin(ang + Math.PI * 0.5), Math.cos(ang + Math.PI * 0.5));
        const nPinch = Math.exp(-Math.pow(nDiff / 0.45, 2)) * 105;
        const swCove = Math.exp(-Math.pow((ang - 2.48) / 0.45, 2)) * 70;
        const rMod = undul - sePinch - nPinch + swCove;
        const nx = Math.cos(ang);
        const ny = Math.sin(ang);
        pts.push([
          def.centerIsland.x + nx * (rx + rMod),
          def.centerIsland.y + ny * (ry + rMod * 0.85),
          nx,
          ny,
        ]);
      }
      return pts;
    };

    const traceOrganicLagoon = (c: CanvasRenderingContext2D, expandPx: number, offsetY = 0) => {
      const pts = sampleOrganicLagoon(expandPx);
      c.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const px = pts[i][0] * s;
        const py = (pts[i][1] + offsetY) * s;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fill();
    };

    // Variable-width organic channel spines [x, y, halfWidth]
    const nwNodes: Array<[number, number, number]> = [
      [1545, -80, 118],
      [1710, 240, 146],
      [1880, 545, 118],
      [2055, 835, 150],
      [2260, 1130, 232],
      [2460, 1340, 290],
    ];
    const neNodes: Array<[number, number, number]> = [
      [3575, -80, 115],
      [3410, 240, 144],
      [3240, 545, 118],
      [3065, 835, 148],
      [2860, 1130, 232],
      [2660, 1340, 290],
    ];
    // Smoothly originates inside the central lagoon (zero sharp SW rectangular notch!)
    const southNodes: Array<[number, number, number]> = [
      [2535, 1520, 325],
      [2435, 1805, 228],
      [2315, 2055, 156],
      [2180, 2320, 134],
      [2055, 2610, 178],
      [1935, 2940, 215],
    ];

    const fillAllWaterShapes = (c: CanvasRenderingContext2D, expandPx: number, offsetY = 0) => {
      traceVariableRibbon(c, nwNodes, expandPx, 18, 0.7, offsetY);
      traceVariableRibbon(c, neNodes, expandPx, 18, 2.3, offsetY);
      traceVariableRibbon(c, southNodes, expandPx, 18, 4.1, offsetY);
      traceOrganicLagoon(c, expandPx, offsetY);
    };

    // LAYER 1: CONTINUOUS 4-TIER CARVED 2.5D EMBANKMENT ALONG EVERY MILLIMETER OF BOTH INNER & OUTER SHORES
    // Tier A: Soft outer grass/soil turf shadow lip (+36px)
    ctx.save();
    const outerLipGrad = ctx.createLinearGradient(1500 * s, 0, 3600 * s, 0);
    outerLipGrad.addColorStop(0, "rgba(78, 108, 58, 0.42)");
    outerLipGrad.addColorStop(0.48, "rgba(66, 98, 66, 0.42)");
    outerLipGrad.addColorStop(0.58, "rgba(44, 42, 72, 0.48)");
    outerLipGrad.addColorStop(1, "rgba(32, 28, 58, 0.54)");
    ctx.fillStyle = outerLipGrad;
    fillAllWaterShapes(ctx, 36, 4);
    ctx.restore();

    // Tier B: Continuous 2.5D carved rocky embankment cliff shelf (+22px, shifted +8px downward for true isometric drop height!)
    ctx.save();
    const cliffGrad = ctx.createLinearGradient(1600 * s, 0, 3500 * s, 0);
    cliffGrad.addColorStop(0, "#c2b68c");      // Sunlit warm cream-limestone shelf (West)
    cliffGrad.addColorStop(0.47, "#9ca27a");   // Mossy limestone transition
    cliffGrad.addColorStop(0.57, "#565070");   // Twilight weathered slate (East)
    cliffGrad.addColorStop(1, "#433d5c");      // Deep twilight basalt cliff (East)
    ctx.fillStyle = cliffGrad;
    fillAllWaterShapes(ctx, 22, 8);
    ctx.restore();

    // Tier C: Damp mossy shoreline rock bevel (+8px, darker wet stone right at the waterline)
    ctx.save();
    const wetGrad = ctx.createLinearGradient(1600 * s, 0, 3500 * s, 0);
    wetGrad.addColorStop(0, "#5e7c62");
    wetGrad.addColorStop(0.48, "#466e64");
    wetGrad.addColorStop(0.58, "#333a56");
    wetGrad.addColorStop(1, "#282c48");
    ctx.fillStyle = wetGrad;
    fillAllWaterShapes(ctx, 8, 3);
    ctx.restore();

    // LAYER 2: UNIFIED VARIABLE-WIDTH STORYBOOK TURQUOISE WATER + SHALLOW FOAM RIM
    const wCanvas = document.createElement("canvas");
    wCanvas.width = cw;
    wCanvas.height = ch;
    const mCanvas = document.createElement("canvas");
    mCanvas.width = cw;
    mCanvas.height = ch;
    const wCtx = wCanvas.getContext("2d");
    const mCtx = mCanvas.getContext("2d");
    if (wCtx && mCtx) {
      const svWaterImg = (def.waterTileKey && IMGS[def.waterTileKey]) || IMGS.tileKoiWater;
      fillTiledRect(wCtx, svWaterImg, 0, 0, cw, ch, Math.round(tPx * 1.45));

      const lagGlow = wCtx.createRadialGradient(ix, iy, 95 * s, ix, iy, 920 * s);
      lagGlow.addColorStop(0, "rgba(154, 255, 242, 0.34)");
      lagGlow.addColorStop(0.45, "rgba(62, 214, 212, 0.20)");
      lagGlow.addColorStop(0.82, "rgba(34, 162, 182, 0.14)");
      lagGlow.addColorStop(1, "rgba(28, 128, 156, 0.10)");
      wCtx.fillStyle = lagGlow;
      wCtx.fillRect(0, 0, cw, ch);

      const hemiTint = wCtx.createLinearGradient(1600 * s, 0, 3500 * s, 0);
      hemiTint.addColorStop(0, "rgba(218, 255, 224, 0.10)");
      hemiTint.addColorStop(0.52, "rgba(120, 240, 232, 0.04)");
      hemiTint.addColorStop(1, "rgba(68, 76, 152, 0.18)");
      wCtx.fillStyle = hemiTint;
      wCtx.fillRect(0, 0, cw, ch);

      mCtx.fillStyle = "#ffffff";
      fillAllWaterShapes(mCtx, 0, 0);

      // Shallow aqua shelf + delicate whitewater shoreline foam ring (outer 16px inside water mask)
      const rimCanvas = document.createElement("canvas");
      rimCanvas.width = cw;
      rimCanvas.height = ch;
      const rCtx = rimCanvas.getContext("2d");
      if (rCtx) {
        rCtx.fillStyle = "rgba(224, 255, 252, 0.42)";
        fillAllWaterShapes(rCtx, 0, 0);
        rCtx.globalCompositeOperation = "destination-out";
        rCtx.fillStyle = "#000000";
        fillAllWaterShapes(rCtx, -16, 0);
        wCtx.drawImage(rimCanvas, 0, 0);
      }
      rimCanvas.width = 0; rimCanvas.height = 0;

      wCtx.globalCompositeOperation = "destination-in";
      wCtx.drawImage(mCanvas, 0, 0);
      ctx.drawImage(wCanvas, 0, 0);
      // Release 9.44 MB water canvas immediately after compositing
      wCanvas.width = 0; wCanvas.height = 0;

      // LAYER 3: ALGORITHMIC CONTINUOUS SHORELINE MICRO-ASSET DRESSING ALONG EVERY TRUE BANK EDGE
      // Downscale mask to 1/4 resolution (~590 KB instead of 9.44 MB GPU->CPU readback) then release both canvases
      const pw = Math.max(64, Math.round(cw * 0.25));
      const ph = Math.max(36, Math.round(ch * 0.25));
      const probeCanvas = document.createElement("canvas");
      probeCanvas.width = pw;
      probeCanvas.height = ph;
      const pCtx = probeCanvas.getContext("2d");
      let maskData: Uint8ClampedArray | null = null;
      if (pCtx) {
        pCtx.drawImage(mCanvas, 0, 0, pw, ph);
        maskData = pCtx.getImageData(0, 0, pw, ph).data;
      }
      mCanvas.width = 0; mCanvas.height = 0;
      probeCanvas.width = 0; probeCanvas.height = 0;

      const isWaterAt = (wx: number, wy: number) => {
        if (!maskData) return false;
        const px = Math.round(wx * s * 0.25);
        const py = Math.round(wy * s * 0.25);
        if (px < 0 || py < 0 || px >= pw || py >= ph) return false;
        return maskData[(py * pw + px) * 4 + 3] > 128;
      };
      const isExcludedZone = (wx: number, wy: number) => {
        // Keep clear of all 3 bridges, 2 waterfall weirs, North Peninsula cliff rim, SE Willow Promontory & bottom rapids
        if (Math.hypot(wx - 1880, wy - 552) < 155) return true; // Top-West Bridge deck only
        if (Math.hypot(wx - 3240, wy - 552) < 155) return true; // Top-East Bridge deck only
        if (Math.hypot(wx - 2180, wy - 2320) < 170) return true; // Bottom Bridge deck only
        if (Math.hypot(wx - 2150, wy - 1015) < 145) return true; // NW Waterfall Weir
        if (Math.hypot(wx - 2970, wy - 1015) < 145) return true; // NE Waterfall Weir
        if (Math.hypot(wx - 2560, wy - 1010) < 255) return true; // North Peninsula Southern Cliff Rim
        if (wy < 40 || wy > 2820) return true;
        return false;
      };

      const rawLoops: Array<Array<[number, number, number, number]>> = [];
      const nwSamp = sampleVariableRibbon(nwNodes, 0, 18, 0.7);
      const neSamp = sampleVariableRibbon(neNodes, 0, 18, 2.3);
      const soSamp = sampleVariableRibbon(southNodes, 0, 18, 4.1);
      rawLoops.push(nwSamp.leftPts, nwSamp.rightPts, neSamp.leftPts, neSamp.rightPts, soSamp.leftPts, soSamp.rightPts, sampleOrganicLagoon(0));

      const shoreStamps: Array<{ key: string; wx: number; wy: number; size: number; flipX: boolean; rot: number }> = [];
      let hashSeq = 17;
      const nextRand = () => {
        hashSeq = (hashSeq * 1664525 + 1013904223) >>> 0;
        return (hashSeq & 0xffff) / 65536;
      };

      for (const loop of rawLoops) {
        let accumDist = 999;
        let lastX = -9999;
        let lastY = -9999;
        for (const [wx, wy, nx, ny] of loop) {
          const stepD = Math.hypot(wx - lastX, wy - lastY);
          accumDist += stepD;
          lastX = wx;
          lastY = wy;
          if (accumDist < 34) continue;

          // Verify this is a TRUE outer bank edge (26px outward along normal MUST be dry land, NOT inside open water!)
          if (isWaterAt(wx + nx * 28, wy + ny * 28)) continue;
          if (isExcludedZone(wx, wy)) continue;

          accumDist = 0;
          const r1 = nextRand();
          const r2 = nextRand();
          const isEast = wx >= 2680;
          const pushOut = 7 + r1 * 8;
          const sx = wx + nx * pushOut;
          const sy = wy + ny * pushOut;

          // Compact, smaller natural river boulders only (76-102px) + subtle shoreline reeds so every curve flows organically!
          if (isEast) {
            const pick = r1 < 0.88 ? "svShoreBoulderTwilight" : "svShoreReedsCattail";
            shoreStamps.push({
              key: pick,
              wx: pick === "svShoreReedsCattail" ? (wx - nx * 3) : sx,
              wy: pick === "svShoreReedsCattail" ? (wy - ny * 3) : sy,
              size: pick === "svShoreBoulderTwilight" ? (76 + r2 * 26) : (68 + r2 * 18),
              flipX: r2 > 0.5,
              rot: 0,
            });
          } else {
            const pick = r1 < 0.72 ? "svShoreBoulderSunlit" : (r1 < 0.86 ? "svShoreReedsCattail" : "svShoreFernOverhang");
            shoreStamps.push({
              key: pick,
              wx: pick === "svShoreBoulderSunlit" ? sx : (wx - nx * 2),
              wy: pick === "svShoreBoulderSunlit" ? sy : (wy - ny * 2),
              size: pick === "svShoreBoulderSunlit" ? (76 + r2 * 26) : (pick === "svShoreFernOverhang" ? (72 + r2 * 22) : (70 + r2 * 20)),
              flipX: r2 > 0.5,
              rot: 0,
            });
          }
        }
      }

      // Painter's algorithm sort by Y so southern stones overlap northern ones cleanly in 2.5D
      shoreStamps.sort((a, b) => a.wy - b.wy);
      for (const st of shoreStamps) {
        const img = IMGS[st.key];
        if (!img || !img.complete || img.naturalWidth <= 0) continue;
        const dw = Math.round(st.size * s);
        const dh = Math.round((st.size * img.naturalHeight / img.naturalWidth) * s);
        ctx.save();
        ctx.translate(Math.round(st.wx * s), Math.round(st.wy * s));
        if (st.rot) ctx.rotate(st.rot);
        if (st.flipX) ctx.scale(-1, 1);
        ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
      }
    }
  } else if (def.curvedLagoonRiver) {
    // Organic Curving River widening smoothly via Gaussian swell into the Central Lagoon (zero pinch/box seams!)
    const isMireRiver = def.curvedStyle === "mire";
    const isSakuraRiver = def.curvedStyle === "sakura";
    const ix = Math.round(def.centerIsland.x * s);
    const iy = Math.round(def.centerIsland.y * s);
    const basinR = Math.round((isMireRiver ? (def.centerBasinR ?? 345) : (def.centerBasinR ?? 445)) * s);
    const traceRiverShape = (c: CanvasRenderingContext2D, expandPx = 0) => {
      const baseHalfW = (isMireRiver || isSakuraRiver ? (def.riverX2 - def.riverX1) * 0.5 : 212) * s;
      const swellAmp = basinR - baseHalfW;
      const bendAmp = isSakuraRiver ? 56 : 24;
      c.beginPath();
      const steps = 48;
      for (let i = 0; i <= steps; i++) {
        const frac = i / steps;
        const y = frac * ch;
        const dy = (y - iy) / (basinR * (isMireRiver ? 0.96 : 1.04));
        const swell = Math.exp(-dy * dy) * swellAmp;
        const lobe = isMireRiver ? (Math.sin(frac * Math.PI * 6) * 28 * s * Math.exp(-dy * dy * 0.5)) : 0;
        const bend = Math.sin(frac * Math.PI * 2) * bendAmp * s * (1 - Math.exp(-dy * dy) * 0.60);
        const x = ix + bend - (baseHalfW + swell + lobe + expandPx);
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      for (let i = steps; i >= 0; i--) {
        const frac = i / steps;
        const y = frac * ch;
        const dy = (y - iy) / (basinR * (isMireRiver ? 0.96 : 1.04));
        const swell = Math.exp(-dy * dy) * swellAmp;
        const lobe = isMireRiver ? (Math.cos(frac * Math.PI * 6) * 28 * s * Math.exp(-dy * dy * 0.5)) : 0;
        const bend = Math.sin(frac * Math.PI * 2) * bendAmp * s * (1 - Math.exp(-dy * dy) * 0.60);
        const x = ix + bend + (baseHalfW + swell + lobe + expandPx);
        c.lineTo(x, y);
      }
      c.closePath();
    };

    // 1) Embankment rim (Sakura uses Natural Riverbank Lego blocks; Luminous Mire uses organic 4-tier shoreline + compact curve-hugging boulders)
    ctx.save();
    if (!isMireRiver) {
      traceRiverShape(ctx, 18);
      ctx.fillStyle = "rgba(18, 42, 46, 0.22)";
      ctx.fill();
      traceRiverShape(ctx, 8);
      ctx.fillStyle = "rgba(32, 68, 66, 0.34)";
      ctx.fill();
    } else {
      traceRiverShape(ctx, 20);
      ctx.fillStyle = "rgba(16, 36, 34, 0.28)";
      ctx.fill();
      traceRiverShape(ctx, 11);
      ctx.fillStyle = "rgba(46, 82, 70, 0.42)";
      ctx.fill();
      traceRiverShape(ctx, 4);
      ctx.fillStyle = "rgba(22, 68, 66, 0.48)";
      ctx.fill();
    }
    ctx.restore();

    // 2) Unified clipped turquoise water fill (zero rectangular gradient cutoff!)
    ctx.save();
    traceRiverShape(ctx, 0);
    ctx.clip("nonzero");
    const waterTileImg = (def.waterTileKey && IMGS[def.waterTileKey]) ? IMGS[def.waterTileKey] : IMGS.tileKoiWater;
    fillTiledRect(ctx, waterTileImg, 0, 0, cw, ch, tPx);
    const lagGlow = ctx.createRadialGradient(ix, iy, basinR * 0.18, ix, iy, basinR * 1.32);
    lagGlow.addColorStop(0, isMireRiver ? "rgba(96, 255, 232, 0.28)" : "rgba(120, 248, 236, 0.24)");
    lagGlow.addColorStop(0.55, isMireRiver ? "rgba(38, 212, 198, 0.12)" : "rgba(48, 200, 204, 0.09)");
    lagGlow.addColorStop(1, "rgba(48, 200, 204, 0)");
    ctx.fillStyle = lagGlow;
    ctx.fillRect(0, 0, cw, ch);
    ctx.restore();

    // 2A) East Obsidian-Root Bog Fortress Dark-Indigo Water Moat (blueprint right-side dark lagoon!)
    if (isMireRiver) {
      ctx.save();
      const moatCx = 3720 * s, moatCy = 1180 * s, moatRx = 585 * s, moatRy = 460 * s;
      const traceEastMoat = (c: CanvasRenderingContext2D, pad = 0) => {
        c.beginPath();
        const mSteps = 44;
        for (let i = 0; i <= mSteps; i++) {
          const a = (i / mSteps) * Math.PI * 2;
          const wobble = 1 + 0.06 * Math.sin(a * 3 + 0.6) + 0.04 * Math.cos(a * 5);
          const mx = moatCx + Math.cos(a) * (moatRx + pad) * wobble;
          const my = moatCy + Math.sin(a) * (moatRy + pad) * wobble;
          if (i === 0) c.moveTo(mx, my);
          else c.lineTo(mx, my);
        }
        c.closePath();
      };
      traceEastMoat(ctx, 18 * s);
      ctx.fillStyle = "rgba(18, 20, 38, 0.36)";
      ctx.fill();
      traceEastMoat(ctx, 7 * s);
      ctx.fillStyle = "rgba(38, 42, 72, 0.45)";
      ctx.fill();
      traceEastMoat(ctx, 0);
      ctx.clip("nonzero");
      fillTiledRect(ctx, waterTileImg, Math.floor(moatCx - moatRx - 60), Math.floor(moatCy - moatRy - 60), Math.ceil((moatRx + 60) * 2), Math.ceil((moatRy + 60) * 2), tPx);
      const moatTint = ctx.createRadialGradient(moatCx, moatCy, 40 * s, moatCx, moatCy, moatRx * 1.15);
      moatTint.addColorStop(0, "rgba(28, 24, 58, 0.72)");
      moatTint.addColorStop(0.65, "rgba(22, 32, 62, 0.68)");
      moatTint.addColorStop(1, "rgba(18, 28, 52, 0.78)");
      ctx.fillStyle = moatTint;
      ctx.fillRect(moatCx - moatRx - 60, moatCy - moatRy - 60, (moatRx + 60) * 2, (moatRy + 60) * 2);
      ctx.restore();
      // Ring the visible West/North/South shoreline of the East Moat with compact twilight indigo boulders (skipping boardwalk ramps!)
      const moatBoulderImg = IMGS["lmShoreBoulderIndigo"];
      if (moatBoulderImg && moatBoulderImg.complete && moatBoulderImg.naturalWidth > 0) {
        const mbAspect = moatBoulderImg.naturalHeight / moatBoulderImg.naturalWidth;
        const mBoulders = 34;
        for (let i = 0; i < mBoulders; i++) {
          const a = (i / mBoulders) * Math.PI * 2;
          // Only ring West, North-West, South-West, North, South edges (skip far-right offscreen edge)
          if (Math.cos(a) > 0.52) continue;
          const wobble = 1 + 0.06 * Math.sin(a * 3 + 0.6) + 0.04 * Math.cos(a * 5);
          const wx = 3720 + Math.cos(a) * 588 * wobble;
          const wy = 1180 + Math.sin(a) * 462 * wobble;
          // Skip where East boardwalk ramps cross into the fortress
          if (wx < 3520 && (Math.abs(wy - 950) < 95 || Math.abs(wy - 1410) < 95)) continue;
          const h1 = Math.abs(Math.sin(i * 19.19 + 3.1) * 43758.5453) % 1;
          const dw = (64 + h1 * 24) * s;
          const dh = dw * mbAspect;
          ctx.save();
          ctx.translate(wx * s, wy * s);
          if (h1 > 0.5) ctx.scale(-1, 1);
          ctx.drawImage(moatBoulderImg, -dw * 0.5, -dh * 0.5, dw, dh);
          ctx.restore();
        }
      }
    }

    // 2B) Luminous Mire compact curve-hugging river boulders (West mossy fen / East twilight indigo) + subtle glowing cattails
    if (isMireRiver) {
      const mireStamps: Array<{ key: string; wx: number; wy: number; size: number; flipX: boolean }> = [];
      const baseHalfW = ((def.riverX2 - def.riverX1) * 0.5);
      const swellAmpW = (def.centerBasinR ?? 565) - baseHalfW;
      const stepsM = 68;
      for (let side = 0; side < 2; side++) {
        const isEast = side === 1;
        for (let i = 1; i < stepsM; i++) {
          const frac = i / stepsM;
          const wy = frac * def.H;
          // Skip cleanly under Top-Center (635) and Bottom-Center (1715) Timber Lantern Bridges
          if (Math.abs(wy - 635) < 98 || Math.abs(wy - 1715) < 98) continue;
          const dy = (wy - def.centerIsland.y) / ((def.centerBasinR ?? 565) * 0.96);
          const swell = Math.exp(-dy * dy) * swellAmpW;
          const lobe = (isEast ? Math.cos(frac * Math.PI * 6) : Math.sin(frac * Math.PI * 6)) * 28 * Math.exp(-dy * dy * 0.5);
          const bend = Math.sin(frac * Math.PI * 2) * 24 * (1 - Math.exp(-dy * dy) * 0.60);
          const wx = def.centerIsland.x + bend + (isEast ? 1 : -1) * (baseHalfW + swell + lobe + 6);
          const h1 = Math.abs(Math.sin(i * 12.9898 + side * 78.233) * 43758.5453) % 1;
          const h2 = Math.abs(Math.sin(i * 39.346 + side * 11.135) * 24634.6345) % 1;
          const pick = h1 < 0.84 ? (isEast ? "lmShoreBoulderIndigo" : "lmShoreBoulderMoss") : "lmShoreReedsGlow";
          mireStamps.push({
            key: pick,
            wx: wx + (h2 - 0.5) * 12,
            wy: wy + (h1 - 0.5) * 10,
            size: pick === "lmShoreReedsGlow" ? (64 + h2 * 18) : (68 + h2 * 24),
            flipX: h2 > 0.5,
          });
        }
      }
      mireStamps.sort((a, b) => a.wy - b.wy);
      for (const st of mireStamps) {
        const img = IMGS[st.key];
        if (!img || !img.complete || img.naturalWidth <= 0) continue;
        const aspect = img.naturalHeight / img.naturalWidth;
        const dw = st.size * s;
        const dh = dw * aspect;
        ctx.save();
        ctx.translate(st.wx * s, st.wy * s);
        if (st.flipX) ctx.scale(-1, 1);
        ctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
        ctx.restore();
      }
    }

    // 3) Hand-painted flat stepping-stones north & south of the central island!
    const stepStones: Array<[number, number, number, number, number]> = (isSakuraRiver || isMireRiver) ? [] : [
      [2475, 1005, 34, 22, -0.15], [2540, 1028, 38, 24, 0.08], [2608, 1012, 32, 20, -0.1],
      [2495, 1875, 34, 22, 0.12], [2562, 1852, 38, 24, -0.06], [2628, 1872, 32, 20, 0.15],
    ];
    ctx.save();
    for (const [sx, sy, rx, ry, rot] of stepStones) {
      ctx.save();
      ctx.translate(sx * s, sy * s);
      ctx.rotate(rot);
      ctx.fillStyle = "rgba(14, 52, 58, 0.45)";
      ctx.beginPath(); ctx.ellipse(2, 3, rx * s, ry * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#d9d4be";
      ctx.strokeStyle = "#6e7a64";
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(0, 0, rx * s, ry * s, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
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
    if (st.flipX || st.flipY) ctx.scale(st.flipX ? -1 : 1, st.flipY ? -1 : 1);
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

  // 6. Soft twilight atmospheric tint on Eastern Void half (lighter when sunlitWestWash blueprint palette is active)
  const voidGrad = ctx.createLinearGradient(Math.round(def.voidStartX * s), 0, cw, 0);
  const vMax = def.sunlitWestWash ? 0.10 : 0.15;
  const vMid = def.sunlitWestWash ? 0.05 : 0.08;
  voidGrad.addColorStop(0, "rgba(32, 12, 54, 0.0)");
  voidGrad.addColorStop(0.35, `rgba(32, 12, 54, ${vMid})`);
  voidGrad.addColorStop(1, `rgba(22, 8, 42, ${vMax})`);
  ctx.fillStyle = voidGrad;
  ctx.fillRect(Math.round(def.voidStartX * s), 0, cw - Math.round(def.voidStartX * s), ch);

  const entry: CachedBake = { canvas, version: bakeVersionCounter++, complete: true };
  evictTilemapCache(mapId);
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

  const s = getEffectiveBakeScale(def);
  const cw = baked.canvas.width;
  const ch = baked.canvas.height;
  if (cw <= 0 || ch <= 0 || s <= 0) return false;
  const sx0 = Math.max(0, Math.min(cw, viewL * s));
  const sy0 = Math.max(0, Math.min(ch, viewT * s));
  const sx1 = Math.max(0, Math.min(cw, viewR * s));
  const sy1 = Math.max(0, Math.min(ch, viewB * s));
  const sw = sx1 - sx0;
  const sh = sy1 - sy0;
  if (sw < 1 || sh < 1) return true;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    baked.canvas,
    sx0, sy0, sw, sh,
    sx0 / s, sy0 / s, sw / s, sh / s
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
