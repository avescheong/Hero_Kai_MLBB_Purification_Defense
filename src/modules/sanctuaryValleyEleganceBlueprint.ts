/**
 * Sanctuary Valley · Sylvan Elegance — True 1:1 Blueprint Edition (5120x2880, 2-Lane)
 *
 * 100% Pure Modular assembly matched directly to the locked Y-Forked River Master Blueprint:
 * - Centered edge-to-edge layout around (2560, 1440) with zero empty bottom bar.
 * - Sweeping organic blueprint diamond-oval valley lanes arching gently across the North Peninsula
 *   and curving cleanly through all 3 bridges (2 Top Wisteria Bridges + 1 Grand Bottom Bridge).
 * - Wide, bold emerald-turquoise Y-Forked Lagoon (basinR=605, trunk=468, branches=396) with outer mossy
 *   shoreline accents that never pinch the river slim, floating lily pads, and 2 foaming river cascades.
 * - Full Blueprint Architectural Perimeter Kit:
 *   NW Sunlit Cliff Waterfall & Aqueduct, SW Curved Arched Aqueduct & Twin Waterfalls,
 *   Top-Center 3-Arch Marble Viaduct, and NE/SE Diagonal Obsidian Gothic Bastion Walls with Violet Cracks.
 * - 6 Generously Scaled Bespoke Local Habitats synced 1:1 with data.ts NEUTRAL_CAMPS.
 */

import { pushBotanicalGrove, type PlacedProp } from "./mapProps";
import type { LegoGroundStamp } from "./legoBuilder";
import type { MapLegoAssembly } from "./royalCausewayLegoBlueprint";

let _cached: MapLegoAssembly | null = null;

