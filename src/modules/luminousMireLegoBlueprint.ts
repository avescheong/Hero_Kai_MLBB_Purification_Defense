/**
 * Luminous Mire · Whispering Fen — Modular 9-Slice Lego Blueprint (v7.9.0, 4200x2100, 2-Lane)
 * - West Sanctuary Base now renders as ONE unified whole-piece citadel (`MIRE_STILT_CITADEL_WHOLE.webp`,
 *   drawn in overlayRenderer.ts at Z=1.5 with Sunburst Dais -> HEART (488, 1050) and built-in
 *   NE Botanical Atelier Conservatory -> SHOP_ZONE (704, 854)).
 * - Perimeter foliage refactored into staggered multi-tier marsh groves (tall cypress spires,
 *   ancient canopy giants, glowing mushroom groves, pines & low flowering shrubs).
 */

import { pushBotanicalGrove, type PlacedProp } from "./mapProps";
import { buildLegoWallRun, type LegoGroundStamp } from "./legoBuilder";
import type { MapLegoAssembly } from "./royalCausewayLegoBlueprint";

let _cached: MapLegoAssembly | null = null;

export function getLuminousMireLegoAssembly(): MapLegoAssembly {
  if (_cached) return _cached;

  const groundStamps: LegoGroundStamp[] = [];
  const props: PlacedProp[] = [];
  let seq = 0;
  const pid = (prefix: string) => `lm_${prefix}_${++seq}`;

  // 1. SIX GLISTENING MUDDY BOG POOLS (match terrain.ts mudZones -> -22% move speed!)
  const mudPools: Array<[number, number, number, number, number]> = [
    [1360, 1050, 440, 270, -0.08],
    [1680, 740, 390, 235, 0.12],
    [1680, 1360, 390, 235, -0.10],
    [2520, 740, 390, 235, -0.11],
    [2520, 1360, 390, 235, 0.09],
    [2840, 1050, 430, 265, 0.06],
  ];
  for (const [mx, my, mw, mh, rot] of mudPools) {
    groundStamps.push({ imgKey: "legoMudBogPool", x: mx, y: my, w: mw, h: mh, rotation: rot, alpha: 0.95 });
  }

  // 2. CENTRAL BIOLUMINESCENT LAGOON & WATERFALL RAPIDS (x: 1920..2280)
  groundStamps.push({ imgKey: "legoRapidsWaterfall", x: 2100, y: 210, w: 410, h: 255, alpha: 0.92 });
  groundStamps.push({ imgKey: "legoRapidsWaterfall", x: 2100, y: 1890, w: 410, h: 255, alpha: 0.92 });
  groundStamps.push({ imgKey: "legoIslandPoolCenter", x: 2100, y: 1050, w: 500, h: 500, alpha: 0.94 });

  // 3. ELEVATED WEATHERED TIMBER BOARDWALKS (safe fast-crossings over river & mud!)
  for (const ly of [560, 1540]) {
    groundStamps.push({ imgKey: "legoTimberBoardwalk", x: 1960, y: ly, w: 340, h: 175 });
    groundStamps.push({ imgKey: "legoTimberBoardwalk", x: 2240, y: ly, w: 340, h: 175, flipX: true });
    groundStamps.push({ imgKey: "legoTimberBoardwalk", x: 1460, y: ly, w: 300, h: 155, alpha: 0.96 });
    groundStamps.push({ imgKey: "legoTimberBoardwalk", x: 2740, y: ly, w: 300, h: 155, flipX: true, alpha: 0.96 });
    props.push(
      { id: pid("brazier_w"), kind: "lego_brazier_gold_pillar", x: 1770, y: ly - 92, scale: 0.78 },
      { id: pid("brazier_e"), kind: "lego_brazier_gold_pillar", x: 2430, y: ly + 92, scale: 0.78 }
    );
  }
  groundStamps.push({ imgKey: "legoTimberBoardwalk", x: 1840, y: 1050, w: 290, h: 148 });
  groundStamps.push({ imgKey: "legoTimberBoardwalk", x: 2360, y: 1050, w: 290, h: 148, flipX: true });

  // 4. FOUR JUNGLE CAMP STONE PADS + ALLIED TOWER PLINTH PADS
  for (const [cx, cy] of [[1380, 820], [1380, 1280], [2820, 820], [2820, 1280]]) {
    groundStamps.push({ imgKey: "legoJunglePadStone", x: cx, y: cy, w: 215, h: 215, alpha: 0.90 });
  }
  for (const [tx, ty] of [[1120, 560], [1620, 560], [1120, 1540], [1620, 1540]]) {
    groundStamps.push({ imgKey: "legoJunglePadStone", x: tx, y: ty, w: 156, h: 156, alpha: 0.45 });
  }

  // 5. FOURTEEN TALL STEALTH AMBUSH REED & WHISPER-FERN THICKETS (1:1 with data.ts BUSHES!)
  const stealthThickets: Array<[number, number, number, boolean]> = [
    [1180, 445, 1.02, false],
    [1640, 445, 1.06, true],
    [2560, 445, 1.06, false],
    [3020, 445, 1.02, true],
    [1180, 1655, 1.02, true],
    [1640, 1655, 1.06, false],
    [2560, 1655, 1.06, true],
    [3020, 1655, 1.02, false],
    [1160, 1050, 1.08, false],
    [1580, 910, 1.05, true],
    [1580, 1190, 1.05, false],
    [2620, 910, 1.05, false],
    [2620, 1190, 1.05, true],
    [3040, 1050, 1.08, true],
  ];
  for (const [bx, by, sc, flip] of stealthThickets) {
    props.push({ id: pid("reed_stealth"), kind: "lego_reed_stealth_thicket", x: bx, y: by, scale: sc, flipX: flip });
  }

  // 6. GIANT BIOLUMINESCENT MUSHROOM GROVES
  const mushroomGroves: Array<[number, number, number, boolean]> = [
    [960, 420, 1.02, false],
    [960, 1680, 1.02, true],
    [1220, 720, 0.94, false],
    [1220, 1380, 0.94, true],
    [1830, 820, 0.98, false],
    [1830, 1280, 0.98, true],
    [2370, 820, 0.98, true],
    [2370, 1280, 0.98, false],
    [2980, 720, 0.94, true],
    [2980, 1380, 0.94, false],
    [2100, 360, 1.05, false],
    [2100, 1740, 1.05, true],
  ];
  for (const [gx, gy, sc, flip] of mushroomGroves) {
    props.push({ id: pid("mush_grove"), kind: "lego_glow_mushroom_grove", x: gx, y: gy, scale: sc, flipX: flip });
  }

  // 7. VAULTABLE MOSSY BOULDERS
  for (const [rx, ry, sc, flip] of [
    [1460, 710, 0.92, false],
    [1460, 1390, 0.92, true],
    [2740, 710, 0.92, true],
    [2740, 1390, 0.92, false],
    [1940, 690, 0.88, false],
    [2260, 1410, 0.88, true],
  ] as Array<[number, number, number, boolean]>) {
    props.push({ id: pid("boulder"), kind: flip ? "boulder_b" : "boulder", x: rx, y: ry, scale: sc, flipX: flip });
  }

  // 8. EAST OBSIDIAN BOG BASTION (x: 3360..4140)
  groundStamps.push({ imgKey: "legoVoidRiftFloor", x: 3740, y: 1050, w: 560, h: 560 });
  props.push({ id: pid("void_gate"), kind: "lego_void_gatehouse_e", x: 4065, y: 1050, scale: 1.14 });
  props.push(
    { id: pid("vramp_n"), kind: "lego_void_rampart_diag", x: 3390, y: 740, scale: 0.88, flipX: true },
    { id: pid("vramp_s"), kind: "lego_void_rampart_diag", x: 3390, y: 1360, scale: 0.88 }
  );
  props.push(
    ...buildLegoWallRun({ x1: 3040, y1: 455, x2: 3340, y2: 455, theme: "void", startCorner: true, endCorner: true }),
    ...buildLegoWallRun({ x1: 3040, y1: 1645, x2: 3340, y2: 1645, theme: "void", startCorner: true, endCorner: true })
  );
  for (const [tx, ty] of [[3520, 860], [3520, 1240], [3880, 820], [3880, 1280]]) {
    props.push({ id: pid("vturret"), kind: "lego_void_bastion_tower", x: tx, y: ty, scale: 0.78 });
  }

  // 9. STAGGERED MULTI-TIER TWILIGHT MARSH GROVES (Zero rigid perimeter row!)
  // Citadel flanking groves
  pushBotanicalGrove(props, pid, 250, 470, [
    { dx: -95, dy: 28, kind: "cypress_tall", scale: 1.02 },
    { dx: 18, dy: -46, kind: "canopy_giant", scale: 1.04 },
    { dx: 132, dy: 12, kind: "lego_glow_mushroom_grove", scale: 0.88 },
    { dx: -35, dy: 52, kind: "short_shrub_bloom", scale: 0.88 },
  ]);
  pushBotanicalGrove(props, pid, 260, 1525, [
    { dx: -86, dy: -24, kind: "cypress_tall", scale: 0.96, flipX: true },
    { dx: 34, dy: 28, kind: "canopy_giant", scale: 1.06, flipX: true },
    { dx: 158, dy: -8, kind: "lego_glow_mushroom_grove", scale: 0.86, flipX: true },
    { dx: 72, dy: -52, kind: "short_shrub_bloom", scale: 0.86 },
  ]);

  // Undulating north & south marsh perimeter groves
  pushBotanicalGrove(props, pid, 760, 175, [
    { dx: -82, dy: 28, kind: "pine_tree", scale: 0.94 },
    { dx: 32, dy: -22, kind: "canopy_giant", scale: 1.08 },
    { dx: 145, dy: 34, kind: "cypress_tall", scale: 0.92 },
    { dx: -12, dy: 62, kind: "short_shrub_bloom", scale: 0.84, flipX: true },
  ]);
  pushBotanicalGrove(props, pid, 1380, 155, [
    { dx: -75, dy: 18, kind: "lego_glow_mushroom_grove", scale: 0.96 },
    { dx: 48, dy: -16, kind: "pine_tree", scale: 0.90, flipX: true },
    { dx: 162, dy: 32, kind: "cypress_tall", scale: 0.98 },
    { dx: 18, dy: 56, kind: "short_shrub_bloom", scale: 0.80 },
  ]);
  pushBotanicalGrove(props, pid, 820, 1935, [
    { dx: -78, dy: -24, kind: "cypress_tall", scale: 0.98, flipX: true },
    { dx: 36, dy: 18, kind: "canopy_giant", scale: 1.04, flipX: true },
    { dx: 148, dy: -28, kind: "lego_glow_mushroom_grove", scale: 0.94 },
    { dx: 82, dy: -62, kind: "short_shrub_bloom", scale: 0.84 },
  ]);
  pushBotanicalGrove(props, pid, 1480, 1960, [
    { dx: -68, dy: -14, kind: "pine_tree", scale: 0.98 },
    { dx: 54, dy: -46, kind: "bamboo_grove", scale: 0.92, flipX: true },
    { dx: 138, dy: 8, kind: "short_shrub_bloom", scale: 0.82 },
  ]);

  // Eastern marsh/Void perimeter trees (irregular spacing & height)
  for (const [x, y, kind, sc, flipX] of [
    [2435, 165, "pine_tree", 0.94, false],
    [2710, 128, "cypress_tall", 1.02, true],
    [3045, 175, "lego_void_tree_canopy", 1.14, false],
    [3405, 130, "lego_void_tree_canopy", 0.92, true],
    [3765, 178, "lego_void_tree_canopy", 1.18, false],
    [4015, 225, "lego_void_tree_canopy", 0.96, true],
    [2465, 1945, "pine_tree", 1.00, true],
    [2760, 1980, "cypress_tall", 0.96, false],
    [3115, 1935, "lego_void_tree_canopy", 1.10, true],
    [3485, 1985, "lego_void_tree_canopy", 0.94, false],
    [3840, 1940, "lego_void_tree_canopy", 1.16, true],
  ] as Array<[number, number, PlacedProp["kind"], number, boolean]>) {
    props.push({ id: pid("mvtree"), kind, x, y, scale: sc, flipX });
  }
  for (const [cx, cy] of [[3240, 310], [3620, 380], [3240, 1790], [3620, 1720]]) {
    props.push({ id: pid("vcrystal"), kind: "crystal_cluster", x: cx, y: cy, scale: 0.92 });
  }

  _cached = { groundStamps, props };
  return _cached;
}
