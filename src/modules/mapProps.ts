export type PropKind =
  | "bridge"
  | "lamp"
  | "fountain"
  | "wall"
  | "tree"
  | "bush"
  | "boulder"
  | "void_spire"
  | "sakura_tree"
  | "gazebo"
  | "stone_arch"
  | "lotus_pond"
  | "banner"
  | "ruin_pillar"
  | "void_brazier"
  | "crystal_cluster";

export interface PropDef {
  imgKey: string;
  w: number;
  h: number;
  anchorY: number; // Offset from prop.y upward to center of drawn sprite
  solid: boolean;
  colliderR: number;
  vaultable?: boolean;
  stealth?: boolean;
  stealthR?: number;
  glowColor?: string;
  glowR?: number;
  shadowRx: number;
  shadowRy: number;
}

export interface PlacedProp {
  id: string;
  kind: PropKind;
  x: number;
  y: number;
  scale?: number;
  flipX?: boolean;
}

export const PROP_CATALOG: Record<PropKind, PropDef> = {
  bridge: {
    imgKey: "propBridge",
    w: 156,
    h: 145,
    anchorY: 42,
    solid: true,
    colliderR: 34,
    vaultable: true,
    shadowRx: 52,
    shadowRy: 16,
  },
  lamp: {
    imgKey: "propLamp",
    w: 58,
    h: 124,
    anchorY: 56,
    solid: true,
    colliderR: 18,
    glowColor: "rgba(253, 224, 71, 0.24)",
    glowR: 96,
    shadowRx: 20,
    shadowRy: 9,
  },
  fountain: {
    imgKey: "propFountain",
    w: 176,
    h: 172,
    anchorY: 54,
    solid: true,
    colliderR: 62,
    glowColor: "rgba(56, 189, 248, 0.22)",
    glowR: 132,
    shadowRx: 74,
    shadowRy: 28,
  },
  wall: {
    imgKey: "propWall",
    w: 148,
    h: 144,
    anchorY: 50,
    solid: true,
    colliderR: 48,
    shadowRx: 58,
    shadowRy: 22,
  },
  tree: {
    imgKey: "propTree",
    w: 154,
    h: 164,
    anchorY: 66,
    solid: true,
    colliderR: 28,
    shadowRx: 54,
    shadowRy: 20,
  },
  bush: {
    imgKey: "propBush",
    w: 112,
    h: 84,
    anchorY: 22,
    solid: false,
    colliderR: 0,
    stealth: true,
    stealthR: 48,
    shadowRx: 44,
    shadowRy: 16,
  },
  boulder: {
    imgKey: "propBoulder",
    w: 138,
    h: 112,
    anchorY: 32,
    solid: true,
    colliderR: 44,
    vaultable: true,
    shadowRx: 54,
    shadowRy: 20,
  },
  void_spire: {
    imgKey: "propVoidSpire",
    w: 148,
    h: 146,
    anchorY: 56,
    solid: true,
    colliderR: 38,
    glowColor: "rgba(192, 132, 252, 0.22)",
    glowR: 105,
    shadowRx: 50,
    shadowRy: 19,
  },
  sakura_tree: {
    imgKey: "propSakuraTree",
    w: 162,
    h: 168,
    anchorY: 66,
    solid: true,
    colliderR: 28,
    glowColor: "rgba(251, 182, 206, 0.16)",
    glowR: 112,
    shadowRx: 56,
    shadowRy: 20,
  },
  gazebo: {
    imgKey: "propGazebo",
    w: 192,
    h: 196,
    anchorY: 68,
    solid: true,
    colliderR: 64,
    glowColor: "rgba(253, 224, 71, 0.18)",
    glowR: 136,
    shadowRx: 78,
    shadowRy: 28,
  },
  stone_arch: {
    imgKey: "propStoneArch",
    w: 174,
    h: 170,
    anchorY: 62,
    solid: false,
    colliderR: 0,
    shadowRx: 66,
    shadowRy: 20,
  },
  lotus_pond: {
    imgKey: "propLotusPond",
    w: 146,
    h: 122,
    anchorY: 22,
    solid: false,
    colliderR: 0,
    glowColor: "rgba(110, 231, 183, 0.18)",
    glowR: 105,
    shadowRx: 60,
    shadowRy: 22,
  },
  banner: {
    imgKey: "propBanner",
    w: 66,
    h: 138,
    anchorY: 62,
    solid: true,
    colliderR: 16,
    shadowRx: 22,
    shadowRy: 9,
  },
  ruin_pillar: {
    imgKey: "propRuinPillar",
    w: 98,
    h: 146,
    anchorY: 56,
    solid: true,
    colliderR: 30,
    vaultable: true,
    shadowRx: 38,
    shadowRy: 16,
  },
  void_brazier: {
    imgKey: "propVoidBrazier",
    w: 84,
    h: 128,
    anchorY: 48,
    solid: true,
    colliderR: 24,
    glowColor: "rgba(192, 132, 252, 0.28)",
    glowR: 108,
    shadowRx: 32,
    shadowRy: 14,
  },
  crystal_cluster: {
    imgKey: "propCrystalCluster",
    w: 112,
    h: 122,
    anchorY: 40,
    solid: true,
    colliderR: 32,
    vaultable: true,
    glowColor: "rgba(56, 189, 248, 0.26)",
    glowR: 116,
    shadowRx: 44,
    shadowRy: 18,
  },
};

