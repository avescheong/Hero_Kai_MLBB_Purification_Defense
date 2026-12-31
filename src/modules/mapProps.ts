import { getRoyalCausewayEleganceAssembly } from "./royalCausewayEleganceBlueprint";
import { getSanctuaryValleyEleganceAssembly } from "./sanctuaryValleyEleganceBlueprint";
import { getLuminousMireEleganceAssembly } from "./luminousMireEleganceBlueprint";
import { getSakuraEleganceAssembly } from "./sakuraEleganceBlueprint";
export type PropKind =
  | "bridge"
  | "lamp"
  | "fountain"
  | "wall"
  | "tree"
  | "bush"
  | "boulder"
  | "void_spire"
  | "sakura_tree"
  | "gazebo"
  | "stone_arch"
  | "lotus_pond"
  | "banner"
  | "ruin_pillar"
  | "void_brazier"
  | "crystal_cluster"
  | "struct_bridge_h"
  | "struct_wall_h"
  | "struct_arch_h"
  | "struct_void_wall_h"
  | "sakura_tree_b"
  | "pine_tree"
  | "boulder_b"
  | "bamboo_grove"
  | "lego_bridge_rail_top"
  | "lego_bridge_rail_bot_arch"
  | "lego_wall_jade_h"
  | "lego_wall_jade_v86"
  | "lego_gate_jade_86"
  | "lego_wall_jade_corner"
  | "lego_wall_void_h"
  | "lego_wall_void_v86"
  | "lego_gate_void_86"
  | "lego_wall_void_corner"
  | "lego_ridge_mossy"
  | "lego_ridge_void"
  | "lego_island_sunken_ring"
  | "lego_fountain_wall_w"
  | "lego_colonnade_arch_nw"
  | "lego_terrace_balcony_sw"
  | "lego_balustrade_h"
  | "lego_balustrade_diag"
  | "lego_hedge_trim_h"
  | "lego_brazier_gold_pillar"
  | "lego_void_gatehouse_e"
  | "lego_void_rampart_diag"
  | "lego_void_bastion_tower"
  | "lego_void_tree_canopy"
  | "lego_glow_mushroom_grove"
  | "lego_reed_stealth_thicket"
  | "cypress_tall"
  | "canopy_giant"
  | "short_shrub_bloom"
  | "lego_sylvan_bridge_arch_wisteria"
  | "lego_sylvan_aqueduct_ruin"
  | "lego_sylvan_fern_stealth_thicket"
  | "lego_sylvan_perimeter_wall"
  | "lego_sylvan_cliff_waterfall"
  | "lego_void_perimeter_wall"
  | "prop_void_thorn_tree"
  | "prop_weeping_willow_river"
  | "prop_mire_stone_lantern"
  | "lego_mire_terrace_wall_w"
  | "lego_mire_root_rampart_e"
  | "lego_rc_void_parapet_h"
  | "prop_rc_rune_shrine_ne"
  | "rc_nw_rainbow_waterfall"
  | "rc_sw_corner_waterfall";

export interface PropDef {
  imgKey: string;
  w: number;
  h: number;
  anchorY: number; // Offset from prop.y upward to center of drawn sprite
  solid: boolean;
  colliderR: number;
  vaultable?: boolean;
  stealth?: boolean;
  stealthR?: number;
  glowColor?: string;
  glowR?: number;
  shadowRx: number;
  shadowRy: number;
}

export interface PlacedProp {
  id: string;
  kind: PropKind;
  x: number;
  y: number;
  scale?: number;
  flipX?: boolean;
  solid?: boolean; // Optional per-placement override (e.g., solid: false for decorative lane ornaments)
  glowColor?: string; // Optional per-placement biome light tint override (v8.26.0)
}

