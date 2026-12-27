/**
 * Hero Kai: Sanctuary of the Kind Heart — Sakura Lotus Shrine Lego Blueprint (v7.5.0)
 *
 * Reconstructs the original hand-painted Sakura Lotus Shrine (3840x2160) using
 * 100% modular 9-slice Lego pieces + Phase 1 seamless tiles & decals:
 *   - Zero legacy backdrop image (59.17 MB VRAM saved)
 *   - Infinitely scalable bridges via buildLegoBridge()
 *   - Steep ~86-degree vertical & horizontal courtyard enclosures via buildLegoWallRun()
 *   - Walk-through ~86-degree lane gates via buildLegoGate86()
 *   - Unified automatic colliders for every wall, bridge rail, and jungle crag
 */

import type { PlacedProp } from "./mapProps";
import {
  buildLegoBridge,
  buildLegoGate86,
  buildLegoWallRun,
  type LegoGroundStamp,
} from "./legoBuilder";

export interface SakuraLegoAssembly {
  groundStamps: LegoGroundStamp[];
  props: PlacedProp[];
}

let _cachedAssembly: SakuraLegoAssembly | null = null;

export function getSakuraLegoAssembly(): SakuraLegoAssembly {
  if (_cachedAssembly) return _cachedAssembly;

  const groundStamps: LegoGroundStamp[] = [];
  const props: PlacedProp[] = [];
  let seq = 0;
  const p = (
    kind: PlacedProp["kind"],
    x: number,
    y: number,
    scale = 1.0,
    flipX = false
  ): PlacedProp => ({
    id: `sak_lego_${++seq}`,
    kind,
    x,
    y,
    scale,
    flipX,
  });

  // =========================================================================
  // 1. FLOOR MEDALLIONS & SANCTUARY STAIRCASES (Baked into ground canvas)
  // =========================================================================
  // Allied Sanctuary 3-bay golden lotus medallions (matches original map's 3 circles)
  groundStamps.push(
    { imgKey: "legoMedallionGoldLotus", x: 450, y: 1080, w: 460, h: 392, alpha: 0.96 },
    { imgKey: "legoMedallionGoldLotus", x: 440, y: 390,  w: 250, h: 214, alpha: 0.90 },
    { imgKey: "legoMedallionGoldLotus", x: 440, y: 1770, w: 250, h: 214, alpha: 0.90 }
  );

  // Enemy Void Bastion 3-bay glowing purple rune medallions
  groundStamps.push(
    { imgKey: "legoMedallionVoidRune", x: 3390, y: 1080, w: 480, h: 382, alpha: 0.96 },
    { imgKey: "legoMedallionVoidRune", x: 3400, y: 390,  w: 270, h: 216, alpha: 0.90 },
    { imgKey: "legoMedallionVoidRune", x: 3400, y: 1770, w: 270, h: 216, alpha: 0.90 }
  );

  // Stepped stone staircases leaving Allied Sanctuary Plaza
  groundStamps.push(
    { imgKey: "legoStairsStone", x: 765, y: 360,  w: 172, h: 150, alpha: 0.94 },
    { imgKey: "legoStairsStone", x: 790, y: 1080, w: 186, h: 162, alpha: 0.94 },
    { imgKey: "legoStairsStone", x: 765, y: 1800, w: 172, h: 150, alpha: 0.94 }
  );

  // =========================================================================
  // 2. 3D RIVERBANK CLIFFS & WATERFALLS (Baked along Koi River & Central Basin)
  // =========================================================================
  // Western Sanctuary mossy grass-and-rock cliffs + foaming waterfall into central basin
  groundStamps.push(
    { imgKey: "legoBankSanctuary", x: 1645, y: 165,  w: 260, h: 310, alpha: 0.96 },
    { imgKey: "legoBankSanctuary", x: 1585, y: 740,  w: 320, h: 380, alpha: 0.98 }, // NW Waterfall pouring into basin!
    { imgKey: "legoBankSanctuary", x: 1585, y: 1420, w: 300, h: 356, alpha: 0.96 },
    { imgKey: "legoBankSanctuary", x: 1645, y: 1995, w: 260, h: 310, alpha: 0.96 }
  );

  // Eastern Void jagged dark basalt cliffs along right bank
  groundStamps.push(
    { imgKey: "legoBankVoid", x: 2195, y: 165,  w: 230, h: 350, alpha: 0.96 },
    { imgKey: "legoBankVoid", x: 2255, y: 740,  w: 256, h: 390, alpha: 0.98 },
    { imgKey: "legoBankVoid", x: 2255, y: 1420, w: 256, h: 390, alpha: 0.98 },
    { imgKey: "legoBankVoid", x: 2195, y: 1995, w: 230, h: 350, alpha: 0.96 }
  );

  // =========================================================================
  // 3. FOUR 9-SLICE MODULAR LEGO BRIDGES (Scalable Length & Width, 3D Arches)
  // =========================================================================
  const bridges = [
    // Top Lane Bridge (4 cols x 2 rows)
    buildLegoBridge({ x: 1665, y: 360,  lengthCols: 4, widthRows: 2, tileW: 128, tileH: 96,  includeEndCaps: true }),
    // Mid-West Bridge leading onto Sunken Lotus Island (2 cols x 2 rows)
    buildLegoBridge({ x: 1445, y: 1080, lengthCols: 2, widthRows: 2, tileW: 126, tileH: 104, includeEndCaps: true }),
    // Mid-East Bridge leaving Sunken Lotus Island toward Void (2 cols x 2 rows)
    buildLegoBridge({ x: 2143, y: 1080, lengthCols: 2, widthRows: 2, tileW: 126, tileH: 104, includeEndCaps: true }),
    // Bot Lane Bridge (4 cols x 2 rows)
    buildLegoBridge({ x: 1665, y: 1800, lengthCols: 4, widthRows: 2, tileW: 128, tileH: 96,  includeEndCaps: true }),
  ];

  for (const b of bridges) {
    groundStamps.push(...b.groundStamps);
    props.push(...b.props);
  }

  // =========================================================================
  // 4. CENTRAL SUNKEN LOTUS ARENA ISLAND (Matches Original Centerpiece)
  // =========================================================================
  // Stamp Sunken Lotus Island directly into the baked ground canvas so bridges meet its rim and heroes walk ON TOP of it!
  groundStamps.push({ imgKey: "legoIslandSunkenRing", x: 1920, y: 1080, w: 504, h: 478, alpha: 1.0 });

  // =========================================================================
  // 5. ALLIED SANCTUARY JADE-ROOFED COURTYARD WALLS & ~86° WALK-THROUGH GATES
  // =========================================================================
  // North & South outer Sanctuary perimeter walls
  props.push(
    ...buildLegoWallRun({ x1: 220, y1: 115,  x2: 1460, y2: 115,  theme: "jade", stepPx: 192, scale: 0.92 }),
    ...buildLegoWallRun({ x1: 220, y1: 2045, x2: 1460, y2: 2045, theme: "jade", stepPx: 192, scale: 0.92 }),
    // Steep ~86-degree vertical inner courtyard walls framing Sanctuary Plaza (leaving open gates at Y=360, 1080, 1800)
    ...buildLegoWallRun({ x1: 825, y1: 545,  x2: 825, y2: 895,  theme: "jade", stepPx: 150, scale: 0.92, startCorner: true, endCorner: true }),
    ...buildLegoWallRun({ x1: 825, y1: 1265, x2: 825, y2: 1615, theme: "jade", stepPx: 150, scale: 0.92, startCorner: true, endCorner: true })
  );

  // Steep ~86-degree vertical walk-through Jade Shrine Gates across Top, Mid, Bot roads
  props.push(
    buildLegoGate86(825, 360,  "jade", 0.96),
    buildLegoGate86(825, 1080, "jade", 1.06),
    buildLegoGate86(825, 1800, "jade", 0.96)
  );

  // =========================================================================
  // 6. ENEMY VOID BASTION OBSIDIAN WALLS & ~86° WALK-THROUGH RUNE GATES
  // =========================================================================
  props.push(
    ...buildLegoWallRun({ x1: 2380, y1: 115,  x2: 3620, y2: 115,  theme: "void", stepPx: 192, scale: 0.92 }),
    ...buildLegoWallRun({ x1: 2380, y1: 2045, x2: 3620, y2: 2045, theme: "void", stepPx: 192, scale: 0.92 }),
    // Steep ~86-degree vertical Void Bastion inner walls framing Enemy Core
    ...buildLegoWallRun({ x1: 3015, y1: 545,  x2: 3015, y2: 895,  theme: "void", stepPx: 150, scale: 0.92, startCorner: true, endCorner: true, flipCornerStart: true, flipCornerEnd: true }),
    ...buildLegoWallRun({ x1: 3015, y1: 1265, x2: 3015, y2: 1615, theme: "void", stepPx: 150, scale: 0.92, startCorner: true, endCorner: true, flipCornerStart: true, flipCornerEnd: true })
  );

  // Steep ~86-degree walk-through Void Rune Gates across Top, Mid, Bot roads
  props.push(
    buildLegoGate86(3015, 360,  "void", 0.96),
    buildLegoGate86(3015, 1080, "void", 1.06),
    buildLegoGate86(3015, 1800, "void", 0.96)
  );

  // =========================================================================
  // 7. FOUR CRESCENT JUNGLE ROCK RIDGES (Matches Original 4 Jungle Pockets)
  // =========================================================================
  // Allied North & South mossy crescent jungle ridges
  props.push(
    p("lego_ridge_mossy", 1185, 675,  1.15, false),
    p("lego_ridge_mossy", 1185, 1485, 1.15, true),
    // Enemy North & South dark Void thorny crag ridges
    p("lego_ridge_void", 2655, 675,  1.15, true),
    p("lego_ridge_void", 2655, 1485, 1.15, false)
  );

  // =========================================================================
  // 8. SANCTUARY PAVILIONS, SAKURA GROVES, BAMBOO, LANTERNS & VOID ACCENTS
  // =========================================================================
  props.push(
    // Allied Sanctuary Pavilions & Fountain
    p("gazebo",   265, 225,  0.94, false),
    p("gazebo",   265, 1930, 0.94, true),
    p("fountain", 590, 790,  0.88, false),

    // Cherry Blossom Trees hugging the Sanctuary walls & jungle loops
    p("sakura_tree",   180, 620,  1.02, false),
    p("sakura_tree_b", 185, 1520, 1.04, true),
    p("sakura_tree_b", 620, 560,  0.88, false),
    p("sakura_tree",   620, 1595, 0.88, true),
    p("sakura_tree",   1015, 575, 0.90, false),
    p("sakura_tree_b", 1380, 515, 0.94, true),
    p("sakura_tree_b", 1015, 1590, 0.90, true),
    p("sakura_tree",   1380, 1650, 0.94, false),
    p("sakura_tree",   1560, 160,  0.96, false),
    p("sakura_tree_b", 1560, 1985, 0.96, true),

    // Bamboo Groves & Pine Trees lining Allied Jungle & River Approaches
    p("bamboo_grove", 1065, 760,  0.92, false),
    p("bamboo_grove", 1475, 620,  0.86, true),
    p("bamboo_grove", 1065, 1390, 0.92, true),
    p("bamboo_grove", 1475, 1540, 0.86, false),
    p("pine_tree",    960,  215,  0.92, false),
    p("pine_tree",    960,  1945, 0.92, true),
    p("boulder_b",    1345, 860,  0.78, false),
    p("boulder_b",    1345, 1300, 0.78, true),

    // Sanctuary Lanterns & Banners flanking the Mid-lane Gate & Plaza
    p("lamp",   680, 965,  0.85, false),
    p("lamp",   680, 1195, 0.85, true),
    p("lamp",   950, 975,  0.85, false),
    p("lamp",   950, 1185, 0.85, true),
    p("banner", 745, 920,  0.84, false),
    p("banner", 745, 1240, 0.84, true),

    // Lotus Ponds & Stepping Accents near River
    p("lotus_pond", 1465, 880,  0.82, false),
    p("lotus_pond", 1465, 1280, 0.82, true),

    // Enemy Void Spires, Braziers & Crystal Clusters
    p("void_brazier",    2885, 975,  0.90, false),
    p("void_brazier",    2885, 1185, 0.90, true),
    p("void_brazier",    3145, 955,  0.90, false),
    p("void_brazier",    3145, 1205, 0.90, true),
    p("void_spire",      2520, 215,  0.92, false),
    p("void_spire",      2520, 1945, 0.92, true),
    p("void_spire",      3560, 620,  0.98, false),
    p("void_spire",      3560, 1540, 0.98, true),
    p("crystal_cluster", 2430, 845,  0.88, false),
    p("crystal_cluster", 2430, 1315, 0.88, true),
    p("crystal_cluster", 2820, 560,  0.84, false),
    p("crystal_cluster", 2820, 1600, 0.84, true)
  );

  _cachedAssembly = { groundStamps, props };
  return _cachedAssembly;
}