/* === DATA-DRIVEN MODULAR MAP BLUEPRINTS (Easy to author new maps via JSON!) === */
export const MAP_PROP_LAYOUTS: Record<string, PlacedProp[]> = {
  royal_causeway: [
    // Sanctuary Base Fountain Landmark (behind spawn plaza, solid collider!)
    { id: "rc_fountain", kind: "fountain", x: 350, y: 690, scale: 1.0 },
    // Lane Sanctuary Lantern Lamps
    { id: "rc_lamp_1", kind: "lamp", x: 1020, y: 720 },
    { id: "rc_lamp_2", kind: "lamp", x: 1020, y: 1015 },
    { id: "rc_lamp_3", kind: "lamp", x: 1580, y: 720 },
    { id: "rc_lamp_4", kind: "lamp", x: 1580, y: 1015 },
    { id: "rc_lamp_5", kind: "lamp", x: 2010, y: 700 },
    { id: "rc_lamp_6", kind: "lamp", x: 2010, y: 1030 },
    // Ornate Lotus Bridge Balustrades framing the river crossing
    { id: "rc_bridge_n", kind: "bridge", x: 2370, y: 706, scale: 1.05 },
    { id: "rc_bridge_s", kind: "bridge", x: 2370, y: 1002, scale: 1.05 },
    // Sunlit Ancient Sanctuary Trees (solid trunks creating tactical jungle lanes)
    { id: "rc_tree_1", kind: "tree", x: 760, y: 420, scale: 1.05 },
    { id: "rc_tree_2", kind: "tree", x: 1180, y: 460, scale: 0.96 },
    { id: "rc_tree_3", kind: "tree", x: 1460, y: 510, scale: 1.08, flipX: true },
    { id: "rc_tree_4", kind: "tree", x: 960, y: 1240, scale: 1.05 },
    { id: "rc_tree_5", kind: "tree", x: 1440, y: 1310, scale: 1.12, flipX: true },
    { id: "rc_tree_6", kind: "tree", x: 1860, y: 1210, scale: 0.98 },
    // Riverbank Mossy Boulders (vaultable via Hero Kai S2 Dash!)
    { id: "rc_rock_1", kind: "boulder", x: 1760, y: 635, scale: 0.92 },
    { id: "rc_rock_2", kind: "boulder", x: 1960, y: 1140, scale: 0.95, flipX: true },
    { id: "rc_rock_3", kind: "boulder", x: 2150, y: 465, scale: 1.0 },
    { id: "rc_rock_4", kind: "boulder", x: 2680, y: 1250, scale: 1.02, flipX: true },
    // Interactive Stealth Bushes (auto-grant bush stealth!)
    { id: "rc_bush_1", kind: "bush", x: 1320, y: 685 },
    { id: "rc_bush_2", kind: "bush", x: 1320, y: 1055, flipX: true },
    { id: "rc_bush_3", kind: "bush", x: 1880, y: 660 },
    { id: "rc_bush_4", kind: "bush", x: 2770, y: 680, flipX: true },
    { id: "rc_bush_5", kind: "bush", x: 2770, y: 1045 },
    // Enemy Void Bastion Walls & Crystalline Spires (solid defensive structures!)
    { id: "rc_wall_1", kind: "wall", x: 2880, y: 540, scale: 1.0 },
    { id: "rc_wall_2", kind: "wall", x: 2880, y: 1165, scale: 1.0, flipX: true },
    { id: "rc_wall_3", kind: "wall", x: 3320, y: 510, scale: 1.08 },
    { id: "rc_wall_4", kind: "wall", x: 3320, y: 1200, scale: 1.08, flipX: true },
    { id: "rc_spire_1", kind: "void_spire", x: 3060, y: 390, scale: 1.0 },
    { id: "rc_spire_2", kind: "void_spire", x: 3120, y: 1340, scale: 1.05, flipX: true },
    // v7.2.1 Variety Pack: Sakura Trees, Jade Gazebo, Archway, Lotus Pond, Banners, Ruins, Void Braziers & Mana Crystals
    { id: "rc_sakura_1", kind: "sakura_tree", x: 640, y: 520, scale: 1.05 },
    { id: "rc_sakura_2", kind: "sakura_tree", x: 640, y: 1185, scale: 1.02, flipX: true },
    { id: "rc_gazebo_1", kind: "gazebo", x: 540, y: 310, scale: 0.96 },
    { id: "rc_arch_1", kind: "stone_arch", x: 920, y: 860, scale: 1.04 },
    { id: "rc_pond_1", kind: "lotus_pond", x: 1580, y: 420, scale: 1.0 },
    { id: "rc_pond_2", kind: "lotus_pond", x: 1700, y: 1410, scale: 0.96, flipX: true },
    { id: "rc_banner_1", kind: "banner", x: 1290, y: 725 },
    { id: "rc_banner_2", kind: "banner", x: 1290, y: 1010, flipX: true },
    { id: "rc_ruin_1", kind: "ruin_pillar", x: 1640, y: 1180, scale: 0.95 },
    { id: "rc_ruin_2", kind: "ruin_pillar", x: 2560, y: 540, scale: 0.92, flipX: true },
    { id: "rc_brazier_1", kind: "void_brazier", x: 2740, y: 725 },
    { id: "rc_brazier_2", kind: "void_brazier", x: 2740, y: 1005 },
    { id: "rc_brazier_3", kind: "void_brazier", x: 3180, y: 715 },
    { id: "rc_brazier_4", kind: "void_brazier", x: 3180, y: 1015 },
    { id: "rc_crystal_1", kind: "crystal_cluster", x: 2230, y: 340, scale: 1.0 },
    { id: "rc_crystal_2", kind: "crystal_cluster", x: 2490, y: 1360, scale: 1.05, flipX: true },
  ],
  sanctuary_valley: [
    // Sanctuary Base Fountain
    { id: "sv_fountain", kind: "fountain", x: 420, y: 1440, scale: 1.15 },
    // North & South Lane Lantern Lamps
    { id: "sv_lamp_n1", kind: "lamp", x: 1320, y: 610 },
    { id: "sv_lamp_n2", kind: "lamp", x: 2180, y: 610 },
    { id: "sv_lamp_s1", kind: "lamp", x: 1320, y: 2270 },
    { id: "sv_lamp_s2", kind: "lamp", x: 2180, y: 2270 },
    // North & South Bridges
    { id: "sv_bridge_nn", kind: "bridge", x: 2560, y: 620, scale: 1.05 },
    { id: "sv_bridge_ns", kind: "bridge", x: 2560, y: 900, scale: 1.05 },
    { id: "sv_bridge_sn", kind: "bridge", x: 2560, y: 1980, scale: 1.05 },
    { id: "sv_bridge_ss", kind: "bridge", x: 2560, y: 2260, scale: 1.05 },
    // Mid-Jungle Trees & Boulders (locks center corridor into tactical paths)
    { id: "sv_tree_1", kind: "tree", x: 1420, y: 1180, scale: 1.08 },
    { id: "sv_tree_2", kind: "tree", x: 1420, y: 1700, scale: 1.08, flipX: true },
    { id: "sv_tree_3", kind: "tree", x: 1960, y: 1220, scale: 1.0 },
    { id: "sv_tree_4", kind: "tree", x: 1960, y: 1660, scale: 1.0, flipX: true },
    { id: "sv_rock_1", kind: "boulder", x: 2240, y: 1220, scale: 1.0 },
    { id: "sv_rock_2", kind: "boulder", x: 2240, y: 1660, scale: 1.0, flipX: true },
    { id: "sv_rock_3", kind: "boulder", x: 2880, y: 1220, scale: 1.0 },
    { id: "sv_rock_4", kind: "boulder", x: 2880, y: 1660, scale: 1.0, flipX: true },
    // Jungle Stealth Bushes
    { id: "sv_bush_1", kind: "bush", x: 1740, y: 940 },
    { id: "sv_bush_2", kind: "bush", x: 1740, y: 1940, flipX: true },
    { id: "sv_bush_3", kind: "bush", x: 3320, y: 940 },
    { id: "sv_bush_4", kind: "bush", x: 3320, y: 1940, flipX: true },
    // Enemy Void Bastion Fortifications
    { id: "sv_wall_1", kind: "wall", x: 3960, y: 1060, scale: 1.08 },
    { id: "sv_wall_2", kind: "wall", x: 3960, y: 1820, scale: 1.08, flipX: true },
    { id: "sv_spire_1", kind: "void_spire", x: 3640, y: 1240, scale: 1.05 },
    { id: "sv_spire_2", kind: "void_spire", x: 3640, y: 1640, scale: 1.05, flipX: true },
    // v7.2.1 Variety Pack on Sanctuary Valley
    { id: "sv_sakura_1", kind: "sakura_tree", x: 740, y: 940, scale: 1.08 },
    { id: "sv_sakura_2", kind: "sakura_tree", x: 740, y: 1940, scale: 1.08, flipX: true },
    { id: "sv_gazebo_1", kind: "gazebo", x: 520, y: 1040, scale: 1.0 },
    { id: "sv_arch_n", kind: "stone_arch", x: 1060, y: 760, scale: 1.02 },
    { id: "sv_arch_s", kind: "stone_arch", x: 1060, y: 2120, scale: 1.02 },
    { id: "sv_pond_1", kind: "lotus_pond", x: 1700, y: 1440, scale: 1.12 },
    { id: "sv_banner_1", kind: "banner", x: 1760, y: 615 },
    { id: "sv_banner_2", kind: "banner", x: 1760, y: 2265, flipX: true },
    { id: "sv_ruin_1", kind: "ruin_pillar", x: 2560, y: 1020, scale: 0.96 },
    { id: "sv_ruin_2", kind: "ruin_pillar", x: 2560, y: 1860, scale: 0.96, flipX: true },
    { id: "sv_brazier_1", kind: "void_brazier", x: 3420, y: 625 },
    { id: "sv_brazier_2", kind: "void_brazier", x: 3420, y: 2255 },
    { id: "sv_crystal_1", kind: "crystal_cluster", x: 2560, y: 420, scale: 1.05 },
    { id: "sv_crystal_2", kind: "crystal_cluster", x: 2560, y: 2460, scale: 1.05, flipX: true },
  ],
  sakura_lotus_shrine: [
    // Western Sanctuary Courtyard (Sakura groves, Jade Gazebos, Stone Archways, Fountain, Banners, Lamps)
    { id: "sl_gazebo_n", kind: "gazebo", x: 460, y: 260, scale: 0.96 },
    { id: "sl_gazebo_s", kind: "gazebo", x: 460, y: 1900, scale: 0.96 },
    { id: "sl_fountain_1", kind: "fountain", x: 540, y: 785, scale: 0.88 },
    { id: "sl_arch_mid", kind: "stone_arch", x: 860, y: 1080, scale: 0.95 },
    { id: "sl_arch_top", kind: "stone_arch", x: 880, y: 360, scale: 0.88 },
    { id: "sl_arch_bot", kind: "stone_arch", x: 880, y: 1800, scale: 0.88 },
    { id: "sl_sakura_1", kind: "sakura_tree", x: 260, y: 520, scale: 1.05 },
    { id: "sl_sakura_2", kind: "sakura_tree", x: 260, y: 1640, scale: 1.05 },
    { id: "sl_sakura_3", kind: "sakura_tree", x: 740, y: 680, scale: 0.96 },
    { id: "sl_sakura_4", kind: "sakura_tree", x: 740, y: 1480, scale: 0.96 },
    { id: "sl_sakura_5", kind: "sakura_tree", x: 1180, y: 220, scale: 0.98 },
    { id: "sl_sakura_6", kind: "sakura_tree", x: 1180, y: 1940, scale: 0.98 },
    { id: "sl_banner_1", kind: "banner", x: 790, y: 940, scale: 0.84 },
    { id: "sl_banner_2", kind: "banner", x: 790, y: 1220, scale: 0.84 },
    { id: "sl_lamp_1", kind: "lamp", x: 960, y: 960, scale: 0.85 },
    { id: "sl_lamp_2", kind: "lamp", x: 960, y: 1200, scale: 0.85 },
    { id: "sl_lamp_3", kind: "lamp", x: 1260, y: 280, scale: 0.82 },
    { id: "sl_lamp_4", kind: "lamp", x: 1260, y: 1880, scale: 0.82 },

    // Mid-West Jungle & Lotus Canals (Lotus Ponds, Trees, Boulders, Stealth Bushes, Mana Crystals)
    { id: "sl_lotus_1", kind: "lotus_pond", x: 1580, y: 580, scale: 0.95 },
    { id: "sl_lotus_2", kind: "lotus_pond", x: 1580, y: 1580, scale: 0.95 },
    { id: "sl_lotus_3", kind: "lotus_pond", x: 2260, y: 580, scale: 0.92 },
    { id: "sl_lotus_4", kind: "lotus_pond", x: 2260, y: 1580, scale: 0.92 },
    { id: "sl_tree_1", kind: "tree", x: 1160, y: 620, scale: 0.95 },
    { id: "sl_tree_2", kind: "tree", x: 1160, y: 1540, scale: 0.95 },
    { id: "sl_boulder_1", kind: "boulder", x: 1320, y: 880, scale: 0.88 },
    { id: "sl_boulder_2", kind: "boulder", x: 1320, y: 1280, scale: 0.88 },
    { id: "sl_crystal_1", kind: "crystal_cluster", x: 1020, y: 540, scale: 0.88 },
    { id: "sl_crystal_2", kind: "crystal_cluster", x: 1020, y: 1620, scale: 0.88 },
    { id: "sl_bush_1", kind: "bush", x: 1480, y: 690, scale: 0.94 },
    { id: "sl_bush_2", kind: "bush", x: 1480, y: 1470, scale: 0.94 },
    { id: "sl_bush_3", kind: "bush", x: 2320, y: 690, scale: 0.94 },
    { id: "sl_bush_4", kind: "bush", x: 2320, y: 1470, scale: 0.94 },

    // Central Bridges & Obsidian Shrine Clearing (Bridge rails + S2-Dash-Vaultable Ruin Pillars)
    { id: "sl_bridge_top", kind: "bridge", x: 1920, y: 245, scale: 0.90 },
    { id: "sl_bridge_bot", kind: "bridge", x: 1920, y: 1915, scale: 0.90 },
    { id: "sl_ruin_nw", kind: "ruin_pillar", x: 1710, y: 880, scale: 0.94 },
    { id: "sl_ruin_sw", kind: "ruin_pillar", x: 1710, y: 1280, scale: 0.94 },
    { id: "sl_ruin_ne", kind: "ruin_pillar", x: 2130, y: 880, scale: 0.94 },
    { id: "sl_ruin_se", kind: "ruin_pillar", x: 2130, y: 1280, scale: 0.94 },

    // Eastern Void Shrine Citadel (AI Advantage Fortifications: Void Braziers, Spires, Walls, Crystals)
    { id: "sl_brazier_1", kind: "void_brazier", x: 2560, y: 940, scale: 0.92 },
    { id: "sl_brazier_2", kind: "void_brazier", x: 2560, y: 1220, scale: 0.92 },
    { id: "sl_brazier_3", kind: "void_brazier", x: 2660, y: 280, scale: 0.88 },
    { id: "sl_brazier_4", kind: "void_brazier", x: 2660, y: 1880, scale: 0.88 },
    { id: "sl_spire_1", kind: "void_spire", x: 2940, y: 600, scale: 1.02 },
    { id: "sl_spire_2", kind: "void_spire", x: 2940, y: 1560, scale: 1.02 },
    { id: "sl_wall_1", kind: "wall", x: 2740, y: 820, scale: 0.92 },
    { id: "sl_wall_2", kind: "wall", x: 2740, y: 1340, scale: 0.92 },
    { id: "sl_crystal_3", kind: "crystal_cluster", x: 3180, y: 740, scale: 0.92 },
    { id: "sl_crystal_4", kind: "crystal_cluster", x: 3180, y: 1420, scale: 0.92 },
  ],
};