export const PROP_CATALOG: Record<PropKind, PropDef> = {
  bridge: {
    imgKey: "propBridge",
    w: 156,
    h: 145,
    anchorY: 42,
    solid: true,
    colliderR: 34,
    vaultable: true,
    shadowRx: 52,
    shadowRy: 16,
  },
  lamp: {
    imgKey: "propLamp",
    w: 58,
    h: 124,
    anchorY: 56,
    solid: true,
    colliderR: 18,
    glowColor: "rgba(253, 224, 71, 0.24)",
    glowR: 96,
    shadowRx: 20,
    shadowRy: 9,
  },
  fountain: {
    imgKey: "propFountain",
    w: 176,
    h: 172,
    anchorY: 54,
    solid: true,
    colliderR: 62,
    glowColor: "rgba(56, 189, 248, 0.22)",
    glowR: 132,
    shadowRx: 74,
    shadowRy: 28,
  },
  wall: {
    imgKey: "propWall",
    w: 148,
    h: 144,
    anchorY: 50,
    solid: true,
    colliderR: 48,
    shadowRx: 58,
    shadowRy: 22,
  },
  tree: {
    imgKey: "propTree",
    w: 154,
    h: 164,
    anchorY: 66,
    solid: true,
    colliderR: 28,
    shadowRx: 54,
    shadowRy: 20,
  },
  bush: {
    imgKey: "propBush",
    w: 112,
    h: 84,
    anchorY: 22,
    solid: false,
    colliderR: 0,
    stealth: true,
    stealthR: 48,
    shadowRx: 44,
    shadowRy: 16,
  },
  boulder: {
    imgKey: "propBoulder",
    w: 138,
    h: 112,
    anchorY: 32,
    solid: true,
    colliderR: 44,
    vaultable: true,
    shadowRx: 54,
    shadowRy: 20,
  },
  void_spire: {
    imgKey: "propVoidSpire",
    w: 148,
    h: 146,
    anchorY: 56,
    solid: true,
    colliderR: 38,
    glowColor: "rgba(192, 132, 252, 0.22)",
    glowR: 105,
    shadowRx: 50,
    shadowRy: 19,
  },
  sakura_tree: {
    imgKey: "propSakuraTree",
    w: 162,
    h: 168,
    anchorY: 66,
    solid: true,
    colliderR: 28,
    glowColor: "rgba(251, 182, 206, 0.16)",
    glowR: 112,
    shadowRx: 56,
    shadowRy: 20,
  },
  gazebo: {
    imgKey: "propGazebo",
    w: 192,
    h: 196,
    anchorY: 68,
    solid: true,
    colliderR: 64,
    glowColor: "rgba(253, 224, 71, 0.18)",
    glowR: 136,
    shadowRx: 78,
    shadowRy: 28,
  },
  stone_arch: {
    imgKey: "propStoneArch",
    w: 174,
    h: 170,
    anchorY: 62,
    solid: false,
    colliderR: 0,
    shadowRx: 66,
    shadowRy: 20,
  },
  lotus_pond: {
    imgKey: "propLotusPond",
    w: 146,
    h: 122,
    anchorY: 22,
    solid: false,
    colliderR: 0,
    glowColor: "rgba(110, 231, 183, 0.18)",
    glowR: 105,
    shadowRx: 60,
    shadowRy: 22,
  },
  banner: {
    imgKey: "propBanner",
    w: 66,
    h: 138,
    anchorY: 62,
    solid: true,
    colliderR: 16,
    shadowRx: 22,
    shadowRy: 9,
  },
  ruin_pillar: {
    imgKey: "propRuinPillar",
    w: 98,
    h: 146,
    anchorY: 56,
    solid: true,
    colliderR: 30,
    vaultable: true,
    shadowRx: 38,
    shadowRy: 16,
  },
  void_brazier: {
    imgKey: "propVoidBrazier",
    w: 84,
    h: 128,
    anchorY: 48,
    solid: true,
    colliderR: 24,
    glowColor: "rgba(192, 132, 252, 0.28)",
    glowR: 108,
    shadowRx: 32,
    shadowRy: 14,
  },
  crystal_cluster: {
    imgKey: "propCrystalCluster",
    w: 112,
    h: 122,
    anchorY: 40,
    solid: true,
    colliderR: 32,
    vaultable: true,
    glowColor: "rgba(56, 189, 248, 0.26)",
    glowR: 116,
    shadowRx: 44,
    shadowRy: 18,
  },
  struct_bridge_h: {
    imgKey: "structBridgeH",
    w: 310,
    h: 208,
    anchorY: 4,
    colliderR: 0,
    solid: false,
    vaultable: false,
    shadowRx: 0,
    shadowRy: 0,
  },
  struct_wall_h: {
    imgKey: "structWallH",
    w: 224,
    h: 166,
    anchorY: 42,
    colliderR: 54,
    solid: true,
    vaultable: true,
    shadowRx: 92,
    shadowRy: 24,
  },
  struct_arch_h: {
    imgKey: "structArchH",
    w: 256,
    h: 210,
    anchorY: 74,
    colliderR: 0,
    solid: false,
    vaultable: false,
    shadowRx: 94,
    shadowRy: 22,
  },
  struct_void_wall_h: {
    imgKey: "structVoidWallH",
    w: 224,
    h: 156,
    anchorY: 40,
    colliderR: 54,
    solid: true,
    vaultable: true,
    shadowRx: 92,
    shadowRy: 24,
    glowColor: "rgba(168, 85, 247, 0.22)",
    glowR: 92,
  },
  sakura_tree_b: {
    imgKey: "propSakuraTreeB",
    w: 228,
    h: 222,
    anchorY: 76,
    colliderR: 34,
    solid: true,
    vaultable: false,
    shadowRx: 72,
    shadowRy: 26,
  },
  pine_tree: {
    imgKey: "propPineTree",
    w: 224,
    h: 218,
    anchorY: 74,
    colliderR: 34,
    solid: true,
    vaultable: false,
    shadowRx: 70,
    shadowRy: 26,
  },
  boulder_b: {
    imgKey: "propBoulderB",
    w: 164,
    h: 168,
    anchorY: 48,
    colliderR: 48,
    solid: true,
    vaultable: true,
    shadowRx: 66,
    shadowRy: 24,
  },
  bamboo_grove: {
    imgKey: "propBambooGrove",
    w: 192,
    h: 228,
    anchorY: 78,
    colliderR: 32,
    solid: true,
    vaultable: false,
    shadowRx: 58,
    shadowRy: 22,
  },
  // v7.5.0 Modular 9-Slice Lego Kit (~82-86 deg 3D overhead structures)
  lego_bridge_rail_top:      { imgKey: "legoBridgeRailTop",     w: 196, h: 56,  anchorY: 38,  solid: true,  colliderR: 22, vaultable: true,  shadowRx: 78, shadowRy: 10 },
  lego_bridge_rail_bot_arch: { imgKey: "legoBridgeRailBotArch", w: 196, h: 122, anchorY: 42,  solid: true,  colliderR: 24, vaultable: true,  shadowRx: 82, shadowRy: 18 },
  lego_wall_jade_h:          { imgKey: "legoWallJadeH",         w: 204, h: 112, anchorY: 84,  solid: true,  colliderR: 48, vaultable: false, shadowRx: 88, shadowRy: 22 },
  lego_wall_jade_v86:        { imgKey: "legoWallJadeV86",       w: 84,  h: 214, anchorY: 162, solid: true,  colliderR: 40, vaultable: false, shadowRx: 36, shadowRy: 44 },
  lego_gate_jade_86:         { imgKey: "legoGateJade86",        w: 112, h: 280, anchorY: 132, solid: false, colliderR: 0,  vaultable: false, shadowRx: 44, shadowRy: 26 },
  lego_wall_jade_corner:     { imgKey: "legoWallJadeCorner",    w: 164, h: 196, anchorY: 146, solid: true,  colliderR: 54, vaultable: false, shadowRx: 68, shadowRy: 26 },
  lego_wall_void_h:          { imgKey: "legoWallVoidH",         w: 204, h: 124, anchorY: 92,  solid: true,  colliderR: 50, vaultable: false, shadowRx: 88, shadowRy: 24 },
  lego_wall_void_v86:        { imgKey: "legoWallVoidV86",       w: 92,  h: 214, anchorY: 162, solid: true,  colliderR: 42, vaultable: false, shadowRx: 40, shadowRy: 44 },
  lego_gate_void_86:         { imgKey: "legoGateVoid86",        w: 112, h: 286, anchorY: 138, solid: false, colliderR: 0,  vaultable: false, shadowRx: 42, shadowRy: 24 },
  lego_wall_void_corner:     { imgKey: "legoWallVoidCorner",    w: 176, h: 196, anchorY: 146, solid: true,  colliderR: 56, vaultable: false, shadowRx: 72, shadowRy: 28 },
  lego_ridge_mossy:          { imgKey: "legoRidgeMossy",        w: 280, h: 244, anchorY: 172, solid: true,  colliderR: 64, vaultable: false, shadowRx: 106, shadowRy: 36 },
  lego_ridge_void:           { imgKey: "legoRidgeVoid",         w: 280, h: 266, anchorY: 184, solid: true,  colliderR: 64, vaultable: false, shadowRx: 106, shadowRy: 38 },
  lego_island_sunken_ring:   { imgKey: "legoIslandSunkenRing",  w: 440, h: 416, anchorY: 224, solid: false, colliderR: 0,  vaultable: false, shadowRx: 190, shadowRy: 64 },
  // v7.6.0 Royal Causeway & Sanctuary Valley Shared Modular Lego Kit
  lego_fountain_wall_w:      { imgKey: "legoFountainWallW",     w: 390, h: 400, anchorY: 200, solid: true,  colliderR: 88, vaultable: false, shadowRx: 155, shadowRy: 58, glowColor: "rgba(96, 225, 255, 0.24)", glowR: 165 },
  lego_colonnade_arch_nw:    { imgKey: "legoColonnadeArchNw",   w: 620, h: 342, anchorY: 245, solid: false, colliderR: 0,  vaultable: false, shadowRx: 0, shadowRy: 0 },
  lego_terrace_balcony_sw:   { imgKey: "legoTerraceBalconySw",  w: 510, h: 318, anchorY: 168, solid: false, colliderR: 0,  vaultable: false, shadowRx: 0, shadowRy: 0 },
  lego_balustrade_h:         { imgKey: "legoBalustradeH",       w: 290, h: 84,  anchorY: 44,  solid: true,  colliderR: 32, vaultable: true,  shadowRx: 126, shadowRy: 16 },
  lego_balustrade_diag:      { imgKey: "legoBalustradeDiag",    w: 240, h: 260, anchorY: 132, solid: true,  colliderR: 48, vaultable: true,  shadowRx: 0,  shadowRy: 0 },
  lego_hedge_trim_h:         { imgKey: "legoHedgeTrimH",        w: 248, h: 90,  anchorY: 48,  solid: true,  colliderR: 28, vaultable: true,  shadowRx: 108, shadowRy: 18 },
  lego_brazier_gold_pillar:  { imgKey: "legoBrazierGoldPillar", w: 108, h: 146, anchorY: 72,  solid: true,  colliderR: 22, vaultable: true,  shadowRx: 30,  shadowRy: 11, glowColor: "rgba(255, 198, 72, 0.28)", glowR: 88 },
  lego_void_gatehouse_e:     { imgKey: "legoVoidGatehouseE",    w: 370, h: 410, anchorY: 205, solid: true,  colliderR: 92, vaultable: false, shadowRx: 148, shadowRy: 58, glowColor: "rgba(168, 85, 247, 0.28)", glowR: 175 },
  lego_void_rampart_diag:    { imgKey: "legoVoidRampartDiag",   w: 256, h: 272, anchorY: 138, solid: true,  colliderR: 54, vaultable: false, shadowRx: 0,  shadowRy: 0 },
  lego_void_bastion_tower:   { imgKey: "legoVoidBastionTower",  w: 136, h: 206, anchorY: 132, solid: true,  colliderR: 36, vaultable: false, shadowRx: 54,  shadowRy: 22, glowColor: "rgba(168, 85, 247, 0.30)", glowR: 105 },
  lego_void_tree_canopy:     { imgKey: "legoVoidTreeCanopy",    w: 232, h: 224, anchorY: 82,  solid: true,  colliderR: 36, vaultable: false, shadowRx: 78,  shadowRy: 28 },
  // v7.8.0 Luminous Mire · Whispering Fen Props
  lego_glow_mushroom_grove:  { imgKey: "legoGlowMushroomGrove", w: 196, h: 204, anchorY: 74,  solid: true,  colliderR: 34, vaultable: false, shadowRx: 66,  shadowRy: 24, glowColor: "rgba(45, 212, 191, 0.30)", glowR: 138 },
  lego_reed_stealth_thicket: { imgKey: "legoReedStealthThicket", w: 178, h: 152, anchorY: 46, solid: false, colliderR: 0,  stealth: true, stealthR: 72, shadowRx: 64, shadowRy: 22, glowColor: "rgba(52, 211, 153, 0.16)", glowR: 95 },
  // v7.9.0 Multi-Tier Botanical Grove Kit (tall spires + ancient giants + ground-hugging shrubs)
  cypress_tall:              { imgKey: "propCypressTall",       w: 112, h: 326, anchorY: 148, solid: true,  colliderR: 20, vaultable: false, shadowRx: 42, shadowRy: 14 },
  canopy_giant:              { imgKey: "propCanopyGiant",       w: 256, h: 339, anchorY: 148, solid: true,  colliderR: 38, vaultable: false, shadowRx: 88, shadowRy: 28 },
  short_shrub_bloom:         { imgKey: "propShortShrubBloom",   w: 138, h: 84,  anchorY: 28,  solid: false, colliderR: 0,  vaultable: false, shadowRx: 44, shadowRy: 14 },
  // v8.1.0 Sanctuary Valley · Sylvan Elegance [Preview] Architectural & Botanical Props
  lego_sylvan_bridge_arch_wisteria: { imgKey: "legoSylvanBridgeArchWisteria", w: 176, h: 210, anchorY: 78, solid: false, colliderR: 0,  vaultable: false, shadowRx: 64,  shadowRy: 20, glowColor: "rgba(216, 180, 254, 0.16)", glowR: 110 },
  lego_sylvan_aqueduct_ruin:        { imgKey: "legoSylvanAqueductRuin",       w: 274, h: 230, anchorY: 78, solid: true,  colliderR: 36, vaultable: true,  shadowRx: 118, shadowRy: 36 },
  lego_sylvan_fern_stealth_thicket: { imgKey: "legoSylvanFernStealthThicket", w: 190, h: 146, anchorY: 36, solid: false, colliderR: 0,  stealth: true, stealthR: 78, shadowRx: 72, shadowRy: 26 },
  // v8.2.0 Blueprint Fidelity Valley Amphitheater & Botanical Props
  lego_sylvan_perimeter_wall:       { imgKey: "legoSylvanPerimeterWall",      w: 840, h: 416, anchorY: 200, solid: true,  colliderR: 0,  vaultable: false, shadowRx: 0,  shadowRy: 0 },
  lego_sylvan_cliff_waterfall:      { imgKey: "legoSylvanCliffWaterfall",     w: 520, h: 536, anchorY: 260, solid: true,  colliderR: 0,  vaultable: false, shadowRx: 0,  shadowRy: 0, glowColor: "rgba(96, 225, 255, 0.18)", glowR: 170 },
  lego_void_perimeter_wall:         { imgKey: "legoVoidPerimeterWall",        w: 840, h: 392, anchorY: 190, solid: true,  colliderR: 0,  vaultable: false, shadowRx: 0,  shadowRy: 0, glowColor: "rgba(168, 85, 247, 0.14)", glowR: 160 },
  prop_void_thorn_tree:             { imgKey: "propVoidThornTree",            w: 256, h: 274, anchorY: 108, solid: true,  colliderR: 34, vaultable: false, shadowRx: 84, shadowRy: 28 },
  prop_weeping_willow_river:        { imgKey: "propWeepingWillowRiver",       w: 244, h: 236, anchorY: 96,  solid: true,  colliderR: 30, vaultable: false, shadowRx: 80, shadowRy: 26 },
  prop_mire_stone_lantern:          { imgKey: "propMireStoneLantern",         w: 74,  h: 116, anchorY: 48,  solid: true,  colliderR: 18, vaultable: false, glowColor: "rgba(94, 234, 212, 0.30)", glowR: 92, shadowRx: 26, shadowRy: 11 },
  lego_mire_terrace_wall_w:         { imgKey: "legoMireTerraceWallW",         w: 690, h: 365, anchorY: 120, solid: true,  colliderR: 0,  vaultable: false, shadowRx: 280, shadowRy: 58 },
  lego_mire_root_rampart_e:         { imgKey: "legoMireRootRampartE",         w: 690, h: 320, anchorY: 110, solid: true,  colliderR: 0,  vaultable: false, glowColor: "rgba(168, 85, 247, 0.16)", glowR: 180, shadowRx: 280, shadowRy: 56 },
  // v8.6.0 Royal Causeway · Imperial Elegance [Preview] Architectural Props
  lego_rc_void_parapet_h:           { imgKey: "legoRcVoidParapetH",           w: 310, h: 105, anchorY: 48,  solid: true,  colliderR: 32, vaultable: true,  glowColor: "rgba(168, 85, 247, 0.24)", glowR: 96,  shadowRx: 132, shadowRy: 18 },
  prop_rc_rune_shrine_ne:           { imgKey: "propRcRuneShrineNe",           w: 245, h: 204, anchorY: 76,  solid: false, colliderR: 0,  vaultable: false, glowColor: "rgba(56, 189, 248, 0.30)", glowR: 155, shadowRx: 88,  shadowRy: 32 },
  rc_nw_rainbow_waterfall:          { imgKey: "rcNwRainbowWaterfallCliff",    w: 580, h: 568, anchorY: 220, solid: false, colliderR: 0,  vaultable: false, shadowRx: 0, shadowRy: 0 },
  rc_sw_corner_waterfall:           { imgKey: "rcSwCornerWaterfallCliff",     w: 540, h: 532, anchorY: 200, solid: false, colliderR: 0,  vaultable: false, shadowRx: 0, shadowRy: 0 },
};

