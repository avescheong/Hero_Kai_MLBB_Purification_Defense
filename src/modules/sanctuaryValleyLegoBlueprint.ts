/**
 * Sanctuary Valley — Modular 9-Slice Lego Blueprint (v7.8.0 Cinema Polish, 5120x2880, 2-Lane)
 * Commercial-grade polish matching ref_sanctuary_valley.png:
 * - Fixed rotated ±1.4 rad mud-slug dirt patches overlapping the Sanctuary Golem pad
 * - Rich layered Sanctuary woodland canopy, sakura accents, mossy boulders & organic stealth bushes
 * - Clean Grand Atelier Courtyard, Curved Colonnade, Terrace Balcony & Twin Arched Lotus Bridges
 */

import type { PlacedProp } from "./mapProps";
import { buildLegoBridge, buildLegoWallRun, type LegoGroundStamp } from "./legoBuilder";
import type { MapLegoAssembly } from "./royalCausewayLegoBlueprint";

let _cached: MapLegoAssembly | null = null;

export function getSanctuaryValleyLegoAssembly(): MapLegoAssembly {
  if (_cached) return _cached;

  const groundStamps: LegoGroundStamp[] = [];
  const props: PlacedProp[] = [];
  let seq = 0;
  const pid = (prefix: string) => `sv_${prefix}_${++seq}`;

  // 1. WEST SANCTUARY FOUNTAIN PLAZA & GRAND ATELIER COURTYARD (v7.7.0 / v7.8.0 Polished)
  groundStamps.push({
    imgKey: "legoAtelierCourtyardFloor",
    x: 860,
    y: 1120,
    w: 720,
    h: 420,
  });
  groundStamps.push({
    imgKey: "legoPlazaMarbleCurved",
    x: 680,
    y: 1440,
    w: 640,
    h: 860,
  });
  props.push({
    id: pid("colonnade_nw"),
    kind: "lego_colonnade_arch_nw",
    x: 525,
    y: 1065,
    scale: 1.02,
  });
  props.push({
    id: pid("fountain_w"),
    kind: "lego_fountain_wall_w",
    x: 292,
    y: 1440,
    scale: 1.14,
  });
  props.push({
    id: pid("balcony_sw"),
    kind: "lego_terrace_balcony_sw",
    x: 525,
    y: 1850,
    scale: 1.0,
  });

  // 45-deg diagonal marble balustrade arms branching from West Plaza to Top (y=760) & Bot (y=2120)
  props.push(
    { id: pid("bal_diag_n1"), kind: "lego_balustrade_diag", x: 1040, y: 920, scale: 0.85 },
    { id: pid("bal_diag_n2"), kind: "lego_balustrade_diag", x: 1120, y: 1120, scale: 0.72 },
    { id: pid("bal_diag_s1"), kind: "lego_balustrade_diag", x: 1040, y: 1960, scale: 0.85, flipX: true },
    { id: pid("bal_diag_s2"), kind: "lego_balustrade_diag", x: 1120, y: 1760, scale: 0.72, flipX: true }
  );

  // Horizontal marble balustrades & trimmed hedges lining Top Lane (y=760) & Bot Lane (y=2120)
  for (const ly of [760, 2120]) {
    const isTop = ly < 1440;
    const outerY = isTop ? ly - 130 : ly + 130;
    const innerY = isTop ? ly + 130 : ly - 130;
    for (const bx of [1360, 1620]) {
      props.push({ id: pid("bal_lane"), kind: "lego_balustrade_h", x: bx, y: outerY, scale: 0.75 });
    }
    for (const hx of [1960, 2140]) {
      props.push({ id: pid("hedge_out"), kind: "lego_hedge_trim_h", x: hx, y: outerY + (isTop ? 12 : -12), scale: 0.74 });
      props.push({ id: pid("hedge_in"), kind: "lego_hedge_trim_h", x: hx, y: innerY, scale: 0.74 });
    }
    // Golden lotus fire-bowl pillars at lane junctions & bridge entries (grounded shadow)
    for (const px of [1810, 2235, 2885]) {
      props.push({ id: pid("brazier_n"), kind: "lego_brazier_gold_pillar", x: px, y: ly - 126, scale: 0.82 });
      props.push({ id: pid("brazier_s"), kind: "lego_brazier_gold_pillar", x: px, y: ly + 126, scale: 0.82 });
    }
  }

  // 2. VERTICAL TURQUOISE RIVER RAPIDS & GLOWING CENTRAL ISLAND POOL (2560, 1440)
  groundStamps.push({ imgKey: "legoRapidsWaterfall", x: 2560, y: 340, w: 500, h: 310 });
  groundStamps.push({ imgKey: "legoRapidsWaterfall", x: 2560, y: 2540, w: 500, h: 310 });

  // Central Colossus Island glowing turquoise spring basin (matches terrain.ts COLOSSUS_PIT 2560, 1440)
  groundStamps.push({
    imgKey: "legoIslandPoolCenter",
    x: 2560,
    y: 1440,
    w: 620,
    h: 620,
  });

  // Riverbank cliffs along west & east river edges
  for (const by of [240, 1080, 1800, 2640]) {
    groundStamps.push({ imgKey: "legoBankSanctuary", x: 2305, y: by, w: 170, h: 240, rotation: Math.PI / 2 });
    groundStamps.push({ imgKey: "legoBankVoid", x: 2815, y: by, w: 170, h: 240, rotation: -Math.PI / 2 });
  }

  // 3. TWIN ARCHED LOTUS BRIDGES (matches terrain.ts bridgeDecks x: 2240..2880, y=760 & y=2120)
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
    groundStamps.push({
      imgKey: "legoMedallionGoldLotus",
      x: 2560,
      y: ly,
      w: 220,
      h: 220,
      alpha: 0.92,
    });
  }

  // 4. JUNGLE CAMP STONE PADS & NATURAL GENTLE WOODLAND TRAILS (v7.8.0: zero ±1.4 rad mud-slugs!)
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
  // Stamp stone camp pads ON TOP of gentle woodland dirt trails so pads sit crisp & unobstructed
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
  groundStamps.push({
    imgKey: "legoVoidRiftFloor",
    x: 4580,
    y: 1440,
    w: 620,
    h: 620,
  });
  props.push({
    id: pid("void_gate"),
    kind: "lego_void_gatehouse_e",
    x: 4960,
    y: 1440,
    scale: 1.22,
  });
  // Twin 45-deg diagonal obsidian rampart arms converging from Top & Bot lanes to East Rift Bastion
  props.push(
    { id: pid("vramp_n1"), kind: "lego_void_rampart_diag", x: 4060, y: 980, scale: 0.95, flipX: true },
    { id: pid("vramp_n2"), kind: "lego_void_rampart_diag", x: 4220, y: 1180, scale: 0.85, flipX: true },
    { id: pid("vramp_s1"), kind: "lego_void_rampart_diag", x: 4060, y: 1900, scale: 0.95 },
    { id: pid("vramp_s2"), kind: "lego_void_rampart_diag", x: 4220, y: 1700, scale: 0.85 }
  );
  // Horizontal obsidian wall runs framing eastern approaches of Top & Bot lanes
  props.push(
    ...buildLegoWallRun({ x1: 3600, y1: 630, x2: 4020, y2: 630, theme: "void", startCorner: true, endCorner: true }),
    ...buildLegoWallRun({ x1: 3600, y1: 2250, x2: 4020, y2: 2250, theme: "void", startCorner: true, endCorner: true })
  );
  // Octagonal obsidian corner turrets with glowing purple braziers
  const voidTurrets: Array<[number, number]> = [
    [4260, 1240],
    [4260, 1640],
    [4740, 1140],
    [4740, 1740],
  ];
  for (const [x, y] of voidTurrets) {
    props.push({ id: pid("vturret"), kind: "lego_void_bastion_tower", x, y, scale: 0.82 });
  }

  // 6. COMMERCIAL-GRADE LAYERED PERIMETER & WOODLAND CANOPY (v7.8.0 Cinema Visual Polish)
  for (let x = 200; x <= 2200; x += 245) {
    const kind = (x / 245) % 3 === 0 ? "sakura_tree" : (x / 245) % 2 === 0 ? "tree" : "pine_tree";
    props.push({ id: pid("top_tree"), kind, x, y: 165, scale: 1.14 });
    props.push({ id: pid("bot_tree"), kind, x, y: 2715, scale: 1.14, flipX: true });
  }
  for (let x = 2940; x <= 4900; x += 265) {
    const kind = x >= 3550 ? "lego_void_tree_canopy" : "pine_tree";
    props.push({ id: pid("top_vtree"), kind, x, y: 170, scale: 1.14 });
    props.push({ id: pid("bot_vtree"), kind, x, y: 2710, scale: 1.14, flipX: true });
  }

  // Lush West Courtyard Framing (Sakura & Pine canopy flanking the Grand Colonnade & Balcony)
  props.push(
    { id: pid("west_sak_n1"), kind: "sakura_tree", x: 380, y: 690, scale: 1.06 },
    { id: pid("west_sak_n2"), kind: "sakura_tree_b", x: 740, y: 580, scale: 0.98, flipX: true },
    { id: pid("west_pine_n"), kind: "pine_tree", x: 1080, y: 460, scale: 1.02 },
    { id: pid("west_sak_s1"), kind: "sakura_tree", x: 380, y: 2190, scale: 1.06, flipX: true },
    { id: pid("west_sak_s2"), kind: "sakura_tree_b", x: 740, y: 2300, scale: 0.98 },
    { id: pid("west_pine_s"), kind: "pine_tree", x: 1080, y: 2420, scale: 1.02, flipX: true }
  );

  // Layered Mid-Jungle Woodland Clusters around the 4 Golem/Spirit Pads (zero empty green voids!)
  const midWoodland: Array<[number, number, "tree" | "pine_tree" | "sakura_tree_b" | "lego_void_tree_canopy", number]> = [
    [1380, 1170, "pine_tree", 1.02],
    [1460, 1320, "tree", 0.96],
    [1380, 1710, "pine_tree", 1.02],
    [1460, 1560, "tree", 0.96],
    [1940, 1080, "tree", 1.04],
    [1940, 1800, "tree", 1.04],
    [2140, 1270, "pine_tree", 0.96],
    [2140, 1610, "pine_tree", 0.96],
    [1640, 470, "sakura_tree_b", 0.98],
    [1640, 2410, "sakura_tree_b", 0.98],
    [3060, 1120, "pine_tree", 1.02],
    [3060, 1760, "pine_tree", 1.02],
    [3620, 1140, "lego_void_tree_canopy", 0.98],
    [3620, 1740, "lego_void_tree_canopy", 0.98],
    [3640, 1440, "lego_void_tree_canopy", 1.04],
  ];
  for (const [x, y, kind, sc] of midWoodland) {
    props.push({ id: pid("mid_tree"), kind, x, y, scale: sc });
  }

  // Mossy Jungle Boulders, Lotus Ponds & Organic Stealth Bushes framing the pads
  const boulders: Array<[number, number, "boulder" | "boulder_b", number]> = [
    [1480, 1030, "boulder", 0.94],
    [1480, 1850, "boulder_b", 0.94],
    [2160, 1080, "boulder_b", 0.92],
    [2160, 1800, "boulder", 0.92],
    [2960, 1080, "boulder", 0.92],
    [2960, 1800, "boulder_b", 0.92],
  ];
  for (const [bx, by, kind, sc] of boulders) {
    props.push({ id: pid("rock"), kind, x: bx, y: by, scale: sc });
  }
  props.push(
    { id: pid("pond_w"), kind: "lotus_pond", x: 1680, y: 1440, scale: 1.06 },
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