export function getActiveMapProps(mapId: string): PlacedProp[] {
  return MAP_PROP_LAYOUTS[mapId] || MAP_PROP_LAYOUTS.royal_causeway;
}

export function isPointInPropBush(x: number, y: number, mapId: string): boolean {
  const props = getActiveMapProps(mapId);
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    const def = PROP_CATALOG[p.kind];
    if (!def.stealth || !def.stealthR) continue;
    const r = def.stealthR * (p.scale || 1);
    const dx = x - p.x, dy = y - p.y;
    if (dx * dx + dy * dy <= r * r) return true;
  }
  return false;
}

export function resolvePropAndTowerColliders(
  unit: any,
  isDashing: boolean,
  mapId: string,
  towers?: { x: number; y: number; hp: number }[]
): void {
  const ur = unit.r || 22;
  const props = getActiveMapProps(mapId);

  // 1. Solid Placed Map Props (Fountain, Trees, Walls, Boulders, Spires, Lamps)
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    const def = PROP_CATALOG[p.kind];
    if (!def.solid || def.colliderR <= 0) continue;
    const pr = def.colliderR * (p.scale || 1);
    const minSep = pr + ur;
    const dx = unit.x - p.x;
    const dy = unit.y - p.y;
    const distSq = dx * dx + dy * dy;
    if (distSq < minSep * minSep) {
      if (isDashing && def.vaultable) {
        unit._vaultedThisDash = true;
        continue;
      }
      const d = Math.sqrt(distSq);
      const nx = d > 0.001 ? dx / d : 1;
      const ny = d > 0.001 ? dy / d : 0;
      unit.x = p.x + nx * (minSep + 0.5);
      unit.y = p.y + ny * (minSep + 0.5);
    }
  }

  // 2. Solid Standing Tower Pedestals (locks units from walking through tower bases!)
  if (towers && towers.length) {
    for (let i = 0; i < towers.length; i++) {
      const tw = towers[i];
      if (!tw || tw.hp <= 0) continue;
      const minSep = 36 + ur;
      const dx = unit.x - tw.x;
      const dy = unit.y - tw.y;
      const distSq = dx * dx + dy * dy;
      if (distSq < minSep * minSep) {
        const d = Math.sqrt(distSq);
        const nx = d > 0.001 ? dx / d : 0;
        const ny = d > 0.001 ? dy / d : 1;
        unit.x = tw.x + nx * (minSep + 0.5);
        unit.y = tw.y + ny * (minSep + 0.5);
      }
    }
  }
}