/* === DATA-DRIVEN MODULAR MAP BLUEPRINTS (Easy to author new maps via JSON!) === */
export const MAP_PROP_LAYOUTS: Record<string, PlacedProp[]> = {
  royal_causeway: [
    // Sanctuary Base Fountain Landmark (behind spawn plaza, solid collider!)
    { id: "rc_fountain", kind: "fountain", x: 350, y: 690, scale: 1.0 },
    // Lane Sanctuary Lantern Lamps
    { id: "rc_lamp_1", kind: "lamp", x: 1020, y: 720 },
    { id: "rc_lamp_2", kind: "lamp", x: 1020, y: 1015 },
    { id: "rc_lamp_3", kind: "lamp", x: 1580, y: 720 },
    { id: "rc_lamp_4", kind: "lamp", x: 1580, y: 1015 },
    { id: "rc_lamp_5", kind: "lamp", x: 2010, y: 700 },
    { id: "rc_lamp_6", kind: "lamp", x: 2010, y: 1030 },
    // Ornate Lotus Bridge Balustrades framing the river crossing
    { id: "rc_bridge_n", kind: "bridge", x: 2370, y: 706, scale: 1.05 },
    { id: "rc_bridge_s", kind: "bridge", x: 2370, y: 1002, scale: 1.05 },
    // Sunlit Ancient Sanctuary Trees (solid trunks creating tactical jungle lanes)
    { id: "rc_tree_1", kind: "tree", x: 760, y: 420, scale: 1.05 },
    { id: "rc_tree_2", kind: "tree", x: 1180, y: 460, scale: 0.96 },
    { id: "rc_tree_3", kind: "tree", x: 1460, y: 510, scale: 1.08, flipX: true },
    { id: "rc_tree_4", kind: "tree", x: 960, y: 1240, scale: 1.05 },
    { id: "rc_tree_5", kind: "tree", x: 1440, y: 1310, scale: 1.12, flipX: true },
    { id: "rc_tree_6", kind: "tree", x: 1860, y: 1210, scale: 0.98 },
    // Riverbank Mossy Boulders (vaultable via Hero Kai S2 Dash!)
    { id: "rc_rock_1", kind: "boulder", x: 1760, y: 635, scale: 0.92 },
    { id: "rc_rock_2", kind: "boulder", x: 1960, y: 1140, scale: 0.95, flipX: true },
    { id: "rc_rock_3", kind: "boulder", x: 2150, y: 465, scale: 1.0 },
    { id: "rc_rock_4", kind: "boulder", x: 2680, y: 1250, scale: 1.02, flipX: true },
    // Interactive Stealth Bushes (auto-grant bush stealth!)
    { id: "rc_bush_1", kind: "bush", x: 1320, y: 685 },
    { id: "rc_bush_2", kind: "bush", x: 1320, y: 1055, flipX: true },
    { id: "rc_bush_3", kind: "bush", x: 1880, y: 660 },
    { id: "rc_bush_4", kind: "bush", x: 2770, y: 680, flipX: true },
    { id: "rc_bush_5", kind: "bush", x: 2770, y: 1045 },
    // Enemy Void Bastion Walls & Crystalline Spires (solid defensive structures!)
    { id: "rc_wall_1", kind: "wall", x: 2880, y: 540, scale: 1.0 },
    { id: "rc_wall_2", kind: "wall", x: 2880, y: 1165, scale: 1.0, flipX: true },
    { id: "rc_wall_3", kind: "wall", x: 3320, y: 510, scale: 1.08 },
    { id: "rc_wall_4", kind: "wall", x: 3320, y: 1200, scale: 1.08, flipX: true },
    { id: "rc_spire_1", kind: "void_spire", x: 3060, y: 390, scale: 1.0 },
    { id: "rc_spire_2", kind: "void_spire", x: 3120, y: 1340, scale: 1.05, flipX: true },
    // v7.2.1 Variety Pack: Sakura Trees, Jade Gazebo, Archway, Lotus Pond, Banners, Ruins, Void Braziers & Mana Crystals
    { id: "rc_sakura_1", kind: "sakura_tree", x: 640, y: 520, scale: 1.05 },
    { id: "rc_sakura_2", kind: "sakura_tree", x: 640, y: 1185, scale: 1.02, flipX: true },
    { id: "rc_arch_1", kind: "stone_arch", x: 920, y: 860, scale: 1.04 },
    { id: "rc_pond_1", kind: "lotus_pond", x: 1580, y: 420, scale: 1.0 },
    { id: "rc_pond_2", kind: "lotus_pond", x: 1700, y: 1410, scale: 0.96, flipX: true },
    { id: "rc_banner_1", kind: "banner", x: 1290, y: 725 },
    { id: "rc_banner_2", kind: "banner", x: 1290, y: 1010, flipX: true },
    { id: "rc_ruin_1", kind: "ruin_pillar", x: 1640, y: 1180, scale: 0.95 },
    { id: "rc_ruin_2", kind: "ruin_pillar", x: 2560, y: 540, scale: 0.92, flipX: true },
    { id: "rc_brazier_1", kind: "void_brazier", x: 2740, y: 725 },
    { id: "rc_brazier_2", kind: "void_brazier", x: 2740, y: 1005 },
    { id: "rc_brazier_3", kind: "void_brazier", x: 3180, y: 715 },
    { id: "rc_brazier_4", kind: "void_brazier", x: 3180, y: 1015 },
    { id: "rc_crystal_1", kind: "crystal_cluster", x: 2230, y: 340, scale: 1.0 },
    { id: "rc_crystal_2", kind: "crystal_cluster", x: 2490, y: 1360, scale: 1.05, flipX: true },
  ],
  sanctuary_valley: [
    // Sanctuary Base Fountain
    { id: "sv_fountain", kind: "fountain", x: 420, y: 1440, scale: 1.15 },
    // North & South Lane Lantern Lamps
    { id: "sv_lamp_n1", kind: "lamp", x: 1320, y: 610 },
    { id: "sv_lamp_n2", kind: "lamp", x: 2180, y: 610 },
    { id: "sv_lamp_s1", kind: "lamp", x: 1320, y: 2270 },
    { id: "sv_lamp_s2", kind: "lamp", x: 2180, y: 2270 },
    // North & South Bridges
    { id: "sv_bridge_nn", kind: "bridge", x: 2560, y: 620, scale: 1.05 },
    { id: "sv_bridge_ns", kind: "bridge", x: 2560, y: 900, scale: 1.05 },
    { id: "sv_bridge_sn", kind: "bridge", x: 2560, y: 1980, scale: 1.05 },
    { id: "sv_bridge_ss", kind: "bridge", x: 2560, y: 2260, scale: 1.05 },
    // Mid-Jungle Trees & Boulders (locks center corridor into tactical paths)
    { id: "sv_tree_1", kind: "tree", x: 1420, y: 1180, scale: 1.08 },
    { id: "sv_tree_2", kind: "tree", x: 1420, y: 1700, scale: 1.08, flipX: true },
    { id: "sv_tree_3", kind: "tree", x: 1960, y: 1220, scale: 1.0 },
    { id: "sv_tree_4", kind: "tree", x: 1960, y: 1660, scale: 1.0, flipX: true },
    { id: "sv_rock_1", kind: "boulder", x: 2240, y: 1220, scale: 1.0 },
    { id: "sv_rock_2", kind: "boulder", x: 2240, y: 1660, scale: 1.0, flipX: true },
    { id: "sv_rock_3", kind: "boulder", x: 2880, y: 1220, scale: 1.0 },
    { id: "sv_rock_4", kind: "boulder", x: 2880, y: 1660, scale: 1.0, flipX: true },
    // Jungle Stealth Bushes
    { id: "sv_bush_1", kind: "bush", x: 1740, y: 940 },
    { id: "sv_bush_2", kind: "bush", x: 1740, y: 1940, flipX: true },
    { id: "sv_bush_3", kind: "bush", x: 3320, y: 940 },
    { id: "sv_bush_4", kind: "bush", x: 3320, y: 1940, flipX: true },
    // Enemy Void Bastion Fortifications
    { id: "sv_wall_1", kind: "wall", x: 3960, y: 1060, scale: 1.08 },
    { id: "sv_wall_2", kind: "wall", x: 3960, y: 1820, scale: 1.08, flipX: true },
    { id: "sv_spire_1", kind: "void_spire", x: 3640, y: 1240, scale: 1.05 },
    { id: "sv_spire_2", kind: "void_spire", x: 3640, y: 1640, scale: 1.05, flipX: true },
    // v7.2.1 Variety Pack on Sanctuary Valley
    { id: "sv_sakura_1", kind: "sakura_tree", x: 740, y: 940, scale: 1.08 },
    { id: "sv_sakura_2", kind: "sakura_tree", x: 740, y: 1940, scale: 1.08, flipX: true },
    { id: "sv_arch_n", kind: "stone_arch", x: 1060, y: 760, scale: 1.02 },
    { id: "sv_arch_s", kind: "stone_arch", x: 1060, y: 2120, scale: 1.02 },
    { id: "sv_pond_1", kind: "lotus_pond", x: 1700, y: 1440, scale: 1.12 },
    { id: "sv_banner_1", kind: "banner", x: 1760, y: 615 },
    { id: "sv_banner_2", kind: "banner", x: 1760, y: 2265, flipX: true },
    { id: "sv_ruin_1", kind: "ruin_pillar", x: 2560, y: 1020, scale: 0.96 },
    { id: "sv_ruin_2", kind: "ruin_pillar", x: 2560, y: 1860, scale: 0.96, flipX: true },
    { id: "sv_brazier_1", kind: "void_brazier", x: 3420, y: 625 },
    { id: "sv_brazier_2", kind: "void_brazier", x: 3420, y: 2255 },
    { id: "sv_crystal_1", kind: "crystal_cluster", x: 2560, y: 420, scale: 1.05 },
    { id: "sv_crystal_2", kind: "crystal_cluster", x: 2560, y: 2460, scale: 1.05, flipX: true },
  ],
  sakura_lotus_shrine: [
    // Western Sanctuary Courtyard (Sakura groves, Jade Gazebos, Stone Archways, Fountain, Banners, Lamps)
    { id: "sl_gazebo_n", kind: "gazebo", x: 460, y: 260, scale: 0.96 },
    { id: "sl_gazebo_s", kind: "gazebo", x: 460, y: 1900, scale: 0.96 },
    { id: "sl_fountain_1", kind: "fountain", x: 540, y: 785, scale: 0.88 },
    { id: "sl_arch_mid", kind: "stone_arch", x: 860, y: 1080, scale: 0.95 },
    { id: "sl_arch_top", kind: "stone_arch", x: 880, y: 360, scale: 0.88 },
    { id: "sl_arch_bot", kind: "stone_arch", x: 880, y: 1800, scale: 0.88 },
    { id: "sl_sakura_1", kind: "sakura_tree", x: 260, y: 520, scale: 1.05 },
    { id: "sl_sakura_2", kind: "sakura_tree", x: 260, y: 1640, scale: 1.05 },
    { id: "sl_sakura_3", kind: "sakura_tree", x: 740, y: 680, scale: 0.96 },
    { id: "sl_sakura_4", kind: "sakura_tree", x: 740, y: 1480, scale: 0.96 },
    { id: "sl_sakura_5", kind: "sakura_tree", x: 1180, y: 220, scale: 0.98 },
    { id: "sl_sakura_6", kind: "sakura_tree", x: 1180, y: 1940, scale: 0.98 },
    { id: "sl_banner_1", kind: "banner", x: 790, y: 940, scale: 0.84 },
    { id: "sl_banner_2", kind: "banner", x: 790, y: 1220, scale: 0.84 },
    { id: "sl_lamp_1", kind: "lamp", x: 960, y: 960, scale: 0.85 },
    { id: "sl_lamp_2", kind: "lamp", x: 960, y: 1200, scale: 0.85 },
    { id: "sl_lamp_3", kind: "lamp", x: 1260, y: 280, scale: 0.82 },
    { id: "sl_lamp_4", kind: "lamp", x: 1260, y: 1880, scale: 0.82 },

    // Mid-West Jungle & Lotus Canals (Lotus Ponds, Trees, Boulders, Stealth Bushes, Mana Crystals)
    { id: "sl_lotus_1", kind: "lotus_pond", x: 1580, y: 580, scale: 0.95 },
    { id: "sl_lotus_2", kind: "lotus_pond", x: 1580, y: 1580, scale: 0.95 },
    { id: "sl_lotus_3", kind: "lotus_pond", x: 2260, y: 580, scale: 0.92 },
    { id: "sl_lotus_4", kind: "lotus_pond", x: 2260, y: 1580, scale: 0.92 },
    { id: "sl_tree_1", kind: "tree", x: 1160, y: 620, scale: 0.95 },
    { id: "sl_tree_2", kind: "tree", x: 1160, y: 1540, scale: 0.95 },
    { id: "sl_boulder_1", kind: "boulder", x: 1320, y: 880, scale: 0.88 },
    { id: "sl_boulder_2", kind: "boulder", x: 1320, y: 1280, scale: 0.88 },
    { id: "sl_crystal_1", kind: "crystal_cluster", x: 1020, y: 540, scale: 0.88 },
    { id: "sl_crystal_2", kind: "crystal_cluster", x: 1020, y: 1620, scale: 0.88 },
    { id: "sl_bush_1", kind: "bush", x: 1480, y: 690, scale: 0.94 },
    { id: "sl_bush_2", kind: "bush", x: 1480, y: 1470, scale: 0.94 },
    { id: "sl_bush_3", kind: "bush", x: 2320, y: 690, scale: 0.94 },
    { id: "sl_bush_4", kind: "bush", x: 2320, y: 1470, scale: 0.94 },

    // Central Bridges & Obsidian Shrine Clearing (Bridge rails + S2-Dash-Vaultable Ruin Pillars)
    { id: "sl_bridge_top", kind: "bridge", x: 1920, y: 245, scale: 0.90 },
    { id: "sl_bridge_bot", kind: "bridge", x: 1920, y: 1915, scale: 0.90 },
    { id: "sl_ruin_nw", kind: "ruin_pillar", x: 1710, y: 880, scale: 0.94 },
    { id: "sl_ruin_sw", kind: "ruin_pillar", x: 1710, y: 1280, scale: 0.94 },
    { id: "sl_ruin_ne", kind: "ruin_pillar", x: 2130, y: 880, scale: 0.94 },
    { id: "sl_ruin_se", kind: "ruin_pillar", x: 2130, y: 1280, scale: 0.94 },

    // Eastern Void Shrine Citadel (AI Advantage Fortifications: Void Braziers, Spires, Walls, Crystals)
    { id: "sl_brazier_1", kind: "void_brazier", x: 2560, y: 940, scale: 0.92 },
    { id: "sl_brazier_2", kind: "void_brazier", x: 2560, y: 1220, scale: 0.92 },
    { id: "sl_brazier_3", kind: "void_brazier", x: 2660, y: 280, scale: 0.88 },
    { id: "sl_brazier_4", kind: "void_brazier", x: 2660, y: 1880, scale: 0.88 },
    { id: "sl_spire_1", kind: "void_spire", x: 2940, y: 600, scale: 1.02 },
    { id: "sl_spire_2", kind: "void_spire", x: 2940, y: 1560, scale: 1.02 },
    { id: "sl_wall_1", kind: "wall", x: 2740, y: 820, scale: 0.92 },
    { id: "sl_wall_2", kind: "wall", x: 2740, y: 1340, scale: 0.92 },
    { id: "sl_crystal_3", kind: "crystal_cluster", x: 3180, y: 740, scale: 0.92 },
    { id: "sl_crystal_4", kind: "crystal_cluster", x: 3180, y: 1420, scale: 0.92 },
  ],
  get sakura_shrine_modular() { return getSakuraEleganceAssembly().props; },
  get royal_causeway_modular() { return getRoyalCausewayEleganceAssembly().props; },
  get sanctuary_valley_modular() { return getSanctuaryValleyEleganceAssembly().props; },
  get luminous_mire_modular() { return getLuminousMireEleganceAssembly().props; },
};

