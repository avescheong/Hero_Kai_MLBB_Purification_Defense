/**
 * Luminous Mire · Whispering Fen — True 1:1 Master Blueprint Edition v4 (4200x2360, 2-Lane)
 *
 * 100% Pure Modular assembly matched directly to the locked Luminous Mire Master Blueprint:
 * - Exclusive 33-asset Luminous Mire painterly kit (zero recycled core tiles, citadels, bridges, habitats, or neon void cracks).
 * - Sweeping elliptical warm-brown timber boardwalk with wooden post-and-rail fences, 4 enlarged corner staircase ramps,
 *   10 enlarged warm brass boardwalk lantern posts, and 2 GRAND enlarged Arched Timber Lantern Bridges (880x370).
 * - Serene painterly turquoise-teal multi-lobed lagoon with delicate lily pads, enlarged Sunken Mangrove-Temple Island (710x650),
 *   2 flanking Sunken Mossy Stone Archway Ruins, 4 enlarged Sunken Pillar+Lantern ruins, and an East dark-indigo water moat.
 * - Enlarged West Lantern-Root Sanctuary Citadel + wooden marsh pier docks + NW/SW Marsh Sluice Waterfalls.
 * - Enlarged 4 Exclusive Ecological Neutral Habitats synced 1:1 with data.ts NEUTRAL_CAMPS:
 *   1. NW Luminous Fen Crab Tidepool (1380, 950)
 *   2. SW Peat Moss Golem Dolmen Ring (1380, 1410)
 *   3. NE Whispering Marsh Stag Glade (2820, 950)
 *   4. SE Glowcap Amber Beetle Hollow (2820, 1410)
 * - Enlarged 4-corner painterly ochre-brown Muddy Bog slow pools framed by cattails, fern-and-moss boulder tufts,
 *   and varied organic perimeter forest (Bald Cypress, Weeping Willow-Cypress, East Twilight Cypress, Crystal Root Trees & Ridges).
 */

import type { PlacedProp } from "./mapProps";
import type { LegoGroundStamp } from "./legoBuilder";
import type { MapLegoAssembly } from "./royalCausewayLegoBlueprint";

let _cached: MapLegoAssembly | null = null;

