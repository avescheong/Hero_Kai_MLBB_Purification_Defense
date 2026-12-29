/**
 * Sakura Lotus Shrine · Kyoto Elegance [Preview] — 100% Pure Modular Blueprint-Lego (v8.8.2, 3840x2160)
 * ZERO full-map backdrop (8.3 MB GPU VRAM @ bakeScale 0.5 — half of 2K, 1/4 of 4K):
 * - Hand-painted Modular 90-degree Curved Road Lego (`LEGO_ROAD_CURVE_SANDSTONE_90` & `LEGO_ROAD_CURVE_TWILIGHT_90`)
 *   reused via flipY across NW, SW, NE, SE curves — zero boxy corners, zero flat canvas ribbons!
 * - Sculpted Perimeter Hillside Cliffs (`LEGO_KYOTO_HILLSIDE_CLIFF_W` & `LEGO_VOID_HILLSIDE_CLIFF_E`)
 *   + Twin Western Terraced Cliff Waterfalls (`LEGO_SAKURA_CLIFF_WATERFALL`)
 * - 4 Corner Architectural Landmarks: Upper-Left Jade Tea-House Atelier & Lower-Left Jade Pavilion
 *   (`LEGO_SAKURA_TEAHOUSE_COURTYARD`), Upper-Right & Lower-Right Twilight Pagoda Terraces (`LEGO_VOID_PAGODA_TERRACE`)
 * - Curvy River Lego (North/South Torii Waterfalls, S-Curve Mossy Banks, Swirling Koi Eddies, Sunken Lotus Island)
 * - 3 Monumental Single-Piece Vermilion Bridges — including the Extra-Wide Grand Center Bridge
 *   (`LEGO_SAKURA_GRAND_CENTER_BRIDGE`) arching directly over the Sunken Lotus Island!
 * - 6 Oversized Species-Specific Neutral-Mob Habitats snapped 1:1 to exact blueprint coordinates!
 */

import type { PlacedProp } from "./mapProps";
import type { LegoGroundStamp } from "./legoBuilder";
import type { MapLegoAssembly } from "./royalCausewayLegoBlueprint";

let _cached: MapLegoAssembly | null = null;