export function getActiveMapProps(mapId: string): PlacedProp[] {
  return MAP_PROP_LAYOUTS[mapId] || MAP_PROP_LAYOUTS.royal_causeway;
}

export function isPointInPropBush(x: number, y: number, mapId: string): boolean {
  const props = getActiveMapProps(mapId);
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    const def = PROP_CATALOG[p.kind];
    if (!def || !def.stealth || !def.stealthR) continue;
    const r = def.stealthR * (p.scale || 1);
    const dx = x - p.x, dy = y - p.y;
    if (dx * dx + dy * dy <= r * r) return true;
  }
  return false;
}

const _solidPropsCache = new Map<string, PlacedProp[]>();
function getSolidMapProps(mapId: string): PlacedProp[] {
  let cached = _solidPropsCache.get(mapId);
  if (cached) return cached;
  const all = getActiveMapProps(mapId);
  cached = all.filter((p) => {
    const def = PROP_CATALOG[p.kind];
    return Boolean(def && p.solid !== false && def.solid && def.colliderR > 0);
  });
  _solidPropsCache.set(mapId, cached);
  return cached;
}

export function resolvePropAndTowerColliders(
  unit: any,
  isDashing: boolean,
  mapId: string,
  towers?: { x: number; y: number; hp: number }[]
): void {
  const ur = unit.r || 22;
  const props = getSolidMapProps(mapId);

  // 1. Solid Placed Map Props (Fountain, Trees, Walls, Boulders, Spires, Lamps)
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    const def = PROP_CATALOG[p.kind];
    if (!def || p.solid === false || !def.solid || def.colliderR <= 0) continue;
    const pr = def.colliderR * (p.scale || 1);
    const minSep = pr + ur;
    const dx = unit.x - p.x;
    const dy = unit.y - p.y;
    const distSq = dx * dx + dy * dy;
    if (distSq < minSep * minSep) {
      if (isDashing && def.vaultable) {
        unit._vaultedThisDash = true;
        continue;
      }
      const d = Math.sqrt(distSq);
      const nx = d > 0.001 ? dx / d : 1;
      const ny = d > 0.001 ? dy / d : 0;
      unit.x = p.x + nx * (minSep + 0.5);
      unit.y = p.y + ny * (minSep + 0.5);
    }
  }

  // 2. Solid Standing Tower Pedestals (locks units from walking through tower bases!)
  if (towers && towers.length) {
    for (let i = 0; i < towers.length; i++) {
      const tw = towers[i];
      if (!tw || tw.hp <= 0) continue;
      const minSep = 36 + ur;
      const dx = unit.x - tw.x;
      const dy = unit.y - tw.y;
      const distSq = dx * dx + dy * dy;
      if (distSq < minSep * minSep) {
        const d = Math.sqrt(distSq);
        const nx = d > 0.001 ? dx / d : 0;
        const ny = d > 0.001 ? dy / d : 1;
        unit.x = tw.x + nx * (minSep + 0.5);
        unit.y = tw.y + ny * (minSep + 0.5);
      }
    }
  }
}