export function getLuminousMireEleganceAssembly(): MapLegoAssembly {
  if (_cached) return _cached;

  const groundStamps: LegoGroundStamp[] = [];
  const props: PlacedProp[] = [];

  // 1. SUBTLE TWILIGHT AURA UNDER EAST OBSIDIAN-ROOT BOG FORTRESS (moat water is painted in tilemapEngine)
  groundStamps.push({
    imgKey: "decalCitadelVoidFissures",
    x: 3740,
    y: 1180,
    w: 1060,
    h: 1060,
    alpha: 0.12,
  });

  // 2. WEST MARSH SLUICE WATERFALLS (enlarged NW & SW flanks behind West Lantern-Root Citadel)
  groundStamps.push(
    { imgKey: "lmWestMarshWaterfalls", x: 138, y: 790,  w: 455, h: 536, alpha: 0.97 },
    { imgKey: "lmWestMarshWaterfalls", x: 130, y: 1565, w: 465, h: 548, alpha: 0.97 }
  );

  // 2B. WOODEN MARSH PIER DOCKS jutting from the West Sanctuary courtyard into the sunlit marsh
  groundStamps.push(
    { imgKey: "lmWoodenPierDock", x: 925, y: 1030, w: 195, h: 149, flipX: true,  alpha: 0.96 },
    { imgKey: "lmWoodenPierDock", x: 935, y: 1365, w: 205, h: 157, flipX: false, alpha: 0.96 }
  );

  // 3. ENLARGED PAINTERLY MUDDY BOG SLOW POOLS (4 outer blueprint corners + 2 subtle inner bog flanks)
  groundStamps.push(
    { imgKey: "lmMudBogPoolPainterly", x: 725,  y: 380,  w: 495, h: 380, alpha: 0.96 },
    { imgKey: "lmMudBogPoolPainterly", x: 725,  y: 1980, w: 495, h: 380, flipX: true, alpha: 0.96 },
    { imgKey: "lmMudBogPoolPainterly", x: 3475, y: 380,  w: 495, h: 380, flipX: true, alpha: 0.93 },
    { imgKey: "lmMudBogPoolPainterly", x: 3475, y: 1980, w: 495, h: 380, alpha: 0.93 },
    // Subtle inner mud-slow pools synced to terrain.ts mudZones
    { imgKey: "lmMudBogPoolPainterly", x: 1355, y: 1180, w: 280, h: 215, alpha: 0.72 },
    { imgKey: "lmMudBogPoolPainterly", x: 2845, y: 1180, w: 280, h: 215, flipX: true, alpha: 0.70 }
  );

  // 3B. NATURAL CATTAIL & REED CLUMPS framing the 4 corner muddy bog pools & lagoon mouths
  const cattailClumps: Array<[number, number, number, boolean]> = [
    [520,  475, 138, false],
    [945,  450, 128, true],
    [525, 1895, 140, true],
    [950, 1915, 130, false],
    [3255, 455, 128, false],
    [3685, 465, 135, true],
    [3255, 1910, 130, true],
    [3685, 1895, 138, false],
    // Inner mud-pool shoreline reeds (framing 1355,1180 and 2845,1180)
    [1225, 1135, 108, false],
    [1485, 1225, 106, true],
    [2715, 1135, 108, true],
    [2975, 1225, 106, false],
  ];
  for (const [cx, cy, cw, flip] of cattailClumps) {
    groundStamps.push({
      imgKey: "lmCattailClumpMoss",
      x: cx,
      y: cy,
      w: cw,
      h: Math.round(cw * 1.11),
      flipX: flip,
      alpha: 0.95,
    });
  }

  // 4. DELICATE LILY PADS SCATTERED ORGANICALLY ACROSS THE SERENE TURQUOISE LAGOON
  const lilyClusters: Array<[number, number, number, number, boolean]> = [
    [1995, 290,  122, 0.25, false],
    [2205, 430,  114, -0.4, true],
    [1935, 825,  126, 0.65, false],
    [2275, 865,  118, -0.5, true],
    [1745, 1020, 132, 0.35, false],
    [2455, 1035, 124, -0.3, true],
    [1715, 1225, 128, 0.80, true],
    [2475, 1255, 122, -0.6, false],
    [1805, 1465, 130, 0.45, false],
    [2395, 1475, 126, -0.25, true],
    [2035, 1555, 112, 0.20, true],
    [2195, 1535, 116, -0.45, false],
    [1985, 1955, 124, 0.55, false],
    [2210, 2105, 120, -0.35, true],
  ];
  for (const [lx, ly, lw, rot, flip] of lilyClusters) {
    groundStamps.push({
      imgKey: "lmLilyPadDelicate",
      x: lx,
      y: ly,
      w: lw,
      h: Math.round(lw * 0.71),
      rotation: rot,
      flipX: flip,
      alpha: 0.94,
    });
  }

  // 5. SUNKEN MOSSY STONE ARCHWAY RUINS + ENLARGED SUBMERGED PILLARS & LANTERNS + GRAND MANGROVE TEMPLE
  groundStamps.push(
    { imgKey: "lmSunkenRuinArch",      x: 1805, y: 1090, w: 185, h: 173, flipX: false, alpha: 0.93 },
    { imgKey: "lmSunkenRuinArch",      x: 2395, y: 1090, w: 185, h: 173, flipX: true,  alpha: 0.93 },
    { imgKey: "lmSunkenPillarLantern", x: 1825, y: 1210, w: 152, h: 183, alpha: 0.96 },
    { imgKey: "lmSunkenPillarLantern", x: 2375, y: 1205, w: 148, h: 178, flipX: true, alpha: 0.96 },
    { imgKey: "lmSunkenPillarLantern", x: 1875, y: 1405, w: 146, h: 176, flipX: true, alpha: 0.95 },
    { imgKey: "lmSunkenPillarLantern", x: 2325, y: 1400, w: 148, h: 178, alpha: 0.95 },
    // Enlarged Centerpiece Sunken Mangrove-Temple Island
    { imgKey: "lmCenterMangroveTemple", x: 2100, y: 1205, w: 710, h: 650, alpha: 0.99 }
  );

  // 6. FOUR ENLARGED CORNER BOARDWALK STAIRCASE RAMPS (exact outer-curve blueprint landings!)
  groundStamps.push(
    { imgKey: "lmBoardwalkStairRamp", x: 1185, y: 580,  w: 196, h: 225, flipX: true,  alpha: 0.99 },
    { imgKey: "lmBoardwalkStairRamp", x: 3015, y: 580,  w: 196, h: 225, flipX: false, alpha: 0.99 },
    { imgKey: "lmBoardwalkStairRamp", x: 1150, y: 1748, w: 196, h: 225, flipX: true,  alpha: 0.99 },
    { imgKey: "lmBoardwalkStairRamp", x: 3050, y: 1748, w: 196, h: 225, flipX: false, alpha: 0.99 }
  );

  // 7. TWO GRAND ENLARGED HORIZONTAL ARCHED TIMBER LANTERN BRIDGES (880x370 — locked flush to oval!)
  groundStamps.push(
    { imgKey: "lmBridgeTimberLantern", x: 2100, y: 655,  w: 880, h: 370, rotation: 0, alpha: 1.0 },
    { imgKey: "lmBridgeTimberLantern", x: 2100, y: 1705, w: 880, h: 370, rotation: 0, alpha: 1.0 }
  );

  // 8. FOUR ENLARGED EXCLUSIVE ECOLOGICAL JUNGLE HABITATS (1:1 synced with data.ts NEUTRAL_CAMPS!)
  groundStamps.push(
    { imgKey: "lmHabitatCrabTidepool",    x: 1380, y: 950,  w: 620, h: 423, alpha: 0.99 }, // 1. NW Luminous Fen Crab Tidepool
    { imgKey: "lmHabitatGolemDolmen",     x: 1380, y: 1410, w: 600, h: 424, alpha: 0.99 }, // 2. SW Peat Moss Golem Dolmen Ring
    { imgKey: "lmHabitatStagGlade",       x: 2820, y: 950,  w: 600, h: 525, alpha: 0.99 }, // 3. NE Whispering Marsh Stag Glade
    { imgKey: "lmHabitatBeetleMushrooms", x: 2820, y: 1410, w: 625, h: 469, alpha: 0.99 }  // 4. SE Glowcap Amber Beetle Hollow
  );

  // 9. SUBTLE TOWER PLINTHS & ENLARGED WARM BRASS BOARDWALK LANTERN POSTS
  for (const [tx, ty] of [
    [1120, 690], [1620, 690], [1120, 1670], [1620, 1670],
    [2580, 690], [3080, 690], [2580, 1670], [3080, 1670],
  ]) {
    groundStamps.push({ imgKey: "legoSylvanCampShrineRing", x: tx, y: ty, w: 136, h: 108, alpha: 0.28 });
  }
  const lanternPosts: Array<[number, number, boolean]> = [
    [975,  690,  false],
    [1725, 565,  false],
    [2475, 565,  true],
    [3225, 690,  true],
    [975,  1670, false],
    [1725, 1785, false],
    [2475, 1785, true],
    [3225, 1670, true],
    [785,  880,  false],
    [785,  1480, false],
  ];
  for (const [lx, ly, flip] of lanternPosts) {
    groundStamps.push({
      imgKey: "lmBoardwalkLanternPost",
      x: lx,
      y: ly,
      w: 62,
      h: 158,
      flipX: flip,
      alpha: 0.99,
    });
  }

  // 10. STEALTH REED THICKETS (1:1 synced with data.ts BUSHES using exclusive glowing marsh reeds)
  for (const [bx, by] of [
    [1180, 575], [1640, 575], [2560, 575], [3020, 575],
    [1180, 1785], [1640, 1785], [2560, 1785], [3020, 1785],
    [1160, 1180], [1580, 1040], [1580, 1320], [2620, 1040], [2620, 1320], [3040, 1180],
  ]) {
    groundStamps.push({
      imgKey: "lmShoreReedsGlow",
      x: bx,
      y: by,
      w: 160,
      h: 160,
      flipX: (bx + by) % 2 === 0,
      alpha: 0.94,
    });
  }

  // 10B. SWAMP FERN & MOSSY BOULDER TUFTS grounding outer boardwalk edges & corners
  const fernRocks: Array<[number, number, number, boolean]> = [
    [405,  625, 175, false],
    [420, 1750, 180, true],
    [1355, 455, 165, false],
    [1645, 420, 155, true],
    [2560, 420, 155, false],
    [2845, 455, 165, true],
    [1355, 1915, 165, true],
    [1645, 1955, 155, false],
    [2560, 1955, 155, true],
    [2845, 1915, 165, false],
  ];
  for (const [fx, fy, fw, flip] of fernRocks) {
    groundStamps.push({
      imgKey: "lmSwampFernRock",
      x: fx,
      y: fy,
      w: fw,
      h: Math.round(fw * 0.68),
      flipX: flip,
      alpha: 0.95,
    });
  }

  // 11. VARIED ORGANIC PERIMETER FOREST (Bald Cypress, Weeping Willow-Cypress, East Twilight Cypress & Crystal Root Trees)
  const variedPerimeterTrees: Array<[string, number, number, number, boolean]> = [
    // Top-West sunlit cypress & weeping willow grove
    ["lmBaldCypressPerimeter",   195,  295, 465, false],
    ["lmCypressCanopyVariantB",  475,  235, 385, true],
    ["lmBaldCypressPerimeter",  1110,  230, 390, false],
    ["lmCypressCanopyVariantB", 1465,  255, 370, false],
    ["lmBaldCypressPerimeter",  1745,  220, 345, true],
    // Top-East misty willow -> twilight cypress transition
    ["lmCypressCanopyVariantB", 2480,  235, 365, true],
    ["lmEastTwilightCypress",   2845,  250, 390, false],
    ["lmEastTwilightCypress",   3235,  230, 375, true],
    ["lmEastTwilightCypress",   3660,  265, 440, false],
    // Bottom-West sunlit cypress & weeping willow grove
    ["lmBaldCypressPerimeter",   215, 2070, 460, true],
    ["lmCypressCanopyVariantB",  510, 2120, 375, false],
    ["lmCypressCanopyVariantB", 1125, 2125, 385, true],
    ["lmBaldCypressPerimeter",  1495, 2100, 380, false],
    ["lmCypressCanopyVariantB", 1765, 2140, 345, false],
    // Bottom-East misty willow -> twilight cypress transition
    ["lmCypressCanopyVariantB", 2465, 2125, 360, false],
    ["lmEastTwilightCypress",   2840, 2110, 390, true],
    ["lmEastTwilightCypress",   3230, 2120, 380, false],
    ["lmEastTwilightCypress",   3640, 2090, 430, true],
  ];
  for (const [key, cx, cy, size, flip] of variedPerimeterTrees) {
    groundStamps.push({
      imgKey: key,
      x: cx,
      y: cy,
      w: size,
      h: Math.round(size * 1.10),
      flipX: flip,
      alpha: 0.97,
    });
  }

  // NE & SE Twisted Twilight Crystal Root Trees & Ridges (far East perimeter)
  const twilightRidges: Array<[string, number, number, number, boolean]> = [
    ["lmTwilightRootRidge",    3985,  330, 475, false],
    ["lmEastCrystalRootTree",  4045,  560, 360, false],
    ["lmEastCrystalRootTree",  3865,  445, 285, true],
    ["lmEastCrystalRootTree",  3875, 1915, 295, false],
    ["lmTwilightRootRidge",    3990, 2035, 480, true],
    ["lmEastCrystalRootTree",  4045, 1805, 365, true],
  ];
  for (const [key, rx, ry, size, flip] of twilightRidges) {
    groundStamps.push({
      imgKey: key,
      x: rx,
      y: ry,
      w: size,
      h: Math.round(size * 0.95),
      flipX: flip,
      alpha: 0.98,
    });
  }

  _cached = { groundStamps, props };
  return _cached;
}
