/**
 * Royal Causeway · Imperial Elegance V2 — Modular Architectural Blueprint (v8.13.0, 3840x2160, 1-Lane)
 * - West Imperial Citadel V2 (`RC_WEST_IMPERIAL_CITADEL_V2.webp`, drawn in overlayRenderer.ts at Z=1.5)
 *   aligned to HEART (410, 1085) & Botanical Atelier SHOP_ZONE (785, 790).
 * - East Obsidian Fortress V2 (`RC_EAST_OBSIDIAN_FORTRESS_V2.webp`, drawn in overlayRenderer.ts at Z=1.5b)
 *   aligned to RIFT (3455, 1075).
 * - Monumental Arched White-Marble Imperial Lotus Bridge (`LEGO_RC_IMPERIAL_BRIDGE_WHOLE.webp`) spanning
 *   the organic Catmull-Rom S-curve turquoise river centered at (1920, 1080).
 * - Split West ivory-limestone boulevard (balustrades, hedges, gold lotus braziers) -> East twilight
 *   slate-obsidian causeway (cracked obsidian parapets with violet braziers).
 * - 4 neutral camp ruin habitats, NW rainbow waterfall cliff, SW corner waterfall cliff, enclosing hillside
 *   cliffs, delicate river lily pads, NE ancient rune shrine, and asymmetric botanical groves.
 */

import { pushBotanicalGrove, type PlacedProp } from "./mapProps";
import type { LegoGroundStamp } from "./legoBuilder";
import type { MapLegoAssembly } from "./royalCausewayLegoBlueprint";

let _cached: MapLegoAssembly | null = null;