export function steerAroundProps(
  unit: { x: number; y: number; r?: number; _steerSide?: number; _steerObsKey?: string },
  goalX: number,
  goalY: number,
  mapId: string,
  towers?: { id?: string; x: number; y: number; hp: number; r?: number }[]
): { x: number; y: number } {
  const props = getSolidMapProps(mapId);
  const gdx = goalX - unit.x;
  const gdy = goalY - unit.y;
  const gLen = Math.hypot(gdx, gdy);
  if (gLen < 12) return { x: goalX, y: goalY };
  const ux = gdx / gLen;
  const uy = gdy / gLen;
  const ur = unit.r || 22;

  let bestObs: { key: string; x: number; y: number; pr: number; proj: number; vx: number; vy: number } | null = null;

  // Check standing towers first (prevents companions/rivals pinning behind Allied/Enemy Lotus Towers!)
  if (towers && towers.length) {
    for (let i = 0; i < towers.length; i++) {
      const tw = towers[i];
      if (!tw || tw.hp <= 0) continue;
      const pr = 36 + ur + 20;
      const vx = tw.x - unit.x;
      const vy = tw.y - unit.y;
      const proj = vx * ux + vy * uy;
      if (proj <= -18 || proj >= Math.min(gLen, 210)) continue;
      const perpX = vx - proj * ux;
      const perpY = vy - proj * uy;
      const perpD = Math.hypot(perpX, perpY);
      if (perpD < pr && (!bestObs || proj < bestObs.proj)) {
        bestObs = { key: "tw_" + (tw.id || i), x: tw.x, y: tw.y, pr, proj, vx, vy };
      }
    }
  }

  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    const def = PROP_CATALOG[p.kind];
    if (!def || p.solid === false || !def.solid || def.colliderR <= 0) continue;
    const pr = def.colliderR * (p.scale || 1) + ur + 18;
    const vx = p.x - unit.x;
    const vy = p.y - unit.y;
    const proj = vx * ux + vy * uy;
    if (proj <= 0 || proj >= Math.min(gLen, 175)) continue;
    const perpX = vx - proj * ux;
    const perpY = vy - proj * uy;
    const perpD = Math.hypot(perpX, perpY);
    if (perpD < pr && (!bestObs || proj < bestObs.proj)) {
      bestObs = { key: "pr_" + (p.id || i), x: p.x, y: p.y, pr, proj, vx, vy };
    }
  }

  if (bestObs) {
    // Lock detour side while near the same obstacle to eliminate dead-center left/right oscillation
    let side: number;
    if (unit._steerObsKey === bestObs.key && (unit._steerSide === 1 || unit._steerSide === -1)) {
      side = unit._steerSide;
    } else {
      const cross = bestObs.vx * uy - bestObs.vy * ux;
      side = Math.abs(cross) < 4 ? (unit._steerSide || 1) : (cross >= 0 ? 1 : -1);
      unit._steerObsKey = bestObs.key;
      unit._steerSide = side;
    }
    const tx = -uy * side;
    const ty = ux * side;
    return {
      x: bestObs.x + tx * (bestObs.pr + 28) + ux * 22,
      y: bestObs.y + ty * (bestObs.pr + 28) + uy * 22,
    };
  }
  unit._steerObsKey = undefined;
  return { x: goalX, y: goalY };
}

