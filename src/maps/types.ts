/** Plug-and-Play Arena Map Pack Interfaces (v8.58.0) */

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

export type CanonicalMapId =
  | "royal_causeway_modular"
  | "sanctuary_valley_modular"
  | "sakura_shrine_modular"
  | "luminous_mire_modular";

export interface MapPackDefinition {
  id: string;
  tilemapDef: TilemapDef;
  extraRequiredKeys: readonly string[];
  biomeBossSheets: readonly string[];
}
