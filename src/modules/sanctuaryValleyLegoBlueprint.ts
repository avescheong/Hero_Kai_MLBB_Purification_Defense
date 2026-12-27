/**
 * Sanctuary Valley — Modular 9-Slice Lego Blueprint (v7.9.0, 5120x2880, 2-Lane)
 * - West Sanctuary Base now renders as ONE unified whole-piece citadel (`VALLEY_SYLVAN_CITADEL_WHOLE.webp`,
 *   drawn in overlayRenderer.ts at Z=1.5 with Sunburst Dais -> HEART (535, 1440) and built-in
 *   NE Botanical Atelier Conservatory -> SHOP_ZONE (816, 1221)).
 * - Overhauled foliage from rigid perimeter rows & mirror columns into asymmetric multi-tier groves
 *   (tall cypress spires, towering ancient canopy giants, medium pines/oaks/sakura/bamboo & low shrubs).
 */

import { pushBotanicalGrove, type PlacedProp } from "./mapProps";
import { buildLegoBridge, buildLegoWallRun, type LegoGroundStamp } from "./legoBuilder";
import type { MapLegoAssembly } from "./royalCausewayLegoBlueprint";

let _cached: MapLegoAssembly | null = null;

export function getSanctuaryValleyLegoAssembly(): MapLegoAssembly {
  if (_cached) return _cached;

  const groundStamps: LegoGroundStamp[] = [];
  const props: PlacedProp[] = [];
  let seq = 0;
  const pid = (prefix: string) => `sv_${prefix}_${++seq}`;

  // 1. SYLVAN VALLEY WOODLAND ROAD BORDERS (Zero blocking diagonal or white-marble balustrades!)
  // Warm stone sanctuary lanterns, mossy boulders, flowering shrubs & trimmed hedges strictly outside road curbs (ly ± 138)
  for (const ly of [760, 2120]) {
    const isTop = ly < 1440;
    const outerY = isTop ? ly - 138 : ly + 138;
    const innerY = isTop ? ly + 138 : ly - 138;
    props.push(
      { id: pid("vlamp_1"), kind: "lamp", x: 1320, y: outerY, scale: 0.88 },
      { id: pid("vlamp_2"), kind: "lamp", x: 1715, y: outerY, scale: 0.88 },
      { id: pid("vshrub_1"), kind: "short_shrub_bloom", x: 1445, y: outerY, scale: 0.86 },
      { id: pid("vrock_1"), kind: "boulder_b", x: 1585, y: outerY + (isTop ? -12 : 12), scale: 0.62, flipX: !isTop },
      { id: pid("vshrub_2"), kind: "short_shrub_bloom", x: 1855, y: innerY, scale: 0.82, flipX: isTop },
      { id: pid("vlamp_in"), kind: "lamp", x: 1620, y: innerY, scale: 0.84 }
    );
    for (const hx of [1960, 2135]) {
      props.push({ id: pid("hedge_out"), kind: "lego_hedge_trim_h", x: hx, y: outerY + (isTop ? 6 : -6), scale: 0.72 });
      props.push({ id: pid("hedge_in"), kind: "lego_hedge_trim_h", x: hx, y: innerY + (isTop ? -6 : 6), scale: 0.72 });
    }
    for (const px of [2235, 2885]) {
      props.push({ id: pid("brazier_n"), kind: "lego_brazier_gold_pillar", x: px, y: ly - 126, scale: 0.82 });
      props.push({ id: pid("brazier_s"), kind: "lego_brazier_gold_pillar", x: px, y: ly + 126, scale: 0.82 });
    }
  }
  // Subtle mossy stone plinth pads grounding the 4 Allied Valley Towers
  for (const [tx, ty] of [[1520, 760], [2120, 760], [1520, 2120], [2120, 2120]]) {
    groundStamps.push({ imgKey: "legoJunglePadStone", x: tx, y: ty, w: 168, h: 168, alpha: 0.58 });
  }

  // 2. VERTICAL TURQUOISE RIVER RAPIDS & GLOWING CENTRAL ISLAND POOL (2560, 1440)
  groundStamps.push({ imgKey: "legoRapidsWaterfall", x: 2560, y: 340, w: 500, h: 310 });
  groundStamps.push({ imgKey: "legoRapidsWaterfall", x: 2560, y: 2540, w: 500, h: 310 });
  groundStamps.push({ imgKey: "legoIslandPoolCenter", x: 2560, y: 1440, w: 620, h: 620 });

  for (const by of [240, 1080, 1800, 2640]) {
    groundStamps.push({ imgKey: "legoBankSanctuary", x: 2305, y: by, w: 170, h: 240, rotation: Math.PI / 2 });
    groundStamps.push({ imgKey: "legoBankVoid", x: 2815, y: by, w: 170, h: 240, rotation: -Math.PI / 2 });
  }

  // 3. TWIN ARCHED LOTUS BRIDGES (y=760 & y=2120)
  for (const ly of [760, 2120]) {
    const br = buildLegoBridge({
      x: 2240,
      y: ly,
      lengthCols: 6,
      widthRows: 2,
      tileW: 106,
      tileH: 120,
      includeEndCaps: true,
    });
    groundStamps.push(...br.groundStamps);
    props.push(...br.props);
    groundStamps.push({ imgKey: "legoMedallionGoldLotus", x: 2560, y: ly, w: 220, h: 220, alpha: 0.92 });
  }

  // 4. JUNGLE CAMP STONE PADS & NATURAL GENTLE WOODLAND TRAILS
  const dirtPaths: Array<[number, number, number]> = [
    [1380, 1440, 0.04],
    [1940, 1440, -0.05],
    [3180, 1440, 0.04],
    [3680, 1440, -0.04],
    [1940, 1140, 0.14],
    [1940, 1740, -0.14],
    [3120, 1140, -0.14],
    [3120, 1740, 0.14],
  ];
  for (const [dx, dy, rot] of dirtPaths) {
    groundStamps.push({ imgKey: "legoDirtTrailPatch", x: dx, y: dy, w: 320, h: 120, rotation: rot, alpha: 0.88 });
  }
  const campPads: Array<[number, number]> = [
    [1680, 1140],
    [1680, 1740],
    [3360, 1140],
    [3360, 1740],
    [2060, 320],
    [2060, 2560],
  ];
  for (const [cx, cy] of campPads) {
    groundStamps.push({ imgKey: "legoJunglePadStone", x: cx, y: cy, w: 235, h: 235, alpha: 0.94 });
  }

  // 5. EAST OBSIDIAN VOID BASTION & DIAGONAL ARMS (x: 4050..5040)
  groundStamps.push({ imgKey: "legoVoidRiftFloor", x: 4580, y: 1440, w: 620, h: 620 });
  props.push({ id: pid("void_gate"), kind: "lego_void_gatehouse_e", x: 4960, y: 1440, scale: 1.22 });
  props.push(
    { id: pid("vramp_n1"), kind: "lego_void_rampart_diag", x: 4060, y: 980, scale: 0.95, flipX: true },
    { id: pid("vramp_n2"), kind: "lego_void_rampart_diag", x: 4220, y: 1180, scale: 0.85, flipX: true },
    { id: pid("vramp_s1"), kind: "lego_void_rampart_diag", x: 4060, y: 1900, scale: 0.95 },
    { id: pid("vramp_s2"), kind: "lego_void_rampart_diag", x: 4220, y: 1700, scale: 0.85 }
  );
  props.push(
    ...buildLegoWallRun({ x1: 3600, y1: 630, x2: 4020, y2: 630, theme: "void", startCorner: true, endCorner: true }),
    ...buildLegoWallRun({ x1: 3600, y1: 2250, x2: 4020, y2: 2250, theme: "void", startCorner: true, endCorner: true })
  );
  for (const [x, y] of [[4260, 1240], [4260, 1640], [4740, 1140], [4740, 1740]]) {
    props.push({ id: pid("vturret"), kind: "lego_void_bastion_tower", x, y, scale: 0.82 });
  }

  // 6. ASYMMETRIC MULTI-TIER SANCTUARY GROVES (Zero grid rows or mirror columns!)
  // Royal Citadel Framing — NW & SW flanks (stately cypress spires + sakura + ground-hugging shrubs)
  pushBotanicalGrove(props, pid, 255, 815, [
    { dx: -92, dy: 28, kind: "cypress_tall", scale: 1.06 },
    { dx: 18, dy: -54, kind: "canopy_giant", scale: 1.10 },
    { dx: 138, dy: -18, kind: "sakura_tree", scale: 0.92, flipX: true },
    { dx: 245, dy: -62, kind: "cypress_tall", scale: 0.88, flipX: true },
    { dx: 55, dy: 42, kind: "short_shrub_bloom", scale: 0.96 },
    { dx: -118, dy: 98, kind: "short_shrub_bloom", scale: 0.88, flipX: true },
  ]);
  pushBotanicalGrove(props, pid, 695, 765, [
    { dx: -40, dy: -165, kind: "sakura_tree_b", scale: 0.96 },
    { dx: 95, dy: -215, kind: "canopy_giant", scale: 1.02, flipX: true },
    { dx: -10, dy: -98, kind: "short_shrub_bloom", scale: 0.92 },
    { dx: 108, dy: -145, kind: "short_shrub_bloom", scale: 0.82, flipX: true },
  ]);
  pushBotanicalGrove(props, pid, 275, 1925, [
    { dx: -96, dy: -36, kind: "cypress_tall", scale: 0.98 },
    { dx: 28, dy: 34, kind: "canopy_giant", scale: 1.08, flipX: true },
    { dx: 162, dy: 28, kind: "sakura_tree_b", scale: 0.90 },
    { dx: 64, dy: -48, kind: "short_shrub_bloom", scale: 0.94, flipX: true },
    { dx: -25, dy: 96, kind: "short_shrub_bloom", scale: 0.86 },
  ]);
  pushBotanicalGrove(props, pid, 735, 2245, [
    { dx: -28, dy: 38, kind: "cypress_tall", scale: 1.02, flipX: true },
    { dx: 78, dy: -12, kind: "sakura_tree", scale: 0.88 },
    { dx: 12, dy: 82, kind: "short_shrub_bloom", scale: 0.90 },
  ]);

  // Undulating Northern Border Groves (organic spacing & staggered Y, tall-to-short rhythm)
  pushBotanicalGrove(props, pid, 310, 260, [
    { dx: -85, dy: 12, kind: "canopy_giant", scale: 1.12 },
    { dx: 55, dy: -52, kind: "tree", scale: 0.86 },
    { dx: 145, dy: 35, kind: "cypress_tall", scale: 0.98 },
    { dx: -20, dy: 65, kind: "short_shrub_bloom", scale: 0.90 },
  ]);
  pushBotanicalGrove(props, pid, 990, 205, [
    { dx: -68, dy: 26, kind: "pine_tree", scale: 0.92, flipX: true },
    { dx: 48, dy: -22, kind: "canopy_giant", scale: 1.08 },
    { dx: 175, dy: 42, kind: "sakura_tree_b", scale: 0.84 },
    { dx: 12, dy: 58, kind: "short_shrub_bloom", scale: 0.84, flipX: true },
  ]);
  pushBotanicalGrove(props, pid, 1590, 245, [
    { dx: -92, dy: -32, kind: "cypress_tall", scale: 1.06 },
    { dx: 18, dy: 18, kind: "bamboo_grove", scale: 0.96 },
    { dx: 125, dy: -46, kind: "pine_tree", scale: 0.88, flipX: true },
    { dx: -35, dy: 64, kind: "short_shrub_bloom", scale: 0.88 },
  ]);
  pushBotanicalGrove(props, pid, 1650, 485, [
    { dx: -32, dy: -12, kind: "sakura_tree_b", scale: 0.92 },
    { dx: 58, dy: 12, kind: "short_shrub_bloom", scale: 0.82, flipX: true },
  ]);

  // Undulating Southern Border Groves (different rhythm from North — naturally asymmetric!)
  pushBotanicalGrove(props, pid, 330, 2635, [
    { dx: -75, dy: 24, kind: "pine_tree", scale: 0.96 },
    { dx: 42, dy: -38, kind: "canopy_giant", scale: 1.14, flipX: true },
    { dx: 165, dy: 18, kind: "tree", scale: 0.84 },
    { dx: -10, dy: 72, kind: "short_shrub_bloom", scale: 0.92, flipX: true },
  ]);
  pushBotanicalGrove(props, pid, 1060, 2665, [
    { dx: -92, dy: -22, kind: "cypress_tall", scale: 0.98, flipX: true },
    { dx: 24, dy: 26, kind: "sakura_tree_b", scale: 0.94 },
    { dx: 148, dy: -42, kind: "canopy_giant", scale: 1.06 },
    { dx: 82, dy: 44, kind: "short_shrub_bloom", scale: 0.86 },
  ]);
  pushBotanicalGrove(props, pid, 1675, 2595, [
    { dx: -68, dy: 34, kind: "tree", scale: 0.90 },
    { dx: 45, dy: -18, kind: "bamboo_grove", scale: 0.94, flipX: true },
    { dx: -14, dy: 68, kind: "short_shrub_bloom", scale: 0.88, flipX: true },
  ]);

  // Eastern Void Border Trees (irregular spacing & height variation)
  for (const [x, y, kind, sc, flipX] of [
    [3040, 195, "pine_tree", 0.98, false],
    [3295, 145, "cypress_tall", 1.04, true],
    [3620, 210, "lego_void_tree_canopy", 1.16, false],
    [3930, 150, "lego_void_tree_canopy", 0.92, true],
    [4290, 215, "lego_void_tree_canopy", 1.18, false],
    [4645, 165, "lego_void_tree_canopy", 1.02, true],
    [4885, 240, "lego_void_tree_canopy", 0.90, false],
    [3080, 2675, "pine_tree", 1.04, true],
    [3365, 2735, "cypress_tall", 0.98, false],
    [3720, 2665, "lego_void_tree_canopy", 1.12, true],
    [4070, 2720, "lego_void_tree_canopy", 0.95, false],
    [4420, 2655, "lego_void_tree_canopy", 1.20, true],
    [4770, 2710, "lego_void_tree_canopy", 1.00, false],
  ] as Array<[number, number, PlacedProp["kind"], number, boolean]>) {
    props.push({ id: pid("evtree"), kind, x, y, scale: sc, flipX });
  }

  // Asymmetric Mid-Jungle Woodland Clusters (NO rigid vertical columns — natural breathing clearings!)
  pushBotanicalGrove(props, pid, 1365, 1215, [
    { dx: -28, dy: -46, kind: "canopy_giant", scale: 0.98 },
    { dx: 64, dy: 28, kind: "cypress_tall", scale: 0.86, flipX: true },
    { dx: -72, dy: 34, kind: "short_shrub_bloom", scale: 0.86 },
    { dx: 18, dy: 64, kind: "short_shrub_bloom", scale: 0.78, flipX: true },
  ]);
  pushBotanicalGrove(props, pid, 1415, 1695, [
    { dx: -48, dy: 18, kind: "pine_tree", scale: 0.92, flipX: true },
    { dx: 52, dy: -32, kind: "tree", scale: 0.82 },
    { dx: 12, dy: 48, kind: "short_shrub_bloom", scale: 0.88 },
  ]);
  pushBotanicalGrove(props, pid, 1985, 1110, [
    { dx: -46, dy: -26, kind: "canopy_giant", scale: 1.02, flipX: true },
    { dx: 112, dy: 118, kind: "bamboo_grove", scale: 0.88 },
    { dx: 34, dy: 12, kind: "short_shrub_bloom", scale: 0.84 },
    { dx: -92, dy: 24, kind: "short_shrub_bloom", scale: 0.76, flipX: true },
  ]);
  pushBotanicalGrove(props, pid, 1965, 1790, [
    { dx: -38, dy: 22, kind: "tree", scale: 0.96 },
    { dx: 128, dy: -98, kind: "cypress_tall", scale: 0.88 },
    { dx: 24, dy: -16, kind: "short_shrub_bloom", scale: 0.86, flipX: true },
  ]);
  pushBotanicalGrove(props, pid, 3075, 1145, [
    { dx: -24, dy: -28, kind: "pine_tree", scale: 0.96 },
    { dx: 64, dy: 18, kind: "cypress_tall", scale: 0.84, flipX: true },
    { dx: -52, dy: 34, kind: "short_shrub_bloom", scale: 0.82 },
  ]);
  pushBotanicalGrove(props, pid, 3090, 1740, [
    { dx: -18, dy: 14, kind: "pine_tree", scale: 0.88, flipX: true },
    { dx: 58, dy: -26, kind: "tree", scale: 0.80 },
    { dx: -62, dy: -18, kind: "short_shrub_bloom", scale: 0.80, flipX: true },
  ]);
  // East Void mid-jungle clusters (staggered heights)
  props.push(
    { id: pid("vmid_1"), kind: "lego_void_tree_canopy", x: 3630, y: 1125, scale: 0.92 },
    { id: pid("vmid_2"), kind: "lego_void_tree_canopy", x: 3610, y: 1755, scale: 1.04, flipX: true },
    { id: pid("vmid_3"), kind: "lego_void_tree_canopy", x: 3685, y: 1455, scale: 1.12 }
  );

  // Mossy Jungle Boulders, Lotus Pond & Stealth Bushes framing camp pads
  for (const [bx, by, kind, sc] of [
    [1480, 1030, "boulder", 0.94],
    [1480, 1850, "boulder_b", 0.94],
    [2160, 1080, "boulder_b", 0.92],
    [2160, 1800, "boulder", 0.92],
    [2960, 1080, "boulder", 0.92],
    [2960, 1800, "boulder_b", 0.92],
  ] as Array<[number, number, "boulder" | "boulder_b", number]>) {
    props.push({ id: pid("rock"), kind, x: bx, y: by, scale: sc });
  }
  props.push(
    { id: pid("pond_w"), kind: "lotus_pond", x: 1680, y: 1440, scale: 1.06 },
    { id: pid("pond_shrub"), kind: "short_shrub_bloom", x: 1585, y: 1475, scale: 0.86 },
    { id: pid("bush_nw"), kind: "bush", x: 1840, y: 970, scale: 1.04 },
    { id: pid("bush_sw"), kind: "bush", x: 1840, y: 1910, scale: 1.04, flipX: true },
    { id: pid("bush_ne"), kind: "bush", x: 3240, y: 970, scale: 1.04, flipX: true },
    { id: pid("bush_se"), kind: "bush", x: 3240, y: 1910, scale: 1.04 }
  );

  for (const [x, y] of [[3860, 420], [4340, 520], [3860, 2460], [4340, 2360], [4620, 960], [4620, 1920]]) {
    props.push({ id: pid("vcrystal"), kind: "crystal_cluster", x, y, scale: 0.96 });
  }

  _cached = { groundStamps, props };
  return _cached;
}