const _propGlowCache = new Map<string, HTMLCanvasElement>();
let _propSoftShadowCanvas: HTMLCanvasElement | null = null;

function getCachedPropGlow(color: string): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  let c = _propGlowCache.get(color);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = 128; c.height = 128;
  const gctx = c.getContext("2d");
  if (gctx) {
    const grad = gctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, color);
    grad.addColorStop(0.55, color.replace(/[\d.]+\)$/, (m) => `${(parseFloat(m) * 0.42).toFixed(3)})`));
    grad.addColorStop(1, "rgba(0,0,0,0)");
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 128, 128);
  }
  _propGlowCache.set(color, c);
  return c;
}

function getCachedPropSoftShadow(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (_propSoftShadowCanvas) return _propSoftShadowCanvas;
  const c = document.createElement("canvas");
  c.width = 128; c.height = 64;
  const sctx = c.getContext("2d");
  if (sctx) {
    sctx.save();
    sctx.translate(64, 32);
    sctx.scale(1, 0.5);
    const grad = sctx.createRadialGradient(0, 0, 8, 0, 0, 60);
    grad.addColorStop(0, "rgba(7, 16, 11, 0.34)");
    grad.addColorStop(0.62, "rgba(7, 16, 11, 0.16)");
    grad.addColorStop(1, "rgba(7, 16, 11, 0)");
    sctx.fillStyle = grad;
    sctx.beginPath();
    sctx.arc(0, 0, 60, 0, Math.PI * 2);
    sctx.fill();
    sctx.restore();
  }
  _propSoftShadowCanvas = c;
  return c;
}

