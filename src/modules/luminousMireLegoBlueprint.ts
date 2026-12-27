/**
 * Luminous Mire · Whispering Fen — Modular 9-Slice Lego Blueprint (v7.8.0, 4200x2100, 2-Lane)
 * A bioluminescent twilight fantasy marshland with glistening muddy bog slow zones,
 * elevated weathered timber boardwalks, glowing turquoise-gold mushroom groves,
 * and 14 tall stealth reed & whisper-fern ambush thickets for high-skill guerrilla play.
 */

import type { PlacedProp } from "./mapProps";
import { buildLegoWallRun, type LegoGroundStamp } from "./legoBuilder";
import type { MapLegoAssembly } from "./royalCausewayLegoBlueprint";

let _cached: MapLegoAssembly | null = null;

export function getLuminousMireLegoAssembly(): MapLegoAssembly {
  if (_cached) return _cached;

  const groundStamps: LegoGroundStamp[] = [];
  const props: PlacedProp[] = [];
  let seq = 0;
  const pid = (prefix: string) => `lm_${prefix}_${++seq}`;

  // 1. WEST SANCTUARY MARSH LANDING & ATELIER COURTYARD
  groundStamps.push({
    imgKey: "legoAtelierCourtyardFloor",
    x: 820,
    y: 740,
    w: 660,
    h: 380,
    alpha: 0.94,
  });
  groundStamps.push({
    imgKey: "legoPlazaMarbleCurved",
    x: 610,
    y: 1050,
    w: 580,
    h: 760,
    alpha: 0.96,
  });
  props.push({
    id: pid("colonnade_nw"),
    kind: "lego_colonnade_arch_nw",
    x: 475,
    y: 710,
    scale: 0.92,
  });
  props.push({
    id: pid("fountain_w"),
    kind: "lego_fountain_wall_w",
    x: 265,
    y: 1050,
    scale: 1.04,
  });
  props.push({
    id: pid("balcony_sw"),
    kind: "lego_terrace_balcony_sw",
    x: 480,
    y: 1415,
    scale: 0.92,
  });

  // 2. SIX GLISTENING MUDDY BOG POOLS (match terrain.ts mudZones -> -22% move speed!)
  const mudPools: Array<[number, number, number, number, number]> = [
    [1360, 1050, 440, 270, -0.08], // West-Central Sunken Bog
    [1680, 740, 390, 235, 0.12],   // North-West Mud Flats
    [1680, 1360, 390, 235, -0.10], // South-West Mud Flats
    [2520, 740, 390, 235, -0.11],  // North-East Murk Pool
    [2520, 1360, 390, 235, 0.09],  // South-East Murk Pool
    [2840, 1050, 430, 265, 0.06],  // East-Central Fen Mire
  ];
  for (const [mx, my, mw, mh, rot] of mudPools) {
    groundStamps.push({
      imgKey: "legoMudBogPool",
      x: mx,
      y: my,
      w: mw,
      h: mh,
      rotation: rot,
      alpha: 0.95,
    });
  }

  // 3. CENTRAL BIOLUMINESCENT LAGOON & WATERFALL RAPIDS (x: 1920..2280)
  groundStamps.push({ imgKey: "legoRapidsWaterfall", x: 2100, y: 210, w: 410, h: 255, alpha: 0.92 });
  groundStamps.push({ imgKey: "legoRapidsWaterfall", x: 2100, y: 1890, w: 410, h: 255, alpha: 0.92 });
  groundStamps.push({
    imgKey: "legoIslandPoolCenter",
    x: 2100,
    y: 1050,
    w: 500,
    h: 500,
    alpha: 0.94,
  });

  // 4. ELEVATED WEATHERED TIMBER BOARDWALKS (safe fast-crossings over river & mud!)
  // Top Lane Boardwalk (y=560) & Bot Lane Boardwalk (y=1540)
  for (const ly of [560, 1540]) {
    groundStamps.push({ imgKey: "legoTimberBoardwalk", x: 1960, y: ly, w: 340, h: 175 });
    groundStamps.push({ imgKey: "legoTimberBoardwalk", x: 2240, y: ly, w: 340, h: 175, flipX: true });
    // Lane approach timber planks spanning outer bog shoulders
    groundStamps.push({ imgKey: "legoTimberBoardwalk", x: 1460, y: ly, w: 300, h: 155, alpha: 0.96 });
    groundStamps.push({ imgKey: "legoTimberBoardwalk", x: 2740, y: ly, w: 300, h: 155, flipX: true, alpha: 0.96 });
    // Glowing marsh braziers marking boardwalk entries
    props.push(
      { id: pid("brazier_w"), kind: "lego_brazier_gold_pillar", x: 1770, y: ly - 92, scale: 0.78 },
      { id: pid("brazier_e"), kind: "lego_brazier_gold_pillar", x: 2430, y: ly + 92, scale: 0.78 }
    );
  }
  // Mid-Fen Secret Timber Crossing (connects West & East Bog Islands through Central Lagoon)
  groundStamps.push({ imgKey: "legoTimberBoardwalk", x: 1840, y: 1050, w: 290, h: 148 });
  groundStamps.push({ imgKey: "legoTimberBoardwalk", x: 2360, y: 1050, w: 290, h: 148, flipX: true });

  // 5. FOUR JUNGLE CAMP STONE PADS & GENTLE MOSS TRAILS
  const campPads: Array<[number, number]> = [
    [1380, 820],
    [1380, 1280],
    [2820, 820],
    [2820, 1280],
  ];
  for (const [cx, cy] of campPads) {
    groundStamps.push({ imgKey: "legoJunglePadStone", x: cx, y: cy, w: 215, h: 215, alpha: 0.90 });
  }

  // 6. FOURTEEN TALL STEALTH AMBUSH REED & WHISPER-FERN THICKETS (1:1 with data.ts BUSHES!)
  const stealthThickets: Array<[number, number, number, boolean]> = [
    // Top Lane ambush pockets (4)
    [1180, 445, 1.02, false],
    [1640, 445, 1.06, true],
    [2560, 445, 1.06, false],
    [3020, 445, 1.02, true],
    // Bot Lane ambush pockets (4)
    [1180, 1655, 1.02, true],
    [1640, 1655, 1.06, false],
    [2560, 1655, 1.06, true],
    [3020, 1655, 1.02, false],
    // Central Fen & Bog Flank ambush pockets (6)
    [1160, 1050, 1.08, false],
    [1580, 910, 1.05, true],
    [1580, 1190, 1.05, false],
    [2620, 910, 1.05, false],
    [2620, 1190, 1.05, true],
    [3040, 1050, 1.08, true],
  ];
  for (const [bx, by, sc, flip] of stealthThickets) {
    props.push({
      id: pid("reed_stealth"),
      kind: "lego_reed_stealth_thicket",
      x: bx,
      y: by,
      scale: sc,
      flipX: flip,
    });
  }

  // 7. GIANT BIOLUMINESCENT MUSHROOM GROVES (Luminous landmarks + tactical sightline blockers)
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
    props.push({
      id: pid("mush_grove"),
      kind: "lego_glow_mushroom_grove",
      x: gx,
      y: gy,
      scale: sc,
      flipX: flip,
    });
  }

  // 8. VAULTABLE MOSSY BOULDERS & ANCIENT FEN RUINS (S2 Dash-Vaultable!)
  const boulders: Array<[number, number, number, boolean]> = [
    [1460, 710, 0.92, false],
    [1460, 1390, 0.92, true],
    [2740, 710, 0.92, true],
    [2740, 1390, 0.92, false],
    [1940, 690, 0.88, false],
    [2260, 1410, 0.88, true],
  ];
  for (const [rx, ry, sc, flip] of boulders) {
    props.push({
      id: pid("boulder"),
      kind: flip ? "boulder_b" : "boulder",
      x: rx,
      y: ry,
      scale: sc,
      flipX: flip,
    });
  }

  // 9. EAST OBSIDIAN BOG BASTION (x: 3360..4140)
  groundStamps.push({
    imgKey: "legoVoidRiftFloor",
    x: 3740,
    y: 1050,
    w: 560,
    h: 560,
  });
  props.push({
    id: pid("void_gate"),
    kind: "lego_void_gatehouse_e",
    x: 4065,
    y: 1050,
    scale: 1.14,
  });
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

  // 10. LUSH TWILIGHT MARSH PERIMETER CANOPY (Zero bare edges!)
  for (let x = 200; x <= 1860; x += 260) {
    const kind = (x / 260) % 3 === 0 ? "lego_glow_mushroom_grove" : "pine_tree";
    props.push({ id: pid("top_canopy"), kind, x, y: 135, scale: 1.04 });
    props.push({ id: pid("bot_canopy"), kind, x, y: 1965, scale: 1.04, flipX: true });
  }
  for (let x = 2360; x <= 3980; x += 270) {
    const kind = x >= 3000 ? "lego_void_tree_canopy" : "pine_tree";
    props.push({ id: pid("top_vcanopy"), kind, x, y: 140, scale: 1.06 });
    props.push({ id: pid("bot_vcanopy"), kind, x, y: 1960, scale: 1.06, flipX: true });
  }
  for (const [cx, cy] of [[3240, 310], [3620, 380], [3240, 1790], [3620, 1720]]) {
    props.push({ id: pid("vcrystal"), kind: "crystal_cluster", x: cx, y: cy, scale: 0.92 });
  }

  _cached = { groundStamps, props };
  return _cached;
}