const RC_RIVER_NODES: Array<[number, number, number]> = [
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

interface RiverCenterPoint {
  x: number;
  y: number;
  hw: number;
  nx: number;
  ny: number;
}

function sampleRcRiverCenterline(): RiverCenterPoint[] {
  const dense: Array<{ x: number; y: number; hw: number }> = [];
  for (let i = 0; i < RC_RIVER_NODES.length - 1; i++) {
    const p0 = RC_RIVER_NODES[Math.max(0, i - 1)];
    const p1 = RC_RIVER_NODES[i];
    const p2 = RC_RIVER_NODES[i + 1];
    const p3 = RC_RIVER_NODES[Math.min(RC_RIVER_NODES.length - 1, i + 2)];
    for (let k = 0; k < 16; k++) {
      const t = k / 16;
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
  const out: RiverCenterPoint[] = [];
  for (let i = 0; i < dense.length; i++) {
    const prev = dense[Math.max(0, i - 1)];
    const next = dense[Math.min(dense.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    out.push({
      x: dense[i].x,
      y: dense[i].y,
      hw: dense[i].hw,
      nx: dy / len,
      ny: -dx / len,
    });
  }
  return out;
}

function findNearestRiverPoint(pts: RiverCenterPoint[], targetY: number): RiverCenterPoint {
  let best = pts[0];
  let bestDist = Infinity;
  for (const pt of pts) {
    const d = Math.abs(pt.y - targetY);
    if (d < bestDist) {
      bestDist = d;
      best = pt;
    }
  }
  return best;
}

export function getRoyalCausewayEleganceAssembly(): MapLegoAssembly {
  if (_cached) return _cached;

  const groundStamps: LegoGroundStamp[] = [];
  const props: PlacedProp[] = [];
  let seq = 0;
  const pid = (prefix: string) => `rce_${prefix}_${++seq}`;
  const riverPts = sampleRcRiverCenterline();

  // 1. Southern enclosing hillside cliffs (West Kyoto green + East void slate)
  groundStamps.push(
    { imgKey: "legoKyotoHillsideCliffW", x: 340, y: 2055, w: 840, h: 345, flipX: true, alpha: 0.96 },
    { imgKey: "legoKyotoHillsideCliffW", x: 1120, y: 2050, w: 920, h: 365, alpha: 0.96 },
    { imgKey: "legoKyotoHillsideCliffW", x: 1640, y: 2065, w: 540, h: 270, flipX: true, alpha: 0.95 },
    { imgKey: "legoVoidHillsideCliffE", x: 2490, y: 2055, w: 920, h: 325, flipX: true, alpha: 0.96 },
    { imgKey: "legoVoidHillsideCliffE", x: 3380, y: 2050, w: 940, h: 320, alpha: 0.96 }
  );

  // 2. Southern rapids waterfall
  groundStamps.push({
    imgKey: "legoRapidsWaterfall",
    x: 2005,
    y: 2065,
    w: 350,
    h: 205,
    rotation: 0.08,
    alpha: 0.94,
  });

  // 3. Delicate river lily pads along S-curve centerline
  for (const [ry, dx, sz] of [
    [390, -32, 86],
    [640, 34, 78],
    [1390, -36, 84],
    [1640, 28, 80],
    [1860, -24, 76],
  ] as Array<[number, number, number]>) {
    const pt = findNearestRiverPoint(riverPts, ry);
    groundStamps.push({
      imgKey: "lmLilyPadDelicate",
      x: Math.round(pt.x + dx),
      y: ry,
      w: sz,
      h: sz,
      rotation: (ry % 7) * 0.85,
      alpha: 0.9,
    });
  }

  // 4. Ceremonial tower medallions (Allied 1135/1495 gold lotus, Enemy 2365/2725 stone plinth)
  groundStamps.push(
    { imgKey: "legoMedallionGoldLotus", x: 1135, y: 1080, w: 170, h: 170, alpha: 0.68 },
    { imgKey: "legoMedallionGoldLotus", x: 1495, y: 1080, w: 170, h: 170, alpha: 0.68 },
    { imgKey: "legoJunglePadStone", x: 2365, y: 1080, w: 162, h: 162, alpha: 0.38 },
    { imgKey: "legoJunglePadStone", x: 2725, y: 1080, w: 162, h: 162, alpha: 0.38 }
  );

  // 5. Monumental arched white-marble Imperial Lotus Bridge
  groundStamps.push({
    imgKey: "legoRcImperialBridgeWhole",
    x: 1920,
    y: 1018,
    w: 815,
    h: 520,
    alpha: 1.0,
  });

  // 6. Neutral camp ruin habitats + relic boss pad
  groundStamps.push(
    { imgKey: "rcMossyStatueRuinHabitat", x: 1110, y: 420, w: 390, h: 320, alpha: 0.97 },
    { imgKey: "habitatSylvanBeetleHollow", x: 2320, y: 620, w: 300, h: 300, alpha: 0.95 },
    { imgKey: "rcStoneCircleRuinHabitat", x: 1260, y: 1680, w: 390, h: 304, alpha: 0.97 },
    { imgKey: "rcStoneCircleRuinHabitat", x: 2380, y: 1680, w: 390, h: 304, flipX: true, alpha: 0.97 },
    { imgKey: "legoJunglePadStone", x: 1560, y: 1540, w: 198, h: 198, alpha: 0.78 }
  );

  // 7. West grand boulevard balustrades, trimmed hedges & 6 golden lotus braziers (decorative, non-blocking)
  props.push(
    { id: pid("bal_n1"), kind: "lego_balustrade_h", x: 1120, y: 958, scale: 0.68, solid: false },
    { id: pid("bal_n2"), kind: "lego_balustrade_h", x: 1365, y: 958, scale: 0.68, solid: false },
    { id: pid("bal_s1"), kind: "lego_balustrade_h", x: 1120, y: 1212, scale: 0.68, solid: false },
    { id: pid("bal_s2"), kind: "lego_balustrade_h", x: 1365, y: 1212, scale: 0.68, solid: false },
    { id: pid("hedge_n"), kind: "lego_hedge_trim_h", x: 1525, y: 964, scale: 0.66, solid: false },
    { id: pid("hedge_s"), kind: "lego_hedge_trim_h", x: 1525, y: 1206, scale: 0.66, solid: false }
  );
  for (const [bx, by] of [
    [995, 962], [1245, 962], [1585, 962],
    [995, 1208], [1245, 1208], [1585, 1208],
  ] as Array<[number, number]>) {
    props.push({ id: pid("brazier"), kind: "lego_brazier_gold_pillar", x: bx, y: by, scale: 0.76, solid: false });
  }

  // 8. East twilight causeway obsidian parapets (decorative, non-blocking)
  props.push(
    { id: pid("vpar_n1"), kind: "lego_rc_void_parapet_h", x: 2375, y: 958, scale: 0.72, solid: false },
    { id: pid("vpar_n2"), kind: "lego_rc_void_parapet_h", x: 2640, y: 958, scale: 0.72, flipX: true, solid: false },
    { id: pid("vpar_s1"), kind: "lego_rc_void_parapet_h", x: 2375, y: 1212, scale: 0.72, solid: false },
    { id: pid("vpar_s2"), kind: "lego_rc_void_parapet_h", x: 2640, y: 1212, scale: 0.72, flipX: true, solid: false }
  );

  // 9. NE Ancient glowing cyan rune shrine
  props.push({ id: pid("rune_shrine_ne"), kind: "prop_rc_rune_shrine_ne", x: 2560, y: 400, scale: 1.02 });

  // 10. Four stealth ambush fern thickets (1:1 with data.ts BUSHES)
  for (const [bx, by, flip] of [
    [1320, 760, false],
    [1140, 1410, true],
    [2480, 810, true],
    [2510, 1380, false],
  ] as Array<[number, number, boolean]>) {
    props.push({ id: pid("stealth_fern"), kind: "lego_sylvan_fern_stealth_thicket", x: bx, y: by, scale: 0.94, flipX: flip });
  }

  // 11. NW rainbow waterfall cliff & SW corner waterfall cliff
  props.push(
    { id: pid("nw_rainbow_wf"), kind: "rc_nw_rainbow_waterfall", x: 645, y: 420, scale: 0.96 },
    { id: pid("sw_corner_wf"), kind: "rc_sw_corner_waterfall", x: 270, y: 1810, scale: 1.0 }
  );

  // 12. Six West multi-tier botanical groves
  pushBotanicalGrove(props, pid, 830, 250, [
    { dx: -75, dy: 28, kind: "cypress_tall", scale: 0.96 },
    { dx: 18, dy: -18, kind: "sakura_tree_b", scale: 0.9, flipX: true },
    { dx: 105, dy: 24, kind: "short_shrub_bloom", scale: 0.84 },
  ]);
  pushBotanicalGrove(props, pid, 1345, 565, [
    { dx: -40, dy: -20, kind: "short_shrub_bloom", scale: 0.82 },
    { dx: 25, dy: 30, kind: "sakura_tree_b", scale: 0.78, flipX: true },
  ]);
  pushBotanicalGrove(props, pid, 2065, 225, [
    { dx: -55, dy: 14, kind: "canopy_giant", scale: 0.94 },
    { dx: 55, dy: -12, kind: "canopy_giant", scale: 0.9, flipX: true },
    { dx: 10, dy: 46, kind: "short_shrub_bloom", scale: 0.8 },
  ]);
  pushBotanicalGrove(props, pid, 760, 1790, [
    { dx: -60, dy: 18, kind: "pine_tree", scale: 0.94 },
    { dx: 45, dy: -22, kind: "cypress_tall", scale: 0.92, flipX: true },
    { dx: 115, dy: 30, kind: "short_shrub_bloom", scale: 0.86 },
  ]);
  pushBotanicalGrove(props, pid, 1020, 1985, [
    { dx: -65, dy: -10, kind: "sakura_tree_b", scale: 0.88 },
    { dx: 45, dy: 15, kind: "short_shrub_bloom", scale: 0.86 },
  ]);
  pushBotanicalGrove(props, pid, 1680, 1975, [
    { dx: -75, dy: -16, kind: "canopy_giant", scale: 0.88, flipX: true },
    { dx: 35, dy: 12, kind: "short_shrub_bloom", scale: 0.84 },
    { dx: -15, dy: 28, kind: "pine_tree", scale: 0.84 },
  ]);

  // 13. Seven Eastern obsidian flank void thorn-trees & five crystal clusters
  for (const [x, y, kind, sc, flipX] of [
    [2960, 310, "prop_void_thorn_tree", 1.02, false],
    [3360, 270, "prop_void_thorn_tree", 1.08, true],
    [3660, 385, "prop_void_thorn_tree", 0.98, false],
    [2235, 1965, "prop_void_thorn_tree", 0.92, false],
    [2760, 1945, "prop_void_thorn_tree", 1.0, true],
    [3240, 1955, "prop_void_thorn_tree", 1.06, false],
    [3650, 1865, "prop_void_thorn_tree", 1.0, true],
  ] as Array<[number, number, PlacedProp["kind"], number, boolean]>) {
    props.push({ id: pid("evtree"), kind, x, y, scale: sc, flipX });
  }
  for (const [cx, cy] of [
    [2820, 620],
    [2840, 1540],
    [3260, 440],
    [3260, 1710],
    [2410, 1480],
  ] as Array<[number, number]>) {
    props.push({ id: pid("vcrystal"), kind: "crystal_cluster", x: cx, y: cy, scale: 0.9, glowColor: "rgba(168, 85, 247, 0.28)" });
  }

  _cached = { groundStamps, props };
  return _cached;
}