export function pushMapPropsToDrawList(
  drawList: { y: number; fn: () => void }[],
  ctx: CanvasRenderingContext2D,
  mapId: string,
  IMGS: Record<string, HTMLImageElement>,
  time: number,
  inView: (x: number, y: number, pad?: number) => boolean,
  calmMode = false
): void {
  const props = getActiveMapProps(mapId);
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    const def = PROP_CATALOG[p.kind];
    if (!def) continue;
    const sc = p.scale || 1;
    const w = def.w * sc;
    const h = def.h * sc;
    if (!inView(p.x, p.y, Math.max(w, h) + 80)) continue;

    drawList.push({
      y: p.y,
      fn: () => {
        const img = IMGS[def.imgKey];
        // Soft ambient lantern / fountain / spire light pool (0-alloc cached stamp)
        const activeGlowColor = p.glowColor ?? def.glowColor;
        if (activeGlowColor && def.glowR) {
          const pulse = calmMode ? 0.95 : (0.92 + Math.sin(time * 2.6 + i) * 0.08);
          const gr = def.glowR * sc * pulse;
          const gStamp = getCachedPropGlow(activeGlowColor);
          if (gStamp) {
            ctx.drawImage(gStamp, p.x - gr, p.y - 12 - gr, gr * 2, gr * 2);
          }
        }
        // Soft feathered contact shadow (0-alloc cached stamp)
        if (def.shadowRx > 0 && def.shadowRy > 0) {
          const sStamp = getCachedPropSoftShadow();
          const srx = def.shadowRx * sc * 1.08;
          const sry = def.shadowRy * sc * 1.08;
          const syOff = p.kind === "lego_brazier_gold_pillar" ? 3 * sc : 6 * sc;
          if (sStamp) {
            ctx.drawImage(sStamp, p.x - srx, p.y + syOff - sry, srx * 2, sry * 2);
          } else {
            ctx.save();
            ctx.fillStyle = "rgba(7, 15, 11, 0.30)";
            ctx.beginPath();
            ctx.ellipse(p.x, p.y + syOff, def.shadowRx * sc, def.shadowRy * sc, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        if (img && img.complete && img.naturalWidth > 0) {
          ctx.save();
          ctx.translate(p.x, p.y - def.anchorY * sc);
          if (p.flipX) ctx.scale(-1, 1);
          // Subtle living sway for trees, spires, and low flowering shrubs
          if (p.kind === "bush" || p.kind === "short_shrub_bloom" || p.kind === "lego_reed_stealth_thicket" || p.kind === "tree" || p.kind === "sakura_tree" || p.kind === "sakura_tree_b" || p.kind === "pine_tree" || p.kind === "bamboo_grove" || p.kind === "lego_void_tree_canopy" || p.kind === "prop_void_thorn_tree" || p.kind === "prop_weeping_willow_river" || p.kind === "cypress_tall" || p.kind === "canopy_giant" || p.kind === "banner") {
            const isSmall = p.kind === "bush" || p.kind === "short_shrub_bloom" || p.kind === "lego_reed_stealth_thicket";
            const isTall = p.kind === "cypress_tall" || p.kind === "canopy_giant";
            const amp = isSmall ? 0.018 : isTall ? 0.010 : 0.012;
            const freq = isSmall ? 2.2 : isTall ? 1.3 : 1.5;
            const sway = calmMode ? 0 : Math.sin(time * freq + i * 1.3) * amp;
            ctx.rotate(sway);
          }
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
          ctx.restore();
        }
      },
    });
  }
}

export interface GroveMemberSpec {
  dx: number;
  dy: number;
  kind: PropKind;
  scale?: number;
  flipX?: boolean;
}

/** Compose an asymmetric multi-tier botanical grove (tall anchor + mid canopy + ground-hugging shrubs). */
export function pushBotanicalGrove(
  props: PlacedProp[],
  pid: (prefix: string) => string,
  cx: number,
  cy: number,
  members: GroveMemberSpec[]
): void {
  for (let i = 0; i < members.length; i++) {
    const m = members[i];
    props.push({
      id: pid("grove"),
      kind: m.kind,
      x: Math.round(cx + m.dx),
      y: Math.round(cy + m.dy),
      scale: m.scale ?? 1,
      flipX: Boolean(m.flipX),
    });
  }
}