export function getSanctuaryValleyEleganceAssembly(): MapLegoAssembly {
  if (_cached) return _cached;

  const groundStamps: LegoGroundStamp[] = [];
  const props: PlacedProp[] = [];
  let seq = 0;
  const pid = (prefix: string) => `sve_${prefix}_${++seq}`;

  // 1. RADIATING AMETHYST FISSURES UNDER EAST OBSIDIAN-THORN CITADEL
  groundStamps.push({
    imgKey: "decalCitadelVoidFissures",
    x: 4545,
    y: 1440,
    w: 1240,
    h: 1240,
    alpha: 0.25,
  });

  // 2. SIGNATURE BLUEPRINT ARCHITECTURAL PERIMETER RIM (NW & SW Aqueduct Waterfalls, Top-Center Viaduct, NE & SE Obsidian Fortress Walls)
  groundStamps.push(
    // NW Sunlit Cliff Waterfall & Curved Marble Aqueduct (top-left rim above West Citadel)
    { imgKey: "legoSylvanNwAqueductCliff", x: 760,  y: 340,  w: 1120, h: 720, alpha: 0.98 },
    // SW Curved Limestone Aqueduct Viaduct & Twin Waterfalls (bottom-left rim below West Citadel)
    { imgKey: "legoSylvanSwAqueductCliff", x: 740,  y: 2520, w: 1120, h: 820, alpha: 0.98 },
    // Top-Center Classical 3-Arch Sunlit Marble Viaduct (framing the North Peninsula rim)
    { imgKey: "legoSylvanNorthViaductRim", x: 2480, y: 195,  w: 760,  h: 365, alpha: 0.98 },
    // NE Diagonal Jagged Obsidian Gothic Fortress Wall with Glowing Violet Cracks
    { imgKey: "legoSylvanVoidWallDiag",    x: 4280, y: 385,  w: 1180, h: 730, alpha: 0.98 },
    // SE Diagonal Jagged Obsidian Gothic Fortress Wall with Glowing Violet Cracks
    { imgKey: "legoSylvanVoidWallDiag",    x: 4280, y: 2515, w: 1180, h: 730, flipY: true, alpha: 0.98 }
  );

  // 3. TOWER PLINTHS & LANE LANTERNS (exact 8 blueprint-paced tower positions + 3 bridgehead pairs)
  for (const [tx, ty] of [
    [1380, 622], [2320, 560], [1135, 2065], [1760, 2320],
    [2800, 560], [3740, 622], [2880, 2320], [3805, 2065],
  ]) {
    groundStamps.push({ imgKey: "legoSylvanCampShrineRing", x: tx, y: ty, w: 158, h: 124, alpha: 0.42 });
  }
  props.push(
    { id: pid("vlamp_w1"), kind: "lamp", x: 1180, y: 420, scale: 0.80 },
    { id: pid("vlamp_w2"), kind: "lamp", x: 1180, y: 2460, scale: 0.80 },
    { id: pid("brz_nw_w"), kind: "lego_brazier_gold_pillar", x: 1565, y: 445, scale: 0.76 },
    { id: pid("brz_nw_e"), kind: "lego_brazier_gold_pillar", x: 2195, y: 445, scale: 0.76 },
    { id: pid("brz_ne_w"), kind: "lego_brazier_gold_pillar", x: 2925, y: 445, scale: 0.76 },
    { id: pid("brz_ne_e"), kind: "lego_brazier_gold_pillar", x: 3555, y: 445, scale: 0.76 },
    { id: pid("brz_bot_w"), kind: "lego_brazier_gold_pillar", x: 1845, y: 2450, scale: 0.78 },
    { id: pid("brz_bot_e"), kind: "lego_brazier_gold_pillar", x: 2515, y: 2450, scale: 0.78 },
    { id: pid("vbraz_e1"), kind: "void_brazier", x: 3920, y: 420, scale: 0.82 },
    { id: pid("vbraz_e2"), kind: "void_brazier", x: 3920, y: 2460, scale: 0.82 }
  );

  // 4. HERO SHORELINE LANDMARKS (continuous carved embankment + micro boulders/reeds/ferns are baked algorithmically along the exact river perimeter!)
  groundStamps.push(
    // Seamless SE Willow Bend stonework & reeds (replaces square-cut pasted promontory!)
    { imgKey: "svShoreReedsCattail", x: 2710, y: 1900, w: 125, h: 130, alpha: 0.96 }
  );

  // 4B. STEPPED MOSSY WATERFALL WEIRS, FLOATING LOTUS LILY PADS & CENTRAL SUNKEN LOTUS SPRING ISLAND
  groundStamps.push(
    // Two organic stepped rocky waterfall weirs where NW & NE branches spill into the wide central lagoon
    { imgKey: "legoSylvanWeirCascadeWide", x: 2150, y: 1015, w: 385, h: 225, rotation: -0.24, alpha: 0.97 },
    { imgKey: "svWeirCascadeTwilight",     x: 2975, y: 1015, w: 395, h: 225, rotation: 0.14, alpha: 0.98 },
    // Top & bottom river edge rapids
    { imgKey: "legoRapidsWaterfall",       x: 1640, y: 120,  w: 330, h: 205, rotation: -0.34, alpha: 0.90 },
    { imgKey: "legoRapidsWaterfall",       x: 3480, y: 120,  w: 330, h: 205, rotation: 0.34,  alpha: 0.90 },
    { imgKey: "legoSylvanWeirCascadeWide", x: 2020, y: 2735, w: 430, h: 250, rotation: 0.16,  alpha: 0.95 },
    // Floating lotus lily-pad clusters in the calm central lagoon pockets
    { imgKey: "decalLilyPads", x: 2235, y: 1515, w: 175, h: 175, rotation: 0.4, alpha: 0.94 },
    { imgKey: "decalLilyPads", x: 2890, y: 1555, w: 185, h: 185, rotation: 2.1, alpha: 0.94 },
    { imgKey: "decalLilyPads", x: 2350, y: 1810, w: 165, h: 165, rotation: 1.2, alpha: 0.90 },
    // Central Sunken Lotus Spring Sanctuary Island
    { imgKey: "svCenterLotusIsland", x: 2560, y: 1440, w: 635, h: 556, alpha: 0.99 }
  );

  // 4C. THREE SUBTLY ANGLED ARCHITECTURAL BRIDGES (matched to blueprint Y-fork angles!)
  groundStamps.push(
    { imgKey: "svBridgeWisteriaTop",  x: 1885, y: 538,  w: 610, h: 374, rotation: 0.23, alpha: 1.0 },
    { imgKey: "svBridgeWisteriaTop",  x: 3235, y: 538,  w: 610, h: 374, flipX: true, rotation: -0.23, alpha: 1.0 },
    { imgKey: "svBridgeMarbleBottom", x: 2180, y: 2320, w: 660, h: 286, rotation: 0.02, alpha: 1.0 }
  );

  // 5. SIX GENEROUSLY SCALED BLUEPRINT-MATCHED LOCAL WILDLIFE HABITATS (synced 1:1 with data.ts NEUTRAL_CAMPS!)
  groundStamps.push(
    { imgKey: "habitatMireCrabTidepool",      x: 1580, y: 960,  w: 430, h: 395, alpha: 0.98 }, // 1. NW Dew Crab Tidepool
    { imgKey: "legoSylvanPeninsulaGlade",     x: 2560, y: 880,  w: 480, h: 450, alpha: 0.99 }, // 2. North Peninsula Fairy-Ring Glade
    { imgKey: "habitatSylvanGolemDais",       x: 1660, y: 1440, w: 425, h: 400, alpha: 0.99 }, // 3. Mid-West Aqueduct Golem Dais
    { imgKey: "legoSylvanAncientTreeHollow",  x: 1680, y: 1920, w: 495, h: 480, alpha: 0.99 }, // 4. SW Ancient Golden-Root Oak Hollow
    { imgKey: "legoSylvanVoidDaisForge",      x: 3520, y: 1060, w: 485, h: 470, alpha: 0.99 }, // 5. NE Elevated Obsidian Rune Dais
    { imgKey: "legoSylvanShroomGrotto",       x: 3480, y: 1860, w: 495, h: 475, alpha: 0.99 }, // 6. SE Bioluminescent Mushroom Grotto
    // North Peninsula Southern Cliff Embankment stamped over Glade edge so it physically anchors into the Y-fork water
    { imgKey: "legoSylvanPeninsulaBankRim",   x: 2560, y: 1030, w: 720, h: 320, alpha: 0.99 }
  );

  // 6. ANCIENT MOSSY AQUEDUCT RUINS (framing Mid-West Golem Dais & SW Ancient Oak Hollow as in blueprint!)
  props.push(
    { id: pid("aqueduct_nw"), kind: "lego_sylvan_aqueduct_ruin", x: 1380, y: 1345, scale: 0.92 },
    { id: pid("aqueduct_sw"), kind: "lego_sylvan_aqueduct_ruin", x: 1365, y: 1835, scale: 0.88, flipX: true }
  );

  // 7. BOTANICAL FERN STEALTH THICKETS (synced to dry-land BUSHES)
  props.push(
    { id: pid("fern_nw"), kind: "lego_sylvan_fern_stealth_thicket", x: 1280, y: 920, scale: 0.94 },
    { id: pid("fern_sw"), kind: "lego_sylvan_fern_stealth_thicket", x: 1280, y: 1960, scale: 0.94, flipX: true },
    { id: pid("fern_ne"), kind: "lego_sylvan_fern_stealth_thicket", x: 3840, y: 920, scale: 0.94, flipX: true },
    { id: pid("fern_se"), kind: "lego_sylvan_fern_stealth_thicket", x: 3840, y: 1960, scale: 0.94 }
  );

  // 8. LUSH BOTANICAL COMPOSITION MATCHING LOCKED BLUEPRINT (blends perimeter pieces seamlessly into valley!)
  props.push(
    { id: pid("willow_se_bend"), kind: "prop_weeping_willow_river", x: 2790, y: 1895, scale: 1.16 },
    { id: pid("willow_w_mid"), kind: "prop_weeping_willow_river", x: 1930, y: 1380, scale: 0.88, flipX: true },
    { id: pid("cyp_cit_n"), kind: "cypress_tall", x: 750, y: 890, scale: 1.04 },
    { id: pid("cyp_cit_s"), kind: "cypress_tall", x: 750, y: 1990, scale: 1.04, flipX: true },
    { id: pid("cyp_aq_w"),  kind: "cypress_tall", x: 1175, y: 1440, scale: 0.94 }
  );

  // West rim woodland softening around NW & SW aqueduct cliffs
  pushBotanicalGrove(props, pid, 320, 740, [
    { dx: -90, dy: 45, kind: "canopy_giant", scale: 1.06 },
    { dx: 85, dy: -45, kind: "tree", scale: 0.90 },
  ]);
  pushBotanicalGrove(props, pid, 320, 2140, [
    { dx: -90, dy: -35, kind: "canopy_giant", scale: 1.06, flipX: true },
    { dx: 85, dy: 45, kind: "tree", scale: 0.90 },
  ]);
  pushBotanicalGrove(props, pid, 1340, 2680, [
    { dx: -90, dy: 15, kind: "canopy_giant", scale: 1.04 },
    { dx: 120, dy: 25, kind: "tree", scale: 0.92 },
    { dx: 270, dy: -10, kind: "short_shrub_bloom", scale: 0.92 },
  ]);
  // East rim twilight trees softening around NE & SE diagonal obsidian bastion walls
  for (const [x, y, kind, sc, flipX] of [
    [3920, 1440, "prop_void_thorn_tree", 1.14, false],
    [3120, 2660, "lego_void_tree_canopy", 1.08, true],
    [2740, 2680, "prop_void_thorn_tree", 1.06, false],
    [3520, 2680, "prop_void_thorn_tree", 1.12, false],
    [4740, 740,  "prop_void_thorn_tree", 1.10, true],
    [4740, 2140, "prop_void_thorn_tree", 1.10, false],
  ] as Array<[number, number, PlacedProp["kind"], number, boolean]>) {
    props.push({ id: pid("evtree"), kind, x, y, scale: sc, flipX });
  }

  // 9. MOSSY BOULDERS & AMETHYST CRYSTAL OUTCROPS
  for (const [bx, by, kind, sc] of [
    [1040, 420, "boulder", 0.88],
    [1040, 2460, "boulder_b", 0.88],
    [2820, 2610, "boulder", 0.86],
  ] as Array<[number, number, "boulder" | "boulder_b", number]>) {
    props.push({ id: pid("rock"), kind, x: bx, y: by, scale: sc });
  }
  for (const [x, y] of [
    [3940, 290], [3940, 2590],
    [3320, 2640], [4480, 840], [4480, 2040],
  ]) {
    props.push({ id: pid("vcrystal"), kind: "crystal_cluster", x, y, scale: 0.92, glowColor: "rgba(168, 85, 247, 0.28)" });
  }
  // v8.26.0 Cinema Visual Polish: non-blocking botanical & East Cathedral forecourt framing
  props.push(
    { id: pid("pol_shrub_nw"), kind: "short_shrub_bloom", x: 1410, y: 315, scale: 0.92, solid: false },
    { id: pid("pol_cyp_ne"),   kind: "cypress_tall",      x: 2210, y: 270, scale: 0.90, flipX: true, solid: false },
    { id: pid("pol_vbraz_f1"), kind: "void_brazier",      x: 4020, y: 1210, scale: 0.78, solid: false },
    { id: pid("pol_vbraz_f2"), kind: "void_brazier",      x: 4020, y: 1670, scale: 0.78, flipX: true, solid: false }
  );

  _cached = { groundStamps, props };
  return _cached;
}