export function steerAroundProps(
  unit: { x: number; y: number; r?: number },
  goalX: number,
  goalY: number,
  mapId: string
): { x: number; y: number } {
  const props = getActiveMapProps(mapId);
  const gdx = goalX - unit.x;
  const gdy = goalY - unit.y;
  const gLen = Math.hypot(gdx, gdy);
  if (gLen < 12) return { x: goalX, y: goalY };
  const ux = gdx / gLen;
  const uy = gdy / gLen;

  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    const def = PROP_CATALOG[p.kind];
    if (!def.solid || def.colliderR <= 0) continue;
    const pr = def.colliderR * (p.scale || 1) + (unit.r || 22) + 18;
    const vx = p.x - unit.x;
    const vy = p.y - unit.y;
    const proj = vx * ux + vy * uy;
    if (proj <= 0 || proj >= Math.min(gLen, 175)) continue;
    const perpX = vx - proj * ux;
    const perpY = vy - proj * uy;
    const perpD = Math.hypot(perpX, perpY);
    if (perpD < pr) {
      // Steer tangentially around the blocking prop
      const side = (vx * uy - vy * ux) >= 0 ? 1 : -1;
      const tx = -uy * side;
      const ty = ux * side;
      return {
        x: p.x + tx * (pr + 26),
        y: p.y + ty * (pr + 26),
      };
    }
  }
  return { x: goalX, y: goalY };
}

