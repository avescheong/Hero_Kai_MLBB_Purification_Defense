/**
 * Royal Causeway — Modular 9-Slice Lego Blueprint (v7.6.0, 3840x1646, 1-Lane)
 * Assembles the Royal Causeway arena from shared Lego pieces matching the original
 * 21:9 hand-painted backdrop: west waterfall fountain plaza, sunlit Atelier terrace,
 * manicured hedge-lined causeway, diagonal turquoise river with rapids & NE rune shrine,
 * central arched lotus bridge, southern woodland flank, and spiked eastern Void bastion.
 */

import type { PlacedProp } from "./mapProps";
import { buildLegoBridge, buildLegoWallRun, type LegoGroundStamp } from "./legoBuilder";

export interface MapLegoAssembly {
  groundStamps: LegoGroundStamp[];
  props: PlacedProp[];
}

let _cached: MapLegoAssembly | null = null;

export function getRoyalCausewayLegoAssembly(): MapLegoAssembly {
  if (_cached) return _cached;

  const groundStamps: LegoGroundStamp[] = [];
  const props: PlacedProp[] = [];
  let seq = 0;
  const pid = (prefix: string) => `rc_${prefix}_${++seq}`;

  // 1. WEST SANCTUARY FOUNTAIN PLAZA & GRAND ATELIER COURTYARD (v7.7.0 Cinema Polish)
  // Warm golden-cream flagstone courtyard terrace under the Botanical Atelier (SHOP_ZONE 910, 445)
  groundStamps.push({
    imgKey: "legoAtelierCourtyardFloor",
    x: 920,
    y: 485,
    w: 760,
    h: 440,
  });
  // Secondary connecting flagstone apron linking Atelier terrace cleanly into sunburst plaza
  groundStamps.push({
    imgKey: "legoAtelierCourtyardFloor",
    x: 690,
    y: 595,
    w: 420,
    h: 250,
    alpha: 0.94,
  });
  // Baked sunburst marble plaza floor with curved east steps
  groundStamps.push({
    imgKey: "legoPlazaMarbleCurved",
    x: 640,
    y: 840,
    w: 560,
    h: 720,
  });
  // Grand curved white-and-gold marble colonnade rising behind the north fountain rim
  props.push({
    id: pid("colonnade_nw"),
    kind: "lego_colonnade_arch_nw",
    x: 525,
    y: 515,
    scale: 0.98,
  });
  // Grand curved waterfall fountain wall shifted slightly west for clean Heart crystal breathing room
  props.push({
    id: pid("fountain_w"),
    kind: "lego_fountain_wall_w",
    x: 288,
    y: 840,
    scale: 1.02,
  });
  // Curved SW marble terrace balcony & arched sandstone retaining wall framing the south plaza edge
  props.push({
    id: pid("balcony_sw"),
    kind: "lego_terrace_balcony_sw",
    x: 520,
    y: 1215,
    scale: 0.96,
  });

  // Atelier terrace marble balustrades enclosing south & east courtyard edges
  for (const bx of [1040, 1270, 1460]) {
    props.push({ id: pid("bal_n"), kind: "lego_balustrade_h", x: bx, y: 695, scale: 0.72 });
  }
  props.push(
    { id: pid("bal_atelier_e1"), kind: "lego_balustrade_diag", x: 1285, y: 455, scale: 0.68 },
    { id: pid("bal_atelier_e2"), kind: "lego_balustrade_diag", x: 1320, y: 585, scale: 0.68 }
  );
  // Golden lotus fire-bowl pillars framing the Atelier courtyard, causeway road & bridge entrance
  const goldPillars: Array<[number, number]> = [
    [1260, 685],
    [1475, 695],
    [1475, 995],
    [2035, 698],
    [2035, 988],
  ];
  for (const [x, y] of goldPillars) {
    props.push({ id: pid("brazier"), kind: "lego_brazier_gold_pillar", x, y, scale: 0.85 });
  }

  // 2. MANICURED GARDEN HEDGES LINING THE CAUSEWAY ROAD (x: 920..2010)
  for (const hx of [1120, 1690, 1900]) {
    props.push({ id: pid("hedge_n"), kind: "lego_hedge_trim_h", x: hx, y: 706, scale: 0.76 });
  }
  for (const hx of [1060, 1680, 1890]) {
    props.push({ id: pid("hedge_s"), kind: "lego_hedge_trim_h", x: hx, y: 992, scale: 0.76 });
  }

  // 3. DIAGONAL RIVER RAPIDS & NE ANCIENT RUNE SHRINE
  // North rapids waterfall (matches terrain.ts rapidsN)
  groundStamps.push({
    imgKey: "legoRapidsWaterfall",
    x: 1860,
    y: 285,
    w: 440,
    h: 270,
    rotation: 0.34,
  });
  // South rapids waterfall (matches terrain.ts rapidsS)
  groundStamps.push({
    imgKey: "legoRapidsWaterfall",
    x: 2595,
    y: 1380,
    w: 460,
    h: 280,
    rotation: 0.30,
  });
  // Riverbank cliffs & mossy ridges lining the full NW & SW diagonal turquoise shoreline (zero harsh polygon edge)
  groundStamps.push({ imgKey: "legoBankSanctuary", x: 1245, y: 125, w: 310, h: 175, rotation: 0.50 });
  groundStamps.push({ imgKey: "legoRidgeMossy",    x: 1410, y: 245, w: 290, h: 165, rotation: 0.48 });
  groundStamps.push({ imgKey: "legoBankSanctuary", x: 1585, y: 395, w: 320, h: 180, rotation: 0.48 });
  groundStamps.push({ imgKey: "legoRidgeMossy",    x: 1745, y: 545, w: 290, h: 165, rotation: 0.45 });
  groundStamps.push({ imgKey: "legoBankSanctuary", x: 2210, y: 1240, w: 300, h: 170, rotation: 0.35 });
  groundStamps.push({ imgKey: "legoBankVoid", x: 2490, y: 540, w: 300, h: 170, rotation: 0.45, flipX: true });
  groundStamps.push({ imgKey: "legoBankVoid", x: 2820, y: 1260, w: 300, h: 170, rotation: 0.32, flipX: true });

  // NE Ancient Rune Shrine (matches terrain.ts riverShrine at 2445, 420)
  groundStamps.push({
    imgKey: "legoShrineRuneRing",
    x: 2445,
    y: 420,
    w: 390,
    h: 390,
  });

  // 4. CENTRAL ARCHED LOTUS BRIDGE (matches terrain.ts bridgeDecks x: 2040..2700, y: 840)
  const mainBridge = buildLegoBridge({
    x: 2040,
    y: 844,
    lengthCols: 6,
    widthRows: 2,
    tileW: 110,
    tileH: 122,
    includeEndCaps: true,
  });
  groundStamps.push(...mainBridge.groundStamps);
  props.push(...mainBridge.props);
  // Central golden lotus medallion baked onto bridge center
  groundStamps.push({
    imgKey: "legoMedallionGoldLotus",
    x: 2370,
    y: 844,
    w: 220,
    h: 220,
    alpha: 0.92,
  });

  // 5. SOUTHERN WOODLAND FLANK & DIRT FOOTPATHS (matches terrain.ts woodlandZone)
  groundStamps.push({ imgKey: "legoDirtTrailPatch", x: 1280, y: 1185, w: 420, h: 155, rotation: 0.28 });
  groundStamps.push({ imgKey: "legoDirtTrailPatch", x: 1620, y: 1320, w: 420, h: 155, rotation: 0.14 });
  groundStamps.push({ imgKey: "legoDirtTrailPatch", x: 1920, y: 1375, w: 380, h: 145, rotation: -0.10 });
  groundStamps.push({ imgKey: "legoJunglePadStone", x: 1920, y: 1355, w: 230, h: 230, alpha: 0.92 });

  // 6. EAST OBSIDIAN VOID BASTION (matches terrain.ts voidBastion x: 2710..3780, y: 430..1230)
  // Cracked obsidian rift floor under the Enemy Rift (3500, 840)
  groundStamps.push({
    imgKey: "legoVoidRiftFloor",
    x: 3440,
    y: 840,
    w: 520,
    h: 520,
  });
  // East obsidian gatehouse landmark behind the Rift
  props.push({
    id: pid("void_gate"),
    kind: "lego_void_gatehouse_e",
    x: 3695,
    y: 840,
    scale: 1.05,
  });
  // North & South Void bastion rampart walls
  props.push(
    ...buildLegoWallRun({ x1: 2780, y1: 445, x2: 3560, y2: 445, theme: "void", startCorner: true, endCorner: true }),
    ...buildLegoWallRun({ x1: 2780, y1: 1245, x2: 3560, y2: 1245, theme: "void", startCorner: true, endCorner: true })
  );
  // Diagonal rampart wings connecting bridge east-end to bastion corners
  props.push({ id: pid("vramp_n"), kind: "lego_void_rampart_diag", x: 2765, y: 585, scale: 0.72 });
  props.push({ id: pid("vramp_s"), kind: "lego_void_rampart_diag", x: 2765, y: 1110, scale: 0.72, flipX: true });
  // Octagonal obsidian corner turrets with purple crystal braziers at bridge east-end & bastion corners
  const voidTurrets: Array<[number, number]> = [
    [2710, 695],
    [2710, 995],
    [3310, 560],
    [3310, 1120],
  ];
  for (const [x, y] of voidTurrets) {
    props.push({ id: pid("vturret"), kind: "lego_void_bastion_tower", x, y, scale: 0.78 });
  }

  // 7. LUSH LAYERED SANCTUARY CANOPY, SHORELINE BUSHES, BOULDERS & VOID CRYSTALS
  const trees: Array<[number, number, "tree" | "pine_tree" | "sakura_tree_b" | "lego_void_tree_canopy", number]> = [
    [160, 190, "tree", 1.22],
    [330, 155, "pine_tree", 1.12],
    [515, 145, "tree", 1.18],
    [710, 145, "sakura_tree_b", 1.08],
    [915, 140, "tree", 1.14],
    [1110, 150, "pine_tree", 1.06],
    [1285, 225, "tree", 1.04],
    [1445, 435, "pine_tree", 0.96],
    [225, 395, "sakura_tree_b", 0.98],
    [190, 1470, "tree", 1.15],
    [540, 1520, "pine_tree", 1.10],
    [920, 1520, "tree", 1.08],
    [1360, 1540, "pine_tree", 1.02],
    [2120, 1540, "pine_tree", 1.05],
    [2820, 165, "lego_void_tree_canopy", 1.05],
    [3200, 155, "lego_void_tree_canopy", 1.12],
    [3560, 185, "lego_void_tree_canopy", 1.08],
    [3060, 1510, "lego_void_tree_canopy", 1.06],
    [3480, 1520, "lego_void_tree_canopy", 1.12],
  ];
  for (const [x, y, kind, scale] of trees) {
    props.push({ id: pid("foliage"), kind, x, y, scale });
  }

  const bushes: Array<[number, number]> = [
    [1345, 295],
    [1485, 375],
    [1595, 515],
    [1620, 635],
    [1620, 1045],
    [1980, 635],
    [1980, 1045],
    [665, 275],
    [1160, 285],
  ];
  for (const [x, y] of bushes) {
    props.push({ id: pid("bush"), kind: "bush", x, y, scale: 1.05 });
  }

  const crystals: Array<[number, number, number]> = [
    [2920, 505, 0.92],
    [3280, 495, 0.88],
    [2960, 1185, 0.92],
    [3360, 1175, 0.95],
  ];
  for (const [x, y, scale] of crystals) {
    props.push({ id: pid("crystal"), kind: "crystal_cluster", x, y, scale });
  }

  props.push(
    { id: pid("boulder_1"), kind: "boulder_b", x: 1460, y: 1460, scale: 1.05 },
    { id: pid("boulder_2"), kind: "boulder", x: 1960, y: 155, scale: 0.95 }
  );

  _cached = { groundStamps, props };
  return _cached;
}
