/**
 * Royal Causeway · Imperial Elegance [Preview] — Bespoke Architectural Blueprint (v8.6.0, 3840x1646, 1-Lane)
 * Non-destructive preview map alongside untouched `royal_causeway_modular`:
 * - West Royal Sanctuary Citadel (`SANCTUARY_CITADEL_WHOLE.webp`, drawn in overlayRenderer.ts at Z=1.5)
 *   aligned to HEART (503, 840) & Botanical Atelier SHOP_ZONE (758, 639).
 * - East Royal Obsidian Citadel (`RC_VOID_CITADEL_WHOLE.webp`, drawn in overlayRenderer.ts at Z=1.5b)
 *   aligned to RIFT (3500, 840) over radiating amethyst void fissures.
 * - Monumental Arched White-Marble Imperial Lotus Bridge (`LEGO_RC_IMPERIAL_BRIDGE_WHOLE.webp`) spanning
 *   the smooth organic diagonal turquoise koi-river at x=2040..2700, y=840.
 * - Split West ivory-limestone boulevard (balustrades, hedges, gold lotus braziers) -> East twilight
 *   slate-obsidian causeway (cracked obsidian parapets with violet braziers).
 * - 1:1 gameplay parity with `royal_causeway_modular`: 4 towers (1220, 1660, 2320, 2820 at y=840),
 *   4 stealth fern thickets (1620/1980, 635/1045), 4 neutral camp shrine rings, and NE Ancient Rune Shrine.
 */

import { pushBotanicalGrove, type PlacedProp } from "./mapProps";
import type { LegoGroundStamp } from "./legoBuilder";
import type { MapLegoAssembly } from "./royalCausewayLegoBlueprint";

let _cached: MapLegoAssembly | null = null;

