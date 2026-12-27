/**
 * Royal Causeway — Modular 9-Slice Lego Blueprint (v7.9.0, 3840x1646, 1-Lane)
 * - West Sanctuary Base now renders as ONE unified whole-piece citadel (`SANCTUARY_CITADEL_WHOLE.webp`,
 *   drawn in overlayRenderer.ts at Z=1.5 with exact Sunburst Dais -> HEART (503, 840) and built-in
 *   NE Botanical Atelier Conservatory -> SHOP_ZONE (733, 647)).
 * - Foliage redesigned into asymmetric multi-tier botanical groves (tall cypress spires, towering
 *   ancient canopy trees, medium pines/oaks/sakura/bamboo, and low flowering shrubs tucked at roots).
 */

import { pushBotanicalGrove, type PlacedProp } from "./mapProps";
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

  // 1. CAUSEWAY ROAD ENTRANCE BALUSTRADES, TRIMMED HEDGES & GOLDEN LOTUS BRAZIERS
  // Snapped flush onto the actual stone road curbs (north curb y=732, south curb y=956) + tower plinths!
  groundStamps.push(
    { imgKey: "legoMedallionGoldLotus", x: 1220, y: 840, w: 176, h: 176, alpha: 0.62 },
    { imgKey: "legoMedallionGoldLotus", x: 1660, y: 840, w: 176, h: 176, alpha: 0.62 }
  );
  props.push(
    { id: pid("bal_n1"), kind: "lego_balustrade_h", x: 1185, y: 734, scale: 0.72 },
    { id: pid("bal_n2"), kind: "lego_balustrade_h", x: 1410, y: 734, scale: 0.72 },
    { id: pid("bal_s1"), kind: "lego_balustrade_h", x: 1410, y: 970, scale: 0.72 }
  );
  const goldPillars: Array<[number, number]> = [
    [1045, 738],
    [1545, 736],
    [1545, 972],
    [2025, 734],
    [2025, 972],
  ];
  for (const [x, y] of goldPillars) {
    props.push({ id: pid("brazier"), kind: "lego_brazier_gold_pillar", x, y, scale: 0.85 });
  }

  // 2. MANICURED GARDEN HEDGES LINING THE CAUSEWAY ROAD CURBS (flush with y=736 & y=968)
  for (const hx of [1710, 1890]) {
    props.push({ id: pid("hedge_n"), kind: "lego_hedge_trim_h", x: hx, y: 736, scale: 0.76 });
  }
  for (const hx of [1120, 1710, 1890]) {
    props.push({ id: pid("hedge_s"), kind: "lego_hedge_trim_h", x: hx, y: 968, scale: 0.76 });
  }

  // 3. DIAGONAL RIVER RAPIDS & NE ANCIENT RUNE SHRINE
  groundStamps.push({
    imgKey: "legoRapidsWaterfall",
    x: 1860,
    y: 285,
    w: 440,
    h: 270,
    rotation: 0.34,
  });
  groundStamps.push({
    imgKey: "legoRapidsWaterfall",
    x: 2595,
    y: 1380,
    w: 460,
    h: 280,
    rotation: 0.30,
  });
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
  groundStamps.push({
    imgKey: "legoMedallionGoldLotus",
    x: 2370,
    y: 844,
    w: 220,
    h: 220,
    alpha: 0.92,
  });

  // 5. SOUTHERN WOODLAND FLANK & DIRT FOOTPATHS
  groundStamps.push({ imgKey: "legoDirtTrailPatch", x: 1280, y: 1185, w: 420, h: 155, rotation: 0.28 });
  groundStamps.push({ imgKey: "legoDirtTrailPatch", x: 1620, y: 1320, w: 420, h: 155, rotation: 0.14 });
  groundStamps.push({ imgKey: "legoDirtTrailPatch", x: 1920, y: 1375, w: 380, h: 145, rotation: -0.10 });
  groundStamps.push({ imgKey: "legoJunglePadStone", x: 1920, y: 1355, w: 230, h: 230, alpha: 0.92 });

  // 6. EAST OBSIDIAN VOID BASTION
  groundStamps.push({
    imgKey: "legoVoidRiftFloor",
    x: 3440,
    y: 840,
    w: 520,
    h: 520,
  });
  props.push({
    id: pid("void_gate"),
    kind: "lego_void_gatehouse_e",
    x: 3695,
    y: 840,
    scale: 1.05,
  });
  props.push(
    ...buildLegoWallRun({ x1: 2780, y1: 445, x2: 3560, y2: 445, theme: "void", startCorner: true, endCorner: true }),
    ...buildLegoWallRun({ x1: 2780, y1: 1245, x2: 3560, y2: 1245, theme: "void", startCorner: true, endCorner: true })
  );
  props.push({ id: pid("vramp_n"), kind: "lego_void_rampart_diag", x: 2765, y: 585, scale: 0.72 });
  props.push({ id: pid("vramp_s"), kind: "lego_void_rampart_diag", x: 2765, y: 1110, scale: 0.72, flipX: true });
  for (const [x, y] of [[2710, 695], [2710, 995], [3310, 560], [3310, 1120]]) {
    props.push({ id: pid("vturret"), kind: "lego_void_bastion_tower", x, y, scale: 0.78 });
  }

  // 7. ASYMMETRIC MULTI-TIER BOTANICAL GROVES (Tall spires + ancient giants + medium canopies + low shrubs)
  // Royal Citadel NW Crown Grove (framing the waterfall arch without hiding the Atelier)
  pushBotanicalGrove(props, pid, 205, 315, [
    { dx: -68, dy: 28, kind: "cypress_tall", scale: 1.02 },
    { dx: 18, dy: -46, kind: "canopy_giant", scale: 1.06 },
    { dx: 118, dy: -6, kind: "sakura_tree_b", scale: 0.88, flipX: true },
    { dx: -115, dy: 96, kind: "short_shrub_bloom", scale: 0.92 },
    { dx: 64, dy: 34, kind: "short_shrub_bloom", scale: 0.82, flipX: true },
  ]);

  // Royal Citadel SW Terrace Garden Grove (softly framing the southern marble retaining wall)
  pushBotanicalGrove(props, pid, 215, 1265, [
    { dx: -45, dy: 38, kind: "canopy_giant", scale: 1.02, flipX: true },
    { dx: -125, dy: -16, kind: "cypress_tall", scale: 0.96 },
    { dx: 115, dy: 22, kind: "sakura_tree_b", scale: 0.84 },
    { dx: 52, dy: -32, kind: "short_shrub_bloom", scale: 0.95 },
    { dx: -20, dy: 96, kind: "short_shrub_bloom", scale: 0.86, flipX: true },
  ]);

  // Atelier Northeast Accent Grove (tall slender cypress pair + flowering undergrowth behind the pergola wing)
  pushBotanicalGrove(props, pid, 935, 315, [
    { dx: -42, dy: -55, kind: "sakura_tree", scale: 0.92, flipX: true },
    { dx: 72, dy: -22, kind: "cypress_tall", scale: 1.08 },
    { dx: 138, dy: 34, kind: "cypress_tall", scale: 0.88, flipX: true },
    { dx: -12, dy: 12, kind: "short_shrub_bloom", scale: 0.88 },
    { dx: 102, dy: 68, kind: "short_shrub_bloom", scale: 0.78, flipX: true },
  ]);

  // Northern Meadow Focal Grove (asymmetric odd cluster between Citadel and River)
  pushBotanicalGrove(props, pid, 620, 225, [
    { dx: -95, dy: 16, kind: "cypress_tall", scale: 0.98 },
    { dx: 22, dy: -34, kind: "tree", scale: 0.94 },
    { dx: -18, dy: 28, kind: "short_shrub_bloom", scale: 0.84, flipX: true },
    { dx: 112, dy: 14, kind: "short_shrub_bloom", scale: 0.76 },
  ]);

  // NW Riverbank Bamboo & Canopy Pocket (graceful transition down to the turquoise rapids)
  pushBotanicalGrove(props, pid, 1280, 325, [
    { dx: -75, dy: -125, kind: "canopy_giant", scale: 1.04 },
    { dx: 45, dy: -75, kind: "pine_tree", scale: 0.86, flipX: true },
    { dx: -12, dy: 18, kind: "bamboo_grove", scale: 0.92 },
    { dx: 96, dy: 42, kind: "short_shrub_bloom", scale: 0.88 },
    { dx: -68, dy: 58, kind: "short_shrub_bloom", scale: 0.80, flipX: true },
  ]);
  pushBotanicalGrove(props, pid, 1485, 485, [
    { dx: -25, dy: -22, kind: "cypress_tall", scale: 0.90, flipX: true },
    { dx: 44, dy: 16, kind: "short_shrub_bloom", scale: 0.85 },
  ]);

  // Southern Woodland Flank Groves (undulating heights skirting the dirt footpath)
  pushBotanicalGrove(props, pid, 685, 1455, [
    { dx: -85, dy: 34, kind: "tree", scale: 0.96, flipX: true },
    { dx: 28, dy: -22, kind: "canopy_giant", scale: 1.08 },
    { dx: 148, dy: 26, kind: "cypress_tall", scale: 0.94 },
    { dx: 18, dy: 58, kind: "short_shrub_bloom", scale: 0.92 },
    { dx: 112, dy: 52, kind: "short_shrub_bloom", scale: 0.82, flipX: true },
  ]);
  pushBotanicalGrove(props, pid, 1290, 1485, [
    { dx: -48, dy: 14, kind: "pine_tree", scale: 0.94 },
    { dx: 54, dy: -28, kind: "canopy_giant", scale: 1.02, flipX: true },
    { dx: -95, dy: -26, kind: "short_shrub_bloom", scale: 0.84 },
    { dx: 108, dy: 32, kind: "short_shrub_bloom", scale: 0.90, flipX: true },
  ]);
  pushBotanicalGrove(props, pid, 2145, 1510, [
    { dx: -42, dy: 12, kind: "cypress_tall", scale: 0.96 },
    { dx: 38, dy: -16, kind: "pine_tree", scale: 0.90, flipX: true },
    { dx: -8, dy: 42, kind: "short_shrub_bloom", scale: 0.86 },
  ]);

  // Eastern Void Bastion Perimeter Groves (staggered scale for silhouette depth)
  const voidTrees: Array<[number, number, number, boolean]> = [
    [2820, 165, 1.02, false],
    [3135, 145, 1.18, true],
    [3425, 205, 0.92, false],
    [3640, 155, 1.12, true],
    [3015, 1485, 0.94, false],
    [3285, 1535, 1.16, true],
    [3570, 1495, 1.04, false],
  ];
  for (const [x, y, scale, flipX] of voidTrees) {
    props.push({ id: pid("vtree"), kind: "lego_void_tree_canopy", x, y, scale, flipX });
  }

  // Stealth bushes & low botanical accents
  const bushes: Array<[number, number]> = [
    [1345, 295],
    [1595, 515],
    [1620, 635],
    [1620, 1045],
    [1980, 635],
    [1980, 1045],
    [1140, 325],
  ];
  for (const [x, y] of bushes) {
    props.push({ id: pid("bush"), kind: "bush", x, y, scale: 1.02 });
  }
  // Delicate flowering shrubs softening road edges near the Citadel stairs
  props.push(
    { id: pid("edge_shrub_1"), kind: "short_shrub_bloom", x: 1025, y: 1035, scale: 0.86 },
    { id: pid("edge_shrub_2"), kind: "short_shrub_bloom", x: 895, y: 1125, scale: 0.82, flipX: true }
  );

  for (const [x, y, scale] of [[2920, 505, 0.92], [3280, 495, 0.88], [2960, 1185, 0.92], [3360, 1175, 0.95]]) {
    props.push({ id: pid("crystal"), kind: "crystal_cluster", x, y, scale });
  }

  props.push(
    { id: pid("boulder_1"), kind: "boulder_b", x: 1460, y: 1460, scale: 1.05 },
    { id: pid("boulder_2"), kind: "boulder", x: 1960, y: 155, scale: 0.95 }
  );

  _cached = { groundStamps, props };
  return _cached;
}