export function getSakuraEleganceAssembly(): MapLegoAssembly {
  if (_cached) return _cached;

  const groundStamps: LegoGroundStamp[] = [];
  const props: PlacedProp[] = [];
  let seq = 0;
  const pid = (prefix: string) => `ske_${prefix}_${++seq}`;

  // =========================================================================
  // 1. SCULPTED PERIMETER HILLSIDE CLIFF RIDGES (Frames outer edges organically)
  // =========================================================================
  groundStamps.push(
    // West Sunlit Kyoto Mossy Cliff & Sakura Ridges (North & South rims)
    { imgKey: "legoKyotoHillsideCliffW", x: 360,  y: 115,  w: 840, h: 350, alpha: 0.96 },
    { imgKey: "legoKyotoHillsideCliffW", x: 1220, y: 120,  w: 960, h: 395, flipX: true, alpha: 0.96 },
    { imgKey: "legoKyotoHillsideCliffW", x: 360,  y: 2050, w: 840, h: 350, flipX: true, alpha: 0.96 },
    { imgKey: "legoKyotoHillsideCliffW", x: 1220, y: 2045, w: 960, h: 395, alpha: 0.96 },
    // East Twilight Basalt Cliff & Violet Sakura Ridges (North & South rims)
    { imgKey: "legoVoidHillsideCliffE",  x: 2620, y: 115,  w: 980, h: 325, alpha: 0.96 },
    { imgKey: "legoVoidHillsideCliffE",  x: 3480, y: 125,  w: 860, h: 288, flipX: true, alpha: 0.96 },
    { imgKey: "legoVoidHillsideCliffE",  x: 2620, y: 2050, w: 980, h: 325, flipX: true, alpha: 0.96 },
    { imgKey: "legoVoidHillsideCliffE",  x: 3480, y: 2045, w: 860, h: 288, alpha: 0.96 }
  );

  // =========================================================================
  // 2. TWIN WESTERN TERRACED CLIFF WATERFALLS + EAST VOID CITADEL FISSURES
  // =========================================================================
  groundStamps.push(
    { imgKey: "legoSakuraCliffWaterfall", x: 255, y: 545,  w: 390, h: 505, alpha: 0.96 },
    { imgKey: "legoSakuraCliffWaterfall", x: 255, y: 1615, w: 390, h: 505, flipX: true, alpha: 0.96 },
    { imgKey: "decalCitadelVoidFissures", x: 3345, y: 1080, w: 1040, h: 960, alpha: 0.86 }
  );

  // =========================================================================
  // 3. FOUR CORNER ARCHITECTURAL LANDMARKS (Tea-House, Jade Pavilion, 2 Pagodas)
  // =========================================================================
  groundStamps.push(
    // Upper-Left Jade Tea-House Atelier Courtyard (SHOP_ZONE 740, 460)
    { imgKey: "legoSakuraTeahouseCourtyard", x: 740,  y: 410,  w: 620, h: 436, alpha: 0.99 },
    // Lower-Left Jade Pavilion Courtyard (Secret Shrine 640, 1790)
    { imgKey: "legoSakuraTeahouseCourtyard", x: 620,  y: 1810, w: 560, h: 394, flipX: true, alpha: 0.98 },
    // Upper-Right Twilight Pagoda Terrace (Secret Shrine 3150, 385)
    { imgKey: "legoVoidPagodaTerrace",       x: 3175, y: 370,  w: 550, h: 542, alpha: 0.99 },
    // Lower-Right Twilight Pagoda Terrace
    { imgKey: "legoVoidPagodaTerrace",       x: 3210, y: 1805, w: 520, h: 512, flipX: true, alpha: 0.98 }
  );

  // =========================================================================
  // 4. HAND-PAINTED 90-DEGREE CURVED ROAD LEGO (NW, SW, NE, SE)
  // =========================================================================
  groundStamps.push(
    // West Sunlit Sandstone Curved Arcs (NW + flipY for SW)
    { imgKey: "legoRoadCurveSandstone90", x: 1055, y: 765,  w: 645, h: 660, alpha: 0.99 },
    { imgKey: "legoRoadCurveSandstone90", x: 1055, y: 1515, w: 645, h: 660, flipY: true, alpha: 0.99 },
    // East Twilight Slate Curved Arcs (NE + flipY for SE)
    { imgKey: "legoRoadCurveTwilight90",  x: 2775, y: 765,  w: 640, h: 660, alpha: 0.99 },
    { imgKey: "legoRoadCurveTwilight90",  x: 2775, y: 1515, w: 640, h: 660, flipY: true, alpha: 0.99 }
  );

  // =========================================================================
  // 5. NATURAL ORGANIC RIVERBANK LEGO + TORII WATERFALLS + KOI EDDIES + SUNKEN ISLAND
  //    (Zero concrete pool-rim — 100% hand-painted mossy Kyoto & twilight basalt shorelines!)
  // =========================================================================
  groundStamps.push(
    // West Sunlit Kyoto Mossy Rock Shoreline (North Canal -> NW Lagoon Cove -> SW Lagoon Cove -> South Canal)
    { imgKey: "legoRiverbankMossRockW",   x: 1715, y: 200,  w: 280, h: 440, alpha: 0.98 },
    { imgKey: "legoRiverbankCoveCurveW",  x: 1655, y: 790,  w: 470, h: 470, rotation: -0.08, alpha: 0.98 },
    { imgKey: "legoRiverbankCoveCurveW",  x: 1655, y: 1385, w: 470, h: 470, flipY: true, rotation: 0.08, alpha: 0.98 },
    { imgKey: "legoRiverbankMossRockW",   x: 1715, y: 1960, w: 280, h: 440, flipY: true, alpha: 0.98 },
    // East Twilight Basalt Rock Shoreline (North Canal -> NE Lagoon Cove -> SE Lagoon Cove -> South Canal)
    { imgKey: "legoRiverbankBasaltRockE", x: 2140, y: 200,  w: 280, h: 440, alpha: 0.98 },
    { imgKey: "legoRiverbankCoveCurveE",  x: 2195, y: 790,  w: 470, h: 470, rotation: 0.08, alpha: 0.98 },
    { imgKey: "legoRiverbankCoveCurveE",  x: 2195, y: 1385, w: 470, h: 470, flipY: true, rotation: -0.08, alpha: 0.98 },
    { imgKey: "legoRiverbankBasaltRockE", x: 2140, y: 1960, w: 280, h: 440, flipY: true, alpha: 0.98 },
    // North & South Crimson Torii Waterfalls + Swirling Koi Pond Eddies
    { imgKey: "legoRiverToriiWaterfall",  x: 1965, y: 170,  w: 430, h: 350, alpha: 0.97 },
    { imgKey: "legoRiverToriiWaterfall",  x: 1920, y: 2010, w: 410, h: 334, flipX: true, alpha: 0.96 },
    { imgKey: "legoRiverKoiEddy",         x: 1920, y: 765,  w: 345, h: 250, rotation: -0.04, alpha: 0.92 },
    { imgKey: "legoRiverKoiEddy",         x: 1920, y: 1555, w: 345, h: 250, flipX: true, rotation: 0.04, alpha: 0.92 },
    // Central Sunken Lotus Arena Island right beneath the Grand Center Vermilion Bridge!
    { imgKey: "legoIslandSunkenRing",     x: 1920, y: 1225, w: 460, h: 438, alpha: 0.99 }
  );

  // =========================================================================
  // 6. THREE MONUMENTAL SINGLE-PIECE VERMILION BRIDGES
  //    (Including Extra-Wide Grand Center Bridge arching over the Sunken Lotus Island!)
  // =========================================================================
  groundStamps.push(
    { imgKey: "legoSakuraVermilionBridgeWhole", x: 1920, y: 480,  w: 585, h: 224, alpha: 1.0 },
    { imgKey: "legoSakuraGrandCenterBridge",    x: 1920, y: 1065, w: 930, h: 344, alpha: 1.0 },
    { imgKey: "legoSakuraVermilionBridgeWhole", x: 1920, y: 1820, w: 585, h: 224, alpha: 1.0 }
  );

  // =========================================================================
  // 7. SIX OVERSIZED SPECIES-SPECIFIC NEUTRAL-MOB HABITATS (350-410px)
  //    Snapped 1:1 to data.ts NEUTRAL_CAMPS!
  // =========================================================================
  groundStamps.push(
    { imgKey: "habitatToriiBellCourtyard",    x: 1270, y: 745,  w: 390, h: 372, alpha: 0.98 },
    { imgKey: "habitatKoiTeastonePool",       x: 1555, y: 765,  w: 340, h: 326, alpha: 0.98 },
    { imgKey: "habitatKoiTeastonePool",       x: 1210, y: 1545, w: 380, h: 365, flipX: true, alpha: 0.98 },
    { imgKey: "habitatLanternOfferingShrine", x: 1540, y: 1495, w: 355, h: 345, alpha: 0.98 },
    { imgKey: "habitatVoidToriiCrystalPool",  x: 2585, y: 760,  w: 405, h: 395, alpha: 0.98 },
    { imgKey: "habitatVoidToriiCrystalPool",  x: 2620, y: 1525, w: 405, h: 395, flipX: true, alpha: 0.98 }
  );

  // Subtle tower plinth pads at all 9 exact tower coordinates
  for (const [tx, ty] of [
    [935, 1110], [1380, 1110], [1320, 505], [1320, 1810],
    [2460, 1110], [2915, 800], [2500, 505], [2500, 1810], [2915, 1480],
  ]) {
    groundStamps.push({ imgKey: "legoJunglePadStone", x: tx, y: ty, w: 146, h: 146, alpha: 0.84 });
  }

  // =========================================================================
  // 8. LIVE Y-SORTED PROPS: 4 SWAYING STEALTH THICKETS + LANTERNS + RIVER ACCENTS
  // =========================================================================
  const stealthThickets: Array<[number, number, number, boolean]> = [
    [1670, 705,  0.96, false],
    [1355, 1280, 0.96, true],
    [2350, 700,  0.98, false],
    [2235, 1525, 0.98, true],
  ];
  for (const [bx, by, sc, fx] of stealthThickets) {
    props.push({ id: pid("bush"), kind: "lego_sylvan_fern_stealth_thicket", x: bx, y: by, scale: sc, flipX: fx });
  }

  // Stone lanterns flanking Top & Bottom Vermilion Bridges (warm Kyoto gold glow override)
  const sakGoldGlow = "rgba(253, 224, 71, 0.28)";
  for (const ly of [480, 1820]) {
    props.push(
      { id: pid("lantern_bw_n"), kind: "prop_mire_stone_lantern", x: 1620, y: ly - 108, scale: 0.74, glowColor: sakGoldGlow },
      { id: pid("lantern_bw_s"), kind: "prop_mire_stone_lantern", x: 1620, y: ly + 108, scale: 0.74, flipX: true, glowColor: sakGoldGlow },
      { id: pid("lantern_be_n"), kind: "prop_mire_stone_lantern", x: 2220, y: ly - 108, scale: 0.74, flipX: true, glowColor: sakGoldGlow },
      { id: pid("lantern_be_s"), kind: "prop_mire_stone_lantern", x: 2220, y: ly + 108, scale: 0.74, glowColor: sakGoldGlow }
    );
  }

  // Framing sakura trees, weeping willows, perimeter bamboo/pines & east void crystals (non-blocking visual polish)
  props.push(
    { id: pid("sak_w1"), kind: "sakura_tree",   x: 135,  y: 910,  scale: 1.02, flipX: false },
    { id: pid("sak_w2"), kind: "sakura_tree_b", x: 135,  y: 1330, scale: 1.02, flipX: true },
    { id: pid("willow_n"), kind: "prop_weeping_willow_river", x: 1680, y: 890,  scale: 0.82, flipX: false },
    { id: pid("willow_s"), kind: "prop_weeping_willow_river", x: 1680, y: 1365, scale: 0.82, flipX: true },
    { id: pid("crys_n"), kind: "crystal_cluster", x: 2265, y: 890,  scale: 0.82, flipX: true, glowColor: "rgba(168, 85, 247, 0.28)" },
    { id: pid("crys_s"), kind: "crystal_cluster", x: 2265, y: 1365, scale: 0.82, flipX: false, glowColor: "rgba(168, 85, 247, 0.28)" },
    { id: pid("braz_n"), kind: "void_brazier",    x: 2890, y: 985,  scale: 0.84, flipX: false },
    { id: pid("braz_s"), kind: "void_brazier",    x: 2890, y: 1235, scale: 0.84, flipX: true },
    // v8.26.0 Cinema Visual Polish: non-blocking Grand Center Bridge banners & perimeter flora/spires
    { id: pid("pol_ban_w1"), kind: "banner",       x: 1475, y: 985,  scale: 0.78, solid: false },
    { id: pid("pol_ban_w2"), kind: "banner",       x: 1475, y: 1235, scale: 0.78, flipX: true, solid: false },
    { id: pid("pol_bamb_nw"), kind: "bamboo_grove", x: 960, y: 245,  scale: 0.88, solid: false },
    { id: pid("pol_bamb_sw"), kind: "bamboo_grove", x: 960, y: 1920, scale: 0.88, flipX: true, solid: false },
    { id: pid("pol_pine_ne"), kind: "pine_tree",    x: 2820, y: 240, scale: 0.86, solid: false },
    { id: pid("pol_pine_se"), kind: "pine_tree",    x: 2820, y: 1930, scale: 0.86, flipX: true, solid: false },
    { id: pid("pol_vsp_ne"),  kind: "void_spire",   x: 3580, y: 690, scale: 0.84, solid: false },
    { id: pid("pol_vsp_se"),  kind: "void_spire",   x: 3580, y: 1490, scale: 0.84, flipX: true, solid: false }
  );

  _cached = { groundStamps, props };
  return _cached;
}