export function getRoyalCausewayEleganceAssembly(): MapLegoAssembly {
  if (_cached) return _cached;

  const groundStamps: LegoGroundStamp[] = [];
  const props: PlacedProp[] = [];
  let seq = 0;
  const pid = (prefix: string) => `rce_${prefix}_${++seq}`;

  // 1. RADIATING AMETHYST VOID FISSURES UNDER EAST ROYAL OBSIDIAN CITADEL (RIFT at 3500, 840)
  groundStamps.push({
    imgKey: "decalCitadelVoidFissures",
    x: 3480,
    y: 840,
    w: 1080,
    h: 980,
    alpha: 0.90,
  });

  // 2. CEREMONIAL TOWER MEDALLIONS (Allied 1220/1660 gold lotus, Enemy 2320/2820 subtle obsidian plinth)
  groundStamps.push(
    { imgKey: "legoMedallionGoldLotus", x: 1220, y: 840, w: 172, h: 172, alpha: 0.68 },
    { imgKey: "legoMedallionGoldLotus", x: 1660, y: 840, w: 172, h: 172, alpha: 0.68 },
    { imgKey: "legoMedallionGoldLotus", x: 1440, y: 840, w: 138, h: 138, alpha: 0.48 },
    { imgKey: "legoJunglePadStone", x: 2320, y: 840, w: 158, h: 158, alpha: 0.35 },
    { imgKey: "legoJunglePadStone", x: 2820, y: 840, w: 158, h: 158, alpha: 0.35 }
  );

  // 3. DIAGONAL RIVER RAPIDS & MONUMENTAL ARCHED IMPERIAL LOTUS BRIDGE (x: 2040..2700, y: 840)
  groundStamps.push(
    { imgKey: "legoRapidsWaterfall", x: 1620, y: 215, w: 420, h: 255, rotation: 0.38, alpha: 0.90 },
    { imgKey: "legoRapidsWaterfall", x: 2630, y: 1465, w: 440, h: 265, rotation: 0.32, alpha: 0.90 },
    { imgKey: "legoRcImperialBridgeWhole", x: 2335, y: 844, w: 770, h: 358, alpha: 1.0 }
  );

  // 4. WEST GRAND BOULEVARD BALUSTRADES, TRIMMED HEDGES & GOLDEN LOTUS BRAZIERS
  props.push(
    { id: pid("bal_n1"), kind: "lego_balustrade_h", x: 1185, y: 722, scale: 0.72 },
    { id: pid("bal_n2"), kind: "lego_balustrade_h", x: 1425, y: 722, scale: 0.72 },
    { id: pid("bal_s1"), kind: "lego_balustrade_h", x: 1185, y: 974, scale: 0.72 },
    { id: pid("bal_s2"), kind: "lego_balustrade_h", x: 1425, y: 974, scale: 0.72 }
  );
  for (const hx of [1775]) {
    props.push(
      { id: pid("hedge_n"), kind: "lego_hedge_trim_h", x: hx, y: 726, scale: 0.74 },
      { id: pid("hedge_s"), kind: "lego_hedge_trim_h", x: hx, y: 970, scale: 0.74 }
    );
  }
  for (const [bx, by] of [
    [1045, 728], [1545, 726], [1895, 726],
    [1045, 972], [1545, 972], [1895, 972],
  ] as Array<[number, number]>) {
    props.push({ id: pid("brazier"), kind: "lego_brazier_gold_pillar", x: bx, y: by, scale: 0.80 });
  }

  // 5. EAST TWILIGHT CAUSEWAY OBSIDIAN PARAPETS WITH VIOLET BRAZIERS (Mirroring West balustrades!)
  props.push(
    { id: pid("vpar_n1"), kind: "lego_rc_void_parapet_h", x: 2800, y: 722, scale: 0.76 },
    { id: pid("vpar_n2"), kind: "lego_rc_void_parapet_h", x: 3040, y: 722, scale: 0.76, flipX: true },
    { id: pid("vpar_s1"), kind: "lego_rc_void_parapet_h", x: 2800, y: 974, scale: 0.76 },
    { id: pid("vpar_s2"), kind: "lego_rc_void_parapet_h", x: 3040, y: 974, scale: 0.76, flipX: true }
  );

  // 6. NE ANCIENT GLOWING CYAN RUNE SHRINE (2445, 420) + FOUR JUNGLE CAMP SHRINE RINGS + RELIC BOSS PAD
  props.push({ id: pid("rune_shrine_ne"), kind: "prop_rc_rune_shrine_ne", x: 2445, y: 405, scale: 0.94 });
  for (const [cx, cy] of [
    [1600, 455],  // Crystal Dew Crab
    [1260, 1245], // Mossy Stone Golem
    [1690, 1365], // Forest Spirit Deer
    [2200, 1255], // Gold Chest Beetle
  ]) {
    groundStamps.push({ imgKey: "legoSylvanCampShrineRing", x: cx, y: cy, w: 225, h: 225, alpha: 0.90 });
  }
  groundStamps.push({ imgKey: "legoJunglePadStone", x: 1920, y: 1355, w: 220, h: 220, alpha: 0.82 });

  // 7. FOUR LUSH STEALTH AMBUSH FERN THICKETS (1:1 with data.ts BUSHES!)
  for (const [bx, by, flip] of [
    [1620, 635, false],
    [1620, 1045, true],
    [1980, 635, true],
    [1980, 1045, false],
  ] as Array<[number, number, boolean]>) {
    props.push({ id: pid("stealth_fern"), kind: "lego_sylvan_fern_stealth_thicket", x: bx, y: by, scale: 0.98, flipX: flip });
  }

  // 8. ENCLOSING NW/SW CLIFF WATERFALLS + MIRROR-PAIRED CURVED PERIMETER WALLS
  props.push(
    { id: pid("cliff_wf_nw"), kind: "lego_sylvan_cliff_waterfall", x: 235, y: 205, scale: 0.94, flipX: false },
    { id: pid("cliff_wf_sw"), kind: "lego_sylvan_cliff_waterfall", x: 235, y: 1455, scale: 0.94, flipX: true }
  );
  // Mirror-paired West curved sunlit garden walls (NW & SW)
  props.push(
    { id: pid("wall_w_n1"), kind: "lego_sylvan_perimeter_wall", x: 760, y: 135, scale: 0.94, flipX: true },
    { id: pid("wall_w_s1"), kind: "lego_sylvan_perimeter_wall", x: 780, y: 1735, scale: 0.94, flipX: false },
    { id: pid("wall_w_s2"), kind: "lego_sylvan_perimeter_wall", x: 1380, y: 1735, scale: 0.94, flipX: true }
  );
  // Mirror-paired East curved obsidian ramparts (NE & SE)
  props.push(
    { id: pid("wall_e_n1"), kind: "lego_void_perimeter_wall", x: 2940, y: 112, scale: 0.96, flipX: true },
    { id: pid("wall_e_n2"), kind: "lego_void_perimeter_wall", x: 3500, y: 112, scale: 0.96, flipX: false },
    { id: pid("wall_e_s1"), kind: "lego_void_perimeter_wall", x: 2960, y: 1720, scale: 0.96, flipX: false },
    { id: pid("wall_e_s2"), kind: "lego_void_perimeter_wall", x: 3500, y: 1720, scale: 0.96, flipX: true }
  );

  // 9. RIVERBANK WEEPING WILLOWS & BOTANICAL GROVES (West sunlit gardens)
  props.push(
    { id: pid("willow_n"), kind: "prop_weeping_willow_river", x: 1975, y: 220, scale: 0.90, flipX: false },
    { id: pid("willow_s"), kind: "prop_weeping_willow_river", x: 2450, y: 1455, scale: 0.90, flipX: true }
  );
  pushBotanicalGrove(props, pid, 470, 245, [
    { dx: -55, dy: 28, kind: "cypress_tall", scale: 0.96 },
    { dx: 35, dy: -22, kind: "sakura_tree_b", scale: 0.88, flipX: true },
    { dx: 120, dy: 26, kind: "short_shrub_bloom", scale: 0.86 },
  ]);
  pushBotanicalGrove(props, pid, 460, 1410, [
    { dx: -60, dy: -22, kind: "cypress_tall", scale: 0.96, flipX: true },
    { dx: 32, dy: 24, kind: "sakura_tree_b", scale: 0.88 },
    { dx: 125, dy: -18, kind: "short_shrub_bloom", scale: 0.86, flipX: true },
  ]);
  pushBotanicalGrove(props, pid, 1185, 290, [
    { dx: -65, dy: 18, kind: "canopy_giant", scale: 0.98 },
    { dx: 55, dy: -18, kind: "cypress_tall", scale: 0.92, flipX: true },
    { dx: 20, dy: 48, kind: "short_shrub_bloom", scale: 0.82 },
  ]);
  pushBotanicalGrove(props, pid, 980, 1345, [
    { dx: -50, dy: 16, kind: "canopy_giant", scale: 0.96, flipX: true },
    { dx: 62, dy: -20, kind: "pine_tree", scale: 0.90 },
    { dx: 18, dy: 46, kind: "short_shrub_bloom", scale: 0.84 },
  ]);

  // 10. EASTERN OBSIDIAN FLANKS: GNARLED THORN-TREES & AMETHYST CRYSTAL CLUSTERS
  for (const [x, y, kind, sc, flipX] of [
    [2820, 345, "prop_void_thorn_tree", 0.96, false],
    [3210, 320, "prop_void_thorn_tree", 1.02, true],
    [3640, 345, "prop_void_thorn_tree", 0.94, false],
    [2860, 1345, "prop_void_thorn_tree", 0.96, true],
    [3220, 1370, "prop_void_thorn_tree", 1.02, false],
    [3640, 1345, "prop_void_thorn_tree", 0.94, true],
  ] as Array<[number, number, PlacedProp["kind"], number, boolean]>) {
    props.push({ id: pid("evtree"), kind, x, y, scale: sc, flipX });
  }
  for (const [cx, cy] of [[2980, 520], [3120, 1180], [3440, 395], [3440, 1295]]) {
    props.push({ id: pid("vcrystal"), kind: "crystal_cluster", x: cx, y: cy, scale: 0.88 });
  }

  _cached = { groundStamps, props };
  return _cached;
}