export function pushMapPropsToDrawList(
  drawList: { y: number; fn: () => void }[],
  ctx: CanvasRenderingContext2D,
  mapId: string,
  IMGS: Record<string, HTMLImageElement>,
  time: number,
  inView: (x: number, y: number, pad?: number) => boolean
): void {
  const props = getActiveMapProps(mapId);
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    const def = PROP_CATALOG[p.kind];
    const sc = p.scale || 1;
    const w = def.w * sc;
    const h = def.h * sc;
    if (!inView(p.x, p.y, Math.max(w, h) + 80)) continue;

    drawList.push({
      y: p.y,
      fn: () => {
        const img = IMGS[def.imgKey];
        // Soft ambient lantern / fountain / spire light pool
        if (def.glowColor && def.glowR) {
          const pulse = 0.92 + Math.sin(time * 2.6 + i) * 0.08;
          const gr = def.glowR * sc * pulse;
          ctx.save();
          const grad = ctx.createRadialGradient(p.x, p.y - 12, 6, p.x, p.y - 12, gr);
          grad.addColorStop(0, def.glowColor);
          grad.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y - 12, gr, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        // Contact shadow
        ctx.save();
        ctx.fillStyle = "rgba(7, 15, 11, 0.30)";
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 8 * sc, def.shadowRx * sc, def.shadowRy * sc, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (img && img.complete && img.naturalWidth > 0) {
          ctx.save();
          ctx.translate(p.x, p.y - def.anchorY * sc);
          if (p.flipX) ctx.scale(-1, 1);
          // Subtle living sway for trees and bushes
          if (p.kind === "bush" || p.kind === "tree" || p.kind === "sakura_tree" || p.kind === "banner") {
            const sway = Math.sin(time * (p.kind === "bush" ? 2.4 : 1.5) + i * 1.3) * (p.kind === "bush" ? 0.024 : 0.012);
            ctx.rotate(sway);
          }
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
          ctx.restore();
        }
      },
    });
  }
}
